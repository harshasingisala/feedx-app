import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Share, Alert } from 'react-native';
import {
  BadgeCheck,
  Pin,
  Star,
  MoreHorizontal,
  Tag,
  BarChart2,
  X,
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
} from 'lucide-react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { UserAvatar } from '@/components/ui/UserAvatar';
import FeedxAppLogo from '@/components/ui/FeedxAppLogo';
import { PollCard } from '@/components/community/PollCard';
import { PostImagesGallery } from '@/components/community/PostImagesGallery';
import { VideoPostCard } from '@/components/community/VideoPostCard';
import { shareCommunityPost } from '@/services/downloadService';
import { fetchPollDetails } from '@/services/supabaseService';
import { resolveCommunityMedia } from '@/utils/mediaResolver';

const AVAILABLE_EMOJIS = ['👍', '❤️', '😂', '🙏', '🔥', '👏', '💡', '🎉'];

interface CommunityPostCardProps {
  post: any;
  currentUserId?: string;
  isActiveVideo?: boolean;
  isLiked?: boolean;
  userReactionProp?: string | null;
  isBookmarked?: boolean;
  isSuperAdmin?: boolean;
  onLikePress?: () => void;
  onReactionPress?: (emoji: string) => void;
  onBookmarkPress?: () => void;
  onDeletePress?: () => void;
  onPinPress?: () => void;
  onEditPress?: () => void;
  onCommentPress?: () => void;
  onOptionsPress?: () => void;
}

