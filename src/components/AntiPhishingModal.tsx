import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  X,
  ArrowLeft,
  ShieldCheck,
  Mail,
  Phone,
  Check,
  ArrowRight,
  KeyRound,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import {
  AUTH_STORAGE_KEYS,
  getDevicePayload,
  getProfileUser,
  parseGatewayError,
  sendOtp,
  setAntiPhishingStep1,
  setAntiPhishingStep2,
  validateAntiPhishingCode,
  validateAuthenticatorCode,
  validateOtpCode,
} from '../services/authApiService';

interface AntiPhishingModalProps {
  visible: boolean;
  currentCode?: string | null;
  twoFaEnabled?: boolean;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: { antiPhishingCode: string; message: string }) => void;
}

export default function AntiPhishingModal({
  visible,
  currentCode,
  twoFaEnabled,
  navigation,
  onClose,
  onSuccess,
}: AntiPhishingModalProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, profileData, updateProfileFromApi, logout } = useAuth();

  const [step, setStep] = useState<'step1' | 'step2'>('step1');
  const [codeInput, setCodeInput] = useState('');
  const [savedStep1Code, setSavedStep1Code] = useState('');

  const [otpSessionId, setOtpSessionId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [mobileMasked, setMobileMasked] = useState('');
  const [twoFaRequired, setTwoFaRequired] = useState<boolean>(
    Boolean(twoFaEnabled ?? profileData?.two_fa_enabled),
  );

  const [emailOtp, setEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [authenticatorCode, setAuthenticatorCode] = useState('');

  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [banner, setBanner] = useState<{ text: string; variant: 'error' | 'success' } | null>(
    null,
  );
  const [modalToast, setModalToast] = useState<{ text: string; variant: ToastVariant } | null>(
    null,
  );

  useEffect(() => {
    if (!banner?.text) return;
    setModalToast(banner);
    const id = setTimeout(() => setModalToast(null), 2800);
    return () => clearTimeout(id);
  }, [banner]);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    setStep('step1');
    setCodeInput('');
    setSavedStep1Code('');
    setOtpSessionId('');
    setEmailMasked('');
    setMobileMasked('');
    setTwoFaRequired(Boolean(twoFaEnabled ?? profileData?.two_fa_enabled));
    setEmailOtp('');
    setMobileOtp('');
    setAuthenticatorCode('');
    setTimer(0);
    setLoading(false);
    setResending(false);
    setErrors({});
    setBanner(null);
    setModalToast(null);
  }, [visible, twoFaEnabled, profileData?.two_fa_enabled]);

  useEffect(() => {
    if (!visible || step !== 'step2' || timer <= 0) return;
    const id = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [visible, step, timer]);

  const handleAuthExpired = async (msg: string) => {
    await logout();
    onClose();
    navigation?.reset?.({
      index: 1,
      routes: [
        { name: 'Welcome' },
        {
          name: 'Login',
          params: {
            initialMessage: msg || 'Session expired, please login again',
            initialMessageVariant: 'error',
          },
        },
      ],
    });
  };

  const trimmedCode = codeInput.trim();
  const isLengthValid = trimmedCode.length >= 4 && trimmedCode.length <= 20;
  const isAlphaNumOnly = trimmedCode.length > 0 && /^[A-Za-z0-9]+$/.test(trimmedCode);

  const handleStep1Submit = async () => {
    if (loading) return;
    const codeErr = validateAntiPhishingCode(codeInput);
    setErrors({ antiPhishingCode: codeErr });
    setBanner(null);

    if (codeErr) {
      setBanner({ text: codeErr, variant: 'error' });
      return;
    }

    try {
      setLoading(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await setAntiPhishingStep1(
        {
          anti_phishing_code: trimmedCode,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      if (res?.data?.otp_session_id) {
        setSavedStep1Code(trimmedCode);
        setOtpSessionId(res.data.otp_session_id);
        setEmailMasked(res.data.email_masked || profileData?.email || 'registered email');
        setMobileMasked(res.data.mobile_masked || profileData?.mobile || 'registered mobile');
        if (typeof res.data.two_fa_required === 'boolean') {
          setTwoFaRequired(res.data.two_fa_required);
        }
        setTimer(res.data.resend_after ?? 60);
        setEmailOtp('');
        setMobileOtp('');
        setAuthenticatorCode('');
        setErrors({});
        setBanner({
          text: res.message || 'OTP sent to your registered email and mobile number',
          variant: 'success',
        });
        setStep('step2');
      } else {
        setBanner({
          text: res?.message || 'Unable to send OTPs. Please try again.',
          variant: 'error',
        });
      }
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);

      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
        return;
      }

      if (parsed.httpStatus === 423) {
        setBanner({ text: parsed.message, variant: 'error' });
        setTimeout(() => {
          handleAuthExpired(parsed.message);
        }, 1200);
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            if (parsed.httpStatus === 400) {
              setErrors((p) => ({ ...p, antiPhishingCode: msg }));
            }
            setBanner({ text: msg, variant: 'error' });
          },
        });
      } else {
        setBanner({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleStep2Submit = async () => {
    if (loading) return;

    const eErr = validateOtpCode(emailOtp, 'email');
    const mErr = validateOtpCode(mobileOtp, 'mobile');
    const aErr = twoFaRequired ? validateAuthenticatorCode(authenticatorCode) : null;

    setErrors({ emailOtp: eErr, mobileOtp: mErr, authenticatorCode: aErr });
    setBanner(null);

    const firstErr = eErr || mErr || aErr;
    if (firstErr) {
      setBanner({ text: firstErr, variant: 'error' });
      return;
    }

    if (!otpSessionId || !savedStep1Code) {
      setStep('step1');
      setBanner({ text: 'Session expired. Please start again.', variant: 'error' });
      return;
    }

    try {
      setLoading(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await setAntiPhishingStep2(
        {
          anti_phishing_code: savedStep1Code,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
          otp_session_id: otpSessionId,
          email_otp: emailOtp.trim(),
          mobile_otp: mobileOtp.trim(),
          ...(twoFaRequired && authenticatorCode.trim()
            ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
            : {}),
        },
        activeToken,
      );

      if (!mountedRef.current) return;

      const maskedSavedCode = res?.data?.anti_phishing_code || savedStep1Code;
      const successMsg = res?.message || 'Anti-phishing code saved successfully';

      try {
        const profileRes = await getProfileUser(activeToken);
        if (profileRes?.data) {
          await updateProfileFromApi(profileRes.data);
        } else if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            anti_phishing_code: maskedSavedCode,
          });
        }
      } catch {
        if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            anti_phishing_code: maskedSavedCode,
          });
        }
      }

      if (!mountedRef.current) return;
      onClose();
      onSuccess?.({
        antiPhishingCode: maskedSavedCode,
        message: successMsg,
      });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);

      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
        return;
      }

      if (parsed.isOtpSessionExpired) {
        setStep('step1');
        setBanner({
          text: parsed.message || 'Session expired. Please start again.',
          variant: 'error',
        });
        return;
      }

      if (
        parsed.message === 'Authenticator code is required' ||
        parsed.message.toLowerCase().includes('authenticator')
      ) {
        setTwoFaRequired(true);
        const extra =
          parsed.data?.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        const msg = `${parsed.message}${extra}`;
        setErrors((prev) => ({ ...prev, authenticatorCode: msg }));
        setBanner({ text: msg, variant: 'error' });
        return;
      }

      if (parsed.httpStatus === 401 && parsed.data) {
        if (parsed.data.email_otp_valid === false) {
          setErrors((prev) => ({ ...prev, emailOtp: 'Incorrect email OTP' }));
        }
        if (parsed.data.mobile_otp_valid === false) {
          setErrors((prev) => ({ ...prev, mobileOtp: 'Incorrect mobile OTP' }));
        }
        const extra =
          parsed.data.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        setBanner({ text: `${parsed.message}${extra}`, variant: 'error' });
        return;
      }

      if (parsed.httpStatus === 423) {
        setBanner({ text: parsed.message, variant: 'error' });
        setTimeout(() => {
          handleAuthExpired(parsed.message);
        }, 1200);
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => setBanner({ text: msg, variant: 'error' }),
        });
      } else {
        setBanner({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleResendOtps = async () => {
    if (timer > 0 || resending || !otpSessionId) return;
    try {
      setResending(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await sendOtp(
        {
          otp_session_id: otpSessionId,
          purpose: 'anti_phishing',
          channel: 'both',
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      setTimer(res?.data?.resend_after ?? 60);
      setBanner({
        text: res?.message || 'OTP resent to your registered email and mobile number',
        variant: 'success',
      });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);
      if (parsed.httpStatus === 429 && typeof parsed.data?.retry_after === 'number') {
        setTimer(parsed.data.retry_after);
      }
      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
        return;
      }
      if (parsed.isOtpSessionExpired) {
        setStep('step1');
        setBanner({
          text: parsed.message || 'Session expired. Please start again.',
          variant: 'error',
        });
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => setBanner({ text: msg, variant: 'error' }),
        });
      } else {
        setBanner({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setResending(false);
    }
  };

  const pageBg = isDark ? '#0D0E10' : '#FFFFFF';
  const cardBg = isDark ? '#16171B' : '#F8F9FA';
  const inputBg = isDark ? '#16171B' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const successCol = isDark ? '#00BD84' : '#00875F';

  const activeCurrentCode = currentCode ?? profileData?.anti_phishing_code;

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (step === 'step2' && !loading) {
          setStep('step1');
          setBanner(null);
        } else if (!loading) {
          onClose();
        }
      }}
    >
      <AuthToast message={modalToast?.text ?? null} variant={modalToast?.variant ?? 'error'} />
      <SafeAreaView
        style={[styles.fullRoot, { backgroundColor: pageBg }]}
        edges={['top', 'left', 'right', 'bottom']}
      >
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          {...({ backgroundColor: pageBg } as any)}
        />

        {/* Header */}
        <View style={[styles.headerRow, { borderBottomColor: borderCol }]}>
          <TouchableOpacity
            style={[styles.navIconBtn, { backgroundColor: isDark ? '#16171B' : '#F3F4F6' }]}
            onPress={() => {
              if (step === 'step2' && !loading) {
                setStep('step1');
                setBanner(null);
              } else if (!loading) {
                onClose();
              }
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <ArrowLeft size={19} color={text1} />
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: text1 }]}>
            {step === 'step2'
              ? 'Verify OTPs'
              : activeCurrentCode
                ? 'Update anti-phishing code'
                : 'Set anti-phishing code'}
          </Text>

          <TouchableOpacity
            style={[styles.navIconBtn, { backgroundColor: isDark ? '#16171B' : '#F3F4F6' }]}
            onPress={() => {
              if (!loading) onClose();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <X size={18} color={text2} />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            nestedScrollEnabled
            showsVerticalScrollIndicator
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingBottom:
                  Math.max(28, insets.bottom + 20) +
                  (Platform.OS === 'android' ? keyboardHeight : 0),
              },
            ]}
          >
            {step === 'step1' ? (
              <View>
                <Text style={[styles.desc, { color: text2 }]}>
                  An anti-phishing code appears in every real email sent by Moon Exchange so you can instantly verify email authenticity and avoid phishing scams.
                </Text>

                {!!activeCurrentCode && (
                  <View
                    style={[
                      styles.currentCodeBox,
                      { backgroundColor: cardBg, borderColor: borderCol },
                    ]}
                  >
                    <Text style={[styles.currentCodeLabel, { color: text3 }]}>
                      CURRENT CODE
                    </Text>
                    <Text style={[styles.currentCodeValue, { color: successCol }]}>
                      {activeCurrentCode}
                    </Text>
                  </View>
                )}

                {/* Email Preview Card */}
                <View
                  style={[
                    styles.previewBox,
                    { backgroundColor: cardBg, borderColor: borderCol },
                  ]}
                >
                  <Text style={[styles.previewHeader, { color: text3 }]}>
                    EMAIL AUTHENTICITY PREVIEW
                  </Text>
                  <View style={styles.previewEmailRow}>
                    <Mail size={15} color="#3E63DD" style={{ marginRight: 8 }} />
                    <Text style={[styles.previewEmailTitle, { color: text1 }]}>
                      Moon Exchange Security Notice
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.previewTag,
                      {
                        backgroundColor: 'rgba(62, 99, 221, 0.12)',
                        borderColor: 'rgba(62, 99, 221, 0.30)',
                      },
                    ]}
                  >
                    <Text style={[styles.previewTagLabel, { color: text2 }]}>
                      Anti-Phishing Code:{' '}
                    </Text>
                    <Text style={[styles.previewTagValue, { color: text1 }]}>
                      {trimmedCode || 'MoonSafe42'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.label, { color: text3 }]}>
                  NEW ANTI-PHISHING CODE
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.antiPhishingCode ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <KeyRound size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={codeInput}
                    onChangeText={(text) => {
                      const cleaned = text.replace(/\s+/g, '');
                      setCodeInput(cleaned);
                      if (errors.antiPhishingCode) {
                        setErrors((p) => ({
                          ...p,
                          antiPhishingCode: validateAntiPhishingCode(cleaned),
                        }));
                      }
                    }}
                    placeholder="e.g. MoonSafe42 (4–20 letters/digits)"
                    placeholderTextColor={text3}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={20}
                  />
                </View>
                {!!errors.antiPhishingCode && (
                  <Text style={[styles.errText, { color: dangerCol }]}>
                    {errors.antiPhishingCode}
                  </Text>
                )}

                <View style={styles.rulesRow}>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isLengthValid ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[styles.ruleText, { color: isLengthValid ? successCol : text3 }]}
                    >
                      4–20 characters
                    </Text>
                  </View>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isAlphaNumOnly ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[styles.ruleText, { color: isAlphaNumOnly ? successCol : text3 }]}
                    >
                      Letters &amp; digits only (A–Z, a–z, 0–9)
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.primaryFullBtn}
                  activeOpacity={0.85}
                  disabled={loading}
                  onPress={handleStep1Submit}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>Continue &amp; Send OTPs</Text>
                      <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={[styles.desc, { color: text2 }]}>
                  Enter the 6-digit OTPs sent to your registered email and mobile number to save your anti-phishing code.
                </Text>

                <Text style={[styles.label, { color: text3 }]}>
                  EMAIL OTP ({emailMasked})
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.emailOtp ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Mail size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={emailOtp}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setEmailOtp(d);
                      if (errors.emailOtp) {
                        setErrors((p) => ({ ...p, emailOtp: validateOtpCode(d, 'email') }));
                      }
                    }}
                    placeholder="6-digit email OTP"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={6}
                  />
                </View>
                {!!errors.emailOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.emailOtp}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  MOBILE OTP ({mobileMasked})
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.mobileOtp ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Phone size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={mobileOtp}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setMobileOtp(d);
                      if (errors.mobileOtp) {
                        setErrors((p) => ({ ...p, mobileOtp: validateOtpCode(d, 'mobile') }));
                      }
                    }}
                    placeholder="6-digit SMS OTP"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={6}
                  />
                </View>
                {!!errors.mobileOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.mobileOtp}</Text>
                )}

                {twoFaRequired && (
                  <View style={{ marginTop: 14 }}>
                    <Text style={[styles.label, { color: text3 }]}>
                      AUTHENTICATOR OR BACKUP CODE (2FA)
                    </Text>
                    <View
                      style={[
                        styles.inputRow,
                        {
                          backgroundColor: inputBg,
                          borderColor: errors.authenticatorCode ? dangerCol : borderCol,
                        },
                      ]}
                    >
                      <ShieldCheck size={16} color={text3} style={{ marginRight: 10 }} />
                      <TextInput
                        style={[styles.otpInput, { color: text1 }]}
                        value={authenticatorCode}
                        onChangeText={(text) => {
                          setAuthenticatorCode(text.toUpperCase());
                          if (errors.authenticatorCode) {
                            setErrors((p) => ({ ...p, authenticatorCode: null }));
                          }
                        }}
                        placeholder="123456 or XXXX-XXXX"
                        placeholderTextColor={text3}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                        maxLength={9}
                      />
                    </View>
                    {!!errors.authenticatorCode && (
                      <Text style={[styles.errText, { color: dangerCol }]}>
                        {errors.authenticatorCode}
                      </Text>
                    )}
                  </View>
                )}

                <View style={styles.resendRow}>
                  {timer > 0 ? (
                    <Text style={{ color: text3, fontSize: 12 }}>
                      Resend OTPs in 0:{timer < 10 ? `0${timer}` : timer}
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleResendOtps} disabled={resending} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={{ color: '#3E63DD', fontSize: 12, fontWeight: '700' }}>
                        {resending ? 'Sending...' : 'Resend OTPs'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.primaryFullBtn}
                  activeOpacity={0.85}
                  disabled={loading}
                  onPress={handleStep2Submit}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify &amp; Save Code</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
  },
  headerRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 18,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  currentCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  currentCodeLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  currentCodeValue: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 18,
  },
  previewHeader: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  previewEmailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  previewEmailTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  previewTag: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexWrap: 'wrap',
  },
  previewTagLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  previewTagValue: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  otpInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: 1.5,
    padding: 0,
  },
  errText: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 2,
  },
  rulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  resendRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  primaryFullBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#3E63DD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});

