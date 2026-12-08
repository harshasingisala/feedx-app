import { useQuery , useInfiniteQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getDashboard, getAdminStats, getAdminAnalyticsDetail, getBookmarkedItems, getStudentTimetable, getBookmarks , getResourcesForStudent } from '@/services/supabaseService';

export function useRefreshOnFocus<T>(refetch: () => Promise<T> | any, isStale?: boolean, cooldownMs: number = 60_000) {
  const lastFocusRefetchRef = useRef<number>(0);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (lastFocusRefetchRef.current === 0) {
        // Skip first mount focus since useQuery already fetches when enabled/stale
        lastFocusRefetchRef.current = now;
        return;
      }
      // Respect React Query staleTime / focus cooldown so tab switching renders instantaneously from cache
      if (isStale === false || now - lastFocusRefetchRef.current < cooldownMs) {
        return;
      }
      lastFocusRefetchRef.current = now;
      refetch();
    }, [refetch, isStale, cooldownMs])
  );
}

const DEFAULT_STALE_TIME = 1000 * 60 * 5; // 5 minutes fresh data cache

export const useDashboardQuery = (userId: string | undefined) => {
  const query = useQuery({
    queryKey: ['dashboard', userId],
    queryFn: () => getDashboard(userId),
    enabled: !!userId,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useAdminStatsQuery = (isAdmin: boolean) => {
  const query = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => getAdminStats(),
    enabled: !!isAdmin,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useAdminAnalyticsQuery = (isAdmin: boolean) => {
  const query = useQuery({
    queryKey: ['adminAnalytics'],
    queryFn: () => getAdminAnalyticsDetail(),
    enabled: !!isAdmin,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useBookmarksQuery = (userId: string | undefined) => {
  const query = useQuery({
    queryKey: ['bookmarks', userId],
    queryFn: () => getBookmarkedItems(userId),
    enabled: !!userId,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useRawBookmarksQuery = (userId: string | undefined) => {
  const query = useQuery({
    queryKey: ['raw_bookmarks', userId],
    queryFn: () => getBookmarks(userId),
    enabled: !!userId,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useSupabaseList = (table: string, select = '*', options: any = {}) => {
  return useQuery({
    queryKey: [table, select, options],
    queryFn: async () => {
      let query = supabase.from(table).select(select);
      
      if (options.eq) {
        Object.entries(options.eq).forEach(([key, val]) => {
          query = query.eq(key, val);
        });
      }
      if (options.order) {
        query = query.order(options.order.column, { ascending: options.order.ascending });
      }
      if (options.limit) {
        query = query.limit(options.limit);
      } else {
        query = query.limit(100);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    staleTime: DEFAULT_STALE_TIME,
    ...options.queryOptions,
  });
};

export const useResourcesInfiniteQuery = (user: any, search: string, filters: any) => {
  const query = useInfiniteQuery({
    queryKey: ['resources', user?.id, search, filters],
    queryFn: async ({ pageParam = 1 }) => {
      return getResourcesForStudent(user, pageParam, 20, search, filters);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.length === 20 ? allPages.length + 1 : undefined;
    },
    enabled: !!user?.id,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};

export const useTasksQuery = (userId: string | undefined) => {
  const query = useQuery({
    queryKey: ['tasks', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('id, user_id, title, status, priority, deadline, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!userId,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};


export const useStudentTimetableQuery = (userId: string | undefined) => {
  const query = useQuery({
    queryKey: ['student_timetable', userId],
    queryFn: () => getStudentTimetable(userId),
    enabled: !!userId,
    staleTime: DEFAULT_STALE_TIME,
  });
  useRefreshOnFocus(query.refetch, query.isStale);
  return query;
};
