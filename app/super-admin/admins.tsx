import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Platform, RefreshControl, Modal, TextInput, ActivityIndicator, ScrollView } from 'react-native';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { saListAdmins, saCreateAdminUser, saListColleges } from '@/services/supabaseService';
import { validateEmail, validatePhone, validateText, validatePassword } from '@/utils/validation';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface AdminRecord {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: string;
  avatar_url?: string;
  created_at: string;
  last_login?: string;
  is_active?: boolean;
  admins?: {
    institution_id: string;
    colleges?: {
      college_name: string;
      college_code: string;
    };
  }[];
}

export default function AdminsManager() {
  const router = useRouter();
  const { user: currentUser } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal control
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<AdminRecord | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'inst_admin' | 'super_admin'>('inst_admin');
  const [actionLoading, setActionLoading] = useState(false);

  // College Autocomplete Search
  const [collegeSearchQuery, setCollegeSearchQuery] = useState('');
  const [selectedCollege, setSelectedCollege] = useState<any>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Details Modal
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [activeDetailsAdmin, setActiveDetailsAdmin] = useState<AdminRecord | null>(null);

  const fetchAdminsAndColleges = async () => {
    try {
      setLoading(true);
      const [adminsData, collegesData] = await Promise.all([saListAdmins(), saListColleges()]);
      setAdmins(adminsData || []);
      setColleges(collegesData || []);
    } catch (err: any) {
      console.error(err);
      FeedxAlert.alert('Load Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAdminsAndColleges();
    }, 0);

    const channel = supabase.channel(`super-admin-admins-realtime-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        () => {
          fetchAdminsAndColleges();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAdminsAndColleges();
  };

  // Autocomplete Filter
  const filteredColleges = collegeSearchQuery.trim() === '' 
    ? [] 
    : colleges.filter(c => 
        c.college_name?.toLowerCase().includes(collegeSearchQuery.toLowerCase()) ||
        c.college_code?.toLowerCase().includes(collegeSearchQuery.toLowerCase()) ||
        c.location?.toLowerCase().includes(collegeSearchQuery.toLowerCase()) ||
        String(c.ranking || '').includes(collegeSearchQuery)
      );

  const handleSelectCollege = (college: any) => {
    setSelectedCollege(college);
    setCollegeSearchQuery('');
    setShowDropdown(false);
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedAdmin(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setRole('inst_admin');
    setSelectedCollege(null);
    setCollegeSearchQuery('');
    setShowDropdown(false);
    setModalVisible(true);
  };

  const handleOpenEdit = (admin: AdminRecord) => {
    setIsEditing(true);
    setSelectedAdmin(admin);
    setFullName(admin.full_name || '');
    setEmail(admin.email || '');
    setPhone(admin.phone || '');
    setPassword('');
    setRole(admin.role as any);
    
    // Find assigned college if exists
    const collegeInfo = admin.admins?.[0]?.colleges;
    const collegeId = admin.admins?.[0]?.institution_id;
    if (collegeId && collegeInfo) {
      setSelectedCollege({
        id: collegeId,
        college_name: collegeInfo.college_name,
        college_code: collegeInfo.college_code
      });
    } else {
      setSelectedCollege(null);
    }
    setCollegeSearchQuery('');
    setShowDropdown(false);
    setModalVisible(true);
  };

  const handleSaveAdmin = async () => {
    const nameCheck = validateText(fullName, { min: 3, max: 100, fieldName: 'Full Name' });
    if (!nameCheck.isValid) {
      return FeedxAlert.alert('Validation Error', nameCheck.error || 'Invalid name');
    }
    const emailCheck = validateEmail(email, role);
    if (!emailCheck.isValid) {
      return FeedxAlert.alert('Validation Error', emailCheck.error || 'Invalid email');
    }
    if (phone.trim()) {
      const phoneCheck = validatePhone(phone);
      if (!phoneCheck.isValid) {
        return FeedxAlert.alert('Validation Error', phoneCheck.error || 'Invalid phone number');
      }
    }
    if (!isEditing) {
      const passCheck = validatePassword(password);
      if (!passCheck.isValid) {
        return FeedxAlert.alert('Validation Error', passCheck.error || 'Invalid password');
      }
    }
    if ((role === 'inst_admin' || role === 'admin') && !selectedCollege) {
      return FeedxAlert.alert('Validation Error', 'Campus / College Admin must be assigned to a college.');
    }

    setActionLoading(true);
    try {
      const collegeIdToPass = (role === 'inst_admin' || role === 'admin') && selectedCollege ? selectedCollege.id : null;
      const collegeNameToPass = selectedCollege?.college_name || selectedCollege?.name || null;

      if (isEditing && selectedAdmin) {
        // Edit User details
        const { error: userError } = await supabase
          .from('users')
          .update({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            role: role,
            college_id: collegeIdToPass,
            department: (role === 'inst_admin' || role === 'admin') ? 'Campus Administration' : 'Executive Administration',
            branch: null,
            updated_at: new Date().toISOString()
          })
          .eq('id', selectedAdmin.id);

        if (userError) throw userError;

        // Upsert admin record using verified public.admins columns
        const { error: adminError } = await supabase
          .from('admins')
          .upsert({
            id: selectedAdmin.id,
            name: fullName.trim(),
            email: email.trim(),
            role: role,
            institution_id: collegeIdToPass
          });

        if (adminError) throw adminError;

        // Immediate local state update for zero lag
        setAdmins(prev => prev.map(a => a.id === selectedAdmin.id ? {
          ...a,
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          role: role,
          admins: collegeIdToPass ? [{
            institution_id: collegeIdToPass,
            colleges: {
              college_name: collegeNameToPass || '',
              college_code: selectedCollege?.college_code || ''
            }
          }] : []
        } : a));

        FeedxAlert.alert('Success', 'Admin profile and college assignment updated.');
        setModalVisible(false);
      } else {
        // Create new Admin
        const newUserId = await saCreateAdminUser(email.trim(), password.trim(), fullName.trim(), role, collegeIdToPass);
        
        // Also update details in users and admins tables
        if (newUserId) {
          const { error: createUsersUpdateErr } = await supabase.from('users').update({ 
            phone: phone.trim() || null,
            college_id: collegeIdToPass,
            department: (role === 'inst_admin' || role === 'admin') ? 'Campus Administration' : 'Executive Administration',
            branch: null,
            is_active: true
          }).eq('id', newUserId);
          if (createUsersUpdateErr) throw createUsersUpdateErr;

          const { error: adminUpsertErr } = await supabase.from('admins').upsert({
            id: newUserId,
            name: fullName.trim(),
            email: email.trim(),
            role: role,
            institution_id: collegeIdToPass
          });
          if (adminUpsertErr) throw adminUpsertErr;
        }
        
        FeedxAlert.alert('Success', `${role.toUpperCase()} registered and assigned successfully.`);
        setModalVisible(false);
      }
      await fetchAdminsAndColleges();
    } catch (err: any) {
      FeedxAlert.alert('Action Failed', err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAdmin = (adminId: string, name: string) => {
    FeedxAlert.alert(
      'Permanently Delete Administrator',
      `Are you sure you want to permanently remove ${name}? This action cannot be undone and deletes their account and administrative permissions.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Permanently Delete',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              // Delete from both admins and users
              await supabase.from('admins').delete().eq('id', adminId);
              const { error } = await supabase.from('users').delete().eq('id', adminId);
              if (error) throw error;

              // Immediate local state update
              setAdmins(prev => prev.filter(a => a.id !== adminId));

              FeedxAlert.alert('Deleted Successfully', `Administrator ${name} has been removed.`);
              fetchAdminsAndColleges();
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

  const handleToggleSuspend = (admin: AdminRecord) => {
    const isCurrentlyActive = admin.is_active !== false;
    const targetStatus = !isCurrentlyActive;
    FeedxAlert.alert(
      isCurrentlyActive ? 'Suspend Administrator Account' : 'Reactivate Administrator Account',
      isCurrentlyActive
        ? `Are you sure you want to suspend ${admin.full_name || 'this administrator'}?\n\nSuspended administrators cannot sign in or access any college command deck features until reactivated.`
        : `Reactivate access for ${admin.full_name || 'this administrator'}?\n\nThey will immediately regain administrative privileges.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isCurrentlyActive ? 'Suspend Account' : 'Reactivate',
          style: isCurrentlyActive ? 'destructive' : 'default',
          onPress: async () => {
            setLoading(true);
            try {
              const { error } = await supabase
                .from('users')
                .update({ is_active: targetStatus })
                .eq('id', admin.id);
              if (error) throw error;

              await supabase.from('admins').update({ is_active: targetStatus }).eq('id', admin.id);

              // Immediate local state update
              setAdmins(prev => prev.map(a => a.id === admin.id ? { ...a, is_active: targetStatus } : a));

              FeedxAlert.alert('Status Updated', `Administrator ${admin.full_name || ''} has been ${targetStatus ? 'reactivated' : 'suspended'}.`);
              fetchAdminsAndColleges();
            } catch (e: any) {
              FeedxAlert.alert('Status Update Failed', e.message);
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleOpenDetails = (admin: AdminRecord) => {
    setActiveDetailsAdmin(admin);
    setDetailsModalVisible(true);
  };

  const renderItem = ({ item, index }: { item: AdminRecord; index: number }) => {
    const isSuspended = item.is_active === false;
    const collegeInfo = item.admins?.[0]?.colleges;

    return (
      <Animated.View entering={FadeInDown.delay(index * 50).duration(400)}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, isSuspended && { borderColor: colors.danger, opacity: 0.75 }]}>
          <TouchableOpacity activeOpacity={0.8} onPress={() => handleOpenDetails(item)}>
            <View style={styles.cardHeader}>
              <View style={styles.avatarContainer}>
                {item.avatar_url ? (
                  <OptimizedImage source={item.avatar_url} style={styles.avatarImg} />
                ) : (
                  <View style={[styles.iconBox, { backgroundColor: item.role === 'super_admin' ? colors.orangeTint : colors.blueTint, borderColor: item.role === 'super_admin' ? colors.orange : colors.activeBlueLens }]}>
                    <MaterialCommunityIcons 
                      name={item.role === 'super_admin' ? 'shield-crown' : 'shield-account'} 
                      size={24} 
                      color={item.role === 'super_admin' ? colors.orangeDark : colors.primary} 
                    />
                  </View>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.adminName, { color: colors.textPrimary }]}>{item.full_name || 'No Name'}</Text>
                <Text style={[styles.adminEmail, { color: colors.textSecondary }]}>{item.email}</Text>
                {collegeInfo && (
                  <Text style={[styles.adminCollegeText, { color: colors.primary }]}>
                    🏢 {collegeInfo.college_name} ({collegeInfo.college_code})
                  </Text>
                )}
              </View>
            </View>
          </TouchableOpacity>

          <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: item.role === 'super_admin' ? colors.orangeTint : colors.blueTint, borderColor: item.role === 'super_admin' ? colors.orange : colors.activeBlueLens }]}>
                <Text style={[styles.badgeText, { color: item.role === 'super_admin' ? colors.orangeDark : colors.primary }]}>
                  {item.role === 'inst_admin' ? 'COLLEGE ADMIN' : item.role.toUpperCase()}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: isSuspended ? colors.dangerTint : 'rgba(0, 85, 255, 0.12)', borderColor: isSuspended ? colors.danger : 'rgba(0, 85, 255, 0.3)' }]}>
                <Text style={[styles.badgeText, { color: isSuspended ? colors.danger : '#0055FF' }]}>
                  {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                </Text>
              </View>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: colors.blueTint }]} 
                onPress={() => handleOpenEdit(item)}
              >
                <Feather name="edit-2" size={15} color={colors.primary} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: isSuspended ? 'rgba(0, 85, 255, 0.1)' : colors.dangerTint }]} 
                onPress={() => handleToggleSuspend(item)}
              >
                <Feather name={isSuspended ? 'unlock' : 'lock'} size={15} color={isSuspended ? '#0055FF' : colors.danger} />
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: colors.dangerTint }]} 
                onPress={() => handleDeleteAdmin(item.id, item.full_name || 'Admin')}
              >
                <Feather name="trash-2" size={15} color={colors.danger} />
              </TouchableOpacity>
            </View>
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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => safeBack('/super-admin')}>
          <Feather name="arrow-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Admins Registry</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>System Administrators & Staff</Text>
        </View>
        <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={handleOpenAdd}>
          <Feather name="user-plus" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={admins}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={() => (
          !loading ? <Text style={[styles.emptyText, { color: colors.textMuted }]}>No admins found.</Text> : null
        )}
      />

      {/* View Details Modal */}
      <Modal visible={detailsModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailsContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalHeader, { paddingHorizontal: 24, paddingTop: 20 }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Admin Dossier</Text>
              <TouchableOpacity onPress={() => setDetailsModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.detailsScroll}>
              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                {activeDetailsAdmin?.avatar_url ? (
                  <OptimizedImage source={activeDetailsAdmin.avatar_url} style={styles.detailAvatar} />
                ) : (
                  <View style={[styles.detailAvatar, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }]}>
                    <Feather name="user" size={40} color={colors.textMuted} />
                  </View>
                )}
                <Text style={[styles.detailNameText, { color: colors.textPrimary }]}>{activeDetailsAdmin?.full_name}</Text>
                <Text style={[styles.detailRoleText, { color: colors.primary }]}>{String(activeDetailsAdmin?.role).toUpperCase()}</Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Email address</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{activeDetailsAdmin?.email}</Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Phone Contact</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{activeDetailsAdmin?.phone || 'Not provided'}</Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Assigned Campus</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                  {activeDetailsAdmin?.admins?.[0]?.colleges?.college_name || 'Global Access'}
                </Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Campus Code</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                  {activeDetailsAdmin?.admins?.[0]?.colleges?.college_code || 'ALL'}
                </Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Member Since</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                  {activeDetailsAdmin?.created_at ? new Date(activeDetailsAdmin.created_at).toLocaleDateString() : 'N/A'}
                </Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Last Session Login</Text>
                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                  {(() => {
                    const rawLast = activeDetailsAdmin?.last_login || (activeDetailsAdmin as any)?.last_sign_in_at;
                    if (rawLast) return new Date(rawLast).toLocaleString();
                    if (activeDetailsAdmin?.id && activeDetailsAdmin.id === currentUser?.id) {
                      return 'Active Now';
                    }
                    const updatedAt = (activeDetailsAdmin as any)?.updated_at;
                    const createdAt = activeDetailsAdmin?.created_at;
                    if (updatedAt && (!createdAt || Math.abs(new Date(updatedAt).getTime() - new Date(createdAt).getTime()) > 5000)) {
                      return new Date(updatedAt).toLocaleString();
                    }
                    return 'Never logged in';
                  })()}
                </Text>
              </View>

              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Registry Status</Text>
                <Text style={[styles.detailValue, { color: activeDetailsAdmin?.is_active === false ? colors.danger : '#0055FF' }]}>
                  {activeDetailsAdmin?.is_active === false ? 'SUSPENDED' : 'ACTIVE'}
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add / Edit Admin Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalHeader, { paddingHorizontal: 20 }]}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{isEditing ? 'Modify Admin' : 'Register Admin'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={{ paddingHorizontal: 20, paddingTop: 10 }}>
              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Full Name</Text>
              <TextInput 
                style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                placeholder="e.g. Dr. Ramesh Kumar"
                placeholderTextColor={colors.inputPlaceholder}
                value={fullName}
                onChangeText={setFullName}
              />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Email Address</Text>
              <TextInput 
                style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                placeholder="e.g. principal@college.edu"
                placeholderTextColor={colors.inputPlaceholder}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!isEditing} // Email edits are restricted for auth safety
              />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Phone number</Text>
              <TextInput 
                style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                placeholder="e.g. +91 9876543210"
                placeholderTextColor={colors.inputPlaceholder}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />

              {!isEditing && (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Password</Text>
                  <TextInput 
                    style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    placeholder="Temporary login password"
                    placeholderTextColor={colors.inputPlaceholder}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                  />
                </>
              )}

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>System Role</Text>
              <View style={styles.roleGroup}>
                {(['inst_admin', 'admin', 'super_admin'] as const).map(r => (
                  <TouchableOpacity 
                    key={r}
                    style={[styles.roleSelectBtn, { backgroundColor: colors.surface, borderColor: colors.border }, role === r && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                    onPress={() => setRole(r)}
                  >
                    <Text style={[styles.roleSelectText, { color: colors.textSecondary }, role === r && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                      {r === 'inst_admin' ? 'CAMPUS ADMIN' : r.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {(role === 'inst_admin' || role === 'admin') && (
                <View style={{ marginBottom: 20 }}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Assign College *</Text>
                  
                  {/* Selected College Card */}
                  {selectedCollege ? (
                    <View style={styles.selectedCollegeCard}>
                      <Feather name="check-circle" size={18} color="#0055FF" />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.selectedCollegeName, { color: colors.textPrimary }]}>{selectedCollege.college_name}</Text>
                        <Text style={styles.selectedCollegeCode}>CODE: {selectedCollege.college_code}</Text>
                      </View>
                      <TouchableOpacity onPress={() => setSelectedCollege(null)}>
                        <Feather name="x" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.searchContainer}>
                      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', padding: 8 }}>
                        <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled>
                          {colleges.map((item) => (
                            <TouchableOpacity 
                              key={item.id} 
                              style={[styles.dropdownRow, { borderBottomColor: colors.border }]} 
                              onPress={() => handleSelectCollege(item)}
                            >
                              <Text style={[styles.dropdownRowText, { color: colors.textPrimary }]}>
                                {item.college_name} ({item.college_code})
                              </Text>
                              <Text style={[styles.dropdownSubtext, { color: colors.textSecondary }]}>
                                Ranking: #{item.ranking || 'Unranked'} • {item.location || 'No Location'}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={[styles.modalBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={[styles.cancelBtnText, { color: colors.textPrimary }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                  onPress={handleSaveAdmin}
                  disabled={actionLoading}
                >
                  {actionLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.confirmBtnText}>{isEditing ? 'Save' : 'Register'}</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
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
  addBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 20, paddingBottom: 120, gap: 16 },
  
  card: { padding: 18, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatarContainer: { width: 48, height: 48, borderRadius: 14, overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  iconBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  adminName: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  adminEmail: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  adminCollegeText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4 },
  
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 12 },
  badgeRow: { flexDirection: 'row', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  
  actionRow: { flexDirection: 'row', gap: 6 },
  actionBtn: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emptyText: { textAlign: 'center', marginTop: 40, fontSize: 14, fontFamily: FONT_FAMILY.body },

  // Details Modal
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  detailsContent: { width: '88%', maxHeight: '80%', borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  detailsScroll: { padding: 24 },
  detailAvatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 12, resizeMode: 'cover' },
  detailNameText: { fontSize: 20, fontFamily: FONT_FAMILY.heading },
  detailRoleText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginTop: 4, letterSpacing: 0.5 },
  detailRow: { paddingVertical: 10, borderBottomWidth: 1 },
  detailLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4 },

  // Modal Input styles
  modalContent: { width: '90%', maxHeight: '85%', paddingVertical: 20, borderRadius: 22, borderWidth: 1 },
  modalTitle: { fontSize: 19, fontFamily: FONT_FAMILY.heading },
  fieldLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 6, letterSpacing: 0.5 },
  modalInput: { height: 46, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, marginBottom: 16 },
  
  roleGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  roleSelectBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  roleSelectText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  
  // Autocomplete College Styles
  searchContainer: { position: 'relative', zIndex: 10 },
  dropdownRow: { padding: 12, borderBottomWidth: 1 },
  dropdownRowText: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  dropdownSubtext: { fontSize: 11, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  
  selectedCollegeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 85, 255, 0.08)', borderWidth: 1, borderColor: 'rgba(0, 85, 255, 0.25)', padding: 12, borderRadius: 14 },
  selectedCollegeName: { fontSize: 13, fontFamily: FONT_FAMILY.subheading },
  selectedCollegeCode: { color: '#0055FF', fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginTop: 2 },

  modalActions: { flexDirection: 'row', gap: 12, marginVertical: 20 },
  modalBtn: { flex: 1, height: 48, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold },
  confirmBtnText: { color: '#FFF', fontSize: 14, fontFamily: FONT_FAMILY.bodyBold }
});
