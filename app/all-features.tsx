import React, { useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';

import { useTheme } from '@/context/ThemeContext';
import { storage } from '@/store/storage';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function AIRoadmapComingSoonScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [notified, setNotified] = useState(() => {
    const storageKey = user?.id ? `roadmap_notified_${user.id}` : 'roadmap_notified';
    return Boolean(storage.getBoolean(storageKey) || storage.getBoolean('roadmap_notified'));
  });
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    const storageKey = user?.id ? `roadmap_notified_${user.id}` : 'roadmap_notified';

    // Sync with Supabase database if logged in
    if (user?.id) {
      (async () => {
        try {
          const { data } = await supabase
            .from('feature_waitlist')
            .select('id')
            .eq('user_id', user.id)
            .eq('feature_key', 'career_roadmap')
            .maybeSingle();
          if (data) {
            setNotified(true);
            storage.set(storageKey, true);
            storage.set('roadmap_notified', true);
          }
        } catch (err) {
          console.log('Waitlist check error:', err);
        }
      })();
    }
  }, [user?.id]);

  const handleNotifyMe = async () => {
    if (notified) {
      FeedxAlert.alert('Already Registered', 'You are already on the priority waitlist for AI Roadmap Generator!');
      return;
    }

    setSubmitting(true);
    try {
      if (user?.id) {
        await supabase.from('feature_waitlist').insert({
          user_id: user.id,
          feature_key: 'career_roadmap',
          email: user.email || '',
          created_at: new Date().toISOString(),
        });
      }
      
      const storageKey = user?.id ? `roadmap_notified_${user.id}` : 'roadmap_notified';
      storage.set(storageKey, true);
      storage.set('roadmap_notified', true);
      setNotified(true);

      FeedxAlert.alert(
        '🚀 Priority Access Requested!',
        'You have been added to the AI Roadmap early access waitlist. We will notify you as soon as it launches!'
      );
    } catch (e: any) {
      const storageKey = user?.id ? `roadmap_notified_${user.id}` : 'roadmap_notified';
      storage.set(storageKey, true);
      storage.set('roadmap_notified', true);
      setNotified(true);
      FeedxAlert.alert('Subscribed!', 'We will notify you when AI Roadmap Generator launches.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={[colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}

      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]} onPress={() => safeBack('/(tabs)')}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>AI Roadmap Generator</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 40, 60) },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Coming Soon Badge */}
        <Animated.View entering={FadeInDown.duration(400).springify()} style={styles.badgeContainer}>
          <View style={styles.comingSoonBadge}>
            <Text style={styles.badgeText}>🚀 Coming Soon</Text>
          </View>
        </Animated.View>

        {/* AI Hero Illustration */}
        <Animated.View entering={FadeInUp.duration(600).springify()} style={styles.heroContainer}>
          <LinearGradient colors={[colors.primary, colors.pressedBlue, colors.orange]} style={styles.heroGlow} />
          <View style={[styles.heroIconWrapper, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
            <MaterialCommunityIcons name="compass-outline" size={72} color={colors.primary} />
          </View>
        </Animated.View>

        {/* Titles */}
        <Animated.View entering={FadeInDown.delay(200).duration(500).springify()} style={styles.textGroup}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Career Roadmaps</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            What after Polytechnic? • Telangana student edition with 10 career directions.
          </Text>

          <TouchableOpacity 
            style={{ marginTop: 20, borderRadius: RADIUS.button, overflow: 'hidden' }}
            onPress={() => router.push('/roadmap')}
          >
            <LinearGradient colors={COLORS.gradientPrimary} style={{ height: 50, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 22 }}>
              <MaterialCommunityIcons name="compass-outline" size={20} color="#FFF" />
              <Text style={{ color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 15 }}>Open Career Roadmaps</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>

        {/* Feature Preview Cards */}
        <Animated.View entering={FadeInDown.delay(300).duration(500).springify()} style={styles.previewSection}>
          <Text style={[styles.previewHeading, { color: colors.textMuted }]}>WHAT TO EXPECT IN THIS RELEASE</Text>

          <View style={styles.featureGrid}>
            <FeatureCard
              icon="map-search-outline"
              title="Personalized Learning Paths"
              desc="Tailored step-by-step roadmaps based on your branch, semester, and target goals."
            />
            <FeatureCard
              icon="folder-star-outline"
              title="Project Recommendations"
              desc="Curated industrial project suggestions to build a strong engineering portfolio."
            />
            <FeatureCard
              icon="certificate-outline"
              title="Certification & Skill Paths"
              desc="Recognized industry certification roadmaps matching market demands."
            />
            <FeatureCard
              icon="briefcase-outline"
              title="Placement & Internship Guidance"
              desc="Direct preparation timelines for top polytechnic placement opportunities."
            />
          </View>
        </Animated.View>

        {/* Action Buttons */}
        <Animated.View entering={FadeInDown.delay(400).duration(500).springify()} style={styles.actionGroup}>
          <TouchableOpacity
            style={[styles.primaryBtn, notified && styles.primaryBtnActive]}
            activeOpacity={0.85}
            onPress={handleNotifyMe}
            disabled={submitting}
          >
            <LinearGradient
              colors={notified ? [colors.orange, colors.orangeDark] : COLORS.gradientPrimary}
              style={styles.btnGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Feather name={notified ? 'check-circle' : 'bell'} size={20} color="#FFF" />
              <Text style={styles.primaryBtnText}>
                {notified ? 'Waitlist Joined' : 'Notify Me'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
            activeOpacity={0.8}
            onPress={() => router.replace('/(tabs)')}
          >
            <Feather name="home" size={18} color={colors.textSecondary} />
            <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Back to Home</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

function FeatureCard({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.featureCard, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : colors.card, borderColor: colors.cardBorder }]}>
      <View style={[styles.cardIconBox, { backgroundColor: colors.blueTint }]}>
        <MaterialCommunityIcons name={icon as any} size={22} color={colors.primary} />
      </View>
      <View style={styles.cardInfo}>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>{desc}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFF' },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 60,
    alignItems: 'center',
  },
  badgeContainer: {
    marginTop: 10,
    marginBottom: 24,
  },
  comingSoonBadge: {
    backgroundColor: 'rgba(0, 85, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 85, 255, 0.3)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  badgeText: {
    color: '#0055FF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    position: 'relative',
  },
  heroGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: 70,
    opacity: 0.2,
  },
  heroIconWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#EDF3FF',
    borderWidth: 1,
    borderColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glow('#0055FF'),
  },
  textGroup: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 26,
    fontFamily: FONT_FAMILY.display,
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  previewSection: {
    width: '100%',
    marginBottom: 32,
  },
  previewHeading: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    marginBottom: 16,
    textAlign: 'center',
  },
  featureGrid: {
    gap: 12,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
    padding: 16,
    gap: 14,
  },
  cardIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.tile,
    backgroundColor: '#EDF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.heading,
    color: '#FFF',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  actionGroup: {
    width: '100%',
    gap: 12,
  },
  primaryBtn: {
    height: 54,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
  },
  primaryBtnActive: {},
  btnGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#FFF',
  },
  secondaryBtn: {
    height: 50,
    borderRadius: RADIUS.button,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bodyBold,
    color: 'rgba(255, 255, 255, 0.8)',
  },
});
