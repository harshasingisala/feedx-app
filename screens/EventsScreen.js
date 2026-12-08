import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { getSafeTopPadding } from '@/constants/responsive';
import { safeBack } from '@/utils/navigation';

const UPCOMING_PILLARS = [
  {
    icon: 'calendar-star',
    title: 'Workshops & Hackathons',
    desc: 'Discover Polytechnic hackathons, coding contests, and inter-college symposiums.',
    accent: '#3B82F6',
  },
  {
    icon: 'qrcode-scan',
    title: 'Digital Pass & Check-In',
    desc: 'One-tap registration with instant QR entry passes and verified attendance.',
    accent: '#10B981',
  },
  {
    icon: 'certificate-outline',
    title: 'Verified Certificates',
    desc: 'Unlock participation credentials directly into your FEEDX portfolio after check-in.',
    accent: '#8B5CF6',
  },
];

export default function EventsScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={['#090D16', '#0F172A', '#020617']} style={StyleSheet.absoluteFill} />}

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
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.85)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(59, 130, 246, 0.25)' : '#DBEAFE',
            },
          ]}
        >
          <LinearGradient colors={['#3B82F6', '#6366F1']} style={styles.heroIconWrap}>
            <MaterialCommunityIcons name="calendar-clock" size={38} color="#FFFFFF" />
          </LinearGradient>

          <View style={styles.comingSoonBadge}>
            <View style={styles.dot} />
            <Text style={styles.comingSoonBadgeText}>COMING SOON</Text>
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
          <LinearGradient colors={['#2563EB', '#4F46E5']} style={styles.primaryBtnGradient}>
            <Feather name="home" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Back to Home</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          onPress={() => router.push('/(tabs)/opportunities')}
          activeOpacity={0.85}
        >
          <Feather name="briefcase" size={17} color="#3B82F6" />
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
  headerTitle: { fontSize: 18, fontWeight: '900' },
  headerSub: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  scrollContent: {
    padding: 18,
    gap: 16,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  heroIconWrap: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F59E0B',
  },
  comingSoonBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#F59E0B',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  featuresWrap: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginLeft: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontSize: 14.5, fontWeight: '800', marginBottom: 2 },
  featureDesc: { fontSize: 12.5, lineHeight: 18 },
  primaryBtn: {
    borderRadius: 15,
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
    fontWeight: '800',
  },
  secondaryBtn: {
    height: 50,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
