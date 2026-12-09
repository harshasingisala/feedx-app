import React, { useEffect, useState, useMemo } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, Modal, Platform } from 'react-native';
import { COLORS, FONT_FAMILY, SHADOWS } from '@/constants/theme';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { adminDeleteTask, adminListTasks, adminUpsertTask, adminListStudents } from '@/services/supabaseService';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface StudentItem {
  id: string;
  roll_number: string;
  full_name: string;
  email: string;
  branch_id?: string;
  year?: number | string;
}

const AdminTasksScreen: React.FC = () => {
  const router = useRouter();
  const { user } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();

  const [tasks, setTasks] = useState<any[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Form State
  const [form, setForm] = useState({ id: '', user_id: '', title: '', deadline: '', description: '' });
  const [activeStudent, setActiveStudent] = useState<StudentItem | null>(null);
  const [taskTabFilter, setTaskTabFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Selector Modal State
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadTasksAndStudents = async () => {
    setLoading(true);
    try {
      const collegeId = user?.college_id;
      const [tData, sData] = await Promise.all([
        adminListTasks(collegeId),
        adminListStudents(collegeId)
      ]);
      setTasks(tData || []);
      setStudents(sData || []);
    } catch (e: any) {
      console.error('Error loading tasks/students:', e);
    } finally {
      setLoading(false);
    }
  };

  const isSuperAdmin = String(user?.role || '').trim().toLowerCase() === 'super_admin';

  useEffect(() => {
    if (user && !isSuperAdmin) {
      FeedxAlert.alert('Permission Denied', 'Task Registry is reserved for Super Administrators.');
      router.replace('/(tabs)/admin');
      return;
    }

    if (!user || !isSuperAdmin) return;
    const timer = setTimeout(() => {
      loadTasksAndStudents();
    }, 0);

    // Subscribe to task updates in real time
    const channel = supabase.channel(`admin-tasks-rt-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, loadTasksAndStudents)
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [user, isSuperAdmin]);

  // Filter students list in picker modal
  const searchedStudents = useMemo(() => {
    return students.filter(s =>
      s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.roll_number?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [students, searchQuery]);

  const displayedTasks = useMemo(() => {
    return tasks.filter(t => {
      if (taskTabFilter === 'completed') return Boolean(t.completed);
      if (taskTabFilter === 'pending') return !t.completed;
      return true;
    });
  }, [tasks, taskTabFilter]);

  if (!user || !isSuperAdmin) {
    return null;
  }

  const handleSave = async () => {
    if (!form.user_id || !form.title.trim()) {
      FeedxAlert.alert('Required Fields', 'Please select a student and enter a task title.');
      return;
    }

    setSyncing(true);
    try {
      const payload = {
        id: form.id || undefined,
        user_id: form.user_id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        deadline: form.deadline.trim() || null,
        completed: false
      };

      await adminUpsertTask(payload);
      FeedxAlert.alert('Success', 'Student task successfully allocated.');

      // Reset form
      setForm({ id: '', user_id: '', title: '', deadline: '', description: '' });
      setActiveStudent(null);
      loadTasksAndStudents();
    } catch (e: any) {
      FeedxAlert.alert('Save Failed', e.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleEdit = (item: any) => {
    const matchedStudent = students.find(s => s.id === item.user_id) || null;
    setActiveStudent(matchedStudent);
    setForm({
      id: item.id,
      user_id: item.user_id || '',
      title: item.title || '',
      description: item.description || '',
      deadline: item.deadline || ''
    });
  };

  const handleDelete = async (id: string) => {
    FeedxAlert.alert('Delete Task', 'Are you sure you want to remove this assigned task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminDeleteTask(id);
            FeedxAlert.alert('Deleted', 'Task removed.');
            loadTasksAndStudents();
          } catch (e: any) {
            FeedxAlert.alert('Delete Failed', e.message);
          }
        }
      }
    ]);
  };

  const selectStudent = (student: StudentItem) => {
    setActiveStudent(student);
    setForm(f => ({ ...f, user_id: student.id }));
    setIsModalVisible(false);
  };

  // Map user IDs to student names for task lists
  const getStudentDisplay = (userId: string) => {
    const match = students.find(s => s.id === userId);
    return match ? `${match.full_name} (${match.roll_number})` : 'Assigned Student';
  };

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
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)/admin')}>
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Task Console</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.statusText, { color: colors.textMuted }]}>TASK SCHEDULER ACTIVE</Text>
          </View>
        </View>
        <View style={[styles.logoBox, { backgroundColor: colors.orangeTint }]}>
          <MaterialCommunityIcons name="clipboard-check-multiple-outline" size={24} color={colors.orangeDark} />
        </View>
      </View>

      <FlatList
        data={displayedTasks}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={loadTasksAndStudents}
        initialNumToRender={8}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={false}
        ListHeaderComponent={
          <Animated.View entering={FadeInDown} style={styles.formSection}>
            <View style={[styles.composerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.composerLabel, { color: colors.primary }]}>ASSIGN NEW TASK</Text>

              {/* Student Picker Trigger */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Select Student</Text>
                <TouchableOpacity style={[styles.selectorBtn, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]} onPress={() => setIsModalVisible(true)}>
                  <Text style={[styles.selectorText, { color: colors.textPrimary }, !activeStudent && { color: colors.inputPlaceholder }]}>
                    {activeStudent ? `${activeStudent.full_name} (${activeStudent.roll_number})` : 'Choose Student...'}
                  </Text>
                  <Feather name="user-check" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Task Title */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Task Title</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.title}
                  onChangeText={t => setForm(f => ({ ...f, title: t }))}
                  placeholder="e.g. Submit Microprocessor Record"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>

              {/* Task Description */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Description</Text>
                <TextInput
                  style={[styles.input, { height: 84, textAlignVertical: 'top', paddingTop: 12, borderRadius: 18, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.description}
                  onChangeText={t => setForm(f => ({ ...f, description: t }))}
                  placeholder="Details and instructions..."
                  placeholderTextColor={colors.inputPlaceholder}
                  multiline
                />
              </View>

              {/* Task Deadline */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Deadline (YYYY-MM-DD)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  value={form.deadline}
                  onChangeText={t => setForm(f => ({ ...f, deadline: t }))}
                  placeholder="e.g. 2026-07-15"
                  placeholderTextColor={colors.inputPlaceholder}
                />
              </View>

              <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={handleSave} disabled={syncing}>
                {syncing ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.primaryButtonText}>{form.id ? 'UPDATE ASSIGNED TASK' : 'ALLOCATE TASK'}</Text>}
              </TouchableOpacity>
            </View>

            {/* Task Category Tabs */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 12 }}>
              <TouchableOpacity
                style={[styles.taskTabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, taskTabFilter === 'all' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}
                onPress={() => setTaskTabFilter('all')}
              >
                <Text style={[styles.taskTabText, { color: colors.textSecondary }, taskTabFilter === 'all' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                  All ({tasks.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.taskTabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, taskTabFilter === 'pending' && { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}
                onPress={() => setTaskTabFilter('pending')}
              >
                <Text style={[styles.taskTabText, { color: colors.orangeDark }, taskTabFilter === 'pending' && { fontFamily: FONT_FAMILY.bodyBold }]}>
                  Pending ({tasks.filter(t => !t.completed).length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.taskTabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, taskTabFilter === 'completed' && { backgroundColor: 'rgba(0, 85, 255, 0.14)', borderColor: '#0055FF' }]}
                onPress={() => setTaskTabFilter('completed')}
              >
                <Text style={[styles.taskTabText, { color: '#0055FF' }, taskTabFilter === 'completed' && { fontFamily: FONT_FAMILY.bodyBold }]}>
                  Completed ({tasks.filter(t => Boolean(t.completed)).length})
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.listSectionTitle, { color: colors.textPrimary }]}>
              {taskTabFilter === 'completed' ? 'Completed Student Tasks' : taskTabFilter === 'pending' ? 'Pending Tasks' : 'All Allocated Tasks'}
            </Text>
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInRight.delay(index * 40)} style={styles.taskCardContainer}>
            <View style={[styles.taskCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.taskInfoBox}>
                <Text style={[styles.taskTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                <Text style={[styles.taskAssignee, { color: colors.primary }]}>{getStudentDisplay(item.user_id)}</Text>
                {item.description && <Text style={[styles.taskDesc, { color: colors.textSecondary }]}>{item.description}</Text>}

                <View style={[styles.taskFooterRow, { borderTopColor: colors.border }]}>
                  <View style={styles.deadlineTag}>
                    <Feather name="calendar" size={11} color={colors.textMuted} />
                    <Text style={[styles.deadlineText, { color: colors.textSecondary }]}>Due: {item.deadline || 'No Deadline'}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: item.completed ? 'rgba(0, 85, 255, 0.15)' : colors.orangeTint }]}>
                    <Text style={[styles.statusBadgeText, { color: item.completed ? '#0055FF' : colors.orangeDark }]}>
                      {item.completed ? 'COMPLETED' : 'PENDING'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.actionColumn}>
                <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.blueTint }]} onPress={() => handleEdit(item)}>
                  <Feather name="edit-3" size={16} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.deleteBtn, { backgroundColor: colors.dangerTint }]} onPress={() => handleDelete(item.id)}>
                  <Feather name="trash-2" size={16} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="clipboard-check-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>No allocated tasks in the registry.</Text>
          </View>
        }
      />

      {/* Searchable Student Picker Modal */}
      <Modal visible={isModalVisible} transparent animationType="slide" onRequestClose={() => setIsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismiss} activeOpacity={1} onPress={() => setIsModalVisible(false)} />

          <View style={[styles.modalContent, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.borderStrong }]} />
            <Text style={[styles.modalHeading, { color: colors.textPrimary }]}>SELECT STUDENT USER</Text>

            {/* Search Bar */}
            <View style={[styles.searchBarBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
              <Feather name="search" size={16} color={colors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: colors.textPrimary }]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search by Roll number or Name..."
                placeholderTextColor={colors.inputPlaceholder}
              />
            </View>

            <FlatList
              data={searchedStudents}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 320 }}
              showsVerticalScrollIndicator={false}
              initialNumToRender={10}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={false}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.studentOptionRow, { borderBottomColor: colors.border }]} onPress={() => selectStudent(item)}>
                  <View style={[styles.studentOptionAvatar, { backgroundColor: colors.blueTint }]}>
                    <Text style={[styles.studentOptionAvatarText, { color: colors.primary }]}>{item.full_name?.[0]}</Text>
                  </View>
                  <View style={styles.studentOptionMeta}>
                    <Text style={[styles.studentOptionRoll, { color: colors.primary }]}>{item.roll_number}</Text>
                    <Text style={[styles.studentOptionName, { color: colors.textPrimary }]}>{item.full_name}</Text>
                  </View>
                  <Feather name="chevron-right" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.modalEmpty}>
                  <Text style={[styles.modalEmptyText, { color: colors.textMuted }]}>No matching students found.</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

    </View>
  );
};

export default AdminTasksScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTextContainer: { flex: 1 },
  headerTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1 },
  logoBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  formSection: { padding: 20 },
  composerCard: { padding: 20, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  composerLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1.2, marginBottom: 18 },
  field: { marginBottom: 16 },
  label: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.8 },
  selectorBtn: { height: 48, borderRadius: 24, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1 },
  selectorText: { fontSize: 14, fontFamily: FONT_FAMILY.bodyMedium },
  input: { height: 48, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  primaryButton: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  primaryButtonText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 14, letterSpacing: 0.8 },
  listSectionTitle: { fontSize: 17, fontFamily: FONT_FAMILY.subheading, marginTop: 20, marginBottom: 4, marginLeft: 4 },
  listContent: { paddingBottom: 120 },
  taskCardContainer: { marginHorizontal: 20, marginBottom: 12 },
  taskCard: { flexDirection: 'row', padding: 18, borderRadius: 20, borderWidth: 1, gap: 14 },
  taskInfoBox: { flex: 1 },
  taskTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  taskAssignee: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4 },
  taskDesc: { fontSize: 12.5, fontFamily: FONT_FAMILY.body, lineHeight: 18, marginTop: 6 },
  taskFooterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTopWidth: 1 },
  deadlineTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deadlineText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusBadgeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold },
  actionColumn: { gap: 8, justifyContent: 'center' },
  editBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  deleteBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium, marginTop: 8 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalDismiss: { flex: 1 },
  modalContent: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '80%', borderTopWidth: 1 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  modalHeading: { fontSize: 13, fontFamily: FONT_FAMILY.subheading, letterSpacing: 1.2, marginBottom: 16, alignSelf: 'center' },
  searchBarBox: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderWidth: 1, marginBottom: 16 },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, fontFamily: FONT_FAMILY.body },
  studentOptionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, gap: 12 },
  studentOptionAvatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  studentOptionAvatarText: { fontFamily: FONT_FAMILY.heading, fontSize: 15 },
  studentOptionMeta: { flex: 1 },
  studentOptionRoll: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold },
  studentOptionName: { fontSize: 14, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 1 },
  modalEmpty: { paddingVertical: 32, alignItems: 'center' },
  modalEmptyText: { fontSize: 13, fontFamily: FONT_FAMILY.bodyMedium },
  taskTabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  taskTabText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
});
