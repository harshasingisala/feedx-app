import React, { useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface FeedxToastProps {
  visible: boolean;
  message: string;
  title?: string;
  tone?: ToastTone;
  duration?: number;
  onDismiss: () => void;
}

const TONE_MAP: Record<ToastTone, { icon: string; color: string; bg: string; border: string }> = {
  success: { icon: 'check-circle', color: '#16A34A', bg: '#E8F8ED', border: '#BBF7D0' },
  error: { icon: 'alert-octagon', color: '#DC2626', bg: '#FEECEC', border: '#FECACA' },
  warning: { icon: 'alert-triangle', color: '#FF8000', bg: '#FFF1E2', border: '#FED7AA' },
  info: { icon: 'info', color: '#0055FF', bg: '#EDF3FF', border: '#DCE9FF' },
};

export function FeedxToast({
  visible,
  message,
  title,
  tone = 'info',
  duration = 3200,
  onDismiss,
}: FeedxToastProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const cfg = TONE_MAP[tone] || TONE_MAP.info;

  useEffect(() => {
    if (!visible || duration <= 0) return;
    const t = setTimeout(onDismiss, duration);
    return () => clearTimeout(t);
  }, [visible, duration, onDismiss, message]);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeInUp.duration(180)}
      exiting={FadeOutUp.duration(150)}
      pointerEvents="box-none"
      style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]}
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onDismiss}
        accessibilityRole="alert"
        style={[
          styles.toast,
          {
            backgroundColor: isDark ? colors.surface : '#FFFFFF',
            borderColor: isDark ? colors.border : cfg.border,
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : cfg.bg }]}>
          <Feather name={cfg.icon as any} size={18} color={cfg.color} />
        </View>
        <View style={styles.textWrap}>
          {!!title && (
            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
              {title}
            </Text>
          )}
          <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={3}>
            {message}
          </Text>
        </View>
        <Feather name="x" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 13,
  },
  message: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 13,
    lineHeight: 18,
  },
});
