-- Migration 003: Supabase Storage Bucket, Storage RLS, and Reference Seed Data (Roles & Categories)

-- Create 'item-images' storage bucket for uploaded lost and found item photographs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'item-images',
  'item-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS Policies for 'item-images'
DROP POLICY IF EXISTS "item_images_bucket_public_read" ON storage.objects;
CREATE POLICY "item_images_bucket_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'item-images');

DROP POLICY IF EXISTS "item_images_bucket_auth_upload" ON storage.objects;
CREATE POLICY "item_images_bucket_auth_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "item_images_bucket_owner_delete" ON storage.objects;
CREATE POLICY "item_images_bucket_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'item-images'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- Reference Seed 1: 7 Community Roles
INSERT INTO public.user_roles (role_key, role_name, description) VALUES
  ('general_user', 'General User', 'Community member or campus visitor reporting or claiming belongings'),
  ('student', 'Student', 'Basaveshwar Engineering College student'),
  ('teacher_staff', 'Teacher / Staff', 'Faculty member or academic staff'),
  ('security_guard', 'Security Guard', 'Campus security desk personnel managing found item custody and handovers'),
  ('library_staff', 'Library Staff', 'Central library staff managing reading hall and counter lost/found items'),
  ('shopkeeper', 'Shopkeeper', 'Campus canteen, stationery, or nearby shop operator holding left-behind belongings'),
  ('administrator', 'Administrator', 'Authorized platform administrator overseeing users, items, claims, and analytics')
ON CONFLICT (role_key) DO UPDATE SET
  role_name = EXCLUDED.role_name,
  description = EXCLUDED.description;

-- Reference Seed 2: 12 Official Item Categories
INSERT INTO public.item_categories (name, slug, is_sensitive, icon_name, description) VALUES
  ('Mobile Phones', 'mobile-phones', true, 'Smartphone', 'Smartphones, feature phones, SIM trays, and mobile cases'),
  ('Wallets', 'wallets', true, 'Wallet', 'Leather wallets, purses, cardholders, and coin pouches'),
  ('ID Cards', 'id-cards', true, 'IdCard', 'College ID cards, library passes, Aadhaar, PAN, and transit passes'),
  ('Books', 'books', false, 'BookOpen', 'Textbooks, lab manuals, engineering notebooks, and registers'),
  ('Bags', 'bags', false, 'Briefcase', 'Backpacks, laptop sleeves, handbags, and tote bags'),
  ('Keys', 'keys', false, 'KeyRound', 'Room keys, hostel keys, vehicle keys, and keychains'),
  ('Watches', 'watches', false, 'Watch', 'Wristwatches, analog watches, and smartwatches'),
  ('Electronics', 'electronics', false, 'Laptop', 'Calculators, earphones, chargers, USB drives, and laptops'),
  ('Clothing', 'clothing', false, 'Shirt', 'Jackets, sweaters, scarves, caps, and umbrellas'),
  ('Documents', 'documents', true, 'FileText', 'Certificates, hall tickets, folders, and exam records'),
  ('Jewellery', 'jewellery', true, 'Gem', 'Rings, chains, earrings, and bracelets'),
  ('Other', 'other', false, 'Package', 'Water bottles, spectacles, stationery, and miscellaneous belongings')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  is_sensitive = EXCLUDED.is_sensitive,
  icon_name = EXCLUDED.icon_name,
  description = EXCLUDED.description;
