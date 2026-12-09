import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { fetchAdminPolls, closePollAdmin, deletePollAdmin } from '@/services/supabaseService';
import { SPACING, FONT, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { useUser } from '@/context/UserContext';
import { CreatePollModal } from '@/components/community/CreatePollModal';
import { supabase } from '@/lib/supabase';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

export default function AdminPollsScreen() {
  const { colors, isDark } = useTheme();
  const { user, booting } = useUser();
  const router = useRouter();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isSuperAdmin = isSuperAdminRole(user);

  const [polls, setPolls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [expandedVotersByPoll, setExpandedVotersByPoll] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (booting) return;
    if (!user || !isSuperAdmin) {
      FeedxAlert.alert('Access Denied', 'Super Admin privileges are required for Poll Management.');
      router.replace((isAdminRole(user) ? '/(tabs)/admin' : '/(tabs)') as any);
    }
  }, [booting, user, isSuperAdmin, router]);

  const loadPolls = React.useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadError(null);
    try {
      const data = await fetchAdminPolls();
      setPolls(data || []);
    } catch (err: any) {
      console.warn('[AdminPollsScreen] load error:', err);
      setLoadError(err?.message || 'Unable to load polls.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;
    fetchAdminPolls()
      .then((data) => {
        if (!cancelled) {
          setLoadError(null);
          setPolls(data || []);
        }
      })
      .catch((err: any) => {
        console.warn('[AdminPollsScreen] load error:', err);
        if (!cancelled) setLoadError(err?.message || 'Unable to load polls.');
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    const channelName = `admin_polls_realtime_${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls' }, () => {
        loadPolls();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options' }, () => {
        loadPolls();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, () => {
        loadPolls();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [loadPolls]);

  const toggleVoters = (pollId: string) => {
    setExpandedVotersByPoll((prev) => ({
      ...prev,
      [pollId]: !prev[pollId],
    }));
  };

  const handleClosePoll = async (pollId: string) => {
    FeedxAlert.alert('Close Poll', 'Are you sure you want to close this poll? Students will no longer be able to vote.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close Poll',
        style: 'destructive',
        onPress: async () => {
          try {
            await closePollAdmin(pollId);
            loadPolls();
          } catch (e: any) {
            FeedxAlert.alert('Error', e?.message || 'Failed to close poll.');
          }
        },
      },
    ]);
  };

  const handleDeletePoll = async (pollId: string) => {
    FeedxAlert.alert('Delete Poll', 'Are you sure you want to permanently delete this poll?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePollAdmin(pollId);
            loadPolls();
          } catch (e: any) {
            FeedxAlert.alert('Error', e?.message || 'Failed to delete poll.');
          }
        },
      },
    ]);
  };

  if (booting || !user || !isSuperAdmin) {
    return null;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderColor: colors.cardBorder, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <View style={[styles.headerLeft, { flex: 1, minWidth: 0, marginRight: 8 }]}>
          <TouchableOpacity onPress={() => safeBack('/super-admin')} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Poll Management</Text>
            <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>Live Poll Results & Student Votes</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.createBtn, { backgroundColor: colors.primary, flexShrink: 0 }]}
          onPress={() => setCreateModalVisible(true)}
        >
          <Feather name="plus" size={16} color="#FFF" />
          <Text style={styles.createBtnText}>Create Poll</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollList}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadPolls(); }} tintColor={colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : loadError ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Feather name="alert-circle" size={30} color={colors.danger} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>Failed to Load Polls</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>{loadError}</Text>
            <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary, marginTop: 8 }]} onPress={loadPolls}>
              <Text style={styles.createBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : polls.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <MaterialCommunityIcons name="poll" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Polls Created</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Create your first official community poll to gather student preferences.
            </Text>
          </View>
        ) : (
          polls.map((poll, idx) => {
            const isClosed = poll.status === 'CLOSED' || (poll.ends_at && new Date(poll.ends_at) < new Date());
            const totalVotes = poll.total_votes ?? poll.poll_votes?.length ?? 0;
            const totalVoters = poll.total_voters ?? totalVotes;
            const options = poll.options_with_stats || poll.poll_options || [];
            const showVoters = Boolean(expandedVotersByPoll[poll.id]);

            return (
              <Animated.View
                key={poll.id || idx}
                entering={FadeInDown.duration(300).delay(idx * 50)}
                style={[styles.pollCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.topBadges}>
                    <View style={[styles.statusBadge, { backgroundColor: isClosed ? 'rgba(255, 128, 0, 0.12)' : 'rgba(0, 85, 255, 0.12)' }]}>
                      <Text style={[styles.statusBadgeText, { color: isClosed ? '#FF8000' : '#0055FF' }]}>
                        {isClosed ? 'CLOSED' : 'ACTIVE'}
                      </Text>
                    </View>
                    {poll.anonymous_voting && (
                      <View style={[styles.metaBadge, { backgroundColor: 'rgba(100, 116, 139, 0.12)' }]}>
                        <Text style={[styles.metaBadgeText, { color: colors.textMuted }]}>ANONYMOUS TO STUDENTS</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.dateText, { color: colors.textMuted }]}>
                    {new Date(poll.created_at).toLocaleDateString()}
                  </Text>
                </View>

                <Text style={[styles.questionText, { color: colors.textPrimary }]}>
                  {poll.question}
                </Text>

                <View style={styles.statsRow}>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    Students Voted: <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{totalVoters}</Text>
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    Total Votes: <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{totalVotes}</Text>
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    Options: <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{options.length}</Text>
                  </Text>
                </View>

                {/* Option Vote Breakdown */}
                <View style={styles.optionsBreakdown}>
                  {options.map((opt: any) => {
                    const count = opt.votes_count ?? (poll.poll_votes || []).filter((v: any) => v.option_id === opt.id).length;
                    const pct = opt.percentage ?? (totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0);
                    const voters = opt.voters || [];

                    return (
                      <View key={opt.id} style={styles.optionStatWrap}>
                        <View
                          style={[
                            styles.optionBarBg,
                            { backgroundColor: colors.surface },
                          ]}
                        >
                          <View
                            style={[
                              styles.optionBarFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: count > 0 ? colors.activeBlueLens : 'transparent',
                              },
                            ]}
                          />
                          <View style={styles.optionBarContent}>
                            <Text style={[styles.optionBarLabel, { color: colors.textPrimary }]} numberOfLines={2}>
                              {opt.option_text}
                            </Text>
                            <Text style={[styles.optionBarPct, { color: count > 0 ? colors.primary : colors.textMuted }]}>
                              {pct}% ({count})
                            </Text>
                          </View>
                        </View>

                        {showVoters && voters.length > 0 && (
                          <View style={styles.votersChipsWrap}>
                            {voters.map((voter: any, vIdx: number) => (
                              <View
                                key={`${voter.id || vIdx}`}
                                style={[
                                  styles.voterChip,
                                  {
                                    backgroundColor: colors.blueTint,
                                    borderColor: colors.activeBlueLens,
                                  },
                                ]}
                              >
                                <Feather name="user" size={10} color={colors.primary} />
                                <Text style={[styles.voterChipText, { color: colors.textPrimary }]} numberOfLines={1}>
                                  {voter.roll_number || voter.pin_number
                                    ? `${voter.full_name} • ${voter.roll_number || voter.pin_number}`
                                    : voter.full_name || 'Student'}
                                  {voter.year ? ` (${voter.year})` : ''}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
                  {totalVotes > 0 && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.blueTint }]}
                      onPress={() => toggleVoters(poll.id)}
                    >
                      <Feather name="users" size={14} color={colors.primary} />
                      <Text style={[styles.actionBtnText, { color: colors.primary }]}>
                        {showVoters ? 'Hide Student Votes' : `View Student Votes (${totalVoters})`}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {!isClosed && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.dangerTint }]}
                      onPress={() => handleClosePoll(poll.id)}
                    >
                      <Feather name="slash" size={14} color={colors.danger} />
                      <Text style={[styles.actionBtnText, { color: colors.danger }]}>Close Poll</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.dangerTint }]}
                    onPress={() => handleDeletePoll(poll.id)}
                  >
                    <Feather name="trash-2" size={14} color={colors.danger} />
                    <Text style={[styles.actionBtnText, { color: colors.danger }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      <CreatePollModal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        userId={user?.id}
        onPostCreated={() => loadPolls()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: FONT.size.md,
    fontFamily: FONT_FAMILY.heading,
  },
  headerSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 25,
  },
  createBtnText: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 12,
  },
  scrollList: {
    padding: SPACING.md,
    gap: 12,
  },
  emptyCard: {
    padding: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: FONT.size.md,
    fontFamily: FONT_FAMILY.subheading,
  },
  emptySub: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
  },
  pollCard: {
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    gap: 10,
    ...SHADOWS.small,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  metaBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  metaBadgeText: {
    fontSize: 8.5,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  dateText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.body,
  },
  questionText: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
  },
  optionsBreakdown: {
    gap: 8,
    marginTop: 2,
  },
  optionStatWrap: {
    gap: 5,
  },
  optionBarBg: {
    minHeight: 36,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    position: 'relative',
  },
  optionBarFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 12,
  },
  optionBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
  },
  optionBarLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
    flex: 1,
  },
  optionBarPct: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  votersChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingLeft: 4,
  },
  voterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  voterChipText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
    maxWidth: 230,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionBtnText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
