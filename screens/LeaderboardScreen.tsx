import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { fetchLeaderboard, LeaderboardUser } from '@/services/gamificationService';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function LeaderboardScreen() {
  const { colors, isDark } = useTheme();
  const { safeTop, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const router = useRouter();
  const [filter, setFilter] = useState<'Daily' | 'Weekly' | 'Monthly' | 'Overall'>('Overall');
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      const data = await fetchLeaderboard(filter);
      if (isMounted) {
        setUsers(data);
        setLoading(false);
      }
    };
    load();
    return () => { isMounted = false; };
  }, [filter]);

  const top3 = users.slice(0, 3);
  const remaining = users.slice(3);

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: safeTop }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => safeBack('/(tabs)/explore')}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Top Student Achievers</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* Time Filter Tabs */}
      <View style={[styles.filterRow, isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' }]}>
        {(['Daily', 'Weekly', 'Monthly', 'Overall'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.filterTab,
              {
                backgroundColor: filter === tab
                  ? colors.primary
                  : colors.surface,
                borderWidth: 1,
                borderColor: filter === tab ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setFilter(tab)}
          >
            <Text
              style={[
                styles.filterText,
                { color: filter === tab ? '#FFFFFF' : colors.textSecondary },
              ]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : users.length === 0 ? (
        <View style={[styles.center, { padding: 32 }]}>
          <Ionicons name="trophy-outline" size={48} color="#94A3B8" />
          <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 12 }}>No rankings yet</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6 }}>Complete daily tasks and quizzes to earn points and appear on the leaderboard!</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Top 3 Podium Section */}
          {top3.length > 0 && (
            <View style={styles.podiumContainer}>
              {/* 2nd Place */}
              {top3[1] && (
                <View style={[styles.podiumCard, styles.podium2nd, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' }]}>
                  <Text style={styles.podiumRankEmoji}>🥈</Text>
                  <Text style={[styles.podiumName, { color: colors.textPrimary }]} numberOfLines={1}>{top3[1].full_name}</Text>
                  <Text style={styles.podiumBranch}>{top3[1].branch}</Text>
                  <View style={styles.coinPill}>
                    <FontAwesome5 name="coins" size={10} color="#FF8000" style={{ marginRight: 4 }} />
                    <Text style={styles.coinPillText}>{top3[1].gold_coins}</Text>
                  </View>
                </View>
              )}

              {/* 1st Place */}
              {top3[0] && (
                <View style={[styles.podiumCard, styles.podium1st, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' }]}>
                  <Text style={styles.podiumRankEmoji}>👑</Text>
                  <Text style={[styles.podiumName, { color: colors.textPrimary, fontSize: 14 }]} numberOfLines={1}>{top3[0].full_name}</Text>
                  <Text style={styles.podiumBranch}>{top3[0].branch}</Text>
                  <View style={[styles.coinPill, { backgroundColor: '#FEF08A' }]}>
                    <FontAwesome5 name="coins" size={12} color="#FF8000" style={{ marginRight: 4 }} />
                    <Text style={[styles.coinPillText, { fontSize: 13 }]}>{top3[0].gold_coins}</Text>
                  </View>
                </View>
              )}

              {/* 3rd Place */}
              {top3[2] && (
                <View style={[styles.podiumCard, styles.podium3rd, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF' }]}>
                  <Text style={styles.podiumRankEmoji}>🥉</Text>
                  <Text style={[styles.podiumName, { color: colors.textPrimary }]} numberOfLines={1}>{top3[2].full_name}</Text>
                  <Text style={styles.podiumBranch}>{top3[2].branch}</Text>
                  <View style={styles.coinPill}>
                    <FontAwesome5 name="coins" size={10} color="#FF8000" style={{ marginRight: 4 }} />
                    <Text style={styles.coinPillText}>{top3[2].gold_coins}</Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Remaining Ranks List */}
          <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
            {remaining.map((user) => (
              <View
                key={user.student_id}
                style={[
                  styles.rankRow,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E5EB',
                  },
                ]}
              >
                <Text style={styles.rankNum}>#{user.rank}</Text>
                <View style={styles.rankAvatar}>
                  <Text style={styles.avatarLetter}>{(user.full_name || 'S').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rankName, { color: colors.textPrimary }]}>{user.full_name}</Text>
                  <Text style={styles.rankBranch}>{user.branch}</Text>
                </View>
                <View style={styles.rankCoins}>
                  <FontAwesome5 name="coins" size={12} color="#FF8000" style={{ marginRight: 4 }} />
                  <Text style={styles.rankCoinsText}>{user.gold_coins} Coins</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', marginHorizontal: 8, fontFamily: FONT_FAMILY.heading, fontSize: 16 },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
  },
  filterText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  podiumContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    marginTop: 10,
    gap: 10,
  },
  podiumCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: RADIUS.card,
    elevation: 3,
  },
  podium1st: { height: 160, borderWidth: 2, borderColor: '#0055FF' },
  podium2nd: { height: 140, borderWidth: 1, borderColor: '#CBD5E1' },
  podium3rd: { height: 130, borderWidth: 1, borderColor: '#FF8000' },
  podiumRankEmoji: { fontSize: 24, marginBottom: 4 },
  podiumName: { fontFamily: FONT_FAMILY.subheading, fontSize: 12, textAlign: 'center' },
  podiumBranch: { fontFamily: FONT_FAMILY.body, fontSize: 10, color: '#6B7280', marginBottom: 8 },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  coinPillText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 11, color: '#A94300' },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    marginBottom: 8,
  },
  rankNum: { fontFamily: FONT_FAMILY.heading, fontSize: 14, color: '#6B7280', width: 30 },
  rankAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0055FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarLetter: { fontFamily: FONT_FAMILY.bodyBold, color: '#FFFFFF', fontSize: 14 },
  rankName: { fontSize: 13, fontWeight: '700' },
  rankBranch: { fontSize: 11, color: '#64748B' },
  rankCoins: { flexDirection: 'row', alignItems: 'center' },
  rankCoinsText: { fontSize: 12, fontWeight: '800', color: '#FF8000' },
});
