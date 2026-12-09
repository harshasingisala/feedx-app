import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator, Platform } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { adminListEvents, adminDeleteEvent, getEventAnalytics } from '@/services/supabaseService';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { supabase } from '@/lib/supabase';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

export default function SuperAdminEventsDashboard() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Analytics
  const [analytics, setAnalytics] = useState({
    total: 0,
    live: 0,
    completed: 0,
    totalRegistrations: 0,
  });

  const loadData = async () => {
    try {
      // If user is inst_admin, restrict to their college, else super_admin gets all.
      const collegeId = user?.role === 'inst_admin' ? user?.college_id : null;
      const data = await adminListEvents(collegeId);
      setEvents(data || []);
      
      let regs = 0;
      let live = 0;
      let comp = 0;
      
      // Calculate basic stats and fetch deep analytics in parallel
      const enrichedEvents = await Promise.all(data.map(async (ev) => {
        if (ev.status === 'Published') live++;
        if (ev.status === 'Closed') comp++;
        
        try {
          const stats = await getEventAnalytics(ev.id);
          regs += stats.totalRegistrations;
          return { ...ev, stats };
        } catch (e) {
          return { ...ev, stats: { totalRegistrations: 0, present: 0, absent: 0 } };
        }
      }));
      
      setEvents(enrichedEvents);
      setAnalytics({
        total: data.length,
        live,
        completed: comp,
        totalRegistrations: regs
      });
      
    } catch (err: any) {
      console.error(err);
      FeedxAlert.alert('Error', 'Failed to load events.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    const channelId = `events-sa-realtime-${Date.now()}`;
    const channel = supabase.channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_registrations' }, () => loadData())
      .subscribe();
      
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user]);

  const handleDelete = (id: string, title: string) => {
    FeedxAlert.alert('Delete Event', `Are you sure you want to delete "${title}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await adminDeleteEvent(id);
          FeedxAlert.alert('Success', 'Event deleted.');
          loadData();
        } catch (err: any) {
          FeedxAlert.alert('Error', err.message);
        }
      }}
    ]);
  };

  const renderEventItem = ({ item, index }: any) => {
    const isLive = item.status === 'Published';
    
    return (
      <Animated.View entering={FadeInDown.delay(index * 100).duration(400)} style={[styles.eventCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardBlur}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={[styles.eventTitle, { color: colors.textPrimary }]} numberOfLines={1}>{item.title}</Text>
                <View style={[styles.statusBadge, { backgroundColor: isLive ? 'rgba(0, 85, 255, 0.15)' : colors.dangerTint }]}>
                  <Text style={[styles.statusText, { color: isLive ? '#0055FF' : colors.danger }]}>{item.status}</Text>
                </View>
              </View>
              <Text style={[styles.eventSub, { color: colors.textSecondary }]}>{new Date(item.date).toDateString()} | {item.time || 'TBA'} | {item.venue}</Text>
            </View>
          </View>
          
          <View style={[styles.statsRow, { backgroundColor: colors.surface }]}>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{item.stats?.totalRegistrations || 0}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Registrations</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{item.stats?.present || 0}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Verified</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.textPrimary }]}>{item.max_participants || '∞'}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Capacity</Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]} onPress={() => router.push(`/super-admin/events/scanner?eventId=${item.id}`)}>
              <MaterialCommunityIcons name="qrcode-scan" size={16} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>Scan</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => router.push(`/super-admin/events/create?id=${item.id}`)}>
              <Feather name="edit-2" size={16} color={colors.textPrimary} />
              <Text style={[styles.actionText, { color: colors.textPrimary }]}>Edit</Text>
            </TouchableOpacity>

            {item.status === 'Draft' ? (
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: 'rgba(0, 85, 255, 0.12)', borderColor: 'rgba(0, 85, 255, 0.25)' }]} 
                onPress={async () => {
                  try {
                    const { error } = await supabase.from('events').update({ status: 'Published' }).eq('id', item.id);
                    if (error) throw error;
                    FeedxAlert.alert('Published', 'Event is now visible to students!');
                    loadData();
                  } catch (e: any) { FeedxAlert.alert('Error', e.message); }
                }}
              >
                <Feather name="check" size={16} color="#0055FF" />
                <Text style={[styles.actionText, { color: '#0055FF' }]}>Publish</Text>
              </TouchableOpacity>
            ) : item.status === 'Published' ? (
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]} 
                onPress={async () => {
                  try {
                    const { error } = await supabase.from('events').update({ status: 'Closed' }).eq('id', item.id);
                    if (error) throw error;
                    FeedxAlert.alert('Closed', 'Registrations closed.');
                    loadData();
                  } catch (e: any) { FeedxAlert.alert('Error', e.message); }
                }}
              >
                <Feather name="x" size={16} color={colors.orangeDark} />
                <Text style={[styles.actionText, { color: colors.orangeDark }]}>Close</Text>
              </TouchableOpacity>
            ) : null}
            
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.dangerTint, borderColor: colors.border, flex: 0, width: 42 }]} onPress={() => handleDelete(item.id, item.title)}>
              <Feather name="trash-2" size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity onPress={() => safeBack('/super-admin')} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Event Hub</Text>
        <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary }]} onPress={() => router.push('/super-admin/events/create')}>
          <Feather name="plus" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={[styles.summaryGrid, isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' }]}>
        <View style={[styles.summaryBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>{analytics.live}</Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>Live Events</Text>
        </View>
        <View style={[styles.summaryBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.summaryVal, { color: colors.primary }]}>{analytics.totalRegistrations}</Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>Total Registered</Text>
        </View>
        <View style={[styles.summaryBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.summaryVal, { color: colors.textPrimary }]}>{analytics.total}</Text>
          <Text style={[styles.summaryLbl, { color: colors.textMuted }]}>All Events</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={item => item.id}
          renderItem={renderEventItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="calendar" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Events Found</Text>
              <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>Click the + button to create a new event.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  createBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  
  summaryGrid: { flexDirection: 'row', paddingHorizontal: 20, gap: 12, marginBottom: 20 },
  summaryBox: { flex: 1, borderRadius: 20, padding: 16, alignItems: 'center', borderWidth: 1 },
  summaryVal: { fontSize: 22, fontFamily: FONT_FAMILY.heading, marginBottom: 4 },
  summaryLbl: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase' },

  listContent: { paddingHorizontal: 20, paddingBottom: 100, gap: 16 },
  eventCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  cardBlur: { padding: 16 },
  cardHeader: { marginBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 },
  eventTitle: { fontSize: 17, fontFamily: FONT_FAMILY.subheading, flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase' },
  eventSub: { fontSize: 12.5, fontFamily: FONT_FAMILY.body },
  
  statsRow: { flexDirection: 'row', borderRadius: 14, padding: 12, marginBottom: 16 },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 16, fontFamily: FONT_FAMILY.heading },
  statLbl: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, marginTop: 2, textTransform: 'uppercase' },
  
  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 25, borderWidth: 1 },
  actionText: { fontSize: 12.5, fontFamily: FONT_FAMILY.bodyBold },
  
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 18, fontFamily: FONT_FAMILY.subheading, marginTop: 16 },
  emptyDesc: { fontSize: 13, fontFamily: FONT_FAMILY.body, marginTop: 8 }
});
