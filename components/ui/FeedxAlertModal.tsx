import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';

export type AlertType = 'success' | 'info' | 'warning' | 'error';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface FeedxAlertModalProps {
  visible: boolean;
  title: string;
  message: string;
  type?: AlertType;
  buttons?: AlertButton[];
  onClose: () => void;
}

const TYPE_CONFIG = {
  success: {
    icon: 'check-circle',
    iconColor: '#0B63F6',
    badgeBg: '#F0F5FF',
    borderGlow: '#DCE9FF',
    gradient: ['#0B63F6', '#064CC4'],
  },
  info: {
    icon: 'info',
    iconColor: '#0B63F6',
    badgeBg: '#F0F5FF',
    borderGlow: '#DCE9FF',
    gradient: ['#0B63F6', '#064CC4'],
  },
  warning: {
    icon: 'alert-triangle',
    iconColor: '#A94300',
    badgeBg: '#FFF1E5',
    borderGlow: '#FFDDC1',
    gradient: ['#FF963D', '#A94300'],
  },
  error: {
    icon: 'alert-octagon',
    iconColor: '#DC2626',
    badgeBg: '#FEF2F2',
    borderGlow: '#FECACA',
    gradient: ['#DC2626', '#B91C1C'],
  },
};

export function FeedxAlertModal({
  visible,
  title,
  message,
  type = 'info',
  buttons = [{ text: 'OK', style: 'default' }],
  onClose,
}: FeedxAlertModalProps) {
  const { colors, isDark } = useTheme();
  const config = TYPE_CONFIG[type] || TYPE_CONFIG.info;

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: isDark ? '#111827' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(255,255,255,0.1)' : config.borderGlow,
                },
              ]}
            >
              {/* Top Accent Line */}
              <LinearGradient
                colors={config.gradient as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.topAccentBar}
              />

              {/* Status Badge Icon */}
              <View style={[styles.badgeWrap, { backgroundColor: config.badgeBg }]}>
                <Feather name={config.icon as any} size={28} color={config.iconColor} />
              </View>

              {/* Content */}
              <Text style={[styles.titleText, { color: colors.textPrimary }]}>{title}</Text>
              <Text style={[styles.messageText, { color: colors.textSecondary }]}>{message}</Text>

              {/* Action Buttons */}
              <View style={styles.buttonContainer}>
                {buttons.map((btn, idx) => {
                  const isCancel = btn.style === 'cancel';
                  const isDestructive = btn.style === 'destructive';

                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.8}
                      onPress={() => {
                        btn.onPress?.();
                        onClose();
                      }}
                      style={[
                        styles.btn,
                        isCancel
                          ? [
                            styles.btnCancel,
                            {
                              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                              borderColor: colors.border,
                            },
                          ]
                          : isDestructive
                            ? [styles.btnPrimary, { backgroundColor: colors.danger }]
                            : [styles.btnPrimary, { backgroundColor: colors.primary }],
                      ]}
                    >
                      <Text
                        style={[
                          styles.btnText,
                          isCancel
                            ? { color: colors.textPrimary }
                            : { color: '#FFFFFF', fontFamily: FONT_FAMILY.bodySemiBold },
                        ]}
                      >
                        {btn.text}
                      </Text>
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
    backgroundColor: 'rgba(16, 22, 38, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '88%',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  badgeWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  titleText: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 19,
    lineHeight: 25,
    textAlign: 'center',
    marginBottom: 8,
  },
  messageText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 22,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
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
