import { Tabs, Redirect } from 'expo-router';
import React from 'react';
import { View, StyleSheet, Text, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import HapticTab from '@/components/haptic-tab';
import { FloatingTabBarBackground } from '@/components/ui/FloatingTabBarBackground';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

interface TabIconProps {
  icon: any;
  color?: any;
  focused: boolean;
  label: string;
  family?: 'Feather' | 'Ionicons' | 'MaterialCommunityIcons';
}

function TabIcon({ icon, focused, label, family = 'Feather' }: TabIconProps) {
  const { colors } = useTheme();
  const IconComponent = family === 'Feather' ? Feather : family === 'Ionicons' ? Ionicons : MaterialCommunityIcons;

  return (
    <View style={styles.iconContainer}>
      <View
        style={[
          styles.iconBox,
          focused && { backgroundColor: colors.activeBlueLens, borderRadius: 14 },
        ]}
      >
        <IconComponent
          name={icon}
          size={20}
          color={focused ? colors.primaryText : colors.tabInactive}
        />
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={true}
        minimumFontScale={0.8}
        maxFontSizeMultiplier={1.15}
        style={[
          styles.tabLabel,
          {
            color: focused ? colors.primaryText : colors.tabInactive,
            fontFamily: focused ? FONT_FAMILY.bodySemiBold : FONT_FAMILY.bodyMedium,
          }
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export default function SuperAdminLayout() {
  const insets = useSafeAreaInsets();
  const { user, booting, mustChangePassword } = useUser();
  const { colors, isDark } = useTheme();
  const role = String(user?.role || '').trim().toLowerCase();

  if (booting) return null;

  // Extra security check for layout
  if (!user || role !== 'super_admin') {
    return <Redirect href="/login" />;
  }

  if (user.is_active === false) {
    return <Redirect href="/login" />;
  }

  if (mustChangePassword) {
    return <Redirect href="/change-password" />;
  }

  const safeBottom = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8);
  const tabHeight = 66;
  const sideInset = 12;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarButton: (props: any) => <HapticTab {...props} />,
        tabBarShowLabel: false,
        tabBarBackground: () => <FloatingTabBarBackground />,
        tabBarStyle: [
          styles.tabBar,
          {
            height: tabHeight,
            bottom: safeBottom + 8,
            left: sideInset,
            right: sideInset,
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            paddingTop: 4,
            paddingBottom: 4,
            paddingHorizontal: 6,
            shadowOpacity: isDark ? 0.30 : 0.10,
          }
        ],
        tabBarItemStyle: styles.tabBarItem,
      }}>

      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="globe" label="Global" color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="colleges"
        options={{
          title: 'Colleges',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="domain" label="Colleges" color={color} focused={focused} family="MaterialCommunityIcons" />
          ),
        }}
      />

      <Tabs.Screen
        name="admins"
        options={{
          title: 'Admins',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="shield-account-outline" label="Admins" color={color} focused={focused} family="MaterialCommunityIcons" />
          ),
        }}
      />

      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="account-group-outline" label="Feed" color={color} focused={focused} family="MaterialCommunityIcons" />
          ),
        }}
      />

      <Tabs.Screen
        name="support"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="settings" label="Config" color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="tools"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />

      <Tabs.Screen
        name="innovations"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />

      <Tabs.Screen
        name="events"
        options={{
          title: 'Events',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon icon="calendar-star" label="Events" color={color} focused={focused} family="MaterialCommunityIcons" />
          ),
        }}
      />

      <Tabs.Screen
        name="analytics"
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    borderWidth: 0,
    borderRadius: 33,
    elevation: 6,
    shadowColor: '#111111',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
  },
  tabBarItem: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 2,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 2,
  },
  iconBox: {
    width: 42,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 3,
  },
  tabLabel: {
    fontSize: 9.5,
    lineHeight: 12,
    letterSpacing: -0.1,
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
    width: '100%',
  }
});
