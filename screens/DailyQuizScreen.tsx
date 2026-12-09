import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useGamification } from '@/context/GamificationContext';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import {
  fetchTodayQuiz,
  getOrCreateAttempt,
  saveQuizAnswer,
  submitQuizAttempt,
  DailyQuiz,
  QuizAttempt,
  QuizQuestion
} from '@/services/quizService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function DailyQuizScreen() {
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { refreshGamification, triggerReward } = useGamification();
  const { safeTop, isTabletOrLarger } = useResponsive();
  const router = useRouter();
  const params = useLocalSearchParams<{ quizId?: string; isDaily?: string; source?: string }>();

  const [loading, setLoading] = useState<boolean>(true);
  const [quiz, setQuiz] = useState<DailyQuiz | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      setLoading(true);
      try {
        const qData = await fetchTodayQuiz(params.quizId);
        if (!qData || !qData.questions || qData.questions.length === 0) {
          if (isMounted) setLoading(false);
          return;
        }

        const userId = user?.id || 'guest_user';
        const att = (await getOrCreateAttempt(userId, qData.id)) || {
          id: `attempt_${Date.now()}`,
          quiz_id: qData.id,
          user_id: userId,
          current_question: 1,
          score: 0,
          status: 'IN_PROGRESS' as const,
          coins_awarded: 0,
        };

        if (att.status === 'COMPLETED') {
          router.replace({
            pathname: '/daily-quiz-result' as any,
            params: {
              attemptId: att.id,
              isDaily: params.isDaily !== undefined ? String(params.isDaily) : 'true',
              source: params.source !== undefined ? String(params.source) : 'daily_mission',
            }
          });
          return;
        }

        // Restore cached local answers in one batch read
        const savedAnswers: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
        if (qData.questions.length > 0) {
          const answerKeys = qData.questions.map((q) => `@quiz_answer_${att.id}_${q.id}`);
          const pairs = await AsyncStorage.multiGet(answerKeys);
          qData.questions.forEach((question, idx) => {
            const stored = pairs[idx]?.[1];
            if (stored) {
              savedAnswers[question.id] = stored as 'A' | 'B' | 'C' | 'D';
            }
          });
        }

        if (isMounted) {
          setQuiz(qData);
          setAttempt(att);
          setAnswers(savedAnswers);
          // Resume at saved current_question
          const resumeIdx = Math.max(0, Math.min(att.current_question - 1, qData.questions.length - 1));
          setCurrentIndex(resumeIdx);
          setLoading(false);
        }
      } catch (err) {
        console.error('Quiz init error:', err);
        if (isMounted) setLoading(false);
      }
    };

    init();
    return () => { isMounted = false; };
  }, [user?.id, params.quizId]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading Today&apos;s 10-MCQ Daily Quiz...</Text>
      </View>
    );
  }

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <View style={[styles.container, styles.center, { backgroundColor: colors.background, padding: 20 }]}>
        <Ionicons name="calendar-outline" size={48} color={colors.textMuted} />
        <Text style={[styles.noQuizTitle, { color: colors.textPrimary }]}>No Quiz Published Today</Text>
        <Text style={[styles.noQuizSub, { color: colors.textSecondary }]}>Check back later! Today&apos;s Daily Quiz is being prepared by FEEDX admins.</Text>
        <TouchableOpacity style={[styles.backBtnAction, { backgroundColor: colors.primary }]} onPress={() => safeBack('/(tabs)')}>
          <Text style={styles.backBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const questions = quiz.questions;
  const currentQ: QuizQuestion = questions[currentIndex];
  const selectedOpt = answers[currentQ.id];
  const progress = Math.round(((currentIndex + 1) / questions.length) * 100);

  const handleSelectOption = async (option: 'A' | 'B' | 'C' | 'D') => {
    if (!attempt || !user?.id) return;
    const newAnswers = { ...answers, [currentQ.id]: option };
    setAnswers(newAnswers);

    // Save answer progress
    await saveQuizAnswer(attempt.id, currentQ.id, user.id, option, currentIndex + 1);
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!attempt) return;
    if (Object.keys(answers).length < questions.length) {
      FeedxAlert.alert(
        'Unanswered Questions',
        `You have answered ${Object.keys(answers).length} out of ${questions.length} questions. Do you want to submit anyway?`,
        [
          { text: 'Review', style: 'cancel' },
          { text: 'Submit Now', onPress: processSubmission }
        ]
      );
    } else {
      processSubmission();
    }
  };

  const processSubmission = async () => {
    if (!attempt) return;
    setSubmitting(true);
    try {
      const isDailyQuiz = params.isDaily !== 'false' && params.source !== 'explore';
      const tokenReward = isDailyQuiz ? 50 : 15;
      const totalQ = questions.length || 10;
      
      // Calculate score immediately from client state for instant feedback
      let quickCorrect = 0;
      questions.forEach((q) => {
        const userAns = String(answers[q.id] || '').trim().toUpperCase();
        const target = String(q.correct_option || '').trim().toUpperCase();
        if (userAns && target && userAns === target) {
          quickCorrect++;
        }
      });

      // Submit attempt
      const res = await submitQuizAttempt(attempt.id, {
        isDaily: isDailyQuiz,
        source: String(params.source || (isDailyQuiz ? 'daily_mission' : 'explore')),
      });

      const finalScore = res?.score !== undefined ? res.score : quickCorrect;

      // Instantly trigger celebratory reward popup without blocking
      if (user?.id && triggerReward) {
        triggerReward({
          userId: user.id,
          activityType: isDailyQuiz ? 'home_daily_quiz' : 'explore_quiz',
          points: tokenReward,
          activityName: isDailyQuiz ? "Today's Mission Quiz Completed" : 'Explore Quiz Completed',
          scoreText: `${finalScore}/${totalQ} Correct (${Math.round((finalScore / totalQ) * 100)}%)`,
          forcePopup: true,
        }).catch(() => {});
      }

      await refreshGamification(true);
      router.replace({
        pathname: '/daily-quiz-result' as any,
        params: {
          attemptId: attempt.id,
          score: String(finalScore),
          total: String(totalQ),
          isDaily: params.isDaily !== undefined ? String(params.isDaily) : 'true',
          source: params.source !== undefined ? String(params.source) : 'daily_mission',
        }
      });
    } catch (err) {
      console.error('Submission error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: safeTop }]}>
      {/* Top Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={{ padding: 4 }} onPress={() => safeBack('/(tabs)')}>
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>🔥 Daily Quiz (10 MCQs)</Text>
        <View style={[styles.coinBadge, { backgroundColor: colors.orangeTint }]}>
          <FontAwesome5 name="coins" size={12} color={colors.orangeDark} style={{ marginRight: 4 }} />
          <Text style={[styles.coinBadgeText, { color: colors.orangeDark }]}>
            {params.isDaily !== 'false' && params.source !== 'explore' ? '+50 Tokens' : '+15 Tokens'}
          </Text>
        </View>
      </View>

      {/* Progress Bar & Question Counter */}
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={[styles.progressCounter, { color: colors.textPrimary }]}>
            Question {currentIndex + 1} of {quiz.questions.length}
          </Text>
          <Text style={[styles.percentText, { color: colors.primary }]}>{progress}%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View style={[styles.fill, { width: `${progress}%`, backgroundColor: colors.primary }]} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Question Card */}
        <Animated.View 
          key={currentIndex}
          entering={FadeInUp.duration(350)}
          style={[styles.qCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.qText, { color: colors.textPrimary }]}>{currentQ.question_text}</Text>

          {/* Options */}
          {(['A', 'B', 'C', 'D'] as const).map((optKey, idx) => {
            const optValue = currentQ[`option_${optKey.toLowerCase()}` as keyof QuizQuestion];
            const isSelected = selectedOpt === optKey;

            return (
              <Animated.View
                key={optKey}
                entering={FadeInDown.delay(150 + idx * 80).duration(250)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[
                    styles.optionBox,
                    {
                      backgroundColor: isSelected
                        ? colors.blueTint
                        : colors.surface,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => handleSelectOption(optKey)}
                >
                  <View
                    style={[
                      styles.optBadge,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optBadgeText,
                        { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {optKey}
                    </Text>
                  </View>
                  <Text style={[styles.optText, { color: colors.textPrimary }]}>{optValue}</Text>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </Animated.View>
      </ScrollView>

      {/* Bottom Navigation Buttons */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.navBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: currentIndex === 0 ? 0.5 : 1 }]}
          disabled={currentIndex === 0}
          onPress={handlePrev}
        >
          <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
          <Text style={[styles.navBtnText, { color: colors.textPrimary }]}>Prev</Text>
        </TouchableOpacity>

        {currentIndex === questions.length - 1 ? (
          <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} disabled={submitting} onPress={handleSubmitQuiz}>
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>Submit Quiz 🏆</Text>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.navBtn, { backgroundColor: colors.primary }]} onPress={handleNext}>
            <Text style={[styles.navBtnText, { color: '#FFFFFF' }]}>Next</Text>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 13, marginTop: 12 },
  noQuizTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 18, marginTop: 12 },
  noQuizSub: { fontFamily: FONT_FAMILY.body, fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 4, paddingHorizontal: 20 },
  backBtnAction: { marginTop: 20, backgroundColor: '#0055FF', paddingHorizontal: 24, minHeight: 48, justifyContent: 'center', borderRadius: RADIUS.button },
  backBtnText: { fontFamily: FONT_FAMILY.bodySemiBold, color: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 16 },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coinBadgeText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 11, color: '#A94300' },
  progressContainer: { paddingHorizontal: 20, paddingTop: 16 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressCounter: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 13 },
  percentText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 12, color: '#0055FF' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#0055FF', borderRadius: 4 },
  qCard: { padding: 20, borderRadius: RADIUS.card, borderWidth: 1 },
  qText: { fontFamily: FONT_FAMILY.heading, fontSize: 16, lineHeight: 24, marginBottom: 20 },
  optionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    marginBottom: 10,
  },
  optBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  optBadgeText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 13 },
  optText: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 14, flex: 1 },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    minHeight: 48,
    borderRadius: RADIUS.button,
    gap: 4,
  },
  navBtnText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 14 },
  submitBtn: {
    backgroundColor: '#0055FF',
    paddingHorizontal: 24,
    minHeight: 48,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { fontFamily: FONT_FAMILY.bodySemiBold, color: '#FFFFFF', fontSize: 14 },
});
