import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { readFromClipboard } from '@/utils/clipboard';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import AuthShell from '@/components/auth/AuthShell';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { sendOtpToEmail, verifyOtpCode } from '@/services/supabaseService';
import { sanitizeFilterString } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { colors, isDark } = useTheme();

  const [step, setStep] = useState(1); // 1: Identifier input, 2: OTP verification
  const [emailInput, setEmailInput] = useState(params?.email ? String(params.email).trim() : '');
  const [isFocused, setIsFocused] = useState(false);
  const [student, setStudent] = useState(null);
  const [recoverySubmitted, setRecoverySubmitted] = useState(false);

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef([]);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);
  const [lockoutTime, setLockoutTime] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (lockoutTime <= 0) return;
    const timer = setInterval(() => {
      setLockoutTime((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutTime]);

  const handleSendOtp = async () => {
    const rawInput = emailInput.trim();
    if (!rawInput) {
      setError('Please enter your Email or Student ID.');
      return;
    }

    if (lockoutTime > 0) {
      setError(`Too many failed attempts. Please wait ${Math.ceil(lockoutTime / 60)} minute(s) before trying again.`);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const normalized = rawInput.toLowerCase();
      let foundUser = null;

      if (normalized.includes('@')) {
        const [{ data: studentRecord }, { data: userRecord }] = await Promise.all([
          supabase.from('students').select('*').ilike('email', normalized).maybeSingle(),
          supabase.from('users').select('*').ilike('email', normalized).maybeSingle(),
        ]);
        foundUser = studentRecord || userRecord;
      } else {
        const upperId = sanitizeFilterString(rawInput.toUpperCase());
        if (!upperId) {
          setRecoverySubmitted(true);
          return;
        }
        const [{ data: studentByRoll }, { data: userByPin }] = await Promise.all([
          supabase.from('students').select('*').or(`roll_number.ilike.${upperId},pin_number.ilike.${upperId}`).maybeSingle(),
          supabase.from('users').select('*').ilike('pin_number', upperId).maybeSingle(),
        ]);
        foundUser = studentByRoll || userByPin;
      }

      if (!foundUser || !foundUser.email) {
        // Non-enumerating confirmation banner matching Reference #3 security specification
        setRecoverySubmitted(true);
        return;
      }

      const rollNo = foundUser.roll_number || foundUser.pin_number || foundUser.email.split('@')[0].toUpperCase();
      await sendOtpToEmail(rollNo, foundUser.email, { skipEmailCheck: true });

      setStudent({
        email: foundUser.email,
        roll_number: rollNo,
        full_name: foundUser.full_name || 'User',
      });
      setRecoverySubmitted(true);
      setStep(2);
      setCooldown(30);
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => inputRefs.current[0]?.focus(), 250);
    } catch (e) {
      const msg = e?.message || (typeof e === 'string' ? e : 'Failed to send verification code. Please try again.');
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading || !student) return;
    setLoading(true);
    setError('');
    try {
      await sendOtpToEmail(student.roll_number, student.email, { skipEmailCheck: true });
      setCooldown(30);
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => inputRefs.current[0]?.focus(), 250);
    } catch (e) {
      setError(e.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (text, index) => {
    const cleaned = text.replace(/[^0-9]/g, '');

    if (cleaned.length >= 6) {
      const newDigits = cleaned.substring(0, 6).split('');
      setOtpDigits(newDigits);
      inputRefs.current[5]?.focus();
      setError('');
      return;
    }

    const updated = [...otpDigits];
    updated[index] = cleaned;
    setOtpDigits(updated);
    setError('');

    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const content = await readFromClipboard();
      const cleaned = String(content || '').replace(/[^0-9]/g, '');
      if (cleaned.length >= 6) {
        const newDigits = cleaned.substring(0, 6).split('');
        setOtpDigits(newDigits);
        inputRefs.current[5]?.focus();
        setError('');
      } else {
        setError('No 6-digit numeric code found in clipboard.');
      }
    } catch (_) {
      setError('Unable to read clipboard.');
    }
  };

  const handleVerifyOtp = async () => {
    if (!student?.roll_number) {
      setStep(1);
      return;
    }

    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the verification code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await verifyOtpCode(student.roll_number, code);
      if (result?.verified) {
        setAttemptCount(0);
        const { data: sessionData, error: sessionError } = await supabase.rpc(
          'create_activation_session',
          {
            p_roll_number: student.roll_number.trim().toUpperCase(),
            p_email: student.email.trim().toLowerCase(),
          }
        );

        if (sessionError) throw new Error('Failed to create activation session: ' + sessionError.message);
        if (!sessionData || !sessionData.activation_token) throw new Error('Failed to generate activation token.');

        router.push({
          pathname: '/create-password',
          params: {
            token: sessionData.activation_token,
            name: sessionData.name || student.full_name || '',
          },
        });
      } else {
        const nextAttempts = attemptCount + 1;
        setAttemptCount(nextAttempts);

        if (nextAttempts >= 5) {
          setLockoutTime(15 * 60);
          setError('Maximum attempt limit reached. Account locked temporarily for 15 minutes.');
        } else {
          setError(`Incorrect or expired verification code. (${5 - nextAttempts} attempts remaining)`);
        }
      }
    } catch (e) {
      const msg = e?.message || (typeof e === 'string' ? e : 'OTP Verification failed.');
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  const inputBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F8FAFC';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : '#CBD5E1';

  return (
    <AuthShell
      centeredHeader
      headerIcon={
        <View
          style={[
            styles.lockHalo,
            {
              backgroundColor: colors.blueTint,
              borderColor: colors.activeBlueLens,
            },
          ]}
        >
          <Feather name="lock" size={26} color={colors.primary} />
        </View>
      }
      title="Forgot password?"
      subtitle={
        step === 1
          ? "Enter your account details and we'll send recovery instructions."
          : 'Enter the 6-digit verification code sent to your inbox.'
      }
      onBack={() => (step === 2 ? setStep(1) : router.replace('/login'))}
    >
      <Animated.View entering={FadeInUp.duration(350)}>
        {step === 1 && (
          <View>
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Email or Student ID</Text>

              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: inputBg, borderColor: inputBorder },
                  isFocused && styles.inputWrapperFocused,
                ]}
              >
                <Feather
                  name="mail"
                  size={18}
                  color={isFocused ? colors.primary : colors.textMuted}
                  style={styles.inputIcon}
                />

                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="you@example.com or PIN"
                  placeholderTextColor={colors.textMuted}
                  value={emailInput}
                  onChangeText={(v) => {
                    setEmailInput(v);
                    if (error) setError('');
                    if (recoverySubmitted) setRecoverySubmitted(false);
                  }}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  selectionColor={colors.primary}
                />

                {emailInput.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setEmailInput('');
                      setError('');
                      setRecoverySubmitted(false);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.clearBtn}
                  >
                    <Feather name="x-circle" size={17} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.cta}
              onPress={handleSendOtp}
              disabled={loading || lockoutTime > 0}
              activeOpacity={0.85}
            >
              <LinearGradient colors={COLORS.gradientPrimary} style={styles.ctaGradient}>
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.ctaText}>Continue</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backToLoginBtn}
              onPress={() => router.replace('/login')}
              activeOpacity={0.7}
            >
              <Text style={[styles.backToLoginText, { color: colors.primary }]}>
                Back to login
              </Text>
            </TouchableOpacity>

            {/* Non-enumerating confirmation banner matching Reference #3 */}
            {recoverySubmitted && (
              <View style={[styles.confirmBanner, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                <Feather name="check-circle" size={16} color={colors.primary} />
                <Text style={[styles.confirmBannerText, { color: colors.primary }]}>
                  If an account exists, we&apos;ve sent recovery instructions.
                </Text>
              </View>
            )}
          </View>
        )}

        {step === 2 && (
          <View>
            <View style={[styles.confirmBanner, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
              <Feather name="mail" size={16} color={colors.primary} />
              <Text style={[styles.confirmBannerText, { color: colors.primary }]}>
                If an account exists, we&apos;ve sent recovery instructions to {student?.email}.
              </Text>
            </View>

            <View style={styles.otpContainer}>
              {otpDigits.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => (inputRefs.current[index] = ref)}
                  style={[
                    styles.otpBox,
                    {
                      backgroundColor: inputBg,
                      borderColor: digit ? colors.primary : inputBorder,
                      color: colors.textPrimary,
                    },
                    digit ? styles.otpBoxFilled : null,
                  ]}
                  value={digit}
                  onChangeText={(text) => handleDigitChange(text, index)}
                  onKeyPress={(e) => handleKeyPress(e, index)}
                  keyboardType="number-pad"
                  maxLength={6}
                  selectTextOnFocus
                  textAlignVertical="center"
                />
              ))}
            </View>

            <TouchableOpacity style={styles.pasteBtn} onPress={handlePasteClipboard} activeOpacity={0.7}>
              <Feather name="clipboard" size={13} color="#60A5FA" />
              <Text style={styles.pasteText}>Paste from Clipboard</Text>
            </TouchableOpacity>

            {error ? (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.cta}
              onPress={handleVerifyOtp}
              disabled={loading || lockoutTime > 0}
              activeOpacity={0.85}
            >
              <LinearGradient colors={COLORS.gradientPrimary} style={styles.ctaGradient}>
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <View style={styles.ctaContent}>
                    <Text style={styles.ctaText}>Verify & Continue</Text>
                    <Feather name="arrow-right" size={17} color="#FFF" />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.otpActionsRow}>
              <TouchableOpacity
                style={[styles.resendBtn, (cooldown > 0 || loading) && styles.resendDisabled]}
                onPress={handleResendOtp}
                disabled={cooldown > 0 || loading}
                activeOpacity={0.7}
              >
                <Feather name="rotate-cw" size={14} color={cooldown > 0 ? colors.textMuted : '#60A5FA'} />
                <Text style={[styles.resendText, cooldown > 0 && { color: colors.textMuted }]}>
                  {cooldown > 0 ? `Resend Code (${cooldown}s)` : 'Resend Code'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.changeEmailBtn}
                onPress={() => {
                  setStep(1);
                  setError('');
                }}
                activeOpacity={0.7}
              >
                <Feather name="edit-2" size={13} color={colors.textMuted} />
                <Text style={[styles.changeEmailText, { color: colors.textMuted }]}>Change Email</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Animated.View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  lockHalo: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.2,
    marginBottom: 8,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: RADIUS.input,
    paddingHorizontal: 15,
    borderWidth: 1.5,
  },
  inputWrapperFocused: {
    borderColor: '#0B63F6',
    backgroundColor: 'rgba(11, 99, 246, 0.08)',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  clearBtn: {
    padding: 4,
  },
  confirmBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0F5FF',
    borderRadius: RADIUS.tile,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE9FF',
    marginTop: 14,
    marginBottom: 16,
  },
  confirmBannerText: {
    flex: 1,
    color: '#0B63F6',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodyBold,
    lineHeight: 18,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 8,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: RADIUS.tile,
    borderWidth: 1.5,
    fontSize: 21,
    fontFamily: FONT_FAMILY.heading,
    textAlign: 'center',
    includeFontPadding: false,
    paddingVertical: 0,
  },
  otpBoxFilled: {
    backgroundColor: 'rgba(11, 99, 246, 0.10)',
  },
  pasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    marginBottom: 16,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    backgroundColor: '#F0F5FF',
    borderWidth: 1,
    borderColor: '#DCE9FF',
  },
  pasteText: {
    color: '#0B63F6',
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(220, 38, 38, 0.10)',
    borderRadius: RADIUS.tile,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.25)',
    marginBottom: 14,
  },
  errorText: {
    color: COLORS.danger,
    fontFamily: FONT_FAMILY.bodySemiBold,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  cta: {
    height: 54,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    ...SHADOWS.glow(COLORS.primary),
  },
  ctaGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ctaText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 16,
    letterSpacing: 0.3,
  },
  backToLoginBtn: {
    marginTop: 14,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  backToLoginText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 14,
  },
  otpActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 4,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  resendText: {
    color: '#0B63F6',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 13.5,
  },
  resendDisabled: {
    opacity: 0.6,
  },
  changeEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  changeEmailText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 13.5,
  },
});
