import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { BackHandler, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CAREER_ROADMAPS_META,
  CareerDirectionRoadmap,
  DIPLOMA_BRANCH_FILTERS,
  DiplomaBranchFilter,
  POLYTECHNIC_CAREER_ROADMAPS,
  POLYTECHNIC_ROADMAP_BY_ID,
  inferDiplomaBranchFilter,
} from '@/constants/roadmaps';
import { roadmapService } from '@/services/roadmapService';
import { getCalendarDateString } from '@/services/gamificationService';
import { useGamification } from '@/context/GamificationContext';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { getSafeTopPadding } from '@/constants/responsive';
import { safeBack } from '@/utils/navigation';

interface AIRoadmapScreenProps {
  embedded?: boolean;
}

export default function AIRoadmapScreen({ embedded = false }: AIRoadmapScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { careerId } = useLocalSearchParams<{ careerId?: string }>();
  const { user } = useUser();
  const { triggerActivity, refreshGamification } = useGamification();
  const { colors, isDark } = useTheme();

  const initialBranch = useMemo<DiplomaBranchFilter>(() => {
    const saved = roadmapService.getSelectedBranch();
    if (saved) return saved;
    return inferDiplomaBranchFilter(user?.branch || user?.department);
  }, [user?.branch, user?.department]);

  const [selectedBranch, setSelectedBranch] = useState<DiplomaBranchFilter>(initialBranch);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectionState, setSelectionState] = useState<{
    routeKey: string | undefined;
    sectorId: string | null;
  }>({
    routeKey: careerId,
    sectorId: careerId && POLYTECHNIC_ROADMAP_BY_ID[String(careerId)] ? String(careerId) : null,
  });

  const selectedSectorId =
    selectionState.routeKey === careerId
      ? selectionState.sectorId
      : careerId && POLYTECHNIC_ROADMAP_BY_ID[String(careerId)]
        ? String(careerId)
        : null;

  const setSelectedSectorId = useCallback(
    (nextId: string | null) => {
      setSelectionState({ routeKey: careerId, sectorId: nextId });
    },
    [careerId]
  );

  const [bookmarks, setBookmarks] = useState<string[]>(() => roadmapService.getBookmarkedSectorIds());
  const [completedStepsMap, setCompletedStepsMap] = useState<Record<string, number[]>>(() => {
    const map: Record<string, number[]> = {};
    POLYTECHNIC_CAREER_ROADMAPS.forEach((s) => {
      map[s.id] = roadmapService.getCompletedSteps(s.id);
    });
    return map;
  });

  useEffect(() => {
    const unsub = roadmapService.subscribe(() => {
      setBookmarks(roadmapService.getBookmarkedSectorIds());
      const map: Record<string, number[]> = {};
      POLYTECHNIC_CAREER_ROADMAPS.forEach((s) => {
        map[s.id] = roadmapService.getCompletedSteps(s.id);
      });
      setCompletedStepsMap(map);
    });
    return unsub;
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (embedded || Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (selectedSectorId) {
          setSelectedSectorId(null);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [embedded, selectedSectorId, setSelectedSectorId])
  );

  const activeSector: CareerDirectionRoadmap | null = selectedSectorId
    ? POLYTECHNIC_ROADMAP_BY_ID[selectedSectorId] || null
    : null;

  const filteredSectors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return POLYTECHNIC_CAREER_ROADMAPS.filter((sector) => {
      const matchesBranch =
        selectedBranch === 'All' ||
        sector.branchOpportunities.some((row) => row.filterKey === selectedBranch);
      if (!matchesBranch) return false;
      if (!q) return true;
      const haystack = [
        sector.number,
        sector.title,
        sector.summary,
        sector.eligibilityAndOrganizations,
        sector.beforeCompletingDiploma,
        sector.pathwayText,
        sector.referencePortalsText,
        ...sector.branchOpportunities.flatMap((b) => [
          b.branch,
          b.opportunitiesToExplore,
          b.whatToLearnNow,
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, selectedBranch]);

  const handleSelectBranch = (branch: DiplomaBranchFilter) => {
    setSelectedBranch(branch);
    roadmapService.setSelectedBranch(branch);
  };

  const handleOpenSector = (sector: CareerDirectionRoadmap) => {
    roadmapService.setActiveSector(sector.id);
    if (embedded) {
      router.push({ pathname: '/roadmap' as any, params: { careerId: sector.id } });
      return;
    }
    setSelectedSectorId(sector.id);
  };

  const handleToggleBookmark = (sectorId: string) => {
    roadmapService.toggleBookmark(sectorId);
  };

  const handleToggleStep = (sectorId: string, idx: number) => {
    const prevSteps = roadmapService.getCompletedSteps(sectorId);
    const isCompleting = !prevSteps.includes(idx);
    roadmapService.togglePathwayStep(sectorId, idx);

    if (isCompleting) {
      const todayStr = getCalendarDateString();
      try {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const globalKey = `@feedx_daily_challenges_${todayStr}`;
        const userKey = user?.id ? `@feedx_daily_challenges_${user.id}_${todayStr}` : null;
        const keys = userKey ? [userKey, globalKey] : [globalKey];
        Promise.all(
          keys.map(async (key) => {
            const raw = await AsyncStorage.getItem(key);
            const map = raw ? JSON.parse(raw) : {};
            map['roadmap_completed'] = true;
            map['roadmap_task'] = true;
            map['phase_completed'] = true;
            map['home_daily_roadmap'] = true;
            await AsyncStorage.setItem(key, JSON.stringify(map));
          })
        ).catch(() => {});
      } catch { }

      if (user?.id && triggerActivity) {
        const refId = `roadmap_${sectorId}_${user.id}_${todayStr}`;
        (async () => {
          try {
            const { supabase } = require('@/lib/supabase');
            await supabase.rpc('record_roadmap_step_completion', {
              p_career_id: sectorId,
              p_step_index: idx,
              p_reference_id: refId,
            });
          } catch (_) {}
          await triggerActivity('roadmap_completed', 20, 20, refId);
          refreshGamification?.(true);
        })().catch(() => {});
      }
    }
  };

  const handleOpenPortal = async (url?: string) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      FeedxAlert.alert(
        'Unable to Open Portal',
        `Please verify and visit ${url.replace(/^https?:\/\//, '')} in your browser.`
      );
    }
  };

  const surfaceBg = isDark ? 'rgba(15, 23, 42, 0.85)' : '#FFFFFF';
  const surfaceBorder = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E5EB';
  const subtleBg = isDark ? 'rgba(255, 255, 255, 0.04)' : '#F5F6F8';

  const renderSectorDetail = (sector: CareerDirectionRoadmap) => {
    const visibleBranches =
      selectedBranch === 'All'
        ? sector.branchOpportunities
        : sector.branchOpportunities.filter((r) => r.filterKey === selectedBranch);
    const branchRowsToShow =
      visibleBranches.length > 0 ? visibleBranches : sector.branchOpportunities;
    const isSaved = bookmarks.includes(sector.id);
    const completedSteps = completedStepsMap[sector.id] || [];

    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {isDark && <LinearGradient colors={['#070D19', '#0F172A', '#020617']} style={StyleSheet.absoluteFill} />}

        {/* Top Nav */}
        <View
          style={[
            styles.topBar,
            {
              paddingTop: getSafeTopPadding(insets.top, 8),
              borderBottomColor: surfaceBorder,
              backgroundColor: isDark ? 'rgba(7, 13, 25, 0.94)' : '#FFFFFF',
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}
            onPress={() => (careerId ? safeBack('/(tabs)') : setSelectedSectorId(null))}
            accessibilityLabel="Back"
          >
            <Feather name="arrow-left" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.topBarEyebrow, { color: sector.accent }]}>
              SECTOR {sector.number} • DIPLOMA ROADMAP
            </Text>
            <Text style={[styles.topBarTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {sector.title}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.iconBtn,
              {
                backgroundColor: isSaved ? `${sector.accent}22` : subtleBg,
                borderColor: isSaved ? sector.accent : surfaceBorder,
              },
            ]}
            onPress={() => handleToggleBookmark(sector.id)}
            accessibilityLabel="Bookmark career sector"
          >
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={isSaved ? sector.accent : colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 28, 36) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Switch to all sectors quick pill when opened via deep link */}
          {Boolean(careerId) && (
            <TouchableOpacity
              style={[styles.allSectorsPill, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}
              onPress={() => setSelectedSectorId(null)}
              activeOpacity={0.8}
            >
              <Feather name="layers" size={14} color="#0055FF" />
              <Text style={[styles.allSectorsPillText, { color: colors.textPrimary }]}>
                View All 10 Career Roadmaps
              </Text>
            </TouchableOpacity>
          )}

          {/* Sector Hero */}
          <Animated.View
            entering={FadeInDown.duration(320)}
            style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
          >
            <View style={styles.sectorHeroHeader}>
              <View style={[styles.sectorNumberBadge, { backgroundColor: `${sector.accent}1E` }]}>
                <Text style={[styles.sectorNumberText, { color: sector.accent }]}>
                  {sector.number}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectorDetailTitle, { color: colors.textPrimary }]}>
                  {sector.number} | {sector.title}
                </Text>
                <Text style={[styles.bodyText, { color: colors.textSecondary, marginTop: 4 }]}>
                  {sector.summary}
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Branch Filter */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
              Branch-wise opportunities and skills
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipScroll}
            >
              {DIPLOMA_BRANCH_FILTERS.map((branch) => {
                const active = selectedBranch === branch.id;
                return (
                  <TouchableOpacity
                    key={branch.id}
                    onPress={() => handleSelectBranch(branch.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? sector.accent : surfaceBg,
                        borderColor: active ? sector.accent : surfaceBorder,
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {branch.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ gap: 10 }}>
              {branchRowsToShow.map((row) => (
                <View
                  key={row.branch}
                  style={[styles.branchCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
                >
                  <View style={styles.branchHeaderRow}>
                    <View style={[styles.branchPill, { backgroundColor: `${sector.accent}1A` }]}>
                      <Text style={[styles.branchPillText, { color: sector.accent }]}>
                        {row.branch}
                      </Text>
                    </View>
                    <Text style={[styles.branchCaption, { color: colors.textMuted }]}>
                      Diploma branch
                    </Text>
                  </View>

                  <View style={[styles.branchFieldBox, { backgroundColor: subtleBg }]}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                      OPPORTUNITIES TO EXPLORE
                    </Text>
                    <Text style={[styles.fieldValue, { color: colors.textPrimary }]}>
                      {row.opportunitiesToExplore}
                    </Text>
                  </View>

                  <View style={[styles.branchFieldBox, { backgroundColor: subtleBg }]}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                      WHAT TO LEARN NOW
                    </Text>
                    <Text style={[styles.fieldValue, { color: colors.textSecondary }]}>
                      {row.whatToLearnNow}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Eligibility and organizations */}
          <Animated.View
            entering={FadeInUp.delay(60).duration(320)}
            style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
          >
            <View style={styles.cardTitleRow}>
              <Feather name="shield" size={16} color={sector.accent} />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Eligibility and organizations
              </Text>
            </View>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              {sector.eligibilityAndOrganizations}
            </Text>
          </Animated.View>

          {/* Before completing your diploma */}
          <Animated.View
            entering={FadeInUp.delay(100).duration(320)}
            style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
          >
            <View style={styles.cardTitleRow}>
              <Feather name="book-open" size={16} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Before completing your diploma
              </Text>
            </View>
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              {sector.beforeCompletingDiploma}
            </Text>
          </Animated.View>

          {/* Step-by-step pathway */}
          <Animated.View
            entering={FadeInUp.delay(140).duration(320)}
            style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
          >
            <View style={styles.cardTitleRow}>
              <MaterialCommunityIcons name="routes" size={18} color="#0055FF" />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Step-by-step pathway
              </Text>
              <Text style={[styles.progressTag, { color: colors.textMuted }]}>
                {completedSteps.length}/{sector.pathwaySteps.length}
              </Text>
            </View>

            <View style={{ gap: 8 }}>
              {sector.pathwaySteps.map((stepText, idx) => {
                const checked = completedSteps.includes(idx);
                return (
                  <TouchableOpacity
                    key={`${idx}-${stepText}`}
                    onPress={() => handleToggleStep(sector.id, idx)}
                    activeOpacity={0.78}
                    style={[
                      styles.stepRow,
                      {
                        backgroundColor: checked ? colors.blueTint : subtleBg,
                        borderColor: checked ? colors.primary : surfaceBorder,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.stepIndex,
                        { backgroundColor: checked ? colors.primary : `${sector.accent}22` },
                      ]}
                    >
                      {checked ? (
                        <Feather name="check" size={13} color="#FFFFFF" />
                      ) : (
                        <Text style={[styles.stepIndexText, { color: sector.accent }]}>
                          {idx + 1}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepText,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {stepText}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.pathwaySummaryText, { color: colors.textMuted }]}>
              {sector.pathwayText}
            </Text>
          </Animated.View>

          {/* Reference portals */}
          <Animated.View
            entering={FadeInUp.delay(180).duration(320)}
            style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
          >
            <View style={styles.cardTitleRow}>
              <Feather name="globe" size={16} color="#0055FF" />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                Reference portals
              </Text>
            </View>

            <View style={styles.portalWrap}>
              {sector.referencePortals.map((portal) =>
                portal.url ? (
                  <TouchableOpacity
                    key={portal.label}
                    style={[
                      styles.portalChip,
                      {
                        backgroundColor: isDark ? 'rgba(0, 85, 255, 0.14)' : '#EDF3FF',
                        borderColor: isDark ? 'rgba(96, 165, 250, 0.35)' : '#BFDBFE',
                      },
                    ]}
                    onPress={() => handleOpenPortal(portal.url)}
                    activeOpacity={0.8}
                  >
                    <Feather name="external-link" size={13} color="#0055FF" />
                    <View>
                      <Text style={styles.portalLabel}>{portal.label}</Text>
                      {Boolean(portal.note) && (
                        <Text style={[styles.portalNote, { color: colors.textMuted }]}>
                          {portal.note}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ) : (
                  <View
                    key={portal.label}
                    style={[styles.portalChip, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}
                  >
                    <Feather name="info" size={13} color={colors.textMuted} />
                    <Text style={[styles.portalStaticLabel, { color: colors.textSecondary }]}>
                      {portal.label}
                    </Text>
                  </View>
                )
              )}
            </View>
          </Animated.View>

          {/* Important Eligibility & Prototype Disclaimer */}
          <View
            style={[
              styles.noticeCard,
              {
                backgroundColor: isDark ? 'rgba(255, 128, 0, 0.10)' : '#FFF1E2',
                borderColor: isDark ? 'rgba(255, 128, 0, 0.30)' : '#FFF1E2',
              },
            ]}
          >
            <View style={styles.cardTitleRow}>
              <Feather name="alert-circle" size={16} color="#FF8000" />
              <Text style={[styles.cardTitle, { color: isDark ? '#FF8000' : '#A94300' }]}>
                {CAREER_ROADMAPS_META.importantEligibilityTitle}
              </Text>
            </View>
            <Text style={[styles.bodyText, { color: isDark ? '#FFF1E2' : '#A94300' }]}>
              {CAREER_ROADMAPS_META.importantEligibilityText}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.feedbackBtn, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
            onPress={() => router.push('/support')}
            activeOpacity={0.82}
          >
            <Feather name="message-square" size={16} color="#0055FF" />
            <Text style={[styles.feedbackBtnText, { color: colors.textPrimary }]}>
              Report Incorrect Info or Suggest a Correction
            </Text>
            <Feather name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  };

  if (activeSector && !embedded) {
    return renderSectorDetail(activeSector);
  }

  const overviewBody = (
    <View style={{ gap: 16 }}>
      {/* Hero & Purpose */}
      <Animated.View
        entering={FadeInDown.duration(340)}
        style={[
          styles.heroBanner,
          {
            backgroundColor: surfaceBg,
            borderColor: isDark ? 'rgba(0, 85, 255, 0.25)' : '#DCE9FF',
          },
        ]}
      >
        <View style={styles.communityPill}>
          <MaterialCommunityIcons name="compass-outline" size={14} color="#0055FF" />
          <Text style={styles.communityPillText}>{CAREER_ROADMAPS_META.community}</Text>
        </View>

        <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
          {CAREER_ROADMAPS_META.title}
        </Text>
        <Text style={[styles.heroSubtitle, { color: isDark ? '#93C5FD' : '#0055FF' }]}>
          {CAREER_ROADMAPS_META.subtitle}
        </Text>

        <View style={[styles.purposeBox, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
          <Text style={[styles.purposeHeading, { color: colors.textPrimary }]}>
            {CAREER_ROADMAPS_META.purposeTitle}
          </Text>
          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            {CAREER_ROADMAPS_META.purposeText}
          </Text>
        </View>
      </Animated.View>

      {/* Search & Branch Filter */}
      <View style={{ gap: 10 }}>
        <View style={[styles.searchBox, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
          <Feather name="search" size={17} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search sectors, roles, RRB, ECET, PSU..."
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {Boolean(searchQuery) && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Feather name="x" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {DIPLOMA_BRANCH_FILTERS.map((branch) => {
            const active = selectedBranch === branch.id;
            return (
              <TouchableOpacity
                key={branch.id}
                onPress={() => handleSelectBranch(branch.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? '#0055FF' : surfaceBg,
                    borderColor: active ? '#0055FF' : surfaceBorder,
                  },
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {branch.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Important eligibility note */}
      <View
        style={[
          styles.noticeCard,
          {
            backgroundColor: isDark ? 'rgba(255, 128, 0, 0.10)' : '#FFF1E2',
            borderColor: isDark ? 'rgba(255, 128, 0, 0.30)' : '#FFF1E2',
          },
        ]}
      >
        <View style={styles.cardTitleRow}>
          <Feather name="alert-triangle" size={16} color="#FF8000" />
          <Text style={[styles.cardTitle, { color: isDark ? '#FF8000' : '#A94300' }]}>
            {CAREER_ROADMAPS_META.importantEligibilityTitle}
          </Text>
        </View>
        <Text style={[styles.bodyText, { color: isDark ? '#FFF1E2' : '#A94300' }]}>
          {CAREER_ROADMAPS_META.importantEligibilityText}
        </Text>
      </View>

      {/* 10 Career Directions */}
      <View style={{ gap: 10 }}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
            10 Career Directions
          </Text>
          <Text style={[styles.countLabel, { color: colors.textMuted }]}>
            {filteredSectors.length} {filteredSectors.length === 1 ? 'sector' : 'sectors'}
          </Text>
        </View>

        {filteredSectors.map((sector) => {
          const branchRow =
            selectedBranch === 'All'
              ? null
              : sector.branchOpportunities.find((b) => b.filterKey === selectedBranch) || null;
          const isSaved = bookmarks.includes(sector.id);
          const doneCount = (completedStepsMap[sector.id] || []).length;

          return (
            <TouchableOpacity
              key={sector.id}
              onPress={() => handleOpenSector(sector)}
              activeOpacity={0.84}
              style={[styles.sectorCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}
            >
              <View style={styles.sectorCardTop}>
                <View style={[styles.sectorNumPill, { backgroundColor: `${sector.accent}1C` }]}>
                  <Text style={[styles.sectorNumText, { color: sector.accent }]}>
                    {sector.number}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectorCardTitle, { color: colors.textPrimary }]}>
                    {sector.title}
                  </Text>
                  <Text style={[styles.sectorCardSummary, { color: colors.textSecondary }]}>
                    {sector.summary}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleToggleBookmark(sector.id)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={isSaved ? 'bookmark' : 'bookmark-outline'}
                    size={19}
                    color={isSaved ? sector.accent : colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {Boolean(branchRow) && (
                <View style={[styles.branchPreviewBox, { backgroundColor: subtleBg }]}>
                  <Text style={[styles.branchPreviewLabel, { color: sector.accent }]}>
                    {branchRow?.branch} Focus
                  </Text>
                  <Text style={[styles.branchPreviewText, { color: colors.textPrimary }]}>
                    {branchRow?.opportunitiesToExplore}
                  </Text>
                  <Text style={[styles.branchLearnText, { color: colors.textMuted }]}>
                    Learn now: {branchRow?.whatToLearnNow}
                  </Text>
                </View>
              )}

              <View style={styles.sectorCardFooter}>
                <Text style={[styles.sectorMetaText, { color: colors.textMuted }]}>
                  {sector.branchOpportunities.length} branch tracks • {doneCount}/
                  {sector.pathwaySteps.length} steps
                </Text>
                <View style={styles.exploreCta}>
                  <Text style={[styles.exploreCtaText, { color: sector.accent }]}>Explore</Text>
                  <Feather name="arrow-right" size={14} color={sector.accent} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {filteredSectors.length === 0 && (
          <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder, alignItems: 'center' }]}>
            <Feather name="compass" size={28} color={colors.textMuted} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary, marginTop: 8 }]}>
              No matching roadmaps found
            </Text>
            <Text style={[styles.bodyText, { color: colors.textMuted, textAlign: 'center' }]}>
              Try clearing your search or switching to All Branches.
            </Text>
          </View>
        )}
      </View>

      {/* Application implementation */}
      <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
        <View style={styles.cardTitleRow}>
          <Feather name="layers" size={16} color="#0055FF" />
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Application implementation
          </Text>
        </View>
        <Text style={[styles.subLabel, { color: colors.textMuted }]}>SUGGESTED NAVIGATION</Text>
        <Text style={[styles.bodyText, { color: colors.textPrimary, fontWeight: '700' }]}>
          {CAREER_ROADMAPS_META.suggestedNavigation}
        </Text>

        <Text style={[styles.subLabel, { color: colors.textMuted, marginTop: 10 }]}>
          CONTENT FIELDS FOR EACH OPPORTUNITY
        </Text>
        <View style={{ gap: 5 }}>
          {CAREER_ROADMAPS_META.opportunityContentFields.map((field) => (
            <View key={field} style={styles.bulletRow}>
              <View style={styles.bulletDot} />
              <Text style={[styles.bulletText, { color: colors.textSecondary }]}>{field}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Prototype disclaimer for students */}
      <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
        <View style={styles.cardTitleRow}>
          <Feather name="info" size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            {CAREER_ROADMAPS_META.prototypeDisclaimerTitle}
          </Text>
        </View>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          {CAREER_ROADMAPS_META.prototypeDisclaimerText}
        </Text>
      </View>

      {/* Editorial checklist before publishing */}
      <View style={[styles.card, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
        <View style={styles.cardTitleRow}>
          <Feather name="check-square" size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            {CAREER_ROADMAPS_META.editorialChecklistTitle}
          </Text>
        </View>
        <View style={{ gap: 6 }}>
          {CAREER_ROADMAPS_META.editorialChecklistItems.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <Feather name="check" size={14} color={colors.primary} style={{ marginTop: 2 }} />
              <Text style={[styles.bulletText, { color: colors.textSecondary }]}>{item}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.feedbackBtn, { backgroundColor: subtleBg, borderColor: surfaceBorder, marginTop: 6 }]}
          onPress={() => router.push('/support')}
          activeOpacity={0.82}
        >
          <Feather name="message-square" size={16} color="#0055FF" />
          <Text style={[styles.feedbackBtnText, { color: colors.textPrimary }]}>
            Send Feedback / Report Correction
          </Text>
          <Feather name="chevron-right" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (embedded) {
    return <View style={{ paddingBottom: 16 }}>{overviewBody}</View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {isDark && <LinearGradient colors={['#070D19', '#0F172A', '#020617']} style={StyleSheet.absoluteFill} />}

      {/* Standalone Screen Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: getSafeTopPadding(insets.top, 8),
            borderBottomColor: surfaceBorder,
            backgroundColor: isDark ? 'rgba(7, 13, 25, 0.94)' : '#FFFFFF',
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}
          onPress={() => safeBack('/(tabs)')}
          accessibilityLabel="Back"
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.topBarEyebrow, { color: '#0055FF' }]}>
            FEEDX POLYTECHNIC COMMUNITY
          </Text>
          <Text style={[styles.topBarTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            Career Roadmaps
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 36) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {overviewBody}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  topBarTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 18,
  },
  scrollContent: {
    padding: 16,
  },
  heroBanner: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  communityPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
  },
  communityPillText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#0055FF',
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.display,
    fontSize: 24,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontFamily: FONT_FAMILY.subheading,
    fontSize: 13.5,
  },
  purposeBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  purposeHeading: {
    fontSize: 13,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    height: 48,
    borderRadius: RADIUS.input,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
  },
  chipScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  noticeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '900',
  },
  countLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectorCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectorCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  sectorNumPill: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectorNumText: {
    fontSize: 14,
    fontWeight: '900',
  },
  sectorCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  sectorCardSummary: {
    fontSize: 13,
    lineHeight: 19,
  },
  branchPreviewBox: {
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  branchPreviewLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  branchPreviewText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  branchLearnText: {
    fontSize: 12,
    lineHeight: 17,
  },
  sectorCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  sectorMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  exploreCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  exploreCtaText: {
    fontSize: 13,
    fontWeight: '800',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  subLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0055FF',
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  feedbackBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  allSectorsPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 12,
  },
  allSectorsPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  sectorHeroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  sectorNumberBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectorNumberText: {
    fontSize: 16,
    fontWeight: '900',
  },
  sectorDetailTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  sectionBlock: {
    gap: 10,
    marginVertical: 14,
  },
  branchCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  branchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  branchPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  branchPillText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  branchCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  branchFieldBox: {
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  fieldValue: {
    fontSize: 13.5,
    lineHeight: 19.5,
    fontWeight: '600',
  },
  progressTag: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  stepIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: {
    fontSize: 12,
    fontWeight: '900',
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  pathwaySummaryText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  portalWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  portalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  portalLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0055FF',
  },
  portalNote: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  portalStaticLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
