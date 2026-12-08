import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import SuccessCheckmark from '@/components/ui/SuccessCheckmark';

export interface FeedbackModalProps {
  visible: boolean;
  type: 'success' | 'error';
  title: string;
  message: string;
  ticketId?: string;
  confirmText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  onRefresh?: () => void;
  onRequestClose?: () => void;
}

export default function FeedbackModal({
  visible,
  type = 'success',
  title,
  message,
  ticketId,
  confirmText = 'Done',
  onConfirm,
  onCancel,
  onRetry,
  onRefresh,
  onRequestClose,
}: FeedbackModalProps) {
  const { colors, isDark } = useTheme();
  if (!visible) return null;

  const isSuccess = type === 'success';
  const accentColor = isSuccess ? colors.primary : colors.danger;
  const accentGradient: [string, string] = isSuccess
    ? [colors.primary, colors.pressedBlue]
    : [colors.danger, '#B91C1C'];
  const handleDismiss = onRequestClose || onCancel || onConfirm;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <TouchableWithoutFeedback onPress={handleDismiss}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? `${accentColor}40` : `${accentColor}30`,
                },
              ]}
            >
              {/* Top Status Gradient Strip */}
              <LinearGradient
                colors={accentGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.topStrip}
              />

              {/* Dismiss Icon Button */}
              {handleDismiss ? (
                <TouchableOpacity
                  style={[
                    styles.closeBtn,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' },
                  ]}
                  onPress={handleDismiss}
                  activeOpacity={0.75}
                  accessibilityLabel="Close popup"
                >
                  <Ionicons name="close" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ) : null}

              {/* Status Emblem with Soft Halo */}
              {isSuccess ? (
                <View style={[styles.iconHalo, { backgroundColor: colors.blueTint }]}>
                  <SuccessCheckmark size={64} color={colors.primary} />
                </View>
              ) : (
                <View style={[styles.iconHalo, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                  <View style={[styles.iconCircle, styles.errorBg]}>
                    <Feather name="alert-circle" size={34} color="#EF4444" />
                  </View>
                </View>
              )}

              {/* Status Tag Pill */}
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: isSuccess
                      ? isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5'
                      : isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
                  },
                ]}
              >
                <Text style={[styles.statusPillText, { color: accentColor }]}>
                  {isSuccess ? 'SUCCESS' : 'ATTENTION REQUIRED'}
                </Text>
              </View>

              <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
              <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>

              {ticketId ? (
                <View
                  style={[
                    styles.ticketBox,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F8FAFC',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : '#E2E8F0',
                    },
                  ]}
                >
                  <Text style={styles.ticketLabel}>REFERENCE TICKET ID</Text>
                  <Text style={styles.ticketValue}>{ticketId}</Text>
                </View>
              ) : null}

              {isSuccess ? (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={onConfirm || onRequestClose}
                  activeOpacity={0.88}
                >
                  <LinearGradient
                    colors={accentGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btnGradient}
                  >
                    <Feather name="check" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.primaryBtnText}>{confirmText}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <View style={styles.errorActionsRow}>
                  {onRetry && (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.retryBtn]}
                      onPress={onRetry}
                      activeOpacity={0.82}
                    >
                      <Text style={styles.retryBtnText}>Retry</Text>
                    </TouchableOpacity>
                  )}
                  {onRefresh && (
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F1F5F9',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : '#CBD5E1',
                        },
                      ]}
                      onPress={onRefresh}
                      activeOpacity={0.82}
                    >
                      <Text style={[styles.refreshBtnText, { color: colors.textPrimary }]}>
                        Refresh
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#FEF2F2',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(239, 68, 68, 0.35)' : '#FECACA',
                      },
                    ]}
                    onPress={onCancel || onRequestClose}
                    activeOpacity={0.82}
                  >
                    <Text style={styles.cancelBtnText}>Dismiss</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.74)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',
    borderWidth: 1.2,
    overflow: 'hidden',
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  topStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  iconHalo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  errorBg: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  ticketBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 18,
    width: '100%',
  },
  ticketLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#3B82F6',
    letterSpacing: 1,
    marginBottom: 4,
  },
  ticketValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#10B981',
    letterSpacing: 0.8,
  },
  primaryBtn: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  btnGradient: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  errorActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    minWidth: 90,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  retryBtn: {
    backgroundColor: '#3B82F6',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
  refreshBtnText: {
    fontWeight: '700',
    fontSize: 13.5,
  },
  cancelBtnText: {
    color: '#EF4444',
    fontWeight: '800',
    fontSize: 13.5,
  },
});
