import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View, Text, Modal, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Ionicons, FontAwesome5, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useGamification } from '@/context/GamificationContext';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { FeedxToken } from '@/components/ui/FeedxToken';
import { StreakBadgeShareSvg } from '@/components/share/ShareCardTemplates';
import { resolveBundledAssetDataUri, shareRenderedCardAsImage } from '@/utils/shareCardImage';
import { getCalendarDateString, normalizeCalendarDate } from '@/services/gamificationService';

interface StreakModalProps {
  visible: boolean;
  onClose: () => void;
}

interface MilestoneItem {
  day: number;
  reward: string;
  title: string;
  badgeType: string;
  icon: string;
  accentColor: string;
  image: any;
}

const BADGE_IMAGES = {
  flame: require('@/assets/images/streak_flame_badge.png'),
  knight: require('@/assets/images/streak_knight_badge.png'),
  titan: require('@/assets/images/streak_titan_badge.png'),
  gold: require('@/assets/images/streak_gold_badge.png'),
};

const MILESTONES: MilestoneItem[] = [
  { day: 1, reward: '1 FEEDX Token', title: 'Beginner Flame', badgeType: 'flame_starter', icon: 'fire', accentColor: '#FF963D', image: BADGE_IMAGES.flame },
  { day: 2, reward: '1 FEEDX Token', title: 'Spark Scholar', badgeType: 'iron_streak', icon: 'zap', accentColor: '#0B63F6', image: BADGE_IMAGES.flame },
  { day: 3, reward: '2 FEEDX Tokens', title: 'Blaze Champion', badgeType: 'blaze_scholar', icon: 'trending-up', accentColor: '#FF963D', image: BADGE_IMAGES.flame },
  { day: 7, reward: '5 Tokens + Bonus Badge', title: 'Weekly Knight', badgeType: 'weekly_champ', icon: 'award', accentColor: '#0B63F6', image: BADGE_IMAGES.knight },
  { day: 15, reward: 'Bronze Learner Badge', title: 'Bronze Guardian', badgeType: 'bronze_shield', icon: 'shield', accentColor: '#A94300', image: BADGE_IMAGES.knight },
  { day: 30, reward: 'Silver Learner Badge + 15 Tokens', title: 'Silver Titan', badgeType: 'silver_shield', icon: 'star', accentColor: '#0B63F6', image: BADGE_IMAGES.titan },
  { day: 50, reward: 'Gold Learner Badge', title: 'Gold Master', badgeType: 'gold_crown', icon: 'award', accentColor: '#FF963D', image: BADGE_IMAGES.gold },
  { day: 100, reward: 'Platinum Learner Badge', title: 'Platinum Genius', badgeType: 'platinum_diamond', icon: 'award', accentColor: '#0B63F6', image: BADGE_IMAGES.gold },
  { day: 365, reward: 'FEEDX Legend Status', title: 'FEEDX Legend', badgeType: 'legend_star', icon: 'star', accentColor: '#FF963D', image: BADGE_IMAGES.gold },
];

