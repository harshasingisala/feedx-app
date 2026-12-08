import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { CreditCard, CheckCircle2, Clock, QrCode, ChevronRight } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/context/ThemeContext';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { SPACING, FONT, FONT_FAMILY, RADIUS, SHADOWS } from '@/constants/theme';

import { resolveStandardFeedXId } from '@/services/idService';

interface CollegeDigitalIDProps {
  user: any;
  profile: any;
}

export function CollegeDigitalID({ user, profile }: CollegeDigitalIDProps) {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  const studentName = profile?.full_name || user?.full_name || 'Student Name';
  const feedxId = profile?.feedx_id || user?.feedx_id || resolveStandardFeedXId(profile || user);
  const rawReg = profile?.pin_number || user?.pin_number || profile?.roll_number || user?.roll_number || profile?.roll_no || user?.roll_no || profile?.student_id || user?.student_id;
  const regNo = (rawReg && rawReg !== '21001-CSE-001' && rawReg !== 'PENDING') ? rawReg : feedxId;
  const collegeName = profile?.college_name || user?.college_name || user?.colleges?.college_name || 'FEEDX Polytechnic';
  const branch = profile?.branch || user?.branch || user?.branches?.branch_name || 'Computer Science & Engineering';
  const year = profile?.year || user?.year || '3rd Year';
  const verificationStatus = profile?.verification_status || user?.identity_status || 'Verified';

  const isVerified = String(verificationStatus).toLowerCase() === 'verified';

  return (
    <Animated.View entering={FadeInUp.duration(400).delay(100).springify()} style={styles.container}>
      <TouchableOpacity
        style={styles.touchWrap}
        onPress={() => router.push('/tools/id-generator')}
        activeOpacity={0.88}
      >
        <LinearGradient
          colors={[colors.primary, colors.pressedBlue]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.cardInner, { borderColor: 'rgba(255, 255, 255, 0.25)', borderWidth: 1 }]}
        >
          <View style={styles.topRow}>
            <View style={styles.headerTitleGroup}>
              <CreditCard size={19} color="#FFF" strokeWidth={1.9} />
              <View>
                <Text style={styles.cardBrandTitle}>FEEDX DIGITAL ID</Text>
                <Text style={styles.cardBrandSub}>Student identity preview</Text>
              </View>
            </View>

            <View style={[styles.verifiedBadge, { backgroundColor: isVerified ? 'rgba(16, 185, 129, 0.22)' : 'rgba(250, 189, 34, 0.22)' }]}>
              {isVerified ? (
                <CheckCircle2 size={12} color="#A7F3D0" strokeWidth={2.2} />
              ) : (
                <Clock size={12} color="#FDE68A" strokeWidth={2.2} />
              )}
              <Text style={[styles.verifiedBadgeText, { color: isVerified ? '#ECFDF5' : '#FEF3C7' }]}>
                {isVerified ? 'Verified' : 'Pending'}
              </Text>
            </View>
          </View>

          <View style={styles.bodyRow}>
            <UserAvatar user={user} size={50} animated />

            <View style={styles.studentInfoWrap}>
              <Text style={styles.studentName} numberOfLines={1}>
                {studentName}
              </Text>
              <Text style={styles.rollNumberText} numberOfLines={1} ellipsizeMode="tail">
                ID: <Text style={styles.rollVal}>{feedxId}</Text>
              </Text>
              <Text style={styles.metaSubText} numberOfLines={2}>
                {branch} • {year}
              </Text>
              <Text style={styles.collegeNameText} numberOfLines={2}>
                {collegeName}
              </Text>
            </View>
          </View>

          <View style={styles.footerRow}>
            <View style={styles.qrGroup}>
              <QrCode size={14} color="rgba(255,255,255,0.85)" strokeWidth={1.9} />
              <Text style={styles.tapNotice}>Open full Digital ID & QR</Text>
            </View>
            <View style={styles.viewBtn}>
              <Text style={styles.viewBtnText}>View card</Text>
              <ChevronRight size={14} color="#FFF" strokeWidth={2.2} />
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  touchWrap: {
    borderRadius: RADIUS.hero,
    overflow: 'hidden',
    ...SHADOWS.medium,
  },
  cardInner: {
    padding: 16,
    borderRadius: RADIUS.hero,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  cardBrandTitle: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 10,
    color: '#FFF',
    letterSpacing: 1.5,
  },
  cardBrandSub: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 8,
    color: '#E0F2FE',
    letterSpacing: 0.8,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    flexShrink: 0,
  },
  verifiedBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  studentInfoWrap: {
    flex: 1,
  },
  studentName: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  rollNumberText: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11,
    color: '#F0F9FF',
  },
  rollVal: {
    fontWeight: '900',
    color: '#FFFFFF',
  },
  metaSubText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#E0F2FE',
    marginTop: 2,
  },
  collegeNameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 10,
  },
  qrGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  tapNotice: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F0F9FF',
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  viewBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFF',
  },
});
