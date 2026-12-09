import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme as useDeviceColorScheme, Appearance } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  card: string;
  cardElevated: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  pressedBlue: string;
  primaryLight: string;
  blueTint: string;
  activeBlueLens: string;
  orange: string;
  orangeSecondary: string;
  orangeTint: string;
  orangeDark: string;
  success: string;
  successTint: string;
  successText: string;
  danger: string;
  dangerTint: string;
  dangerText: string;
  secondary: string;
  accent: string;
  border: string;
  borderStrong: string;
  inputBg: string;
  inputBorder: string;
  inputPlaceholder: string;
  glassBg: string;
  statusBar: 'light' | 'dark';
  navBg: string;
  tabActive: string;
  tabInactive: string;
  skeletonBg: string;
}

export const DARK_THEME_COLORS: ThemeColors = {
  background: '#171717',
  surface: '#242424',
  card: '#242424',
  cardElevated: '#2C2C2C',
  cardBorder: 'rgba(255, 255, 255, 0.10)',
  textPrimary: '#FFFFFF',
  textSecondary: '#C8C8C8',
  textMuted: '#9CA3AF',
  primary: '#0055FF',
  primaryText: '#75A5FF',
  pressedBlue: '#0044CC',
  primaryLight: 'rgba(0, 85, 255, 0.18)',
  blueTint: 'rgba(0, 85, 255, 0.16)',
  activeBlueLens: 'rgba(0, 85, 255, 0.26)',
  orange: '#FF8000',
  orangeSecondary: '#FFA347',
  orangeTint: 'rgba(255, 128, 0, 0.16)',
  orangeDark: '#FFA347',
  success: '#16A34A',
  successTint: 'rgba(22, 163, 74, 0.16)',
  successText: '#4ADE80',
  danger: '#DC2626',
  dangerTint: 'rgba(220, 38, 38, 0.16)',
  dangerText: '#F87171',
  secondary: '#FF8000',
  accent: '#FF8000',
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  inputBg: '#242424',
  inputBorder: 'rgba(255, 255, 255, 0.14)',
  inputPlaceholder: '#9CA3AF',
  glassBg: 'rgba(36, 36, 36, 0.94)',
  statusBar: 'light',
  navBg: 'rgba(36, 36, 36, 0.94)',
  tabActive: '#75A5FF',
  tabInactive: '#9CA3AF',
  skeletonBg: 'rgba(255, 255, 255, 0.08)',
};

export const LIGHT_THEME_COLORS: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F5F6F8',
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  cardBorder: '#E2E5EB',
  textPrimary: '#111111',
  textSecondary: '#525866',
  textMuted: '#6B7280',
  primary: '#0055FF',
  primaryText: '#0055FF',
  pressedBlue: '#0044CC',
  primaryLight: '#EDF3FF',
  blueTint: '#EDF3FF',
  activeBlueLens: '#DCE9FF',
  orange: '#FF8000',
  orangeSecondary: '#FFA347',
  orangeTint: '#FFF1E2',
  orangeDark: '#B45309',
  success: '#16A34A',
  successTint: '#E8F8ED',
  successText: '#166534',
  danger: '#DC2626',
  dangerTint: '#FEECEC',
  dangerText: '#B91C1C',
  secondary: '#FF8000',
  accent: '#FF8000',
  border: '#E2E5EB',
  borderStrong: '#CBD5E1',
  inputBg: '#FFFFFF',
  inputBorder: '#E2E5EB',
  inputPlaceholder: '#6B7280',
  glassBg: 'rgba(255, 255, 255, 0.94)',
  statusBar: 'dark',
  navBg: 'rgba(255, 255, 255, 0.94)',
  tabActive: '#0055FF',
  tabInactive: '#525866',
  skeletonBg: '#F5F6F8',
};

interface ThemeContextType {
  themeMode: ThemeMode;
  activeTheme: ResolvedTheme;
  isDark: boolean;
  colors: ThemeColors;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const THEME_STORAGE_KEY = 'feedx_app_theme_preference_v25';

const ThemeContext = createContext<ThemeContextType>({
  themeMode: 'light',
  activeTheme: 'light',
  isDark: false,
  colors: LIGHT_THEME_COLORS,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const deviceColorScheme = useDeviceColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');

  const loadSavedTheme = async () => {
    try {
      const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setThemeModeState(saved as ThemeMode);
      }
    } catch (e) {
      console.warn('Failed to load theme preference:', e);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSavedTheme();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (e) {
      console.warn('Failed to save theme preference:', e);
    }
  }, []);

  // Resolve active theme based on selected themeMode and device settings (defaults to Light)
  let activeTheme: ResolvedTheme = 'light';
  if (themeMode === 'system') {
    activeTheme = deviceColorScheme === 'dark' ? 'dark' : 'light';
  } else {
    activeTheme = themeMode;
  }

  const toggleTheme = useCallback(() => {
    const nextMode: ThemeMode = activeTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(nextMode);
  }, [activeTheme, setThemeMode]);

  const isDark = activeTheme === 'dark';
  const colors = isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;

  const value = useMemo(
    () => ({
      themeMode,
      activeTheme,
      isDark,
      colors,
      toggleTheme,
      setThemeMode,
    }),
    [themeMode, activeTheme, isDark, colors, toggleTheme, setThemeMode]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
