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
  Lock,
  Eye,
  EyeOff,
  Check,
  Mail,
  Phone,
  ShieldCheck,
  ArrowRight,
  KeyRound,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import SecurityWithdrawalWarning from './SecurityWithdrawalWarning';
import {
  AUTH_STORAGE_KEYS,
  getDevicePayload,
  getProfileUser,
  isWeakWithdrawalPin,
  parseGatewayError,
  sendOtp,
  setWithdrawalPasswordStep1,
  setWithdrawalPasswordStep2,
  validateAuthenticatorCode,
  validateConfirmWithdrawalPin,
  validateOtpCode,
  validateWithdrawalPin,
} from '../services/authApiService';

interface WithdrawalPasswordModalProps {
  visible: boolean;
  withdrawalPasswordSet?: boolean;
  twoFaEnabled?: boolean;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: {
    message: string;
    withdrawLockedUntil?: string | null;
  }) => void;
}

export default function WithdrawalPasswordModal({
  visible,
  withdrawalPasswordSet,
  twoFaEnabled,
  navigation,
  onClose,
  onSuccess,
}: WithdrawalPasswordModalProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, profileData, updateProfileFromApi, logout, setWithdrawLock } = useAuth();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const isChangeMode = Boolean(withdrawalPasswordSet ?? profileData?.withdrawal_password_set);

  const [step, setStep] = useState<'step1' | 'step2'>('step1');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [otpSessionId, setOtpSessionId] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [mobileMasked, setMobileMasked] = useState('');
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
  const [modalToast, setModalToast] = useState<{ text: string; variant: ToastVariant } | null>(
    null,
  );
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showModalToast = (text: string, variant: ToastVariant = 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setModalToast({ text, variant });
    toastTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setModalToast(null);
    }, 2800);
  };

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    setStep('step1');
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
    setOtpSessionId('');
    setEmailMasked('');
    setMobileMasked('');
    setEmailOtp('');
    setMobileOtp('');
    setAuthenticatorCode('');
    setTwoFaRequired(Boolean(twoFaEnabled ?? profileData?.two_fa_enabled));
    setTimer(0);
    setLoading(false);
    setResending(false);
    setErrors({});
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

  const hasSixDigits = /^\d{6}$/.test(newPin.trim());
  const isStrongPin = hasSixDigits && !isWeakWithdrawalPin(newPin.trim());
  const isPinMatch = confirmPin.trim().length > 0 && confirmPin.trim() === newPin.trim();

  const validateOldPinField = (val: string): string | null => {
    if (!isChangeMode) return null;
    const t = val.trim();
    if (!t) return 'Please enter your current withdrawal PIN';
    if (t.length > 64) return 'Old withdrawal password is incorrect';
    return null;
  };

  const handleStep1Submit = async () => {
    if (loading) return;

    const oldErr = validateOldPinField(oldPin);
    const newErr = validateWithdrawalPin(newPin);
    const cfErr = validateConfirmWithdrawalPin(newPin, confirmPin);

    setErrors({ oldPin: oldErr, newPin: newErr, confirmPin: cfErr });

    const firstErr = oldErr || newErr || cfErr;
    if (firstErr) {
      showModalToast(firstErr, 'error');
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
      const res = await setWithdrawalPasswordStep1(
        {
          ...(isChangeMode ? { old_withdrawal_password: oldPin.trim() } : {}),
          withdrawal_password: newPin.trim(),
          confirm_withdrawal_password: confirmPin.trim(),
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      if (res?.data?.otp_session_id) {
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
        showModalToast(
          res.message || 'OTP sent to your registered email and mobile number',
          'success',
        );
        setStep('step2');
      } else {
        showModalToast(res?.message || 'Unable to send OTPs. Please try again.', 'error');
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
        setErrors((prev) => ({ ...prev, oldPin: msg }));
        showModalToast(msg, 'error');
        return;
      }

      if (parsed.httpStatus === 423) {
        showModalToast(parsed.message, 'error');
        if (parsed.message.toLowerCase().includes('withdrawals are locked')) {
          try {
            const activeToken =
              token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
            if (activeToken) {
              const pRes = await getProfileUser(activeToken);
              if (pRes?.data) {
                await updateProfileFromApi(pRes.data);
                if (pRes.data.withdraw_locked_until) {
                  await setWithdrawLock(pRes.data.withdraw_locked_until);
                }
              }
            }
          } catch {
            // Non-fatal
          }
          return;
        }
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
              if (msg.toLowerCase().includes('old withdrawal')) {
                setErrors((p) => ({ ...p, oldPin: msg }));
              } else if (msg.toLowerCase().includes('match')) {
                setErrors((p) => ({ ...p, confirmPin: msg }));
              } else {
                setErrors((p) => ({ ...p, newPin: msg }));
              }
            }
            showModalToast(msg, 'error');
          },
        });
      } else {
        showModalToast(parsed.message, 'error');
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

    const firstErr = eErr || mErr || aErr;
    if (firstErr) {
      showModalToast(firstErr, 'error');
      return;
    }

    if (!otpSessionId) {
      setStep('step1');
      showModalToast('Session expired. Please start again.', 'error');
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
      const res = await setWithdrawalPasswordStep2(
        {
          ...(isChangeMode ? { old_withdrawal_password: oldPin.trim() } : {}),
          withdrawal_password: newPin.trim(),
          confirm_withdrawal_password: confirmPin.trim(),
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

      const lockedUntil = res?.data?.withdraw_locked_until || null;
      const successMsg =
        res?.message ||
        (isChangeMode
          ? 'Withdrawal PIN updated. Withdrawals locked for 24 hours.'
          : 'Withdrawal PIN set successfully.');

      try {
        const profileRes = await getProfileUser(activeToken);
        if (profileRes?.data) {
          await updateProfileFromApi(profileRes.data);
        } else if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            withdrawal_password_set: true,
            ...(lockedUntil ? { withdraw_locked_until: lockedUntil } : {}),
          });
        }
      } catch {
        if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            withdrawal_password_set: true,
            ...(lockedUntil ? { withdraw_locked_until: lockedUntil } : {}),
          });
        }
      }

      if (lockedUntil) {
        await setWithdrawLock(lockedUntil);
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
        showModalToast(parsed.message || 'Session expired. Please start again.', 'error');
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
        showModalToast(msg, 'error');
        return;
      }

      if (parsed.httpStatus === 401 && parsed.data) {
        if (parsed.data.email_otp_valid === false) {
          setErrors((prev) => ({ ...prev, emailOtp: 'Incorrect email OTP' }));
        }
        if (parsed.data.mobile_otp_valid === false) {
          setErrors((prev) => ({ ...prev, mobileOtp: 'Incorrect mobile OTP' }));
        }
        if (parsed.message.toLowerCase().includes('old withdrawal')) {
          setErrors((prev) => ({ ...prev, oldPin: parsed.message }));
        }
        const extra =
          parsed.data.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        showModalToast(`${parsed.message}${extra}`, 'error');
        return;
      }

      if (parsed.httpStatus === 423) {
        showModalToast(parsed.message, 'error');
        if (!parsed.message.toLowerCase().includes('withdrawals are locked')) {
          setTimeout(() => {
            handleAuthExpired(parsed.message);
          }, 1200);
        }
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showModalToast(msg, 'error'),
        });
      } else {
        showModalToast(parsed.message, 'error');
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
          purpose: 'withdrawal_password',
          channel: 'both',
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      setTimer(res?.data?.resend_after ?? 60);
      showModalToast(
        res?.message || 'OTP resent to your registered email and mobile number',
        'success',
      );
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
        showModalToast(parsed.message || 'Session expired. Please start again.', 'error');
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showModalToast(msg, 'error'),
        });
      } else {
        showModalToast(parsed.message, 'error');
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
              : isChangeMode
                ? 'Change withdrawal PIN'
                : 'Set withdrawal PIN'}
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
                {isChangeMode && (
                  <SecurityWithdrawalWarning message="Changing your existing withdrawal PIN will temporarily disable withdrawals for 24 hours." />
                )}

                <Text style={[styles.desc, { color: text2 }]}>
                  {isChangeMode
                    ? 'Enter your current 6-digit withdrawal PIN and set a new strong 6-digit PIN.'
                    : 'Set a 6-digit numeric withdrawal PIN to secure every payout from your account.'}
                </Text>

                {isChangeMode && (
                  <>
                    <Text style={[styles.label, { color: text3 }]}>CURRENT WITHDRAWAL PIN</Text>
                    <View
                      style={[
                        styles.inputRow,
                        {
                          backgroundColor: inputBg,
                          borderColor: errors.oldPin ? dangerCol : borderCol,
                        },
                      ]}
                    >
                      <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                      <TextInput
                        style={[styles.pinInput, { color: text1 }]}
                        value={oldPin}
                        onChangeText={(text) => {
                          const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                          setOldPin(d);
                          if (errors.oldPin) {
                            setErrors((p) => ({ ...p, oldPin: validateOldPinField(d) }));
                          }
                        }}
                        placeholder="6-digit current PIN"
                        placeholderTextColor={text3}
                        keyboardType="number-pad"
                        secureTextEntry={!showOld}
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                        maxLength={6}
                      />
                      <TouchableOpacity onPress={() => setShowOld((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        {showOld ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                      </TouchableOpacity>
                    </View>
                    {!!errors.oldPin && (
                      <Text style={[styles.errText, { color: dangerCol }]}>{errors.oldPin}</Text>
                    )}
                  </>
                )}

                <Text
                  style={[
                    styles.label,
                    { color: text3, marginTop: isChangeMode ? 16 : 0 },
                  ]}
                >
                  {isChangeMode ? 'NEW 6-DIGIT WITHDRAWAL PIN' : '6-DIGIT WITHDRAWAL PIN'}
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newPin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <KeyRound size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.pinInput, { color: text1 }]}
                    value={newPin}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setNewPin(d);
                      if (errors.newPin) {
                        setErrors((p) => ({ ...p, newPin: validateWithdrawalPin(d) }));
                      }
                    }}
                    placeholder="Enter 6-digit PIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showNew}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={6}
                  />
                  <TouchableOpacity onPress={() => setShowNew((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showNew ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.newPin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.newPin}</Text>
                )}

                <View style={styles.rulesRow}>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={hasSixDigits ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, { color: hasSixDigits ? successCol : text3 }]}>
                      6 digits
                    </Text>
                  </View>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isStrongPin ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, { color: isStrongPin ? successCol : text3 }]}>
                      Not 123456 / 654321 / 111111
                    </Text>
                  </View>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isPinMatch ? successCol : text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, { color: isPinMatch ? successCol : text3 }]}>
                      Match
                    </Text>
                  </View>
                </View>

                <Text style={[styles.label, { color: text3, marginTop: 16 }]}>
                  CONFIRM WITHDRAWAL PIN
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.confirmPin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <KeyRound size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.pinInput, { color: text1 }]}
                    value={confirmPin}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setConfirmPin(d);
                      if (errors.confirmPin) {
                        setErrors((p) => ({
                          ...p,
                          confirmPin: validateConfirmWithdrawalPin(newPin, d),
                        }));
                      }
                    }}
                    placeholder="Re-enter 6-digit PIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showConfirm}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={6}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showConfirm ? (
                      <EyeOff size={17} color={text3} />
                    ) : (
                      <Eye size={17} color={text3} />
                    )}
                  </TouchableOpacity>
                </View>
                {!!errors.confirmPin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.confirmPin}</Text>
                )}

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
                {isChangeMode && (
                  <SecurityWithdrawalWarning message="Confirming this withdrawal PIN change will immediately lock withdrawals for 24 hours." />
                )}

                <Text style={[styles.desc, { color: text2 }]}>
                  Enter the 6-digit OTPs sent to your registered email and mobile number to save your withdrawal PIN.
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
                    <Text style={styles.primaryBtnText}>
                      {isChangeMode ? 'Verify & Update PIN' : 'Verify & Set PIN'}
                    </Text>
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
  desc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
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
  pinInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 2,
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

