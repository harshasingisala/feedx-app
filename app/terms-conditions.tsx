import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';
import { storage } from '@/store/storage';
import { safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';
import { COLORS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import {
  LEGAL_CONSENT_STORAGE_KEY,
  LEGACY_TERMS_STORAGE_KEY,
  LEGAL_URLS,
  LEGAL_VERSION,
  LegalConsentRecord,
  openLegalUrl,
} from '@/components/legal/legalLinks';

function loadInitialConsent(): Partial<LegalConsentRecord> | null {
  try {
    const raw = storage.getString(LEGAL_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LegalConsentRecord>;
    return parsed.version === LEGAL_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

export default function TermsConditionsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ viewOnly?: string }>();
  const { colors, isDark } = useTheme();
  const { user } = useUser();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [initialConsent] = useState<Partial<LegalConsentRecord> | null>(() => loadInitialConsent());
  const [termsAccepted, setTermsAccepted] = useState(() => Boolean(initialConsent?.termsAccepted));
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(() => Boolean(initialConsent?.privacyAcknowledged));
  const [optionalAnalytics, setOptionalAnalytics] = useState(() => Boolean(initialConsent?.optionalAnalytics));
  const [optionalCareerUpdates, setOptionalCareerUpdates] = useState(() => Boolean(initialConsent?.optionalCareerUpdates));
  const [submitting, setSubmitting] = useState(false);
  const [savedTimestamp, setSavedTimestamp] = useState<string | null>(() => initialConsent?.acceptedAt || null);

  const isViewOnly = params.viewOnly === 'true';
  const canContinue = termsAccepted && privacyAcknowledged && !submitting;

  const triggerSelectionHaptic = () => {
    try {
      Haptics.selectionAsync().catch(() => {});
    } catch (_) {}
  };

  const handleAcceptAndContinue = async () => {
    if (!canContinue) return;
    setSubmitting(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch (_) {}

    const record: LegalConsentRecord = {
      version: LEGAL_VERSION,
      acceptedAt: new Date().toISOString(),
      termsAccepted: true,
      privacyAcknowledged: true,
      optionalAnalytics,
      optionalCareerUpdates,
    };

    try {
      storage.set(LEGAL_CONSENT_STORAGE_KEY, JSON.stringify(record));
      storage.set(LEGACY_TERMS_STORAGE_KEY, 'true');
      setSavedTimestamp(record.acceptedAt);
    } catch (_) {}

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user?.id || user?.id) {
        const docs = [
          { docType: 'terms_of_service', consentType: 'required', accepted: true },
          { docType: 'privacy_notice', consentType: 'required', accepted: true },
          { docType: 'community_guidelines', consentType: 'required', accepted: true },
          { docType: 'optional_analytics', consentType: 'optional', accepted: optionalAnalytics },
          { docType: 'optional_notifications', consentType: 'optional', accepted: optionalCareerUpdates },
        ];
        await Promise.all(
          docs.map((d) =>
            supabase.rpc('record_legal_acceptance', {
              p_document_type: d.docType,
              p_document_version: LEGAL_VERSION,
              p_consent_type: d.consentType,
              p_accepted: d.accepted,
            })
          )
        );
      }
    } catch (rpcErr) {
      console.warn('[LegalConsent] Remote record_legal_acceptance notice:', rpcErr);
    } finally {
      setSubmitting(false);
    }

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
              <Text style={[styles.badgeText, { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                LEGAL & PRIVACY • {LEGAL_VERSION}
              </Text>
            </View>
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Terms & Privacy Consent</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted, fontFamily: FONT_FAMILY.body }]}>
            Review FEEDX institutional terms, community conduct standards, and how your data is handled before continuing.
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

        {/* Official Public Legal Documents */}
        <Animated.View entering={FadeInDown.delay(130).duration(450)}>
          <View style={[styles.docCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.groupEyebrow, { color: colors.textMuted }]}>OFFICIAL PUBLIC DOCUMENTS</Text>
            <View style={styles.publicLinksGrid}>
              <TouchableOpacity
                style={[styles.publicLinkChip, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                onPress={() => openLegalUrl(LEGAL_URLS.termsAndConditions)}
                activeOpacity={0.75}
              >
                <Feather name="file-text" size={14} color={colors.primary} />
                <Text style={[styles.publicLinkText, { color: colors.primary }]}>Terms & Conditions</Text>
                <Feather name="external-link" size={12} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.publicLinkChip, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
                activeOpacity={0.75}
              >
                <Feather name="lock" size={14} color={colors.primary} />
                <Text style={[styles.publicLinkText, { color: colors.primary }]}>Privacy Policy</Text>
                <Feather name="external-link" size={12} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.publicLinkChip, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}
                onPress={() => openLegalUrl(LEGAL_URLS.communityGuidelines)}
                activeOpacity={0.75}
              >
                <Feather name="users" size={14} color={colors.orangeDark} />
                <Text style={[styles.publicLinkText, { color: colors.orangeDark }]}>Community Guidelines</Text>
                <Feather name="external-link" size={12} color={colors.orangeDark} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.publicLinkChip, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}
                onPress={() => openLegalUrl(LEGAL_URLS.childSafety)}
                activeOpacity={0.75}
              >
                <Feather name="shield" size={14} color={colors.orangeDark} />
                <Text style={[styles.publicLinkText, { color: colors.orangeDark }]}>Child Safety</Text>
                <Feather name="external-link" size={12} color={colors.orangeDark} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        {/* Explicit Versioned Consent & Optional Toggles */}
        {isViewOnly ? (
          <Animated.View entering={FadeInDown.delay(150).duration(450)}>
            <View style={[styles.footerInfoBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
              <Feather name="info" size={16} color={colors.primary} style={{ marginRight: 8, marginTop: 2 }} />
              <Text style={[styles.footerInfoText, { color: colors.textSecondary }]}>
                Version {LEGAL_VERSION}
                {savedTimestamp ? ` • Accepted on ${new Date(savedTimestamp).toLocaleDateString()}` : ''}. You can review our full Privacy Policy, Community Guidelines, and Child Safety standards using the links above.
              </Text>
            </View>
          </Animated.View>
        ) : (
          <>
            {/* (a) Mandatory Terms & Community Guidelines Contractual Acceptance */}
            <Animated.View entering={FadeInDown.delay(150).duration(450)}>
              <TouchableOpacity
                style={[
                  styles.checkboxContainer,
                  {
                    backgroundColor: colors.card,
                    borderColor: termsAccepted ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setTermsAccepted((prev) => !prev);
                }}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: termsAccepted }}
              >
                <View style={[styles.customCheckbox, { borderColor: colors.primary }, termsAccepted && { backgroundColor: colors.primary }]}>
                  {termsAccepted && <Feather name="check" size={16} color="#FFFFFF" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.consentBadge, { color: colors.primary }]}>REQUIRED • CONTRACTUAL ACCEPTANCE</Text>
                  <Text style={[styles.checkboxLabel, { color: colors.textPrimary }]}>
                    I agree to the{' '}
                    <Text
                      style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold, textDecorationLine: 'underline' }}
                      onPress={() => openLegalUrl(LEGAL_URLS.termsAndConditions)}
                    >
                      Terms & Conditions
                    </Text>{' '}
                    and{' '}
                    <Text
                      style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold, textDecorationLine: 'underline' }}
                      onPress={() => openLegalUrl(LEGAL_URLS.communityGuidelines)}
                    >
                      Community Guidelines
                    </Text>{' '}
                    ({LEGAL_VERSION}).
                  </Text>
                </View>
              </TouchableOpacity>
            </Animated.View>

            {/* (b) Mandatory Privacy Policy Acknowledgment */}
            <Animated.View entering={FadeInDown.delay(175).duration(450)}>
              <TouchableOpacity
                style={[
                  styles.checkboxContainer,
                  {
                    backgroundColor: colors.card,
                    borderColor: privacyAcknowledged ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setPrivacyAcknowledged((prev) => !prev);
                }}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: privacyAcknowledged }}
              >
                <View style={[styles.customCheckbox, { borderColor: colors.primary }, privacyAcknowledged && { backgroundColor: colors.primary }]}>
                  {privacyAcknowledged && <Feather name="check" size={16} color="#FFFFFF" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.consentBadge, { color: colors.primary }]}>REQUIRED • PRIVACY ACKNOWLEDGMENT</Text>
                  <Text style={[styles.checkboxLabel, { color: colors.textPrimary }]}>
                    I acknowledge that I have read the{' '}
                    <Text
                      style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold, textDecorationLine: 'underline' }}
                      onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
                    >
                      Privacy Policy
                    </Text>{' '}
                    and{' '}
                    <Text
                      style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold, textDecorationLine: 'underline' }}
                      onPress={() => openLegalUrl(LEGAL_URLS.childSafety)}
                    >
                      Child Safety Standards
                    </Text>.
                  </Text>
                </View>
              </TouchableOpacity>
            </Animated.View>

            {/* (c) Optional Processing Consent Toggles (never pre-ticked) */}
            <Animated.View entering={FadeInDown.delay(200).duration(450)}>
              <View style={[styles.docCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.groupEyebrow, { color: colors.textMuted }]}>OPTIONAL PREFERENCES (OFF BY DEFAULT)</Text>

                <View style={styles.optionalRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[styles.optionalTitle, { color: colors.textPrimary }]}>Product Analytics & Diagnostics</Text>
                    <Text style={[styles.optionalSub, { color: colors.textMuted }]}>
                      Allow anonymized usage insights to improve app reliability and learning tools.
                    </Text>
                  </View>
                  <Switch
                    value={optionalAnalytics}
                    onValueChange={(val) => {
                      triggerSelectionHaptic();
                      setOptionalAnalytics(val);
                    }}
                    trackColor={{ false: colors.borderStrong, true: colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 12 }]} />

                <View style={styles.optionalRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={[styles.optionalTitle, { color: colors.textPrimary }]}>Career & Internship Updates</Text>
                    <Text style={[styles.optionalSub, { color: colors.textMuted }]}>
                      Receive optional updates about polytechnic drives, hackathons, and skill workshops.
                    </Text>
                  </View>
                  <Switch
                    value={optionalCareerUpdates}
                    onValueChange={(val) => {
                      triggerSelectionHaptic();
                      setOptionalCareerUpdates(val);
                    }}
                    trackColor={{ false: colors.borderStrong, true: colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            </Animated.View>

            {/* Accept & Continue Button */}
            <Animated.View entering={FadeInDown.delay(225).duration(450)}>
              <TouchableOpacity
                style={[styles.acceptBtn, !canContinue && styles.acceptBtnDisabled]}
                onPress={handleAcceptAndContinue}
                disabled={!canContinue}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Accept and Continue"
              >
                <LinearGradient
                  colors={canContinue ? COLORS.gradientPrimary : ['#64748B', '#475569']}
                  style={styles.btnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Text style={styles.acceptBtnText}>Accept & Continue</Text>
                      <Feather name="arrow-right" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                    </>
                  )}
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
    color: '#0055FF',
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
    shadowColor: '#111111',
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
    backgroundColor: '#EDF3FF',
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
    borderColor: '#0055FF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  customCheckboxChecked: {
    backgroundColor: '#0055FF',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  groupEyebrow: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 1,
    marginBottom: 12,
  },
  publicLinksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  publicLinkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  publicLinkText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  consentBadge: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  optionalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionalTitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
    marginBottom: 2,
  },
  optionalSub: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 16,
  },
  acceptBtn: {
    height: 50,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#0055FF',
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
