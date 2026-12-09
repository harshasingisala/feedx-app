import React, { useEffect, useState, useMemo } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, ActivityIndicator, Modal, ScrollView, TextInput, Platform, Image } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import {
  addIssueTimelineEntry,
  superAdminApproveIssue,
  superAdminRejectIssue,
  superAdminMergeIssues,
  getSuperAdminSupportAnalytics
} from '@/services/supabaseService';
import { exportReportAsCsv, downloadOrOpenFile } from '@/services/downloadService';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { COLORS, FONT_FAMILY, SHADOWS, RADIUS } from '@/constants/theme';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { isAdminRole } from '@/utils/roles';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';

interface Issue {
  id: string;
  title: string;
  description: string;
  status: string;
  triage_status?: string;
  priority?: string;
  category?: string;
  location?: string;
  building?: string;
  floor?: string;
  room?: string;
  attachments?: string[];
  attachment_urls?: string[];
  assigned_admin?: string;
  affected_count?: number;
  created_at: string;
  is_anonymous?: boolean;
  response?: string;
  college_id?: string;
  user_id?: string;
  users?: {
    id?: string;
    full_name?: string;
    email?: string;
    phone?: string;
    roll_number?: string;
    pin_number?: string;
    branch?: string;
    year?: string;
    academic_year?: string;
    semester?: string;
    college_id?: string;
    college_name?: string;
    college_code?: string;
  };
  colleges?: { id?: string; college_name?: string; name?: string };
  admin_users?: { full_name: string };
}

interface ChatMessage {
  id?: string;
  issue_id: string;
  status?: string;
  note: string;
  actor_id?: string;
  created_at: string;
}

const TriageBadge = ({ triageStatus, status }: { triageStatus?: string; status: string }) => {
  const config: Record<string, { color: string; label: string }> = {
    'pending_review': { color: '#FF8000', label: 'SUPER ADMIN TRIAGE' },
    'approved': { color: '#0055FF', label: 'COLLEGE DESK' },
    'rejected': { color: '#FF8000', label: 'REJECTED' },
    'merged': { color: '#0055FF', label: 'MERGED' },
    'in_progress': { color: '#0055FF', label: 'IN PROGRESS' },
    'resolved': { color: '#0055FF', label: 'RESOLVED' },
  };

  const key = (triageStatus === 'pending_review' || triageStatus === 'rejected' || triageStatus === 'merged')
    ? triageStatus
    : (status === 'resolved' ? 'resolved' : status === 'in_progress' ? 'in_progress' : 'approved');

  const current = config[key] || { color: '#FF8000', label: 'TRIAGE' };

  return (
    <View style={[styles.badge, { backgroundColor: current.color + '20', borderColor: current.color + '40' }]}>
      <Text style={[styles.badgeText, { color: current.color }]}>{current.label}</Text>
    </View>
  );
};

