import { AdminActionRecord, Category, ContactMessageRecord } from '../types.ts';
import { requireSupabase } from './supabaseClient.ts';

export interface AdminUserRow {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role_id: string;
  role_name: string;
  institution_name: string;
  is_active: boolean;
  created_at: string;
}

export interface AdminItemRow {
  id: string;
  item_type: 'lost' | 'found';
  item_code: string;
  item_name: string;
  location: string;
  item_date: string;
  status: string;
  is_approved: boolean;
  reporter_name: string;
  category_name: string;
}

export async function getAdminOverview(): Promise<{
  kpis: {
    totalUsers: number;
    totalLost: number;
    totalFound: number;
    pendingClaims: number;
    recoveredItems: number;
    unclaimedItems: number;
  };
  recentActions: AdminActionRecord[];
  contactMessages: ContactMessageRecord[];
}> {
  const client = requireSupabase();

  const [usersRes, lostRes, foundRes, pendingRes, recLostRes, retFoundRes, unclaimedRes, actionsRes, contactRes] =
    await Promise.all([
      client.from('profiles').select('id', { count: 'exact', head: true }),
      client.from('lost_items').select('id', { count: 'exact', head: true }),
      client.from('found_items').select('id', { count: 'exact', head: true }),
      client.from('claims').select('id', { count: 'exact', head: true }).in('status', ['Pending', 'Under Review']),
      client.from('lost_items').select('id', { count: 'exact', head: true }).eq('status', 'Recovered'),
      client.from('found_items').select('id', { count: 'exact', head: true }).eq('status', 'Returned'),
      client.from('found_items').select('id', { count: 'exact', head: true }).eq('status', 'Unclaimed'),
      client
        .from('admin_actions')
        .select('id, admin_id, action_type, target_type, target_id, details, created_at, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(30),
      client
        .from('contact_messages')
        .select('id, name, email, subject, message, created_at')
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  const recentActions: AdminActionRecord[] = (actionsRes.data || []).map((row: Record<string, unknown>) => {
    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: String(row.id),
      admin_id: String(row.admin_id),
      admin_name: (prof as { full_name?: string } | null)?.full_name || 'Administrator',
      action_type: String(row.action_type),
      target_type: String(row.target_type),
      target_id: String(row.target_id),
      details: String(row.details),
      created_at: String(row.created_at),
    };
  });

  const contactMessages: ContactMessageRecord[] = (contactRes.data || []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    subject: String(row.subject),
    message: String(row.message),
    created_at: String(row.created_at),
  }));

  return {
    kpis: {
      totalUsers: usersRes.count || 0,
      totalLost: lostRes.count || 0,
      totalFound: foundRes.count || 0,
      pendingClaims: pendingRes.count || 0,
      recoveredItems: (recLostRes.count || 0) + (retFoundRes.count || 0),
      unclaimedItems: unclaimedRes.count || 0,
    },
    recentActions,
    contactMessages,
  };
}

export async function getAllUsers(): Promise<AdminUserRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id, full_name, email, mobile, role_id, institution_name, is_active, created_at, user_roles(role_name)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((row: Record<string, unknown>) => {
    const roleObj = Array.isArray(row.user_roles) ? row.user_roles[0] : row.user_roles;
    return {
      id: String(row.id),
      full_name: String(row.full_name),
      email: String(row.email),
      mobile: String(row.mobile || ''),
      role_id: String(row.role_id),
      role_name: (roleObj as { role_name?: string } | null)?.role_name || 'Member',
      institution_name: String(row.institution_name || ''),
      is_active: Boolean(row.is_active),
      created_at: String(row.created_at),
    };
  });
}

export async function adminUpdateUser(
  userId: string,
  payload: { role_id?: string; is_active?: boolean }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_update_user', {
    p_user_id: userId,
    p_role_id: payload.role_id || null,
    p_is_active: typeof payload.is_active === 'boolean' ? payload.is_active : null,
  });
  if (error) throw new Error(error.message);
}

export async function getAllAdminItems(): Promise<AdminItemRow[]> {
  const client = requireSupabase();
  const [lostRes, foundRes] = await Promise.all([
    client
      .from('lost_items_public')
      .select('id, item_code, item_name, item_location, item_date, status, is_approved, reporter_name, category_name, created_at')
      .order('created_at', { ascending: false }),
    client
      .from('found_items_public')
      .select('id, item_code, item_name, item_location, item_date, status, is_approved, reporter_name, category_name, created_at')
      .order('created_at', { ascending: false }),
  ]);

  if (lostRes.error) throw new Error(lostRes.error.message);
  if (foundRes.error) throw new Error(foundRes.error.message);

  const combined: Array<AdminItemRow & { created_at: string }> = [
    ...(lostRes.data || []).map((r) => ({
      id: String(r.id),
      item_type: 'lost' as const,
      item_code: String(r.item_code),
      item_name: String(r.item_name),
      location: String(r.item_location),
      item_date: String(r.item_date),
      status: String(r.status),
      is_approved: Boolean(r.is_approved),
      reporter_name: String(r.reporter_name),
      category_name: String(r.category_name),
      created_at: String(r.created_at),
    })),
    ...(foundRes.data || []).map((r) => ({
      id: String(r.id),
      item_type: 'found' as const,
      item_code: String(r.item_code),
      item_name: String(r.item_name),
      location: String(r.item_location),
      item_date: String(r.item_date),
      status: String(r.status),
      is_approved: Boolean(r.is_approved),
      reporter_name: String(r.reporter_name),
      category_name: String(r.category_name),
      created_at: String(r.created_at),
    })),
  ];

  combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return combined;
}

