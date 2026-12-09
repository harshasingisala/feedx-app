import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Image, Dimensions, Share, Platform, Linking, Modal, ActivityIndicator } from 'react-native';
import { copyOrShareText } from '@/utils/clipboard';
import { scheduleAfterTransition } from '@/utils/scheduleIdle';
import Animated, { FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import {
  Bell,
  Edit3,
  Bookmark,
  Settings,
  Share2,
  Camera,
  Hash,
  Shield,
  MapPin,
  BookOpen,
  Edit2,
  CheckCircle2,
  Activity,
  CreditCard,
  Zap,
  ChevronRight,
  X,
  Copy,
  Image as ImageIcon,
  Flame,
  BadgeCheck,
  Coins,
  QrCode,
  GraduationCap,
  LogOut,
  HelpCircle,
  Compass,
  Building2,
  Trash2,
} from 'lucide-react-native';
import { COLORS, SHADOWS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import { UserAvatar, getGenderAvatarUri } from '@/components/ui/UserAvatar';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '@/context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeTopPadding, useResponsive } from '@/constants/responsive';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { uploadProfilePhoto } from '@/services/supabaseService';
import { isAdminRole } from '@/utils/roles';
import { calculateProfileCompletion } from '@/utils/profile';
import { roadmapService } from '@/services/roadmapService';
import { resolveStandardFeedXId, resolveQuizueId, getQrVerificationPayload, issueSignedQrToken } from '@/services/idService';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect, useIsFocused } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { useGamification } from '@/context/GamificationContext';
import { fetchDailyStreak } from '@/services/gamificationService';
import { DAILY_TARGET_TOKENS } from '@/constants/rewardConfig';

const AVATAR_PRESETS = [
  { id: '1', name: 'Cobalt Scholar', url: 'local://preset/cobalt', color: '#3b82f6' },
  { id: '2', name: 'Magenta Spark', url: 'local://preset/magenta', color: '#ec4899' },
  { id: '3', name: 'Violet Tech', url: 'local://preset/violet', color: '#8b5cf6' },
  { id: '4', name: 'Emerald Mind', url: 'local://preset/emerald', color: '#10b981' },
  { id: '5', name: 'Cyan Lab', url: 'local://preset/cyan', color: '#06b6d4' },
  { id: '6', name: 'Amber Maker', url: 'local://preset/amber', color: '#f59e0b' },
  { id: '7', name: 'Crimson Dev', url: 'local://preset/crimson', color: '#ef4444' },
  { id: '8', name: 'Royal Academic', url: 'local://preset/royal', color: '#2563eb' },
  { id: '9', name: 'Slate Exec', url: 'local://preset/slate', color: '#1e293b' },
  { id: '10', name: 'Indigo Code', url: 'local://preset/indigo', color: '#6366f1' },
  { id: '11', name: 'Teal Hero', url: 'local://preset/teal', color: '#14b8a6' },
];

function PulsingFlame({ size = 16, color = '#FF8000' }) {
  const scale = useSharedValue(1);

  useEffect(() => {
    try {
      if (typeof withRepeat === 'function' && typeof withSequence === 'function' && typeof withTiming === 'function') {
        scale.value = withRepeat(
          withSequence(
            withTiming(1.22, { duration: 650, easing: Easing?.inOut ? Easing.inOut(Easing.ease) : undefined }),
            withTiming(1.0, { duration: 650, easing: Easing?.inOut ? Easing.inOut(Easing.ease) : undefined })
          ),
          -1,
          true
        );
      }
    } catch (_) { }
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Flame size={size} color={color} strokeWidth={2} />
    </Animated.View>
  );
}

function AnimatedProgressBar({ percentage, color, height = 8, style = null }) {
  const { isDark } = useTheme();
  const targetPct = Math.min(100, Math.max(0, Number(percentage) || 0));
  const trackBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';

  return (
    <View style={[styles.refProgressTrack, { height, backgroundColor: trackBg }, style]}>
      <View
        style={[
          styles.refProgressFill,
          {
            backgroundColor: color,
            width: `${targetPct}%`,
            minWidth: targetPct > 0 ? 6 : 0,
          },
        ]}
      />
    </View>
  );
}

function LeetCodeStreakCard({ user }) {
  const { colors, isDark } = useTheme();
  const { streak: realGamificationStreak, transactions } = useGamification();

  // Derive authoritatively from GamificationContext SSOT (already synced & Realtime-subscribed globally)
  const streakCount = realGamificationStreak?.current_streak ?? user?.streak_count ?? user?.streak ?? 0;
  const maxStreak = realGamificationStreak?.longest_streak ?? user?.max_streak ?? user?.longest_streak ?? streakCount;
  const historyDaysCount = realGamificationStreak?.activity_history
    ? Object.keys(realGamificationStreak.activity_history).length
    : 0;
  const totalActiveDays = Math.max(
    realGamificationStreak?.total_active_days ?? user?.total_active_days ?? 0,
    historyDaysCount,
    streakCount
  );

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const currentDayIndex = (new Date().getDay() + 6) % 7;

  // Real-time weekly active days computed dynamically from database transactions & streak
  const thisWeekActiveMap = React.useMemo(() => {
    const activeMap = {};
    const now = new Date();
    const currentDayIdx = (now.getDay() + 6) % 7; // 0 for Mon, 6 for Sun

    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayIdx);

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      weekDates.push(`${y}-${m}-${dd}`);
    }

    const txDates = new Set();
    if (transactions && transactions.length > 0) {
      transactions.forEach((tx) => {
        if (tx.created_at) {
          try {
            const d = new Date(tx.created_at);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            txDates.add(`${y}-${m}-${dd}`);
          } catch (_) { }
        }
        if (tx.reference_id) {
          const match = tx.reference_id.match(/\d{4}-\d{2}-\d{2}/);
          if (match) txDates.add(match[0]);
        }
      });
    }

    weekDates.forEach((dateStr, idx) => {
      const isPastOrToday = idx <= currentDayIdx;
      const daysAgo = currentDayIdx - idx;
      const hasTx = txDates.has(dateStr);
      const inStreak = isPastOrToday && daysAgo < streakCount;
      activeMap[idx] = hasTx || inStreak;
    });

    return activeMap;
  }, [transactions, streakCount]);

  return (
    <Animated.View entering={FadeInDown.delay(220).springify()} style={[styles.streakCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      {/* Header */}
      <View style={styles.streakHeaderRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PulsingFlame size={22} color={colors.orange} />
          <Text style={[styles.streakCardTitle, { color: colors.textPrimary }]}>Daily streak & activity</Text>
        </View>
        <View style={[styles.currentStreakBadge, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(255, 128, 0,0.35)' : 'rgba(255, 128, 0,0.22)' }]}>
          <Text style={[styles.currentStreakBadgeText, { color: colors.orangeDark }]}>
            <AnimatedNumber value={streakCount} /> day streak
          </Text>
        </View>
      </View>

      {/* Metrics Row */}
      <View style={styles.streakMetricsGrid}>
        <View style={[styles.metricBox, { backgroundColor: colors.orangeTint }]}>
          <Text style={[styles.metricVal, { color: colors.orangeDark }]}>
            <AnimatedNumber value={streakCount} />
          </Text>
          <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Current</Text>
        </View>
        <View style={[styles.metricBox, { backgroundColor: colors.blueTint }]}>
          <Text style={[styles.metricVal, { color: colors.primary }]}>
            <AnimatedNumber value={maxStreak} />
          </Text>
          <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Best streak</Text>
        </View>
        <View style={[styles.metricBox, { backgroundColor: colors.blueTint }]}>
          <Text style={[styles.metricVal, { color: colors.primary }]}>
            <AnimatedNumber value={totalActiveDays} />
          </Text>
          <Text style={[styles.metricLbl, { color: colors.textSecondary }]}>Active days</Text>
        </View>
      </View>

      {/* Weekly Breakdown Section */}
      <View style={{ marginTop: 14 }}>
        <Text style={[styles.subSectionTitle, { color: colors.textMuted }]}>This week</Text>
        <View style={styles.weeklyBubblesRow}>
          {daysOfWeek.map((day, idx) => {
            const isActive = !!thisWeekActiveMap[idx];
            const isToday = idx === currentDayIndex;
            return (
              <View key={day} style={styles.dayBubbleItem}>
                <View style={[
                  styles.dayBubble,
                  isActive && { backgroundColor: colors.primary },
                  isToday && { borderWidth: 2, borderColor: colors.orange },
                  !isActive && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder }
                ]}>
                  {isActive ? (
                    <PulsingFlame size={15} color="#FFF" />
                  ) : (
                    <Text style={[styles.dayBubbleText, { color: colors.textMuted }]}>{day[0]}</Text>
                  )}
                </View>
                <Text style={[styles.dayLabelText, { color: isToday ? colors.primary : colors.textMuted }]}>{day}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

export default function ProfileScreen() {
  const { user, setUser, signOut, refreshDashboard, refreshProfile, notifications: ctxNotifications, unreadNotificationsCount: rawUnreadCount } = useUser();
  const unreadNotifs = rawUnreadCount !== undefined ? rawUnreadCount : (ctxNotifications || []).filter((n) => !n.is_read).length;
  const { wallet: gamificationWallet, streak: realGamificationStreak, transactions, todayPoints: ctxTodayPoints, dailyGoal: ctxDailyGoal, refreshGamification } = useGamification();
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, safeTop, safeBottom, horizontalPadding, isSmallPhone, isTabletOrLarger, contentMaxWidth, modalMaxWidth } = useResponsive();

  const dailyTarget = ctxDailyGoal || DAILY_TARGET_TOKENS;
  const currentTodayPoints = ctxTodayPoints !== undefined ? ctxTodayPoints : 0;
  const todayProgressPercent = Math.min(100, Math.max(0, Math.round((currentTodayPoints / dailyTarget) * 100)));

  // Dynamic Real-Time Active Roadmap State (Unified with HomeScreen)
  const [activeRoadmap, setActiveRoadmap] = useState(() => roadmapService.getActiveRoadmapSummary());

  const lastProfileFocusSyncRef = React.useRef(0);

  const userId = user?.id;

  // Auto-refresh gamification & real-time progress with 30s focus cooldown (avoids bypassing cache on every tab switch)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const now = Date.now();
      const shouldSyncRemote = now - lastProfileFocusSyncRef.current > 30_000;

      const task = scheduleAfterTransition(() => {
        if (active) {
          setActiveRoadmap(roadmapService.getActiveRoadmapSummary());
        }
        if (!shouldSyncRemote) return;
        lastProfileFocusSyncRef.current = Date.now();
        if (refreshGamification) refreshGamification().catch(() => {});
        if (refreshDashboard) refreshDashboard(false).catch(() => {});
        if (userId) {
          roadmapService.fetchProgressFromSupabase(userId)
            .then(() => {
              if (active) setActiveRoadmap(roadmapService.getActiveRoadmapSummary());
            })
            .catch(() => {});
        }
      });
      return () => {
        active = false;
        task.cancel();
      };
    }, [userId, refreshGamification, refreshDashboard])
  );

  const currentCoins = gamificationWallet?.gold_coins !== undefined ? gamificationWallet.gold_coins : (user?.gold_coins ?? 0);
  const MILESTONES = [
    { target: 5, title: 'Verified Learner Certificate' },
    { target: 10, title: 'Academic Excellence Certificate' },
    { target: 25, title: 'Pro Membership Pass' },
    { target: 50, title: 'Annual Excellence Award' },
    { target: 100, title: 'Honor Roll Trophy' },
    { target: 250, title: 'Hall of Fame Distinction' },
  ];
  const nextMilestone = MILESTONES.find((m) => m.target > currentCoins) || MILESTONES[MILESTONES.length - 1];
  const milestoneProgress = Math.min(100, Math.max(0, Math.round((currentCoins / nextMilestone.target) * 100)));

  // Dynamic Real-Time Weekly Progress from Database Transactions & Streak
  const { activeWeeklyDays, weeklyPct, weeklyBonus } = useMemo(() => {
    const now = new Date();
    const currentDayIdx = (now.getDay() + 6) % 7; // 0 for Mon, 6 for Sun
    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayIdx);

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      weekDates.push(`${y}-${m}-${dd}`);
    }

    const txDates = new Set();
    if (transactions && transactions.length > 0) {
      transactions.forEach((tx) => {
        if (tx.created_at) {
          try {
            const d = new Date(tx.created_at);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            txDates.add(`${y}-${m}-${dd}`);
          } catch (_) { }
        }
        if (tx.reference_id) {
          const match = tx.reference_id.match(/\d{4}-\d{2}-\d{2}/);
          if (match) txDates.add(match[0]);
        }
      });
    }

    const streakCount = realGamificationStreak?.current_streak ?? user?.streak_count ?? 0;

    let activeCount = 0;
    weekDates.forEach((dateStr, idx) => {
      const isPastOrToday = idx <= currentDayIdx;
      const daysAgo = currentDayIdx - idx;
      const hasTx = txDates.has(dateStr);
      const inStreak = isPastOrToday && streakCount > 0 && daysAgo < streakCount;
      if (hasTx || inStreak) {
        activeCount++;
      }
    });

    const days = Math.min(7, Math.max(0, activeCount));
    const pct = Math.min(100, Math.round((days / 7) * 100));
    const bonus = days * 100;

    return { activeWeeklyDays: days, weeklyPct: pct, weeklyBonus: bonus };
  }, [transactions, realGamificationStreak, user?.streak_count]);

  // Modals state
  const [avatarModalVisible, setAvatarModalVisible] = useState(false);
  const [avatarPickerVisible, setAvatarPickerVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [signedQrPayload, setSignedQrPayload] = useState('');
  const [updatingAvatar, setUpdatingAvatar] = useState(false);

  useEffect(() => {
    if (!qrModalVisible || !user?.id) return;
    let mounted = true;
    (async () => {
      try {
        const res = await issueSignedQrToken('student_id', null, 300);
        if (mounted && res?.token) {
          setSignedQrPayload(res.token);
          return;
        }
      } catch (_) {}
      if (mounted) {
        setSignedQrPayload(getQrVerificationPayload(getFeedxId(), resolveQuizueId(user)));
      }
    })();
    return () => {
      mounted = false;
    };
  }, [qrModalVisible, user]);

  useEffect(() => {
    const unsubscribe = roadmapService.subscribe(() => {
      setActiveRoadmap(roadmapService.getActiveRoadmapSummary());
    });

    if (user?.id) {
      roadmapService.fetchProgressFromSupabase(user.id)
        .then(() => {
          setActiveRoadmap(roadmapService.getActiveRoadmapSummary());
        })
        .catch(() => { });
    }
    return unsubscribe;
  }, [user?.id]);

  const handleSelectAvatar = async (url) => {
    if (!user?.id) return;
    setUpdatingAvatar(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ avatar_url: url })
        .eq('id', user.id);

      if (error) console.warn('[handleSelectAvatar] Supabase warning:', error.message);

      setUser({ ...user, avatar_url: url });
      setAvatarPickerVisible(false);
      FeedxAlert.alert('Avatar Updated', 'Your student profile avatar has been updated successfully!');
    } catch (err) {
      console.error('[handleSelectAvatar] Error:', err);
      FeedxAlert.alert('Update Failed', err?.message || 'Unable to update profile avatar.');
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const { colors, isDark } = useTheme();

  const handlePickCustomImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        if (!user?.id) return;
        setUpdatingAvatar(true);
        try {
          const uploadedUrl = await uploadProfilePhoto(user.id, result.assets[0].uri);
          setUser({ ...user, avatar_url: uploadedUrl });
          setAvatarPickerVisible(false);
          FeedxAlert.alert('Avatar Updated', 'Your student profile avatar has been uploaded successfully!');
        } catch (uploadErr) {
          FeedxAlert.alert('Upload Failed', uploadErr?.message || 'Unable to upload profile avatar.');
        } finally {
          setUpdatingAvatar(false);
        }
      }
    } catch (err) {
      FeedxAlert.alert('Image Selection Failed', 'Unable to pick image from gallery.');
    }
  };

  if (!user) return null;
  const derivedEmailName = user?.email ? user.email.split('@')[0].replace(/[._0-9]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase()) : '';
  const userName = (user?.full_name && user.full_name !== 'User' && user.full_name !== 'Student') ? user.full_name : (derivedEmailName || 'Student');
  const role = String(user?.role || '').trim().toLowerCase();
  const isAdmin = isAdminRole(role);

  const rollNumber = isAdmin ? null : (user?.pin_number || user?.roll_no || user?.roll_number || user?.student_id || null);
  const collegeName = user?.college_name || user?.colleges?.college_name || user?.colleges?.name || user?.college?.name || (isAdmin ? (role === 'super_admin' ? 'FEEDX Master Control' : 'State Polytechnic Institution') : 'State Polytechnic Institution');
  const departmentName = user?.department || (isAdmin ? (role === 'super_admin' ? 'Executive Administration' : 'Campus Administration') : null);
  const branchName = isAdmin ? '' : (user?.branch || 'Polytechnic Engineering');
  const yearText = (!isAdmin && user?.year) ? `${user.year}${user.semester ? ` • Sem ${user.semester}` : ''}` : '';

  const getCompletionPercentage = () => {
    return calculateProfileCompletion(user);
  };

  const getFeedxId = () => {
    return resolveStandardFeedXId(user);
  };

  const handleShareProfile = async () => {
    try {
      const feedxId = getFeedxId();
      const message = `👤 Name: ${userName}\n🎓 FEEDX ID: ${feedxId}\n🔗 Profile: https://feedxpolytechnic.com/verify/${feedxId}\n\n📱 Download FEEDX Identity App for Polytechnic Students!`;
      await Share.share({
        message,
        title: `${userName}'s FEEDX Profile`,
      });
    } catch (e) {
      console.warn('Share profile error:', e);
    }
  };

  const handleCopyFeedxId = async () => {
    const feedxId = getFeedxId();
    const res = await copyOrShareText(feedxId, 'FEEDX ID');
    if (res === 'copied') {
      FeedxAlert.alert('Copied!', `FEEDX ID (${feedxId}) copied to your clipboard.`);
    }
  };

  const handleLogout = () => {
    FeedxAlert.alert('Sign Out', 'Are you sure you want to log out of FEEDX?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            router.replace('/login');
          } catch (e) {
            FeedxAlert.alert('Logout Failed', e.message);
          }
        },
      },
    ]);
  };

  const completionPct = getCompletionPercentage();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>

      {/* Top Header Row */}
      <View
        style={[
          styles.topHeader,
          { borderBottomColor: colors.cardBorder, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <Text style={[styles.topHeaderTitle, { color: colors.textPrimary, flex: 1, minWidth: 0, fontSize: isSmallPhone ? 17 : 20 }]} numberOfLines={1}>
          {isAdmin ? 'Admin Profile' : 'Profile'}
        </Text>

        <View style={[styles.topHeaderActionsRow, isSmallPhone && { gap: 6 }]}>
          <TouchableOpacity
            style={[styles.topHeaderIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
            onPress={() => router.push(isAdmin ? '/(tabs)/admin/notifications' : '/(tabs)/updates')}
            activeOpacity={0.75}
            accessibilityLabel="Notifications"
          >
            <Bell size={18} color={colors.textPrimary} strokeWidth={1.9} />
            {unreadNotifs > 0 && (
              <View style={[styles.headerUnreadBadge, { borderColor: colors.background }]}>
                <Text style={styles.headerUnreadBadgeText}>
                  {unreadNotifs > 99 ? '99+' : unreadNotifs}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.topHeaderIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
            onPress={() => router.push('/profile-edit')}
            activeOpacity={0.75}
            accessibilityLabel="Edit Profile"
          >
            <Edit3 size={17} color={colors.textPrimary} strokeWidth={1.9} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.topHeaderIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
            onPress={() => router.push('/bookmarks')}
            activeOpacity={0.75}
          >
            <Bookmark size={17} color={colors.textPrimary} strokeWidth={1.9} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.topHeaderIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
            onPress={() => router.push('/institutional-settings')}
            activeOpacity={0.75}
          >
            <Settings size={17} color={colors.textPrimary} strokeWidth={1.9} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.topHeaderIconBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
            onPress={handleShareProfile}
            activeOpacity={0.75}
          >
            <Share2 size={17} color={colors.textPrimary} strokeWidth={1.9} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(safeBottom + 96, 110) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Royal-Blue Student Identity Card (v2.5 Lock) */}
        <Animated.View entering={FadeInUp.duration(360)}>
          <LinearGradient
            colors={[colors.primary, colors.pressedBlue]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.horizontalProfileCard}
          >
            {/* Top Section: Avatar & Essential Identity */}
            <View style={styles.profileCardTopRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setAvatarPickerVisible(true)}
                onLongPress={() => setAvatarModalVisible(true)}
                delayLongPress={400}
                style={styles.horizontalAvatarWrapper}
              >
                <UserAvatar user={user} size={64} showBadge animated />
                <View style={[styles.horizontalCameraBadge, { backgroundColor: colors.orange, borderColor: '#FFFFFF' }]}>
                  <Camera size={11} color="#FFF" strokeWidth={2.2} />
                </View>
              </TouchableOpacity>

              <View style={styles.profileCardNameCol}>
                <View style={styles.horizontalNameRow}>
                  <Text style={[styles.horizontalNameText, { color: '#FFFFFF' }]}>
                    {userName}
                  </Text>
                  <BadgeCheck size={17} color="#FFFFFF" strokeWidth={2.2} style={{ marginLeft: 5, flexShrink: 0 }} />
                </View>

                <View style={styles.horizontalRoleRow}>
                  <View style={[styles.horizontalRoleBadge, { backgroundColor: 'rgba(255, 255, 255, 0.18)' }]}>
                    {role === 'super_admin' ? (
                      <Shield size={11} color="#FFFFFF" strokeWidth={2.2} />
                    ) : isAdmin ? (
                      <Building2 size={11} color="#FFFFFF" strokeWidth={2.2} />
                    ) : (
                      <GraduationCap size={12} color="#FFFFFF" strokeWidth={2.2} />
                    )}
                    <Text style={[styles.horizontalRoleText, { color: '#FFFFFF' }]}>
                      {role === 'super_admin' ? 'Super admin' : isAdmin ? 'College admin' : 'Polytechnic student'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Identifiers Chips (FEEDX ID & PIN) */}
            <View style={styles.identifiersRow}>
              {!isAdmin && (
                <TouchableOpacity
                  onPress={() => setQrModalVisible(true)}
                  activeOpacity={0.75}
                  style={[styles.horizontalIdPill, { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.28)' }]}
                >
                  <Text style={[styles.idLabelText, { color: '#EDF3FF' }]}>ID:</Text>
                  <Text style={[styles.horizontalIdText, { color: '#FFFFFF' }]}>{getFeedxId()}</Text>
                  <QrCode size={13} color="#FFFFFF" style={{ marginLeft: 4, flexShrink: 0 }} strokeWidth={2} />
                </TouchableOpacity>
              )}

              {Boolean(rollNumber) && (
                <View style={[styles.rollNoPill, { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.28)' }]}>
                  <Hash size={11} color="#FFF1E2" style={{ flexShrink: 0 }} strokeWidth={2.2} />
                  <Text style={[styles.rollNoLabel, { color: '#FFF1E2' }]}>PIN:</Text>
                  <Text style={[styles.rollNoText, { color: '#FFFFFF' }]}>{rollNumber}</Text>
                </View>
              )}
            </View>

            {/* Academic / Institutional Metadata */}
            <View style={[styles.academicDetailsBox, { backgroundColor: 'rgba(16, 22, 38, 0.18)', borderColor: 'rgba(255,255,255,0.2)' }]}>
              {isAdmin ? (
                <>
                  <View style={styles.academicDetailRow}>
                    <Shield size={13} color="#EDF3FF" style={{ marginTop: 2, flexShrink: 0 }} strokeWidth={2} />
                    <Text style={[styles.academicDetailText, { color: '#FFFFFF', fontWeight: '700' }]}>
                      {departmentName || 'Campus Administration'}
                    </Text>
                  </View>
                  <View style={styles.academicDetailRow}>
                    <MapPin size={13} color="#DCE9FF" style={{ marginTop: 2, flexShrink: 0 }} strokeWidth={2} />
                    <Text style={[styles.academicDetailText, { color: '#EDF3FF' }]}>
                      {collegeName}
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  {Boolean(branchName) && (
                    <View style={styles.academicDetailRow}>
                      <BookOpen size={12} color="#EDF3FF" style={{ marginTop: 2, flexShrink: 0 }} strokeWidth={2} />
                      <Text style={[styles.academicDetailText, { color: '#FFFFFF' }]}>
                        {branchName}{yearText ? ` • ${yearText}` : ''}
                      </Text>
                    </View>
                  )}
                  <View style={styles.academicDetailRow}>
                    <MapPin size={12} color="#DCE9FF" style={{ marginTop: 2, flexShrink: 0 }} strokeWidth={2} />
                    <Text style={[styles.academicDetailText, { color: '#EDF3FF' }]}>
                      {collegeName}
                    </Text>
                  </View>
                </>
              )}
            </View>

            {/* Quick Actions at Card Bottom */}
            <View style={styles.cardQuickActionsRow}>
              {!isAdmin && (
                <TouchableOpacity
                  style={[styles.cardQuickActionBtn, { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }]}
                  onPress={() => setQrModalVisible(true)}
                  activeOpacity={0.85}
                >
                  <CreditCard size={13} color={colors.primary} strokeWidth={2.1} />
                  <Text style={[styles.cardQuickActionText, { color: colors.primary }]}>Digital ID</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.cardQuickActionBtn, { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderColor: 'rgba(255, 255, 255, 0.35)' }]}
                onPress={() => router.push('/profile-edit')}
                activeOpacity={0.85}
              >
                <Edit2 size={12} color="#FFFFFF" strokeWidth={2.1} />
                <Text style={[styles.cardQuickActionText, { color: '#FFFFFF' }]}>Edit profile</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Profile Completion Meter (Auto-hides when profile is 100% completed) */}
        {!isAdmin && completionPct < 100 && (
          <Animated.View entering={FadeInDown.delay(150).springify()} style={[styles.completionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.completionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.completionTitle, { color: colors.textPrimary }]}>Profile completion</Text>
              </View>
              <Text style={[styles.completionPercentage, { color: colors.primary }]}>
                <AnimatedNumber value={completionPct} suffix="%" />
              </Text>
            </View>
            <AnimatedProgressBar percentage={completionPct} color={colors.primary} height={6} />
            <Text style={[styles.completionSub, { color: colors.textMuted }]}>Complete your student details for personalized updates</Text>
          </Animated.View>
        )}

        {/* 2. Daily Streak Activity */}
        {!isAdmin && <LeetCodeStreakCard user={user} />}

        {/* 3. White-first Learning & Activity Overview (v2.5 Screen 007) */}
        {!isAdmin && (
          <Animated.View entering={FadeInDown.delay(180).springify()} style={[styles.referencePerformanceCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.refPerfHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Activity size={18} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.refPerfTitle, { color: colors.textPrimary }]}>Learning & progress</Text>
              </View>

              <TouchableOpacity
                style={[styles.refWalletBtn, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(255, 128, 0,0.35)' : 'rgba(255, 128, 0,0.22)' }]}
                onPress={() => router.push('/rewards')}
                activeOpacity={0.8}
              >
                <CreditCard size={13} color={colors.orange} strokeWidth={2} />
                <Text style={[styles.refWalletText, { color: colors.orangeDark }]}>Rewards</Text>
              </TouchableOpacity>
            </View>

            {/* 4 Stat Boxes: Tokens, Coins, Streak, Level */}
            <View style={styles.ref4StatRow}>
              <View style={[styles.refStatBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <Text style={[styles.refPointsVal, { color: colors.textPrimary }]}>
                  <AnimatedNumber value={gamificationWallet?.tokens !== undefined ? gamificationWallet.tokens : (user?.tokens !== undefined ? user.tokens : (realGamificationStreak?.xp_points !== undefined ? realGamificationStreak.xp_points : (user?.xp_points ?? 0)))} />
                </Text>
                <View style={styles.refStatLblRow}>
                  <Zap size={10} color={colors.primary} strokeWidth={2.2} />
                  <Text style={[styles.refStatLbl, { color: colors.textMuted }]}>Tokens</Text>
                </View>
              </View>

              <View style={[styles.refStatBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <Text style={[styles.refCoinsVal, { color: colors.orangeDark }]}>
                  <AnimatedNumber value={gamificationWallet?.gold_coins !== undefined ? gamificationWallet.gold_coins : (user?.gold_coins !== undefined ? user.gold_coins : (user?.coins ?? 0))} />
                </Text>
                <View style={styles.refStatLblRow}>
                  <Coins size={10} color={colors.orange} strokeWidth={2.2} />
                  <Text style={[styles.refStatLbl, { color: colors.textMuted }]}>Coins</Text>
                </View>
              </View>

              <View style={[styles.refStatBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <Text style={[styles.refStreakVal, { color: colors.orange }]}>
                  <AnimatedNumber value={realGamificationStreak?.current_streak ?? user?.streak_count ?? 0} suffix="d" />
                </Text>
                <View style={styles.refStatLblRow}>
                  <Flame size={10} color={colors.orange} strokeWidth={2.2} />
                  <Text style={[styles.refStatLbl, { color: colors.textMuted }]}>Streak</Text>
                </View>
              </View>

              <View style={[styles.refStatBox, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                <Text style={[styles.refLevelVal, { color: colors.primary }]}>
                  <AnimatedNumber value={Math.max(1, Math.floor(((realGamificationStreak?.xp_points ?? gamificationWallet?.tokens ?? user?.xp_points ?? 0) / 500)) + 1)} />
                </Text>
                <View style={styles.refStatLblRow}>
                  <Shield size={10} color={colors.primary} strokeWidth={2.2} />
                  <Text style={[styles.refStatLbl, { color: colors.textMuted }]}>Level</Text>
                </View>
              </View>
            </View>

            {/* Warm Orange Highlight Card: My Roadmap */}
            <TouchableOpacity
              style={[styles.roadmapWarmCard, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(255, 128, 0,0.3)' : 'rgba(255, 128, 0,0.2)' }]}
              onPress={() => router.push('/roadmap')}
              activeOpacity={0.85}
            >
              <View style={styles.refProgressHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, marginRight: 8 }}>
                  <Compass size={15} color={colors.orange} strokeWidth={2} />
                  <Text style={[styles.refProgressTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {activeRoadmap.hasActiveRoadmap ? `My roadmap: ${activeRoadmap.title}` : 'My roadmap'}
                  </Text>
                </View>
                {activeRoadmap.hasActiveRoadmap && (
                  <Text style={[styles.refProgressValText, { color: colors.orangeDark }]}>
                    <AnimatedNumber value={activeRoadmap.percentage} suffix="%" />
                  </Text>
                )}
              </View>
              {activeRoadmap.hasActiveRoadmap ? (
                <>
                  <AnimatedProgressBar percentage={activeRoadmap.percentage} color={colors.orange} height={7} />
                  <Text style={[styles.refProgressSub, { color: colors.orangeDark }]}>
                    {activeRoadmap.completedPhasesCount} of {activeRoadmap.totalPhasesCount} phases complete ({activeRoadmap.remainingDays} days remaining)
                  </Text>
                </>
              ) : (
                <Text style={[styles.refProgressSub, { color: colors.orangeDark }]}>
                  Select a career roadmap in Explore to track milestones and learning progress.
                </Text>
              )}
            </TouchableOpacity>

            {/* Today's Progress */}
            <View style={styles.refProgressSection}>
              <View style={styles.refProgressHeaderRow}>
                <Text style={[styles.refProgressTitle, { color: colors.textPrimary }]}>Today&apos;s progress</Text>
                <Text style={[styles.refProgressValText, { color: colors.textSecondary }]}>
                  <AnimatedNumber value={currentTodayPoints} /> / {dailyTarget} pts
                </Text>
              </View>
              <AnimatedProgressBar percentage={todayProgressPercent} color={colors.primary} height={7} />
              <Text style={[styles.refProgressSub, { color: colors.textMuted }]}>
                {currentTodayPoints >= dailyTarget
                  ? `Daily goal reached (+${currentTodayPoints} earned)`
                  : `${Math.max(0, dailyTarget - currentTodayPoints)} remaining toward today's goal`}
              </Text>
            </View>

            {/* Next Achievement */}
            <View style={styles.refProgressSection}>
              <View style={styles.refProgressHeaderRow}>
                <Text style={[styles.refProgressTitle, { color: colors.textPrimary }]}>Next milestone</Text>
                <Text style={[styles.refProgressValText, { color: colors.textSecondary }]}>
                  <AnimatedNumber value={currentCoins} /> / {nextMilestone.target} coins
                </Text>
              </View>
              <AnimatedProgressBar percentage={milestoneProgress} color={colors.orange} height={7} />
              <Text style={[styles.refProgressSub, { color: colors.textMuted }]}>
                {currentCoins >= nextMilestone.target
                  ? `Unlocked: ${nextMilestone.title}`
                  : `Earn ${nextMilestone.target - currentCoins} more coins for ${nextMilestone.title}`}
              </Text>
            </View>

            {/* Weekly Progress */}
            <View style={styles.refProgressSection}>
              <View style={styles.refProgressHeaderRow}>
                <Text style={[styles.refProgressTitle, { color: colors.textPrimary }]}>Weekly activity</Text>
                <Text style={[styles.refProgressValText, { color: colors.textSecondary }]}>
                  <AnimatedNumber value={weeklyPct} suffix="%" />
                </Text>
              </View>
              <AnimatedProgressBar percentage={weeklyPct} color={colors.primary} height={7} />
              <Text style={[styles.refProgressSub, { color: colors.textMuted }]}>{activeWeeklyDays} / 7 days active this week (+{weeklyBonus} bonus)</Text>
            </View>
          </Animated.View>
        )}

        {/* 4. My Activity & Account / Support Cards */}
        <Animated.View entering={FadeInDown.delay(200).springify()} style={{ marginHorizontal: 16, marginTop: 4, gap: 12 }}>
          {!isAdmin && (
            <TouchableOpacity
              style={[styles.savedBookmarksActionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              onPress={() => router.push('/bookmarks')}
              activeOpacity={0.85}
            >
              <View style={[styles.savedBookmarksIconBox, { backgroundColor: colors.blueTint }]}>
                <Bookmark size={19} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.savedBookmarksTitle, { color: colors.textPrimary }]}>Saved resources & bookmarks</Text>
                <Text style={[styles.savedBookmarksSubtitle, { color: colors.textMuted }]}>
                  View saved notes, opportunities, posts & events
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          )}

          {/* Account & Support Group Card (Screen 007) */}
          <View style={[styles.accountSupportCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Text style={[styles.accountSupportHeader, { color: colors.textMuted }]}>Account & support</Text>

            <TouchableOpacity
              style={[styles.accountRow, { borderBottomWidth: 1, borderBottomColor: colors.border }]}
              onPress={() => router.push('/institutional-settings')}
              activeOpacity={0.75}
            >
              <Settings size={17} color={colors.primary} strokeWidth={1.9} />
              <Text style={[styles.accountRowLabel, { color: colors.textPrimary }]}>Account settings</Text>
              <ChevronRight size={17} color={colors.textMuted} strokeWidth={1.9} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.accountRow, { borderBottomWidth: 1, borderBottomColor: colors.border }]}
              onPress={() => router.push('/support')}
              activeOpacity={0.75}
            >
              <HelpCircle size={17} color={colors.primary} strokeWidth={1.9} />
              <Text style={[styles.accountRowLabel, { color: colors.textPrimary }]}>Help & support</Text>
              <ChevronRight size={17} color={colors.textMuted} strokeWidth={1.9} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.accountRow, { borderBottomWidth: 1, borderBottomColor: colors.border }]}
              onPress={() => router.push('/account-deletion')}
              activeOpacity={0.75}
            >
              <Trash2 size={17} color={colors.danger} strokeWidth={1.9} />
              <Text style={[styles.accountRowLabel, { color: colors.danger }]}>Account & data deletion</Text>
              <ChevronRight size={17} color={colors.danger} strokeWidth={1.9} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.accountRow}
              onPress={handleLogout}
              activeOpacity={0.75}
            >
              <LogOut size={17} color={colors.danger} strokeWidth={1.9} />
              <Text style={[styles.accountRowLabel, { color: colors.danger }]}>Log out</Text>
              <ChevronRight size={17} color={colors.danger} strokeWidth={1.9} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Modal: Fullscreen Avatar View */}
        <Modal visible={avatarModalVisible} transparent animationType="fade" onRequestClose={() => setAvatarModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setAvatarModalVisible(false)}>
              <X size={24} color="#FFF" strokeWidth={2} />
            </TouchableOpacity>
            <UserAvatar user={user} size={Math.min(width - 80, 280)} showBadge={false} />
            <TouchableOpacity
              style={[styles.uploadCustomBtn, { width: Math.min(width - 80, 280), marginTop: 24 }]}
              onPress={() => {
                setAvatarModalVisible(false);
                setAvatarPickerVisible(true);
              }}
            >
              <LinearGradient colors={[colors.primary, colors.pressedBlue]} style={styles.uploadCustomGradient}>
                <Camera size={18} color="#FFF" style={{ marginRight: 8 }} strokeWidth={2} />
                <Text style={styles.uploadCustomText}>Change Avatar</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Modal>

        {/* Modal: Full-screen FEEDX ID QR Code */}
        <Modal visible={qrModalVisible} transparent animationType="slide" onRequestClose={() => setQrModalVisible(false)}>
          <View style={styles.qrOverlay}>
            <View style={[styles.qrCard, { backgroundColor: colors.card, borderColor: colors.cardBorder, width: Math.min(Math.max(width - 32, 260), modalMaxWidth) }]}>
              <View style={styles.qrHeader}>
                <Text style={[styles.qrTitle, { color: colors.textPrimary }]}>FEEDX Digital ID QR</Text>
                <TouchableOpacity onPress={() => setQrModalVisible(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <X size={20} color={colors.textPrimary} strokeWidth={2} />
                </TouchableOpacity>
              </View>

              <View style={styles.qrBody}>
                <QRCode
                  value={signedQrPayload || getQrVerificationPayload(getFeedxId(), resolveQuizueId(user))}
                  size={Math.min(200, Math.max(140, width - 128))}
                  color="#111111"
                  backgroundColor="#FFFFFF"
                />
                <Text style={[styles.qrIdText, { color: colors.primary }]}>{getFeedxId()}</Text>
                <Text style={[styles.qrNameText, { color: colors.textSecondary }]}>{userName}</Text>
              </View>

              <TouchableOpacity style={[styles.copyBtn, { backgroundColor: colors.primary }]} onPress={handleCopyFeedxId}>
                <Copy size={16} color="#FFF" style={{ marginRight: 8 }} strokeWidth={2} />
                <Text style={styles.copyBtnText}>Copy FEEDX ID</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Modal: Interactive Avatar Picker */}
        <Modal visible={avatarPickerVisible} transparent animationType="slide" onRequestClose={() => setAvatarPickerVisible(false)}>
          <View style={styles.qrOverlay}>
            <View style={[styles.avatarPickerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder, width: Math.min(Math.max(width - 32, 272), modalMaxWidth) }]}>
              <View style={styles.qrHeader}>
                <Text style={[styles.qrTitle, { color: colors.textPrimary }]}>Choose profile avatar</Text>
                <TouchableOpacity onPress={() => setAvatarPickerVisible(false)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <X size={20} color={colors.textPrimary} strokeWidth={2} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.pickerSubTitle, { color: colors.textMuted }]}>
                Select an avatar preset or upload a photo from your device gallery.
              </Text>

              <TouchableOpacity
                style={styles.uploadCustomBtn}
                onPress={handlePickCustomImage}
                disabled={updatingAvatar}
                activeOpacity={0.8}
              >
                <LinearGradient colors={[colors.primary, colors.pressedBlue]} style={styles.uploadCustomGradient}>
                  <ImageIcon size={18} color="#FFF" style={{ marginRight: 8 }} strokeWidth={2} />
                  <Text style={styles.uploadCustomText}>Upload photo from gallery</Text>
                </LinearGradient>
              </TouchableOpacity>

              <Text style={[styles.presetsHeader, { color: colors.textSecondary }]}>Preset avatars</Text>

              <ScrollView contentContainerStyle={styles.avatarGrid} showsVerticalScrollIndicator={false}>
                {AVATAR_PRESETS.map((preset) => (
                  <TouchableOpacity
                    key={preset.id}
                    style={[
                      styles.presetItem,
                      {
                        width: isSmallPhone ? '48%' : '31%',
                        backgroundColor: colors.surface,
                        borderColor: colors.cardBorder,
                      },
                      user?.avatar_url === preset.url && styles.presetItemActive
                    ]}
                    onPress={() => handleSelectAvatar(preset.url)}
                    disabled={updatingAvatar}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.presetImg, { backgroundColor: preset.color, alignItems: 'center', justifyContent: 'center' }]}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 18 }}>
                        {(userName || preset.name || 'FX').trim().slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.presetName, { color: colors.textPrimary }]} numberOfLines={1}>
                      {preset.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {updatingAvatar && (
                <View style={styles.updatingOverlay}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={{ color: '#FFF', fontWeight: '700', marginTop: 10 }}>Updating avatar...</Text>
                </View>
              )}
            </View>
          </View>
        </Modal>

        <View style={styles.footer}>
          <Text style={styles.footerText}>FEEDX POLYTECHNIC • STUDENT PORTAL</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingTop: 6, paddingBottom: 100 },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topHeaderTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  topHeaderActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topHeaderIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerUnreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF8000',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#0F172A',
  },
  headerUnreadBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
    includeFontPadding: false,
  },

  // Horizontal Profile Card Styles (Zero Overflow, Responsive)
  horizontalProfileCard: {
    flexDirection: 'column',
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    marginHorizontal: 20,
    marginTop: 6,
    marginBottom: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  profileCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  horizontalAvatarWrapper: {
    position: 'relative',
    flexShrink: 0,
  },
  horizontalCameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0055FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  profileCardNameCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 4,
  },
  horizontalNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    flexWrap: 'wrap',
    gap: 4,
  },
  horizontalNameText: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  horizontalRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  horizontalRoleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  horizontalRoleText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  identifiersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  horizontalIdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: '100%',
  },
  idLabelText: {
    fontSize: 10,
    fontWeight: '800',
    marginRight: 4,
  },
  horizontalIdText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  rollNoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
    maxWidth: '100%',
  },
  rollNoLabel: {
    fontSize: 10,
    fontWeight: '800',
  },
  rollNoText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  academicDetailsBox: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  academicDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  academicDetailText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
    flex: 1,
  },
  cardQuickActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  cardQuickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 5,
  },
  cardQuickActionText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  // Profile Completion Meter
  completionCard: {
    marginHorizontal: 20,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  completionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  completionTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 13 },
  completionPercentage: { fontFamily: FONT_FAMILY.heading, fontSize: 13, color: '#0055FF' },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#0055FF',
    borderRadius: 3,
  },
  completionSub: { fontSize: 11, fontWeight: '600' },

  // Reference Performance Card Styles (Dark Navy Layout)
  referencePerformanceCard: {
    marginHorizontal: 20,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 20,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  refPerfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refPerfTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  refWalletBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FF8000',
    backgroundColor: '#FFF1E2',
  },
  refWalletText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 12,
    color: '#A94300',
  },
  ref4StatRow: {
    flexDirection: 'row',
    gap: 8,
  },
  refStatBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  refPointsVal: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  refCoinsVal: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 19,
    color: '#FF8000',
    marginBottom: 4,
  },
  refStreakVal: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FF8000',
    marginBottom: 4,
  },
  refLevelVal: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0055FF',
    marginBottom: 4,
  },
  refStatLblRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  refStatLbl: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  refProgressSection: {
    gap: 6,
  },
  refProgressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refProgressTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    flex: 1,
    marginRight: 8,
  },
  refProgressValText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
  },
  refProgressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  refProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  refProgressSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },

  // Season Card Styles
  seasonCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 20,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  seasonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seasonTitle: {
    fontSize: 14.5,
    fontWeight: '900',
  },
  seasonSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  seasonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  seasonBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FF8000',
    letterSpacing: 0.5,
  },
  seasonProgressTrack: {
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(255, 128, 0, 0.15)',
    overflow: 'hidden',
    marginTop: 2,
  },
  seasonProgressFill: {
    height: '100%',
    borderRadius: 3.5,
  },
  seasonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seasonMetaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  seasonRewardsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  seasonRewardsBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FF8000',
  },

  // Streak Card Styles
  streakCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 20,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  streakHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakCardTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  currentStreakBadge: {
    backgroundColor: '#FFF1E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FF8000',
  },
  currentStreakBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#A94300',
  },
  streakMetricsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricVal: {
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 2,
  },
  metricLbl: {
    fontSize: 10,
    fontWeight: '700',
  },
  viewToggleContainer: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#94A3B8',
  },
  subSectionTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  weeklyBubblesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  dayBubbleItem: {
    alignItems: 'center',
    gap: 6,
  },
  dayBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBubbleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  dayLabelText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Avatar Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },

  // QR Modal Styles
  qrOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrCard: {
    width: '92%',
    maxWidth: 460,
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  qrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
  },
  qrTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
  },
  qrBody: {
    backgroundColor: '#FFF',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    width: '100%',
  },
  qrIdText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 16,
    letterSpacing: 0.5,
  },
  qrNameText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    height: 48,
    borderRadius: 14,
    width: '100%',
    marginTop: 20,
  },
  copyBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // Avatar Picker Modal Styles
  avatarPickerCard: {
    width: '92%',
    maxWidth: 500,
    maxHeight: '84%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  pickerSubTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 16,
    lineHeight: 16,
  },
  uploadCustomBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
  },
  uploadCustomGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  uploadCustomText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800',
  },
  presetsHeader: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  presetItem: {
    width: '31%',
    minHeight: 84,
    alignItems: 'center',
    padding: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  presetItemActive: {
    borderColor: '#0055FF',
    borderWidth: 2,
  },
  presetImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginBottom: 6,
  },
  presetName: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  updatingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },

  savedBookmarksActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  savedBookmarksIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBookmarksTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  savedBookmarksBadge: {
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  savedBookmarksBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  savedBookmarksSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  roadmapWarmCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  accountSupportCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accountSupportHeader: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  accountRowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },

  footer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 1,
  },
});
