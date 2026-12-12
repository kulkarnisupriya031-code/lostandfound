import {
  ClaimRecord,
  ItemDetail,
  ItemImageRecord,
  ItemSummary,
  MatchCandidate,
  RecoveryRecord,
  UserProfile,
} from '../types.ts';
import { isCustodianRole } from '../utils/roles.ts';
import { getAuthorizedClaims } from './claimsService.ts';
import { findMatchesForSource } from './matchingService.ts';
import { uploadItemPhoto } from './storageService.ts';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabaseClient.ts';

function mapPublicRow(row: Record<string, unknown>, type: 'lost' | 'found'): ItemSummary {
  return {
    id: String(row.id),
    item_type: type,
    item_code: String(row.item_code || ''),
    user_id: String(row.user_id || ''),
    reporter_name: String(row.reporter_name || 'Community Member'),
    reporter_role: String(row.reporter_role || 'Member'),
    reporter_institution: row.reporter_institution ? String(row.reporter_institution) : undefined,
    category_id: String(row.category_id || ''),
    category_name: String(row.category_name || ''),
    is_sensitive: Boolean(row.is_sensitive),
    item_name: String(row.item_name || ''),
    description: String(row.description || ''),
    item_date: String(row.item_date || ''),
    item_location: String(row.item_location || ''),
    storage_location: row.storage_location ? String(row.storage_location) : null,
    finder_name: row.finder_name ? String(row.finder_name) : null,
    contact_preference: String(row.contact_preference || 'Platform Messages'),
    status: String(row.status || ''),
    is_approved: Boolean(row.is_approved),
    photo_url: row.photo_url ? String(row.photo_url) : null,
    created_at: String(row.created_at || ''),
  };
}

export interface BrowseQueryParams {
  type: 'all' | 'lost' | 'found';
  q?: string;
  categoryId?: string;
  location?: string;
  date?: string;
  status?: string;
  sort?: 'newest' | 'oldest' | 'name';
  includeClosed?: boolean;
  page?: number;
  limit?: number;
}

async function queryView(
  viewName: 'lost_items_public' | 'found_items_public',
  itemType: 'lost' | 'found',
  params: BrowseQueryParams
): Promise<ItemSummary[]> {
  if (!supabase) return [];
  let query = supabase.from(viewName).select('*').eq('is_approved', true);

  if (params.categoryId) {
    query = query.eq('category_id', params.categoryId);
  }
  if (params.location?.trim()) {
    query = query.ilike('item_location', `%${params.location.trim()}%`);
  }
  if (params.date) {
    query = query.eq('item_date', params.date);
  }
  if (params.status) {
    query = query.eq('status', params.status);
  } else if (!params.includeClosed) {
    if (itemType === 'lost') {
      query = query.in('status', ['Active', 'Possible Match']);
    } else {
      query = query.in('status', ['Available', 'Claim Pending', 'Verified']);
    }
  }
  if (params.q?.trim()) {
    const term = params.q.trim().replace(/,/g, ' ');
    query = query.or(
      `item_name.ilike.%${term}%,description.ilike.%${term}%,item_code.ilike.%${term}%,item_location.ilike.%${term}%`
    );
  }

  const { data, error } = await query.order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (data || []).map((r) => mapPublicRow(r as Record<string, unknown>, itemType));
}

export async function browseItems(params: BrowseQueryParams): Promise<{
  items: ItemSummary[];
  total: number;
  totalPages: number;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { items: [], total: 0, totalPages: 1 };
  }

  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, params.limit || 9);

  let combined: ItemSummary[] = [];
  if (params.type === 'lost') {
    combined = await queryView('lost_items_public', 'lost', params);
  } else if (params.type === 'found') {
    combined = await queryView('found_items_public', 'found', params);
  } else {
    const [lostRows, foundRows] = await Promise.all([
      queryView('lost_items_public', 'lost', params),
      queryView('found_items_public', 'found', params),
    ]);
    combined = [...lostRows, ...foundRows];
  }

  if (params.sort === 'oldest') {
    combined.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  } else if (params.sort === 'name') {
    combined.sort((a, b) => a.item_name.localeCompare(b.item_name));
  } else {
    combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const total = combined.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return {
    items: combined.slice(start, start + limit),
    total,
    totalPages,
  };
}

export async function getRecentItems(type: 'lost' | 'found', limit = 3): Promise<ItemSummary[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const viewName = type === 'lost' ? 'lost_items_public' : 'found_items_public';
  const activeStatuses = type === 'lost' ? ['Active', 'Possible Match'] : ['Available', 'Claim Pending', 'Verified'];

  const { data, error } = await supabase
    .from(viewName)
    .select('*')
    .eq('is_approved', true)
    .in('status', activeStatuses)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data || []).map((r) => mapPublicRow(r as Record<string, unknown>, type));
}

