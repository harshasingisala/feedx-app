import React, { useCallback } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING } from '@/constants/theme';
import { getSafeTopPadding } from '@/constants/responsive';
import { useTheme } from '@/context/ThemeContext';

export default function AuthShell({
  title,
  subtitle,
  children,
  showBack = true,
  onBack,
  headerIcon,
  centeredHeader = false,
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const handleBackPress = () => {
        if (onBack) {
          onBack();
          return true;
        }
        if (router.canGoBack()) {
          router.back();
          return true;
        }
        router.replace('/login');
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
      return () => sub.remove();
    }, [onBack, router])
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={COLORS.gradientHome} style={StyleSheet.absoluteFill} />}
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          { top: -90, left: -80, backgroundColor: COLORS.primaryGlow, opacity: isDark ? 0.22 : 0.08 },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          { bottom: -90, right: -80, backgroundColor: COLORS.purpleLight, opacity: isDark ? 0.16 : 0.06 },
        ]}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: getSafeTopPadding(insets.top, 8),
              paddingBottom: Math.max(insets.bottom + 24, 32),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {showBack ? (
            <View style={styles.topBar}>
              <TouchableOpacity
                style={[
                  styles.backBtnCircle,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0',
                  },
                ]}
                onPress={onBack || (() => (router.canGoBack() ? router.back() : router.replace('/login')))}
                activeOpacity={0.75}
                accessibilityLabel="Go back"
              >
                <Feather name="chevron-left" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={[styles.header, centeredHeader && styles.headerCentered]}>
            {headerIcon ? <View style={styles.headerIconWrap}>{headerIcon}</View> : null}
            <Text style={[styles.title, { color: colors.textPrimary }, centeredHeader && styles.centeredText]}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: colors.textSecondary }, centeredHeader && styles.centeredText]}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.78)' : colors.card,
                borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : colors.cardBorder,
              },
            ]}
          >
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  glow: { position: 'absolute', width: 280, height: 280, borderRadius: 140 },
  scroll: { flexGrow: 1, paddingHorizontal: SPACING.lg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  backBtnCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { marginBottom: SPACING.lg },
  headerCentered: { alignItems: 'center' },
  headerIconWrap: { marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { marginTop: 8, fontSize: 14, lineHeight: 20, maxWidth: 320 },
  centeredText: { textAlign: 'center' },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    gap: 16,
  },
});
