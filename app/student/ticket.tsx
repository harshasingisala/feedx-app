import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { getUserEventRegistration, getEventById } from '@/services/supabaseService';
import { issueSignedQrToken } from '@/services/idService';
import { useUser } from '@/context/UserContext';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function TicketScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams();
  const { user } = useUser();
  const { safeTop, horizontalPadding, isTabletOrLarger } = useResponsive();
  const [event, setEvent] = useState<any>(null);
  const [registration, setRegistration] = useState<any>(null);
  const [signedTicketToken, setSignedTicketToken] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const userId = user?.id;

  const loadTicket = React.useCallback(async (showSpinner = false) => {
    const cleanEventId = Array.isArray(eventId) ? eventId[0] : eventId;
    if (!cleanEventId || !userId) {
      setLoading(false);
      return;
    }
    try {
      if (showSpinner) setLoading(true);
      const ev = await getEventById(cleanEventId);
      const reg = await getUserEventRegistration(cleanEventId, userId);
      
      if (!reg) {
        FeedxAlert.alert('Not Found', 'You are not registered for this event.');
        safeBack('/(tabs)/events');
        return;
      }
      
      setEvent(ev);
      setRegistration(reg);
      try {
        const signed = await issueSignedQrToken('event_ticket', cleanEventId, 300);
        if (signed?.token) setSignedTicketToken(signed.token);
      } catch (_) {}
    } catch (err) {
      if (__DEV__) console.error(err);
      FeedxAlert.alert('Error', 'Failed to load ticket.');
    } finally {
      setLoading(false);
    }
  }, [eventId, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTicket(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadTicket]);

  if (loading) {
    const verifiedAt = registration?.verified_at || registration?.updated_at;
  const verifiedTimeStr = verifiedAt ? new Date(verifiedAt).toLocaleTimeString() : 'Verified';

  return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0055FF" />
      </View>
    );
  }

  if (!registration) {
    const verifiedAt = registration?.verified_at || registration?.updated_at;
  const verifiedTimeStr = verifiedAt ? new Date(verifiedAt).toLocaleTimeString() : 'Verified';

  return (
      <View style={[styles.container, { paddingHorizontal: horizontalPadding, alignItems: 'center' }]}>
        <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 14 }}>Ticket not found.</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => safeBack('/(tabs)/events')}>
          <Text style={styles.refreshText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isVerified = registration?.verified || registration?.checked_in || registration?.attendance === 'Present' || registration?.attendance_status === 'present';
  const eventDateStr = event?.event_date || event?.date ? new Date(event?.event_date || event?.date).toDateString() : 'TBA';
  const qrCodeValue = signedTicketToken || registration?.qr_token || registration?.event_qr || '';

  const verifiedAt = registration?.verified_at || registration?.updated_at;
  const verifiedTimeStr = verifiedAt ? new Date(verifiedAt).toLocaleTimeString() : 'Verified';

  return (
    <View style={[styles.container, { justifyContent: 'flex-start' }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0B0F19' }]}  />
      
      <View style={[styles.header, { position: 'relative', paddingTop: safeTop, paddingHorizontal: horizontalPadding, paddingBottom: 12 }]}>
        <TouchableOpacity onPress={() => safeBack('/(tabs)/events')} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Entry Ticket</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
      <Animated.View
        entering={FadeInDown.duration(500)}
        style={[
          styles.ticketWrap,
          { paddingHorizontal: horizontalPadding, marginTop: 8 },
          isTabletOrLarger && { maxWidth: 540, width: '100%', alignSelf: 'center' },
        ]}
      >
        <BlurView intensity={30} tint="dark" style={styles.ticketCard}>
          <View style={styles.ticketHeader}>
            <Text style={styles.eventTitle}>{event?.title || 'Event Ticket'}</Text>
            <Text style={styles.eventVenue}>{eventDateStr} {event?.time ? `@ ${event?.time}` : ''} ({event?.venue || 'TBA'})</Text>
          </View>
          
          <View style={styles.divider}>
            <View style={[styles.cutout, { left: -16 }]} />
            <View style={styles.dashedLine} />
            <View style={[styles.cutout, { right: -16 }]} />
          </View>

          <View style={styles.qrContainer}>
            {isVerified ? (
              <View style={styles.verifiedBox}>
                <Feather name="check-circle" size={64} color="#0055FF" />
                <Text style={styles.verifiedText}>Checked In</Text>
                <Text style={styles.verifiedTime}>{verifiedTimeStr}</Text>
              </View>
            ) : (
              <View style={styles.qrWrapper}>
                <QRCode
                  value={qrCodeValue}
                  size={200}
                  color="#000"
                  backgroundColor="#FFF"
                  logoSize={40}
                />
              </View>
            )}
            
            <Text style={styles.regNumber}>{registration?.registration_number || 'REG-1234'}</Text>
            <Text style={styles.hint}>
              {isVerified ? 'You have successfully attended this event.' : 'Present this QR code at the entrance.'}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Registration</Text>
              <Text style={styles.statusValue}>{registration?.status || 'Confirmed'}</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Certificate</Text>
              <Text style={[styles.statusValue, { color: '#FF8000' }]}>{registration?.certificate_status || 'Pending'}</Text>
            </View>
          </View>
        </BlurView>
      </Animated.View>

      {!isVerified && (
        <TouchableOpacity style={styles.refreshBtn} onPress={() => void loadTicket()}>
          <Feather name="refresh-cw" size={16} color="#FFF" />
          <Text style={styles.refreshText}>Refresh Status</Text>
        </TouchableOpacity>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, zIndex: 10 },
  backBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#FFF' },
  
  ticketWrap: { paddingHorizontal: 24, marginTop: 40 },
  ticketCard: { borderRadius: 24, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  ticketHeader: { padding: 24, alignItems: 'center' },
  eventTitle: { fontSize: 22, fontWeight: '900', color: '#FFF', textAlign: 'center', marginBottom: 8 },
  eventVenue: { fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: '600', textAlign: 'center' },
  
  divider: { height: 32, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', position: 'relative' },
  cutout: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#000', position: 'absolute' },
  dashedLine: { flex: 1, height: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderStyle: 'dashed', marginHorizontal: 24 },
  
  qrContainer: { padding: 24, alignItems: 'center' },
  qrWrapper: { padding: 16, backgroundColor: '#FFF', borderRadius: 16, marginBottom: 16 },
  verifiedBox: { width: 200, height: 200, borderRadius: 16, backgroundColor: 'rgba(0, 85, 255, 0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 16, borderWidth: 2, borderColor: 'rgba(0, 85, 255, 0.3)' },
  verifiedText: { fontSize: 20, fontWeight: '900', color: '#0055FF', marginTop: 12 },
  verifiedTime: { fontSize: 13, color: 'rgba(0, 85, 255, 0.7)', fontWeight: '600', marginTop: 4 },
  regNumber: { fontSize: 24, fontWeight: '900', color: '#0055FF', letterSpacing: 2 },
  hint: { fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 8, textAlign: 'center' },
  
  statusRow: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.3)', padding: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  statusItem: { flex: 1, alignItems: 'center' },
  statusLabel: { fontSize: 11, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', fontWeight: '800', marginBottom: 4 },
  statusValue: { fontSize: 14, color: '#FFF', fontWeight: '700' },
  
  refreshBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center', marginTop: 30, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)' },
  refreshText: { color: '#FFF', fontSize: 14, fontWeight: '700' }
});
