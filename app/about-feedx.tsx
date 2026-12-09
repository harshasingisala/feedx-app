import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Linking,
  useWindowDimensions,
  Platform,
  Image as RNImage,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeTopPadding } from '@/constants/responsive';
import GlassCard from '@/components/ui/GlassCard';
import FeedxAppLogo from '@/components/ui/FeedxAppLogo';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { safeBack } from '@/utils/navigation';
import { LEGAL_URLS, openLegalUrl } from '@/components/legal/legalLinks';

const METRICS = [
  { value: '5+', label: 'Partner Colleges' },
  { value: '4K+', label: 'Students' },
  { value: '24/7', label: 'Support Desk' },
  { value: '100%', label: 'Student Built' },
];

const SOCIAL_CHANNELS = [
  {
    title: 'Official Web Portal',
    subtitle: 'feedxpolytechnic.com',
    url: 'https://feedxpolytechnic.com',
    icon: 'globe',
    iconFamily: 'Feather',
    colors: ['#0055FF', '#064CC4'],
    badge: 'Web Portal',
    desc: 'Updates, study notes, and student services in one hub.',
  },
  {
    title: 'WhatsApp Public Channel',
    subtitle: 'Official Broadcast Channel',
    url: 'https://whatsapp.com/channel/0029Vaqm8e4IN9iqTfXumX1r',
    icon: 'whatsapp',
    iconFamily: 'FontAwesome5',
    colors: ['#0055FF', '#064CC4'],
    badge: 'Live Updates',
    desc: 'Instant alerts for scholarships, exams, and internships.',
  },
  {
    title: 'Instagram Community',
    subtitle: '@feedx_official',
    url: 'https://instagram.com/feedx_official',
    icon: 'instagram',
    iconFamily: 'FontAwesome5',
    colors: ['#E1306C', '#C13584'],
    badge: 'Highlights',
    desc: 'Student wins, campus reels, and community highlights.',
  },
  {
    title: 'LinkedIn Network',
    subtitle: 'FEEDX TG Polytechnic Community',
    url: 'https://linkedin.com/company/feedx-tg-polytechnic-community',
    icon: 'linkedin',
    iconFamily: 'FontAwesome5',
    colors: ['#0A66C2', '#004182'],
    badge: 'Careers',
    desc: 'Connect with recruiters, alumni, and career openings.',
  },
  {
    title: 'YouTube Learning Hub',
    subtitle: 'FEEDX TG POLYTECHNIC',
    url: 'https://youtube.com/@feedx_official',
    icon: 'youtube',
    iconFamily: 'FontAwesome5',
    colors: ['#A94300', '#A94300'],
    badge: 'Learning',
    desc: 'Tutorials, project demos, and placement prep videos.',
  },
];

const CORE_PILLARS = [
  {
    title: 'Skills',
    tagline: '💡 Practical & Technical',
    desc: 'Build practical, technical, and career-ready skills.',
    icon: 'award',
    color: '#0055FF',
  },
  {
    title: 'Opportunities',
    tagline: '🚀 Career-Defining Pathway',
    desc: 'Explore internships, scholarships, jobs, and hackathons.',
    icon: 'briefcase',
    color: '#FF8000',
  },
  {
    title: 'Knowledge',
    tagline: '📚 Information & Resources',
    desc: 'Access curated study notes, guides, and mentorship.',
    icon: 'book-open',
    color: '#0055FF',
  },
];

