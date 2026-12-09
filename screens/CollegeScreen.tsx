import React, { useState, useCallback, useEffect } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  RefreshControl,
  Text,
  TouchableOpacity,
} from 'react-native';
import { Megaphone, Calendar, ShieldCheck } from 'lucide-react-native';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { SPACING, RADIUS, SHADOWS, FONT, FONT_FAMILY } from '@/constants/theme';
import { PressableCard } from '@/components/ui/PressableCard';
import { useResponsive } from '@/constants/responsive';

// College Hub Components
import { CollegeHeader } from '@/components/college/CollegeHeader';
import { CollegeDigitalID } from '@/components/college/CollegeDigitalID';
import { CollegeNotices } from '@/components/college/CollegeNotices';
import { CollegeEvents } from '@/components/college/CollegeEvents';
import { CollegeGrievanceSection } from '@/components/college/CollegeGrievanceSection';

export default function CollegeScreen() {
  const { user, dashboard, refreshDashboard } = useUser();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { isTabletOrLarger, contentMaxWidth, safeBottom } = useResponsive();
  const params = useLocalSearchParams<{ tab?: string }>();

  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'notices' | 'events' | 'support'>('notices');

  useEffect(() => {
    if (params.tab && ['notices', 'events', 'support'].includes(params.tab)) {
      const t = setTimeout(() => setActiveTab(params.tab as any), 0);
      return () => clearTimeout(t);
    }
  }, [params.tab]);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        refreshDashboard();
      }
    }, [user?.id])
  );

  // Real-time Subscriptions for College Notices, Events & Grievances
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`college_hub_realtime_${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        refreshDashboard();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        refreshDashboard();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, () => {
        refreshDashboard();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshDashboard();
    } catch (err) {
      console.warn('[CollegeScreen] Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const profile = dashboard?.profile || user || {};
  const notifList = dashboard?.notifications || [];
  const unreadCount = notifList.filter((n: any) => !n.is_read).length;

  const tabs = [
    {
      id: 'notices' as const,
      label: 'Notices',
      badge: unreadCount > 0 ? `${unreadCount}` : undefined,
    },
    {
      id: 'events' as const,
      label: 'Events',
      badge: undefined,
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && (
        <LinearGradient colors={['#0F172A', '#020617']} style={StyleSheet.absoluteFill} />
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(safeBottom + 96, 120) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullToRefresh}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.contentWrapper}>
          {/* 1. Student & College Identity Header */}
          <CollegeHeader
            collegeName={profile.college_name}
            location={profile.college_location}
          />

          {/* 2. FEEDX Student Digital Identity Card */}
          <CollegeDigitalID user={user} profile={profile} />

          {/* 3. Report Issue / College Grievance Card (Placed directly under FEEDX Digital Card) */}
          <CollegeGrievanceSection userId={user?.id} />

          {/* Admin Management Toolbar */}
          {(user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'inst_admin') && (
            <View style={{ paddingHorizontal: SPACING.md }}>
              <View style={{ backgroundColor: colors.blueTint, borderRadius: RADIUS.lg, padding: 14, borderWidth: 1, borderColor: colors.cardBorder, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={18} color={colors.primary} strokeWidth={2} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textPrimary }}>College admin desk</Text>
                  </View>
                  <View style={{ backgroundColor: colors.primary, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#FFF' }}>Admin</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => router.push('/(tabs)/admin/notifications' as any)}
                    style={{ flex: 1, backgroundColor: colors.primary, paddingVertical: 10, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '700' }}>+ Create poll / notice</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => router.push('/admin-issues' as any)}
                    style={{ flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, paddingVertical: 10, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '700' }}>Manage grievances</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* 3. Navigation Tab Switcher */}
          <View style={styles.tabSwitcherContainer}>
            <View style={[styles.tabSwitcher, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const tabColor = isActive ? colors.primary : colors.textSecondary;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[
                      styles.tabBtn,
                      isActive && [styles.activeTabBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }],
                    ]}
                    onPress={() => {
                      try {
                        Haptics.selectionAsync().catch(() => { });
                      } catch { }
                      setActiveTab(tab.id);
                    }}
                    activeOpacity={0.8}
                  >
                    {tab.id === 'notices' ? (
                      <Megaphone size={15} color={tabColor} strokeWidth={2} />
                    ) : (
                      <Calendar size={15} color={tabColor} strokeWidth={2} />
                    )}
                    <Text
                      style={[
                        styles.tabBtnText,
                        { color: tabColor },
                      ]}
                    >
                      {tab.label}
                    </Text>
                    {tab.badge && (
                      <View style={[styles.tabBadge, { backgroundColor: isActive ? colors.blueTint : colors.orangeTint }]}>
                        <Text style={[styles.tabBadgeText, { color: isActive ? colors.primary : colors.orangeDark }]}>{tab.badge}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 4. Active Tab Content */}
          {activeTab === 'notices' && (
            <CollegeNotices notices={notifList} />
          )}

          {activeTab === 'events' && (
            <CollegeEvents />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  contentWrapper: {
    gap: 16,
  },
  tabSwitcherContainer: {
    paddingHorizontal: SPACING.md,
  },
  tabSwitcher: {
    flexDirection: 'row',
    borderRadius: RADIUS.xl,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
  },
  activeTabBtn: {
    borderWidth: 1,
    ...SHADOWS.small,
  },
  tabBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 12.5,
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
    marginLeft: 2,
  },
  tabBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9.5,
  },
});
