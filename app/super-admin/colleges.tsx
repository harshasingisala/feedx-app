import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Platform, RefreshControl, Modal, TextInput, ScrollView, ActivityIndicator } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { saListColleges, saCreateAdmin, saDeleteAdmin } from '@/services/supabaseService';
import { supabase } from '@/lib/supabase';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export default function CollegesManager() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [colleges, setColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bottom action menu modal
  const [selectedCollege, setSelectedCollege] = useState<any>(null);
  const [actionMenuVisible, setActionMenuVisible] = useState(false);

  // CRUD Modals
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [formModalVisible, setFormModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formType, setFormType] = useState('Private'); // Private, Govt, Autonomous
  const [formPrincipal, setFormPrincipal] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWebsite, setFormWebsite] = useState('');
  const [formRanking, setFormRanking] = useState('');
  const [formFee, setFormFee] = useState('');
  const [formPlacements, setFormPlacements] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Stats / Admin Modal
  const [statsModalVisible, setStatsModalVisible] = useState(false);
  const [collegeStats, setCollegeStats] = useState<any>(null);
  const [adminsModalVisible, setAdminsModalVisible] = useState(false);
  const [collegeAdmins, setCollegeAdmins] = useState<any[]>([]);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminActionLoading, setAdminActionLoading] = useState(false);

  // Branches Modal
  const [branchesModalVisible, setBranchesModalVisible] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchHOD, setNewBranchHOD] = useState('');

  // Academic Years Modal
  const [academicsModalVisible, setAcademicsModalVisible] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [newYearName, setNewYearName] = useState('');
  const [newYearSemester, setNewYearSemester] = useState('');

  const fetchColleges = async () => {
    try {
      setLoading(true);
      const data = await saListColleges();
      setColleges(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchColleges();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleOpenActionMenu = (college: any) => {
    setSelectedCollege(college);
    setActionMenuVisible(true);
  };

  const handleViewDetails = () => {
    setActionMenuVisible(false);
    setDetailsModalVisible(true);
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setFormName('');
    setFormCode('');
    setFormLocation('');
    setFormType('Private');
    setFormPrincipal('');
    setFormEmail('');
    setFormPhone('');
    setFormWebsite('');
    setFormRanking('');
    setFormFee('');
    setFormPlacements('');
    setFormModalVisible(true);
  };

  const handleOpenEdit = () => {
    setIsEditing(true);
    setFormName(selectedCollege.college_name || '');
    setFormCode(selectedCollege.college_code || '');
    setFormLocation(selectedCollege.location || '');
    setFormType(selectedCollege.type || 'Private');
    setFormPrincipal(selectedCollege.principal_name || '');
    setFormEmail(selectedCollege.email || '');
    setFormPhone(selectedCollege.phone || '');
    setFormWebsite(selectedCollege.website || '');
    setFormRanking(String(selectedCollege.ranking || ''));
    setFormFee(selectedCollege.fee || '');
    setFormPlacements(selectedCollege.placements || '');
    setActionMenuVisible(false);
    setFormModalVisible(true);
  };

  const handleSaveCollege = async () => {
    if (!formName.trim() || !formCode.trim()) {
      return FeedxAlert.alert('Error', 'College Name and Code are required.');
    }
    setActionLoading(true);
    const payload = {
      college_name: formName.trim(),
      name: formName.trim(), // Stored duplicate compatibility
      college_code: formCode.trim().toUpperCase(),
      location: formLocation.trim() || null,
      type: formType,
      principal_name: formPrincipal.trim() || null,
      email: formEmail.trim() || null,
      phone: formPhone.trim() || null,
      website: formWebsite.trim() || null,
      ranking: formRanking.trim() ? parseInt(formRanking.trim(), 10) : null,
      fee: formFee.trim() || null,
      placements: formPlacements.trim() || null,
      updated_at: new Date().toISOString()
    };

    try {
      if (isEditing) {
        const { error } = await supabase
          .from('colleges')
          .update(payload)
          .eq('id', selectedCollege.id);
        if (error) throw error;
        FeedxAlert.alert('Success', 'College updated successfully.');
      } else {
        const { error } = await supabase
          .from('colleges')
          .insert({
            ...payload,
            is_active: true
          });
        if (error) throw error;
        FeedxAlert.alert('Success', 'College registered successfully.');
      }
      setFormModalVisible(false);
      fetchColleges();
    } catch (e: any) {
      FeedxAlert.alert('Save Failed', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCollege = async () => {
    setActionMenuVisible(false);
    FeedxAlert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete ${selectedCollege.college_name}? All linked students, branches, and schedules will be permanently lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const { error } = await supabase.from('colleges').delete().eq('id', selectedCollege.id);
              if (error) throw error;
              FeedxAlert.alert('Success', 'College deleted successfully.');
              fetchColleges();
            } catch (err: any) {
              FeedxAlert.alert('Deletion Failed', err.message);
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleToggleActivation = async () => {
    setActionMenuVisible(false);
    setLoading(true);
    const newStatus = !selectedCollege.is_active;
    try {
      const { error } = await supabase
        .from('colleges')
        .update({ is_active: newStatus })
        .eq('id', selectedCollege.id);
      if (error) throw error;
      FeedxAlert.alert('Success', `College status set to: ${newStatus ? 'Active' : 'Inactive'}`);
      fetchColleges();
    } catch (err: any) {
      FeedxAlert.alert('Status Toggle Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFetchStats = async () => {
    setActionMenuVisible(false);
    setStatsModalVisible(true);
    setCollegeStats(null);
    try {
      const [
        { count: branchesCount, error: bErr },
        { count: studentsCount, error: sErr },
        { count: adminsCount, error: aErr },
        { count: usersAdminCount, error: uErr }
      ] = await Promise.all([
        supabase.from('branches').select('id', { count: 'exact', head: true }).eq('college_id', selectedCollege.id),
        supabase.from('students').select('id', { count: 'exact', head: true }).eq('college_id', selectedCollege.id),
        supabase.from('admins').select('id', { count: 'exact', head: true }).eq('institution_id', selectedCollege.id),
        supabase.from('users').select('id', { count: 'exact', head: true }).eq('college_id', selectedCollege.id).in('role', ['admin', 'inst_admin']),
      ]);

      if (bErr) console.warn('Branches stats error:', bErr.message);
      if (sErr) console.warn('Students stats error:', sErr.message);
      if (aErr) console.warn('Admins stats error:', aErr.message);

      const totalAdmins = Math.max(adminsCount || 0, usersAdminCount || 0);

      setCollegeStats({
        branches: branchesCount || 0,
        students: studentsCount || 0,
        admins: totalAdmins
      });
    } catch (e: any) {
      console.error('Fetch Stats error:', e);
      setCollegeStats({
        branches: 0,
        students: 0,
        admins: 0
      });
    }
  };

  const handleFetchAdmins = async () => {
    setActionMenuVisible(false);
    setAdminsModalVisible(true);
    setCollegeAdmins([]);
    try {
      const { data, error } = await supabase
        .from('admins')
        .select('*')
        .eq('institution_id', selectedCollege.id);
      if (error) throw error;
      setCollegeAdmins(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminName || !newAdminEmail || !newAdminPassword) {
      return FeedxAlert.alert('Error', 'Please fill all fields');
    }
    try {
      setAdminActionLoading(true);
      await saCreateAdmin(newAdminEmail.trim(), newAdminPassword, newAdminName.trim(), selectedCollege.id);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      FeedxAlert.alert('Success', 'Admin created successfully');
      handleFetchAdmins(); // Refresh
    } catch (e: any) {
      FeedxAlert.alert('Error', e.message || 'Failed to create admin');
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleDeleteAdmin = (adminId: string) => {
    FeedxAlert.alert('Confirm Delete', 'Are you sure you want to delete this admin account permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await saDeleteAdmin(adminId);
            FeedxAlert.alert('Success', 'Admin deleted');
            handleFetchAdmins();
          } catch (e: any) {
            FeedxAlert.alert('Error', e.message || 'Failed to delete admin');
          }
        }
      }
    ]);
  };

  // Branch CRUD handlers
  const handleOpenBranches = async () => {
    setActionMenuVisible(false);
    setBranchesModalVisible(true);
    setBranches([]);
    setNewBranchName('');
    setNewBranchCode('');
    setNewBranchHOD('');
    await fetchBranches();
  };

  const fetchBranches = async () => {
    try {
      const { data, error } = await supabase
        .from('branches')
        .select('*')
        .eq('college_id', selectedCollege.id)
        .order('branch_name');
      if (error) throw error;
      setBranches(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddBranch = async () => {
    if (!newBranchName.trim() || !newBranchCode.trim()) {
      return FeedxAlert.alert('Required Fields', 'Please fill in Branch Name and Code.');
    }
    try {
      const { error } = await supabase
        .from('branches')
        .insert({
          college_id: selectedCollege.id,
          branch_name: newBranchName.trim(),
          name: newBranchName.trim(),
          branch_code: newBranchCode.trim().toUpperCase(),
          hod_name: newBranchHOD.trim() || null
        });
      if (error) throw error;
      setNewBranchName('');
      setNewBranchCode('');
      setNewBranchHOD('');
      fetchBranches();
    } catch (err: any) {
      FeedxAlert.alert('Failed to add branch', err.message);
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    FeedxAlert.alert(
      'Delete Branch',
      'Are you sure you want to delete this branch? All academic years and timetables for this branch will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.from('branches').delete().eq('id', branchId);
              if (error) throw error;
              fetchBranches();
            } catch (err: any) {
              FeedxAlert.alert('Delete failed', err.message);
            }
          }
        }
      ]
    );
  };

  // Academic Years CRUD handlers
  const handleOpenAcademics = async () => {
    setActionMenuVisible(false);
    setAcademicsModalVisible(true);
    setSelectedBranch(null);
    setAcademicYears([]);
    setNewYearName('');
    setNewYearSemester('');
    await fetchBranches(); // Loads branches to select
  };

  const selectBranchForAcademics = async (branch: any) => {
    setSelectedBranch(branch);
    await fetchAcademicYears(branch.id);
  };

  const fetchAcademicYears = async (branchId: string) => {
    try {
      const { data, error } = await supabase
        .from('academic_years')
        .select('*')
        .eq('branch_id', branchId)
        .order('year_name');
      if (error) throw error;
      setAcademicYears(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddAcademicYear = async () => {
    if (!newYearName.trim()) {
      return FeedxAlert.alert('Required Fields', 'Year name (e.g. 1st Year) is required.');
    }
    try {
      const { error } = await supabase
        .from('academic_years')
        .insert({
          branch_id: selectedBranch.id,
          year_name: newYearName.trim(),
          semester: newYearSemester.trim() || null
        });
      if (error) throw error;
      setNewYearName('');
      setNewYearSemester('');
      fetchAcademicYears(selectedBranch.id);
    } catch (err: any) {
      FeedxAlert.alert('Failed to add year', err.message);
    }
  };

  const handleDeleteAcademicYear = async (yearId: string) => {
    FeedxAlert.alert(
      'Delete Academic Year',
      'Are you sure you want to delete this Academic Year?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.from('academic_years').delete().eq('id', yearId);
              if (error) throw error;
              fetchAcademicYears(selectedBranch.id);
            } catch (err: any) {
              FeedxAlert.alert('Delete failed', err.message);
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item, index }: any) => (
    <Animated.View entering={FadeInDown.delay(index * 100).duration(400)}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.cardBorder },
          !item.is_active && styles.cardInactive,
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconBox, { backgroundColor: item.is_active ? colors.blueTint : colors.inputBg }]}>
            <MaterialCommunityIcons name="domain" size={24} color={item.is_active ? colors.primary : colors.textMuted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.collegeName, { color: colors.textPrimary }]}>{item.college_name}</Text>
            <Text style={[styles.collegeCode, { color: colors.textMuted }]}>CODE: {item.college_code}  •  {item.location || 'No Location'}</Text>
          </View>
          <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenActionMenu(item)}>
            <Feather name="more-vertical" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <View style={styles.cardFooter}>
          <View style={[styles.badge, { backgroundColor: colors.surface }]}>
            <Text style={[styles.badgeText, { color: colors.textSecondary }]}>{item.type || 'Engineering'}</Text>
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: item.is_active
                  ? (isDark ? 'rgba(0, 85, 255, 0.14)' : '#EDF3FF')
                  : colors.dangerTint,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: item.is_active ? colors.secondary : colors.danger }]}>
              {item.is_active ? 'ACTIVE' : 'SUSPENDED'}
            </Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          onPress={() => safeBack('/super-admin')}
        >
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Colleges Registry</Text>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={handleOpenAdd}>
          <Feather name="plus" size={20} color="#FFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={colleges}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchColleges} tintColor={colors.primary} />}
        ListEmptyComponent={() => (
          !loading ? <Text style={[styles.emptyText, { color: colors.textMuted }]}>No colleges found.</Text> : null
        )}
      />

      {/* 3-Dot Action Menu Sheet Modal */}
      <Modal visible={actionMenuVisible} animationType="slide" transparent>
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setActionMenuVisible(false)}>
          <View style={[styles.sheetContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderTopWidth: 1 }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <View style={[styles.sheetLine, { backgroundColor: colors.borderStrong }]} />
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>{selectedCollege?.college_name}</Text>
              <Text style={[styles.sheetSub, { color: colors.textMuted }]}>{selectedCollege?.college_code}</Text>
            </View>

            <ScrollView contentContainerStyle={styles.sheetButtons}>
              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleViewDetails}>
                <Feather name="info" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>View Full Details</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleOpenEdit}>
                <Feather name="edit" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>Edit Institution Settings</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleToggleActivation}>
                <Feather name={selectedCollege?.is_active ? 'user-x' : 'user-check'} size={20} color={selectedCollege?.is_active ? colors.danger : colors.secondary} />
                <Text style={[styles.sheetBtnText, { color: selectedCollege?.is_active ? colors.danger : colors.secondary }]}>
                  {selectedCollege?.is_active ? 'Deactivate / Suspend' : 'Activate / Restore'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleFetchStats}>
                <Feather name="bar-chart-2" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>View Statistics</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleFetchAdmins}>
                <Feather name="shield" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>View Admins Registry</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleOpenBranches}>
                <Feather name="git-branch" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>Manage Branches</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, { borderBottomColor: colors.border }]} onPress={handleOpenAcademics}>
                <Feather name="calendar" size={20} color={colors.textPrimary} />
                <Text style={[styles.sheetBtnText, { color: colors.textPrimary }]}>Manage Academic Years</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.sheetBtn, styles.deleteBtn]} onPress={handleDeleteCollege}>
                <Feather name="trash-2" size={20} color={colors.danger} />
                <Text style={[styles.sheetBtnText, { color: colors.danger }]}>Delete Permanently</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* College Info Details Modal */}
      <Modal visible={detailsModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailsContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>College Dossier</Text>
              <TouchableOpacity onPress={() => setDetailsModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.detailsScroll}>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Name</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.college_name}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Code</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.college_code}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Category</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.type}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Location</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.location || 'Unspecified'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Principal Head</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.principal_name || 'N/A'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>E-mail</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.email || 'N/A'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Phone contact</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.phone || 'N/A'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Website URL</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.website || 'N/A'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>National Ranking</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.ranking ? `#${selectedCollege.ranking}` : 'Unranked'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Annual Tuition Fee</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.fee || 'Not Registered'}</Text>
              </View>
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Placement Matrix</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{selectedCollege?.placements || 'Not Registered'}</Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* College Add / Edit Modal */}
      <Modal visible={formModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.formContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{isEditing ? 'Edit College' : 'Add New College'}</Text>
              <TouchableOpacity onPress={() => setFormModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ paddingHorizontal: 20 }}>
              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>College Name *</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formName} onChangeText={setFormName} placeholder="e.g. Government Engineering College" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>College Code *</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formCode} onChangeText={setFormCode} autoCapitalize="characters" placeholder="e.g. GEC" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Location</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formLocation} onChangeText={setFormLocation} placeholder="e.g. Bengaluru, Karnataka" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Ranking (National)</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formRanking} onChangeText={setFormRanking} keyboardType="numeric" placeholder="e.g. 45" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Principal Name</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formPrincipal} onChangeText={setFormPrincipal} placeholder="e.g. Dr. Rajesh Rao" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Email Address</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formEmail} onChangeText={setFormEmail} keyboardType="email-address" autoCapitalize="none" placeholder="e.g. contact@gec.edu" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Phone number</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formPhone} onChangeText={setFormPhone} keyboardType="phone-pad" placeholder="e.g. +91 9876543210" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Website</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formWebsite} onChangeText={setFormWebsite} autoCapitalize="none" placeholder="e.g. www.gec.edu" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Average Fee</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formFee} onChangeText={setFormFee} placeholder="e.g. ₹85,000 / year" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Placement Info</Text>
              <TextInput style={[styles.formInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={formPlacements} onChangeText={setFormPlacements} placeholder="e.g. 94% placed, Max CTC ₹22LPA" placeholderTextColor={colors.inputPlaceholder} />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Institution Type</Text>
              <View style={styles.typeGroup}>
                {['Private', 'Govt', 'Autonomous'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.typeSelect,
                      { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
                      formType === t && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
                    ]}
                    onPress={() => setFormType(t)}
                  >
                    <Text
                      style={[
                        styles.typeSelectText,
                        { color: colors.textSecondary },
                        formType === t && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold },
                      ]}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSaveCollege} disabled={actionLoading}>
                {actionLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Save College Settings</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* College Statistics Modal */}
      <Modal visible={statsModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.statsContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Statistics Dashboard</Text>
              <TouchableOpacity onPress={() => setStatsModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {collegeStats ? (
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Feather name="users" size={28} color={colors.primary} />
                  <Text style={[styles.statCount, { color: colors.textPrimary }]}>{collegeStats.students}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Students</Text>
                </View>

                <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Feather name="git-branch" size={28} color={colors.secondary} />
                  <Text style={[styles.statCount, { color: colors.textPrimary }]}>{collegeStats.branches}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Branches</Text>
                </View>

                <View style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Feather name="shield" size={28} color={colors.orange} />
                  <Text style={[styles.statCount, { color: colors.textPrimary }]}>{collegeStats.admins}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Admins</Text>
                </View>
              </View>
            ) : (
              <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 40 }} />
            )}
          </View>
        </View>
      </Modal>

      {/* College Admins Modal */}
      <Modal visible={adminsModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailsContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Institutional Admins</Text>
              <TouchableOpacity onPress={() => setAdminsModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.branchAddBox, { borderBottomColor: colors.border }]}>
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Admin Name" placeholderTextColor={colors.inputPlaceholder} value={newAdminName} onChangeText={setNewAdminName} />
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Email Address" placeholderTextColor={colors.inputPlaceholder} value={newAdminEmail} onChangeText={setNewAdminEmail} keyboardType="email-address" autoCapitalize="none" />
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Initial Password" placeholderTextColor={colors.inputPlaceholder} value={newAdminPassword} onChangeText={setNewAdminPassword} secureTextEntry />
              <TouchableOpacity style={[styles.branchAddBtn, { backgroundColor: colors.primary }]} onPress={handleAddAdmin} disabled={adminActionLoading}>
                {adminActionLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.branchAddBtnText}>Create Admin</Text>}
              </TouchableOpacity>
            </View>

            <FlatList
              data={collegeAdmins}
              keyExtractor={item => item.id}
              contentContainerStyle={{ padding: 20 }}
              renderItem={({ item }) => (
                <View style={[styles.adminRow, { borderBottomColor: colors.border }]}>
                  <Feather name="user" size={18} color={colors.primary} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.adminNameText, { color: colors.textPrimary }]}>{item.admin_name || item.name || 'Admin'}</Text>
                    <Text style={[styles.adminEmailText, { color: colors.textMuted }]}>{item.email}</Text>
                  </View>
                  <TouchableOpacity style={{ padding: 8 }} onPress={() => handleDeleteAdmin(item.id)}>
                    <Feather name="trash-2" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              )}
              ListEmptyComponent={() => (
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>No administrators assigned yet.</Text>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Manage Branches Modal */}
      <Modal visible={branchesModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.branchContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Branches Manager</Text>
              <TouchableOpacity onPress={() => setBranchesModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.branchAddBox, { borderBottomColor: colors.border }]}>
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Branch Name (e.g. Computer Science)" placeholderTextColor={colors.inputPlaceholder} value={newBranchName} onChangeText={setNewBranchName} />
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Branch Code (e.g. CSE)" placeholderTextColor={colors.inputPlaceholder} value={newBranchCode} onChangeText={setNewBranchCode} />
              <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="HOD Name" placeholderTextColor={colors.inputPlaceholder} value={newBranchHOD} onChangeText={setNewBranchHOD} />
              <TouchableOpacity style={[styles.branchAddBtn, { backgroundColor: colors.primary }]} onPress={handleAddBranch}>
                <Text style={styles.branchAddBtnText}>Add Branch</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={branches}
              keyExtractor={item => item.id}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
              renderItem={({ item }) => (
                <View style={[styles.branchRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.branchRowName, { color: colors.textPrimary }]}>{item.branch_name}</Text>
                    <Text style={[styles.branchRowCode, { color: colors.textMuted }]}>Code: {item.branch_code}  •  HOD: {item.hod_name || 'N/A'}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteBranch(item.id)}>
                    <Feather name="trash" size={18} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Manage Academic Years Modal */}
      <Modal visible={academicsModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.branchContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Academic Calendar Manager</Text>
              <TouchableOpacity onPress={() => setAcademicsModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {!selectedBranch ? (
              <View style={{ padding: 20 }}>
                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Select Branch to Manage Years:</Text>
                <FlatList
                  data={branches}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity style={[styles.branchSelectRow, { borderBottomColor: colors.border }]} onPress={() => selectBranchForAcademics(item)}>
                      <Text style={[styles.branchSelectText, { color: colors.textPrimary }]}>{item.branch_name} ({item.branch_code})</Text>
                      <Feather name="chevron-right" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={() => (
                    <Text style={[styles.emptyText, { color: colors.textMuted }]}>Please add branches first.</Text>
                  )}
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <TouchableOpacity style={styles.backToBranchesRow} onPress={() => setSelectedBranch(null)}>
                  <Feather name="chevron-left" size={16} color={colors.primary} />
                  <Text style={[styles.backToBranchesText, { color: colors.primary }]}>Back to Branches Selection</Text>
                </TouchableOpacity>

                <View style={[styles.branchAddBox, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.branchHeaderTitle, { color: colors.textPrimary }]}>{selectedBranch.branch_name}</Text>
                  <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Year Name (e.g. 1st Year)" placeholderTextColor={colors.inputPlaceholder} value={newYearName} onChangeText={setNewYearName} />
                  <TextInput style={[styles.branchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholder="Semester (e.g. Semester 2)" placeholderTextColor={colors.inputPlaceholder} value={newYearSemester} onChangeText={setNewYearSemester} />
                  <TouchableOpacity style={[styles.branchAddBtn, { backgroundColor: colors.primary }]} onPress={handleAddAcademicYear}>
                    <Text style={styles.branchAddBtnText}>Add Academic Year</Text>
                  </TouchableOpacity>
                </View>

                <FlatList
                  data={academicYears}
                  keyExtractor={item => item.id}
                  contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
                  renderItem={({ item }) => (
                    <View style={[styles.branchRow, { borderBottomColor: colors.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.branchRowName, { color: colors.textPrimary }]}>{item.year_name}</Text>
                        <Text style={[styles.branchRowCode, { color: colors.textMuted }]}>Semester: {item.semester || 'N/A'}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteAcademicYear(item.id)}>
                        <Feather name="trash" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  )}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  addBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 120, gap: 16 },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  cardInactive: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  iconBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  collegeName: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  collegeCode: { fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium, marginTop: 2 },
  actionBtn: { padding: 8 },
  cardFooter: { flexDirection: 'row', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  emptyText: { textAlign: 'center', marginTop: 40, fontSize: 14, fontFamily: FONT_FAMILY.bodyMedium },

  // Bottom action menu sheet
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheetContainer: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, overflow: 'hidden' },
  sheetHeader: { alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1 },
  sheetLine: { width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading, textAlign: 'center', paddingHorizontal: 20 },
  sheetSub: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4 },
  sheetButtons: { paddingHorizontal: 20, paddingTop: 10, gap: 4 },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
  sheetBtnText: { fontSize: 15, fontFamily: FONT_FAMILY.bodySemiBold },
  deleteBtn: { borderBottomWidth: 0, marginTop: 10 },

  // Modals General
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center' },
  detailsContent: { width: '90%', height: '70%', borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  formContent: { width: '90%', height: '80%', borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  statsContent: { width: '85%', borderRadius: 22, borderWidth: 1, overflow: 'hidden', paddingBottom: 20 },
  branchContent: { width: '90%', height: '75%', borderRadius: 22, borderWidth: 1, overflow: 'hidden' },

  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1 },
  modalTitle: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  detailsScroll: { padding: 20 },
  detailRow: { borderBottomWidth: 1, paddingVertical: 12 },
  detailLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase' },
  detailValue: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4 },

  fieldLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginTop: 16, marginBottom: 6 },
  formInput: { height: 48, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body },
  typeGroup: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  typeSelect: { flex: 1, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  typeSelectText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  saveBtn: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginVertical: 24 },
  saveBtnText: { color: '#FFF', fontSize: 15, fontFamily: FONT_FAMILY.bodyBold },

  statsGrid: { flexDirection: 'row', padding: 20, gap: 12 },
  statBox: { flex: 1, borderRadius: 18, padding: 16, alignItems: 'center', borderWidth: 1 },
  statCount: { fontSize: 22, fontFamily: FONT_FAMILY.heading, marginVertical: 8 },
  statLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold, textTransform: 'uppercase' },

  adminRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1 },
  adminNameText: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  adminEmailText: { fontSize: 12, fontFamily: FONT_FAMILY.body },
  adminBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  adminBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },

  branchAddBox: { padding: 20, borderBottomWidth: 1, gap: 10 },
  branchInput: { height: 44, borderWidth: 1, borderRadius: 24, paddingHorizontal: 14, fontSize: 13, fontFamily: FONT_FAMILY.body },
  branchAddBtn: { height: 44, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  branchAddBtnText: { color: '#FFF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold },
  branchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1 },
  branchRowName: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  branchRowCode: { fontSize: 11, marginTop: 2, fontFamily: FONT_FAMILY.bodyMedium },

  branchSelectRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1 },
  branchSelectText: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  backToBranchesRow: { flexDirection: 'row', alignItems: 'center', padding: 15, gap: 8 },
  backToBranchesText: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  branchHeaderTitle: { fontSize: 15, fontFamily: FONT_FAMILY.heading, marginBottom: 5 }
});
