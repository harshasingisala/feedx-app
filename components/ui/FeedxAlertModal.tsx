import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export type AlertType = 'success' | 'info' | 'warning' | 'error' | 'danger';

export interface AlertButton {
  text: string;
  onPress?: () => void | Promise<void>;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface FeedxAlertModalProps {
  visible: boolean;
  title: string;
  message?: string;
  type?: AlertType;
  buttons?: AlertButton[];
  cancelable?: boolean;
  onDismiss?: () => void;
  onClose: () => void;
}

const TYPE_CONFIG = {
  success: {
    icon: 'check-circle',
    iconColor: '#16A34A',
    badgeBg: '#E8F8ED',
    darkBadgeBg: 'rgba(22, 163, 74, 0.16)',
    borderColor: '#BBF7D0',
  },
  info: {
    icon: 'info',
    iconColor: '#0055FF',
    badgeBg: '#EDF3FF',
    darkBadgeBg: 'rgba(0, 85, 255, 0.16)',
    borderColor: '#DCE9FF',
  },
  warning: {
    icon: 'alert-triangle',
    iconColor: '#FF8000',
    badgeBg: '#FFF1E2',
    darkBadgeBg: 'rgba(255, 128, 0, 0.16)',
    borderColor: '#FED7AA',
  },
  error: {
    icon: 'alert-octagon',
    iconColor: '#DC2626',
    badgeBg: '#FEECEC',
    darkBadgeBg: 'rgba(220, 38, 38, 0.16)',
    borderColor: '#FECACA',
  },
  danger: {
    icon: 'alert-octagon',
    iconColor: '#DC2626',
    badgeBg: '#FEECEC',
    darkBadgeBg: 'rgba(220, 38, 38, 0.16)',
    borderColor: '#FECACA',
  },
} as const;

export function FeedxAlertModal({
  visible,
  title,
  message = '',
  type = 'info',
  buttons = [{ text: 'OK', style: 'default' }],
  cancelable = true,
  onDismiss,
  onClose,
}: FeedxAlertModalProps) {
  const { colors, isDark } = useTheme();
  const [pendingIdx, setPendingIdx] = useState<number | null>(null);
  const mountedRef = useRef(true);
  const config = TYPE_CONFIG[type] || TYPE_CONFIG.info;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (!visible) return null;

  const isBusy = pendingIdx !== null;
  const resolvedButtons = buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' as const }];

  const handleBackdropPress = () => {
    if (!cancelable || isBusy) return;
    onDismiss?.();
    onClose();
  };

  const handleButtonPress = async (btn: AlertButton, idx: number) => {
    if (isBusy) return;
    if (!btn.onPress) {
      onClose();
      return;
    }
    try {
      const result = btn.onPress();
      if (result && typeof (result as Promise<void>).then === 'function') {
        setPendingIdx(idx);
        await result;
      }
      if (mountedRef.current) {
        onClose();
      }
    } catch (e) {
      console.warn('FeedxAlertModal button action failed:', e);
    } finally {
      if (mountedRef.current) {
        setPendingIdx(null);
      }
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleBackdropPress}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={handleBackdropPress}>
        <View style={[styles.backdrop, { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.62)' : 'rgba(17, 17, 17, 0.42)' }]}>
          <TouchableWithoutFeedback>
            <View
              accessibilityViewIsModal
              accessibilityRole="alert"
              style={[
                styles.modalCard,
                {
                  backgroundColor: isDark ? colors.surface : '#FFFFFF',
                  borderColor: isDark ? colors.border : config.borderColor,
                },
              ]}
            >
              {/* Semantic Icon Badge */}
              <View
                style={[
                  styles.badgeWrap,
                  { backgroundColor: isDark ? config.darkBadgeBg : config.badgeBg },
                ]}
              >
                <Feather name={config.icon as any} size={26} color={config.iconColor} />
              </View>

              {/* Title & Scrollable Message */}
              <Text style={[styles.titleText, { color: colors.textPrimary }]}>{title}</Text>
              {!!message && (
                <ScrollView
                  style={styles.messageScroll}
                  contentContainerStyle={styles.messageScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={[styles.messageText, { color: colors.textSecondary }]}>
                    {message}
                  </Text>
                </ScrollView>
              )}

              {/* Capsule Action Buttons */}
              <View
                style={[
                  styles.buttonContainer,
                  resolvedButtons.length > 2 && styles.buttonContainerStacked,
                ]}
              >
                {resolvedButtons.map((btn, idx) => {
                  const isCancel = btn.style === 'cancel';
                  const isDestructive = btn.style === 'destructive';
                  const isLoading = pendingIdx === idx;

                  return (
                    <TouchableOpacity
                      key={`${btn.text}-${idx}`}
                      activeOpacity={0.82}
                      disabled={isBusy}
                      accessibilityRole="button"
                      accessibilityLabel={btn.text}
                      accessibilityState={{ disabled: isBusy, busy: isLoading }}
                      onPress={() => handleButtonPress(btn, idx)}
                      style={[
                        styles.btn,
                        resolvedButtons.length > 2 && styles.btnFullWidth,
                        isCancel
                          ? [
                              styles.btnCancel,
                              {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                                borderColor: colors.borderStrong,
                              },
                            ]
                          : isDestructive
                            ? [styles.btnPrimary, { backgroundColor: colors.danger }]
                            : [styles.btnPrimary, { backgroundColor: '#0055FF' }],
                        isBusy && !isLoading && { opacity: 0.5 },
                      ]}
                    >
                      {isLoading ? (
                        <ActivityIndicator
                          size="small"
                          color={isCancel ? colors.textPrimary : '#FFFFFF'}
                        />
                      ) : (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.btnText,
                            isCancel
                              ? { color: colors.textPrimary }
                              : { color: '#FFFFFF', fontFamily: FONT_FAMILY.bodySemiBold },
                          ]}
                        >
                          {btn.text}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '85%',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 22,
    alignItems: 'center',
    borderWidth: 1,
  },
  badgeWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  titleText: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 19,
    lineHeight: 25,
    textAlign: 'center',
    marginBottom: 8,
  },
  messageScroll: {
    maxHeight: 220,
    width: '100%',
    marginBottom: 20,
  },
  messageScrollContent: {
    alignItems: 'center',
  },
  messageText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  buttonContainerStacked: {
    flexDirection: 'column',
  },
  btn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnFullWidth: {
    flex: undefined,
    width: '100%',
  },
  btnCancel: {
    borderWidth: 1,
  },
  btnPrimary: {},
  btnText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 14,
  },
});
