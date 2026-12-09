import React, { useState, useEffect } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import GlassCard from '@/components/ui/GlassCard';
import FeedXIcon from '@/components/ui/FeedXIcon';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { FONT_FAMILY } from '@/constants/theme';
import { rf, rs, useResponsive } from '@/constants/responsive';
import { supabase } from '@/lib/supabase';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { safeBack } from '@/utils/navigation';

export default function AdminExploreManagerScreen() {
  const { colors, isDark } = useTheme();
  const { user, booting } = useUser();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, isCompactPhone } = useResponsive();
  const router = useRouter();

  const isSuperAdmin = isSuperAdminRole(user);

  const [title, setTitle] = useState('');
  const [branch, setBranch] = useState('CSE');
  const [category, setCategory] = useState('Web Dev');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [estimatedMinutes, setEstimatedMinutes] = useState('2');
  const [fxReward, setFxReward] = useState('10');
  const [description, setDescription] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (booting) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!isSuperAdmin) {
      FeedxAlert.alert('Access Denied', 'Super admin privileges required.');
      router.replace(isAdminRole(user) ? '/(tabs)/admin' : '/(tabs)');
    }
  }, [booting, user, isSuperAdmin, router]);

  if (booting || !user || !isSuperAdmin) {
    return null;
  }

  const handlePublishLesson = async () => {
    if (!title || !description || !contentMarkdown) {
      FeedxAlert.alert('Validation Error', 'Title, description, and content markdown are required.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('quick_learn_lessons').insert({
        title,
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        branch,
        category,
        difficulty,
        estimated_minutes: parseInt(estimatedMinutes) || 2,
        fx_reward: parseInt(fxReward) || 10,
        short_description: description,
        content_markdown: contentMarkdown,
        is_published: true,
      });

      if (error) {
        FeedxAlert.alert('Error', error.message);
      } else {
        FeedxAlert.alert('Success 🎉', 'Quick Learn Micro-Lesson published in real time!');
        setTitle('');
        setDescription('');
        setContentMarkdown('');
      }
    } catch (e) {
      FeedxAlert.alert('Error', 'Failed to publish lesson.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity onPress={() => safeBack('/(tabs)/admin')} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>Super Admin Content Studio</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>Create & Publish Explore Content</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 40, 100) },
          isTabletOrLarger && { maxWidth: 820, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.formCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <FeedXIcon name="resources" size={22} color="blue" glow={false} />
            <Text style={[styles.cardHeading, { color: colors.textPrimary }]}>Publish Quick Learn Micro-Lesson</Text>
          </View>

          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Lesson Title</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={title} onChangeText={setTitle} placeholder="e.g. What is a REST API?" placeholderTextColor={colors.inputPlaceholder} />
          </View>

          <View style={[styles.row, isCompactPhone && { flexDirection: 'column' }]}>
            <View style={[styles.group, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Branch</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={branch} onChangeText={setBranch} placeholder="CSE" placeholderTextColor={colors.inputPlaceholder} />
            </View>
            <View style={[styles.group, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Category</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={category} onChangeText={setCategory} placeholder="Web Dev" placeholderTextColor={colors.inputPlaceholder} />
            </View>
          </View>

          <View style={[styles.row, isCompactPhone && { flexDirection: 'column' }]}>
            <View style={[styles.group, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Est. Minutes</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={estimatedMinutes} onChangeText={setEstimatedMinutes} keyboardType="numeric" placeholder="2" placeholderTextColor={colors.inputPlaceholder} />
            </View>
            <View style={[styles.group, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>FX Token Reward</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={fxReward} onChangeText={setFxReward} keyboardType="numeric" placeholder="10" placeholderTextColor={colors.inputPlaceholder} />
            </View>
          </View>

          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Short Description</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} value={description} onChangeText={setDescription} placeholder="Brief summary of the lesson concept..." placeholderTextColor={colors.inputPlaceholder} />
          </View>

          <View style={styles.group}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Content Markdown</Text>
            <TextInput style={[styles.input, styles.textArea, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} multiline value={contentMarkdown} onChangeText={setContentMarkdown} placeholder="Full lesson markdown explanation..." placeholderTextColor={colors.inputPlaceholder} />
          </View>

          <TouchableOpacity style={[styles.publishBtn, { backgroundColor: colors.primary }]} onPress={handlePublishLesson} disabled={saving}>
            <Text style={styles.publishBtnText}>{saving ? 'Publishing...' : 'Publish Micro-Lesson →'}</Text>
          </TouchableOpacity>
        </GlassCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: rs(20), paddingBottom: rs(14), flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  backBtn: { minWidth: 44, minHeight: 44, borderRadius: rs(14), borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: rf(16), fontFamily: FONT_FAMILY.heading },
  headerSub: { fontSize: rf(11), fontFamily: FONT_FAMILY.body },
  scrollContent: { padding: rs(20), gap: rs(16), paddingBottom: rs(100) },
  formCard: { padding: rs(18), gap: rs(12), borderRadius: 20 },
  cardHeading: { fontSize: rf(15), fontFamily: FONT_FAMILY.subheading },
  group: { gap: rs(6) },
  row: { flexDirection: 'row', gap: rs(10) },
  label: { fontSize: rf(11), fontFamily: FONT_FAMILY.bodyBold },
  input: { height: rs(46), borderRadius: 24, paddingHorizontal: rs(16), fontSize: rf(13), fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  textArea: { height: rs(120), textAlignVertical: 'top', paddingTop: rs(12), borderRadius: 18 },
  publishBtn: { paddingVertical: rs(13), borderRadius: 25, alignItems: 'center', marginTop: rs(8) },
  publishBtnText: { color: '#FFF', fontSize: rf(13), fontFamily: FONT_FAMILY.bodyBold },
});
