import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { getSafeTopPadding } from '@/constants/responsive';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { replaceRoot } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

const { width, height } = Dimensions.get('window');

function AnimatedAmbientGlow({ isDark }) {
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 3500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 3500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const glowStyleTop = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: interpolate(pulse.value, [1, 1.2], [isDark ? 0.16 : 0.08, isDark ? 0.28 : 0.14]),
  }));

  const glowStyleBottom = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: interpolate(pulse.value, [1, 1.2], [isDark ? 0.14 : 0.06, isDark ? 0.24 : 0.12]),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={[
          styles.glowOrb,
          {
            top: -height * 0.12,
            left: -width * 0.18,
            backgroundColor: '#FF963D',
            width: width * 0.88,
            height: width * 0.88,
          },
          glowStyleTop,
        ]}
      />
      <Animated.View
        style={[
          styles.glowOrb,
          {
            bottom: -height * 0.14,
            right: -width * 0.2,
            backgroundColor: '#0B63F6',
            width: width * 0.9,
            height: width * 0.9,
          },
          glowStyleBottom,
        ]}
      />
    </View>
  );
}

export default function ActivationSuccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { user } = useUser();
  const params = useLocalSearchParams();

  const checkScale = useSharedValue(0.4);
  const ringScale = useSharedValue(0.7);
  const ringOpacity = useSharedValue(0.8);

  useEffect(() => {
    checkScale.value = withDelay(100, withSpring(1, { damping: 13, stiffness: 150 }));
    ringScale.value = withDelay(
      280,
      withRepeat(withTiming(1.6, { duration: 2200, easing: Easing.out(Easing.ease) }), -1, false)
    );
    ringOpacity.value = withDelay(
      280,
      withRepeat(withTiming(0, { duration: 2200, easing: Easing.out(Easing.ease) }), -1, false)
    );
  }, []);

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  const collegeValue =
    (params?.college && String(params.college).trim()) ||
    user?.college_name ||
    user?.college?.college_name ||
    'FEEDX Polytechnic';
  const branchValue =
    (params?.branch && String(params.branch).trim()) ||
    user?.branch ||
    'Polytechnic Engineering';
  const semesterValue =
    (params?.semester && String(params.semester).trim()) ||
    user?.semester ||
    user?.year ||
    'Verified Account';

  const handleContinue = () => {
    if (user?.id) {
      if (isSuperAdminRole(user)) {
        replaceRoot('/super-admin');
        return;
      }
      if (isAdminRole(user)) {
        replaceRoot('/(tabs)/admin');
        return;
      }
      replaceRoot('/(tabs)');
      return;
    }
    router.replace('/login');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: getSafeTopPadding(insets.top, 8),
          paddingBottom: Math.max(insets.bottom + 24, 32),
        },
      ]}
    >
      {isDark && <LinearGradient colors={COLORS.gradientHome} style={StyleSheet.absoluteFill} />}
      <AnimatedAmbientGlow isDark={isDark} />

      <View style={styles.mainCenter}>
        {/* 1. 104dp Emerald Success Check Circle (matches Reference #5) */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.badgeContainer}>
          <Animated.View style={[styles.pulseRing, ringAnimatedStyle]} />
          <Animated.View
            style={[
              styles.successCircle,
              {
                backgroundColor: colors.blueTint,
                borderColor: colors.activeBlueLens,
              },
              checkAnimatedStyle,
            ]}
          >
            <Feather name="check" size={44} color={colors.primary} />
          </Animated.View>
        </Animated.View>

        {/* 2 & 3. Headline & Helper Text */}
        <Animated.Text entering={FadeInUp.delay(140).duration(400)} style={[styles.title, { color: colors.textPrimary }]}>
          You&apos;re all set!
        </Animated.Text>
        <Animated.Text entering={FadeInUp.delay(220).duration(400)} style={[styles.subtitle, { color: colors.textSecondary }]}>
          Your FEEDX account is ready. Let us show you around.
        </Animated.Text>

        {/* 4. College / Branch / Semester Summary Card (matches Reference #5) */}
        <Animated.View
          entering={FadeInUp.delay(300).duration(420)}
          style={[
            styles.summaryCard,
            {
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.8)' : colors.card,
              borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : colors.cardBorder,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>College</Text>
            <Text style={[styles.summaryValue, { color: colors.textPrimary }]} numberOfLines={1}>
              {collegeValue}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Branch</Text>
            <Text style={[styles.summaryValue, { color: colors.textPrimary }]} numberOfLines={1}>
              {branchValue}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Semester</Text>
            <Text style={[styles.summaryValue, { color: colors.textPrimary }]} numberOfLines={1}>
              {semesterValue}
            </Text>
          </View>
        </Animated.View>
      </View>

      {/* 5. Pinned Bottom Primary CTA */}
      <Animated.View entering={FadeInUp.delay(380).duration(420)} style={styles.bottomCtaWrap}>
        <TouchableOpacity style={styles.cta} onPress={handleContinue} activeOpacity={0.86}>
          <LinearGradient
            colors={COLORS.gradientPrimary}
            style={styles.ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.ctaText}>Continue to FEEDX</Text>
            <Feather name="arrow-right" size={18} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  glowOrb: {
    position: 'absolute',
    borderRadius: 999,
  },
  mainCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pulseRing: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    borderColor: 'rgba(11, 99, 246, 0.35)',
  },
  successCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: FONT_FAMILY.display,
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
    marginBottom: 28,
  },
  summaryCard: {
    width: '100%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 14,
    ...SHADOWS.medium,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 16,
  },
  summaryLabel: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  summaryValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    fontFamily: FONT_FAMILY.heading,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  bottomCtaWrap: {
    width: '100%',
  },
  cta: {
    height: 54,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    ...SHADOWS.glow(COLORS.primary),
  },
  ctaGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.2,
  },
});
