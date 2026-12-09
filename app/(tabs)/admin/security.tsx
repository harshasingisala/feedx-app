import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';

interface UserIdentity {
  id: string;
  email: string;
  role: string;
  full_name?: string;
  created_at?: string;
}

export default function SecurityConsole() {
  const router = useRouter();
  const { user, booting } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isSuperAdmin = isSuperAdminRole(user);
  const [users, setUsers] = useState<UserIdentity[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (booting) return;
    if (!user || !isSuperAdmin) {
      FeedxAlert.alert('Access Denied', 'Super Admin privileges are required for Security Console.');
      router.replace('/(tabs)/admin');
    }
  }, [booting, user, isSuperAdmin, router]);

  const loadData = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      // Fetch user identities from users table
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setUsers(data || []);
    } catch (e: any) {
      console.log('Security Load Error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (booting || !isSuperAdmin) return;
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    // Real-time Identity Matrix Sync
    const channel = supabase.channel(`security-matrix-rt-${Date.now()}`)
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

  const handleUpdateRole = async (userId: string, newRole: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ role: newRole })
        .eq('id', userId);

      if (error) throw error;
      FeedxAlert.alert('Privilege Escalation', `User role successfully migrated to ${newRole.toUpperCase()}.`);
      loadData();
    } catch (e: any) {
      FeedxAlert.alert('Security Violation', e.message);
    } finally {
      setLoading(false);
    }
  };

  const filtered = users.filter(u => 
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  if (booting || !user || !isSuperAdmin) {
    return null;
  }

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
        <View style={styles.headerInfo}>
           <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Security Console</Text>
           <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={[styles.statusText, { color: colors.textMuted }]}>ROOT ACCESS AUTHORIZED</Text>
           </View>
        </View>
        <View style={[styles.logoBox, { backgroundColor: colors.blueTint }]}>
           <MaterialCommunityIcons name="shield-lock" size={24} color={colors.primary} />
        </View>
      </View>

      <FlashList
        data={filtered}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={loadData}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown} style={styles.formSection}>
            <View style={styles.searchSection}>
               <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="shield" size={18} color={colors.textMuted} />
                  <TextInput 
                    style={[styles.searchInput, { color: colors.textPrimary }]} 
                    placeholder="Search Identity Matrix..." 
                    placeholderTextColor={colors.inputPlaceholder}
                    value={search}
                    onChangeText={setSearch}
                  />
               </View>
            </View>
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInRight.delay(index * 50)} style={styles.itemCardContainer}>
            <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
               <View style={[styles.iconCircle, { backgroundColor: isAdminRole(item.role) ? colors.orangeTint : colors.blueTint, borderColor: isAdminRole(item.role) ? colors.orange : colors.activeBlueLens }]}>
                  <MaterialCommunityIcons 
                    name={item.role === 'admin' ? 'account-tie' : 'account'} 
                    size={22} 
                    color={item.role === 'admin' ? colors.orangeDark : colors.primary} 
                  />
               </View>
                <View style={styles.itemInfo}>
                  <View style={styles.cardHeader}>
                     <Text style={[styles.itemTitle, { flex: 1, marginRight: 8, color: colors.textPrimary }]} numberOfLines={1}>{item.full_name || 'Generic Identity'}</Text>
                     <View style={[styles.roleBadge, { backgroundColor: isAdminRole(item.role) ? colors.orangeTint : colors.blueTint }]}>
                        <Text style={[styles.roleText, { color: isAdminRole(item.role) ? colors.orangeDark : colors.primary }]}>{item.role?.toUpperCase()}</Text>
                     </View>
                  </View>
                  <Text style={[styles.itemMeta, { color: colors.textSecondary }]} numberOfLines={1}>{item.email}</Text>
                  <View style={styles.itemFooter}>
                     <TouchableOpacity 
                       style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} 
                       onPress={() => {
                         if (isSuperAdminRole(item.role)) {
                           FeedxAlert.alert('Protected Account', 'Super Admin roles must be modified in the Super Admin Console.');
                           return;
                         }
                         const nextRole = isAdminRole(item.role) ? 'student' : 'admin';
                         FeedxAlert.alert('Confirm Authority', `Modify access level to ${nextRole.toUpperCase()}?`, [
                           { text: 'Cancel', style: 'cancel' },
                           { text: 'Authorize', onPress: () => handleUpdateRole(item.id, nextRole) }
                         ]);
                       }}
                     >
                        <Feather name="refresh-cw" size={14} color={colors.primary} />
                        <Text style={[styles.actionText, { color: colors.textSecondary }]}>TOGGLE ROLE</Text>
                     </TouchableOpacity>
                  </View>
               </View>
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
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0055FF' },
  statusText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1 },
  logoBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  formSection: { paddingHorizontal: 20, paddingTop: 8 },
  searchSection: { marginTop: 8, marginBottom: 16 },
  searchBox: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderWidth: 1 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, fontFamily: FONT_FAMILY.body },
  listContent: { paddingBottom: 120 },
  itemCardContainer: { marginHorizontal: 20, marginBottom: 12 },
  itemCard: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20, borderWidth: 1, gap: 14 },
  iconCircle: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  itemInfo: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  itemTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  roleText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  itemMeta: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  itemFooter: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, gap: 6 },
  actionText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 }
});
