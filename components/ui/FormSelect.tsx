import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
  TextStyle,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export interface FormSelectProps {
  label?: string;
  required?: boolean;
  options: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
  error?: string | null;
  containerStyle?: ViewStyle;
  labelStyle?: TextStyle;
}

export const FormSelect: React.FC<FormSelectProps> = ({
  label,
  required = false,
  options,
  selectedValue,
  onSelect,
  error,
  containerStyle,
  labelStyle,
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, containerStyle]}>
      {!!label && (
        <Text style={[styles.label, { color: colors.textSecondary }, labelStyle]}>
          {label} {required && <Text style={[styles.asterisk, { color: colors.danger }]}>*</Text>}
        </Text>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.optionsRow}
      >
        {options.map(opt => {
          const isSelected = selectedValue === opt;
          return (
            <TouchableOpacity
              key={opt}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.optionChip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.surface,
                  borderColor: isSelected
                    ? colors.primary
                    : error && !selectedValue
                    ? colors.danger
                    : colors.border,
                },
              ]}
              onPress={() => onSelect(opt)}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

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
  label: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  asterisk: {
    fontWeight: '700',
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionChip: {
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 13.5,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    paddingLeft: 4,
  },
  errorIcon: {
    marginRight: 4,
  },
  errorText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 12,
  },
});

export default FormSelect;
