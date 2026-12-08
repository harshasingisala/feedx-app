import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useResponsive } from '@/constants/responsive';

const GradientHeader = ({ title, subtitle }) => {
  const router = useRouter();
  const { safeTop, horizontalPadding, rf } = useResponsive();

  return (
    <LinearGradient
      colors={['#4F46E5', '#3B82F6']}
      style={[styles.header, { paddingTop: safeTop, paddingHorizontal: horizontalPadding }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity 
          style={styles.headerLeft} 
          onPress={() => router.push('/about-feedx')}
          activeOpacity={0.8}
        >
          <Image source={require('../../assets/images/icon.png')} style={styles.logoHeader} contentFit="contain" />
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
    backgroundColor: 'transparent',
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoHeader: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.white,
    opacity: 0.8,
  },
});

export default GradientHeader;
