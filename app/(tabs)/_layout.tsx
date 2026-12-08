import { Tabs, Redirect, useRouter, usePathname, useFocusEffect, useNavigation } from 'expo-router';
import React, { useEffect, useCallback } from 'react';
import { StyleSheet, Platform, BackHandler, Alert, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT_FAMILY } from '@/constants/theme';
import {
  Home,
  GraduationCap,
  Users,
  Compass,
  User,
  ShieldCheck,
  LayoutGrid,
} from 'lucide-react-native';
import HapticTab from '@/components/haptic-tab';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { isAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';

type TabIconName = 'home' | 'college' | 'community' | 'explore' | 'profile' | 'shield-check' | 'grid';

interface TabIconProps {
  icon: TabIconName;
  focused: boolean;
}

const TabIcon = React.memo(function TabIcon({ icon, focused }: TabIconProps) {
  const { colors, isDark } = useTheme();
  const scaleProgress = useSharedValue(focused ? 1.05 : 1);

  useEffect(() => {
    scaleProgress.value = withSpring(focused ? 1.05 : 1, {
      damping: 18,
      stiffness: 380,
    });
  }, [focused, scaleProgress]);

  const animatedBoxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleProgress.value }],
    backgroundColor: focused
      ? colors.activeBlueLens
      : 'transparent',
    borderColor: focused
      ? isDark
        ? 'rgba(11, 99, 246, 0.36)'
        : 'rgba(11, 99, 246, 0.16)'
      : 'transparent',
  }));

  const iconColor = focused ? colors.primary : colors.tabInactive;
  const strokeWidth = focused ? 2.2 : 1.85;
  const size = 22;

  const renderLucide = () => {
    switch (icon) {
      case 'home':
        return <Home size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'college':
        return <GraduationCap size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'community':
        return <Users size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'explore':
        return <Compass size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'profile':
        return <User size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'shield-check':
        return <ShieldCheck size={size} color={iconColor} strokeWidth={strokeWidth} />;
      case 'grid':
      default:
        return <LayoutGrid size={size} color={iconColor} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <Animated.View style={[styles.iconBox, animatedBoxStyle]}>
      {renderLucide()}
    </Animated.View>
  );
});

