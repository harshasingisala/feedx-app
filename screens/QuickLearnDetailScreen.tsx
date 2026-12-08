import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import GlassCard from '@/components/ui/GlassCard';
import FeedXIcon from '@/components/ui/FeedXIcon';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useGamification } from '@/context/GamificationContext';
import { safeBack } from '@/utils/navigation';
import { rf, rs } from '@/constants/responsive';
import { exploreService, QuickLearnLesson } from '@/services/exploreService';
import { getCalendarDateString } from '@/services/gamificationService';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/lib/supabase';

function parseContentMarkdown(raw: string) {
  if (!raw) return { learningText: '', keyPoints: [] };
  
  let learningText = '';
  const keyPoints: string[] = [];

  const learningMatch = raw.match(/###\s*Learning Text\s*\n([\s\S]*?)(?=###\s*Key Points|$)/i);
  if (learningMatch && learningMatch[1]) {
    learningText = learningMatch[1].trim();
  } else {
    learningText = raw.replace(/###\s*/g, '').trim();
  }

  const keyPointsMatch = raw.match(/###\s*Key Points\s*\n([\s\S]*)/i);
  if (keyPointsMatch && keyPointsMatch[1]) {
    const lines = keyPointsMatch[1].split('\n');
    lines.forEach(line => {
      const clean = line.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
      if (clean) keyPoints.push(clean);
    });
  }

  return { learningText, keyPoints };
}

export default function QuickLearnDetailScreen() {
  const router = useRouter();
  const { user, setUser } = useUser();
  const { colors, isDark } = useTheme();
  const { triggerActivity, refreshGamification } = useGamification();
  const params = useLocalSearchParams<{ id?: string; source?: string; isDaily?: string }>();
  const isDailyMission = params.source === 'daily_mission' || params.isDaily === 'true';
  const tokenRewardAmount = isDailyMission ? 50 : 10;

  const [lesson, setLesson] = useState<QuickLearnLesson | null>(null);
  const [questionsList, setQuestionsList] = useState<any[]>([]);
  const [wrongQueue, setWrongQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const isCompletingRef = React.useRef<boolean>(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [reviewIndex, setReviewIndex] = useState<number>(0);
  const [isReviewPhase, setIsReviewPhase] = useState<boolean>(false);

  React.useEffect(() => {
    let isMounted = true;
    const fetchLesson = async () => {
      setLoading(true);
      const data = await exploreService.getLessonById(params.id || 'ql-1');
      if (isMounted) {
        setLesson(data);
        if (data) {
          const initial = data.knowledge_checks && data.knowledge_checks.length > 0
            ? data.knowledge_checks
            : (data.knowledge_check ? [data.knowledge_check] : []);
          setQuestionsList(initial);
        }
      }

      // Check completion status from DB / cache
      if (user?.id && (params.id || data?.id)) {
        const lessonId = params.id || data?.id || 'ql-1';
        try {
          const { data: progress } = await supabase
            .from('student_lesson_progress')
            .select('completed')
            .eq('user_id', user.id)
            .eq('lesson_id', lessonId)
            .maybeSingle();

          if (progress?.completed) {
            if (isMounted) {
              setCompleted(true);
            }
          } else {
            // Fallback to local storage
            const localKey = `lesson_completed_${user.id}_${lessonId}`;
            const localDone = require('@/store/storage').storage.getBoolean(localKey);
            if (localDone && isMounted) {
              setCompleted(true);
            }
          }
        } catch (dbErr) {
          console.warn('[QuickLearnDetailScreen] DB progress check warning:', dbErr);
        }
      }

      if (isMounted) {
        setLoading(false);
      }
    };
    fetchLesson();
    return () => { isMounted = false; };
  }, [params.id, user?.id]);

  const currentQuestion = isReviewPhase ? wrongQueue[reviewIndex] : questionsList[currentQuestionIndex];
  const queuedIncorrectCount = wrongQueue.length;

  const handleAnswerSubmit = async () => {
    if (!lesson || !currentQuestion) return;
    if (!selectedOption) {
      Alert.alert('Selection Required', 'Please select an option to submit your knowledge check.');
      return;
    }

    const checkCorrect = selectedOption === currentQuestion.correct_option;
    setIsCorrect(checkCorrect);
    setSubmitted(true);

    if (checkCorrect) {
      const isLastInMain = !isReviewPhase && currentQuestionIndex === questionsList.length - 1 && wrongQueue.length === 0;
      const isLastInReview = isReviewPhase && reviewIndex === wrongQueue.length - 1;

      if ((isLastInMain || isLastInReview) && !isCompletingRef.current) {
        isCompletingRef.current = true;
        setCompleted(true);
        const isDailyMission = params.source === 'daily_mission' || params.isDaily === 'true';
        const rewardAmount = isDailyMission ? 50 : 10;
        const activityType = isDailyMission ? 'home_daily_quick_learn' : 'explore_quick_learn';
        const todayStr = getCalendarDateString();
        const refId = isDailyMission 
          ? `home_daily_quick_learn_${user?.id}_${todayStr}` 
          : `explore_quick_learn_${lesson.id}_${user?.id}_${todayStr}`;

        // Mark Today's Mission challenges completed in both global and user-scoped storage
        try {
          const globalKey = `@feedx_daily_challenges_${todayStr}`;
          const userKey = user?.id ? `@feedx_daily_challenges_${user.id}_${todayStr}` : null;
          const keysToUpdate = userKey ? [globalKey, userKey] : [globalKey];
          for (const key of keysToUpdate) {
            const raw = await AsyncStorage.getItem(key);
            const parsed = raw ? JSON.parse(raw) : {};
            parsed['resource_read'] = true;
            parsed['home_daily_quick_learn'] = true;
            parsed['explore_quick_learn'] = true;
            parsed['daily_quick_learn'] = true;
            await AsyncStorage.setItem(key, JSON.stringify(parsed));
          }
        } catch (_) {}

        await exploreService.completeLesson(user?.id || '', lesson.id, rewardAmount);

        // Award tokens in Gamification Context & Wallet
        try {
          await triggerActivity(activityType, rewardAmount, rewardAmount, refId);
          await refreshGamification(true);
        } catch (rewardErr) {
          console.warn('[QuickLearn] Failed to trigger activity:', rewardErr);
        }

        if (setUser && user) {
          const updatedXp = (user.xp_points || user.xp || 0) + rewardAmount;
          setUser({
            ...user,
            xp_points: updatedXp,
            xp: updatedXp,
            tokens: (user.tokens || 0) + rewardAmount,
          });
        }
        // Celebratory point notification is handled exclusively by global RewardEarnedPopup
      }
    } else {
      // Re-append wrong question to wrongQueue for review at the end!
      setWrongQueue(prev => [...prev, currentQuestion]);
    }
  };

  const handleNextQuestion = () => {
    if (!isReviewPhase) {
      if (currentQuestionIndex < questionsList.length - 1) {
        setCurrentQuestionIndex(prev => prev + 1);
      } else if (wrongQueue.length > 0) {
        setIsReviewPhase(true);
        setReviewIndex(0);
      }
    } else {
      if (reviewIndex < wrongQueue.length - 1) {
        setReviewIndex(prev => prev + 1);
      }
    }

    setSelectedOption(null);
    setSubmitted(false);
    setIsCorrect(false);
  };

  const hasMoreQuestions = !isReviewPhase
    ? (currentQuestionIndex < questionsList.length - 1 || wrongQueue.length > 0)
    : (reviewIndex < wrongQueue.length - 1);

  if (loading || !lesson) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.textMuted, marginTop: 12, fontSize: 14 }}>Loading Quick Learn Lesson...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={[colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => safeBack('/(tabs)/explore')}
          style={[styles.backBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{lesson.title}</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>{lesson.branch} • {lesson.difficulty} • {lesson.estimated_minutes} min</Text>
        </View>
        <View style={[styles.fxTag, { backgroundColor: colors.orangeTint }]}>
          <Text style={[styles.fxTagText, { color: colors.orangeDark }]}>+{tokenRewardAmount} Tokens</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Lesson Article View */}
        {(() => {
          const { learningText, keyPoints } = parseContentMarkdown(lesson.content_markdown || '');

          return (
            <GlassCard style={[styles.card, { padding: rs(20), gap: rs(16) }]}>
              {/* Header Category & Time */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ backgroundColor: colors.blueTint, paddingHorizontal: rs(10), paddingVertical: rs(4), borderRadius: 999, borderWidth: 1, borderColor: colors.activeBlueLens }}>
                  <Text style={{ fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(11), color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    {lesson.category}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Feather name="clock" size={13} color={colors.orangeDark} />
                  <Text style={{ fontFamily: FONT_FAMILY.bodySemiBold, fontSize: rf(11), color: colors.orangeDark }}>
                    {lesson.estimated_minutes} min read
                  </Text>
                </View>
              </View>

              {/* Title & Short Description */}
              <View style={{ gap: rs(4) }}>
                <Text style={{ fontFamily: FONT_FAMILY.heading, fontSize: rf(18), color: colors.textPrimary, lineHeight: 24 }}>
                  {lesson.title}
                </Text>
                <Text style={{ fontFamily: FONT_FAMILY.body, fontSize: rf(12.5), color: colors.textSecondary, lineHeight: 19 }}>
                  {lesson.short_description}
                </Text>
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />

              {/* Core Lesson Text Highlight Callout */}
              {learningText ? (
                <View style={{
                  backgroundColor: colors.blueTint,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.primary,
                  borderRadius: RADIUS.tile,
                  padding: rs(14),
                  gap: rs(8),
                  borderWidth: 1,
                  borderColor: colors.activeBlueLens
                }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Feather name="book-open" size={14} color={colors.primary} />
                    <Text style={{ fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(11.5), color: colors.primary, letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Core Lesson Summary
                    </Text>
                  </View>
                  <Text style={{ fontFamily: FONT_FAMILY.bodyMedium, fontSize: rf(13.5), lineHeight: 24, color: colors.textPrimary }}>
                    {learningText}
                  </Text>
                </View>
              ) : null}

              {/* Uniform Light-Blue Key Takeaways Chips */}
              {keyPoints.length > 0 ? (
                <View style={{ gap: rs(10), marginTop: rs(4) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="key" size={16} color={colors.orangeDark} />
                    <Text style={{ fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(12), color: colors.textPrimary, letterSpacing: 0.5 }}>
                      KEY CONCEPTS & VOCABULARY
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rs(8) }}>
                    {keyPoints.map((kp, idx) => (
                      <View
                        key={idx}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          backgroundColor: colors.blueTint,
                          borderColor: colors.activeBlueLens,
                          borderWidth: 1,
                          paddingHorizontal: rs(12),
                          paddingVertical: rs(6),
                          borderRadius: 999,
                        }}
                      >
                        <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                        <Text style={{ fontFamily: FONT_FAMILY.bodySemiBold, fontSize: rf(12), color: colors.primary }}>
                          {kp}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </GlassCard>
          );
        })()}

        {/* Knowledge Check Section */}
        {currentQuestion && (
          <GlassCard style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <FeedXIcon name="quiz" size={20} color="purple" glow={false} />
                <Text style={[styles.checkHeading, { color: colors.textPrimary }]}>
                  {!isReviewPhase 
                    ? `Knowledge Check (${currentQuestionIndex + 1}/${questionsList.length})` 
                    : `Review Missed (${reviewIndex + 1}/${queuedIncorrectCount})`}
                </Text>
              </View>
              {queuedIncorrectCount > 0 && !isReviewPhase && (
                <View style={{ backgroundColor: colors.dangerTint, paddingHorizontal: rs(8), paddingVertical: rs(3), borderRadius: 999 }}>
                  <Text style={{ fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(11), color: colors.danger }}>
                    {queuedIncorrectCount} Incorrect queued for end
                  </Text>
                </View>
              )}
            </View>

            <Text style={[styles.questionText, { color: colors.textPrimary }]}>{currentQuestion.question_text}</Text>

            {['A', 'B', 'C', 'D'].map((optKey) => {
              const optionText = (currentQuestion as any)[`option_${optKey.toLowerCase()}`];
              const isSelected = selectedOption === optKey;
              const isRightOption = currentQuestion.correct_option === optKey;

              let optionBg = colors.inputBg;
              let optionBorder = colors.border;
              let textColor = colors.textPrimary;

              if (submitted) {
                if (isRightOption) {
                  optionBg = colors.blueTint;
                  optionBorder = colors.primary;
                  textColor = colors.primary;
                } else if (isSelected && !isCorrect) {
                  optionBg = colors.dangerTint;
                  optionBorder = colors.danger;
                  textColor = colors.danger;
                }
              } else if (isSelected) {
                optionBg = colors.blueTint;
                optionBorder = colors.primary;
                textColor = colors.primary;
              }

              return (
                <TouchableOpacity
                  key={optKey}
                  disabled={submitted}
                  style={[styles.optionBox, { backgroundColor: optionBg, borderColor: optionBorder }]}
                  onPress={() => setSelectedOption(optKey)}
                >
                  <Text style={[styles.optionKey, { color: textColor }]}>{optKey}</Text>
                  <Text style={[styles.optionText, { color: textColor }]}>{optionText}</Text>
                </TouchableOpacity>
              );
            })}

            {!submitted ? (
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={handleAnswerSubmit}>
                <Text style={styles.submitBtnText}>Submit Answer</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ gap: 10, marginTop: 10 }}>
                <View style={[styles.resultBox, { backgroundColor: isCorrect ? colors.blueTint : colors.dangerTint }]}>
                  <Ionicons name={isCorrect ? 'checkmark-circle' : 'close-circle'} size={22} color={isCorrect ? colors.primary : colors.danger} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.resultTitle, { color: isCorrect ? colors.primary : colors.danger }]}>
                      {isCorrect 
                        ? (!hasMoreQuestions ? `Correct! Lesson Completed 🎉 +${tokenRewardAmount} Tokens Awarded` : 'Correct! Well done.')
                        : 'Incorrect. Added to your review queue at the end!'}
                    </Text>
                  </View>
                </View>

                {hasMoreQuestions ? (
                  <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary, marginTop: 4 }]} onPress={handleNextQuestion}>
                    <Text style={styles.submitBtnText}>
                      {!isReviewPhase && currentQuestionIndex === questionsList.length - 1 
                        ? `Start Review (${queuedIncorrectCount} Missed) →` 
                        : 'Next Question →'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.submitBtn, { backgroundColor: colors.primary, marginTop: 6 }]}
                    onPress={() => safeBack('/(tabs)/explore')}
                  >
                    <Text style={styles.submitBtnText}>Done & Return →</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Detailed Concept Explanation Box */}
            {submitted && currentQuestion.explanation && (
              <View style={[styles.explanationCard, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens, marginTop: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Ionicons name="information-circle" size={18} color={colors.primary} />
                  <Text style={[styles.explanationHeading, { color: colors.primary }]}>Detailed Explanation & Answer Breakdown</Text>
                </View>
                <Text style={[styles.explanationText, { color: colors.textSecondary }]}>
                  {currentQuestion.explanation}
                </Text>
              </View>
            )}
          </GlassCard>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: rs(54), paddingHorizontal: rs(20), paddingBottom: rs(14), flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  backBtn: { width: rs(40), height: rs(40), borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: FONT_FAMILY.heading, fontSize: rf(16) },
  headerSub: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: rf(11) },
  fxTag: { backgroundColor: '#FFF1E5', paddingHorizontal: rs(10), paddingVertical: rs(5), borderRadius: 999 },
  fxTagText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(11), color: '#A94300' },
  scrollContent: { padding: rs(20), gap: rs(16), paddingBottom: rs(100) },
  card: { padding: rs(18), gap: rs(12), borderRadius: RADIUS.card },
  description: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: rf(13), lineHeight: 20 },
  divider: { height: 1, marginVertical: 4 },
  bodyText: { fontFamily: FONT_FAMILY.body, fontSize: rf(12.5), lineHeight: 22 },
  checkHeading: { fontFamily: FONT_FAMILY.heading, fontSize: rf(15) },
  questionText: { fontFamily: FONT_FAMILY.subheading, fontSize: rf(14), marginBottom: 4 },
  optionBox: { flexDirection: 'row', alignItems: 'center', padding: rs(14), borderRadius: RADIUS.tile, borderWidth: 1, gap: rs(10), marginTop: rs(6) },
  optionKey: { fontFamily: FONT_FAMILY.heading, fontSize: rf(13) },
  optionText: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: rf(13), flex: 1 },
  submitBtn: { backgroundColor: '#0B63F6', minHeight: 48, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center', marginTop: rs(10) },
  submitBtnText: { fontFamily: FONT_FAMILY.bodySemiBold, color: '#FFF', fontSize: rf(14) },
  resultBox: { flexDirection: 'row', gap: rs(10), padding: rs(12), borderRadius: RADIUS.tile, marginTop: rs(10), alignItems: 'flex-start' },
  resultTitle: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: rf(13) },
  explanationCard: { padding: rs(12), borderRadius: RADIUS.tile, borderWidth: 1 },
  explanationHeading: { fontFamily: FONT_FAMILY.bodyBold, fontSize: rf(12) },
  explanationText: { fontFamily: FONT_FAMILY.body, fontSize: rf(11.5), lineHeight: 18, marginTop: 2 },
});
