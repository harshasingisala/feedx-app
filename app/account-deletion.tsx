import React, { useEffect, useState } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { supabase } from '@/lib/supabase';
import { storage } from '@/store/storage';
import { safeBack } from '@/utils/navigation';
import { useResponsive } from '@/constants/responsive';
import { COLORS, FONT_FAMILY, RADIUS } from '@/constants/theme';
import {
  ACCOUNT_DELETION_STATUS_KEY,
  LEGAL_URLS,
  openLegalUrl,
} from '@/components/legal/legalLinks';

interface DeletionTrackingRecord {
  requestId?: string;
  status: string;
  submittedAt: string;
  reason?: string;
}

const CONFIRMATION_PHRASE = 'DELETE MY ACCOUNT';

export default function AccountDeletionScreen() {
  const router = useRouter();
  const { user, signOut } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isTabletOrLarger } = useResponsive();

  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [trackingRecord, setTrackingRecord] = useState<DeletionTrackingRecord | null>(null);

  const isConfirmed = confirmText.trim().toUpperCase() === CONFIRMATION_PHRASE;

  useEffect(() => {
    let active = true;
    const loadTrackingStatus = async () => {
      try {
        const cached = storage.getString(ACCOUNT_DELETION_STATUS_KEY);
        if (cached && active) {
          setTrackingRecord(JSON.parse(cached));
        }
      } catch (_) {}

      if (!user?.id) return;
      try {
        const { data, error } = await supabase
          .from('account_deletion_requests')
          .select('id, tracking_id, status, created_at, reason')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!error && data && active) {
          const next: DeletionTrackingRecord = {
            requestId: String(data.tracking_id || data.id),
            status: String(data.status || 'pending'),
            submittedAt: data.created_at || new Date().toISOString(),
            reason: data.reason || undefined,
          };
          setTrackingRecord(next);
          storage.set(ACCOUNT_DELETION_STATUS_KEY, JSON.stringify(next));
        }
      } catch (_) {}
    };

    loadTrackingStatus();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleSubmitDeletion = async () => {
    if (!isConfirmed || submitting) return;

    FeedxAlert.alert(
      'Confirm Account Deletion Request',
      'Submitting this request will immediately sign you out of FEEDX on this device and queue your personal app account data for deletion. Institutional academic records remain governed by your college. Proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit & Sign Out',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            } catch (_) {}

            let rpcSucceeded = false;
            let requestId: string | undefined;

            try {
              const { data: fnData, error: fnErr } = await supabase.functions.invoke('account-deletion-request', {
                body: {
                  reason: reason.trim() || null,
                  requested_via: 'in_app',
                },
              });
              if (!fnErr && fnData?.tracking_id) {
                rpcSucceeded = true;
                requestId = String(fnData.tracking_id);
              }
            } catch (_) {}

            if (!rpcSucceeded) {
              try {
                const { data, error } = await supabase.rpc('submit_account_deletion_request', {
                  p_reason: reason.trim() || null,
                  p_requested_via: 'in_app',
                });
                if (error) throw error;
                rpcSucceeded = true;
                if (data && typeof data === 'object') {
                  const payload = data as { tracking_id?: string; id?: string };
                  requestId = String(payload.tracking_id || payload.id || '');
                } else if (typeof data === 'string') {
                  requestId = data;
                }
              } catch (rpcErr) {
                console.warn('[AccountDeletion] RPC fallback triggered:', rpcErr);
              }
            }

            if (!rpcSucceeded) {
              setSubmitting(false);
              FeedxAlert.alert(
                'Use Web Deletion Portal',
                'We could not submit the deletion request directly right now (you may be offline or the service is updating). You can complete your verified request on the official FEEDX web portal.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Open Web Portal',
                    onPress: () => openLegalUrl(LEGAL_URLS.accountDeletion),
                  },
                ]
              );
              return;
            }

            const record: DeletionTrackingRecord = {
              requestId,
              status: 'pending_review',
              submittedAt: new Date().toISOString(),
              reason: reason.trim() || undefined,
            };
            try {
              storage.set(ACCOUNT_DELETION_STATUS_KEY, JSON.stringify(record));
            } catch (_) {}
            setTrackingRecord(record);

            try {
              await signOut?.();
            } catch (_) {}

            setSubmitting(false);
            FeedxAlert.alert(
              'Deletion Request Submitted',
              `Your account deletion request${requestId ? ` (Ref: ${requestId.slice(0, 8)})` : ''} has been logged and your local session has been signed out.`,
              [
                {
                  text: 'OK',
                  onPress: () => router.replace('/login'),
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && (
        <LinearGradient
          colors={[colors.surface, colors.background]}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: safeTop,
            paddingHorizontal: horizontalPadding,
            borderBottomColor: colors.border,
          },
          isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' },
        ]}
      >
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => safeBack('/institutional-settings')}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          Account & Data Deletion
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingHorizontal: horizontalPadding,
              paddingBottom: Math.max(safeBottom + 36, 52),
            },
            isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Request Tracking Status Card */}
          {trackingRecord && (
            <Animated.View entering={FadeInDown.duration(320)}>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.orangeTint,
                    borderColor: colors.orange,
                    marginBottom: 16,
                  },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Feather name="clock" size={18} color={colors.orangeDark} />
                  <Text style={[styles.cardTitle, { color: colors.orangeDark }]}>
                    Deletion Request Status
                  </Text>
                </View>
                <Text style={[styles.bodyText, { color: colors.textPrimary, marginTop: 6 }]}>
                  Status: <Text style={{ fontFamily: FONT_FAMILY.bodyBold }}>{trackingRecord.status.replace(/_/g, ' ').toUpperCase()}</Text>
                </Text>
                <Text style={[styles.metaText, { color: colors.textSecondary, marginTop: 4 }]}>
                  Submitted: {new Date(trackingRecord.submittedAt).toLocaleString()}
                  {trackingRecord.requestId ? ` • Ref: ${trackingRecord.requestId}` : ''}
                </Text>
              </View>
            </Animated.View>
          )}

          {/* What is Deleted vs Retained */}
          <Animated.View entering={FadeInDown.delay(40).duration(360)}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.iconCircle, { backgroundColor: colors.blueTint }]}>
                  <Feather name="trash-2" size={18} color={colors.primary} />
                </View>
                <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                  What Will Be Deleted
                </Text>
              </View>
              <Text style={[styles.bodyText, { color: colors.textSecondary, marginTop: 10 }]}>
                • Your personal app preferences, saved bookmarks, and local device session tokens.{'\n'}
                • Push notification tokens and optional personalization preferences.{'\n'}
                • Personal profile bio, custom avatar uploads, and non-institutional app activity where eligible.
              </Text>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.cardHeaderRow}>
                <View style={[styles.iconCircle, { backgroundColor: colors.orangeTint }]}>
                  <MaterialCommunityIcons name="shield-lock-outline" size={18} color={colors.orangeDark} />
                </View>
                <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                  What May Be Retained
                </Text>
              </View>
              <Text style={[styles.bodyText, { color: colors.textSecondary, marginTop: 10 }]}>
                • <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>Institutional Academic Records:</Text> Official enrollment, roll/PIN number registry, attendance, and examination records are owned and governed by your Polytechnic institution and cannot be erased through the app.{'\n'}
                • <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>Statutory & Security Logs:</Text> Fraud-prevention, grievance audit trails, and records required by applicable law are retained for the mandatory statutory period.
              </Text>
            </View>
          </Animated.View>

          {/* Proportionate Confirmation & Submission */}
          <Animated.View entering={FadeInDown.delay(90).duration(380)}>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
              <Text style={[styles.sectionEyebrow, { color: colors.danger }]}>
                VERIFY DELETION REQUEST
              </Text>
              <Text style={[styles.bodyText, { color: colors.textSecondary, marginBottom: 14 }]}>
                {user?.email
                  ? `Signed in as ${user.email}. `
                  : ''}
                To confirm, type <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>{CONFIRMATION_PHRASE}</Text> below. Submitting immediately signs you out on this device.
              </Text>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
                CONFIRMATION PHRASE *
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: isConfirmed ? colors.danger : colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder={CONFIRMATION_PHRASE}
                placeholderTextColor={colors.inputPlaceholder}
                value={confirmText}
                onChangeText={setConfirmText}
                autoCapitalize="characters"
                autoCorrect={false}
              />

              <Text style={[styles.inputLabel, { color: colors.textMuted, marginTop: 12 }]}>
                REASON (OPTIONAL)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Optional feedback or reason for leaving..."
                placeholderTextColor={colors.inputPlaceholder}
                value={reason}
                onChangeText={setReason}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              <TouchableOpacity
                style={[styles.submitBtn, !isConfirmed && styles.submitBtnDisabled]}
                onPress={handleSubmitDeletion}
                disabled={!isConfirmed || submitting}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Submit Account Deletion Request"
              >
                <LinearGradient
                  colors={isConfirmed ? ['#FF8000', '#A94300'] : ['#64748B', '#475569']}
                  style={styles.submitGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Feather name="trash-2" size={17} color="#FFFFFF" />
                      <Text style={styles.submitBtnText}>Request Account Deletion</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Public Web Portal & Privacy Links */}
          <Animated.View entering={FadeInDown.delay(140).duration(380)}>
            <View style={[styles.card, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens, marginTop: 16 }]}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary, fontSize: 14.5 }]}>
                Need Web Access or More Details?
              </Text>
              <Text style={[styles.metaText, { color: colors.textSecondary, marginTop: 4, marginBottom: 12 }]}>
                You can also submit or review deletion requests outside the app on our official web portal.
              </Text>
              <View style={styles.linkRow}>
                <TouchableOpacity
                  style={[styles.linkBtn, { backgroundColor: colors.card, borderColor: colors.activeBlueLens }]}
                  onPress={() => openLegalUrl(LEGAL_URLS.accountDeletion)}
                  activeOpacity={0.75}
                >
                  <Feather name="globe" size={14} color={colors.primary} />
                  <Text style={[styles.linkBtnText, { color: colors.primary }]}>
                    Web Deletion Portal
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.linkBtn, { backgroundColor: colors.card, borderColor: colors.activeBlueLens }]}
                  onPress={() => openLegalUrl(LEGAL_URLS.privacyPolicy)}
                  activeOpacity={0.75}
                >
                  <Feather name="lock" size={14} color={colors.primary} />
                  <Text style={[styles.linkBtnText, { color: colors.primary }]}>
                    Privacy Policy
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 18,
  },
  scroll: {
    paddingTop: 16,
  },
  card: {
    borderRadius: RADIUS.card,
    padding: 18,
    borderWidth: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
  },
  bodyText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 13,
    lineHeight: 20,
  },
  metaText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  sectionEyebrow: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    letterSpacing: 0.9,
    marginBottom: 8,
  },
  inputLabel: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 10.5,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  input: {
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 14,
  },
  textArea: {
    minHeight: 84,
  },
  submitBtn: {
    height: 50,
    borderRadius: RADIUS.button,
    overflow: 'hidden',
    marginTop: 18,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 15,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  linkBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 12.5,
  },
});
