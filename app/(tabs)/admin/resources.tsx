import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Modal, Platform } from 'react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { adminDeleteNote, adminListNotes, adminUpsertNote, uploadResourceFile, adminListColleges } from '@/services/supabaseService';
import Animated, { FadeInDown, FadeInRight, Layout } from 'react-native-reanimated';
import * as DocumentPicker from 'expo-document-picker';
import AdminFilter from '../../../components/admin/AdminFilter';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';



interface ResourceItem {
  id: string;
  title: string;
  file_url: string;
  type: string;
  college_id?: string | null;
  uploaded_by?: string;
}

export default function MaterialRegistry() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const PREDEFINED_TYPES = ['Previous Paper', 'Notes', 'Syllabus', 'Lab Manual', 'Reference Book', 'Other'];
  const [selectedType, setSelectedType] = useState('Previous Paper');
  const [customType, setCustomType] = useState('');
  const [form, setForm] = useState({
    id: '', title: '', type: 'Previous Paper', file_url: ''
  });

  const isSuperAdmin = String(user?.role || '').trim().toLowerCase() === 'super_admin';
  const effectiveCollegeId = user?.college_id || null;

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await adminListNotes(effectiveCollegeId || undefined);
      setItems(data || []);
    } catch (e: any) {
      console.log('Resource load error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    // Real-time Asset Sync
    const channelName = `material-registry-rt-${effectiveCollegeId || 'all'}-${Date.now()}`;
    const channel = supabase.channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resources', ...(effectiveCollegeId ? { filter: `college_id=eq.${effectiveCollegeId}` } : {}) }, loadData)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [effectiveCollegeId]);

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
      if (!result.canceled && result.assets && result.assets[0]) {
        setUploading(true);
        const file = result.assets[0];
        const publicUrl = await uploadResourceFile(file.uri, file.name, file.mimeType);
        setForm((f: any) => ({ ...f, file_url: publicUrl }));
        FeedxAlert.alert('Cloud Sync Success', 'Document successfully hosted on encrypted storage.');
      }
    } catch (e: any) {
      FeedxAlert.alert('Sync Error', e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.file_url.trim()) {
      FeedxAlert.alert('Registry Error', 'Asset Title and File Source are mandatory.');
      return;
    }
    const finalType = selectedType === 'Other' ? customType.trim() : selectedType;
    if (selectedType === 'Other' && !finalType) {
      FeedxAlert.alert('Validation Error', 'Please specify the custom resource type.');
      return;
    }

    setLoading(true);
    try {
      await adminUpsertNote({
        id: form.id || undefined,
        title: form.title.trim(),
        file_url: form.file_url.trim(),
        type: finalType || 'Notes',
        college_id: effectiveCollegeId || null,
        uploaded_by: user?.id,
      });
      FeedxAlert.alert('Asset Live', 'Resource successfully published to institutional library.');
      setForm({ id: '', title: '', type: 'Notes', file_url: '' });
      setSelectedType('Previous Paper');
      setCustomType('');
      loadData();
    } catch (e: any) {
      FeedxAlert.alert('Publication Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    FeedxAlert.alert('Delete Resource', 'Are you sure you want to remove this academic asset?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminDeleteNote(id, user?.college_id);
            FeedxAlert.alert('Removed', 'Resource deleted from campus library.');
            loadData();
          } catch (e: any) {
            FeedxAlert.alert('Delete Error', e.message);
          }
        },
      },
    ]);
  };

  const setFromRow = (row: ResourceItem) => {
    const isPredefined = PREDEFINED_TYPES.filter(t => t !== 'Other').includes(row.type);
    setSelectedType(isPredefined ? row.type : 'Other');
    setCustomType(isPredefined ? '' : row.type);
    setForm({
      id: row.id,
      title: row.title || '',
      type: row.type || 'Notes',
      file_url: row.file_url || ''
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
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Previous Papers</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <Text style={[styles.statusText, { color: colors.textMuted }]}>QUESTION PAPERS & MATERIALS</Text>
          </View>
        </View>
        <View style={[styles.logoBox, { backgroundColor: colors.blueTint }]}>
          <MaterialCommunityIcons name="layers-triple" size={24} color={colors.primary} />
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
                <Text style={[styles.composerLabel, { color: colors.primary }]}>NEW ASSET COMPOSER</Text>
                <View style={[styles.composerLine, { backgroundColor: colors.border }]} />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Asset Heading</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.title}
                  onChangeText={t => setForm(f => ({ ...f, title: t }))}
                  placeholder="E.g. Unit 4: Neural Networks"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Asset Type</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: selectedType === 'Other' ? 12 : 0 }}>
                  {PREDEFINED_TYPES.map(type => (
                    <TouchableOpacity
                      key={type}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 999,
                        backgroundColor: selectedType === type ? colors.activeBlueLens : colors.surface,
                        borderWidth: 1,
                        borderColor: selectedType === type ? colors.primary : colors.border
                      }}
                      onPress={() => setSelectedType(type)}
                    >
                      <Text style={{ color: selectedType === type ? colors.primary : colors.textSecondary, fontSize: 12, fontFamily: FONT_FAMILY.bodyBold }}>
                        {type}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {selectedType === 'Other' && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={[styles.label, { color: colors.primary }]}>Specify Resource Type *</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                      value={customType}
                      onChangeText={setCustomType}
                      placeholder="e.g. Lab Manual, Blueprint, Case Study"
                      placeholderTextColor={colors.inputPlaceholder}
                    />
                  </View>
                )}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>File Source (Cloud Hosting)</Text>
                <View style={styles.uploadRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    value={form.file_url}
                    onChangeText={t => setForm(f => ({ ...f, file_url: t }))}
                    placeholder="https://cloud.feedx.app/..."
                    placeholderTextColor={colors.inputPlaceholder}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity style={[styles.uploadBtn, { backgroundColor: colors.primary }]} onPress={handlePickFile} disabled={uploading}>
                    {uploading ? <ActivityIndicator color="#FFF" size="small" /> : <Feather name="upload-cloud" size={20} color="#FFF" />}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={handleSave}>
                <Text style={styles.primaryButtonText}>PUBLISH ASSET</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.historyHeader}>
              <Text style={[styles.historyTitle, { color: colors.textMuted }]}>VAULT LOG</Text>
              <View style={[styles.historyLine, { backgroundColor: colors.border }]} />
            </View>
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInRight.delay(index * 50)} style={styles.itemCardContainer}>
            <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.iconCircle, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                <Feather name={item.type?.toLowerCase().includes('paper') ? 'file-text' : 'book-open'} size={20} color={colors.primary} />
              </View>
              <View style={styles.itemInfo}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  <View style={[styles.typeBadge, { backgroundColor: colors.blueTint }]}>
                    <Text style={[styles.typeText, { color: colors.primary }]}>{item.type || 'Notes'}</Text>
                  </View>
                </View>
                <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>Global Academic Resource</Text>
                <View style={styles.itemFooter}>
                  <View style={[styles.targetPill, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.targetText, { color: colors.textMuted }]}>{item.college_id ? 'CAMPUS ACCESS' : 'GLOBAL ACCESS'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.blueTint }]} onPress={() => setFromRow(item)}>
                      <Feather name="edit-3" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.dangerTint }]} onPress={() => handleDelete(item.id)}>
                      <Feather name="trash-2" size={16} color={colors.danger} />
                    </TouchableOpacity>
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
  field: { marginBottom: 16 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.8 },
  input: { height: 48, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  uploadRow: { flexDirection: 'row' },
  uploadBtn: { width: 54, height: 48, borderTopRightRadius: 24, borderBottomRightRadius: 24, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryButtonText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 14, letterSpacing: 0.8 },
  historyHeader: { marginTop: 28, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  historyTitle: { fontSize: 12, fontFamily: FONT_FAMILY.subheading, letterSpacing: 1.4 },
  historyLine: { flex: 1, height: 1 },
  listContent: { paddingBottom: 120 },
  itemCardContainer: { marginHorizontal: 20, marginBottom: 12 },
  itemCard: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20, borderWidth: 1, gap: 14 },
  iconCircle: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  itemInfo: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 },
  itemTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, flex: 1 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  typeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  itemMeta: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  targetPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  targetText: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold },
  editBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
