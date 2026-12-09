import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import {
  StyleSheet,
  Text,
  View,
  Platform,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function SuperAdminSettings() {
  const { user, booting, isSuperAdmin, signOut, globalSettings, refreshSettings } = useUser();
  const { colors } = useTheme();
  const router = useRouter();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();

  useEffect(() => {
    if (booting) return;
    if (!user || !user.id || user.is_active === false || !isSuperAdmin) {
      router.replace(!user?.id || user?.is_active === false ? '/login' : '/(tabs)');
    }
  }, [booting, user, isSuperAdmin, router]);

  // Local state for settings object
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Text Inputs State
  const [mTitle, setMTitle] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mEta, setMEta] = useState('');
  const [appVersion, setAppVersion] = useState('');
  const [bannerText, setBannerText] = useState('');

  useEffect(() => {
    if (globalSettings) {
      const timer = setTimeout(() => {
        setSettings(globalSettings);
        setMTitle(globalSettings.maintenance_title || 'System Maintenance');
        setMDesc(globalSettings.maintenance_description || 'Database optimize upgrade in progress.');
        setMEta(globalSettings.maintenance_expected_time || '2 Hours');
        setAppVersion(globalSettings.app_version || '1.0.0');
        setBannerText(globalSettings.announcement_banner?.text || '');
        setLoading(false);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [globalSettings]);

  const handleToggle = async (key: string) => {
    const currentValue = !!settings[key];
    const newValue = !currentValue;

    // Optimistic Update
    setSettings(prev => ({ ...prev, [key]: newValue }));

    try {
      const { error } = await supabase
        .from('settings')
        .upsert({ key, value: newValue });

      if (error) throw error;
      await refreshSettings();
    } catch (e: any) {
      // Revert
      setSettings(prev => ({ ...prev, [key]: currentValue }));
      FeedxAlert.alert('Update Failed', e.message);
    }
  };

  const handleSaveTextValue = async (key: string, rawValue: any) => {
    setSavingKey(key);
    try {
      const { error } = await supabase
        .from('settings')
        .upsert({ key, value: rawValue });

      if (error) throw error;
      await refreshSettings();
      FeedxAlert.alert('Saved', `${key.replace('_', ' ').toUpperCase()} updated successfully.`);
    } catch (e: any) {
      FeedxAlert.alert('Failed to save', e.message);
    } finally {
      setSavingKey(null);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  if (booting || !user || !user.id || user.is_active === false || !isSuperAdmin) {
    return null;
  }

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => safeBack('/super-admin')}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Global Governance</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 48, 120) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >

        {/* Maintenance Config */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Maintenance Control</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.settingRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueTint }]}>
                <Feather name="shield" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>Maintenance Blocker</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Suspend student access to the client applications.</Text>
              </View>
              <Switch
                value={!!settings.maintenance_mode}
                onValueChange={() => handleToggle('maintenance_mode')}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor="#FFF"
              />
            </View>

            <View style={[styles.settingRow, { marginTop: 15 }]}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(0, 85, 255,0.12)' }]}>
                <Feather name="users" size={20} color="#0055FF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>Bypass Campus Admins</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Allow institutional administrators to bypass block.</Text>
              </View>
              <Switch
                value={!!settings.admin_bypass_maintenance}
                onValueChange={() => handleToggle('admin_bypass_maintenance')}
                trackColor={{ false: colors.borderStrong, true: '#0055FF' }}
                thumbColor="#FFF"
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Alert Banner Title</Text>
            <View style={styles.inputContainer}>
              <TextInput style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={mTitle} onChangeText={setMTitle} />
              <TouchableOpacity style={[styles.saveInputBtn, { backgroundColor: colors.primary }]} onPress={() => handleSaveTextValue('maintenance_title', mTitle)}>
                {savingKey === 'maintenance_title' ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="save" size={16} color="#FFF" />}
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Maintenance Description</Text>
            <View style={styles.inputContainer}>
              <TextInput style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={mDesc} onChangeText={setMDesc} multiline />
              <TouchableOpacity style={[styles.saveInputBtn, { backgroundColor: colors.primary }]} onPress={() => handleSaveTextValue('maintenance_description', mDesc)}>
                {savingKey === 'maintenance_description' ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="save" size={16} color="#FFF" />}
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Expected Recovery duration</Text>
            <View style={styles.inputContainer}>
              <TextInput style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={mEta} onChangeText={setMEta} />
              <TouchableOpacity style={[styles.saveInputBtn, { backgroundColor: colors.primary }]} onPress={() => handleSaveTextValue('maintenance_expected_time', mEta)}>
                {savingKey === 'maintenance_expected_time' ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="save" size={16} color="#FFF" />}
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        {/* Deployments & Updates */}
        <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Updates & Build Governance</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Production App Version</Text>
            <View style={styles.inputContainer}>
              <TextInput style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={appVersion} onChangeText={setAppVersion} />
              <TouchableOpacity style={[styles.saveInputBtn, { backgroundColor: colors.primary }]} onPress={() => handleSaveTextValue('app_version', appVersion)}>
                {savingKey === 'app_version' ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="save" size={16} color="#FFF" />}
              </TouchableOpacity>
            </View>

            <View style={[styles.settingRow, { marginTop: 15 }]}>
              <View style={[styles.iconBox, { backgroundColor: colors.dangerTint }]}>
                <Feather name="alert-octagon" size={20} color={colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>Force Upgrade Version</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Mandate download before students can continue.</Text>
              </View>
              <Switch
                value={!!settings.force_update}
                onValueChange={() => handleToggle('force_update')}
                trackColor={{ false: colors.borderStrong, true: colors.danger }}
                thumbColor="#FFF"
              />
            </View>
          </View>
        </Animated.View>

        {/* Global Module Toggles */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Global Module Access</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Registrations */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Student Onboarding Signups</Text>
              <Switch value={!!settings.registration_enabled} onValueChange={() => handleToggle('registration_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
            <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />

            {/* Community */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Student Community Feed</Text>
              <Switch value={!!settings.community_enabled} onValueChange={() => handleToggle('community_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
            <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />

            {/* Events */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Campus Events & Feedback</Text>
              <Switch value={!!settings.event_module_enabled} onValueChange={() => handleToggle('event_module_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
            <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />

            {/* Resources */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Academic Resources & Papers</Text>
              <Switch value={!!settings.resource_module_enabled} onValueChange={() => handleToggle('resource_module_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
            <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />

            {/* Opportunities */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Career Opportunities Desk</Text>
              <Switch value={!!settings.opportunity_module_enabled} onValueChange={() => handleToggle('opportunity_module_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
            <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />

            {/* Support */}
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>Grievance & Support Desk</Text>
              <Switch value={!!settings.support_desk_enabled} onValueChange={() => handleToggle('support_desk_enabled')} trackColor={{ false: colors.borderStrong, true: colors.primary }} thumbColor="#FFF" />
            </View>
          </View>
        </Animated.View>

        {/* Global Broadcasts */}
        <Animated.View entering={FadeInDown.delay(250).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Announcement Banner</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.settingRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueTint }]}>
                <Feather name="bell" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>Broadcast Banner</Text>
                <Text style={[styles.settingDesc, { color: colors.textSecondary }]}>Render global banner at the top of client dashboard.</Text>
              </View>
              <Switch
                value={!!settings.announcement_banner?.enabled}
                onValueChange={async () => {
                  const currentBanner = settings.announcement_banner || { enabled: false, text: '' };
                  const newBanner = { ...currentBanner, enabled: !currentBanner.enabled };
                  setSettings(prev => ({ ...prev, announcement_banner: newBanner }));
                  try {
                    await supabase.from('settings').upsert({ key: 'announcement_banner', value: newBanner });
                    await refreshSettings();
                  } catch (e) {
                    setSettings(prev => ({ ...prev, announcement_banner: currentBanner }));
                  }
                }}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor="#FFF"
              />
            </View>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Banner Broadcast Message</Text>
            <View style={[styles.inputContainer, { marginTop: 10 }]}>
              <TextInput style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={bannerText} onChangeText={setBannerText} />
              <TouchableOpacity
                style={[styles.saveInputBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  const currentBanner = settings.announcement_banner || { enabled: false, text: '' };
                  const newBanner = { ...currentBanner, text: bannerText };
                  handleSaveTextValue('announcement_banner', newBanner);
                }}
              >
                {savingKey === 'announcement_banner' ? <ActivityIndicator size="small" color="#FFF" /> : <Feather name="save" size={16} color="#FFF" />}
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(400)} style={{ marginTop: 20 }}>
          <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.dangerTint, borderColor: colors.danger }]} onPress={handleLogout} activeOpacity={0.8}>
            <Feather name="log-out" size={20} color={colors.danger} />
            <Text style={[styles.logoutText, { color: colors.danger }]}>Sign Out Enterprise Session</Text>
          </TouchableOpacity>
        </Animated.View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginRight: 15 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120 },

  section: { marginBottom: 25 },
  sectionTitle: { fontSize: 11, fontFamily: FONT_FAMILY.subheading, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, marginLeft: 4 },
  card: { padding: 18, borderRadius: 20, borderWidth: 1 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  settingTitle: { fontSize: 15, fontFamily: FONT_FAMILY.subheading },
  settingDesc: { fontSize: 11.5, marginTop: 2, fontFamily: FONT_FAMILY.body },

  divider: { height: 1, marginVertical: 18 },
  itemDivider: { height: 1, marginVertical: 12 },

  inputLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginTop: 12, marginBottom: 6, letterSpacing: 0.5 },
  inputContainer: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  textInput: { flex: 1, height: 44, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, fontSize: 13, fontFamily: FONT_FAMILY.body },
  saveInputBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  toggleTitle: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },

  logoutBtn: { borderRadius: 25, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 15 },
  logoutText: { fontFamily: FONT_FAMILY.bodyBold, fontSize: 15 }
});
