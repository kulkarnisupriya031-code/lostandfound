import { ItemSummary, MatchCandidate } from '../types.ts';
import { computeMatches, MatchSource } from '../utils/matching.ts';
import { isSupabaseConfigured, supabase } from './supabaseClient.ts';

export async function findMatchesForSource(source: MatchSource): Promise<MatchCandidate[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const oppositeTable = source.item_type === 'lost' ? 'found_items_public' : 'lost_items_public';
  const activeStatuses = source.item_type === 'lost' ? ['Available', 'Claim Pending'] : ['Active', 'Possible Match'];

  const { data, error } = await supabase
    .from(oppositeTable)
    .select('*')
    .in('status', activeStatuses)
    .eq('is_approved', true)
    .order('created_at', { ascending: false })
    .limit(120);

  if (error || !data) return [];

  const candidates: ItemSummary[] = (data as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    item_type: source.item_type === 'lost' ? 'found' : 'lost',
    item_code: String(row.item_code || ''),
    user_id: String(row.user_id || ''),
    reporter_name: String(row.reporter_name || ''),
    reporter_role: String(row.reporter_role || ''),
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
  }));

  return computeMatches(source, candidates);
}

export async function getMyMatchGroups(userId: string): Promise<
  Array<{
    source_type: 'lost' | 'found';
    source: { id: string; item_code: string; item_name: string; category_name: string; status: string };
    matches: MatchCandidate[];
  }>
> {
  if (!isSupabaseConfigured || !supabase) return [];

  const [lostRes, foundRes] = await Promise.all([
    supabase
      .from('lost_items_public')
      .select('id, item_code, item_name, category_id, category_name, description, item_location, item_date, status')
      .eq('user_id', userId)
      .in('status', ['Active', 'Possible Match'])
      .order('created_at', { ascending: false }),
    supabase
      .from('found_items_public')
      .select('id, item_code, item_name, category_id, category_name, description, item_location, item_date, status')
      .eq('user_id', userId)
      .in('status', ['Available', 'Claim Pending'])
      .order('created_at', { ascending: false }),
  ]);

  const groups: Array<{
    source_type: 'lost' | 'found';
    source: { id: string; item_code: string; item_name: string; category_name: string; status: string };
    matches: MatchCandidate[];
  }> = [];

  for (const row of lostRes.data || []) {
    const matches = await findMatchesForSource({
      item_type: 'lost',
      category_id: row.category_id,
      item_name: row.item_name,
      description: row.description,
      item_location: row.item_location,
      item_date: row.item_date,
    });
    groups.push({
      source_type: 'lost',
      source: {
        id: row.id,
        item_code: row.item_code,
        item_name: row.item_name,
        category_name: row.category_name,
        status: row.status,
      },
      matches,
    });
  }

  for (const row of foundRes.data || []) {
    const matches = await findMatchesForSource({
      item_type: 'found',
      category_id: row.category_id,
      item_name: row.item_name,
      description: row.description,
      item_location: row.item_location,
      item_date: row.item_date,
    });
    groups.push({
      source_type: 'found',
      source: {
        id: row.id,
        item_code: row.item_code,
        item_name: row.item_name,
        category_name: row.category_name,
        status: row.status,
      },
      matches,
    });
  }

  return groups;
}
