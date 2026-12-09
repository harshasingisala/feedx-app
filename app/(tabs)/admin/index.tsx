import { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Dimensions, Platform } from 'react-native';
import { COLORS, FONT, FONT_FAMILY, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { LinearGradient } from 'expo-linear-gradient';
import { useResponsive } from '@/constants/responsive';

interface StatCardProps {
  title: string;
  count: number | string;
  icon: any;
  cardWidth?: string | number;
}

const StatCard = ({ title, count, icon, cardWidth }: StatCardProps) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.statCardContainer, cardWidth ? { width: cardWidth as any } : undefined]}>
      <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconCircle, { backgroundColor: colors.blueTint }]}>
           <MaterialCommunityIcons name={icon} size={22} color={colors.primary} />
        </View>
        <View style={styles.statText}>
          <Text style={[styles.statCount, { color: colors.textPrimary }]}>{count || 0}</Text>
          <Text style={[styles.statTitle, { color: colors.textMuted }]}>{title}</Text>
        </View>
      </View>
    </View>
  );
};

interface ModuleBtnProps {
  title: string;
  subtitle: string;
  icon: any;
  route: any;
  color: string;
  tint?: string;
}

const ModuleBtn = ({ title, subtitle, icon, route, color, tint }: ModuleBtnProps) => {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <TouchableOpacity 
      style={[styles.moduleBtn, { backgroundColor: colors.card, borderColor: colors.border }]} 
      activeOpacity={0.8}
      onPress={() => router.push(route)}
    >
      <View style={[styles.moduleIconBox, { backgroundColor: tint || colors.blueTint }]}>
        <MaterialCommunityIcons name={icon} size={26} color={color} />
      </View>
      <View style={styles.moduleInfo}>
        <Text style={[styles.moduleTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.moduleSubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
};

export default function AdminDashboard() {
  const router = useRouter();
  const { user, signOut } = useUser();
  const { colors } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger, isDesktopOrLaptop, isSmallPhone, contentMaxWidth } = useResponsive();
  const statCardWidth = isSmallPhone ? '100%' : isDesktopOrLaptop ? '23.5%' : '48.5%';
  const [stats, setStats] = useState<Record<string, number>>({
    activeStudents: 0,
    pendingTasks: 0,
    systemLogs: 0,
    resources: 0,
    totalGrievances: 0,
    pendingGrievances: 0,
    reviewGrievances: 0,
    resolvedGrievances: 0,
    issueCount: 0,
    suggestionCount: 0,
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [scopeMode, setScopeMode] = useState<'global' | 'college'>(user?.role === 'super_admin' ? 'global' : 'college');

  const isSuperAdmin = user?.role === 'super_admin';

  const fetchStats = async () => {
    setIsSyncing(true);
    try {
      const effectiveCollegeId = user?.college_id || null;
      const collegeId = isSuperAdmin 
        ? (scopeMode === 'college' ? effectiveCollegeId : null) 
        : effectiveCollegeId;

      // Direct queries scoped strictly by college
      let sQuery = supabase.from('students').select('*', { count: 'exact', head: true });
      let eQuery = supabase.from('events').select('*', { count: 'exact', head: true });
      let nQuery = supabase.from('notifications').select('*', { count: 'exact', head: true });
      let rQuery = supabase.from('resources').select('*', { count: 'exact', head: true });

      // Grievance metrics from issues table
      let iTotalQuery = supabase.from('issues').select('*', { count: 'exact', head: true });
      let iPendingQuery = supabase.from('issues').select('*', { count: 'exact', head: true }).eq('status', 'pending');
      let iReviewQuery = supabase.from('issues').select('*', { count: 'exact', head: true }).in('status', ['in_progress', 'under_review']);
      let iResolvedQuery = supabase.from('issues').select('*', { count: 'exact', head: true }).eq('status', 'resolved');

      // Ideas & Feedback from dedicated tables (note: support_suggestions/feedbacks may not have college_id in all DBs)
      const suggQuery = supabase.from('support_suggestions').select('*', { count: 'exact', head: true });
      const fbQuery = supabase.from('support_feedbacks').select('*', { count: 'exact', head: true });

      if (collegeId) {
        sQuery = sQuery.eq('college_id', collegeId);
        eQuery = eQuery.eq('college_id', collegeId);
        nQuery = nQuery.eq('college_id', collegeId);
        rQuery = rQuery.eq('college_id', collegeId);
        iTotalQuery = iTotalQuery.eq('college_id', collegeId).neq('status', 'rejected').neq('triage_status', 'rejected').neq('triage_status', 'merged');
        iPendingQuery = iPendingQuery.eq('college_id', collegeId).neq('triage_status', 'rejected').neq('triage_status', 'merged');
        iReviewQuery = iReviewQuery.eq('college_id', collegeId).neq('triage_status', 'rejected').neq('triage_status', 'merged');
        iResolvedQuery = iResolvedQuery.eq('college_id', collegeId).eq('status', 'resolved');
      }

      const [s, ev, n, r, iTotal, iPending, iReview, iResolved, sSugg, sFb] = await Promise.all([
        sQuery,
        eQuery,
        nQuery,
        rQuery,
        iTotalQuery,
        iPendingQuery,
        iReviewQuery,
        iResolvedQuery,
        suggQuery,
        fbQuery,
      ]);

      let studentCount = s.count || 0;
      if (studentCount === 0 && collegeId) {
        const { count: userStudentCount } = await supabase
          .from('users')
          .select('*', { count: 'exact', head: true })
          .eq('college_id', collegeId);
        studentCount = userStudentCount || 0;
      }

      setStats({
        activeStudents: studentCount,
        pendingTasks: ev.count || 0,
        systemLogs: n.count || 0,
        resources: r.count || 0,
        totalGrievances: iTotal.count || 0,
        pendingGrievances: iPending.count || 0,
        reviewGrievances: iReview.count || 0,
        resolvedGrievances: iResolved.count || 0,
        issueCount: iTotal.count || 0,
        suggestionCount: sSugg.count || 0,
      });
    } catch (e: any) {
      console.log('Stats error', e);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStats();
    }, 0);

    // Subscribe to all metric-influencing tables for real-time dashboard updates
    const channel = supabase.channel(`admin-dashboard-metrics-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'opportunities' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resources' }, () => fetchStats())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues' }, () => fetchStats())
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [scopeMode, user?.college_id]);

  const handleExitPortal = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/user_profile' as any);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: safeTop, paddingBottom: Math.max(safeBottom + 96, 120) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
              <TouchableOpacity 
                style={[styles.actionBtn, { marginRight: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]} 
                onPress={handleExitPortal}
                activeOpacity={0.7}
              >
                <Feather name="arrow-left" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <View style={styles.syncIndicator}>
                  <View style={[styles.syncDot, { backgroundColor: isSyncing ? colors.orange : '#0055FF' }]} />
                  <Text style={[styles.syncText, { color: colors.textMuted }]}>{isSyncing ? 'SYNCING...' : 'SYSTEM STABLE'}</Text>
                  <Text style={[styles.roleScopeBadge, { color: isSuperAdmin ? colors.orangeDark : colors.primary }]}>
                    {isSuperAdmin ? '• SUPER ADMIN' : '• CAMPUS ADMIN'}
                  </Text>
                </View>
                <Text style={[styles.brandText, { color: colors.textPrimary }]}>COMMAND <Text style={[styles.proBadge, { color: colors.primary }]}>DECK</Text></Text>
                <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY.bodyMedium, color: colors.textSecondary, marginTop: 3 }} numberOfLines={1}>
                  {user?.college_name || (isSuperAdmin ? 'FEEDX Master Control' : 'Government Institute of Electronics')}
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]} onPress={fetchStats}>
                 <Feather name="refresh-cw" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.actionBtn, { backgroundColor: colors.dangerTint, borderWidth: 1, borderColor: colors.border }]} 
                onPress={() => {
                  FeedxAlert.alert(
                    'Admin Portal Session',
                    'Choose an action:',
                    [
                      {
                        text: 'Close Portal',
                        onPress: handleExitPortal,
                      },
                      {
                        text: 'Sign Out',
                        style: 'destructive',
                        onPress: async () => {
                          await signOut();
                          router.replace('/login');
                        },
                      },
                      { text: 'Cancel', style: 'cancel' },
                    ]
                  );
                }}
              >
                 <Feather name="power" size={18} color={colors.danger} />
              </TouchableOpacity>
            </View>
        </View>

        {/* Super Admin Scope Toggle Pill */}
        {isSuperAdmin && (
          <View style={[styles.scopeToggleContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.scopeBtn, scopeMode === 'global' && { backgroundColor: colors.primary }]}
              onPress={() => setScopeMode('global')}
            >
              <MaterialCommunityIcons name="earth" size={14} color={scopeMode === 'global' ? '#FFF' : colors.textSecondary} />
              <Text style={[styles.scopeBtnText, { color: colors.textSecondary }, scopeMode === 'global' && styles.scopeBtnTextActive]}>Global System Scope</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.scopeBtn, scopeMode === 'college' && { backgroundColor: colors.primary }]}
              onPress={() => setScopeMode('college')}
            >
              <MaterialCommunityIcons name="school" size={14} color={scopeMode === 'college' ? '#FFF' : colors.textSecondary} />
              <Text style={[styles.scopeBtnText, { color: colors.textSecondary }, scopeMode === 'college' && styles.scopeBtnTextActive]}>Campus Scope</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.statsGrid}>
           <StatCard title="STUDENTS" count={stats.activeStudents} icon="shield-account" cardWidth={statCardWidth} />
           <StatCard title="GRIEVANCES" count={stats.totalGrievances || stats.pendingGrievances} icon="lifebuoy" cardWidth={statCardWidth} />
           <StatCard title="NOTIFS" count={stats.systemLogs} icon="broadcast" cardWidth={statCardWidth} />
           <StatCard title="RESOURCES" count={stats.resources} icon="layers-triple" cardWidth={statCardWidth} />
        </View>

        {/* Support Desk Live Breakdown Banner */}
        <View style={[styles.supportBreakdownContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.supportBreakdownHeader}>
            <View style={styles.supportBreakdownTitleRow}>
              <MaterialCommunityIcons name="lifebuoy" size={16} color={colors.danger} />
              <Text style={[styles.supportBreakdownTitle, { color: colors.danger }]}>SUPPORT DESK SUMMARY</Text>
            </View>
            <Text style={[styles.supportBreakdownTotal, { color: colors.textPrimary }]}>{stats.totalGrievances} Total</Text>
          </View>
          <View style={styles.supportPillRow}>
            <View style={[styles.supportPill, { backgroundColor: colors.dangerTint, borderColor: colors.border }]}>
              <Text style={[styles.supportPillText, { color: colors.danger }]}>{stats.pendingGrievances} Pending</Text>
            </View>
            <View style={[styles.supportPill, { backgroundColor: colors.orangeTint, borderColor: colors.border }]}>
              <Text style={[styles.supportPillText, { color: colors.orangeDark }]}>{stats.reviewGrievances} Review</Text>
            </View>
            <View style={[styles.supportPill, { backgroundColor: 'rgba(0, 85, 255, 0.12)', borderColor: colors.border }]}>
              <Text style={[styles.supportPillText, { color: '#0055FF' }]}>{stats.resolvedGrievances} Resolved</Text>
            </View>
            <View style={[styles.supportPill, { backgroundColor: colors.blueTint, borderColor: colors.border }]}>
              <Text style={[styles.supportPillText, { color: colors.primary }]}>{stats.suggestionCount} Ideas</Text>
            </View>
          </View>
        </View>

        {/* Host Campus Event Banner Action */}
        <TouchableOpacity
          style={[styles.hostEventBanner, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}
          activeOpacity={0.85}
          onPress={() => router.push('/(tabs)/admin/events' as any)}
        >
          <View style={styles.hostEventGradient}>
            <View style={[styles.hostEventIconBox, { backgroundColor: colors.activeBlueLens, borderColor: colors.primary }]}>
              <MaterialCommunityIcons name="calendar-star" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.hostEventTitle, { color: colors.textPrimary }]}>Host Campus Event</Text>
                <View style={[styles.hostEventNewBadge, { backgroundColor: colors.orangeTint }]}>
                  <Text style={[styles.hostEventNewBadgeText, { color: colors.orangeDark }]}>NEW</Text>
                </View>
              </View>
              <Text style={[styles.hostEventSub, { color: colors.textSecondary }]}>
                Publish college fests, workshops & hackathons for your students to register
              </Text>
            </View>
            <View style={[styles.hostEventActionBtn, { backgroundColor: colors.primary }]}>
              <Text style={styles.hostEventActionBtnText}>Create</Text>
              <Feather name="arrow-right" size={13} color="#FFF" />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.operationalSection}>
           <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Operations</Text>
           <View style={styles.modulesGrid}>
              {isSuperAdmin && (
                <ModuleBtn
                  title="College Profile"
                  subtitle="Manage college information"
                  icon="school-outline"
                  route="/(tabs)/admin/colleges"
                  color={colors.primary}
                  tint={colors.blueTint}
                />
              )}
              <ModuleBtn
                title="Broadcasting"
                subtitle="Announcements, Notices & Polls"
                icon="message-flash-outline"
                route="/(tabs)/admin/notifications"
                color={colors.orangeDark}
                tint={colors.orangeTint}
              />
              <ModuleBtn
                title="Support Desk"
                subtitle={`${stats.totalGrievances} Total • ${stats.pendingGrievances} Pending • ${stats.reviewGrievances} Review`}
                icon="lifebuoy"
                route="/(tabs)/admin/issues"
                color={colors.danger}
                tint={colors.dangerTint}
              />
              <ModuleBtn
                title={isSuperAdmin ? "Student Registry" : "Manage Students"}
                subtitle={isSuperAdmin ? "Global student enrollment & registry" : `${stats.activeStudents} Campus Students • Edit & Manage Records`}
                icon={isSuperAdmin ? "account-details" : "account-group-outline"}
                route="/(tabs)/admin/students"
                color={colors.primary}
                tint={colors.blueTint}
              />
              <ModuleBtn
                title="Previous Papers"
                subtitle="Exam questions & study resources"
                icon="layers-triple"
                route="/(tabs)/admin/resources"
                color={colors.primary}
                tint={colors.blueTint}
              />
              <ModuleBtn
                title="Events Hub"
                subtitle="Registrations & QR attendance"
                icon="calendar-star"
                route="/(tabs)/admin/events"
                color={colors.primary}
                tint={colors.blueTint}
              />
              {isSuperAdmin && (
                <ModuleBtn
                  title="Task Registry"
                  subtitle="Assign tasks & track completion"
                  icon="clipboard-list"
                  route="/(tabs)/admin/tasks"
                  color={colors.orangeDark}
                  tint={colors.orangeTint}
                />
              )}
              {isSuperAdmin && (
                <ModuleBtn
                  title="Admin Registry"
                  subtitle="Manage institution admins"
                  icon="shield-account"
                  route="/(tabs)/admin/admins"
                  color={colors.primary}
                  tint={colors.blueTint}
                />
              )}
              {isSuperAdmin && (
                <ModuleBtn
                  title="Academics"
                  subtitle="Timetables & schedules"
                  icon="calendar-multiselect"
                  route="/(tabs)/admin/timetable"
                  color={colors.primary}
                  tint={colors.blueTint}
                />
              )}
              <ModuleBtn
                title="Placements"
                subtitle="Job & internship opportunities"
                icon="briefcase-plus"
                route="/(tabs)/admin/opportunities"
                color={colors.orangeDark}
                tint={colors.orangeTint}
              />
              {isSuperAdmin && (
                <ModuleBtn
                  title="Security Matrix"
                  subtitle="User roles & overrides"
                  icon="shield-key"
                  route="/(tabs)/admin/security"
                  color={colors.danger}
                  tint={colors.dangerTint}
                />
              )}
           </View>
        </View>

        <View style={styles.footer}>
           <Text style={[styles.footerText, { color: colors.textMuted }]}>FEEDX OS v3.0.0 • CONCURRENT ADMIN CONTROL</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingBottom: 120 },
  header: { paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  headerActions: { flexDirection: 'row', gap: 10 },
  syncIndicator: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 4 },
  syncDot: { width: 6, height: 6, borderRadius: 3 },
  syncText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 1 },
  roleScopeBadge: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
  scopeToggleContainer: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginHorizontal: 20,
    marginBottom: 20,
    borderWidth: 1,
    gap: 4,
  },
  scopeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  scopeBtnText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  scopeBtnTextActive: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
  brandText: { fontSize: 24, fontFamily: FONT_FAMILY.heading },
  proBadge: { fontFamily: FONT_FAMILY.subheading },
  actionBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, justifyContent: 'space-between', marginBottom: 24 },
  statCardContainer: { width: '48%', marginBottom: 12 },
  statCard: { minHeight: 76, borderRadius: 20, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1 },
  iconCircle: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statText: { flex: 1 },
  statCount: { fontSize: 20, fontFamily: FONT_FAMILY.heading },
  statTitle: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, textTransform: 'uppercase', letterSpacing: 0.5 },
  operationalSection: { paddingHorizontal: 20 },
  supportBreakdownContainer: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  supportBreakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  supportBreakdownTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  supportBreakdownTitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 1,
  },
  supportBreakdownTotal: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.heading,
  },
  supportPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  supportPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  supportPillText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  sectionTitle: { fontSize: 12, fontFamily: FONT_FAMILY.subheading, textTransform: 'uppercase', marginBottom: 14, letterSpacing: 0.8 },
  modulesGrid: { gap: 12 },
  moduleBtn: { minHeight: 78, borderRadius: 20, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 16 },
  moduleIconBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  moduleInfo: { flex: 1 },
  moduleTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, textAlign: 'left' },
  moduleSubtitle: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 3, textAlign: 'left', lineHeight: 17 },
  footer: { marginTop: 60, alignItems: 'center' },
  footerText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyMedium, letterSpacing: 1 },
  hostEventBanner: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  hostEventGradient: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  hostEventIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  hostEventTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.subheading,
  },
  hostEventNewBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  hostEventNewBadgeText: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  hostEventSub: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.body,
    marginTop: 2,
    lineHeight: 16,
  },
  hostEventActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 25,
    marginLeft: 8,
  },
  hostEventActionBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
