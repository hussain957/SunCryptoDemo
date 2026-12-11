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
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  X,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import SecurityWithdrawalWarning from './SecurityWithdrawalWarning';
import {
  AUTH_STORAGE_KEYS,
  changeMobileStep1,
  ChangeMobileStep1Request,
  changeMobileStep2,
  getDevicePayload,
  getProfileUser,
  normalizeIndianPhoneInput,
  parseGatewayError,
  sendOtp,
  validateAuthenticatorCode,
  validateIndianPhone,
  validateLoginPassword,
  validateOtpCode,
} from '../services/authApiService';

interface ChangeMobileModalProps {
  visible: boolean;
  currentMobile?: string | null;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: {
    mobile: string;
    message: string;
    withdrawLockedUntil?: string | null;
  }) => void;
}

export default function ChangeMobileModal({
  visible,
  currentMobile,
  navigation,
  onClose,
  onSuccess,
}: ChangeMobileModalProps) {
  const { isDark } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, profileData, updateProfileFromApi, logout, setWithdrawLock } = useAuth();

  const [step, setStep] = useState<'step1' | 'step2' | 'success'>('step1');
  const [newPhone, setNewPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [step1Payload, setStep1Payload] = useState<ChangeMobileStep1Request | null>(null);
  const [otpSessionId, setOtpSessionId] = useState('');
  const [newMobileMasked, setNewMobileMasked] = useState('');
  const [emailMasked, setEmailMasked] = useState('');
  const [twoFaRequired, setTwoFaRequired] = useState(false);

  const [newMobileOtp, setNewMobileOtp] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [authenticatorCode, setAuthenticatorCode] = useState('');

  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [errors, setErrors] = useState<{
    newPhone?: string | null;
    password?: string | null;
    newMobileOtp?: string | null;
    emailOtp?: string | null;
    authenticatorCode?: string | null;
  }>({});
  const [bannerMsg, setBannerMsg] = useState<{
    text: string;
    variant: 'error' | 'success';
  } | null>(null);
  const [modalToast, setModalToast] = useState<{
    text: string;
    variant: ToastVariant;
  } | null>(null);

  useEffect(() => {
    if (!bannerMsg?.text) return;
    setModalToast(bannerMsg);
    const id = setTimeout(() => setModalToast(null), 2800);
    return () => clearTimeout(id);
  }, [bannerMsg]);
  const [successInfo, setSuccessInfo] = useState<{
    mobile: string;
    message: string;
    withdrawLockedUntil?: string | null;
  } | null>(null);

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
    setNewPhone('');
    setPassword('');
    setShowPassword(false);
    setStep1Payload(null);
    setOtpSessionId('');
    setNewMobileMasked('');
    setEmailMasked('');
    setTwoFaRequired(false);
    setNewMobileOtp('');
    setEmailOtp('');
    setAuthenticatorCode('');
    setTimer(0);
    setLoading(false);
    setResending(false);
    setErrors({});
    setBannerMsg(null);
    setSuccessInfo(null);
  }, [visible]);

  useEffect(() => {
    if (!visible || step !== 'step2' || timer <= 0) return;
    const id = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [visible, step, timer]);

  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const inputBg = isDark ? '#101114' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const successCol = isDark ? '#00BD84' : '#00875F';
  const warnCol = isDark ? '#F5A524' : '#B26B00';

  const handleSessionAuthExpired = async (msg: string) => {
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

  const validateNewPhoneField = (val: string): string | null => {
    const baseErr = validateIndianPhone(val);
    if (baseErr) return baseErr;
    const currentDigits = (currentMobile || '').replace(/\D/g, '').slice(-10);
    const nextDigits = val.replace(/\D/g, '').slice(-10);
    if (currentDigits && currentDigits.length === 10 && nextDigits === currentDigits) {
      return 'New mobile number must be different from the current one';
    }
    return null;
  };

  const handleStep1Submit = async () => {
    if (loading) return;
    const cleanedPhone = normalizeIndianPhoneInput(newPhone);
    const phoneErr = validateNewPhoneField(cleanedPhone);
    const pwdErr = validateLoginPassword(password);

    setNewPhone(cleanedPhone);
    setErrors({ newPhone: phoneErr, password: pwdErr });
    setBannerMsg(null);

    const firstErr = phoneErr || pwdErr;
    if (firstErr) {
      setBannerMsg({ text: firstErr, variant: 'error' });
      return;
    }

    try {
      setLoading(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));

      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const payload: ChangeMobileStep1Request = {
        country_code: '91',
        new_phone: cleanedPhone,
        password: password.trim(),
        device_type: devicePayload.device_type,
        device_info: devicePayload.device_info,
      };

      const res = await changeMobileStep1(payload, activeToken);
      if (!mountedRef.current) return;

      if (res?.status === '1' && res?.data?.otp_session_id) {
        setStep1Payload(payload);
        setOtpSessionId(res.data.otp_session_id);
        setNewMobileMasked(res.data.new_mobile_masked || `+91 ${cleanedPhone}`);
        setEmailMasked(res.data.email_masked || 'registered email');
        setTwoFaRequired(Boolean(res.data.two_fa_required));
        setTimer(res.data.resend_after ?? 60);
        setNewMobileOtp('');
        setEmailOtp('');
        setAuthenticatorCode('');
        setErrors({});
        setBannerMsg({
          text:
            res.message ||
            'OTP sent to your new mobile number and registered email',
          variant: 'success',
        });
        setStep('step2');
      } else {
        setBannerMsg({
          text: res?.message || 'Unable to send OTPs. Please try again.',
          variant: 'error',
        });
      }
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);

      if (parsed.isAuthExpired) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }

      if (parsed.httpStatus === 401) {
        const extra =
          parsed.data?.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        const msg = `${parsed.message}${extra}`;
        setErrors((prev) => ({ ...prev, password: msg }));
        setBannerMsg({ text: msg, variant: 'error' });
        return;
      }

      if (parsed.httpStatus === 423) {
        setBannerMsg({ text: parsed.message, variant: 'error' });
        setTimeout(() => {
          handleSessionAuthExpired(parsed.message);
        }, 1200);
        return;
      }

      if (parsed.httpStatus === 409) {
        setErrors((prev) => ({ ...prev, newPhone: parsed.message }));
        setBannerMsg({ text: parsed.message, variant: 'error' });
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => setBannerMsg({ text: msg, variant: 'error' }),
        });
      } else {
        setBannerMsg({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleStep2Submit = async () => {
    if (loading) return;

    const mErr = validateOtpCode(newMobileOtp, 'mobile');
    const eErr = validateOtpCode(emailOtp, 'email');
    const aErr = twoFaRequired ? validateAuthenticatorCode(authenticatorCode) : null;

    setErrors({ newMobileOtp: mErr, emailOtp: eErr, authenticatorCode: aErr });
    setBannerMsg(null);

    const firstErr = mErr || eErr || aErr;
    if (firstErr) {
      setBannerMsg({ text: firstErr, variant: 'error' });
      return;
    }

    if (!step1Payload || !otpSessionId) {
      setStep('step1');
      setBannerMsg({
        text: 'Session expired. Please start again.',
        variant: 'error',
      });
      return;
    }

    try {
      setLoading(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));

      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await changeMobileStep2(
        {
          ...step1Payload,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
          otp_session_id: otpSessionId,
          new_mobile_otp: newMobileOtp.trim(),
          email_otp: emailOtp.trim(),
          ...(twoFaRequired
            ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
            : {}),
        },
        activeToken,
      );

      if (!mountedRef.current) return;

      if (res?.status !== undefined && String(res.status) !== '1') {
        setBannerMsg({
          text: res?.message || 'Unable to change mobile number. Please try again.',
          variant: 'error',
        });
        return;
      }

      const updatedMobile =
        res?.data?.mobile || `+91 ${step1Payload.new_phone}`;
      const lockedUntil = res?.data?.withdraw_locked_until || null;
      const successMsg =
        res?.message ||
        'Mobile number changed successfully. Withdrawals locked for 24 hours.';

      try {
        const profileRes = await getProfileUser(activeToken);
        if (profileRes?.data) {
          await updateProfileFromApi(profileRes.data);
        } else if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            mobile: updatedMobile,
            mobile_verified: true,
            ...(lockedUntil ? { withdraw_locked_until: lockedUntil } : {}),
          });
        }
      } catch {
        if (profileData) {
          await updateProfileFromApi({
            ...profileData,
            mobile: updatedMobile,
            mobile_verified: true,
            ...(lockedUntil ? { withdraw_locked_until: lockedUntil } : {}),
          });
        }
      }

      await setWithdrawLock(lockedUntil);

      if (!mountedRef.current) return;
      setSuccessInfo({
        mobile: updatedMobile,
        message: successMsg,
        withdrawLockedUntil: lockedUntil,
      });
      setBannerMsg(null);
      if (lockedUntil) {
        onClose();
      } else {
        setStep('success');
      }
      onSuccess?.({
        mobile: updatedMobile,
        message: successMsg,
        withdrawLockedUntil: lockedUntil,
      });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);

      if (parsed.isAuthExpired) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }

      if (parsed.isOtpSessionExpired) {
        setStep('step1');
        setBannerMsg({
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
        setBannerMsg({ text: msg, variant: 'error' });
        return;
      }

      if (parsed.httpStatus === 401 && parsed.data) {
        if (parsed.data.mobile_otp_valid === false) {
          setErrors((prev) => ({
            ...prev,
            newMobileOtp: 'Incorrect new mobile OTP',
          }));
        }
        if (parsed.data.email_otp_valid === false) {
          setErrors((prev) => ({ ...prev, emailOtp: 'Incorrect email OTP' }));
        }
        const extra =
          parsed.data.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        setBannerMsg({ text: `${parsed.message}${extra}`, variant: 'error' });
        return;
      }

      if (parsed.httpStatus === 423) {
        setBannerMsg({ text: parsed.message, variant: 'error' });
        setTimeout(() => {
          handleSessionAuthExpired(parsed.message);
        }, 1200);
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => setBannerMsg({ text: msg, variant: 'error' }),
        });
      } else {
        setBannerMsg({ text: parsed.message, variant: 'error' });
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
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await sendOtp(
        {
          otp_session_id: otpSessionId,
          purpose: 'change_mobile',
          channel: 'both',
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      setTimer(res?.data?.resend_after ?? 60);
      const okMsg =
        res?.message ||
        'OTP resent to your new mobile number and registered email';
      setBannerMsg({ text: okMsg, variant: 'success' });
      setModalToast({ text: okMsg, variant: 'success' });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);
      if (parsed.httpStatus === 429 && typeof parsed.data?.retry_after === 'number') {
        setTimer(parsed.data.retry_after);
      }
      if (parsed.isAuthExpired) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }
      if (parsed.isOtpSessionExpired) {
        setStep('step1');
        const msg = parsed.message || 'Session expired. Please start again.';
        setBannerMsg({ text: msg, variant: 'error' });
        setModalToast({ text: msg, variant: 'error' });
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            setBannerMsg({ text: msg, variant: 'error' });
            setModalToast({ text: msg, variant: 'error' });
          },
        });
      } else {
        setBannerMsg({ text: parsed.message, variant: 'error' });
        setModalToast({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setResending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onClose();
      }}
    >
      <AuthToast message={modalToast?.text ?? null} variant={modalToast?.variant ?? 'error'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight }
            : null,
        ]}
      >
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {step === 'step2' && (
                <TouchableOpacity
                  onPress={() => {
                    if (!loading) {
                      setStep('step1');
                      setBannerMsg(null);
                      setErrors({});
                    }
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                >
                  <ArrowLeft size={18} color={text2} />
                </TouchableOpacity>
              )}
              <Text style={[styles.title, { color: text1 }]}>
                {step === 'success'
                  ? 'Mobile number updated'
                  : step === 'step2'
                    ? 'Verify OTPs'
                    : 'Change mobile number'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                if (!loading) onClose();
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            >
              <X size={20} color={text2} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            nestedScrollEnabled
            showsVerticalScrollIndicator
            style={{
              maxHeight:
                Platform.OS === 'android' && keyboardHeight > 0
                  ? Math.max(220, windowHeight - keyboardHeight - 150)
                  : 480,
            }}
          >
            {step === 'step1' && (
              <View>
                <SecurityWithdrawalWarning message="Changing your mobile number will temporarily disable withdrawals for 24 hours to protect your account." />

                {!!currentMobile && (
                  <Text style={[styles.currentSub, { color: text3 }]}>
                    Current mobile:{' '}
                    <Text style={{ color: text1, fontWeight: '600' }}>{currentMobile}</Text>
                  </Text>
                )}

                <Text style={[styles.label, { color: text3 }]}>NEW MOBILE NUMBER (+91)</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newPhone ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Phone size={16} color={text3} style={{ marginRight: 8 }} />
                  <Text style={[styles.prefixText, { color: text2 }]}>+91</Text>
                  <View
                    style={[
                      styles.prefixDivider,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : 'rgba(22, 23, 27, 0.12)',
                      },
                    ]}
                  />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={newPhone}
                    onChangeText={(text) => {
                      const cleaned = normalizeIndianPhoneInput(text);
                      setNewPhone(cleaned);
                      if (errors.newPhone) {
                        setErrors((prev) => ({
                          ...prev,
                          newPhone: validateNewPhoneField(cleaned),
                        }));
                      }
                    }}
                    placeholder="10-digit mobile number"
                    placeholderTextColor={text3}
                    keyboardType="phone-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={10}
                  />
                </View>
                {!!errors.newPhone && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.newPhone}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>CURRENT PASSWORD</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.password ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (errors.password) {
                        setErrors((prev) => ({
                          ...prev,
                          password: validateLoginPassword(text),
                        }));
                      }
                    }}
                    placeholder="Enter your password"
                    placeholderTextColor={text3}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={64}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                  >
                    {showPassword ? (
                      <EyeOff size={17} color={text3} />
                    ) : (
                      <Eye size={17} color={text3} />
                    )}
                  </TouchableOpacity>
                </View>
                {!!errors.password && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.password}</Text>
                )}

                <Text style={[styles.hintText, { color: text3 }]}>
                  We will send a 6-digit SMS OTP to your new mobile number and an email OTP to your registered email.
                </Text>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  activeOpacity={0.85}
                  disabled={loading}
                  onPress={handleStep1Submit}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>Send OTPs</Text>
                      <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {step === 'step2' && (
              <View>
                <SecurityWithdrawalWarning message="Confirming this mobile number change will immediately lock withdrawals for 24 hours." />

                <Text style={[styles.label, { color: text3 }]}>
                  NEW MOBILE OTP ({newMobileMasked})
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newMobileOtp ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Phone size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={newMobileOtp}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setNewMobileOtp(d);
                      if (errors.newMobileOtp) {
                        setErrors((prev) => ({
                          ...prev,
                          newMobileOtp: validateOtpCode(d, 'mobile'),
                        }));
                      }
                    }}
                    placeholder="6-digit SMS OTP from new number"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={6}
                  />
                </View>
                {!!errors.newMobileOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>
                    {errors.newMobileOtp}
                  </Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  REGISTERED EMAIL OTP ({emailMasked})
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
                        setErrors((prev) => ({
                          ...prev,
                          emailOtp: validateOtpCode(d, 'email'),
                        }));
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

                {twoFaRequired && (
                  <View style={{ marginTop: 14 }}>
                    <Text style={[styles.label, { color: text3 }]}>
                      AUTHENTICATOR / BACKUP CODE (2FA)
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
                            setErrors((prev) => ({ ...prev, authenticatorCode: null }));
                          }
                        }}
                        placeholder="6-digit TOTP or XXXX-XXXX"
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
                    <Text style={[styles.resendText, { color: text3 }]}>
                      Resend OTPs in 0:{timer < 10 ? `0${timer}` : timer}
                    </Text>
                  ) : (
                    <TouchableOpacity
                      onPress={handleResendOtps}
                      disabled={resending}
                      activeOpacity={0.7}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.resendLink}>
                        {resending ? 'Sending...' : 'Resend OTPs'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  activeOpacity={0.85}
                  disabled={loading}
                  onPress={handleStep2Submit}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Change Mobile</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {step === 'success' && successInfo && (
              <View style={styles.successBox}>
                <View style={styles.successIconWrap}>
                  <CheckCircle2 size={32} color={successCol} />
                </View>
                <Text style={[styles.successTitle, { color: text1 }]}>
                  {successInfo.message}
                </Text>
                <Text style={[styles.successMobile, { color: text2 }]}>
                  Updated mobile:{' '}
                  <Text style={{ color: text1, fontWeight: '700' }}>
                    {successInfo.mobile}
                  </Text>
                </Text>

                {!!successInfo.withdrawLockedUntil && (
                  <View
                    style={[
                      styles.lockNoteBox,
                      { borderColor: 'rgba(245, 165, 36, 0.35)' },
                    ]}
                  >
                    <Clock size={14} color={warnCol} style={{ marginRight: 6 }} />
                    <Text style={[styles.lockNoteText, { color: text2 }]}>
                      Security hold active until {successInfo.withdrawLockedUntil}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.primaryBtn, { width: '100%' }]}
                  activeOpacity={0.85}
                  onPress={onClose}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.primaryBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  banner: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  currentSub: {
    fontSize: 12,
    marginBottom: 12,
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
    height: 46,
    paddingHorizontal: 12,
  },
  prefixText: {
    fontSize: 13.5,
    fontWeight: '600',
    marginRight: 8,
  },
  prefixDivider: {
    width: 1,
    height: 18,
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    padding: 0,
  },
  otpInput: {
    flex: 1,
    fontSize: 14,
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
  hintText: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 12,
  },
  resendRow: {
    alignItems: 'flex-end',
    marginTop: 12,
  },
  resendText: {
    fontSize: 12,
  },
  resendLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3E63DD',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#3E63DD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  successBox: {
    alignItems: 'center',
    paddingTop: 8,
  },
  successIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 189, 132, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  successMobile: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  lockNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 165, 36, 0.08)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 14,
  },
  lockNoteText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
});
