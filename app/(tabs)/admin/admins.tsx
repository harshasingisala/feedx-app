import { useEffect, useMemo, useRef, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { adminDeleteAdmin, adminListAdmins, adminUpsertAdmin, adminListColleges } from '@/services/supabaseService';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import { isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';

interface AdminRecord {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: string;
  college_id?: string;
  status?: string;
  last_sign_in_at?: string;
  created_at?: string;
  colleges?: { name: string };
}

export default function AdminRegistry() {
  const router = useRouter();
  const listRef = useRef<any>(null);
  const { user, booting } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isSuperAdmin = isSuperAdminRole(user);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ id: '', full_name: '', email: '', phone: '', college_id: '', role: 'inst_admin' });

  useEffect(() => {
    if (booting) return;
    if (!user || !isSuperAdmin) {
      FeedxAlert.alert('Access Denied', 'Super Admin privileges are required to manage administrators.');
      router.replace('/(tabs)/admin');
    }
  }, [booting, user, isSuperAdmin, router]);

  const loadData = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const data = await adminListAdmins();
      setAdmins(data || []);
      const cols = await adminListColleges();
      setColleges(cols || []);
    } catch (e: any) {
      console.log('Registry Error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (booting || !isSuperAdmin) return;
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    // Real-time Identity Sync
    const channel = supabase.channel('admin-registry-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, loadData)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [booting, isSuperAdmin]);

  if (booting || !user || !isSuperAdmin) {
    return null;
  }

  const handleDelete = async (id: string) => {
    setLoading(true);
    try {
      await adminDeleteAdmin(id);
      loadData();
    } catch (e: any) {
      FeedxAlert.alert('Delete Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.email || !form.full_name) {
      FeedxAlert.alert('Incomplete Identity', 'Email and Full Name are mandatory.');
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.from('users').upsert({
        id: form.id || undefined,
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        college_id: form.college_id || null,
        role: form.role,
      }).select('id').single();

      if (error) throw error;

      FeedxAlert.alert('Identity Synchronized', 'Admin record and details have been updated.');
      setForm({ id: '', full_name: '', email: '', phone: '', college_id: '', role: 'inst_admin' });
      loadData();
    } catch (e: any) {
      FeedxAlert.alert('Sync Failed', e.message);
    } finally {
      setLoading(false);
    }
  };

  const filtered = admins.filter(s => 
    s.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)/admin')}>
           <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
           <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Admin Registry</Text>
           <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={[styles.statusText, { color: colors.textMuted }]}>ENROLLMENT CHANNEL ACTIVE</Text>
           </View>
        </View>
        <TouchableOpacity
          style={[styles.importBtn, { backgroundColor: colors.primary }]}
          accessibilityLabel="New Admin"
          onPress={() => {
            setForm({ id: '', full_name: '', email: '', phone: '', college_id: '', role: 'inst_admin' });
            listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
          }}
        >
           <MaterialCommunityIcons name="account-plus" size={22} color="#FFF" />
        </TouchableOpacity>
      </View>

       <FlatList
        ref={listRef}
        data={filtered}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={loadData}
        initialNumToRender={8}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={false}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown} style={styles.formSection}>
            <View style={[styles.composerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.composerHeader}>
                 <Text style={[styles.composerLabel, { color: colors.primary }]}>IDENTITY COMPOSER</Text>
                 <View style={[styles.composerLine, { backgroundColor: colors.border }]} />
              </View>

              <View style={styles.inputGrid}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Email</Text>
                  <TextInput 
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.email} 
                    onChangeText={t => setForm(f => ({ ...f, email: t }))} 
                    placeholder="admin@college.edu" 
                    placeholderTextColor={colors.inputPlaceholder}
                    autoCapitalize="none"
                  />
                </View>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Full Name</Text>
                  <TextInput 
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.full_name} 
                    onChangeText={t => setForm(f => ({ ...f, full_name: t }))} 
                    placeholder="Full Name" 
                    placeholderTextColor={colors.inputPlaceholder}
                  />
                </View>
              </View>

              <View style={styles.inputGrid}>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Phone</Text>
                  <TextInput 
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.phone} 
                    onChangeText={t => setForm(f => ({ ...f, phone: t }))} 
                    placeholder="Optional" 
                    placeholderTextColor={colors.inputPlaceholder} 
                  />
                </View>
                <View style={[styles.field, { flex: 1 }]}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>College ID</Text>
                  <TextInput 
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.college_id} 
                    onChangeText={t => setForm(f => ({ ...f, college_id: t }))} 
                    placeholder="UUID" 
                    placeholderTextColor={colors.inputPlaceholder} 
                  />
                </View>
              </View>

              <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={handleSave}>
                <Text style={styles.primaryButtonText}>{form.id ? 'UPDATE ADMIN' : 'REGISTER ADMIN'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchSection}>
               <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="search" size={18} color={colors.textMuted} />
                  <TextInput 
                    style={[styles.searchInput, { color: colors.textPrimary }]} 
                    placeholder="Search Registry..." 
                    placeholderTextColor={colors.inputPlaceholder}
                    value={search}
                    onChangeText={setSearch}
                  />
               </View>
            </View>
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInRight.delay(index * 50)} style={styles.studentCardContainer}>
             <View style={[styles.studentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.avatarCircle, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                   <Text style={[styles.avatarText, { color: colors.primary }]}>{item.full_name?.[0]}</Text>
                </View>
                <View style={styles.studentInfo}>
                   <View style={styles.cardHeader}>
                      <Text style={[styles.studentName, { color: colors.textPrimary }]}>{item.full_name || 'No Name'}</Text>
                      <View style={[styles.yearBadge, { backgroundColor: colors.blueTint }]}>
                         <Text style={[styles.yearText, { color: colors.primary }]}>{item.role.toUpperCase()}</Text>
                      </View>
                   </View>
                   <Text style={[styles.studentMeta, { color: colors.textSecondary }]}>{item.colleges?.name || 'Global'} • {item.email}</Text>
                </View>
                <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.blueTint }]} onPress={() => setForm({
                  id: item.id,
                  full_name: item.full_name || '',
                  email: item.email || '',
                  phone: item.phone || '',
                  college_id: item.college_id || '',
                  role: item.role || 'inst_admin'
                })}>
                   <Feather name="edit-3" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.editBtn, { marginLeft: 8, backgroundColor: colors.dangerTint }]} onPress={() => handleDelete(item.id)}>
                   <Feather name="trash-2" size={18} color={colors.danger} />
                </TouchableOpacity>
             </View>
          </Animated.View>
        )}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0055FF' },
  statusText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1 },
  importBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  formSection: { padding: 20 },
  composerCard: { padding: 20, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  composerHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  composerLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1.2 },
  composerLine: { flex: 1, height: 1 },
  inputGrid: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  field: { marginBottom: 12 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.8 },
  input: { height: 48, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  primaryButton: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryButtonText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 14, letterSpacing: 0.8 },
  searchSection: { marginTop: 24, marginBottom: 12 },
  searchBox: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderWidth: 1 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, fontFamily: FONT_FAMILY.body },
  listContent: { paddingBottom: 120 },
  studentCardContainer: { marginHorizontal: 20, marginBottom: 12 },
  studentCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, borderWidth: 1, gap: 14 },
  avatarCircle: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  avatarText: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  studentInfo: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 },
  yearBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  yearText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  studentName: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, flex: 1 },
  studentMeta: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  editBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }
});
