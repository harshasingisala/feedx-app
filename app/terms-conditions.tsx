import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { storage } from '@/store/storage';
import { safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';

export default function TermsConditionsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ viewOnly?: string }>();
  const { colors, isDark } = useTheme();
  const { user } = useUser();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [accepted, setAccepted] = useState(false);

  const isViewOnly = params.viewOnly === 'true';

  useEffect(() => {
    const isAlreadyAccepted = storage.getString('terms_accepted_v1') === 'true';
    if (isAlreadyAccepted) {
      setAccepted(true);
    }
  }, []);

  const handleToggle = () => {
    try {
      Haptics.selectionAsync().catch(() => {});
    } catch (_) {}
    setAccepted((prev) => !prev);
  };

  const handleAcceptAndContinue = () => {
    if (!accepted) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch (_) {}
    storage.set('terms_accepted_v1', 'true');
    if (user?.id) {
      if (isSuperAdminRole(user)) safeBack('/super-admin');
      else if (isAdminRole(user)) safeBack('/(tabs)/admin');
      else safeBack('/(tabs)');
      return;
    }
    router.replace('/login');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      {isDark && (
        <LinearGradient
          colors={[colors.background, colors.surface, colors.background]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Top Header Bar with Back / Close Button */}
      <View
        style={[
          styles.topNav,
          {
            paddingTop: safeTop,
            paddingHorizontal: horizontalPadding,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity 
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]} 
          onPress={() => safeBack(user?.id ? '/(tabs)' : '/welcome')}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.topNavTitle, { color: colors.textPrimary, fontFamily: FONT_FAMILY.heading }]} numberOfLines={1}>Terms & Conditions</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(safeBottom + 24, 32),
          },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Badge & Title */}
        <Animated.View entering={FadeInDown.delay(50).duration(400)} style={styles.header}>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
              <MaterialCommunityIcons name="shield-check" size={14} color={colors.primary} />
              <Text style={[styles.badgeText, { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>OFFICIAL INSTITUTIONAL PORTAL</Text>
            </View>
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Terms & Conditions</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted, fontFamily: FONT_FAMILY.body }]}>
            Official academic usage terms, data privacy guidelines, and conduct policies for the FEEDX Student Platform.
          </Text>
        </Animated.View>

        {/* Document Sections Card */}
        <Animated.View entering={FadeInDown.delay(100).duration(450)}>
          <View style={[styles.docCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Section 1 */}
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueTint }]}>
                <Feather name="shield" size={16} color={colors.primary} />
              </View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>1. Authorized Access & Identity</Text>
            </View>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              FEEDX is an official polytechnic student identity and career readiness platform. Access is granted to verified diploma students, faculty members, and institutional administrators with valid credentials. Unauthorized access or student identity impersonation is strictly prohibited.
            </Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Section 2 */}
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBox, { backgroundColor: colors.orangeTint }]}>
                <Feather name="lock" size={16} color={colors.orange} />
              </View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>2. Data Privacy & Encrypted Records</Text>
            </View>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              Your academic profile, career roadmap progress, digital ID credentials, and support logs are securely encrypted. Student data is utilized strictly for academic tracking, skill development, and career opportunities.
            </Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Section 3 */}
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueTint }]}>
                <Feather name="award" size={16} color={colors.primary} />
              </View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>3. Academic Integrity & Conduct</Text>
            </View>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              Students must maintain academic honesty across daily quizzes, technical challenges, and community discussions. Misrepresentation or submitting unauthorized content may result in loss of reward certificates and account review.
            </Text>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Section 4 */}
            <View style={styles.sectionHeader}>
              <View style={[styles.iconBox, { backgroundColor: colors.orangeTint }]}>
                <Feather name="bell" size={16} color={colors.orange} />
              </View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>4. System Alerts & Notifications</Text>
            </View>
            <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
              By accessing FEEDX, you receive essential collegiate notices, examination timetables, internship announcements, and campus updates related to your polytechnic curriculum.
            </Text>
          </View>
        </Animated.View>

        {/* Informational Footer when viewing from login / settings */}
        {isViewOnly ? (
          <Animated.View entering={FadeInDown.delay(150).duration(450)}>
            <View style={[styles.footerInfoBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
              <Feather name="info" size={16} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={[styles.footerInfoText, { color: colors.textMuted }]}>
                These terms apply automatically to all authenticated FEEDX users. If you have questions, please reach out to your campus coordinator.
              </Text>
            </View>
          </Animated.View>
        ) : (
          <>
            {/* Checkbox Section for First-Time App Terms Agreement */}
            <Animated.View entering={FadeInDown.delay(150).duration(450)}>
              <TouchableOpacity 
                style={[
                  styles.checkboxContainer, 
                  { 
                    backgroundColor: colors.card, 
                    borderColor: accepted ? colors.primary : colors.border 
                  }
                ]}
                onPress={handleToggle}
                activeOpacity={0.8}
              >
                <View style={[styles.customCheckbox, { borderColor: colors.primary }, accepted && { backgroundColor: colors.primary }]}>
                  {accepted && <Feather name="check" size={16} color="#FFFFFF" />}
                </View>
                <Text style={[styles.checkboxLabel, { color: colors.textPrimary }]}>
                  I have read, understood, and agree to the <Text style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }}>Terms & Conditions</Text> and <Text style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }}>Privacy Policy</Text>.
                </Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Accept & Continue Button */}
            <Animated.View entering={FadeInDown.delay(200).duration(450)}>
              <TouchableOpacity
                style={[styles.acceptBtn, !accepted && styles.acceptBtnDisabled]}
                onPress={handleAcceptAndContinue}
                disabled={!accepted}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={accepted ? ['#2563EB', '#1D4ED8'] : ['#64748B', '#475569']}
                  style={styles.btnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={styles.acceptBtnText}>Accept & Continue</Text>
                  <Feather name="arrow-right" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </>
        )}

        <Text style={[styles.footerNote, { color: colors.textMuted }]}>
          FEEDX Polytechnic Academic Engine • Telangana State
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  topNavTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    color: '#2563EB',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginLeft: 6,
  },
  title: {
    fontSize: 24,
    fontFamily: FONT_FAMILY.display,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 19,
  },
  docCard: {
    padding: 18,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: '#101626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.heading,
    flex: 1,
  },
  paragraph: {
    fontSize: 12.5,
    lineHeight: 19,
    paddingLeft: 42,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  footerInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0F5FF',
    padding: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: '#DCE9FF',
    marginBottom: 16,
  },
  footerInfoText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
    marginTop: 8,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.tile,
    borderWidth: 1.5,
    marginBottom: 16,
    gap: 12,
  },
  customCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#0B63F6',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  customCheckboxChecked: {
    backgroundColor: '#0B63F6',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  acceptBtn: {
    height: 52,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#0B63F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  acceptBtnDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
    elevation: 0,
  },
  btnGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.3,
  },
});
