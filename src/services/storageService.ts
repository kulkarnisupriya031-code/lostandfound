import { requireSupabase } from './supabaseClient.ts';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const BUCKET_NAME = 'item-images';

export async function uploadItemPhoto(
  userId: string,
  itemType: 'lost' | 'found',
  itemId: string,
  file: File
): Promise<{ storagePath: string; publicUrl: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, and WebP photographs are allowed.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Photograph size must be 5 MB or less.');
  }

  const supabase = requireSupabase();
  const safeExt = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const filePath = `${userId}/${itemType}/${itemId}-${Date.now()}.${safeExt}`;

  const { error: uploadError } = await supabase.storage.from(BUCKET_NAME).upload(filePath, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false,
  });

  if (uploadError) {
    throw new Error(`Photo upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
  return {
    storagePath: filePath,
    publicUrl: data.publicUrl,
  };
}

export async function removeItemPhoto(storagePath: string): Promise<void> {
  const supabase = requireSupabase();
  await supabase.storage.from(BUCKET_NAME).remove([storagePath]);
}
