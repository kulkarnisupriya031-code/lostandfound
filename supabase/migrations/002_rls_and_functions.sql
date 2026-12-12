-- Migration 002: Row Level Security (RLS), Privacy Views, Auth Sync, and Atomic RPC Functions

-- Helper role checks (SECURITY DEFINER with fixed search_path)
CREATE OR REPLACE FUNCTION public.current_user_role_key()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.role_key
  FROM public.profiles p
  JOIN public.user_roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role_key() = 'administrator', false);
$$;

CREATE OR REPLACE FUNCTION public.is_custodian_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.current_user_role_key() IN ('security_guard', 'library_staff', 'shopkeeper', 'administrator'),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_participant(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_participants cp
    WHERE cp.conversation_id = p_conversation_id AND cp.user_id = auth.uid()
  );
$$;

-- Trigger: Automatically create profile when a new Supabase auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text;
  v_role_id uuid;
  v_full_name text;
  v_mobile text;
  v_institution text;
BEGIN
  v_requested_role := COALESCE(NEW.raw_user_meta_data ->> 'role_key', 'general_user');
  -- Block administrator role from public registration
  IF v_requested_role = 'administrator' THEN
    v_requested_role := 'general_user';
  END IF;

  SELECT id INTO v_role_id FROM public.user_roles WHERE role_key = v_requested_role LIMIT 1;
  IF v_role_id IS NULL THEN
    SELECT id INTO v_role_id FROM public.user_roles WHERE role_key = 'general_user' LIMIT 1;
  END IF;

  v_full_name := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'Member'), '@', 1));
  v_mobile := COALESCE(NEW.raw_user_meta_data ->> 'mobile', '');
  v_institution := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'institution_name'), ''), 'Basaveshwar Engineering College, Bagalkote');

  INSERT INTO public.profiles (id, full_name, email, mobile, role_id, institution_name, is_active)
  VALUES (NEW.id, v_full_name, COALESCE(NEW.email, ''), v_mobile, v_role_id, v_institution, true)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Idempotent profile creation fallback for authenticated users
CREATE OR REPLACE FUNCTION public.ensure_user_profile(
  p_full_name text DEFAULT NULL,
  p_mobile text DEFAULT '',
  p_role_key text DEFAULT 'general_user',
  p_institution_name text DEFAULT 'Basaveshwar Engineering College, Bagalkote'
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_safe_role text;
  v_role_id uuid;
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF FOUND THEN
    RETURN v_profile;
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  v_safe_role := COALESCE(NULLIF(btrim(p_role_key), ''), 'general_user');
  IF v_safe_role = 'administrator' THEN
    v_safe_role := 'general_user';
  END IF;

  SELECT id INTO v_role_id FROM public.user_roles WHERE role_key = v_safe_role LIMIT 1;
  IF v_role_id IS NULL THEN
    SELECT id INTO v_role_id FROM public.user_roles WHERE role_key = 'general_user' LIMIT 1;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, mobile, role_id, institution_name)
  VALUES (
    v_uid,
    COALESCE(NULLIF(btrim(p_full_name), ''), split_part(COALESCE(v_email, 'Member'), '@', 1)),
    COALESCE(v_email, ''),
    COALESCE(p_mobile, ''),
    v_role_id,
    COALESCE(NULLIF(btrim(p_institution_name), ''), 'Basaveshwar Engineering College, Bagalkote')
  )
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

-- Check whether an administrator account already exists
CREATE OR REPLACE FUNCTION public.admin_exists()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles r ON r.id = p.role_id
    WHERE r.role_key = 'administrator' AND p.is_active = true
  );
$$;

-- One-time atomic first-run administrator bootstrap
CREATE OR REPLACE FUNCTION public.claim_first_administrator(
  p_full_name text,
  p_mobile text DEFAULT '',
  p_institution_name text DEFAULT 'Basaveshwar Engineering College, Bagalkote'
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_admin_role_id uuid;
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in first before claiming the initial Administrator role.';
  END IF;

  -- Serialize concurrent attempts
  LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;

  IF EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.user_roles r ON r.id = p.role_id
    WHERE r.role_key = 'administrator'
  ) THEN
    RAISE EXCEPTION 'An Administrator account already exists on this platform.';
  END IF;

  SELECT id INTO v_admin_role_id FROM public.user_roles WHERE role_key = 'administrator' LIMIT 1;
  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  INSERT INTO public.profiles (id, full_name, email, mobile, role_id, institution_name, is_active)
  VALUES (
    v_uid,
    COALESCE(NULLIF(btrim(p_full_name), ''), 'System Administrator'),
    COALESCE(v_email, ''),
    COALESCE(p_mobile, ''),
    v_admin_role_id,
    COALESCE(NULLIF(btrim(p_institution_name), ''), 'Basaveshwar Engineering College, Bagalkote'),
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(NULLIF(btrim(p_full_name), ''), public.profiles.full_name),
    mobile = COALESCE(NULLIF(btrim(p_mobile), ''), public.profiles.mobile),
    role_id = v_admin_role_id,
    is_active = true
  RETURNING * INTO v_profile;

  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, details)
  VALUES (v_uid, 'BOOTSTRAP_ADMIN', 'profile', v_uid::text, 'Initial Administrator account claimed.');

  RETURN v_profile;
END;
$$;

