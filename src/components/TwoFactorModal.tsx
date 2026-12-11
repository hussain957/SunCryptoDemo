import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Linking,
  Share,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Path } from 'react-native-svg';
import { generateQrCodeSvg } from '../utils/qrCodeGenerator';
import {
  X,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  ExternalLink,
  Share2,
  CheckCircle2,
  Clock,
  ArrowLeft,
  ShieldOff,
} from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import SecurityWithdrawalWarning from './SecurityWithdrawalWarning';
import {
  AUTH_STORAGE_KEYS,
  disable2FaStep1,
  Disable2FaStep1Request,
  disable2FaStep2,
  enable2FaUser,
  getDevicePayload,
  getProfileUser,
  parseGatewayError,
  regenerate2FaBackupCodesUser,
  sendOtp,
  setup2FaUser,
  validateAuthenticatorCode,
  validateCurrentMpin,
  validateOtpCode,
  validateTotp6Only,
} from '../services/authApiService';

type TwoFaView =
  | 'enable_form'
  | 'backup_codes'
  | 'manage_menu'
  | 'disable_step1'
  | 'disable_step2'
  | 'disable_success'
  | 'regen_form';

interface TwoFactorModalProps {
  visible: boolean;
  twoFaEnabled: boolean;
  navigation?: any;
  onClose: () => void;
  onStatusChanged?: (
    enabled: boolean,
    message: string,
    withdrawLockedUntil?: string | null,
  ) => void;
}

