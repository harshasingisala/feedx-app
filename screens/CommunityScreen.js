import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, View, Text, TouchableOpacity, RefreshControl, TextInput, ScrollView, Share, ActivityIndicator, AppState, Platform, Modal } from 'react-native';
import { scheduleAfterTransition } from '@/utils/scheduleIdle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeTopPadding, useResponsive } from '@/constants/responsive';
import { ArrowLeft, Search, X, Info, RefreshCw, ArrowUpCircle, BarChart2, Bell, Shield, ExternalLink } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter, useFocusEffect } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/context/UserContext';
import { useDebounce } from '@/hooks/useDebounce';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/context/ThemeContext';
import {
  getCommunityPosts,
  deleteCommunityPostAdmin,
  togglePinPostAdmin,
  togglePostLike,
  togglePostReaction,
  toggleBookmark,
} from '@/services/supabaseService';
import { SPACING, RADIUS, FONT, FONT_FAMILY } from '@/constants/theme';
import { SkeletonLoader } from '@/components/ui/Loaders';
import { CategoryFilterBar } from '@/components/community/CategoryFilterBar';
import { CommunityPostCard } from '@/components/community/CommunityPostCard';
import { CreatePollModal } from '@/components/community/CreatePollModal';
import { PostCommentSheet } from '@/components/community/PostCommentSheet';
import { PostOptionsSheet } from '@/components/community/PostOptionsSheet';
import { resolveCommunityMedia } from '@/utils/mediaResolver';
import { Image as ExpoImage } from 'expo-image';
import { safeBack } from '@/utils/navigation';
import { LEGAL_URLS, openLegalUrl } from '@/components/legal/legalLinks';

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isTabletOrLarger, safeTop, safeBottom, horizontalPadding } = useResponsive();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [likedPosts, setLikedPosts] = useState({});
  const [userReactions, setUserReactions] = useState({});
  const [bookmarkedPosts, setBookmarkedPosts] = useState({});
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [activeCommentPost, setActiveCommentPost] = useState(null);
  const [activeOptionsPost, setActiveOptionsPost] = useState(null);
  const [activeVisiblePostId, setActiveVisiblePostId] = useState(null);
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);

  const role = String(user?.role || '').trim().toLowerCase();
  const isSuperAdmin = role === 'super_admin' || role === 'admin' || role === 'inst_admin';

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Infinite Query for Community Posts with debounced search & real-time reactions
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    refetch,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ['communityPosts', selectedCategory, debouncedSearchQuery, user?.id],
    queryFn: async ({ pageParam = 0 }) => {
      const posts = await getCommunityPosts(pageParam, 20, selectedCategory, debouncedSearchQuery, 'Newest', user?.id);
      return posts || [];
    },
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.length === 20 ? allPages.length : undefined;
    },
    staleTime: 1000 * 60 * 2,
  });

  const posts = useMemo(() => data?.pages?.flat() || [], [data]);

  // Instant Media Acceleration: Prefetch first batch of post images into disk-memory cache
  useEffect(() => {
    if (!posts || posts.length === 0) return;
    const urlsToPrefetch = [];
    posts.slice(0, 8).forEach((p) => {
      try {
        const resolved = resolveCommunityMedia(p);
        if (resolved?.type === 'image' && resolved.mediaUrls?.length) {
          resolved.mediaUrls.slice(0, 2).forEach((u) => {
            if (u && typeof u === 'string') urlsToPrefetch.push(u);
          });
        } else if (resolved?.thumbnailUrl) {
          urlsToPrefetch.push(resolved.thumbnailUrl);
        }
      } catch (_) {}
    });
    if (urlsToPrefetch.length > 0) {
      ExpoImage.prefetch(urlsToPrefetch, 'memory-disk').catch(() => {});
    }
  }, [posts]);

  // User engagement status
  const fetchUserEngagement = async () => {
    if (!user?.id) return;
    try {
      const [likesRes, bookmarksRes] = await Promise.all([
        supabase.from('community_likes').select('post_id, reaction_emoji, student_id, user_id').or(`student_id.eq.${user.id},user_id.eq.${user.id}`),
        supabase.from('bookmarks').select('entity_id').eq('user_id', user.id).eq('entity_type', 'community_post'),
      ]);

      const likesMap = {};
      const reactionsMap = {};
      (likesRes.data || []).forEach((l) => {
        likesMap[l.post_id] = true;
        if (l.reaction_emoji) {
          reactionsMap[l.post_id] = l.reaction_emoji;
        }
      });
      setLikedPosts((prev) => ({ ...prev, ...likesMap }));
      setUserReactions((prev) => ({ ...prev, ...reactionsMap }));

      const bookmarksMap = {};
      (bookmarksRes.data || []).forEach((b) => { bookmarksMap[b.entity_id] = true; });
      setBookmarkedPosts((prev) => ({ ...prev, ...bookmarksMap }));
    } catch (e) {
      console.warn('[CommunityScreen] Engagement fetch warning:', e);
    }
  };

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void fetchUserEngagement();
    }, 0);

    let rtTimeout = null;
    const scheduleRefetch = (withEngagement = false) => {
      if (rtTimeout) clearTimeout(rtTimeout);
      rtTimeout = setTimeout(() => {
        refetch();
        if (withEngagement) fetchUserEngagement();
      }, 500);
    };

    const channelName = 'community_posts_realtime_shared';
    const postsChannel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_posts' }, () => {
        scheduleRefetch(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_likes' }, () => {
        scheduleRefetch(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'community_comments' }, () => {
        scheduleRefetch(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls' }, () => {
        scheduleRefetch(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, () => {
        scheduleRefetch(false);
      })
      .subscribe();

    return () => {
      if (rtTimeout) clearTimeout(rtTimeout);
      supabase.removeChannel(postsChannel);
    };
  }, [user?.id]);

  const lastCommunityFocusRef = useRef(0);

  // Pause all video playback when navigating away from Community screen
  useFocusEffect(
    useCallback(() => {
      const focusTimer = setTimeout(() => setIsScreenFocused(true), 0);
      const now = Date.now();
      let task = null;
      if (now - lastCommunityFocusRef.current > 20_000) {
        lastCommunityFocusRef.current = now;
        task = scheduleAfterTransition(() => {
          fetchUserEngagement();
        });
      }
      return () => {
        clearTimeout(focusTimer);
        setIsScreenFocused(false);
        setActiveVisiblePostId(null);
        task?.cancel();
      };
    }, [user?.id])
  );

  // Pause video playback when app goes to background / minimized
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setActiveVisiblePostId(null);
      }
    });
    return () => sub.remove();
  }, []);

  // Viewability config: Video must be at least 60% visible to autoplay
  const viewabilityConfig = useMemo(() => ({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 120, // Smooth responsive autoplay
  }), []);

  // Viewable items handler: Guarantees ONLY ONE video post plays at any time (highest visibility item >= 60%)
  const onViewableItemsChanged = useCallback(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      const qualifyingVideos = viewableItems.filter((vi) => {
        if (!vi.isViewable || !vi.item) return false;
        return resolveCommunityMedia(vi.item).type === 'video';
      });
      if (qualifyingVideos.length > 0) {
        const activeVideo = qualifyingVideos[0];
        setActiveVisiblePostId(activeVideo.item.id);
      } else {
        setActiveVisiblePostId(null);
      }
    } else {
      setActiveVisiblePostId(null);
    }
  }, []);

  const onRefresh = useCallback(() => {
    refetch();
    fetchUserEngagement();
  }, [refetch]);

  const handleLikeToggle = async (postId) => {
    if (!user?.id) return;
    const postItem = posts.find(p => p.id === postId);
    const wasLiked = likedPosts[postId] !== undefined ? Boolean(likedPosts[postId]) : Boolean(postItem?.hasLiked);
    const prevReaction = userReactions[postId] !== undefined ? userReactions[postId] : (postItem?.user_reaction || '❤️');

    setLikedPosts((prev) => ({ ...prev, [postId]: !wasLiked }));
    setUserReactions((prev) => ({ ...prev, [postId]: !wasLiked ? (prevReaction || '❤️') : null }));

    try {
      const res = await togglePostLike(postId, user.id, wasLiked);
      if (res) {
        setLikedPosts((prev) => ({ ...prev, [postId]: res.hasLiked }));
        if (!res.hasLiked) {
          setUserReactions((prev) => ({ ...prev, [postId]: null }));
        }
      }
    } catch (e) {
      setLikedPosts((prev) => ({ ...prev, [postId]: wasLiked }));
      setUserReactions((prev) => ({ ...prev, [postId]: wasLiked ? prevReaction : null }));
    }
  };

  const handleReactionToggle = async (postId, emoji) => {
    if (!user?.id) return;
    const postItem = posts.find(p => p.id === postId);
    const prevEmoji = userReactions[postId] !== undefined ? userReactions[postId] : (postItem?.user_reaction || null);
    const newEmoji = prevEmoji === emoji ? null : emoji;

    setUserReactions((prev) => ({ ...prev, [postId]: newEmoji }));
    setLikedPosts((prev) => ({ ...prev, [postId]: Boolean(newEmoji) }));

    try {
      await togglePostReaction(postId, user.id, emoji);
    } catch (e) {
      setUserReactions((prev) => ({ ...prev, [postId]: prevEmoji }));
      setLikedPosts((prev) => ({ ...prev, [postId]: Boolean(prevEmoji) }));
    }
  };

  const handleBookmarkToggle = async (postId) => {
    if (!user?.id) return;
    const postItem = posts.find(p => p.id === postId);
    const wasBookmarked = bookmarkedPosts[postId] !== undefined ? Boolean(bookmarkedPosts[postId]) : Boolean(postItem?.isBookmarked);
    setBookmarkedPosts((prev) => ({ ...prev, [postId]: !wasBookmarked }));

    try {
      await toggleBookmark(user.id, 'community_post', postId);
    } catch (e) {
      setBookmarkedPosts((prev) => ({ ...prev, [postId]: wasBookmarked }));
    }
  };

  const handlePinToggle = async (postId, currentPinned) => {
    try {
      await togglePinPostAdmin(postId, currentPinned);
      FeedxAlert.alert('Post Pin Status Updated', currentPinned ? 'Post unpinned.' : 'Post pinned to top of feed!');
      refetch();
    } catch (e) {
      FeedxAlert.alert('Pin Toggle Failed', e?.message || 'Error toggling pin status.');
    }
  };

  const handleDeletePost = async (postId) => {
    FeedxAlert.alert('Delete Community Post', 'Are you sure you want to remove this post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCommunityPostAdmin(postId);
            refetch();
          } catch (e) {
            FeedxAlert.alert('Error', e?.message || 'Failed to delete post.');
          }
        },
      },
    ]);
  };

  const listRef = useRef(null);
  const [isTopRefreshing, setIsTopRefreshing] = useState(false);

  const handleScrollToTopAndRefresh = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (_) {}

    setIsTopRefreshing(true);

    // Scroll to the very first item/page
    listRef.current?.scrollToOffset({ offset: 0, animated: true });

    try {
      await refetch();
      await fetchUserEngagement();
    } finally {
      setIsTopRefreshing(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
            paddingTop: safeTop,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <View style={[styles.headerInner, isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' }]}>
          <View style={styles.headerTitleGroup}>
            <TouchableOpacity style={styles.backBtn} onPress={() => safeBack('/(tabs)')}>
              <ArrowLeft size={21} color={colors.textPrimary} strokeWidth={2} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Community</Text>
              <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                Discussions, polls & student updates
              </Text>
            </View>
          </View>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              onPress={() => setSafetyModalVisible(true)}
              style={styles.headerIconBtn}
              accessibilityLabel="Community Guidelines and Child Safety"
            >
              <Shield size={19} color={colors.primary} strokeWidth={2} />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShowSearch(!showSearch)} style={styles.headerIconBtn}>
              <Search size={19} color={colors.textPrimary} strokeWidth={2} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push(isSuperAdmin ? '/(tabs)/admin/notifications' : '/(tabs)/updates')}
              style={styles.headerIconBtn}
            >
              <Bell size={19} color={colors.textPrimary} strokeWidth={2} />
            </TouchableOpacity>

            {isSuperAdmin && (
              <TouchableOpacity onPress={() => router.push('/admin/polls')} style={styles.headerIconBtn}>
                <BarChart2 size={19} color={colors.primary} strokeWidth={2} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View
        style={[
          styles.searchBarRow,
          { backgroundColor: colors.card, borderColor: colors.cardBorder },
          isTabletOrLarger && { maxWidth: 740, width: '100%', alignSelf: 'center' },
        ]}
      >
        <Search size={16} color={colors.textMuted} strokeWidth={2} />
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          placeholder="Search discussions, people, or topics..."
          placeholderTextColor={colors.inputPlaceholder}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoFocus={showSearch}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={16} color={colors.textMuted} strokeWidth={2} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Horizontal Category Filters */}
      <View style={isTabletOrLarger ? { maxWidth: 760, width: '100%', alignSelf: 'center' } : undefined}>
        <CategoryFilterBar
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
        />
      </View>

      {/* Feed List */}
      <View style={[{ flex: 1 }, isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' }]}>
      {isLoading && posts.length === 0 ? (
        <View style={styles.skeletonContainer}>
          <SkeletonLoader height={180} borderRadius={16} />
          <SkeletonLoader height={220} borderRadius={16} />
          <SkeletonLoader height={200} borderRadius={16} />
        </View>
      ) : (
        <FlashList
          ref={listRef}
          data={posts}
          keyExtractor={(item) => item.id}
          estimatedItemSize={380}
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(safeBottom + 96, 120) }]}
          showsVerticalScrollIndicator={false}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          onEndReached={() => {
            if (hasNextPage && !isFetching && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && !isFetchingNextPage}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <CommunityPostCard
              post={item}
              currentUserId={user?.id || ''}
              isActiveVideo={isScreenFocused && activeVisiblePostId === item.id}
              isLiked={likedPosts[item.id] !== undefined ? Boolean(likedPosts[item.id]) : Boolean(item.hasLiked)}
              userReactionProp={userReactions[item.id] !== undefined ? userReactions[item.id] : (item.user_reaction || (item.hasLiked ? '❤️' : null))}
              isBookmarked={bookmarkedPosts[item.id] !== undefined ? Boolean(bookmarkedPosts[item.id]) : Boolean(item.isBookmarked)}
              isSuperAdmin={isSuperAdmin}
              onLikePress={() => handleLikeToggle(item.id)}
              onReactionPress={(emoji) => handleReactionToggle(item.id, emoji)}
              onBookmarkPress={() => handleBookmarkToggle(item.id)}
              onPinPress={() => handlePinToggle(item.id, Boolean(item.pinned))}
              onDeletePress={() => handleDeletePost(item.id)}
              onCommentPress={() => setActiveCommentPost({ id: item.id, title: item.title })}
              onOptionsPress={() => setActiveOptionsPost(item)}
            />
          )}
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Info size={30} color={colors.textMuted} strokeWidth={1.8} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No community updates yet</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                New announcements, opportunities, and student updates for {selectedCategory} will appear here.
              </Text>
            </View>
          }
        />
      )}
      </View>

      {/* Sticky Floating Refresh & Scroll-to-Top Pill Button */}
      <TouchableOpacity
        style={[styles.stickyRefreshPill, { backgroundColor: colors.primary, bottom: Math.max(safeBottom + 80, 96) }]}
        onPress={handleScrollToTopAndRefresh}
        activeOpacity={0.85}
      >
        {isTopRefreshing ? (
          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 6 }} />
        ) : (
          <ArrowUpCircle size={17} color="#FFFFFF" strokeWidth={2} style={{ marginRight: 6 }} />
        )}
        <Text style={styles.stickyRefreshText}>
          {isTopRefreshing ? 'Refreshing feed...' : 'Back to top'}
        </Text>
        <RefreshCw size={13} color="rgba(255,255,255,0.9)" strokeWidth={2} style={{ marginLeft: 6 }} />
      </TouchableOpacity>

      {/* Instagram-Style In-Feed Comment Bottom Sheet */}
      <PostCommentSheet
        visible={Boolean(activeCommentPost)}
        postId={activeCommentPost?.id || null}
        postTitle={activeCommentPost?.title}
        onClose={() => setActiveCommentPost(null)}
        onCommentCountChange={(newCount) => {
          if (activeCommentPost?.id && typeof newCount === 'number') {
            queryClient.setQueriesData({ queryKey: ['communityPosts'] }, (oldData) => {
              if (!oldData || !oldData.pages) return oldData;
              return {
                ...oldData,
                pages: oldData.pages.map((page) =>
                  page.map((p) =>
                    p.id === activeCommentPost.id
                      ? { ...p, comments_count: newCount }
                      : p
                  )
                ),
              };
            });
          }
          refetch();
        }}
      />

      {/* Post Options Sheet */}
      <PostOptionsSheet
        visible={Boolean(activeOptionsPost)}
        post={activeOptionsPost}
        currentUserId={user?.id}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setActiveOptionsPost(null)}
        onPinPress={() => {
          if (activeOptionsPost) {
            handlePinToggle(activeOptionsPost.id, Boolean(activeOptionsPost.pinned));
          }
        }}
        onDeletePress={() => {
          if (activeOptionsPost) {
            handleDeletePost(activeOptionsPost.id);
          }
        }}
      />

      {/* Superadmin Post & Poll Creator Modal */}
      <CreatePollModal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        userId={user?.id || ''}
        onPostCreated={() => refetch()}
      />

      {/* Community Guidelines & Safety Sheet */}
      <Modal
        visible={safetyModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSafetyModalVisible(false)}
      >
        <View style={styles.safetyOverlay}>
          <TouchableOpacity
            style={styles.safetyBackdrop}
            activeOpacity={1}
            onPress={() => setSafetyModalVisible(false)}
          />
          <View style={[styles.safetySheet, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.safetyHandle, { backgroundColor: colors.borderStrong }]} />
            <Text style={[styles.safetyTitle, { color: colors.textPrimary }]}>
              Community Safety & Guidelines
            </Text>
            <Text style={[styles.safetySubtitle, { color: colors.textMuted }]}>
              FEEDX is committed to respectful campus discussions and zero tolerance for harassment or exploitation.
            </Text>

            <TouchableOpacity
              style={[styles.safetyLinkRow, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
              onPress={() => openLegalUrl(LEGAL_URLS.communityGuidelines)}
              activeOpacity={0.75}
            >
              <Shield size={18} color={colors.primary} strokeWidth={2} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.safetyLinkTitle, { color: colors.textPrimary }]}>Community Guidelines</Text>
                <Text style={[styles.safetyLinkSub, { color: colors.textMuted }]}>Academic integrity & respectful conduct</Text>
              </View>
              <ExternalLink size={16} color={colors.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.safetyLinkRow, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}
              onPress={() => openLegalUrl(LEGAL_URLS.childSafety)}
              activeOpacity={0.75}
            >
              <Info size={18} color={colors.orangeDark} strokeWidth={2} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.safetyLinkTitle, { color: colors.textPrimary }]}>Child Safety Standards</Text>
                <Text style={[styles.safetyLinkSub, { color: colors.textMuted }]}>CSAE prevention & reporting channels</Text>
              </View>
              <ExternalLink size={16} color={colors.orangeDark} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.safetyLinkRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
              onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
              activeOpacity={0.75}
            >
              <Info size={18} color={colors.textSecondary} strokeWidth={2} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.safetyLinkTitle, { color: colors.textPrimary }]}>Privacy Policy</Text>
                <Text style={[styles.safetyLinkSub, { color: colors.textMuted }]}>How your community data is protected</Text>
              </View>
              <ExternalLink size={16} color={colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.safetyCloseBtn, { backgroundColor: colors.primary }]}
              onPress={() => setSafetyModalVisible(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.safetyCloseBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safetyOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  safetyBackdrop: {
    flex: 1,
  },
  safetySheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  safetyHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  safetyTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 18,
  },
  safetySubtitle: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 4,
  },
  safetyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
  },
  safetyLinkTitle: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 14,
  },
  safetyLinkSub: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 11.5,
    marginTop: 1,
  },
  safetyCloseBtn: {
    height: 50,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  safetyCloseBtnText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 15,
  },
  header: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: FONT.size.md,
  },
  headerSubtitle: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 10,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    padding: 6,
  },
  createPostBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: SPACING.md,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.input,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 13,
  },
  skeletonContainer: {
    padding: SPACING.md,
    gap: 12,
  },
  listContent: {
    paddingBottom: 110,
  },
  emptyCard: {
    margin: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: FONT.size.md,
  },
  emptySub: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    textAlign: 'center',
  },
  stickyRefreshPill: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 99,
  },
  stickyRefreshText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: 12.5,
    letterSpacing: 0.2,
  },
});
