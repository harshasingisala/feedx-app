import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/context/ThemeContext';
import { useUIStore } from '@/store/useUIStore';

/**
 * Floating capsule background for bottom navigation bars.
 * Animates only the surface background opacity (94% at rest -> 84% while scrolling, ~160ms)
 * so icons and labels rendered above it remain 100% opaque and legible.
 */
export function FloatingTabBarBackground() {
  const { isDark } = useTheme();
  const isNavScrolling = useUIStore((state) => state.isNavScrolling);
  const reducedMotion = useReducedMotion();

  const surfaceOpacity = useSharedValue(isNavScrolling ? 0.84 : 0.94);

  useEffect(() => {
    const target = isNavScrolling ? 0.84 : 0.94;
    surfaceOpacity.value = reducedMotion
      ? target
      : withTiming(target, { duration: 160 });
  }, [isNavScrolling, reducedMotion, surfaceOpacity]);

  const animatedSurfaceStyle = useAnimatedStyle(() => ({
    opacity: surfaceOpacity.value,
  }));

  const surfaceBaseColor = isDark ? '#242424' : '#FFFFFF';
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 85, 255, 0.14)';

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: 33,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor,
        },
      ]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: surfaceBaseColor },
          animatedSurfaceStyle,
        ]}
      />
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={isDark ? 65 : 75}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}
