import React, { useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import AnimatedBackground from '@/components/ui/AnimatedBackground';
import { useUser } from '@/context/UserContext';
import { joinFeatureWaitlist } from '@/services/supabaseService';
import { useTheme } from '@/context/ThemeContext';
import { storage } from '@/store/storage';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';

function ToolCard({ title, description, icon, color, route, action, index, isExternal }) {
  const router = useRouter();
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (action) {
      action();
    } else if (isExternal) {
      Linking.openURL(route);
    } else {
      router.push(route);
    }
  };

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).springify()} style={styles.toolCardWrapper}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handlePress}
        onPressIn={() => { scale.set(withSpring(0.96)); }}
        onPressOut={() => { scale.set(withSpring(1)); }}
      >
        <Animated.View style={[styles.toolCard, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }, animStyle]}>
          <View style={[styles.iconCircle, { backgroundColor: `${color}15` }]}>
             <MaterialCommunityIcons name={icon} size={28} color={color} />
          </View>
          <View style={styles.toolInfo}>
            <Text style={[styles.toolTitle, { color: colors.textPrimary }]}>{title}</Text>
            <Text style={[styles.toolDesc, { color: colors.textSecondary }]} numberOfLines={2}>{description}</Text>
          </View>
          <View style={styles.cardIndicator}>
             <Feather name={isExternal ? "external-link" : "chevron-right"} size={16} color={colors.textMuted} />
          </View>
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
}

