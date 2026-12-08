import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  TextInput,
  ActivityIndicator,
  TextProps,
  TouchableOpacityProps,
  ViewProps,
  TextInputProps,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useResponsive, MIN_TOUCH_SIZE } from '@/constants/responsive';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export interface ResponsiveTextProps extends TextProps {
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800' | '900';
  color?: string;
  align?: 'left' | 'center' | 'right';
  children: React.ReactNode;
}

export function ResponsiveText({
  size = 14,
  weight = '400',
  color,
  align = 'left',
  style,
  children,
  numberOfLines,
  adjustsFontSizeToFit = true,
  minimumFontScale = 0.75,
  ...rest
}: ResponsiveTextProps) {
  const { rf } = useResponsive();
  const { colors } = useTheme();
  const fontFamily =
    weight === '900' || weight === '800'
      ? FONT_FAMILY.display
      : weight === '700'
      ? FONT_FAMILY.heading
      : weight === '600'
      ? FONT_FAMILY.bodySemiBold
      : weight === '500'
      ? FONT_FAMILY.bodyMedium
      : FONT_FAMILY.body;
  return (
    <Text
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={minimumFontScale}
      style={[
        {
          fontSize: rf(size),
          fontFamily,
          color: color ?? colors.textPrimary,
          textAlign: align,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}

export interface ResponsiveButtonProps extends TouchableOpacityProps {
  title: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  icon?: React.ReactNode;
}

export function ResponsiveButton({
  title,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
  style,
  onPress,
  ...rest
}: ResponsiveButtonProps) {
  const { rs } = useResponsive();
  const { colors } = useTheme();
  const getBackgroundColor = () => {
    if (disabled) return colors.border;
    if (variant === 'secondary') return colors.orange;
    if (variant === 'danger') return colors.danger;
    if (variant === 'outline') return 'transparent';
    return colors.primary;
  };

  const getBorderColor = () => {
    if (variant === 'outline') return colors.primary;
    return 'transparent';
  };

  const textColor = disabled
    ? colors.textMuted
    : variant === 'outline'
    ? colors.primary
    : '#FFFFFF';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderWidth: variant === 'outline' ? 1.5 : 0,
          minHeight: Math.max(48, MIN_TOUCH_SIZE),
          paddingHorizontal: rs(20),
          paddingVertical: rs(12),
          borderRadius: RADIUS.button,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? <View style={{ marginRight: rs(8) }}>{icon}</View> : null}
          <ResponsiveText
            size={15}
            weight="700"
            color={textColor}
            align="center"
          >
            {title}
          </ResponsiveText>
        </View>
      )}
    </TouchableOpacity>
  );
}

export interface ResponsiveCardProps extends ViewProps {
  children: React.ReactNode;
}

export function ResponsiveCard({ children, style, ...rest }: ResponsiveCardProps) {
  const { rs } = useResponsive();
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
          padding: rs(16),
          borderRadius: RADIUS.card,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

export interface ResponsiveInputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function ResponsiveInput({
  label,
  error,
  leftIcon,
  rightIcon,
  style,
  ...rest
}: ResponsiveInputProps) {
  const { rf, rs } = useResponsive();
  const { colors } = useTheme();
  return (
    <View style={styles.inputContainer}>
      {label ? (
        <ResponsiveText size={12} weight="600" color={colors.textSecondary} style={{ marginBottom: rs(6) }}>
          {label}
        </ResponsiveText>
      ) : null}
      <View
        style={[
          styles.inputWrapper,
          {
            height: Math.max(48, MIN_TOUCH_SIZE, rs(48)),
            borderRadius: RADIUS.input,
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : colors.inputBorder,
          },
        ]}
      >
        {leftIcon ? <View style={{ marginLeft: rs(14) }}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={colors.inputPlaceholder}
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              fontFamily: FONT_FAMILY.body,
              fontSize: rf(14),
              paddingHorizontal: rs(14),
            },
            style,
          ]}
          {...rest}
        />
        {rightIcon ? <View style={{ marginRight: rs(14) }}>{rightIcon}</View> : null}
      </View>
      {error ? (
        <ResponsiveText size={11} weight="600" color={colors.danger} style={{ marginTop: rs(4) }}>
          {error}
        </ResponsiveText>
      ) : null}
    </View>
  );
}

export interface ResponsiveScreenProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: any;
}

export function ResponsiveScreen({ children, scrollable = true, style }: ResponsiveScreenProps) {
  const { rs, contentMaxWidth, isTabletOrLarger } = useResponsive();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {scrollable ? (
          <ScrollView
            contentContainerStyle={[
              { padding: rs(16) },
              isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
              style,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View
            style={[
              { flex: 1, padding: rs(16) },
              isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
              style,
            ]}
          >
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  inputContainer: {
    marginBottom: 14,
    width: '100%',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    color: '#FFF',
  },
});