export async function getItemDetail(
  type: 'lost' | 'found',
  id: string,
  currentUser: UserProfile | null
): Promise<{
  item: ItemDetail;
  images: ItemImageRecord[];
  matches: MatchCandidate[];
  claimsCount: number;
  myClaim: { id: string; claim_code: string; status: string; created_at: string } | null;
  recoveryRecord: RecoveryRecord | null;
}> {
  const client = requireSupabase();
  const viewName = type === 'lost' ? 'lost_items_public' : 'found_items_public';

  const { data: row, error } = await client.from(viewName).select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) throw new Error('Item record not found or currently hidden.');

  const isOwner = Boolean(currentUser && currentUser.id === row.user_id);
  const canManage = Boolean(
    currentUser &&
      (isOwner ||
        currentUser.role_key === 'administrator' ||
        (type === 'found' && isCustodianRole(currentUser.role_key)))
  );

  const item: ItemDetail = {
    id: String(row.id),
    item_type: type,
    item_code: String(row.item_code),
    user_id: String(row.user_id),
    reporter_name: String(row.reporter_name || 'Community Member'),
    reporter_role: String(row.reporter_role || 'Member'),
    reporter_institution: String(row.reporter_institution || ''),
    category_id: String(row.category_id),
    category_name: String(row.category_name),
    is_sensitive: Boolean(row.is_sensitive),
    item_name: String(row.item_name),
    description: String(row.description),
    item_date: String(row.item_date),
    item_location: String(row.item_location),
    storage_location: row.storage_location ? String(row.storage_location) : null,
    finder_name: row.finder_name ? String(row.finder_name) : null,
    identifying_details: row.identifying_details ? String(row.identifying_details) : null,
    private_verification_notes: row.private_verification_notes ? String(row.private_verification_notes) : null,
    additional_notes: row.additional_notes ? String(row.additional_notes) : null,
    contact_preference: String(row.contact_preference || 'Platform Messages'),
    status: String(row.status),
    is_approved: Boolean(row.is_approved),
    created_at: String(row.created_at),
    is_owner: isOwner,
    can_manage: canManage,
  };

  const [imagesRes, matches, myClaimsRes, recoveryRes, claimsCountRpc] = await Promise.all([
    client
      .from('item_images')
      .select('id, item_type, item_id, storage_path, public_url, created_at')
      .eq('item_type', type)
      .eq('item_id', id)
      .order('created_at', { ascending: true }),
    findMatchesForSource({
      item_type: type,
      category_id: item.category_id,
      item_name: item.item_name,
      description: item.description,
      item_location: item.item_location,
      item_date: item.item_date,
    }),
    currentUser
      ? client
          .from('claims')
          .select('id, claim_code, status, created_at')
          .eq('item_type', type)
          .eq('item_id', id)
          .eq('claimant_id', currentUser.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    client.rpc('get_item_recovery_record', { p_item_type: type, p_item_id: id }),
    client.rpc('get_item_claims_count', { p_item_type: type, p_item_id: id }),
  ]);

  let claimsCount = 0;
  if (!claimsCountRpc.error && claimsCountRpc.data !== null && claimsCountRpc.data !== undefined) {
    claimsCount = Number(claimsCountRpc.data || 0);
  } else if (currentUser) {
    const { count } = await client
      .from('claims')
      .select('id', { count: 'exact', head: true })
      .eq('item_type', type)
      .eq('item_id', id);
    claimsCount = count || 0;
  }

  let images = (!imagesRes.error && imagesRes.data ? imagesRes.data : []) as ItemImageRecord[];
  if (images.length === 0 && row.photo_url) {
    images = [
      {
        id: `fallback-${id}`,
        item_type: type,
        item_id: id,
        storage_path: '',
        public_url: String(row.photo_url),
        created_at: item.created_at,
      },
    ];
  }

  const recoveryRow = Array.isArray(recoveryRes.data) ? recoveryRes.data[0] : null;

  return {
    item,
    images,
    matches,
    claimsCount,
    myClaim: myClaimsRes.data && myClaimsRes.data.length > 0 ? myClaimsRes.data[0] : null,
    recoveryRecord: recoveryRow ? (recoveryRow as RecoveryRecord) : null,
  };
}

