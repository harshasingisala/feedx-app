import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Linking, Platform } from 'react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { adminDeleteOpportunity, adminListOpportunities, adminUpsertOpportunity } from '@/services/supabaseService';
import Animated, { FadeInDown, FadeInRight, Layout } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface OpportunityItem {
  id: string;
  title: string;
  company: string;
  type: string;
  stipend: string;
  deadline: string;
  eligible_branches: string;
  apply_link: string;
  description: string;
}

export default function PlacementHub() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const PREDEFINED_OPP_TYPES = ['Full-time', 'Internship', 'Part-time', 'Workshop', 'Hackathon', 'Other'];
  const [selectedOppType, setSelectedOppType] = useState('Full-time');
  const [customOppType, setCustomOppType] = useState('');
  const [form, setForm] = useState({ 
    id: '', title: '', company: '', type: 'Full-time', 
    stipend: '', deadline: '', 
    eligible_branches: 'All', 
    apply_link: '', description: ''
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await adminListOpportunities(user?.college_id);
      setItems((data as any) || []);
    } catch (e: any) {
      console.log('Placement Sync Error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    // Real-time Corporate Sync
    const channel = supabase.channel('placement-sync-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'opportunities' }, loadData)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user?.college_id]);

  const handleSave = async () => {
    if (!form.title.trim() || !form.company.trim()) {
      FeedxAlert.alert('Incomplete Draft', 'Position and Company are mandatory for placement sync.');
      return;
    }
    const finalType = selectedOppType === 'Other' ? customOppType.trim() : selectedOppType;
    if (selectedOppType === 'Other' && !finalType) {
      FeedxAlert.alert('Validation Error', 'Please specify the custom opportunity category.');
      return;
    }

    setSyncing(true);
    try {
      await adminUpsertOpportunity({
        id: form.id || undefined,
        title: form.title.trim(),
        company: form.company.trim(),
        type: finalType || 'Full-time',
        stipend: form.stipend.trim(),
        deadline: form.deadline || null,
        eligible_branches: [form.eligible_branches],
        apply_link: form.apply_link.trim() || null,
        description: form.description.trim(),
        college_id: user?.college_id || null,
      });
      FeedxAlert.alert('Corporate Sync Success', 'Career opportunity successfully published to student feed.');
      setForm({ id: '', title: '', company: '', type: 'Full-time', stipend: '', deadline: '', eligible_branches: 'All', apply_link: '', description: '' });
      setSelectedOppType('Full-time');
      setCustomOppType('');
      loadData();
    } catch (e: any) {
      FeedxAlert.alert('Sync Failed', e.message);
    } finally {
      setSyncing(false);
    }
  };

  const setFromRow = (row: OpportunityItem) => {
    const isPredefined = PREDEFINED_OPP_TYPES.filter(t => t !== 'Other').includes(row.type);
    setSelectedOppType(isPredefined ? row.type : 'Other');
    setCustomOppType(isPredefined ? '' : row.type);
    setForm({
      id: row.id,
      title: row.title || '',
      company: row.company || '',
      type: row.type || 'Full-time',
      stipend: row.stipend || '',
      deadline: row.deadline || '',
      eligible_branches: Array.isArray(row.eligible_branches) ? row.eligible_branches[0] : 'All',
      apply_link: row.apply_link || '',
      description: row.description || ''
    });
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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)/admin')}>
           <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
           <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Placement Cell</Text>
           <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={[styles.statusText, { color: colors.textMuted }]}>CORPORATE GRID ENCRYPTED</Text>
           </View>
        </View>
        <View style={[styles.logoBox, { backgroundColor: colors.orangeTint }]}>
           <MaterialCommunityIcons name="briefcase-check" size={24} color={colors.orangeDark} />
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={loadData}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown} style={styles.formSection}>
            <View style={[styles.composerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.composerHeader}>
                 <Text style={[styles.composerLabel, { color: colors.primary }]}>OPPORTUNITY COMPOSER</Text>
                 <View style={[styles.composerLine, { backgroundColor: colors.border }]} />
              </View>
              
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Position Title</Text>
                <TextInput 
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                  value={form.title} 
                  onChangeText={t => setForm(f => ({ ...f, title: t }))} 
                  placeholder="E.g. SDE-1 / Machine Learning Intern" 
                  placeholderTextColor={colors.inputPlaceholder} 
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Opportunity Category / Type</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: selectedOppType === 'Other' ? 12 : 0 }}>
                  {PREDEFINED_OPP_TYPES.map(type => (
                    <TouchableOpacity
                      key={type}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 999,
                        backgroundColor: selectedOppType === type ? colors.activeBlueLens : colors.surface,
                        borderWidth: 1,
                        borderColor: selectedOppType === type ? colors.primary : colors.border
                      }}
                      onPress={() => setSelectedOppType(type)}
                    >
                      <Text style={{ color: selectedOppType === type ? colors.primary : colors.textSecondary, fontSize: 12, fontFamily: FONT_FAMILY.bodyBold }}>
                        {type}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {selectedOppType === 'Other' && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={[styles.label, { color: colors.primary }]}>Specify Opportunity Category *</Text>
                    <TextInput 
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                      value={customOppType} 
                      onChangeText={setCustomOppType} 
                      placeholder="e.g. Fellowship, Research, Apprenticeship" 
                      placeholderTextColor={colors.inputPlaceholder} 
                    />
                  </View>
                )}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Company & Remuneration</Text>
                <View style={styles.inputGrid}>
                   <TextInput 
                    style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.company} 
                    onChangeText={t => setForm(f => ({ ...f, company: t }))} 
                    placeholder="Company Name" 
                    placeholderTextColor={colors.inputPlaceholder} 
                  />
                  <TextInput 
                    style={[styles.input, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                    value={form.stipend} 
                    onChangeText={t => setForm(f => ({ ...f, stipend: t }))} 
                    placeholder="Salary / Stipend" 
                    placeholderTextColor={colors.inputPlaceholder} 
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Detailed Description</Text>
                <TextInput 
                  style={[styles.input, styles.areaInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                  value={form.description} 
                  onChangeText={t => setForm(f => ({ ...f, description: t }))} 
                  placeholder="Responsibilities & Eligibility..." 
                  placeholderTextColor={colors.inputPlaceholder} 
                  multiline 
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Application Link (URL)</Text>
                <TextInput 
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                  value={form.apply_link} 
                  onChangeText={t => setForm(f => ({ ...f, apply_link: t }))} 
                  placeholder="https://career.link" 
                  placeholderTextColor={colors.inputPlaceholder} 
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Valid Till / Deadline (YYYY-MM-DD)</Text>
                <TextInput 
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} 
                  value={form.deadline} 
                  onChangeText={t => setForm(f => ({ ...f, deadline: t }))} 
                  placeholder="YYYY-MM-DD (e.g. 2026-08-31)" 
                  placeholderTextColor={colors.inputPlaceholder} 
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={handleSave} disabled={syncing}>
                 {syncing ? <ActivityIndicator color="#FFF" size="small" /> : (
                   <Text style={styles.primaryButtonText}>PUBLISH CAREER HUB</Text>
                 )}
              </TouchableOpacity>
            </View>

            <View style={styles.historyHeader}>
               <Text style={[styles.historyTitle, { color: colors.textMuted }]}>LIVE CAREER TRACKER</Text>
               <View style={[styles.historyLine, { backgroundColor: colors.border }]} />
            </View>
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInRight.delay(index * 50)} style={styles.itemCardContainer}>
            <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
               <View style={[styles.iconCircle, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                  <Text style={[styles.iconText, { color: colors.orangeDark }]}>{(item.company || 'C')[0]}</Text>
               </View>
               <View style={styles.itemInfo}>
                  <View style={styles.cardHeader}>
                     <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                     <View style={[styles.typeBadge, { backgroundColor: colors.blueTint }]}>
                        <Text style={[styles.typeText, { color: colors.primary }]}>{item.type}</Text>
                     </View>
                  </View>
                  <Text style={[styles.itemCompany, { color: colors.textSecondary }]}>{item.company} • {item.stipend || 'Competitive'}</Text>
                  <View style={styles.itemFooter}>
                     <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                        <View style={[styles.targetPill, { backgroundColor: colors.surface }]}>
                           <Feather name="users" size={10} color={colors.textMuted} style={{ marginRight: 4 }} />
                           <Text style={[styles.targetText, { color: colors.textSecondary }]}>{Array.isArray(item.eligible_branches) ? item.eligible_branches[0] : 'Open'}</Text>
                        </View>
                        {item.deadline && (
                           <View style={[styles.targetPill, { backgroundColor: colors.dangerTint }]}>
                              <Feather name="clock" size={10} color={colors.danger} style={{ marginRight: 4 }} />
                              <Text style={[styles.targetText, { color: colors.danger }]}>Till: {item.deadline}</Text>
                           </View>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                         <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.blueTint }]} onPress={() => setFromRow(item)}>
                           <Feather name="edit-3" size={14} color={colors.primary} />
                        </TouchableOpacity>
                        {item.apply_link && (
                          <TouchableOpacity 
                            style={[styles.editBtn, { backgroundColor: colors.blueTint }]} 
                            onPress={() => Linking.openURL(item.apply_link)}
                          >
                             <Feather name="external-link" size={14} color={colors.primary} />
                          </TouchableOpacity>
                        )}
                      </View>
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
  formSection: { padding: 20 },
  composerCard: { padding: 20, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  composerHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  composerLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1.2 },
  composerLine: { flex: 1, height: 1 },
  inputGrid: { flexDirection: 'row', gap: 12 },
  field: { marginBottom: 16 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.8 },
  input: { height: 48, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  areaInput: { height: 84, textAlignVertical: 'top', paddingTop: 14, borderRadius: 18 },
  primaryButton: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryButtonText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 14, letterSpacing: 0.8 },
  historyHeader: { marginTop: 28, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  historyTitle: { fontSize: 12, fontFamily: FONT_FAMILY.subheading, letterSpacing: 1.4 },
  historyLine: { flex: 1, height: 1 },
  listContent: { paddingBottom: 120 },
  itemCardContainer: { marginHorizontal: 20, marginBottom: 12 },
  itemCard: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20, borderWidth: 1, gap: 14 },
  iconCircle: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  iconText: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  itemInfo: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 },
  itemTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, flex: 1 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  typeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  itemCompany: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  targetPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  targetText: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold },
  editBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }
});
