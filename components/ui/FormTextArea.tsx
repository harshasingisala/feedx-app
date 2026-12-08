import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export interface FormTextAreaProps extends TextInputProps {
  label?: string;
  required?: boolean;
  error?: string | null;
  min?: number;
  max?: number;
  showCharCount?: boolean;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  labelStyle?: TextStyle;
  height?: number;
}

export const FormTextArea: React.FC<FormTextAreaProps> = ({
  label,
  required = false,
  error,
  min,
  max,
  showCharCount = true,
  containerStyle,
  inputStyle,
  labelStyle,
  height = 112,
  value = '',
  onChangeText,
  ...props
}) => {
  const { colors } = useTheme();
  const currentLength = (value || '').length;

  return (
    <View style={[styles.container, containerStyle]}>
      {!!label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.textSecondary }, labelStyle]}>
            {label} {required && <Text style={[styles.asterisk, { color: colors.danger }]}>*</Text>}
          </Text>
          {showCharCount && max ? (
            <Text
              style={[
                styles.charCount,
                { color: colors.textMuted },
                min && currentLength < min ? { color: colors.orangeDark } : null,
                currentLength > max ? { color: colors.danger } : null,
              ]}
            >
              {currentLength}/{max} {min ? `(min ${min})` : ''}
            </Text>
          ) : null}
        </View>
      )}

      <View
        style={[
          styles.inputWrapper,
          {
            height,
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : colors.inputBorder,
          },
        ]}
      >
        <TextInput
          style={[styles.input, { color: colors.textPrimary }, inputStyle]}
          value={value}
          onChangeText={onChangeText}
          multiline
          textAlignVertical="top"
          placeholderTextColor={colors.inputPlaceholder}
          {...props}
        />
      </View>

      {!!error && (
        <View style={styles.errorRow}>
          <Feather name="alert-circle" size={12} color={colors.danger} style={styles.errorIcon} />
          <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
        </View>
      )}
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
    fontWeight: '700',
  },
  charCount: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11,
  },
  inputWrapper: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    lineHeight: 22,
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
});

export default FormTextArea;