-- Public aggregate statistics (never exposes personal data)
CREATE OR REPLACE FUNCTION public.get_public_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'totalLost', (SELECT count(*) FROM public.lost_items WHERE is_approved = true),
    'totalFound', (SELECT count(*) FROM public.found_items WHERE is_approved = true),
    'totalRecovered', (
      (SELECT count(*) FROM public.lost_items WHERE status = 'Recovered' AND is_approved = true) +
      (SELECT count(*) FROM public.found_items WHERE status = 'Returned' AND is_approved = true)
    ),
    'activeMembers', (SELECT count(*) FROM public.profiles WHERE is_active = true),
    'pendingClaims', (SELECT count(*) FROM public.claims WHERE status IN ('Pending', 'Under Review'))
  );
$$;

CREATE OR REPLACE FUNCTION public.get_category_counts()
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  is_sensitive boolean,
  icon_name text,
  description text,
  active_lost bigint,
  active_found bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.name,
    c.slug,
    c.is_sensitive,
    c.icon_name,
    c.description,
    (SELECT count(*) FROM public.lost_items li WHERE li.category_id = c.id AND li.is_approved = true AND li.status IN ('Active', 'Possible Match')) AS active_lost,
    (SELECT count(*) FROM public.found_items fi WHERE fi.category_id = c.id AND fi.is_approved = true AND fi.status IN ('Available', 'Claim Pending')) AS active_found
  FROM public.item_categories c
  ORDER BY c.name ASC;
$$;

-- Safe Public Views (strip email/mobile and redact sensitive identifying details unless authorized)
CREATE OR REPLACE VIEW public.lost_items_public AS
SELECT
  li.id,
  'lost'::text AS item_type,
  li.item_code,
  li.user_id,
  p.full_name AS reporter_name,
  r.role_name AS reporter_role,
  p.institution_name AS reporter_institution,
  li.category_id,
  c.name AS category_name,
  c.is_sensitive,
  li.item_name,
  li.description,
  li.lost_date AS item_date,
  li.lost_location AS item_location,
  CASE
    WHEN c.is_sensitive = false OR auth.uid() = li.user_id OR public.is_admin() OR public.is_custodian_staff()
      THEN li.identifying_details
    ELSE NULL
  END AS identifying_details,
  li.contact_preference,
  li.additional_notes,
  li.status,
  li.is_approved,
  li.created_at,
  li.updated_at,
  (
    SELECT img.public_url
    FROM public.item_images img
    WHERE img.item_type = 'lost' AND img.item_id = li.id
    ORDER BY img.created_at ASC
    LIMIT 1
  ) AS photo_url
FROM public.lost_items li
JOIN public.profiles p ON p.id = li.user_id
JOIN public.user_roles r ON r.id = p.role_id
JOIN public.item_categories c ON c.id = li.category_id
WHERE li.is_approved = true OR auth.uid() = li.user_id OR public.is_admin();

CREATE OR REPLACE VIEW public.found_items_public AS
SELECT
  fi.id,
  'found'::text AS item_type,
  fi.item_code,
  fi.user_id,
  p.full_name AS reporter_name,
  r.role_name AS reporter_role,
  p.institution_name AS reporter_institution,
  fi.category_id,
  c.name AS category_name,
  c.is_sensitive,
  fi.item_name,
  fi.description,
  fi.found_date AS item_date,
  fi.found_location AS item_location,
  fi.storage_location,
  fi.finder_name,
  CASE
    WHEN auth.uid() = fi.user_id OR public.is_admin() OR public.is_custodian_staff()
      THEN fi.private_verification_notes
    ELSE NULL
  END AS private_verification_notes,
  fi.contact_preference,
  fi.status,
  fi.is_approved,
  fi.created_at,
  fi.updated_at,
  (
    SELECT img.public_url
    FROM public.item_images img
    WHERE img.item_type = 'found' AND img.item_id = fi.id
    ORDER BY img.created_at ASC
    LIMIT 1
  ) AS photo_url
FROM public.found_items fi
JOIN public.profiles p ON p.id = fi.user_id
JOIN public.user_roles r ON r.id = p.role_id
JOIN public.item_categories c ON c.id = fi.category_id
WHERE fi.is_approved = true OR auth.uid() = fi.user_id OR public.is_admin();

GRANT SELECT ON public.lost_items_public TO anon, authenticated;
GRANT SELECT ON public.found_items_public TO anon, authenticated;

-- Enable Row Level Security on all tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lost_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Policies: user_roles
DROP POLICY IF EXISTS "user_roles_read_all" ON public.user_roles;
CREATE POLICY "user_roles_read_all" ON public.user_roles FOR SELECT USING (true);

-- Policies: item_categories
DROP POLICY IF EXISTS "categories_read_all" ON public.item_categories;
CREATE POLICY "categories_read_all" ON public.item_categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "categories_admin_manage" ON public.item_categories;
CREATE POLICY "categories_admin_manage" ON public.item_categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: profiles (strict privacy: own profile or admin)
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role_id = (SELECT p.role_id FROM public.profiles p WHERE p.id = auth.uid())
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "profiles_admin_update" ON public.profiles;
CREATE POLICY "profiles_admin_update" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: lost_items
DROP POLICY IF EXISTS "lost_items_select_policy" ON public.lost_items;
CREATE POLICY "lost_items_select_policy" ON public.lost_items
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin() OR public.is_custodian_staff());

