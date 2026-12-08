import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { COLORS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import { getSafeTopPadding } from '@/constants/responsive';
import { safeBack } from '@/utils/navigation';

const UPCOMING_PILLARS = [
  {
    icon: 'calendar-star',
    title: 'Workshops & Hackathons',
    desc: 'Discover Polytechnic hackathons, coding contests, and inter-college symposiums.',
    accent: '#0B63F6',
  },
  {
    icon: 'qrcode-scan',
    title: 'Digital Pass & Check-In',
    desc: 'One-tap registration with instant QR entry passes and verified attendance.',
    accent: '#FF963D',
  },
  {
    icon: 'certificate-outline',
    title: 'Verified Certificates',
    desc: 'Unlock participation credentials directly into your FEEDX portfolio after check-in.',
    accent: '#0B63F6',
  },
];

export default function EventsScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={[colors.background, colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: getSafeTopPadding(insets.top, 8),
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
          onPress={() => safeBack('/(tabs)')}
          activeOpacity={0.8}
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Campus Events</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>Workshops, Hackathons & Fests</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.duration(360)}
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.activeBlueLens,
            },
          ]}
        >
          <LinearGradient colors={COLORS.gradientPrimary} style={styles.heroIconWrap}>
            <MaterialCommunityIcons name="calendar-clock" size={38} color="#FFFFFF" />
          </LinearGradient>

          <View style={[styles.comingSoonBadge, { backgroundColor: colors.orangeTint, borderColor: colors.orangeSecondary }]}>
            <View style={[styles.dot, { backgroundColor: colors.orange }]} />
            <Text style={[styles.comingSoonBadgeText, { color: colors.orangeDark }]}>COMING SOON</Text>
          </View>

          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            Campus Events Hub is Launching Soon
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            We are preparing verified campus workshops, inter-college hackathons, QR pass check-ins, and event certificates for Polytechnic students.
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(100).duration(360)} style={styles.featuresWrap}>
          <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>WHAT TO EXPECT</Text>
          {UPCOMING_PILLARS.map((item) => (
            <View
              key={item.title}
              style={[
                styles.featureRow,
                {
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#FFFFFF',
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <View style={[styles.featureIcon, { backgroundColor: `${item.accent}1A` }]}>
                <MaterialCommunityIcons name={item.icon} size={22} color={item.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </Animated.View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => safeBack('/(tabs)')}
          activeOpacity={0.85}
        >
          <LinearGradient colors={COLORS.gradientPrimary} style={styles.primaryBtnGradient}>
            <Feather name="home" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Back to Home</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          onPress={() => router.push('/(tabs)/opportunities')}
          activeOpacity={0.85}
        >
          <Feather name="briefcase" size={17} color={colors.primary} />
          <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
            Explore Active Opportunities
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  headerSub: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 1 },
  scrollContent: {
    padding: 18,
    gap: 16,
  },
  heroCard: {
    borderRadius: RADIUS.hero,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  heroIconWrap: {
    width: 76,
    height: 76,
    borderRadius: RADIUS.hero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: '#FFF1E5',
    borderWidth: 1,
    borderColor: '#FFB36B',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FF963D',
  },
  comingSoonBadgeText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#A94300',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontSize: 21,
    fontFamily: FONT_FAMILY.display,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 20,
    textAlign: 'center',
  },
  featuresWrap: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.8,
    marginLeft: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontSize: 14.5, fontFamily: FONT_FAMILY.heading, marginBottom: 2 },
  featureDesc: { fontSize: 12.5, fontFamily: FONT_FAMILY.body, lineHeight: 18 },
  primaryBtn: {
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    marginTop: 4,
  },
  primaryBtnGradient: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  secondaryBtn: {
    height: 50,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
