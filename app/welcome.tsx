import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';
import { COLORS, SHADOWS } from '@/constants/theme';
import { useResponsive } from '@/constants/responsive';
import { storage } from '@/store/storage';
import FeedxAppLogo from '@/components/ui/FeedxAppLogo';

const PILLARS = [
  {
    id: 'academics',
    title: 'Academics & Digital ID',
    subtitle: 'Attendance, timetables & verified student credentials',
    tag: 'ID + Docs',
    icon: 'shield-check-outline',
    accent: '#3B82F6',
  },
  {
    id: 'career',
    title: 'Career Roadmaps & Drives',
    subtitle: 'Polytechnic pathways, internships, fests & daily quizzes',
    tag: '10 Tracks',
    icon: 'compass-outline',
    accent: '#10B981',
  },
  {
    id: 'community',
    title: 'Campus Community',
    subtitle: 'Official notices, peer polls & real-time updates',
    tag: 'Live',
    icon: 'account-group-outline',
    accent: '#8B5CF6',
  },
] as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const {
    width,
    height,
    safeTop,
    safeBottom,
    horizontalPadding,
    isSmallPhone,
    isTabletOrLarger,
    formMaxWidth,
    rf,
  } = useResponsive();

  const isCompact = height < 720 || isSmallPhone;
  const maxContainerWidth = isTabletOrLarger ? Math.min(formMaxWidth ?? 540, 540) : width;

  const handleGetStarted = () => {
    try {
      storage.set('terms_accepted_v1', 'true');
    } catch (_) {}
    router.push('/login');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={
          isDark
            ? ['#060B17', '#0B1325', '#060A14']
            : ['#F4F7FF', '#F8FAFC', '#FFFFFF']
        }
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle architectural top-right radial wash */}
      <View
        pointerEvents="none"
        style={[
          styles.ambientWashTop,
          {
            backgroundColor: isDark ? 'rgba(37, 99, 235, 0.14)' : 'rgba(59, 130, 246, 0.08)',
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.ambientWashBottom,
          {
            backgroundColor: isDark ? 'rgba(99, 102, 241, 0.10)' : 'rgba(99, 102, 241, 0.06)',
          },
        ]}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: safeTop + (isCompact ? 8 : 16),
            paddingBottom: Math.max(safeBottom + 16, 28),
            paddingHorizontal: horizontalPadding,
            maxWidth: maxContainerWidth,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Top Brand Bar */}
        <Animated.View entering={FadeInDown.duration(300)} style={styles.topBar}>
          <View style={styles.brandRow}>
            <FeedxAppLogo size={isSmallPhone ? 34 : 38} />
            <View>
              <Text style={[styles.brandName, { color: colors.textPrimary, fontSize: rf(17) }]}>
                FEEDX
              </Text>
              <Text style={[styles.brandSub, { color: colors.textMuted }]}>
                CAMPUS OPERATING SYSTEM
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.editionBadge,
              {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.09)',
                borderColor: isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.24)',
              },
            ]}
          >
            <View style={styles.liveDot} />
            <Text style={[styles.editionText, { color: isDark ? '#6EE7B7' : '#047857' }]}>
              Polytechnic Hub
            </Text>
          </View>
        </Animated.View>

        {/* Editorial Hero Section */}
        <Animated.View entering={FadeInDown.delay(60).duration(340)} style={styles.heroSection}>
          <View
            style={[
              styles.eyebrowPill,
              {
                backgroundColor: isDark ? 'rgba(59, 130, 246, 0.12)' : 'rgba(37, 99, 235, 0.08)',
                borderColor: isDark ? 'rgba(96, 165, 250, 0.24)' : 'rgba(37, 99, 235, 0.18)',
              },
            ]}
          >
            <MaterialCommunityIcons name="school-outline" size={14} color={isDark ? '#60A5FA' : '#2563EB'} />
            <Text style={[styles.eyebrowText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
              ALL-IN-ONE STUDENT PORTAL
            </Text>
          </View>

          <Text
            style={[
              styles.heroTitle,
              {
                color: colors.textPrimary,
                fontSize: isCompact ? rf(28) : rf(33),
                lineHeight: isCompact ? 35 : 41,
              },
            ]}
          >
            Your Campus.{'\n'}One Unified Platform.
          </Text>

          <Text
            style={[
              styles.heroLead,
              {
                color: colors.textSecondary,
                fontSize: rf(14),
                lineHeight: 22,
              },
            ]}
          >
            Verified digital identity, live academic updates, guided career roadmaps, and peer collaboration built for Polytechnic students.
          </Text>
        </Animated.View>

        {/* Sleek Unified Feature Surface (Divided List — zero box-in-box clutter) */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(360)}
          style={[
            styles.featureSurface,
            {
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.94)',
              borderColor: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)',
            },
          ]}
        >
          {PILLARS.map((item, idx) => (
            <React.Fragment key={item.id}>
              <View style={styles.pillarRow}>
                <View
                  style={[
                    styles.pillarIconWrap,
                    {
                      backgroundColor: isDark ? `${item.accent}20` : `${item.accent}14`,
                      borderColor: `${item.accent}35`,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name={item.icon} size={20} color={item.accent} />
                </View>

                <View style={styles.pillarTextWrap}>
                  <View style={styles.pillarTitleRow}>
                    <Text style={[styles.pillarTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View
                      style={[
                        styles.pillarTag,
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' },
                      ]}
                    >
                      <Text style={[styles.pillarTagText, { color: colors.textMuted }]}>
                        {item.tag}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.pillarSub, { color: colors.textMuted }]} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
              </View>

              {idx < PILLARS.length - 1 && (
                <View
                  style={[
                    styles.rowDivider,
                    {
                      backgroundColor: isDark
                        ? 'rgba(148, 163, 184, 0.12)'
                        : 'rgba(15, 23, 42, 0.06)',
                    },
                  ]}
                />
              )}
            </React.Fragment>
          ))}
        </Animated.View>

        {/* Bottom Primary CTA & Legal */}
        <Animated.View entering={FadeInUp.delay(160).duration(360)} style={styles.footerSection}>
          <View style={styles.trustRow}>
            <Feather name="lock" size={12} color={colors.textMuted} />
            <Text style={[styles.trustText, { color: colors.textMuted }]}>
              Institutional SSO & Verified Roll Number Sign-In
            </Text>
          </View>

          <TouchableOpacity
            style={styles.ctaButton}
            onPress={handleGetStarted}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Get Started and open Sign In"
          >
            <LinearGradient
              colors={COLORS.gradientPrimary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0.8 }}
              style={styles.ctaGradient}
            >
              <Text style={styles.ctaText}>Get Started</Text>
              <View style={styles.ctaArrowWrap}>
                <Feather name="arrow-right" size={17} color="#FFFFFF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.legalTouchable}
            onPress={() => router.push({ pathname: '/terms-conditions', params: { viewOnly: 'true' } })}
            activeOpacity={0.7}
          >
            <Text style={[styles.legalText, { color: colors.textMuted }]}>
              By continuing, you agree to our{' '}
              <Text style={[styles.legalLink, { color: isDark ? '#93C5FD' : '#2563EB' }]}>
                Terms & Privacy Policy
              </Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  ambientWashTop: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  ambientWashBottom: {
    position: 'absolute',
    bottom: -90,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  brandName: {
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  brandSub: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 1,
  },
  editionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  editionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroSection: {
    gap: 12,
    paddingTop: 4,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  eyebrowText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  heroLead: {
    fontWeight: '500',
    maxWidth: 460,
  },
  featureSurface: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
  pillarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  pillarIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pillarTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  pillarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
  },
  pillarTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  pillarTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  pillarTagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  pillarSub: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 17,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
  },
  footerSection: {
    gap: 12,
    paddingTop: 4,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  trustText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  ctaButton: {
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: 54,
    ...SHADOWS.glow('#2563EB'),
  },
  ctaGradient: {
    height: 54,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  ctaArrowWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalTouchable: {
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  legalText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
  },
  legalLink: {
    fontWeight: '700',
  },
});
