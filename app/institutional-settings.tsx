import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, Switch, TouchableOpacity, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import ThemeToggle from '@/components/ui/ThemeToggle';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { LEGAL_URLS, openLegalUrl } from '@/components/legal/legalLinks';

export default function InstitutionalSettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [notifs, setNotifs] = useState(true);
  const [examAlerts, setExamAlerts] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [n, e] = await Promise.all([
          AsyncStorage.getItem('@feedx_pref_notifs'),
          AsyncStorage.getItem('@feedx_pref_exam_alerts'),
        ]);
        if (n !== null) setNotifs(n === 'true');
        if (e !== null) setExamAlerts(e === 'true');
      } catch {}
    })();
  }, []);

  const handleToggleNotifs = (val: boolean) => {
    setNotifs(val);
    AsyncStorage.setItem('@feedx_pref_notifs', String(val)).catch(() => {});
  };

  const handleToggleExamAlerts = (val: boolean) => {
    setExamAlerts(val);
    AsyncStorage.setItem('@feedx_pref_exam_alerts', String(val)).catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={[colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}
      
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity 
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]} 
          onPress={() => safeBack('/(tabs)/user_profile')}
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Institutional Settings</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 40, 60) },
          isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Appearance / Theme Toggle */}
        <Animated.View entering={FadeInDown.duration(400)} style={{ marginBottom: 20 }}>
          <ThemeToggle />
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(400).delay(60)} style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>PREFERENCES</Text>
          
          <View style={styles.settingItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: colors.textPrimary }]}>Academic Notifications</Text>
              <Text style={[styles.settingSub, { color: colors.textMuted }]}>Get alerts for academic schedules and timetable</Text>
            </View>
            <Switch value={notifs} onValueChange={handleToggleNotifs} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFFFFF" />
          </View>

          <View style={styles.settingItem}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: colors.textPrimary }]}>Examination Alerts</Text>
              <Text style={[styles.settingSub, { color: colors.textMuted }]}>Notifications for result publication</Text>
            </View>
            <Switch value={examAlerts} onValueChange={handleToggleExamAlerts} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFFFFF" />
          </View>

          <TouchableOpacity style={[styles.actionBtn, { borderTopColor: colors.border, backgroundColor: colors.orangeTint, borderRadius: RADIUS.tile, paddingHorizontal: 14, paddingBottom: 14 }]} onPress={() => FeedxAlert.alert('Switch College', 'Contact administration to migrate your account to a different institution.')}>
             <Feather name="repeat" size={18} color={colors.orangeDark} />
             <Text style={[styles.actionText, { color: colors.orangeDark }]}>Switch College Identity</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* ACCOUNT & PRIVACY SECTION */}
        <Animated.View entering={FadeInDown.duration(400).delay(100)} style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>ACCOUNT & PRIVACY</Text>
          
          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push('/profile-edit')} activeOpacity={0.7}>
            <Feather name="user" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Edit Personal Info</Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push('/change-password')} activeOpacity={0.7}>
            <Feather name="shield" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Security & Password</Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push('/report-bug')} activeOpacity={0.7}>
            <Feather name="alert-triangle" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Report a Bug</Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push({ pathname: '/terms-conditions', params: { viewOnly: 'true' } })} activeOpacity={0.7}>
            <Feather name="check-square" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Consent & Legal Status</Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => openLegalUrl(LEGAL_URLS.termsAndConditions)} activeOpacity={0.7}>
            <Feather name="file-text" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Terms & Conditions</Text>
            <Feather name="external-link" size={15} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)} activeOpacity={0.7}>
            <Feather name="lock" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Privacy Policy</Text>
            <Feather name="external-link" size={15} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => openLegalUrl(LEGAL_URLS.communityGuidelines)} activeOpacity={0.7}>
            <Feather name="users" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Community Guidelines</Text>
            <Feather name="external-link" size={15} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => openLegalUrl(LEGAL_URLS.childSafety)} activeOpacity={0.7}>
            <Feather name="shield" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>Child Safety Standards</Text>
            <Feather name="external-link" size={15} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push('/account-deletion' as any)} activeOpacity={0.7}>
            <Feather name="trash-2" size={17} color={colors.danger} />
            <Text style={[styles.actionRowText, { color: colors.danger }]}>Account & Data Deletion</Text>
            <Feather name="chevron-right" size={16} color={colors.danger} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionRow, { borderBottomColor: colors.border }]} onPress={() => router.push('/about-feedx')} activeOpacity={0.7}>
            <Feather name="info" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionRowText, { color: colors.textPrimary }]}>About FEEDX</Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionRow, { borderBottomWidth: 0, backgroundColor: colors.orangeTint, borderRadius: RADIUS.tile, paddingHorizontal: 14, marginTop: 8 }]} 
            onPress={() => {
              FeedxAlert.alert('Sign Out', 'Are you sure you want to log out of FEEDX?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Logout',
                  style: 'destructive',
                  onPress: async () => {
                    await signOut?.();
                    router.replace('/login');
                  },
                },
              ]);
            }} 
            activeOpacity={0.7}
          >
            <Feather name="log-out" size={17} color={colors.orangeDark} />
            <Text style={[styles.actionRowText, { color: colors.orangeDark }]}>Sign Out</Text>
            <Feather name="chevron-right" size={16} color={colors.orangeDark} />
          </TouchableOpacity>
        </Animated.View>

        <View style={[styles.infoCard, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
           <Feather name="info" size={18} color={colors.primary} />
           <Text style={[styles.infoText, { color: colors.textSecondary }]}>
             Institutional settings are managed in conjunction with your campus authority.
           </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { 
    paddingHorizontal: 16, 
    paddingBottom: 14, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  backBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 14, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 18 },
  scroll: { padding: 16, paddingBottom: 60 },
  section: { 
    borderRadius: RADIUS.card, 
    padding: 18, 
    borderWidth: 1,
  },
  sectionTitle: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 10.5, letterSpacing: 1.2, marginBottom: 16 },
  settingItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  settingLabel: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 14.5, marginBottom: 2 },
  settingSub: { fontFamily: FONT_FAMILY.body, fontSize: 11.5 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingTop: 14, borderTopWidth: 1 },
  actionText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 13.5 },
  infoCard: { flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: RADIUS.tile, borderWidth: 1, alignItems: 'center' },
  infoText: { flex: 1, fontFamily: FONT_FAMILY.bodyMedium, fontSize: 11.5, lineHeight: 17 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  actionRowText: {
    flex: 1,
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 14,
    marginLeft: 12,
  },
});
