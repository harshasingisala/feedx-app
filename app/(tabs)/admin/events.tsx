import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Modal, Pressable, Dimensions, ScrollView, Platform } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { Image as ExpoImage } from 'expo-image';

const { width } = Dimensions.get('window');

interface EventItem {
  id: string;
  title: string;
  description: string;
  date: string;
  event_date?: string;
  time?: string;
  event_time?: string;
  location?: string;
  venue?: string;
  category: string;
  image_url?: string;
  banner_url?: string;
  price?: number | string;
  type?: string;
  capacity?: number | string;
  max_participants?: number | string;
  registered?: number;
  registration_required?: boolean;
  registration_method?: string;
  event_source?: string;
  registration_url?: string;
  certificate_available?: boolean;
  eligibility?: string;
  registration_deadline?: string;
  organizer_name?: string;
  college_id?: string | null;
}

const CATEGORIES = ['Workshop', 'Tech Fest', 'Cultural', 'Seminar', 'Hackathon', 'Placement Drive'];

const INITIAL_FORM = {
  id: '',
  title: '',
  description: '',
  date: '',
  time: '10:00 AM',
  location: '',
  category: 'Workshop',
  image_url: '',
  price: '0',
  capacity: '100',
  registration_required: true,
  registration_method: 'in_app', // 'in_app' | 'external'
  registration_url: '',
  certificate_available: true,
  eligibility: 'Open to All Students',
  registration_deadline: ''
};

