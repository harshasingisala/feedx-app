import React, { useEffect, useState, useRef } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Dimensions, Linking, Image, AppState, Modal } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SkeletonLoader } from '@/components/ui/Loaders';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import { shareOpportunity } from '@/utils/opportunityShare';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { toggleBookmark, isBookmarked, trackOpportunityApply, getUserAppliedOpportunityIds } from '@/services/supabaseService';
import { COLORS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import Animated, { FadeInDown } from 'react-native-reanimated';
import FeedbackModal from '@/components/ui/FeedbackModal';
import { useTheme } from '@/context/ThemeContext';
import { useResponsive } from '@/constants/responsive';
import { isSafeHttpUrl } from '@/utils/googleDrive';

export default function OpportunityDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, modalMaxWidth, isCompactPhone } = useResponsive();
  const [opportunity, setOpportunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookmarked, setBookmarked] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  const [companyExpanded, setCompanyExpanded] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const scrollViewRef = useRef(null);

  const scrollToTop = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: 0, animated: true });
    }
    setTimeout(() => setIsNavigating(false), 500);
  };

  const scrollToBottom = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    if (!companyExpanded) setCompanyExpanded(true);
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollToEnd({ animated: true });
    }
    setTimeout(() => setIsNavigating(false), 500);
  };

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('opportunities')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      setOpportunity(data);

      if (user?.id) {
        const isBmk = await isBookmarked(user.id, 'opportunity', data.id);
        setBookmarked(isBmk);

        const applied = await getUserAppliedOpportunityIds(user.id);
        setHasApplied(applied.map(String).includes(String(data.id)));
      }
    } catch (e) {
      console.warn('Error fetching opportunity detail:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!id) {
        setLoading(false);
        return;
      }
      fetchDetails();
    }, 0);
    return () => clearTimeout(timer);
  }, [id, user?.id]);

  const handleBookmark = async () => {
    if (!user?.id || !opportunity) return;
    const result = await toggleBookmark(user.id, 'opportunity', opportunity.id);
    setBookmarked(result.bookmarked);
  };

  const handleShare = async () => {
    await shareOpportunity(opportunity);
  };

  const [showPostApplyModal, setShowPostApplyModal] = useState(false);
  const [awaitingReturn, setAwaitingReturn] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && awaitingReturn) {
        setAwaitingReturn(false);
        setShowPostApplyModal(true);
      }
    });
    return () => subscription.remove();
  }, [awaitingReturn]);

  const handleApply = async () => {
    if (!opportunity) return;
    const link = opportunity.apply_link || opportunity.apply_url || opportunity.link;
    if (link && isSafeHttpUrl(link)) {
      setAwaitingReturn(true);
      Linking.openURL(String(link).trim()).catch(() => {
        FeedxAlert.alert('Apply', 'Unable to open the application link.');
      });
    } else {
      FeedxAlert.alert('Apply', 'Application link not available yet.');
    }
  };

  const handleConfirmApplied = async () => {
    setShowPostApplyModal(false);
    if (!user?.id || !opportunity) return;
    try {
      await trackOpportunityApply(user.id, opportunity.id, {
        applied_status: 'applied',
        applied_date: new Date().toISOString(),
        application_completed: true,
      });
      setHasApplied(true);
      setShowSuccessModal(true);
    } catch (e) {
      FeedxAlert.alert('Sync Failed', e?.message || 'Could not record application right now.');
    }
  };

  const handleNotYetApplied = () => {
    setShowPostApplyModal(false);
  };


  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 24, paddingTop: 60 }}>
        <SkeletonLoader height={180} borderRadius={24} style={{ marginBottom: 24 }} />
        <SkeletonLoader width="70%" height={24} borderRadius={6} style={{ marginBottom: 16 }} />
        <SkeletonLoader width="50%" height={16} borderRadius={4} style={{ marginBottom: 32 }} />
        <SkeletonLoader height={80} borderRadius={16} style={{ marginBottom: 16 }} />
        <SkeletonLoader height={120} borderRadius={16} />
      </View>
    );
  }

  if (!opportunity) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>Details not found</Text>
        <TouchableOpacity style={styles.backBtnFallback} onPress={() => safeBack('/(tabs)')}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const parseList = (text) => {
    if (!text) return [];
    return text.split('\n').filter(t => t.trim().length > 0);
  };

  const skills = Array.isArray(opportunity.skills)
    ? opportunity.skills.map((s) => String(s).trim()).filter(Boolean)
    : opportunity.skills
      ? String(opportunity.skills).split(',').map(s => s.trim()).filter(Boolean)
      : ['Communication', 'Management'];
  const qualificationsList = parseList(opportunity.qualifications || 'No specific qualifications listed.');
  const rolesList = parseList(opportunity.responsibilities || 'No specific responsibilities listed.');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            backgroundColor: colors.background,
            paddingTop: safeTop,
            paddingHorizontal: horizontalPadding,
          },
          isTabletOrLarger && { maxWidth: 860, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity onPress={() => safeBack('/(tabs)')} style={[styles.iconBtn, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Feather name="chevron-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{opportunity.title || 'Opportunity Details'}</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>Job Description</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 100, 120) },
          isTabletOrLarger && { maxWidth: 860, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(100).springify()}>
          {/* Company Banner */}
          <TouchableOpacity
            style={[styles.companyBanner, { backgroundColor: isDark ? '#24252B' : colors.card, borderColor: colors.border, borderWidth: 1 }]}
            activeOpacity={0.8}
            onPress={() => setCompanyExpanded(!companyExpanded)}
          >
            <View style={styles.companyLogoBox}>
              {opportunity.company_logo && !logoError ? (
                <Image
                  source={{ uri: opportunity.company_logo }}
                  style={styles.companyLogoImg}
                  onError={() => setLogoError(true)}
                />
              ) : (
                <Text style={styles.companyLogoText}>{opportunity.company?.charAt(0) || 'C'}</Text>
              )}
            </View>
            <View style={styles.companyBannerInfo}>
              <Text style={[styles.companyName, { color: colors.textPrimary }]}>{opportunity.company}</Text>
              <Text style={[styles.companyLocation, { color: colors.textMuted }]}>{opportunity.location || 'Remote'}</Text>
            </View>
            <Feather name={companyExpanded ? "chevron-up" : "chevron-down"} size={20} color={colors.textPrimary} />
          </TouchableOpacity>

          {/* Badges */}
          <View style={styles.badgesRow}>
            <View style={[styles.badge, { backgroundColor: isDark ? '#24252B' : colors.card, borderColor: colors.border, borderWidth: 1 }]}><Text style={[styles.badgeText, { color: colors.textPrimary }]}>{opportunity.type || 'Full time'}</Text></View>
            <View style={[styles.badge, { backgroundColor: isDark ? '#24252B' : colors.card, borderColor: colors.border, borderWidth: 1 }]}><Text style={[styles.badgeText, { color: colors.textPrimary }]}>{opportunity.location ? 'Onsite' : 'Remote'}</Text></View>
            {opportunity.duration && <View style={[styles.badge, { backgroundColor: isDark ? '#24252B' : colors.card, borderColor: colors.border, borderWidth: 1 }]}><Text style={[styles.badgeText, { color: colors.textPrimary }]}>{opportunity.duration}</Text></View>}
          </View>

          {/* Expandable Details Section */}
          {companyExpanded && (
            <Animated.View entering={FadeInDown.duration(300)}>
              {opportunity.description ? (
                <>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Company Overview & Description</Text>
                  <Text style={[styles.listText, { color: colors.textSecondary, marginBottom: 20 }]}>{opportunity.description}</Text>
                </>
              ) : null}

              {/* Skills Required */}
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Skills Required</Text>
              <View style={styles.skillsRow}>
                {skills.map((skill, index) => (
                  <View key={index} style={[styles.skillBadge, { backgroundColor: isDark ? '#24252B' : colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.skillText, { color: colors.textPrimary }]}>{skill}</Text>
                  </View>
                ))}
              </View>

              {/* Qualifications */}
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Qualifications</Text>
              <View style={styles.listContainer}>
                {qualificationsList.map((item, index) => (
                  <View key={index} style={styles.listItem}>
                    <View style={[styles.bullet, { backgroundColor: colors.textPrimary }]} />
                    <Text style={[styles.listText, { color: colors.textSecondary }]}>{item.replace(/^- /, '')}</Text>
                  </View>
                ))}
              </View>

              {/* Roles and Responsibilities */}
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Roles and Responsibilities</Text>
              <View style={styles.listContainer}>
                {rolesList.map((item, index) => (
                  <View key={index} style={styles.listItem}>
                    <View style={[styles.bullet, { backgroundColor: colors.textPrimary }]} />
                    <Text style={[styles.listText, { color: colors.textSecondary }]}>{item.replace(/^- /, '')}</Text>
                  </View>
                ))}
              </View>
            </Animated.View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Fixed Bottom Bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(safeBottom + 12, 24),
          },
          isCompactPhone && { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
        ]}
      >
        <View style={styles.salaryContainer}>
          <Text style={[styles.salaryAmount, { color: colors.textPrimary }]}>
            {opportunity.stipend ? (opportunity.stipend.includes('₹') ? opportunity.stipend : `₹ ${opportunity.stipend}`) : 'Competitive'}
          </Text>
          <Text style={[styles.salarySub, { color: colors.textMuted }]}>Per Year</Text>
        </View>
        <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, isCompactPhone && { justifyContent: 'space-between' }]}>
          {!hasApplied && (
            <TouchableOpacity
              style={[styles.markAppliedBtn, { borderColor: colors.primary, backgroundColor: colors.blueTint }]}
              activeOpacity={0.8}
              onPress={() => setShowPostApplyModal(true)}
            >
              <Feather name="check-circle" size={15} color={colors.primary} />
              <Text style={[styles.markAppliedBtnText, { color: colors.primary }]}>Mark Applied</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.applyBtn, hasApplied && styles.applyBtnDisabled]}
            activeOpacity={0.8}
            onPress={handleApply}
            disabled={hasApplied}
          >
            <Text style={styles.applyBtnText}>{hasApplied ? 'Applied' : 'Apply'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Post Apply Confirmation Modal */}
      <Modal visible={showPostApplyModal} transparent animationType="fade">

        <View style={modalStyles.overlay}>
          <View style={[modalStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[modalStyles.iconCircle, { backgroundColor: colors.blueTint }]}>
              <Feather name="help-circle" size={44} color={colors.primary} />
            </View>
            <Text style={[modalStyles.title, { color: colors.textPrimary }]}>Did you complete your application?</Text>
            <Text style={[modalStyles.message, { color: colors.textSecondary }]}>We hope your application process went smoothly.</Text>

            <View style={modalStyles.btnRow}>
              <TouchableOpacity style={[modalStyles.btn, { backgroundColor: colors.primary }]} onPress={handleConfirmApplied}>
                <Text style={modalStyles.yesBtnText}>✅ Yes, I Applied</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[modalStyles.btn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]} onPress={handleNotYetApplied}>
                <Text style={[modalStyles.noBtnText, { color: colors.textSecondary }]}>⏳ Not Yet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Success Notification Modal */}
      <FeedbackModal
        visible={showSuccessModal}
        type="success"
        title="Application Confirmed"
        message="Your application status has been recorded successfully. Keep building your career!"
        confirmText="Awesome"
        onConfirm={() => setShowSuccessModal(false)}
      />
    </View>
  );
}

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(16,22,38,0.8)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 400, maxHeight: '88%', backgroundColor: '#FFFFFF', borderRadius: RADIUS.hero, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#E2E5EB' },
  iconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#EDF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontFamily: FONT_FAMILY.display, color: '#111111', textAlign: 'center', marginBottom: 8 },
  message: { fontSize: 13, fontFamily: FONT_FAMILY.body, color: '#525866', textAlign: 'center', lineHeight: 18, marginBottom: 20 },
  btnRow: { gap: 10, width: '100%' },
  btn: { minHeight: 48, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  yesBtn: { backgroundColor: '#0055FF' },
  yesBtnText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 14 },
  noBtn: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  noBtnText: { color: '#525866', fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 14 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1A1A1D' },
  loadingContainer: { flex: 1, backgroundColor: '#1A1A1D', justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#FFF', fontSize: 16, marginBottom: 16 },
  backBtnFallback: { padding: 12, backgroundColor: '#24252B', borderRadius: 8 },
  backBtnText: { color: '#FFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 16,
    backgroundColor: '#1A1A1D',
  },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  headerTitleContainer: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFF' },
  headerSubtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120, paddingTop: 10 },
  companyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#24252B',
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  companyLogoBox: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  companyLogoImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  companyLogoText: { fontSize: 18, fontWeight: '900', color: '#1A1A1D' },
  companyBannerInfo: { flex: 1, marginLeft: 12 },
  companyName: { fontSize: 15, fontWeight: '700', color: '#FFF' },
  companyLocation: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginBottom: 24 },
  badge: { backgroundColor: '#24252B', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  badgeText: { color: '#FFF', fontSize: 13, fontWeight: '500' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#FFF', marginBottom: 12, marginTop: 8 },
  skillsRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginBottom: 24 },
  skillBadge: { backgroundColor: '#24252B', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  skillText: { color: '#FFF', fontSize: 13, fontWeight: '500' },
  listContainer: { marginBottom: 24 },
  listItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, paddingRight: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF', marginTop: 8, marginRight: 10 },
  listText: { fontSize: 14, color: 'rgba(255,255,255,0.85)', lineHeight: 22, flex: 1 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#1A1A1D',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)'
  },
  salaryContainer: { flex: 1 },
  salaryAmount: { fontSize: 18, fontWeight: '800', color: '#FFF' },
  salarySub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  applyBtn: { backgroundColor: COLORS.primary, minHeight: 48, paddingHorizontal: 24, paddingVertical: 12, borderRadius: RADIUS.button, justifyContent: 'center', alignItems: 'center' },
  applyBtnDisabled: { backgroundColor: '#6B7280' },
  applyBtnText: { color: '#FFF', fontSize: 15, fontFamily: FONT_FAMILY.bodyBold },
  markAppliedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: '#0055FF',
    backgroundColor: '#EDF3FF',
  },
  markAppliedBtnText: { color: '#0055FF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold },
});