function formatPostTime(dateStr?: string): string {
  if (!dateStr) return 'Just now';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);
  const diffWeeks = Math.floor(diffDays / 7);

  if (diffSec < 45) return 'Just now';
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHr < 24) return `${diffHr}h`;
  if (diffDays < 7) return `${diffDays}d`;
  if (diffWeeks < 4) return `${diffWeeks}w`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function renderFormattedCaption(text: string, primaryColor: string) {
  if (!text) return null;
  const parts = text.split(/(\s+|#\w+|@\w+)/g);
  return parts.map((part, index) => {
    if (part.startsWith('#') || part.startsWith('@')) {
      return (
        <Text key={index} style={{ color: primaryColor, fontWeight: '700' }}>
          {part}
        </Text>
      );
    }
    return part;
  });
}

function CommunityPostCardComponent({
  post,
  currentUserId,
  isActiveVideo = false,
  isLiked = false,
  userReactionProp,
  isBookmarked = false,
  isSuperAdmin = false,
  onLikePress,
  onReactionPress,
  onBookmarkPress,
  onDeletePress,
  onPinPress,
  onEditPress,
  onCommentPress,
  onOptionsPress,
}: CommunityPostCardProps) {
  const { colors, isDark } = useTheme();
  const { user } = useUser();
  const router = useRouter();

  const [expanded, setExpanded] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [pollAnalytics, setPollAnalytics] = useState<any>(null);
  const [userReaction, setUserReaction] = useState<string | null>(userReactionProp || (isLiked ? '❤️' : null));

  React.useEffect(() => {
    if (userReactionProp !== undefined) {
      const timer = setTimeout(() => setUserReaction(userReactionProp), 0);
      return () => clearTimeout(timer);
    }
  }, [userReactionProp]);

  const heartScale = useSharedValue(1);
  const emojiAnimScale = useSharedValue(1);

  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const [reactionCounts, setReactionCounts] = useState<{ [key: string]: number }>(
    post.reaction_counts && Object.keys(post.reaction_counts).length > 0 
      ? post.reaction_counts 
      : (post.likes_count > 0 ? { '❤️': post.likes_count } : {})
  );

  React.useEffect(() => {
    if (post.reaction_counts) {
      const timer = setTimeout(() => setReactionCounts(post.reaction_counts), 0);
      return () => clearTimeout(timer);
    }
  }, [post.reaction_counts]);

  const [sharesCount, setSharesCount] = useState<number>(post.shares_count || 0);
  const [hasShared, setHasShared] = useState<boolean>(false);
  const shareInFlightRef = React.useRef<boolean>(false);
  const shareUserKey = currentUserId || user?.id || 'guest';
  const shareStorageKey = `@feedx_shared_posts_${shareUserKey}`;

  React.useEffect(() => {
    if (post.shares_count !== undefined) {
      const timer = setTimeout(() => setSharesCount(post.shares_count), 0);
      return () => clearTimeout(timer);
    }
  }, [post.shares_count]);

  React.useEffect(() => {
    let active = true;
    if (!post?.id) return;
    AsyncStorage.getItem(shareStorageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.map(String).includes(String(post.id))) {
          setHasShared(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [post?.id, shareStorageKey]);

  const category = post.category || 'General';
  const postType = post.post_type || (post.media_urls?.length ? 'image' : 'text');
  const postPollId = post.poll?.id || post.polls?.id || null;

  React.useEffect(() => {
    let active = true;
    if (!showAnalytics || !postPollId) return;
    fetchPollDetails(postPollId, currentUserId || user?.id || '', { includeVoters: true })
      .then((res) => {
        if (active && res) setPollAnalytics(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showAnalytics, postPollId, currentUserId, user?.id]);
  const isPinned = Boolean(post.pinned);
  const title = post.title || '';
  const caption = post.caption || post.content || post.description || '';
  const rawAuthor = String(post.created_by_name || post.author_name || post.users?.full_name || '').trim();
  const isAuthorSuperAdmin = post.users?.role === 'super_admin' || post.role === 'super_admin' || post.users?.role === 'admin' || post.role === 'admin' || post.author_role === 'super_admin' || post.author_role === 'admin';
  const isExplicitStudent = rawAuthor !== '' && rawAuthor !== 'Student' && rawAuthor !== 'User' && !rawAuthor.toLowerCase().includes('feedx') && post.users?.role === 'student';
  
  const isOfficial = !isExplicitStudent || isAuthorSuperAdmin || Boolean(post.is_official) || rawAuthor.toLowerCase().includes('feedx') || !rawAuthor;
  const isFeedxOfficial = isOfficial;
  const authorName = isFeedxOfficial ? 'FEEDX Official' : rawAuthor;
  const isUserSuperAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  const isPostLiked = Boolean(userReaction || isLiked);

  const totalLikesCount = React.useMemo(() => {
    const sumFromReactions = Object.values(reactionCounts).reduce((acc, count) => acc + (count || 0), 0);
    if (sumFromReactions > 0) return sumFromReactions;
    if (userReaction || isLiked) return 1;
    return post.likes_count || post.likes || 0;
  }, [reactionCounts, userReaction, isLiked, post.likes_count, post.likes]);

  // Unified Media Resolution
  const resolvedMedia = React.useMemo(() => {
    return resolveCommunityMedia(post);
  }, [post]);

  const taggedUsers = post.tagged_users || [];

  const handleLike = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (_) {}

    // Instant single micro-bounce (120ms, no long blinking)
    heartScale.set(withSequence(
      withTiming(1.22, { duration: 80 }),
      withTiming(1, { duration: 90 })
    ));

    if (userReaction) {
      // User is UNLIKING / removing reaction
      const currentEmoji = userReaction;
      setUserReaction(null);
      setReactionCounts((prev) => {
        const next = { ...prev };
        if (next[currentEmoji]) {
          next[currentEmoji] = Math.max(0, next[currentEmoji] - 1);
        }
        return next;
      });
      if (onReactionPress) {
        onReactionPress(currentEmoji);
      } else if (onLikePress) {
        onLikePress();
      }
    } else {
      // User is LIKING
      setUserReaction('❤️');
      setReactionCounts((prev) => ({
        ...prev,
        '❤️': (prev['❤️'] || 0) + 1,
      }));
      if (onReactionPress) {
        onReactionPress('❤️');
      } else if (onLikePress) {
        onLikePress();
      }
    }
  };

  const handleDoubleTapMedia = () => {
    handleSelectEmoji('❤️');
  };

  const handleSelectEmoji = (emoji: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (_) {}

    emojiAnimScale.value = withSequence(
      withTiming(1.2, { duration: 80 }),
      withTiming(1, { duration: 90 })
    );

    if (userReaction === emoji) {
      // UNLIKE / remove reaction
      setUserReaction(null);
      setReactionCounts((prev) => {
        const next = { ...prev };
        if (next[emoji]) {
          next[emoji] = Math.max(0, next[emoji] - 1);
        }
        return next;
      });
      if (onReactionPress) {
        onReactionPress(emoji);
      }
    } else {
      // Change or Add reaction
      const prevEmoji = userReaction;
      setUserReaction(emoji);
      setReactionCounts((prev) => {
        const next = { ...prev };
        if (prevEmoji && next[prevEmoji]) {
          next[prevEmoji] = Math.max(0, next[prevEmoji] - 1);
        }
        next[emoji] = (next[emoji] || 0) + 1;
        return next;
      });
      if (onReactionPress) {
        onReactionPress(emoji);
      }
    }

    setShowEmojiPicker(false);
  };

  const handleShare = async () => {
    if (shareInFlightRef.current) return;
    shareInFlightRef.current = true;
    try {
      try {
        Haptics.selectionAsync();
      } catch (_) {}
      const didShare = await shareCommunityPost(post);
      if (didShare && !hasShared && post?.id) {
        setHasShared(true);
        setSharesCount((c) => c + 1);
        try {
          const raw = await AsyncStorage.getItem(shareStorageKey);
          const parsed = raw ? JSON.parse(raw) : [];
          const list = Array.isArray(parsed) ? parsed.map(String) : [];
          const idStr = String(post.id);
          if (!list.includes(idStr)) {
            await AsyncStorage.setItem(shareStorageKey, JSON.stringify([...list.slice(-199), idStr]));
          }
        } catch (_) {}
      }
    } catch (e) {
      console.warn('Share error:', e);
    } finally {
      shareInFlightRef.current = false;
    }
  };

  const isLongCaption = caption.length > 130;
  const displayCaption = !expanded && isLongCaption ? `${caption.slice(0, 130)}...` : caption;

  const getCategoryBadgeStyle = (cat: string) => {
    const c = String(cat).toLowerCase();
    if (c.includes('important') || c.includes('announcement')) return { bg: 'rgba(255, 128, 0, 0.12)', text: '#FF8000' };
    if (c.includes('event')) return { bg: 'rgba(0, 85, 255, 0.12)', text: '#0055FF' };
    if (c.includes('opportunity') || c.includes('placement') || c.includes('internship'))
      return { bg: 'rgba(0, 85, 255, 0.12)', text: '#0055FF' };
    if (c.includes('poll')) return { bg: 'rgba(0, 85, 255, 0.12)', text: '#0055FF' };
    if (c.includes('hackathon') || c.includes('workshop')) return { bg: 'rgba(255, 128, 0, 0.12)', text: '#FF8000' };
    return { bg: 'rgba(0, 85, 255, 0.12)', text: '#0055FF' };
  };

  const badgeStyle = getCategoryBadgeStyle(category);

  const heartAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const activeEmojisList = Object.entries(reactionCounts)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([emoji]) => emoji)
    .slice(0, 4);

  const totalReactionsCount = Object.values(reactionCounts).reduce((a, b) => a + b, 0);
  const pollQuestionNormalized =
    resolvedMedia.type === 'poll'
      ? String((post.poll || post.polls)?.question || '').trim().toLowerCase()
      : '';
  const showTitleText =
    Boolean(title) &&
    (!pollQuestionNormalized || String(title).trim().toLowerCase() !== pollQuestionNormalized);
  const showCaptionText =
    Boolean(caption) &&
    (!pollQuestionNormalized || String(caption).trim().toLowerCase() !== pollQuestionNormalized);

  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        {/* 1. Header Row (Author, Verified, Category, Warm Timestamp, More options) */}
        <View style={styles.postHeader}>
          <TouchableOpacity
            style={styles.authorGroup}
            activeOpacity={0.8}
            onPress={() => router.push(`/community/post/${post.id}` as any)}
          >
            {isFeedxOfficial ? (
              <FeedxAppLogo size={38} shape="circle" borderWidth={1.5} glow />
            ) : (
              <UserAvatar
                size={38}
                user={post.users || { full_name: authorName, avatar_url: post.users?.avatar_url }}
              />
            )}
            <View style={styles.authorMeta}>
              <View style={styles.nameRow}>
                <Text style={[styles.authorName, { color: colors.textPrimary }]} numberOfLines={1} ellipsizeMode="tail">
                  {authorName}
                </Text>
                {isOfficial && (
                  <BadgeCheck size={15} color={colors.primary} strokeWidth={2.2} style={{ marginLeft: 4 }} />
                )}
                {isPinned && (
                  <View style={[styles.pinnedBadge, { backgroundColor: colors.orangeTint }]}>
                    <Pin size={10} color={colors.orangeDark} strokeWidth={2} />
                    <Text style={[styles.pinnedText, { color: colors.orangeDark }]}>Pinned</Text>
                  </View>
                )}
                {post.featured && (
                  <View style={[styles.featuredBadge, { backgroundColor: colors.orangeTint, borderColor: 'rgba(255, 128, 0, 0.25)' }]}>
                    <Star size={10} color={colors.orangeDark} strokeWidth={2} />
                    <Text style={[styles.featuredText, { color: colors.orangeDark }]}>Featured</Text>
                  </View>
                )}
              </View>

              <View style={styles.subMetaRow}>
                <View style={[styles.categoryPill, { backgroundColor: badgeStyle.bg }]}>
                  <Text style={[styles.categoryPillText, { color: badgeStyle.text }]}>
                    {category}
                  </Text>
                </View>
                <Text style={[styles.timestampText, { color: colors.orangeDark }]}>
                  • {formatPostTime(post.created_at)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* More Options Button */}
          <TouchableOpacity
            style={styles.moreBtn}
            onPress={onOptionsPress || (() => router.push(`/community/post/${post.id}` as any))}
          >
            <MoreHorizontal size={20} color={colors.textMuted} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* 2. Title & Caption (Deduplicated when identical to Poll Question) */}
        {(showTitleText || showCaptionText) && (
          <View style={styles.captionContainer}>
            {showTitleText ? (
              <Text style={[styles.postTitle, { color: colors.textPrimary }]}>{title}</Text>
            ) : null}

            {showCaptionText ? (
              <Text style={[styles.captionText, { color: colors.textSecondary }]}>
                {renderFormattedCaption(displayCaption, colors.primary)}
                {isLongCaption && !expanded && (
                  <Text
                    style={[styles.moreText, { color: colors.primary }]}
                    onPress={() => setExpanded(true)}
                  >
                    {' '}Read more
                  </Text>
                )}
              </Text>
            ) : null}
          </View>
        )}

        {/* 3. Media / Poll Content */}
        {resolvedMedia.type === 'poll' && (post.poll || post.polls) ? (
          <View style={styles.mediaContainer}>
            <PollCard poll={post.poll || post.polls} currentUserId={currentUserId || ''} />
          </View>
        ) : resolvedMedia.type === 'video' ? (
          <View style={styles.mediaContainer}>
            <VideoPostCard
              videoUrl={resolvedMedia.streamUrl || resolvedMedia.rawUrl}
              thumbnailUrl={resolvedMedia.thumbnailUrl || post.image_url}
              title={title}
              isActive={isActiveVideo}
              onLike={handleLike}
            />
          </View>
        ) : resolvedMedia.type === 'image' && (resolvedMedia.mediaUrls.length > 0 || Boolean(resolvedMedia.displayUrl || post.image_url)) ? (
          <View style={styles.mediaContainer}>
            <PostImagesGallery
              images={
                resolvedMedia.mediaUrls.length > 0
                  ? resolvedMedia.mediaUrls
                  : ([resolvedMedia.displayUrl || post.image_url].filter(Boolean) as string[])
              }
              onLike={handleLike}
              onDoubleTap={handleDoubleTapMedia}
            />
          </View>
        ) : null}

        {/* 4. Tagged Users Bar */}
        {taggedUsers.length > 0 && (
          <View style={styles.taggedBar}>
            <Tag size={12} color={colors.primary} strokeWidth={2} />
            <Text style={[styles.taggedText, { color: colors.textMuted }]}>
              With <Text style={{ color: colors.primary, fontWeight: '700' }}>{taggedUsers.join(', ')}</Text>
            </Text>
          </View>
        )}

        {/* 5. Emoji Picker Tray (Shown on long press of Like) */}
        {showEmojiPicker && (
          <Animated.View entering={FadeInUp.duration(200)} style={[styles.emojiTrayContainer, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            {AVAILABLE_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                style={[
                  styles.emojiTrayBtn,
                  userReaction === emoji && styles.emojiTrayBtnActive
                ]}
                onPress={() => handleSelectEmoji(emoji)}
                activeOpacity={0.7}
              >
                <Text style={styles.emojiTrayChar}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </Animated.View>
        )}

        {/* 6. Post Analytics Breakdown Panel (Superadmin Only) */}
        {showAnalytics && (
          <Animated.View entering={FadeInDown.duration(250)} style={[styles.analyticsPanel, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
            <View style={styles.analyticsHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <BarChart2 size={15} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.analyticsPanelTitle, { color: colors.textPrimary }]}>Post engagement analytics</Text>
              </View>
              <TouchableOpacity onPress={() => setShowAnalytics(false)}>
                <X size={15} color={colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            </View>
            <View style={styles.analyticsStatsGrid}>
              <View style={[styles.analyticsStatBox, { backgroundColor: colors.dangerTint }]}>
                <Text style={[styles.analyticsStatVal, { color: '#FF8000' }]}>
                  {totalLikesCount || 0}
                </Text>
                <Text style={[styles.analyticsStatLbl, { color: colors.textMuted }]}>Likes</Text>
              </View>
              <View style={[styles.analyticsStatBox, { backgroundColor: colors.blueTint }]}>
                <Text style={[styles.analyticsStatVal, { color: colors.primary }]}>
                  {post.comments_count || post.comments?.length || 0}
                </Text>
                <Text style={[styles.analyticsStatLbl, { color: colors.textMuted }]}>Comments</Text>
              </View>
              <View style={[styles.analyticsStatBox, { backgroundColor: colors.orangeTint }]}>
                <Text style={[styles.analyticsStatVal, { color: colors.orangeDark }]}>
                  {sharesCount || 0}
                </Text>
                <Text style={[styles.analyticsStatLbl, { color: colors.textMuted }]}>Shares</Text>
              </View>
              <View style={[styles.analyticsStatBox, { backgroundColor: isDark ? 'rgba(0, 85, 255, 0.12)' : '#EDF3FF' }]}>
                <Text style={[styles.analyticsStatVal, { color: '#0055FF' }]}>
                  {Math.max((totalReactionsCount + (post.comments_count || 0)) * 5 + 24, post.views_count || 28)}
                </Text>
                <Text style={[styles.analyticsStatLbl, { color: colors.textMuted }]}>Views</Text>
              </View>
            </View>

            {resolvedMedia.type === 'poll' && pollAnalytics?.options?.length > 0 && (
              <View style={[styles.pollAnalyticsSection, { borderTopColor: colors.border }]}>
                <Text style={[styles.pollAnalyticsTitle, { color: colors.textPrimary }]}>
                  Poll results ({pollAnalytics.total_voters ?? pollAnalytics.total_votes ?? 0} voted)
                </Text>
                {pollAnalytics.options.map((opt: any) => (
                  <View key={opt.id} style={styles.pollAnalyticsOption}>
                    <View style={styles.pollAnalyticsRow}>
                      <Text style={[styles.pollAnalyticsOptionText, { color: colors.textPrimary }]} numberOfLines={1}>
                        {opt.option_text}
                      </Text>
                      <Text style={[styles.pollAnalyticsOptionPct, { color: colors.primary }]}>
                        {opt.percentage || 0}% ({opt.votes_count || 0})
                      </Text>
                    </View>
                    {Array.isArray(opt.voters) && opt.voters.length > 0 && (
                      <Text style={[styles.pollAnalyticsVoters, { color: colors.textMuted }]}>
                        Voted by:{' '}
                        {opt.voters
                          .map((v: any) =>
                            v.roll_number || v.pin_number
                              ? `${v.full_name} (${v.roll_number || v.pin_number})`
                              : v.full_name
                          )
                          .join(', ')}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </Animated.View>
        )}

        {/* 7. Unified Single Engagement Toolbar (Like, Comment, Bookmark, Share) */}
        <View style={[styles.reactionsBottomBar, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, marginTop: 6 }]}>
          <View style={styles.reactionsLeftGroup}>
            {/* Like Action Pill (Long press opens reactions) */}
            <TouchableOpacity
              style={[
                styles.actionPillBtn,
                {
                  backgroundColor: isPostLiked ? colors.dangerTint : colors.surface,
                  borderColor: isPostLiked ? 'rgba(255, 128, 0, 0.3)' : colors.cardBorder,
                },
              ]}
              onPress={handleLike}
              onLongPress={() => setShowEmojiPicker(!showEmojiPicker)}
              activeOpacity={0.75}
            >
              <Animated.View style={animatedHeartStyle}>
                <Heart
                  size={15}
                  color={isPostLiked ? '#FF8000' : colors.textSecondary}
                  fill={isPostLiked ? '#FF8000' : 'none'}
                  strokeWidth={2}
                />
              </Animated.View>
              <Text style={[styles.actionPillText, { color: isPostLiked ? '#FF8000' : colors.textPrimary }]}>
                {totalLikesCount > 0 ? totalLikesCount : 'Like'}
              </Text>
            </TouchableOpacity>

            {/* Comment Action Pill */}
            <TouchableOpacity
              style={[
                styles.actionPillBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={() => {
                if (onCommentPress) {
                  onCommentPress();
                } else if (post?.id) {
                  router.push(`/community/post/${post.id}`);
                }
              }}
              activeOpacity={0.75}
            >
              <MessageCircle size={15} color={colors.textSecondary} strokeWidth={2} />
              <Text style={[styles.actionPillText, { color: colors.textPrimary }]}>
                {post.comments_count || post.comments?.length || 0}
              </Text>
            </TouchableOpacity>

            {/* Bookmark / Save Action Pill */}
            <TouchableOpacity
              style={[
                styles.actionPillBtn,
                {
                  backgroundColor: isBookmarked ? colors.blueTint : colors.surface,
                  borderColor: isBookmarked ? 'rgba(61, 131, 246, 0.3)' : colors.cardBorder,
                },
              ]}
              onPress={onBookmarkPress}
              activeOpacity={0.75}
            >
              <Bookmark
                size={15}
                color={isBookmarked ? colors.primary : colors.textSecondary}
                fill={isBookmarked ? colors.primary : 'none'}
                strokeWidth={2}
              />
            </TouchableOpacity>

            {/* Analytics Toggle Button (Superadmin Only) */}
            {isUserSuperAdmin && (
              <TouchableOpacity
                style={[
                  styles.analyticsToggleBtn,
                  {
                    backgroundColor: showAnalytics ? colors.blueTint : colors.surface,
                    borderColor: showAnalytics ? colors.primary : colors.cardBorder,
                  },
                ]}
                onPress={() => setShowAnalytics(!showAnalytics)}
                activeOpacity={0.7}
              >
                <BarChart2 size={13} color={showAnalytics ? colors.primary : colors.textSecondary} strokeWidth={2} />
                <Text style={[styles.analyticsToggleText, { color: showAnalytics ? colors.primary : colors.textSecondary }]}>
                  Analytics
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Share Capsule */}
          <TouchableOpacity
            style={[
              styles.shareCapsule,
              {
                backgroundColor: hasShared ? colors.blueTint : colors.surface,
                borderColor: hasShared ? 'rgba(61, 131, 246, 0.35)' : colors.cardBorder,
              },
            ]}
            onPress={handleShare}
            activeOpacity={0.8}
          >
            <Share2 size={14} color={hasShared ? colors.primary : colors.textSecondary} strokeWidth={2} />
            <Text style={[styles.shareCountText, { color: hasShared ? colors.primary : colors.textPrimary }]}>
              {sharesCount > 0 ? sharesCount : 'Share'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export const CommunityPostCard = React.memo(CommunityPostCardComponent, (prev, next) => (
  prev.post === next.post &&
  prev.currentUserId === next.currentUserId &&
  prev.isActiveVideo === next.isActiveVideo &&
  prev.isLiked === next.isLiked &&
  prev.userReactionProp === next.userReactionProp &&
  prev.isBookmarked === next.isBookmarked &&
  prev.isSuperAdmin === next.isSuperAdmin
));

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
    paddingHorizontal: 12,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  authorGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorMeta: {
    marginLeft: 10,
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorName: {
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
    gap: 2,
    flexShrink: 0,
  },
  pinnedText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FF8000',
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 128, 0, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 128, 0, 0.4)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
    gap: 2,
    flexShrink: 0,
  },
  featuredText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FF8000',
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 6,
  },
  categoryPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  timestampText: {
    fontSize: 11,
    fontWeight: '600',
  },
  moreBtn: {
    padding: 6,
  },
  mediaContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionBtn: {
    padding: 4,
  },
  likesCountText: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  captionContainer: {
    marginBottom: 6,
  },
  postTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
    lineHeight: 20,
  },
  captionText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  authorBold: {
    fontWeight: '800',
  },
  moreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  taggedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  taggedText: {
    fontSize: 11.5,
  },
  // Emoji Tray
  emojiTrayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 8,
  },
  emojiTrayBtn: {
    padding: 6,
    borderRadius: 16,
  },
  emojiTrayBtnActive: {
    backgroundColor: 'rgba(0, 85, 255, 0.2)',
    transform: [{ scale: 1.15 }],
  },
  emojiTrayChar: {
    fontSize: 20,
  },
  // WhatsApp / Telegram Style Reaction Capsule Row (in place of comments link)
  reactionsBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 6,
  },
  reactionsLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  actionPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    gap: 5,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  reactionCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  reactionCapsuleActive: {
    borderWidth: 1.5,
  },
  emojiIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  capsuleEmoji: {
    fontSize: 14,
  },
  reactionCountText: {
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 2,
  },
  addReactionBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  analyticsToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 15,
    borderWidth: 1,
    gap: 4,
  },
  analyticsToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  analyticsPanel: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 8,
  },
  analyticsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  analyticsPanelTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  analyticsStatsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  analyticsStatBox: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyticsStatVal: {
    fontSize: 14,
    fontWeight: '900',
  },
  analyticsStatLbl: {
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  pollAnalyticsSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.18)',
    gap: 6,
  },
  pollAnalyticsTitle: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pollAnalyticsOption: {
    gap: 2,
  },
  pollAnalyticsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pollAnalyticsOptionText: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  pollAnalyticsOptionPct: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#0055FF',
  },
  pollAnalyticsVoters: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  shareCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
  },
  shareCountText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
});
