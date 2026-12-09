import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useResponsive } from '@/constants/responsive';
import { storage } from '@/store/storage';
import { FeedxBrandMark } from '@/components/ui/FeedxBrandMark';
import {
  LEGAL_CONSENT_STORAGE_KEY,
  LEGAL_URLS,
  LEGAL_VERSION,
  openLegalUrl,
} from '@/components/legal/legalLinks';

const PILLARS = [
  {
    id: 'academics',
    title: 'Academics & Digital ID',
    subtitle: 'Attendance, timetables & verified student credentials',
    tag: 'ID + Docs',
    icon: 'shield-check-outline',
    accent: '#0055FF',
  },
  {
    id: 'career',
    title: 'Career Roadmaps & Drives',
    subtitle: 'Polytechnic pathways, internships, fests & daily quizzes',
    tag: '10 Tracks',
    icon: 'compass-outline',
    accent: '#FF8000',
  },
  {
    id: 'community',
    title: 'Campus Community',
    subtitle: 'Official notices, peer polls & real-time updates',
    tag: 'Live',
    icon: 'account-group-outline',
    accent: '#0055FF',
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
    let hasExplicitConsent = false;
    try {
      const raw = storage.getString(LEGAL_CONSENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        hasExplicitConsent = Boolean(
          parsed?.version === LEGAL_VERSION &&
            parsed?.termsAccepted &&
            parsed?.privacyAcknowledged
        );
      }
    } catch (_) {}

    if (hasExplicitConsent) {
      router.push('/login');
    } else {
      router.push('/terms-conditions');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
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
          <FeedxBrandMark variant="horizontal" tone="auto" height={isSmallPhone ? 28 : 34} />
        </Animated.View>

        {/* Editorial Hero Section */}
        <Animated.View entering={FadeInDown.delay(60).duration(340)} style={styles.heroSection}>
          <View
            style={[
              styles.eyebrowPill,
              {
                backgroundColor: colors.blueTint,
                borderColor: colors.activeBlueLens,
              },
            ]}
          >
            <MaterialCommunityIcons name="school-outline" size={14} color={colors.primaryText} />
            <Text style={[styles.eyebrowText, { color: colors.primaryText }]}>
              ALL-IN-ONE STUDENT PORTAL
            </Text>
          </View>

          <Text
            style={[
              styles.heroTitle,
              {
                color: colors.textPrimary,
                fontSize: isCompact ? rf(30) : rf(36),
                lineHeight: isCompact ? 36 : 42,
              },
            ]}
          >
            Telangana&apos;s first{'\n'}digital student{'\n'}community.
          </Text>

          <Text
            style={{
              color: colors.primaryText,
              fontSize: rf(15),
              fontFamily: FONT_FAMILY.heading,
              marginBottom: 8,
            }}
          >
            Built by students, for students.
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
              backgroundColor: colors.card,
              borderColor: colors.cardBorder,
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
                        { backgroundColor: colors.surface },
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
                    { backgroundColor: colors.border },
                  ]}
                />
              )}
            </React.Fragment>
          ))}
        </Animated.View>

        {/* Bottom Primary CTA & Legal */}
        <Animated.View entering={FadeInUp.delay(160).duration(360)} style={styles.footerSection}>
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: colors.primary }]}
            onPress={handleGetStarted}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Get Started and open Sign In"
          >
            <View style={styles.ctaGradient}>
              <Text style={styles.ctaText}>Get Started</Text>
              <View style={styles.ctaArrowWrap}>
                <Feather name="arrow-right" size={17} color="#FFFFFF" />
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.legalLinksWrap}>
            <TouchableOpacity
              onPress={() => router.push('/terms-conditions')}
              activeOpacity={0.7}
            >
              <Text style={[styles.legalText, { color: colors.textMuted }]}>
                You will be asked to review & accept our{' '}
                <Text style={[styles.legalLink, { color: colors.primary }]}>
                  Terms & Privacy Consent ({LEGAL_VERSION})
                </Text>
              </Text>
            </TouchableOpacity>
            <View style={styles.legalPillRow}>
              <TouchableOpacity onPress={() => openLegalUrl(LEGAL_URLS.termsAndConditions)} activeOpacity={0.7}>
                <Text style={[styles.legalSmallLink, { color: colors.primary }]}>Terms</Text>
              </TouchableOpacity>
              <Text style={[styles.legalDot, { color: colors.textMuted }]}>•</Text>
              <TouchableOpacity onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)} activeOpacity={0.7}>
                <Text style={[styles.legalSmallLink, { color: colors.primary }]}>Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={[styles.legalDot, { color: colors.textMuted }]}>•</Text>
              <TouchableOpacity onPress={() => openLegalUrl(LEGAL_URLS.communityGuidelines)} activeOpacity={0.7}>
                <Text style={[styles.legalSmallLink, { color: colors.primary }]}>Guidelines</Text>
              </TouchableOpacity>
              <Text style={[styles.legalDot, { color: colors.textMuted }]}>•</Text>
              <TouchableOpacity onPress={() => openLegalUrl(LEGAL_URLS.childSafety)} activeOpacity={0.7}>
                <Text style={[styles.legalSmallLink, { color: colors.primary }]}>Child Safety</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  heroSection: {
    gap: 12,
    paddingTop: 4,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  eyebrowText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.8,
  },
  heroLead: {
    fontFamily: FONT_FAMILY.bodyMedium,
    maxWidth: 460,
  },
  featureSurface: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 16,
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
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
    borderRadius: RADIUS.tile,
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
    fontFamily: FONT_FAMILY.heading,
    flexShrink: 1,
  },
  pillarTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    flexShrink: 0,
  },
  pillarTagText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.3,
  },
  pillarSub: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bodyMedium,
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
  ctaButton: {
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    minHeight: 52,
  },
  ctaGradient: {
    height: 52,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONT_FAMILY.bodyBold,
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
  legalLinksWrap: {
    alignItems: 'center',
    gap: 6,
    paddingTop: 4,
  },
  legalPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  legalSmallLink: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  legalDot: {
    fontSize: 11,
  },
  legalText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyMedium,
    textAlign: 'center',
    lineHeight: 18,
  },
  legalLink: {
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