export default function AboutFeedXScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();

  const isSmallScreen = width < 375;

  const handleOpenLink = async (url: string) => {
    await openLegalUrl(url);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={[colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}

      {/* Header Navigation */}
      <View style={[styles.topNav, { paddingTop: getSafeTopPadding(insets.top, 4), borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <TouchableOpacity 
          style={[styles.backBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]} 
          onPress={() => safeBack('/(tabs)')} 
          activeOpacity={0.8}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.navTitle, { color: colors.textPrimary }]} numberOfLines={1}>Platform & Community</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 40, 60) }]}
      >
        {/* Executive Hero */}
        <Animated.View entering={FadeInDown.duration(500).springify()} style={styles.heroSection}>
          <View style={styles.logoBadgeWrap}>
            <FeedxAppLogo size={88} shape="rounded" borderWidth={2} glow />
            <View style={[styles.verifiedTag, { backgroundColor: colors.background }]}>
              <MaterialCommunityIcons name="check-decagram" size={20} color={colors.primary} />
            </View>
          </View>

          <Text style={[styles.appName, { color: colors.textPrimary }]} allowFontScaling={true}>FEEDX POLYTECHNIC COMMUNITY</Text>
          <Text style={[styles.appSubtitle, { color: colors.textSecondary }]} allowFontScaling={true}>Empowering Polytechnic Students Across Telangana</Text>

          <View style={[styles.mottoBar, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
            <MaterialCommunityIcons name="heart-flash" size={14} color={colors.primary} />
            <Text style={[styles.mottoText, { color: colors.primary }]} allowFontScaling={true}>
              Built for Students, by Students 💙
            </Text>
          </View>
        </Animated.View>

        {/* Platform Metrics */}
        <Animated.View entering={FadeInUp.delay(100).duration(450)} style={styles.metricsContainer}>
          {METRICS.map((m, i) => (
            <View 
              key={i} 
              style={[
                styles.metricCard,
                { backgroundColor: colors.card, borderColor: colors.border },
                isSmallScreen && { width: '48%', minWidth: 140 }
              ]}
            >
              <Text style={[styles.metricValue, { color: colors.primary }]}>{m.value}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]} numberOfLines={2}>{m.label}</Text>
            </View>
          ))}
        </Animated.View>

        {/* Mission Statement */}
        <Animated.View entering={FadeInUp.delay(160).duration(450)}>
          <GlassCard style={styles.sectionCard}>
            <View style={styles.cardTitleRow}>
              <View style={[styles.titleIconBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                <Feather name="target" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Our Mission</Text>
                <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>Bridging the Gap Between Potential & Success</Text>
              </View>
            </View>

            <Text style={[styles.bodyParagraph, { color: colors.textSecondary }]} allowFontScaling={true}>
              FEEDX connects every Polytechnic student to the right guidance, study resources, skills, and career opportunities in one simple platform.
            </Text>
          </GlassCard>
        </Animated.View>

        {/* Independent Governance & Institutional Network */}
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTag, { color: colors.primary }]}>GOVERNANCE & INDEPENDENCE</Text>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Independent Polytechnic Platform</Text>
          </View>

          <GlassCard style={[styles.mentorCard, { borderColor: colors.border }]}>
            <Text style={[styles.bodyParagraph, { color: colors.textSecondary }]} allowFontScaling={true}>
              FEEDX Polytechnic Community is an independent, non-government educational platform operated by FEEDX POLYTECHNIC in collaboration with participating polytechnic institutions. Student academic records are verified by participating colleges, and FEEDX is not affiliated with or endorsed by any government entity.
            </Text>
          </GlassCard>
        </View>

        {/* Core Pillars */}
        <Animated.View entering={FadeInUp.delay(220).duration(450)} style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTag, { color: colors.primary }]}>🧩 OUR FRAMEWORK — SOK</Text>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>The Three Core Pillars</Text>
            <Text style={[styles.sectionSubheading, { color: colors.textMuted }]}>
              Built around three essentials for Polytechnic students:
            </Text>
          </View>

          <View style={styles.pillarsGrid}>
            {CORE_PILLARS.map((item, i) => (
              <GlassCard key={i} style={styles.pillarCard}>
                <View style={styles.pillarTop}>
                  <View style={[styles.pillarIconWrap, { backgroundColor: item.color + '15', borderColor: item.color + '30' }]}>
                    <Feather name={item.icon as any} size={20} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pillarTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                    <Text style={[styles.pillarTagline, { color: item.color === '#FF8000' ? colors.orangeDark : colors.primary }]}>{item.tagline}</Text>
                  </View>
                </View>
                <Text style={[styles.pillarDesc, { color: colors.textSecondary }]} allowFontScaling={true}>{item.desc}</Text>
              </GlassCard>
            ))}
          </View>
        </Animated.View>

        {/* Official Social & Connect Channels */}
        <Animated.View entering={FadeInUp.delay(280).duration(450)} style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTag, { color: colors.primary }]}>CONNECT & FOLLOW</Text>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Official Community Channels</Text>
          </View>

          <View style={styles.channelList}>
            {SOCIAL_CHANNELS.map((ch, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.channelCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
                onPress={() => handleOpenLink(ch.url)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`Open ${ch.title}`}
              >
                <LinearGradient colors={ch.colors as any} style={styles.channelIconWrap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  {ch.iconFamily === 'FontAwesome5' ? (
                    <FontAwesome5 name={ch.icon as any} size={18} color="#FFF" />
                  ) : (
                    <Feather name={ch.icon as any} size={18} color="#FFF" />
                  )}
                </LinearGradient>

                <View style={styles.channelMain}>
                  <View style={styles.channelHeaderRow}>
                    <Text style={[styles.channelTitle, { color: colors.textPrimary }]} numberOfLines={1}>{ch.title}</Text>
                    <View style={[styles.badgePill, { backgroundColor: ch.colors[0] + '18', borderColor: ch.colors[0] + '35' }]}>
                      <Text style={[styles.badgeText, { color: ch.colors[0] }]}>{ch.badge}</Text>
                    </View>
                  </View>
                  <Text style={[styles.channelHandle, { color: colors.textMuted }]} numberOfLines={1}>{ch.subtitle}</Text>
                  <Text style={[styles.channelDesc, { color: colors.textSecondary }]} numberOfLines={2} allowFontScaling={true}>{ch.desc}</Text>
                </View>

                <View style={[styles.arrowBox, { backgroundColor: colors.inputBg }]}>
                  <Feather name="arrow-up-right" size={16} color={colors.textMuted} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>

        {/* Legal, Privacy & Safety */}
        <Animated.View entering={FadeInUp.delay(310).duration(450)} style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTag, { color: colors.primary }]}>GOVERNANCE & TRUST</Text>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Legal, Privacy & Safety</Text>
          </View>

          <GlassCard style={{ padding: 6, borderRadius: RADIUS.card }}>
            {[
              { title: 'Privacy Policy', url: LEGAL_URLS.privacyPolicy, icon: 'lock' },
              { title: 'Terms & Conditions', url: LEGAL_URLS.termsAndConditions, icon: 'file-text' },
              { title: 'Community Guidelines', url: LEGAL_URLS.communityGuidelines, icon: 'users' },
              { title: 'Child Safety Standards', url: LEGAL_URLS.childSafety, icon: 'shield' },
              { title: 'Account & Data Deletion', url: LEGAL_URLS.accountDeletion, icon: 'trash-2' },
            ].map((item, idx, arr) => (
              <TouchableOpacity
                key={item.title}
                style={[
                  styles.legalRow,
                  idx < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
                onPress={() => openLegalUrl(item.url)}
                activeOpacity={0.75}
              >
                <View style={[styles.legalIconBox, { backgroundColor: colors.blueTint }]}>
                  <Feather name={item.icon as any} size={15} color={colors.primary} />
                </View>
                <Text style={[styles.legalRowText, { color: colors.textPrimary }]}>{item.title}</Text>
                <Feather name="external-link" size={15} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </GlassCard>
        </Animated.View>

        {/* Executive Footer Banner */}
        <Animated.View entering={FadeInUp.delay(340).duration(450)} style={styles.footerWrap}>
          <LinearGradient
            colors={isDark ? [colors.blueTint, colors.orangeTint] : [colors.blueTint, colors.surface]}
            style={[styles.footerCard, { borderColor: colors.cardBorder }]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.footerIconCircle, { backgroundColor: colors.blueTint }]}>
              <MaterialCommunityIcons name="shield-check" size={26} color={colors.primary} />
            </View>
            <Text style={[styles.footerTitle, { color: colors.textPrimary }]}>FEEDX Polytechnic Community</Text>
            <Text style={[styles.footerText, { color: colors.textSecondary }]} allowFontScaling={true}>Empowering Every Polytechnic Student to Learn, Grow & Succeed.</Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.copyright, { color: colors.textMuted }]}>FEEDX Polytechnic Community • Built for Students, by Students 💙</Text>
          </LinearGradient>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#070A12' },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  navTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 16, color: '#FFF', letterSpacing: 0.3, flex: 1, textAlign: 'center' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16 },
  heroSection: { alignItems: 'center', marginTop: 12, marginBottom: 20 },
  logoBadgeWrap: { width: 92, height: 92, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16, position: 'relative' },
  logoGlowRing: { position: 'absolute', width: 104, height: 104, borderRadius: 52, backgroundColor: 'rgba(0, 85, 255, 0.2)', borderWidth: 1, borderColor: 'rgba(0, 85, 255, 0.3)' },
  logoImage: { width: 88, height: 88, borderRadius: 22, backgroundColor: 'transparent', borderWidth: 2, borderColor: 'rgba(0, 85, 255, 0.35)', overflow: 'hidden' },
  verifiedTag: { position: 'absolute', bottom: -4, right: -4, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 2 },
  appName: { fontFamily: FONT_FAMILY.display, fontSize: 20, color: '#FFF', letterSpacing: 0.5, textAlign: 'center' },
  appSubtitle: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 12.5, color: 'rgba(255,255,255,0.6)', marginTop: 4, textAlign: 'center', lineHeight: 18, paddingHorizontal: 12 },
  mottoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  mottoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0055FF' },
  mottoText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 11.5, color: 'rgba(255,255,255,0.85)', letterSpacing: 0.3 },
  metricsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', marginBottom: 20 },
  metricCard: { width: '48%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: RADIUS.tile, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', marginBottom: 4 },
  metricValue: { fontFamily: FONT_FAMILY.display, fontSize: 20, color: '#0055FF' },
  metricLabel: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 10.5, color: 'rgba(255,255,255,0.5)', marginTop: 3, textAlign: 'center' },
  sectionCard: { padding: 18, borderRadius: RADIUS.card, marginBottom: 24, gap: 12 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleIconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DCE9FF' },
  cardTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 16, color: '#FFF' },
  cardSubtitle: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 11.5, color: 'rgba(255,255,255,0.5)', marginTop: 1 },
  bodyParagraph: { fontFamily: FONT_FAMILY.body, fontSize: 13.5, color: 'rgba(255,255,255,0.8)', lineHeight: 21 },
  sectionGroup: { marginBottom: 24 },
  sectionHeader: { marginBottom: 12 },
  sectionTag: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 10, color: '#0055FF', letterSpacing: 1, marginBottom: 2 },
  sectionHeading: { fontFamily: FONT_FAMILY.heading, fontSize: 18, color: '#FFF' },
  sectionSubheading: { fontFamily: FONT_FAMILY.body, fontSize: 12.5, color: 'rgba(255,255,255,0.5)', marginTop: 4, lineHeight: 18 },
  mentorCard: {
    padding: 16,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  mentorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  mentorImageWrap: {
    position: 'relative',
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mentorImage: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 2,
    zIndex: 2,
    overflow: 'hidden',
    aspectRatio: 1,
    alignSelf: 'center',
  },
  mentorGlowRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 23,
    borderWidth: 1,
    zIndex: 1,
  },
  mentorDetails: {
    flex: 1,
    flexShrink: 1,
    gap: 2,
  },
  mentorBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF3FF',
    borderColor: '#DCE9FF',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginBottom: 4,
  },
  mentorBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  mentorName: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 15.5,
    color: '#FFF',
  },
  mentorTitle: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 15,
  },
  mentorState: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.45)',
  },
  mentorQuoteContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  mentorQuote: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.55)',
    fontStyle: 'italic',
    lineHeight: 17,
  },
  pillarsGrid: { gap: 12 },
  pillarCard: { padding: 16, borderRadius: RADIUS.card, gap: 10 },
  pillarTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pillarIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  pillarTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 15, color: '#FFF' },
  pillarTagline: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 11, marginTop: 1 },
  pillarDesc: { fontFamily: FONT_FAMILY.body, fontSize: 12.5, color: 'rgba(255,255,255,0.7)', lineHeight: 19 },
  channelList: { gap: 12 },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: RADIUS.card,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 12,
  },
  channelIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  channelMain: { flex: 1, flexShrink: 1, gap: 3 },
  channelHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' },
  channelTitle: { fontFamily: FONT_FAMILY.subheading, fontSize: 14, color: '#FFF', flexShrink: 1 },
  badgePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 9 },
  channelHandle: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 11, color: 'rgba(255,255,255,0.5)' },
  channelDesc: { fontFamily: FONT_FAMILY.body, fontSize: 11.5, color: 'rgba(255,255,255,0.7)', lineHeight: 17, marginTop: 2 },
  arrowBox: { width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.04)', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  legalIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalRowText: {
    flex: 1,
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 13.5,
  },
  footerWrap: { marginTop: 8 },
  footerCard: { padding: 20, borderRadius: RADIUS.card, alignItems: 'center', textAlign: 'center', gap: 8, borderWidth: 1, borderColor: 'rgba(0, 85, 255, 0.25)' },
  footerIconCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  footerTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 16, color: '#FFF', textAlign: 'center' },
  footerText: { fontFamily: FONT_FAMILY.body, fontSize: 12.5, color: 'rgba(255,255,255,0.65)', textAlign: 'center', lineHeight: 18, paddingHorizontal: 12 },
  divider: { height: 1, width: '80%', backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 8 },
  copyright: { fontFamily: FONT_FAMILY.bodyMedium, fontSize: 10.5, color: 'rgba(255,255,255,0.4)', textAlign: 'center' },
});

