-- Migration 001: Initial Schema for Community Lost and Found Information System
-- Basaveshwar Engineering College, Bagalkote (CSE Academic Project)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Sequences for human-readable tracking IDs
CREATE SEQUENCE IF NOT EXISTS public.lost_item_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.found_item_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.claim_code_seq START 1;

-- 1. user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL UNIQUE,
  role_name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  mobile text NOT NULL DEFAULT '',
  role_id uuid NOT NULL REFERENCES public.user_roles(id),
  institution_name text NOT NULL DEFAULT 'Basaveshwar Engineering College, Bagalkote',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. item_categories
CREATE TABLE IF NOT EXISTS public.item_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  is_sensitive boolean NOT NULL DEFAULT false,
  icon_name text NOT NULL DEFAULT 'Package',
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. lost_items
CREATE TABLE IF NOT EXISTS public.lost_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code text UNIQUE NOT NULL DEFAULT '',
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.item_categories(id),
  item_name text NOT NULL,
  description text NOT NULL,
  lost_date date NOT NULL,
  lost_location text NOT NULL,
  identifying_details text,
  contact_preference text NOT NULL DEFAULT 'Platform Messages',
  additional_notes text,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Possible Match', 'Recovered', 'Closed')),
  is_approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. found_items
CREATE TABLE IF NOT EXISTS public.found_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code text UNIQUE NOT NULL DEFAULT '',
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.item_categories(id),
  item_name text NOT NULL,
  description text NOT NULL,
  found_date date NOT NULL,
  found_location text NOT NULL,
  storage_location text NOT NULL,
  finder_name text NOT NULL,
  contact_preference text NOT NULL DEFAULT 'Platform Messages',
  private_verification_notes text,
  status text NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Claim Pending', 'Verified', 'Returned', 'Unclaimed')),
  is_approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. item_images
CREATE TABLE IF NOT EXISTS public.item_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_id uuid NOT NULL,
  storage_path text NOT NULL,
  public_url text NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. claims
CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_code text UNIQUE NOT NULL DEFAULT '',
  item_type text NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_id uuid NOT NULL,
  claimant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  verification_details text NOT NULL,
  proof_notes text,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Under Review', 'Approved', 'Rejected', 'Completed')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_id uuid NOT NULL,
  subject text NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_message text,
  last_message_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. conversation_participants
CREATE TABLE IF NOT EXISTS public.conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);

-- 10. messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link_path text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. recovery_records
CREATE TABLE IF NOT EXISTS public.recovery_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type text NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_id uuid NOT NULL,
  claim_id uuid REFERENCES public.claims(id) ON DELETE SET NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  handover_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  handover_notes text,
  recovered_at timestamptz NOT NULL DEFAULT now()
);

-- 13. admin_actions
CREATE TABLE IF NOT EXISTS public.admin_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. contact_messages (public Contact Us inquiries)
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_profiles_role_id ON public.profiles(role_id);
CREATE INDEX IF NOT EXISTS idx_lost_items_user_id ON public.lost_items(user_id);
CREATE INDEX IF NOT EXISTS idx_lost_items_category_id ON public.lost_items(category_id);
CREATE INDEX IF NOT EXISTS idx_lost_items_status_date ON public.lost_items(status, lost_date DESC);
CREATE INDEX IF NOT EXISTS idx_found_items_user_id ON public.found_items(user_id);
CREATE INDEX IF NOT EXISTS idx_found_items_category_id ON public.found_items(category_id);
CREATE INDEX IF NOT EXISTS idx_found_items_status_date ON public.found_items(status, found_date DESC);
CREATE INDEX IF NOT EXISTS idx_item_images_ref ON public.item_images(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_claims_item ON public.claims(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON public.claims(claimant_id);
CREATE INDEX IF NOT EXISTS idx_conv_participants_user ON public.conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_item ON public.recovery_records(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_created ON public.admin_actions(created_at DESC);

-- Prevent duplicate active approved claims on the same item
CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_one_approved_per_item
  ON public.claims(item_type, item_id)
  WHERE status IN ('Approved', 'Completed');

-- Timestamp & code generator trigger functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_lost_item_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.item_code IS NULL OR btrim(NEW.item_code) = '' THEN
    NEW.item_code := 'LST-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.lost_item_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_found_item_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.item_code IS NULL OR btrim(NEW.item_code) = '' THEN
    NEW.item_code := 'FND-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.found_item_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_claim_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.claim_code IS NULL OR btrim(NEW.claim_code) = '' THEN
    NEW.claim_code := 'CLM-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.claim_code_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_lost_items_updated_at ON public.lost_items;
CREATE TRIGGER trg_lost_items_updated_at
  BEFORE UPDATE ON public.lost_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_found_items_updated_at ON public.found_items;
CREATE TRIGGER trg_found_items_updated_at
  BEFORE UPDATE ON public.found_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_claims_updated_at ON public.claims;
CREATE TRIGGER trg_claims_updated_at
  BEFORE UPDATE ON public.claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_lost_item_code ON public.lost_items;
CREATE TRIGGER trg_lost_item_code
  BEFORE INSERT ON public.lost_items
  FOR EACH ROW EXECUTE FUNCTION public.assign_lost_item_code();

DROP TRIGGER IF EXISTS trg_found_item_code ON public.found_items;
CREATE TRIGGER trg_found_item_code
  BEFORE INSERT ON public.found_items
  FOR EACH ROW EXECUTE FUNCTION public.assign_found_item_code();

DROP TRIGGER IF EXISTS trg_claim_code ON public.claims;
CREATE TRIGGER trg_claim_code
  BEFORE INSERT ON public.claims
  FOR EACH ROW EXECUTE FUNCTION public.assign_claim_code();
