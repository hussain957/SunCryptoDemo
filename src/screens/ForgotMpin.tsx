import React, { useEffect, useRef, useState } from 'react';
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
import { ArrowLeft, Mail, Phone, ArrowRight } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import SecurityWithdrawalWarning from '../components/SecurityWithdrawalWarning';
import {
  forgotMpinStep1,
  ForgotMpinStep1Request,
  getDevicePayload,
  normalizeEmailInput,
  normalizeIndianPhoneInput,
  parseGatewayError,
  validateEmail,
  validateIndianPhone,
} from '../services/authApiService';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

/* ============================================================================
 * Forgot MPIN (commented out — backend API is not available yet)
 * When /user/forgot-mpin is ready, restore MPIN-specific screen here.
 *
 * export default function ForgotMpinLegacy({ navigation }: any) {
 *   const [identifier, setIdentifier] = useState('');
 *   ...
 *   <Text style={styles.titleForgot}>Forgot</Text>
 *   <Text style={styles.titleMpin}>MPIN</Text>
 * }
 * ============================================================================ */

export default function ForgotMpin({ navigation, route }: any) {
  const initialMethod: 'phone' | 'email' =
    route?.params?.initialMethod === 'email' ? 'email' : 'phone';

  const [method, setMethod] = useState<'phone' | 'email'>(initialMethod);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [identifierError, setIdentifierError] = useState<string | null>(null);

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
    }, 4200);
  };

  useEffect(() => {
    const initialMsg = route?.params?.initialMessage;
    const initialVar: ToastVariant = route?.params?.initialMessageVariant || 'error';
    if (typeof initialMsg === 'string' && initialMsg.trim().length > 0) {
      showToast(initialMsg, initialVar);
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [route?.params?.initialMessage, route?.params?.initialMessageVariant]);

  const handleMethodChange = (nextMethod: 'phone' | 'email') => {
    setMethod(nextMethod);
    setIdentifierError(null);
  };

  const handlePhoneChange = (text: string) => {
    const normalized = normalizeIndianPhoneInput(text);
    setPhoneNumber(normalized);
    if (identifierError) {
      setIdentifierError(validateIndianPhone(normalized));
    }
  };

  const isFilled =
    method === 'phone' ? phoneNumber.trim().length > 0 : email.trim().length > 0;

  const validateIdentifier = (): boolean => {
    const err =
      method === 'phone' ? validateIndianPhone(phoneNumber) : validateEmail(email);
    setIdentifierError(err);
    if (err) {
      showToast(err, 'error');
      return false;
    }
    return true;
  };

  const handleSendCode = async () => {
    if (loading) return;
    if (!validateIdentifier()) return;

    const devicePayload = getDevicePayload();
    const payload: ForgotMpinStep1Request =
      method === 'phone'
        ? {
            country_code: '91',
            phone: phoneNumber.trim(),
            device_type: devicePayload.device_type,
            device_info: devicePayload.device_info,
          }
        : {
            email: email.trim().toLowerCase(),
            device_type: devicePayload.device_type,
            device_info: devicePayload.device_info,
          };

    try {
      setLoading(true);
      const res = await forgotMpinStep1(payload);
      if (res?.data?.otp_session_id) {
        const backendMsg =
          res.message ||
          (method === 'phone'
            ? 'OTP sent to your registered mobile number'
            : 'OTP sent to your registered email address');
        showToast(backendMsg, 'success');
        navigation.navigate('VerifyOtp', {
          purpose: 'forgot_mpin',
          forgotMethod: method,
          otpSessionId: res.data.otp_session_id,
          twoFaRequired: Boolean(res.data.two_fa_required),
          emailMasked:
            res.data.email_masked ||
            (method === 'email' ? email.trim().toLowerCase() : undefined),
          mobileMasked:
            res.data.mobile_masked ||
            (method === 'phone' ? `+91 ${phoneNumber.trim()}` : undefined),
          phone: method === 'phone' ? phoneNumber.trim() : undefined,
          resendAfter: res.data.resend_after ?? 60,
          step1Payload: payload,
          identifierLabel:
            method === 'phone' ? `+91 ${phoneNumber.trim()}` : email.trim().toLowerCase(),
          initialMessage: backendMsg,
          initialMessageVariant: 'success',
        });
      } else {
        showToast(res?.message || 'Unable to send OTP. Please try again.', 'error');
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
        showToast(parsed.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  const handleLogin = () => {
    navigation.navigate('Login');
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
        </View>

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
              <Text style={styles.titleForgot}>Forgot</Text>
              <Text style={styles.titleMpin}>MPIN</Text>
              <Text style={styles.subtitle}>
                Enter the registered mobile number or email on your account. We will send a verification code to reset your MPIN.
              </Text>
            </View>

            <View style={styles.methodTabsRow}>
              <TouchableOpacity
                style={[styles.methodTab, method === 'phone' && styles.methodTabActive]}
                onPress={() => handleMethodChange('phone')}
                activeOpacity={0.8}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Phone size={14} color={method === 'phone' ? colors.accent : colors.text3} />
                <Text
                  style={[
                    styles.methodTabText,
                    method === 'phone' && styles.methodTabTextActive,
                  ]}
                >
                  Mobile (+91)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.methodTab, method === 'email' && styles.methodTabActive]}
                onPress={() => handleMethodChange('email')}
                activeOpacity={0.8}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Mail size={14} color={method === 'email' ? colors.accent : colors.text3} />
                <Text
                  style={[
                    styles.methodTabText,
                    method === 'email' && styles.methodTabTextActive,
                  ]}
                >
                  Email
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>
                {method === 'phone' ? 'MOBILE NUMBER' : 'EMAIL ADDRESS'}
              </Text>
              {method === 'phone' ? (
                <View
                  style={[
                    styles.inputWrapper,
                    isFocused && styles.inputWrapperFocused,
                    phoneNumber.length > 0 && !identifierError && styles.inputWrapperFilled,
                    Boolean(identifierError) && styles.inputWrapperError,
                  ]}
                >
                  <Phone
                    size={18}
                    color={isFocused ? colors.accent : colors.text3}
                    style={styles.inputIcon}
                  />
                  <Text style={styles.countryCode}>+91</Text>
                  <View style={styles.countryDivider} />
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
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => {
                      setIsFocused(false);
                      if (phoneNumber.length > 0) {
                        setIdentifierError(validateIndianPhone(phoneNumber));
                      }
                    }}
                  />
                </View>
              ) : (
                <View
                  style={[
                    styles.inputWrapper,
                    isFocused && styles.inputWrapperFocused,
                    email.length > 0 && !identifierError && styles.inputWrapperFilled,
                    Boolean(identifierError) && styles.inputWrapperError,
                  ]}
                >
                  <Mail
                    size={18}
                    color={isFocused ? colors.accent : colors.text3}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.textInput}
                    value={email}
                    onChangeText={(text) => {
                      const cleaned = normalizeEmailInput(text);
                      setEmail(cleaned);
                      if (identifierError) {
                        setIdentifierError(validateEmail(cleaned));
                      }
                    }}
                    placeholder="name@email.com"
                    placeholderTextColor={colors.text3}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={254}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => {
                      setIsFocused(false);
                      if (email.length > 0) {
                        setIdentifierError(validateEmail(email));
                      }
                    }}
                  />
                </View>
              )}
              {!!identifierError && <Text style={styles.errorText}>{identifierError}</Text>}
            </View>

            <SecurityWithdrawalWarning
              forceDark
              message="Resetting your MPIN will temporarily disable withdrawals for 24 hours to keep your account safe."
              style={{ marginBottom: 16 }}
            />

            <TouchableOpacity
              style={[
                styles.sendBtn,
                isFilled ? styles.sendBtnActive : styles.sendBtnDisabled,
              ]}
              onPress={handleSendCode}
              disabled={loading}
              activeOpacity={0.85}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.text1} />
              ) : (
                <>
                  <Text
                    style={[
                      styles.sendBtnText,
                      isFilled ? styles.sendTextActive : styles.sendTextDisabled,
                    ]}
                  >
                    Send OTP
                  </Text>
                  <ArrowRight
                    size={16}
                    color={isFilled ? colors.text1 : colors.text3}
                    style={{ marginLeft: 6 }}
                  />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.bottomPromptRow}>
              <Text style={styles.promptNormal}>Remembered your MPIN? </Text>
              <TouchableOpacity onPress={handleLogin} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.promptLogin}>Log in</Text>
              </TouchableOpacity>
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
    paddingHorizontal: 22,
    paddingTop: 72,
    paddingBottom: 28,
  },
  headerSection: {
    marginBottom: 24,
    alignItems: 'center',
  },
  titleForgot: {
    color: colors.text1,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
    textAlign: 'center',
  },
  titleMpin: {
    color: colors.accent,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.text2,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    textAlign: 'center',
    maxWidth: width * 0.88,
  },
  methodTabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    padding: 4,
    marginBottom: 18,
    gap: 6,
  },
  methodTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: radius.md,
  },
  methodTabActive: {
    backgroundColor: colors.bg2,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  methodTabText: {
    color: colors.text3,
    fontSize: 13,
    fontWeight: '600',
  },
  methodTabTextActive: {
    color: colors.text1,
  },
  inputSection: {
    marginBottom: 20,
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
  inputIcon: {
    marginRight: 10,
  },
  countryCode: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '600',
    marginRight: 10,
  },
  countryDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.borderDefault,
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    color: colors.text1,
    fontSize: 15,
    fontWeight: '500',
    height: 52,
    padding: 0,
  },
  errorText: {
    color: colors.neg,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 4,
    lineHeight: 15,
  },
  sendBtn: {
    height: 50,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  sendBtnDisabled: {
    backgroundColor: colors.bg2,
  },
  sendBtnActive: {
    backgroundColor: colors.accent,
  },
  sendBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  sendTextDisabled: {
    color: colors.text3,
  },
  sendTextActive: {
    color: colors.text1,
  },
  bottomPromptRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 32,
  },
  promptNormal: {
    color: colors.text2,
    fontSize: 13,
    fontWeight: '400',
  },
  promptLogin: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
});
