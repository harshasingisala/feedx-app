import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  AccessibilityInfo,
  ActivityIndicator,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, Feather, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { AwardRewardResult, DAILY_POINTS_TARGET } from '@/services/rewardService';
import { MOTION_EASINGS } from '@/constants/motion';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function getMotivationalMessage(data: AwardRewardResult): string {
  if (data.dailyGoalReached) {
    return "Daily target crushed! You're building unstoppable momentum.";
  }
  if ((data.currentStreak || 0) >= 7) {
    return `${data.currentStreak}-day streak going strong! Consistency builds mastery.`;
  }
  if ((data.pointsAwarded || 0) >= 50) {
    return 'Awesome milestone unlocked! Every completed task levels you up.';
  }
  return 'Great job staying consistent! Keep stacking wins today.';
}

export interface RewardEarnedPopupProps {
  visible: boolean;
  data: AwardRewardResult | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onRetry?: () => void;
}

export default function RewardEarnedPopup({
  visible,
  data,
  loading = false,
  error = null,
  onClose,
  onRetry,
}: RewardEarnedPopupProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const [reducedMotion, setReducedMotion] = useState(false);
  const closeNavTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeNavTimerRef.current) {
        clearTimeout(closeNavTimerRef.current);
      }
    };
  }, []);

  const handleCloseAndNavigateBack = (hapticStyle = Haptics.ImpactFeedbackStyle.Medium) => {
    try { Haptics.impactAsync(hapticStyle); } catch (_) {}
    onClose();

    // If user is on daily-quiz-result, DO NOT kick them back to daily-quiz
    const currentPath = pathname || '';
    const isRootTab =
      currentPath === '/' ||
      currentPath === '/(tabs)' ||
      currentPath === '/(tabs)/index' ||
      currentPath === '/(tabs)/explore' ||
      currentPath === '/(tabs)/user_profile' ||
      currentPath === '/(tabs)/academics' ||
      currentPath === '/(tabs)/community' ||
      currentPath === '/(tabs)/events' ||
      currentPath === '/index';

    const isResultScreen =
      currentPath.includes('result') ||
      currentPath.includes('daily-quiz-result') ||
      currentPath.includes('rewards');

    if (!isRootTab && !isResultScreen && router.canGoBack()) {
      if (closeNavTimerRef.current) clearTimeout(closeNavTimerRef.current);
      closeNavTimerRef.current = setTimeout(() => {
        try {
          if (router.canGoBack()) {
            router.back();
          }
        } catch (navErr) {
          if (__DEV__) console.warn('[RewardEarnedPopup] router.back error:', navErr);
        }
      }, 120);
    }
  };

  const isAlreadyEarned = Boolean(data?.alreadyEarned);
  const isGoalCompleted = Boolean(data?.dailyGoalReached);
  const dailyGoalVal = data?.dailyGoal || DAILY_POINTS_TARGET;
  const clampedProgressPct = data
    ? Math.min(100, Math.max(0, Math.round((data.newPoints / dailyGoalVal) * 100)))
    : 0;
  const remainingToGoal = data ? Math.max(0, dailyGoalVal - data.newPoints) : dailyGoalVal;

  // Animations (single smooth entrance, zero infinite blinking/pulsing)
  const cardScale = useSharedValue(0.94);
  const progressWidth = useSharedValue(0);
  const badgeScale = useSharedValue(0.85);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReducedMotion(enabled);
    });
  }, []);

  // 10-second comfortable auto-dismiss if student doesn't tap
  useEffect(() => {
    if (!visible) return;
    const autoDismiss = setTimeout(() => {
      onClose();
    }, 10000);
    return () => clearTimeout(autoDismiss);
  }, [visible, onClose]);

  useEffect(() => {
    if (visible) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        });
      } catch (_) {}

      cardScale.value = reducedMotion ? 1 : withSpring(1, { damping: 18, stiffness: 280 });
      badgeScale.value = reducedMotion ? 1 : withSpring(1, { damping: 16, stiffness: 240 });

      if (data) {
        const targetPct = Math.min(1, Math.max(0, data.newPoints / dailyGoalVal));
        if (reducedMotion) {
          progressWidth.value = targetPct;
        } else {
          const t = setTimeout(() => {
            progressWidth.value = withDelay(
              60,
              withTiming(targetPct, {
                duration: 650,
                easing: MOTION_EASINGS.standard,
              })
            );
          }, 80);
          return () => clearTimeout(t);
        }
      }
    } else {
      cardScale.value = 0.94;
      badgeScale.value = 0.85;
      progressWidth.value = 0;
    }
  }, [visible, data]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const animatedBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const animatedProgressStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value * 100}%`,
  }));

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      accessibilityViewIsModal
      accessibilityLabel="Reward Notification"
    >
      <View style={[styles.overlay, { paddingBottom: Math.max(insets.bottom + 20, 24) }]}>
        {/* Animated Executive Modal Card */}
        <Animated.View
          style={[
            styles.card,
            animatedCardStyle,
            {
              backgroundColor: isDark ? '#0B101D' : '#FFFFFF',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.28)',
            },
          ]}
        >
          {/* Top Accent Gradient Ribbon */}
          <LinearGradient
            colors={isGoalCompleted ? ['#10B981', '#059669', '#0EA5E9'] : ['#F59E0B', '#EA580C', '#3B82F6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.topGradientBar}
          />

          {/* Top Dismiss Button */}
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch (_) {}
              onClose();
            }}
            activeOpacity={0.7}
            accessibilityLabel="Close reward modal"
          >
            <View style={[styles.closeIconCircle, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' }]}>
              <Ionicons name="close" size={18} color={isDark ? '#94A3B8' : '#64748B'} />
            </View>
          </TouchableOpacity>

          {/* LOADING STATE */}
          {loading && (
            <View style={styles.stateCenterBox}>
              <ActivityIndicator size="large" color="#F59E0B" />
              <Text style={[styles.stateTitle, { color: colors.textPrimary }]}>Crediting Rewards...</Text>
              <Text style={[styles.stateSub, { color: colors.textMuted }]}>
                Synchronizing your FEEDX wallet and streak ledger.
              </Text>
            </View>
          )}

          {/* ERROR STATE */}
          {!loading && (error || !data?.success) && (
            <View style={styles.stateCenterBox}>
              <View style={[styles.statusIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.12)', borderColor: '#EF4444' }]}>
                <Ionicons name="alert-circle-outline" size={32} color="#EF4444" />
              </View>
              <Text style={[styles.stateTitle, { color: colors.textPrimary }]}>Notice</Text>
              <Text style={[styles.stateSub, { color: colors.textMuted }]}>
                {error || data?.errorMessage || 'Unable to register reward points at this time.'}
              </Text>
              {onRetry ? (
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#EF4444' }]} onPress={onRetry} activeOpacity={0.85}>
                  <Text style={styles.actionBtnText}>Retry Sync</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.primary }]} onPress={onClose} activeOpacity={0.85}>
                  <Text style={styles.actionBtnText}>Dismiss</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* ALREADY CLAIMED STATE */}
          {!loading && !error && data?.success && isAlreadyEarned && (
            <View style={styles.stateCenterBox}>
              <View style={[styles.statusIconBox, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ECFDF5', borderColor: '#10B981' }]}>
                <Ionicons name="checkmark-done" size={30} color="#10B981" />
              </View>
              <Text style={[styles.stateTitle, { color: colors.textPrimary }]}>Tokens Already Credited</Text>
              <Text style={[styles.stateSub, { color: colors.textMuted }]}>
                Your rewards for this activity were already safely credited to your wallet today.
              </Text>
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: '#10B981', marginTop: 12 }]}
                onPress={() => handleCloseAndNavigateBack(Haptics.ImpactFeedbackStyle.Light)}
                activeOpacity={0.85}
              >
                <Text style={styles.actionBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* PROFESSIONAL CELEBRATORY SUCCESS STATE */}
          {!loading && !error && data?.success && !isAlreadyEarned && (
            <View style={styles.contentWrap}>
              {/* Radiant Achievement Emblem + Static Accent Sparkles */}
              <Animated.View style={[styles.emblemContainer, animatedBadgeStyle]}>
                <View style={styles.emblemGlowHalo} />
                <View style={styles.sparkleOrbLeft}>
                  <Ionicons name="sparkles" size={14} color="#FBBF24" />
                </View>
                <View style={styles.sparkleOrbRight}>
                  <Ionicons name="star" size={12} color="#38BDF8" />
                </View>
                <LinearGradient
                  colors={isGoalCompleted ? ['#10B981', '#059669', '#047857'] : ['#FBBF24', '#F59E0B', '#D97706']}
                  style={styles.emblemGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <FontAwesome5 name={isGoalCompleted ? 'trophy' : 'coins'} size={28} color="#FFFFFF" />
                </LinearGradient>
              </Animated.View>

              {/* Upper Kicker Badge */}
              <View style={[styles.kickerBadge, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#FEF3C7', borderColor: 'rgba(245, 158, 11, 0.35)' }]}>
                <Ionicons name="sparkles" size={12} color="#F59E0B" />
                <Text style={styles.kickerBadgeText}>
                  {isGoalCompleted
                    ? 'DAILY ACHIEVEMENT UNLOCKED'
                    : data.sourceLabel
                      ? `${data.sourceLabel.toUpperCase()} • TASK COMPLETED`
                      : 'MISSION ACCOMPLISHED'}
                </Text>
              </View>

              {/* Activity Name & Motivating Encouragement */}
              <Text style={[styles.activityTitle, { color: colors.textPrimary }]} numberOfLines={2}>
                {data.activityName || 'Mission Accomplished'}
              </Text>
              <Text style={[styles.motivationalText, { color: colors.textSecondary }]}>
                {getMotivationalMessage(data)}
              </Text>

              {/* Central Token Credited Pill */}
              <LinearGradient
                colors={isDark ? ['#161F33', '#0F172A'] : ['#FFFBEB', '#FEF3C7']}
                style={[styles.tokenHeroBox, { borderColor: isDark ? 'rgba(245, 158, 11, 0.38)' : '#FCD34D' }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.tokenAmountRow}>
                  <MaterialCommunityIcons name="flash" size={26} color="#F59E0B" />
                  <Text style={styles.tokenHeroAmount}>+{data.pointsAwarded}</Text>
                  <Text style={styles.tokenHeroUnit}>FEEDX TOKENS</Text>
                </View>
                <Text style={[styles.tokenHeroSub, { color: isDark ? '#94A3B8' : '#92400E' }]}>
                  CREDITED TO YOUR STUDENT WALLET
                </Text>
              </LinearGradient>

              {/* Stat Badges Row: Streak & Accuracy Score */}
              <View style={styles.statsRow}>
                <View style={[styles.statPill, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2', borderColor: isDark ? 'rgba(239, 68, 68, 0.25)' : '#FECACA' }]}>
                  <Text style={{ fontSize: 13 }}>🔥</Text>
                  <Text style={[styles.statPillText, { color: '#EF4444' }]}>
                    {data.currentStreak > 1 ? `${data.currentStreak}-Day Streak` : 'Streak Active'}
                  </Text>
                </View>

                {data.scoreText ? (
                  <View style={[styles.statPill, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ECFDF5', borderColor: isDark ? 'rgba(16, 185, 129, 0.25)' : '#A7F3D0' }]}>
                    <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                    <Text style={[styles.statPillText, { color: '#10B981' }]}>{data.scoreText}</Text>
                  </View>
                ) : (
                  <View style={[styles.statPill, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : '#EFF6FF', borderColor: isDark ? 'rgba(59, 130, 246, 0.25)' : '#BFDBFE' }]}>
                    <Ionicons name="trophy-outline" size={13} color="#3B82F6" />
                    <Text style={[styles.statPillText, { color: '#3B82F6' }]}>{clampedProgressPct}% Daily Goal</Text>
                  </View>
                )}
              </View>

              {/* Daily Progress Gauge */}
              <View style={[styles.progressCard, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F8FAFC', borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0' }]}>
                <View style={styles.progressHeaderRow}>
                  <Text style={[styles.progressLabel, { color: colors.textMuted }]}>Today&apos;s Target Progress</Text>
                  <Text style={[styles.progressNumbers, { color: colors.textPrimary }]}>
                    <Text style={{ fontWeight: '900', color: isGoalCompleted ? '#10B981' : '#F59E0B' }}>
                      {data.newPoints}
                    </Text>{' '}
                    / {dailyGoalVal} Tokens
                  </Text>
                </View>

                <View style={[styles.progressTrack, { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
                  <Animated.View
                    style={[
                      styles.progressFill,
                      { backgroundColor: isGoalCompleted ? '#10B981' : '#F59E0B' },
                      animatedProgressStyle,
                    ]}
                  />
                </View>

                <View style={styles.goalBanner}>
                  <Ionicons
                    name={isGoalCompleted ? 'checkmark-done-circle' : 'trending-up'}
                    size={14}
                    color={isGoalCompleted ? '#10B981' : '#3B82F6'}
                  />
                  <Text style={[styles.goalBannerText, !isGoalCompleted && { color: colors.textSecondary }]}>
                    {isGoalCompleted
                      ? `Daily ${dailyGoalVal} Token Target Completed! 🎯`
                      : `${remainingToGoal} more Tokens to hit today's target`}
                  </Text>
                </View>
              </View>

              {/* Primary Call to Action Button */}
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() => handleCloseAndNavigateBack(Haptics.ImpactFeedbackStyle.Medium)}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={isGoalCompleted ? ['#10B981', '#059669'] : ['#2563EB', '#1D4ED8']}
                  style={styles.btnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Ionicons name="rocket-outline" size={17} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.actionBtnText}>
                    {isGoalCompleted ? 'Celebrate & Continue' : 'Awesome, Keep Going!'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Secondary Rewards Ledger Link */}
              <TouchableOpacity
                style={styles.secondaryLinkBtn}
                onPress={() => {
                  onClose();
                  router.push('/rewards');
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.secondaryLinkText}>View Rewards Ledger & Gold Store ➔</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 26,
    borderWidth: 1.5,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',
    elevation: 16,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  topGradientBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  sparkleOrbLeft: {
    position: 'absolute',
    top: 0,
    left: -6,
    zIndex: 5,
  },
  sparkleOrbRight: {
    position: 'absolute',
    bottom: 4,
    right: -4,
    zIndex: 5,
  },
  motivationalText: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    zIndex: 10,
    padding: 4,
  },
  closeIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateCenterBox: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  statusIconBox: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  contentWrap: {
    width: '100%',
    alignItems: 'center',
  },
  emblemContainer: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emblemGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
  },
  emblemGlowHalo: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    zIndex: -1,
  },
  kickerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  kickerBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.7,
  },
  tokenHeroBox: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1.2,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  tokenAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tokenHeroAmount: {
    fontSize: 34,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: -0.5,
  },
  tokenHeroUnit: {
    fontSize: 13,
    fontWeight: '900',
    color: '#F59E0B',
    marginLeft: 4,
    letterSpacing: 0.4,
  },
  tokenHeroSub: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 12,
    paddingHorizontal: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  statPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  progressNumbers: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  goalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(16, 185, 129, 0.2)',
  },
  goalBannerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#10B981',
  },
  primaryActionBtn: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    width: '100%',
  },
  actionBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  secondaryLinkBtn: {
    marginTop: 10,
    paddingVertical: 4,
    alignItems: 'center',
  },
  secondaryLinkText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#3B82F6',
  },
});
