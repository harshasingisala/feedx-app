import { useEffect, useMemo, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp, FadeInDown } from 'react-native-reanimated';
import { COLORS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import GlassCard from '@/components/ui/GlassCard';
import { useUser } from '@/context/UserContext';
import { passwordsMatch, validatePassword } from '@/utils/passwordValidation';
import { replaceRoot, safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useTheme } from '@/context/ThemeContext';
import { useResponsive } from '@/constants/responsive';

export default function ChangePasswordScreen() {
  const { user, booting, mustChangePassword, changePassword, signOut } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding } = useResponsive();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const validation = useMemo(() => validatePassword(password), [password]);
  const matched = passwordsMatch(password, confirm);

  useEffect(() => {
    if (!booting && !user) {
      router.replace('/login');
      return;
    }
  }, [user, booting, router]);

  useEffect(() => {
    if (!mustChangePassword) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      FeedxAlert.alert(
        'Exit Setup?',
        'Do you want to cancel password setup and return to the login screen?',
        [
          { text: 'Stay Here', style: 'cancel' },
          {
            text: 'Return to Login',
            style: 'destructive',
            onPress: async () => {
              await signOut();
              router.replace('/login');
            },
          },
        ]
      );
      return true;
    });
    return () => sub.remove();
  }, [mustChangePassword, signOut, router]);

  const handleSave = async () => {
    if (saving) return;

    if (!password) {
      setError('Please enter a new password.');
      return;
    }

    if (!validation.isValid) {
      setError('Password must meet all security requirements.');
      return;
    }

    if (!confirm || password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await changePassword(password);
      FeedxAlert.alert('Password Created', 'Your account password has been set successfully.');

      if (isSuperAdminRole(user)) {
        replaceRoot('/super-admin');
      } else if (isAdminRole(user)) {
        replaceRoot('/(tabs)/admin');
      } else {
        replaceRoot('/(tabs)');
      }
    } catch (e: any) {
      setError(e.message || 'Unable to update password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, padding: horizontalPadding, paddingTop: safeTop }]}>
      {isDark && <LinearGradient colors={[colors.background, colors.surface, colors.background]} style={StyleSheet.absoluteFill} />}

      <View style={styles.topNav}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          onPress={async () => {
            if (mustChangePassword) {
              await signOut();
              router.replace('/login');
            } else if (isSuperAdminRole(user)) {
              safeBack('/super-admin');
            } else {
              safeBack(isAdminRole(user) ? '/(tabs)/admin' : '/(tabs)');
            }
          }}
          activeOpacity={0.8}
        >
          <Feather name={mustChangePassword ? 'log-out' : 'arrow-left'} size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Security Settings</Text>
        <TouchableOpacity
          style={styles.textBtn}
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.exitText, { color: colors.textSecondary }]}>Log Out</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: Math.max(safeBottom + 24, 32) }}>
          <Animated.View entering={FadeInUp.duration(500).springify()} style={styles.headerSection}>
            <View style={styles.badgeGlowRing} />
            <View style={[styles.badge, { backgroundColor: colors.blueTint }]}>
              <Feather name="shield" size={26} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{mustChangePassword ? 'Create Your Password' : 'Change Your Password'}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {mustChangePassword
                ? 'First-time login uses date of birth. Please update it now.'
                : 'Enter a strong new password below to secure your credentials.'}
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(500)}>
            <GlassCard style={[styles.card, { shadowOpacity: 0, elevation: 0 }]}>
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>New Password</Text>
                <View style={[styles.inputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="lock" size={18} color={colors.textMuted} />
                  <TextInput
                    placeholder="Enter new password"
                    placeholderTextColor={colors.inputPlaceholder}
                    secureTextEntry={!showPassword}
                    onChangeText={(text) => {
                      setPassword(text);
                      setError('');
                    }}
                    value={password}
                    style={[styles.input, { color: colors.textPrimary }]}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                    <Feather name={showPassword ? 'eye' : 'eye-off'} size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm Password</Text>
                <View style={[styles.inputWrapper, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="lock" size={18} color={colors.textMuted} />
                  <TextInput
                    placeholder="Retype password"
                    placeholderTextColor={colors.inputPlaceholder}
                    secureTextEntry={!showConfirm}
                    onChangeText={(text) => {
                      setConfirm(text);
                      setError('');
                    }}
                    value={confirm}
                    style={[styles.input, { color: colors.textPrimary }]}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeBtn}>
                    <Feather name={showConfirm ? 'eye' : 'eye-off'} size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              {password.length > 0 && (
                <View style={styles.strengthWrap}>
                  <View style={styles.strengthHeader}>
                    <Text style={[styles.strengthLabel, { color: colors.textMuted }]}>Complexity Score</Text>
                    <Text style={[
                      styles.strengthText,
                      { color: validation.strength === 'strong' ? colors.primary : validation.strength === 'medium' ? colors.orange : colors.danger }
                    ]}>
                      {validation.strength.toUpperCase()}
                    </Text>
                  </View>
                  <View style={[styles.strengthBarTrack, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.strengthBarFill,
                        {
                          width: `${(validation.score / 5) * 100}%`,
                          backgroundColor: validation.strength === 'strong' ? colors.primary : validation.strength === 'medium' ? colors.orange : colors.danger
                        }
                      ]}
                    />
                  </View>
                </View>
              )}

              <View style={styles.rulesGrid}>
                {validation.rules.map((rule) => {
                  const checked = (validation.checks as any)[rule.key];
                  return (
                    <View key={rule.key} style={[styles.ruleRow, checked && styles.ruleRowOk]}>
                      <Feather
                        name={checked ? 'check-circle' : 'circle'}
                        size={12}
                        color={checked ? colors.primary : colors.textMuted}
                      />
                      <Text style={[styles.ruleText, { color: colors.textSecondary }, checked && { color: colors.primary }]}>{rule.label}</Text>
                    </View>
                  );
                })}
              </View>

              {error ? (
                <Animated.View entering={FadeInUp} style={[styles.errorBox, { backgroundColor: colors.dangerTint, borderColor: colors.danger }]}>
                  <Feather name="alert-triangle" size={14} color={colors.danger} style={{ marginRight: 8 }} />
                  <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
                </Animated.View>
              ) : null}

              <TouchableOpacity style={styles.cta} onPress={handleSave} disabled={saving} activeOpacity={0.8}>
                <LinearGradient colors={COLORS.gradientPrimary} style={styles.btnGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.ctaText}>Set Password & Continue</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </GlassCard>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#FFFFFF' },
  topNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 30, marginBottom: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  headerTitle: { fontSize: 16, fontFamily: FONT_FAMILY.heading, color: '#111111' },
  headerSection: { alignItems: 'center', marginBottom: 24, position: 'relative' },
  badgeGlowRing: { position: 'absolute', top: -3, width: 66, height: 66, borderRadius: 20, borderWidth: 1.5, borderColor: 'rgba(0, 85, 255, 0.35)' },
  badge: { width: 60, height: 60, borderRadius: RADIUS.md, backgroundColor: 'rgba(0, 85, 255, 0.12)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0, 85, 255, 0.28)' },
  title: { fontSize: 20, fontFamily: FONT_FAMILY.display, color: '#111111', marginTop: 14, textAlign: 'center' },
  subtitle: { fontSize: 12, fontFamily: FONT_FAMILY.body, color: '#6B7280', marginTop: 6, textAlign: 'center', lineHeight: 18, paddingHorizontal: 16 },
  card: { padding: 20, gap: 16 },
  inputGroup: { gap: 8 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: RADIUS.input,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  input: { flex: 1, marginLeft: 12, color: '#111111', fontSize: 15, fontFamily: FONT_FAMILY.bodyMedium },
  eyeBtn: { padding: 4 },
  strengthWrap: { gap: 6, marginVertical: 2 },
  strengthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strengthLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: '#6B7280', textTransform: 'uppercase' },
  strengthText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
  strengthBarTrack: { height: 4, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden' },
  strengthBarFill: { height: '100%', borderRadius: 2 },
  rulesGrid: { gap: 8, marginVertical: 4 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: 0.6 },
  ruleRowOk: { opacity: 1 },
  ruleText: { fontSize: 11.5, color: '#525866', fontFamily: FONT_FAMILY.bodySemiBold },
  ruleTextOk: { color: '#0055FF' },
  errorBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF1E2', paddingHorizontal: 12, paddingVertical: 10, borderRadius: RADIUS.tile, borderWidth: 0.5, borderColor: '#A94300' },
  errorText: { color: '#A94300', fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, flex: 1 },
  cta: { height: 52, borderRadius: RADIUS.button, overflow: 'hidden', marginTop: 8 },
  btnGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 15, letterSpacing: 0.5 },
  textBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  exitText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyBold, color: '#525866' },
});