export async function createLostItem(
  userId: string,
  payload: {
    item_name: string;
    category_id: string;
    description: string;
    lost_date: string;
    lost_location: string;
    identifying_details?: string;
    contact_preference: string;
    additional_notes?: string;
  },
  photoFile: File | null
): Promise<{ id: string; item_code: string; matches: MatchCandidate[] }> {
  const client = requireSupabase();

  const { data: inserted, error } = await client
    .from('lost_items')
    .insert({
      user_id: userId,
      category_id: payload.category_id,
      item_name: payload.item_name.trim(),
      description: payload.description.trim(),
      lost_date: payload.lost_date,
      lost_location: payload.lost_location.trim(),
      identifying_details: payload.identifying_details?.trim() || null,
      contact_preference: payload.contact_preference,
      additional_notes: payload.additional_notes?.trim() || null,
      status: 'Active',
    })
    .select('id, item_code')
    .single();

  if (error || !inserted) throw new Error(error?.message || 'Could not create lost item report.');

  if (photoFile) {
    const uploaded = await uploadItemPhoto(userId, 'lost', inserted.id, photoFile);
    const { error: imgErr } = await client.from('item_images').insert({
      item_type: 'lost',
      item_id: inserted.id,
      storage_path: uploaded.storagePath,
      public_url: uploaded.publicUrl,
      uploaded_by: userId,
    });
    if (imgErr) throw new Error(imgErr.message);
  }

  const matches = await findMatchesForSource({
    item_type: 'lost',
    category_id: payload.category_id,
    item_name: payload.item_name,
    description: payload.description,
    item_location: payload.lost_location,
    item_date: payload.lost_date,
  });

  if (matches.length > 0) {
    await client.from('lost_items').update({ status: 'Possible Match' }).eq('id', inserted.id);
    try {
      await client.rpc('notify_possible_matches', {
        p_source_type: 'lost',
        p_source_id: inserted.id,
        p_target_ids: matches.map((m) => m.id),
      });
    } catch {
      // Non-fatal if migration 004 RPC is not yet applied
    }
  }

  return {
    id: inserted.id,
    item_code: inserted.item_code,
    matches,
  };
}

export async function createFoundItem(
  userId: string,
  payload: {
    item_name: string;
    category_id: string;
    description: string;
    found_date: string;
    found_location: string;
    storage_location: string;
    finder_name: string;
    contact_preference: string;
    private_verification_notes?: string;
  },
  photoFile: File | null
): Promise<{ id: string; item_code: string; matches: MatchCandidate[] }> {
  const client = requireSupabase();

  const { data: inserted, error } = await client
    .from('found_items')
    .insert({
      user_id: userId,
      category_id: payload.category_id,
      item_name: payload.item_name.trim(),
      description: payload.description.trim(),
      found_date: payload.found_date,
      found_location: payload.found_location.trim(),
      storage_location: payload.storage_location.trim(),
      finder_name: payload.finder_name.trim(),
      contact_preference: payload.contact_preference,
      private_verification_notes: payload.private_verification_notes?.trim() || null,
      status: 'Available',
    })
    .select('id, item_code')
    .single();

  if (error || !inserted) throw new Error(error?.message || 'Could not create found item report.');

  if (photoFile) {
    const uploaded = await uploadItemPhoto(userId, 'found', inserted.id, photoFile);
    const { error: imgErr } = await client.from('item_images').insert({
      item_type: 'found',
      item_id: inserted.id,
      storage_path: uploaded.storagePath,
      public_url: uploaded.publicUrl,
      uploaded_by: userId,
    });
    if (imgErr) throw new Error(imgErr.message);
  }

  const matches = await findMatchesForSource({
    item_type: 'found',
    category_id: payload.category_id,
    item_name: payload.item_name,
    description: payload.description,
    item_location: payload.found_location,
    item_date: payload.found_date,
  });

  if (matches.length > 0) {
    try {
      await client.rpc('notify_possible_matches', {
        p_source_type: 'found',
        p_source_id: inserted.id,
        p_target_ids: matches.map((m) => m.id),
      });
    } catch {
      // Non-fatal if migration 004 RPC is not yet applied
    }
  }

  return {
    id: inserted.id,
    item_code: inserted.item_code,
    matches,
  };
}