export default function AdminEventsScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  const isSuperAdmin = user?.role === 'super_admin';
  const effectiveCollegeId = user?.college_id || null;

  const loadItems = async () => {
    if (!isSuperAdmin && !effectiveCollegeId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let query = supabase.from('events').select('*');
      if (!isSuperAdmin) {
        if (effectiveCollegeId) {
          query = query.eq('college_id', effectiveCollegeId);
        }
      }
      const { data, error } = await query.order('date', { ascending: false });
      if (error) throw error;
      setItems(data || []);
    } catch (e: any) {
      console.log('Events load error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems();
    }, 0);

    // Subscribe to events table changes in real-time
    const channelName = `admin-events-rt-${effectiveCollegeId || 'all'}-${Date.now()}`;
    const channel = supabase.channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events',
          ...(!isSuperAdmin && effectiveCollegeId ? { filter: `college_id=eq.${effectiveCollegeId}` } : {})
        },
        () => {
          loadItems();
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [effectiveCollegeId, isSuperAdmin]);

  const handleSave = async () => {
    if (!form.title.trim() || !form.date.trim()) {
      FeedxAlert.alert('Required Fields Missing', 'Please enter Event Title and Date to publish.');
      return;
    }
    setSyncing(true);
    try {
      const parsedCapacity = form.capacity && !isNaN(Number(form.capacity)) ? parseInt(form.capacity, 10) : 100;
      const isExternal = form.registration_required && form.registration_method === 'external';
      const organizerTitle = user?.college_name || 'Government Institute of Electronics';

      const payload: any = {
        title: form.title.trim(),
        description: form.description.trim(),
        date: form.date.trim(),
        event_date: form.date.trim(),
        time: form.time.trim() || '10:00 AM',
        event_time: form.time.trim() || '10:00 AM',
        venue: form.location.trim() || 'Campus Auditorium',
        location: form.location.trim() || 'Offline',
        category: form.category.trim(),
        image_url: form.image_url.trim() || null,
        banner_url: form.image_url.trim() || null,
        price: form.price && !isNaN(Number(form.price)) ? parseFloat(form.price) : 0,
        capacity: parsedCapacity,
        max_participants: parsedCapacity,
        registered: 0,
        registration_required: form.registration_required,
        registration_method: form.registration_required ? form.registration_method : 'none',
        event_source: isExternal ? 'external' : 'feedx',
        registration_url: isExternal ? (form.registration_url.trim() || null) : null,
        certificate_available: form.certificate_available,
        eligibility: form.eligibility.trim() || 'Open to All Students',
        registration_deadline: form.registration_deadline.trim() || null,
        organizer_name: organizerTitle,
        organizer: organizerTitle,
        college_id: isSuperAdmin ? (form.id ? undefined : null) : effectiveCollegeId,
        created_by: user?.id,
        created_by_role: user?.role || 'college_admin',
        status: 'Published',
        visibility: isSuperAdmin ? 'global' : 'college'
      };

      if (form.id) {
        payload.id = form.id;
        if (!isSuperAdmin) {
          const existing = items.find(i => i.id === form.id);
          if (existing && existing.college_id && existing.college_id !== effectiveCollegeId) {
            FeedxAlert.alert('Permission Denied', 'You cannot edit events hosted by another college.');
            setSyncing(false);
            return;
          }
          payload.college_id = effectiveCollegeId;
        }
      } else if (!isSuperAdmin) {
        payload.college_id = effectiveCollegeId;
      }

      const { error } = await supabase.from('events').upsert(payload);
      if (error) throw error;
      
      FeedxAlert.alert(
        'Success 🎉', 
        form.id ? 'Event details updated successfully.' : 'Event published to campus student feed.',
        [
          {
            text: 'View Published Events',
            onPress: () => {
              setForm(INITIAL_FORM);
              setActiveTab('list');
              loadItems();
            }
          },
          {
            text: 'Add Another Event',
            onPress: () => {
              setForm(INITIAL_FORM);
              loadItems();
            }
          }
        ]
      );
    } catch (e: any) {
      FeedxAlert.alert('Sync Error', e.message || String(e));
    } finally {
      setSyncing(false);
    }
  };

  const setFromRow = (item: EventItem) => {
    if (!isSuperAdmin && item.college_id && item.college_id !== effectiveCollegeId) {
      FeedxAlert.alert('Permission Denied', 'You can only edit events hosted by your own college.');
      return;
    }
    const isExt = !!item.registration_url || item.registration_method === 'external' || item.event_source === 'external';
    setForm({
      id: item.id || '',
      title: item.title || '',
      description: item.description || '',
      date: item.event_date || item.date || '',
      time: item.event_time || item.time || '10:00 AM',
      location: item.venue || item.location || '',
      category: item.category || 'Workshop',
      image_url: item.banner_url || item.image_url || '',
      price: String(item.price || '0'),
      capacity: String(item.capacity || item.max_participants || '100'),
      registration_required: item.registration_required !== undefined ? !!item.registration_required : true,
      registration_method: isExt ? 'external' : 'in_app',
      registration_url: item.registration_url || '',
      certificate_available: item.certificate_available !== undefined ? !!item.certificate_available : true,
      eligibility: item.eligibility || 'Open to All Students',
      registration_deadline: item.registration_deadline || ''
    });
    setActiveTab('create');
  };

  const handleCancelEdit = () => {
    setForm(INITIAL_FORM);
  };

  const handleDelete = async (item: EventItem) => {
    if (!isSuperAdmin && item.college_id && item.college_id !== effectiveCollegeId) {
      FeedxAlert.alert('Permission Denied', 'You can only delete events hosted by your own college.');
      return;
    }
    FeedxAlert.alert('Delete Event?', 'This will permanently remove it from the campus student feed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        let deleteQuery = supabase.from('events').delete().eq('id', item.id);
        if (!isSuperAdmin && effectiveCollegeId) {
          deleteQuery = deleteQuery.eq('college_id', effectiveCollegeId);
        }
        const { error } = await deleteQuery;
        if (error) FeedxAlert.alert('Error', error.message);
        loadItems();
      }},
    ]);
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }
    for (let i = 1; i <= totalDays; i++) {
      days.push(i);
    }
    return days;
  };

  const handlePrevMonth = () => {
    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1));
  };

  const formatSelectedDate = (day: number) => {
    const y = calendarMonth.getFullYear();
    const m = String(calendarMonth.getMonth() + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${y}-${m}-${d}`;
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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => safeBack('/(tabs)/admin')}>
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Campus Events Hub</Text>
          <View style={styles.headerSubtitleRow}>
            <View style={[styles.statusDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {user?.college_name ? `${user.college_name.toUpperCase()} • SCOPED` : 'CAMPUS WORKSHOPS & FESTS'}
            </Text>
          </View>
        </View>
        <View style={[styles.hubIconBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
          <MaterialCommunityIcons name="calendar-star" size={22} color={colors.primary} />
        </View>
      </View>

      {/* Segmented Controller: Create vs Published */}
      <View style={[styles.segmentContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'create' && { backgroundColor: colors.primary }]}
          onPress={() => setActiveTab('create')}
          activeOpacity={0.8}
        >
          <Feather
            name={form.id ? "edit-3" : "plus-circle"}
            size={14}
            color={activeTab === 'create' ? '#FFF' : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.segmentBtnText, { color: colors.textSecondary }, activeTab === 'create' && styles.segmentBtnTextActive]}>
            {form.id ? 'Edit Event' : 'Create Event'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'list' && { backgroundColor: colors.primary }]}
          onPress={() => setActiveTab('list')}
          activeOpacity={0.8}
        >
          <Feather
            name="calendar"
            size={14}
            color={activeTab === 'list' ? '#FFF' : colors.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.segmentBtnText, { color: colors.textSecondary }, activeTab === 'list' && styles.segmentBtnTextActive]}>
            Published ({items.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* TAB 1: STRUCTURED EVENT COMPOSER */}
      {activeTab === 'create' && (
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.duration(200)}>
            {/* Edit Mode Notice Banner */}
            {form.id ? (
              <View style={[styles.editNoticeBanner, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Feather name="info" size={16} color={colors.orangeDark} />
                  <Text style={[styles.editNoticeText, { color: colors.orangeDark }]} numberOfLines={1}>
                    Editing Event ID: {form.id.slice(0, 8)}...
                  </Text>
                </View>
                <TouchableOpacity onPress={handleCancelEdit} style={[styles.cancelEditBtn, { backgroundColor: colors.card }]}>
                  <Text style={[styles.cancelEditBtnText, { color: colors.orangeDark }]}>Cancel Edit</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* SECTION 1: EVENT IDENTITY */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionStepBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.sectionStepText, { color: colors.primary }]}>1</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>EVENT IDENTITY & DETAILS</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Title, category, objectives and poster image</Text>
                </View>
              </View>

              {/* Event Title */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>EVENT TITLE *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.title}
                  onChangeText={(t) => setForm((f) => ({ ...f, title: t }))}
                  placeholder="e.g. Annual State Polytechnic Tech Fest 2026"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>

              {/* Category Chips */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>CATEGORY CLASSIFICATION</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                  {CATEGORIES.map((cat) => {
                    const isCatActive = form.category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        style={[
                          styles.categoryChip,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isCatActive && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
                        ]}
                        onPress={() => setForm((f) => ({ ...f, category: cat }))}
                      >
                        <Text style={[styles.categoryChipText, { color: colors.textSecondary }, isCatActive && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Description & Rules */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>DESCRIPTION & HIGHLIGHTS</Text>
                <TextInput
                  style={[styles.input, styles.multilineInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.description}
                  onChangeText={(t) => setForm((f) => ({ ...f, description: t }))}
                  placeholder="Overview of the event, eligibility, key speaker details, and guidelines..."
                  placeholderTextColor={colors.inputPlaceholder}
                  multiline
                />
              </View>

              {/* Poster Image URL */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>POSTER / BANNER (IMAGE URL)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.image_url}
                  onChangeText={(t) => setForm((f) => ({ ...f, image_url: t }))}
                  placeholder="https://images.unsplash.com/... or event banner link"
                  placeholderTextColor={colors.inputPlaceholder}
                  autoCapitalize="none"
                />
                {form.image_url ? (
                  <View style={[styles.imagePreviewRow, { backgroundColor: colors.surface }]}>
                    <ExpoImage source={{ uri: form.image_url }} style={styles.imagePreviewThumb} />
                    <Text style={styles.imagePreviewText} numberOfLines={1}>
                      Banner preview connected
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* SECTION 2: SCHEDULE & VENUE */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionStepBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.sectionStepText, { color: colors.primary }]}>2</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>DATE, TIME & VENUE</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>When and where this session will take place</Text>
                </View>
              </View>

              {/* 2-Column Grid: Event Date + Event Time */}
              <View style={styles.twoColumnGrid}>
                <View style={styles.columnItem}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>EVENT DATE *</Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setShowCalendar(true)}
                    style={[styles.dateSelectorInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}
                  >
                    <Text style={[styles.dateSelectorText, { color: colors.textPrimary }, !form.date && { color: colors.inputPlaceholder }]}>
                      {form.date || 'YYYY-MM-DD'}
                    </Text>
                    <Feather name="calendar" size={16} color={colors.primary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.columnItem}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>EVENT TIME</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    value={form.time}
                    onChangeText={(t) => setForm((f) => ({ ...f, time: t }))}
                    placeholder="10:00 AM"
                    placeholderTextColor={colors.inputPlaceholder}
                  />
                </View>
              </View>

              {/* Location / Venue */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>LOCATION & AUDITORIUM VENUE</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.location}
                  onChangeText={(t) => setForm((f) => ({ ...f, location: t }))}
                  placeholder="Main Campus Auditorium, CSE Seminar Block 2"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>
            </View>

            {/* SECTION 3: CAPACITY & PRICING */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionStepBadge, { backgroundColor: colors.orangeTint }]}>
                  <Text style={[styles.sectionStepText, { color: colors.orangeDark }]}>3</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>CAPACITY & REGISTRATION FEE</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Set attendee limits and ticket pricing</Text>
                </View>
              </View>

              {/* 2-Column Grid: Capacity + Fee */}
              <View style={styles.twoColumnGrid}>
                <View style={styles.columnItem}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>MAX CAPACITY</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    value={form.capacity}
                    onChangeText={(t) => setForm((f) => ({ ...f, capacity: t }))}
                    placeholder="100"
                    placeholderTextColor={colors.inputPlaceholder}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.columnItem}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>ENTRY FEE (₹)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    value={form.price}
                    onChangeText={(t) => setForm((f) => ({ ...f, price: t }))}
                    placeholder="0"
                    placeholderTextColor={colors.inputPlaceholder}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={[styles.pricingHintBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <MaterialCommunityIcons
                  name={Number(form.price) > 0 ? "cash" : "tag-outline"}
                  size={16}
                  color={Number(form.price) > 0 ? colors.orangeDark : "#0055FF"}
                />
                <Text style={[styles.pricingHintText, { color: colors.textSecondary }]}>
                  {Number(form.price) > 0
                    ? `Paid Event: ₹${form.price} entry fee per student`
                    : 'Free Campus Event: 100% Free Entry for all enrolled students'}
                </Text>
              </View>
            </View>

            {/* SECTION 4: REGISTRATION & CERTIFICATION */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionStepBadge, { backgroundColor: 'rgba(0, 85, 255, 0.15)' }]}>
                  <Text style={[styles.sectionStepText, { color: '#0055FF' }]}>4</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>REGISTRATION & CERTIFICATION RULES</Text>
                  <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>Verification format, eligibility and certificates</Text>
                </View>
              </View>

              {/* Registration Required Toggle */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>ENTRY TYPE</Text>
                <View style={styles.toggleRow}>
                  <TouchableOpacity
                    style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.registration_required && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                    onPress={() => setForm((f) => ({ ...f, registration_required: true }))}
                  >
                    <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, form.registration_required && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                      ✓ Pre-registration Required
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, !form.registration_required && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                    onPress={() => setForm((f) => ({ ...f, registration_required: false }))}
                  >
                    <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, !form.registration_required && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                      ✕ Open Walk-in Entry
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Conditional Registration Fields */}
              {form.registration_required && (
                <>
                  <View style={styles.formGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>REGISTRATION CHANNEL</Text>
                    <View style={styles.toggleRow}>
                      <TouchableOpacity
                        style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.registration_method === 'in_app' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                        onPress={() => setForm((f) => ({ ...f, registration_method: 'in_app' }))}
                      >
                        <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, form.registration_method === 'in_app' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          ⚡ In-App (FEEDX Pass)
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.registration_method === 'external' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                        onPress={() => setForm((f) => ({ ...f, registration_method: 'external' }))}
                      >
                        <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, form.registration_method === 'external' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          🔗 External Link / Form
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {form.registration_method === 'external' && (
                    <View style={styles.formGroup}>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>EXTERNAL REGISTRATION URL</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                        value={form.registration_url}
                        onChangeText={(t) => setForm((f) => ({ ...f, registration_url: t }))}
                        placeholder="https://forms.google.com/... or event signup link"
                        placeholderTextColor={colors.inputPlaceholder}
                        autoCapitalize="none"
                      />
                    </View>
                  )}

                  <View style={styles.formGroup}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>REGISTRATION DEADLINE</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                      value={form.registration_deadline}
                      onChangeText={(t) => setForm((f) => ({ ...f, registration_deadline: t }))}
                      placeholder="e.g. 2026-10-25 11:59 PM"
                      placeholderTextColor={colors.inputPlaceholder}
                    />
                  </View>
                </>
              )}

              {/* Certificate Available Toggle */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>PARTICIPATION CERTIFICATE</Text>
                <View style={styles.toggleRow}>
                  <TouchableOpacity
                    style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.certificate_available && styles.toggleBtnActiveCert]}
                    onPress={() => setForm((f) => ({ ...f, certificate_available: true }))}
                  >
                    <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, form.certificate_available && { color: '#0055FF', fontFamily: FONT_FAMILY.bodyBold }]}>
                      📜 Official Certificate Provided
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, !form.certificate_available && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                    onPress={() => setForm((f) => ({ ...f, certificate_available: false }))}
                  >
                    <Text style={[styles.toggleBtnText, { color: colors.textSecondary }, !form.certificate_available && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                      No Certificate
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Eligibility */}
              <View style={styles.formGroup}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>ELIGIBILITY CRITERIA</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.eligibility}
                  onChangeText={(t) => setForm((f) => ({ ...f, eligibility: t }))}
                  placeholder="e.g. All Branches / Diploma 2nd & 3rd Year"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>
            </View>

            {/* PUBLISH ACTION BUTTON */}
            <View style={styles.actionRow}>
              {form.id ? (
                <TouchableOpacity
                  style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={handleCancelEdit}
                  disabled={syncing}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: colors.primary }, form.id ? { flex: 2 } : { flex: 1 }]}
                onPress={handleSave}
                disabled={syncing}
                activeOpacity={0.85}
              >
                {syncing ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.primaryButtonText}>
                      {form.id ? 'Save & Update Event' : 'Publish Campus Event'}
                    </Text>
                    <Feather name={form.id ? 'check-circle' : 'arrow-right'} size={18} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      )}

      {/* TAB 2: PUBLISHED CAMPUS EVENTS LIST */}
      {activeTab === 'list' && (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id.toString()}
          refreshing={loading}
          onRefresh={loadItems}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.listHeaderRow}>
              <Text style={[styles.listSectionTitle, { color: colors.textPrimary }]}>Active Events on Campus Feed</Text>
              <Text style={[styles.listCountBadge, { color: colors.primary, backgroundColor: colors.blueTint }]}>{items.length} Events</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="calendar-blank-outline" size={56} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Published Events Yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Create workshops, technical fests, and cultural events to engage your campus students.
              </Text>
              <TouchableOpacity
                style={[styles.emptyActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => setActiveTab('create')}
              >
                <Text style={styles.emptyActionBtnText}>Create First Event</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item, index }) => (
            <Animated.View entering={FadeInRight.delay(Math.min(index, 8) * 40)} style={[styles.itemCardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.itemCard}>
                <View style={styles.itemMain}>
                  {/* Category & Price Badge Row */}
                  <View style={styles.itemBadgeRow}>
                    <View style={[styles.categoryBadge, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                      <Text style={[styles.categoryBadgeText, { color: colors.primary }]}>{item.category || 'Workshop'}</Text>
                    </View>
                    <View style={[styles.priceBadge, Number(item.price) > 0 ? { backgroundColor: colors.orangeTint } : styles.priceBadgeFree]}>
                      <Text style={[styles.priceBadgeText, Number(item.price) > 0 ? { color: colors.orangeDark } : { color: '#0055FF' }]}>
                        {item.price && Number(item.price) > 0 ? `₹${item.price}` : 'FREE ENTRY'}
                      </Text>
                    </View>
                  </View>

                  {/* Title & Description */}
                  <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  {item.description ? (
                    <Text style={[styles.itemDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}

                  {/* Date, Time & Venue Row */}
                  <View style={styles.metaRow}>
                    <Feather name="calendar" size={13} color={colors.primary} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                      {item.event_date || item.date}
                      {(item.event_time || item.time) ? ` • ${item.event_time || item.time}` : ''}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Feather name="map-pin" size={13} color={colors.textMuted} />
                    <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {item.venue || item.location || 'Campus Auditorium'}
                    </Text>
                  </View>
                  
                  {/* Feature Tags Row */}
                  <View style={styles.tagsRow}>
                    {item.certificate_available && (
                      <View style={styles.certPill}>
                        <Text style={styles.certPillText}>📜 CERTIFICATE</Text>
                      </View>
                    )}
                    {item.registration_required ? (
                      <View style={[styles.regPill, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                        <Text style={[styles.regPillText, { color: colors.primary }]}>
                          {item.registration_method === 'external' || item.registration_url ? '🔗 EXT REGISTRATION' : '⚡ IN-APP REGISTER'}
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.regPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.regPillText, { color: colors.textMuted }]}>WALK-IN ENTRY</Text>
                      </View>
                    )}
                    {item.capacity ? (
                      <View style={[styles.eligPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.eligPillText, { color: colors.textSecondary }]}>Max {item.capacity} Seats</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Action Buttons Column */}
                <View style={styles.itemActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                    onPress={() => router.push(`/admin/scanner?eventId=${item.id}` as any)}
                  >
                    <MaterialCommunityIcons name="qrcode-scan" size={18} color={colors.primary} />
                  </TouchableOpacity>

                  {(isSuperAdmin || !item.college_id || item.college_id === effectiveCollegeId) ? (
                    <>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
                        onPress={() => setFromRow(item)}
                      >
                        <Feather name="edit-3" size={16} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.dangerTint, borderColor: colors.border }]}
                        onPress={() => handleDelete(item)}
                      >
                        <Feather name="trash-2" size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <View style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <Feather name="lock" size={14} color={colors.textMuted} />
                    </View>
                  )}
                </View>
              </View>
            </Animated.View>
          )}
        />
      )}

      {/* Calendar Picker Modal */}
      <Modal visible={showCalendar} transparent animationType="fade" onRequestClose={() => setShowCalendar(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowCalendar(false)}>
          <Animated.View entering={FadeInDown.springify()} style={[styles.calendarModal, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={handlePrevMonth} style={[styles.calNavBtn, { backgroundColor: colors.surface }]}>
                <Feather name="chevron-left" size={18} color={colors.textPrimary} />
              </TouchableOpacity>
              <Text style={[styles.calendarMonthTitle, { color: colors.textPrimary }]}>
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
              </Text>
              <TouchableOpacity onPress={handleNextMonth} style={[styles.calNavBtn, { backgroundColor: colors.surface }]}>
                <Feather name="chevron-right" size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekdaysRow}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day, idx) => (
                <Text key={idx} style={[styles.weekdayLabel, { color: colors.textMuted }]}>{day}</Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {getDaysInMonth(calendarMonth).map((day, idx) => {
                if (day === null) {
                  return <View key={`empty-${idx}`} style={styles.emptyDayCell} />;
                }
                
                const isSelected = form.date === formatSelectedDate(day);
                
                return (
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[styles.dayCell, { backgroundColor: colors.surface }, isSelected && { backgroundColor: colors.primary }]}
                    onPress={() => {
                      setForm((f) => ({ ...f, date: formatSelectedDate(day) }));
                      setShowCalendar(false);
                    }}
                  >
                    <Text style={[styles.dayText, { color: colors.textPrimary }, isSelected && styles.selectedDayText]}>{day}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: FONT_FAMILY.heading,
    letterSpacing: 0.2,
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerSubtitle: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.8,
  },
  hubIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  segmentBtnText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  segmentBtnTextActive: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  editNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
  },
  editNoticeText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  cancelEditBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cancelEditBtnText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  sectionCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  sectionStepBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionStepText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.heading,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.subheading,
    letterSpacing: 0.6,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    marginTop: 2,
  },
  formGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.8,
    marginBottom: 6,
    textAlign: 'left',
  },
  input: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.body,
    borderWidth: 1,
  },
  multilineInput: {
    height: 85,
    textAlignVertical: 'top',
    paddingTop: 12,
    borderRadius: 18,
  },
  twoColumnGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  columnItem: {
    flex: 1,
  },
  chipScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  dateSelectorInput: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  dateSelectorText: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  imagePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    padding: 8,
    borderRadius: 12,
  },
  imagePreviewThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
  },
  imagePreviewText: {
    color: '#0055FF',
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  pricingHintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  pricingHintText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnActiveCert: {
    backgroundColor: 'rgba(0, 85, 255, 0.15)',
    borderColor: '#0055FF',
  },
  toggleBtnText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    marginBottom: 40,
  },
  secondaryBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 13,
  },
  primaryButton: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 14,
    letterSpacing: 0.5,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    marginTop: 4,
  },
  listSectionTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.subheading,
    letterSpacing: 0.3,
  },
  listCountBadge: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.subheading,
    marginTop: 14,
  },
  emptySubtitle: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyActionBtn: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 25,
  },
  emptyActionBtnText: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 12.5,
  },
  itemCardContainer: {
    marginBottom: 12,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  itemCard: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  itemMain: {
    flex: 1,
  },
  itemBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  categoryBadgeText: {
    fontSize: 9.5,
    fontFamily: FONT_FAMILY.bodyBold,
    textTransform: 'uppercase',
  },
  priceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  priceBadgeFree: {
    backgroundColor: 'rgba(0, 85, 255, 0.15)',
  },
  priceBadgeText: {
    fontSize: 9.5,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  itemTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.subheading,
    textAlign: 'left',
  },
  itemDesc: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 16,
    marginTop: 3,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  certPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 85, 255, 0.3)',
  },
  certPillText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  regPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  regPillText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  eligPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  eligPillText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  itemActions: {
    flexDirection: 'column',
    gap: 8,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  calendarModal: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarMonthTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY.subheading,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    textTransform: 'uppercase',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  emptyDayCell: {
    width: '12.6%',
    aspectRatio: 1,
    maxHeight: 40,
  },
  dayCell: {
    width: '12.6%',
    aspectRatio: 1,
    maxHeight: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  selectedDayText: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
