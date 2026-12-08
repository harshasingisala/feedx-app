import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

const BRANCHES = ['All', 'CSE', 'ECE', 'EEE', 'MECH', 'CIVIL'];
const YEARS = ['All', '1', '2', '3', '4'];
const SECTIONS = ['All', 'A', 'B', 'C'];

interface AdminFilterProps {
  filters: {
    branch: string;
    year: string;
    section: string;
  };
  setFilters: (filters: any) => void;
}

export default function AdminFilter({ filters, setFilters }: AdminFilterProps) {
  const { colors } = useTheme();
  const renderPill = (type: keyof AdminFilterProps['filters'], value: string, label: string) => {
    const active = filters[type] === value;
    return (
      <TouchableOpacity
        key={value}
        onPress={() => setFilters({ ...filters, [type]: value })}
        style={[
          styles.pill,
          { backgroundColor: colors.surface, borderColor: colors.border },
          active && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
        ]}
      >
        <Text
          style={[
            styles.pillText,
            { color: colors.textSecondary },
            active && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold },
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <View style={styles.labelRow}>
           <Feather name="layers" size={14} color={colors.primary} />
           <Text style={[styles.label, { color: colors.textMuted }]}>Select Branch</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {BRANCHES.map(b => renderPill('branch', b, b))}
        </ScrollView>
      </View>

      <View style={styles.row}>
        <View style={[styles.section, { flex: 1 }]}>
          <View style={styles.labelRow}>
             <Feather name="calendar" size={14} color={colors.primary} />
             <Text style={[styles.label, { color: colors.textMuted }]}>Academic Year</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {YEARS.map(y => renderPill('year', y, y))}
          </ScrollView>
        </View>

        <View style={[styles.section, { flex: 1 }]}>
          <View style={styles.labelRow}>
             <Feather name="grid" size={14} color={colors.orange} />
             <Text style={[styles.label, { color: colors.textMuted }]}>Section</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {SECTIONS.map(s => renderPill('section', s, s))}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, marginBottom: 20 },
  section: { gap: 8 },
  row: { flexDirection: 'row', gap: 16 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 4 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', letterSpacing: 0.5 },
  scroll: { gap: 8, paddingLeft: 4 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  pillText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium },
});
