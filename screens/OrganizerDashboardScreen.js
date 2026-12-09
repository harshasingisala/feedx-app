import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, FlatList, Share, Modal } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, FONT_FAMILY } from '@/constants/theme';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import GlassCard from '@/components/ui/GlassCard';
import { getEventById, getEventRegistrations, checkInStudent, closeEventRegistration, verifyEventRegistrationQR } from '@/services/supabaseService';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function OrganizerDashboardScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [event, setEvent] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scanCode, setScanCode] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const userRole = String(user?.role || '').trim().toLowerCase();
      const isOrganizer = ['admin', 'super_admin', 'college_admin', 'campus_admin', 'inst_admin', 'faculty'].includes(userRole);
      if (!isOrganizer || user?.is_active === false) {
        FeedxAlert.alert('Permission Denied', 'Administrative or organizer privileges are required.');
        safeBack('/(tabs)');
        return;
      }

      let targetEventId = Array.isArray(id) ? id[0] : id;
      if (!targetEventId) {
        let fallbackQuery = supabase.from('events').select('id').order('created_at', { ascending: false }).limit(1);
        if (userRole !== 'super_admin' && user?.college_id) {
          fallbackQuery = fallbackQuery.eq('college_id', user.college_id);
        }
        const { data: fallbackEvents } = await fallbackQuery;
        targetEventId = fallbackEvents?.[0]?.id;
      }

      if (!targetEventId) {
        setEvent(null);
        setRegistrations([]);
        return;
      }

      const eventData = await getEventById(targetEventId);
      if (userRole !== 'super_admin' && (!user?.college_id || (eventData?.college_id && eventData.college_id !== user.college_id))) {
        FeedxAlert.alert('Permission Denied', 'You can only manage organizer desks for events hosted by your own college.');
        safeBack('/(tabs)');
        return;
      }
      setEvent(eventData);
      const regs = await getEventRegistrations(targetEventId);
      setRegistrations(regs);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [id, user?.id, user?.role]);

  const handleCheckIn = async (regId) => {
    try {
      await checkInStudent(regId);
      FeedxAlert.alert('Checked In', 'Student has been checked in successfully.');
      loadData();
    } catch (e) {
      FeedxAlert.alert('Error', e.message || 'Unable to check in student.');
    }
  };

  const handleCloseRegistration = async () => {
    FeedxAlert.alert('Close Registration', 'Are you sure you want to close registrations for this event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close',
        style: 'destructive',
        onPress: async () => {
          try {
            await closeEventRegistration(id);
            FeedxAlert.alert('Success', 'Registrations are now closed.');
            loadData();
          } catch (e) {
            FeedxAlert.alert('Error', e.message);
          }
        },
      },
    ]);
  };

  const handleExportCSV = async () => {
    if (registrations.length === 0) {
      FeedxAlert.alert('Empty List', 'No students registered yet.');
      return;
    }
    const headers = 'Name,Email,Roll Number,Branch,Status\n';
    const rows = registrations
      .map((r) => {
        const name = r.users?.full_name || r.student_name || 'N/A';
        const email = r.users?.email || 'N/A';
        const roll = r.students?.roll_number || r.feedx_id || 'N/A';
        const branch = r.students?.branch || r.branch || 'N/A';
        const status = r.checked_in || r.attendance_status === 'Checked In' ? 'Checked In' : 'Registered';
        return `"${name}","${email}","${roll}","${branch}","${status}"`;
      })
      .join('\n');
    const csvContent = headers + rows;

    try {
      await Share.share({
        message: csvContent,
        title: `${event?.title || 'Event'} Registration List.csv`,
      });
    } catch (e) {
      FeedxAlert.alert('Export Failed', e.message);
    }
  };

  const handleScanSimulate = async () => {
    if (!scanCode.trim()) {
      FeedxAlert.alert('Required', 'Please enter a ticket QR code or FEEDX ID.');
      return;
    }
    try {
      const res = await verifyEventRegistrationQR(scanCode.trim(), user);
      if (res.status === 'ALREADY_CHECKED_IN') {
        FeedxAlert.alert('Already Checked In', res.message);
      } else {
        FeedxAlert.alert('✅ Verified & Checked In', `${res.student?.full_name || 'Student'} checked in successfully!`);
      }
      setScannerVisible(false);
      setScanCode('');
      loadData();
    } catch (err) {
      FeedxAlert.alert('Invalid QR Code', err.message || 'Ticket QR verification failed.');
    }
  };

  const handleGenerateCertificates = async () => {
    if (checkedInCount === 0) {
      FeedxAlert.alert('No Checked-In Students', 'At least one student must be checked in before issuing certificates.');
      return;
    }
    FeedxAlert.alert(
      'Generate Certificates',
      `Issue digital completion certificates to ${checkedInCount} checked-in student(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('event_registrations')
                .update({ certificate_status: 'Issued' })
                .eq('event_id', id)
                .eq('checked_in', true);
              if (error) throw error;
              FeedxAlert.alert('Certificates Issued', 'Completion certificates have been marked as Issued.');
              loadData();
            } catch (err) {
              FeedxAlert.alert('Certificate Error', err.message || 'Unable to update certificate records.');
            }
          },
        },
      ]
    );
  };

  const handleUploadPhotos = () => {
    FeedxAlert.alert(
      'Event Gallery',
      'Upload event photos via the Community Manager tab to showcase snapshots in the student feed.'
    );
  };

  const filteredRegistrations = registrations.filter((r) => {
    const term = search.toLowerCase();
    return (
      (r.users?.full_name || '').toLowerCase().includes(term) ||
      (r.students?.roll_number || '').toLowerCase().includes(term) ||
      (r.students?.branch || '').toLowerCase().includes(term)
    );
  });

  const checkedInCount = registrations.filter((r) => r.checked_in).length;
  const remainingSeats = event ? Math.max(0, (event.capacity || 100) - registrations.length) : 0;

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading event details...</Text>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[styles.centerContainer, { padding: 24, backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { marginBottom: 16, color: colors.textSecondary }]}>Event details not found.</Text>
        <TouchableOpacity style={[styles.confirmModalBtn, { backgroundColor: colors.primary }]} onPress={() => safeBack('/(tabs)')}>
          <Text style={styles.confirmModalText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.topNav,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding, borderBottomColor: colors.border },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)')}>
          <Feather name="chevron-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Organizer Deck</Text>
        <TouchableOpacity style={[styles.refreshBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={loadData}>
          <Feather name="refresh-cw" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 40, 60) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <Animated.View entering={FadeInDown.duration(400).springify()} style={styles.heroSection}>
          <Text style={[styles.eventTitle, { color: colors.textPrimary }]}>{event.title}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.badge, { backgroundColor: colors.blueTint }]}>
              <Text style={[styles.badgeText, { color: colors.primary }]}>{event.type || 'WORKSHOP'}</Text>
            </View>
            <Text style={[styles.eventDate, { color: colors.textSecondary }]}>{event.date}</Text>
          </View>
        </Animated.View>

        {/* Analytics Section */}
        <Animated.View entering={FadeInUp.delay(100).duration(450)} style={styles.analyticsSection}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Real-Time Analytics</Text>
          <View style={styles.statsGrid}>
            <GlassCard style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="users" size={20} color={colors.primary} />
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{registrations.length}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Registered</Text>
            </GlassCard>
            <GlassCard style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="check-circle" size={20} color="#0055FF" />
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{checkedInCount}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Checked-in</Text>
            </GlassCard>
            <GlassCard style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="award" size={20} color={colors.primary} />
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{checkedInCount}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Certs Issued</Text>
            </GlassCard>
            <GlassCard style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="pie-chart" size={20} color={colors.orangeDark} />
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{remainingSeats}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Seats Left</Text>
            </GlassCard>
          </View>
        </Animated.View>

        {/* Admin Quick Actions */}
        <Animated.View entering={FadeInUp.delay(160).duration(450)} style={styles.actionSection}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Management Controls</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity style={[styles.actionButton, { backgroundColor: colors.primary }]} onPress={() => setScannerVisible(true)}>
              <MaterialCommunityIcons name="qrcode" size={18} color="#FFF" />
              <Text style={styles.actionBtnText}>QR Check-in</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#0055FF' }]} onPress={handleExportCSV}>
              <Feather name="file-text" size={18} color="#FFF" />
              <Text style={styles.actionBtnText}>Export Excel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionButton, { backgroundColor: colors.primary }]} onPress={handleGenerateCertificates}>
              <Feather name="award" size={18} color="#FFF" />
              <Text style={styles.actionBtnText}>Issue Certs</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionButton, { backgroundColor: colors.orange }]} onPress={handleUploadPhotos}>
              <Feather name="image" size={18} color="#FFF" />
              <Text style={styles.actionBtnText}>Upload Photos</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.closeRegBtn,
              { backgroundColor: colors.dangerTint, borderColor: colors.danger },
              event.registration_closed && { borderColor: colors.border, backgroundColor: 'transparent' },
            ]}
            disabled={event.registration_closed}
            onPress={handleCloseRegistration}
          >
            <Feather name="x-circle" size={16} color={event.registration_closed ? colors.textMuted : colors.danger} />
            <Text style={[styles.closeRegText, { color: colors.danger }, event.registration_closed && { color: colors.textMuted }]}>
              {event.registration_closed ? 'Registration Closed' : 'Close Registrations'}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Registrations List */}
        <Animated.View entering={FadeInUp.delay(220).duration(450)} style={styles.listSection}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Search & Registrations</Text>
          <View style={[styles.searchBar, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Feather name="search" size={18} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search student, roll number, or branch..."
              placeholderTextColor={colors.inputPlaceholder}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <FlatList
            data={filteredRegistrations}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <GlassCard style={[styles.studentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.studentInfo}>
                  <Text style={[styles.studentName, { color: colors.textPrimary }]}>{item.users?.full_name || 'N/A'}</Text>
                  <Text style={[styles.studentMeta, { color: colors.textSecondary }]}>
                    {item.students?.roll_number || 'N/A'} • {item.students?.branch || 'N/A'}
                  </Text>
                </View>
                {item.checked_in ? (
                  <View style={styles.checkedInBadge}>
                    <Feather name="check" size={14} color="#0055FF" />
                    <Text style={styles.checkedInText}>Here</Text>
                  </View>
                ) : (
                  <TouchableOpacity style={[styles.checkInBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]} onPress={() => handleCheckIn(item.id)}>
                    <Text style={[styles.checkInBtnText, { color: colors.primary }]}>Check In</Text>
                  </TouchableOpacity>
                )}
              </GlassCard>
            )}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>No matching registrations found.</Text>
            }
          />
        </Animated.View>
      </ScrollView>

      {/* QR Ticket Scan Simulator Modal */}
      <Modal visible={scannerVisible} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Scan Ticket QR Code</Text>
            <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>Scan student QR Ticket or enter their code manually for verification:</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
              placeholder="Enter QR Token..."
              placeholderTextColor={colors.inputPlaceholder}
              value={scanCode}
              onChangeText={setScanCode}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setScannerVisible(false)}>
                <Text style={[styles.cancelModalText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.confirmModalBtn, { backgroundColor: colors.primary }]} onPress={handleScanSimulate}>
                <Text style={styles.confirmModalText}>Check-in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 16, fontFamily: FONT_FAMILY.bodyMedium },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontFamily: FONT_FAMILY.heading, flex: 1, textAlign: 'center' },
  refreshBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 60 },
  heroSection: { marginTop: 24, marginBottom: 24, gap: 8 },
  eventTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading, lineHeight: 28 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  eventDate: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium },
  sectionHeading: { fontSize: 15, fontFamily: FONT_FAMILY.subheading, marginBottom: 12, letterSpacing: 0.3 },
  analyticsSection: { marginBottom: 24 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: { flex: 1, minWidth: '45%', padding: 14, alignItems: 'center', gap: 4, borderRadius: 20 },
  statVal: { fontSize: 20, fontFamily: FONT_FAMILY.heading },
  statLbl: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  actionSection: { marginBottom: 24 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionButton: { flex: 1, minWidth: '45%', height: 46, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionBtnText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyBold, color: '#FFF' },
  closeRegBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, borderWidth: 1, height: 44, borderRadius: 25 },
  closeRegText: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  listSection: { gap: 10 },
  searchBar: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, paddingHorizontal: 14, height: 46, borderWidth: 1, gap: 8, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 13, fontFamily: FONT_FAMILY.body },
  studentCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, marginBottom: 10, borderRadius: 18 },
  studentInfo: { gap: 4, flex: 1 },
  studentName: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  studentMeta: { fontSize: 11, fontFamily: FONT_FAMILY.body },
  checkedInBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0, 85, 255, 0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  checkedInText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF' },
  checkInBtn: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  checkInBtnText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold },
  emptyText: { fontSize: 13, fontFamily: FONT_FAMILY.body, textAlign: 'center', marginTop: 10 },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalContent: { width: '85%', borderRadius: 22, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading, marginBottom: 8 },
  modalDesc: { fontSize: 13, fontFamily: FONT_FAMILY.body, lineHeight: 18, marginBottom: 14 },
  modalInput: { height: 46, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1, marginBottom: 16 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelModalBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  cancelModalText: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  confirmModalBtn: { borderRadius: 25, paddingVertical: 10, paddingHorizontal: 18 },
  confirmModalText: { fontSize: 14, fontFamily: FONT_FAMILY.bodyBold, color: '#FFF' },
});
