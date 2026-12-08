import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import AuthShell from '@/components/auth/AuthShell';
import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { completeAccountActivation } from '@/services/supabaseService';
import { passwordsMatch, validatePassword } from '@/utils/passwordValidation';

const STRENGTH_COLORS = {
  weak: COLORS.danger,
  medium: COLORS.warning,
  strong: COLORS.success,
};

const STRENGTH_TEXT = {
  weak: 'Weak',
  medium: 'Medium',
  strong: 'Strong',
};

export default function CreatePasswordScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { token, name, college, branch, semester } = useLocalSearchParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      router.replace('/login');
    }
  }, [token, router]);

  const validation = useMemo(() => validatePassword(password), [password]);
  const matched = passwordsMatch(password, confirm);
  const canSubmit = validation.isValid && matched && !!token && !loading;

  const handleCreate = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError('');
    try {
      await completeAccountActivation(String(token), password, confirm);
      router.replace({
        pathname: '/activation-success',
        params: {
          name: name ? String(name) : '',
          college: college ? String(college) : '',
          branch: branch ? String(branch) : '',
          semester: semester ? String(semester) : '',
        },
      });
    } catch (e) {
      let errorMsg = 'Unable to create password. Please try again.';
      if (typeof e === 'string') {
        errorMsg = e;
      } else if (e?.message) {
        errorMsg = e.message;
        if (errorMsg.includes('expired') || errorMsg.includes('Session')) {
          errorMsg += '\n\nPlease go back and verify your identity again.';
        }
      }
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return null;
  }

  const inputBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F8FAFC';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : '#CBD5E1';
  const strengthColor = STRENGTH_COLORS[validation.strength] || COLORS.warning;

  return (
    <AuthShell
      title="Create your password"
      subtitle="Choose a strong password for your account"
      showBack={true}
      onBack={() => router.replace('/login')}
    >
      <Animated.View entering={FadeInUp.duration(350)}>
        {/* 2. New password */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>New password</Text>
          <View
            style={[
              styles.inputWrap,
              { backgroundColor: inputBg, borderColor: inputBorder },
              focusedField === 'password' && styles.inputWrapFocused,
            ]}
          >
            <Feather
              name="lock"
              size={18}
              color={focusedField === 'password' ? colors.primary : colors.textMuted}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: colors.textPrimary }]}
              placeholder="Enter new password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setError('');
              }}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={colors.primary}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((p) => !p)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.eyeBtn}
            >
              <Feather
                name={showPassword ? 'eye' : 'eye-off'}
                size={18}
                color={showPassword ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Live Strength Bar directly under New password (matches Reference #4) */}
        <View style={styles.strengthWrap}>
          <View
            style={[
              styles.strengthBarBg,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0' },
            ]}
          >
            <View
              style={[
                styles.strengthBarFill,
                {
                  width: password.length === 0 ? '0%' : `${Math.min(100, (validation.score / 5) * 100)}%`,
                  backgroundColor: strengthColor,
                },
              ]}
            />
          </View>
          <Text style={[styles.strengthLabel, { color: password.length > 0 ? strengthColor : colors.textMuted }]}>
            {password.length > 0
              ? `Strength: ${STRENGTH_TEXT[validation.strength] || 'Medium'}`
              : 'Strength: Waiting for password'}
          </Text>
        </View>

        {/* 4. Confirm password */}
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm password</Text>
          <View
            style={[
              styles.inputWrap,
              { backgroundColor: inputBg, borderColor: inputBorder },
              focusedField === 'confirm' && styles.inputWrapFocused,
            ]}
          >
            <Feather
              name="check-circle"
              size={18}
              color={focusedField === 'confirm' ? colors.primary : colors.textMuted}
              style={styles.inputIcon}
            />
            <TextInput
              style={[styles.input, { color: colors.textPrimary }]}
              placeholder="Re-enter your password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showConfirm}
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                setError('');
              }}
              onFocus={() => setFocusedField('confirm')}
              onBlur={() => setFocusedField(null)}
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={colors.primary}
            />
            <TouchableOpacity
              onPress={() => setShowConfirm((p) => !p)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.eyeBtn}
            >
              <Feather
                name={showConfirm ? 'eye' : 'eye-off'}
                size={18}
                color={showConfirm ? colors.primary : colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* 5. Password Checklist */}
        <View style={styles.rules}>
          {validation.rules.map((rule) => {
            const isMet = validation.checks[rule.key];
            return (
              <View key={rule.key} style={styles.ruleRow}>
                <View
                  style={[
                    styles.ruleCircle,
                    isMet
                      ? [styles.ruleCircleMet, { backgroundColor: colors.blueTint }]
                      : {
                          backgroundColor: colors.border,
                        },
                  ]}
                >
                  {isMet ? <Feather name="check" size={12} color={colors.primary} /> : null}
                </View>
                <Text
                  style={[
                    styles.ruleText,
                    { color: isMet ? colors.textPrimary : colors.textMuted },
                  ]}
                >
                  {rule.label}
                </Text>
              </View>
            );
          })}
        </View>

        {confirm.length > 0 && !matched ? (
          <View style={styles.errorBox}>
            <Feather name="alert-circle" size={15} color={COLORS.danger} />
            <Text style={styles.errorText}>Passwords do not match.</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Feather name="alert-circle" size={15} color={COLORS.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* 6. Save and continue */}
        <TouchableOpacity
          style={[styles.cta, !canSubmit && styles.ctaDisabled]}
          onPress={handleCreate}
          disabled={!canSubmit}
          activeOpacity={0.85}
        >
          <LinearGradient colors={COLORS.gradientPrimary} style={styles.ctaGradient}>
            {loading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.ctaText}>Save and continue</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginBottom: 8,
    marginLeft: 2,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: 15,
    paddingHorizontal: 15,
    borderWidth: 1.5,
  },
  inputWrapFocused: {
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
  eyeBtn: {
    padding: 4,
  },
  strengthWrap: {
    marginBottom: 16,
    gap: 6,
  },
  strengthBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  strengthLabel: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  rules: {
    gap: 10,
    marginTop: 4,
    marginBottom: 18,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleCircleMet: {
    backgroundColor: '#F0F5FF',
  },
  ruleText: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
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
  ctaDisabled: {
    opacity: 0.48,
  },
  ctaGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 16,
    letterSpacing: 0.2,
  },
});