function ComingSoonCard({ title, description, featureKey, index, userId }) {
  const { colors } = useTheme();
  const [notified, setNotified] = useState(false);

  React.useEffect(() => {
    const isNotified = storage.getBoolean(`waitlist_${featureKey}_${userId || 'anon'}`);
    if (isNotified) {
      const t = setTimeout(() => setNotified(true), 0);
      return () => clearTimeout(t);
    }
  }, [featureKey, userId]);

  const handleNotify = async () => {
    if (!userId) return FeedxAlert.alert('Sign in required', 'Please log in to get notified.');
    try {
      await joinFeatureWaitlist(userId, featureKey);
      storage.set(`waitlist_${featureKey}_${userId}`, true);
      setNotified(true);
      FeedxAlert.alert('Saved', 'We will notify you when this feature launches.');
    } catch {
      storage.set(`waitlist_${featureKey}_${userId}`, true);
      setNotified(true);
      FeedxAlert.alert('Saved', 'We will notify you when this feature launches.');
    }
  };

  return (
    <Animated.View entering={FadeInDown.delay(index * 80).springify()} style={[styles.comingCard, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}>
      <View style={[styles.comingBadge, { backgroundColor: colors.orangeTint }]}><Text style={[styles.comingBadgeText, { color: colors.orangeDark }]}>COMING SOON</Text></View>
      <Text style={[styles.comingTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.comingDesc, { color: colors.textSecondary }]}>{description}</Text>
      <TouchableOpacity style={[styles.notifyBtn, { backgroundColor: notified ? colors.orangeTint : colors.blueTint }]} onPress={handleNotify}>
        <Text style={[styles.notifyBtnText, { color: notified ? colors.orangeDark : colors.primary }]}>{notified ? '✓ Waitlist Joined' : 'Notify Me'}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function ToolsScreen() {
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isAdmin = isAdminRole(user);
  const isSuperAdmin = isSuperAdminRole(user);

  const studentUtilities = [
    { title: 'Career Roadmaps', description: 'What after Polytechnic? • 10 career directions by diploma branch', icon: 'map-marker-path', color: colors.primary, route: '/roadmap' },
    { title: 'FEEDX ID', description: 'Your Verified Digital Student Identity', icon: 'card-account-details-outline', color: colors.orange, route: '/tools/id-generator' },
    { title: 'Percentage Calculator', description: 'CGPA to Percentage (Percentage = CGPA × 9.5)', icon: 'percent-outline', color: colors.primary, route: '/tools/percentage' },
    { title: 'College Directory', description: 'Explore college directories, branches and campuses', icon: 'school-outline', color: colors.orange, route: '/colleges' },
    { title: 'Event Calendar', description: 'Institutional events & holidays list', icon: 'calendar-star', color: colors.primary, route: '/(tabs)/events' },
    { title: 'Resume Builder', description: 'Create professional ATS-ready resumes', icon: 'file-account-outline', color: colors.orange, route: 'https://www.overleaf.com/', isExternal: true },
  ];

  const adminTools = [
    { title: 'Daily Quiz Manager', description: 'Create, edit 10 MCQs, set coin rewards & publish Daily Quiz for students', icon: 'help-circle-outline', color: colors.orange, route: '/admin/quiz-manager' },
    { title: 'Command Deck', description: 'Real-time system monitoring', icon: 'monitor-dashboard', color: colors.primary, route: '/(tabs)/admin' },
    { title: 'Identity Console', description: 'User & enrollment management', icon: 'account-cog-outline', color: colors.primary, route: '/(tabs)/admin/students' },
    { title: 'Broadcast Hub', description: 'Mass communication engine', icon: 'broadcast', color: colors.orange, route: '/(tabs)/admin/notifications' },
    { title: 'Placement Cell', description: 'Career & corporate relations', icon: 'briefcase-check-outline', color: colors.primary, route: '/(tabs)/admin/opportunities' },
    { title: 'Asset Registry', description: 'Digital material management', icon: 'layers-triple-outline', color: colors.orange, route: '/(tabs)/admin/resources' },
    ...(isSuperAdmin ? [{ title: 'Security Matrix', description: 'Audit logs & access control', icon: 'shield-lock-outline', color: colors.primary, route: '/(tabs)/admin/security' }] : []),
    { title: 'Career Roadmaps', description: 'What after Polytechnic? • Telangana student edition', icon: 'compass-outline', color: colors.orange, route: '/roadmap' },
  ];

  const tools = isAdmin ? adminTools : studentUtilities;

  const comingSoon = [
    { title: 'Roadmap Generator', description: 'AI-powered career roadmap for your branch.', featureKey: 'roadmap_generator' },
    { title: 'AI Career Assistant', description: 'Personalized guidance for placements and skills.', featureKey: 'ai_career_assistant' },
    { title: 'AI Resume Builder', description: 'Build ATS-ready resumes with smart suggestions.', featureKey: 'ai_resume_builder' },
    { title: 'AI Study Planner', description: 'Plan your semester with intelligent scheduling.', featureKey: 'ai_study_planner' },
    { title: 'FX-Bot', description: 'Your FEEDX campus assistant chatbot.', featureKey: 'fx_bot' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <AnimatedBackground />}
      
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: safeTop, paddingBottom: Math.max(safeBottom + 96, 120) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(800).springify()} style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
           <View style={styles.headerTop}>
              <View>
                 <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>FEEDX <Text style={styles.brandPro}>UTILS</Text></Text>
                 <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>{isAdmin ? 'Management Suite' : 'Academic Utility Hub'}</Text>
              </View>
              <View style={[styles.headerIconBox, { backgroundColor: colors.inputBg }]}>
                 <MaterialCommunityIcons name={isAdmin ? "shield-star-outline" : "tools"} size={28} color={colors.textPrimary} />
              </View>
           </View>
        </Animated.View>

        <View style={styles.grid}>
           {tools.map((tool, index) => (
             <ToolCard key={tool.title} {...tool} index={index} />
           ))}
        </View>

        {!isAdmin && (
          <View style={styles.comingSection}>
            <Text style={[styles.comingSectionTitle, { color: colors.textPrimary }]}>Coming Soon</Text>
            {comingSoon.map((item, index) => (
              <ComingSoonCard key={item.featureKey} {...item} index={index} userId={user?.id} />
            ))}
          </View>
        )}

        <View style={styles.footer}>
           <Text style={[styles.footerText, { color: colors.textMuted }]}>UTILITY SUITE v2.0 • ENCRYPTED ACCESS</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  scroll: { paddingBottom: 120 },
  header: { paddingHorizontal: 24, marginBottom: 32 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandTitle: { fontSize: 28, fontFamily: FONT_FAMILY.display, color: '#FFF', letterSpacing: -1 },
  brandPro: { color: COLORS.primary, fontFamily: FONT_FAMILY.body },
  headerSubtitle: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold, color: 'rgba(255,255,255,0.4)', marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },
  headerIconBox: { width: 52, height: 52, borderRadius: RADIUS.md, backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  grid: { paddingHorizontal: 20 },
  toolCardWrapper: { marginBottom: 16 },
  toolCard: { height: 90, borderRadius: RADIUS.card, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 16 },
  iconCircle: { width: 52, height: 52, borderRadius: RADIUS.tile, alignItems: 'center', justifyContent: 'center' },
  toolInfo: { flex: 1 },
  toolTitle: { fontSize: 17, fontFamily: FONT_FAMILY.heading, color: '#FFF' },
  toolDesc: { fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium, color: 'rgba(255,255,255,0.4)', marginTop: 4 },
  cardIndicator: { paddingLeft: 8 },
  comingSection: { paddingHorizontal: 20, marginTop: 24 },
  comingSectionTitle: { fontSize: 12, fontFamily: FONT_FAMILY.bodyBold, color: 'rgba(255,255,255,0.35)', letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' },
  comingCard: { borderRadius: RADIUS.card, padding: 16, marginBottom: 12, backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  comingBadge: { alignSelf: 'flex-start', backgroundColor: '#FFF1E2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.full, marginBottom: 8 },
  comingBadgeText: { color: '#A94300', fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  comingTitle: { color: '#FFF', fontSize: 16, fontFamily: FONT_FAMILY.heading },
  comingDesc: { color: 'rgba(255,255,255,0.45)', fontSize: 13, fontFamily: FONT_FAMILY.body, marginTop: 4, lineHeight: 18 },
  notifyBtn: { marginTop: 12, alignSelf: 'flex-start', backgroundColor: '#EDF3FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.button },
  notifyBtnText: { color: COLORS.primary, fontFamily: FONT_FAMILY.bodyBold, fontSize: 13 },
  footer: { marginTop: 40, alignItems: 'center' },
  footerText: { fontSize: 9, color: 'rgba(255,255,255,0.2)', fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 2 }
});
