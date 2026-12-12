import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchCategories,
  fetchCategoryCounts,
  fetchCommunityStats,
  fetchRoles,
  getCurrentUserProfile,
  signOut,
} from '../services/authService.ts';
import { getUnreadCounts } from '../services/notificationsService.ts';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient.ts';
import { useRealtimeNotifications } from '../hooks/useRealtime.ts';
import { Category, CommunityStats, UserProfile, UserRoleOption } from '../types.ts';

export interface PlatformMeta {
  categories: Category[];
  categoryStats: Category[];
  roles: UserRoleOption[];
  stats: CommunityStats | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  meta: PlatformMeta;
  unreadNotifications: number;
  unreadMessages: number;
  refreshMe: () => Promise<void>;
  refreshMeta: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [meta, setMeta] = useState<PlatformMeta>({
    categories: [],
    categoryStats: [],
    roles: [],
    stats: null,
  });

  const refreshMeta = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const [catRes, catStatsRes, rolesRes, statsRes] = await Promise.allSettled([
      fetchCategories(),
      fetchCategoryCounts(),
      fetchRoles(),
      fetchCommunityStats(),
    ]);
    setMeta((prev) => ({
      categories: catRes.status === 'fulfilled' ? catRes.value : prev.categories,
      categoryStats: catStatsRes.status === 'fulfilled' ? catStatsRes.value : prev.categoryStats,
      roles: rolesRes.status === 'fulfilled' ? rolesRes.value : prev.roles,
      stats: statsRes.status === 'fulfilled' ? statsRes.value : prev.stats,
    }));
  }, []);

  const refreshUnread = useCallback(async (userId: string) => {
    try {
      const counts = await getUnreadCounts(userId);
      setUnreadNotifications(counts.unreadNotifications);
      setUnreadMessages(counts.unreadMessages);
    } catch {
      // Ignore transient counter fetch errors
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setUser(null);
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }
    try {
      const profile = await getCurrentUserProfile();
      setUser(profile);
      if (profile) {
        await refreshUnread(profile.id);
      } else {
        setUnreadNotifications(0);
        setUnreadMessages(0);
      }
    } catch {
      setUser(null);
    }
  }, [refreshUnread]);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    let active = true;

    async function initSession() {
      if (!isSupabaseConfigured || !supabase) {
        if (active) setLoading(false);
        return;
      }
      await refreshMe();
      if (active) setLoading(false);
    }

    void initSession();

    if (!isSupabaseConfigured || !supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        setUnreadNotifications(0);
        setUnreadMessages(0);
      } else {
        void refreshMe();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [refreshMe]);

  const handleRealtimeNotification = useCallback(() => {
    if (user?.id) {
      void refreshUnread(user.id);
    }
  }, [user?.id, refreshUnread]);

  useRealtimeNotifications(user?.id, handleRealtimeNotification);

  const logout = useCallback(async () => {
    await signOut();
    setUser(null);
    setUnreadNotifications(0);
    setUnreadMessages(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isSupabaseConfigured,
        meta,
        unreadNotifications,
        unreadMessages,
        refreshMe,
        refreshMeta,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
