import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput, Modal, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { superAdminApproveIssue, superAdminRejectIssue } from '@/services/supabaseService';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface IssueItem {
  id: string;
  title: string;
  description: string;
  category: string;
  college_id?: string | null;
  triage_status: string;
  status: string;
  response?: string;
  created_at: string;
  users?: {
    full_name: string;
    email?: string;
    phone?: string;
    branch?: string;
    year?: string;
    pin_number?: string;
  };
}

export default function SuperAdminSupportTriage() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Tab control state
  const [activeTab, setActiveTab] = useState<'Pending' | 'Approved' | 'Resolved' | 'Rejected'>('Pending');

  // Detail Modal state
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<IssueItem | null>(null);

  // Reject modal action state
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchIssues = async () => {
    try {
      let query = supabase
        .from('issues')
        .select(`
          *,
          users:user_id(
            full_name,
            email,
            phone,
            branch,
            year,
            pin_number
          )
        `);

      if (activeTab === 'Pending') {
        query = query.or('triage_status.eq.pending_review,triage_status.is.null');
      } else if (activeTab === 'Approved') {
        query = query.eq('triage_status', 'approved').neq('status', 'resolved');
      } else if (activeTab === 'Resolved') {
        query = query.eq('status', 'resolved');
      } else if (activeTab === 'Rejected') {
        query = query.eq('triage_status', 'rejected');
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      setIssues(data || []);
    } catch (err: any) {
      console.error(err);
      FeedxAlert.alert('Database Error', 'Could not load triage queue: ' + err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIssues();
    }, 0);

    // Subscribe to issues changes in real-time
    const channel = supabase.channel(`super-admin-triage-realtime-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        () => {
          fetchIssues();
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchIssues();
  };

  const handleApprove = async (issueId: string, itemCollegeId?: string) => {
    FeedxAlert.alert(
      'Approve Ticket',
      'This will forward the issue to the respective College Admin queue for resolution. Proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Approve', 
          onPress: async () => {
            setActionLoading(true);
            try {
              await superAdminApproveIssue(issueId, itemCollegeId, user?.id);
              FeedxAlert.alert('Success', 'Ticket approved and dispatched to college desk.');
              fetchIssues();
            } catch (err: any) {
              FeedxAlert.alert('Action Failed', err.message);
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const openRejectModal = (issueId: string) => {
    setSelectedIssueId(issueId);
    setRejectReason('');
    setRejectModalVisible(true);
  };

  const handleRejectSubmit = async () => {
    if (!rejectReason.trim()) {
      return FeedxAlert.alert('Error', 'Please provide a reason for rejection.');
    }
    if (!selectedIssueId) return;

    setActionLoading(true);
    try {
      await superAdminRejectIssue(selectedIssueId, rejectReason.trim(), user?.id);
      FeedxAlert.alert('Success', 'Ticket rejected and returned to student.');
      setRejectModalVisible(false);
      fetchIssues();
    } catch (err: any) {
      FeedxAlert.alert('Action Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const renderItem = ({ item, index }: { item: IssueItem; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 50).duration(400)}>
      <TouchableOpacity 
        activeOpacity={0.9} 
        onPress={() => { setSelectedIssue(item); setDetailModalVisible(true); }}
      >
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={[styles.categoryBadge, { backgroundColor: colors.orangeTint }]}>
              <Text style={[styles.categoryText, { color: colors.orangeDark }]}>{(item.category || 'General').toUpperCase()}</Text>
            </View>
            <Text style={[styles.dateText, { color: colors.textMuted }]}>
              {new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </Text>
          </View>

          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{item.title}</Text>
          <Text style={[styles.cardDesc, { color: colors.textSecondary }]} numberOfLines={3}>{item.description}</Text>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.cardFooter}>
            <View style={styles.authorGroup}>
              <Feather name="user" size={14} color={colors.textMuted} />
              <Text style={[styles.authorName, { color: colors.textSecondary }]}>{item.users?.full_name || 'Anonymous Student'}</Text>
            </View>
            
            {activeTab === 'Pending' && (
              <View style={styles.actionGroup}>
                <TouchableOpacity 
                  style={[styles.actionBtn, { backgroundColor: colors.dangerTint, borderColor: colors.danger }]} 
                  onPress={(e) => { e.stopPropagation(); openRejectModal(item.id); }}
                  disabled={actionLoading}
                >
                  <Feather name="x" size={16} color={colors.danger} />
                  <Text style={[styles.actionBtnText, { color: colors.danger }]}>Reject</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.actionBtn, styles.approveBtn]} 
                  onPress={(e) => { e.stopPropagation(); handleApprove(item.id, item.college_id || undefined); }}
                  disabled={actionLoading}
                >
                  <Feather name="check" size={16} color="#0055FF" />
                  <Text style={[styles.actionBtnText, { color: '#0055FF' }]}>Approve</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => safeBack('/super-admin')}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Support Triage</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>Triage & Solved History</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabRow, isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' }]}>
        {(['Pending', 'Approved', 'Resolved', 'Rejected'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, activeTab === tab && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
            onPress={() => {
              setActiveTab(tab);
            }}
          >
            <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === tab && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Main List */}
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlashList
          data={issues}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="check-circle" size={48} color="#0055FF" style={{ marginBottom: 15 }} />
              <Text style={[styles.emptyText, { color: colors.textPrimary }]}>Queue is Clean!</Text>
              <Text style={[styles.emptySubText, { color: colors.textSecondary }]}>No tickets in the {activeTab.toLowerCase()} list.</Text>
            </View>
          }
        />
      )}

      {/* Reject Reason Modal */}
      <Modal visible={rejectModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Reject Ticket</Text>
            <Text style={[styles.modalSubTitle, { color: colors.textSecondary }]}>Provide a reason for rejecting this ticket. This will be visible to the student.</Text>
            
            <TextInput 
              style={[styles.reasonInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
              multiline
              numberOfLines={4}
              placeholder="e.g. Duplicate issue. Already resolved in another ticket."
              placeholderTextColor={colors.inputPlaceholder}
              value={rejectReason}
              onChangeText={setRejectReason}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={[styles.cancelBtnText, { color: colors.textPrimary }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalBtn, { backgroundColor: colors.danger }]}
                onPress={handleRejectSubmit}
                disabled={actionLoading}
              >
                {actionLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.confirmRejectBtnText}>Reject</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Dossier Modal */}
      <Modal visible={detailModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { width: '90%', maxHeight: '80%', backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Ticket Dossier</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {selectedIssue && (
              <FlashList
                data={[selectedIssue]}
                keyExtractor={() => 'details'}
                contentContainerStyle={{ gap: 16 }}
                renderItem={() => (
                  <View style={{ gap: 16 }}>
                    <View>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Title</Text>
                      <Text style={[styles.detailText, { color: colors.textPrimary }]}>{selectedIssue.title}</Text>
                    </View>

                    <View>
                      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Description</Text>
                      <Text style={[styles.detailText, { color: colors.textSecondary, fontSize: 14, lineHeight: 20, fontFamily: FONT_FAMILY.body }]}>
                        {selectedIssue.description}
                      </Text>
                    </View>

                    <View style={styles.detailGrid}>
                      <View style={styles.gridItem}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Category</Text>
                        <Text style={[styles.gridValue, { color: colors.textPrimary }]}>{(selectedIssue.category || 'General').toUpperCase()}</Text>
                      </View>
                      <View style={styles.gridItem}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Triage Status</Text>
                        <Text style={[styles.gridValue, { color: selectedIssue.triage_status === 'approved' ? '#0055FF' : selectedIssue.triage_status === 'rejected' ? colors.danger : colors.orangeDark }]}>
                          {(selectedIssue.triage_status || 'pending_review').toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailGrid}>
                      <View style={styles.gridItem}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Ticket Status</Text>
                        <Text style={[styles.gridValue, { color: selectedIssue.status === 'resolved' ? '#0055FF' : colors.primary }]}>
                          {(selectedIssue.status || 'pending').toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.gridItem}>
                        <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Date Created</Text>
                        <Text style={[styles.gridValue, { color: colors.textPrimary }]}>{new Date(selectedIssue.created_at).toLocaleDateString()}</Text>
                      </View>
                    </View>

                    <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />

                    <View>
                      <Text style={[styles.sectionTitle, { color: colors.primary }]}>Student Details</Text>
                      
                      <View style={styles.infoRow}>
                        <Feather name="user" size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Name: </Text>
                        <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{selectedIssue.users?.full_name || 'Anonymous Student'}</Text>
                      </View>

                      {selectedIssue.users?.pin_number && (
                        <View style={styles.infoRow}>
                          <Feather name="credit-card" size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
                          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Roll / PIN: </Text>
                          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{selectedIssue.users.pin_number}</Text>
                        </View>
                      )}

                      {selectedIssue.users?.email && (
                        <View style={styles.infoRow}>
                          <Feather name="mail" size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
                          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Email: </Text>
                          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{selectedIssue.users.email}</Text>
                        </View>
                      )}

                      {selectedIssue.users?.branch && (
                        <View style={styles.infoRow}>
                          <Feather name="book-open" size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
                          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Branch: </Text>
                          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{selectedIssue.users.branch}</Text>
                        </View>
                      )}
                    </View>

                    {selectedIssue.response && (
                      <View style={[styles.responseContainer, { backgroundColor: colors.dangerTint, borderColor: colors.danger }]}>
                        <Text style={[styles.fieldLabel, { color: colors.danger }]}>Admin Response / Rejection Reason</Text>
                        <Text style={[styles.responseText, { color: colors.danger }]}>{selectedIssue.response}</Text>
                      </View>
                    )}
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading, letterSpacing: -0.3 },
  headerSubtitle: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  
  // Segmented Tabs
  tabRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 6, marginBottom: 15 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center', borderWidth: 1 },
  tabText: { fontFamily: FONT_FAMILY.bodySemiBold, fontSize: 12 },

  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 20, paddingBottom: 100, gap: 16 },
  
  card: { padding: 18, borderRadius: 20, borderWidth: 1, overflow: 'hidden', marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  categoryText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  dateText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },
  
  cardTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 8 },
  cardDesc: { fontSize: 13, lineHeight: 18, marginBottom: 16, fontFamily: FONT_FAMILY.body },
  
  divider: { height: 1, marginBottom: 14 },
  
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  authorGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorName: { fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium },
  
  actionGroup: { flexDirection: 'row', gap: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 25, borderWidth: 1 },
  approveBtn: { backgroundColor: 'rgba(0, 85, 255, 0.08)', borderColor: 'rgba(0, 85, 255, 0.25)' },
  actionBtnText: { fontSize: 12, fontFamily: FONT_FAMILY.bodyBold },

  emptyContainer: { alignItems: 'center', marginTop: 100, padding: 30 },
  emptyText: { fontSize: 18, fontFamily: FONT_FAMILY.subheading, marginBottom: 6 },
  emptySubText: { fontSize: 13, textAlign: 'center', lineHeight: 18, fontFamily: FONT_FAMILY.body },

  // Modal styles
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalContent: { width: '85%', padding: 24, borderRadius: 22, borderWidth: 1 },
  modalTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  modalSubTitle: { fontSize: 13, lineHeight: 18, marginBottom: 15, fontFamily: FONT_FAMILY.body },
  reasonInput: { height: 100, borderWidth: 1, borderRadius: 18, padding: 14, fontSize: 14, fontFamily: FONT_FAMILY.body, textAlignVertical: 'top', marginBottom: 20 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, height: 48, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  confirmRejectBtnText: { color: '#FFF', fontSize: 14, fontFamily: FONT_FAMILY.bodyBold },

  // Dossier details modal
  fieldLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 4, letterSpacing: 0.5 },
  detailText: { fontSize: 15, fontFamily: FONT_FAMILY.subheading },
  detailGrid: { flexDirection: 'row', gap: 16 },
  gridItem: { flex: 1 },
  gridValue: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  sectionDivider: { height: 1, marginVertical: 4 },
  sectionTitle: { fontSize: 13, fontFamily: FONT_FAMILY.subheading, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  infoLabel: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium },
  infoValue: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  responseContainer: { marginTop: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  responseText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium, marginTop: 4 }
});
