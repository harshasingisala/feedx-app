import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, Platform } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useResponsive } from '@/constants/responsive';

const TOOLS = [
  {
    id: 'quiz',
    title: 'Daily Quiz Manager',
    description: 'Create 10 MCQs, configure coins & publish Daily Quiz in real-time',
    icon: 'help-circle-outline',
    route: '/admin/quiz-manager',
    tone: 'orange' as const,
  },
  {
    id: 'explore',
    title: 'Content Studio',
    description: 'Publish Quick Learn micro-lessons, tech roadmap cards & tips',
    icon: 'book-open-page-variant-outline',
    route: '/admin/explore-manager',
    tone: 'primary' as const,
  },
  {
    id: 'support',
    title: 'Support & Issues Triage',
    description: 'Resolve campus bug tickets, academic feedback & escalations',
    icon: 'inbox-outline',
    route: '/super-admin/support',
    tone: 'danger' as const,
  },
  {
    id: 'polls',
    title: 'Campus Polls & Surveys',
    description: 'Create multi-option student polls, monitor votes & close in real-time',
    icon: 'vote-outline',
    route: '/admin/polls',
    tone: 'primary' as const,
  },
  {
    id: 'colleges',
    title: 'Institutes & Campuses',
    description: 'Manage affiliated colleges, branches, fee structures & codes',
    icon: 'domain',
    route: '/super-admin/colleges',
    tone: 'primary' as const,
  },
  {
    id: 'admins',
    title: 'Campus Administrators',
    description: 'Provision credentials & assign institutional administrative privileges',
    icon: 'shield-account-outline',
    route: '/super-admin/admins',
    tone: 'orange' as const,
  },
  {
    id: 'community',
    title: 'Community Moderator',
    description: 'Broadcast announcements, pin discussions & moderate feed',
    icon: 'forum-outline',
    route: '/super-admin/community',
    tone: 'primary' as const,
  },
  {
    id: 'system',
    title: 'Global Control Hub',
    description: 'Live platform telemetry, database metrics & maintenance',
    icon: 'server-network',
    route: '/super-admin',
    tone: 'primary' as const,
  }
];

export default function SuperAdminTools() {
  const router = useRouter();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth, columns, gridItemWidth } = useResponsive();
  const cols = columns(1, 2, 2, 3, 4, 4);
  const cardWidth = gridItemWidth(cols, 12, horizontalPadding, contentMaxWidth);

  const getToneStyle = (tone: 'primary' | 'orange' | 'danger') => {
    if (tone === 'orange') return { fg: colors.orangeDark, bg: colors.orangeTint, border: colors.orange };
    if (tone === 'danger') return { fg: colors.danger, bg: colors.dangerTint, border: colors.danger };
    return { fg: colors.primary, bg: colors.blueTint, border: colors.activeBlueLens };
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <View style={[styles.headerIcon, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
          <MaterialCommunityIcons name="toolbox-outline" size={24} color={colors.orangeDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Super Admin Tools</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>Management console & shortcuts</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 48, 100) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {TOOLS.map((tool, index) => {
            const t = getToneStyle(tool.tone);
            return (
              <Animated.View 
                key={tool.id} 
                entering={FadeInDown.delay(index * 60).springify()}
                style={[styles.cardWrapper, { width: cardWidth }]}
              >
                <TouchableOpacity 
                  style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                  activeOpacity={0.8}
                  onPress={() => router.push(tool.route as any)}
                >
                  <View style={[styles.iconContainer, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <MaterialCommunityIcons name={tool.icon as any} size={28} color={t.fg} />
                  </View>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]} numberOfLines={1}>{tool.title}</Text>
                  <Text style={[styles.cardDesc, { color: colors.textSecondary }]} numberOfLines={3}>{tool.description}</Text>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  title: {
    fontSize: 20,
    fontFamily: FONT_FAMILY.heading,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  cardWrapper: {
    marginBottom: 4,
  },
  card: {
    borderRadius: 20,
    padding: 16,
    alignItems: 'flex-start',
    borderWidth: 1,
    minHeight: 165,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: FONT_FAMILY.body,
  }
});
