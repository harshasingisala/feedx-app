import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  RefreshControl,
} from 'react-native';
import { scheduleAfterTransition } from '@/utils/scheduleIdle';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useRouter, useFocusEffect } from 'expo-router';

import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { useGamification } from '@/context/GamificationContext';
import AnimatedBackground from '@/components/ui/AnimatedBackground';
import GlobalSearchModal from '@/components/GlobalSearchModal';

// Home Hierarchy Components
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeBanner } from '@/components/home/HomeBanner';
import { QuickActionsGrid } from '@/components/home/QuickActionsGrid';
import { HomeHandlesFooter } from '@/components/home/HomeHandlesFooter';
import { HomeContextCard } from '@/components/home/HomeContextCard';
import { RoadmapProgressCard } from '@/components/home/RoadmapProgressCard';
import DailyChallengesCard from '@/components/gamification/DailyChallengesCard';
import { roadmapService } from '@/services/roadmapService';
import { useAdaptiveUIStore } from '@/store/useAdaptiveUIStore';
import { useUIStore } from '@/store/useUIStore';
import { useResponsive } from '@/constants/responsive';

export default function HomeScreen() {
  const { user, dashboard, refreshDashboard } = useUser();
  const { refreshGamification } = useGamification();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { isTabletOrLarger, safeBottom } = useResponsive();

  const [refreshing, setRefreshing] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isFirstMount, setIsFirstMount] = useState(true);
  const [liveRoadmapSummary, setLiveRoadmapSummary] = useState(() => roadmapService.getActiveRoadmapSummary());

  const userId = user?.id;
  const roadmapProgress = dashboard?.roadmapProgress;

  const role = String(user?.role || '').trim().toLowerCase();
  const isAdmin = role === 'admin' || role === 'super_admin' || role === 'inst_admin';

  const setUserStageStore = useAdaptiveUIStore((state) => state.setUserStage);
  const notifyNavScroll = useUIStore((state) => state.notifyNavScroll);

  const computedUserStage = React.useMemo(() => {
    const profile = dashboard?.profile || user || {};
    const hasUpcomingEvent = !!(dashboard?.upcomingEvent || (dashboard?.events && dashboard.events.length > 0));
    const hasPendingApp = !!(dashboard?.activeApplication || (dashboard?.applications && dashboard.applications.length > 0));
    const isProfileComplete =
      !!(profile.full_name || user?.full_name) ||
      user?.is_profile_saved ||
      user?.first_login_completed ||
      (profile.completion_percentage && profile.completion_percentage >= 60);

    if (hasUpcomingEvent) return 'UPCOMING_EVENT';
    if (hasPendingApp) return 'APPLICATION_PENDING';
    if (!isProfileComplete) return 'NEW_USER';
    return 'ACTIVE_SCHOLAR';
  }, [dashboard, user]);

  useEffect(() => {
    setUserStageStore(computedUserStage);
  }, [computedUserStage, setUserStageStore]);

  const lastHomeFocusSyncRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let isMounted = true;
      const now = Date.now();
      const shouldSyncRemote = now - lastHomeFocusSyncRef.current > 30_000;

      const task = scheduleAfterTransition(() => {
        if (isMounted) {
          setLiveRoadmapSummary(roadmapService.getActiveRoadmapSummary());
        }
        if (shouldSyncRemote) {
          lastHomeFocusSyncRef.current = Date.now();
          refreshDashboard().catch(() => setHasError(true));
          refreshGamification().catch(() => {});
          roadmapService.fetchProgressFromSupabase(userId)
            .then(() => {
              if (isMounted) {
                setLiveRoadmapSummary(roadmapService.getActiveRoadmapSummary());
              }
            })
            .catch(() => {
              if (isMounted) {
                setLiveRoadmapSummary(roadmapService.getActiveRoadmapSummary());
              }
            });
        }
      });
      return () => {
        isMounted = false;
        task.cancel();
      };
    }, [userId, refreshDashboard, refreshGamification])
  );

  useEffect(() => {
    const timer = setTimeout(() => setIsFirstMount(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    setHasError(false);
    try {
      await Promise.all([
        refreshDashboard(),
        refreshGamification().catch(() => { }),
        user?.id ? roadmapService.fetchProgressFromSupabase(user.id).catch(() => null) : Promise.resolve(null),
      ]);
      setLiveRoadmapSummary(roadmapService.getActiveRoadmapSummary());
    } catch (err) {
      console.warn('[HomeScreen] Refresh error:', err);
      setHasError(true);
    } finally {
      setRefreshing(false);
    }
  };

  const dynamicBanners = React.useMemo(() => {
    const updates = dashboard?.officialUpdates || [];
    if (!updates || updates.length === 0) return undefined;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const activeUpdates = updates.filter((upd) => {
      const rawDate = upd.created_at || upd.timestamp;
      if (!rawDate) return true;
      const createdDate = new Date(rawDate);
      return createdDate >= sevenDaysAgo;
    });

    if (activeUpdates.length === 0) return undefined;

    const gradients = [
      [colors.primary, colors.pressedBlue],
      [colors.orange, colors.orangeDark],
      [colors.primary, colors.pressedBlue],
      [colors.orange, colors.orangeDark],
      [colors.primary, colors.pressedBlue],
    ];
    const icons = ['bullhorn-outline', 'newspaper-variant-outline', 'shield-alert-outline', 'briefcase-outline', 'calendar-star'];

    return activeUpdates.slice(0, 5).map((upd, idx) => {
      let targetRoute = upd.route;
      if (upd.eventId) targetRoute = `/event-detail?id=${upd.eventId}`;
      else if (upd.oppId) targetRoute = `/opportunity-detail?id=${upd.oppId}`;
      else if (upd.notifId) targetRoute = `/(tabs)/updates?notificationId=${upd.notifId}`;
      else if (!targetRoute) targetRoute = '/(tabs)/updates';

      return {
        id: upd.id || `banner_${idx}`,
        badge: String(upd.badgeText || upd.category || upd.source || 'CAMPUS UPDATE').toUpperCase(),
        title: upd.title,
        subtitle: upd.body || upd.description || 'Tap to view full details.',
        gradient: gradients[idx % gradients.length],
        route: targetRoute,
        iconName: icons[idx % icons.length],
        noticeData: upd,
      };
    });
  }, [dashboard?.officialUpdates]);

  useEffect(() => {
    return roadmapService.subscribe(() => {
      setLiveRoadmapSummary(roadmapService.getActiveRoadmapSummary());
    });
  }, []);

  const activeRoadmap = React.useMemo(() => {
    if (liveRoadmapSummary?.hasActiveRoadmap) return liveRoadmapSummary;
    if (roadmapProgress) return roadmapProgress;
    return liveRoadmapSummary;
  }, [roadmapProgress, liveRoadmapSummary]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <AnimatedBackground />}

      {/* 1. Pinned Top Header below system status bar */}
      <Animated.View
        entering={isFirstMount ? FadeInUp.duration(260).delay(0) : undefined}
        style={isTabletOrLarger ? { maxWidth: 960, width: '100%', alignSelf: 'center' } : undefined}
      >
        <HomeHeader
          user={user}
          dashboard={dashboard}
          onNotificationPress={() => router.push(isAdmin ? '/(tabs)/admin/notifications' : '/(tabs)/updates')}
        />
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={notifyNavScroll}
        scrollEventThrottle={100}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(safeBottom + 96, 110) },
          isTabletOrLarger && { maxWidth: 960, width: '100%', alignSelf: 'center' },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullToRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* 2. Context Hero Card (Student ID Card / Onboarding / Active Application) */}
        {!isAdmin && (
          <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(40) : undefined}>
            <HomeContextCard userStage={computedUserStage} dashboard={dashboard} user={user} />
          </Animated.View>
        )}

        {/* 3. Dynamic Banner Carousel (Scrolling Notification Tab) */}
        <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(80) : undefined}>
          <HomeBanner banners={dynamicBanners} />
        </Animated.View>

        {/* 4. Quick Actions Grid (Placed directly after scrolling notification tab) */}
        <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(120) : undefined}>
          <QuickActionsGrid isAdmin={isAdmin} />
        </Animated.View>

        {/* 5. Active In-Progress Career Roadmap Progress Bar (Only visible if started & <100%, placed after Quick Actions) */}
        {!isAdmin && (
          <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(160) : undefined}>
            <RoadmapProgressCard roadmapProgress={activeRoadmap} />
          </Animated.View>
        )}

        {/* 6. Daily Student Missions (Missions list with vibrant momentum progress bar) */}
        {!isAdmin && (
          <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(200) : undefined}>
            <DailyChallengesCard showSummaryProgress={true} />
          </Animated.View>
        )}

        {/* 7. FEEDX Official Social Handles Footer */}
        <Animated.View entering={isFirstMount ? FadeInUp.duration(260).delay(240) : undefined}>
          <HomeHandlesFooter />
        </Animated.View>
      </ScrollView>

      {/* Global Search Modal */}
      <GlobalSearchModal visible={searchVisible} onClose={() => setSearchVisible(false)} userId={user?.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 110,
  },
});