DROP POLICY IF EXISTS "lost_items_insert_own" ON public.lost_items;
CREATE POLICY "lost_items_insert_own" ON public.lost_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "lost_items_update_own_or_admin" ON public.lost_items;
CREATE POLICY "lost_items_update_own_or_admin" ON public.lost_items
  FOR UPDATE USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "lost_items_delete_own_or_admin" ON public.lost_items;
CREATE POLICY "lost_items_delete_own_or_admin" ON public.lost_items
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin());

-- Policies: found_items
DROP POLICY IF EXISTS "found_items_select_policy" ON public.found_items;
CREATE POLICY "found_items_select_policy" ON public.found_items
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin() OR public.is_custodian_staff());

DROP POLICY IF EXISTS "found_items_insert_own" ON public.found_items;
CREATE POLICY "found_items_insert_own" ON public.found_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "found_items_update_custodian_or_owner" ON public.found_items;
CREATE POLICY "found_items_update_custodian_or_owner" ON public.found_items
  FOR UPDATE USING (auth.uid() = user_id OR public.is_custodian_staff() OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_custodian_staff() OR public.is_admin());

DROP POLICY IF EXISTS "found_items_delete_own_or_admin" ON public.found_items;
CREATE POLICY "found_items_delete_own_or_admin" ON public.found_items
  FOR DELETE USING (auth.uid() = user_id OR public.is_admin());

-- Policies: item_images
DROP POLICY IF EXISTS "item_images_read_all" ON public.item_images;
CREATE POLICY "item_images_read_all" ON public.item_images FOR SELECT USING (true);

DROP POLICY IF EXISTS "item_images_insert_own" ON public.item_images;
CREATE POLICY "item_images_insert_own" ON public.item_images
  FOR INSERT WITH CHECK (auth.uid() = uploaded_by);

DROP POLICY IF EXISTS "item_images_delete_own_or_admin" ON public.item_images;
CREATE POLICY "item_images_delete_own_or_admin" ON public.item_images
  FOR DELETE USING (auth.uid() = uploaded_by OR public.is_admin());

-- Policies: claims (claimant, item owner, custodian staff, or admin)
DROP POLICY IF EXISTS "claims_select_authorized" ON public.claims;
CREATE POLICY "claims_select_authorized" ON public.claims
  FOR SELECT USING (
    auth.uid() = claimant_id
    OR public.is_admin()
    OR (item_type = 'found' AND public.is_custodian_staff())
    OR (item_type = 'found' AND EXISTS (SELECT 1 FROM public.found_items fi WHERE fi.id = item_id AND fi.user_id = auth.uid()))
    OR (item_type = 'lost' AND EXISTS (SELECT 1 FROM public.lost_items li WHERE li.id = item_id AND li.user_id = auth.uid()))
  );

DROP POLICY IF EXISTS "claims_insert_own" ON public.claims;
CREATE POLICY "claims_insert_own" ON public.claims
  FOR INSERT WITH CHECK (auth.uid() = claimant_id AND status = 'Pending');

-- Policies: conversations, conversation_participants, messages
DROP POLICY IF EXISTS "conversations_select_participants" ON public.conversations;
CREATE POLICY "conversations_select_participants" ON public.conversations
  FOR SELECT USING (public.is_conversation_participant(id) OR public.is_admin());

DROP POLICY IF EXISTS "conv_participants_select_own" ON public.conversation_participants;
CREATE POLICY "conv_participants_select_own" ON public.conversation_participants
  FOR SELECT USING (public.is_conversation_participant(conversation_id) OR public.is_admin());

DROP POLICY IF EXISTS "conv_participants_update_own" ON public.conversation_participants;
CREATE POLICY "conv_participants_update_own" ON public.conversation_participants
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "messages_select_participants" ON public.messages;
CREATE POLICY "messages_select_participants" ON public.messages
  FOR SELECT USING (public.is_conversation_participant(conversation_id) OR public.is_admin());

DROP POLICY IF EXISTS "messages_insert_participant" ON public.messages;
CREATE POLICY "messages_insert_participant" ON public.messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id AND public.is_conversation_participant(conversation_id));

DROP POLICY IF EXISTS "messages_update_read_participant" ON public.messages;
CREATE POLICY "messages_update_read_participant" ON public.messages
  FOR UPDATE USING (public.is_conversation_participant(conversation_id))
  WITH CHECK (public.is_conversation_participant(conversation_id));

-- Policies: notifications
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Policies: recovery_records
DROP POLICY IF EXISTS "recovery_records_select_authorized" ON public.recovery_records;
CREATE POLICY "recovery_records_select_authorized" ON public.recovery_records
  FOR SELECT USING (
    auth.uid() = owner_id
    OR auth.uid() = handover_by
    OR public.is_custodian_staff()
    OR public.is_admin()
    OR (item_type = 'found' AND EXISTS (SELECT 1 FROM public.found_items fi WHERE fi.id = item_id AND fi.user_id = auth.uid()))
    OR (item_type = 'lost' AND EXISTS (SELECT 1 FROM public.lost_items li WHERE li.id = item_id AND li.user_id = auth.uid()))
  );

