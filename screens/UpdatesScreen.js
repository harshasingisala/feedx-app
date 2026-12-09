import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View, TouchableOpacity, Linking, Modal, ScrollView, Dimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeTopPadding, useResponsive } from '@/constants/responsive';
import Animated, { FadeInDown, Layout, SlideInRight, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import {
  Bell,
  ChevronRight,
  CheckCircle2,
  X,
  Clock,
  ExternalLink,
  FileText,
  Calendar,
  Briefcase,
  Megaphone,
  Building2,
  Globe,
  Check,
  ArrowLeft,
} from 'lucide-react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { useUser } from '@/context/UserContext';
import { markNotificationRead, markAllNotificationsRead, getNotifications } from '@/services/supabaseService';
import { BlurView } from 'expo-blur';
import { supabase } from '@/lib/supabase';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useScrollRestoration } from '@/hooks/useScrollRestoration';
import { SkeletonLoader, InlineLoader } from '@/components/ui/Loaders';
import { useTheme } from '@/context/ThemeContext';

const sanitizeUrl = (url) => {
  if (!url) return '';
  if (url.includes('drive.google.com')) {
    return url.replace('/view', '/preview').split('?')[0];
  }
  return url;
};

const getGradient = (type) => {
  const t = String(type || '').toLowerCase();
  if (t.includes('exam')) return ['#A94300', '#A94300'];
  if (t.includes('event')) return ['#0055FF', '#064CC4'];
  if (t.includes('job') || t.includes('opportunity') || t.includes('placement')) return ['#0055FF', '#064CC4'];
  if (t.includes('admin') || t.includes('announcement')) return ['#FF8000', '#FFB36B'];
  return ['#0055FF', '#064CC4'];
};

const getIcon = (type) => {
  const t = String(type || '').toLowerCase();
  if (t.includes('exam')) return 'file-document';
  if (t.includes('event')) return 'calendar';
  if (t.includes('job') || t.includes('opportunity') || t.includes('placement')) return 'briefcase';
  if (t.includes('admin') || t.includes('announcement')) return 'bullhorn';
  return 'bell';
};

const getCategoryAccent = (type, colors) => {
  const t = String(type || '').toLowerCase();
  if (t.includes('exam') || t.includes('admin') || t.includes('announcement')) {
    return { bg: colors.orangeTint, iconColor: colors.orange };
  }
  return { bg: colors.blueTint, iconColor: colors.primary };
};

const renderTypeIcon = (type, color) => {
  const t = String(type || '').toLowerCase();
  const props = { size: 19, color, strokeWidth: 1.9 };
  if (t.includes('exam')) return <FileText {...props} />;
  if (t.includes('event')) return <Calendar {...props} />;
  if (t.includes('job') || t.includes('opportunity') || t.includes('placement')) return <Briefcase {...props} />;
  if (t.includes('admin') || t.includes('announcement')) return <Megaphone {...props} />;
  return <Bell {...props} />;
};

