import React, { useState, useEffect, useCallback } from 'react';
import { FeedxAlert } from '@/context/DialogContext';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Platform, KeyboardAvoidingView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  AlertCircle,
  Mail,
  Shield,
  User,
  Hash,
  Phone,
  Briefcase,
  Calendar,
  ChevronDown,
  BookOpen,
  Compass,
  CheckCircle2,
  ShieldCheck,
  Building2,
  GraduationCap,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SPACING, RADIUS, SHADOWS, FONT, FONT_FAMILY } from '@/constants/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUser } from '@/context/UserContext';
import { useAuthStore } from '@/store/useAuthStore';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { updateProfile, fetchUserProfile, uploadProfilePhoto } from '@/services/supabaseService';
import { resolveStandardFeedXId } from '@/services/idService';
import { isAdminRole } from '@/utils/roles';
import { validatePhone } from '@/utils/validation';
import { formatDateForDisplay, validateDOB } from '@/utils/profile';
import PressableCard from '@/components/ui/PressableCard';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useResponsive } from '@/constants/responsive';

const ACADEMIC_YEAR_OPTIONS = ['1st Year', '2nd Year', 'Final Year'] as const;
const GENDER_OPTIONS = ['Male', 'Female', 'Other'] as const;
const STATUS_OPTIONS = ['Student', 'Alumni'] as const;