-- Policies: admin_actions
DROP POLICY IF EXISTS "admin_actions_admin_only" ON public.admin_actions;
CREATE POLICY "admin_actions_admin_only" ON public.admin_actions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: contact_messages
DROP POLICY IF EXISTS "contact_messages_insert_public" ON public.contact_messages;
CREATE POLICY "contact_messages_insert_public" ON public.contact_messages
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "contact_messages_admin_read" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_read" ON public.contact_messages
  FOR SELECT USING (public.is_admin());

-- ============================================================
-- Atomic Workflow RPCs (Claims, Handover, Messaging, Admin)
-- ============================================================

-- 1. Submit Claim RPC
CREATE OR REPLACE FUNCTION public.submit_claim(
  p_item_type text,
  p_item_id uuid,
  p_verification_details text,
  p_proof_notes text DEFAULT NULL
)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_id uuid;
  v_item_name text;
  v_item_code text;
  v_status text;
  v_claim public.claims;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to submit an ownership claim.';
  END IF;

  IF p_item_type NOT IN ('lost', 'found') THEN
    RAISE EXCEPTION 'Invalid item type.';
  END IF;

  IF length(btrim(COALESCE(p_verification_details, ''))) < 5 THEN
    RAISE EXCEPTION 'Please provide specific identifying details for verification.';
  END IF;

  IF p_item_type = 'found' THEN
    SELECT user_id, item_name, item_code, status
    INTO v_owner_id, v_item_name, v_item_code, v_status
    FROM public.found_items WHERE id = p_item_id;
  ELSE
    SELECT user_id, item_name, item_code, status
    INTO v_owner_id, v_item_name, v_item_code, v_status
    FROM public.lost_items WHERE id = p_item_id;
  END IF;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Item record not found.';
  END IF;

  IF v_owner_id = v_uid THEN
    RAISE EXCEPTION 'You cannot submit a claim on your own listing.';
  END IF;

  IF v_status IN ('Recovered', 'Returned', 'Closed') THEN
    RAISE EXCEPTION 'This item is already marked as %.', v_status;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.claims
    WHERE item_type = p_item_type AND item_id = p_item_id
      AND claimant_id = v_uid AND status IN ('Pending', 'Under Review', 'Approved')
  ) THEN
    RAISE EXCEPTION 'You already have an active claim submitted for this item.';
  END IF;

  INSERT INTO public.claims (item_type, item_id, claimant_id, verification_details, proof_notes, status)
  VALUES (p_item_type, p_item_id, v_uid, btrim(p_verification_details), NULLIF(btrim(COALESCE(p_proof_notes, '')), ''), 'Pending')
  RETURNING * INTO v_claim;

  IF p_item_type = 'found' AND v_status = 'Available' THEN
    UPDATE public.found_items SET status = 'Claim Pending' WHERE id = p_item_id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_path)
  VALUES (
    v_owner_id,
    'claim_submitted',
    'New Ownership Claim: ' || v_item_name,
    'Claim ' || v_claim.claim_code || ' was submitted for ' || v_item_code || '. Review verification details before handover.',
    '/claims'
  );

  RETURN v_claim;
END;
$$;

-- 2. Review Claim RPC (prevents conflicting approvals)
CREATE OR REPLACE FUNCTION public.review_claim(
  p_claim_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL
)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_claim public.claims;
  v_owner_id uuid;
  v_item_name text;
  v_item_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_decision NOT IN ('Under Review', 'Approved', 'Rejected') THEN
    RAISE EXCEPTION 'Decision must be Under Review, Approved, or Rejected.';
  END IF;

  SELECT * INTO v_claim FROM public.claims WHERE id = p_claim_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim record not found.';
  END IF;

  IF v_claim.item_type = 'found' THEN
    SELECT user_id, item_name, item_code INTO v_owner_id, v_item_name, v_item_code
    FROM public.found_items WHERE id = v_claim.item_id;
  ELSE
    SELECT user_id, item_name, item_code INTO v_owner_id, v_item_name, v_item_code
    FROM public.lost_items WHERE id = v_claim.item_id;
  END IF;

  IF NOT (v_uid = v_owner_id OR public.is_admin() OR (v_claim.item_type = 'found' AND public.is_custodian_staff())) THEN
    RAISE EXCEPTION 'You are not authorized to review this claim.';
  END IF;

  IF p_decision = 'Approved' THEN
    IF EXISTS (
      SELECT 1 FROM public.claims
      WHERE item_type = v_claim.item_type
        AND item_id = v_claim.item_id
        AND id <> v_claim.id
        AND status IN ('Approved', 'Completed')
    ) THEN
      RAISE EXCEPTION 'Another ownership claim is already approved for this item. Reject or resolve conflicting claims first.';
    END IF;
  END IF;

  UPDATE public.claims
  SET status = p_decision,
      reviewed_by = v_uid,
      review_notes = NULLIF(btrim(COALESCE(p_review_notes, '')), '')
  WHERE id = p_claim_id
  RETURNING * INTO v_claim;

  IF v_claim.item_type = 'found' THEN
    IF p_decision = 'Approved' THEN
      UPDATE public.found_items SET status = 'Verified' WHERE id = v_claim.item_id;
    ELSIF p_decision = 'Under Review' THEN
      UPDATE public.found_items SET status = 'Claim Pending' WHERE id = v_claim.item_id;
    END IF;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link_path)
  VALUES (
    v_claim.claimant_id,
    'claim_reviewed',
    'Claim ' || p_decision || ': ' || v_item_name,
    'Your claim ' || v_claim.claim_code || ' on ' || v_item_code || ' is now ' || p_decision || '.',
    '/claims'
  );

  IF public.is_admin() THEN
    INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, details)
    VALUES (v_uid, 'REVIEW_CLAIM_' || upper(replace(p_decision, ' ', '_')), 'claim', p_claim_id::text, 'Claim ' || v_claim.claim_code || ' marked ' || p_decision);
  END IF;

  RETURN v_claim;
