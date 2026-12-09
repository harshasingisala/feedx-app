import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { useGamification } from '@/context/GamificationContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import {
  getTodayChallenge,
  getAvailableChallenges,
  getStudentProgressStats,
  DailyChallenge,
  StudentProgressStats,
} from '@/services/dailyChallengeService';
import GlassCard from '@/components/ui/GlassCard';
import { useResponsive } from '@/constants/responsive';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';

const CATEGORIES = [
  { name: 'Programming', icon: 'code-tags', color: '#0055FF' },
  { name: 'Aptitude', icon: 'calculator', color: '#FF8000' },
  { name: 'Career', icon: 'briefcase-outline', color: '#0055FF' },
  { name: 'Communication', icon: 'forum-outline', color: '#FF8000' },
  { name: 'Gen Knowledge', icon: 'earth', color: '#0055FF' },
  { name: 'Academic', icon: 'school-outline', color: '#FF8000' },
];

export default function DailyChallengesDashboardScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { streak: gamificationStreak } = useGamification();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();

  const [todayChallenge, setTodayChallenge] = useState<DailyChallenge | null>(null);
  const [moreChallenges, setMoreChallenges] = useState<DailyChallenge[]>([]);
  const [stats, setStats] = useState<StudentProgressStats>({
    currentStreak: gamificationStreak?.current_streak ?? user?.streak_count ?? user?.streak ?? 1,
    longestStreak: gamificationStreak?.longest_streak ?? user?.max_streak ?? user?.longest_streak ?? user?.streak_count ?? 1,
    totalXp: gamificationStreak?.xp_points ?? user?.xp_points ?? 0,
    completedCount: 0,
    userLevel: Math.max(1, Math.floor((user?.xp_points || 0) / 500) + 1),
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const loadDashboardData = async () => {
    try {
      const [todayData, availableData, statsData] = await Promise.all([
        getTodayChallenge(user?.id),
        getAvailableChallenges(user?.id),
        getStudentProgressStats(user?.id),
      ]);

      setTodayChallenge(todayData);
      setMoreChallenges(availableData);
      setStats(statsData);
    } catch (e) {
      console.warn('Daily challenges load exception:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (gamificationStreak) {
      const timer = setTimeout(() => {
        setStats((prev) => ({
          ...prev,
          currentStreak: gamificationStreak.current_streak ?? prev.currentStreak,
          longestStreak: gamificationStreak.longest_streak ?? prev.longestStreak,
          totalXp: gamificationStreak.xp_points ?? prev.totalXp,
        }));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [gamificationStreak]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboardData();
    }, 0);
    return () => clearTimeout(timer);
  }, [user?.id]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const filteredMoreChallenges = moreChallenges.filter((c) => {
    if (selectedCategory === 'All') return true;
    return c.category.toLowerCase().includes(selectedCategory.toLowerCase());
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}  />}

      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.cardBorder, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => safeBack('/(tabs)')}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Daily Challenges</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>Build your skills, one challenge at a time.</Text>
        </View>
        <TouchableOpacity
          style={styles.historyBtn}
          onPress={() => router.push('/daily-challenges/history' as any)}
        >
          <Ionicons name="time-outline" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        {/* Compact Stat Cards (Streak, XP, Completed, Level) */}
        <Animated.View entering={FadeInDown.duration(400).springify()} style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.orangeTint, borderColor: colors.orangeSecondary }]}>
            <MaterialCommunityIcons name="fire" size={22} color={colors.orange} />
            <Text style={[styles.statVal, { color: colors.orangeDark }]}>{stats.currentStreak} Days</Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>Streak 🔥</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
            <FontAwesome5 name="star" size={18} color={colors.primary} />
            <Text style={[styles.statVal, { color: colors.primary }]}>{stats.totalXp} XP</Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>Total XP ⭐</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
            <Ionicons name="checkmark-done-circle-outline" size={22} color={colors.primary} />
            <Text style={[styles.statVal, { color: colors.primary }]}>{stats.completedCount}</Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>Completed ✓</Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.orangeTint, borderColor: colors.orangeSecondary }]}>
            <FontAwesome5 name="trophy" size={18} color={colors.orange} />
            <Text style={[styles.statVal, { color: colors.orangeDark }]}>Lvl {stats.userLevel}</Text>
            <Text style={[styles.statLbl, { color: colors.textMuted }]}>Level</Text>
          </View>
        </Animated.View>

        {/* TODAY'S FEATURED CHALLENGE */}
        <Animated.View entering={FadeInDown.delay(150).springify()} style={{ marginTop: 16 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>TODAY&apos;S FEATURED CHALLENGE</Text>
            <View style={styles.liveTag}>
              <View style={styles.liveDot} />
              <Text style={styles.liveTagText}>LIVE</Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 30 }} />
          ) : todayChallenge ? (
            <GlassCard style={styles.featuredCard}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.categoryBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.categoryBadgeText, { color: colors.primary }]}>{todayChallenge.category}</Text>
                </View>
                <View style={[styles.diffBadge, { backgroundColor: colors.orangeTint }]}>
                  <Text style={[styles.diffBadgeText, { color: colors.orangeDark }]}>{todayChallenge.difficulty}</Text>
                </View>
                <View style={[styles.xpTag, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.xpTagText, { color: colors.primary }]}>+{todayChallenge.xp_reward} Tokens</Text>
                </View>
              </View>

              <Text style={[styles.challengeTitle, { color: colors.textPrimary }]}>{todayChallenge.title}</Text>
              <Text style={[styles.challengeDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                {todayChallenge.description}
              </Text>

              <View style={styles.metaInfoRow}>
                <View style={styles.metaItem}>
                  <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>{todayChallenge.estimated_minutes} min</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="help-circle-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.metaText, { color: colors.textMuted }]}>{todayChallenge.challenge_type.toUpperCase()}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.primaryCtaBtn,
                  { backgroundColor: todayChallenge.completed_today ? colors.orange : colors.primary },
                ]}
                onPress={() => router.push({ pathname: `/daily-challenges/${todayChallenge.id}` as any })}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryCtaText}>
                  {todayChallenge.completed_today ? 'View Result & Explanation ✓' : 'Start Challenge →'}
                </Text>
              </TouchableOpacity>
            </GlassCard>
          ) : null}
        </Animated.View>

        {/* Dynamic Category Selector */}
        <View style={{ marginTop: 20 }}>
          <Text style={[styles.sectionHeading, { color: colors.textMuted, marginBottom: 10 }]}>BROWSE CATEGORIES</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            <TouchableOpacity
              style={[styles.catPill, { borderColor: colors.border }, selectedCategory === 'All' && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => setSelectedCategory('All')}
            >
              <Text style={[styles.catPillText, selectedCategory === 'All' && { color: '#FFF' }]}>🌟 All Topics</Text>
            </TouchableOpacity>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.name}
                style={[styles.catPill, { borderColor: colors.border }, selectedCategory === cat.name && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={() => setSelectedCategory(cat.name)}
              >
                <MaterialCommunityIcons name={cat.icon as any} size={14} color={selectedCategory === cat.name ? '#FFF' : cat.color} />
                <Text style={[styles.catPillText, selectedCategory === cat.name && { color: '#FFF' }]}>{cat.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Keep Learning Section */}
        <View style={{ marginTop: 20 }}>
          <Text style={[styles.sectionHeading, { color: colors.textMuted, marginBottom: 10 }]}>MORE CHALLENGES</Text>
          <View style={{ gap: 10 }}>
            {filteredMoreChallenges.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.listCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
                onPress={() => router.push({ pathname: `/daily-challenges/${item.id}` as any })}
                activeOpacity={0.8}
              >
                <View style={styles.listCardLeft}>
                  <Text style={[styles.listTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  <Text style={[styles.listSub, { color: colors.textMuted }]}>{item.category} • {item.difficulty}</Text>
                </View>
                <View style={styles.listXpTag}>
                  <Text style={styles.listXpText}>+{item.xp_reward} Tokens</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  backBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontFamily: FONT_FAMILY.heading },
  headerSub: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  historyBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: 16, paddingBottom: 100 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, padding: 10, borderRadius: RADIUS.tile, borderWidth: 1, alignItems: 'center' },
  statVal: { fontSize: 13, fontFamily: FONT_FAMILY.heading, marginTop: 4 },
  statLbl: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, marginTop: 1 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionHeading: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.8 },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF1E2', paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.full },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#A94300' },
  liveTagText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, color: '#A94300' },
  featuredCard: { padding: 18, gap: 10 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryBadge: { backgroundColor: '#EDF3FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full },
  categoryBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF' },
  diffBadge: { backgroundColor: '#FFF1E2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.full },
  diffBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: '#A94300' },
  xpTag: { marginLeft: 'auto', backgroundColor: '#EDF3FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full },
  xpTagText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF' },
  challengeTitle: { fontSize: 16, fontFamily: FONT_FAMILY.heading },
  challengeDesc: { fontSize: 12, fontFamily: FONT_FAMILY.body, lineHeight: 18 },
  metaInfoRow: { flexDirection: 'row', gap: 16, marginVertical: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  primaryCtaBtn: { backgroundColor: '#0055FF', minHeight: 48, paddingVertical: 12, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  primaryCtaText: { color: '#FFF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  catPillText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#6B7280' },
  listCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: RADIUS.card, borderWidth: 1 },
  listCardLeft: { flex: 1 },
  listTitle: { fontSize: 13, fontFamily: FONT_FAMILY.heading },
  listSub: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 2 },
  listXpTag: { backgroundColor: '#EDF3FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full },
  listXpText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF' },
});
