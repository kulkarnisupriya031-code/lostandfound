import {
  Category,
  CommunityStats,
  RoleKey,
  UserProfile,
  UserRoleOption,
} from '../types.ts';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabaseClient.ts';

interface ProfileRowJoined {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role_id: string;
  institution_name: string;
  is_active: boolean;
  created_at: string;
  user_roles: { role_key: RoleKey; role_name: string } | Array<{ role_key: RoleKey; role_name: string }> | null;
}

function mapProfile(row: ProfileRowJoined): UserProfile {
  const roleObj = Array.isArray(row.user_roles) ? row.user_roles[0] : row.user_roles;
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    mobile: row.mobile,
    role_id: row.role_id,
    role_key: roleObj?.role_key || 'general_user',
    role_name: roleObj?.role_name || 'General User',
    institution_name: row.institution_name,
    is_active: row.is_active,
    created_at: row.created_at,
  };
}

export async function fetchRoles(): Promise<UserRoleOption[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('user_roles')
    .select('id, role_key, role_name, description')
    .order('role_name', { ascending: true });
  if (!error && data && data.length > 0) {
    return data as UserRoleOption[];
  }
  const rpcRes = await supabase.rpc('get_user_roles');
  if (rpcRes.error || !rpcRes.data) return [];
  return rpcRes.data as UserRoleOption[];
}

export async function fetchCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('item_categories')
    .select('id, name, slug, is_sensitive, icon_name, description')
    .order('name', { ascending: true });
  if (!error && data) {
    return data as Category[];
  }
  return fetchCategoryCounts();
}

export async function fetchCategoryCounts(): Promise<Category[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.rpc('get_category_counts');
  if (error) throw new Error(error.message);
  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    is_sensitive: Boolean(row.is_sensitive),
    icon_name: String(row.icon_name || 'Package'),
    description: String(row.description || ''),
    active_lost: Number(row.active_lost || 0),
    active_found: Number(row.active_found || 0),
  }));
}

export async function fetchCommunityStats(): Promise<CommunityStats | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('get_public_stats');
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    totalLost: Number(data.totalLost || 0),
    totalFound: Number(data.totalFound || 0),
    totalRecovered: Number(data.totalRecovered || 0),
    activeMembers: Number(data.activeMembers || 0),
    pendingClaims: Number(data.pendingClaims || 0),
  };
}

export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, mobile, role_id, institution_name, is_active, created_at, user_roles(role_key, role_name)')
    .eq('id', session.user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!data) {
    const meta = session.user.user_metadata || {};
    await supabase.rpc('ensure_user_profile', {
      p_full_name: meta.full_name || null,
      p_mobile: meta.mobile || '',
      p_role_key: meta.role_key || 'general_user',
      p_institution_name: meta.institution_name || 'Basaveshwar Engineering College, Bagalkote',
    });

    const { data: retryData, error: retryErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, mobile, role_id, institution_name, is_active, created_at, user_roles(role_key, role_name)')
      .eq('id', session.user.id)
      .maybeSingle();

    if (retryErr || !retryData) return null;
    const profile = mapProfile(retryData as ProfileRowJoined);
    if (!profile.is_active) {
      await supabase.auth.signOut();
      throw new Error('Your account has been deactivated by an administrator.');
    }
    return profile;
  }

  const profile = mapProfile(data as ProfileRowJoined);
  if (!profile.is_active) {
    await supabase.auth.signOut();
    throw new Error('Your account has been deactivated by an administrator.');
  }
  return profile;
}

export async function signUpWithEmail(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  roleKey: Exclude<RoleKey, 'administrator'>;
  institutionName: string;
}): Promise<{ requiresEmailConfirmation: boolean; user: UserProfile | null }> {
  const client = requireSupabase();
  const safeRole = input.roleKey === ('administrator' as string) ? 'general_user' : input.roleKey;

  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
      data: {
        full_name: input.fullName.trim(),
        mobile: input.mobile.trim(),
        role_key: safeRole,
        institution_name:
          input.institutionName.trim() || 'Basaveshwar Engineering College, Bagalkote',
      },
    },
  });

  if (error) throw new Error(error.message);

  if (!data.session) {
    return { requiresEmailConfirmation: true, user: null };
  }

  const profile = await getCurrentUserProfile();
  return { requiresEmailConfirmation: false, user: profile };
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message);

  const profile = await getCurrentUserProfile();
  if (!profile) {
    throw new Error('Unable to load user profile after sign in.');
  }
  return profile;
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function sendPasswordReset(email: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/forgot-password?mode=reset`,
  });
  if (error) throw new Error(error.message);
}

export async function updatePassword(newPassword: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function updateOwnProfile(input: {
  fullName: string;
  mobile: string;
  institutionName: string;
}): Promise<UserProfile> {
  const client = requireSupabase();
  const {
    data: { session },
  } = await client.auth.getSession();
  if (!session?.user) throw new Error('Authentication required.');

  const { error } = await client
    .from('profiles')
    .update({
      full_name: input.fullName.trim(),
      mobile: input.mobile.trim(),
      institution_name: input.institutionName.trim(),
    })
    .eq('id', session.user.id);

  if (error) throw new Error(error.message);

  const updated = await getCurrentUserProfile();
  if (!updated) throw new Error('Profile reload failed.');
  return updated;
}

export async function checkAdminExists(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return true;
  const { data, error } = await supabase.rpc('admin_exists');
  if (error) return true;
  return Boolean(data);
}

export async function claimFirstAdministrator(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  institutionName?: string;
}): Promise<{ requiresEmailConfirmation: boolean; user: UserProfile | null }> {
  const client = requireSupabase();

  // Check if user is already signed in; if not, sign in or create auth user first
  const {
    data: { session },
  } = await client.auth.getSession();

  if (!session?.user) {
    const signUpRes = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: input.fullName.trim(),
          mobile: input.mobile.trim(),
          role_key: 'general_user',
          institution_name: input.institutionName || 'Basaveshwar Engineering College, Bagalkote',
        },
      },
    });
    if (signUpRes.error) {
      // If already registered, try signing in with password
      if (signUpRes.error.message.toLowerCase().includes('already registered')) {
        const signInRes = await client.auth.signInWithPassword({
          email: input.email.trim(),
          password: input.password,
        });
        if (signInRes.error) throw new Error(signInRes.error.message);
      } else {
        throw new Error(signUpRes.error.message);
      }
    } else if (!signUpRes.data.session) {
      return { requiresEmailConfirmation: true, user: null };
    }
  }

  const { error: claimErr } = await client.rpc('claim_first_administrator', {
    p_full_name: input.fullName.trim(),
    p_mobile: input.mobile.trim(),
    p_institution_name: input.institutionName || 'Basaveshwar Engineering College, Bagalkote',
  });

  if (claimErr) throw new Error(claimErr.message);

  const profile = await getCurrentUserProfile();
  return { requiresEmailConfirmation: false, user: profile };
}