END;
$$;

-- 3. Complete Recovery / Handover RPC
CREATE OR REPLACE FUNCTION public.complete_recovery(
  p_item_type text,
  p_item_id uuid,
  p_claim_id uuid DEFAULT NULL,
  p_handover_notes text DEFAULT NULL
)
RETURNS public.recovery_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_id uuid;
  v_reporter_id uuid;
  v_item_name text;
  v_item_code text;
  v_claim_id uuid := p_claim_id;
  v_rec public.recovery_records;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_item_type = 'found' THEN
    SELECT user_id, item_name, item_code INTO v_reporter_id, v_item_name, v_item_code
    FROM public.found_items WHERE id = p_item_id;
  ELSE
    SELECT user_id, item_name, item_code INTO v_reporter_id, v_item_name, v_item_code
    FROM public.lost_items WHERE id = p_item_id;
  END IF;

  IF v_reporter_id IS NULL THEN
    RAISE EXCEPTION 'Item not found.';
  END IF;

  IF NOT (v_uid = v_reporter_id OR public.is_admin() OR (p_item_type = 'found' AND public.is_custodian_staff())) THEN
    RAISE EXCEPTION 'Only the reporter, custodian staff, or administrator can complete item handover.';
  END IF;

  IF v_claim_id IS NULL THEN
    SELECT id, claimant_id INTO v_claim_id, v_owner_id
    FROM public.claims
    WHERE item_type = p_item_type AND item_id = p_item_id AND status = 'Approved'
    LIMIT 1;
  ELSE
    SELECT claimant_id INTO v_owner_id FROM public.claims WHERE id = v_claim_id;
  END IF;

  IF p_item_type = 'lost' AND v_owner_id IS NULL THEN
    v_owner_id := v_reporter_id;
  END IF;

  IF p_item_type = 'found' THEN
    UPDATE public.found_items SET status = 'Returned' WHERE id = p_item_id;
  ELSE
    UPDATE public.lost_items SET status = 'Recovered' WHERE id = p_item_id;
  END IF;

  IF v_claim_id IS NOT NULL THEN
    UPDATE public.claims SET status = 'Completed' WHERE id = v_claim_id;
  END IF;

  INSERT INTO public.recovery_records (item_type, item_id, claim_id, owner_id, handover_by, handover_notes)
  VALUES (
    p_item_type,
    p_item_id,
    v_claim_id,
    v_owner_id,
    v_uid,
    COALESCE(NULLIF(btrim(COALESCE(p_handover_notes, '')), ''), 'Verified and handed over.')
  )
  RETURNING * INTO v_rec;

  IF v_owner_id IS NOT NULL AND v_owner_id <> v_uid THEN
    INSERT INTO public.notifications (user_id, type, title, body, link_path)
    VALUES (
      v_owner_id,
      'item_recovered',
      'Recovery Completed: ' || v_item_name,
      'Item ' || v_item_code || ' handover has been officially recorded.',
      '/items/' || p_item_type || '/' || p_item_id::text
    );
  END IF;

  RETURN v_rec;
END;
$$;

-- 4. Start or Resume Safe Item Conversation RPC
CREATE OR REPLACE FUNCTION public.start_item_conversation(
  p_item_type text,
  p_item_id uuid,
  p_message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_recipient_id uuid;
  v_item_name text;
  v_item_code text;
  v_conv_id uuid;
  v_sender_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to send messages.';
  END IF;

  IF length(btrim(COALESCE(p_message, ''))) = 0 THEN
    RAISE EXCEPTION 'Message cannot be empty.';
  END IF;

  IF p_item_type = 'found' THEN
    SELECT user_id, item_name, item_code INTO v_recipient_id, v_item_name, v_item_code
    FROM public.found_items WHERE id = p_item_id;
  ELSE
    SELECT user_id, item_name, item_code INTO v_recipient_id, v_item_name, v_item_code
    FROM public.lost_items WHERE id = p_item_id;
  END IF;

  IF v_recipient_id IS NULL THEN
    RAISE EXCEPTION 'Item not found.';
  END IF;

  IF v_recipient_id = v_uid THEN
    RAISE EXCEPTION 'You cannot message yourself regarding your own listing.';
  END IF;

  SELECT c.id INTO v_conv_id
  FROM public.conversations c
  JOIN public.conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = v_uid
  JOIN public.conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = v_recipient_id
  WHERE c.item_type = p_item_type AND c.item_id = p_item_id
  LIMIT 1;

  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (item_type, item_id, subject, created_by, last_message, last_message_at)
    VALUES (p_item_type, p_item_id, v_item_code || ' · ' || v_item_name, v_uid, btrim(p_message), now())
    RETURNING id INTO v_conv_id;

    INSERT INTO public.conversation_participants (conversation_id, user_id, last_read_at)
    VALUES (v_conv_id, v_uid, now()), (v_conv_id, v_recipient_id, NULL);
  ELSE
    UPDATE public.conversations
    SET last_message = btrim(p_message), last_message_at = now()
    WHERE id = v_conv_id;
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, body, is_read)
  VALUES (v_conv_id, v_uid, btrim(p_message), false);

  SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.notifications (user_id, type, title, body, link_path)
  VALUES (
    v_recipient_id,
    'new_message',
    'New message from ' || COALESCE(v_sender_name, 'Community Member'),
    'Regarding ' || v_item_code || ' (' || v_item_name || ')',
    '/messages'
  );

  RETURN v_conv_id;
