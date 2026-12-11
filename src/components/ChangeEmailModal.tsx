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
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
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
  changeEmailStep1,
  ChangeEmailStep1Request,
  changeEmailStep2,
  getDevicePayload,
  getProfileUser,
  normalizeEmailInput,
  parseGatewayError,
  sendOtp,
  validateAuthenticatorCode,
  validateEmail,
  validateLoginPassword,
  validateOtpCode,
} from '../services/authApiService';

interface ChangeEmailModalProps {
  visible: boolean;
  currentEmail?: string | null;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: {
    email: string;
    message: string;
    withdrawLockedUntil?: string | null;
  }) => void;
}

export default function ChangeEmailModal({
  visible,
  currentEmail,
  navigation,
  onClose,
  onSuccess,
}: ChangeEmailModalProps) {
  const { isDark } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, updateProfileFromApi, logout, setWithdrawLock } = useAuth();

  const [step, setStep] = useState<'step1' | 'step2' | 'success'>('step1');
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpSessionId, setOtpSessionId] = useState('');
  const [newEmailMasked, setNewEmailMasked] = useState('');
  const [mobileMasked, setMobileMasked] = useState('');
  const [twoFaRequired, setTwoFaRequired] = useState(false);

  const [newEmailOtp, setNewEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [authenticatorCode, setAuthenticatorCode] = useState('');

  const [step1Payload, setStep1Payload] = useState<ChangeEmailStep1Request | null>(null);
  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [bannerMsg, setBannerMsg] = useState<{ text: string; variant: 'error' | 'success' } | null>(
    null,
  );
  const [modalToast, setModalToast] = useState<{ text: string; variant: ToastVariant } | null>(
    null,
  );

  useEffect(() => {
    if (!bannerMsg?.text) return;
    setModalToast(bannerMsg);
    const id = setTimeout(() => setModalToast(null), 2800);
    return () => clearTimeout(id);
  }, [bannerMsg]);
  const [successInfo, setSuccessInfo] = useState<{
    email: string;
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

  // Reset form cleanly when modal opens
  useEffect(() => {
    if (visible) {
      setStep('step1');
      setNewEmail('');
      setPassword('');
      setShowPassword(false);
      setOtpSessionId('');
      setNewEmailMasked('');
      setMobileMasked('');
      setTwoFaRequired(false);
      setNewEmailOtp('');
      setMobileOtp('');
      setAuthenticatorCode('');
      setStep1Payload(null);
      setTimer(0);
      setLoading(false);
      setResending(false);
      setErrors({});
      setBannerMsg(null);
      setSuccessInfo(null);
    }
  }, [visible]);

  useEffect(() => {
    if (timer <= 0 || step !== 'step2') return;
    const interval = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timer, step]);

  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const inputBg = isDark ? '#101114' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const successCol = isDark ? '#00BD84' : '#00875F';
  const warnCol = isDark ? '#F5A524' : '#B26B00';

  const handleSessionAuthExpired = async (expiredMsg: string) => {
    await logout();
    onClose();
    navigation?.reset?.({
      index: 1,
      routes: [
        { name: 'Welcome' },
        {
          name: 'Login',
          params: {
            initialMessage: expiredMsg || 'Session expired, please login again',
            initialMessageVariant: 'error',
          },
        },
      ],
    });
  };

  const handleStep1Submit = async () => {
    if (loading) return;

    const cleanedEmail = normalizeEmailInput(newEmail);
    const emailErr = validateEmail(cleanedEmail);
    const sameEmailErr =
      !emailErr &&
      currentEmail &&
      cleanedEmail.toLowerCase() === currentEmail.trim().toLowerCase()
        ? 'New email must be different from the current email'
        : null;
    const pwdErr = validateLoginPassword(password);

    const finalEmailErr = emailErr || sameEmailErr;
    setErrors({ newEmail: finalEmailErr, password: pwdErr });
    setBannerMsg(null);

    if (finalEmailErr || pwdErr) {
      setBannerMsg({ text: (finalEmailErr || pwdErr)!, variant: 'error' });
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
      const payload: ChangeEmailStep1Request = {
        new_email: cleanedEmail,
        password: password.trim(),
        device_type: devicePayload.device_type,
        device_info: devicePayload.device_info,
      };

      const res = await changeEmailStep1(payload, activeToken);
      if (!mountedRef.current) return;

      if (res?.data?.otp_session_id) {
        setStep1Payload(payload);
        setOtpSessionId(res.data.otp_session_id);
        setNewEmailMasked(res.data.new_email_masked || cleanedEmail);
        setMobileMasked(res.data.mobile_masked || 'your registered mobile');
        setTwoFaRequired(Boolean(res.data.two_fa_required));
        setTimer(res.data.resend_after ?? 60);
        setNewEmailOtp('');
        setMobileOtp('');
        setAuthenticatorCode('');
        setErrors({});
        setBannerMsg({
          text:
            res.message ||
            'OTP sent to your new email and registered mobile number',
          variant: 'success',
        });
        setStep('step2');
      } else {
        setBannerMsg({
          text: res?.message || 'Unable to start email change. Please try again.',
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

      if (parsed.httpStatus === 409) {
        setErrors((prev) => ({ ...prev, newEmail: parsed.message }));
        setBannerMsg({ text: parsed.message, variant: 'error' });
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

  const handleStep2Submit = async () => {
    if (loading) return;

    const eErr = validateOtpCode(newEmailOtp, 'email');
    const mErr = validateOtpCode(mobileOtp, 'mobile');
    const aErr = twoFaRequired ? validateAuthenticatorCode(authenticatorCode) : null;

    setErrors({ newEmailOtp: eErr, mobileOtp: mErr, authenticatorCode: aErr });
    setBannerMsg(null);

    const firstErr = eErr || mErr || aErr;
    if (firstErr) {
      setBannerMsg({ text: firstErr, variant: 'error' });
      return;
    }

    if (!otpSessionId || !step1Payload) {
      setBannerMsg({ text: 'Session expired. Please start again.', variant: 'error' });
      setStep('step1');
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
      const res = await changeEmailStep2(
        {
          ...step1Payload,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
          otp_session_id: otpSessionId,
          new_email_otp: newEmailOtp.trim(),
          mobile_otp: mobileOtp.trim(),
          ...(twoFaRequired && authenticatorCode.trim()
            ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
            : {}),
        },
        activeToken,
      );

      if (!mountedRef.current) return;

      if (res?.status !== undefined && String(res.status) !== '1') {
        setBannerMsg({
          text: res?.message || 'Unable to change email. Please try again.',
          variant: 'error',
        });
        return;
      }

      const updatedEmail = res?.data?.email || newEmailMasked || step1Payload.new_email;
      const successMsg = res?.message || 'Email changed successfully';
      const lockedUntil = res?.data?.withdraw_locked_until || null;

      try {
        const profileRes = await getProfileUser(activeToken);
        if (profileRes?.data) {
          await updateProfileFromApi(profileRes.data);
        }
      } catch {
        // Non-fatal; local email callback still updates screen
      }

      if (!mountedRef.current) return;

      await setWithdrawLock(lockedUntil);
      setSuccessInfo({
        email: updatedEmail,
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
        email: updatedEmail,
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
        if (parsed.data.email_otp_valid === false) {
          setErrors((prev) => ({ ...prev, newEmailOtp: 'Incorrect new email OTP' }));
        }
        if (parsed.data.mobile_otp_valid === false) {
          setErrors((prev) => ({ ...prev, mobileOtp: 'Incorrect mobile OTP' }));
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
          purpose: 'change_email',
          channel: 'both',
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      setTimer(res?.data?.resend_after ?? 60);
      const okMsg =
        res?.message || 'OTP resent to your new email and registered mobile number';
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
                  ? 'Email updated'
                  : step === 'step2'
                    ? 'Verify OTPs'
                    : 'Change email address'}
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
                <SecurityWithdrawalWarning message="Changing your email address will temporarily disable withdrawals for 24 hours to protect your account." />

                {!!currentEmail && (
                  <Text style={[styles.currentSub, { color: text3 }]}>
                    Current email: <Text style={{ color: text1, fontWeight: '600' }}>{currentEmail}</Text>
                  </Text>
                )}

                <Text style={[styles.label, { color: text3 }]}>NEW EMAIL ADDRESS</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newEmail ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Mail size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={newEmail}
                    onChangeText={(text) => {
                      const cleaned = normalizeEmailInput(text);
                      setNewEmail(cleaned);
                      if (errors.newEmail) {
                        setErrors((prev) => ({ ...prev, newEmail: validateEmail(cleaned) }));
                      }
                    }}
                    placeholder="name@example.com"
                    placeholderTextColor={text3}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={254}
                  />
                </View>
                {!!errors.newEmail && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.newEmail}</Text>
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
                  We will send a 6-digit OTP to your new email and an SMS OTP to your registered mobile number. Changing email pauses withdrawals for 24 hours.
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
                <SecurityWithdrawalWarning message="Confirming this email change will immediately lock withdrawals for 24 hours." />

                <Text style={[styles.label, { color: text3 }]}>
                  NEW EMAIL OTP ({newEmailMasked})
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.newEmailOtp ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Mail size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={newEmailOtp}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setNewEmailOtp(d);
                      if (errors.newEmailOtp) {
                        setErrors((prev) => ({
                          ...prev,
                          newEmailOtp: validateOtpCode(d, 'email'),
                        }));
                      }
                    }}
                    placeholder="6-digit OTP from new email"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
                {!!errors.newEmailOtp && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.newEmailOtp}</Text>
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
                        setErrors((prev) => ({
                          ...prev,
                          mobileOtp: validateOtpCode(d, 'mobile'),
                        }));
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
                    <Text style={styles.primaryBtnText}>Verify & Change Email</Text>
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
                <Text style={[styles.successEmail, { color: text2 }]}>
                  Updated email: <Text style={{ color: text1, fontWeight: '700' }}>{successInfo.email}</Text>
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
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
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
    fontSize: 11,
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
    fontWeight: '500',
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
    marginTop: 16,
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
  successEmail: {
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

