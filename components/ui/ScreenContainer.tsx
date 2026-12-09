import React from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { useResponsive } from '@/constants/responsive';
import { useTheme } from '@/context/ThemeContext';
import { useUIStore } from '@/store/useUIStore';
import { StatusBar } from 'expo-status-bar';

interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  gradientColors?: string[];
  statusBarStyle?: 'light' | 'dark' | 'auto';
  maxWidth?: number | null;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  scrollable = true,
  style,
  contentStyle,
  gradientColors,
  statusBarStyle,
  maxWidth,
}) => {
  const { safeTop, safeBottom, horizontalPadding, contentMaxWidth } = useResponsive();
  const { colors } = useTheme();
  const notifyNavScroll = useUIStore((state) => state.notifyNavScroll);
  const resolvedBg = gradientColors?.[0] ?? colors.background;
  const resolvedStatusBar = statusBarStyle ?? colors.statusBar;
  const resolvedMaxWidth = maxWidth === null ? undefined : (maxWidth ?? contentMaxWidth);

  const containerPadding: ViewStyle = {
    paddingTop: safeTop,
    paddingBottom: safeBottom,
    paddingHorizontal: horizontalPadding,
    width: '100%',
    ...(resolvedMaxWidth ? { maxWidth: resolvedMaxWidth, alignSelf: 'center' as const } : {}),
  };

  return (
    <View style={[styles.container, { backgroundColor: resolvedBg }, style]}>
      <StatusBar style={resolvedStatusBar} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {scrollable ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScroll={notifyNavScroll}
            scrollEventThrottle={100}
            contentContainerStyle={[
              styles.scrollContent,
              containerPadding,
              contentStyle,
            ]}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.staticContent, containerPadding, contentStyle]}>
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
};

export default ScreenContainer;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  keyboardView: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
  },
  staticContent: {
    flex: 1,
  },
});