END;
$$;

-- 5. Send Reply in Existing Conversation
CREATE OR REPLACE FUNCTION public.send_conversation_message(
  p_conversation_id uuid,
  p_body text
)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_msg public.messages;
  v_subject text;
  v_sender_name text;
  v_other_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF NOT public.is_conversation_participant(p_conversation_id) THEN
    RAISE EXCEPTION 'You are not a participant in this conversation.';
  END IF;

  IF length(btrim(COALESCE(p_body, ''))) = 0 THEN
    RAISE EXCEPTION 'Message body cannot be empty.';
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, body, is_read)
  VALUES (p_conversation_id, v_uid, btrim(p_body), false)
  RETURNING * INTO v_msg;

  UPDATE public.conversations
  SET last_message = btrim(p_body), last_message_at = now()
  WHERE id = p_conversation_id
  RETURNING subject INTO v_subject;

  SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = v_uid;

  FOR v_other_id IN
    SELECT user_id FROM public.conversation_participants
    WHERE conversation_id = p_conversation_id AND user_id <> v_uid
  LOOP
    INSERT INTO public.notifications (user_id, type, title, body, link_path)
    VALUES (
      v_other_id,
      'new_message',
      'Reply from ' || COALESCE(v_sender_name, 'Community Member'),
      COALESCE(v_subject, 'Item conversation'),
      '/messages'
    );
  END LOOP;

  RETURN v_msg;
END;
$$;

