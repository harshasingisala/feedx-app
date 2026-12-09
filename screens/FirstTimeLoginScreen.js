import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import AuthShell from '@/components/auth/AuthShell';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';

export default function FirstTimeLoginScreen() {
  const router = useRouter();
  const { sendOtp, verifyOtp } = useUser();
  const { colors, isDark } = useTheme();
  const labelColor = colors.textSecondary;
  const inputBg = colors.inputBg;
  const inputBorder = colors.inputBorder;
  const inputIconColor = colors.textMuted;
  const inputPlaceholder = colors.inputPlaceholder;
  const linkColor = colors.primary;

  const [step, setStep] = useState(1); // 1: Email Lookup & Send OTP, 2: OTP Verification
  const [student, setStudent] = useState(null);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isAlreadyActivated, setIsAlreadyActivated] = useState(false);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const maskEmail = (emailStr) => {
    const parts = emailStr.split('@');
    if (parts.length !== 2) return emailStr;
    const name = parts[0];
    const domain = parts[1];
    if (name.length <= 2) return `**@${domain}`;
    return `${name.slice(0, 2)}******@${domain}`;
  };

  const handleSendOtp = async () => {
    const mail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!mail || !emailRegex.test(mail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError('');
    setIsAlreadyActivated(false);
    try {
      await sendOtp(mail, mail, { purpose: 'activation' });
      setStudent({ roll_number: mail, email: mail, full_name: 'Student' });
      setOtp('');
      setStep(2);
      setCooldown(30);
    } catch (e) {
      const msg = e?.message || 'Failed to send verification code.';
      if (msg.toLowerCase().includes('already')) {
        setIsAlreadyActivated(true);
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading || !student) return;
    setLoading(true);
    setError('');
    try {
      await sendOtp(student.roll_number, email.trim().toLowerCase(), { purpose: 'activation' });
      setCooldown(30);
    } catch (e) {
      setError(e.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.trim();
    if (code.length !== 6 || !student) {
      setError('Please enter a 6-digit verification code.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await verifyOtp(student.roll_number, code, email.trim().toLowerCase(), 'activation');
      if (result?.verified && result?.activation_token) {
        router.push({
          pathname: '/create-password',
          params: {
            token: result.activation_token,
            name: result.name || student.full_name || '',
          },
        });
      } else {
        setError('Incorrect or expired verification code.');
      }
    } catch (e) {
      setError(e.message || 'OTP Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="First Time Activation"
      subtitle={
        step === 1
          ? 'Provide your email address to check your account status.'
          : 'Enter the verification code sent to your email.'
      }
      showBack={true}
      onBack={step === 2 ? () => { setStep(1); setOtp(''); setError(''); } : () => router.replace('/login')}
    >
      <Animated.View entering={FadeInUp.duration(350)}>
        {step === 1 && (
          <View>
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: labelColor }]}>Email Address</Text>
              <View style={[styles.inputWrap, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Feather name="mail" size={18} color={inputIconColor} />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Enter email address"
                  placeholderTextColor={inputPlaceholder}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    setError('');
                    setIsAlreadyActivated(false);
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {isAlreadyActivated ? (
              <View style={styles.activatedHelperWrap}>
                <TouchableOpacity
                  style={styles.actionBtnOutline}
                  onPress={() => router.push('/login')}
                  activeOpacity={0.8}
                >
                  <Feather name="log-in" size={15} color={linkColor} />
                  <Text style={[styles.actionBtnOutlineText, { color: linkColor }]}>Go to Login</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtnOutline}
                  onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim().toLowerCase() } })}
                  activeOpacity={0.8}
                >
                  <Feather name="key" size={15} color={linkColor} />
                  <Text style={[styles.actionBtnOutlineText, { color: linkColor }]}>Reset Password</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TouchableOpacity style={styles.cta} onPress={handleSendOtp} disabled={loading}>
              <LinearGradient colors={COLORS.gradientPrimary} style={styles.ctaGradient}>
                {loading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.ctaText}>Send OTP</Text>}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={[styles.welcomeText, { color: colors.textPrimary }]}>Hello, {student?.full_name}</Text>
            <Text style={[styles.maskedEmailText, { color: linkColor }]}>OTP sent to: {maskEmail(email)}</Text>
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: labelColor }]}>Verification Code</Text>
              <View style={[styles.inputWrap, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Feather name="hash" size={18} color={inputIconColor} />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Enter 6-digit OTP"
                  placeholderTextColor={inputPlaceholder}
                  value={otp}
                  onChangeText={(v) => {
                    setOtp(v.replace(/\s/g, ''));
                    setError('');
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                />
              </View>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity style={styles.cta} onPress={handleVerifyOtp} disabled={loading}>
              <LinearGradient colors={COLORS.gradientPrimary} style={styles.ctaGradient}>
                {loading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.ctaText}>Verify OTP</Text>}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.otpActionsRow}>
              <TouchableOpacity 
                style={[styles.resendBtn, cooldown > 0 && styles.resendDisabled]} 
                onPress={handleResendOtp}
                disabled={cooldown > 0 || loading}
              >
                <Text style={[styles.resendText, { color: linkColor }]}>
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.changeEmailBtn}
                onPress={() => {
                  setStep(1);
                  setOtp('');
                  setError('');
                }}
                activeOpacity={0.7}
              >
                <Feather name="edit-2" size={13} color={labelColor} />
                <Text style={[styles.changeEmailText, { color: labelColor }]}>Change Email</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Animated.View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  inputGroup: { gap: 6, marginBottom: 16 },
  label: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.8, marginLeft: 2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: RADIUS.input,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E2E5EB',
    backgroundColor: '#FFFFFF',
  },
  input: { flex: 1, marginLeft: 12, color: '#111111', fontSize: 15, fontFamily: FONT_FAMILY.bodyMedium },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    borderRadius: RADIUS.tile,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.25)',
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontFamily: FONT_FAMILY.bodySemiBold, flex: 1, fontSize: 13 },
  cta: { height: 54, borderRadius: RADIUS.button, overflow: 'hidden', marginTop: 8, ...SHADOWS.glow(COLORS.primary) },
  ctaGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 16, letterSpacing: 0.5 },
  welcomeText: { color: '#FFF', fontSize: 18, fontFamily: FONT_FAMILY.heading, marginBottom: 4, textAlign: 'center' },
  maskedEmailText: { color: '#0055FF', fontSize: 13.5, fontFamily: FONT_FAMILY.bodySemiBold, marginBottom: 20, textAlign: 'center' },
  otpActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    paddingHorizontal: 4,
  },
  resendBtn: {
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  resendText: { color: '#0055FF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 13.5 },
  resendDisabled: { opacity: 0.5 },
  changeEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  changeEmailText: {
    color: '#525866',
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 13.5,
  },
  activatedHelperWrap: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
    marginTop: 2,
  },
  actionBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: RADIUS.button,
    borderWidth: 1.5,
    borderColor: '#DCE9FF',
    backgroundColor: '#EDF3FF',
  },
  actionBtnOutlineText: {
    color: '#0055FF',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
