import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, ActivityIndicator, Switch, Platform, Dimensions, KeyboardAvoidingView } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { COLORS, FONT_FAMILY, SPACING } from '@/constants/theme';
import GlassCard from '@/components/ui/GlassCard';
import {
  getCommunityPosts,
  createCommunityPostAdmin,
  updateCommunityPostAdmin,
  deleteCommunityPostAdmin,
} from '@/services/supabaseService';
import { isValidDriveUrl, convertDriveUrlToImageUrl, extractDriveFileId } from '@/utils/googleDrive';
import Animated, { FadeInDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

const CATEGORIES = [
  'General',
  'Technology',
  'Placements',
  'Innovation',
  'Scholarships',
  'Announcements',
  'Events',
  'Entrepreneurship',
];

export default function SuperAdminCommunityScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('All'); // All, Published, Draft, Pinned, Featured

  // Form Modal States
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Technology');
  const [tagsInput, setTagsInput] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [pinned, setPinned] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState<Date>(() => new Date(Date.now() + 86400000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [status, setStatus] = useState<'Published' | 'Draft' | 'Scheduled' | 'Archived'>('Published');
  const [submitting, setSubmitting] = useState(false);
  const [contentFit, setContentFit] = useState<'cover' | 'contain'>('cover');

  // Live URL validation state
  const isUrlValid = driveUrl.trim() ? isValidDriveUrl(driveUrl) : true;
  const processedPreviewUrl = driveUrl.trim() ? convertDriveUrlToImageUrl(driveUrl) : '';

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const isCustomTab = ['All', 'Published', 'Draft', 'Scheduled', 'Featured Spotlight', 'Featured', 'Pinned'].includes(activeTab);
      const filterCategory = isCustomTab ? 'All' : activeTab;
      const data = await getCommunityPosts(0, 50, filterCategory);
      let list = data || [];
      if (activeTab === 'Scheduled') {
        list = list.filter((p: any) => p.is_scheduled || p.status === 'Scheduled' || p.status === 'scheduled');
      } else if (activeTab === 'Featured Spotlight' || activeTab === 'Featured') {
        list = list.filter((p: any) => p.featured);
      } else if (activeTab === 'Pinned') {
        list = list.filter((p: any) => p.pinned);
      }
      setPosts(list);
    } catch (e) {
      console.error('Error loading community posts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPosts();
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const handleOpenCreateModal = () => {
    const defaultDate = new Date(Date.now() + 86400000);
    defaultDate.setHours(10, 0, 0, 0);
    setEditingPostId(null);
    setTitle('');
    setDescription('');
    setCategory('Technology');
    setTagsInput('polytechnic, tech, feedx');
    setDriveUrl('');
    setVideoUrl('');
    setPinned(false);
    setFeatured(false);
    setIsScheduled(false);
    setScheduledDateTime(defaultDate);
    setScheduledDate(defaultDate.toISOString());
    setStatus('Published');
    setModalVisible(true);
  };

  const handleOpenEditModal = (item: any) => {
    const parsedDate = item.scheduled_at ? new Date(item.scheduled_at) : new Date(Date.now() + 86400000);
    setEditingPostId(item.id);
    setTitle(item.title || '');
    setDescription(item.description || item.caption || '');
    setCategory(item.category || 'Technology');
    setTagsInput(Array.isArray(item.tags) ? item.tags.join(', ') : '');
    setDriveUrl(item.drive_url || item.image_url || '');
    setVideoUrl(item.video_url || item.media_url || '');
    setPinned(!!item.pinned);
    setFeatured(!!item.featured);
    setIsScheduled(!!item.is_scheduled || item.status === 'Scheduled' || item.status === 'scheduled');
    setScheduledDateTime(parsedDate);
    setScheduledDate(parsedDate.toISOString());
    setStatus(item.status || 'Published');
    setModalVisible(true);
  };

  const handleDateChange = (event: any, selected?: Date) => {
    setShowDatePicker(false);
    if (selected) {
      const next = new Date(scheduledDateTime);
      next.setFullYear(selected.getFullYear());
      next.setMonth(selected.getMonth());
      next.setDate(selected.getDate());
      setScheduledDateTime(next);
      setScheduledDate(next.toISOString());
    }
  };

  const handleTimeChange = (event: any, selected?: Date) => {
    setShowTimePicker(false);
    if (selected) {
      const next = new Date(scheduledDateTime);
      next.setHours(selected.getHours());
      next.setMinutes(selected.getMinutes());
      next.setSeconds(0);
      setScheduledDateTime(next);
      setScheduledDate(next.toISOString());
    }
  };

  const handleSubmit = async (submitStatus: 'Published' | 'Draft' | 'Scheduled') => {
    if (!title.trim()) {
      return FeedxAlert.alert('Validation Error', 'Post Title is required.');
    }
    if (!description.trim()) {
      return FeedxAlert.alert('Validation Error', 'Post Description is required.');
    }
    if (driveUrl.trim() && !isValidDriveUrl(driveUrl)) {
      return FeedxAlert.alert(
        'Invalid Google Drive URL',
        'Please enter a valid Google Drive image sharing URL (e.g., https://drive.google.com/file/d/FILE_ID/view).'
      );
    }

    setSubmitting(true);
    try {
      const tagsArray = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const finalScheduled = submitStatus === 'Scheduled' || isScheduled;
      const payload = {
        title: title.trim(),
        description: description.trim(),
        caption: description.trim(),
        category,
        drive_url: driveUrl.trim(),
        image_url: driveUrl.trim() || undefined,
        video_url: videoUrl.trim() || undefined,
        post_type: videoUrl.trim() ? 'video' : (driveUrl.trim() ? 'image' : 'text'),
        tags: tagsArray,
        pinned,
        featured,
        status: finalScheduled ? 'Scheduled' : submitStatus,
        is_scheduled: finalScheduled,
        scheduled_at: finalScheduled ? (scheduledDate || new Date(Date.now() + 86400000).toISOString()) : null,
        author_name: user?.full_name || 'FEEDX Admin',
        author_role: 'Super Admin',
        created_by: user?.id,
      };

      if (editingPostId) {
        await updateCommunityPostAdmin(editingPostId, payload);
        FeedxAlert.alert('Success', 'Post updated successfully.');
      } else {
        await createCommunityPostAdmin(payload);
        FeedxAlert.alert(
          'Success',
          finalScheduled
            ? `Post scheduled for ${scheduledDate || 'selected date'}.`
            : `Post ${submitStatus === 'Draft' ? 'saved as Draft' : 'published successfully'}.`
        );
      }

      setModalVisible(false);
      fetchPosts();
    } catch (e: any) {
      FeedxAlert.alert('Error', e.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (postId: string) => {
    FeedxAlert.alert('Delete Post', 'Are you sure you want to delete this community post?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCommunityPostAdmin(postId);
            fetchPosts();
          } catch (e: any) {
            FeedxAlert.alert('Error', e.message);
          }
        },
      },
    ]);
  };

  const handleTogglePin = async (item: any) => {
    const previousState = !!item.pinned;
    const newState = !previousState;
    setPosts(prev => prev.map(p => p.id === item.id ? { ...p, pinned: newState } : p));
    try {
      await updateCommunityPostAdmin(item.id, { pinned: newState });
      FeedxAlert.alert(
        newState ? 'Post Pinned! 📌' : 'Pin Removed',
        newState
          ? `"${item.title || 'Post'}" is now pinned to the absolute top of the student community feed.`
          : `"${item.title || 'Post'}" is unpinned.`
      );
    } catch (e: any) {
      setPosts(prev => prev.map(p => p.id === item.id ? { ...p, pinned: previousState } : p));
      FeedxAlert.alert('Action Failed', e.message || 'Could not update pin status.');
    }
  };

  const handleToggleFeature = async (item: any) => {
    const previousState = !!item.featured;
    const newState = !previousState;
    // Optimistic update keeps the post immediately visible and responsive without re-fetching screen flash
    setPosts(prev => prev.map(p => p.id === item.id ? { ...p, featured: newState } : p));
    try {
      await updateCommunityPostAdmin(item.id, { featured: newState });
      FeedxAlert.alert(
        newState ? 'Post Featured! 🌟' : 'Spotlight Removed',
        newState
          ? `"${item.title || 'Post'}" is now featured as a Spotlight item at the top of the student community feed with a gold badge.`
          : `"${item.title || 'Post'}" will now appear in regular chronological order.`
      );
    } catch (e: any) {
      // Revert on error
      setPosts(prev => prev.map(p => p.id === item.id ? { ...p, featured: previousState } : p));
      FeedxAlert.alert('Action Failed', e.message || 'Could not update starred status.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
          onPress={() => safeBack('/super-admin')}
        >
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Community Manager</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>Publish, Feature & Moderate Posts</Text>
        </View>
        <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary }]} onPress={handleOpenCreateModal}>
          <Feather name="plus" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* Spotlight & Pin Feature Explanation Banner */}
      <View style={[styles.spotlightBanner, { backgroundColor: colors.orangeTint, borderColor: colors.orange + '40' }]}>
        <MaterialCommunityIcons name="information" size={18} color={colors.primary} />
        <Text style={[styles.spotlightBannerText, { color: colors.textSecondary }]}>
          <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.primary }}>📌 Pin:</Text> Sticks post to top of feed.  
          <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.orangeDark }}> 🌟 Spotlight:</Text> Awards spotlight badge and prioritizes next in feed.
        </Text>
      </View>

      {/* Horizontally Scrollable Filter Tabs */}
      <View style={styles.tabScrollWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
        >
          {['All', 'Pinned', 'Featured Spotlight', 'Scheduled', ...CATEGORIES].map((t) => {
            const isActive = activeTab === t;
            return (
              <TouchableOpacity
                key={t}
                style={[
                  styles.tabChip,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                  isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setActiveTab(t)}
                activeOpacity={0.7}
              >
                {t === 'Pinned' && (
                  <MaterialCommunityIcons
                    name="pin"
                    size={14}
                    color={isActive ? '#FFF' : colors.primary}
                    style={{ marginRight: 4 }}
                  />
                )}
                {t === 'Featured Spotlight' && (
                  <MaterialCommunityIcons
                    name="star"
                    size={14}
                    color={isActive ? '#FFF' : colors.orange}
                    style={{ marginRight: 4 }}
                  />
                )}
                <Text style={[styles.tabChipText, { color: colors.textSecondary }, isActive && styles.tabChipTextActive]}>{t}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Posts List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : posts.length === 0 ? (
        <View style={styles.centerContainer}>
          <MaterialCommunityIcons name="folder-open-outline" size={54} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>No community posts found.</Text>
          <TouchableOpacity style={[styles.createFirstBtn, { backgroundColor: colors.primary }]} onPress={handleOpenCreateModal}>
            <Text style={styles.createFirstText}>Create First Post</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {posts.map((item, index) => (
            <Animated.View key={item.id} entering={FadeInDown.delay(index * 40)}>
              <GlassCard style={styles.postCard}>
                <View style={styles.cardHeader}>
                  <View style={[styles.categoryBadge, { backgroundColor: colors.blueTint }]}>
                    <Text style={[styles.categoryText, { color: colors.primary }]}>{item.category || 'General'}</Text>
                  </View>
                  <View style={styles.badgeRow}>
                    {item.pinned && (
                      <View style={[styles.miniBadge, { backgroundColor: colors.activeBlueLens, borderWidth: 1, borderColor: colors.primary + '50' }]}>
                        <MaterialCommunityIcons name="pin" size={11} color={colors.primary} />
                        <Text style={[styles.miniBadgeText, { color: colors.primary }]}>PINNED</Text>
                      </View>
                    )}
                    {item.featured && (
                      <View style={[styles.miniBadge, { backgroundColor: colors.orangeTint, borderWidth: 1, borderColor: colors.orange + '50' }]}>
                        <MaterialCommunityIcons name="star" size={11} color={colors.orange} />
                        <Text style={[styles.miniBadgeText, { color: colors.orangeDark }]}>SPOTLIGHT</Text>
                      </View>
                    )}
                  </View>
                </View>

                <Text style={[styles.postTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                <Text style={[styles.postDesc, { color: colors.textSecondary }]} numberOfLines={2}>{item.description || item.caption}</Text>

                {item.image_url ? (
                  <Image source={{ uri: convertDriveUrlToImageUrl(item.image_url) || item.image_url }} style={styles.cardImagePreview} contentFit="cover" />
                ) : null}

                <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                  <Text style={[styles.authorText, { color: colors.textMuted }]}>By {item.author_name || 'Admin'}</Text>
                  <View style={styles.actionGroup}>
                    {/* Pin Action Button */}
                    <TouchableOpacity
                      style={[
                        styles.pinActionBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        item.pinned && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary + '60' },
                      ]}
                      onPress={() => handleTogglePin(item)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons
                        name={item.pinned ? 'pin' : 'pin-outline'}
                        size={14}
                        color={item.pinned ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.pinActionText,
                          { color: colors.textSecondary },
                          item.pinned && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold },
                        ]}
                      >
                        {item.pinned ? 'Pinned' : 'Pin'}
                      </Text>
                    </TouchableOpacity>

                    {/* Spotlight / Feature Action Button */}
                    <TouchableOpacity
                      style={[
                        styles.featureActionBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        item.featured && { backgroundColor: colors.orangeTint, borderColor: colors.orange + '60' },
                      ]}
                      onPress={() => handleToggleFeature(item)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons
                        name={item.featured ? 'star' : 'star-outline'}
                        size={14}
                        color={item.featured ? colors.orange : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.featureActionText,
                          { color: colors.textSecondary },
                          item.featured && { color: colors.orangeDark, fontFamily: FONT_FAMILY.bodyBold },
                        ]}
                      >
                        {item.featured ? 'Spotlight' : 'Feature'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.iconAction} onPress={() => handleOpenEditModal(item)}>
                      <Feather name="edit-3" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.iconAction} onPress={() => handleDelete(item.id)}>
                      <Feather name="trash-2" size={16} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              </GlassCard>
            </Animated.View>
          ))}
        </ScrollView>
      )}

      {/* Create / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.cardBorder }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{editingPostId ? 'Edit Post' : 'Create Community Post'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              {/* Post Title */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>POST TITLE *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  placeholder="Enter high-impact post title..."
                  placeholderTextColor={colors.inputPlaceholder}
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              {/* Category Dropdown */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>CATEGORY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
                  {CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.catBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                        category === cat && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.catBtnText, { color: colors.textSecondary }, category === cat && styles.catBtnTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Video URL Input */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>VIDEO URL / YOUTUBE STREAM (OPTIONAL)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  placeholder="Paste YouTube, MP4, Vimeo, or Loom video link..."
                  placeholderTextColor={colors.inputPlaceholder}
                  value={videoUrl}
                  onChangeText={setVideoUrl}
                  autoCapitalize="none"
                />
              </View>

              {/* Google Drive URL Input */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>GOOGLE DRIVE IMAGE URL (PUBLISHABLE)</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary },
                    !isUrlValid && { borderColor: colors.danger },
                  ]}
                  placeholder="Paste Drive Share URL (e.g., https://drive.google.com/file/d/...)"
                  placeholderTextColor={colors.inputPlaceholder}
                  value={driveUrl}
                  onChangeText={setDriveUrl}
                  autoCapitalize="none"
                />
                {!isUrlValid && (
                  <Text style={[styles.urlErrorText, { color: colors.danger }]}>⚠️ Please enter a valid Google Drive image link.</Text>
                )}
              </View>

              {/* Display Fit Mode Selector */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>PREVIEW DISPLAY CROP MODE</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[
                      styles.catBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                      contentFit === 'cover' && { backgroundColor: colors.primary, borderColor: colors.primary },
                      { flex: 1, alignItems: 'center', justifyContent: 'center' },
                    ]}
                    onPress={() => setContentFit('cover')}
                  >
                    <Text style={[styles.catBtnText, { color: colors.textSecondary }, contentFit === 'cover' && styles.catBtnTextActive]}>
                      🖼️ Cover (Fill Card)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.catBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                      contentFit === 'contain' && { backgroundColor: colors.primary, borderColor: colors.primary },
                      { flex: 1, alignItems: 'center', justifyContent: 'center' },
                    ]}
                    onPress={() => setContentFit('contain')}
                  >
                    <Text style={[styles.catBtnText, { color: colors.textSecondary }, contentFit === 'contain' && styles.catBtnTextActive]}>
                      🔍 Contain (Show Full)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Real-time Image Preview */}
              {processedPreviewUrl ? (
                <View style={[styles.previewContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Image
                    source={{
                      uri: processedPreviewUrl,
                      headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
                        'Accept': 'image/*,*/*',
                      },
                    }}
                    style={styles.imagePreview}
                    contentFit={contentFit}
                  />
                  {extractDriveFileId(driveUrl) ? (
                    <View style={{ marginTop: 6 }}>
                      <Text style={[styles.fileIdText, { color: colors.secondary }]}>Extracted Drive File ID: {extractDriveFileId(driveUrl)}</Text>
                      <Text style={{ fontSize: 10, color: colors.textMuted, fontFamily: FONT_FAMILY.body, marginTop: 2 }}>
                        💡 Note: Ensure file permission on Google Drive is set to &quot;Anyone with the link can view&quot;.
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Description */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>DESCRIPTION / CONTENT *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary, height: 100, textAlignVertical: 'top', paddingTop: 12, borderRadius: 20 }]}
                  placeholder="Write post content, guidelines, and opportunity details..."
                  placeholderTextColor={colors.inputPlaceholder}
                  multiline
                  value={description}
                  onChangeText={setDescription}
                />
              </View>

              {/* Tags */}
              <View style={styles.formGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>TAGS (COMMA SEPARATED)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  placeholder="e.g. Hackathon, Placements, Diploma, AI"
                  placeholderTextColor={colors.inputPlaceholder}
                  value={tagsInput}
                  onChangeText={setTagsInput}
                />
              </View>

              {/* Schedule Post Toggle */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>📅 Schedule Post Release</Text>
                  <Text style={[styles.toggleSub, { color: colors.textMuted }]}>Publish automatically at a future date/time.</Text>
                </View>
                <Switch value={isScheduled} onValueChange={setIsScheduled} trackColor={{ false: colors.borderStrong, true: colors.secondary }} />
              </View>

              {isScheduled && (
                <View style={[styles.formGroup, { marginTop: 8 }]}>
                  <Text style={[styles.label, { color: colors.secondary, marginBottom: 8 }]}>
                    📅 SCHEDULED PUBLISH DATE & TIME
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {/* Date Picker Button */}
                    <TouchableOpacity
                      style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.secondary + '60' }]}
                      activeOpacity={0.8}
                      onPress={() => setShowDatePicker(true)}
                    >
                      <View style={[styles.pickerIconWrap, { backgroundColor: isDark ? 'rgba(0, 85, 255, 0.14)' : '#EDF3FF' }]}>
                        <Feather name="calendar" size={18} color={colors.secondary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pickerSubLabel, { color: colors.textMuted }]}>Release Date</Text>
                        <Text style={[styles.pickerValueText, { color: colors.textPrimary }]}>
                          {scheduledDateTime.toLocaleDateString(undefined, {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Text>
                      </View>
                      <Feather name="chevron-down" size={16} color={colors.textMuted} />
                    </TouchableOpacity>

                    {/* Time Picker Button */}
                    <TouchableOpacity
                      style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.secondary + '60' }]}
                      activeOpacity={0.8}
                      onPress={() => setShowTimePicker(true)}
                    >
                      <View style={[styles.pickerIconWrap, { backgroundColor: isDark ? 'rgba(0, 85, 255, 0.14)' : '#EDF3FF' }]}>
                        <Feather name="clock" size={18} color={colors.secondary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pickerSubLabel, { color: colors.textMuted }]}>Release Time</Text>
                        <Text style={[styles.pickerValueText, { color: colors.textPrimary }]}>
                          {scheduledDateTime.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </Text>
                      </View>
                      <Feather name="chevron-down" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* Scheduled Summary Badge */}
                  <View style={[styles.scheduledSummaryBadge, { backgroundColor: isDark ? 'rgba(0, 85, 255, 0.12)' : '#EDF3FF', borderColor: colors.secondary + '40' }]}>
                    <Feather name="check-circle" size={13} color={colors.secondary} />
                    <Text style={[styles.scheduledSummaryText, { color: colors.secondary }]}>
                      Will automatically publish on{' '}
                      {scheduledDateTime.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}{' '}
                      at{' '}
                      {scheduledDateTime.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </Text>
                  </View>

                  {showDatePicker && (
                    <DateTimePicker
                      value={scheduledDateTime}
                      mode="date"
                      display="default"
                      minimumDate={new Date()}
                      onChange={handleDateChange}
                    />
                  )}

                  {showTimePicker && (
                    <DateTimePicker
                      value={scheduledDateTime}
                      mode="time"
                      display="default"
                      onChange={handleTimeChange}
                    />
                  )}
                </View>
              )}

              {/* Pin Post Toggle */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>📌 Pin Post to Top</Text>
                  <Text style={[styles.toggleSub, { color: colors.textMuted }]}>Stick to the absolute top of the student community feed.</Text>
                </View>
                <Switch value={pinned} onValueChange={setPinned} trackColor={{ false: colors.borderStrong, true: colors.primary }} />
              </View>

              {/* Feature Post Toggle */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>🌟 Spotlight Feature</Text>
                  <Text style={[styles.toggleSub, { color: colors.textMuted }]}>Highlight with a spotlight badge in the community feed.</Text>
                </View>
                <Switch value={featured} onValueChange={setFeatured} trackColor={{ false: colors.borderStrong, true: colors.orange }} />
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                {isScheduled ? (
                  <TouchableOpacity
                    style={[styles.modalSubmitBtn, { backgroundColor: colors.secondary }]}
                    onPress={() => handleSubmit('Scheduled')}
                    disabled={submitting}
                  >
                    <Text style={styles.modalSubmitText}>📅 Schedule Post</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
                    onPress={() => handleSubmit('Published')}
                    disabled={submitting}
                  >
                    <Text style={styles.modalSubmitText}>Publish Post Now</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.modalSubmitBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
                  onPress={() => handleSubmit('Draft')}
                  disabled={submitting}
                >
                  <Text style={[styles.modalSubmitText, { color: colors.textSecondary }]}>Save as Draft</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 20, fontFamily: FONT_FAMILY.heading },
  headerSub: { fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium },
  createBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 16 },
  tabScrollWrapper: { marginBottom: 16 },
  tabScrollContent: { paddingHorizontal: 20, gap: 8, alignItems: 'center' },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabChipText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  tabChipTextActive: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText: { fontSize: 14, fontFamily: FONT_FAMILY.bodyMedium, marginTop: 12 },
  createFirstBtn: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 25 },
  createFirstText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold },
  listContent: { paddingHorizontal: 20, paddingBottom: 40 },
  postCard: { padding: 16, borderRadius: 20, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  categoryText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold },
  badgeRow: { flexDirection: 'row', gap: 6 },
  miniBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  miniBadgeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  postTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 6 },
  postDesc: { fontSize: 13, fontFamily: FONT_FAMILY.body, lineHeight: 18, marginBottom: 12 },
  cardImagePreview: { width: '100%', height: 160, borderRadius: 14, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1 },
  authorText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },
  actionGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  iconAction: { padding: 4 },
  pinActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  pinActionText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  featureActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  featureActionText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  spotlightBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  spotlightBannerText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    flex: 1,
    lineHeight: 16,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, height: '85%', padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  modalForm: { flex: 1 },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginBottom: 8 },
  input: { borderRadius: 24, paddingHorizontal: 16, height: 48, borderWidth: 1, fontSize: 14, fontFamily: FONT_FAMILY.body },
  catBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, marginRight: 8 },
  catBtnText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  catBtnTextActive: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold },
  urlErrorText: { fontSize: 11, marginTop: 4, fontFamily: FONT_FAMILY.bodySemiBold },
  previewContainer: { marginBottom: 16, padding: 12, borderRadius: 16, borderWidth: 1 },
  previewLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, marginBottom: 8 },
  imagePreview: { width: '100%', height: 180, borderRadius: 12 },
  fileIdText: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 6 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  toggleTitle: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  toggleSub: { fontSize: 11, fontFamily: FONT_FAMILY.body },
  modalActions: { gap: 10, marginTop: 20, marginBottom: 40 },
  modalSubmitBtn: { height: 48, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  modalSubmitText: { color: '#FFF', fontSize: 14, fontFamily: FONT_FAMILY.bodyBold },
  pickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  pickerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSubLabel: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pickerValueText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
    marginTop: 1,
  },
  scheduledSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 10,
  },
  scheduledSummaryText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
    flex: 1,
  },
});
