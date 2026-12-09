import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import {
  User,
  CheckSquare,
  BarChart2,
  Check,
  CheckCircle2,
  Circle,
  Users,
} from 'lucide-react-native';
import Animated, { FadeInDown, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { useGamification } from '@/context/GamificationContext';
import { fetchPollDetails, submitPollVote } from '@/services/supabaseService';
import { supabase } from '@/lib/supabase';
import { SPACING, FONT, RADIUS, SHADOWS } from '@/constants/theme';

export interface PollCardProps {
  poll: any;
  studentId?: string;
  currentUserId?: string;
  onVoteComplete?: () => void;
}

const ADMIN_ROLES = new Set(['admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin']);

function OptionProgressBar({
  percentage,
  isSelected,
  text,
  count,
  voters,
  showVoters,
}: {
  percentage: number;
  isSelected: boolean;
  text: string;
  count: number;
  voters?: any[];
  showVoters?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const widthAnim = useSharedValue(0);

  useEffect(() => {
    widthAnim.value = withTiming(percentage, { duration: 600 });
  }, [percentage]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${widthAnim.value}%`,
  }));

  return (
    <View style={styles.resultItemWrap}>
      <View style={[styles.resultRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }]}>
        <Animated.View
          style={[
            styles.resultFill,
            animatedStyle,
            { backgroundColor: isSelected ? 'rgba(0, 85, 255, 0.25)' : 'rgba(100, 116, 139, 0.15)' },
          ]}
        />
        <View style={styles.resultTextContainer}>
          <View style={styles.resultTextLeft}>
            {isSelected && (
              <CheckCircle2 size={16} color={colors.primary} strokeWidth={2.2} style={{ marginRight: 6 }} />
            )}
            <Text style={[styles.resultOptionText, { color: colors.textPrimary }, isSelected && { fontWeight: '800' }]} numberOfLines={2}>
              {text}
            </Text>
          </View>
          <Text style={[styles.resultPctText, { color: isSelected ? '#0055FF' : colors.textSecondary }]}>
            {percentage}% ({count})
          </Text>
        </View>
      </View>

      {showVoters && Array.isArray(voters) && voters.length > 0 && (
        <View style={styles.optionVotersRow}>
          {voters.map((voter, vIdx) => {
            const label = voter.roll_number || voter.pin_number
              ? `${voter.full_name} (${voter.roll_number || voter.pin_number})`
              : voter.full_name || 'Student';
            return (
              <View
                key={`${voter.id || vIdx}`}
                style={[
                  styles.voterChip,
                  {
                    backgroundColor: isDark ? 'rgba(0, 85, 255, 0.12)' : 'rgba(0, 85, 255, 0.08)',
                    borderColor: isDark ? 'rgba(0, 85, 255, 0.25)' : 'rgba(0, 85, 255, 0.2)',
                  },
                ]}
              >
                <User size={10} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.voterChipText, { color: colors.textPrimary }]} numberOfLines={1}>
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function PollCard({ poll: initialPoll, studentId, currentUserId, onVoteComplete }: PollCardProps) {
  const { user } = useUser();
  const activeUserId = studentId || currentUserId || user?.id || '';
  const isAdminViewer = ADMIN_ROLES.has(String(user?.role || '').trim().toLowerCase());
  const { colors, isDark } = useTheme();
  const { refreshGamification } = useGamification();

  const [pollDetails, setPollDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [adminViewOverride, setAdminViewOverride] = useState<'auto' | 'results' | 'vote'>('auto');
  const [showVotersList, setShowVotersList] = useState(false);

  const pollId = initialPoll?.id;

  const loadPollData = React.useCallback(async () => {
    if (!pollId) return;
    try {
      const data = await fetchPollDetails(pollId, activeUserId, { includeVoters: isAdminViewer });
      if (data) {
        setPollDetails(data);
        if (data.student_votes) {
          setSelectedOptionIds(data.student_votes);
        }
      }
    } catch (err) {
      console.warn('[PollCard] load error:', err);
    } finally {
      setLoading(false);
    }
  }, [pollId, activeUserId, isAdminViewer]);

  useEffect(() => {
    let cancelled = false;
    if (!pollId) return;
    fetchPollDetails(pollId, activeUserId, { includeVoters: isAdminViewer })
      .then((data) => {
        if (!cancelled && data) {
          setPollDetails(data);
          if (data.student_votes) {
            setSelectedOptionIds(data.student_votes);
          }
        }
      })
      .catch((err) => {
        console.warn('[PollCard] load error:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pollId, activeUserId, isAdminViewer]);

  // Real-time listener for vote count and poll status changes
  useEffect(() => {
    if (!pollId) return;
    const channel = supabase
      .channel(`poll_votes_${pollId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes', filter: `poll_id=eq.${pollId}` }, () => {
        loadPollData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls', filter: `id=eq.${pollId}` }, () => {
        loadPollData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options', filter: `poll_id=eq.${pollId}` }, () => {
        loadPollData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [pollId, isAdminViewer]);

  const handleOptionToggle = (optionId: string) => {
    if (pollDetails?.has_voted && !pollDetails?.allow_vote_change) return;
    if (pollDetails?.is_closed) return;

    if (pollDetails?.allow_multiple) {
      if (selectedOptionIds.includes(optionId)) {
        setSelectedOptionIds(selectedOptionIds.filter((id) => id !== optionId));
      } else {
        setSelectedOptionIds([...selectedOptionIds, optionId]);
      }
    } else {
      setSelectedOptionIds([optionId]);
    }
  };

  const handleVoteSubmit = async () => {
    if (!activeUserId) {
      FeedxAlert.alert('Authentication Required', 'Please sign in to vote.');
      return;
    }

    if (selectedOptionIds.length === 0) {
      FeedxAlert.alert('Selection Required', 'Please select at least one option to vote.');
      return;
    }

    setVoting(true);
    setVoteError(null);

    try {
      const updated = await submitPollVote({
        poll_id: pollId,
        option_ids: selectedOptionIds,
        student_id: activeUserId,
        includeVoters: isAdminViewer,
      });

      if (updated) {
        setPollDetails(updated);
        setAdminViewOverride('auto');
        await refreshGamification();
        if (onVoteComplete) onVoteComplete();
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to submit vote.';
      setVoteError(msg);
      FeedxAlert.alert('Voting Notice', msg);
    } finally {
      setVoting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  const poll = pollDetails || initialPoll;
  const isClosed = Boolean(poll?.is_closed);
  const hasVoted = Boolean(poll?.has_voted);
  const totalVotes = poll?.total_votes || 0;
  const totalVoters = poll?.total_voters ?? totalVotes;
  const canInspectVoters = Boolean(
    totalVotes > 0 && (isAdminViewer || poll?.anonymous_voting === false)
  );
  const showResults =
    adminViewOverride === 'results'
      ? true
      : adminViewOverride === 'vote'
      ? false
      : Boolean(
          hasVoted ||
            isClosed ||
            poll?.show_results_before_vote ||
            (isAdminViewer && totalVotes > 0)
        );
  const allowMultiple = Boolean(poll?.allow_multiple);

  return (
    <Animated.View entering={FadeInDown.duration(400).springify()} style={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        {/* Top Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            <BarChart2 size={16} color={colors.primary} strokeWidth={2} />
            <Text style={[styles.badgeText, { color: colors.primary }]}>Community poll</Text>
          </View>

          <View style={styles.headerRightGroup}>
            {isAdminViewer && !hasVoted && !isClosed && (
              <TouchableOpacity
                style={[
                  styles.modeTogglePill,
                  {
                    backgroundColor: showResults ? colors.blueTint : colors.surface,
                    borderColor: showResults ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setAdminViewOverride(showResults ? 'vote' : 'results')}
                activeOpacity={0.75}
              >
                {showResults ? (
                  <CheckSquare size={12} color={colors.primary} strokeWidth={2} />
                ) : (
                  <BarChart2 size={12} color={colors.primary} strokeWidth={2} />
                )}
                <Text style={[styles.modeToggleText, { color: colors.primary }]}>
                  {showResults ? 'Cast vote' : 'View results'}
                </Text>
              </TouchableOpacity>
            )}

            <View style={[styles.statusBadge, { backgroundColor: isClosed ? colors.dangerTint : colors.orangeTint }]}>
              <Text style={[styles.statusBadgeText, { color: isClosed ? colors.danger : colors.orangeDark }]}>
                {isClosed ? 'Closed' : 'Active'}
              </Text>
            </View>
          </View>
        </View>

        {/* Question Title */}
        <Text style={[styles.questionText, { color: colors.textPrimary }]}>
          {poll?.question || initialPoll?.question || 'Community Poll'}
        </Text>

        {allowMultiple && !showResults && (
          <Text style={[styles.subHint, { color: colors.textMuted }]}>Select all options that apply</Text>
        )}

        {showResults && isAdminViewer && poll?.anonymous_voting && totalVotes > 0 && showVotersList && (
          <Text style={[styles.adminPrivacyNote, { color: colors.textMuted }]}>
            Admin breakdown (voter names stay hidden from students)
          </Text>
        )}

        {/* Options List */}
        <View style={styles.optionsContainer}>
          {showResults ? (
            // Results Mode
            (poll?.options || []).map((opt: any) => (
              <OptionProgressBar
                key={opt.id}
                text={opt.option_text}
                percentage={opt.percentage || 0}
                count={opt.votes_count || 0}
                isSelected={Boolean(opt.is_selected)}
                voters={opt.voters}
                showVoters={showVotersList && canInspectVoters}
              />
            ))
          ) : (
            // Voting Mode
            (poll?.options || []).map((opt: any) => {
              const isSelected = selectedOptionIds.includes(opt.id);

              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.optionBtn,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : colors.surface, borderColor: colors.border },
                    isSelected && { borderColor: colors.primary, backgroundColor: colors.blueTint },
                  ]}
                  onPress={() => handleOptionToggle(opt.id)}
                  activeOpacity={0.8}
                >
                  {isSelected ? (
                    <CheckCircle2 size={19} color={colors.primary} strokeWidth={2.2} />
                  ) : (
                    <Circle size={19} color={colors.textMuted} strokeWidth={1.8} />
                  )}
                  <Text style={[styles.optionBtnText, { color: colors.textPrimary }, isSelected && { fontWeight: '700', color: colors.primary }]}>
                    {opt.option_text}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {voteError ? (
          <Text style={styles.voteErrorText}>{voteError}</Text>
        ) : null}

        {/* Submit Vote Button or Voted Status Footer */}
        <View style={styles.footerRow}>
          {!showResults ? (
            <TouchableOpacity
              style={[
                styles.voteBtn,
                { backgroundColor: colors.primary },
                (selectedOptionIds.length === 0 || voting) && { opacity: 0.5 },
              ]}
              onPress={handleVoteSubmit}
              disabled={selectedOptionIds.length === 0 || voting}
              activeOpacity={0.8}
            >
              {voting ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Text style={styles.voteBtnText}>{allowMultiple ? 'Submit votes' : 'Vote'}</Text>
                  <Check size={16} color="#FFF" strokeWidth={2.2} />
                </>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.votedStatusRow}>
              <View style={styles.votedTextGroup}>
                {hasVoted ? (
                  <CheckCircle2 size={14} color="#0055FF" strokeWidth={2.2} />
                ) : (
                  <BarChart2 size={14} color={colors.primary} strokeWidth={2.2} />
                )}
                <Text style={[styles.votedStatusText, { color: colors.textSecondary }]}>
                  {hasVoted ? 'Your vote has been recorded.' : 'Live poll results'}
                </Text>
              </View>
              {hasVoted && poll?.allow_vote_change && !isClosed && (
                <TouchableOpacity onPress={() => handleVoteSubmit()}>
                  <Text style={[styles.changeVoteLink, { color: colors.primary }]}>Change vote</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.footerRightGroup}>
            {showResults && canInspectVoters && (
              <TouchableOpacity
                style={[
                  styles.votersToggleBtn,
                  {
                    backgroundColor: showVotersList ? colors.blueTint : 'transparent',
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => setShowVotersList((prev) => !prev)}
                activeOpacity={0.75}
              >
                <Users size={11} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.votersToggleText, { color: colors.primary }]}>
                  {showVotersList ? 'Hide voters' : 'Who voted'}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={[styles.totalVotesText, { color: colors.textMuted }]}>
              {totalVoters === 1 ? '1 student voted' : `${totalVoters} students voted`}
            </Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: SPACING.xs,
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
    gap: 12,
    ...SHADOWS.small,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  modeToggleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0055FF',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0055FF',
    letterSpacing: 0.8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  questionText: {
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  subHint: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: -6,
  },
  adminPrivacyNote: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: -6,
  },
  optionsContainer: {
    gap: 8,
  },
  resultItemWrap: {
    gap: 5,
  },
  optionVotersRow: {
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
    fontWeight: '700',
    maxWidth: 210,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  optionBtnText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  resultRow: {
    minHeight: 40,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    justifyContent: 'center',
    position: 'relative',
  },
  resultFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: RADIUS.md,
  },
  resultTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 2,
  },
  resultTextLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  resultOptionText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  resultPctText: {
    fontSize: 12,
    fontWeight: '900',
  },
  voteErrorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FF8000',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.15)',
    paddingTop: 10,
  },
  footerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  votersToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  votersToggleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0055FF',
  },
  voteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  voteBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800',
  },
  votedStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  votedTextGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  votedStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  changeVoteLink: {
    fontSize: 11,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  totalVotesText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
