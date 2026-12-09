import React from 'react';
import { View, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export interface FeedxTokenProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  customSize?: number;
  showGlow?: boolean;
}

const SIZES = {
  sm: { diameter: 18, iconSize: 11, borderWidth: 1 },
  md: { diameter: 26, iconSize: 15, borderWidth: 1.5 },
  lg: { diameter: 44, iconSize: 24, borderWidth: 2 },
  xl: { diameter: 72, iconSize: 38, borderWidth: 3 },
};

export function FeedxToken({ size = 'md', customSize, showGlow = false }: FeedxTokenProps) {
  const config = SIZES[size] || SIZES.md;
  const diameter = customSize || config.diameter;
  const iconSize = customSize ? Math.round(customSize * 0.55) : config.iconSize;
  const borderWidth = customSize ? Math.max(1, Math.round(customSize * 0.06)) : config.borderWidth;

  return (
    <View
      style={[
        styles.tokenContainer,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
        },
        showGlow && styles.glowShadow,
      ]}
    >
      <View
        style={[
          styles.outerRing,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            borderWidth: borderWidth,
            borderColor: '#FFF1E2',
            backgroundColor: '#FF8000',
          },
        ]}
      >
        <View
          style={[
            styles.innerCore,
            {
              width: diameter - borderWidth * 3.5,
              height: diameter - borderWidth * 3.5,
              borderRadius: (diameter - borderWidth * 3.5) / 2,
              backgroundColor: '#FF8000',
            },
          ]}
        >
          <MaterialCommunityIcons
            name="alpha-f-circle"
            size={iconSize}
            color="#FFFFFF"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tokenContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowShadow: {
    shadowColor: '#FF8000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  outerRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCore: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 241, 229, 0.55)',
  },
});

export default FeedxToken;
