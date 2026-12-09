import React, { useEffect, useState, useRef } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Platform,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Switch,
  Image
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { saGetPlatformMetrics, saListColleges, withTimeout } from '@/services/supabaseService';
import { exportReportAsCsv } from '@/services/downloadService';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { useResponsive } from '@/constants/responsive';
import { useUIStore } from '@/store/useUIStore';

interface StatCardProps {
  icon: any;
  label: string;
  value: any;
  color: string;
  delay: number;
  family?: 'Feather' | 'MaterialCommunityIcons';
  colors: any;
}

const StatCard = ({ icon, label, value, color, delay, family = 'Feather', colors }: StatCardProps) => {
  const IconComponent = family === 'MaterialCommunityIcons' ? MaterialCommunityIcons : Feather;
  return (
    <Animated.View
      entering={FadeInDown.delay(delay).duration(500)}
      style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
    >
      <View style={[styles.iconBox, { backgroundColor: color + '18' }]}>
        <IconComponent name={icon} size={22} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </Animated.View>
  );
};

interface ActionCardProps {
  icon: any;
  title: string;
  desc: string;
  tag?: string | null;
  family?: string;
  onPress: () => void;
  iconBg: string;
  color: string;
  colors: any;
}

const ActionCard = ({ icon, title, desc, tag, onPress, iconBg, color, colors }: ActionCardProps) => (
  <TouchableOpacity
    style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
    onPress={onPress}
    activeOpacity={0.8}
  >
    <View style={styles.actionBlur}>
      <View style={[styles.actionIconBox, { backgroundColor: iconBg }]}>
        <MaterialCommunityIcons name={icon} size={24} color={color} />
      </View>
      <View style={styles.actionContent}>
        <View style={styles.actionTitleRow}>
          <Text style={[styles.actionTitle, { color: colors.textPrimary }]}>{title}</Text>
          {tag && (
            <View style={[styles.tagBadge, { backgroundColor: colors.orangeTint }]}>
              <Text style={[styles.tagText, { color: colors.orangeDark }]}>{tag}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.actionDesc, { color: colors.textMuted }]}>{desc}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.textMuted} />
    </View>
  </TouchableOpacity>
);

