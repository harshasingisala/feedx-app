import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_SCALE } from '@/constants/motion';
import { FONT_FAMILY } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'orange'
  | 'danger'
  | 'destructive'
  | 'ghost'
  | 'text';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  success?: boolean;
  successTitle?: string;
  disabled?: boolean;
  selected?: boolean;
  compact?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  variant?: ButtonVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  fullWidth?: boolean;
  accessibilityLabel?: string;
}

export const PrimaryButton: React.FC<ButtonProps> = ({
  title,
  onPress,
  loading = false,
  success = false,
  successTitle,
  disabled = false,
  selected = false,
  compact = false,
  icon,
  variant = 'primary',
  style,
  textStyle,
  fullWidth = true,
  accessibilityLabel,
}) => {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);

  const isDanger = variant === 'danger' || variant === 'destructive';
  const isGhost = variant === 'ghost' || variant === 'text';
  const isSecondary = variant === 'secondary';
  const isTertiary = variant === 'tertiary';
  const isOrange = variant === 'orange';

  const height = compact ? 40 : 50;
  const radius = height / 2;
  const horizontalPad = compact ? 16 : 22;

  const handlePressIn = () => {
    if (disabled || loading || success) return;
    scale.value = withTiming(MOTION_SCALE.buttonPress, {
      duration: MOTION_DURATIONS.micro,
      easing: MOTION_EASINGS.press,
    });
  };

  const handlePressOut = () => {
    if (disabled || loading || success) return;
    scale.value = withTiming(1, {
      duration: MOTION_DURATIONS.micro,
      easing: MOTION_EASINGS.standard,
    });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bgColor = success
    ? colors.primary
    : isDanger
    ? colors.danger
    : isOrange
    ? colors.orange
    : isSecondary
    ? selected
      ? colors.activeBlueLens
      : colors.blueTint
    : isTertiary
    ? colors.surface
    : isGhost
    ? 'transparent'
    : selected
    ? colors.pressedBlue
    : colors.primary;

  const borderColor = isSecondary
    ? isDark
      ? 'rgba(11, 99, 246, 0.35)'
      : '#DCE9FF'
    : isTertiary
    ? colors.border
    : 'transparent';

  const fgColor = success
    ? '#FFFFFF'
    : isDanger
    ? '#FFFFFF'
    : isOrange
    ? '#101626'
    : isSecondary
    ? colors.primary
    : isTertiary
    ? colors.textPrimary
    : isGhost
    ? colors.primary
    : '#FFFFFF';

  const displayTitle = success ? successTitle || `${title} ✓` : title;
  const iconSize = compact ? 16 : 20;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { borderRadius: radius },
        fullWidth && styles.fullWidth,
        (disabled || loading) && !success && styles.disabled,
        animatedStyle,
        style,
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading || success}
        activeOpacity={0.82}
        delayPressIn={0}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || displayTitle}
        accessibilityState={{ disabled: disabled || loading, selected }}
        style={[
          styles.buttonBase,
          {
            minHeight: height,
            borderRadius: radius,
            paddingHorizontal: horizontalPad,
            backgroundColor: bgColor,
            borderColor,
            borderWidth: isSecondary || isTertiary ? 1 : 0,
          },
        ]}
      >
        <View style={styles.contentRow}>
          {loading ? (
            <ActivityIndicator
              color={fgColor}
              size="small"
              style={styles.icon}
            />
          ) : success ? (
            <Feather
              name="check-circle"
              size={iconSize}
              color={fgColor}
              style={styles.icon}
            />
          ) : icon ? (
            <Feather
              name={icon}
              size={iconSize}
              color={fgColor}
              style={styles.icon}
            />
          ) : null}
          <Text
            style={[
              compact ? styles.compactText : styles.btnText,
              { color: fgColor },
              textStyle,
            ]}
            numberOfLines={1}
            allowFontScaling={true}
          >
            {displayTitle}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const Button = PrimaryButton;

export interface IconButtonProps {
  icon: keyof typeof Feather.glyphMap;
  onPress: () => void;
  size?: number;
  iconSize?: number;
  variant?: 'surface' | 'blue' | 'orange' | 'ghost';
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onPress,
  size = 44,
  iconSize = 20,
  variant = 'surface',
  accessibilityLabel,
  style,
  disabled = false,
}) => {
  const { colors } = useTheme();
  const bg =
    variant === 'blue'
      ? colors.blueTint
      : variant === 'orange'
      ? colors.orangeTint
      : variant === 'ghost'
      ? 'transparent'
      : colors.surface;
  const fg =
    variant === 'blue'
      ? colors.primary
      : variant === 'orange'
      ? colors.orangeDark
      : colors.textPrimary;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderWidth: variant === 'ghost' ? 0 : 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        },
        disabled && styles.disabled,
        style,
      ]}
    >
      <Feather name={icon} size={iconSize} color={fg} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
  },
  fullWidth: {
    width: '100%',
  },
  buttonBase: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 8,
  },
  btnText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
    includeFontPadding: false,
  },
  compactText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    includeFontPadding: false,
  },
  disabled: {
    opacity: 0.5,
  },
});

export default PrimaryButton;
