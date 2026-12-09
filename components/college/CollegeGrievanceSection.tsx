import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { ShieldAlert, ShieldCheck, PlusCircle, List, ArrowRight } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { SPACING, FONT, FONT_FAMILY, RADIUS } from '@/constants/theme';

interface CollegeGrievanceSectionProps {
  userId?: string;
}

export function CollegeGrievanceSection({ userId }: CollegeGrievanceSectionProps) {
  const { colors, isDark } = useTheme();
  const router = useRouter();

  return (
    <Animated.View entering={FadeInUp.duration(360).delay(200)} style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.titleGroup}>
          <ShieldAlert size={18} color={colors.orange} strokeWidth={2} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Student support</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push({ pathname: '/support', params: { mode: 'home' } } as any)}
          style={[styles.helpdeskLinkBtn, { backgroundColor: colors.blueTint }]}
        >
          <Text style={[styles.helpdeskLinkText, { color: colors.primary }]}>Helpdesk hub</Text>
          <ArrowRight size={12} color={colors.primary} strokeWidth={2.2} />
        </TouchableOpacity>
      </View>

      {/* v2.5 White Support Card with Warm Orange Shield & Blue Primary CTA */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
            borderWidth: 1,
          },
        ]}
      >
        <View style={styles.bannerHeaderRow}>
          <View style={[styles.iconCircle, { backgroundColor: colors.orangeTint }]}>
            <ShieldAlert size={24} color={colors.orange} strokeWidth={1.9} />
          </View>
          <View style={styles.promoTextWrap}>
            <View style={styles.badgeRow}>
              <Text style={[styles.badgeText, { color: colors.orangeDark }]}>Confidential helpdesk</Text>
              <View style={[styles.dotSeparator, { backgroundColor: colors.textMuted }]} />
              <ShieldCheck size={12} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.confidentialTag, { color: colors.primary }]}>Protected</Text>
            </View>
            <Text style={[styles.promoTitle, { color: colors.textPrimary }]}>Student support & grievances</Text>
            <Text style={[styles.promoSub, { color: colors.textSecondary }]}>
              Report campus, academic, safety, or department concerns and track resolution status.
            </Text>
          </View>
        </View>

        <View style={styles.actionRowGrid}>
          <TouchableOpacity
            onPress={() => router.push({ pathname: '/support', params: { mode: 'report' } } as any)}
            activeOpacity={0.85}
            style={[styles.primaryActionBtnGradient, { flex: 1.15, backgroundColor: colors.primary }]}
          >
            <PlusCircle size={15} color="#FFFFFF" strokeWidth={2} />
            <Text style={styles.primaryActionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Report concern
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              {
                backgroundColor: colors.card,
                borderColor: colors.cardBorder,
              },
            ]}
            onPress={() => router.push({ pathname: '/support', params: { mode: 'my_reports' } } as any)}
            activeOpacity={0.85}
          >
            <List size={14} color={colors.textPrimary} strokeWidth={2} />
            <Text style={[styles.secondaryActionText, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              My grievances
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: FONT.size.sm,
    letterSpacing: 0.5,
  },
  helpdeskLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  helpdeskLinkText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 11.5,
  },
  card: {
    borderRadius: RADIUS.card,
    padding: SPACING.md,
    gap: 14,
  },
  bannerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoTextWrap: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  badgeText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  dotSeparator: {
    width: 3,
    height: 3,
    borderRadius: 2,
    opacity: 0.6,
  },
  confidentialTag: {
    fontSize: 8.5,
    fontWeight: '700',
  },
  promoTitle: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: 0.2,
  },
  promoSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  actionRowGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  primaryActionBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: RADIUS.lg,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryActionBtn: {
    flex: 0.95,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  secondaryActionText: {
    fontWeight: '700',
    fontSize: 12.5,
  },
  ticketsContainer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 128, 0, 0.2)',
    paddingTop: 10,
    gap: 10,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketsHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  viewAllLink: {
    fontSize: 11,
    fontWeight: '800',
  },
  ticketItem: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  ticketTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },
  ticketTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  stepCol: {
    alignItems: 'center',
    flex: 1,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 2,
  },
  stepLabel: {
    fontSize: 8,
    fontWeight: '600',
    textAlign: 'center',
  },
});
