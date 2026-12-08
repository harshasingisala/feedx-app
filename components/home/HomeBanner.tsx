import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, useWindowDimensions } from 'react-native';
import {
  ShieldCheck,
  ArrowRight,
  GraduationCap,
  Briefcase,
  Megaphone,
  X,
  ExternalLink,
  List,
  Compass,
  Zap,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useTheme } from '@/context/ThemeContext';
import { SPACING, RADIUS, SHADOWS, FONT_FAMILY } from '@/constants/theme';

export interface HomeBannerItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  gradient: [string, string];
  route: string;
  iconName: string;
  noticeData?: any;
  actionText?: string;
}

const OFFICIAL_FEEDX_BANNER: HomeBannerItem = {
  id: 'feedx-official',
  badge: 'FEEDX CAMPUS HUB',
  title: 'Official Polytechnic Platform',
  subtitle: 'Access verified academic notices, real-time department stream & placement drives.',
  gradient: ['#1E3A8A', '#2563EB'],
  route: '/(tabs)/college',
  iconName: 'school',
  actionText: 'Campus Hub',
};

const CURATED_CAMPUS_BANNERS: HomeBannerItem[] = [
  {
    id: 'feedx-daily-quiz',
    badge: 'DAILY CHALLENGE',
    title: 'Daily Technical Quiz & Streak',
    subtitle: 'Solve today’s challenge questions, keep your streak alive & earn Gold Coins.',
    gradient: ['#0B63F6', '#064CC4'],
    route: '/daily-challenges',
    iconName: 'fire',
    actionText: 'Start Quiz',
  },
  {
    id: 'feedx-career-roadmap',
    badge: 'CAREER BLUEPRINT',
    title: 'Smart Polytechnic Roadmap',
    subtitle: 'Personalized step-by-step milestones to land top core engineering placements.',
    gradient: ['#0D9488', '#0284C7'],
    route: '/(tabs)/explore',
    iconName: 'compass-outline',
    actionText: 'View Blueprint',
  },
];

interface HomeBannerProps {
  banners?: HomeBannerItem[];
}