const NotificationCard = React.memo(function NotificationCard({ item, index, onOpen }) {
  const { colors, isDark } = useTheme();
  const isCampus = Boolean(item.college_id || String(item.type || '').toLowerCase().includes('college') || String(item.type || '').toLowerCase().includes('campus'));
  const isUnread = !item.is_read;
  const accent = getCategoryAccent(item.type, colors);

  return (
    <Animated.View entering={FadeInDown.duration(220).delay(Math.min(index * 15, 120))}>
      <TouchableOpacity activeOpacity={0.82} onPress={() => onOpen(item)}>
        <View
          style={[
            styles.card,
            isUnread
              ? {
                backgroundColor: isDark ? 'rgba(61, 131, 246, 0.14)' : colors.blueTint,
                borderColor: colors.primary,
                borderWidth: 1.5,
              }
              : {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
                borderWidth: 1,
              },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: isUnread ? '#FFFFFF' : accent.bg, borderWidth: 1, borderColor: colors.cardBorder }]}>
            {renderTypeIcon(item.type, accent.iconColor)}
          </View>

          <View style={styles.content}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
              {isCampus ? (
                <View style={[styles.campusBadge, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(255, 128, 0,0.3)' : 'rgba(255, 128, 0,0.2)' }]}>
                  <Building2 size={10} color={colors.orangeDark} strokeWidth={2} />
                  <Text style={[styles.campusBadgeText, { color: colors.orangeDark }]}>Campus</Text>
                </View>
              ) : (
                <View style={[styles.stateBadge, { backgroundColor: colors.blueTint, borderColor: isDark ? 'rgba(61,131,246,0.3)' : 'rgba(61,131,246,0.2)' }]}>
                  <Globe size={10} color={colors.primary} strokeWidth={2} />
                  <Text style={[styles.stateBadgeText, { color: colors.primary }]}>Overall</Text>
                </View>
              )}

              {isUnread ? (
                <View style={[styles.newPillBadge, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Text style={[styles.newPillBadgeText, { color: '#FFFFFF' }]}>Unread</Text>
                </View>
              ) : (
                <View style={[styles.readPillBadge, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                  <Check size={9} color={colors.textMuted} strokeWidth={2.2} />
                  <Text style={[styles.readPillBadgeText, { color: colors.textMuted }]}>Read</Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.notifTitle,
                { color: colors.textPrimary },
                isUnread && { fontWeight: '800' },
              ]}
              numberOfLines={2}
            >
              {item.title}
            </Text>

            <Text
              style={[
                styles.notifMessage,
                { color: isUnread ? colors.textSecondary : colors.textMuted },
              ]}
              numberOfLines={2}
            >
              {item.message || item.body}
            </Text>

            <View style={styles.cardFooterRow}>
              <Text style={[styles.notifTime, { color: colors.orangeDark }]}>
                {new Date(item.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              <View style={[styles.viewBadgeBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Text style={[styles.viewBadgeText, { color: colors.primary }]}>{isUnread ? 'Open' : 'View'}</Text>
                <ChevronRight size={13} color={colors.primary} strokeWidth={2.2} />
              </View>
            </View>
          </View>

          {isUnread && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});


export default function UpdatesScreen() {
  const insets = useSafeAreaInsets();
  const {
    notifications: ctxNotifications,
    setNotifications: setCtxNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    refreshDashboard,
    user
  } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const { listRef, handleScroll } = useScrollRestoration('updates');
  const [notifications, setNotifications] = useState(() => ctxNotifications || []);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('All');
  const router = useRouter();
  const params = useLocalSearchParams();
  const targetNotifId = params?.notificationId || params?.id;

  const bellRotation = useSharedValue(0);
  const inFlightRef = React.useRef(false);
  const deepLinkHandledRef = React.useRef(null);

  const userId = user?.id;
  const userCollegeId = user?.college_id || user?.institution_id || user?.user_metadata?.college_id;

  const loadUpdates = React.useCallback(async (pageNum = 1, shouldAppend = false) => {
    if (inFlightRef.current && !shouldAppend && pageNum === 1) return;
    inFlightRef.current = true;
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      // Fetch fresh notifications from database or fallback
      const data = await getNotifications(userId, userCollegeId, true, pageNum, 20);

      const newList = data || [];
      if (newList.length < 20) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      setNotifications((prev) => {
        const combined = shouldAppend ? [...prev, ...newList] : newList;
        // Deduplicate by normalized ID
        const unique = Array.from(new Map(combined.map((n) => [String(n.id), n])).values());
        // Sort by created_at DESC
        return unique.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      });

      // Synchronize first page with global context if available
      if (pageNum === 1 && setCtxNotifications && newList.length > 0) {
        setCtxNotifications(newList.slice(0, 25));
      }
    } catch (e) {
      console.warn('UpdatesScreen load error:', e);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, [userId, userCollegeId, setCtxNotifications]);

  // Initial authoritative single load on mount / user change
  useEffect(() => {
    const timer = setTimeout(() => {
      loadUpdates(1, false);
    }, 0);
    return () => clearTimeout(timer);
  }, [userId, loadUpdates]);

  // Deep-link auto-open specific notification (guarded to run only once per targetNotifId)
  useEffect(() => {
    if (targetNotifId && notifications && notifications.length > 0 && deepLinkHandledRef.current !== targetNotifId) {
      const match = notifications.find(n => String(n.id) === String(targetNotifId));
      if (match) {
        deepLinkHandledRef.current = targetNotifId;
        const t = setTimeout(() => {
          setSelected(match);
          if (!match.is_read) {
            setNotifications((prev) =>
              prev.map((n) => (String(n.id) === String(match.id) ? { ...n, is_read: true } : n))
            );
            markNotificationRead(user?.id || 'anonymous', match).catch(() => { });
            if (markNotificationAsRead) markNotificationAsRead(match.id);
          }
        }, 0);
        return () => clearTimeout(t);
      }
    }
  }, [targetNotifId, notifications, user?.id, markNotificationAsRead]);

  useEffect(() => {
    if (notifications?.some(n => !n.is_read)) {
      try {
        if (typeof withRepeat === 'function' && typeof withSequence === 'function' && typeof withTiming === 'function') {
          bellRotation.value = withRepeat(
            withSequence(
              withTiming(-15, { duration: 100 }),
              withTiming(15, { duration: 100 }),
              withTiming(0, { duration: 100 })
            ),
            4,
            true
          );
        }
      } catch (_) { }
    }
  }, [notifications]);

  const handleRefresh = async () => {
    setPage(1);
    await loadUpdates(1, false);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && !inFlightRef.current) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadUpdates(nextPage, true);
    }
  };

  const handleOpen = async (item) => {
    // 1. Instant optimistic state update: immediately change border and background
    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (String(n.id) === String(item.id) ? { ...n, is_read: true } : n))
      );
      markNotificationRead(user?.id || 'anonymous', item).catch(() => { });
      if (markNotificationAsRead) markNotificationAsRead(item.id);
    }

    // 2. Navigate based on type
    const t = String(item.type || '').toLowerCase();
    if (t.includes('event') && item.entity_id) {
      router.push(`/event-detail?id=${item.entity_id}`);
    } else if ((t.includes('job') || t.includes('opportunity')) && item.entity_id) {
      router.push(`/opportunity-detail?id=${item.entity_id}`);
    } else if (t.includes('exam')) {
      router.push('/(tabs)/academics');
    } else {
      setSelected(item); // Fallback to modal for general announcements
    }
  };

  const bellAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${bellRotation.value}deg` }]
  }));

  const { unreadCount, filterUnreadCounts } = useMemo(() => {
    const counts = {
      Unread: 0,
      All: 0,
      College: 0,
      Statewide: 0,
      Academic: 0,
      Placements: 0,
      Scholarships: 0,
      Events: 0,
      Resources: 0,
      Announcements: 0,
    };
    (notifications || []).forEach((n) => {
      if (n.is_read) return;
      counts.Unread += 1;
      counts.All += 1;
      const typeStr = String(n.type || '').toLowerCase().trim();
      const isCampus = Boolean(n.college_id || typeStr.includes('college') || typeStr.includes('campus'));
      if (isCampus) counts.College += 1;
      else counts.Statewide += 1;
      if (typeStr.includes('academic') || typeStr.includes('exam') || typeStr.includes('timetable')) counts.Academic += 1;
      if (typeStr.includes('placement') || typeStr.includes('job') || typeStr.includes('opportunity')) counts.Placements += 1;
      if (typeStr.includes('scholarship')) counts.Scholarships += 1;
      if (typeStr.includes('event')) counts.Events += 1;
      if (typeStr.includes('resource')) counts.Resources += 1;
      if (['admin', 'general', 'announcement', 'system', ''].includes(typeStr)) counts.Announcements += 1;
    });
    return { unreadCount: counts.Unread, filterUnreadCounts: counts };
  }, [notifications]);

  const FILTERS = [
    { key: 'Unread', label: 'Unread' },
    { key: 'All', label: 'All notices' },
    { key: 'College', label: 'Campus' },
    { key: 'Statewide', label: 'Overall' },
    { key: 'Academic', label: 'Academic' },
    { key: 'Placements', label: 'Placements' },
    { key: 'Scholarships', label: 'Scholarships' },
    { key: 'Events', label: 'Events' },
    { key: 'Resources', label: 'Resources' },
    { key: 'Announcements', label: 'Announcements' },
  ];

  const getFilterUnreadCount = (filterKey) => filterUnreadCounts[filterKey] ?? 0;

  const safeBackToHome = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [router]);

  const filteredNotifications = useMemo(() => {
    return (notifications || [])
      .filter((n) => {
        if (filter === 'Unread') return !n.is_read;
        if (filter === 'All') return true;
        const typeStr = String(n.type || '').toLowerCase().trim();
        const isCampus = Boolean(n.college_id || typeStr.includes('college') || typeStr.includes('campus'));
        if (filter === 'College') return isCampus;
        if (filter === 'Statewide') return !isCampus;
        if (filter === 'Academic') return typeStr.includes('academic') || typeStr.includes('exam') || typeStr.includes('timetable');
        if (filter === 'Placements') return typeStr.includes('placement') || typeStr.includes('job') || typeStr.includes('opportunity');
        if (filter === 'Scholarships') return typeStr.includes('scholarship');
        if (filter === 'Events') return typeStr.includes('event');
        if (filter === 'Resources') return typeStr.includes('resource');
        if (filter === 'Announcements') return ['admin', 'general', 'announcement', 'system', ''].includes(typeStr);
        return true;
      })
      .sort((a, b) => {
        if (filter !== 'Unread') {
          const unreadA = !a.is_read;
          const unreadB = !b.is_read;
          if (unreadA !== unreadB) return unreadA ? -1 : 1;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [notifications, filter]);

  // Build chronological grouped list rows (Today vs Earlier)
  const groupedListItems = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();
    const todayRows = [];
    const earlierRows = [];
    filteredNotifications.forEach((n) => {
      const ts = new Date(n.created_at).getTime();
      if (ts >= todayTs) todayRows.push({ kind: 'item', data: n, id: String(n.id) });
      else earlierRows.push({ kind: 'item', data: n, id: String(n.id) });
    });
    const out = [];
    if (todayRows.length > 0) {
      out.push({ kind: 'header', title: 'Today', id: 'hdr_today' }, ...todayRows);
    }
    if (earlierRows.length > 0) {
      out.push({ kind: 'header', title: 'Earlier', id: 'hdr_earlier' }, ...earlierRows);
    }
    return out;
  }, [filteredNotifications]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={COLORS.gradientHome} style={StyleSheet.absoluteFill} />}

      {/* Top Header */}
      <Animated.View
        entering={FadeInDown.duration(360)}
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <TouchableOpacity
            style={[styles.backIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={safeBackToHome}
            activeOpacity={0.8}
          >
            <ArrowLeft size={19} color={colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>Updates</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>Notices, events & broadcasts</Text>
          </View>
        </View>

        <View style={styles.bellContainer}>
          <Animated.View style={bellAnimStyle}>
            <Bell size={22} color={colors.textPrimary} strokeWidth={1.9} />
          </Animated.View>
          {unreadCount > 0 && (
            <View style={[styles.badge, { borderColor: colors.background }]}>
              <Text style={styles.badgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
      </Animated.View>

      {/* Filter Chips Bar */}
      <View style={[styles.filterBarContainer, isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {FILTERS.map((f) => {
            const unreadInCat = getFilterUnreadCount(f.key);
            const isActive = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterChip,
                  { backgroundColor: isActive ? colors.primary : colors.card, borderColor: isActive ? colors.primary : colors.cardBorder },
                ]}
                onPress={() => setFilter(f.key)}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterText,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}>
                  {f.label}
                </Text>
                {unreadInCat > 0 && (
                  <View style={[styles.countPill, { backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : colors.orangeTint }]}>
                    <Text style={[styles.countText, { color: isActive ? '#FFF' : colors.orangeDark, fontWeight: '800' }]}>{unreadInCat}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {unreadCount > 0 && (
            <TouchableOpacity
              style={[styles.markAllBtn, { backgroundColor: colors.blueTint, borderColor: isDark ? 'rgba(61,131,246,0.35)' : 'rgba(61,131,246,0.2)' }]}
              onPress={async () => {
                setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                if (markAllNotificationsAsRead) markAllNotificationsAsRead();
                await markAllNotificationsRead(user?.id || 'anonymous', notifications);
              }}
              activeOpacity={0.8}
            >
              <CheckCircle2 size={14} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* Notifications List */}
      <View style={[{ flex: 1 }, isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' }]}>
        <FlatList
          ref={listRef}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(safeBottom + 96, 120) }]}
          data={groupedListItems}
          keyExtractor={(entry) => entry.id}
          refreshing={loading}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          renderItem={({ item: entry, index }) =>
            entry.kind === 'header' ? (
              <Text style={[styles.groupSectionTitle, { color: colors.textSecondary }]}>
                {entry.title}
              </Text>
            ) : (
              <NotificationCard item={entry.data} index={index} onOpen={handleOpen} />
            )
          }
          ListEmptyComponent={
            loading && notifications.length === 0 ? (
              <View style={{ paddingHorizontal: 20 }}>
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <View key={i} style={[styles.skeletonCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <View style={[styles.skeletonIcon, { backgroundColor: colors.skeletonBg }]}>
                      <SkeletonLoader width={48} height={48} borderRadius={24} />
                    </View>
                    <View style={styles.skeletonContent}>
                      <SkeletonLoader width="80%" height={16} style={{ marginBottom: 8 }} />
                      <SkeletonLoader width="60%" height={12} style={{ marginBottom: 12 }} />
                      <SkeletonLoader width="30%" height={10} />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <View style={[styles.emptyIconBox, { backgroundColor: colors.blueTint }]}>
                  <CheckCircle2 size={28} color={colors.primary} strokeWidth={2} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>All caught up</Text>
                <Text style={[styles.emptyHint, { color: colors.textMuted }]}>No updates found in this category.</Text>
              </View>
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <InlineLoader color={colors.primary} message="Loading more updates..." />
            ) : null
          }
        />
      </View>

      {/* Executive Details Modal */}
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <BlurView intensity={25} tint={isDark ? 'dark' : 'light'} style={styles.modalOverlay}>
          <Animated.View entering={FadeInDown.duration(300).springify()} style={[styles.modalContent, { maxWidth: isTabletOrLarger ? 560 : 440, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {/* Modal Top Header */}
            <View style={styles.modalHeaderRow}>
              <View style={[styles.modalBadge, { backgroundColor: colors.blueTint, borderColor: isDark ? 'rgba(61,131,246,0.3)' : 'rgba(61,131,246,0.2)' }]}>
                {renderTypeIcon(selected?.type, colors.primary)}
                <Text style={[styles.modalBadgeText, { color: colors.primary }]}>
                  {String(selected?.type || 'Campus notice')}
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: colors.surface }]}
                onPress={() => setSelected(null)}
                activeOpacity={0.7}
              >
                <X size={18} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Content Body */}
            <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBodyScroll} contentContainerStyle={{ paddingBottom: 10 }}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {selected?.title}
              </Text>

              <View style={styles.modalMetaRow}>
                <Clock size={12} color={colors.orangeDark} strokeWidth={2} />
                <Text style={[styles.modalTime, { color: colors.orangeDark }]}>
                  {selected?.created_at ? new Date(selected.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  }) : 'Official circular'}
                </Text>
              </View>

              <View style={[styles.modalDivider, { backgroundColor: colors.border }]} />

              <Text style={[styles.modalMessage, { color: colors.textSecondary }]}>
                {selected?.message || selected?.body || 'No additional details provided.'}
              </Text>
            </ScrollView>

            {/* Action Footer */}
            <View style={styles.modalFooter}>
              {selected?.apply_url && (
                <TouchableOpacity
                  style={[styles.modalAction, { backgroundColor: colors.primary }]}
                  onPress={() => Linking.openURL(sanitizeUrl(selected.apply_url))}
                  activeOpacity={0.85}
                >
                  <View style={styles.modalActionGradient}>
                    <Text style={styles.modalActionText}>Open attached resource</Text>
                    <ExternalLink size={15} color="#FFF" strokeWidth={2} />
                  </View>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.modalDismissBtn, { backgroundColor: colors.surface }]}
                onPress={() => setSelected(null)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalDismissText, { color: colors.textSecondary }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </BlurView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 1, fontWeight: '500' },
  backIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupSectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 8,
  },
  bellContainer: { position: 'relative', width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.background,
    paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  filterBarContainer: {
    paddingVertical: 8,
    marginBottom: 8,
  },
  filterScrollContent: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  filterTextActive: {
    color: '#FFF',
  },
  countPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  countPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  countText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  countTextActive: {
    color: '#FFF',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    backgroundColor: '#EDF3FF',
    borderWidth: 1,
    borderColor: '#DCE9FF',
    gap: 6,
  },
  markAllText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
    color: COLORS.primary,
  },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  cardUnread: {
    backgroundColor: 'rgba(0, 85, 255, 0.08)',
    borderColor: 'rgba(0, 85, 255, 0.35)',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.tile,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    flexShrink: 0,
  },
  content: { flex: 1 },
  notifTitle: { fontSize: 14, fontFamily: FONT_FAMILY.heading, color: COLORS.textPrimary, marginBottom: 4 },
  notifMessage: { fontSize: 12, fontFamily: FONT_FAMILY.body, color: COLORS.textSecondary, lineHeight: 18 },
  cardFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  notifTime: { fontSize: 10, color: COLORS.textMuted, fontFamily: FONT_FAMILY.bodySemiBold },
  viewBadgeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EDF3FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full, borderWidth: 1, borderColor: '#DCE9FF' },
  viewBadgeText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: COLORS.primary },
  campusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.full },
  campusBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  stateBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.full },
  stateBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  newPillBadge: { borderWidth: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.full },
  newPillBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  readPillBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.full },
  readPillBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginLeft: 8, marginTop: 4 },

  emptyBox: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyIconBox: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', ...SHADOWS.medium },
  emptyTitle: { fontSize: 16, fontFamily: FONT_FAMILY.heading, color: COLORS.textSecondary },
  emptyHint: { fontSize: 12, fontFamily: FONT_FAMILY.body, color: COLORS.textMuted },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(16,22,38,0.65)', paddingHorizontal: 16 },
  modalContent: { width: '100%', maxHeight: '82%', borderRadius: RADIUS.hero, padding: 20, borderWidth: 1.5, shadowColor: '#111111', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 10 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full, borderWidth: 1 },
  modalBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: COLORS.primary, letterSpacing: 0.5 },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  modalBodyScroll: { maxHeight: 340 },
  modalTitle: { fontSize: 18, fontFamily: FONT_FAMILY.display, lineHeight: 24, marginTop: 4 },
  modalMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  modalTime: { fontSize: 11.5, fontFamily: FONT_FAMILY.bodySemiBold },
  modalDivider: { height: 1, marginVertical: 14 },
  modalMessage: { fontSize: 14, lineHeight: 22, fontFamily: FONT_FAMILY.bodyMedium },
  modalFooter: { marginTop: 16, gap: 8 },
  modalAction: { borderRadius: RADIUS.button, overflow: 'hidden' },
  modalActionGradient: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  modalActionText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 13.5 },
  modalDismissBtn: { height: 44, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  modalDismissText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyBold },
  skeletonContainer: { paddingHorizontal: 20, marginTop: 8 },
  skeletonCard: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: RADIUS.xl, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border, gap: 14 },
  skeletonIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)' },
  skeletonContent: { flex: 1, gap: 8 },
  skeletonTitle: { height: 14, width: '40%', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 7 },
  skeletonMessage: { height: 12, width: '85%', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 6 },
  skeletonTime: { height: 10, width: '25%', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 5 }
});