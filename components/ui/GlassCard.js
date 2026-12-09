import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { COLORS, SHADOWS } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

const GlassCard = ({ children, style }) => {
  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.cardContainer, { backgroundColor: colors.glassBg, borderColor: colors.cardBorder }, style]}>
      {Platform.OS === 'web' ? (
        <View style={[styles.absolute, { backgroundColor: colors.glassBg }]} />
      ) : (
        <BlurView
          style={styles.absolute}
          tint={isDark ? 'dark' : 'light'}
          intensity={35}
          experimentalBlurMethod="dimezisBlurView"
        />
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 22,
    overflow: 'hidden',
    padding: 16,
    borderWidth: 1,
  },
  absolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
  },
});

export default GlassCard;
