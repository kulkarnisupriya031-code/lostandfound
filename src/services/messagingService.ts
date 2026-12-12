import { ChatMessage, Conversation } from '../types.ts';
import { requireSupabase } from './supabaseClient.ts';

export async function getConversations(): Promise<Conversation[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_conversations');
  if (error) throw new Error(error.message);
  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    item_type: row.item_type === 'found' ? 'found' : 'lost',
    item_id: String(row.item_id),
    subject: String(row.subject || ''),
    created_by: String(row.created_by || ''),
    other_user_id: String(row.other_user_id || ''),
    other_user_name: String(row.other_user_name || 'Community Member'),
    other_user_role: String(row.other_user_role || 'Member'),
    last_message: row.last_message ? String(row.last_message) : null,
    last_message_at: row.last_message_at ? String(row.last_message_at) : null,
    unread_count: Number(row.unread_count || 0),
  }));
}

export async function getConversationMessages(conversationId: string): Promise<ChatMessage[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_conversation_messages', {
    p_conversation_id: conversationId,
  });
  if (error) throw new Error(error.message);
  return (data || []) as ChatMessage[];
}

export async function startItemConversation(
  itemType: 'lost' | 'found',
  itemId: string,
  message: string
): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('start_item_conversation', {
    p_item_type: itemType,
    p_item_id: itemId,
    p_message: message,
  });
  if (error) throw new Error(error.message);
  return String(data);
}

export async function sendConversationMessage(conversationId: string, body: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('send_conversation_message', {
    p_conversation_id: conversationId,
    p_body: body,
  });
  if (error) throw new Error(error.message);
}
