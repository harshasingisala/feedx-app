import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

const TIMETABLE_FEATURES = [
  {
    id: '1',
    title: 'AI-Powered Class Schedule Generator',
    description: 'Automated timetable generation that eliminates faculty conflicts and optimizes room allocations across all branches.',
    badge: 'IN DEVELOPMENT',
    badgeType: 'orange' as const,
    icon: 'robot-industrial',
    highlights: ['Zero-conflict slot allocation', 'Smart room & lab assignment', '1-click full semester schedule creation']
  },
  {
    id: '2',
    title: 'Substitute Teacher Allocation Engine',
    description: '1-tap emergency substitute assignment when a faculty member takes leave, with automatic push notifications to students.',
    badge: 'TESTING PHASE',
    badgeType: 'primary' as const,
    icon: 'account-switch',
    highlights: ['Real-time free faculty matching', 'Instant student push alerts', 'Automated period logs']
  },
  {
    id: '3',
    title: 'Live Class Status & Room Swapping',
    description: 'Dynamic room re-assignment and live class status tracking (On Time, Delayed, Cancelled, Moved to Lab).',
    badge: 'PLANNED',
    badgeType: 'primary' as const,
    icon: 'map-marker-path',
    highlights: ['Live classroom tracking', 'Lab vs Lecture mode toggle', 'Emergency class cancellation broadcast']
  },
  {
    id: '4',
    title: 'Google & iOS Calendar Integration',
    description: 'Students and faculty can synchronize their daily timetable directly to Google Calendar, Apple Calendar, and Outlook.',
    badge: 'PLANNED',
    badgeType: 'primary' as const,
    icon: 'calendar-sync',
    highlights: ['Auto-sync on timetable update', 'Custom reminder alerts', 'Offline widget support']
  }
];

export default function AdminTimetableScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const activeTab = 'timetable';
  const [notified, setNotified] = useState(false);

  const isSuperAdmin = String(user?.role || '').trim().toLowerCase() === 'super_admin';

  useEffect(() => {
    if (user && !isSuperAdmin) {
      FeedxAlert.alert('Permission Denied', 'Academic Roadmap is reserved for Super Administrators.');
      router.replace('/(tabs)/admin');
    }
  }, [user, isSuperAdmin]);

  if (!user || !isSuperAdmin) {
    return null;
  }

  const features = TIMETABLE_FEATURES;

  const handleNotifyToggle = () => {
    setNotified(!notified);
    FeedxAlert.alert(
      !notified ? 'Notification Registered' : 'Preference Updated',
      !notified 
        ? 'You will be notified via admin push notifications as soon as Academic Timetables v3.5 launches!' 
        : 'Update notifications disabled.'
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding, borderBottomColor: colors.border },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)/admin')}>
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.badgeRow}>
            <View style={[styles.pulseDot, { backgroundColor: colors.orange }]} />
            <Text style={[styles.badgeText, { color: colors.orangeDark }]} numberOfLines={1}>FEATURE IN DEVELOPMENT • NEXT UPDATE v3.5</Text>
          </View>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Academic Roadmap</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 96, 120) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <Animated.View entering={FadeInDown.delay(100).duration(450)} style={[styles.heroCard, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
          <View style={styles.heroGradient}>
            <View style={[styles.heroIconBox, { backgroundColor: colors.activeBlueLens }]}>
              <MaterialCommunityIcons
                name="calendar-clock"
                size={34}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>Academic Timetables Module</Text>
              <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                Next-generation AI timetable engine designed for seamless schedule management across all departments.
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Roadmap Features Section */}
        <Text style={[styles.sectionHeaderTitle, { color: colors.textMuted }]}>FEATURES ARRIVING IN NEXT UPDATE</Text>

        {features.map((item, idx) => {
          const badgeFg = item.badgeType === 'orange' ? colors.orangeDark : colors.primary;
          const badgeBg = item.badgeType === 'orange' ? colors.orangeTint : colors.blueTint;
          return (
            <Animated.View
              key={item.id}
              entering={FadeInUp.delay(150 + idx * 80).duration(400)}
              style={[styles.featureCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.iconBox, { backgroundColor: badgeBg }]}>
                  <MaterialCommunityIcons name={item.icon as any} size={22} color={badgeFg} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: badgeBg, borderColor: colors.border }]}>
                      <Text style={[styles.statusBadgeText, { color: badgeFg }]}>{item.badge}</Text>
                    </View>
                  </View>
                  <Text style={[styles.featureDescription, { color: colors.textSecondary }]}>{item.description}</Text>
                </View>
              </View>

              <View style={[styles.highlightContainer, { backgroundColor: colors.surface }]}>
                {item.highlights.map((h, hIdx) => (
                  <View key={hIdx} style={styles.highlightItem}>
                    <Feather name="check-circle" size={13} color="#0055FF" />
                    <Text style={[styles.highlightText, { color: colors.textPrimary }]}>{h}</Text>
                  </View>
                ))}
              </View>
            </Animated.View>
          );
        })}

        {/* Notify Me Button */}
        <TouchableOpacity
          style={[styles.notifyBtn, { backgroundColor: notified ? '#0055FF' : colors.primary }]}
          onPress={handleNotifyToggle}
        >
          <Feather name={notified ? 'check' : 'bell'} size={18} color="#FFF" />
          <Text style={styles.notifyBtnText}>
            {notified ? 'NOTIFICATIONS ACTIVE FOR RELEASE' : 'NOTIFY ME ON v3.5 LAUNCH'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  pulseDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.8 },
  headerTitle: { fontSize: 20, fontFamily: FONT_FAMILY.heading },
  scrollContent: { padding: 20, paddingBottom: 120 },

  heroCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
  },
  heroGradient: { padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroIconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 17, fontFamily: FONT_FAMILY.heading, marginBottom: 4 },
  heroSub: { fontSize: 12, fontFamily: FONT_FAMILY.body, lineHeight: 17 },

  sectionHeaderTitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.subheading,
    letterSpacing: 1.2,
    marginBottom: 14,
  },

  featureCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
  },
  cardHeader: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  featureTitle: { flex: 1, fontSize: 15, fontFamily: FONT_FAMILY.subheading },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  statusBadgeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
  featureDescription: { fontSize: 12, fontFamily: FONT_FAMILY.body, lineHeight: 17 },

  highlightContainer: {
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  highlightItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  highlightText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },

  notifyBtn: {
    marginTop: 12,
    borderRadius: 25,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  notifyBtnText: { color: '#FFF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
});
