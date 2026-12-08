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
  primaryLight: string;
  blueTint: string;
  orange: string;
  orangeSecondary: string;
  orangeTint: string;
  orangeDark: string;
  danger: string;
  dangerTint: string;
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
  background: '#0F172A',
  surface: '#111827',
  card: '#1E293B',
  cardElevated: '#243047',
  cardBorder: 'rgba(255, 255, 255, 0.08)',
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(255, 255, 255, 0.72)',
  textMuted: 'rgba(255, 255, 255, 0.48)',
  primary: '#3D83F6',
  primaryLight: 'rgba(61, 131, 246, 0.16)',
  blueTint: 'rgba(61, 131, 246, 0.14)',
  orange: '#FA7416',
  orangeSecondary: '#FABD22',
  orangeTint: 'rgba(250, 116, 22, 0.14)',
  orangeDark: '#FDBA74',
  danger: '#F87171',
  dangerTint: 'rgba(239, 68, 68, 0.15)',
  secondary: '#FA7416',
  accent: '#FA7416',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.15)',
  inputBg: 'rgba(255, 255, 255, 0.04)',
  inputBorder: 'rgba(255, 255, 255, 0.10)',
  inputPlaceholder: 'rgba(255, 255, 255, 0.38)',
  glassBg: 'rgba(15, 23, 42, 0.88)',
  statusBar: 'light',
  navBg: 'rgba(15, 23, 42, 0.92)',
  tabActive: '#3D83F6',
  tabInactive: '#94A3B8',
  skeletonBg: 'rgba(255, 255, 255, 0.08)',
};

export const LIGHT_THEME_COLORS: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F9FAFB',
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  cardBorder: '#E5E7EB',
  textPrimary: '#101626',
  textSecondary: '#525866',
  textMuted: '#6B7280',
  primary: '#3D83F6',
  primaryLight: '#F0F5FF',
  blueTint: '#F0F5FF',
  orange: '#FA7416',
  orangeSecondary: '#FABD22',
  orangeTint: '#FFF1E5',
  orangeDark: '#A94300',
  danger: '#EF4444',
  dangerTint: '#FEF2F2',
  secondary: '#FA7416',
  accent: '#FA7416',
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',
  inputBg: '#FFFFFF',
  inputBorder: '#E5E7EB',
  inputPlaceholder: '#9CA3AF',
  glassBg: 'rgba(255, 255, 255, 0.90)',
  statusBar: 'dark',
  navBg: 'rgba(255, 255, 255, 0.92)',
  tabActive: '#3D83F6',
  tabInactive: '#525866',
  skeletonBg: '#F3F4F6',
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

  useEffect(() => {
    loadSavedTheme();
  }, []);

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
