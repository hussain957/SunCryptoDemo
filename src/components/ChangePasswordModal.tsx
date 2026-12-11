import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Lock,
  Eye,
  EyeOff,
  Check,
  Mail,
  Phone,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import SecurityWithdrawalWarning from './SecurityWithdrawalWarning';
import {
  AUTH_STORAGE_KEYS,
  changeMpinStep1,
  ChangeMpinStep1Request,
  changeMpinStep2,
  getDevicePayload,
  isWeak4DigitMpin,
  parseGatewayError,
  sendOtp,
  validateAuthenticatorCode,
  validateConfirmNewMpin,
  validateCurrentMpin,
  validateNewMpin,
  validateOtpCode,
} from '../services/authApiService';

interface ChangePasswordModalProps {
  visible: boolean;
  twoFaEnabled?: boolean;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: { message: string; withdrawLockedUntil?: string | null }) => void;
}

export default function ChangePasswordModal({
  visible,
  twoFaEnabled,
  navigation,
  onClose,
  onSuccess,
}: ChangePasswordModalProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, profileData, updateAuthToken, logout } = useAuth();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [step, setStep] = useState<'step1' | 'step2'>('step1');
  const [oldMpin, setOldMpin] = useState('');
  const [newMpin, setNewMpin] = useState('');
  const [confirmNewMpin, setConfirmNewMpin] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [step1Payload, setStep1Payload] = useState<ChangeMpinStep1Request | null>(null);
  const [otpSessionId, setOtpSessionId] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [authenticatorCode, setAuthenticatorCode] = useState('');
  const [twoFaRequired, setTwoFaRequired] = useState<boolean>(
    Boolean(twoFaEnabled ?? profileData?.two_fa_enabled),
  );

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
    const id = setTimeout(() => setModalToast(null), 3800);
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
    setOldMpin('');
    setNewMpin('');
    setConfirmNewMpin('');
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
    setStep1Payload(null);
    setOtpSessionId('');
    setEmailOtp('');
    setMobileOtp('');
    setAuthenticatorCode('');
    setTwoFaRequired(Boolean(twoFaEnabled ?? profileData?.two_fa_enabled));
    setTimer(0);
    setLoading(false);
    setResending(false);
    setErrors({});
    setBanner(null);
  }, [visible, profileData?.two_fa_enabled]);

  useEffect(() => {
    if (!visible || step !== 'step2' || timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, step, timer]);

  const handleAuthExpired = useCallback(
    async (msg?: string) => {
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
    },
    [logout, onClose, navigation],
  );

  const hasFourDigits = /^\d{4}$/.test(newMpin);
  const isNotSimple = hasFourDigits && !isWeak4DigitMpin(newMpin);
  const isMatch =
    confirmNewMpin.trim().length === 4 &&
    newMpin.trim().length === 4 &&
    confirmNewMpin.trim() === newMpin.trim();

  const handleStep1Submit = async () => {
    if (loading) return;

    const oldErr = validateCurrentMpin(oldMpin);
    let newErr = validateNewMpin(newMpin);
    if (!newErr && !oldErr && newMpin.trim() === oldMpin.trim()) {
      newErr = 'New MPIN must be different from the old MPIN';
    }
    const confirmErr = validateConfirmNewMpin(newMpin, confirmNewMpin);

    setErrors({
      oldMpin: oldErr,
      newMpin: newErr,
      confirmNewMpin: confirmErr,
    });
    setBanner(null);

    const firstErr = oldErr || newErr || confirmErr;
    if (firstErr) {
      setBanner({ text: firstErr, variant: 'error' });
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
      const payload: ChangeMpinStep1Request = {
        old_mpin: oldMpin.trim(),
        new_mpin: newMpin.trim(),
        confirm_new_mpin: confirmNewMpin.trim(),
        device_type: devicePayload.device_type,
        device_info: devicePayload.device_info,
      };

      const res = await changeMpinStep1(payload, activeToken);
      if (!mountedRef.current) return;

      if (res?.data?.otp_session_id) {
        setStep1Payload(payload);
        setOtpSessionId(res.data.otp_session_id);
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

      if (parsed.httpStatus === 401) {
        const extra =
          parsed.data?.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        const msg = `${parsed.message}${extra}`;
        setErrors((prev) => ({ ...prev, oldMpin: msg }));
        setBanner({ text: msg, variant: 'error' });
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
          showToast: (msg) => setBanner({ text: msg, variant: 'error' }),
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

    setErrors({
      emailOtp: eErr,
      mobileOtp: mErr,
      authenticatorCode: aErr,
    });
    setBanner(null);

    const firstErr = eErr || mErr || aErr;
    if (firstErr) {
      setBanner({ text: firstErr, variant: 'error' });
      return;
    }

    if (!otpSessionId || !step1Payload) {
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
      const res = await changeMpinStep2(
        {
          ...step1Payload,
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

      const freshToken = res?.data?.token;
      const lockedUntil = res?.data?.withdraw_locked_until || null;
      const successMsg =
        res?.message || 'MPIN changed successfully. Other devices logged out.';

      if (freshToken) {
        await updateAuthToken(freshToken, lockedUntil);
      }

      if (!mountedRef.current) return;
      onClose();
      onSuccess?.({
        message: successMsg,
        withdrawLockedUntil: lockedUntil,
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
      let res;
      try {
        res = await sendOtp(
          {
            otp_session_id: otpSessionId,
            purpose: 'change_mpin',
            channel: 'both',
            device_type: devicePayload.device_type,
            device_info: devicePayload.device_info,
          },
          activeToken,
        );
      } catch (firstErr: any) {
        const firstParsed = parseGatewayError(firstErr);
        if (
          firstParsed.httpStatus === 400 &&
          firstParsed.message.toLowerCase().includes('purpose')
        ) {
          res = await sendOtp(
            {
              otp_session_id: otpSessionId,
              purpose: 'change_password',
              channel: 'both',
              device_type: devicePayload.device_type,
              device_info: devicePayload.device_info,
            },
            activeToken,
          );
        } else {
          throw firstErr;
        }
      }
      if (!mountedRef.current) return;
      setTimer(res?.data?.resend_after ?? 60);
      const okMsg = res?.message || 'OTP resent to your email and mobile number';
      setBanner({ text: okMsg, variant: 'success' });
      setModalToast({ text: okMsg, variant: 'success' });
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
        const msg = parsed.message || 'Session expired. Please start again.';
        setBanner({ text: msg, variant: 'error' });
        setModalToast({ text: msg, variant: 'error' });
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            setBanner({ text: msg, variant: 'error' });
            setModalToast({ text: msg, variant: 'error' });
          },
        });
      } else {
        setBanner({ text: parsed.message, variant: 'error' });
        setModalToast({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setResending(false);
    }
  };

  const pageBg = isDark ? '#0D0E10' : '#FFFFFF';
  const inputBg = isDark ? '#16171B' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const successCol = isDark ? '#00BD84' : '#00875F';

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
            {step === 'step2' ? 'Verify OTPs' : 'Change MPIN'}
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
            ref={scrollViewRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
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
                <SecurityWithdrawalWarning message="Changing your MPIN will temporarily disable withdrawals for 24 hours and log out all other devices." />

                <Text style={[styles.desc, { color: text2 }]}>
                  Enter your current 4-digit MPIN and choose a new 4-digit MPIN.
                </Text>

                <Text style={[styles.label, { color: text3 }]}>CURRENT MPIN</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.oldMpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={oldMpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setOldMpin(digits);
                      if (errors.oldMpin) {
                        setErrors((p) => ({ ...p, oldMpin: validateCurrentMpin(digits) }));
                      }
                    }}
                    placeholder="4-digit current MPIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showOld}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                  />
                  <TouchableOpacity onPress={() => setShowOld((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showOld ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.oldMpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.oldMpin}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 16 }]}>NEW MPIN</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newMpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={newMpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setNewMpin(digits);
                      if (errors.newMpin) {
                        setErrors((p) => ({ ...p, newMpin: validateNewMpin(digits) }));
                      }
                      if (errors.confirmNewMpin && confirmNewMpin.length > 0) {
                        setErrors((p) => ({
                          ...p,
                          confirmNewMpin: validateConfirmNewMpin(digits, confirmNewMpin),
                        }));
                      }
                    }}
                    placeholder="4 digits"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showNew}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                  />
                  <TouchableOpacity onPress={() => setShowNew((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showNew ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.newMpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.newMpin}</Text>
                )}

                <View style={styles.rulesRow}>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={hasFourDigits ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[styles.ruleText, { color: hasFourDigits ? successCol : text3 }]}
                    >
                      4 digits
                    </Text>
                  </View>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isNotSimple ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[styles.ruleText, { color: isNotSimple ? successCol : text3 }]}
                    >
                      Not 1111 or 1234
                    </Text>
                  </View>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isMatch ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, { color: isMatch ? successCol : text3 }]}>
                      Both entries match
                    </Text>
                  </View>
                </View>

                <Text style={[styles.label, { color: text3, marginTop: 16 }]}>
                  CONFIRM NEW MPIN
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.confirmNewMpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={confirmNewMpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setConfirmNewMpin(digits);
                      if (errors.confirmNewMpin) {
                        setErrors((p) => ({
                          ...p,
                          confirmNewMpin: validateConfirmNewMpin(newMpin, digits),
                        }));
                      }
                    }}
                    placeholder="Re-enter 4-digit MPIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showConfirm}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showConfirm ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.confirmNewMpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>
                    {errors.confirmNewMpin}
                  </Text>
                )}

                <TouchableOpacity
                  style={styles.primaryFullBtn}
                  onPress={handleStep1Submit}
                  disabled={loading}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>Continue & Send OTPs</Text>
                      <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <SecurityWithdrawalWarning message="Confirming this MPIN change will immediately lock withdrawals for 24 hours and end all other sessions." />

                <Text style={[styles.desc, { color: text2 }]}>
                  Enter the 6-digit OTPs sent to your registered email and mobile number to confirm MPIN change.
                </Text>

                <Text style={[styles.label, { color: text3 }]}>EMAIL OTP (6 DIGITS)</Text>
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
                    maxLength={6}
                  />
                </View>
                {!!errors.emailOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.emailOtp}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  MOBILE OTP (6 DIGITS)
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
                    maxLength={6}
                  />
                </View>
                {!!errors.mobileOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.mobileOtp}</Text>
                )}

                {twoFaRequired ? (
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
                        maxLength={9}
                      />
                    </View>
                    {!!errors.authenticatorCode && (
                      <Text style={[styles.errText, { color: dangerCol }]}>
                        {errors.authenticatorCode}
                      </Text>
                    )}
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setTwoFaRequired(true)}
                    style={{ marginTop: 12 }}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={{ color: '#3E63DD', fontSize: 12, fontWeight: '600' }}>
                      Have 2FA enabled? Enter authenticator code
                    </Text>
                  </TouchableOpacity>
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
                  onPress={handleStep2Submit}
                  disabled={loading}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Update MPIN</Text>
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
    gap: 12,
  },
  navIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  bannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  otpInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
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
    gap: 10,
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
