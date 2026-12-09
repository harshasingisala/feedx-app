import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  GolosText_400Regular,
  GolosText_500Medium,
  GolosText_600SemiBold,
  GolosText_700Bold,
} from '@expo-google-fonts/golos-text';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import 'react-native-reanimated';
import { UserProvider, useUser } from '@/context/UserContext';

// Prevent splash screen from auto-hiding before asset loading and user context initialization
SplashScreen.preventAutoHideAsync().catch(() => { });

// Sanitize verbose logging in production builds to prevent PII leaks and JS bridge overhead
if (!__DEV__) {
  console.log = () => {};
  console.info = () => {};
  console.debug = () => {};
  console.warn = () => {};
}

import { ThemeProvider as CustomThemeProvider, useTheme } from '@/context/ThemeContext';
import { FeedxDialogProvider } from '@/context/DialogContext';
import { FONT_FAMILY } from '@/constants/theme';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { OfflineBanner } from '@/components/OfflineBanner';
import NetInfo from '@react-native-community/netinfo';
import { setupQueryPersistence } from '@/lib/queryPersist';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

// Bind onlineManager to NetInfo
onlineManager.setEventListener(setOnline => {
  return NetInfo.addEventListener(state => {
    setOnline(!!state.isConnected);
  });
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2, // Automatic retries for network failures
      staleTime: 1000 * 60 * 5, // 5 minutes fresh data
      gcTime: 1000 * 60 * 60, // 1 hour garbage collection
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

setupQueryPersistence(queryClient);

function AppContent() {
  const { isDark, colors } = useTheme();
  const { user, globalSettings } = useUser();

  const isMaintenanceMode = globalSettings?.maintenance_mode === true;
  const adminBypass = globalSettings?.admin_bypass_maintenance === true;

  const isBlocked = useMemo(() => {
    if (!isMaintenanceMode) return false;
    if (!user) return false;

    if (isSuperAdminRole(user)) return false;
    if (adminBypass && isAdminRole(user)) {
      return false;
    }
    return true;
  }, [user, isMaintenanceMode, adminBypass]);

  if (isBlocked) {
    return (
      <View style={[styles.blockContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.iconRing, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
          <MaterialCommunityIcons name="cog-sync" size={56} color="#FF8000" />
        </View>
        <Text style={[styles.blockTitle, { color: colors.textPrimary }]}>
          {globalSettings?.maintenance_title || 'System Maintenance'}
        </Text>
        <Text style={[styles.blockDesc, { color: colors.textSecondary }]}>
          {globalSettings?.maintenance_description || 'We are optimizing database indexes and syncing services. Please try again later.'}
        </Text>
        <View style={[styles.etaBadge, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
          <Feather name="clock" size={14} color={colors.orangeDark} />
          <Text style={[styles.etaText, { color: colors.orangeDark }]}>
            Expected offline duration: {globalSettings?.maintenance_expected_time || '2 Hours'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
          animationDuration: 240,
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="terms-conditions" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="login" />
        <Stack.Screen name="first-time-login" />
        <Stack.Screen name="create-password" />
        <Stack.Screen name="activation-success" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="opportunity-detail" options={{ presentation: 'card' }} />
        <Stack.Screen name="event-detail" options={{ presentation: 'card' }} />
        <Stack.Screen name="event-feedback" options={{ presentation: 'card' }} />
        <Stack.Screen name="colleges" options={{ presentation: 'card' }} />
        <Stack.Screen name="college-detail" options={{ presentation: 'card' }} />
        <Stack.Screen name="bookmarks" options={{ presentation: 'card' }} />
        <Stack.Screen name="custom-link" options={{ presentation: 'card' }} />
        <Stack.Screen name="join-us" options={{ presentation: 'card' }} />
        <Stack.Screen name="report-bug" options={{ presentation: 'card' }} />
        <Stack.Screen name="profile-edit" options={{ presentation: 'card' }} />
        <Stack.Screen name="profile-setup" options={{ presentation: 'card' }} />
        <Stack.Screen name="admin-issues" options={{ presentation: 'card' }} />
        <Stack.Screen name="community" options={{ presentation: 'card' }} />
        <Stack.Screen name="innovation" options={{ presentation: 'card' }} />
        <Stack.Screen name="institutional-settings" options={{ presentation: 'card' }} />
        <Stack.Screen name="account-deletion" options={{ presentation: 'card' }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', animation: 'slide_from_bottom', animationDuration: 220 }} />
        <Stack.Screen name="stay-in-loop" options={{ presentation: 'modal', animation: 'slide_from_bottom', animationDuration: 220 }} />
        <Stack.Screen name="support" options={{ presentation: 'card' }} />
        <Stack.Screen name="about-feedx" options={{ presentation: 'card' }} />
        <Stack.Screen name="all-features" options={{ presentation: 'card' }} />
        <Stack.Screen name="roadmap" options={{ presentation: 'card' }} />
        <Stack.Screen name="rewards" options={{ presentation: 'card' }} />
        <Stack.Screen name="leaderboard" options={{ presentation: 'card' }} />
        <Stack.Screen name="daily-quiz" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="daily-quiz-result" options={{ presentation: 'card' }} />
        <Stack.Screen name="quick-learn-detail" options={{ presentation: 'card' }} />
        <Stack.Screen name="certificate-view" options={{ presentation: 'card' }} />
        <Stack.Screen name="verify-qr" options={{ presentation: 'card' }} />
        <Stack.Screen name="super-admin" options={{ animation: 'fade' }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="community/post/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="daily-challenges/index" options={{ presentation: 'card' }} />
        <Stack.Screen name="daily-challenges/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="daily-challenges/history" options={{ presentation: 'card' }} />
        <Stack.Screen name="student/ticket" options={{ presentation: 'card' }} />
        <Stack.Screen name="tools/id-generator" options={{ presentation: 'card' }} />
        <Stack.Screen name="tools/percentage" options={{ presentation: 'card' }} />
      </Stack>
      <StatusBar style={colors.statusBar} />
    </ThemeProvider>
  );
}

import { GamificationProvider } from '@/context/GamificationContext';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    GolosText_400Regular,
    GolosText_500Medium,
    GolosText_600SemiBold,
    GolosText_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <CustomThemeProvider>
            <FeedxDialogProvider>
              <UserProvider>
                <GamificationProvider>
                  <OfflineBanner />
                  <AppContent />
                </GamificationProvider>
              </UserProvider>
            </FeedxDialogProvider>
          </CustomThemeProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  blockContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  iconRing: { width: 104, height: 104, borderRadius: 52, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  blockTitle: { fontFamily: FONT_FAMILY.heading, fontSize: 24, textAlign: 'center', marginBottom: 12 },
  blockDesc: { fontFamily: FONT_FAMILY.body, fontSize: 14, textAlign: 'center', lineHeight: 22, paddingHorizontal: 12, marginBottom: 28 },
  etaBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
  etaText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 12 }
});
