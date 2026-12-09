import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Switch, ActivityIndicator, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { adminCreateEvent } from '@/services/supabaseService';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import * as ImagePicker from 'expo-image-picker';
import { uploadImageToSupabaseStorage } from '@/services/uploadService';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function CreateEventScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const isEdit = !!id;
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      const dateStr = selectedDate.toISOString().split('T')[0];
      setForm({...form, date: dateStr});
    }
  };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(Platform.OS === 'ios');
    if (selectedTime) {
      let hours = selectedTime.getHours();
      let minutes = selectedTime.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      const minutesStr = minutes < 10 ? '0'+minutes : minutes;
      const strTime = hours + ':' + minutesStr + ' ' + ampm;
      setForm({...form, time: strTime});
    }
  };

  const [form, setForm] = useState({
    title: '',
    description: '',
    venue: '',
    date: '',
    time: '',
    banner_url: '',
    organizer_name: '',
    registration_url: '',
    registration_deadline: '',
    eligibility: '',
    event_source: 'feedx', // 'feedx' or 'external'
    max_participants: '',
    event_type: 'Offline',
    registration_required: true,
    certificate_available: false,
    attendance_required: true,
    registration_fee: 'Free',
    status: 'Published'
  });

  useEffect(() => {
    if (id) {
      const loadEvent = async () => {
        setLoading(true);
        try {
          const { data, error } = await supabase.from('events').select('*').eq('id', id).single();
          if (error) throw error;
          if (data) {
            setForm({
              title: data.title || '',
              description: data.description || '',
              venue: data.venue || '',
              date: data.date || data.event_date || '',
              time: data.time || '',
              banner_url: data.banner_url || data.image_url || '',
              organizer_name: data.organizer_name || data.organizer || '',
              registration_url: data.registration_url || '',
              registration_deadline: data.registration_deadline || '',
              eligibility: data.eligibility || '',
              event_source: data.event_source || (data.registration_url ? 'external' : 'feedx'),
              max_participants: data.max_participants ? String(data.max_participants) : '',
              event_type: data.location || 'Offline',
              registration_required: !!data.registration_required,
              certificate_available: !!data.certificate_available,
              attendance_required: !!data.attendance_required,
              registration_fee: data.price ? String(data.price) : 'Free',
              status: data.status || 'Published'
            });
          }
        } catch (e: any) {
          FeedxAlert.alert('Error Loading Event', e.message);
        } finally {
          setLoading(false);
        }
      };
      loadEvent();
    }
  }, [id]);

  const [uploadingImage, setUploadingImage] = useState(false);

  const handlePickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        setUploadingImage(true);
        const publicUrl = await uploadImageToSupabaseStorage(
          res.assets[0].uri,
          user?.id || 'admin',
          'events'
        );
        if (publicUrl) {
          setForm(prev => ({ ...prev, banner_url: publicUrl }));
        }
      }
    } catch (err: any) {
      FeedxAlert.alert('Upload Failed', err?.message || 'Could not upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreate = async () => {
    if (!form.title.trim() || !form.date.trim() || !form.venue.trim()) {
      return FeedxAlert.alert('Validation Error', 'Title, Date, and Venue are required.');
    }

    if (form.registration_url.trim()) {
      const trimmedUrl = form.registration_url.trim();
      if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
        return FeedxAlert.alert('Validation Error', 'Registration URL must begin with http:// or https://');
      }
    }

    if (form.event_source === 'external' && !form.registration_url.trim()) {
      return FeedxAlert.alert('Validation Error', 'External opportunity requires a valid registration URL.');
    }

    setLoading(true);
    try {
      const payload: any = {
        title: form.title.trim(),
        description: form.description.trim(),
        date: form.date,
        event_date: form.date,
        time: form.time,
        location: form.event_type,
        venue: form.venue.trim(),
        banner_url: form.banner_url.trim(),
        image_url: form.banner_url.trim(),
        organizer_name: form.organizer_name.trim() || (form.event_source === 'external' ? 'External Partner' : 'FEEDX'),
        organizer: form.organizer_name.trim() || (form.event_source === 'external' ? 'External Partner' : 'FEEDX'),
        registration_url: form.registration_url.trim() || null,
        registration_deadline: form.registration_deadline.trim() || null,
        eligibility: form.eligibility.trim() || null,
        event_source: form.event_source,
        max_participants: form.max_participants ? parseInt(form.max_participants) : null,
        registration_required: form.registration_required,
        attendance_required: form.attendance_required,
        certificate_available: form.certificate_available,
        price: form.registration_fee === 'Free' || isNaN(Number(form.registration_fee)) ? 0 : parseFloat(form.registration_fee),
        status: form.status,
      };

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Database operation timed out after 15 seconds. Please try again.")), 15000));

      if (isEdit) {
        const updatePromise = supabase.from('events').update(payload).eq('id', id);
        const { error } = await Promise.race([updatePromise, timeoutPromise]) as any;
        if (error) throw error;
        setLoading(false);
        if (Platform.OS === 'web') {
          alert('Event updated successfully!');
          safeBack('/super-admin/events');
        } else {
          FeedxAlert.alert('Success', 'Event updated successfully!', [{ text: 'OK', onPress: () => safeBack('/super-admin/events') }]);
        }
      } else {
        const insertPromise = supabase.from('events').insert({
          ...payload,
          college_id: user?.role === 'inst_admin' ? user?.college_id : null,
          created_by: user?.id,
          created_by_role: user?.role || 'admin'
        });
        const { error } = await Promise.race([insertPromise, timeoutPromise]) as any;
        if (error) throw error;
        setLoading(false);
        if (Platform.OS === 'web') {
          alert('Event created successfully!');
          safeBack('/super-admin/events');
        } else {
          FeedxAlert.alert('Success', 'Event created successfully!', [{ text: 'OK', onPress: () => safeBack('/super-admin/events') }]);
        }
      }
    } catch (err: any) {
      console.error('Error in handleCreate:', err);
      setLoading(false);
      const errMsg = err?.message || (typeof err === 'string' ? err : JSON.stringify(err));
      if (Platform.OS === 'web') {
        alert('Error: ' + errMsg);
      } else {
        FeedxAlert.alert('Error', errMsg);
      }
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity onPress={() => safeBack('/super-admin/events')} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{isEdit ? 'Edit Event' : 'Create Event'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 48, 100) },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <InputRow label="Event Title *" value={form.title} onChangeText={(t: string) => setForm({...form, title: t})} placeholder="Tech Symposium 2026" colors={colors} />
        <InputRow label="Description" value={form.description} onChangeText={(t: string) => setForm({...form, description: t})} placeholder="About the event..." multiline colors={colors} />
        
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            {Platform.OS === 'web' ? (
              <InputRow label="Date (YYYY-MM-DD) *" value={form.date} onChangeText={(t: string) => setForm({...form, date: t})} placeholder="2026-10-15" colors={colors} />
            ) : (
              <>
                <TouchableOpacity onPress={() => setShowDatePicker(true)} activeOpacity={0.8}>
                  <View pointerEvents="none">
                    <InputRow label="Date *" value={form.date} placeholder="YYYY-MM-DD" colors={colors} />
                  </View>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={form.date ? new Date(form.date) : new Date()}
                    mode="date"
                    display="default"
                    onChange={handleDateChange}
                  />
                )}
              </>
            )}
          </View>
          <View style={{ flex: 1 }}>
            {Platform.OS === 'web' ? (
              <InputRow label="Time" value={form.time} onChangeText={(t: string) => setForm({...form, time: t})} placeholder="10:00 AM" colors={colors} />
            ) : (
              <>
                <TouchableOpacity onPress={() => setShowTimePicker(true)} activeOpacity={0.8}>
                  <View pointerEvents="none">
                    <InputRow label="Time" value={form.time} placeholder="10:00 AM" colors={colors} />
                  </View>
                </TouchableOpacity>
                {showTimePicker && (
                  <DateTimePicker
                    value={new Date()}
                    mode="time"
                    display="default"
                    onChange={handleTimeChange}
                  />
                )}
              </>
            )}
          </View>
        </View>

        {/* Event Category / Source Toggle */}
        <View style={{ marginBottom: 20 }}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Event Category & Source</Text>
          <View style={styles.toggleGroup}>
            {[
              { id: 'feedx', label: 'FEEDX Organised' },
              { id: 'external', label: 'External Opportunity' }
            ].map(source => (
              <TouchableOpacity 
                key={source.id} 
                style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.event_source === source.id && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                onPress={() => setForm({...form, event_source: source.id})}
              >
                <Text style={[styles.toggleText, { color: colors.textSecondary }, form.event_source === source.id && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>{source.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <InputRow 
          label="Organizer Name" 
          value={form.organizer_name} 
          onChangeText={(t: string) => setForm({...form, organizer_name: t})} 
          placeholder="FEEDX / Google Developer Groups / State Technical Board"
          colors={colors}
        />

        <View style={{ marginBottom: 16 }}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Event Poster Image</Text>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 8 }}>
            <TouchableOpacity 
              style={[styles.toggleBtn, { flex: 1, backgroundColor: colors.blueTint, borderColor: colors.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 12 }]}
              onPress={handlePickImage}
              disabled={uploadingImage}
            >
              {uploadingImage ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="image" size={16} color={colors.primary} />
              )}
              <Text style={[styles.toggleText, { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                {uploadingImage ? 'Uploading Image...' : form.banner_url ? 'Change Image from Device' : 'Upload Poster from Device'}
              </Text>
            </TouchableOpacity>
          </View>

          <InputRow 
            label="Or Enter Image / Poster URL" 
            value={form.banner_url} 
            onChangeText={(t: string) => setForm({...form, banner_url: t})} 
            placeholder="https://... or leave empty for default FEEDX logo"
            colors={colors}
          />

          <Text style={{ color: colors.textMuted, fontSize: 11, fontFamily: FONT_FAMILY.body, marginTop: 2 }}>
            💡 If no image is uploaded, the official FEEDX event brand image will be automatically used.
          </Text>
        </View>

        <InputRow 
          label="Event Registration URL (External Portal)" 
          value={form.registration_url} 
          onChangeText={(t: string) => setForm({...form, registration_url: t})} 
          placeholder="https://forms.gle/... or https://unstop.com/..."
          colors={colors}
        />

        <InputRow 
          label="Registration Deadline" 
          value={form.registration_deadline} 
          onChangeText={(t: string) => setForm({...form, registration_deadline: t})} 
          placeholder="e.g. 2026-10-31 11:59 PM"
          colors={colors}
        />

        <InputRow 
          label="Eligibility Criteria" 
          value={form.eligibility} 
          onChangeText={(t: string) => setForm({...form, eligibility: t})} 
          placeholder="Open to 2nd & 3rd year diploma students, all engineering branches" 
          multiline
          colors={colors}
        />

        <InputRow label="Venue / Location *" value={form.venue} onChangeText={(t: string) => setForm({...form, venue: t})} placeholder="Main Auditorium or Google Meet" colors={colors} />
        
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <InputRow label="Max Participants" value={form.max_participants} onChangeText={(t: string) => setForm({...form, max_participants: t})} placeholder="Leave blank for ∞" keyboardType="numeric" colors={colors} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.textMuted }]}>Event Type</Text>
            <View style={styles.toggleGroup}>
              {['Offline', 'Online'].map(type => (
                <TouchableOpacity 
                  key={type} 
                  style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.event_type === type && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                  onPress={() => setForm({...form, event_type: type})}
                >
                  <Text style={[styles.toggleText, { color: colors.textSecondary }, form.event_type === type && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Registration & Policies</Text>

        <SwitchRow label="Registration Required" value={form.registration_required} onValueChange={(v: boolean) => setForm({...form, registration_required: v})} colors={colors} />
        <SwitchRow label="Attendance Marking Required" value={form.attendance_required} onValueChange={(v: boolean) => setForm({...form, attendance_required: v})} colors={colors} />
        <SwitchRow label="Issue E-Certificates" value={form.certificate_available} onValueChange={(v: boolean) => setForm({...form, certificate_available: v})} colors={colors} />
        
        <Text style={[styles.label, { color: colors.textMuted }]}>Publish Status</Text>
        <View style={styles.toggleGroup}>
          {['Draft', 'Published'].map(st => (
            <TouchableOpacity 
              key={st} 
              style={[styles.toggleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, form.status === st && { backgroundColor: st === 'Published' ? '#0055FF' : colors.orange, borderColor: 'transparent' }]}
              onPress={() => setForm({...form, status: st})}
            >
              <Text style={[styles.toggleText, { color: colors.textSecondary }, form.status === st && { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold }]}>{st}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={handleCreate} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>{isEdit ? 'Save Changes' : 'Create Event'}</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const InputRow = ({ label, value, onChangeText, placeholder, keyboardType = 'default', multiline = false, colors }: any) => (
  <View style={styles.inputGroup}>
    <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
    <TextInput
      style={[
        styles.input,
        { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary },
        multiline && { height: 100, paddingTop: 14, borderRadius: 18 },
      ]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.inputPlaceholder}
      keyboardType={keyboardType}
      multiline={multiline}
    />
  </View>
);

const SwitchRow = ({ label, value, onValueChange, colors }: any) => (
  <View style={[styles.switchRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Text style={[styles.switchLabel, { color: colors.textPrimary }]}>{label}</Text>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: colors.borderStrong, true: '#0055FF' }}
      thumbColor="#FFF"
    />
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  
  scrollContent: { padding: 20, paddingBottom: 100 },
  inputGroup: { marginBottom: 18 },
  label: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 },
  input: { height: 50, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body },
  
  toggleGroup: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  toggleBtn: { flex: 1, height: 46, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  
  sectionDivider: { height: 1, marginVertical: 10 },
  sectionTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 18 },
  
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, padding: 16, borderRadius: 18, borderWidth: 1 },
  switchLabel: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  
  submitBtn: { height: 52, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  submitText: { color: '#FFF', fontSize: 15, fontFamily: FONT_FAMILY.bodyBold }
});
