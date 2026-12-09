import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { uploadResourceFile } from '@/services/supabaseService';
import { supabase } from '@/lib/supabase';
import Animated, { FadeInDown, FadeInRight, Layout } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface CollegeItem {
  id: string;
  name: string;
  location: string;
  placements: string;
  rating: string | number;
  website: string;
  brochure_url: string;
}

export default function AdminCollegesScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [items, setItems] = useState<CollegeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    id: '', name: '', location: '', placements: '', rating: '4.5', website: '', brochure_url: ''
  });

  const setFormRow = (item: CollegeItem) => {
    setForm({
      id: item.id || '',
      name: item.name || '',
      location: item.location || '',
      placements: item.placements || '',
      rating: String(item.rating || '4.5'),
      website: item.website || '',
      brochure_url: item.brochure_url || '',
    });
  };

  const isCollegeAdmin = !!user?.college_id;
  const isSuperAdmin = String(user?.role || '').trim().toLowerCase() === 'super_admin';

  useEffect(() => {
    if (user && !isSuperAdmin) {
      FeedxAlert.alert('Permission Denied', 'College Profile management is reserved for Super Administrators.');
      router.replace('/(tabs)/admin');
    }
  }, [user, isSuperAdmin]);

  const loadItems = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      let query = supabase.from('colleges').select('*');
      if (user?.college_id) {
        query = query.eq('id', user.college_id);
      }
      const { data, error } = await query.order('name');
      if (error) throw error;
      setItems(data || []);
    } catch (e: any) {
      console.log('Colleges load error', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    const timer = setTimeout(() => {
      loadItems();
    }, 0);

    const channel = supabase.channel(`admin-colleges-realtime-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'colleges' },
        () => {
          loadItems();
        }
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user?.college_id, isSuperAdmin]);

  useEffect(() => {
    if (isCollegeAdmin && items.length > 0) {
      const myCol = items[0];
      const timer = setTimeout(() => {
        setForm({
          id: myCol.id,
          name: myCol.name,
          location: myCol.location,
          placements: myCol.placements || '',
          rating: String(myCol.rating || '4.5'),
          website: myCol.website || '',
          brochure_url: myCol.brochure_url || '',
        });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [items, isCollegeAdmin]);

  if (!user || !isSuperAdmin) {
    return null;
  }

  const handlePickBrochure = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
      if (!result.canceled && result.assets && result.assets[0]) {
        setUploading(true);
        const file = result.assets[0];
        const fileName = `brochure_${Date.now()}_${file.name}`;
        const url = await uploadResourceFile(file.uri, fileName, 'application/pdf');
        setForm(f => ({ ...f, brochure_url: url }));
        FeedxAlert.alert('Uploaded', 'Brochure uploaded successfully.');
      }
    } catch (e: any) {
      FeedxAlert.alert('Upload Failed', e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      return FeedxAlert.alert('Validation Error', 'College Name is required.');
    }
    setSyncing(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        location: form.location.trim(),
        placements: form.placements.trim(),
        rating: parseFloat(form.rating) || 4.5,
        website: form.website.trim(),
        brochure_url: form.brochure_url.trim(),
      };
      // Only include id if it exists (meaning it's an update), otherwise omit for auto-generation
      if (form.id && form.id.trim() !== '') {
        payload.id = form.id;
      }

      const { error } = await supabase.from('colleges').upsert(payload);
      if (error) throw error;

      FeedxAlert.alert('Success', 'College profile updated successfully!');
      if (!isCollegeAdmin) {
        setForm({ id: '', name: '', location: '', placements: '', rating: '4.5', website: '', brochure_url: '' });
      }
      loadItems();
    } catch (e: any) {
      FeedxAlert.alert('Save Failed', e.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (isCollegeAdmin) {
      return FeedxAlert.alert('Permission Denied', 'College Admins cannot delete institutions.');
    }
    FeedxAlert.alert('Delete College', 'Are you sure? This will delete all branches, students, and materials associated with this college.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setLoading(true);
          try {
            const { error } = await supabase.from('colleges').delete().eq('id', id);
            if (error) throw error;
            loadItems();
          } catch (e: any) {
            FeedxAlert.alert('Failed', e.message);
          } finally {
            setLoading(false);
          }
        }
      },
    ]);
  };

  const renderEditorForm = () => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
        {isCollegeAdmin ? 'Edit College Profile' : 'Institution Editor'}
      </Text>

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.textMuted }]}>College Name</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }, isCollegeAdmin && styles.disabledInput]}
          value={form.name}
          onChangeText={t => setForm(f => ({ ...f, name: t }))}
          placeholder="e.g. Govt Polytechnic"
          placeholderTextColor={colors.inputPlaceholder}
          editable={!isCollegeAdmin}
        />
      </View>

      <View style={styles.inputGrid}>
        <View style={styles.inputWrapper}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Location</Text>
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={form.location} onChangeText={t => setForm(f => ({ ...f, location: t }))} placeholder="City, State" placeholderTextColor={colors.inputPlaceholder} />
        </View>
        <View style={styles.inputWrapper}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Rating</Text>
          <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={form.rating} onChangeText={t => setForm(f => ({ ...f, rating: t }))} placeholder="4.5" placeholderTextColor={colors.inputPlaceholder} keyboardType="numeric" />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Placements Overview</Text>
        <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={form.placements} onChangeText={t => setForm(f => ({ ...f, placements: t }))} placeholder="High placement records..." placeholderTextColor={colors.inputPlaceholder} />
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Website / URL</Text>
        <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={form.website} onChangeText={t => setForm(f => ({ ...f, website: t }))} placeholder="https://college.edu" placeholderTextColor={colors.inputPlaceholder} autoCapitalize="none" />
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.textMuted }]}>College Brochure (PDF)</Text>
        <View style={styles.uploadRow}>
          <TextInput style={[styles.input, { flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={form.brochure_url} onChangeText={t => setForm(f => ({ ...f, brochure_url: t }))} placeholder="https://..." placeholderTextColor={colors.inputPlaceholder} autoCapitalize="none" />
          <TouchableOpacity style={[styles.uploadTrigger, { backgroundColor: colors.primary }]} onPress={handlePickBrochure} disabled={uploading}>
            {uploading ? <ActivityIndicator color="#FFF" size="small" /> : <Feather name="file-plus" size={20} color="#FFF" />}
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={handleSave} disabled={syncing}>
        {syncing ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryButtonText}>Sync College Data</Text>}
      </TouchableOpacity>
    </View>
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
          <Feather name="chevron-left" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>College Profile</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>Manage Institution Details</Text>
        </View>
      </View>

      {isCollegeAdmin ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 96, 120) },
            isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {renderEditorForm()}
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id.toString()}
          refreshing={loading}
          onRefresh={loadItems}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Animated.View entering={FadeInDown} style={styles.headerContent}>
              {renderEditorForm()}
              <Text style={[styles.listTitle, { color: colors.textPrimary }]}>Registered Colleges</Text>
            </Animated.View>
          }
          renderItem={({ item, index }) => (
            <Animated.View entering={FadeInRight.delay(index * 100)} style={[styles.itemCardContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.itemCard}>
                <View style={styles.itemMain}>
                  <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.name}</Text>
                  <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>{item.location} • {item.rating} ⭐</Text>
                  {item.brochure_url && <Text style={styles.brochureTag}>Brochure Available</Text>}
                </View>
                <View style={styles.itemActions}>
                  <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.blueTint }]} onPress={() => setFormRow(item)}>
                    <Feather name="edit-3" size={16} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.dangerTint }]} onPress={() => handleDelete(item.id)}>
                    <Feather name="trash-2" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  headerSubtitle: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', letterSpacing: 1 },
  headerContent: { padding: 20 },
  card: { padding: 20, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  sectionTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 18 },
  field: { marginBottom: 16 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.6 },
  input: { height: 48, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  disabledInput: { opacity: 0.6 },
  scrollContent: { padding: 20, paddingBottom: 120 },
  inputGrid: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  inputWrapper: { flex: 1 },
  uploadRow: { flexDirection: 'row', alignItems: 'center' },
  uploadTrigger: { width: 54, height: 48, borderTopRightRadius: 24, borderBottomRightRadius: 24, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  primaryButtonText: { color: '#fff', fontFamily: FONT_FAMILY.bodyBold, fontSize: 15 },
  listTitle: { fontSize: 17, fontFamily: FONT_FAMILY.subheading, marginTop: 28, marginBottom: 8, marginLeft: 4 },
  listContent: { paddingBottom: 120 },
  itemCardContainer: { marginHorizontal: 20, marginBottom: 12, borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  itemCard: { flexDirection: 'row', padding: 18, alignItems: 'center' },
  itemMain: { flex: 1 },
  itemTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  itemMeta: { fontSize: 13, fontFamily: FONT_FAMILY.body, marginTop: 4 },
  brochureTag: { color: '#0055FF', fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginTop: 4 },
  itemActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }
});
