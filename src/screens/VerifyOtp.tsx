import React, { useState, useRef, useEffect } from 'react';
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
  ToastAndroid,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, ShieldCheck, Mail, Phone } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  forgotMpinStep2,
  ForgotMpinStep1Request,
  getDevicePayload,
  getOptionalFcmToken,
  loginStep2,
  LoginStep1Request,
  parseGatewayError,
  sendOtp,
  signupStep2,
  SignupStep1Request,
  validateAuthenticatorCode,
  validateOtpCode,
} from '../services/authApiService';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

function createEmptyOtp(): string[] {
  return ['', '', '', '', '', ''];
}

export default function VerifyOtp({ navigation, route }: any) {
  const { setAuthenticatedSession } = useAuth();

  const purpose: 'signup' | 'login' | 'forgot_mpin' =
    route?.params?.purpose === 'signup'
      ? 'signup'
      : route?.params?.purpose === 'forgot_mpin'
        ? 'forgot_mpin'
        : 'login';
  const isLoginMode = purpose === 'login';
  const isForgotMpinMode = purpose === 'forgot_mpin';
  const forgotMethod: 'phone' | 'email' =
    route?.params?.forgotMethod === 'email' ? 'email' : 'phone';
  const isSingleOtpMode = isLoginMode || isForgotMpinMode;
  const singleOtpChannel: 'mobile' | 'email' =
    isForgotMpinMode && forgotMethod === 'email' ? 'email' : 'mobile';

  const otpSessionId: string = route?.params?.otpSessionId || '';
  const initialTwoFaRequired: boolean = Boolean(route?.params?.twoFaRequired);
  const emailMasked: string = route?.params?.emailMasked || route?.params?.step1Payload?.email || 'your email';
  const mobileMasked: string =
    route?.params?.mobileMasked ||
    (route?.params?.phone
      ? `+91 ${route.params.phone}`
      : route?.params?.step1Payload?.phone
        ? `+91 ${route.params.step1Payload.phone}`
        : 'your mobile');
  const step1Payload: SignupStep1Request | LoginStep1Request | ForgotMpinStep1Request | undefined =
    route?.params?.step1Payload;
  const loginPhone: string | undefined =
    route?.params?.phone ||
    (step1Payload && 'phone' in step1Payload ? step1Payload.phone : undefined);
  const identifierLabel: string =
    route?.params?.identifierLabel ||
    (singleOtpChannel === 'email' ? emailMasked : mobileMasked);
  const displayName: string | undefined = route?.params?.displayName;

  const [emailOtp, setEmailOtp] = useState<string[]>(createEmptyOtp());
  const [mobileOtp, setMobileOtp] = useState<string[]>(createEmptyOtp());
  const [authenticatorCode, setAuthenticatorCode] = useState('');
  const [show2FaField, setShow2FaField] = useState(initialTwoFaRequired);

  const [focusedGroup, setFocusedGroup] = useState<'email' | 'mobile' | '2fa' | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  const [emailOtpError, setEmailOtpError] = useState<string | null>(null);
  const [mobileOtpError, setMobileOtpError] = useState<string | null>(null);
  const [authCodeError, setAuthCodeError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const [timer, setTimer] = useState<number>(
    typeof route?.params?.resendAfter === 'number' ? route.params.resendAfter : 60,
  );
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emailInputsRef = useRef<any[]>([]);
  const mobileInputsRef = useRef<any[]>([]);

  const showToast = (msg: string, variant: ToastVariant = 'error') => {
    setToastMsg(msg);
    setToastVariant(variant);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 4200);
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

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleDigitChange = (
    group: 'email' | 'mobile',
    rawValue: string,
    index: number,
  ) => {
    const digitsOnly = rawValue.replace(/[^0-9]/g, '');
    const currentArr = group === 'email' ? [...emailOtp] : [...mobileOtp];
    const setArr = group === 'email' ? setEmailOtp : setMobileOtp;
    const refs = group === 'email' ? emailInputsRef : mobileInputsRef;

    if (group === 'email') setEmailOtpError(null);
    else setMobileOtpError(null);
    setGeneralError(null);

    if (digitsOnly.length > 1) {
      const sliced = digitsOnly.slice(0, 6).split('');
      const updated = createEmptyOtp();
      for (let i = 0; i < 6; i++) {
        updated[i] = sliced[i] || currentArr[i] || '';
      }
      setArr(updated);
      const nextFocus = Math.min(sliced.length, 5);
      refs.current[nextFocus]?.focus();
      return;
    }

    currentArr[index] = digitsOnly;
    setArr(currentArr);

    if (digitsOnly && index < 5) {
      refs.current[index + 1]?.focus();
    } else if (digitsOnly && group === 'email' && index === 5) {
      mobileInputsRef.current[0]?.focus();
    }
  };

  const handleKeyPress = (group: 'email' | 'mobile', e: any, index: number) => {
    const arr = group === 'email' ? emailOtp : mobileOtp;
    const refs = group === 'email' ? emailInputsRef : mobileInputsRef;
    if (e.nativeEvent.key === 'Backspace' && !arr[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const emailCode = emailOtp.join('');
  const mobileCode = mobileOtp.join('');
  const singleOtpCode = singleOtpChannel === 'email' ? emailCode : mobileCode;
  const isOtpReady =
    (isSingleOtpMode
      ? singleOtpCode.length === 6
      : emailCode.length === 6 && mobileCode.length === 6) &&
    (!show2FaField || authenticatorCode.trim().length >= 6);

  const handleVerify = async () => {
    if (loading) return;

    const eErr =
      !isSingleOtpMode || singleOtpChannel === 'email'
        ? validateOtpCode(emailCode, 'email')
        : null;
    const mErr =
      !isSingleOtpMode || singleOtpChannel === 'mobile'
        ? validateOtpCode(mobileCode, 'mobile')
        : null;
    const aErr = show2FaField ? validateAuthenticatorCode(authenticatorCode) : null;

    setEmailOtpError(eErr);
    setMobileOtpError(mErr);
    setAuthCodeError(aErr);
    setGeneralError(null);

    const firstError = eErr || mErr || aErr;
    if (firstError) {
      showToast(firstError, 'error');
      return;
    }

    if (!otpSessionId || (!isLoginMode && !step1Payload)) {
      showToast('Session expired. Please start again.', 'error');
      navigation.goBack();
      return;
    }

    const devicePayload = getDevicePayload();
    const fcmToken = isForgotMpinMode ? null : await getOptionalFcmToken();

    try {
      setLoading(true);
      if (isForgotMpinMode) {
        const res = await forgotMpinStep2({
          ...(step1Payload as ForgotMpinStep1Request),
          otp_session_id: otpSessionId,
          ...(forgotMethod === 'phone'
            ? { step: 2, mobile_otp: mobileCode }
            : { email_otp: emailCode }),
          ...(show2FaField && authenticatorCode.trim()
            ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
            : {}),
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        });

        const resetToken =
          res?.data?.reset_token || (res as any)?.reset_token || '';
        if (resetToken) {
          const successMsg = res.message || 'OTP verified successfully';
          if (Platform.OS === 'android') {
            ToastAndroid.show(successMsg, ToastAndroid.SHORT);
          }
          showToast(successMsg, 'success');
          navigation.navigate('NewMpin', {
            otpSessionId,
            resetToken,
            step1Payload,
            forgotMethod,
            identifierLabel,
            twoFaRequired: Boolean(res?.data?.two_fa_required ?? initialTwoFaRequired),
            initialMessage: successMsg,
            initialMessageVariant: 'success',
          });
        } else {
          showToast(
            res?.message || 'OTP verification failed. Please try again.',
            'error',
          );
        }
      } else if (purpose === 'signup') {
        const res = await signupStep2({
          ...(step1Payload as SignupStep1Request),
          ...(fcmToken ? { fcm_token: fcmToken } : {}),
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
          otp_session_id: otpSessionId,
          email_otp: emailCode,
          mobile_otp: mobileCode,
        });

        const hasSignupSuccess =
          res?.status === '1' || Boolean(res?.data?.token || res?.data?.user_id);
        if (hasSignupSuccess) {
          const successMsg =
            res?.message || 'Account created successfully. Please log in.';
          if (Platform.OS === 'android') {
            ToastAndroid.show(successMsg, ToastAndroid.SHORT);
          }
          showToast(successMsg, 'success');
          navigation.reset({
            index: 1,
            routes: [
              { name: 'Welcome' },
              {
                name: 'Login',
                params: {
                  initialMessage: successMsg,
                  initialMessageVariant: 'success',
                },
              },
            ],
          });
        } else {
          showToast(res?.message || 'Verification failed. Please try again.', 'error');
        }
      } else {
        const res = await loginStep2({
          otp_session_id: otpSessionId,
          mobile_otp: mobileCode,
          ...(show2FaField && authenticatorCode.trim()
            ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
            : {}),
          ...(fcmToken ? { fcm_token: fcmToken } : {}),
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        });

        const token = res?.data?.token;
        const userId = res?.data?.user_id;
        if (token && userId) {
          await setAuthenticatedSession({
            token,
            userId,
            phone: loginPhone ? `+91 ${loginPhone}` : undefined,
          });
          const successMsg = res.message || 'Login successful';
          if (Platform.OS === 'android') {
            ToastAndroid.show(successMsg, ToastAndroid.SHORT);
          }
          showToast(successMsg, 'success');
          navigation.reset({
            index: 0,
            routes: [{ name: 'MainTabs' }],
          });
        } else {
          showToast(res?.message || 'Verification failed. Please try again.', 'error');
        }
      }
    } catch (error: any) {
      const parsed = parseGatewayError(error);

      if (parsed.isOtpSessionExpired || parsed.isAuthExpired) {
        showToast(parsed.message || 'Session expired. Please start again.', 'error');
        setTimeout(() => {
          navigation.goBack();
        }, 900);
        return;
      }

      if (
        parsed.message === 'Authenticator code is required' ||
        parsed.message.toLowerCase().includes('authenticator')
      ) {
        setShow2FaField(true);
        setAuthCodeError(parsed.message);
        showToast(parsed.message, 'error');
        return;
      }

      if (parsed.httpStatus === 401) {
        if (parsed.data?.email_otp_valid === false) {
          setEmailOtpError('Incorrect email OTP');
        }
        if (parsed.data?.mobile_otp_valid === false) {
          setMobileOtpError('Incorrect mobile OTP');
        }
        const extra =
          parsed.data?.remaining_attempts != null
            ? ` (${parsed.data.remaining_attempts} attempts left)`
            : '';
        const msg = `${parsed.message}${extra}`;
        if (isSingleOtpMode) {
          if (singleOtpChannel === 'email') setEmailOtpError(msg);
          else setMobileOtpError(msg);
        } else {
          setGeneralError(msg);
        }
        showToast(msg, 'error');
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => {
            setGeneralError(msg);
            showToast(msg, 'error');
          },
        });
      } else {
        setGeneralError(parsed.message);
        showToast(parsed.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0 || resending || !otpSessionId) return;

    const devicePayload = getDevicePayload();
    const resendChannel = isSingleOtpMode ? singleOtpChannel : 'both';
    try {
      setResending(true);
      let res;
      try {
        res = await sendOtp({
          otp_session_id: otpSessionId,
          purpose,
          channel: resendChannel,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        });
      } catch (firstErr: any) {
        const firstParsed = parseGatewayError(firstErr);
        if (
          isForgotMpinMode &&
          firstParsed.httpStatus === 400 &&
          firstParsed.message.toLowerCase().includes('purpose')
        ) {
          res = await sendOtp({
            otp_session_id: otpSessionId,
            purpose: 'forgot_password',
            channel: resendChannel,
            device_type: devicePayload.device_type,
            device_info: devicePayload.device_info,
          });
        } else {
          throw firstErr;
        }
      }
      setTimer(res?.data?.resend_after ?? 60);
      setEmailOtp(createEmptyOtp());
      setMobileOtp(createEmptyOtp());
      setEmailOtpError(null);
      setMobileOtpError(null);
      setGeneralError(null);
      if (isSingleOtpMode && singleOtpChannel === 'mobile') {
        mobileInputsRef.current[0]?.focus();
      } else {
        emailInputsRef.current[0]?.focus();
      }
      showToast(
        res?.message ||
        (isSingleOtpMode
          ? singleOtpChannel === 'email'
            ? 'OTP resent to your email address'
            : 'OTP resent to your mobile number'
          : 'OTP resent to your email and mobile number'),
        'success',
      );
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.httpStatus === 429 && typeof parsed.data?.retry_after === 'number') {
        setTimer(parsed.data.retry_after);
      }
      if (parsed.isOtpSessionExpired || parsed.isAuthExpired) {
        showToast(parsed.message || 'Session expired. Please start again.', 'error');
        setTimeout(() => {
          navigation.goBack();
        }, 900);
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        showToast(parsed.message, 'error');
      }
    } finally {
      setResending(false);
    }
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  const renderOtpGroup = (
    group: 'email' | 'mobile',
    values: string[],
    errorText: string | null,
    refs: React.MutableRefObject<any[]>,
  ) => (
    <View style={styles.otpGroupContainer}>
      <View style={styles.otpRow}>
        {values.map((digit, index) => {
          const isCurrentFocused = focusedGroup === group && focusedIndex === index;
          const isDigitFilled = digit.length > 0;
          const hasGroupError = Boolean(errorText);

          return (
            <View
              key={`${group}-${index}`}
              style={[
                styles.otpBox,
                isCurrentFocused && styles.otpBoxFocused,
                isDigitFilled && !hasGroupError && styles.otpBoxFilled,
                hasGroupError && styles.otpBoxError,
              ]}
            >
              <TextInput
                ref={(ref) => {
                  refs.current[index] = ref;
                }}
                style={[styles.otpInput, hasGroupError && styles.otpInputError]}
                value={digit}
                onChangeText={(val) => handleDigitChange(group, val, index)}
                onKeyPress={(e) => handleKeyPress(group, e, index)}
                onFocus={() => {
                  setFocusedGroup(group);
                  setFocusedIndex(index);
                }}
                onBlur={() => setFocusedGroup(null)}
                keyboardType="number-pad"
                autoComplete="off"
                textContentType="none"
                importantForAutofill="no"
                maxLength={6}
                selectTextOnFocus
              />
            </View>
          );
        })}
      </View>
      {!!errorText && <Text style={styles.errorText}>{errorText}</Text>}
    </View>
  );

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
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              isSingleOtpMode && styles.scrollContentSingle,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.headerSection, isSingleOtpMode && styles.headerSectionCentered]}>
              <Text style={[styles.titleVerify, isSingleOtpMode && styles.textCentered]}>Verify</Text>
              <Text style={[styles.titleOtp, isSingleOtpMode && styles.textCentered]}>
                {isSingleOtpMode ? 'OTP' : 'OTPs'}
              </Text>
              <Text style={[styles.subtitle, isSingleOtpMode && styles.subtitleCentered]}>
                {isSingleOtpMode ? (
                  <>
                    Enter the 6-digit code sent to{' '}
                    <Text style={styles.phoneHighlight}>{identifierLabel}</Text>.
                  </>
                ) : (
                  'Enter the 6-digit codes sent to your email and mobile number to continue.'
                )}
              </Text>
            </View>

            {isSingleOtpMode ? (
              singleOtpChannel === 'email'
                ? renderOtpGroup('email', emailOtp, emailOtpError, emailInputsRef)
                : renderOtpGroup('mobile', mobileOtp, mobileOtpError, mobileInputsRef)
            ) : (
              <>
                <View style={styles.channelLabelRow}>
                  <Mail size={14} color={colors.accent} style={{ marginRight: 6 }} />
                  <Text style={styles.channelLabel}>
                    EMAIL OTP · <Text style={styles.phoneHighlight}>{emailMasked}</Text>
                  </Text>
                </View>
                {renderOtpGroup('email', emailOtp, emailOtpError, emailInputsRef)}

                <View style={[styles.channelLabelRow, { marginTop: 10 }]}>
                  <Phone size={14} color={colors.accent} style={{ marginRight: 6 }} />
                  <Text style={styles.channelLabel}>
                    MOBILE OTP · <Text style={styles.phoneHighlight}>{mobileMasked}</Text>
                  </Text>
                </View>
                {renderOtpGroup('mobile', mobileOtp, mobileOtpError, mobileInputsRef)}
              </>
            )}

            {show2FaField && (
              <View style={styles.twoFaSection}>
                <View style={styles.channelLabelRow}>
                  <ShieldCheck size={14} color={colors.accent} style={{ marginRight: 6 }} />
                  <Text style={styles.channelLabel}>AUTHENTICATOR / BACKUP CODE (2FA)</Text>
                </View>
                <View
                  style={[
                    styles.authInputBox,
                    focusedGroup === '2fa' && styles.authInputBoxFocused,
                    Boolean(authCodeError) && styles.otpBoxError,
                  ]}
                >
                  <TextInput
                    style={styles.authInput}
                    value={authenticatorCode}
                    onChangeText={(text) => {
                      setAuthenticatorCode(text.toUpperCase());
                      if (authCodeError) setAuthCodeError(null);
                    }}
                    placeholder="6-digit TOTP or XXXX-XXXX"
                    placeholderTextColor={colors.text3}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={9}
                    onFocus={() => setFocusedGroup('2fa')}
                    onBlur={() => setFocusedGroup(null)}
                  />
                </View>
                {!!authCodeError && <Text style={styles.errorText}>{authCodeError}</Text>}
              </View>
            )}

            {!!generalError && <Text style={styles.errorText}>{generalError}</Text>}

            <TouchableOpacity
              style={[
                styles.verifyBtn,
                isOtpReady ? styles.verifyBtnActive : styles.verifyBtnDisabled,
              ]}
              onPress={handleVerify}
              disabled={loading}
              activeOpacity={0.85}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.text1} />
              ) : (
                <>
                  <Text
                    style={[
                      styles.verifyBtnText,
                      isOtpReady ? styles.verifyTextActive : styles.verifyTextDisabled,
                    ]}
                  >
                    {purpose === 'signup' ? 'Verify & Create Account' : 'Verify'}
                  </Text>
                  <ArrowRight
                    size={16}
                    color={isOtpReady ? colors.text1 : colors.text3}
                    style={{ marginLeft: 6 }}
                  />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.resendSection}>
              {timer > 0 ? (
                <Text style={styles.resendTimerText}>
                  Resend available in{' '}
                  <Text style={styles.timerBold}>
                    0:{timer < 10 ? `0${timer}` : timer}
                  </Text>
                  .{' '}
                  <Text style={styles.resendDisabledText}>Resend OTP</Text>
                </Text>
              ) : (
                <View style={styles.resendReadyRow}>
                  <Text style={styles.resendTimerText}>
                    {isSingleOtpMode ? "Didn't get the code? " : "Didn't get the codes? "}
                  </Text>
                  <TouchableOpacity onPress={handleResend} disabled={resending} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.resendActiveText}>
                      {resending ? 'Sending...' : isSingleOtpMode ? 'Resend OTP' : 'Resend OTPs'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 32,
    paddingBottom: 28,
  },
  scrollContentSingle: {
    justifyContent: 'flex-start',
    paddingTop: 64,
    paddingBottom: 28,
  },
  // scrollContentSingle: {
  //   justifyContent: 'flex-start',
  //   paddingTop: 64,
  //   paddingBottom: 28,
  // },
  headerSection: {
    marginBottom: 22,
  },
  headerSectionCentered: {
    alignItems: 'center',
    marginBottom: 20,
  },
  titleVerify: {
    color: colors.text1,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  titleOtp: {
    color: colors.accent,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  textCentered: {
    textAlign: 'center',
  },
  subtitle: {
    color: colors.text2,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 10,
    maxWidth: width * 0.9,
  },
  subtitleCentered: {
    textAlign: 'center',
  },
  channelLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  channelLabel: {
    color: colors.text3,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  phoneHighlight: {
    color: colors.text1,
    fontWeight: '700',
  },
  otpGroupContainer: {
    marginBottom: 6,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  otpBox: {
    width: (width - 36 - 40) / 6,
    height: 54,
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFocused: {
    borderColor: colors.accent,
  },
  otpBoxFilled: {
    borderColor: colors.accent,
    backgroundColor: colors.bg2,
  },
  otpBoxError: {
    borderColor: colors.neg,
    backgroundColor: colors.negSoft,
  },
  otpInput: {
    color: colors.text1,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
    height: '100%',
    padding: 0,
  },
  otpInputError: {
    color: colors.neg,
  },
  twoFaSection: {
    marginTop: 12,
    marginBottom: 4,
  },
  authInputBox: {
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.lg,
    height: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  authInputBoxFocused: {
    borderColor: colors.accent,
  },
  authInput: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 1.5,
    padding: 0,
  },
  errorText: {
    color: colors.neg,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
    marginTop: 2,
  },
  verifyBtn: {
    height: 52,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  verifyBtnDisabled: {
    backgroundColor: colors.bg2,
  },
  verifyBtnActive: {
    backgroundColor: colors.accent,
  },
  verifyBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  verifyTextDisabled: {
    color: colors.text3,
  },
  verifyTextActive: {
    color: colors.text1,
  },
  resendSection: {
    alignItems: 'center',
    marginTop: 20,
  },
  resendTimerText: {
    color: colors.text2,
    fontSize: 12,
    fontWeight: '400',
  },
  timerBold: {
    color: colors.text1,
    fontWeight: '600',
  },
  resendDisabledText: {
    color: colors.text3,
  },
  resendReadyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resendActiveText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
});