export default function TabLayout() {
  const { user, booting, mustChangePassword, globalSettings } = useUser();
  const isAdmin = isAdminRole(user);

  const pathname = usePathname();
  const queryClient = useQueryClient();

  const oppEnabled = globalSettings?.opportunity_module_enabled !== false;
  const resEnabled = globalSettings?.resource_module_enabled !== false;
  const evtEnabled = globalSettings?.event_module_enabled !== false;

  // Phase 9: Navigation Optimization (Preloading missing caches once per session)
  useEffect(() => {
    if (!user?.id || isAdmin) return;

    const prefetchData = async () => {
      try {
        if (oppEnabled && !queryClient.getQueryData(['opportunities'])) {
          queryClient.prefetchQuery({
            queryKey: ['opportunities'],
            queryFn: async () => {
              const { data } = await supabase.from('opportunities').select('id, title, company, company_logo, type, location, stipend, duration, deadline, created_at').order('created_at', { ascending: false }).limit(20);
              return data || [];
            },
            staleTime: 1000 * 60 * 10
          });
        }

        if (resEnabled && !queryClient.getQueryData(['resources'])) {
          queryClient.prefetchQuery({
            queryKey: ['resources'],
            queryFn: async () => {
              const { data } = await supabase.from('resources').select('id, title, file_url, type, created_at, uploaded_by').order('created_at', { ascending: false }).limit(20);
              return data || [];
            },
            staleTime: 1000 * 60 * 10
          });
        }

        if (evtEnabled && !queryClient.getQueryData(['events'])) {
          queryClient.prefetchQuery({
            queryKey: ['events'],
            queryFn: async () => {
              const { data } = await supabase.from('events').select('id, title, description, category, event_type, location, venue, start_date, end_date, banner_url, created_at').eq('status', 'Published').order('created_at', { ascending: false }).limit(20);
              return data || [];
            },
            staleTime: 1000 * 60 * 10
          });
        }
      } catch (e) {
        console.warn('Prefetching failed quietly:', e);
      }
    };

    const timeout = setTimeout(prefetchData, 800);
    return () => clearTimeout(timeout);
  }, [user?.id, isAdmin, oppEnabled, resEnabled, evtEnabled, queryClient]);

  const router = useRouter();
  const navigation = useNavigation<any>();
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;

      const onBackPress = () => {
        const cleanPath = String(pathname || '/');
        const isHomeRoot =
          cleanPath === '/' ||
          cleanPath === '/(tabs)' ||
          cleanPath === '/index' ||
          cleanPath === '/(tabs)/index';
        const isAdminRoot =
          isAdmin && (cleanPath === '/admin' || cleanPath === '/(tabs)/admin');
        const isAdminSubpage =
          cleanPath.startsWith('/admin/') || cleanPath.startsWith('/(tabs)/admin/');

        const tabState = navigation?.getState?.();

        if (isAdminSubpage) {
          const adminRoute = Array.isArray(tabState?.routes)
            ? tabState.routes.find((r: any) => r.name === 'admin')
            : null;
          const adminStackLen = Array.isArray(adminRoute?.state?.routes)
            ? adminRoute.state.routes.length
            : 0;
          if (adminStackLen > 1 && router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)/admin' as any);
          }
          return true;
        }

        const tabHistoryLen = Array.isArray(tabState?.history) ? tabState.history.length : 0;
        if (!isHomeRoot && !isAdminRoot && tabHistoryLen > 1) {
          navigation.goBack();
          return true;
        }

        if (!isHomeRoot && !isAdminRoot) {
          router.replace((isAdmin ? '/(tabs)/admin' : '/(tabs)') as any);
          return true;
        }

        Alert.alert(
          'Exit FEEDX?',
          'Are you sure you want to exit the application?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => {} },
            { text: 'Exit', style: 'destructive', onPress: () => BackHandler.exitApp() },
          ],
          { cancelable: true }
        );
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [pathname, router, navigation, isAdmin])
  );

  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, isSmallPhone, isTabletOrLarger } = useResponsive();

  if (booting) {
    return null;
  }

  if (!user || !user.id) {
    return <Redirect href="/login" />;
  }

  if (mustChangePassword) {
    return <Redirect href="/change-password" />;
  }

  // Floating navigation capsule: height 66dp, radius 33dp, inset 12dp, bottom safe-area + 8dp
  const safeBottom = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8);
  const tabHeight = 66;
  const sideInset = isTabletOrLarger ? Math.max((width - 560) / 2, 16) : 12;

  // Expo Router 58 redirects focused tabs with `href: null` back to `index`;
  // hiding via tabBarButton + display:'none' keeps deep-linked tab routes reachable.
  const hiddenTabOptions = {
    tabBarButton: () => null,
    tabBarItemStyle: { display: 'none' as const },
  };

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarButton: (props: any) => <HapticTab {...props} />,
        tabBarShowLabel: true,
        tabBarBackground: () => (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: 33,
                overflow: 'hidden',
                backgroundColor: colors.navBg,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            {Platform.OS !== 'web' && (
              <BlurView
                intensity={55}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            )}
          </View>
        ),
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.bodyMedium,
          fontSize: isSmallPhone ? 10 : 11,
          lineHeight: 13,
          letterSpacing: 0,
          marginBottom: 4,
          includeFontPadding: false,
        },
        tabBarIconStyle: {
          marginTop: 4,
          marginBottom: 1,
        },
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            height: tabHeight,
            paddingBottom: 4,
            paddingTop: 4,
            paddingHorizontal: 6,
            bottom: safeBottom + 8,
            left: sideInset,
            right: sideInset,
            shadowOpacity: isDark ? 0.30 : 0.10,
          },
        ],
        tabBarItemStyle: styles.tabBarItem,
      }}>
      
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          href: isAdmin ? null : '/(tabs)',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="home" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="admin"
        options={{
          title: isAdmin ? 'Command' : 'Admin',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              icon={isAdmin ? 'shield-check' : 'grid'}
              focused={focused}
            />
          ),
          href: isAdmin ? '/(tabs)/admin' : null,
        }}
      />

      <Tabs.Screen
        name="college"
        options={{
          title: 'College',
          href: isAdmin ? null : ('/(tabs)/college' as any),
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="college" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          href: (isAdmin || globalSettings?.community_enabled === false) ? null : ('/(tabs)/community' as any),
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="community" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          href: isAdmin ? null : ('/(tabs)/explore' as any),
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="explore" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="user_profile"
        options={{
          title: 'Profile',
          href: '/(tabs)/user_profile',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="profile" focused={focused} />
          ),
        }}
      />

      {/* Hidden Routes */}
      <Tabs.Screen name="opportunities" options={hiddenTabOptions} />
      <Tabs.Screen name="tools" options={hiddenTabOptions} />
      <Tabs.Screen name="events" options={hiddenTabOptions} />
      <Tabs.Screen name="academics" options={hiddenTabOptions} />
      <Tabs.Screen name="timetable" options={hiddenTabOptions} />
      <Tabs.Screen name="updates" options={hiddenTabOptions} />
      <Tabs.Screen name="tasks" options={hiddenTabOptions} />
      <Tabs.Screen name="attendance" options={hiddenTabOptions} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    borderWidth: 0,
    borderRadius: 33,
    elevation: 10,
    shadowColor: '#101626',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
  },
  tabBarItem: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 2,
  },
  iconBox: {
    width: 48,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