-- 6. Safe Conversation List & Claims Queries with Display Names (avoids exposing email/mobile)
CREATE OR REPLACE FUNCTION public.get_my_conversations()
RETURNS TABLE (
  id uuid,
  item_type text,
  item_id uuid,
  subject text,
  created_by uuid,
  other_user_id uuid,
  other_user_name text,
  other_user_role text,
  last_message text,
  last_message_at timestamptz,
  unread_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.item_type,
    c.item_id,
    c.subject,
    c.created_by,
    other_p.id AS other_user_id,
    other_p.full_name AS other_user_name,
    other_r.role_name AS other_user_role,
    c.last_message,
    c.last_message_at,
    (
      SELECT count(*)
      FROM public.messages m
      WHERE m.conversation_id = c.id AND m.sender_id <> auth.uid() AND m.is_read = false
    ) AS unread_count
  FROM public.conversations c
  JOIN public.conversation_participants me ON me.conversation_id = c.id AND me.user_id = auth.uid()
  JOIN public.conversation_participants other_cp ON other_cp.conversation_id = c.id AND other_cp.user_id <> auth.uid()
  JOIN public.profiles other_p ON other_p.id = other_cp.user_id
  JOIN public.user_roles other_r ON other_r.id = other_p.role_id
  ORDER BY COALESCE(c.last_message_at, c.created_at) DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_conversation_messages(p_conversation_id uuid)
RETURNS TABLE (
  id uuid,
  conversation_id uuid,
  sender_id uuid,
  sender_name text,
  sender_role text,
  body text,
  is_read boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.is_conversation_participant(p_conversation_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized access to conversation messages.';
  END IF;

  UPDATE public.messages m
  SET is_read = true
  WHERE m.conversation_id = p_conversation_id
    AND m.sender_id <> auth.uid()
    AND m.is_read = false;

  RETURN QUERY
  SELECT
    m.id,
    m.conversation_id,
    m.sender_id,
    p.full_name AS sender_name,
    r.role_name AS sender_role,
    m.body,
    m.is_read,
    m.created_at
  FROM public.messages m
  JOIN public.profiles p ON p.id = m.sender_id
  JOIN public.user_roles r ON r.id = p.role_id
  WHERE m.conversation_id = p_conversation_id
  ORDER BY m.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_authorized_claims()
RETURNS TABLE (
  id uuid,
  claim_code text,
  item_type text,
  item_id uuid,
  claimant_id uuid,
  claimant_name text,
  claimant_role text,
  reviewer_name text,
  item_name text,
  item_code text,
  item_owner_id uuid,
  item_status text,
  item_location text,
  verification_details text,
  proof_notes text,
  status text,
  review_notes text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    cl.id,
    cl.claim_code,
    cl.item_type,
    cl.item_id,
    cl.claimant_id,
    cp.full_name AS claimant_name,
    cr.role_name AS claimant_role,
    rp.full_name AS reviewer_name,
    COALESCE(fi.item_name, li.item_name, 'Item') AS item_name,
    COALESCE(fi.item_code, li.item_code, '') AS item_code,
    COALESCE(fi.user_id, li.user_id) AS item_owner_id,
    COALESCE(fi.status, li.status, '') AS item_status,
    COALESCE(fi.found_location, li.lost_location, '') AS item_location,
    cl.verification_details,
    cl.proof_notes,
    cl.status,
    cl.review_notes,
    cl.created_at,
    cl.updated_at
  FROM public.claims cl
  JOIN public.profiles cp ON cp.id = cl.claimant_id
  JOIN public.user_roles cr ON cr.id = cp.role_id
  LEFT JOIN public.profiles rp ON rp.id = cl.reviewed_by
  LEFT JOIN public.found_items fi ON cl.item_type = 'found' AND fi.id = cl.item_id
  LEFT JOIN public.lost_items li ON cl.item_type = 'lost' AND li.id = cl.item_id
  WHERE
    cl.claimant_id = auth.uid()
    OR public.is_admin()
    OR (cl.item_type = 'found' AND public.is_custodian_staff())
    OR COALESCE(fi.user_id, li.user_id) = auth.uid()
  ORDER BY cl.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_item_recovery_record(p_item_type text, p_item_id uuid)
RETURNS TABLE (
  id uuid,
  item_type text,
  item_id uuid,
  claim_id uuid,
  owner_id uuid,
  owner_name text,
  handover_by uuid,
  handover_by_name text,
  handover_notes text,
  recovered_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rr.id,
    rr.item_type,
    rr.item_id,
    rr.claim_id,
    rr.owner_id,
    op.full_name AS owner_name,
    rr.handover_by,
    hp.full_name AS handover_by_name,
    rr.handover_notes,
    rr.recovered_at
  FROM public.recovery_records rr
  LEFT JOIN public.profiles op ON op.id = rr.owner_id
  JOIN public.profiles hp ON hp.id = rr.handover_by
  WHERE rr.item_type = p_item_type AND rr.item_id = p_item_id
  ORDER BY rr.recovered_at DESC
  LIMIT 1;
$$;

-- 7. Admin Management RPCs with Audit Logging
CREATE OR REPLACE FUNCTION public.admin_update_user(
  p_user_id uuid,
  p_role_id uuid DEFAULT NULL,
  p_is_active boolean DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required.';
  END IF;

  UPDATE public.profiles
  SET
    role_id = COALESCE(p_role_id, role_id),
    is_active = COALESCE(p_is_active, is_active)
  WHERE id = p_user_id
  RETURNING * INTO v_profile;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, details)
  VALUES (
    v_uid,
    'UPDATE_USER',
    'profile',
    p_user_id::text,
    'Updated user ' || v_profile.full_name || ' (active=' || v_profile.is_active::text || ')'
  );

  RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_moderate_item(
  p_item_type text,
  p_item_id uuid,
  p_is_approved boolean DEFAULT NULL,
  p_status text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required.';
  END IF;

  IF p_item_type = 'lost' THEN
    UPDATE public.lost_items
    SET
      is_approved = COALESCE(p_is_approved, is_approved),
      status = COALESCE(p_status, status)
    WHERE id = p_item_id;
  ELSIF p_item_type = 'found' THEN
    UPDATE public.found_items
    SET
      is_approved = COALESCE(p_is_approved, is_approved),
      status = COALESCE(p_status, status)
    WHERE id = p_item_id;
  ELSE
    RAISE EXCEPTION 'Invalid item type.';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, details)
  VALUES (
    v_uid,
    'MODERATE_ITEM',
    p_item_type || '_item',
    p_item_id::text,
    'Moderated ' || p_item_type || ' item (approved=' || COALESCE(p_is_approved::text, 'unchanged') || ', status=' || COALESCE(p_status, 'unchanged') || ')'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_item(
  p_item_type text,
  p_item_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator privileges required.';
  END IF;

  DELETE FROM public.item_images WHERE item_type = p_item_type AND item_id = p_item_id;
  DELETE FROM public.claims WHERE item_type = p_item_type AND item_id = p_item_id;

  IF p_item_type = 'lost' THEN
    DELETE FROM public.lost_items WHERE id = p_item_id;
  ELSIF p_item_type = 'found' THEN
    DELETE FROM public.found_items WHERE id = p_item_id;
  ELSE
    RAISE EXCEPTION 'Invalid item type.';
  END IF;

  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, details)
  VALUES (v_uid, 'DELETE_ITEM', p_item_type || '_item', p_item_id::text, 'Removed ' || p_item_type || ' listing');
END;
$$;

-- Enable Supabase Realtime for live messages and notifications
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================
-- Additional Helpers, Notifications & Explicit Role Grants
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_user_roles()
RETURNS TABLE (
  id uuid,
  role_key text,
  role_name text,
  description text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, role_key, role_name, description
  FROM public.user_roles
  ORDER BY role_name ASC;
$$;

CREATE OR REPLACE FUNCTION public.notify_possible_matches(
  p_source_type text,
  p_source_id uuid,
  p_target_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_source_name text;
  v_source_code text;
  v_target_id uuid;
  v_target_owner uuid;
  v_target_name text;
BEGIN
  IF v_uid IS NULL OR p_target_ids IS NULL OR array_length(p_target_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  IF p_source_type = 'lost' THEN
    SELECT item_name, item_code INTO v_source_name, v_source_code
    FROM public.lost_items WHERE id = p_source_id AND user_id = v_uid;
  ELSE
    SELECT item_name, item_code INTO v_source_name, v_source_code
    FROM public.found_items WHERE id = p_source_id AND user_id = v_uid;
  END IF;

  IF v_source_name IS NULL THEN
    RETURN;
  END IF;

  FOREACH v_target_id IN ARRAY p_target_ids
  LOOP
    IF p_source_type = 'lost' THEN
      SELECT user_id, item_name INTO v_target_owner, v_target_name
      FROM public.found_items WHERE id = v_target_id;
    ELSE
      SELECT user_id, item_name INTO v_target_owner, v_target_name
      FROM public.lost_items WHERE id = v_target_id;
    END IF;

    IF v_target_owner IS NOT NULL AND v_target_owner <> v_uid THEN
      INSERT INTO public.notifications (user_id, type, title, body, link_path)
      VALUES (
        v_target_owner,
        'possible_match',
        'Possible Match Detected: ' || v_target_name,
        'New ' || p_source_type || ' report "' || v_source_name || '" (' || v_source_code || ') may match your listing.',
        '/items/' || p_source_type || '/' || p_source_id::text
      );
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_dashboard_recoveries(p_scope text DEFAULT 'mine')
RETURNS TABLE (
  id uuid,
  item_type text,
  item_id uuid,
  item_code text,
  item_name text,
  claim_id uuid,
  owner_id uuid,
  owner_name text,
  handover_by uuid,
  handover_by_name text,
  handover_notes text,
  recovered_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rr.id,
    rr.item_type,
    rr.item_id,
    COALESCE(fi.item_code, li.item_code, '') AS item_code,
    COALESCE(fi.item_name, li.item_name, 'Recovered Item') AS item_name,
    rr.claim_id,
    rr.owner_id,
    op.full_name AS owner_name,
    rr.handover_by,
    hp.full_name AS handover_by_name,
    rr.handover_notes,
    rr.recovered_at
  FROM public.recovery_records rr
  LEFT JOIN public.found_items fi ON rr.item_type = 'found' AND fi.id = rr.item_id
  LEFT JOIN public.lost_items li ON rr.item_type = 'lost' AND li.id = rr.item_id
  LEFT JOIN public.profiles op ON op.id = rr.owner_id
  JOIN public.profiles hp ON hp.id = rr.handover_by
  WHERE
    (
      p_scope = 'custodian'
      AND (public.is_custodian_staff() OR public.is_admin())
    )
    OR rr.owner_id = auth.uid()
    OR rr.handover_by = auth.uid()
    OR COALESCE(fi.user_id, li.user_id) = auth.uid()
  ORDER BY rr.recovered_at DESC
  LIMIT 50;
$$;

CREATE OR REPLACE FUNCTION public.get_item_claims_count(p_item_type text, p_item_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)
  FROM public.claims
  WHERE item_type = p_item_type AND item_id = p_item_id;
$$;

CREATE OR REPLACE FUNCTION public.delete_own_item(
  p_item_type text,
  p_item_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_item_type = 'lost' THEN
    SELECT user_id INTO v_owner_id FROM public.lost_items WHERE id = p_item_id;
  ELSIF p_item_type = 'found' THEN
    SELECT user_id INTO v_owner_id FROM public.found_items WHERE id = p_item_id;
  ELSE
    RAISE EXCEPTION 'Invalid item type.';
  END IF;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Item listing not found.';
  END IF;

  IF v_owner_id <> v_uid AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You are not authorized to delete this listing.';
  END IF;

  DELETE FROM public.item_images WHERE item_type = p_item_type AND item_id = p_item_id;
  DELETE FROM public.claims WHERE item_type = p_item_type AND item_id = p_item_id;

  IF p_item_type = 'lost' THEN
    DELETE FROM public.lost_items WHERE id = p_item_id;
  ELSE
    DELETE FROM public.found_items WHERE id = p_item_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_admins_on_contact()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
BEGIN
  FOR v_admin_id IN
    SELECT p.id
    FROM public.profiles p
    JOIN public.user_roles r ON r.id = p.role_id
    WHERE r.role_key = 'administrator' AND p.is_active = true
  LOOP
    INSERT INTO public.notifications (user_id, type, title, body, link_path)
    VALUES (
      v_admin_id,
      'contact_inquiry',
      'New Contact Inquiry: ' || NEW.subject,
      'From ' || NEW.name || ' (' || NEW.email || ')',
      '/admin'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_contact_message_created ON public.contact_messages;
CREATE TRIGGER on_contact_message_created
  AFTER INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_on_contact();

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.user_roles TO anon, authenticated;
GRANT SELECT ON TABLE public.item_categories TO anon, authenticated;
GRANT SELECT ON TABLE public.item_images TO anon, authenticated;
GRANT INSERT ON TABLE public.contact_messages TO anon, authenticated;
GRANT SELECT ON TABLE public.contact_messages TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.item_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lost_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.found_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.item_images TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.claims TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversation_participants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recovery_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_actions TO authenticated;

GRANT USAGE, SELECT ON SEQUENCE public.lost_item_code_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.found_item_code_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.claim_code_seq TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_user_roles() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_stats() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_category_counts() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_item_recovery_record(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_item_claims_count(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_user_profile(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_administrator(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_claim(text, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_claim(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_recovery(text, uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_item_conversation(text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_conversation_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_conversations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_conversation_messages(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_authorized_claims() TO authenticated;
GRANT EXECUTE ON FUNCTION public.notify_possible_matches(text, uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_recoveries(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_item(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_moderate_item(text, uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_item(text, uuid) TO authenticated;