export default function ProfileEditScreen() {
  const router = useRouter();
  const { user, setUser, refreshDashboard, refreshProfile } = useUser();
  const { colors, isDark } = useTheme();
  const { safeTop, safeBottom, horizontalPadding, isCompactPhone, isTabletOrLarger, rf } = useResponsive();

  const isAdmin = isAdminRole(user);

  // Loading & Error States
  const [loading, setLoading] = useState(() => !user);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const hasFetchedRef = React.useRef(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string | null>(null);

  // Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [gender, setGender] = useState('Male');
  const [currentStatus, setCurrentStatus] = useState('Student');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('1st Year');
  const [domain, setDomain] = useState('');
  const [bio, setBio] = useState('');
  const [userEmail, setUserEmail] = useState('');
  // Admin-specific Fields
  const [department, setDepartment] = useState('Campus Administration');
  const [assignedCollege, setAssignedCollege] = useState('');

  // Inline Validation States
  const [firstNameError, setFirstNameError] = useState('');
  const [dobError, setDobError] = useState('');
  const [phoneError, setPhoneError] = useState('');

  // Populate state fields from a profile object
  const populateFromProfile = useCallback((profileData: any) => {
    if (!profileData) return;

    let rawFullName = profileData.full_name || profileData.name || '';
    const isPlaceholder = rawFullName === 'User' || rawFullName === 'Student' || rawFullName === 'FEEDX Student' || rawFullName === 'FEEDXStudent';
    if (isPlaceholder) {
      rawFullName = '';
    }

    // Derive authentic real name from email if name was empty or placeholder
    if (!rawFullName && (profileData.email || user?.email)) {
      const emailToUse = profileData.email || user?.email || '';
      rawFullName = emailToUse.split('@')[0].replace(/[._0-9]+/g, ' ').trim().replace(/\b\w/g, (c: string) => c.toUpperCase());
    }

    if (rawFullName) {
      const parts = rawFullName.trim().split(' ');
      setFirstName(parts[0] || '');
      setLastName(parts.length > 1 ? parts.slice(1).join(' ') : '');
    }

    if (profileData.phone) setPhone(String(profileData.phone));
    if (profileData.date_of_birth) {
      setDob(formatDateForDisplay(profileData.date_of_birth));
    }
    if (profileData.gender) setGender(profileData.gender);
    if (profileData.current_status) setCurrentStatus(profileData.current_status);
    if (profileData.branch) setBranch(profileData.branch);
    if (profileData.year) setYear(profileData.year);
    if (profileData.domain) setDomain(profileData.domain);
    if (profileData.bio) setBio(profileData.bio);
    if (profileData.email) setUserEmail(profileData.email);
    if (profileData.department) setDepartment(profileData.department);
    if (profileData.college_name && profileData.college_name !== 'FEEDX Polytechnic') {
      setAssignedCollege(profileData.college_name);
    }
  }, [user?.email]);

  // Immediately initialize form state from existing in-memory user
  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        populateFromProfile(user);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [populateFromProfile]);

  // Primary loader: Fetch fresh profile directly from database once on mount with safety timeout
  const loadProfileFromDatabase = useCallback(async () => {
    setFetchError(null);

    const fetchWithTimeout = async () => {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      if (authErr || !authData?.user) {
        throw new Error(authErr?.message || 'Authentication session not found.');
      }

      const authUser = authData.user;
      setUserEmail(authUser.email || '');

      // Fetch latest profile record directly from database
      const latestProfile = await fetchUserProfile(authUser.id);
      return { latestProfile, authUser };
    };

    try {
      // 3-second timeout protection
      const result: any = await Promise.race([
        fetchWithTimeout(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Database sync timeout')), 3000)),
      ]);

      if (result?.latestProfile) {
        populateFromProfile(result.latestProfile);
        setUser(result.latestProfile);
        useAuthStore.getState().setUser(result.latestProfile);
      }
    } catch (err: any) {
      console.warn('[ProfileEdit] Database fetch fallback to local:', err?.message || err);
      // Fallback: populate from existing store
      const localUser = useAuthStore.getState().user;
      if (localUser) {
        populateFromProfile(localUser);
      }
    } finally {
      setLoading(false);
    }
  }, [populateFromProfile, setUser]);

  useEffect(() => {
    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      loadProfileFromDatabase();
    }
  }, [loadProfileFromDatabase]);

  const getInitialDate = () => {
    if (dob) {
      const clean = dob.trim();
      if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) {
        const parts = clean.split('-');
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const dateObj = new Date(y, m, d);
        if (!isNaN(dateObj.getTime())) return dateObj;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
        const parts = clean.split('-');
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const dateObj = new Date(y, m, d);
        if (!isNaN(dateObj.getTime())) return dateObj;
      }
    }
    return new Date(2005, 0, 1);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const year = selectedDate.getFullYear();
      const formatted = `${day}-${month}-${year}`;
      setDob(formatted);
      setDobError('');
    }
  };

  const handleSave = async () => {
    // Reset all errors
    setFirstNameError('');
    setPhoneError('');
    setDobError('');

    const finalFirstName = firstName.trim();
    const finalLastName = lastName.trim();

    if (!finalFirstName) {
      setFirstNameError('First Name is required.');
      return FeedxAlert.alert('Missing Name', 'Please enter your First Name.');
    }
    if (finalFirstName.length < 2 || !/^[a-zA-Z\s]+$/.test(finalFirstName)) {
      setFirstNameError('First Name must contain only letters (min 2 characters).');
      return FeedxAlert.alert('Invalid Name', 'First Name must contain only letters (min 2 characters).');
    }
    if (finalLastName && !/^[a-zA-Z\s]+$/.test(finalLastName)) {
      return FeedxAlert.alert('Invalid Name', 'Last Name must contain only letters.');
    }

    const phoneVal = phone.trim();
    if (phoneVal) {
      const phoneCheck = validatePhone(phoneVal);
      if (!phoneCheck.isValid) {
        setPhoneError(phoneCheck.error || 'Please enter a valid 10-digit phone number.');
        return FeedxAlert.alert('Invalid Phone', phoneCheck.error || 'Please enter a valid 10-digit phone number.');
      }
    }

    const dobVal = dob.trim();
    if (!isAdmin && dobVal) {
      const dobCheck = validateDOB(dobVal);
      if (!dobCheck.isValid) {
        setDobError(dobCheck.error || 'Please enter a valid date of birth.');
        return FeedxAlert.alert('Invalid Date', dobCheck.error || 'Please enter a valid date of birth.');
      }
    }

    setSaving(true);
    try {
      // 1. Identify currently authenticated user session
      const { data: authData } = await supabase.auth.getUser();
      const authUserId = authData?.user?.id || user?.id;

      if (!authUserId) {
        throw new Error('No active user session. Please sign in again.');
      }

      const name = `${finalFirstName} ${finalLastName}`.trim();

      const updatedPayload: any = isAdmin
        ? {
          name,
          full_name: name,
          phone: phoneVal,
          gender: gender.trim(),
          department: department.trim() || 'Campus Administration',
          college_name: assignedCollege || user?.college_name || 'Government Institute of Electronics',
          current_status: 'Active Administrator',
          bio: bio.trim(),
          email: userEmail || authData?.user?.email,
          is_profile_saved: true,
        }
        : {
          name,
          full_name: name,
          phone: phoneVal,
          dob: dobVal,
          gender: gender.trim(),
          currentStatus: currentStatus.trim(),
          current_status: currentStatus.trim(),
          branch: branch.trim(),
          year: year.trim() || '1st Year',
          domain: domain.trim(),
          bio: bio.trim(),
          email: userEmail || authData?.user?.email,
          is_profile_saved: true,
        };

      const standardFeedXId = resolveStandardFeedXId({
        ...user,
        ...updatedPayload,
        full_name: name,
        id: authUserId,
      });

      updatedPayload.feedx_id = standardFeedXId;

      // 2. Direct database update and verification
      const confirmedUser = await updateProfile(authUserId, updatedPayload);

      // 3. Update In-Memory & Persistent Auth State
      const mergedConfirmed = {
        ...user,
        ...confirmedUser,
        full_name: name,
        feedx_id: standardFeedXId,
        bio: bio.trim(),
        first_login_completed: true,
        is_profile_saved: true,
      };

      setUser(mergedConfirmed);
      useAuthStore.getState().setUser(mergedConfirmed);

      // 4. Invalidate and refresh application caches
      if (refreshDashboard) {
        await refreshDashboard(true).catch(() => { });
      }
      if (refreshProfile) {
        await refreshProfile(authUserId).catch(() => { });
      }

      try {
        await AsyncStorage.setItem(`@feedx_user_profile_${authUserId}`, JSON.stringify(mergedConfirmed));
        await AsyncStorage.setItem('@feedx_user_profile', JSON.stringify(mergedConfirmed));
      } catch (_) { }

      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
      } catch { }

      FeedxAlert.alert(
        'Profile saved',
        'Your profile details have been updated.',
        [{ text: 'OK', onPress: () => safeBack('/(tabs)/user_profile') }]
      );
    } catch (e: any) {
      console.error('[ProfileEdit] Save failed:', e);
      FeedxAlert.alert(
        'Save Failed',
        e.message || 'Unable to update profile details in the database. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setSaving(false);
    }
  };

  const currentSnapshot = JSON.stringify({
    firstName,
    lastName,
    phone,
    dob,
    gender,
    currentStatus,
    branch,
    year,
    domain,
    bio,
    department,
  });
  const isDirty = Boolean(initialSnapshot) && initialSnapshot !== currentSnapshot;

  useEffect(() => {
    if (!loading && initialSnapshot === null) {
      const timer = setTimeout(() => {
        setInitialSnapshot(currentSnapshot);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [loading, initialSnapshot, currentSnapshot]);

  const handleBackPress = () => {
    if (!isDirty || saving) {
      safeBack('/(tabs)/user_profile');
      return;
    }
    FeedxAlert.alert(
      'Discard changes?',
      'You have unsaved changes to your profile.',
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => safeBack('/(tabs)/user_profile') },
      ]
    );
  };

  const handlePickPhoto = async () => {
    if (!user?.id || uploadingPhoto) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        FeedxAlert.alert('Permission needed', 'Allow photo library access to change your profile picture.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      setUploadingPhoto(true);
      const uploadedUrl = await uploadProfilePhoto(user.id, res.assets[0].uri);
      if (uploadedUrl) {
        const updated = { ...user, avatar_url: uploadedUrl };
        setUser(updated);
        useAuthStore.getState().setUser(updated);
      }
    } catch (e: any) {
      FeedxAlert.alert('Photo upload failed', e?.message || 'Could not update profile photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {isDark && (
        <LinearGradient
          colors={['#0F172A', '#020617']}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Top Header */}
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            backgroundColor: colors.card,
            paddingTop: safeTop,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <View style={[styles.headerInner, isTabletOrLarger && { maxWidth: 760, alignSelf: 'center', width: '100%' }]}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={handleBackPress}
            activeOpacity={0.7}
          >
            <ArrowLeft size={18} color={colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary, fontSize: rf(16) }]} numberOfLines={1}>Edit Profile</Text>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving || loading}
            style={[
              styles.headerSaveBtn,
              {
                backgroundColor: colors.orange,
                opacity: saving || loading ? 0.55 : isDirty ? 1 : 0.85,
              },
            ]}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.headerSaveBtnText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Loading Indicator (Only shown if user data is completely missing during initial fetch) */}
      {loading && !user ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading latest profile details from database...
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingHorizontal: horizontalPadding,
                paddingBottom: Math.max(safeBottom + 28, 48),
              },
              isTabletOrLarger && { maxWidth: 760, width: '100%', alignSelf: 'center' },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={FadeInDown.duration(300)}>
              {/* Fetch Warning / Retry Banner */}
              {fetchError ? (
                <View style={styles.warningBanner}>
                  <AlertCircle size={16} color={colors.orangeDark} strokeWidth={2} />
                  <Text style={styles.warningText} numberOfLines={2}>
                    {fetchError}
                  </Text>
                  <TouchableOpacity onPress={loadProfileFromDatabase} style={[styles.retryBtn, { backgroundColor: colors.orange }]}>
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Clean Avatar & Identity Summary (v2.5 Lock) */}
              <View style={[styles.identityBanner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={{ alignItems: 'center', paddingVertical: 6, gap: 8 }}>
                  <UserAvatar user={user} size={76} showBadge={false} />
                  <TouchableOpacity onPress={handlePickPhoto} disabled={uploadingPhoto} activeOpacity={0.75}>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.primary }}>
                      {uploadingPhoto ? 'Updating photo...' : 'Change photo'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={[styles.identityMetaDivider, { borderTopColor: colors.border }]}>
                  <View style={styles.identityNameRow}>
                    <Text style={[styles.identityName, { color: colors.textPrimary }]} numberOfLines={1}>
                      {firstName || lastName ? `${firstName} ${lastName}`.trim() : (user?.full_name || (userEmail ? userEmail.split('@')[0] : (isAdmin ? 'FEEDX Administrator' : 'Verified Student')))}
                    </Text>
                    <View style={[styles.verifiedBadge, { backgroundColor: colors.blueTint }]}>
                      <ShieldCheck size={12} color={colors.primary} strokeWidth={2.2} />
                      <Text style={[styles.verifiedBadgeText, { color: colors.primary }]}>{isAdmin ? 'Admin' : 'Verified'}</Text>
                    </View>
                  </View>
                  <Text style={[styles.identityMeta, { color: colors.textMuted }]} numberOfLines={2}>
                    {assignedCollege || user?.college_name || 'State Polytechnic'}
                  </Text>
                  <Text style={[styles.identityIdText, { color: colors.primary }]} selectable>
                    {user?.feedx_id || (isAdmin ? 'Admin' : 'FEEDX ID')}
                  </Text>
                </View>

                {userEmail ? (
                  <View style={[styles.emailPill, { backgroundColor: colors.blueTint, borderColor: isDark ? 'rgba(61,131,246,0.28)' : 'rgba(61,131,246,0.18)' }]}>
                    <Mail size={13} color={colors.primary} strokeWidth={2} />
                    <Text style={[styles.identityEmail, { color: colors.primary }]} numberOfLines={1} ellipsizeMode="tail">
                      {userEmail}
                    </Text>
                  </View>
                ) : null}
              </View>

              {isAdmin ? (
                <>
                  {/* ADMIN SECTION 1: PERSONAL & CONTACT INFORMATION */}
                  <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionIconWrap, { backgroundColor: colors.blueTint }]}>
                        <Shield size={15} color={colors.primary} strokeWidth={2} />
                      </View>
                      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Administrator details</Text>
                    </View>

                    <View style={[styles.rowTwoCols, isCompactPhone && { flexDirection: 'column' }]}>
                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>First name *</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: firstNameError ? colors.danger : focusedField === 'adminFirst' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'adminFirst' ? 1.5 : 1 }]}>
                          <User size={15} color={firstNameError ? colors.danger : colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                          <TextInput
                            style={[styles.textInput, { color: colors.textPrimary }]}
                            value={firstName}
                            onFocus={() => setFocusedField('adminFirst')}
                            onBlur={() => setFocusedField(null)}
                            onChangeText={(t) => {
                              setFirstName(t);
                              if (firstNameError) setFirstNameError('');
                            }}
                            placeholder="First name"
                            placeholderTextColor={colors.inputPlaceholder}
                          />
                        </View>
                        {firstNameError ? <Text style={styles.errorText}>{firstNameError}</Text> : null}
                      </View>

                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Last name</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'adminLast' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'adminLast' ? 1.5 : 1 }]}>
                          <User size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                          <TextInput
                            style={[styles.textInput, { color: colors.textPrimary }]}
                            value={lastName}
                            onFocus={() => setFocusedField('adminLast')}
                            onBlur={() => setFocusedField(null)}
                            onChangeText={setLastName}
                            placeholder="Last name (optional)"
                            placeholderTextColor={colors.inputPlaceholder}
                          />
                        </View>
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Admin ID</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Hash size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textSecondary }]}
                          value={user?.feedx_id || user?.id || 'ADM-FEEDX'}
                          editable={false}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Official email</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Mail size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textSecondary }]}
                          value={userEmail || user?.email || ''}
                          editable={false}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Phone number</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: phoneError ? colors.danger : focusedField === 'adminPhone' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'adminPhone' ? 1.5 : 1 }]}>
                        <Phone size={15} color={phoneError ? colors.danger : colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary }]}
                          value={phone}
                          onFocus={() => setFocusedField('adminPhone')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={(t) => {
                            setPhone(t);
                            if (phoneError) setPhoneError('');
                          }}
                          placeholder="10-digit contact number"
                          keyboardType="phone-pad"
                          placeholderTextColor={colors.inputPlaceholder}
                        />
                      </View>
                      {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
                    </View>

                    <View style={[styles.fieldItem, { marginBottom: 0 }]}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Gender</Text>
                      <View style={styles.chipsRow}>
                        {GENDER_OPTIONS.map((opt) => {
                          const isSelected = gender?.toLowerCase() === opt.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                styles.chipBtn,
                                {
                                  backgroundColor: isSelected ? colors.primary : colors.surface,
                                  borderColor: isSelected ? colors.primary : colors.border,
                                },
                              ]}
                              onPress={() => setGender(opt)}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  { color: isSelected ? '#FFFFFF' : colors.textSecondary, fontWeight: isSelected ? '700' : '600' },
                                ]}
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  </View>

                  {/* ADMIN SECTION 2: INSTITUTIONAL ROLE & APPOINTMENT */}
                  <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionIconWrap, { backgroundColor: colors.orangeTint }]}>
                        <Building2 size={15} color={colors.orange} strokeWidth={2} />
                      </View>
                      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Institutional appointment</Text>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Assigned college</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <GraduationCap size={15} color={colors.primary} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary, fontWeight: '700' }]}
                          value={assignedCollege || user?.college_name || 'Government Institute of Electronics'}
                          editable={false}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Department</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'adminDept' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'adminDept' ? 1.5 : 1 }]}>
                        <Briefcase size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary }]}
                          value={department}
                          onFocus={() => setFocusedField('adminDept')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={setDepartment}
                          placeholder="e.g. Campus Administration"
                          placeholderTextColor={colors.inputPlaceholder}
                        />
                      </View>
                    </View>

                    <View style={styles.rowTwoCols}>
                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Role</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.blueTint, borderColor: colors.cardBorder }]}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.primary }}>
                            {user?.role === 'super_admin' ? 'Super admin' : 'College admin'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Status</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.blueTint, borderColor: colors.cardBorder }]}>
                          <Text style={{ fontFamily: FONT_FAMILY.bodyBold, fontSize: 12.5, color: colors.primary }}>
                            Active
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={[styles.fieldItem, { marginBottom: 0 }]}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bio</Text>
                      <View style={[styles.bioInputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'adminBio' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'adminBio' ? 1.5 : 1 }]}>
                        <TextInput
                          style={[styles.bioTextInput, { color: colors.textPrimary }]}
                          value={bio}
                          onFocus={() => setFocusedField('adminBio')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={setBio}
                          placeholder="Brief profile description or office hours..."
                          placeholderTextColor={colors.inputPlaceholder}
                          multiline
                          numberOfLines={3}
                        />
                      </View>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  {/* SECTION 1: PERSONAL INFORMATION */}
                  <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionIconWrap, { backgroundColor: colors.blueTint }]}>
                        <User size={15} color={colors.primary} strokeWidth={2} />
                      </View>
                      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Personal information</Text>
                    </View>

                    <View style={[styles.rowTwoCols, isCompactPhone && { flexDirection: 'column' }]}>
                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>First name *</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: firstNameError ? colors.danger : focusedField === 'firstName' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'firstName' ? 1.5 : 1 }]}>
                          <User size={15} color={firstNameError ? colors.danger : colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                          <TextInput
                            style={[styles.textInput, { color: colors.textPrimary }]}
                            value={firstName}
                            onFocus={() => setFocusedField('firstName')}
                            onBlur={() => setFocusedField(null)}
                            onChangeText={(t) => {
                              setFirstName(t);
                              if (firstNameError) setFirstNameError('');
                            }}
                            placeholder="First name"
                            placeholderTextColor={colors.inputPlaceholder}
                          />
                        </View>
                        {firstNameError ? <Text style={styles.errorText}>{firstNameError}</Text> : null}
                      </View>

                      <View style={styles.colFlex}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Last name</Text>
                        <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'lastName' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'lastName' ? 1.5 : 1 }]}>
                          <User size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                          <TextInput
                            style={[styles.textInput, { color: colors.textPrimary }]}
                            value={lastName}
                            onFocus={() => setFocusedField('lastName')}
                            onBlur={() => setFocusedField(null)}
                            onChangeText={setLastName}
                            placeholder="Last name (optional)"
                            placeholderTextColor={colors.inputPlaceholder}
                          />
                        </View>
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Phone number</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: phoneError ? colors.danger : focusedField === 'phone' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'phone' ? 1.5 : 1 }]}>
                        <Phone size={15} color={phoneError ? colors.danger : colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary }]}
                          value={phone}
                          onFocus={() => setFocusedField('phone')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={(t) => {
                            setPhone(t);
                            if (phoneError) setPhoneError('');
                          }}
                          placeholder="10-digit mobile number"
                          keyboardType="phone-pad"
                          placeholderTextColor={colors.inputPlaceholder}
                        />
                      </View>
                      {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Date of birth *</Text>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowDatePicker(true)}
                        style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: dobError ? colors.danger : colors.inputBorder }]}
                      >
                        <Calendar size={15} color={dobError ? colors.danger : colors.primary} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <Text
                          style={[
                            styles.textInput,
                            {
                              color: dob ? colors.textPrimary : colors.inputPlaceholder,
                              lineHeight: 46,
                            },
                          ]}
                        >
                          {dob || 'Select date of birth (DD-MM-YYYY)'}
                        </Text>
                        <ChevronDown size={16} color={colors.textMuted} strokeWidth={2} />
                      </TouchableOpacity>
                      {dobError ? (
                        <Text style={styles.errorText}>{dobError}</Text>
                      ) : (
                        <Text style={[styles.hintText, { color: colors.textMuted }]}>Tap to choose date (DD-MM-YYYY)</Text>
                      )}

                      {showDatePicker && (
                        <DateTimePicker
                          value={getInitialDate()}
                          mode="date"
                          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                          maximumDate={new Date()}
                          minimumDate={new Date(1970, 0, 1)}
                          onChange={handleDateChange}
                        />
                      )}
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Email address</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Mail size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textSecondary, flex: 1 }]}
                          value={userEmail || user?.email || ''}
                          editable={false}
                          selectTextOnFocus={true}
                        />
                      </View>
                      <Text style={[styles.hintText, { color: colors.textMuted }]}>Permanent account email (read-only).</Text>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Gender</Text>
                      <View style={styles.chipsRow}>
                        {GENDER_OPTIONS.map((opt) => {
                          const isSelected = gender?.toLowerCase() === opt.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                styles.chipBtn,
                                {
                                  backgroundColor: isSelected ? colors.primary : colors.surface,
                                  borderColor: isSelected ? colors.primary : colors.border,
                                },
                              ]}
                              onPress={() => setGender(opt)}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  { color: isSelected ? '#FFFFFF' : colors.textSecondary, fontWeight: isSelected ? '700' : '600' },
                                ]}
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Current status</Text>
                      <View style={styles.chipsRow}>
                        {STATUS_OPTIONS.map((opt) => {
                          const isSelected = currentStatus?.toLowerCase() === opt.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                styles.chipBtn,
                                {
                                  backgroundColor: isSelected ? colors.primary : colors.surface,
                                  borderColor: isSelected ? colors.primary : colors.border,
                                },
                              ]}
                              onPress={() => setCurrentStatus(opt)}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  { color: isSelected ? '#FFFFFF' : colors.textSecondary, fontWeight: isSelected ? '700' : '600' },
                                ]}
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={[styles.fieldItem, { marginBottom: 0 }]}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bio</Text>
                      <View style={[styles.bioInputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'bio' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'bio' ? 1.5 : 1 }]}>
                        <TextInput
                          style={[styles.bioTextInput, { color: colors.textPrimary }]}
                          value={bio}
                          onFocus={() => setFocusedField('bio')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={setBio}
                          placeholder="Tell peers about your goals or interests..."
                          placeholderTextColor={colors.inputPlaceholder}
                          multiline
                          numberOfLines={3}
                        />
                      </View>
                    </View>
                  </View>

                  {/* SECTION 2: ACADEMIC DETAILS */}
                  <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={[styles.sectionIconWrap, { backgroundColor: colors.orangeTint }]}>
                        <GraduationCap size={15} color={colors.orange} strokeWidth={2} />
                      </View>
                      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Academic information</Text>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Branch / department</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'branch' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'branch' ? 1.5 : 1 }]}>
                        <BookOpen size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary }]}
                          value={branch}
                          onFocus={() => setFocusedField('branch')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={setBranch}
                          placeholder="e.g. Computer Science, ECE, Mechanical"
                          placeholderTextColor={colors.inputPlaceholder}
                        />
                      </View>
                    </View>

                    <View style={styles.fieldItem}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Academic year *</Text>
                      <View style={styles.chipsRow}>
                        {ACADEMIC_YEAR_OPTIONS.map((opt) => {
                          const isSelected = year?.toLowerCase() === opt.toLowerCase();
                          return (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                styles.chipBtn,
                                {
                                  backgroundColor: isSelected ? colors.primary : colors.surface,
                                  borderColor: isSelected ? colors.primary : colors.border,
                                },
                              ]}
                              onPress={() => setYear(opt)}
                              activeOpacity={0.8}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  { color: isSelected ? '#FFFFFF' : colors.textSecondary, fontWeight: isSelected ? '700' : '600' },
                                ]}
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={[styles.fieldItem, { marginBottom: 0 }]}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Domain of interest</Text>
                      <View style={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: focusedField === 'domain' ? colors.primary : colors.inputBorder, borderWidth: focusedField === 'domain' ? 1.5 : 1 }]}>
                        <Compass size={15} color={colors.textMuted} style={styles.inputLeadingIcon} strokeWidth={1.9} />
                        <TextInput
                          style={[styles.textInput, { color: colors.textPrimary }]}
                          value={domain}
                          onFocus={() => setFocusedField('domain')}
                          onBlur={() => setFocusedField(null)}
                          onChangeText={setDomain}
                          placeholder="e.g. Full Stack, AI/ML, Embedded Systems"
                          placeholderTextColor={colors.inputPlaceholder}
                        />
                      </View>
                    </View>
                  </View>
                </>
              )}

              {/* Bottom Save Action Button (Warm Orange v2.5 CTA) */}
              <PressableCard
                onPress={handleSave}
                disabled={saving || loading}
                style={styles.bottomSaveWrapper}
              >
                <View style={[styles.saveBtnGradient, { backgroundColor: colors.orange, opacity: saving || loading ? 0.65 : 1 }]}>
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                  ) : (
                    <CheckCircle2 size={18} color="#FFFFFF" style={{ marginRight: 8 }} strokeWidth={2} />
                  )}
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Saving changes...' : 'Save profile changes'}
                  </Text>
                </View>
              </PressableCard>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    borderColor: '#FF8000',
    borderWidth: 1,
    borderRadius: RADIUS.card,
    padding: 10,
    marginBottom: 12,
    gap: 8,
  },
  warningText: {
    flex: 1,
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11.5,
    color: '#A94300',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#0055FF',
    borderRadius: 999,
  },
  retryBtnText: {
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#FFF',
    fontSize: 11,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    ...SHADOWS.small,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 12,
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontFamily: FONT_FAMILY.bodyMedium,
    fontSize: 11,
    marginTop: 1,
  },
  headerSaveBtn: {
    paddingHorizontal: 16,
    minHeight: 40,
    minWidth: 64,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveBtnText: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
  },
  identityBanner: {
    borderRadius: RADIUS.xl,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    gap: 10,
    ...SHADOWS.small,
  },
  identityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  identityTextWrap: {
    flex: 1,
  },
  identityNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  identityName: {
    fontSize: 14.5,
    fontWeight: '800',
    flex: 1,
  },
  identityMeta: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 16,
  },
  identityIdText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 2,
  },
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  identityEmail: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  identityMetaDivider: {
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 2,
  },
  sectionCard: {
    borderRadius: RADIUS.xl,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    ...SHADOWS.small,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  sectionIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  rowTwoCols: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  colFlex: {
    flex: 1,
  },
  fieldItem: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 48,
  },
  inputLeadingIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
    height: '100%',
  },
  bioInputBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    minHeight: 88,
  },
  bioTextInput: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    textAlignVertical: 'top',
    height: '100%',
  },
  hintText: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 4,
    marginLeft: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    flex: 1,
    minWidth: 84,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  chipBtnText: {
    fontSize: 12,
  },
  bottomSaveWrapper: {
    marginTop: 6,
    marginBottom: 16,
  },
  saveBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 14,
    ...SHADOWS.medium,
  },
  errorText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FF8000',
    marginTop: 4,
    marginLeft: 2,
  },
  saveBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
