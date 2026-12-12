import { useEffect } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient.ts';

export function useRealtimeNotifications(userId: string | undefined, onUpdate: () => void) {
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !userId) return;

    const channel = client
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, onUpdate]);
}

export function useRealtimeMessages(conversationId: string | null, onNewMessage: () => void) {
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || !conversationId) return;

    const channel = client
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          onNewMessage();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [conversationId, onNewMessage]);
}
