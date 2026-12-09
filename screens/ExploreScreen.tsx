import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, TextInput, Dimensions, ActivityIndicator, Share, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeTopPadding, rf, rs, useResponsive } from '@/constants/responsive';
import {
  Bell,
  Search,
  XCircle,
  Zap,
  BookOpen,
  Puzzle,
  Map,
  Eye,
  ArrowRight,
  Folder,
  FolderOpen,
  Star,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';

import { storage } from '@/store/storage';
import BookmarkButton from '@/components/ui/BookmarkButton';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useGamification } from '@/context/GamificationContext';
import { exploreService, QuickLearnLesson, ExploreQuiz } from '@/services/exploreService';
import { supabase } from '@/lib/supabase';
import { resolveResourceCategory, toggleBookmark, getBookmarks } from '@/services/supabaseService';
import { convertDriveUrlToPdfViewerUrl } from '@/utils/googleDrive';
import AIRoadmapScreen from '@/screens/AIRoadmapScreen';

const RESOURCE_CATEGORIES = ['All', 'Notes', 'Previous Year Question Papers', 'Syllabus', 'Lab Manual'];

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const { wallet, streak, transactions, refreshGamification } = useGamification();

  const params = useLocalSearchParams<{ tab?: 'quick' | 'quiz' | 'roadmap' | 'resources' }>();
  const [activeSection, setActiveSection] = useState<'quick' | 'quiz' | 'roadmap' | 'resources'>('quick');

  const [localCompletedQuizzes, setLocalCompletedQuizzes] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');

  // Quick Learn & Quiz data
  const [quickLessons, setQuickLessons] = useState<QuickLearnLesson[]>([]);
  const [quizzes, setQuizzes] = useState<ExploreQuiz[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [quickFilter, setQuickFilter] = useState<'active' | 'completed'>('active');
  const [quizFilter, setQuizFilter] = useState<'active' | 'completed'>('active');

  // Academic Resources data
  const [resources, setResources] = useState<any[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState<boolean>(false);
  const [selectedResourceCategory, setSelectedResourceCategory] = useState<string>('All');
  const [bookmarkedResourceIds, setBookmarkedResourceIds] = useState<Set<string>>(new Set());

  // Listen to router params for tab switching
  useEffect(() => {
    if (params.tab && ['quick', 'quiz', 'roadmap', 'resources'].includes(params.tab)) {
      const t = setTimeout(() => setActiveSection(params.tab as any), 0);
      return () => clearTimeout(t);
    }
  }, [params.tab]);

  const userId = user?.id;

  const loadUserBookmarks = async () => {
    if (!userId) return;
    try {
      const bmarks = await getBookmarks(userId);
      if (bmarks && Array.isArray(bmarks)) {
        const resIds = new Set(
          bmarks
            .filter((b) => b && (b.entity_type === 'resource' || b.type === 'resource'))
            .map((b) => b.entity_id || b.id)
        );
        setBookmarkedResourceIds(resIds);
      }
    } catch (e) {
      console.warn('[ExploreScreen] Error loading bookmarks:', e);
    }
  };

  const loadExploreData = async () => {
    setLoading(true);
    try {
      const [lessonsData, quizData] = await Promise.all([
        exploreService.getQuickLearnLessons('All', debouncedQuery),
        exploreService.getQuizzes('All'),
      ]);
      setQuickLessons(lessonsData);
      setQuizzes(quizData);
    } catch (e) {
      console.warn('Load explore data error:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadAcademicResources = async () => {
    setResourcesLoading(true);
    try {
      let query = supabase
        .from('resources')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);

      if (debouncedQuery.trim()) {
        query = query.ilike('title', `%${debouncedQuery.trim()}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      setResources(data || []);
    } catch (err) {
      console.warn('Load academic resources error:', err);
    } finally {
      setResourcesLoading(false);
    }
  };

  // Debounce search query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Load Quick Learn & Quiz on debounced query change
  useEffect(() => {
    const timer = setTimeout(() => {
      loadExploreData();
    }, 0);
    return () => clearTimeout(timer);
  }, [debouncedQuery]);

  // Load Resources when resources section is active or query changes
  useEffect(() => {
    if (activeSection === 'resources') {
      const timer = setTimeout(() => {
        loadAcademicResources();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [activeSection, debouncedQuery]);

  const lastExploreFocusRef = useRef<number>(0);

  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastExploreFocusRef.current > 30_000) {
        lastExploreFocusRef.current = now;
        refreshGamification();
        loadUserBookmarks();

        if (user?.id) {
          exploreService.getUserLessonProgress(user.id).catch(() => { });
        }
      }

      (async () => {
        try {
          const keys = await AsyncStorage.getAllKeys();
          const completedIds = new Set<string>();
          const attemptKeys: string[] = [];

          for (const key of keys) {
            if (key.startsWith('@completed_quiz_')) {
              const parts = key.replace('@completed_quiz_', '');
              if (parts) {
                const subParts = parts.split('_');
                const last = subParts[subParts.length - 1];
                if (last) completedIds.add(last);
                completedIds.add(parts);
              }
            } else if (key.startsWith('@quiz_attempt_')) {
              attemptKeys.push(key);
            }
          }

          if (attemptKeys.length > 0) {
            const pairs = await AsyncStorage.multiGet(attemptKeys);
            for (const [, val] of pairs) {
              if (!val) continue;
              try {
                const parsed = JSON.parse(val);
                if (parsed.status === 'COMPLETED' && parsed.quiz_id) {
                  completedIds.add(parsed.quiz_id);
                }
              } catch (_) { }
            }
          }

          setLocalCompletedQuizzes(Array.from(completedIds));
        } catch (e) {
          console.warn('[ExploreScreen] Error loading local quiz completions:', e);
        }
      })();
    }, [user?.id, refreshGamification])
  );


  // Helper check for lesson completion
  const checkIsLessonCompleted = useCallback(
    (lessonId: string) => {
      try {
        const keysToCheck = [
          `lesson_completed_${userId || 'guest'}_${lessonId}`,
          `lesson_completed__${lessonId}`,
          `lesson_completed_${lessonId}`,
          `lesson_completed_guest_${lessonId}`,
        ];
        for (const k of keysToCheck) {
          if (storage.getBoolean(k)) return true;
        }
      } catch (e) { }

      return transactions.some((t) => {
        const type = (t.activity_type || '').toLowerCase();
        const isResourceRead =
          type === 'resource_read' ||
          type === 'quick_learn' ||
          type.includes('quick_learn') ||
          type.includes('resource_read');
        const matchesId =
          t.reference_id === lessonId ||
          (t.reference_id && String(t.reference_id).includes(lessonId)) ||
          (t.description && String(t.description).includes(lessonId));
        return isResourceRead && matchesId;
      });
    },
    [userId, transactions]
  );

  // Helper check for quiz completion
  const checkIsQuizCompleted = useCallback(
    (quizId: string) => {
      const isLocallyDone =
        localCompletedQuizzes.includes(quizId) ||
        localCompletedQuizzes.some((id) => id.includes(quizId) || quizId.includes(id));
      const isTxDone = transactions.some((t) => {
        const type = (t.activity_type || '').toLowerCase();
        const isQuizCompleted = type === 'quiz_completed' || type === 'explore_quiz' || type === 'daily_quiz';
        const matchesId =
          t.reference_id === quizId ||
          (t.reference_id && String(t.reference_id).includes(quizId)) ||
          (t.description && String(t.description).includes(quizId));
        return isQuizCompleted && matchesId;
      });
      return isLocallyDone || isTxDone;
    },
    [localCompletedQuizzes, transactions]
  );

  // Resource bookmark toggle
  const handleToggleBookmark = async (resourceId: string) => {
    if (!user?.id) {
      FeedxAlert.alert('Sign In Required', 'Please log in to bookmark resources.');
      return;
    }

    setBookmarkedResourceIds((prev) => {
      const next = new Set(prev);
      if (next.has(resourceId)) next.delete(resourceId);
      else next.add(resourceId);
      return next;
    });

    try {
      await toggleBookmark(user.id, 'resource', resourceId);
    } catch (e) {
      console.warn('Toggle bookmark error:', e);
    }
  };

  // Open resource document
  const handleOpenResource = async (item: any) => {
    if (!item?.file_url) {
      FeedxAlert.alert('Resource Unavailable', 'This resource does not have an attached document.');
      return;
    }
    const targetUrl = convertDriveUrlToPdfViewerUrl(item.file_url);
    try {
      await WebBrowser.openBrowserAsync(targetUrl);
    } catch (err) {
      Linking.openURL(targetUrl);
    }
  };

  // Share resource document
  const handleShareResource = async (item: any) => {
    try {
      await Share.share({
        message: `Check out this resource on FEEDX: ${item.title}\n${item.file_url || ''}`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  // Filtered academic resources
  const filteredResources = useMemo(() => {
    return resources.filter((item) => {
      if (selectedResourceCategory === 'All') return true;
      const cat = String(resolveResourceCategory(item));
      const isPYQFilter =
        selectedResourceCategory === 'Previous Year Question Papers' ||
        selectedResourceCategory === 'Previous Year Papers' ||
        selectedResourceCategory.includes('Question') ||
        selectedResourceCategory.includes('Paper');

      if (isPYQFilter) {
        return (
          cat === 'Previous Year Question Papers' ||
          cat === 'Previous Year Papers' ||
          cat.includes('Paper') ||
          cat.includes('PYQ') ||
          cat.includes('Question')
        );
      }
      if (selectedResourceCategory === 'Notes') {
        return (
          cat === 'Notes' &&
          !cat.includes('Paper') &&
          !cat.includes('PYQ') &&
          !cat.includes('Question')
        );
      }
      return cat === selectedResourceCategory;
    });
  }, [resources, selectedResourceCategory]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={['#0F172A', '#020617']} style={StyleSheet.absoluteFill} />}

      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.systemBadge, { color: colors.primary }]}>Learning hub</Text>
          <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>Explore</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
          <TouchableOpacity
            style={[styles.headerTokenBadge, { backgroundColor: colors.blueTint, borderColor: isDark ? 'rgba(61,131,246,0.28)' : 'rgba(61,131,246,0.18)' }]}
            onPress={() => router.push('/rewards')}
            activeOpacity={0.8}
          >
            <Star size={13} color={colors.primary} strokeWidth={2} />
            <Text style={[styles.headerTokenText, { color: colors.primary }]}>
              {wallet?.tokens !== undefined ? wallet.tokens : (user?.tokens ?? 0)}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerBellBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={() => router.push('/(tabs)/updates' as any)}
            activeOpacity={0.8}
          >
            <Bell size={17} color={colors.textSecondary} strokeWidth={1.9} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(safeBottom + 96, 110),
          },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Search Bar */}
        {activeSection !== 'roadmap' && (
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Search size={rs(16)} color={colors.textMuted} strokeWidth={2} />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder={
                activeSection === 'resources'
                  ? 'Search notes, PYQs, syllabus...'
                  : 'Search lessons, topics & practice...'
              }
              placeholderTextColor={colors.inputPlaceholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: rs(4) }}>
                <XCircle size={rs(16)} color={colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            )}
            {(loading || resourcesLoading) && (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: rs(8) }} />
            )}
          </View>
        )}

        {/* 2x2 Hub Grid */}
        <View style={styles.hubsGrid}>
          {/* Row 1: Quick Learn (Warm Orange) & Resources (Blue) */}
          <View style={styles.hubsRow}>
            {/* 1. Quick Learn */}
            <TouchableOpacity
              style={[
                styles.hubCard,
                {
                  backgroundColor: activeSection === 'quick' ? colors.orangeTint : colors.card,
                  borderColor: activeSection === 'quick' ? colors.orange : colors.cardBorder,
                },
              ]}
              onPress={() => setActiveSection('quick')}
              activeOpacity={0.8}
            >
              <View style={styles.hubTopRow}>
                <View style={[styles.hubIconBox, { backgroundColor: colors.orangeTint }]}>
                  <Zap size={rs(17)} color={colors.orange} strokeWidth={2} />
                </View>
              </View>
              <Text style={[styles.hubTitle, { color: activeSection === 'quick' ? colors.orangeDark : colors.textPrimary }]}>
                Quick Learn
              </Text>
              <Text style={[styles.hubSubtitle, { color: colors.textSecondary }]}>Micro lessons</Text>
            </TouchableOpacity>

            {/* 2. Resources */}
            <TouchableOpacity
              style={[
                styles.hubCard,
                {
                  backgroundColor: activeSection === 'resources' ? colors.blueTint : colors.card,
                  borderColor: activeSection === 'resources' ? colors.primary : colors.cardBorder,
                },
              ]}
              onPress={() => setActiveSection('resources')}
              activeOpacity={0.8}
            >
              <View style={styles.hubTopRow}>
                <View style={[styles.hubIconBox, { backgroundColor: colors.blueTint }]}>
                  <BookOpen size={rs(17)} color={colors.primary} strokeWidth={2} />
                </View>
              </View>
              <Text style={[styles.hubTitle, { color: activeSection === 'resources' ? colors.primary : colors.textPrimary }]}>
                Resources
              </Text>
              <Text style={[styles.hubSubtitle, { color: colors.textSecondary }]}>Notes & papers</Text>
            </TouchableOpacity>
          </View>

          {/* Row 2: Practice (Blue) & Roadmaps (Warm Orange) */}
          <View style={styles.hubsRow}>
            {/* 3. Practice */}
            <TouchableOpacity
              style={[
                styles.hubCard,
                {
                  backgroundColor: activeSection === 'quiz' ? colors.blueTint : colors.card,
                  borderColor: activeSection === 'quiz' ? colors.primary : colors.cardBorder,
                },
              ]}
              onPress={() => setActiveSection('quiz')}
              activeOpacity={0.8}
            >
              <View style={styles.hubTopRow}>
                <View style={[styles.hubIconBox, { backgroundColor: colors.blueTint }]}>
                  <Puzzle size={rs(17)} color={colors.primary} strokeWidth={2} />
                </View>
              </View>
              <Text style={[styles.hubTitle, { color: activeSection === 'quiz' ? colors.primary : colors.textPrimary }]}>
                Practice
              </Text>
              <Text style={[styles.hubSubtitle, { color: colors.textSecondary }]}>Quizzes & drills</Text>
            </TouchableOpacity>

            {/* 4. Roadmaps */}
            <TouchableOpacity
              style={[
                styles.hubCard,
                {
                  backgroundColor: activeSection === 'roadmap' ? colors.orangeTint : colors.card,
                  borderColor: activeSection === 'roadmap' ? colors.orange : colors.cardBorder,
                },
              ]}
              onPress={() => setActiveSection('roadmap')}
              activeOpacity={0.8}
            >
              <View style={styles.hubTopRow}>
                <View style={[styles.hubIconBox, { backgroundColor: colors.orangeTint }]}>
                  <Map size={rs(17)} color={colors.orange} strokeWidth={2} />
                </View>
              </View>
              <Text style={[styles.hubTitle, { color: activeSection === 'roadmap' ? colors.orangeDark : colors.textPrimary }]}>
                Roadmaps
              </Text>
              <Text style={[styles.hubSubtitle, { color: colors.textSecondary }]}>Learning paths</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* SECTION 1: QUICK LEARN (Default) */}
        {activeSection === 'quick' && (() => {
          const completedLessons = quickLessons.filter((lesson) => checkIsLessonCompleted(lesson.id));
          const activeLessons = quickLessons.filter((lesson) => !checkIsLessonCompleted(lesson.id));
          const displayedLessons = quickFilter === 'active' ? activeLessons : completedLessons;

          return (
            <View style={styles.sectionContainer}>
              {/* Section Header with Book Icon */}
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <Zap size={rs(17)} color={colors.orange} strokeWidth={2} style={{ marginRight: rs(6) }} />
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Quick Learn</Text>
                </View>
              </View>

              {/* Sub-Filter Pills */}
              <View style={styles.filterTabsRow}>
                <TouchableOpacity
                  style={[
                    styles.filterTabPill,
                    {
                      backgroundColor: quickFilter === 'active' ? colors.primary : colors.card,
                      borderColor: quickFilter === 'active' ? colors.primary : colors.cardBorder,
                    },
                  ]}
                  onPress={() => setQuickFilter('active')}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      { color: quickFilter === 'active' ? '#FFFFFF' : colors.textSecondary },
                      quickFilter === 'active' && styles.filterTabTextActive,
                    ]}
                  >
                    Active ({activeLessons.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterTabPill,
                    {
                      backgroundColor: quickFilter === 'completed' ? colors.primary : colors.card,
                      borderColor: quickFilter === 'completed' ? colors.primary : colors.cardBorder,
                    },
                  ]}
                  onPress={() => setQuickFilter('completed')}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      { color: quickFilter === 'completed' ? '#FFFFFF' : colors.textSecondary },
                      quickFilter === 'completed' && styles.filterTabTextActive,
                    ]}
                  >
                    Completed ({completedLessons.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Lesson Cards */}
              {displayedLessons.length > 0 ? (
                displayedLessons.map((item, idx) => (
                  <Animated.View key={item.id} entering={FadeInDown.delay(idx * 30).springify()}>
                    <TouchableOpacity
                      style={[
                        styles.lessonCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.cardBorder,
                        },
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: '/quick-learn-detail' as any,
                          params: { id: item.id, source: 'explore' },
                        })
                      }
                      activeOpacity={0.85}
                    >
                      <View style={styles.lessonMetaRow}>
                        <View style={[styles.deptPill, { backgroundColor: colors.blueTint }]}>
                          <Text style={[styles.deptPillText, { color: colors.primary }]}>{item.branch || 'CSE'}</Text>
                        </View>
                        <Text style={[styles.lessonMetaText, { color: colors.textMuted }]}>
                          {item.difficulty || 'Beginner'} • {item.estimated_minutes || 3} min
                        </Text>
                      </View>

                      <Text style={[styles.lessonTitle, { color: colors.textPrimary }]}>
                        {item.title}
                      </Text>

                      <Text style={[styles.lessonDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                        {item.short_description || `Master ${item.title} fundamentals with quick reading and practice MCQs.`}
                      </Text>

                      <View style={styles.lessonBottomRow}>
                        <View style={[styles.fxBadgePill, { backgroundColor: colors.orangeTint }]}>
                          <Text style={[styles.fxBadgeText, { color: colors.orangeDark }]}>+10 pts</Text>
                        </View>
                        <View style={[styles.readLessonBtn, { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                          <Text style={styles.readLessonBtnText}>
                            {quickFilter === 'active' ? 'Read lesson' : 'Review lesson'}
                          </Text>
                          <ArrowRight size={13} color="#FFFFFF" strokeWidth={2.2} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  </Animated.View>
                ))
              ) : (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>
                    No {quickFilter} lessons found.
                  </Text>
                </View>
              )}
            </View>
          );
        })()}

        {/* SECTION 2: ACADEMIC RESOURCES */}
        {activeSection === 'resources' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <FolderOpen size={rs(17)} color={colors.primary} strokeWidth={2} style={{ marginRight: rs(6) }} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Academic resources</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(tabs)/academics' as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={[styles.fullHubLink, { color: colors.primary }]}>Academics hub</Text>
                <ArrowRight size={13} color={colors.primary} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            {/* Category Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
              {RESOURCE_CATEGORIES.map((cat) => {
                const isSelected = selectedResourceCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryPill,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.card,
                        borderColor: isSelected ? colors.primary : colors.cardBorder,
                      },
                    ]}
                    onPress={() => setSelectedResourceCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.categoryPillText,
                        { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                        isSelected && styles.categoryPillTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Resources List */}
            {resourcesLoading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textMuted }]}>Loading academic resources...</Text>
              </View>
            ) : filteredResources.length > 0 ? (
              filteredResources.map((res, idx) => {
                const category = resolveResourceCategory(res);
                const isBookmarked = bookmarkedResourceIds.has(res.id);

                return (
                  <Animated.View key={res.id} entering={FadeInDown.delay(idx * 30).springify()}>
                    <View
                      style={[
                        styles.resourceCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.cardBorder,
                        },
                      ]}
                    >
                      <View style={styles.resourceHeaderRow}>
                        <View style={[styles.resourceBadge, { backgroundColor: colors.blueTint }]}>
                          <Text style={[styles.resourceBadgeText, { color: colors.primary }]}>{category}</Text>
                        </View>
                        <BookmarkButton
                          isBookmarked={isBookmarked}
                          onPress={() => handleToggleBookmark(res.id)}
                          size={28}
                          iconSize={15}
                        />
                      </View>

                      <Text style={[styles.resourceTitle, { color: colors.textPrimary }]} numberOfLines={2}>
                        {res.title}
                      </Text>
                      {res.subject && (
                        <Text style={[styles.resourceSubject, { color: colors.textSecondary }]} numberOfLines={1}>
                          {res.subject}
                        </Text>
                      )}

                      <View style={styles.resourceFooter}>
                        <View style={[styles.pdfBadge, { backgroundColor: colors.surface, borderColor: colors.cardBorder, borderWidth: 1 }]}>
                          <Text style={[styles.pdfBadgeText, { color: colors.textSecondary }]}>PDF document</Text>
                        </View>
                        <TouchableOpacity
                          style={[styles.openDocBtn, { backgroundColor: colors.primary }]}
                          onPress={() => handleOpenResource(res)}
                          activeOpacity={0.8}
                        >
                          <Eye size={rs(13)} color="#FFFFFF" strokeWidth={2} style={{ marginRight: rs(5) }} />
                          <Text style={styles.openDocText}>View document</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Animated.View>
                );
              })
            ) : (
              <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Folder size={rs(30)} color={colors.textMuted} strokeWidth={1.8} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No resources found</Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  {searchQuery ? `No resources matching "${searchQuery}"` : 'No study materials in this category.'}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* SECTION 3: PRACTICE */}
        {activeSection === 'quiz' && (() => {
          const completedQuizzes = quizzes.filter((quiz) => checkIsQuizCompleted(quiz.id));
          const activeQuizzes = quizzes.filter((quiz) => !checkIsQuizCompleted(quiz.id));
          const displayedQuizzes = quizFilter === 'active' ? activeQuizzes : completedQuizzes;

          return (
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <Puzzle size={rs(17)} color={colors.primary} strokeWidth={2} style={{ marginRight: rs(6) }} />
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Practice</Text>
                </View>
              </View>

              {/* Sub-Filter Pills */}
              <View style={styles.filterTabsRow}>
                <TouchableOpacity
                  style={[
                    styles.filterTabPill,
                    {
                      backgroundColor: quizFilter === 'active' ? colors.primary : colors.card,
                      borderColor: quizFilter === 'active' ? colors.primary : colors.cardBorder,
                    },
                  ]}
                  onPress={() => setQuizFilter('active')}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      { color: quizFilter === 'active' ? '#FFFFFF' : colors.textSecondary },
                      quizFilter === 'active' && styles.filterTabTextActive,
                    ]}
                  >
                    Active ({activeQuizzes.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterTabPill,
                    {
                      backgroundColor: quizFilter === 'completed' ? colors.primary : colors.card,
                      borderColor: quizFilter === 'completed' ? colors.primary : colors.cardBorder,
                    },
                  ]}
                  onPress={() => setQuizFilter('completed')}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      { color: quizFilter === 'completed' ? '#FFFFFF' : colors.textSecondary },
                      quizFilter === 'completed' && styles.filterTabTextActive,
                    ]}
                  >
                    Completed ({completedQuizzes.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {displayedQuizzes.length > 0 ? (
                displayedQuizzes.map((quiz, idx) => (
                  <Animated.View key={quiz.id} entering={FadeInDown.delay(idx * 30).springify()}>
                    <TouchableOpacity
                      style={[
                        styles.lessonCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.cardBorder,
                        },
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: '/daily-quiz' as any,
                          params: { quizId: quiz.id, source: 'explore', isDaily: 'false' },
                        })
                      }
                      activeOpacity={0.85}
                    >
                      <View style={styles.lessonMetaRow}>
                        <View style={[styles.deptPill, { backgroundColor: colors.blueTint }]}>
                          <Text style={[styles.deptPillText, { color: colors.primary }]}>{quiz.category || 'Practice quiz'}</Text>
                        </View>
                        <Text style={[styles.lessonMetaText, { color: colors.textMuted }]}>
                          {quiz.question_count || 10} MCQs • ~{quiz.estimated_minutes || 5} min
                        </Text>
                      </View>

                      <Text style={[styles.lessonTitle, { color: colors.textPrimary }]}>
                        {quiz.title}
                      </Text>
                      <Text style={[styles.lessonDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                        {quiz.description || 'Test your understanding with targeted practice questions.'}
                      </Text>

                      <View style={styles.lessonBottomRow}>
                        <View style={[styles.fxBadgePill, { backgroundColor: colors.orangeTint }]}>
                          <Text style={[styles.fxBadgeText, { color: colors.orangeDark }]}>+15 pts</Text>
                        </View>
                        <View style={[styles.readLessonBtn, { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                          <Text style={styles.readLessonBtnText}>
                            {quizFilter === 'active' ? 'Start practice' : 'Retake practice'}
                          </Text>
                          <ArrowRight size={13} color="#FFFFFF" strokeWidth={2.2} />
                        </View>
                      </View>
                    </TouchableOpacity>
                  </Animated.View>
                ))
              ) : (
                <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>
                    No {quizFilter} practice sets available.
                  </Text>
                </View>
              )}
            </View>
          );
        })()}

        {/* SECTION 4: CAREER ROADMAPS */}
        {activeSection === 'roadmap' && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Map size={rs(17)} color={colors.orange} strokeWidth={2} style={{ marginRight: rs(6) }} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Roadmaps</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/roadmap' as any)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={[styles.fullHubLink, { color: colors.primary }]}>Full view</Text>
                <ArrowRight size={13} color={colors.primary} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>
            <AIRoadmapScreen embedded />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: rs(16),
    paddingBottom: rs(12),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTokenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(5),
    paddingHorizontal: rs(10),
    paddingVertical: rs(6),
    borderRadius: rs(20),
    borderWidth: 1,
  },
  headerBellBtn: {
    width: rs(36),
    height: rs(36),
    borderRadius: rs(12),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTokenText: {
    color: '#0055FF',
    fontSize: rf(13),
    fontWeight: '800',
  },
  systemBadge: {
    color: '#0055FF',
    fontSize: rf(10.5),
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: rs(3),
  },
  mainTitle: {
    fontSize: rf(18),
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingHorizontal: rs(16),
    paddingBottom: rs(120),
    gap: rs(14),
  },
  searchBox: {
    height: rs(44),
    borderRadius: rs(12),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(12),
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: rs(8),
    fontSize: rf(12.5),
    fontWeight: '500',
  },
  hubsGrid: {
    gap: rs(10),
  },
  hubsRow: {
    flexDirection: 'row',
    gap: rs(10),
  },
  hubCard: {
    flex: 1,
    borderRadius: rs(14),
    padding: rs(12),
    borderWidth: 1.5,
  },
  hubCardActive: {
    backgroundColor: '#0F1E36',
    borderColor: '#0055FF',
  },
  hubCardInactive: {
    backgroundColor: '#111827',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  hubTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rs(10),
  },
  hubIconBox: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(8),
    justifyContent: 'center',
    alignItems: 'center',
  },
  hubBadgePill: {
    paddingHorizontal: rs(6),
    paddingVertical: rs(2),
    borderRadius: rs(5),
  },
  hubBadgeText: {
    fontSize: rf(9.5),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  hubTitle: {
    fontSize: rf(13.5),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  hubTitleActive: {
    color: '#0055FF',
  },
  hubSubtitle: {
    fontSize: rf(10.5),
    color: '#94A3B8',
    marginTop: rs(2),
  },
  sectionContainer: {
    marginTop: rs(4),
    gap: rs(12),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: rf(15),
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  fullHubLink: {
    color: '#0055FF',
    fontSize: rf(11.5),
    fontWeight: '700',
  },
  filterTabsRow: {
    flexDirection: 'row',
    gap: rs(8),
  },
  filterTabPill: {
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
    borderRadius: rs(16),
    borderWidth: 1,
  },
  filterTabActive: {
    backgroundColor: '#0055FF',
    borderColor: '#0055FF',
  },
  filterTabInactive: {
    backgroundColor: '#111827',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterTabText: {
    fontSize: rf(11.5),
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  lessonCard: {
    borderRadius: rs(14),
    padding: rs(12),
    borderWidth: 1,
    gap: rs(7),
  },
  lessonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deptPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
    paddingHorizontal: rs(7),
    paddingVertical: rs(2.5),
    borderRadius: rs(5),
    marginRight: rs(6),
  },
  deptPillText: {
    color: '#0055FF',
    fontSize: rf(10),
    fontWeight: '800',
  },
  lessonMetaText: {
    color: '#94A3B8',
    fontSize: rf(10.5),
    fontWeight: '500',
  },
  lessonTitle: {
    fontSize: rf(13.5),
    fontWeight: '700',
    letterSpacing: 0.1,
    marginTop: rs(2),
  },
  lessonDesc: {
    color: '#94A3B8',
    fontSize: rf(11.5),
    lineHeight: rf(16),
  },
  lessonBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: rs(4),
  },
  fxBadgePill: {
    backgroundColor: '#FFF1E2',
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
    borderRadius: 999,
  },
  fxBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#A94300',
    fontSize: rf(10.5),
  },
  readLessonBtn: {
    backgroundColor: '#0055FF',
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: RADIUS.button,
  },
  readLessonBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: rf(11.5),
  },
  categoryScroll: {
    gap: rs(6),
    paddingVertical: rs(2),
  },
  categoryPill: {
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
    borderRadius: 999,
    borderWidth: 1,
  },
  categoryPillActive: {
    backgroundColor: '#0055FF',
    borderColor: '#0055FF',
  },
  categoryPillInactive: {
    backgroundColor: '#111827',
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  categoryPillText: {
    fontSize: rf(11),
    fontWeight: '600',
    color: '#94A3B8',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  resourceCard: {
    borderRadius: RADIUS.card,
    padding: rs(14),
    borderWidth: 1,
    gap: rs(7),
  },
  resourceHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resourceBadge: {
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
    paddingHorizontal: rs(8),
    paddingVertical: rs(3),
    borderRadius: 999,
  },
  resourceBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#0055FF',
    fontSize: rf(10),
  },
  resourceTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: rf(13.5),
    lineHeight: rf(17),
  },
  resourceSubject: {
    fontSize: rf(10.5),
    color: '#94A3B8',
    fontWeight: '500',
  },
  resourceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: rs(4),
  },
  pdfBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: rs(8),
    paddingVertical: rs(4),
    borderRadius: rs(6),
  },
  pdfBadgeText: {
    color: '#94A3B8',
    fontSize: rf(10.5),
    fontWeight: '600',
  },
  openDocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0055FF',
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: RADIUS.button,
  },
  openDocText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: rf(11),
  },
  loadingBox: {
    padding: rs(20),
    alignItems: 'center',
    gap: rs(6),
  },
  loadingText: {
    fontSize: rf(11),
    color: '#94A3B8',
    fontWeight: '500',
  },
  emptyBox: {
    padding: rs(20),
    borderRadius: rs(14),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs(6),
  },
  emptyTitle: {
    fontSize: rf(13),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySub: {
    fontSize: rf(11),
    color: '#94A3B8',
    textAlign: 'center',
  },
});
