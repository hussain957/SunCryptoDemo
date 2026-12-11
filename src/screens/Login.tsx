import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Dimensions,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ImageBackground,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  QrCode,
  ArrowRight,
  RefreshCw,
  Phone,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  getDevicePayload,
  loginStep1,
  LoginStep1Request,
  normalizeIndianPhoneInput,
  parseGatewayError,
  validateIndianPhone,
} from '../services/authApiService';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

// Procedural QR Code generator matching Moon Exchange Figma spec
function generateQrPath(seed: number): string {
  const N = 25;
  let s = seed * 7919 + 13;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const fin = (x: number, y: number) =>
    (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
  const fd = (x: number, y: number) => {
    const ox = x >= N - 8 ? x - (N - 8) : x;
    const oy = y >= N - 8 ? y - (N - 8) : y;
    if (ox === 7 || oy === 7) return false;
    const r = Math.max(Math.abs(ox - 3), Math.abs(oy - 3));
    return r === 3 || r <= 1;
  };
  let d = '';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (fin(x, y) ? fd(x, y) : rnd() > 0.52) {
        d += `M${x} ${y}h1v1h-1z`;
      }
    }
  }
  return d;
}

// Official Multicolored Google 'G' Logo
const GoogleLogo = () => (
  <Svg width="18" height="18" viewBox="0 0 48 48">
    <Path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z"
    />
    <Path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <Path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <Path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </Svg>
);

// Official White Apple Logo (from Figma / Moon Exchange)
const AppleLogo = () => (
  <Svg width="18" height="18" viewBox="0 0 24 24" fill={colors.white}>
    <Path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </Svg>
);

