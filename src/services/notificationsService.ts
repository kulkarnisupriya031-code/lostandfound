import { AppNotification } from '../types.ts';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabaseClient.ts';

export async function getNotifications(userId: string): Promise<AppNotification[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('notifications')
    .select('id, user_id, type, title, body, link_path, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) throw new Error(error.message);
  return (data || []) as AppNotification[];
}

export async function markNotificationRead(userId: string, id?: string): Promise<void> {
  const client = requireSupabase();
  let query = client.from('notifications').update({ is_read: true }).eq('user_id', userId);
  if (id) {
    query = query.eq('id', id);
  } else {
    query = query.eq('is_read', false);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function getUnreadCounts(userId: string): Promise<{
  unreadNotifications: number;
  unreadMessages: number;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { unreadNotifications: 0, unreadMessages: 0 };
  }
  const [notifRes, convRes] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false),
    supabase.rpc('get_my_conversations'),
  ]);

  const unreadNotifications = notifRes.count || 0;
  const convRows = (convRes.data || []) as Array<{ unread_count?: number }>;
  const unreadMessages = convRows.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);

  return { unreadNotifications, unreadMessages };
}
