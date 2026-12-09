import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '@/components/ui/GlassCard';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { adminCreateChallenge } from '@/services/dailyChallengeService';
import { supabase } from '@/lib/supabase';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { useUser } from '@/context/UserContext';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

export default function AdminDailyChallengesScreen() {
  const router = useRouter();
  const { user, booting } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isSuperAdmin = isSuperAdminRole(user);

  useEffect(() => {
    if (booting) return;
    if (!user || !isSuperAdmin) {
      FeedxAlert.alert('Access Denied', 'Super Admin privileges are required to manage Daily Challenges.');
      router.replace((isAdminRole(user) ? '/(tabs)/admin' : '/(tabs)') as any);
    }
  }, [booting, user, isSuperAdmin, router]);

  const [challenges, setChallenges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Programming');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [xpReward, setXpReward] = useState('20');
  const [question, setQuestion] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [explanation, setExplanation] = useState('');

  const loadChallengesList = async () => {
    setLoading(true);
    try {
      const rpcRes = await supabase.rpc('get_admin_daily_challenges');
      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        setChallenges(rpcRes.data);
      } else {
        const { data, error } = await supabase
          .from('daily_challenges')
          .select('id, title, description, category, difficulty, xp_reward, question, options, status, created_at')
          .order('created_at', { ascending: false });

        if (!error && data) {
          setChallenges(data);
        }
      }
    } catch (e) {
      console.warn('Admin load challenges error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    const timer = setTimeout(() => {
      loadChallengesList();
    }, 0);
    return () => clearTimeout(timer);
  }, [isSuperAdmin]);

  if (booting || !user || !isSuperAdmin) {
    return null;
  }

  const handleCreateChallenge = async () => {
    if (!title || !question || !correctAnswer) {
      FeedxAlert.alert('Required Fields Missing', 'Please fill in Title, Question, and Correct Answer.');
      return;
    }

    setSubmitting(true);
    try {
      const optionsArray = [optionA, optionB, optionC, optionD].filter((opt) => opt.trim() !== '');

      const res = await adminCreateChallenge({
        title,
        description: description || title,
        category,
        challenge_type: 'mcq',
        difficulty,
        xp_reward: parseInt(xpReward) || 20,
        question,
        options: optionsArray.length > 0 ? optionsArray : ['Option A', 'Option B'],
        correct_answer: correctAnswer,
        explanation: explanation || 'Standard challenge explanation.',
        status: 'Published',
      });

      if (res.success) {
        FeedxAlert.alert('Success! 🎉', 'Daily Challenge created and published successfully!');
        setShowCreateModal(false);
        setTitle('');
        setQuestion('');
        setCorrectAnswer('');
        loadChallengesList();
      } else {
        FeedxAlert.alert('Creation Failed', res.message || 'Unable to create challenge.');
      }
    } catch (e: any) {
      FeedxAlert.alert('Error', e.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.cardBorder, paddingTop: safeTop, paddingHorizontal: horizontalPadding },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]} onPress={() => safeBack('/(tabs)/admin')}>
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Super Admin — Daily Challenges</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>Create, target, schedule & analyze challenges</Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => setShowCreateModal(!showCreateModal)}
        >
          <Ionicons name={showCreateModal ? 'close' : 'add'} size={22} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Create Challenge Form Toggle */}
        {showCreateModal && (
          <GlassCard style={styles.formCard}>
            <Text style={[styles.formTitle, { color: colors.textPrimary }]}>Create New Challenge</Text>

            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]}
              placeholder="Challenge Title (e.g. Solve Java Array Problem)"
              placeholderTextColor={colors.inputPlaceholder}
              value={title}
              onChangeText={setTitle}
            />

            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]}
              placeholder="Description"
              placeholderTextColor={colors.inputPlaceholder}
              value={description}
              onChangeText={setDescription}
            />

            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]}
              placeholder="Question Prompt"
              placeholderTextColor={colors.inputPlaceholder}
              value={question}
              onChangeText={setQuestion}
              multiline
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>MCQ Options</Text>
            <View style={{ gap: 6 }}>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]} placeholder="Option A" placeholderTextColor={colors.inputPlaceholder} value={optionA} onChangeText={setOptionA} />
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]} placeholder="Option B" placeholderTextColor={colors.inputPlaceholder} value={optionB} onChangeText={setOptionB} />
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]} placeholder="Option C" placeholderTextColor={colors.inputPlaceholder} value={optionC} onChangeText={setOptionC} />
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]} placeholder="Option D" placeholderTextColor={colors.inputPlaceholder} value={optionD} onChangeText={setOptionD} />
            </View>

            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder, marginTop: 6 }]}
              placeholder="Correct Answer (Exact Match)"
              placeholderTextColor={colors.inputPlaceholder}
              value={correctAnswer}
              onChangeText={setCorrectAnswer}
            />

            <TextInput
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.inputBorder }]}
              placeholder="Concept Explanation"
              placeholderTextColor={colors.inputPlaceholder}
              value={explanation}
              onChangeText={setExplanation}
              multiline
            />

            <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary }]} onPress={handleCreateChallenge} disabled={submitting}>
              {submitting ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.createBtnText}>Publish Challenge →</Text>}
            </TouchableOpacity>
          </GlassCard>
        )}

        {/* Existing Challenges List */}
        <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>PUBLISHED & SCHEDULED CHALLENGES ({challenges.length})</Text>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 30 }} />
        ) : (
          challenges.map((c) => (
            <View key={c.id} style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Text style={[styles.badgeCategory, { color: colors.primary, backgroundColor: colors.blueTint }]}>{c.category}</Text>
                  <Text style={[styles.badgeDiff, { color: colors.orangeDark, backgroundColor: colors.orangeTint }]}>{c.difficulty}</Text>
                  <Text style={styles.statusPublished}>{c.status}</Text>
                </View>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{c.title}</Text>
                <Text style={[styles.itemQuestion, { color: colors.textSecondary }]} numberOfLines={2}>{c.question}</Text>
              </View>

              <View style={styles.xpBox}>
                <Text style={styles.xpText}>+{c.xp_reward} XP</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontFamily: FONT_FAMILY.heading },
  headerSub: { fontSize: 11, fontFamily: FONT_FAMILY.body },
  addBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: 16, paddingBottom: 100, gap: 14 },
  formCard: { padding: 16, gap: 10, borderRadius: 20 },
  formTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 4 },
  input: { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 24, borderWidth: 1, fontSize: 13, fontFamily: FONT_FAMILY.body },
  label: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, marginTop: 4 },
  createBtn: { paddingVertical: 13, borderRadius: 25, alignItems: 'center', marginTop: 6 },
  createBtnText: { color: '#FFF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold },
  sectionHeading: { fontSize: 11, fontFamily: FONT_FAMILY.subheading, letterSpacing: 0.8 },
  itemCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 18, borderWidth: 1, gap: 10 },
  badgeCategory: { fontSize: 9.5, fontFamily: FONT_FAMILY.bodyBold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeDiff: { fontSize: 9.5, fontFamily: FONT_FAMILY.bodyBold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  statusPublished: { fontSize: 9.5, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF', backgroundColor: 'rgba(0, 85, 255,0.15)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  itemTitle: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  itemQuestion: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  xpBox: { backgroundColor: 'rgba(0, 85, 255,0.15)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  xpText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, color: '#0055FF' },
});
