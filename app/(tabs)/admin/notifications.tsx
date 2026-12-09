import React, { useEffect, useState, useMemo } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  Platform,
  Dimensions,
} from 'react-native';
import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { adminCreateNotification, getNotifications } from '@/services/supabaseService';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { FONT_FAMILY, SHADOWS } from '@/constants/theme';

const { width } = Dimensions.get('window');

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  apply_url?: string;
  created_at: string;
  branch?: string;
  year?: string;
  section?: string;
  target_branch?: string;
  target_year?: string;
  type?: string;
  priority?: string;
  status?: 'Sent' | 'Scheduled' | 'Draft' | 'Failed';
  scheduled_at?: string;
}

type BroadcastCategory = 'Announcement' | 'Notice' | 'Emergency';
type DeliveryMode = 'immediate' | 'schedule' | 'draft';

const BRANCH_LIST = ['All Branches', 'CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT', 'AI&DS'];
const YEAR_LIST = ['All Years', '1st Year', '2nd Year', '3rd Year', 'Final Year'];
const SECTION_LIST = ['All Sections', 'Section A', 'Section B', 'Section C'];

export default function AdminNotificationsScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();

  const [activeTab, setActiveTab] = useState<'compose' | 'history'>('compose');

  // Form states
  const [broadcastType, setBroadcastType] = useState<BroadcastCategory>('Announcement');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [applyUrl, setApplyUrl] = useState('');

  // Target audience selection
  const [targetScope, setTargetScope] = useState<'all' | 'custom'>('all');
  const [selectedBranch, setSelectedBranch] = useState('All Branches');
  const [selectedYear, setSelectedYear] = useState('All Years');
  const [selectedSection, setSelectedSection] = useState('All Sections');

  // Delivery options
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('immediate');
  const [scheduledDateStr, setScheduledDateStr] = useState('');

  // Data states
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState<NotificationItem | null>(null);
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'All' | 'Sent' | 'Scheduled' | 'Draft'>('All');

  const isSuperAdmin = String(user?.role || '').trim().toLowerCase() === 'super_admin';
  const effectiveCollegeId = user?.college_id || null;

  const filteredItems = useMemo(() => {
    if (historyStatusFilter === 'All') return items;
    return items.filter(
      (item) => (item.status || 'Sent').toLowerCase() === historyStatusFilter.toLowerCase()
    );
  }, [items, historyStatusFilter]);

  const loadNotifications = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await getNotifications(user.id, effectiveCollegeId || undefined);
      const formatted = (data || []).map((item: any) => ({
        ...item,
        status: item.status || 'Sent',
        target_branch: item.branch || item.target_branch || 'All Branches',
        target_year: item.year || item.target_year || 'All Years',
      }));
      setItems(formatted);
    } catch (err: any) {
      console.warn('[BroadcastHub] Load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNotifications();
    }, 0);

    const channel = supabase
      .channel('admin-broadcast-hub')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        loadNotifications();
      })
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user?.id, effectiveCollegeId]);

  const targetAudienceLabel = useMemo(() => {
    if (targetScope === 'all') return 'All Students (College-Wide)';
    const parts = [];
    if (selectedBranch !== 'All Branches') parts.push(selectedBranch);
    if (selectedYear !== 'All Years') parts.push(selectedYear);
    if (selectedSection !== 'All Sections') parts.push(selectedSection);
    return parts.length > 0 ? parts.join(' • ') : 'All Students (College-Wide)';
  }, [targetScope, selectedBranch, selectedYear, selectedSection]);

  const handleSendNotification = async (overrideStatus?: 'Sent' | 'Draft' | 'Scheduled') => {
    if (!title.trim()) {
      return FeedxAlert.alert('Headline Required', 'Please enter a clear transmission headline.');
    }
    if (!message.trim()) {
      return FeedxAlert.alert('Message Required', 'Please provide the broadcast details or announcement body.');
    }

    if (deliveryMode === 'schedule' && !scheduledDateStr.trim()) {
      return FeedxAlert.alert('Date Required', 'Please enter a scheduled broadcast date & time.');
    }

    setSubmitting(true);
    try {
      const determinedStatus = overrideStatus || (deliveryMode === 'draft' ? 'Draft' : deliveryMode === 'schedule' ? 'Scheduled' : 'Sent');

      const payload = {
        title: title.trim(),
        message: message.trim(),
        apply_url: applyUrl.trim() || null,
        type: broadcastType,
        priority: broadcastType === 'Emergency' ? 'HIGH' : 'NORMAL',
        college_id: effectiveCollegeId,
        branch: targetScope === 'custom' && selectedBranch !== 'All Branches' ? selectedBranch : null,
        year: targetScope === 'custom' && selectedYear !== 'All Years' ? selectedYear : null,
        section: targetScope === 'custom' && selectedSection !== 'All Sections' ? selectedSection : null,
        status: determinedStatus,
        scheduled_at: deliveryMode === 'schedule' ? scheduledDateStr.trim() : null,
      };

      await adminCreateNotification(payload);

      FeedxAlert.alert(
        determinedStatus === 'Draft' ? 'Draft Saved' : determinedStatus === 'Scheduled' ? 'Broadcast Scheduled' : 'Broadcast Dispatched 🚀',
        determinedStatus === 'Draft'
          ? 'Your announcement has been saved to drafts.'
          : determinedStatus === 'Scheduled'
            ? `Broadcast scheduled for transmission to ${targetAudienceLabel}.`
            : `Announcement successfully broadcasted to ${targetAudienceLabel}.`
      );

      // Reset form
      setTitle('');
      setMessage('');
      setApplyUrl('');
      setScheduledDateStr('');
      setDeliveryMode('immediate');
      setTargetScope('all');
      setSelectedBranch('All Branches');
      setSelectedYear('All Years');
      setSelectedSection('All Sections');
      setShowPreviewModal(false);
      setActiveTab('history');
      loadNotifications();
    } catch (e: any) {
      FeedxAlert.alert('Transmission Failed', e.message || 'Unable to dispatch broadcast.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    FeedxAlert.alert('Delete Broadcast', 'Are you sure you want to permanently delete this broadcast record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await supabase.from('notifications').delete().eq('id', id);
            setItems((prev) => prev.filter((i) => i.id !== id));
            if (selectedDetailItem?.id === id) setSelectedDetailItem(null);
          } catch (e: any) {
            FeedxAlert.alert('Delete Failed', e.message);
          }
        },
      },
    ]);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Just Now';
    try {
      const d = new Date(dateString);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const renderStatusBadge = (status?: string) => {
    let bg = 'rgba(0, 85, 255, 0.15)';
    let textCol = '#0055FF';
    let iconName: any = 'check-circle';
    let label = status || 'SENT';

    if (status === 'Scheduled') {
      bg = 'rgba(0, 85, 255, 0.15)';
      textCol = '#0055FF';
      iconName = 'clock';
    } else if (status === 'Draft') {
      bg = 'rgba(255, 128, 0, 0.15)';
      textCol = '#FF8000';
      iconName = 'file-text';
    } else if (status === 'Failed') {
      bg = 'rgba(255, 128, 0, 0.15)';
      textCol = '#FF8000';
      iconName = 'alert-triangle';
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: bg }]}>
        <Feather name={iconName} size={11} color={textCol} style={{ marginRight: 4 }} />
        <Text style={[styles.statusBadgeText, { color: textCol }]}>{label.toUpperCase()}</Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding, borderBottomColor: colors.border },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => safeBack('/(tabs)/admin')} activeOpacity={0.7}>
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Broadcast Hub</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <Text style={[styles.statusText, { color: colors.textMuted }]} numberOfLines={1}>
              {user?.college_name ? `${user.college_name.toUpperCase()} • LIVE DESK` : 'CAMPUS TRANSMISSION DESK'}
            </Text>
          </View>
        </View>

        <View style={[styles.hubIconBox, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
          <MaterialCommunityIcons name="broadcast" size={22} color={colors.orangeDark} />
        </View>
      </View>

      {/* Segmented Controller */}
      <View style={[styles.segmentContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.segmentBtn, { backgroundColor: colors.card, borderColor: colors.border }, activeTab === 'compose' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
          onPress={() => setActiveTab('compose')}
          activeOpacity={0.8}
        >
          <Feather
            name="send"
            size={13}
            color={activeTab === 'compose' ? colors.primary : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.segmentBtnText, { color: colors.textSecondary }, activeTab === 'compose' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
            New Transmission
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, { backgroundColor: colors.card, borderColor: colors.border }, activeTab === 'history' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.8}
        >
          <Feather
            name="activity"
            size={13}
            color={activeTab === 'history' ? colors.primary : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.segmentBtnText, { color: colors.textSecondary }, activeTab === 'history' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
            History & Logs ({items.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* TAB 1: COMPOSE TRANSMISSION */}
      {activeTab === 'compose' && (
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.composerScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.duration(250)}>
            {/* Step 1: Category Selection */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.stepHeaderRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.orangeTint }]}>
                  <Text style={[styles.stepNumberText, { color: colors.orangeDark }]}>1</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>TRANSMISSION CATEGORY</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Select broadcast priority and tone</Text>
                </View>
              </View>

              <View style={styles.categoryColumn}>
                {[
                  {
                    id: 'Announcement',
                    title: 'Campus Announcement',
                    desc: 'General academic updates, events, fests, or campus notices',
                    icon: 'bullhorn-outline',
                    color: colors.orangeDark,
                    tint: colors.orangeTint,
                  },
                  {
                    id: 'Notice',
                    title: 'Official Circular',
                    desc: 'Mandatory instructions, examination circulars, fee deadlines',
                    icon: 'file-document-outline',
                    color: colors.primary,
                    tint: colors.blueTint,
                  },
                  {
                    id: 'Emergency',
                    title: 'Emergency Alert',
                    desc: 'High-priority alert requiring immediate student attention',
                    icon: 'alert-octagon-outline',
                    color: colors.danger,
                    tint: colors.dangerTint,
                  },
                ].map((cat) => {
                  const isActive = broadcastType === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isActive && {
                          borderColor: cat.color,
                          backgroundColor: cat.tint,
                        },
                      ]}
                      onPress={() => setBroadcastType(cat.id as BroadcastCategory)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.categoryIconWrap, { backgroundColor: cat.tint }]}>
                        <MaterialCommunityIcons name={cat.icon as any} size={22} color={cat.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.categoryCardTitle, { color: colors.textPrimary }, isActive && { color: cat.color }]}>
                          {cat.title}
                        </Text>
                        <Text style={[styles.categoryCardDesc, { color: colors.textSecondary }]}>{cat.desc}</Text>
                      </View>
                      <View
                        style={[
                          styles.radioCircle,
                          { borderColor: colors.borderStrong },
                          isActive && { borderColor: cat.color, backgroundColor: cat.color },
                        ]}
                      >
                        {isActive && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Step 2: Message Content */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.stepHeaderRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primary }]}>2</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>MESSAGE HEADLINE & COPY</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Draft concise, actionable text for students</Text>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>HEADLINE / SUBJECT *</Text>
                  <Text style={[styles.charCount, { color: colors.textMuted }]}>{title.length}/100</Text>
                </View>
                <TextInput
                  style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={title}
                  onChangeText={setTitle}
                  maxLength={100}
                  placeholder={
                    broadcastType === 'Emergency'
                      ? 'e.g. CAMPUS ALERT: Immediate Examination Schedule Change'
                      : 'e.g. Mid-Term Semester Examinations Timetable Released'
                  }
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>MESSAGE BODY & INSTRUCTIONS *</Text>
                  <Text style={[styles.charCount, { color: colors.textMuted }]}>{message.length}/1000</Text>
                </View>
                <TextInput
                  style={[styles.textInput, styles.textAreaInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={message}
                  onChangeText={setMessage}
                  maxLength={1000}
                  multiline
                  numberOfLines={4}
                  placeholder="Provide all essential instructions, venue details, syllabus references, or rules..."
                  placeholderTextColor={colors.inputPlaceholder}
                  textAlignVertical="top"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>ATTACHED LINK OR CIRCULAR URL (OPTIONAL)</Text>
                <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="link" size={15} color={colors.textMuted} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.inlineInput, { color: colors.textPrimary }]}
                    value={applyUrl}
                    onChangeText={setApplyUrl}
                    placeholder="https://drive.google.com/... or https://college.edu/circular.pdf"
                    placeholderTextColor={colors.inputPlaceholder}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                </View>
              </View>
            </View>

            {/* Step 3: Audience Cohort Targeting */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.stepHeaderRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: 'rgba(0, 85, 255, 0.15)' }]}>
                  <Text style={[styles.stepNumberText, { color: '#0055FF' }]}>3</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>TARGET RECIPIENT COHORT</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Broadcast college-wide or filter by cohort</Text>
                </View>
              </View>

              {/* Scope Switcher Buttons */}
              <View style={styles.scopeSwitcherRow}>
                <TouchableOpacity
                  style={[styles.scopeChip, { backgroundColor: colors.surface, borderColor: colors.border }, targetScope === 'all' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                  onPress={() => setTargetScope('all')}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="account-group"
                    size={16}
                    color={targetScope === 'all' ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.scopeChipText, { color: colors.textSecondary }, targetScope === 'all' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                    All Students (College-Wide)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.scopeChip, { backgroundColor: colors.surface, borderColor: colors.border }, targetScope === 'custom' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                  onPress={() => setTargetScope('custom')}
                  activeOpacity={0.8}
                >
                  <Feather
                    name="filter"
                    size={14}
                    color={targetScope === 'custom' ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.scopeChipText, { color: colors.textSecondary }, targetScope === 'custom' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                    Target Specific Cohort
                  </Text>
                </TouchableOpacity>
              </View>

              {targetScope === 'custom' && (
                <View style={styles.cohortFiltersBox}>
                  {/* Branch selector */}
                  <Text style={[styles.filterGroupTitle, { color: colors.textMuted }]}>DEPARTMENT / BRANCH</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                    {BRANCH_LIST.map((b) => (
                      <TouchableOpacity
                        key={b}
                        style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }, selectedBranch === b && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                        onPress={() => setSelectedBranch(b)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.filterChipText, { color: colors.textSecondary }, selectedBranch === b && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          {b}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {/* Year selector */}
                  <Text style={[styles.filterGroupTitle, { color: colors.textMuted }]}>ACADEMIC YEAR</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                    {YEAR_LIST.map((y) => (
                      <TouchableOpacity
                        key={y}
                        style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }, selectedYear === y && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                        onPress={() => setSelectedYear(y)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.filterChipText, { color: colors.textSecondary }, selectedYear === y && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          {y}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {/* Section selector */}
                  <Text style={[styles.filterGroupTitle, { color: colors.textMuted }]}>SECTION (OPTIONAL)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                    {SECTION_LIST.map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={[styles.filterChip, { backgroundColor: colors.surface, borderColor: colors.border }, selectedSection === s && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                        onPress={() => setSelectedSection(s)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.filterChipText, { color: colors.textSecondary }, selectedSection === s && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          {s}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Scope Confirmation Banner */}
              <View style={styles.audienceSummaryBanner}>
                <Feather name="target" size={14} color="#0055FF" />
                <Text style={[styles.audienceSummaryText, { color: colors.textSecondary }]}>
                  Audience Scope: <Text style={{ color: colors.textPrimary, fontFamily: FONT_FAMILY.bodyBold }}>{targetAudienceLabel}</Text>
                </Text>
              </View>
            </View>

            {/* Step 4: Delivery Mode */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.stepHeaderRow}>
                <View style={[styles.stepNumberBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.stepNumberText, { color: colors.primary }]}>4</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>DELIVERY TIMING & MODE</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Send immediately or schedule for later</Text>
                </View>
              </View>

              <View style={styles.deliveryModeRow}>
                {[
                  { id: 'immediate', label: 'Broadcast Immediately', icon: 'zap' },
                  { id: 'schedule', label: 'Schedule Transmission', icon: 'calendar' },
                  { id: 'draft', label: 'Save Draft Only', icon: 'file-text' },
                ].map((mode) => {
                  const isActive = deliveryMode === mode.id;
                  return (
                    <TouchableOpacity
                      key={mode.id}
                      style={[styles.deliveryBtn, { backgroundColor: colors.surface, borderColor: colors.border }, isActive && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                      onPress={() => setDeliveryMode(mode.id as DeliveryMode)}
                      activeOpacity={0.7}
                    >
                      <Feather
                        name={mode.icon as any}
                        size={15}
                        color={isActive ? colors.primary : colors.textMuted}
                      />
                      <Text style={[styles.deliveryBtnText, { color: colors.textSecondary }, isActive && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                        {mode.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {deliveryMode === 'schedule' && (
                <View style={styles.scheduleInputWrapper}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>SCHEDULED TIMESTAMP (YYYY-MM-DD HH:MM) *</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    placeholder="e.g. 2026-11-01 09:30"
                    placeholderTextColor={colors.inputPlaceholder}
                    value={scheduledDateStr}
                    onChangeText={setScheduledDateStr}
                  />
                </View>
              )}
            </View>

            {/* Dual Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.previewBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                onPress={() => setShowPreviewModal(true)}
                activeOpacity={0.8}
              >
                <Feather name="eye" size={15} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.previewBtnText, { color: colors.primary }]}>Preview Blast</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.transmitBtn,
                  { backgroundColor: broadcastType === 'Emergency' ? colors.danger : colors.primary },
                ]}
                onPress={() => handleSendNotification()}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Feather name="send" size={15} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.transmitBtnText}>
                      {deliveryMode === 'draft'
                        ? 'Save Draft'
                        : deliveryMode === 'schedule'
                          ? 'Schedule Blast'
                          : 'Transmit Broadcast'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      )}

      {/* TAB 2: LOG & ARCHIVE */}
      {activeTab === 'history' && (
        <View style={{ flex: 1 }}>
          {/* History Status Filters */}
          <View style={styles.historyFilterRow}>
            {(['All', 'Sent', 'Scheduled', 'Draft'] as const).map((st) => {
              const isActive = historyStatusFilter === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.historyFilterChip, { backgroundColor: colors.surface, borderColor: colors.border }, isActive && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  onPress={() => setHistoryStatusFilter(st)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.historyFilterChipText,
                      { color: colors.textSecondary },
                      isActive && styles.historyFilterChipTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textMuted }]}>Fetching broadcast registry...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredItems}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.logListContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <MaterialCommunityIcons name="broadcast-off" size={48} color={colors.textMuted} />
                  <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Broadcast Logs Found</Text>
                  <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                    {historyStatusFilter !== 'All'
                      ? `No broadcasts found matching status: ${historyStatusFilter}.`
                      : 'No announcements have been dispatched from this institution yet.'}
                  </Text>
                  <TouchableOpacity
                    style={[styles.emptyActionBtn, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}
                    onPress={() => setActiveTab('compose')}
                  >
                    <Text style={[styles.emptyActionBtnText, { color: colors.orangeDark }]}>Compose First Announcement</Text>
                  </TouchableOpacity>
                </View>
              }
              renderItem={({ item, index }) => (
                <Animated.View entering={FadeInRight.delay(index * 25)}>
                  <TouchableOpacity
                    style={[styles.logCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    activeOpacity={0.8}
                    onPress={() => setSelectedDetailItem(item)}
                  >
                    <View style={styles.logCardTop}>
                      <View style={[styles.categoryPill, { backgroundColor: colors.blueTint }]}>
                        <Text style={[styles.categoryPillText, { color: colors.primary }]}>{item.type || 'Announcement'}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {renderStatusBadge(item.status)}
                        <TouchableOpacity
                          onPress={() => handleDeleteNotification(item.id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Feather name="trash-2" size={14} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <Text style={[styles.logCardTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[styles.logCardBody, { color: colors.textSecondary }]} numberOfLines={2}>
                      {item.message}
                    </Text>

                    <View style={styles.logCardFooter}>
                      <View style={[styles.targetAudiencePill, { backgroundColor: colors.blueTint }]}>
                        <Feather name="target" size={11} color={colors.primary} />
                        <Text style={[styles.targetAudiencePillText, { color: colors.primary }]} numberOfLines={1}>
                          {item.target_branch || 'College-Wide'}
                        </Text>
                      </View>
                      <Text style={[styles.logCardDate, { color: colors.textMuted }]}>{formatDate(item.created_at)}</Text>
                    </View>

                    {item.apply_url ? (
                      <View style={[styles.logLinkRow, { borderTopColor: colors.border }]}>
                        <Feather name="link" size={12} color={colors.primary} />
                        <Text style={[styles.logLinkText, { color: colors.primary }]} numberOfLines={1}>
                          {item.apply_url}
                        </Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                </Animated.View>
              )}
            />
          )}
        </View>
      )}

      {/* Student Feed Preview Modal */}
      <Modal visible={showPreviewModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.previewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.previewHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Feather name="smartphone" size={18} color={colors.primary} />
                <Text style={[styles.previewHeaderTitle, { color: colors.textPrimary }]}>Student Feed Preview</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPreviewModal(false)}>
                <Feather name="x" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.studentFeedMock, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.previewBadgeRow}>
                <View
                  style={[
                    styles.previewTypeBadge,
                    {
                      backgroundColor:
                        broadcastType === 'Emergency'
                          ? colors.dangerTint
                          : colors.orangeTint,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.previewTypeBadgeText,
                      { color: broadcastType === 'Emergency' ? colors.danger : colors.orangeDark },
                    ]}
                  >
                    {broadcastType.toUpperCase()}
                  </Text>
                </View>

                <View style={[styles.previewTargetBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.previewTargetBadgeText, { color: colors.primary }]}>{targetAudienceLabel}</Text>
                </View>
              </View>

              <Text style={[styles.previewMockTitle, { color: colors.textPrimary }]}>{title || 'Headline Goes Here'}</Text>
              <Text style={[styles.previewMockBody, { color: colors.textSecondary }]}>
                {message || 'Your detailed message will appear here for all targeted students on their live feed.'}
              </Text>

              {applyUrl ? (
                <View style={[styles.previewMockCta, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.previewMockCtaText, { color: colors.primary }]}>View Attached Document / Link</Text>
                  <Feather name="external-link" size={14} color={colors.primary} />
                </View>
              ) : null}

              <View style={[styles.previewMockFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.previewMockCollege, { color: colors.textMuted }]}>{user?.college_name || 'FEEDX Institute'}</Text>
                <Text style={[styles.previewMockTime, { color: colors.textMuted }]}>Just Now</Text>
              </View>
            </View>

            <View style={styles.previewActionsRow}>
              <TouchableOpacity
                style={[styles.previewEditBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => setShowPreviewModal(false)}
              >
                <Text style={[styles.previewEditText, { color: colors.textSecondary }]}>Back to Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.previewConfirmBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleSendNotification()}
                disabled={submitting}
              >
                <Text style={styles.previewConfirmText}>Confirm & Dispatch</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Broadcast Log Detail Dossier Modal */}
      {selectedDetailItem && (
        <Modal visible={!!selectedDetailItem} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.detailCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.previewHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <MaterialCommunityIcons name="broadcast" size={20} color={colors.orangeDark} />
                  <Text style={[styles.previewHeaderTitle, { color: colors.textPrimary }]}>Broadcast Dossier</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedDetailItem(null)}>
                  <Feather name="x" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                <View style={styles.detailFieldGroup}>
                  <Text style={[styles.detailLabel, { color: colors.textMuted }]}>BROADCAST HEADLINE</Text>
                  <Text style={[styles.detailValueTitle, { color: colors.textPrimary }]}>{selectedDetailItem.title}</Text>
                </View>

                <View style={styles.detailFieldGroup}>
                  <Text style={[styles.detailLabel, { color: colors.textMuted }]}>DISPATCH DETAILS</Text>
                  <Text style={[styles.detailValueBody, { color: colors.textSecondary }]}>{selectedDetailItem.message}</Text>
                </View>

                <View style={styles.detailRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>CATEGORY</Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedDetailItem.type || 'Announcement'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>STATUS</Text>
                    <Text style={[styles.detailValue, { color: '#0055FF' }]}>
                      {selectedDetailItem.status || 'Sent'}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>TARGET COHORT</Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                      {selectedDetailItem.target_branch || 'College-Wide'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>TIMESTAMP</Text>
                    <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{formatDate(selectedDetailItem.created_at)}</Text>
                  </View>
                </View>

                {selectedDetailItem.apply_url ? (
                  <TouchableOpacity
                    style={[styles.detailUrlBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                    onPress={() => {
                      const targetUrl = String(selectedDetailItem.apply_url || '').trim();
                      if (/^https?:\/\//i.test(targetUrl)) {
                        Linking.openURL(targetUrl).catch(() => { });
                      }
                    }}
                  >
                    <Feather name="external-link" size={14} color={colors.primary} />
                    <Text style={[styles.detailUrlBtnText, { color: colors.primary }]}>Open Circular Link</Text>
                  </TouchableOpacity>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerInfo: {
    flex: 1,
    marginLeft: 14,
  },
  headerTitle: {
    fontSize: 19,
    fontFamily: FONT_FAMILY.heading,
    letterSpacing: -0.3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0055FF',
  },
  statusText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  hubIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  segmentContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  segmentBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  scrollArea: {
    flex: 1,
  },
  composerScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 14,
  },
  sectionCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    gap: 12,
    marginBottom: 14,
    ...SHADOWS.small,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepNumberBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.heading,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.subheading,
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    marginTop: 1,
  },
  categoryColumn: {
    gap: 8,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  categoryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCardTitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.subheading,
  },
  categoryCardDesc: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    marginTop: 2,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  inputGroup: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.6,
  },
  charCount: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  textInput: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    height: 46,
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
  },
  textAreaInput: {
    height: 88,
    paddingTop: 12,
    lineHeight: 18,
    borderRadius: 18,
  },
  iconInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
  },
  inlineInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
  },
  scopeSwitcherRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scopeChip: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    gap: 6,
    paddingHorizontal: 8,
  },
  scopeChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  cohortFiltersBox: {
    gap: 8,
    paddingTop: 4,
  },
  filterGroupTitle: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  chipsScroll: {
    flexDirection: 'row',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 6,
  },
  filterChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  audienceSummaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 85, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 85, 255, 0.2)',
  },
  audienceSummaryText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
  },
  deliveryModeRow: {
    gap: 8,
  },
  deliveryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  deliveryBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  scheduleInputWrapper: {
    marginTop: 6,
    gap: 6,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  previewBtn: {
    flex: 1,
    height: 48,
    borderRadius: 25,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 13,
  },
  transmitBtn: {
    flex: 1.6,
    height: 48,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transmitBtnText: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  historyFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 8,
  },
  historyFilterChip: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  historyFilterChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  historyFilterChipTextActive: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 10,
  },
  loadingText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  logListContent: {
    paddingHorizontal: 20,
    paddingBottom: 80,
    gap: 10,
  },
  logCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 6,
    ...SHADOWS.small,
  },
  logCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  categoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  categoryPillText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  logCardTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.subheading,
  },
  logCardBody: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 17,
  },
  logCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  targetAudiencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  targetAudiencePillText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  logCardDate: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  logLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  logLinkText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    flex: 1,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.subheading,
  },
  emptySubtitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
    paddingHorizontal: 30,
    lineHeight: 18,
  },
  emptyActionBtn: {
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 25,
    borderWidth: 1,
  },
  emptyActionBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  previewCard: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    gap: 14,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewHeaderTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
  },
  studentFeedMock: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  previewBadgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  previewTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  previewTypeBadgeText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  previewTargetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  previewTargetBadgeText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  previewMockTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
  },
  previewMockBody: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 18,
  },
  previewMockCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  previewMockCtaText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  previewMockFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 6,
  },
  previewMockCollege: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.body,
  },
  previewMockTime: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.body,
  },
  previewActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  previewEditBtn: {
    flex: 1,
    height: 44,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  previewEditText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  previewConfirmBtn: {
    flex: 1.5,
    height: 44,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewConfirmText: {
    color: '#FFF',
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  detailCard: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    gap: 14,
  },
  detailFieldGroup: {
    marginBottom: 10,
    gap: 4,
  },
  detailLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  detailValueTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
  },
  detailValueBody: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 18,
  },
  detailRow: {
    flexDirection: 'row',
    marginBottom: 10,
    gap: 12,
  },
  detailValue: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodySemiBold,
    marginTop: 2,
  },
  detailUrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 25,
    borderWidth: 1,
    marginTop: 6,
  },
  detailUrlBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
