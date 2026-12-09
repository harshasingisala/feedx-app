import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { MOTION_DURATIONS, MOTION_EASINGS } from '@/constants/motion';
import { FONT_FAMILY } from '@/constants/theme';

export interface FormInputProps extends TextInputProps {
  label?: string;
  required?: boolean;
  error?: string | null;
  min?: number;
  max?: number;
  showCharCount?: boolean;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  labelStyle?: TextStyle;
  rightIcon?: React.ReactNode;
  onRightIconPress?: () => void;
  helperText?: string;
}

export const FormInput: React.FC<FormInputProps> = ({
  label,
  required = false,
  error,
  min,
  max,
  showCharCount = false,
  containerStyle,
  inputStyle,
  labelStyle,
  rightIcon,
  onRightIconPress,
  helperText,
  value = '',
  onChangeText,
  onFocus,
  onBlur,
  ...props
}) => {
  const currentLength = (value || '').length;
  const { colors, isDark } = useTheme();
  const focusProgress = useSharedValue(0);

  const handleFocus = (e: any) => {
    focusProgress.value = withTiming(1, { duration: MOTION_DURATIONS.fast, easing: MOTION_EASINGS.standard });
    onFocus?.(e);
  };

  const handleBlur = (e: any) => {
    focusProgress.value = withTiming(0, { duration: MOTION_DURATIONS.fast, easing: MOTION_EASINGS.standard });
    onBlur?.(e);
  };

  const animatedWrapperStyle = useAnimatedStyle(() => {
    const isFocused = focusProgress.value > 0.5;
    return {
      borderColor: error
        ? colors.danger
        : isFocused
        ? colors.primary
        : colors.inputBorder,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: focusProgress.value * 0.16,
      shadowRadius: 6,
      elevation: isFocused ? 2 : 0,
    };
  });

  return (
    <View style={[styles.container, containerStyle]}>
      {!!label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.textSecondary }, labelStyle]}>
            {label} {required && <Text style={styles.asterisk}>*</Text>}
          </Text>
          {showCharCount && max ? (
            <Text
              style={[
                styles.charCount,
                { color: colors.textMuted },
                min && currentLength < min ? styles.charCountWarning : null,
                currentLength > max ? styles.charCountError : null,
              ]}
            >
              {currentLength}/{max} {min ? `(min ${min})` : ''}
            </Text>
          ) : null}
        </View>
      )}

      <Animated.View style={[styles.inputWrapper, { backgroundColor: colors.inputBg }, animatedWrapperStyle]}>
        <TextInput
          style={[styles.input, { color: colors.textPrimary }, inputStyle]}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholderTextColor={colors.inputPlaceholder}
          {...props}
        />
        {rightIcon ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onRightIconPress}
            disabled={!onRightIconPress}
          >
            {rightIcon}
          </TouchableOpacity>
        ) : null}
      </Animated.View>

      {!!error ? (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color={colors.danger} style={styles.errorIcon} />
          <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
        </View>
      ) : !!helperText ? (
        <Text style={[styles.helperText, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  asterisk: {
    color: '#A94300',
    fontWeight: '700',
  },
  charCount: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11,
  },
  charCountWarning: {
    color: '#A94300',
  },
  charCountError: {
    color: '#A94300',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 18,
    height: 50,
  },
  inputErrorBorder: {
    borderColor: '#A94300',
  },
  input: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    height: '100%',
  },
  iconBtn: {
    paddingLeft: 8,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    paddingLeft: 6,
  },
  errorIcon: {
    marginRight: 4,
  },
  errorText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 12,
  },
  helperText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    marginTop: 5,
    paddingLeft: 6,
  },
});
