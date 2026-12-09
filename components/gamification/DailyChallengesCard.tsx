import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGamification } from '@/context/GamificationContext';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { exploreService } from '@/services/exploreService';
import { roadmapService } from '@/services/roadmapService';
import { getCalendarDateString, normalizeCalendarDate } from '@/services/gamificationService';
import { supabase } from '@/lib/supabase';
import { rf, rs } from '@/constants/responsive';
import { FONT_FAMILY } from '@/constants/theme';

export interface DailyChallengesCardProps {
  showSummaryProgress?: boolean;
}

export default function DailyChallengesCard({ showSummaryProgress = true }: DailyChallengesCardProps = {}) {
  const { user } = useUser();
  const { wallet, streak, transactions, completeDailyLogin, refreshGamification } = useGamification();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const [claiming, setClaiming] = useState<string | null>(null);

  const getTodayStr = () => {
    return getCalendarDateString();
  };

  const [currentDateStr, setCurrentDateStr] = useState(getTodayStr());
  const [selectedLesson, setSelectedLesson] = useState<{ id: string; title: string } | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<{ id: string; title: string } | null>(null);
  const [resetCountdown, setResetCountdown] = useState('Resets in 1h 11m');

  // Dynamic countdown to midnight
  useEffect(() => {
    const calculateCountdown = () => {
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const diffMs = Math.max(0, midnight.getTime() - now.getTime());
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      setResetCountdown(`Resets in ${diffHrs}h ${diffMins}m`);
    };
    calculateCountdown();
    const interval = setInterval(calculateCountdown, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const nowStr = getTodayStr();
      if (nowStr !== currentDateStr) {
        setCurrentDateStr(nowStr);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [currentDateStr]);

  useEffect(() => {
    let isMounted = true;
    const fetchRandomTasks = async () => {
      try {
        const [lessons, quizzes] = await Promise.all([
          exploreService.getQuickLearnLessons('All'),
          exploreService.getQuizzes('All'),
        ]);

        if (lessons && lessons.length > 0 && quizzes && quizzes.length > 0) {
          let seed = 0;
          for (let i = 0; i < currentDateStr.length; i++) {
            seed += currentDateStr.charCodeAt(i);
          }

          const lesson = lessons[seed % lessons.length];
          const quiz = quizzes[seed % quizzes.length];

          if (isMounted) {
            setSelectedLesson({ id: lesson.id, title: lesson.title });
            setSelectedQuiz({ id: quiz.id, title: quiz.title });
          }
        }
      } catch (err) {
        console.warn('fetchRandomTasks error:', err);
      }
    };
    fetchRandomTasks();
    return () => { isMounted = false; };
  }, [currentDateStr]);

  const isToday = (t: { created_at?: string; reference_id?: string | null }) => {
    if (t.reference_id && t.reference_id.includes(currentDateStr)) return true;
    if (!t.created_at) return false;
    try {
      return normalizeCalendarDate(t.created_at) === currentDateStr;
    } catch (e) {
      return false;
    }
  };

  const [localCompleted, setLocalCompleted] = useState<Record<string, boolean>>({});

  const userId = user?.id;

  const loadState = useCallback(async () => {
    try {
      const userKey = userId ? `@feedx_daily_challenges_${userId}_${currentDateStr}` : `@feedx_daily_challenges_${currentDateStr}`;
      const userSaved = await AsyncStorage.getItem(userKey);
      const merged: Record<string, boolean> = {};
      if (userSaved) {
        try { Object.assign(merged, JSON.parse(userSaved)); } catch (_) {}
      }

      // Derive completed activity types directly from GamificationContext transactions (eliminates duplicate Supabase query & Realtime channel)
      if (transactions && transactions.length > 0) {
        transactions.forEach((tx) => {
          const ref = tx.reference_id || '';
          let isTodayTx = ref.includes(currentDateStr);
          if (!isTodayTx && tx.created_at) {
            isTodayTx = normalizeCalendarDate(tx.created_at) === currentDateStr;
          }

          if (isTodayTx) {
            const type = tx.activity_type;
            merged[type] = true;
            if (['home_daily_quick_learn', 'explore_quick_learn', 'daily_mission_quick_learn', 'daily_quick_learn', 'quick_learn', 'resource_read', 'lesson_completed'].includes(type)) {
              merged['resource_read'] = true;
              merged['quick_learn'] = true;
              merged['home_daily_quick_learn'] = true;
              merged['explore_quick_learn'] = true;
              merged['daily_quick_learn'] = true;
              merged['daily_mission_quick_learn'] = true;
            }
            if (['home_daily_quiz', 'explore_quiz', 'daily_quiz', 'daily_mission_quiz', 'quiz_completed', 'daily_task_quiz'].includes(type)) {
              merged['quiz_completed'] = true;
              merged['home_daily_quiz'] = true;
              merged['daily_quiz'] = true;
              merged['explore_quiz'] = true;
              merged['daily_mission_quiz'] = true;
              merged['daily_task_quiz'] = true;
            }
            if (['daily_login', 'streak_checkin', 'daily_checkin', 'home_daily_streak'].includes(type)) {
              merged['daily_login'] = true;
              merged['streak_checkin'] = true;
              merged['daily_checkin'] = true;
              merged['home_daily_streak'] = true;
            }
            if (['roadmap_task', 'roadmap_completed', 'phase_completed', 'home_daily_roadmap'].includes(type)) {
              merged['roadmap_completed'] = true;
              merged['roadmap_task'] = true;
              merged['phase_completed'] = true;
              merged['home_daily_roadmap'] = true;
            }
          }
        });
      }

      // Check roadmap service state directly for today's roadmap activity
      if (roadmapService.hasCompletedAnyRoadmapActivityToday()) {
        merged['roadmap_completed'] = true;
        merged['roadmap_task'] = true;
        merged['phase_completed'] = true;
        merged['home_daily_roadmap'] = true;
      }

      setLocalCompleted(merged);
    } catch (err) {
      console.warn('DailyChallenges database/storage load error:', err);
    }
  }, [currentDateStr, transactions, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadState();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadState]);

  useEffect(() => {
    return roadmapService.subscribe(() => {
      loadState();
    });
  }, [loadState]);

  // Re-check local challenge flags on focus without firing redundant Gamification refetches
  useFocusEffect(
    useCallback(() => {
      loadState();
    }, [loadState])
  );

  useEffect(() => {
    if (!transactions || transactions.length === 0) return;
    const todayTypes = transactions.filter((t) => isToday(t)).map((t) => t.activity_type);
    if (todayTypes.length === 0) return;

    let changed = false;
    const updated = { ...localCompleted };
    todayTypes.forEach((type) => {
      if (!updated[type]) {
        updated[type] = true;
        changed = true;
      }
    });

    if (changed) {
      const timer = setTimeout(() => {
        setLocalCompleted(updated);
        const userKey = userId ? `@feedx_daily_challenges_${userId}_${currentDateStr}` : `@feedx_daily_challenges_${currentDateStr}`;
        AsyncStorage.setItem(userKey, JSON.stringify(updated)).catch(() => {});
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [transactions, currentDateStr, userId]);

  const challenges = useMemo(() => {
    const todayTypes = new Set(
      transactions.filter((t) => isToday(t)).map((t) => t.activity_type)
    );

    return [
      {
        id: 'daily_login',
        categoryTag: 'DAILY STREAK',
        reward: '+10 Tokens',
        tagColor: isDark ? colors.orange : colors.orangeDark,
        title: 'Daily Streak Check-in',
        subtitle: 'Check in today to maintain your daily streak.',
        tokens: 10,
        completed: Boolean(
          todayTypes.has('daily_login') ||
          todayTypes.has('streak_checkin') ||
          todayTypes.has('daily_checkin') ||
          todayTypes.has('home_daily_streak') ||
          localCompleted['daily_login'] ||
          localCompleted['streak_checkin'] ||
          localCompleted['daily_checkin'] ||
          normalizeCalendarDate(streak?.last_active_date) === currentDateStr
        ),
        actionText: 'Check In',
        iconBoxBg: colors.orangeTint,
        btnBg: colors.orangeTint,
        btnTextColor: isDark ? colors.orange : colors.orangeDark,
        icon: <Ionicons name="checkmark-circle-outline" size={rs(20)} color={isDark ? colors.orange : colors.orangeDark} />,
      },
      {
        id: 'resource_read',
        categoryTag: 'QUICK LEARN',
        reward: '+50 Tokens',
        tagColor: colors.primary,
        title: selectedLesson ? selectedLesson.title : 'Mobile App Development',
        subtitle: 'Read 1 core technical concept and expand skills.',
        tokens: 50,
        completed: Boolean(
          todayTypes.has('home_daily_quick_learn') ||
          todayTypes.has('daily_mission_quick_learn') ||
          todayTypes.has('daily_quick_learn') ||
          todayTypes.has('explore_quick_learn') ||
          todayTypes.has('quick_learn') ||
          todayTypes.has('resource_read') ||
          todayTypes.has('lesson_completed') ||
          localCompleted['resource_read'] ||
          localCompleted['home_daily_quick_learn'] ||
          localCompleted['explore_quick_learn'] ||
          localCompleted['daily_quick_learn'] ||
          localCompleted['quick_learn'] ||
          localCompleted['daily_mission_quick_learn']
        ),
        actionText: 'Start (2m)',
        iconBoxBg: colors.blueTint,
        btnBg: colors.primary,
        btnTextColor: '#FFFFFF',
        icon: <Ionicons name="book-outline" size={rs(19)} color={colors.primary} />,
      },
      {
        id: 'quiz_completed',
        categoryTag: 'DAILY QUIZ',
        reward: '+50 Tokens',
        tagColor: colors.primary,
        title: selectedQuiz
          ? /quiz$/i.test(selectedQuiz.title.trim())
            ? selectedQuiz.title
            : `${selectedQuiz.title} Quiz`
          : 'Mobile App Development Challenge Quiz',
        subtitle: 'Test your understanding with a quick 10-question quiz.',
        tokens: 50,
        completed: Boolean(
          todayTypes.has('home_daily_quiz') ||
          todayTypes.has('daily_quiz') ||
          todayTypes.has('daily_mission_quiz') ||
          todayTypes.has('explore_quiz') ||
          todayTypes.has('quiz_completed') ||
          todayTypes.has('daily_task_quiz') ||
          localCompleted['quiz_completed'] ||
          localCompleted['home_daily_quiz'] ||
          localCompleted['explore_quiz'] ||
          localCompleted['daily_quiz'] ||
          localCompleted['daily_mission_quiz'] ||
          localCompleted['daily_task_quiz']
        ),
        actionText: 'Take Quiz',
        iconBoxBg: colors.blueTint,
        btnBg: colors.primary,
        btnTextColor: '#FFFFFF',
        icon: <MaterialCommunityIcons name="help-circle-outline" size={rs(20)} color={colors.primary} />,
      },
      {
        id: 'roadmap_completed',
        categoryTag: 'CAREER PATH',
        reward: '+40 Tokens',
        tagColor: colors.primary,
        title: 'Advance Career Roadmap',
        subtitle: 'Complete 1 roadmap milestone for your track.',
        tokens: 40,
        completed: Boolean(
          todayTypes.has('roadmap_completed') ||
          todayTypes.has('roadmap_task') ||
          todayTypes.has('phase_completed') ||
          todayTypes.has('home_daily_roadmap') ||
          localCompleted['roadmap_completed'] ||
          localCompleted['roadmap_task'] ||
          localCompleted['phase_completed'] ||
          localCompleted['home_daily_roadmap']
        ),
        actionText: 'Continue',
        iconBoxBg: colors.blueTint,
        btnBg: colors.primary,
        btnTextColor: '#FFFFFF',
        icon: <Ionicons name="map-outline" size={rs(19)} color={colors.primary} />,
      },
    ];
  }, [transactions, localCompleted, selectedLesson, selectedQuiz, currentDateStr, streak?.last_active_date]);

  const completedCount = challenges.filter((c) => c.completed).length;
  const progressPercent = Math.round((completedCount / challenges.length) * 100);
  const earnedTokens = challenges.filter((c) => c.completed).reduce((acc, c) => acc + c.tokens, 0);
  const isAllCompleted = completedCount === challenges.length;

  const handleTaskAction = async (challenge: typeof challenges[0]) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (_) {}

    if (challenge.completed) {
      FeedxAlert.alert('Task Completed! ✅', 'Points have already been awarded for this activity today.');
      return;
    }

    if (challenge.id === 'daily_login') {
      setClaiming(challenge.id);
      try {
        const res = await completeDailyLogin();
        if (res.success) {
          const updatedLocal = { ...localCompleted, daily_login: true, streak_checkin: true };
          setLocalCompleted(updatedLocal);
          const userKey = user?.id ? `@feedx_daily_challenges_${user.id}_${currentDateStr}` : `@feedx_daily_challenges_${currentDateStr}`;
          AsyncStorage.setItem(userKey, JSON.stringify(updatedLocal)).catch(() => {});
          if (res.already_completed) {
            FeedxAlert.alert('Checked In! ✅', 'You have already checked in today.');
          }
        }
        await refreshGamification(true);
      } catch (err) {
        console.warn('daily_login error:', err);
      } finally {
        setClaiming(null);
      }
      return;
    }

    if (challenge.id === 'resource_read') {
      if (selectedLesson) {
        router.push({ pathname: '/quick-learn-detail' as any, params: { id: selectedLesson.id, source: 'daily_mission', isDaily: 'true' } });
      } else {
        router.push('/(tabs)/explore' as any);
      }
      return;
    }

    if (challenge.id === 'roadmap_completed') {
      router.push('/roadmap' as any);
      return;
    }

    if (challenge.id === 'quiz_completed') {
      if (selectedQuiz) {
        router.push({ pathname: '/daily-quiz' as any, params: { quizId: selectedQuiz.id, source: 'daily_mission', isDaily: 'true' } });
      } else {
        router.push({ pathname: '/daily-quiz' as any, params: { source: 'daily_mission', isDaily: 'true' } });
      }
      return;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      {/* Header Matching Exact Home UI */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.orangeTargetBox, { backgroundColor: colors.orangeTint }]}>
            <Ionicons name="flame" size={rs(19)} color={colors.orange} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.headerTitleRow}>
              <Text style={[styles.headerTitle, { color: colors.textPrimary, fontFamily: FONT_FAMILY.heading }]}>
                Today&apos;s Missions
              </Text>
            </View>
            <Text style={[styles.resetCountdownText, { color: colors.textMuted, fontFamily: FONT_FAMILY.body }]}>
              {resetCountdown}
            </Text>
          </View>
        </View>

        {/* Soft-orange Tokens Pill Badge (0/150 Tokens) */}
        <View style={[styles.xpPill, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(255, 128, 0,0.3)' : '#FFDDC1' }]}>
          <Text style={[styles.xpPillText, { color: isDark ? colors.orange : colors.orangeDark, fontFamily: FONT_FAMILY.bodySemiBold }]}>
            {earnedTokens}/150 Tokens
          </Text>
        </View>
      </View>

      {/* Progress Meta & Track */}
      {showSummaryProgress && (
        <View style={styles.progressContainer}>
          <View style={styles.progressMetaRow}>
            <Text style={[styles.progressMetaText, { color: colors.textPrimary, fontFamily: FONT_FAMILY.bodyMedium }]}>
              {completedCount} of {challenges.length} Tasks Completed
            </Text>
            <Text style={[styles.progressPercentText, { color: colors.primary, fontFamily: FONT_FAMILY.bodySemiBold }]}>
              {progressPercent}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E5EB' }]}>
            <View
              style={[styles.fill, { width: `${progressPercent}%`, backgroundColor: colors.primary }]}
            />
          </View>
        </View>
      )}

      {/* 4 Exact Mission Cards */}
      <View style={styles.taskList}>
        {/* Victory Banner (shown when all 4 are completed) */}
        {isAllCompleted && (
          <View style={[styles.victoryCard, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
            <View style={styles.victoryHeader}>
              <View style={[styles.victoryIconBox, { backgroundColor: colors.activeBlueLens }]}>
                <Ionicons name="checkmark-done-circle" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.victoryTitle, { color: colors.primary, fontFamily: FONT_FAMILY.heading }]}>All Today&apos;s Missions Complete!</Text>
                <Text style={[styles.victorySub, { color: colors.textMuted, fontFamily: FONT_FAMILY.body }]}>
                  You&apos;ve earned the full +150 Tokens today and maintained your streak.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.shareVictoryBtn, { backgroundColor: colors.primary }]}
              onPress={async () => {
                try {
                  await Share.share({
                    message: `I completed all today's missions on FEEDX! Earned 150 Tokens and extended my learning streak. #FEEDX`,
                  });
                } catch (_) {}
              }}
            >
              <Ionicons name="share-social-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={[styles.shareVictoryText, { fontFamily: FONT_FAMILY.bodyMedium }]}>Share Victory</Text>
            </TouchableOpacity>
          </View>
        )}

        {challenges.map((c) => (
          <View
            key={c.id}
            style={[
              styles.missionCard,
              {
                backgroundColor: isDark ? '#111827' : '#F5F6F8',
                borderColor: c.completed
                  ? colors.activeBlueLens
                  : (isDark ? 'rgba(255, 255, 255, 0.07)' : '#E2E5EB'),
              },
            ]}
          >
            {/* Left Icon Box */}
            <View style={[styles.missionIconBox, { backgroundColor: c.iconBoxBg }]}>
              {c.icon}
            </View>

            {/* Middle Content Column */}
            <View style={styles.missionMiddleCol}>
              <Text style={[styles.categoryTagText, { color: c.tagColor }]}>
                {c.categoryTag} ★ {c.reward}
              </Text>
              <Text style={[styles.missionTitleText, { color: colors.textPrimary }]} numberOfLines={2}>
                {c.title}
              </Text>
              <Text style={[styles.missionSubtitleText, { color: colors.textMuted }]} numberOfLines={2}>
                {c.subtitle}
              </Text>
            </View>

            {/* Right Action Button */}
            <TouchableOpacity
              style={[
                styles.actionBtn,
                c.completed
                  ? [
                      styles.doneBtn,
                      {
                        backgroundColor: colors.blueTint,
                        borderColor: colors.activeBlueLens,
                      },
                    ]
                  : [styles.pendingBtn, { backgroundColor: c.btnBg }],
              ]}
              disabled={claiming === c.id || c.completed}
              onPress={() => handleTaskAction(c)}
              delayPressIn={0}
              activeOpacity={c.completed ? 1 : 0.7}
            >
              {claiming === c.id ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : c.completed ? (
                <View style={styles.doneBtnContent}>
                  <Text
                    style={[
                      styles.doneBtnText,
                      { color: colors.primary, fontFamily: FONT_FAMILY.bodyMedium },
                    ]}
                    numberOfLines={1}
                  >
                    ✓ Done
                  </Text>
                </View>
              ) : (
                <Text style={[styles.pendingBtnText, { color: c.btnTextColor || '#FFFFFF', fontFamily: FONT_FAMILY.bodyMedium }]} numberOfLines={1}>{c.actionText}</Text>
              )}
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: rs(16),
    marginVertical: rs(10),
    borderRadius: rs(18),
    padding: rs(14),
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rs(12),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: rs(8),
  },
  orangeTargetBox: {
    width: rs(38),
    height: rs(38),
    borderRadius: rs(12),
    backgroundColor: '#FFF1E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rs(10),
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: rf(15),
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  resetCountdownText: {
    fontSize: rf(11),
    fontWeight: '500',
    marginTop: rs(2),
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    borderWidth: 1,
    borderColor: '#FFDDC1',
    borderRadius: 999,
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
  },
  xpPillText: {
    color: '#A94300',
    fontSize: rf(11.5),
    fontWeight: '600',
  },
  progressContainer: {
    marginBottom: rs(12),
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rs(6),
  },
  progressMetaText: {
    fontSize: rf(11.5),
    fontWeight: '600',
  },
  progressPercentText: {
    fontSize: rf(12),
    fontWeight: '700',
    color: '#0055FF',
  },
  progressTrack: {
    height: rs(6),
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  taskList: {
    gap: rs(10),
  },
  victoryCard: {
    padding: rs(14),
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: rs(4),
    gap: rs(10),
  },
  victoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
  },
  victoryIconBox: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(12),
    backgroundColor: '#DCE9FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  victoryTitle: {
    fontSize: rf(13),
    fontWeight: '700',
    color: '#0055FF',
  },
  victorySub: {
    fontSize: rf(11),
    fontWeight: '500',
    marginTop: rs(2),
  },
  shareVictoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0055FF',
    minHeight: 42,
    paddingHorizontal: rs(18),
    paddingVertical: rs(10),
    borderRadius: 999,
  },
  shareVictoryText: {
    color: '#FFFFFF',
    fontSize: rf(12),
    fontWeight: '600',
  },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: rs(14),
    borderRadius: 22,
    borderWidth: 1,
  },
  missionIconBox: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(14),
    justifyContent: 'center',
    alignItems: 'center',
  },
  missionMiddleCol: {
    flex: 1,
    marginHorizontal: rs(10),
  },
  categoryTagText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: rf(10),
    letterSpacing: 0.4,
    marginBottom: rs(2),
  },
  missionTitleText: {
    fontFamily: FONT_FAMILY.subheading,
    fontSize: rf(14),
    lineHeight: rf(18),
  },
  missionSubtitleText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: rf(11.5),
    lineHeight: rf(15),
    marginTop: rs(2),
  },
  actionBtn: {
    minWidth: rs(86),
    minHeight: 36,
    flexShrink: 0,
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    backgroundColor: '#EDF3FF',
    borderWidth: 1.5,
    borderColor: '#DCE9FF',
  },
  doneBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    color: '#0055FF',
    fontSize: rf(12),
    fontWeight: '600',
  },
  pendingBtn: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  pendingBtnText: {
    color: '#FFFFFF',
    fontSize: rf(11.5),
    fontWeight: '700',
  },
});
