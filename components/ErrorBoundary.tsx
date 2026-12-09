import React, { Component, ErrorInfo } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';
import { DARK_THEME_COLORS } from '@/context/ThemeContext';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Caught crash:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    try {
      router.replace('/(tabs)');
    } catch (e) {
      console.warn('[ErrorBoundary] Navigation goHome notice:', e);
      try {
        router.replace('/');
      } catch (_) {}
    }
  };

  private handleReportError = () => {
    FeedxAlert.alert(
      'Support Assistance',
      'Automated telemetry is disabled to protect student privacy. Please contact feedxhub@gmail.com if this issue persists.',
      [{ text: 'Dismiss' }]
    );
  };

  public render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <LinearGradient colors={[DARK_THEME_COLORS.surface, DARK_THEME_COLORS.background]} style={StyleSheet.absoluteFill} />
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Feather name="shield-off" size={48} color={DARK_THEME_COLORS.danger} />
            </View>
            <Text style={styles.title}>System Recovered</Text>
            <Text style={styles.subtitle}>
              An isolated interface exception occurred. Your local session and offline data remain completely safe and secure.
            </Text>
            
            {__DEV__ && this.state.error && (
              <View style={styles.devErrorBox}>
                <Text style={styles.devErrorText} numberOfLines={4}>
                  {this.state.error.message || 'An unexpected interface exception was isolated.'}
                </Text>
              </View>
            )}

            <View style={styles.actionGrid}>
              <TouchableOpacity style={styles.primaryButton} onPress={this.handleReset}>
                <Feather name="refresh-cw" size={16} color="#FFF" />
                <Text style={styles.buttonText}>Retry Screen</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryButton} onPress={this.handleGoHome}>
                <Feather name="home" size={16} color="#FFF" />
                <Text style={styles.buttonText}>Go Home</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.reportButton} onPress={this.handleReportError}>
                <Feather name="send" size={16} color="rgba(255,255,255,0.6)" />
                <Text style={[styles.buttonText, { color: 'rgba(255,255,255,0.6)' }]}>Report Error</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_THEME_COLORS.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: DARK_THEME_COLORS.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.25)',
  },
  title: {
    fontSize: 24,
    fontFamily: FONT_FAMILY.display,
    color: DARK_THEME_COLORS.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.body,
    color: DARK_THEME_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
    paddingHorizontal: 12,
  },
  devErrorBox: {
    backgroundColor: DARK_THEME_COLORS.card,
    padding: 16,
    borderRadius: RADIUS.tile,
    marginBottom: 32,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.22)',
  },
  devErrorText: {
    color: DARK_THEME_COLORS.danger,
    fontSize: 11,
    fontFamily: FONT_FAMILY.body,
    textAlign: 'center',
  },
  actionGrid: {
    width: '100%',
    gap: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DARK_THEME_COLORS.primary,
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: RADIUS.button,
    gap: 10,
    ...SHADOWS.medium,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DARK_THEME_COLORS.card,
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: RADIUS.button,
    gap: 10,
    borderWidth: 1,
    borderColor: DARK_THEME_COLORS.border,
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 8,
    gap: 8,
  },
  buttonText: {
    color: DARK_THEME_COLORS.textPrimary,
    fontSize: 15,
    fontFamily: FONT_FAMILY.bodyBold,
  },
});
