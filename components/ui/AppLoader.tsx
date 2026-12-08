import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Text, Dimensions, TouchableOpacity, LayoutChangeEvent } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  runOnJS,
  interpolate,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { DARK_THEME_COLORS, LIGHT_THEME_COLORS } from '@/context/ThemeContext';
import { FeedxBrandMark } from './FeedxBrandMark';

const { width } = Dimensions.get('window');

export interface AppLoaderProps {
  message?: string;
  subMessage?: string;
  theme?: 'light' | 'dark';
  showTagline?: boolean;
  isReady?: boolean;
  onFinish?: () => void;
  showRetry?: boolean;
  onRetry?: () => void;
  isOffline?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export default function AppLoader({
  message = 'Preparing your experience...',
  subMessage,
  theme = 'light',
  showTagline = true,
  isReady = false,
  onFinish,
  showRetry = false,
  onRetry,
  isOffline = false,
  onLayout,
}: AppLoaderProps) {
  const insets = useSafeAreaInsets();
  const isDark = theme === 'dark';
  const themeColors = isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const hasFinishedRef = useRef(false);

  // Animation shared values (start logo visible on frame 1 to prevent blank flash)
  const logoScale = useSharedValue(0.96);
  const logoOpacity = useSharedValue(1);
  const auraScale = useSharedValue(0.95);
  const progressSweep = useSharedValue(-150);
  const exitOpacity = useSharedValue(1);

  // Entrance & looping animations
  useEffect(() => {
    logoOpacity.value = 1;

    // Gentle scale-up & resting breath
    logoScale.value = withTiming(
      1,
      {
        duration: 450,
        easing: Easing.out(Easing.cubic),
      },
      () => {
        logoScale.value = withRepeat(
          withSequence(
            withTiming(1.015, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
            withTiming(0.995, { duration: 1600, easing: Easing.inOut(Easing.quad) })
          ),
          -1,
          true
        );
      }
    );

    // Subtle ambient aura breathing
    auraScale.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 2000, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.96, { duration: 2000, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    // Smooth slim progress shimmer loop
    progressSweep.value = withRepeat(
      withTiming(160, { duration: 1300, easing: Easing.bezier(0.4, 0.0, 0.2, 1) }),
      -1,
      false
    );
  }, []);

  // Smooth exit transition when ready, with deterministic JS timeout fallback
  useEffect(() => {
    if (!isReady) return;

    const triggerFinishOnce = () => {
      if (hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      onFinishRef.current?.();
    };

    exitOpacity.value = withTiming(
      0,
      {
        duration: 140,
        easing: Easing.in(Easing.cubic),
      },
      (finished) => {
        if (finished) {
          runOnJS(triggerFinishOnce)();
        }
      }
    );

    // Safety timer guarantees navigation even if Reanimated callback is interrupted or Reduce Motion skips animation
    const fallbackTimer = setTimeout(triggerFinishOnce, 180);
    return () => clearTimeout(fallbackTimer);
  }, [isReady]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: exitOpacity.value,
    transform: [
      {
        scale: interpolate(exitOpacity.value, [0, 1], [1.02, 1]),
      },
    ],
  }));

  const animatedLogoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const animatedAuraStyle = useAnimatedStyle(() => ({
    opacity: interpolate(auraScale.value, [0.96, 1.08], [0.4, 0.7]),
    transform: [{ scale: auraScale.value }],
  }));

  const animatedProgressStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progressSweep.value }],
  }));

  // Exact 160px width matching native expo-splash-screen for seamless alignment
  const logoDimension = Math.min((width || 390) * 0.42, 160);

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        styles.container,
        isDark ? styles.containerDark : styles.containerLight,
        animatedContainerStyle,
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Subtle modern background gradient complementing logo */}
      <LinearGradient
        colors={
          isDark
            ? [themeColors.surface, themeColors.background, '#070B16']
            : [themeColors.background, themeColors.surface, themeColors.blueTint]
        }
        style={StyleSheet.absoluteFill}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Center Branding Content */}
      <View style={styles.centerContainer}>
        {/* Ambient Soft Glow Behind Logo */}
        <Animated.View
          style={[
            styles.ambientAura,
            isDark ? styles.ambientAuraDark : styles.ambientAuraLight,
            animatedAuraStyle,
          ]}
        />

        {/* Official FEEDX Brand Mark */}
        <Animated.View
          style={[
            styles.logoWrapper,
            { width: logoDimension, height: logoDimension },
            animatedLogoStyle,
          ]}
        >
          <FeedxBrandMark
            variant="fx"
            tone={isDark ? 'dark' : 'primary'}
            size={logoDimension * 0.72}
          />
        </Animated.View>

        {/* Clean Modern App Title */}
        <Animated.Text
          style={[
            styles.brandTitle,
            isDark ? styles.brandTitleDark : styles.brandTitleLight,
          ]}
        >
          FEEDX
        </Animated.Text>

        {/* Category Pill Badge */}
        <View
          style={[
            styles.badgeWrap,
            isDark ? styles.badgeWrapDark : styles.badgeWrapLight,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              isDark ? styles.badgeTextDark : styles.badgeTextLight,
            ]}
          >
            POLYTECHNIC STUDENT ECOSYSTEM
          </Text>
        </View>

        {/* Slim Animated Progress Bar */}
        <View
          style={[
            styles.progressTrack,
            isDark ? styles.progressTrackDark : styles.progressTrackLight,
          ]}
        >
          <Animated.View style={[styles.progressBar, animatedProgressStyle]}>
            <LinearGradient
              colors={[themeColors.primary, themeColors.orange]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </Animated.View>
        </View>

        {/* Real Status Messages */}
        <View style={styles.statusBox}>
          {isOffline ? (
            <View style={styles.offlineRow}>
              <Feather name="wifi-off" size={12} color={themeColors.orange} style={{ marginRight: 6 }} />
              <Text style={[styles.offlineText, { color: themeColors.orange }]}>Offline Mode • Loading cached session</Text>
            </View>
          ) : (
            <Text
              style={[
                styles.messageText,
                isDark ? styles.messageTextDark : styles.messageTextLight,
              ]}
              numberOfLines={1}
            >
              {message}
            </Text>
          )}

          {subMessage ? (
            <Text
              style={[
                styles.subMessageText,
                isDark ? styles.subMessageTextDark : styles.subMessageTextLight,
              ]}
              numberOfLines={1}
            >
              {subMessage}
            </Text>
          ) : null}
        </View>

        {/* Graceful Fallback Action on Prolonged Loading */}
        {showRetry && onRetry ? (
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={onRetry}
            activeOpacity={0.8}
          >
            <Feather name="arrow-right-circle" size={14} color={themeColors.primary} />
            <Text style={[styles.retryText, { color: themeColors.primary }]}>Continue to App</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Elegant Footer Tagline */}
      {showTagline && (
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
        >
          <Text
            style={[
              styles.taglineText,
              isDark ? styles.taglineTextDark : styles.taglineTextLight,
            ]}
          >
            Skills  •  Opportunities  •  Knowledge
          </Text>
          <Text
            style={[
              styles.versionText,
              isDark ? styles.versionTextDark : styles.versionTextLight,
            ]}
          >
            Empowering Next-Gen Engineers
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerDark: {
    backgroundColor: DARK_THEME_COLORS.background,
  },
  containerLight: {
    backgroundColor: LIGHT_THEME_COLORS.background,
  },
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 24,
  },
  ambientAura: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: '18%',
  },
  ambientAuraDark: {
    backgroundColor: DARK_THEME_COLORS.blueTint,
  },
  ambientAuraLight: {
    backgroundColor: LIGHT_THEME_COLORS.blueTint,
  },
  logoWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  brandTitle: {
    fontSize: 26,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: 4.5,
    marginBottom: 8,
  },
  brandTitleDark: {
    color: DARK_THEME_COLORS.textPrimary,
  },
  brandTitleLight: {
    color: LIGHT_THEME_COLORS.textPrimary,
  },
  badgeWrap: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginBottom: 26,
  },
  badgeWrapDark: {
    backgroundColor: DARK_THEME_COLORS.blueTint,
    borderWidth: 1,
    borderColor: DARK_THEME_COLORS.activeBlueLens,
  },
  badgeWrapLight: {
    backgroundColor: LIGHT_THEME_COLORS.blueTint,
    borderWidth: 1,
    borderColor: LIGHT_THEME_COLORS.activeBlueLens,
  },
  badgeText: {
    fontSize: 9.5,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 1.6,
  },
  badgeTextDark: {
    color: '#FFFFFF',
  },
  badgeTextLight: {
    color: LIGHT_THEME_COLORS.primary,
  },
  progressTrack: {
    width: 140,
    height: 3,
    borderRadius: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  progressTrackDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  progressTrackLight: {
    backgroundColor: LIGHT_THEME_COLORS.activeBlueLens,
  },
  progressBar: {
    width: 80,
    height: '100%',
    borderRadius: 1.5,
  },
  statusBox: {
    alignItems: 'center',
    marginTop: 14,
    minHeight: 34,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  offlineText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: LIGHT_THEME_COLORS.orange,
  },
  messageText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyMedium,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  messageTextDark: {
    color: DARK_THEME_COLORS.textSecondary,
  },
  messageTextLight: {
    color: LIGHT_THEME_COLORS.textSecondary,
  },
  subMessageText: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
  },
  subMessageTextDark: {
    color: DARK_THEME_COLORS.textMuted,
  },
  subMessageTextLight: {
    color: LIGHT_THEME_COLORS.textMuted,
  },
  retryBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: LIGHT_THEME_COLORS.blueTint,
    borderWidth: 1,
    borderColor: LIGHT_THEME_COLORS.activeBlueLens,
  },
  retryText: {
    color: LIGHT_THEME_COLORS.primary,
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  taglineText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  taglineTextDark: {
    color: DARK_THEME_COLORS.textSecondary,
  },
  taglineTextLight: {
    color: LIGHT_THEME_COLORS.textSecondary,
  },
  versionText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.body,
    letterSpacing: 0.4,
  },
  versionTextDark: {
    color: DARK_THEME_COLORS.textMuted,
  },
  versionTextLight: {
    color: LIGHT_THEME_COLORS.textMuted,
  },
});
