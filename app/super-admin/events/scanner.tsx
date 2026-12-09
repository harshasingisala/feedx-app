import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ActivityIndicator, 
  Dimensions, 
  Platform, 
  TextInput,
  KeyboardAvoidingView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { BlurView } from 'expo-blur';
import { verifyEventRegistrationQR } from '@/services/supabaseService';
import { useUser } from '@/context/UserContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY } from '@/constants/theme';
import { safeBack } from '@/utils/navigation';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';
import { useResponsive } from '@/constants/responsive';

// Class Error Boundary to catch any Camera initialization / native rendering crashes gracefully
class CameraErrorBoundary extends React.Component<{ children: React.ReactNode; fallback: React.ReactNode }, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.warn('[CameraScanner] Camera crashed gracefully caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function QRScannerScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams();
  const { user, booting } = useUser();
  const { colors } = useTheme();
  const { safeTop, horizontalPadding, width: windowWidth } = useResponsive();
  const scannerBoxSize = Math.min(Math.round(windowWidth * 0.68), 320);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [mode, setMode] = useState<'camera' | 'manual'>(Platform.OS === 'web' ? 'manual' : 'camera');
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState(false);

  const hasScannerAccess = Boolean(user?.id && user?.is_active !== false && isAdminRole(user));

  useEffect(() => {
    if (booting) return;
    if (!hasScannerAccess) {
      router.replace(!user ? '/login' : '/(tabs)');
    }
  }, [booting, hasScannerAccess, user, router]);

  useEffect(() => {
    if (hasScannerAccess && Platform.OS !== 'web' && !permission?.granted && mode === 'camera') {
      requestPermission();
    }
  }, [hasScannerAccess, permission, mode]);

  if (booting || !hasScannerAccess) {
    return null;
  }

  const processQrVerification = async (token: string) => {
    setScanned(true);
    setLoading(true);
    try {
      if (!token || token.trim().length === 0) {
        throw new Error('Please enter or scan a valid QR ticket code.');
      }

      const cleanToken = token.trim();
      const response: any = await verifyEventRegistrationQR(cleanToken, user, eventId as string);
      
      const studentName = response?.student?.full_name || response?.studentName || response?.registration?.students?.full_name || 'Student';
      const rollNum = response?.student?.roll_number || response?.rollNumber || response?.registration?.students?.roll_number || 'N/A';
      const eventTitle = response?.event?.title || response?.eventTitle || response?.registration?.events?.title || 'Event';
      const msg = response?.message || `Verified successfully!\n\nStudent: ${studentName}\nRoll: ${rollNum}\nEvent: ${eventTitle}`;

      setResult({
        success: response?.status !== 'ALREADY_CHECKED_IN',
        message: msg
      });
    } catch (err: any) {
      setResult({ success: false, message: err.message || 'Verification failed. Please check the ticket QR code.' });
    } finally {
      setLoading(false);
    }
  };

  const handleBarCodeScanned = ({ type, data }: any) => {
    if (scanned || loading) return;
    processQrVerification(data);
  };

  const handleManualSubmit = () => {
    if (!manualCode.trim()) return;
    processQrVerification(manualCode);
  };

  const renderManualView = () => (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={styles.manualContainer}
    >
      <View style={[styles.manualCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconCircle, { backgroundColor: colors.blueTint }]}>
          <Feather name="shield" size={38} color={colors.primary} />
        </View>
        <Text style={[styles.manualTitle, { color: colors.textPrimary }]}>Manual Ticket Check-in</Text>
        <Text style={[styles.manualDesc, { color: colors.textSecondary }]}>Enter the student&apos;s QR Token, FEEDX ID, or Registration Number manually below:</Text>
        
        <TextInput
          style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.textPrimary }]}
          placeholder="e.g. REG-10293 or QR Token..."
          placeholderTextColor={colors.inputPlaceholder}
          value={manualCode}
          onChangeText={setManualCode}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TouchableOpacity 
          style={[styles.actionBtn, { backgroundColor: colors.primary, opacity: loading || !manualCode.trim() ? 0.6 : 1 }]} 
          onPress={handleManualSubmit}
          disabled={loading || !manualCode.trim()}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.actionBtnText}>Verify Ticket Now</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header Navigation */}
      <View style={[styles.header, { paddingTop: safeTop, paddingHorizontal: horizontalPadding, backgroundColor: colors.glassBg }]}>
        <TouchableOpacity
          onPress={() => safeBack(isSuperAdminRole(user) ? '/super-admin/events' : '/(tabs)/admin/events')}
          style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}
        >
          <Feather name="x" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Scan Ticket QR</Text>
        <TouchableOpacity 
          onPress={() => setMode(mode === 'camera' ? 'manual' : 'camera')} 
          style={[styles.modeToggleBtn, { backgroundColor: colors.blueTint, borderColor: colors.primary }]}
        >
          <Feather name={mode === 'camera' ? 'edit-3' : 'camera'} size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Main Body: Camera or Manual */}
      {mode === 'manual' || cameraError || Platform.OS === 'web' ? (
        renderManualView()
      ) : (
        <CameraErrorBoundary fallback={renderManualView()}>
          {!permission?.granted ? (
            <View style={styles.permissionContainer}>
              <Feather name="camera-off" size={48} color={colors.textMuted} style={{ marginBottom: 16 }} />
              <Text style={[styles.text, { color: colors.textSecondary }]}>Camera access is required to scan tickets.</Text>
              <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary }]} onPress={requestPermission}>
                <Text style={styles.btnText}>Grant Camera Permission</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.btn, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, marginTop: 12 }]} 
                onPress={() => setMode('manual')}
              >
                <Text style={[styles.btnText, { color: colors.textPrimary }]}>Use Manual Code Input</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={StyleSheet.absoluteFill}>
              <CameraView 
                style={StyleSheet.absoluteFill} 
                facing="back"
                onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr'],
                }}
              />
              
              {/* Scanner Frame Box */}
              <View style={styles.scannerBody}>
                {!scanned && (
                  <View style={[styles.scannerFrame, { width: scannerBoxSize, height: scannerBoxSize }]}>
                    <View style={styles.frameCornerTopLeft} />
                    <View style={styles.frameCornerTopRight} />
                    <View style={styles.frameCornerBottomLeft} />
                    <View style={styles.frameCornerBottomRight} />
                    <View style={styles.scannerLine} />
                  </View>
                )}
              </View>
            </View>
          )}
        </CameraErrorBoundary>
      )}

      {/* Result Modal / Blur Overlay */}
      {scanned && (
        <BlurView intensity={90} tint="dark" style={styles.resultContainer}>
          {loading ? (
            <View style={styles.resultBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.resultText}>Verifying ticket in database...</Text>
            </View>
          ) : (
            <View style={[styles.resultBox, { borderColor: result?.success ? colors.primary : colors.danger }]}>
              <Feather 
                name={result?.success ? 'check-circle' : 'x-circle'} 
                size={64} 
                color={result?.success ? colors.primary : colors.danger} 
                style={{ marginBottom: 16 }}
              />
              <Text style={styles.resultTitle}>
                {result?.success ? 'Access Granted' : 'Verification Failed'}
              </Text>
              <Text style={styles.resultMessage}>{result?.message}</Text>
              
              <TouchableOpacity 
                style={[styles.nextBtn, { backgroundColor: result?.success ? colors.primary : colors.danger }]} 
                onPress={() => {
                  setResult(null);
                  setScanned(false);
                  setManualCode('');
                }}
              >
                <Text style={styles.nextBtnText}>Scan / Verify Next Ticket</Text>
              </TouchableOpacity>
            </View>
          )}
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  text: { textAlign: 'center', marginBottom: 20, fontSize: 15, fontFamily: FONT_FAMILY.body, paddingHorizontal: 20 },
  btn: { paddingHorizontal: 24, paddingVertical: 14, borderRadius: 25, alignItems: 'center' },
  btnText: { color: '#FFF', textAlign: 'center', fontFamily: FONT_FAMILY.bodyBold, fontSize: 15 },
  
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingBottom: 16,
    zIndex: 30,
  },
  backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontFamily: FONT_FAMILY.heading },
  modeToggleBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },

  manualContainer: { flex: 1, justifyContent: 'center', padding: 20 },
  manualCard: { borderRadius: 22, padding: 26, alignItems: 'center', borderWidth: 1 },
  iconCircle: { width: 70, height: 70, borderRadius: 35, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  manualTitle: { fontSize: 20, fontFamily: FONT_FAMILY.heading, marginBottom: 8 },
  manualDesc: { fontSize: 14, fontFamily: FONT_FAMILY.body, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  input: { width: '100%', borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, fontFamily: FONT_FAMILY.body, marginBottom: 20 },
  actionBtn: { width: '100%', paddingVertical: 15, borderRadius: 25, alignItems: 'center' },
  actionBtnText: { color: '#FFF', fontFamily: FONT_FAMILY.bodyBold, fontSize: 16 },

  scannerBody: { flex: 1, justifyContent: 'center', alignItems: 'center', zIndex: 5 },
  scannerFrame: { width: 260, height: 260, position: 'relative' },
  frameCornerTopLeft: { position: 'absolute', top: 0, left: 0, width: 35, height: 35, borderColor: '#0055FF', borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 16 },
  frameCornerTopRight: { position: 'absolute', top: 0, right: 0, width: 35, height: 35, borderColor: '#0055FF', borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 16 },
  frameCornerBottomLeft: { position: 'absolute', bottom: 0, left: 0, width: 35, height: 35, borderColor: '#0055FF', borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 16 },
  frameCornerBottomRight: { position: 'absolute', bottom: 0, right: 0, width: 35, height: 35, borderColor: '#0055FF', borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 16 },
  scannerLine: { width: '90%', height: 2, backgroundColor: '#0055FF', position: 'absolute', top: '50%', alignSelf: 'center' },

  resultContainer: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', padding: 20, zIndex: 50 },
  resultBox: { width: '100%', backgroundColor: 'rgba(23, 23, 23, 0.94)', padding: 28, borderRadius: 24, alignItems: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)' },
  resultTitle: { fontSize: 22, fontFamily: FONT_FAMILY.heading, color: '#FFF', marginBottom: 8 },
  resultMessage: { fontSize: 14, fontFamily: FONT_FAMILY.body, color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  resultText: { color: '#FFF', marginTop: 16, fontSize: 16, fontFamily: FONT_FAMILY.bodySemiBold },
  
  nextBtn: { width: '100%', padding: 16, borderRadius: 25, alignItems: 'center' },
  nextBtnText: { color: '#FFF', fontSize: 15, fontFamily: FONT_FAMILY.bodyBold }
});