export default function Login({ navigation, route }: any) {
  const { login } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  const [isQrMode, setIsQrMode] = useState(false);
  const [qrSeed, setQrSeed] = useState(42);
  const [qrCountdown, setQrCountdown] = useState(60);
  const [qrExpired, setQrExpired] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, variant: ToastVariant = 'error') => {
    setToastMsg(msg);
    setToastVariant(variant);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 3500);
  };

  useEffect(() => {
    const initialMsg = route?.params?.initialMessage;
    const initialVar: ToastVariant = route?.params?.initialMessageVariant || 'success';
    if (typeof initialMsg === 'string' && initialMsg.trim().length > 0) {
      showToast(initialMsg, initialVar);
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [route?.params?.initialMessage, route?.params?.initialMessageVariant]);

  const qrPath = useMemo(() => generateQrPath(qrSeed), [qrSeed]);

  useEffect(() => {
    if (!isQrMode) return;
    if (qrCountdown <= 0) {
      setQrExpired(true);
      return;
    }
    const timer = setInterval(() => {
      setQrCountdown((prev) => {
        if (prev <= 1) {
          setQrExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isQrMode, qrCountdown]);

  const handleRefreshQr = () => {
    setQrSeed((prev) => prev + 1);
    setQrCountdown(60);
    setQrExpired(false);
  };

  const handlePhoneChange = (text: string) => {
    const normalized = normalizeIndianPhoneInput(text);
    setPhoneNumber(normalized);
    if (errors.identifier) {
      setErrors((prev) => ({ ...prev, identifier: validateIndianPhone(normalized) }));
    }
  };

  const isFilled = !validateIndianPhone(phoneNumber);

  const validateAllFields = (): boolean => {
    const identifierError = validateIndianPhone(phoneNumber);

    setErrors({
      identifier: identifierError,
    });

    if (identifierError) {
      showToast(identifierError, 'error');
      return false;
    }
    return true;
  };

  const handleContinue = async () => {
    if (loading) return;
    if (!validateAllFields()) return;

    const devicePayload = getDevicePayload();
    const payload: LoginStep1Request = {
      country_code: '91',
      phone: phoneNumber.trim(),
      device_type: devicePayload.device_type,
      device_info: devicePayload.device_info,
    };

    try {
      setLoading(true);
      const res = await loginStep1(payload);
      if (res?.data?.otp_session_id) {
        const backendMsg = res.message || 'OTP sent to your registered mobile number';
        showToast(backendMsg, 'success');
        navigation.navigate('VerifyOtp', {
          purpose: 'login',
          otpSessionId: res.data.otp_session_id,
          twoFaRequired: Boolean(res.data.two_fa_required),
          mobileMasked: res.data.mobile_masked || `+91 ${phoneNumber.trim()}`,
          phone: phoneNumber.trim(),
          resendAfter: res.data.resend_after ?? 60,
          step1Payload: payload,
          initialMessage: backendMsg,
          initialMessageVariant: 'success',
        });
      } else {
        showToast(res?.message || 'Unable to log in. Please try again.', 'error');
      }
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500 || parsed.isAuthExpired) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        const extra =
          parsed.data?.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        showToast(`${parsed.message}${extra}`, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (isQrMode) {
      setIsQrMode(false);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Welcome' }],
      });
    }
  };

  const handleSocialLogin = () => {
    login();
    navigation.navigate('MainTabs');
  };

  const handleRegister = () => {
    navigation.navigate('Register');
  };

  const handleForgotMPIN = () => {
    navigation.navigate('ForgotMpin', { initialMethod: 'phone' });
  };

  return (
    <ImageBackground source={BG_MOON_TOP_RIGHT} style={styles.container} resizeMode="cover">
      <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />
      <AuthToast message={toastMsg} variant={toastVariant} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.topNavRow}>
          <TouchableOpacity
            style={styles.navCircleBtn}
            onPress={handleBack}
            activeOpacity={0.7}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <ArrowLeft size={18} color={colors.text1} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navCircleBtn, isQrMode && styles.navCircleBtnActive]}
            onPress={() => setIsQrMode((prev) => !prev)}
            activeOpacity={0.7}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <QrCode size={18} color={isQrMode ? colors.accent : colors.text1} />
          </TouchableOpacity>
        </View>

        {isQrMode ? (
          <ScrollView
            contentContainerStyle={styles.qrScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.headerSection}>
              <Text style={styles.titleWelcome}>Scan to</Text>
              <Text style={styles.titleBack}>log in</Text>
              <Text style={styles.subtitle}>
                Scan the code from the Moon Exchange app on another device.
              </Text>
            </View>

            <View style={styles.qrCard}>
              <View style={styles.qrWhiteBox}>
                <Svg width={180} height={180} viewBox="0 0 25 25" fill="#000000">
                  <Path d={qrPath} />
                </Svg>
                {qrExpired && (
                  <View style={styles.qrExpiredOverlay}>
                    <Text style={styles.qrExpiredText}>Code expired</Text>
                    <TouchableOpacity
                      style={styles.refreshBtn}
                      onPress={handleRefreshQr}
                      activeOpacity={0.8}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <RefreshCw size={14} color={colors.white} style={{ marginRight: 6 }} />
                      <Text style={styles.refreshBtnText}>Refresh code</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              <Text style={styles.qrInstructions}>
                Open the <Text style={styles.qrBold}>Moon Exchange</Text> app, go to{' '}
                <Text style={styles.qrBold}>Scan QR</Text> and point your camera here to log in.
              </Text>

              <Text style={styles.qrTimerText}>
                {qrExpired
                  ? 'Code expired'
                  : `Code refreshes in 0:${qrCountdown < 10 ? '0' : ''}${qrCountdown}`}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.loginPhoneBtn}
              onPress={() => setIsQrMode(false)}
              activeOpacity={0.8}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Phone size={16} color={colors.text1} style={{ marginRight: 8 }} />
              <Text style={styles.loginPhoneBtnText}>Log in with phone number</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardContainer}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.headerSection}>
                <Text style={styles.titleWelcome}>Welcome</Text>
                <Text style={styles.titleBack}>back</Text>
                <Text style={styles.subtitle}>
                  Enter your phone number. We will send you a one-time code.
                </Text>
              </View>

              <View style={styles.inputSection}>
                <Text style={styles.inputLabel}>PHONE NUMBER</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'identifier' && styles.inputWrapperFocused,
                    phoneNumber.length > 0 && !errors.identifier && styles.inputWrapperFilled,
                    Boolean(errors.identifier) && styles.inputWrapperError,
                  ]}
                >
                  <Text style={styles.countryCode}>+91</Text>
                  <TextInput
                    style={styles.textInput}
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    placeholder="10-digit mobile number"
                    placeholderTextColor={colors.text3}
                    keyboardType="phone-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={10}
                    onFocus={() => setFocusedField('identifier')}
                    onBlur={() => {
                      setFocusedField(null);
                      if (phoneNumber.length > 0) {
                        setErrors((prev) => ({
                          ...prev,
                          identifier: validateIndianPhone(phoneNumber),
                        }));
                      }
                    }}
                  />
                </View>
                {!!errors.identifier && <Text style={styles.errorText}>{errors.identifier}</Text>}

                <TouchableOpacity
                  style={styles.forgotMpinBtn}
                  onPress={handleForgotMPIN}
                  activeOpacity={0.7}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.forgotMpinText}>Forgot MPIN?</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[
                  styles.continueBtn,
                  isFilled ? styles.continueBtnActive : styles.continueBtnDisabled,
                ]}
                onPress={handleContinue}
                disabled={loading}
                activeOpacity={0.85}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {loading ? (
                  <ActivityIndicator size="small" color={colors.text1} />
                ) : (
                  <>
                    <Text
                      style={[
                        styles.continueBtnText,
                        isFilled ? styles.continueTextActive : styles.continueTextDisabled,
                      ]}
                    >
                      Continue
                    </Text>
                    <ArrowRight
                      size={16}
                      color={isFilled ? colors.text1 : colors.text3}
                      style={{ marginLeft: 6 }}
                    />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <Text style={styles.dividerText}>or</Text>
              </View>

              <View style={styles.socialSection}>
                <TouchableOpacity
                  style={styles.socialBtn}
                  activeOpacity={0.75}
                  onPress={handleSocialLogin}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.socialIconBox}>
                    <GoogleLogo />
                  </View>
                  <Text style={styles.socialBtnText}>Continue with Google</Text>
                  <ArrowRight size={16} color={colors.text3} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.socialBtn}
                  activeOpacity={0.75}
                  onPress={handleSocialLogin}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.socialIconBox}>
                    <AppleLogo />
                  </View>
                  <Text style={styles.socialBtnText}>Continue with Apple</Text>
                  <ArrowRight size={16} color={colors.text3} />
                </TouchableOpacity>
              </View>

              <View style={styles.bottomPromptRow}>
                <Text style={styles.promptNormal}>Don't have an account? </Text>
                <TouchableOpacity onPress={handleRegister} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.promptRegister}>Register</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  safeArea: {
    flex: 1,
  },
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    zIndex: 10,
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCircleBtnActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 84,
    paddingBottom: 24,
  },
  headerSection: {
    marginBottom: 24,
    alignItems: 'center',
  },
  titleWelcome: {
    color: colors.text1,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
    textAlign: 'center',
  },
  titleBack: {
    color: colors.accent,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.text2,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 10,
    textAlign: 'center',
    maxWidth: width * 0.9,
  },
  inputSection: {
    marginBottom: 16,
  },
  inputLabel: {
    color: colors.text3,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.lg,
    height: 52,
    paddingHorizontal: 16,
  },
  inputWrapperFocused: {
    borderColor: colors.accent,
  },
  inputWrapperFilled: {
    borderColor: colors.accent,
  },
  inputWrapperError: {
    borderColor: colors.neg,
  },
  countryCode: {
    color: colors.text2,
    fontSize: 15,
    fontWeight: '600',
    marginRight: 12,
  },
  errorText: {
    color: colors.neg,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 4,
    lineHeight: 15,
  },
  textInput: {
    flex: 1,
    color: colors.text1,
    fontSize: 15,
    fontWeight: '500',
    height: 52,
    padding: 0,
  },
  forgotMpinBtn: {
    alignSelf: 'flex-end',
    marginTop: 10,
    paddingVertical: 2,
  },
  forgotMpinText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  continueBtn: {
    height: 52,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  continueBtnDisabled: {
    backgroundColor: colors.bg2,
  },
  continueBtnActive: {
    backgroundColor: colors.accent,
  },
  continueBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  continueTextDisabled: {
    color: colors.text3,
  },
  continueTextActive: {
    color: colors.text1,
  },
  dividerRow: {
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerText: {
    color: colors.text3,
    fontSize: 12,
    fontWeight: '500',
  },
  socialSection: {
    gap: 12,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    height: 52,
    paddingHorizontal: 16,
  },
  socialIconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  socialBtnText: {
    flex: 1,
    color: colors.text1,
    fontSize: 14,
    fontWeight: '600',
  },
  bottomPromptRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
    paddingBottom: 12,
  },
  promptNormal: {
    color: colors.text2,
    fontSize: 13,
    fontWeight: '400',
  },
  promptRegister: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  qrScrollContent: {
    paddingHorizontal: 22,
    paddingTop: 95,
    paddingBottom: 32,
  },
  qrCard: {
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
  },
  qrWhiteBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  qrExpiredOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  qrExpiredText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  refreshBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  qrInstructions: {
    color: colors.text2,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 20,
    paddingHorizontal: 6,
  },
  qrBold: {
    color: colors.text1,
    fontWeight: '700',
  },
  qrTimerText: {
    color: colors.text3,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 14,
  },
  loginPhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.lg,
    height: 50,
  },
  loginPhoneBtnText: {
    color: colors.text1,
    fontSize: 14,
    fontWeight: '600',
  },
});
