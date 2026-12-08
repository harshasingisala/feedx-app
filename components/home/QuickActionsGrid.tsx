import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import {
  Calendar,
  Briefcase,
  BookOpen,
  Map,
  Users,
  Settings,
  Send,
  MessageSquare,
} from 'lucide-react-native';
import Animated, { FadeInUp, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { SPACING, FONT, FONT_FAMILY, RADIUS } from '@/constants/theme';
import { MOTION_DURATIONS, MOTION_EASINGS, MOTION_SCALE } from '@/constants/motion';
import { useResponsive } from '@/constants/responsive';

interface QuickActionItem {
  id: string;
  label: string;
  iconName: string;
  iconColor: string;
  route: string;
  action?: () => void;
}

function ActionItem({ item, cols = 4 }: { item: QuickActionItem; cols?: number }) {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const scale = useSharedValue(1);
  const { width } = useWindowDimensions();
  const { isTabletOrLarger } = useResponsive();

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const sidePadding = SPACING.md * 2;
  const effectiveWidth = isTabletOrLarger ? Math.min(width, 960) : width;
  const itemWidth = Math.floor((effectiveWidth - sidePadding - 32) / cols);

  const handlePress = () => {
    if (item.action) {
      item.action();
    } else if (item.route.includes('explore')) {
      const tabParam = item.route.split('?tab=')[1] || 'quick';
      router.push({ pathname: '/(tabs)/explore' as any, params: { tab: tabParam } });
    } else {
      router.push(item.route as any);
    }
  };

  const getTileColors = (id: string) => {
    switch (id) {
      case 'events':
      case 'roadmap':
      case 'support':
        return {
          bg: colors.orangeTint,
          border: isDark ? 'rgba(250, 116, 22, 0.35)' : 'rgba(250, 116, 22, 0.18)',
          iconColor: colors.orange,
        };
      default:
        return {
          bg: colors.blueTint,
          border: isDark ? 'rgba(61, 131, 246, 0.35)' : 'rgba(61, 131, 246, 0.18)',
          iconColor: colors.primary,
        };
    }
  };

  const renderTileIcon = (id: string, color: string) => {
    const props = { size: 22, color, strokeWidth: 1.9 };
    switch (id) {
      case 'events':
        return <Calendar {...props} />;
      case 'opportunities':
        return <Briefcase {...props} />;
      case 'resources':
        return <BookOpen {...props} />;
      case 'roadmap':
        return <Map {...props} />;
      case 'registry':
        return <Users {...props} />;
      case 'control':
        return <Settings {...props} />;
      case 'broadcast':
        return <Send {...props} />;
      case 'support':
      default:
        return <MessageSquare {...props} />;
    }
  };

  const tileTheme = getTileColors(item.id);

  return (
    <View style={{ width: itemWidth, alignItems: 'center', marginBottom: SPACING.xs }}>
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={() => {
          scale.value = withTiming(MOTION_SCALE.cardPress, {
            duration: MOTION_DURATIONS.micro,
            easing: MOTION_EASINGS.press,
          });
        }}
        onPressOut={() => {
          scale.value = withTiming(1, {
            duration: MOTION_DURATIONS.micro,
            easing: MOTION_EASINGS.standard,
          });
        }}
        delayPressIn={0}
        activeOpacity={0.75}
        style={{ alignItems: 'center' }}
      >
        <Animated.View style={[styles.actionWrap, animStyle]}>
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: tileTheme.bg,
                borderColor: tileTheme.border,
              },
            ]}
          >
            {renderTileIcon(item.id, tileTheme.iconColor)}
          </View>
          <Text style={[styles.actionLabel, { color: colors.textPrimary }]} numberOfLines={1}>
            {item.label}
          </Text>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

export function QuickActionsGrid({ isAdmin = false, onCustomAction }: { isAdmin?: boolean; onCustomAction?: (key: string) => void }) {
  const { colors, isDark } = useTheme();

  const studentActions: QuickActionItem[] = [
    {
      id: 'events',
      label: 'Events',
      iconName: 'calendar-star',
      iconColor: '#FF2E63',
      route: '/(tabs)/events',
    },
    {
      id: 'opportunities',
      label: 'Opportunities',
      iconName: 'briefcase-outline',
      iconColor: '#FF9F1C',
      route: '/(tabs)/opportunities',
    },
    {
      id: 'resources',
      label: 'Resources',
      iconName: 'book-open-page-variant-outline',
      iconColor: '#3B82F6',
      route: '/(tabs)/explore?tab=resources',
    },
    {
      id: 'roadmap',
      label: 'Roadmaps',
      iconName: 'map-marker-path',
      iconColor: '#38BDF8',
      route: '/roadmap',
    },
  ];

  const adminActions: QuickActionItem[] = [
    { id: 'registry', label: 'Registry', iconName: 'account-group-outline', iconColor: '#A855F7', route: '/(tabs)/admin/students' },
    { id: 'control', label: 'Control', iconName: 'cog-outline', iconColor: '#06B6D4', route: '/(tabs)/admin/' },
    { id: 'broadcast', label: 'Broadcast', iconName: 'send-outline', iconColor: '#EC4899', route: '/(tabs)/admin/notifications' },
    { id: 'support', label: 'Support Desk', iconName: 'forum-outline', iconColor: '#FF963D', route: '/(tabs)/admin/issues' },
  ];

  const actions = isAdmin ? adminActions : studentActions;

  return (
    <Animated.View entering={FadeInUp.duration(360).delay(220)} style={styles.container}>
      <View
        style={[
          styles.cardWrapper,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.accentBar, { backgroundColor: colors.primary }]} />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Quick access</Text>
          </View>
          <View style={[styles.badgePill, { backgroundColor: colors.blueTint }]}>
            <Text style={[styles.badgeText, { color: colors.primary }]}>Shortcuts</Text>
          </View>
        </View>
        <View style={styles.singleRow}>
          {actions.map((item) => (
            <ActionItem key={item.id} item={item} cols={4} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  cardWrapper: {
    paddingTop: 14,
    paddingBottom: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    shadowColor: '#101626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  accentBar: {
    width: 3.5,
    height: 14,
    borderRadius: 2,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: FONT.size.md,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  singleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionWrap: {
    alignItems: 'center',
    gap: 7,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  actionLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 1,
  },
});

export default QuickActionsGrid;