export default function TwoFactorModal({
  visible,
  twoFaEnabled,
  navigation,
  onClose,
  onStatusChanged,
}: TwoFactorModalProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, updateProfileFromApi, logout, setWithdrawLock } = useAuth();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [view, setView] = useState<TwoFaView>('enable_form');

  // Setup state (/user/2fa/setup)
  const [setupLoading, setSetupLoading] = useState(false);
  const [secretKey, setSecretKey] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [setupExpiresLeft, setSetupExpiresLeft] = useState(0);

  // Inputs
  const [totpCode, setTotpCode] = useState('');
  const [mpin, setMpin] = useState('');
  const [showMpin, setShowMpin] = useState(false);

  // Disable Step 1 -> Step 2 state
  const [disableStep1Payload, setDisableStep1Payload] = useState<Disable2FaStep1Request | null>(
    null,
  );
  const [otpSessionId, setOtpSessionId] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [mobileOtp, setMobileOtp] = useState('');
  const [disableAuthCode, setDisableAuthCode] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [resending, setResending] = useState(false);

  // Backup codes / success
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [backupTitle, setBackupTitle] = useState('');
  const [withdrawLockedUntil, setWithdrawLockedUntil] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');

  // Loading & errors
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [banner, setBanner] = useState<{ text: string; variant: 'error' | 'success' } | null>(
    null,
  );
  const [modalToast, setModalToast] = useState<{
    text: string;
    variant: ToastVariant;
  } | null>(null);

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

  const syncProfileState = useCallback(
    async (activeToken: string) => {
      try {
        const res = await getProfileUser(activeToken);
        if (res?.data && mountedRef.current) {
          await updateProfileFromApi(res.data);
        }
      } catch {
        // Non-fatal
      }
    },
    [updateProfileFromApi],
  );

  const fetchSetupSecret = useCallback(async () => {
    setSetupLoading(true);
    setBanner(null);
    setErrors({});
    try {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await setup2FaUser(
        {
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      if (res?.data?.secret) {
        setSecretKey(res.data.secret);
        setOtpauthUrl(res.data.otpauth_url || '');
        setSetupExpiresLeft(res.data.expires_in || 600);
        if (res.message) {
          setBanner({ text: res.message, variant: 'success' });
        }
      }
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
        return;
      }
      if (parsed.httpStatus === 409) {
        // Already enabled on server -> sync & switch to manage menu
        const activeToken =
          token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
        if (activeToken) await syncProfileState(activeToken);
        setView('manage_menu');
        setBanner({ text: parsed.message, variant: 'success' });
        onStatusChanged?.(true, parsed.message);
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
      if (mountedRef.current) setSetupLoading(false);
    }
  }, [token, handleAuthExpired, navigation, onStatusChanged, syncProfileState]);

  // Initialize modal view cleanly whenever opened
  useEffect(() => {
    if (!visible) return;
    setTotpCode('');
    setMpin('');
    setShowMpin(false);
    setEmailOtp('');
    setMobileOtp('');
    setDisableAuthCode('');
    setOtpSessionId('');
    setDisableStep1Payload(null);
    setBackupCodes([]);
    setWithdrawLockedUntil(null);
    setSuccessMsg('');
    setErrors({});
    setBanner(null);

    if (twoFaEnabled) {
      setView('manage_menu');
    } else {
      setView('enable_form');
      fetchSetupSecret();
    }
  }, [visible, twoFaEnabled, fetchSetupSecret]);

  // Setup expiry countdown
  useEffect(() => {
    if (!visible || view !== 'enable_form' || setupExpiresLeft <= 0) return;
    const interval = setInterval(() => {
      setSetupExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, view, setupExpiresLeft]);

  // Disable OTP resend countdown
  useEffect(() => {
    if (!visible || view !== 'disable_step2' || resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, view, resendTimer]);

  const pageBg = isDark ? '#0D0E10' : '#FFFFFF';
  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const inputBg = isDark ? '#101114' : '#F8F9FA';
  const boxBg = isDark ? 'rgba(255, 255, 255, 0.04)' : '#F3F4F6';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const successCol = isDark ? '#00BD84' : '#00875F';
  const warnCol = isDark ? '#F5A524' : '#B26B00';

  const handleEnable2Fa = async () => {
    if (submitting) return;
    const codeErr = validateTotp6Only(totpCode);
    const mpinErr = validateCurrentMpin(mpin);
    setErrors({ totpCode: codeErr, mpin: mpinErr });
    setBanner(null);

    if (codeErr || mpinErr) {
      setBanner({ text: (codeErr || mpinErr)!, variant: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await enable2FaUser(
        {
          authenticator_code: totpCode.trim(),
          mpin: mpin.trim(),
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      const codes = Array.isArray(res?.data?.backup_codes) ? res.data.backup_codes : [];
      const msg = res?.message || 'Two-factor authentication enabled';

      await syncProfileState(activeToken);
      if (!mountedRef.current) return;

      setBackupCodes(codes);
      setBackupTitle(msg);
      setBanner(null);
      setView('backup_codes');
      onStatusChanged?.(true, msg);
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
        const lower = parsed.message.toLowerCase();
        if (lower.includes('mpin') || lower.includes('password')) {
          setErrors((prev) => ({ ...prev, mpin: msg }));
        } else {
          setErrors((prev) => ({ ...prev, totpCode: msg }));
        }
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
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleDisableStep1 = async () => {
    if (submitting) return;
    const mpinErr = validateCurrentMpin(mpin);
    setErrors({ mpin: mpinErr });
    setBanner(null);
    if (mpinErr) {
      setBanner({ text: mpinErr, variant: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const payload: Disable2FaStep1Request = {
        mpin: mpin.trim(),
        device_type: devicePayload.device_type,
        device_info: devicePayload.device_info,
      };

      const res = await disable2FaStep1(payload, activeToken);
      if (!mountedRef.current) return;

      if (res?.data?.otp_session_id) {
        setDisableStep1Payload(payload);
        setOtpSessionId(res.data.otp_session_id);
        setResendTimer(res.data.resend_after ?? 60);
        setEmailOtp('');
        setMobileOtp('');
        setDisableAuthCode('');
        setErrors({});
        setBanner({
          text: res.message || 'OTP sent to your registered email and mobile number',
          variant: 'success',
        });
        setView('disable_step2');
      } else {
        setBanner({
          text: res?.message || 'Unable to start 2FA disable flow.',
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
        setErrors({ mpin: msg });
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
          onAuthExpired: logout,
          showToast: (msg) => setBanner({ text: msg, variant: 'error' }),
        });
      } else {
        setBanner({ text: parsed.message, variant: 'error' });
      }
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleDisableStep2 = async () => {
    if (submitting) return;
    const eErr = validateOtpCode(emailOtp, 'email');
    const mErr = validateOtpCode(mobileOtp, 'mobile');
    const aErr = validateAuthenticatorCode(disableAuthCode);

    setErrors({ emailOtp: eErr, mobileOtp: mErr, disableAuthCode: aErr });
    setBanner(null);

    const firstErr = eErr || mErr || aErr;
    if (firstErr) {
      setBanner({ text: firstErr, variant: 'error' });
      return;
    }

    if (!otpSessionId || !disableStep1Payload) {
      setView('disable_step1');
      setBanner({ text: 'Session expired. Please start again.', variant: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await disable2FaStep2(
        {
          ...disableStep1Payload,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
          otp_session_id: otpSessionId,
          email_otp: emailOtp.trim(),
          mobile_otp: mobileOtp.trim(),
          authenticator_code: disableAuthCode.trim().toUpperCase(),
        },
        activeToken,
      );

      if (!mountedRef.current) return;
      const msg =
        res?.message ||
        'Two-factor authentication disabled. Withdrawals are locked for 24 hours.';
      const lockedUntil = res?.data?.withdraw_locked_until || null;
      setWithdrawLockedUntil(lockedUntil);
      await setWithdrawLock(lockedUntil);
      setSuccessMsg(msg);
      setBanner(null);

      await syncProfileState(activeToken);
      if (!mountedRef.current) return;

      if (lockedUntil) {
        onClose();
      } else {
        setView('disable_success');
      }
      onStatusChanged?.(false, msg, lockedUntil);
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
        return;
      }
      if (parsed.isOtpSessionExpired) {
        setView('disable_step1');
        setBanner({
          text: parsed.message || 'Session expired. Please start again.',
          variant: 'error',
        });
        return;
      }
      if (parsed.httpStatus === 401 && parsed.data) {
        if (parsed.data.email_otp_valid === false) {
          setErrors((prev) => ({ ...prev, emailOtp: 'Incorrect email OTP' }));
        }
        if (parsed.data.mobile_otp_valid === false) {
          setErrors((prev) => ({ ...prev, mobileOtp: 'Incorrect mobile OTP' }));
        }
        if (parsed.message.toLowerCase().includes('authenticator')) {
          setErrors((prev) => ({ ...prev, disableAuthCode: parsed.message }));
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
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleResendDisableOtps = async () => {
    if (resendTimer > 0 || resending || !otpSessionId) return;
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
          purpose: 'disable_2fa',
          channel: 'both',
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );
      if (!mountedRef.current) return;
      setResendTimer(res?.data?.resend_after ?? 60);
      setBanner({
        text: res?.message || 'OTP resent to your email and mobile number',
        variant: 'success',
      });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);
      if (parsed.httpStatus === 429 && typeof parsed.data?.retry_after === 'number') {
        setResendTimer(parsed.data.retry_after);
      }
      if (parsed.isAuthExpired) {
        await handleAuthExpired(parsed.message);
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

  const handleRegenerateBackupCodes = async () => {
    if (submitting) return;
    const mpinErr = validateCurrentMpin(mpin);
    const codeErr = validateTotp6Only(totpCode);
    setErrors({ mpin: mpinErr, totpCode: codeErr });
    setBanner(null);

    if (mpinErr || codeErr) {
      setBanner({ text: (mpinErr || codeErr)!, variant: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleAuthExpired('Session expired, please login again');
        return;
      }
      const res = await regenerate2FaBackupCodesUser(
        {
          mpin: mpin.trim(),
          authenticator_code: totpCode.trim(),
        },
        activeToken,
      );
      if (!mountedRef.current) return;
      const codes = Array.isArray(res?.data?.backup_codes) ? res.data.backup_codes : [];
      const msg = res?.message || 'New backup codes generated. Old codes no longer work.';
      setBackupCodes(codes);
      setBackupTitle(msg);
      setBanner(null);
      setView('backup_codes');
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
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleOpenAuthenticatorApp = async () => {
    const targetUrl =
      otpauthUrl ||
      (secretKey
        ? `otpauth://totp/MoonExchange?secret=${encodeURIComponent(secretKey)}&issuer=MoonExchange`
        : '');
    if (!targetUrl) return;

    try {
      await Linking.openURL(targetUrl);
      return;
    } catch {
      // No authenticator app installed to handle otpauth:// -> redirect to Store
    }

    const storeAppUrl =
      Platform.OS === 'ios'
        ? 'itms-apps://apps.apple.com/app/id388497605'
        : 'market://details?id=com.google.android.apps.authenticator2';
    const storeWebUrl =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/app/google-authenticator/id388497605'
        : 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2';

    try {
      await Linking.openURL(storeAppUrl);
    } catch {
      try {
        await Linking.openURL(storeWebUrl);
      } catch {
        setBanner({
          text: 'Could not open Authenticator app or store. Please copy the secret key manually.',
          variant: 'error',
        });
      }
    }
  };

  const handleShareText = async (content: string) => {
    try {
      await Share.share({ message: content });
    } catch {
      // User dismissed share sheet
    }
  };

  const qrSvg = useMemo(() => {
    const qrPayload = otpauthUrl || secretKey;
    if (!qrPayload) return null;
    try {
      return generateQrCodeSvg(qrPayload);
    } catch {
      return null;
    }
  }, [otpauthUrl, secretKey]);

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? `0${s}` : s}`;
  };

  const showBackInHeader =
    view === 'disable_step1' || view === 'disable_step2' || view === 'regen_form';

  const handleHeaderBack = () => {
    if (submitting) return;
    setBanner(null);
    setErrors({});
    if (view === 'disable_step2') setView('disable_step1');
    else setView('manage_menu');
  };

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (showBackInHeader) {
          handleHeaderBack();
        } else if (!submitting) {
          onClose();
        }
      }}
    >
      <AuthToast message={modalToast?.text ?? null} variant={modalToast?.variant ?? 'error'} />
      <SafeAreaView style={[styles.fullScreenRoot, { backgroundColor: pageBg }]} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          {...({ backgroundColor: pageBg } as any)}
        />

        {/* Full-Screen Top Header */}
        <View style={[styles.headerRow, { borderBottomColor: borderCol }]}>
          <TouchableOpacity
            style={[styles.navIconBtn, { backgroundColor: isDark ? '#16171B' : '#F3F4F6' }]}
            onPress={() => {
              if (showBackInHeader) handleHeaderBack();
              else if (!submitting) onClose();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          >
            <ArrowLeft size={19} color={text1} />
          </TouchableOpacity>

          <Text style={[styles.title, { color: text1 }]} numberOfLines={1}>
            {view === 'enable_form'
              ? 'Enable two-factor'
              : view === 'backup_codes'
                ? 'Save backup codes'
                : view === 'manage_menu'
                  ? 'Two-factor authentication'
                  : view === 'regen_form'
                    ? 'Regenerate backup codes'
                    : view === 'disable_success'
                      ? '2FA disabled'
                      : 'Disable two-factor'}
          </Text>

          <TouchableOpacity
            style={[styles.navIconBtn, { backgroundColor: isDark ? '#16171B' : '#F3F4F6' }]}
            onPress={() => {
              if (!submitting) onClose();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          >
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
            {/* 1. ENABLE 2FA FORM (/user/2fa/setup + /user/2fa/enable) */}
            {view === 'enable_form' && (
              <View>
                <Text style={[styles.desc, { color: text2 }]}>
                  Add the setup key below into Google Authenticator or Authy, then enter the 6-digit code and your 4-digit MPIN.
                </Text>

                <View style={[styles.secretBox, { backgroundColor: boxBg, borderColor: borderCol }]}>
                  <View style={styles.secretTopRow}>
                    <Text style={[styles.label, { color: text3, marginBottom: 0 }]}>
                      SETUP KEY {setupExpiresLeft > 0 ? `· EXPIRES ${formatMmSs(setupExpiresLeft)}` : ''}
                    </Text>
                    <TouchableOpacity
                      onPress={fetchSetupSecret}
                      disabled={setupLoading}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <RefreshCw size={12} color="#3E63DD" />
                      <Text style={{ color: '#3E63DD', fontSize: 11, fontWeight: '700' }}>
                        New key
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {setupLoading ? (
                    <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                      <ActivityIndicator size="small" color="#3E63DD" />
                    </View>
                  ) : (
                    <>
                      {!!qrSvg && (
                        <View style={styles.qrWrapper}>
                          <View style={styles.qrWhiteBox}>
                            <Svg
                              width={156}
                              height={156}
                              viewBox={`-4 -4 ${qrSvg.size + 8} ${qrSvg.size + 8}`}
                            >
                              <Path d={qrSvg.path} fill="#000000" />
                            </Svg>
                          </View>
                          <Text style={[styles.qrCaption, { color: text3 }]}>
                            Scan with Google Authenticator or Authy
                          </Text>
                        </View>
                      )}

                      <Text selectable style={[styles.secretValue, { color: text1 }]}>
                        {secretKey || 'Unable to load secret key'}
                      </Text>
                      <View style={styles.secretActionsRow}>
                        {!!secretKey && (
                          <TouchableOpacity
                            style={[styles.chipActionBtn, { borderColor: borderCol }]}
                            onPress={() => handleShareText(secretKey)}
                            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <Share2 size={12} color={text1} />
                            <Text style={[styles.chipActionText, { color: text1 }]}>
                              Copy / Share key
                            </Text>
                          </TouchableOpacity>
                        )}
                        {!!(otpauthUrl || secretKey) && (
                          <TouchableOpacity
                            style={[styles.chipActionBtn, { borderColor: '#3E63DD' }]}
                            onPress={handleOpenAuthenticatorApp}
                            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <ExternalLink size={12} color="#3E63DD" />
                            <Text style={[styles.chipActionText, { color: '#3E63DD' }]}>
                              Open Authenticator
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </>
                  )}
                </View>

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  6-DIGIT AUTHENTICATOR CODE
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.totpCode ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <ShieldCheck size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={totpCode}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setTotpCode(d);
                      if (errors.totpCode) {
                        setErrors((prev) => ({ ...prev, totpCode: validateTotp6Only(d) }));
                      }
                    }}
                    placeholder="123456"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    maxLength={6}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 150);
                    }}
                  />
                </View>
                {!!errors.totpCode && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.totpCode}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  ACCOUNT MPIN
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.mpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={mpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setMpin(digits);
                      if (errors.mpin) {
                        setErrors((prev) => ({
                          ...prev,
                          mpin: validateCurrentMpin(digits),
                        }));
                      }
                    }}
                    placeholder="Enter 4-digit MPIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showMpin}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 150);
                    }}
                  />
                  <TouchableOpacity onPress={() => setShowMpin((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showMpin ? (
                      <EyeOff size={17} color={text3} />
                    ) : (
                      <Eye size={17} color={text3} />
                    )}
                  </TouchableOpacity>
                </View>
                {!!errors.mpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.mpin}</Text>
                )}

                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { borderColor: borderCol }]}
                    onPress={onClose}
                    disabled={submitting}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.cancelBtnText, { color: text2 }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.primaryBtnFlex}
                    onPress={handleEnable2Fa}
                    disabled={submitting || setupLoading}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Enable 2FA</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 2. BACKUP CODES VIEW */}
            {view === 'backup_codes' && (
              <View>
                <View style={styles.centerHero}>
                  <View style={styles.successIconWrap}>
                    <CheckCircle2 size={28} color={successCol} />
                  </View>
                  <Text style={[styles.heroTitle, { color: text1 }]}>{backupTitle}</Text>
                  <Text style={[styles.desc, { color: text2, textAlign: 'center', marginTop: 6 }]}>
                    Save these one-time backup codes in a safe place. Each code can be used once if you lose your authenticator app.
                  </Text>
                </View>

                <View style={[styles.codesGrid, { backgroundColor: boxBg, borderColor: borderCol }]}>
                  {backupCodes.map((code) => (
                    <View key={code} style={[styles.codePill, { borderColor: borderCol }]}>
                      <Text selectable style={[styles.codePillText, { color: text1 }]}>
                        {code}
                      </Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.secondaryFullBtn, { borderColor: borderCol }]}
                  onPress={() => handleShareText(backupCodes.join('\n'))}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Share2 size={15} color={text1} style={{ marginRight: 8 }} />
                  <Text style={[styles.secondaryFullBtnText, { color: text1 }]}>
                    Save / Share backup codes
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.primaryFullBtn} onPress={onClose} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.primaryBtnText}>I have saved them</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 3. MANAGE 2FA MENU */}
            {view === 'manage_menu' && (
              <View>
                <View style={[styles.statusSummaryBox, { backgroundColor: 'rgba(0, 189, 132, 0.10)', borderColor: 'rgba(0, 189, 132, 0.30)' }]}>
                  <ShieldCheck size={18} color={successCol} style={{ marginRight: 10 }} />
                  <Text style={{ color: text1, fontSize: 13, fontWeight: '600', flex: 1 }}>
                    Two-factor authentication is currently ON.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.menuOptionCard, { backgroundColor: boxBg, borderColor: borderCol }]}
                  activeOpacity={0.75}
                  onPress={() => {
                    setMpin('');
                    setTotpCode('');
                    setErrors({});
                    setBanner(null);
                    setView('regen_form');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  <KeyRound size={18} color="#3E63DD" style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.menuOptionTitle, { color: text1 }]}>
                      Regenerate backup codes
                    </Text>
                    <Text style={[styles.menuOptionSub, { color: text3 }]}>
                      Generate 10 new backup codes and invalidate old ones.
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.menuOptionCard, { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.30)' }]}
                  activeOpacity={0.75}
                  onPress={() => {
                    setMpin('');
                    setErrors({});
                    setBanner(null);
                    setView('disable_step1');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  <ShieldOff size={18} color={dangerCol} style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.menuOptionTitle, { color: dangerCol }]}>
                      Disable two-factor authentication
                    </Text>
                    <Text style={[styles.menuOptionSub, { color: text3 }]}>
                      Requires 4-digit MPIN, email + mobile OTPs & authenticator code. Pauses withdrawals for 24h.
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryFullBtn, { borderColor: borderCol, marginTop: 14 }]}
                  onPress={onClose}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.secondaryFullBtnText, { color: text2 }]}>Close</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 4. REGENERATE BACKUP CODES (/user/2fa/backup-codes) */}
            {view === 'regen_form' && (
              <View>
                <Text style={[styles.desc, { color: text2 }]}>
                  Enter your 4-digit MPIN and a fresh 6-digit TOTP from your authenticator app (backup codes cannot be used here).
                </Text>

                <Text style={[styles.label, { color: text3, marginTop: 10 }]}>ACCOUNT MPIN</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.mpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={mpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setMpin(digits);
                      if (errors.mpin) {
                        setErrors((p) => ({ ...p, mpin: validateCurrentMpin(digits) }));
                      }
                    }}
                    placeholder="4-digit MPIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showMpin}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                  />
                  <TouchableOpacity onPress={() => setShowMpin((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showMpin ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.mpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.mpin}</Text>
                )}

                <Text style={[styles.label, { color: text3, marginTop: 14 }]}>
                  6-DIGIT AUTHENTICATOR CODE (TOTP ONLY)
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.totpCode ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <ShieldCheck size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={totpCode}
                    onChangeText={(text) => {
                      const d = text.replace(/[^0-9]/g, '').slice(0, 6);
                      setTotpCode(d);
                      if (errors.totpCode) {
                        setErrors((p) => ({ ...p, totpCode: validateTotp6Only(d) }));
                      }
                    }}
                    placeholder="123456"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    maxLength={6}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 150);
                    }}
                  />
                </View>
                {!!errors.totpCode && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.totpCode}</Text>
                )}

                <TouchableOpacity
                  style={styles.primaryFullBtn}
                  onPress={handleRegenerateBackupCodes}
                  disabled={submitting}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Generate New Backup Codes</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* 5. DISABLE 2FA STEP 1 (/user/2fa/disable) */}
            {view === 'disable_step1' && (
              <View>
                <SecurityWithdrawalWarning message="Disabling two-factor authentication lowers your account security and will disable withdrawals for 24 hours." />

                <Text style={[styles.desc, { color: text2 }]}>
                  Confirm your 4-digit MPIN to receive verification OTPs on your registered email and mobile number.
                </Text>

                <Text style={[styles.label, { color: text3, marginTop: 12 }]}>ACCOUNT MPIN</Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.mpin ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <Lock size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.input, { color: text1 }]}
                    value={mpin}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
                      setMpin(digits);
                      if (errors.mpin) {
                        setErrors((p) => ({ ...p, mpin: validateCurrentMpin(digits) }));
                      }
                    }}
                    placeholder="Enter 4-digit MPIN"
                    placeholderTextColor={text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showMpin}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollViewRef.current?.scrollToEnd({ animated: true });
                      }, 150);
                    }}
                  />
                  <TouchableOpacity onPress={() => setShowMpin((p) => !p)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {showMpin ? <EyeOff size={17} color={text3} /> : <Eye size={17} color={text3} />}
                  </TouchableOpacity>
                </View>
                {!!errors.mpin && (
                  <Text style={[styles.errText, { color: dangerCol }]}>{errors.mpin}</Text>
                )}

                <TouchableOpacity
                  style={[styles.primaryFullBtn, { backgroundColor: dangerCol }]}
                  onPress={handleDisableStep1}
                  disabled={submitting}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Send Verification OTPs</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* 6. DISABLE 2FA STEP 2 (/user/2fa/disable) */}
            {view === 'disable_step2' && (
              <View>
                <SecurityWithdrawalWarning message="Confirming 2FA removal will immediately disable withdrawals for 24 hours." />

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

                <Text style={[styles.label, { color: text3, marginTop: 12 }]}>MOBILE OTP (6 DIGITS)</Text>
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

                <Text style={[styles.label, { color: text3, marginTop: 12 }]}>
                  AUTHENTICATOR OR BACKUP CODE
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    {
                      backgroundColor: inputBg,
                      borderColor: errors.disableAuthCode ? dangerCol : borderCol,
                    },
                  ]}
                >
                  <ShieldCheck size={16} color={text3} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.otpInput, { color: text1 }]}
                    value={disableAuthCode}
                    onChangeText={(text) => {
                      setDisableAuthCode(text.toUpperCase());
                      if (errors.disableAuthCode) {
                        setErrors((p) => ({ ...p, disableAuthCode: null }));
                      }
                    }}
                    placeholder="123456 or XXXX-XXXX"
                    placeholderTextColor={text3}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={9}
                  />
                </View>
                {!!errors.disableAuthCode && (
                  <Text style={[styles.errText, { color: dangerCol }]}>
                    {errors.disableAuthCode}
                  </Text>
                )}

                <View style={styles.resendRow}>
                  {resendTimer > 0 ? (
                    <Text style={{ color: text3, fontSize: 12 }}>
                      Resend OTPs in 0:{resendTimer < 10 ? `0${resendTimer}` : resendTimer}
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleResendDisableOtps} disabled={resending} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={{ color: '#3E63DD', fontSize: 12, fontWeight: '700' }}>
                        {resending ? 'Sending...' : 'Resend OTPs'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={[styles.primaryFullBtn, { backgroundColor: dangerCol }]}
                  onPress={handleDisableStep2}
                  disabled={submitting}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Disable 2FA</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* 7. DISABLE SUCCESS */}
            {view === 'disable_success' && (
              <View style={styles.centerHero}>
                <View style={[styles.successIconWrap, { backgroundColor: 'rgba(245, 165, 36, 0.14)' }]}>
                  <ShieldOff size={28} color={warnCol} />
                </View>
                <Text style={[styles.heroTitle, { color: text1 }]}>Two-factor turned off</Text>
                <Text style={[styles.desc, { color: text2, textAlign: 'center', marginTop: 6 }]}>
                  {successMsg}
                </Text>
                {!!withdrawLockedUntil && (
                  <View style={[styles.lockNoteBox, { borderColor: 'rgba(245, 165, 36, 0.35)' }]}>
                    <Clock size={14} color={warnCol} style={{ marginRight: 6 }} />
                    <Text style={{ color: text2, fontSize: 11.5, flex: 1 }}>
                      Withdrawals locked until {withdrawLockedUntil}
                    </Text>
                  </View>
                )}
                <TouchableOpacity style={[styles.primaryFullBtn, { width: '100%' }]} onPress={onClose} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.primaryBtnText}>Done</Text>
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
  fullScreenRoot: {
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
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 12,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  secretBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  secretTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  qrWrapper: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  qrWhiteBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCaption: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 6,
  },
  secretValue: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  secretActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  chipActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActionText: {
    fontSize: 11.5,
    fontWeight: '600',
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
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  primaryBtnFlex: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#3E63DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryFullBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#3E63DD',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryFullBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  secondaryFullBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  centerHero: {
    alignItems: 'center',
    marginBottom: 12,
  },
  successIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(0, 189, 132, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  codesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  codePill: {
    width: '48%',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  codePillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  statusSummaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  menuOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  menuOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  menuOptionSub: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 3,
  },
  resendRow: {
    alignItems: 'flex-end',
    marginTop: 10,
  },
  lockNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 165, 36, 0.08)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 12,
    width: '100%',
  },
});