export default function AdminIssuesConsole() {
  const router = useRouter();
  const { user, booting, isSuperAdmin } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, isTabletOrLarger, contentMaxWidth } = useResponsive();
  const isAdmin = isAdminRole(user);

  useEffect(() => {
    if (booting) return;
    if (!user || !user.id || user.is_active === false) {
      router.replace('/login');
      return;
    }
    if (!isAdmin) {
      FeedxAlert.alert('Access Denied', 'Administrative privileges are required to access the Grievance Console.');
      router.replace('/(tabs)');
    }
  }, [booting, user, isAdmin, router]);

  const [issues, setIssues] = useState<Issue[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [reportType, setReportType] = useState<'issues' | 'suggestions' | 'feedbacks'>('issues');
  const [loading, setLoading] = useState(true);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<any | null>(null);
  const [selectedFeedback, setSelectedFeedback] = useState<any | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'triage' | 'approved'>('triage');
  const [analytics, setAnalytics] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [targetMergeId, setTargetMergeId] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [exportingReport, setExportingReport] = useState(false);

  // Multi-dimensional Filter State
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in_progress' | 'resolved'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Live Chat Session with Student
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newChatMessage, setNewChatMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  const handleExportReports = async () => {
    try {
      setExportingReport(true);
      if (reportType === 'issues') {
        if (issues.length === 0) {
          FeedxAlert.alert('No Grievances', 'There are no grievance records to export.');
          return;
        }
        const headers = [
          'Grievance ID',
          'Student Name',
          'PIN / Roll No',
          'Email',
          'Phone',
          'Branch',
          'Academic Year',
          'College Campus',
          'Category',
          'Priority',
          'Title',
          'Description',
          'Affected Count',
          'Status',
          'Triage Status',
          'Reported Date',
          'Resolution Note'
        ];
        const rows = issues.map((i) => [
          i.id,
          i.is_anonymous ? 'Anonymous Student' : (i.users?.full_name || 'Student'),
          i.is_anonymous ? 'Protected' : (i.users?.pin_number || i.users?.roll_number || 'N/A'),
          i.is_anonymous ? 'Protected' : (i.users?.email || 'N/A'),
          i.is_anonymous ? 'Protected' : (i.users?.phone || 'N/A'),
          i.users?.branch || 'N/A',
          i.users?.year || i.users?.academic_year || 'N/A',
          i.users?.college_name || i.colleges?.college_name || i.colleges?.name || 'Institution Desk',
          i.category || 'General',
          i.priority || 'Medium',
          i.title || '',
          i.description || '',
          i.affected_count || 1,
          i.status || 'pending',
          i.triage_status || 'approved',
          i.created_at ? new Date(i.created_at).toLocaleString() : '',
          i.response || ''
        ]);
        await exportReportAsCsv(
          `feedx_grievances_report_${Date.now()}`,
          'College Grievance Support Desk Official Report',
          headers,
          rows
        );
      } else if (reportType === 'suggestions') {
        if (suggestions.length === 0) {
          FeedxAlert.alert('No Suggestions', 'There are no suggestion records to export.');
          return;
        }
        const headers = ['Suggestion ID', 'Category', 'Title', 'Description', 'Expected Benefits', 'Submitted Date'];
        const rows = suggestions.map((s) => [
          s.id || '',
          s.category || 'General',
          s.title || '',
          s.description || '',
          s.expected_benefits || 'N/A',
          s.created_at ? new Date(s.created_at).toLocaleString() : ''
        ]);
        await exportReportAsCsv(
          `feedx_suggestions_report_${Date.now()}`,
          'Student Institutional Suggestions Official Report',
          headers,
          rows
        );
      } else {
        if (feedbacks.length === 0) {
          FeedxAlert.alert('No Feedback', 'There are no feedback records to export.');
          return;
        }
        const headers = ['Feedback ID', 'Category', 'Rating (Stars)', 'Feedback Content', 'Submitted Date'];
        const rows = feedbacks.map((f) => [
          f.id || '',
          f.category || 'General',
          `${f.rating || 5}/5 Stars`,
          f.feedback_text || '',
          f.created_at ? new Date(f.created_at).toLocaleString() : ''
        ]);
        await exportReportAsCsv(
          `feedx_feedback_report_${Date.now()}`,
          'Student Feedback & Rating Official Report',
          headers,
          rows
        );
      }
    } catch (e: any) {
      FeedxAlert.alert('Export Error', e.message || 'Failed to export report.');
    } finally {
      setExportingReport(false);
    }
  };

  const handleExportSingleIssue = async (issue: Issue) => {
    try {
      const headers = [
        'Field',
        'Details'
      ];
      const rows = [
        ['Grievance ID', issue.id],
        ['Student Reporter', issue.is_anonymous ? 'Anonymous Student' : (issue.users?.full_name || 'Student')],
        ['PIN / Roll Number', issue.is_anonymous ? 'Protected' : (issue.users?.pin_number || issue.users?.roll_number || 'N/A')],
        ['Email', issue.is_anonymous ? 'Protected' : (issue.users?.email || 'N/A')],
        ['Phone', issue.is_anonymous ? 'Protected' : (issue.users?.phone || 'N/A')],
        ['Branch & Course', issue.users?.branch || 'N/A'],
        ['Academic Year', issue.users?.year || issue.users?.academic_year || 'N/A'],
        ['Campus / College', issue.users?.college_name || issue.colleges?.college_name || issue.colleges?.name || 'Institution Desk'],
        ['Category', issue.category || 'General'],
        ['Priority Level', issue.priority || 'Medium'],
        ['Status', issue.status || 'pending'],
        ['Triage Status', issue.triage_status || 'approved'],
        ['Reported Date', issue.created_at ? new Date(issue.created_at).toLocaleString() : ''],
        ['Title', issue.title || ''],
        ['Description', issue.description || ''],
        ['Resolution Note', issue.response || 'No resolution note added yet.']
      ];
      await exportReportAsCsv(
        `feedx_ticket_${issue.id.slice(0, 8)}_${Date.now()}`,
        `Support Grievance Ticket #${issue.id.slice(0, 8)} Summary`,
        headers,
        rows
      );
    } catch (e: any) {
      FeedxAlert.alert('Export Error', e.message || 'Failed to download ticket summary.');
    }
  };

  const fetchIssues = async () => {
    try {
      setLoading(true);
      let issuesQuery = supabase
        .from('issues')
        .select(`
          *,
          users:user_id(
            id,
            full_name,
            email,
            phone,
            pin_number,
            branch,
            year,
            college_id
          ),
          colleges(id, college_name)
        `)
        .order('created_at', { ascending: false })
        .limit(200);

      let suggQuery = supabase
        .from('support_suggestions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      let fbQuery = supabase
        .from('support_feedbacks')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      // Role-based College isolation: strictly scope grievances to their own assigned college
      const effectiveCollegeId = user?.college_id || null;

      if (!isSuperAdmin) {
        if (effectiveCollegeId) {
          issuesQuery = issuesQuery
            .eq('college_id', effectiveCollegeId)
            .neq('status', 'rejected');
          suggQuery = suggQuery.eq('college_id', effectiveCollegeId);
          fbQuery = fbQuery.eq('college_id', effectiveCollegeId);
        } else {
          setIssues([]);
          setSuggestions([]);
          setFeedbacks([]);
          setLoading(false);
          return;
        }
      }

      let loadedIssues: any[] = [];
      let usedAnonymizedSource = false;

      // Prefer anonymized admin grievance RPCs (confidential identity protection + college scoping)
      try {
        const rpcRes = isSuperAdmin
          ? await supabase.rpc('get_admin_grievances', { p_college_id: null, p_status: null })
          : await supabase.rpc('get_approved_campus_issues');
        if (!rpcRes.error && Array.isArray(rpcRes.data)) {
          loadedIssues = rpcRes.data;
          usedAnonymizedSource = true;
        } else if (!isSuperAdmin) {
          const fallbackRpc = await supabase.rpc('get_admin_grievances', {
            p_college_id: user?.college_id || null,
            p_status: null,
          });
          if (!fallbackRpc.error && Array.isArray(fallbackRpc.data)) {
            loadedIssues = fallbackRpc.data;
            usedAnonymizedSource = true;
          }
        }
      } catch (_) {}

      const [suggRpcRes, fbRpcRes] = await Promise.all([
        Promise.resolve(supabase.rpc('get_admin_support_suggestions', { p_college_id: isSuperAdmin ? null : effectiveCollegeId })).catch(() => ({ data: null, error: true })),
        Promise.resolve(supabase.rpc('get_admin_support_feedbacks', { p_college_id: isSuperAdmin ? null : effectiveCollegeId })).catch(() => ({ data: null, error: true })),
      ]);

      const [issuesRes, suggRes, fbRes] = await Promise.all([
        usedAnonymizedSource ? Promise.resolve({ data: loadedIssues, error: null }) : issuesQuery,
        !suggRpcRes.error && Array.isArray(suggRpcRes.data) ? Promise.resolve({ data: suggRpcRes.data, error: null }) : suggQuery,
        !fbRpcRes.error && Array.isArray(fbRpcRes.data) ? Promise.resolve({ data: fbRpcRes.data, error: null }) : fbQuery
      ]);

      if (issuesRes.error) {
        console.warn('[AdminIssues] Issues query warning:', issuesRes.error.message);
      }

      loadedIssues = issuesRes.data || [];
      let loadedSuggestions = suggRes.data || [];
      let loadedFeedbacks = fbRes.data || [];

      // Enrich student roll numbers and submitter college IDs ONLY for non-anonymous items (preserve confidential whistleblower identity)
      const submitterIds = Array.from(new Set([
        ...loadedIssues.filter((i: any) => !i.is_anonymous).map((i: any) => i.user_id),
        ...loadedSuggestions.filter((s: any) => !s.is_anonymous).map((s: any) => s.user_id),
        ...loadedFeedbacks.filter((f: any) => !f.is_anonymous).map((f: any) => f.user_id),
      ].filter(Boolean)));

      const studentMap: Record<string, any> = {};
      const userCollegeMap: Record<string, string> = {};

      if (submitterIds.length > 0) {
        const [stRes, usrRes] = await Promise.all([
          supabase.from('students').select('id, roll_number, pin_number, year, college_id').in('id', submitterIds),
          supabase.from('users').select('id, college_id').in('id', submitterIds),
        ]);
        (stRes.data || []).forEach((s: any) => {
          studentMap[s.id] = s;
          if (s.college_id) userCollegeMap[s.id] = s.college_id;
        });
        (usrRes.data || []).forEach((u: any) => {
          if (u.college_id && !userCollegeMap[u.id]) userCollegeMap[u.id] = u.college_id;
        });
      }

      loadedIssues = loadedIssues.map((i: any) => {
        const st = studentMap[i.user_id];
        const collegeName = i.colleges?.college_name || i.colleges?.name;
        if (i.is_anonymous) {
          return {
            ...i,
            users: collegeName ? { college_name: collegeName } : undefined,
          };
        }
        return {
          ...i,
          users: i.users
            ? {
              ...i.users,
              roll_number: st?.roll_number || i.users.pin_number,
              pin_number: i.users.pin_number || st?.pin_number || st?.roll_number,
              academic_year: i.users.year || st?.year,
              college_name: collegeName,
            }
            : i.users,
        };
      });

      if (!isSuperAdmin) {
        // College Admins can view grievances from their college or their students that are approved / escalated
        loadedIssues = loadedIssues.filter((i: any) => {
          const resolvedCollege = i.college_id || i.users?.college_id || userCollegeMap[i.user_id];
          const matchesCollege = resolvedCollege === effectiveCollegeId;
          if (!matchesCollege) return false;
          if (i.status === 'rejected' || i.triage_status === 'rejected') return false;
          const isApproved = i.triage_status === 'approved' || i.triage_status === 'college_desk' || i.triage_status === 'escalated' || (!i.triage_status && i.status !== 'pending_review');
          return isApproved;
        });

        if (effectiveCollegeId) {
          loadedSuggestions = loadedSuggestions.filter((s: any) => {
            const cId = s.college_id || userCollegeMap[s.user_id];
            return cId === effectiveCollegeId;
          });
          loadedFeedbacks = loadedFeedbacks.filter((f: any) => {
            const cId = f.college_id || userCollegeMap[f.user_id];
            return cId === effectiveCollegeId;
          });
        }

        // Self-heal missing college_ids in a single batch update instead of N queries
        if (effectiveCollegeId) {
          const healIds = loadedIssues.filter((i: any) => !i.college_id && i.id).map((i: any) => i.id);
          if (healIds.length > 0) {
            supabase.from('issues').update({ college_id: effectiveCollegeId }).in('id', healIds).then();
          }
        }
      }

      setIssues(loadedIssues);
      setSuggestions(loadedSuggestions);
      setFeedbacks(loadedFeedbacks);

      if (isSuperAdmin) {
        // Derive analytics directly from loadedIssues instead of re-querying the entire issues table
        const total = loadedIssues.length;
        const pendingReview = loadedIssues.filter((i: any) => i.triage_status === 'pending_review' || !i.triage_status).length;
        const approved = loadedIssues.filter((i: any) => i.triage_status === 'approved').length;
        const rejected = loadedIssues.filter((i: any) => i.triage_status === 'rejected').length;
        const merged = loadedIssues.filter((i: any) => i.triage_status === 'merged').length;
        const resolved = loadedIssues.filter((i: any) => i.status === 'resolved').length;
        const totalAffectedStudents = loadedIssues.reduce((acc: number, curr: any) => acc + (curr.affected_count || 1), 0);
        setAnalytics({
          total,
          pendingReview,
          approved,
          rejected,
          merged,
          resolved,
          totalAffectedStudents,
          averageAffectedPerIssue: total ? (totalAffectedStudents / total).toFixed(1) : 0,
        });
      }
    } catch (e: any) {
      console.error('Fetch issues error:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchChatTimeline = async (issueId: string) => {
    try {
      const { data, error } = await supabase
        .from('issue_timeline')
        .select('*')
        .eq('issue_id', issueId)
        .order('created_at', { ascending: true });
      if (!error && data) {
        setChatMessages(data);
      }
    } catch (err) {
      console.warn('[AdminIssues] Timeline fetch error:', err);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    const effectiveCollegeId = user?.college_id || null;
    if (!isSuperAdmin && !effectiveCollegeId) return;
    const timer = setTimeout(() => {
      fetchIssues();
    }, 0);
    const rtFilter = (!isSuperAdmin && effectiveCollegeId) ? { filter: `college_id=eq.${effectiveCollegeId}` } : {};
    const channelName = `admin-issues-rt-${effectiveCollegeId || 'super'}-${Date.now()}`;
    const sub = supabase.channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issues', ...rtFilter }, fetchIssues)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_suggestions', ...rtFilter }, fetchIssues)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_feedbacks', ...rtFilter }, fetchIssues)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(sub);
    };
  }, [isAdmin, isSuperAdmin, user?.college_id]);

  // Real-time Chat Subscription when an issue is opened
  useEffect(() => {
    if (!selectedIssue?.id) {
      const timer = setTimeout(() => setChatMessages([]), 0);
      return () => clearTimeout(timer);
    }

    const initTimer = setTimeout(() => {
      void fetchChatTimeline(selectedIssue.id);
    }, 0);

    const chatChannel = supabase.channel(`issue-chat-${selectedIssue.id}-${Date.now()}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'issue_timeline',
        filter: `issue_id=eq.${selectedIssue.id}`
      }, () => {
        void fetchChatTimeline(selectedIssue.id);
      })
      .subscribe();

    return () => {
      clearTimeout(initTimer);
      supabase.removeChannel(chatChannel);
    };
  }, [selectedIssue?.id]);

  const handleSendChatMessage = async () => {
    if (!newChatMessage.trim() || !selectedIssue?.id) return;
    const textToSend = newChatMessage.trim();
    setNewChatMessage('');
    setSendingMessage(true);
    try {
      await addIssueTimelineEntry(
        selectedIssue.id,
        'Admin Message',
        `Admin: ${textToSend}`,
        user?.id
      );
      await fetchChatTimeline(selectedIssue.id);
    } catch (e: any) {
      FeedxAlert.alert('Message Error', 'Could not send message: ' + e.message);
    } finally {
      setSendingMessage(false);
    }
  };

  const handleApprove = async (issue: Issue) => {
    setActionLoading(true);
    try {
      await superAdminApproveIssue(issue.id, issue.college_id || user?.college_id, user?.id);
      FeedxAlert.alert('Approved', `Issue #${issue.id.slice(0, 8)} approved & routed to College Admin desk.`);
      setSelectedIssue(null);
      fetchIssues();
    } catch (e: any) {
      FeedxAlert.alert('Action Failed', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (issue: Issue) => {
    setActionLoading(true);
    try {
      await superAdminRejectIssue(issue.id, rejectReason.trim(), user?.id);
      FeedxAlert.alert('Rejected', `Issue #${issue.id.slice(0, 8)} rejected.`);
      setSelectedIssue(null);
      setRejectReason('');
      fetchIssues();
    } catch (e: any) {
      FeedxAlert.alert('Action Failed', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleMerge = async (sourceIssue: Issue) => {
    if (!targetMergeId.trim()) {
      FeedxAlert.alert('Merge Error', 'Please enter a valid target main issue ID.');
      return;
    }
    setActionLoading(true);
    try {
      await superAdminMergeIssues(sourceIssue.id, targetMergeId.trim(), user?.id);
      FeedxAlert.alert('Merged', `Issue #${sourceIssue.id.slice(0, 8)} merged into #${targetMergeId.trim().slice(0, 8)}.`);
      setSelectedIssue(null);
      setTargetMergeId('');
      fetchIssues();
    } catch (e: any) {
      FeedxAlert.alert('Merge Failed', e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateIssueStatus = async (issue: Issue, nextStatus: 'in_progress' | 'resolved') => {
    const isResolving = nextStatus === 'resolved';
    const finalNote = resolutionNote.trim() || (isResolving ? 'Marked resolved by Admin.' : 'Investigation started (In Progress).');

    setActionLoading(true);
    try {
      const noteVal = isResolving && resolutionNote.trim() ? resolutionNote.trim() : null;
      const { error: rpcErr } = await supabase.rpc('update_admin_grievance_status', {
        p_issue_id: issue.id,
        p_status: nextStatus,
        p_triage_status: null,
        p_response: noteVal,
      });
      if (rpcErr) throw rpcErr;
      await addIssueTimelineEntry(issue.id, nextStatus, finalNote, user?.id);
      FeedxAlert.alert('Success', `Issue #${issue.id.slice(0, 8)} updated to ${nextStatus.replace('_', ' ').toUpperCase()}.`);
      setSelectedIssue(null);
      setResolutionNote('');
      fetchIssues();
    } catch (e: any) {
      FeedxAlert.alert('Error', e.message || 'Could not update issue status.');
    } finally {
      setActionLoading(false);
    }
  };

  const displayedIssues = useMemo(() => {
    const list = issues.filter((issue) => {
      if (isSuperAdmin) {
        if (activeTab === 'triage') {
          if (issue.triage_status !== 'pending_review' && issue.triage_status) return false;
        } else {
          if (!['approved', 'college_desk', 'escalated', 'merged', 'rejected'].includes(issue.triage_status || '')) return false;
        }
      }

      // Status filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'in_progress') {
          if (issue.status !== 'in_progress' && issue.status !== 'under_review') return false;
        } else if (issue.status !== statusFilter) {
          return false;
        }
      }

      // Priority filter
      if (priorityFilter !== 'all') {
        const p = (issue.priority || 'medium').toLowerCase();
        if (priorityFilter === 'high') {
          if (p !== 'high' && p !== 'critical') return false;
        } else if (p !== priorityFilter) {
          return false;
        }
      }

      // Category filter
      if (categoryFilter !== 'all') {
        if ((issue.category || 'general').toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }

      return true;
    });

    // Sort high priority escalated issues to the top
    return list.sort((a, b) => {
      const aHigh = a.priority === 'high' || a.priority === 'critical' ? 1 : 0;
      const bHigh = b.priority === 'high' || b.priority === 'critical' ? 1 : 0;
      if (aHigh !== bHigh) return bHigh - aHigh;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [issues, isSuperAdmin, activeTab, statusFilter, priorityFilter, categoryFilter]);

  // Support Desk counts
  const pendingCount = issues.filter(i => i.status === 'pending').length;
  const reviewCount = issues.filter(i => i.status === 'in_progress' || i.status === 'under_review').length;
  const resolvedCount = issues.filter(i => i.status === 'resolved').length;
  const escalatedCount = issues.filter(i => i.priority === 'high' || i.priority === 'critical').length;

  if (booting || !user || !user.id || user.is_active === false || !isAdmin) {
    return null;
  }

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
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{isSuperAdmin ? 'Super Admin Support Triage' : 'College Support Desk'}</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>{isSuperAdmin ? 'Governance & Impact Analysis' : 'Grievances & Suggestions Desk'}</Text>
        </View>
        <TouchableOpacity
          style={[styles.exportTopBtn, exportingReport && { opacity: 0.6 }]}
          onPress={handleExportReports}
          disabled={exportingReport}
        >
          {exportingReport ? (
            <ActivityIndicator size="small" color="#0055FF" />
          ) : (
            <>
              <Feather name="download" size={15} color="#0055FF" />
              <Text style={styles.exportTopText}>Export</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={[styles.refreshBtn, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]} onPress={fetchIssues}>
          <Feather name="refresh-cw" size={17} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Institutional Support Desk KPI Summary Banner */}
      {!isSuperAdmin && (
        <View style={[styles.kpiContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.kpiBox, statusFilter === 'all' && { backgroundColor: colors.blueTint }]}
            onPress={() => setStatusFilter('all')}
          >
            <Text style={[styles.kpiNum, { color: colors.textPrimary }]}>{issues.length}</Text>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>TOTAL</Text>
          </TouchableOpacity>
          <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={[styles.kpiBox, statusFilter === 'pending' && { backgroundColor: colors.dangerTint }]}
            onPress={() => setStatusFilter('pending')}
          >
            <Text style={[styles.kpiNum, { color: colors.danger }]}>{pendingCount}</Text>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>PENDING</Text>
          </TouchableOpacity>
          <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={[styles.kpiBox, statusFilter === 'in_progress' && { backgroundColor: colors.orangeTint }]}
            onPress={() => setStatusFilter('in_progress')}
          >
            <Text style={[styles.kpiNum, { color: colors.orangeDark }]}>{reviewCount}</Text>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>REVIEW</Text>
          </TouchableOpacity>
          <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={[styles.kpiBox, statusFilter === 'resolved' && { backgroundColor: 'rgba(0, 85, 255, 0.14)' }]}
            onPress={() => setStatusFilter('resolved')}
          >
            <Text style={[styles.kpiNum, { color: '#0055FF' }]}>{resolvedCount}</Text>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>RESOLVED</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Primary Segmented Tab Switcher */}
      <View style={[styles.segmentedContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.segmentBtn, reportType === 'issues' && { backgroundColor: colors.primary }]}
          onPress={() => setReportType('issues')}
        >
          <Text style={[styles.segmentText, { color: colors.textSecondary }, reportType === 'issues' && styles.segmentTextActive]}>
            🔴 Grievances ({issues.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, reportType === 'suggestions' && { backgroundColor: colors.primary }]}
          onPress={() => setReportType('suggestions')}
        >
          <Text style={[styles.segmentText, { color: colors.textSecondary }, reportType === 'suggestions' && styles.segmentTextActive]}>
            💡 Suggestions ({suggestions.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, reportType === 'feedbacks' && { backgroundColor: colors.primary }]}
          onPress={() => setReportType('feedbacks')}
        >
          <Text style={[styles.segmentText, { color: colors.textSecondary }, reportType === 'feedbacks' && styles.segmentTextActive]}>
            💬 Feedback ({feedbacks.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Secondary Status & Priority Filter Chips (Fixed Non-Stretching Layout) */}
      {reportType === 'issues' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScrollView}
          contentContainerStyle={styles.filterScroll}
        >
          <TouchableOpacity
            style={[
              styles.chipBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
              statusFilter === 'all' && priorityFilter === 'all' && { backgroundColor: colors.activeBlueLens, borderColor: colors.primary },
            ]}
            onPress={() => {
              setStatusFilter('all');
              setPriorityFilter('all');
            }}
          >
            <Text style={[styles.chipText, { color: colors.textSecondary }, statusFilter === 'all' && priorityFilter === 'all' && { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
              All ({issues.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.chipBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
              statusFilter === 'pending' && { backgroundColor: colors.dangerTint, borderColor: colors.danger },
            ]}
            onPress={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
          >
            <View style={[styles.dotIndicator, { backgroundColor: colors.danger }]} />
            <Text style={[styles.chipText, { color: colors.textSecondary }, statusFilter === 'pending' && { color: colors.danger, fontFamily: FONT_FAMILY.bodyBold }]}>
              Pending ({pendingCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.chipBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
              statusFilter === 'in_progress' && { backgroundColor: colors.orangeTint, borderColor: colors.orange },
            ]}
            onPress={() => setStatusFilter(statusFilter === 'in_progress' ? 'all' : 'in_progress')}
          >
            <View style={[styles.dotIndicator, { backgroundColor: colors.orange }]} />
            <Text style={[styles.chipText, { color: colors.textSecondary }, statusFilter === 'in_progress' && { color: colors.orangeDark, fontFamily: FONT_FAMILY.bodyBold }]}>
              Under Review ({reviewCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.chipBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
              statusFilter === 'resolved' && styles.chipBtnActiveResolved,
            ]}
            onPress={() => setStatusFilter(statusFilter === 'resolved' ? 'all' : 'resolved')}
          >
            <View style={[styles.dotIndicator, { backgroundColor: '#0055FF' }]} />
            <Text style={[styles.chipText, { color: colors.textSecondary }, statusFilter === 'resolved' && { color: '#0055FF', fontFamily: FONT_FAMILY.bodyBold }]}>
              Resolved ({resolvedCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.chipBtn,
              { backgroundColor: colors.surface, borderColor: priorityFilter === 'high' ? colors.danger : colors.border },
              priorityFilter === 'high' && { backgroundColor: colors.dangerTint },
            ]}
            onPress={() => setPriorityFilter(priorityFilter === 'high' ? 'all' : 'high')}
          >
            <MaterialCommunityIcons name="alert-decagram" size={13} color={colors.danger} style={{ marginRight: 4 }} />
            <Text style={[styles.chipText, { color: colors.danger, fontFamily: priorityFilter === 'high' ? FONT_FAMILY.bodyBold : FONT_FAMILY.bodySemiBold }]}>
              Escalated ({escalatedCount})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Super Admin Analytics Banner */}
      {isSuperAdmin && analytics && (
        <View style={[styles.analyticsBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: colors.orangeDark }]}>{analytics.pendingReview}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>TRIAGE QUEUE</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: colors.primary }]}>{analytics.totalAffectedStudents}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>AFFECTED</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: '#0055FF' }]}>{analytics.approved}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>APPROVED</Text>
          </View>
        </View>
      )}

      {/* Tabs for Super Admin */}
      {isSuperAdmin && (
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, activeTab === 'triage' && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setActiveTab('triage')}
          >
            <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'triage' && styles.tabTextActive]}>
              Triage Queue ({issues.filter(i => i.triage_status === 'pending_review' || !i.triage_status).length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, { backgroundColor: colors.surface, borderColor: colors.border }, activeTab === 'approved' && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => setActiveTab('approved')}
          >
            <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'approved' && styles.tabTextActive]}>
              Processed & Approved
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* List Views */}
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 60 }} />
      ) : reportType === 'suggestions' ? (
        suggestions.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="lightbulb-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Suggestions Yet</Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>Student institutional suggestions will appear here.</Text>
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={suggestions}
            keyExtractor={(item, index) => item.id || String(index)}
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            renderItem={({ item, index }) => (
              <TouchableOpacity activeOpacity={0.8} onPress={() => setSelectedSuggestion(item)}>
                <Animated.View entering={FadeInDown.delay(index * 40)} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.cardHeader}>
                    <Text style={[styles.studentName, { color: colors.textPrimary }]}>{item.category?.toUpperCase() || 'SUGGESTION'}</Text>
                    <View style={[styles.badge, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                      <Text style={[styles.badgeText, { color: colors.primary }]}>Suggestion</Text>
                    </View>
                  </View>
                  <Text style={[styles.issueTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  <Text style={[styles.issueDesc, { color: colors.textSecondary }]} numberOfLines={2}>{item.description}</Text>
                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <Text style={[styles.tapToViewText, { color: colors.primary }]}>Tap to view whole report →</Text>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>{item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</Text>
                  </View>
                </Animated.View>
              </TouchableOpacity>
            )}
          />
        )
      ) : reportType === 'feedbacks' ? (
        feedbacks.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="message-text-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Feedback Submitted</Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>Student feedback logs will appear here.</Text>
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={feedbacks}
            keyExtractor={(item, index) => item.id || String(index)}
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            renderItem={({ item, index }) => (
              <TouchableOpacity activeOpacity={0.8} onPress={() => setSelectedFeedback(item)}>
                <Animated.View entering={FadeInDown.delay(index * 40)} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.cardHeader}>
                    <Text style={[styles.studentName, { color: colors.textPrimary }]}>{item.category?.toUpperCase() || 'FEEDBACK'}</Text>
                    <View style={[styles.badge, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                      <Text style={[styles.badgeText, { color: colors.orangeDark }]}>★ {item.rating || 5}/5</Text>
                    </View>
                  </View>
                  <Text style={[styles.issueTitle, { color: colors.textPrimary }]}>{item.feedback_text}</Text>
                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <Text style={[styles.tapToViewText, { color: colors.primary }]}>Tap to view details →</Text>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>{item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</Text>
                  </View>
                </Animated.View>
              </TouchableOpacity>
            )}
          />
        )
      ) : displayedIssues.length === 0 ? (
        <View style={styles.emptyBox}>
          <MaterialCommunityIcons name="shield-check-outline" size={56} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Grievance Issues Found</Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>No tickets match the selected filters.</Text>
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={displayedIssues}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
          renderItem={({ item, index }) => {
            const studentPin = item.users?.pin_number || item.users?.roll_number;
            const studentBranch = item.users?.branch;
            const studentYear = item.users?.academic_year;
            const isEscalated = item.priority === 'high' || item.priority === 'critical';

            return (
              <TouchableOpacity activeOpacity={0.8} onPress={() => setSelectedIssue(item)}>
                <Animated.View entering={FadeInDown.delay(index * 40)} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, isEscalated && { borderColor: colors.danger, borderWidth: 1.5 }]}>
                  {isEscalated && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.dangerTint, alignSelf: 'flex-start' }}>
                      <MaterialCommunityIcons name="alert-decagram" size={12} color={colors.danger} />
                      <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, color: colors.danger, letterSpacing: 0.5 }}>HIGH PRIORITY ESCALATED</Text>
                    </View>
                  )}

                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.studentName, { color: colors.textPrimary }]}>
                        {item.is_anonymous ? 'Anonymous Student' : (item.users?.full_name || 'Student')}
                      </Text>
                      <View style={styles.studentBadgeRow}>
                        {!item.is_anonymous && studentPin ? (
                          <View style={[styles.pinPill, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                            <Text style={[styles.pinPillText, { color: colors.primary }]}>PIN: {studentPin}</Text>
                          </View>
                        ) : null}
                        {!item.is_anonymous && studentBranch ? (
                          <Text style={[styles.studentMeta, { color: colors.textSecondary }]}>
                            {studentBranch} {studentYear ? `• ${studentYear}` : ''}
                          </Text>
                        ) : (
                          <Text style={[styles.studentMeta, { color: colors.textSecondary }]}>
                            {item.is_anonymous ? 'Identity protected' : item.users?.email || 'Student Account'}
                          </Text>
                        )}
                      </View>
                    </View>
                    <TriageBadge triageStatus={item.triage_status} status={item.status} />
                  </View>

                  <Text style={[styles.issueTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  <Text style={[styles.issueDesc, { color: colors.textSecondary }]} numberOfLines={2}>{item.description}</Text>

                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <View style={styles.affectedTag}>
                      <Feather name="users" size={12} color={colors.primary} />
                      <Text style={[styles.affectedText, { color: colors.primary }]}>{item.affected_count || 1} Student(s) Affected</Text>
                    </View>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>{new Date(item.created_at).toLocaleDateString()}</Text>
                  </View>
                </Animated.View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* 1. Grievance Detail Modal / Triage Actions & Live Chat */}
      <Modal visible={!!selectedIssue} transparent animationType="slide" onRequestClose={() => setSelectedIssue(null)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismiss} activeOpacity={1} onPress={() => setSelectedIssue(null)} />

          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.borderStrong }]} />

            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalStudent, { color: colors.textPrimary }]}>
                  {selectedIssue?.is_anonymous ? 'Anonymous Student Report' : selectedIssue?.users?.full_name || 'Student Report'}
                </Text>
                <Text style={[styles.modalEmail, { color: colors.textMuted }]}>
                  {selectedIssue?.is_anonymous ? 'Identity hidden by student request' : selectedIssue?.users?.email || 'Email verified'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={styles.modalExportIconBtn}
                  onPress={() => selectedIssue && handleExportSingleIssue(selectedIssue)}
                >
                  <Feather name="download" size={15} color="#0055FF" />
                </TouchableOpacity>
                <TriageBadge triageStatus={selectedIssue?.triage_status} status={selectedIssue?.status || 'pending'} />
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
              {/* Comprehensive Student Profile Card */}
              {!selectedIssue?.is_anonymous && (
                <View style={[styles.studentProfileCard, { backgroundColor: colors.surface, borderColor: colors.activeBlueLens }]}>
                  <View style={[styles.profileCardHeader, { borderBottomColor: colors.border }]}>
                    <MaterialCommunityIcons name="card-account-details-outline" size={16} color={colors.primary} />
                    <Text style={[styles.profileCardTitle, { color: colors.primary }]}>STUDENT REPORTER INFORMATION</Text>
                  </View>

                  <View style={styles.profileGrid}>
                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>Full Name</Text>
                      <Text style={[styles.profileItemValue, { color: colors.textPrimary }]}>{selectedIssue?.users?.full_name || 'N/A'}</Text>
                    </View>

                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>Roll No / PIN</Text>
                      <Text style={[styles.profileItemValue, { color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }]}>
                        {selectedIssue?.users?.pin_number || selectedIssue?.users?.roll_number || 'N/A'}
                      </Text>
                    </View>

                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>Branch / Course</Text>
                      <Text style={[styles.profileItemValue, { color: colors.textPrimary }]}>{selectedIssue?.users?.branch || selectedIssue?.category || 'N/A'}</Text>
                    </View>

                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>Academic Year</Text>
                      <Text style={[styles.profileItemValue, { color: colors.textPrimary }]}>
                        {selectedIssue?.users?.year || selectedIssue?.users?.academic_year || (selectedIssue?.users?.semester ? `Sem ${selectedIssue.users.semester}` : 'Diploma Scholar')}
                      </Text>
                    </View>

                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>Phone Number</Text>
                      <Text style={[styles.profileItemValue, { color: colors.textPrimary }]}>{selectedIssue?.users?.phone || 'Not provided'}</Text>
                    </View>

                    <View style={styles.profileGridItem}>
                      <Text style={[styles.profileItemLabel, { color: colors.textMuted }]}>College Campus</Text>
                      <Text style={[styles.profileItemValue, { color: colors.textPrimary }]}>
                        {selectedIssue?.users?.college_name || selectedIssue?.colleges?.college_name || selectedIssue?.colleges?.name || 'Institution Desk'}
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Issue Content Header */}
              <Text style={[styles.modalIssueTitle, { color: colors.textPrimary }]}>{selectedIssue?.title}</Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                {selectedIssue?.category && (
                  <View style={[styles.metaBadge, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.metaText, { color: colors.textSecondary }]}>{selectedIssue.category}</Text>
                  </View>
                )}
                {selectedIssue?.priority && (
                  <View style={[styles.metaBadge, { backgroundColor: colors.dangerTint }]}>
                    <Text style={[styles.metaText, { color: colors.danger }]}>{selectedIssue.priority} PRIORITY</Text>
                  </View>
                )}
                <View style={[styles.metaBadge, { backgroundColor: colors.blueTint }]}>
                  <Text style={[styles.metaText, { color: colors.primary }]}>
                    Reported: {selectedIssue?.created_at ? new Date(selectedIssue.created_at).toLocaleString() : ''}
                  </Text>
                </View>
              </View>

              <Text style={[styles.modalIssueDesc, { color: colors.textSecondary }]}>{selectedIssue?.description}</Text>

              {selectedIssue?.location ? (
                <Text style={{ color: colors.textMuted, fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 8 }}>
                  📍 Location: {selectedIssue.location}
                  {[selectedIssue.building, selectedIssue.floor, selectedIssue.room].filter(Boolean).length > 0
                    ? ` (${[selectedIssue.building, selectedIssue.floor, selectedIssue.room].filter(Boolean).join(', ')})`
                    : ''}
                </Text>
              ) : null}

              {(() => {
                const mergedAtts = Array.from(new Set([
                  ...(Array.isArray(selectedIssue?.attachment_urls) ? selectedIssue.attachment_urls : []),
                  ...(Array.isArray(selectedIssue?.attachments) ? selectedIssue.attachments : []),
                ].filter(Boolean)));
                if (mergedAtts.length === 0) return null;
                return (
                  <View style={{ marginTop: 14 }}>
                    <Text style={[styles.replyLabel, { color: colors.primary }]}>ATTACHMENTS ({mergedAtts.length})</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                      {mergedAtts.map((att, i) => {
                        const isImg = att.startsWith('data:image/') || /\.(jpg|jpeg|png|webp|gif)($|\?)/i.test(att) || att.includes('image') || att.includes('uploads') || att.includes('support-attachments');
                        const fileName = att.startsWith('data:image/') ? `Photo_${i + 1}.jpg` : (att.split('/').pop()?.split('?')[0] || `Attachment_${i + 1}`);
                        return (
                          <TouchableOpacity
                            key={i}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.blueTint, borderWidth: 1, borderColor: colors.activeBlueLens, borderRadius: 10, padding: 6 }}
                            onPress={() => isImg ? setPreviewAttachment(att) : downloadOrOpenFile(att, fileName, 'Attachment')}
                          >
                            {isImg ? (
                              <Image source={{ uri: att }} style={{ width: 38, height: 38, borderRadius: 6 }} resizeMode="cover" />
                            ) : (
                              <Feather name="paperclip" size={14} color={colors.primary} />
                            )}
                            <Text style={{ color: colors.primary, fontSize: 11.5, fontFamily: FONT_FAMILY.bodySemiBold, maxWidth: 140 }} numberOfLines={1}>
                              {fileName}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })()}

              {/* Two-Way Live Chat Session Widget */}
              <View style={[styles.chatSessionContainer, { backgroundColor: colors.surface, borderColor: colors.activeBlueLens }]}>
                <View style={[styles.chatHeaderRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons
                      name={selectedIssue?.status === 'resolved' ? 'lock-outline' : 'chat-processing-outline'}
                      size={18}
                      color={selectedIssue?.status === 'resolved' ? '#0055FF' : colors.primary}
                    />
                    <Text style={[styles.chatHeaderTitle, { color: colors.textPrimary }]}>
                      {selectedIssue?.status === 'resolved' ? 'RESOLVED CHAT ARCHIVE' : 'LIVE CHAT WITH STUDENT'}
                    </Text>
                  </View>
                  <View style={[styles.chatStatusTag, { backgroundColor: selectedIssue?.status === 'resolved' ? 'rgba(0, 85, 255, 0.15)' : colors.blueTint }]}>
                    <Text style={[styles.chatStatusTagText, { color: selectedIssue?.status === 'resolved' ? '#0055FF' : colors.primary }]}>
                      {selectedIssue?.status === 'resolved' ? '🔒 Resolved' : '🟢 Open Session'}
                    </Text>
                  </View>
                </View>

                {/* Messages List */}
                <View style={styles.chatMessagesWrap}>
                  {chatMessages.filter(m => m.note && (m.note.startsWith('User:') || m.note.startsWith('Admin:'))).length === 0 ? (
                    <View style={styles.noChatBox}>
                      <Text style={[styles.noChatText, { color: colors.textMuted }]}>No messages exchanged yet. Send a message to the student below.</Text>
                    </View>
                  ) : (
                    chatMessages
                      .filter(m => m.note && (m.note.startsWith('User:') || m.note.startsWith('Admin:')))
                      .map((msg, idx) => {
                        const isFromStudent = /^User:/i.test(msg.note || '');
                        const isFromAdmin = !isFromStudent && (/^Admin:/i.test(msg.note || '') || msg.actor_id === user?.id);
                        const cleanContent = msg.note.replace(/^(User:|Admin:)\s*/i, '');
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.chatBubbleRow,
                              isFromAdmin ? styles.chatBubbleRowAdmin : styles.chatBubbleRowStudent
                            ]}
                          >
                            <View
                              style={[
                                styles.chatBubble,
                                isFromAdmin ? [styles.chatBubbleAdmin, { backgroundColor: colors.primary }] : [styles.chatBubbleStudent, { backgroundColor: colors.card, borderColor: colors.border }]
                              ]}
                            >
                              <Text style={[styles.chatSenderLabel, { color: isFromAdmin ? '#DCE9FF' : colors.primary }]}>
                                {isFromAdmin ? 'College Admin (You)' : (selectedIssue?.is_anonymous ? 'Student' : selectedIssue?.users?.full_name || 'Student')}
                              </Text>
                              <Text style={[styles.chatMessageText, { color: isFromAdmin ? '#FFF' : colors.textPrimary }]}>{cleanContent}</Text>
                              <Text style={[styles.chatMessageTime, { color: isFromAdmin ? 'rgba(255,255,255,0.7)' : colors.textMuted }]}>
                                {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </Text>
                            </View>
                          </View>
                        );
                      })
                  )}
                </View>

                {/* Chat Send Input */}
                {selectedIssue?.status !== 'resolved' ? (
                  <View style={[styles.chatInputRow, { borderTopColor: colors.border }]}>
                    <TextInput
                      style={[styles.chatTextInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                      placeholder="Type a message to the student..."
                      placeholderTextColor={colors.inputPlaceholder}
                      value={newChatMessage}
                      onChangeText={setNewChatMessage}
                    />
                    <TouchableOpacity
                      style={[styles.chatSendBtn, { backgroundColor: colors.primary }, (!newChatMessage.trim() || sendingMessage) && { opacity: 0.5 }]}
                      onPress={handleSendChatMessage}
                      disabled={!newChatMessage.trim() || sendingMessage}
                    >
                      {sendingMessage ? (
                        <ActivityIndicator size="small" color="#FFF" />
                      ) : (
                        <Feather name="send" size={15} color="#FFF" />
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.chatArchivedNotice}>
                    <Feather name="lock" size={13} color="#0055FF" />
                    <Text style={styles.chatArchivedText}>
                      Issue is resolved. This chat session is closed and preserved as official audit log.
                    </Text>
                  </View>
                )}
              </View>

              {/* Resolution Note */}
              {selectedIssue?.response && (
                <View style={[styles.replyBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                  <Text style={[styles.replyLabel, { color: colors.primary }]}>EXISTING RESOLUTION / NOTE:</Text>
                  <Text style={[styles.replyText, { color: colors.textPrimary }]}>{selectedIssue.response}</Text>
                </View>
              )}

              {/* Resolution Note Input before updating status */}
              {selectedIssue?.status !== 'resolved' && selectedIssue?.triage_status !== 'rejected' && selectedIssue?.triage_status !== 'merged' && (
                <View style={{ marginTop: 14 }}>
                  <Text style={[styles.replyLabel, { color: colors.primary }]}>RESOLUTION / PROGRESS NOTE FOR STUDENT (OPTIONAL):</Text>
                  <TextInput
                    style={[styles.modalInput, { height: 54, textAlignVertical: 'top', backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    placeholder="e.g. Inspected on campus and resolved by Department HOD."
                    placeholderTextColor={colors.inputPlaceholder}
                    multiline
                    value={resolutionNote}
                    onChangeText={setResolutionNote}
                  />
                </View>
              )}
            </ScrollView>

            {/* Actions */}
            {actionLoading ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
            ) : isSuperAdmin && (selectedIssue?.triage_status === 'pending_review' || !selectedIssue?.triage_status) ? (
              <View style={styles.superActionGroup}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#0055FF' }]}
                  onPress={() => selectedIssue && handleApprove(selectedIssue)}
                >
                  <Feather name="check" size={16} color="#FFF" />
                  <Text style={styles.actionBtnText}>Approve & Route to College</Text>
                </TouchableOpacity>

                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                  placeholder="Rejection reason (if rejecting)..."
                  placeholderTextColor={colors.inputPlaceholder}
                  value={rejectReason}
                  onChangeText={setRejectReason}
                />

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.danger }]}
                  onPress={() => selectedIssue && handleReject(selectedIssue)}
                >
                  <Feather name="x" size={16} color="#FFF" />
                  <Text style={styles.actionBtnText}>Reject Issue</Text>
                </TouchableOpacity>

                <View style={styles.mergeRow}>
                  <TextInput
                    style={[styles.modalInput, { flex: 1, backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
                    placeholder="Main Issue ID to merge into..."
                    placeholderTextColor={colors.inputPlaceholder}
                    value={targetMergeId}
                    onChangeText={setTargetMergeId}
                  />
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.primary, paddingHorizontal: 16 }]}
                    onPress={() => selectedIssue && handleMerge(selectedIssue)}
                  >
                    <Feather name="git-merge" size={16} color="#FFF" />
                    <Text style={styles.actionBtnText}>Merge Duplicate</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                {selectedIssue?.status === 'pending' && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { flex: 1, backgroundColor: colors.primary }]}
                    onPress={() => selectedIssue && handleUpdateIssueStatus(selectedIssue, 'in_progress')}
                  >
                    <Feather name="tool" size={15} color="#FFF" />
                    <Text style={styles.actionBtnText}>IN PROGRESS</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    {
                      flex: 1.3,
                      backgroundColor: selectedIssue?.status === 'resolved' ? colors.surface : '#0055FF',
                      borderWidth: selectedIssue?.status === 'resolved' ? 1 : 0,
                      borderColor: colors.border,
                    }
                  ]}
                  onPress={() => selectedIssue && handleUpdateIssueStatus(selectedIssue, selectedIssue.status === 'resolved' ? 'in_progress' : 'resolved')}
                >
                  <Feather
                    name={selectedIssue?.status === 'resolved' ? 'rotate-ccw' : 'check-circle'}
                    size={16}
                    color={selectedIssue?.status === 'resolved' ? colors.textPrimary : '#FFF'}
                  />
                  <Text style={[styles.actionBtnText, selectedIssue?.status === 'resolved' && { color: colors.textPrimary }]}>
                    {selectedIssue?.status === 'resolved' ? 'REOPEN ISSUE' : 'MARK RESOLVED'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Attachment Photo Preview Modal */}
      <Modal visible={Boolean(previewAttachment)} transparent animationType="fade" onRequestClose={() => setPreviewAttachment(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <TouchableOpacity
            onPress={() => setPreviewAttachment(null)}
            style={{ position: 'absolute', top: 48, right: 20, padding: 10, zIndex: 10 }}
          >
            <Feather name="x" size={26} color="#FFF" />
          </TouchableOpacity>
          {previewAttachment ? (
            <Image source={{ uri: previewAttachment }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>

      {/* 2. Suggestion Detail Modal */}
      <Modal visible={!!selectedSuggestion} transparent animationType="slide" onRequestClose={() => setSelectedSuggestion(null)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismiss} activeOpacity={1} onPress={() => setSelectedSuggestion(null)} />

          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.borderStrong }]} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalStudent, { color: colors.textPrimary }]}>Institutional Suggestion Report</Text>
                <Text style={[styles.modalEmail, { color: colors.textMuted }]}>
                  Submitted: {selectedSuggestion?.created_at ? new Date(selectedSuggestion.created_at).toLocaleString() : 'Recent'}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                <Text style={[styles.badgeText, { color: colors.primary }]}>{selectedSuggestion?.category?.toUpperCase() || 'SUGGESTION'}</Text>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
              <Text style={[styles.modalIssueTitle, { color: colors.textPrimary }]}>{selectedSuggestion?.title}</Text>

              <Text style={[styles.replyLabel, { color: colors.primary }]}>PROPOSED SUGGESTION:</Text>
              <Text style={[styles.modalIssueDesc, { marginBottom: 16, color: colors.textSecondary }]}>{selectedSuggestion?.description}</Text>

              {selectedSuggestion?.expected_benefits && (
                <>
                  <Text style={[styles.replyLabel, { color: colors.primary }]}>EXPECTED BENEFITS TO STUDENTS / CAMPUS:</Text>
                  <View style={[styles.replyBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                    <Text style={[styles.replyText, { color: colors.textPrimary }]}>{selectedSuggestion.expected_benefits}</Text>
                  </View>
                </>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary, marginTop: 12 }]}
              onPress={() => setSelectedSuggestion(null)}
            >
              <Text style={styles.actionBtnText}>CLOSE REPORT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 3. Feedback Detail Modal */}
      <Modal visible={!!selectedFeedback} transparent animationType="slide" onRequestClose={() => setSelectedFeedback(null)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismiss} activeOpacity={1} onPress={() => setSelectedFeedback(null)} />

          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.borderStrong }]} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalStudent, { color: colors.textPrimary }]}>Student Feedback & Rating Report</Text>
                <Text style={[styles.modalEmail, { color: colors.textMuted }]}>
                  Submitted: {selectedFeedback?.created_at ? new Date(selectedFeedback.created_at).toLocaleString() : 'Recent'}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
                <Text style={[styles.badgeText, { color: colors.orangeDark }]}>★ {selectedFeedback?.rating || 5}/5 STARS</Text>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
              <Text style={[styles.replyLabel, { color: colors.primary }]}>CATEGORY: {selectedFeedback?.category?.toUpperCase() || 'GENERAL EXPERIENCE'}</Text>
              <Text style={[styles.replyLabel, { color: colors.primary }]}>STUDENT FEEDBACK:</Text>
              <View style={[styles.replyBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
                <Text style={[styles.replyText, { color: colors.textPrimary }]}>{selectedFeedback?.feedback_text}</Text>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary, marginTop: 12 }]}
              onPress={() => setSelectedFeedback(null)}
            >
              <Text style={styles.actionBtnText}>CLOSE REPORT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center' },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 19, fontFamily: FONT_FAMILY.heading },
  headerSubtitle: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold, marginTop: 2 },
  exportTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 85, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 85, 255, 0.3)',
    marginRight: 8,
  },
  exportTopText: {
    color: '#0055FF',
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modalExportIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 85, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 85, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyticsBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginBottom: 16, padding: 16, borderRadius: 20, borderWidth: 1, justifyContent: 'space-around' },
  statBox: { alignItems: 'center' },
  statValue: { fontSize: 18, fontFamily: FONT_FAMILY.heading },
  statLabel: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, marginTop: 2, letterSpacing: 0.5 },
  statDivider: { width: 1, height: 28 },
  tabContainer: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  tabText: { fontSize: 12, fontFamily: FONT_FAMILY.bodySemiBold },
  tabTextActive: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold },
  card: { borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  studentName: { fontSize: 15, fontFamily: FONT_FAMILY.subheading },
  studentBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  pinPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  pinPillText: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold },
  studentMeta: { fontSize: 11, fontFamily: FONT_FAMILY.bodyMedium },
  issueTitle: { fontSize: 14, fontFamily: FONT_FAMILY.subheading, marginBottom: 6 },
  issueDesc: { fontSize: 12, fontFamily: FONT_FAMILY.body, lineHeight: 18, marginBottom: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1 },
  affectedTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  affectedText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  tapToViewText: { fontSize: 11, fontFamily: FONT_FAMILY.bodySemiBold },
  dateText: { fontSize: 11, fontFamily: FONT_FAMILY.body },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 9, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 40 },
  emptyTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginTop: 12 },
  emptyDesc: { fontSize: 12, fontFamily: FONT_FAMILY.body, textAlign: 'center', marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalDismiss: { ...StyleSheet.absoluteFill },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    borderWidth: 1,
    maxHeight: '92%',
    minHeight: 380,
    flex: 1,
  },
  modalHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  modalStudent: { fontSize: 17, fontFamily: FONT_FAMILY.heading },
  modalEmail: { fontSize: 12, fontFamily: FONT_FAMILY.body, marginTop: 2 },
  studentProfileCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  profileCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    paddingBottom: 6,
  },
  profileCardTitle: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.6,
  },
  profileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  profileGridItem: {
    width: '50%',
    paddingRight: 6,
  },
  profileItemLabel: {
    fontSize: 9.5,
    fontFamily: FONT_FAMILY.bodyBold,
    textTransform: 'uppercase',
  },
  profileItemValue: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
    marginTop: 1,
  },
  modalIssueTitle: { fontSize: 16, fontFamily: FONT_FAMILY.subheading, marginBottom: 8 },
  metaBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  metaText: { fontSize: 10, fontFamily: FONT_FAMILY.bodySemiBold },
  modalIssueDesc: { fontSize: 13, fontFamily: FONT_FAMILY.body, lineHeight: 20 },
  chatSessionContainer: {
    marginTop: 16,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  chatHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  chatHeaderTitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodyBold,
    letterSpacing: 0.5,
  },
  chatStatusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chatStatusTagText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.bodyBold,
  },
  chatMessagesWrap: {
    paddingVertical: 10,
    gap: 8,
    minHeight: 80,
    maxHeight: 180,
  },
  noChatBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  noChatText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
  },
  chatBubbleRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  chatBubbleRowAdmin: {
    justifyContent: 'flex-end',
  },
  chatBubbleRowStudent: {
    justifyContent: 'flex-start',
  },
  chatBubble: {
    maxWidth: '85%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  chatBubbleAdmin: {
    borderTopRightRadius: 2,
  },
  chatBubbleStudent: {
    borderTopLeftRadius: 2,
    borderWidth: 1,
  },
  chatSenderLabel: {
    fontSize: 9.5,
    fontFamily: FONT_FAMILY.bodyBold,
    marginBottom: 2,
  },
  chatMessageText: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.body,
    lineHeight: 17,
  },
  chatMessageTime: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.body,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  chatTextInput: {
    flex: 1,
    borderRadius: 24,
    paddingHorizontal: 14,
    height: 40,
    fontSize: 12,
    fontFamily: FONT_FAMILY.body,
    borderWidth: 1,
  },
  chatSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatArchivedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 85, 255, 0.1)',
    padding: 8,
    borderRadius: 10,
    marginTop: 6,
  },
  chatArchivedText: {
    fontSize: 10.5,
    color: '#0055FF',
    fontFamily: FONT_FAMILY.bodySemiBold,
    flex: 1,
  },
  replyBox: { marginTop: 14, padding: 12, borderRadius: 14, borderWidth: 1 },
  replyLabel: { fontSize: 10, fontFamily: FONT_FAMILY.bodyBold, marginBottom: 4 },
  replyText: { fontSize: 12, fontFamily: FONT_FAMILY.body },
  superActionGroup: { gap: 10, marginTop: 16 },
  actionBtn: { height: 48, borderRadius: 25, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  actionBtnText: { color: '#FFF', fontSize: 13, fontFamily: FONT_FAMILY.bodyBold, letterSpacing: 0.5 },
  modalInput: { borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, fontSize: 12, fontFamily: FONT_FAMILY.body, borderWidth: 1 },
  mergeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  kpiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  kpiBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    borderRadius: 12,
  },
  kpiNum: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.heading,
  },
  kpiLabel: {
    fontSize: 9,
    fontFamily: FONT_FAMILY.bodyBold,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  kpiDivider: {
    width: 1,
    height: 24,
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
  },
  filterScrollView: {
    flexGrow: 0,
    height: 48,
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 20,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  dotIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  chipBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnActiveResolved: {
    backgroundColor: 'rgba(0, 85, 255, 0.15)',
    borderColor: '#0055FF',
  },
  chipText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.bodySemiBold,
  },
});
