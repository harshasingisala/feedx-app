import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { RADIUS, SPACING } from '@/constants/theme';
import { DoubleTapLikeWrapper } from '@/components/community/DoubleTapLikeWrapper';
import { resolveCommunityMedia, resolveSingleMediaUrl, isVideoFormat } from '@/utils/mediaResolver';

// Global audio state shared across the community feed (matching Instagram behavior)
let globalFeedMuted = false;

function configureVideoPlayer(
  p: ReturnType<typeof useVideoPlayer>,
  opts: { loop?: boolean; muted?: boolean; volume?: number }
) {
  if (opts.loop !== undefined) p.loop = opts.loop;
  if (opts.muted !== undefined) p.muted = opts.muted;
  if (opts.volume !== undefined) p.volume = opts.volume;
}

interface VideoPostCardProps {
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: string;
  title?: string;
  isActive?: boolean;
  onLike?: () => void;
}

export function VideoPostCard({
  videoUrl,
  thumbnailUrl,
  duration,
  title,
  isActive = false,
  onLike,
}: VideoPostCardProps) {
  const { isDark } = useTheme();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState<number>(Math.max(240, SCREEN_WIDTH - 52));
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(globalFeedMuted);
  const [streamCandidateIndex, setStreamCandidateIndex] = useState(0);
  const [thumbState, setThumbState] = useState<{ key: string; index: number }>({ key: '', index: 0 });
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [hasPlaybackError, setHasPlaybackError] = useState(false);
  const bufferingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedSourceRef = useRef<string>('');

  // Play/Pause feedback animation in center (Instagram style)
  const feedbackIconOpacity = useSharedValue(0);
  const feedbackIconScale = useSharedValue(0.7);
  const [feedbackIconName, setFeedbackIconName] = useState<'play' | 'pause'>('play');

  // Sound feedback animation in center
  const soundIconOpacity = useSharedValue(0);
  const soundIconScale = useSharedValue(0.6);

  // Resolve media details (Google Drive direct stream, YouTube, or direct MP4)
  const resolved = useMemo(() => {
    return resolveCommunityMedia({
      video_url: videoUrl,
      drive_url: videoUrl,
      image_url: thumbnailUrl,
      post_type: 'video',
    });
  }, [videoUrl, thumbnailUrl]);

  // Construct candidate stream URLs in priority order for robust playback (filtering out image thumbnails)
  const candidateStreamUrls = useMemo(() => {
    const isImageThumbUrl = (u?: string | null) => {
      if (!u || typeof u !== 'string') return true;
      const lower = u.toLowerCase();
      if (lower.includes('drive.google.com/thumbnail')) return true;
      if (lower.includes('lh3.googleusercontent.com') && !lower.includes('download')) return true;
      if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp')) return true;
      return false;
    };

    const list: string[] = [];
    if (resolved.streamUrl && !isImageThumbUrl(resolved.streamUrl)) list.push(resolved.streamUrl);
    if (resolved.fileId && resolved.isDrive) {
      const cdnUrl = `https://drive.usercontent.google.com/download?id=${resolved.fileId}&export=download&confirm=t`;
      const ucUrl = `https://drive.google.com/uc?export=download&id=${resolved.fileId}&confirm=t`;
      const viewUrl = `https://drive.google.com/uc?export=view&id=${resolved.fileId}`;
      if (!list.includes(cdnUrl)) list.push(cdnUrl);
      if (!list.includes(ucUrl)) list.push(ucUrl);
      if (!list.includes(viewUrl)) list.push(viewUrl);
    }
    if (resolved.fallbackUrls && resolved.fallbackUrls.length > 0) {
      for (const fb of resolved.fallbackUrls) {
        if (fb && !isImageThumbUrl(fb) && !list.includes(fb)) list.push(fb);
      }
    }
    if (resolved.rawUrl && !isImageThumbUrl(resolved.rawUrl) && !list.includes(resolved.rawUrl)) {
      list.push(resolved.rawUrl);
    }
    return list.filter(Boolean);
  }, [resolved]);

  const activeStreamSource = candidateStreamUrls[streamCandidateIndex] || candidateStreamUrls[0] || '';
  const canDirectPlay = Boolean(activeStreamSource && !resolved.isYouTube);

  // Initialize expo-video player
  const player = useVideoPlayer(canDirectPlay ? activeStreamSource : '', (p) => {
    try {
      p.loop = true;
      p.muted = isMuted;
    } catch (_) {}
  });

  // Reset buffering and pause if card is scrolled off-screen
  useEffect(() => {
    if (!isActive) {
      const resetTimer = setTimeout(() => setIsBuffering(false), 0);
      if (bufferingTimerRef.current) {
        clearTimeout(bufferingTimerRef.current);
        bufferingTimerRef.current = null;
      }
      try {
        if (player) player.pause();
      } catch (_) {}
      return () => clearTimeout(resetTimer);
    }
  }, [isActive, player]);

  // Track playback status, buffering, and error events
  useEffect(() => {
    if (!player) return;

    try {
      const statusSub = player.addListener('statusChange', (payload: any) => {
        const status = typeof payload === 'string' ? payload : payload?.status;
        if (status === 'loading') {
          if (isActive) {
            setIsBuffering(true);
            if (bufferingTimerRef.current) clearTimeout(bufferingTimerRef.current);
            bufferingTimerRef.current = setTimeout(() => {
              setIsBuffering(false);
              if (streamCandidateIndex + 1 < candidateStreamUrls.length) {
                setStreamCandidateIndex((prev) => prev + 1);
              } else {
                setHasPlaybackError(true);
              }
            }, 3500);
          }
        } else if (status === 'readyToPlay') {
          if (bufferingTimerRef.current) {
            clearTimeout(bufferingTimerRef.current);
            bufferingTimerRef.current = null;
          }
          setIsBuffering(false);
          setHasPlaybackError(false);
          if (isActive && !isUserPaused) {
            player.play();
          }
        } else if (status === 'error') {
          if (bufferingTimerRef.current) {
            clearTimeout(bufferingTimerRef.current);
            bufferingTimerRef.current = null;
          }
          setIsBuffering(false);
          // Auto fallback to next stream candidate URL
          if (streamCandidateIndex + 1 < candidateStreamUrls.length) {
            setStreamCandidateIndex((prev) => prev + 1);
          } else {
            setHasPlaybackError(true);
          }
        }
      });

      const rateSub = player.addListener('playbackRateChange', (payload: any) => {
        const rate = typeof payload === 'number' ? payload : payload?.playbackRate ?? 0;
        setIsPlaying(rate > 0);
      });

      const playingSub = (player as any).addListener?.('playingChange', (payload: any) => {
        const isCurrentlyPlaying = typeof payload === 'boolean' ? payload : payload?.isPlaying;
        setIsPlaying(Boolean(isCurrentlyPlaying));
      });

      return () => {
        if (bufferingTimerRef.current) {
          clearTimeout(bufferingTimerRef.current);
          bufferingTimerRef.current = null;
        }
        statusSub?.remove?.();
        rateSub?.remove?.();
        playingSub?.remove?.();
      };
    } catch (e) {
      console.warn('[VideoPostCard] Error attaching player listener:', e);
    }
  }, [player, activeStreamSource, streamCandidateIndex, candidateStreamUrls, isActive, isUserPaused]);

  // Synchronize stream source to player only when source actually changes
  useEffect(() => {
    if (!player || !canDirectPlay || !activeStreamSource) return;
    if (lastSyncedSourceRef.current === '' || lastSyncedSourceRef.current === activeStreamSource) {
      lastSyncedSourceRef.current = activeStreamSource;
      return;
    }
    lastSyncedSourceRef.current = activeStreamSource;
    try {
      player.replace(activeStreamSource);
      configureVideoPlayer(player, { loop: true, muted: isMuted });
      if (isActive && !isUserPaused) {
        player.play();
      }
    } catch (err) {
      console.warn('[VideoPostCard] Error synchronizing stream to player:', err);
    }
  }, [activeStreamSource, player, canDirectPlay]);

  // Viewport Visibility & Play Control: Auto-play when active (in viewport), pause immediately when scrolled away
  useEffect(() => {
    if (!player || !canDirectPlay) return;

    if (isActive && !isUserPaused) {
      try {
        configureVideoPlayer(player, { muted: globalFeedMuted });
        player.play();
      } catch (_) {}
      const syncTimer = setTimeout(() => setIsMuted(globalFeedMuted), 0);
      return () => clearTimeout(syncTimer);
    } else {
      try {
        player.pause();
      } catch (_) {}
    }
  }, [isActive, isUserPaused, player, canDirectPlay]);

  // Automatically pause playback when card unmounts
  useEffect(() => {
    return () => {
      try {
        if (player) {
          player.pause();
        }
      } catch (_) {}
    };
  }, [player]);

  // Build prioritized, resolved thumbnail candidates (never raw HTML Drive /view links)
  const thumbCandidates = useMemo(() => {
    const list: string[] = [];
    const pushIfValid = (u?: string | null) => {
      if (!u || typeof u !== 'string') return;
      const trimmed = u.trim();
      if (!trimmed || isVideoFormat(trimmed)) return;
      if (trimmed.includes('drive.google.com/file/')) return;
      if (!list.includes(trimmed)) list.push(trimmed);
    };

    if (thumbnailUrl && typeof thumbnailUrl === 'string' && !isVideoFormat(thumbnailUrl)) {
      const resolvedPropThumb = resolveSingleMediaUrl(thumbnailUrl, 'image');
      pushIfValid(resolvedPropThumb.displayUrl);
      (resolvedPropThumb.fallbackUrls || []).forEach(pushIfValid);
    }

    pushIfValid(resolved.thumbnailUrl);
    if (resolved.isYouTube && resolved.fileId) {
      pushIfValid(`https://img.youtube.com/vi/${resolved.fileId}/hqdefault.jpg`);
      pushIfValid(`https://img.youtube.com/vi/${resolved.fileId}/0.jpg`);
    }
    if (resolved.isDrive && resolved.fileId) {
      pushIfValid(`https://drive.google.com/thumbnail?id=${resolved.fileId}&sz=w800`);
      pushIfValid(`https://lh3.googleusercontent.com/d/${resolved.fileId}=w600`);
    }
    list.push('https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=60');
    return list;
  }, [thumbnailUrl, resolved]);

  const currentThumbKey = `${videoUrl || ''}|${thumbnailUrl || ''}`;
  const thumbIndex = thumbState.key === currentThumbKey ? thumbState.index : 0;
  const thumbUri = thumbCandidates[thumbIndex] || thumbCandidates[thumbCandidates.length - 1];

  // Natural Aspect Ratio:
  // 16:9 Landscape = ~1.778
  // 1:1 Square = 1.0
  // 4:5 Instagram Portrait = 0.8
  // 9:16 Full Reel = ~0.5625
  const naturalRatio = aspectRatio || (resolved.isYouTube ? 16 / 9 : 0.85);
  const clampedRatio = Math.max(0.5625, Math.min(1.778, naturalRatio));
  const cardHeight = Math.min(
    Math.round(SCREEN_HEIGHT * 0.65),
    580,
    Math.max(200, Math.round(containerWidth / clampedRatio))
  );

  // Instagram-style single tap: Toggle Play / Pause with center animation
  const handleSingleTap = () => {
    if (hasPlaybackError) {
      setHasPlaybackError(false);
      setStreamCandidateIndex(0);
      if (player && canDirectPlay) {
        try {
          player.replace(candidateStreamUrls[0] || '');
          player.play();
        } catch (_) {}
      }
      return;
    }

    if (resolved.isYouTube || (!canDirectPlay && (resolved.webPreviewUrl || activeStreamSource))) {
      try {
        Linking.openURL(resolved.webPreviewUrl || activeStreamSource);
      } catch (_) {}
      return;
    }

    if (!player) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (_) {}

    if (isPlaying) {
      // Pause video
      setIsUserPaused(true);
      try {
        player.pause();
      } catch (_) {}

      // Trigger pause pulse animation
      setFeedbackIconName('pause');
      feedbackIconScale.value = 0.7;
      feedbackIconOpacity.value = 1;
      feedbackIconScale.value = withSpring(1, { damping: 14, stiffness: 220 });
      feedbackIconOpacity.value = withSequence(
        withTiming(1, { duration: 350 }),
        withTiming(0, { duration: 250 })
      );
    } else {
      // Resume video
      setIsUserPaused(false);
      try {
        player.play();
      } catch (_) {}

      // Trigger play pulse animation
      setFeedbackIconName('play');
      feedbackIconScale.value = 0.7;
      feedbackIconOpacity.value = 1;
      feedbackIconScale.value = withSpring(1, { damping: 14, stiffness: 220 });
      feedbackIconOpacity.value = withSequence(
        withTiming(1, { duration: 350 }),
        withTiming(0, { duration: 250 })
      );
    }
  };

  // Mute / Unmute audio toggle
  const handleToggleSound = () => {
    if (!player) return;
    try {
      Haptics.selectionAsync();
    } catch (_) {}

    const nextMuted = !isMuted;
    globalFeedMuted = nextMuted;
    setIsMuted(nextMuted);

    try {
      configureVideoPlayer(
        player,
        nextMuted ? { muted: nextMuted } : { muted: nextMuted, volume: 1.0 }
      );
      if (!nextMuted && !isPlaying && !isUserPaused) {
        player.play();
      }
    } catch (_) {}

    // Animate sound indicator
    soundIconScale.value = 0.6;
    soundIconOpacity.value = 1;
    soundIconScale.value = withSequence(
      withTiming(1.1, { duration: 120 }),
      withTiming(1.0, { duration: 80 })
    );
    soundIconOpacity.value = withSequence(
      withTiming(1, { duration: 300 }),
      withTiming(0, { duration: 250 })
    );
  };

  const animatedFeedbackIconStyle = useAnimatedStyle(() => ({
    opacity: feedbackIconOpacity.value,
    transform: [{ scale: feedbackIconScale.value }],
  }));

  const animatedSoundIconStyle = useAnimatedStyle(() => ({
    opacity: soundIconOpacity.value,
    transform: [{ scale: soundIconScale.value }],
  }));

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 100 && Math.abs(w - containerWidth) > 4) {
          setContainerWidth(w);
        }
      }}
    >
      <View
        style={[
          styles.thumbWrap,
          {
            width: '100%',
            height: cardHeight,
            backgroundColor: isDark ? '#0B0F19' : '#0F172A',
          },
        ]}
      >
        <DoubleTapLikeWrapper
          onSingleTap={handleSingleTap}
          onDoubleTap={onLike || (() => {})}
          style={[styles.playerInnerWrap, { height: cardHeight }]}
        >
          <View style={[styles.playerInnerWrap, { height: cardHeight }]}>
            {canDirectPlay && player && (
              <VideoView
                style={[StyleSheet.absoluteFill, styles.videoPlayer]}
                player={player}
                allowsPictureInPicture={false}
                nativeControls={false}
                contentFit="contain"
                surfaceType={Platform.OS === 'android' ? 'textureView' : undefined}
              />
            )}

            {/* Poster thumbnail over video when not playing so Android SurfaceView/TextureView never flashes black */}
            {(!canDirectPlay || !isPlaying || !isActive || hasPlaybackError) && (
              <ExpoImage
                source={{ uri: thumbUri }}
                style={[StyleSheet.absoluteFill, styles.thumbnail, { zIndex: 4 }]}
                contentFit="cover"
                priority="high"
                cachePolicy="memory-disk"
                onError={() => {
                  if (thumbIndex + 1 < thumbCandidates.length) {
                    setThumbState({ key: currentThumbKey, index: thumbIndex + 1 });
                  }
                }}
                onLoad={(e) => {
                  if (e?.source?.width && e?.source?.height && e.source.height > 0) {
                    setAspectRatio(e.source.width / e.source.height);
                  }
                }}
              />
            )}

            {/* External / YouTube Video Play Affordance */}
            {!canDirectPlay && (
              <View style={styles.pausedCenterButton} pointerEvents="none">
                <View style={styles.playButtonGlass}>
                  <Ionicons
                    name={resolved.isYouTube ? 'logo-youtube' : 'play'}
                    size={30}
                    color={resolved.isYouTube ? '#FF0000' : '#FFFFFF'}
                  />
                </View>
                <View style={styles.watchBadge}>
                  <Ionicons name="play-circle" size={13} color="#FFFFFF" />
                  <Text style={styles.watchBadgeText}>
                    {resolved.isYouTube ? 'Watch on YouTube' : 'Watch Video'}
                  </Text>
                </View>
              </View>
            )}

            {/* Instagram-style temporary sound toggle flash animation */}
            <Animated.View
              style={[styles.soundFeedbackCircle, animatedSoundIconStyle]}
              pointerEvents="none"
            >
              <Ionicons
                name={isMuted ? 'volume-mute' : 'volume-high'}
                size={30}
                color="#FFFFFF"
              />
            </Animated.View>

            {/* Subtle Buffering Indicator - only when active, not playing, and not in error */}
            {isBuffering && isActive && !hasPlaybackError && !isPlaying && (
              <View style={styles.bufferingOverlay} pointerEvents="none">
                <ActivityIndicator size="small" color="#0055FF" />
              </View>
            )}

            {/* Fallback Reload / Retry icon if playback error occurs */}
            {hasPlaybackError && !isPlaying && canDirectPlay && (
              <View style={styles.pausedCenterButton} pointerEvents="box-none">
                <TouchableOpacity
                  style={styles.playButtonGlass}
                  onPress={() => {
                    setHasPlaybackError(false);
                    setStreamCandidateIndex(0);
                    if (player && canDirectPlay) {
                      try {
                        player.replace(candidateStreamUrls[0] || '');
                        player.play();
                      } catch (_) {}
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="reload" size={26} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </DoubleTapLikeWrapper>

        {/* Sound control in corner (Play/Pause icons removed by user request) */}
        {canDirectPlay && player && (
          <View style={[styles.controlsBar, { justifyContent: 'flex-end' }]}>
            {/* Sound mute/unmute toggle badge (bottom-right) */}
            <TouchableOpacity
              style={styles.controlBadge}
              onPress={handleToggleSound}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isMuted ? 'volume-mute' : 'volume-high'}
                size={13}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: SPACING.xs,
    width: '100%',
    alignItems: 'center',
  },
  thumbWrap: {
    width: '100%',
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerInnerWrap: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  pausedCenterButton: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 28,
  },
  playButtonGlass: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  watchBadge: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  watchBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  feedbackCircle: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  soundFeedbackCircle: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  bufferingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
  },
  controlsBar: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 25,
    pointerEvents: 'box-none',
  },
  controlBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
});
