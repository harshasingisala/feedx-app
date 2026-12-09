import { ScrollView, StyleSheet, Text, View, Image, Dimensions, TouchableOpacity, Linking, Platform } from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SkeletonLoader } from '@/components/ui/Loaders';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import React, { useEffect, useState } from 'react';
import { COLORS, FONT, RADIUS, SHADOWS, SPACING } from '@/constants/theme';
import { getCollegeById } from '@/services/supabaseService';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/context/ThemeContext';
import Animated, { FadeIn, FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';
import { useResponsive } from '@/constants/responsive';
import { isSafeHttpUrl } from '@/utils/googleDrive';

const InfoPill = ({ icon, label, value, colors }) => (
  <View style={[styles.infoPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <MaterialCommunityIcons name={icon} size={18} color="#0055FF" />
    <View style={{ marginLeft: 8 }}>
      <Text style={[styles.pillLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.pillValue, { color: colors.textPrimary }]}>{value}</Text>
    </View>
  </View>
);

export default function CollegeDetailScreen() {
  const { id } = useLocalSearchParams();
  const [college, setCollege] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Overview');
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, isTabletOrLarger, contentMaxWidth } = useResponsive();

  useEffect(() => {
    const cleanId = Array.isArray(id) ? id[0] : id;
    if (!cleanId) {
      const t = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(t);
    }
    let mounted = true;
    (async () => {
      try {
        const data = await getCollegeById(String(cleanId));
        if (mounted) setCollege(data);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 24, paddingTop: safeTop }}>
        <SkeletonLoader height={200} borderRadius={24} style={{ marginBottom: 24 }} />
        <SkeletonLoader width="80%" height={24} borderRadius={6} style={{ marginBottom: 16 }} />
        <SkeletonLoader width="50%" height={16} borderRadius={4} style={{ marginBottom: 32 }} />
        <SkeletonLoader height={60} borderRadius={16} style={{ marginBottom: 16 }} />
        <SkeletonLoader height={140} borderRadius={16} />
      </View>
    );
  }

  if (!college) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <MaterialCommunityIcons name="school-outline" size={48} color={colors.textMuted} />
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 12, marginBottom: 16 }}>
          College details not found.
        </Text>
        <TouchableOpacity
          onPress={() => safeBack('/(tabs)/college')}
          style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.primary }}
        >
          <Text style={{ color: '#FFF', fontWeight: '700' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const tabs = ['Overview', 'Courses', 'Gallery', 'Placement', 'Review'];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && <LinearGradient colors={['#0F172A', '#1E293B']} style={StyleSheet.absoluteFill} />}
      
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(safeBottom + 36, 60) },
          isTabletOrLarger && { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' },
        ]}
      >
        {/* Banner Section */}
        <View style={styles.bannerContainer}>
          <Image 
            source={{ uri: college.banner_url || 'https://images.unsplash.com/photo-1562774053-701939374585?q=80&w=2000&auto=format&fit=crop' }} 
            style={styles.banner} 
          />
          <LinearGradient colors={['transparent', isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)']} style={styles.bannerOverlay} />
          
          <TouchableOpacity style={[styles.backBtn, { top: safeTop }]} onPress={() => safeBack('/(tabs)/college')}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.iconCircle}>
              <Feather name="chevron-left" size={24} color={colors.textPrimary} />
            </BlurView>
          </TouchableOpacity>

          <View style={styles.collegeInfo}>
             <View style={styles.rankPill}>
                <Text style={styles.rankText}>#{college.ranking || '1'} in Technical</Text>
             </View>
             <Text style={[styles.name, { color: colors.textPrimary }]}>{college.name}</Text>
             <View style={styles.locationRow}>
                <Feather name="map-pin" size={14} color="#0055FF" />
                <Text style={[styles.locationText, { color: colors.textSecondary }]}>{college.location}</Text>
             </View>
          </View>
        </View>

        {/* Tab Navigation (College Dunia Style) */}
        <View style={[styles.tabSection, { borderColor: colors.border }]}>
           <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabList}>
              {tabs.map(tab => (
                <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={styles.tabItem}>
                   <Text style={[styles.tabText, { color: colors.textMuted }, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
                   {activeTab === tab && <Animated.View layout={Layout.springify()} style={styles.tabLine} />}
                </TouchableOpacity>
              ))}
           </ScrollView>
        </View>

        <View style={styles.content}>
           {activeTab === 'Overview' && (
             <Animated.View entering={FadeInDown}>
                <View style={styles.statsRow}>
                   <InfoPill icon="currency-inr" label="Avg Fee" value={college.fee || '₹3.5K'} colors={colors} />
                   <InfoPill icon="school-outline" label="Type" value={college.type || 'Govt'} colors={colors} />
                   <InfoPill icon="star-outline" label="Rating" value={college.rating || '4.5'} colors={colors} />
                </View>

                <View style={styles.section}>
                   <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>About Institution</Text>
                   <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
                      {college.description || `Established with a vision for technical excellence, ${college.name} provides state-of-the-art labs and industry-aligned curriculum for polytechnic and engineering aspirants.`}
                   </Text>
                </View>

                <View style={styles.section}>
                   <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Key Highlights</Text>
                   <View style={styles.highlightsGrid}>
                      {['Practical Training', 'Industry Experts', 'Campus Placements', 'Sports Complex'].map(h => (
                        <View key={h} style={styles.highlightItem}>
                           <Ionicons name="checkmark-circle" size={16} color="#0055FF" />
                           <Text style={[styles.highlightText, { color: colors.textSecondary }]}>{h}</Text>
                        </View>
                      ))}
                   </View>
                </View>
             </Animated.View>
           )}

           {activeTab === 'Placement' && (
             <Animated.View entering={FadeInDown} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Placement Statistics</Text>
                <View style={[styles.placementBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                   <View style={styles.placementStat}>
                      <Text style={styles.statLarge}>{college.placements || '85%'}</Text>
                      <Text style={[styles.statSmall, { color: colors.textMuted }]}>Overall Placement</Text>
                   </View>
                   <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                   <View style={styles.placementStat}>
                      <Text style={styles.statLarge}>₹4.5 LPA</Text>
                      <Text style={[styles.statSmall, { color: colors.textMuted }]}>Average Package</Text>
                   </View>
                </View>
                <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>Top Recruiters: Tata Motors, L&T, Infosys, and more.</Text>
             </Animated.View>
           )}
           {activeTab === 'Courses' && (
             <Animated.View entering={FadeInDown} style={styles.section}>
               <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Polytechnic Programs</Text>
               <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
                 {college.courses || 'Diploma programs across Computer Engineering (CME), ECE, EEE, Mechanical, and Civil specializations.'}
               </Text>
             </Animated.View>
           )}

           {(activeTab === 'Gallery' || activeTab === 'Review') && (
             <Animated.View entering={FadeInDown} style={styles.section}>
               <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{activeTab}</Text>
               <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
                 {activeTab === 'Gallery'
                   ? 'Campus snapshots and laboratory showcases will appear here as updated by the institution.'
                   : 'Verified student and alumni reviews are curated through the FEEDX Community portal.'}
               </Text>
             </Animated.View>
           )}
        </View>

        <View style={styles.actions}>
           {college.brochure_url && isSafeHttpUrl(college.brochure_url) ? (
             <TouchableOpacity style={styles.applyBtn} onPress={() => Linking.openURL(college.brochure_url).catch(() => {})}>
                <LinearGradient colors={['#0055FF', '#0055FF']} style={styles.btnGradient}>
                   <Feather name="download" size={18} color="#FFF" />
                   <Text style={styles.btnText}>Download Brochure</Text>
                </LinearGradient>
             </TouchableOpacity>
           ) : null}
           
           {college.website && isSafeHttpUrl(college.website) ? (
             <TouchableOpacity style={styles.visitBtn} onPress={() => Linking.openURL(college.website).catch(() => {})}>
                <Text style={styles.visitText}>Visit Official Site</Text>
             </TouchableOpacity>
           ) : null}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: 60 },
  bannerContainer: { height: 320, width: '100%' },
  banner: { ...StyleSheet.absoluteFill },
  bannerOverlay: { ...StyleSheet.absoluteFill },
  backBtn: { position: 'absolute', top: 60, left: 24, zIndex: 10 },
  iconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  collegeInfo: { position: 'absolute', bottom: 30, left: 24, right: 24 },
  rankPill: { backgroundColor: '#FF8000', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 12 },
  rankText: { color: '#FFF', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  name: { fontSize: 28, fontWeight: '900', color: '#FFF' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  locationText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '600' },
  tabSection: { marginTop: 20, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  tabList: { paddingHorizontal: 24, gap: 24 },
  tabItem: { paddingBottom: 16, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.4)' },
  tabTextActive: { color: '#0055FF' },
  tabLine: { position: 'absolute', bottom: 0, width: '100%', height: 3, backgroundColor: '#0055FF', borderRadius: 2 },
  content: { padding: 24 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  infoPill: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  pillLabel: { fontSize: 8, color: 'rgba(255,255,255,0.4)', fontWeight: '700', textTransform: 'uppercase' },
  pillValue: { fontSize: 13, fontWeight: '800', color: '#FFF' },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#FFF', marginBottom: 12 },
  sectionDesc: { fontSize: 15, color: 'rgba(255,255,255,0.5)', lineHeight: 24 },
  highlightsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  highlightItem: { flexDirection: 'row', alignItems: 'center', gap: 8, flexBasis: '46%', minWidth: 130, flexGrow: 1 },
  highlightText: { fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  placementBox: { flexDirection: 'row', backgroundColor: 'rgba(0, 85, 255, 0.05)', borderRadius: 20, padding: 20, gap: 20, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(0, 85, 255, 0.1)' },
  placementStat: { flex: 1, alignItems: 'center' },
  statLarge: { fontSize: 24, fontWeight: '900', color: '#0055FF' },
  statSmall: { fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: '700', marginTop: 4 },
  statDivider: { width: 1, height: '100%', backgroundColor: 'rgba(255,255,255,0.1)' },
  actions: { paddingHorizontal: 24, gap: 12 },
  applyBtn: { height: 56, borderRadius: 20, overflow: 'hidden' },
  btnGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  btnText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  visitBtn: { height: 56, alignItems: 'center', justifyContent: 'center' },
  visitText: { color: '#0055FF', fontWeight: '700', fontSize: 14 }
});
