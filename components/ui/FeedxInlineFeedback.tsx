import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export type InlineFeedbackTone = 'loading' | 'success' | 'error' | 'warning' | 'offline' | 'info';

export interface FeedxInlineFeedbackProps {
  tone: InlineFeedbackTone;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

const TONE_MAP: Record<Exclude<InlineFeedbackTone, 'loading'>, { icon: string; color: string; bg: string; border: string }> = {
  success: { icon: 'check-circle', color: '#16A34A', bg: '#E8F8ED', border: '#BBF7D0' },
  error: { icon: 'alert-octagon', color: '#DC2626', bg: '#FEECEC', border: '#FECACA' },
  warning: { icon: 'alert-triangle', color: '#FF8000', bg: '#FFF1E2', border: '#FED7AA' },
  offline: { icon: 'wifi-off', color: '#FF8000', bg: '#FFF1E2', border: '#FED7AA' },
  info: { icon: 'info', color: '#0055FF', bg: '#EDF3FF', border: '#DCE9FF' },
};

export function FeedxInlineFeedback({
  tone,
  title,
  message,
  actionLabel,
  onAction,
  style,
}: FeedxInlineFeedbackProps) {
  const { colors, isDark } = useTheme();
  const isLoading = tone === 'loading';
  const cfg = isLoading ? TONE_MAP.info : TONE_MAP[tone];

  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      style={[
        styles.container,
        {
          backgroundColor: isDark ? colors.surface : cfg.bg,
          borderColor: isDark ? colors.border : cfg.border,
        },
        style,
      ]}
    >
      <View style={styles.iconSlot}>
        {isLoading ? (
          <ActivityIndicator size="small" color="#0055FF" />
        ) : (
          <Feather name={cfg.icon as any} size={18} color={cfg.color} />
        )}
      </View>
      <View style={styles.content}>
        {!!title && (
          <Text style={[styles.title, { color: isDark ? colors.textPrimary : cfg.color }]}>
            {title}
          </Text>
        )}
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      </View>
      {!!actionLabel && !!onAction && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onAction}
          accessibilityRole="button"
          style={[styles.actionBtn, { backgroundColor: '#0055FF' }]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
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
  actionBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