export async function adminModerateItem(
  itemType: 'lost' | 'found',
  itemId: string,
  payload: { is_approved?: boolean; status?: string }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_moderate_item', {
    p_item_type: itemType,
    p_item_id: itemId,
    p_is_approved: typeof payload.is_approved === 'boolean' ? payload.is_approved : null,
    p_status: payload.status || null,
  });
  if (error) throw new Error(error.message);
}

export async function adminDeleteItem(itemType: 'lost' | 'found', itemId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('admin_delete_item', {
    p_item_type: itemType,
    p_item_id: itemId,
  });
  if (error) throw new Error(error.message);
}

export async function createCategory(input: {
  name: string;
  description: string;
  icon_name: string;
  is_sensitive: boolean;
}): Promise<Category> {
  const client = requireSupabase();
  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const { data, error } = await client
    .from('item_categories')
    .insert({
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      icon_name: input.icon_name,
      is_sensitive: input.is_sensitive,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Category;
}

export async function updateCategory(
  id: string,
  input: { name?: string; description?: string; icon_name?: string; is_sensitive?: boolean }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('item_categories').update(input).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteCategory(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('item_categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function getAnalyticsData(): Promise<{
  summary: {
    totalLost: number;
    totalFound: number;
    totalRecovered: number;
    pendingClaims: number;
    unclaimedItems: number;
    recoveryRate: number;
  };
  byCategory: Array<{ name: string; lost_count: number; found_count: number }>;
  byLocation: Array<{ location: string; report_count: number }>;
  monthlyTrend: Array<{ month: string; lost_count: number; found_count: number }>;
}> {
  const client = requireSupabase();

  const [catsRes, lostRes, foundRes, pendingClaimsRes] = await Promise.all([
    client.from('item_categories').select('id, name').order('name', { ascending: true }),
    client.from('lost_items').select('category_id, lost_location, lost_date, status'),
    client.from('found_items').select('category_id, found_location, found_date, status'),
    client.from('claims').select('id', { count: 'exact', head: true }).in('status', ['Pending', 'Under Review']),
  ]);

  const categories = catsRes.data || [];
  const lost = lostRes.data || [];
  const found = foundRes.data || [];

  const totalLost = lost.length;
  const totalFound = found.length;
  const recoveredLost = lost.filter((r) => r.status === 'Recovered').length;
  const returnedFound = found.filter((r) => r.status === 'Returned').length;
  const totalRecovered = recoveredLost + returnedFound;
  const unclaimedItems = found.filter((r) => r.status === 'Unclaimed').length;
  const totalItems = totalLost + totalFound;
  const recoveryRate = totalItems > 0 ? Math.round((totalRecovered / totalItems) * 100) : 0;

  const byCategory = categories.map((cat) => ({
    name: cat.name,
    lost_count: lost.filter((l) => l.category_id === cat.id).length,
    found_count: found.filter((f) => f.category_id === cat.id).length,
  }));

  const locationMap = new Map<string, number>();
  for (const l of lost) {
    const loc = (l.lost_location || 'Unknown').trim();
    locationMap.set(loc, (locationMap.get(loc) || 0) + 1);
  }
  for (const f of found) {
    const loc = (f.found_location || 'Unknown').trim();
    locationMap.set(loc, (locationMap.get(loc) || 0) + 1);
  }
  const byLocation = Array.from(locationMap.entries())
    .map(([location, report_count]) => ({ location, report_count }))
    .sort((a, b) => b.report_count - a.report_count)
    .slice(0, 8);

  const monthMap = new Map<string, { lost_count: number; found_count: number }>();
  for (const l of lost) {
    const m = (l.lost_date || '').slice(0, 7) || 'Unknown';
    const cur = monthMap.get(m) || { lost_count: 0, found_count: 0 };
    cur.lost_count++;
    monthMap.set(m, cur);
  }
  for (const f of found) {
    const m = (f.found_date || '').slice(0, 7) || 'Unknown';
    const cur = monthMap.get(m) || { lost_count: 0, found_count: 0 };
    cur.found_count++;
    monthMap.set(m, cur);
  }
  const monthlyTrend = Array.from(monthMap.entries())
    .map(([month, counts]) => ({ month, ...counts }))
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);

  return {
    summary: {
      totalLost,
      totalFound,
      totalRecovered,
      pendingClaims: pendingClaimsRes.count || 0,
      unclaimedItems,
      recoveryRate,
    },
    byCategory,
    byLocation,
    monthlyTrend,
  };
}