export function HomeBanner({ banners = [] }: HomeBannerProps) {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const bannerWidth = Math.max(280, width - SPACING.md * 2);
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedNotice, setSelectedNotice] = useState<HomeBannerItem | null>(null);
  const scrollRef = React.useRef<any>(null);

  // Always prepend FEEDX Official Banner as Card 1, followed by dynamic notices or curated banners
  const activeBanners = React.useMemo(() => {
    const customList = Array.isArray(banners) ? banners : [];
    const filteredCustom = customList.filter(b => b.id !== 'feedx-official');
    if (filteredCustom.length > 0) {
      return [OFFICIAL_FEEDX_BANNER, ...filteredCustom];
    }
    return [OFFICIAL_FEEDX_BANNER, ...CURATED_CAMPUS_BANNERS];
  }, [banners]);

  // Dynamic Smooth Banner Scrolling Timer (FEEDX Polytechnic Official Card stays 9s)
  React.useEffect(() => {
    if (activeBanners.length <= 1) return;

    const stayTime = activeIdx === 0 ? 9000 : 4500;

    const timer = setTimeout(() => {
      const nextIdx = (activeIdx + 1) % activeBanners.length;
      scrollRef.current?.scrollTo({
        x: nextIdx * (bannerWidth + 12),
        animated: true,
      });
      setActiveIdx(nextIdx);
    }, stayTime);

    return () => clearTimeout(timer);
  }, [activeIdx, activeBanners.length, bannerWidth]);

  const handleBannerPress = (banner: HomeBannerItem) => {
    if (banner.id === 'feedx-official') {
      router.push('/(tabs)/college' as any);
      return;
    }

    if (banner.route && (banner.route.startsWith('/daily-challenges') || banner.route.startsWith('/(tabs)/explore'))) {
      router.push(banner.route as any);
      return;
    }

    const nData = banner.noticeData || {};
    if (nData.eventId || (banner.route && banner.route.startsWith('/event-detail'))) {
      router.push(banner.route as any);
      return;
    }
    if (nData.oppId || (banner.route && banner.route.startsWith('/opportunity-detail'))) {
      router.push(banner.route as any);
      return;
    }

    if (banner.noticeData) {
      setSelectedNotice(banner);
      return;
    }

    if (banner.route) {
      router.push(banner.route as any);
    }
  };

  return (
    <Animated.View entering={FadeInDown.duration(400).delay(100).springify()} style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={(e) => {
          const slide = Math.round(e.nativeEvent.contentOffset.x / (bannerWidth + 12));
          if (slide !== activeIdx && slide >= 0 && slide < activeBanners.length) {
            setActiveIdx(slide);
          }
        }}
        scrollEventThrottle={16}
        snapToInterval={bannerWidth + 12}
        snapToAlignment="center"
        decelerationRate="fast"
        contentContainerStyle={styles.scrollContent}
      >
        {activeBanners.map((banner, idx) => {
          if (banner.id === 'feedx-official') {
            return (
              <View
                key={banner.id}
                style={[styles.bannerTouch, { width: bannerWidth }]}
              >
                <LinearGradient
                  colors={isDark ? ['#0C4A6E', '#0369A1'] : ['#E0F2FE', '#BAE6FD']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.officialBannerCard,
                    {
                      borderColor: isDark ? '#38BDF8' : '#7DD3FC',
                      borderWidth: 1.5,
                    },
                  ]}
                >
                  {/* Top Row: Badge + Campus Hub CTA Pill */}
                  <View style={styles.officialTopRow}>
                    <View
                      style={[
                        styles.officialBadgePill,
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF' },
                      ]}
                    >
                      <ShieldCheck size={13} color={isDark ? '#7DD3FC' : '#0284C7'} strokeWidth={2} />
                      <Text style={[styles.officialBadgeText, { color: isDark ? '#E0F2FE' : '#0369A1' }]}>
                        FEEDX Campus Hub
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => router.push('/(tabs)/college' as any)}
                      style={[styles.officialCtaPill, { backgroundColor: isDark ? '#0EA5E9' : '#0284C7' }]}
                    >
                      <Text style={styles.officialCtaPillText}>Campus Hub</Text>
                      <ArrowRight size={12} color="#FFFFFF" strokeWidth={2} />
                    </TouchableOpacity>
                  </View>

                  {/* Middle Headline Section (Tapping navigates to Campus Hub) */}
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => router.push('/(tabs)/college' as any)}
                    style={styles.officialMiddleWrap}
                  >
                    <View style={styles.officialTitleRow}>
                      <Text style={[styles.officialFeedxTitle, { color: isDark ? '#7DD3FC' : '#0369A1' }]}>FEEDX </Text>
                      <Text style={[styles.officialPolyTitle, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Polytechnic</Text>
                    </View>
                    <Text style={[styles.officialSubText, { color: isDark ? '#E0F2FE' : '#1E293B' }]} numberOfLines={2}>
                      Verified campus notices, academic resources, and placement updates in one place.
                    </Text>
                  </TouchableOpacity>

                  {/* Bottom Quick Action Pills */}
                  <View style={styles.officialBottomPillsRow}>
                    <TouchableOpacity
                      style={[
                        styles.quickPillBtn,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(186,230,253,0.35)' : '#7DD3FC',
                        },
                      ]}
                      onPress={() => router.push('/(tabs)/academics' as any)}
                      activeOpacity={0.75}
                    >
                      <GraduationCap size={13} color={isDark ? '#7DD3FC' : '#0284C7'} strokeWidth={2} />
                      <Text style={[styles.quickPillText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Academics</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.quickPillBtn,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(186,230,253,0.35)' : '#7DD3FC',
                        },
                      ]}
                      onPress={() => router.push('/(tabs)/opportunities' as any)}
                      activeOpacity={0.75}
                    >
                      <Briefcase size={13} color={isDark ? '#7DD3FC' : '#0284C7'} strokeWidth={2} />
                      <Text style={[styles.quickPillText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Placements</Text>
                    </TouchableOpacity>
                  </View>
                </LinearGradient>
              </View>
            );
          }

          const isFeaturedNotice = idx === 1;
          const cardBg = isFeaturedNotice ? colors.orangeTint : colors.card;
          const cardBorderColor = isFeaturedNotice
            ? (isDark ? 'rgba(250, 116, 22, 0.35)' : 'rgba(250, 116, 22, 0.25)')
            : colors.cardBorder;
          const pillBg = isFeaturedNotice
            ? (isDark ? 'rgba(250, 116, 22, 0.22)' : '#FFE4CC')
            : colors.blueTint;
          const accentTextColor = isFeaturedNotice ? colors.orangeDark : colors.primary;
          const iconAccentColor = isFeaturedNotice ? colors.orange : colors.primary;
          const formattedBannerDate = banner.noticeData?.created_at
            ? new Date(banner.noticeData.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
            : null;

          return (
            <TouchableOpacity
              key={banner.id}
              activeOpacity={0.88}
              onPress={() => handleBannerPress(banner)}
              style={[styles.bannerTouch, { width: bannerWidth }]}
            >
              <View
                style={[
                  styles.bannerCard,
                  {
                    backgroundColor: cardBg,
                    borderColor: cardBorderColor,
                  },
                ]}
              >
                <View style={styles.badgeRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[styles.badgePill, { backgroundColor: pillBg }]}>
                      <Text style={[styles.badgeText, { color: accentTextColor }]}>{banner.badge || 'Notice'}</Text>
                    </View>
                    {formattedBannerDate ? (
                      <Text style={[styles.bannerDateLabel, { color: colors.orangeDark }]}>{formattedBannerDate}</Text>
                    ) : null}
                  </View>
                  {banner.id === 'feedx-daily-quiz' ? (
                    <Zap size={18} color={iconAccentColor} strokeWidth={2} />
                  ) : banner.id === 'feedx-career-roadmap' ? (
                    <Compass size={18} color={iconAccentColor} strokeWidth={2} />
                  ) : (
                    <Megaphone size={18} color={iconAccentColor} strokeWidth={2} />
                  )}
                </View>

                <View style={styles.textWrap}>
                  <Text style={[styles.titleText, { color: colors.textPrimary }]} numberOfLines={2}>
                    {banner.title}
                  </Text>
                  <Text style={[styles.subText, { color: colors.textSecondary }]} numberOfLines={2}>
                    {banner.subtitle}
                  </Text>
                </View>

                <View style={styles.actionRow}>
                  <Text style={[styles.actionBtnText, { color: isFeaturedNotice ? colors.orangeDark : colors.primary }]}>
                    {banner.actionText || 'Read Notice'}
                  </Text>
                  <ArrowRight size={14} color={isFeaturedNotice ? colors.orangeDark : colors.primary} strokeWidth={2.2} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {activeBanners.length > 1 && (
        <View style={styles.dotsRow}>
          {activeBanners.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i === activeIdx ? colors.primary : 'rgba(100,116,139,0.3)', width: i === activeIdx ? 18 : 6 },
              ]}
            />
          ))}
        </View>
      )}

      {/* Particular Notice / Notification Detail Modal */}
      <Modal
        visible={!!selectedNotice}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedNotice(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalBadgeRow}>
                <View style={[styles.modalBadgePill, { backgroundColor: colors.orangeTint }]}>
                  <Megaphone size={13} color={colors.orange} strokeWidth={2} />
                  <Text style={[styles.modalBadgeText, { color: colors.orangeDark }]}>
                    {selectedNotice?.badge || 'Campus Notice'}
                  </Text>
                </View>
                <Text style={[styles.modalDateText, { color: colors.orangeDark }]}>
                  {selectedNotice?.noticeData?.created_at
                    ? new Date(selectedNotice.noticeData.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                    : 'Recent Notice'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setSelectedNotice(null)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            {/* Notice Title */}
            <Text style={[styles.modalNoticeTitle, { color: colors.textPrimary }]}>
              {selectedNotice?.title}
            </Text>

            {/* Notice Full Content */}
            <ScrollView style={styles.modalBodyScroll} showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalNoticeBody, { color: colors.textSecondary }]}>
                {selectedNotice?.noticeData?.message ||
                  selectedNotice?.noticeData?.body ||
                  selectedNotice?.noticeData?.description ||
                  selectedNotice?.subtitle ||
                  'No additional details provided.'}
              </Text>

              {/* Department / Category Meta */}
              {selectedNotice?.noticeData?.department && (
                <View style={[styles.metaRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.metaLabel, { color: colors.textMuted }]}>Department:</Text>
                  <Text style={[styles.metaVal, { color: colors.textPrimary }]}>
                    {selectedNotice.noticeData.department}
                  </Text>
                </View>
              )}
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.modalActionGroup}>
              {selectedNotice?.noticeData?.link && (
                <TouchableOpacity
                  style={[styles.primaryModalBtn, { backgroundColor: colors.primary }]}
                  onPress={() => {
                    if (selectedNotice?.noticeData?.link) {
                      Linking.openURL(selectedNotice.noticeData.link).catch(() => { });
                    }
                  }}
                >
                  <ExternalLink size={15} color="#FFF" strokeWidth={2} />
                  <Text style={styles.primaryModalBtnText}>Open Attachment / Link</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.secondaryModalBtn,
                  { backgroundColor: colors.blueTint },
                ]}
                onPress={() => {
                  const target = selectedNotice?.route || '/(tabs)/updates';
                  setSelectedNotice(null);
                  router.push(target as any);
                }}
              >
                <List size={15} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.secondaryModalBtnText, { color: colors.primary }]}>
                  View in Updates Hub
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    gap: 12,
  },
  bannerTouch: {
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    ...SHADOWS.medium,
  },
  officialBannerCard: {
    padding: 16,
    borderRadius: RADIUS.xl,
    minHeight: 164,
    justifyContent: 'space-between',
    borderWidth: 1,
    gap: 10,
  },
  officialTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  officialBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  officialBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  officialCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  officialCtaPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
  },
  officialMiddleWrap: {
    marginVertical: 2,
  },
  officialTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  officialFeedxTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  officialPolyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  officialSubText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 17,
  },
  officialBottomPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bannerCard: {
    padding: 16,
    borderRadius: RADIUS.xl,
    minHeight: 164,
    justifyContent: 'space-between',
    borderWidth: 1,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  bannerDateLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  textWrap: {
    marginVertical: 4,
    gap: 4,
  },
  titleText: {
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 21,
  },
  subText: {
    fontSize: 12.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  actionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.xl,
    padding: 20,
    borderWidth: 1,
    gap: 12,
    maxHeight: '80%',
    ...SHADOWS.large,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  modalBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modalBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalDateText: {
    fontSize: 11,
    color: 'rgba(148, 163, 184, 0.9)',
    fontWeight: '600',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalNoticeTitle: {
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 23,
  },
  modalBodyScroll: {
    maxHeight: 240,
    marginVertical: 4,
  },
  modalNoticeBody: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(148, 163, 184, 0.8)',
  },
  metaVal: {
    fontSize: 12,
    fontWeight: '800',
  },
  modalActionGroup: {
    gap: 8,
    marginTop: 8,
  },
  primaryModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  primaryModalBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  secondaryModalBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
