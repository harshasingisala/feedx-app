import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONT_FAMILY } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { useRouter } from 'expo-router';
import { useResponsive } from '@/constants/responsive';
import { FeedxBrandMark } from './FeedxBrandMark';

const GradientHeader = ({ title, subtitle }) => {
  const router = useRouter();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, rf } = useResponsive();

  return (
    <LinearGradient
      colors={[colors.primary, colors.pressedBlue]}
      style={[styles.header, { paddingTop: safeTop, paddingHorizontal: horizontalPadding }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity 
          style={styles.headerLeft} 
          onPress={() => router.push('/about-feedx')}
          activeOpacity={0.8}
        >
          <FeedxBrandMark variant="fx" tone="white" size={26} />
        </TouchableOpacity>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { fontSize: rf(24) }]} numberOfLines={2}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { fontSize: rf(14) }]} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerLeft: {
    width: 44,
    height: 44,
    marginRight: 12,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  title: {
    fontSize: 28,
    fontFamily: FONT_FAMILY.heading,
    color: COLORS.white,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.body,
    color: COLORS.white,
    opacity: 0.86,
  },
});

export default GradientHeader;
