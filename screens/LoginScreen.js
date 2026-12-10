import { COLORS, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { getSafeTopPadding } from '@/constants/responsive';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import FeedxAppLogo from '@/components/ui/FeedxAppLogo';
import FeedbackModal from '@/components/ui/FeedbackModal';
import { replaceRoot } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

export default function LoginScreen() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorModal, setErrorModal] = useState({ visible: false, title: '', message: '' });
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const { user, booting, signIn, signOut } = useUser();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigatedRef = React.useRef(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/welcome');
        }
        return true;
      });
      return () => sub.remove();
    }, [router])
  );

  useEffect(() => {
    if (!booting && user && !navigatedRef.current) {
      if (user?.is_active === false || user?.is_password_set === false) {
        return;
      }
      navigatedRef.current = true;
      const target = isSuperAdminRole(user)
        ? '/super-admin'
        : isAdminRole(user)
          ? '/(tabs)/admin'
          : '/(tabs)';
      try {
        replaceRoot(target);
      } catch (err) {
        console.warn('[LoginScreen] replace failed:', err);
      }
    }
  }, [user, booting, router]);

  const showLoginError = useCallback((message, title = 'Invalid Credentials') => {
    Keyboard.dismiss();
    setError(message);
    setErrorModal({ visible: true, title, message });
  }, []);

  const handleSignIn = async () => {
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      showLoginError('Please enter your Email or Student ID and Password.', 'Missing Details');
      return;
    }
    setLoading(true);
    setError('');
    setErrorModal({ visible: false, title: '', message: '' });

    try {
      const logged = await signIn(trimmed, password);

      if (!logged) {
        setLoading(false);
        showLoginError('Incorrect details. Please check your Email or Student ID and Password, then try again.');
        return;
      }

      if (logged.is_active === false) {
        setLoading(false);
        showLoginError('Your account has been suspended by the administrator.', 'Account Suspended');
        if (signOut) await signOut();
        return;
      }

      if (!navigatedRef.current) {
        navigatedRef.current = true;
        const role = String(logged?.role || '').trim().toLowerCase();
        const mustChange = role === 'student' && logged?.is_password_set === false;
        const target = mustChange
          ? '/change-password'
          : isSuperAdminRole(logged)
            ? '/super-admin'
            : isAdminRole(logged)
              ? '/(tabs)/admin'
              : '/(tabs)';
        try {
          replaceRoot(target);
        } catch (err) {
          console.warn('[LoginScreen] handleSignIn replace fallback:', err);
          try {
            replaceRoot('/(tabs)');
          } catch (_) { }
        }
      }
    } catch (e) {
      setLoading(false);
      const rawMsg = e?.message || '';
      console.warn('[LoginScreen] handleSignIn error:', rawMsg);
      if (rawMsg.includes('Database error querying schema')) {
        showLoginError('Server authentication sync error. Please run the schema fix script.', 'Sign In Error');
      } else if (rawMsg.includes('Invalid login credentials') || rawMsg.includes('Invalid Student ID')) {
        showLoginError('Incorrect details. Please check your Email or Student ID and Password, then try again.');
      } else if (rawMsg.includes('Email not confirmed')) {
        showLoginError('Please verify your email or activate your account first.', 'Verification Required');
      } else if (rawMsg.toLowerCase().includes('suspend') || rawMsg.toLowerCase().includes('deactivat')) {
        showLoginError(rawMsg, 'Account Suspended');
      } else if (rawMsg.toLowerCase().includes('locked') || rawMsg.toLowerCase().includes('too many')) {
        showLoginError(rawMsg, 'Account Temporarily Locked');
      } else {
        showLoginError(rawMsg || 'Incorrect details. Please try again.', 'Sign In Failed');
      }
    }
  };

  const inputBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F5F6F8';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.14)' : '#CBD5E1';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={COLORS.gradientHome} style={StyleSheet.absoluteFill} />}
      <View
        pointerEvents="none"
        style={[
          styles.glowBlob,
          { top: -100, left: -100, backgroundColor: COLORS.primaryGlow, opacity: isDark ? 0.18 : 0.08 },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.glowBlob,
          { bottom: -100, right: -100, backgroundColor: COLORS.purpleLight, opacity: isDark ? 0.12 : 0.06 },
        ]}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: getSafeTopPadding(insets.top, 8),
              paddingBottom: isKeyboardVisible ? 200 : Math.max(insets.bottom + 24, 32),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* 1. Top Back & Brand Strip */}
          <Animated.View entering={FadeInDown.duration(300)} style={styles.topRow}>
            <TouchableOpacity
              style={[
                styles.backBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E5EB',
                },
              ]}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
              activeOpacity={0.75}
              accessibilityLabel="Back"
            >
              <Feather name="chevron-left" size={22} color={colors.textPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/about-feedx')}
              activeOpacity={0.85}
              accessibilityLabel="About FEEDX"
            >
              <FeedxAppLogo
                size={42}
                shape="rounded"
                borderWidth={1}
                backgroundColor={isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF'}
                glow
              />
            </TouchableOpacity>
          </Animated.View>

          {/* 2. Welcome Back Headline */}
          <Animated.View entering={FadeInUp.delay(60).duration(350)} style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Sign in to continue your journey
            </Text>
          </Animated.View>

          {/* 3-7. Auth Form Card (FEEDX dark/glass styling) */}
          <Animated.View
            entering={FadeInUp.delay(120).duration(380)}
            style={[
              styles.formCard,
              {
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.8)' : colors.card,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : colors.cardBorder,
              },
            ]}
          >
            {/* 3. Email or Student ID */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Email or Student ID</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: inputBg, borderColor: inputBorder },
                  focusedField === 'email' && styles.inputWrapperFocused,
                ]}
              >
                <Feather
                  name="user"
                  size={18}
                  color={focusedField === 'email' ? colors.primary : colors.textMuted}
                />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="you@example.com or PIN"
                  placeholderTextColor={colors.textMuted}
                  value={identifier}
                  onChangeText={(v) => {
                    setIdentifier(v);
                    if (error) setError('');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  selectionColor={colors.primary}
                />
              </View>
            </View>

            {/* 4. Password */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: inputBg, borderColor: inputBorder },
                  focusedField === 'password' && styles.inputWrapperFocused,
                ]}
              >
                <Feather
                  name="lock"
                  size={18}
                  color={focusedField === 'password' ? colors.primary : colors.textMuted}
                />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (error) setError('');
                  }}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  selectionColor={colors.primary}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 6 }}>
                  <Feather
                    name={showPassword ? 'eye' : 'eye-off'}
                    size={18}
                    color={focusedField === 'password' ? colors.primary : colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* 5. Forgot Password Link */}
              <TouchableOpacity
                style={styles.forgotPasswordTouchable}
                onPress={() => router.push('/forgot-password')}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.forgotPasswordText, { color: colors.primary }]}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            </View>

            {/* 6. Sign In Primary Button */}
            <TouchableOpacity
              style={styles.loginBtn}
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={COLORS.gradientPrimary}
                style={styles.btnGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.btnText}>Sign In</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* 7. Inline Error Banner (matches reference #2 item 7 placement) */}
            {Boolean(error) && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color="#FF8000" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </Animated.View>

          {/* 8. Bottom Activate Account Link */}
          <Animated.View entering={FadeInUp.delay(180).duration(380)} style={styles.bottomRow}>
            <Text style={[styles.bottomPrompt, { color: colors.textMuted }]}>New to FEEDX? </Text>
            <TouchableOpacity
              onPress={() => router.push('/first-time-login')}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.bottomAction, { color: colors.primary }]}>
                Activate account
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <FeedbackModal
        visible={errorModal.visible}
        type="error"
        title={errorModal.title || 'Invalid Credentials'}
        message={errorModal.message}
        onCancel={() => setErrorModal((prev) => ({ ...prev, visible: false }))}
        onRequestClose={() => setErrorModal((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  glowBlob: { position: 'absolute', width: 340, height: 340, borderRadius: 170 },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 30,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14.5,
    fontFamily: FONT_FAMILY.bodyMedium,
    marginTop: 6,
    lineHeight: 20,
  },
  formCard: {
    width: '100%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    ...SHADOWS.medium,
  },
  inputGroup: { gap: 8 },
  label: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.2,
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
    borderColor: '#0055FF',
    backgroundColor: 'rgba(0, 85, 255, 0.08)',
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  forgotPasswordTouchable: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
    marginTop: 2,
  },
  forgotPasswordText: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  loginBtn: {
    height: 54,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    marginTop: 4,
    ...SHADOWS.glow(COLORS.primary),
  },
  btnGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.3,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(220, 38, 38, 0.10)',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.3)',
  },
  errorText: {
    flex: 1,
    color: '#A94300',
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodyBold,
    lineHeight: 18,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 26,
  },
  bottomPrompt: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  bottomAction: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
