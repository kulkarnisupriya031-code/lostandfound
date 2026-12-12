-- Migration 004: Complete Grants, Real-Time Match Notifications, and Enriched Dashboard RPCs
-- Run this script in your Supabase SQL Editor to enable all live database operations.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 1. Table & View Grants (all enforced by Row Level Security policies)
GRANT SELECT ON TABLE public.user_roles TO anon, authenticated;
GRANT SELECT ON TABLE public.item_categories TO anon, authenticated;
GRANT SELECT ON TABLE public.item_images TO anon, authenticated;

GRANT SELECT ON TABLE public.lost_items_public TO anon, authenticated;
GRANT SELECT ON TABLE public.found_items_public TO anon, authenticated;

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

-- 2. Tracking Code Sequences
GRANT USAGE, SELECT ON SEQUENCE public.lost_item_code_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.found_item_code_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.claim_code_seq TO authenticated;

-- 3. Additional Real-World Helper RPCs

-- Safe role list lookup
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

-- Notify owners of opposite-type items when automatic match scan detects candidates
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

-- Enriched recovery records for User & Custodian dashboards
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

-- Safe public claim count per item (without exposing claimant identity or proof)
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

-- Allow item owners (or admins) to cleanly remove a mistaken or duplicate listing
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

-- Notify active administrators whenever a public Contact Us inquiry is submitted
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

-- Function execute permissions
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
