import { createClient, SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const looksLikeValidUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(rawUrl) || /^https?:\/\/.+/.test(rawUrl);

export const isSupabaseConfigured = Boolean(
  rawUrl &&
    rawAnonKey &&
    looksLikeValidUrl &&
    !rawUrl.includes('YOUR_SUPABASE') &&
    !rawAnonKey.includes('YOUR_SUPABASE')
);

export const supabaseConfigStatus = {
  urlConfigured: Boolean(rawUrl && looksLikeValidUrl),
  keyConfigured: Boolean(rawAnonKey),
  isConfigured: isSupabaseConfigured,
};

let clientInstance: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  clientInstance = createClient(rawUrl, rawAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase = clientInstance;

export function requireSupabase(): SupabaseClient {
  if (!clientInstance) {
    throw new Error(
      'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file and restart the development server.'
    );
  }
  return clientInstance;
}