export async function updateLostItem(
  id: string,
  patch: { item_name?: string; lost_location?: string; status?: string }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('lost_items').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateFoundItem(
  id: string,
  patch: { item_name?: string; storage_location?: string; status?: string }
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('found_items').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteOwnItem(type: 'lost' | 'found', id: string): Promise<void> {
  const client = requireSupabase();
  const rpcRes = await client.rpc('delete_own_item', {
    p_item_type: type,
    p_item_id: id,
  });
  if (!rpcRes.error) return;

  await client.from('item_images').delete().eq('item_type', type).eq('item_id', id);
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const { error } = await client.from(table).delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export interface DashboardSummaryData {
  myLost: Array<{
    id: string;
    item_code: string;
    item_name: string;
    category_name: string;
    lost_date: string;
    lost_location: string;
    status: string;
  }>;
  myFound: Array<{
    id: string;
    item_code: string;
    item_name: string;
    category_name: string;
    found_date: string;
    found_location: string;
    storage_location: string;
    status: string;
  }>;
  myClaims: ClaimRecord[];
  myRecoveries: RecoveryRecord[];
  roleQueue: {
    managedFound: Array<{
      id: string;
      item_code: string;
      item_name: string;
      category_name: string;
      found_date: string;
      found_location: string;
      storage_location: string;
      reporter_name: string;
      status: string;
    }>;
    pendingClaims: ClaimRecord[];
    handovers: RecoveryRecord[];
  };
}

async function fetchRecoveriesWithFallback(
  scope: 'mine' | 'custodian',
  user: UserProfile
): Promise<RecoveryRecord[]> {
  const client = requireSupabase();
  const rpcRes = await client.rpc('get_dashboard_recoveries', { p_scope: scope });
  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    return rpcRes.data.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      item_type: (r.item_type === 'lost' ? 'lost' : 'found') as 'lost' | 'found',
      item_id: String(r.item_id),
      item_code: r.item_code ? String(r.item_code) : '',
      item_name: r.item_name ? String(r.item_name) : 'Recovered Item',
      claim_id: r.claim_id ? String(r.claim_id) : null,
      owner_id: r.owner_id ? String(r.owner_id) : null,
      owner_name: r.owner_name ? String(r.owner_name) : null,
      handover_by: String(r.handover_by),
      handover_by_name: r.handover_by_name ? String(r.handover_by_name) : 'Custodian Staff',
      handover_notes: r.handover_notes ? String(r.handover_notes) : null,
      recovered_at: String(r.recovered_at),
    }));
  }

  let query = client
    .from('recovery_records')
    .select('id, item_type, item_id, claim_id, owner_id, handover_by, handover_notes, recovered_at')
    .order('recovered_at', { ascending: false })
    .limit(50);

  if (scope === 'mine') {
    query = query.or(`owner_id.eq.${user.id},handover_by.eq.${user.id}`);
  }

  const { data } = await query;
  return (data || []).map((r) => ({
    id: r.id,
    item_type: r.item_type,
    item_id: r.item_id,
    claim_id: r.claim_id,
    owner_id: r.owner_id,
    owner_name: null,
    handover_by: r.handover_by,
    handover_by_name: r.handover_by === user.id ? user.full_name : 'Custodian Staff',
    handover_notes: r.handover_notes,
    recovered_at: r.recovered_at,
  }));
}

export async function getDashboardSummary(user: UserProfile): Promise<DashboardSummaryData> {
  const client = requireSupabase();
  const custodian = isCustodianRole(user.role_key);

  const [myLostRes, myFoundRes, allClaims, myRecoveries, custodianFoundRes, handovers] = await Promise.all([
    client
      .from('lost_items_public')
      .select('id, item_code, item_name, category_name, item_date, item_location, status')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    client
      .from('found_items_public')
      .select('id, item_code, item_name, category_name, item_date, item_location, storage_location, status')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    getAuthorizedClaims(),
    fetchRecoveriesWithFallback('mine', user),
    custodian
      ? client
          .from('found_items_public')
          .select('id, item_code, item_name, category_name, item_date, item_location, storage_location, reporter_name, status')
          .order('created_at', { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] }),
    custodian ? fetchRecoveriesWithFallback('custodian', user) : Promise.resolve([] as RecoveryRecord[]),
  ]);

  const myClaims = allClaims.filter((c) => c.claimant_id === user.id);
  const pendingClaims = allClaims.filter(
    (c) => (c.status === 'Pending' || c.status === 'Under Review') && c.claimant_id !== user.id
  );

  return {
    myLost: (myLostRes.data || []).map((r) => ({
      id: r.id,
      item_code: r.item_code,
      item_name: r.item_name,
      category_name: r.category_name,
      lost_date: r.item_date,
      lost_location: r.item_location,
      status: r.status,
    })),
    myFound: (myFoundRes.data || []).map((r) => ({
      id: r.id,
      item_code: r.item_code,
      item_name: r.item_name,
      category_name: r.category_name,
      found_date: r.item_date,
      found_location: r.item_location,
      storage_location: r.storage_location || '',
      status: r.status,
    })),
    myClaims,
    myRecoveries,
    roleQueue: {
      managedFound: (custodianFoundRes.data || []).map((r) => ({
        id: r.id,
        item_code: r.item_code,
        item_name: r.item_name,
        category_name: r.category_name,
        found_date: r.item_date,
        found_location: r.item_location,
        storage_location: r.storage_location || '',
        reporter_name: r.reporter_name || '',
        status: r.status,
      })),
      pendingClaims,
      handovers,
    },
  };
}
