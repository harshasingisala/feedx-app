import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/context/ThemeContext';
import { useUser } from '@/context/UserContext';
import { replaceRoot, safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

export default function NotFoundScreen() {
  const { colors, isDark } = useTheme();
  const { user } = useUser();

  const homeTarget = !user?.id
    ? '/welcome'
    : isSuperAdminRole(user)
      ? '/super-admin'
      : isAdminRole(user)
        ? '/(tabs)/admin'
        : '/(tabs)';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={['#090D16', '#0F172A', '#020617']} style={StyleSheet.absoluteFill} />}
      <View style={[styles.iconRing, { borderColor: isDark ? 'rgba(59,130,246,0.35)' : '#BFDBFE' }]}>
        <Feather name="compass" size={38} color="#3B82F6" />
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Page Not Found</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        The screen or link you requested is unavailable or has moved.
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => replaceRoot(homeTarget)}
          activeOpacity={0.85}
        >
          <Feather name="home" size={18} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Return Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
          onPress={() => safeBack(homeTarget)}
          activeOpacity={0.85}
        >
          <Feather name="arrow-left" size={18} color={colors.textPrimary} />
          <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  iconRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