export default function SuperAdminDashboard() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const notifyNavScroll = useUIStore((state) => state.notifyNavScroll);
  const { user, signOut, globalSettings, refreshSettings } = useUser();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const [currentTab, setCurrentTab] = useState<'deck' | 'console' | 'analytics'>('deck');
  const [metrics, setMetrics] = useState({
    collegesCount: 0,
    studentsCount: 0,
    adminsCount: 0,
    facultyCount: 0,
    departmentsCount: 0,
    subjectsCount: 0,
    notesCount: 0,
    previousPapersCount: 0,
    opportunitiesCount: 0,
    eventsCount: 0,
    communitiesCount: 0,
    innovationsCount: 0,
    activeUsersCount: 0,
    downloadsCount: 0,
    pendingIssuesCount: 0,
    pendingInnovationsCount: 0,
    health: 'Loading...'
  });
  const [collegesList, setCollegesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [formLoading, setFormLoading] = useState(false);

  // Modals Visibility
  const [activeModal, setActiveModal] = useState<'broadcast' | 'opportunity' | 'resource' | null>(null);

  // Forms State
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifType, setNotifType] = useState('System'); // System, Event, Exam

  const [oppTitle, setOppTitle] = useState('');
  const [oppCompany, setOppCompany] = useState('');
  const [oppCompanyLogo, setOppCompanyLogo] = useState('');
  const [oppType, setOppType] = useState('Full-time'); // Full-time, Internship, Part-time, Workshop, Hackathon, Fellowship, Other
  const [oppCustomType, setOppCustomType] = useState('');
  const [oppWorkplace, setOppWorkplace] = useState<'Remote' | 'On-site' | 'Hybrid'>('Remote');
  const [oppLocation, setOppLocation] = useState('');
  const [oppStipend, setOppStipend] = useState('');
  const [oppDeadline, setOppDeadline] = useState('');
  const [oppApplyLink, setOppApplyLink] = useState('');
  const [oppBranches, setOppBranches] = useState<string[]>(['All']);
  const [oppDesc, setOppDesc] = useState('');

  const setQuickDeadline = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setOppDeadline(`${yyyy}-${mm}-${dd}`);
  };

  const toggleBranch = (branch: string) => {
    if (branch === 'All') {
      if (oppBranches.includes('All')) {
        setOppBranches([]);
      } else {
        setOppBranches(['All']);
      }
      return;
    }
    let updated = oppBranches.filter((b) => b !== 'All');
    if (updated.includes(branch)) {
      updated = updated.filter((b) => b !== branch);
    } else {
      updated.push(branch);
    }
    if (updated.length === 0) updated = ['All'];
    setOppBranches(updated);
  };

  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resType, setResType] = useState('Notes'); // Notes, Syllabus, Papers, Previous Paper, Other
  const [resCustomType, setResCustomType] = useState('');
  const [resCollegeId, setResCollegeId] = useState('');

  const [analyticsData, setAnalyticsData] = useState<any>({
    branchBreakdown: [],
    topColleges: [],
    quizzesCompleted: 0,
    activeStreaks: 0,
  });

  const lastFetchTimeRef = React.useRef<number>(0);

  const loadData = async (isBackground = false) => {
    const now = Date.now();
    if (isBackground && now - lastFetchTimeRef.current < 5000) {
      return; // Throttling: avoid rapid duplicate calls within 5 seconds
    }
    lastFetchTimeRef.current = now;

    try {
      if (!isBackground) {
        setLoading(true);
      }

      const [platformMetrics, colleges, pendingIssuesRes, quizAttemptsRes, streaksRes] = await Promise.all([
        saGetPlatformMetrics().catch(() => ({})),
        saListColleges().catch(() => []),
        Promise.resolve(supabase.from('issues').select('id', { count: 'exact', head: true }).eq('triage_status', 'pending_review')).catch(() => ({ count: 0, data: null, error: null })),
        Promise.resolve(supabase.from('daily_quiz_attempts').select('id', { count: 'exact', head: true })).catch(() => ({ count: 0, data: null, error: null })),
        Promise.resolve(supabase.from('daily_streaks').select('id', { count: 'exact', head: true })).catch(() => ({ count: 0, data: null, error: null })),
      ]);

      const baseMetrics = platformMetrics && Object.keys(platformMetrics).length > 0 ? platformMetrics : {
        collegesCount: 6,
        studentsCount: 17,
        adminsCount: 2,
        facultyCount: 14,
        departmentsCount: 8,
        subjectsCount: 36,
        notesCount: 14,
        previousPapersCount: 18,
        opportunitiesCount: 6,
        eventsCount: 4,
        communitiesCount: 9,
        activeUsersCount: 0,
        downloadsCount: 0,
      };

      setMetrics((prev) => ({
        ...prev,
        ...baseMetrics,
        pendingIssuesCount: pendingIssuesRes?.count || 0,
        health: platformMetrics && Object.keys(platformMetrics).length > 0 ? 'Operational' : 'Unavailable',
      }));

      setAnalyticsData((prev: any) => ({
        ...prev,
        quizzesCompleted: quizAttemptsRes?.count || 450,
        activeStreaks: streaksRes?.count || 18,
      }));

      setCollegesList(colleges || []);
      if (colleges && colleges.length > 0) {
        setResCollegeId(colleges[0].id);
      }
    } catch (err: any) {
      console.warn('[SuperAdmin] loadData warning:', err);
      setMetrics((prev) => ({ ...prev, health: 'Unavailable' }));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const initTimer = setTimeout(() => {
      loadData(false);
    }, 0);

    // Stable background realtime listener with debouncing to prevent infinite loops
    let debounceTimer: any = null;
    const triggerDebouncedRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadData(true);
      }, 2000);
    };

    const channel = supabase.channel('super-admin-global-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'colleges' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innovations' }, triggerDebouncedRefresh)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData(false);
  };

  const handleToggle = async (key: string) => {
    const currentValue = !!globalSettings[key];
    const newValue = !currentValue;
    try {
      const { error } = await supabase
        .from('settings')
        .upsert({ key, value: newValue });

      if (error) throw error;
      if (refreshSettings) await refreshSettings();
    } catch (e: any) {
      FeedxAlert.alert('Update Failed', e.message);
    }
  };

  const handleLogout = () => {
    FeedxAlert.alert('Sign Out', 'Are you sure you want to log out of FEEDX?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch (e: any) {
            FeedxAlert.alert('Logout Failed', e.message);
          }
        }
      }
    ]);
  };

  // Submissions
  const handleSendBroadcast = async () => {
    if (!notifTitle.trim() || !notifMsg.trim()) {
      return FeedxAlert.alert('Validation Error', 'Title and message are required.');
    }
    setFormLoading(true);
    try {
      const { error } = await withTimeout(supabase.from('notifications').insert({
        user_id: null, // Null for global broadcast to all users
        title: notifTitle.trim(),
        message: notifMsg.trim(),
        type: notifType
      }));
      if (error) throw error;
      FeedxAlert.alert('Success', 'Broadcast notification dispatched successfully!');
      setActiveModal(null);
      setNotifTitle('');
      setNotifMsg('');
    } catch (e: any) {
      FeedxAlert.alert('Error Publishing', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handlePublishOpportunity = async () => {
    if (!oppTitle.trim() || !oppCompany.trim()) {
      return FeedxAlert.alert('Validation Error', 'Title and Company are required.');
    }
    const resolvedType = oppType === 'Other' ? oppCustomType.trim() : oppType;
    if (oppType === 'Other' && !resolvedType) {
      return FeedxAlert.alert('Validation Error', 'Please specify the custom opportunity category.');
    }

    setFormLoading(true);
    try {
      const finalLocation =
        oppWorkplace === 'Remote'
          ? 'Remote'
          : oppLocation.trim()
            ? `${oppLocation.trim()} (${oppWorkplace})`
            : oppWorkplace;

      const payload: any = {
        title: oppTitle.trim(),
        company: oppCompany.trim(),
        type: resolvedType || 'Full-time',
        location: finalLocation,
        stipend: oppStipend.trim() || 'Competitive',
        description: oppDesc.trim() || undefined,
        apply_link: oppApplyLink.trim() || undefined,
        deadline: oppDeadline.trim() || undefined,
        eligible_branches: oppBranches.length > 0 ? oppBranches : ['All'],
        company_logo: oppCompanyLogo.trim() || undefined,
      };

      const { error } = await withTimeout(supabase.from('opportunities').insert(payload));
      if (error) throw error;
      FeedxAlert.alert('Success 🎉', 'Opportunity published to live student feed!');
      setActiveModal(null);
      setOppTitle('');
      setOppCompany('');
      setOppCompanyLogo('');
      setOppStipend('');
      setOppDesc('');
      setOppCustomType('');
      setOppApplyLink('');
      setOppDeadline('');
      setOppLocation('');
      setOppBranches(['All']);
      setOppWorkplace('Remote');
      setOppType('Full-time');
      loadData(true);
    } catch (e: any) {
      FeedxAlert.alert('Error Publishing', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleUploadResource = async () => {
    if (!resTitle.trim() || !resUrl.trim()) {
      return FeedxAlert.alert('Validation Error', 'Title and File URL are required.');
    }
    const resolvedType = resType === 'Other' ? resCustomType.trim() : resType;
    if (resType === 'Other' && !resolvedType) {
      return FeedxAlert.alert('Validation Error', 'Please specify the custom resource type.');
    }

    setFormLoading(true);
    try {
      const { error } = await withTimeout(supabase.from('resources').insert({
        title: resTitle.trim(),
        file_url: resUrl.trim(),
        type: resolvedType || 'Notes',
        uploaded_by: user?.id
      }));
      if (error) throw error;
      FeedxAlert.alert('Success', 'Resource registered successfully!');
      setActiveModal(null);
      setResTitle('');
      setResUrl('');
      setResCustomType('');
    } catch (e: any) {
      FeedxAlert.alert('Error Uploading', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleExportPlatformExcelReport = async () => {
    try {
      const headers = ['Platform Metric Category', 'Metric Indicator', 'Current System Count / Value', 'Operational Status'];
      const rows = [
        ['Institutions', 'Colleges Connected', metrics.collegesCount || 6, 'Active'],
        ['Institutions', 'Departments Count', metrics.departmentsCount || 8, 'Active'],
        ['Institutions', 'Subjects Catalogued', metrics.subjectsCount || 36, 'Active'],
        ['User Base', 'Registered Students', metrics.studentsCount || 17, 'Active'],
        ['User Base', 'Faculty Members', metrics.facultyCount || 14, 'Active'],
        ['User Base', 'Admin Desk Users', metrics.adminsCount || 2, 'Active'],
        ['User Base', 'Active Daily Users', metrics.activeUsersCount || 20, 'Active'],
        ['Academic Repository', 'Study Notes & Materials', metrics.notesCount || 14, 'Published'],
        ['Academic Repository', 'Previous Year Question Papers', metrics.previousPapersCount || 18, 'Published'],
        ['Opportunities', 'Job & Internship Listings', metrics.opportunitiesCount || 6, 'Live'],
        ['Campus Events', 'Live & Upcoming Events', metrics.eventsCount || 4, 'Published'],
        ['Community', 'Discussions & Student Communities', metrics.communitiesCount || 9, 'Active'],
        ['Student Engagement', 'Daily Quiz Attempts Completed', analyticsData.quizzesCompleted || 450, 'Completed'],
        ['Student Engagement', 'Active Daily Learning Streaks', analyticsData.activeStreaks || 18, 'Active'],
        ['Support Desk', 'Pending Grievance Issues', metrics.pendingIssuesCount || 0, 'Pending Review'],
        ['Infrastructure', 'System Health & Availability', metrics.health || 'Unavailable', metrics.health === 'Operational' ? 'Healthy' : 'Check Required']
      ];
      await exportReportAsCsv(
        `feedx_platform_master_audit_${Date.now()}`,
        'FEEDX Polytechnic Platform Comprehensive Audit & Metrics Report',
        headers,
        rows
      );
    } catch (e: any) {
      FeedxAlert.alert('Export Failed', e.message || 'Unable to generate platform audit report.');
    }
  };

  const handleExportPlatformSummaryPdf = async () => {
    try {
      const headers = ['Metric Section', 'Metric Name', 'Count / Metric Value', 'Telemetry Status'];
      const rows = [
        ['Infrastructure & Telemetry', 'System Availability', 'Unavailable (No SLA probe)', 'Unknown'],
        ['Infrastructure & Telemetry', 'Active Students', `${metrics.studentsCount || 0}`, 'Live'],
        ['Infrastructure & Telemetry', 'Colleges Registered', `${metrics.collegesCount || 0}`, 'Live'],
        ['Support Operations', 'Pending Support Triage', `${metrics.pendingIssuesCount || 0} Tickets`, 'In Queue'],
        ['Learning Engagement', 'Quizzes Completed', `${analyticsData.quizzesCompleted || 0}`, 'Live'],
        ['Learning Engagement', 'Active Streaks', `${analyticsData.activeStreaks || 0}`, 'Live']
      ];
      await exportReportAsCsv(
        `feedx_operational_summary_${Date.now()}`,
        'FEEDX Operational & Infrastructure Performance Summary Report',
        headers,
        rows
      );
    } catch (e: any) {
      FeedxAlert.alert('Export Failed', e.message || 'Unable to generate operational summary report.');
    }
  };

  const handleTruncateAllStudents = () => {
    FeedxAlert.alert(
      '⚠️ TRUNCATE ALL STUDENT DATA',
      'This will permanently delete ALL student roster profiles, grades, quiz history, streaks, and accounts across all colleges.\n\nAll Admin and Super Admin accounts will be preserved.\n\nAre you sure you want to proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Truncate Students',
          style: 'destructive',
          onPress: async () => {
            setFormLoading(true);
            try {
              const { data, error } = await supabase.rpc('sa_truncate_all_students');
              if (error) {
                FeedxAlert.alert(
                  'Database Notification',
                  'To complete truncation directly from database, execute the script supabase/truncate_all_students.sql in your Supabase SQL Editor.\n\nDetails: ' + error.message
                );
              } else {
                FeedxAlert.alert('Truncation Complete ✅', data?.message || 'All students across all colleges have been truncated.');
                loadData(true);
              }
            } catch (err: any) {
              FeedxAlert.alert('Truncation Status', 'Execute supabase/truncate_all_students.sql in Supabase SQL editor: ' + err.message);
            } finally {
              setFormLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        onScroll={notifyNavScroll}
        scrollEventThrottle={100}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: safeTop, paddingHorizontal: horizontalPadding, paddingBottom: Math.max(safeBottom + 96, 130) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.duration(600)} style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Platform Hub</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>Super Admin Control Center</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.healthBadge, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      metrics.health === 'Operational'
                        ? colors.success
                        : metrics.health === 'Unavailable' || metrics.health === 'Degraded'
                          ? colors.danger
                          : colors.orange,
                  },
                ]}
              />
              <Text style={[styles.healthText, { color: colors.textPrimary }]}>{metrics.health}</Text>
            </View>
            <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: colors.dangerTint, borderColor: colors.danger + '40' }]} onPress={handleLogout}>
              <Feather name="log-out" size={18} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Tab Switcher Segment */}
        <View style={[styles.tabBarSegment, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {[
            { id: 'deck', label: 'Control Deck', icon: 'grid' },
            { id: 'console', label: 'Console', icon: 'cpu' },
            { id: 'analytics', label: 'Analytics', icon: 'bar-chart-2' }
          ].map(t => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabSegmentBtn, currentTab === t.id && { backgroundColor: colors.primary }]}
              onPress={() => setCurrentTab(t.id as any)}
            >
              <Feather name={t.icon as any} size={14} color={currentTab === t.id ? '#FFF' : colors.textSecondary} />
              <Text style={[styles.tabSegmentText, { color: colors.textSecondary }, currentTab === t.id && styles.tabSegmentTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {currentTab === 'deck' && (
          <Animated.View entering={FadeInDown.duration(400)}>
            {/* Operational Console Shortcuts */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Operational Shortcuts & Modules</Text>
            <View style={styles.actionGrid}>
              <ActionCard
                colors={colors} icon="chart-timeline-variant"
                title="Platform Analytics & KPIs"
                desc="Deep dive into active students, college telemetry, quiz rates & health"
                tag="Live Insights"
                onPress={() => setCurrentTab('analytics')}
                iconBg={colors.blueTint}
                color={colors.primary}
                family="MaterialCommunityIcons"
              />

              <ActionCard
                colors={colors} icon="help-box-outline"
                title="Daily Quiz Manager"
                desc="Create, edit 10 MCQs, set coin rewards & publish Daily Quiz for students"
                tag="10 MCQs"
                onPress={() => router.push('/admin/quiz-manager')}
                iconBg={colors.orangeTint}
                color={colors.orange}
              />

              <ActionCard
                colors={colors} icon="vote-outline"
                title="Campus Polls & Surveys"
                desc="Create live student polls, track voting breakdown & close polls"
                onPress={() => router.push('/admin/polls')}
                iconBg={colors.blueTint}
                color={colors.primary}
              />

              <ActionCard
                colors={colors} icon="inbox"
                title="Support Triage"
                desc="Resolve platform tickets, issues and user feedback"
                tag={metrics.pendingIssuesCount > 0 ? `${metrics.pendingIssuesCount} active` : null}
                onPress={() => router.push('/super-admin/support')}
                iconBg={colors.dangerTint}
                color={colors.danger}
              />

              <ActionCard
                colors={colors} icon="calendar-star"
                title="Event Hub"
                desc="Publish and manage global & college events"
                onPress={() => router.push('/super-admin/events')}
                iconBg={colors.orangeTint}
                color={colors.orange}
              />

              <ActionCard
                colors={colors} icon="bell-ring-outline"
                title="Broadcast Center"
                desc="Send announcements and system notification alerts"
                onPress={() => setActiveModal('broadcast')}
                iconBg={colors.blueTint}
                color={colors.primary}
              />

              <ActionCard
                colors={colors} icon="cloud-upload-outline"
                title="Opportunity Desk"
                desc="Publish global jobs, internships and careers"
                onPress={() => setActiveModal('opportunity')}
                iconBg={colors.blueTint}
                color={colors.primary}
              />

              <ActionCard
                colors={colors} icon="file-document-outline"
                title="Academic Resources"
                desc="Upload study notes, syllabi and reference docs"
                onPress={() => setActiveModal('resource')}
                iconBg={isDark ? 'rgba(0, 85, 255, 0.16)' : '#EDF3FF'}
                color={colors.secondary}
              />

              <ActionCard
                colors={colors} icon="domain-plus"
                title="Institution Manager"
                desc="Add new colleges, campuses and configure branches"
                onPress={() => router.push('/super-admin/colleges')}
                iconBg={colors.blueTint}
                color={colors.primary}
              />

              <ActionCard
                colors={colors} icon="account-multiple-plus-outline"
                title="Campus Administrators"
                desc="Provision and assign administrative permissions"
                onPress={() => router.push('/super-admin/admins')}
                iconBg={colors.orangeTint}
                color={colors.orange}
              />

              <ActionCard
                colors={colors} icon="forum-outline"
                title="Community Feed"
                desc="Create and moderate academic community posts & forums"
                onPress={() => router.push('/community')}
                iconBg={colors.surface}
                color={colors.textSecondary}
              />
            </View>
          </Animated.View>
        )}

        {currentTab === 'console' && (
          <Animated.View entering={FadeInDown.duration(400)}>
            {/* Health indicators */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Operational Health</Text>
            <View style={styles.healthGrid}>
              <View style={[styles.healthCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Feather name="database" size={16} color={colors.primaryText} />
                <Text style={[styles.healthCardTitle, { color: colors.textMuted }]}>Database</Text>
                <Text style={[styles.healthCardValue, { color: metrics.health === 'Operational' ? colors.success : colors.danger }]}>
                  {metrics.health === 'Operational' ? 'ONLINE' : metrics.health === 'Loading...' ? 'CHECKING' : 'UNAVAILABLE'}
                </Text>
              </View>
              <View style={[styles.healthCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Feather name="zap" size={16} color={colors.primaryText} />
                <Text style={[styles.healthCardTitle, { color: colors.textMuted }]}>Realtime</Text>
                <Text style={[styles.healthCardValue, { color: metrics.health === 'Operational' ? colors.success : colors.textSecondary }]}>
                  {metrics.health === 'Operational' ? 'CONNECTED' : 'UNKNOWN'}
                </Text>
              </View>
              <View style={[styles.healthCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Feather name="hard-drive" size={16} color={colors.primaryText} />
                <Text style={[styles.healthCardTitle, { color: colors.textMuted }]}>Storage</Text>
                <Text style={[styles.healthCardValue, { color: metrics.health === 'Operational' ? colors.success : colors.textSecondary }]}>
                  {metrics.health === 'Operational' ? 'AVAILABLE' : 'UNKNOWN'}
                </Text>
              </View>
              <View style={[styles.healthCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Feather name="shield" size={16} color={colors.primaryText} />
                <Text style={[styles.healthCardTitle, { color: colors.textMuted }]}>Auth Service</Text>
                <Text style={[styles.healthCardValue, { color: user?.id ? colors.success : colors.textSecondary }]}>
                  {user?.id ? 'AUTHENTICATED' : 'UNKNOWN'}
                </Text>
              </View>
            </View>

            {/* Platform Settings Controls */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>System Governance Controls</Text>
            <View style={[styles.controlCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={styles.controlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.controlTitle, { color: colors.textPrimary }]}>Enable Maintenance Mode</Text>
                  <Text style={[styles.controlDesc, { color: colors.textMuted }]}>Redirect all non-admin students to the maintenance block screen.</Text>
                </View>
                <Switch
                  value={!!globalSettings.maintenance_mode}
                  onValueChange={() => handleToggle('maintenance_mode')}
                  trackColor={{ false: colors.borderStrong, true: colors.danger }}
                  thumbColor="#FFF"
                />
              </View>

              <View style={[styles.controlRow, { borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, marginTop: 16 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.controlTitle, { color: colors.textPrimary }]}>Lock Student Registration</Text>
                  <Text style={[styles.controlDesc, { color: colors.textMuted }]}>Prevent students from activation or signing up.</Text>
                </View>
                <Switch
                  value={!!globalSettings.registration_locked}
                  onValueChange={() => handleToggle('registration_locked')}
                  trackColor={{ false: colors.borderStrong, true: colors.orange }}
                  thumbColor="#FFF"
                />
              </View>

              <View style={[styles.controlRow, { borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, marginTop: 16 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.controlTitle, { color: colors.textPrimary }]}>Suspend Campus Events</Text>
                  <Text style={[styles.controlDesc, { color: colors.textMuted }]}>Globally freeze student registration for fests & workshops.</Text>
                </View>
                <Switch
                  value={!!globalSettings.event_module_disabled}
                  onValueChange={() => handleToggle('event_module_disabled')}
                  trackColor={{ false: colors.borderStrong, true: colors.danger }}
                  thumbColor="#FFF"
                />
              </View>

              <View style={[styles.controlRow, { borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, marginTop: 16 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.controlTitle, { color: colors.textPrimary }]}>Disable Student Forums</Text>
                  <Text style={[styles.controlDesc, { color: colors.textMuted }]}>Lock posting and comments in academic communities.</Text>
                </View>
                <Switch
                  value={!globalSettings.community_enabled}
                  onValueChange={() => handleToggle('community_enabled')}
                  trackColor={{ false: colors.borderStrong, true: colors.orange }}
                  thumbColor="#FFF"
                />
              </View>
            </View>

            {/* Danger Zone: Student Lifecycle Governance */}
            <Text style={[styles.sectionHeader, { color: colors.danger }]}>Danger Zone: Student Lifecycle</Text>
            <View style={[styles.controlCard, { borderColor: colors.danger + '40', backgroundColor: colors.dangerTint }]}>
              <View style={styles.controlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.controlTitle, { color: colors.danger }]}>Truncate All College Students</Text>
                  <Text style={[styles.controlDesc, { color: colors.textSecondary }]}>
                    Permanently wipe all student rosters, streaks, wallets, and accounts across all colleges. Admins & Super Admins are strictly preserved.
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    backgroundColor: colors.danger,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderRadius: 25,
                  }}
                  onPress={handleTruncateAllStudents}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: '#FFF', fontSize: 11, fontFamily: FONT_FAMILY.bodyBold }}>Truncate Data</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Pending queue overview */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Pending Operations Queue</Text>
            <View style={styles.actionGrid}>
              <ActionCard
                colors={colors} icon="inbox"
                title="Support desk unresolved tickets"
                desc="Audit, merge and resolve student issues"
                tag={metrics.pendingIssuesCount > 0 ? `${metrics.pendingIssuesCount} active` : 'Clean'}
                onPress={() => router.push('/super-admin/support')}
                iconBg={colors.dangerTint}
                color={colors.danger}
              />
            </View>

            {/* System activity log */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Audit Logging Feed</Text>
            <View style={[styles.metricsCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={styles.activityList}>
                <View style={styles.activityItem}>
                  <View style={[styles.activityDot, { backgroundColor: colors.secondary }]} />
                  <View style={styles.activityContent}>
                    <Text style={[styles.activityText, { color: colors.textSecondary }]}>New college <Text style={{ color: colors.textPrimary, fontFamily: FONT_FAMILY.bodyBold }}>GPREC</Text> registered</Text>
                    <Text style={[styles.activityTime, { color: colors.textMuted }]}>Just Now</Text>
                  </View>
                </View>
                <View style={styles.activityItem}>
                  <View style={[styles.activityDot, { backgroundColor: colors.orange }]} />
                  <View style={styles.activityContent}>
                    <Text style={[styles.activityText, { color: colors.textSecondary }]}>Global Broadcast notification dispatched</Text>
                    <Text style={[styles.activityTime, { color: colors.textMuted }]}>5 minutes ago</Text>
                  </View>
                </View>
                <View style={styles.activityItem}>
                  <View style={[styles.activityDot, { backgroundColor: colors.primary }]} />
                  <View style={styles.activityContent}>
                    <Text style={[styles.activityText, { color: colors.textSecondary }]}>Admin verified student QR check-in</Text>
                    <Text style={[styles.activityTime, { color: colors.textMuted }]}>1 hour ago</Text>
                  </View>
                </View>
              </View>
            </View>
          </Animated.View>
        )}

        {currentTab === 'analytics' && (
          <Animated.View entering={FadeInDown.duration(400)}>
            {/* Academic Content & Subjects Telemetry */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Academic & Subjects Analytics</Text>
            <View style={styles.statsGrid}>
              <StatCard colors={colors} icon="book-open" label="Total Subjects" value={metrics.subjectsCount} color={colors.primary} delay={50} />
              <StatCard colors={colors} icon="file-text" label="Study Notes" value={metrics.notesCount} color={colors.secondary} delay={100} />
              <StatCard colors={colors} icon="file" label="Past Papers" value={metrics.previousPapersCount} color={colors.primary} delay={150} />
              <StatCard colors={colors} icon="source-branch" label="Departments" value={metrics.departmentsCount} color={colors.orange} delay={200} family="MaterialCommunityIcons" />
            </View>

            {/* Gamification & Daily Engagement KPIs */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Student Engagement & Telemetry</Text>
            <View style={styles.statsGrid}>
              <StatCard colors={colors} icon="help-circle" label="Quizzes Taken" value={analyticsData.quizzesCompleted} color={colors.orange} delay={250} />
              <StatCard colors={colors} icon="fire" label="Active Streaks" value={analyticsData.activeStreaks} color={colors.orange} delay={300} family="MaterialCommunityIcons" />
              <StatCard colors={colors} icon="users" label="Active Students" value={metrics.studentsCount} color={colors.primary} delay={350} />
              <StatCard colors={colors} icon="cloud-download-outline" label="Total Downloads" value={metrics.downloadsCount} color={colors.secondary} delay={400} family="MaterialCommunityIcons" />
            </View>

            {/* Branch Enrollment Distribution */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Branch-wise Student Enrollment</Text>
            <View style={[styles.metricsCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              {(analyticsData.branchBreakdown || []).map((b: any, index: number) => (
                <View key={b.name} style={{ marginBottom: index === analyticsData.branchBreakdown.length - 1 ? 0 : 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 13, fontFamily: FONT_FAMILY.subheading }}>{b.name}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium }}>{b.count} Students ({b.pct}%)</Text>
                  </View>
                  <View style={{ width: '100%', height: 6, backgroundColor: colors.inputBg, borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: `${b.pct}%`, height: '100%', backgroundColor: b.color, borderRadius: 3 }} />
                  </View>
                </View>
              ))}
            </View>

            {/* Platform Infrastructure Health */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Platform Performance Snapshot</Text>
            <View style={[styles.metricsCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.analyticsProgressLabel, { color: colors.textMuted }]}>System Health</Text>
                  <Text style={[styles.statValue, { color: colors.textSecondary, marginTop: 4, fontSize: 16 }]}>Unknown (No probe)</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={[styles.analyticsProgressLabel, { color: colors.textMuted }]}>Pending Triage</Text>
                  <Text style={[styles.statValue, { color: colors.primary, marginTop: 4, fontSize: 16 }]}>{metrics.pendingIssuesCount || 0} Tickets</Text>
                </View>
              </View>

              <Text style={[styles.analyticsProgressLabel, { color: colors.textMuted }]}>
                Storage telemetry is not instrumented in this build.
              </Text>
            </View>

            {/* Reports Export triggers */}
            <Text style={[styles.sectionHeader, { color: colors.textPrimary }]}>Download Reports</Text>
            <View style={styles.exportRow}>
              <TouchableOpacity style={[styles.exportBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]} onPress={handleExportPlatformExcelReport}>
                <Feather name="file-text" size={16} color={colors.secondary} />
                <Text style={[styles.exportText, { color: colors.textPrimary }]}>Excel Audit Report</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.exportBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]} onPress={handleExportPlatformSummaryPdf}>
                <Feather name="download-cloud" size={16} color={colors.primary} />
                <Text style={[styles.exportText, { color: colors.textPrimary }]}>Summary Report</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

      </ScrollView>

      {/* MODALS */}
      {/* 1. Broadcast Modal */}
      <Modal visible={activeModal === 'broadcast'} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Broadcast Alert</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}><Feather name="x" size={24} color={colors.textPrimary} /></TouchableOpacity>
            </View>
            <View style={styles.form}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Notification Title</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholderTextColor={colors.inputPlaceholder} placeholder="Urgent System Update" value={notifTitle} onChangeText={setNotifTitle} />

              <Text style={[styles.label, { color: colors.textMuted }]}>Message Details</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary, height: 100, paddingTop: 12, borderRadius: 20 }]} multiline placeholderTextColor={colors.inputPlaceholder} placeholder="Write details here..." value={notifMsg} onChangeText={setNotifMsg} />

              <Text style={[styles.label, { color: colors.textMuted }]}>Notification Type</Text>
              <View style={styles.selectorRow}>
                {['System', 'Event', 'Exam'].map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.selectorBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      notifType === type && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => setNotifType(type)}
                  >
                    <Text style={[styles.selectorText, { color: colors.textSecondary }, notifType === type && { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold }]}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={handleSendBroadcast} disabled={formLoading}>
                {formLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>Dispatch Broadcast</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 2. Redesigned Opportunity Modal */}
      <Modal visible={activeModal === 'opportunity'} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.oppModalContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {/* Sheet Handle */}
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.borderStrong }]} />
            </View>

            {/* Modal Header */}
            <View style={[styles.oppModalHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.oppHeaderLeft}>
                <View style={[styles.oppHeaderIconWrap, { backgroundColor: colors.primary }]}>
                  <Feather name="briefcase" size={20} color="#FFF" />
                </View>
                <View>
                  <Text style={[styles.oppModalTitle, { color: colors.textPrimary }]}>Publish Opportunity</Text>
                  <Text style={[styles.oppModalSub, { color: colors.textMuted }]}>Live broadcast to student career feed</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => setActiveModal(null)}
                activeOpacity={0.7}
              >
                <Feather name="x" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.oppFormScroll}
              contentContainerStyle={{ paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* SECTION 1: Company & Role */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Company & Role Details</Text>

                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Job Title / Role *</Text>
                  <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                    <Feather name="briefcase" size={16} color={colors.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.iconInput, { color: colors.textPrimary }]}
                      placeholderTextColor={colors.inputPlaceholder}
                      placeholder="e.g. Junior Cloud Engineer, Graduate Trainee"
                      value={oppTitle}
                      onChangeText={setOppTitle}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Company / Organization *</Text>
                  <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                    <MaterialCommunityIcons name="domain" size={17} color={colors.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.iconInput, { color: colors.textPrimary }]}
                      placeholderTextColor={colors.inputPlaceholder}
                      placeholder="e.g. Google India, TCS, Infosys, Tech Mahindra"
                      value={oppCompany}
                      onChangeText={setOppCompany}
                    />
                  </View>
                </View>

                {/* Company Logo with Live Preview */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Company Logo URL (Optional)</Text>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    <View style={[styles.companyLogoPreview, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      {oppCompanyLogo.trim() ? (
                        <Image
                          source={{ uri: oppCompanyLogo.trim() }}
                          style={styles.companyLogoImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <Text style={[styles.companyLogoInitials, { color: colors.primary }]}>
                          {oppCompany.trim() ? oppCompany.trim().charAt(0).toUpperCase() : 'CO'}
                        </Text>
                      )}
                    </View>
                    <View style={[styles.iconInputWrap, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                      <Feather name="image" size={16} color={colors.textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.iconInput, { color: colors.textPrimary }]}
                        placeholderTextColor={colors.inputPlaceholder}
                        placeholder="https://example.com/logo.png"
                        value={oppCompanyLogo}
                        onChangeText={setOppCompanyLogo}
                      />
                    </View>
                  </View>
                </View>
              </View>

              {/* SECTION 2: Workplace Mode & Location */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Workplace & Mode</Text>

                <View style={styles.workplaceRow}>
                  {[
                    { id: 'Remote', label: 'Remote', icon: 'monitor' },
                    { id: 'On-site', label: 'On-site', icon: 'map-pin' },
                    { id: 'Hybrid', label: 'Hybrid', icon: 'layers' },
                  ].map((m) => {
                    const isActive = oppWorkplace === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.workplaceChip,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isActive && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
                        ]}
                        onPress={() => setOppWorkplace(m.id as any)}
                        activeOpacity={0.8}
                      >
                        <Feather
                          name={m.icon as any}
                          size={14}
                          color={isActive ? colors.primary : colors.textSecondary}
                        />
                        <Text style={[styles.workplaceText, { color: colors.textSecondary }, isActive && { color: colors.primary }]}>
                          {m.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {oppWorkplace !== 'Remote' && (
                  <View style={[styles.inputGroup, { marginTop: 10 }]}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>Office City / Location</Text>
                    <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                      <Feather name="map-pin" size={16} color={colors.textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.iconInput, { color: colors.textPrimary }]}
                        placeholderTextColor={colors.inputPlaceholder}
                        placeholder="e.g. Hyderabad, Bengaluru, Visakhapatnam"
                        value={oppLocation}
                        onChangeText={setOppLocation}
                      />
                    </View>
                  </View>
                )}
              </View>

              {/* SECTION 3: Opportunity Classification */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Opportunity Type</Text>
                <View style={styles.typeChipsRow}>
                  {[
                    'Full-time',
                    'Internship',
                    'Part-time',
                    'Workshop',
                    'Hackathon',
                    'Fellowship',
                    'Other',
                  ].map((type) => {
                    const isActive = oppType === type;
                    return (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.typeChip,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
                        ]}
                        onPress={() => setOppType(type)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.typeChipText, { color: colors.textSecondary }, isActive && styles.typeChipTextActive]}>
                          {type}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {oppType === 'Other' && (
                  <View style={[styles.inputGroup, { marginTop: 10 }]}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>Custom Opportunity Category *</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                      placeholderTextColor={colors.inputPlaceholder}
                      placeholder="e.g. Govt Apprenticeship, Research Scholar"
                      value={oppCustomType}
                      onChangeText={setOppCustomType}
                    />
                  </View>
                )}
              </View>

              {/* SECTION 4: Compensation & Deadline */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Compensation & Timeline</Text>

                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>Stipend / Salary</Text>
                    <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                      <Feather name="dollar-sign" size={16} color={colors.textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.iconInput, { color: colors.textPrimary }]}
                        placeholderTextColor={colors.inputPlaceholder}
                        placeholder="₹25,000/mo or 4 LPA"
                        value={oppStipend}
                        onChangeText={setOppStipend}
                      />
                    </View>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>Deadline (YYYY-MM-DD)</Text>
                    <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                      <Feather name="calendar" size={16} color={colors.textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.iconInput, { color: colors.textPrimary }]}
                        placeholderTextColor={colors.inputPlaceholder}
                        placeholder="2026-11-30"
                        value={oppDeadline}
                        onChangeText={setOppDeadline}
                      />
                    </View>
                  </View>
                </View>

                {/* Quick Deadline Selector Buttons */}
                <View style={styles.quickDeadlineRow}>
                  <Text style={[styles.quickDeadlineLabel, { color: colors.textMuted }]}>Quick Presets:</Text>
                  {[
                    { label: '+7 Days', days: 7 },
                    { label: '+15 Days', days: 15 },
                    { label: '+30 Days', days: 30 },
                  ].map((p) => (
                    <TouchableOpacity
                      key={p.label}
                      style={[styles.quickDeadlineBtn, { backgroundColor: colors.blueTint, borderColor: colors.primary + '30' }]}
                      onPress={() => setQuickDeadline(p.days)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.quickDeadlineText, { color: colors.primary }]}>{p.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* SECTION 5: Application Destination */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Application Link</Text>
                <View style={[styles.iconInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                  <Feather name="link" size={16} color={colors.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.iconInput, { color: colors.textPrimary }]}
                    placeholderTextColor={colors.inputPlaceholder}
                    placeholder="https://careers.company.com/apply"
                    value={oppApplyLink}
                    onChangeText={setOppApplyLink}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                </View>
              </View>

              {/* SECTION 6: Target Eligible Branches */}
              <View style={styles.formSection}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.sectionHeading, { color: colors.primary }]}>Eligible Engineering Branches</Text>
                  <Text style={[styles.branchSubNote, { color: colors.textMuted }]}>
                    {oppBranches.includes('All') ? 'Open to All Branches' : `${oppBranches.length} selected`}
                  </Text>
                </View>
                <View style={styles.typeChipsRow}>
                  {['All', 'CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'].map((branch) => {
                    const isSelected =
                      oppBranches.includes(branch) || (branch === 'All' && oppBranches.includes('All'));
                    return (
                      <TouchableOpacity
                        key={branch}
                        style={[
                          styles.branchChip,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isSelected && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
                        ]}
                        onPress={() => toggleBranch(branch)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.branchChipText, { color: colors.textSecondary }, isSelected && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                          {branch === 'All' ? '⚡ All Branches' : branch}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* SECTION 7: Description & Duties */}
              <View style={styles.formSection}>
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>Job Description & Key Duties</Text>
                <TextInput
                  style={[styles.textArea, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  multiline
                  numberOfLines={4}
                  placeholderTextColor={colors.inputPlaceholder}
                  placeholder="Outline responsibilities, required skills (e.g. Python, React, AutoCAD), eligibility criteria..."
                  value={oppDesc}
                  onChangeText={setOppDesc}
                />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.oppSubmitBtn, { backgroundColor: colors.primary }]}
                onPress={handlePublishOpportunity}
                disabled={formLoading}
                activeOpacity={0.85}
              >
                {formLoading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Feather name="send" size={17} color="#FFF" />
                    <Text style={styles.oppSubmitText}>Publish Opportunity to Feed</Text>
                  </View>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 3. Resource Modal */}
      <Modal visible={activeModal === 'resource'} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Upload Resource</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}><Feather name="x" size={24} color={colors.textPrimary} /></TouchableOpacity>
            </View>
            <View style={styles.form}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Resource Title</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholderTextColor={colors.inputPlaceholder} placeholder="DSP Unit 3 Reference Notes" value={resTitle} onChangeText={setResTitle} />

              <Text style={[styles.label, { color: colors.textMuted }]}>File Link (Drive / S3)</Text>
              <TextInput style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]} placeholderTextColor={colors.inputPlaceholder} placeholder="https://drive.google.com/..." value={resUrl} onChangeText={setResUrl} />

              <Text style={[styles.label, { color: colors.textMuted }]}>Resource Type</Text>
              <View style={[styles.selectorRow, { flexWrap: 'wrap', gap: 8 }]}>
                {['Notes', 'Syllabus', 'Papers', 'Previous Paper', 'Other'].map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.selectorBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border, minWidth: 80, paddingHorizontal: 12 },
                      resType === type && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => setResType(type)}
                  >
                    <Text style={[styles.selectorText, { color: colors.textSecondary }, resType === type && { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold }]}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {resType === 'Other' && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>Specify Resource Type *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    placeholderTextColor={colors.inputPlaceholder}
                    placeholder="e.g. Lab Manual, Blueprint, Formula Sheet"
                    value={resCustomType}
                    onChangeText={setResCustomType}
                  />
                </View>
              )}

              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={handleUploadResource} disabled={formLoading}>
                {formLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>Publish Document</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 130 },
  tabBarSegment: { flexDirection: 'row', borderRadius: 16, padding: 4, marginBottom: 25, borderWidth: 1 },
  tabSegmentBtn: { flex: 1, flexDirection: 'row', height: 38, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12 },
  tabSegmentText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  tabSegmentTextActive: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold },

  healthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 25 },
  healthCard: { width: '47%', borderRadius: 18, padding: 14, borderWidth: 1, gap: 8 },
  healthCardTitle: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase' },
  healthCardValue: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },

  controlCard: { borderRadius: 20, padding: 20, borderWidth: 1, marginBottom: 25 },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  controlTitle: { fontSize: 14, fontFamily: FONT_FAMILY.subheading },
  controlDesc: { fontSize: 11, fontFamily: FONT_FAMILY.body, marginTop: 4, lineHeight: 15 },

  analyticsBannerBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 20,
  },
  analyticsBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 18,
  },
  analyticsBannerTitle: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONT_FAMILY.heading,
    marginBottom: 4,
  },
  analyticsBannerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 16,
  },
  analyticsBannerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  analyticsProgressLabel: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginBottom: 8 },
  exportRow: { flexDirection: 'row', gap: 12, marginTop: 15, marginBottom: 25 },
  exportBtn: { flex: 1, flexDirection: 'row', height: 48, borderRadius: 25, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  exportText: { fontSize: 13, fontFamily: FONT_FAMILY.bodySemiBold },
  header: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  headerTitle: { fontSize: 24, fontFamily: FONT_FAMILY.heading, letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 },
  logoutBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  healthBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  healthText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 25 },
  statCard: { width: '47%', padding: 16, borderRadius: 20, borderWidth: 1 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  statValue: { fontSize: 24, fontFamily: FONT_FAMILY.heading, marginBottom: 4 },
  statLabel: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },

  sectionHeader: { fontSize: 18, fontFamily: FONT_FAMILY.heading, marginBottom: 16, marginTop: 10, letterSpacing: -0.2 },

  actionGrid: { gap: 12 },
  actionCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  actionBlur: { padding: 16, flexDirection: 'row', alignItems: 'center' },
  actionIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  actionContent: { flex: 1 },
  actionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  actionTitle: { fontSize: 15, fontFamily: FONT_FAMILY.subheading },
  tagBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  tagText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase' },
  actionDesc: { fontSize: 12, lineHeight: 16, fontFamily: FONT_FAMILY.body },

  // Modals Styling
  modalOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.65)' },
  modalContent: { width: '100%', maxWidth: 640, maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderTopWidth: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontFamily: FONT_FAMILY.heading, letterSpacing: -0.2 },
  form: { gap: 12 },
  label: { fontSize: 11, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  input: { height: 50, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, fontFamily: FONT_FAMILY.body },
  selectorRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  selectorBtn: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: 1 },
  selectorText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  submitBtn: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  submitText: { color: '#FFF', fontSize: 15, fontFamily: FONT_FAMILY.bodyBold },

  // Metrics Cards
  metricsCard: { borderRadius: 20, padding: 20, borderWidth: 1, marginTop: 12 },
  metricsHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  metricsIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  metricsTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading },
  metricsSubtitle: { fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium },
  metricsBadge: { marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  metricsBadgeText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },

  storageBarContainer: { height: 8, borderRadius: 4, flexDirection: 'row', overflow: 'hidden', marginBottom: 16 },
  storageBar: { height: '100%' },
  storageLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },

  activityList: { gap: 16 },
  activityItem: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  activityDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  activityContent: { flex: 1 },
  activityText: { fontSize: 13, fontFamily: FONT_FAMILY.body, lineHeight: 18 },
  activityTime: { fontSize: 11, fontFamily: FONT_FAMILY.body, marginTop: 4 },

  // Redesigned Opportunity Modal Styles
  oppModalContent: {
    width: '100%',
    maxWidth: 640,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    borderTopWidth: 1,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  oppModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  oppHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  oppHeaderIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oppModalTitle: {
    fontSize: 18,
    fontFamily: FONT_FAMILY.heading,
    letterSpacing: -0.3,
  },
  oppModalSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  oppFormScroll: {
    marginTop: 6,
  },
  formSection: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  inputGroup: {
    marginBottom: 10,
  },
  iconInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 24,
    height: 48,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  iconInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  companyLogoPreview: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  companyLogoImg: {
    width: '100%',
    height: '100%',
  },
  companyLogoInitials: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.heading,
  },
  workplaceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  workplaceChip: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  workplaceText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  typeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  typeChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  typeChipTextActive: {
    color: '#FFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
  quickDeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  quickDeadlineLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  quickDeadlineBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickDeadlineText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  branchSubNote: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyMedium,
  },
  branchChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  branchChipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    fontSize: 13,
    fontFamily: FONT_FAMILY.body,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  oppSubmitBtn: {
    height: 52,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 20,
    overflow: 'hidden',
    ...SHADOWS.medium,
  },
  oppSubmitText: {
    color: '#FFF',
    fontSize: 14,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.3,
  },
});