export default function StreakModal({ visible, onClose }: StreakModalProps) {
  const { streak, wallet } = useGamification();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const [shareBadge, setShareBadge] = useState<MilestoneItem | null>(null);
  const [sharingBadge, setSharingBadge] = useState(false);
  const [badgeAsset, setBadgeAsset] = useState<{ day: number; uri: string } | null>(null);
  const [logoDataUri, setLogoDataUri] = useState<string | null>(null);
  const badgeSvgRef = useRef<any>(null);

  useEffect(() => {
    if (!visible) return;
    resolveBundledAssetDataUri(require('@/assets/images/icon.png')).then((uri) => {
      if (uri) setLogoDataUri(uri);
    });
  }, [visible]);

  useEffect(() => {
    if (!shareBadge) return;
    let active = true;
    resolveBundledAssetDataUri(shareBadge.image).then((uri) => {
      if (active && uri) {
        setBadgeAsset({ day: shareBadge.day, uri });
      }
    });
    return () => {
      active = false;
    };
  }, [shareBadge]);

  const badgeDataUri = shareBadge && badgeAsset?.day === shareBadge.day ? badgeAsset.uri : null;

  const currentStreak = streak?.current_streak !== undefined ? streak.current_streak : (user?.streak_count ?? user?.streak ?? 0);
  const longestStreak = streak?.longest_streak !== undefined ? streak.longest_streak : (user?.max_streak ?? user?.longest_streak ?? currentStreak);
  const freezeCount = streak?.streak_freeze_count ?? 1;

  // 24-Hour Cycle & Reset Calculations
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const hoursUntilMidnight = Math.floor(diffMs / (1000 * 60 * 60));
  const minsUntilMidnight = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const todayDateStr = getCalendarDateString(now);
  const isTodayActive = normalizeCalendarDate(streak?.last_active_date) === todayDateStr;

  // Generate 30 days history dots
  const historyDots = Array.from({ length: 30 }, (_, i) => {
    const isCompleted = currentStreak > 0 && i < currentStreak;
    return { dayNum: i + 1, active: isCompleted };
  });

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="fire" size={22} color={colors.orange} />
              <Text style={[styles.title, { color: colors.textPrimary }]}>Daily Streak Engine</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Hero Flame Section */}
            <View style={styles.heroSection}>
              <View style={[styles.flameCircle, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                <MaterialCommunityIcons name="fire" size={48} color={colors.orange} />
              </View>
              <Text style={[styles.heroCount, { color: colors.textPrimary }]}>
                {currentStreak === 1 ? '1 Day' : `${currentStreak} Days`}
              </Text>
              <Text style={[styles.heroSub, { color: colors.textSecondary }]}>Keep learning daily to maintain your multiplier!</Text>

              {/* Share Streak Badge Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.shareStreakBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  const activeMilestone = MILESTONES.slice().reverse().find((m) => currentStreak >= m.day) || MILESTONES[0];
                  setShareBadge(activeMilestone);
                }}
              >
                <Ionicons name="share-social" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.shareStreakBtnText}>Share Streak Badge</Text>
              </TouchableOpacity>

              {/* Stats & Balances Bar */}
              <View style={[styles.statsBar, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}>
                <View style={styles.statItem}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="flash" size={13} color={colors.primary} />
                    <Text style={[styles.statVal, { color: colors.primary }]}>{streak?.xp_points ?? user?.xp_points ?? 0}</Text>
                  </View>
                  <Text style={[styles.statLbl, { color: colors.textMuted }]}>FX Points</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.statItem}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <FeedxToken size="sm" />
                    <Text style={[styles.statVal, { color: colors.orangeDark }]}>{wallet?.gold_coins !== undefined ? wallet.gold_coins : (user?.gold_coins ?? 0)}</Text>
                  </View>
                  <Text style={[styles.statLbl, { color: colors.textMuted }]}>Tokens</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.statItem}>
                  <Text style={[styles.statVal, { color: colors.primary }]}>{longestStreak}d</Text>
                  <Text style={[styles.statLbl, { color: colors.textMuted }]}>Best Streak</Text>
                </View>
              </View>

              {/* 5-Day Streak Visual Sequence */}
              <View style={{ width: '100%', marginTop: 14 }}>
                <Text style={{ fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 11, color: colors.textSecondary, marginBottom: 8, textAlign: 'center', letterSpacing: 0.5 }}>
                  CONSECUTIVE 5-DAY STREAK CHAIN
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, padding: 12, borderRadius: RADIUS.card, borderWidth: 1, borderColor: colors.border }}>
                  {[1, 2, 3, 4, 5].map((d) => {
                    const isDayDone = currentStreak >= d;
                    return (
                      <View key={d} style={{ alignItems: 'center', gap: 4 }}>
                        <View style={{
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          backgroundColor: isDayDone ? colors.primary : colors.border,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: isDayDone ? 2 : 1,
                          borderColor: isDayDone ? colors.activeBlueLens : 'transparent',
                        }}>
                          {isDayDone ? (
                            <MaterialCommunityIcons name="fire" size={18} color="#FFF" />
                          ) : (
                            <Feather name="lock" size={14} color={colors.textMuted} />
                          )}
                        </View>
                        <Text style={{ fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 10, color: isDayDone ? colors.primary : colors.textMuted }}>
                          Day {d}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* 24-Hour Cycle & Streak Reset Policy Banner */}
              <View style={[styles.cycleRulesCard, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <MaterialCommunityIcons name="timer-sand" size={18} color={colors.orangeDark} />
                  <Text style={[styles.cycleRulesTitle, { color: colors.orangeDark }]}>24-HOUR DAILY CYCLE & RESET RULE</Text>
                </View>

                <Text style={[styles.cycleRulesDesc, { color: colors.textSecondary }]}>
                  • <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>Daily 24-Hour Window (12:00 AM – 12:00 AM):</Text> Complete at least 1 verified learning activity every calendar day to advance your streak.
                </Text>

                <Text style={[styles.cycleRulesDesc, { color: colors.textSecondary, marginTop: 5 }]}>
                  • <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.orangeDark }}>Miss a Day = Streak Reset:</Text> If you miss even a single day (exceeding 24–48 hours without completing an activity), your streak automatically resets to Day 0.
                </Text>

                <Text style={[styles.cycleRulesDesc, { color: colors.textSecondary, marginTop: 5 }]}>
                  • <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>Next Increment After 24 Hours:</Text> You cannot increment streak twice in the same day. Return after 24 hours (12:00 AM midnight reset) for the next streak day.
                </Text>

                <View style={[styles.cycleStatusRow, { borderTopColor: colors.border }]}>
                  <View style={[styles.statusPillBadge, { backgroundColor: isTodayActive ? colors.blueTint : colors.card, borderColor: isTodayActive ? colors.primary : colors.orange }]}>
                    <Text style={[styles.statusPillText, { color: isTodayActive ? colors.primary : colors.orangeDark }]}>
                      {isTodayActive ? '✓ Today\'s Streak Maintained' : '⏳ Action Needed Today'}
                    </Text>
                  </View>
                  <Text style={[styles.cycleCountdownText, { color: colors.textMuted }]}>
                    {hoursUntilMidnight}h {minsUntilMidnight}m until next 12:00 AM cycle
                  </Text>
                </View>
              </View>
            </View>

            {/* Milestone Ladder */}
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Streak Milestones</Text>
            <View style={styles.milestoneList}>
              {MILESTONES.map((m) => {
                const reached = currentStreak >= m.day;
                return (
                  <TouchableOpacity
                    key={m.day}
                    activeOpacity={reached ? 0.7 : 1}
                    disabled={!reached}
                    onPress={() => reached && setShareBadge(m)}
                    style={[
                      styles.milestoneItem,
                      {
                        backgroundColor: reached ? colors.orangeTint : colors.surface,
                        borderColor: reached ? m.accentColor : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.milestoneLeft}>
                      <View style={[styles.milestoneBadgeCircle, { backgroundColor: reached ? m.accentColor + '25' : 'rgba(255,255,255,0.05)' }]}>
                        {reached ? (
                          <Image source={m.image} style={{ width: 28, height: 28, borderRadius: 14 }} resizeMode="contain" />
                        ) : (
                          <Feather name="lock" size={14} color="#94A3B8" />
                        )}
                      </View>
                      <View>
                        <Text style={[styles.milestoneTitle, { color: colors.textPrimary }]}>
                          Day {m.day} — {m.title}
                        </Text>
                        <Text style={[styles.milestoneReward, { color: reached ? m.accentColor : '#94A3B8' }]}>{m.reward}</Text>
                      </View>
                    </View>
                    {reached && (
                      <View style={[styles.unlockedBadge, { backgroundColor: m.accentColor }]}>
                        <Text style={styles.unlockedText}>SHARE BADGE</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>

      {/* LeetCode-Style Shareable Streak Badge Modal Overlay */}
      {shareBadge && (
        <Modal visible animationType="fade" transparent onRequestClose={() => setShareBadge(null)}>
          <View style={styles.badgeOverlay}>
            <View style={[styles.badgeCard, { backgroundColor: isDark ? '#0B0F19' : '#0F172A', borderColor: shareBadge.accentColor }]}>
              {/* Outer Accent Frame Line */}
              <View style={[styles.goldInnerFrame, { borderColor: shareBadge.accentColor + '50' }]}>
                <TouchableOpacity style={styles.badgeCloseBtn} onPress={() => setShareBadge(null)}>
                  <Ionicons name="close" size={22} color={shareBadge.accentColor} />
                </TouchableOpacity>

                {/* 3D Badge Image Artwork Emblem Circle */}
                <View style={[styles.badgeHeaderEmblem, { backgroundColor: shareBadge.accentColor + '20', borderColor: shareBadge.accentColor }]}>
                  <Image source={shareBadge.image} style={{ width: 72, height: 72, borderRadius: 36 }} resizeMode="contain" />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <Feather name="award" size={15} color={shareBadge.accentColor} />
                  <Text style={[styles.badgeHonorTag, { color: shareBadge.accentColor, marginBottom: 0 }]}>FEEDX STREAK HONORS</Text>
                </View>
                <Text style={styles.badgeCertSub}>DAY {shareBadge.day} STREAK BADGE</Text>
                <Text style={[styles.badgeCertTitle, { color: shareBadge.accentColor }]}>{shareBadge.title.toUpperCase()}</Text>

                <View style={styles.badgeRecipientBox}>
                  <Text style={styles.badgeRecipientLabel}>THIS CERTIFIES THAT</Text>
                  <Text style={styles.badgeRecipientName}>{(user?.full_name || 'STUDENT').toUpperCase()}</Text>
                </View>

                <Text style={styles.badgeDescText}>
                  Has unlocked the <Text style={{ fontWeight: '900', color: shareBadge.accentColor }}>{shareBadge.title}</Text> badge for completing{' '}
                  <Text style={{ fontWeight: '900', color: '#FFFFFF' }}>{shareBadge.day} Consecutive Days</Text> of daily active learning & skill building on FEEDX.
                </Text>

                {/* Verification Row */}
                <View style={styles.badgeMetaRow}>
                  <View style={styles.badgeMetaItem}>
                    <Text style={styles.badgeMetaLabel}>BADGE ID</Text>
                    <Text style={styles.badgeMetaVal}>FX-STRK-0{shareBadge.day}</Text>
                  </View>
                  <View style={styles.badgeMetaItem}>
                    <Text style={styles.badgeMetaLabel}>VERIFIED</Text>
                    <Text style={[styles.badgeMetaVal, { color: colors.primary }]}>✓ UNLOCKED</Text>
                  </View>
                  <View style={styles.badgeMetaItem}>
                    <Text style={styles.badgeMetaLabel}>PLATFORM</Text>
                    <Text style={[styles.badgeMetaVal, { color: shareBadge.accentColor }]}>FEEDX</Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={sharingBadge}
                  style={[styles.badgeShareActionBtn, { backgroundColor: shareBadge.accentColor, opacity: sharingBadge ? 0.75 : 1 }]}
                  onPress={async () => {
                    if (sharingBadge) return;
                    setSharingBadge(true);
                    try {
                      // Ensure SVG image nodes finish painting cached bitmap before capture
                      await new Promise((r) => setTimeout(r, 120));
                      await shareRenderedCardAsImage({
                        svgRef: badgeSvgRef,
                        width: 1080,
                        height: 1350,
                        filenamePrefix: `feedx_streak_day_${shareBadge.day}`,
                        dialogTitle: `FEEDX ${shareBadge.title} Streak Badge`,
                        fallbackAssetModule: shareBadge.image,
                      });
                    } finally {
                      setSharingBadge(false);
                    }
                  }}
                >
                  {sharingBadge ? (
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                  ) : (
                    <Ionicons name="share-social" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                  )}
                  <Text style={styles.badgeShareActionBtnText}>
                    {sharingBadge ? 'Preparing Badge Image...' : 'Share Streak Badge'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Off-screen high-resolution badge image canvas matching the visual card */}
            <View
              pointerEvents="none"
              collapsable={false}
              style={{ position: 'absolute', left: -2400, top: 0, width: 720, height: 900 }}
            >
              <StreakBadgeShareSvg
                svgRef={badgeSvgRef}
                day={shareBadge.day}
                title={shareBadge.title}
                accentColor={shareBadge.accentColor}
                studentName={user?.full_name || 'Student'}
                badgeImageUri={badgeDataUri}
                logoImageUri={logoDataUri}
                badgeSource={shareBadge.image}
              />
            </View>
          </View>
        </Modal>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 18,
  },
  closeBtn: {
    padding: 4,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  flameCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF1E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#FF963D',
  },
  bigFlame: {
    fontSize: 36,
  },
  heroCount: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 28,
  },
  heroSub: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingVertical: 12,
    borderRadius: RADIUS.tile,
    marginTop: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statVal: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
    color: '#0B63F6',
  },
  statLbl: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  sectionHeading: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 15,
    marginBottom: 10,
    marginTop: 8,
  },
  milestoneList: {
    gap: 8,
    marginBottom: 20,
  },
  milestoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
  },
  milestoneLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  milestoneBadgeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneIcon: {
    fontSize: 18,
  },
  milestoneTitle: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 13,
  },
  milestoneReward: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 12,
    color: '#A94300',
  },
  unlockedBadge: {
    backgroundColor: '#0B63F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  unlockedText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#FFFFFF',
  },
  shareStreakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B63F6',
    paddingHorizontal: 18,
    minHeight: 44,
    borderRadius: RADIUS.button,
    marginTop: 12,
  },
  shareStreakBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: 13,
  },
  badgeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  badgeCard: {
    width: '100%',
    borderRadius: RADIUS.hero,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FF963D',
    position: 'relative',
    shadowColor: '#0B63F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  goldInnerFrame: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 150, 61, 0.4)',
    padding: 16,
    alignItems: 'center',
  },
  badgeCloseBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
    zIndex: 10,
  },
  badgeHeaderEmblem: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255, 150, 61, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FF963D',
    marginBottom: 8,
  },
  badgeHonorTag: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#FF963D',
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  badgeCertSub: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 10,
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 4,
  },
  badgeCertTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 20,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
  },
  badgeRecipientBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    width: '100%',
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  badgeRecipientLabel: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 9,
    color: '#94A3B8',
    letterSpacing: 1,
  },
  badgeRecipientName: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 2,
  },
  badgeDescText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    color: '#CBD5E1',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  badgeMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 12,
  },
  badgeMetaItem: {
    alignItems: 'center',
  },
  badgeMetaLabel: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 9,
    color: '#94A3B8',
  },
  badgeMetaVal: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 12,
    color: '#FFFFFF',
    marginTop: 2,
  },
  badgeShareActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B63F6',
    minHeight: 48,
    borderRadius: RADIUS.button,
    width: '100%',
  },
  badgeShareActionBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  cycleRulesCard: {
    marginTop: 14,
    width: '100%',
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    padding: 14,
  },
  cycleRulesTitle: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  cycleRulesDesc: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 11.5,
    lineHeight: 17,
  },
  cycleStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  cycleCountdownText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});
