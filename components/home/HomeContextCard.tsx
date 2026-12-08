import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Calendar, Briefcase, UserCheck, MapPin, ArrowRight } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import PressableCard from '@/components/ui/PressableCard';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { UserStage } from '@/store/useAdaptiveUIStore';
import { calculateProfileCompletion } from '@/utils/profile';

export interface HomeContextCardProps {
  userStage: UserStage;
  dashboard: any;
  user: any;
}

export const HomeContextCard: React.FC<HomeContextCardProps> = ({
  userStage,
  dashboard,
  user,
}) => {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  const profile = dashboard?.profile || user || {};
  const profileCompletion = calculateProfileCompletion(user || profile);

  // 1. Upcoming Event Context
  const upcomingEvent = dashboard?.upcomingEvent || (dashboard?.events && dashboard.events[0]);
  
  // 2. Applied Opportunity Context
  const activeApplication = dashboard?.activeApplication || (dashboard?.applications && dashboard.applications[0]);

  if (userStage === 'UPCOMING_EVENT' && upcomingEvent) {
    return (
      <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.outer}>
        <PressableCard scaleTo={0.98} haptic onPress={() => router.push({ pathname: '/event-detail' as any, params: { id: upcomingEvent.id } })}>
          <View style={[styles.cardInner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.badgeRow}>
              <View style={[styles.eventPill, { backgroundColor: colors.blueTint }]}>
                <Calendar size={12} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.eventPillText, { color: colors.primary }]}>Upcoming event</Text>
              </View>
              <Text style={[styles.statusBadge, { color: '#10B981' }]}>Registered</Text>
            </View>

            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
              {upcomingEvent.title || 'Campus Event'}
            </Text>
            {(upcomingEvent.venue || upcomingEvent.event_date) ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MapPin size={12} color={colors.textMuted} strokeWidth={2} />
                <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                  {[upcomingEvent.venue, upcomingEvent.event_date].filter(Boolean).join(' • ')}
                </Text>
              </View>
            ) : null}

            <View style={[styles.footerRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.footerHint, { color: colors.textMuted }]}>Tap to view event pass & details</Text>
              <View style={[styles.actionBtnMini, { backgroundColor: colors.primary }]}>
                <Text style={styles.actionBtnText}>View pass</Text>
                <ArrowRight size={13} color="#FFF" strokeWidth={2} />
              </View>
            </View>
          </View>
        </PressableCard>
      </Animated.View>
    );
  }

  if (userStage === 'APPLICATION_PENDING' && activeApplication) {
    return (
      <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.outer}>
        <PressableCard scaleTo={0.98} haptic onPress={() => router.push('/(tabs)/opportunities' as any)}>
          <View style={[styles.cardInner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.badgeRow}>
              <View style={[styles.eventPill, { backgroundColor: colors.blueTint }]}>
                <Briefcase size={12} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.eventPillText, { color: colors.primary }]}>Active application</Text>
              </View>
              <Text style={[styles.statusBadge, { color: colors.orangeDark }]}>In review</Text>
            </View>

            <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
              {activeApplication.title || 'Opportunity Application'}
            </Text>
            {(activeApplication.company || activeApplication.applied_date) ? (
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                {[activeApplication.company, activeApplication.applied_date ? `Applied ${activeApplication.applied_date}` : null].filter(Boolean).join(' • ')}
              </Text>
            ) : null}

            <View style={[styles.footerRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.footerHint, { color: colors.textMuted }]}>Track status in Opportunities</Text>
              <View style={[styles.actionBtnMini, { backgroundColor: colors.primary }]}>
                <Text style={styles.actionBtnText}>Check status</Text>
                <ArrowRight size={13} color="#FFF" strokeWidth={2} />
              </View>
            </View>
          </View>
        </PressableCard>
      </Animated.View>
    );
  }

  const isProfileComplete = 
    profileCompletion >= 80 || 
    user?.is_profile_saved || 
    user?.first_login_completed || 
    (!!(user?.full_name || profile?.full_name) && !!(user?.college_name || profile?.college_name || user?.college_id));

  if (!isProfileComplete && (userStage === 'NEW_USER' || profileCompletion < 60)) {
    return (
      <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.outer}>
        <PressableCard scaleTo={0.98} haptic onPress={() => router.push('/profile-edit' as any)}>
          <View style={[styles.cardInner, { backgroundColor: colors.orangeTint, borderColor: isDark ? 'rgba(250, 116, 22, 0.35)' : 'rgba(250, 116, 22, 0.25)' }]}>
            <View style={styles.badgeRow}>
              <View style={[styles.eventPill, { backgroundColor: isDark ? 'rgba(250, 116, 22, 0.22)' : '#FFE4CC' }]}>
                <UserCheck size={12} color={colors.orange} strokeWidth={2} />
                <Text style={[styles.eventPillText, { color: colors.orangeDark }]}>Profile setup</Text>
              </View>
              <AnimatedNumber value={profileCompletion} suffix="% Complete" style={[styles.statusBadge, { color: colors.orangeDark }]} />
            </View>

            <Text style={[styles.title, { color: colors.textPrimary }]}>Complete your student profile</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Add your branch, year, and interests to personalize your feed.
            </Text>

            <View style={[styles.progressTrack, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#FFE4CC' }]}>
              <View style={[styles.progressFill, { width: `${profileCompletion}%`, backgroundColor: colors.orange }]} />
            </View>

            <View style={[styles.footerRow, { borderTopColor: isDark ? 'rgba(250,116,22,0.2)' : 'rgba(250,116,22,0.18)' }]}>
              <Text style={[styles.footerHint, { color: colors.textSecondary }]}>Takes less than a minute</Text>
              <View style={[styles.actionBtnMini, { backgroundColor: colors.orange }]}>
                <Text style={styles.actionBtnText}>Complete now</Text>
                <ArrowRight size={13} color="#FFF" strokeWidth={2} />
              </View>
            </View>
          </View>
        </PressableCard>
      </Animated.View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  cardInner: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  eventPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: '900',
    color: '#10B981',
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 2,
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 18,
  },
  progressTrack: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  footerHint: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  actionBtnMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    flexShrink: 0,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default HomeContextCard;
