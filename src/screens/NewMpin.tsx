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
import {
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react-native';
import { colors, radius } from '../theme/colors';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  forgotMpinStep3,
  ForgotMpinStep1Request,
  ForgotMpinStep3Request,
  getDevicePayload,
  isWeak4DigitMpin,
  parseGatewayError,
  validateAuthenticatorCode,
  validateConfirmNewMpin,
  validateNewMpin,
} from '../services/authApiService';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

export default function NewMpin({ navigation, route }: any) {
  const otpSessionId: string = route?.params?.otpSessionId || '';
  const resetToken: string = String(route?.params?.resetToken || '').trim();
  const step1Payload: ForgotMpinStep1Request | undefined = route?.params?.step1Payload;
  const forgotMethod: 'phone' | 'email' =
    route?.params?.forgotMethod === 'email'
      ? 'email'
      : step1Payload && 'email' in step1Payload && Boolean(step1Payload.email)
        ? 'email'
        : 'phone';
  const initialTwoFaRequired: boolean = Boolean(route?.params?.twoFaRequired);

  const [newMpin, setNewMpin] = useState('');
  const [confirmNewMpin, setConfirmNewMpin] = useState('');
  const [authenticatorCode, setAuthenticatorCode] = useState('');
  const [show2FaField, setShow2FaField] = useState(initialTwoFaRequired);

  const [showNewMpin, setShowNewMpin] = useState(false);
  const [showConfirmMpin, setShowConfirmMpin] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(false);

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
    }, 3800);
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

  const hasFourDigits = /^\d{4}$/.test(newMpin);
  const isNotSimple = hasFourDigits && !isWeak4DigitMpin(newMpin);
  const isMatch = hasFourDigits && newMpin === confirmNewMpin;

  const isFormValid =
    hasFourDigits &&
    isNotSimple &&
    isMatch &&
    (!show2FaField || authenticatorCode.trim().length >= 6);

  const handleNewMpinChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
    setNewMpin(digits);
    if (errors.newMpin) {
      setErrors((prev) => ({ ...prev, newMpin: validateNewMpin(digits) }));
    }
    if (errors.confirmNewMpin && confirmNewMpin.length > 0) {
      setErrors((prev) => ({
        ...prev,
        confirmNewMpin: validateConfirmNewMpin(digits, confirmNewMpin),
      }));
    }
  };

  const handleConfirmMpinChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
    setConfirmNewMpin(digits);
    if (errors.confirmNewMpin) {
      setErrors((prev) => ({
        ...prev,
        confirmNewMpin: validateConfirmNewMpin(newMpin, digits),
      }));
    }
  };

  const validateAllFields = (): boolean => {
    const nextErrors: Record<string, string | null> = {
      newMpin: validateNewMpin(newMpin),
      confirmNewMpin: validateConfirmNewMpin(newMpin, confirmNewMpin),
      authenticatorCode: show2FaField ? validateAuthenticatorCode(authenticatorCode) : null,
    };
    setErrors(nextErrors);

    const firstErr =
      nextErrors.newMpin || nextErrors.confirmNewMpin || nextErrors.authenticatorCode;

    if (firstErr) {
      showToast(firstErr, 'error');
      return false;
    }
    return true;
  };

  const handleUpdateMpin = async () => {
    if (loading) return;
    if (!validateAllFields()) return;

    if (!otpSessionId || !step1Payload || !resetToken) {
      const expiredMsg = 'Session expired. Please start again.';
      showToast(expiredMsg, 'error');
      navigation.navigate('ForgotMpin', {
        initialMethod: forgotMethod,
        initialMessage: expiredMsg,
        initialMessageVariant: 'error',
      });
      return;
    }

    const devicePayload = getDevicePayload();
    const payload: ForgotMpinStep3Request = {
      ...step1Payload,
      otp_session_id: otpSessionId,
      reset_token: resetToken,
      mpin: newMpin.trim(),
      confirm_mpin: confirmNewMpin.trim(),
      device_type: devicePayload.device_type,
      device_info: devicePayload.device_info,
      ...(show2FaField && authenticatorCode.trim()
        ? { authenticator_code: authenticatorCode.trim().toUpperCase() }
        : {}),
    };

    try {
      setLoading(true);
      const res = await forgotMpinStep3(payload);
      const backendMsg =
        res?.message || 'Your new MPIN is set. Use it next time you log in or confirm a trade.';
      setSuccessMessage(backendMsg);
      showToast(backendMsg, 'success');
      setIsSuccess(true);
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      const lowerMsg = parsed.message.toLowerCase();

      if (
        parsed.isOtpSessionExpired ||
        parsed.isAuthExpired ||
        lowerMsg.includes('reset token') ||
        lowerMsg.includes('reset_token') ||
        (parsed.httpStatus === 401 && lowerMsg.includes('expired'))
      ) {
        const expiredMsg = parsed.message || 'Session expired. Please start again.';
        showToast(expiredMsg, 'error');
        setTimeout(() => {
          navigation.navigate('ForgotMpin', {
            initialMethod: forgotMethod,
            initialMessage: expiredMsg,
            initialMessageVariant: 'error',
          });
        }, 900);
        return;
      }

      if (
        parsed.message === 'Authenticator code is required' ||
        lowerMsg.includes('authenticator')
      ) {
        setShow2FaField(true);
        setErrors((prev) => ({ ...prev, authenticatorCode: parsed.message }));
        showToast(parsed.message, 'error');
        return;
      }

      if (
        parsed.isNetworkError ||
        parsed.httpStatus === 400 ||
        parsed.httpStatus === 500
      ) {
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

  const handleBackToLogin = () => {
    setIsSuccess(false);
    navigation.reset({
      index: 1,
      routes: [
        { name: 'Welcome' },
        {
          name: 'Login',
          params: {
            initialMessage: successMessage || 'Your new MPIN is set. Please log in.',
            initialMessageVariant: 'success',
          },
        },
      ],
    });
  };

  const handleBack = () => {
    if (isSuccess) {
      handleBackToLogin();
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Login');
    }
  };

  return (
    <ImageBackground source={BG_MOON_TOP_RIGHT} style={styles.container} resizeMode="cover">
      <StatusBar
        barStyle="light-content"
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />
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
              isSuccess && styles.scrollContentSuccess,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {!isSuccess ? (
              <>
                <View style={styles.headerSection}>
                  <Text style={styles.titleNew}>New</Text>
                  <Text style={styles.titleMpin}>MPIN</Text>
                  <Text style={styles.subtitle}>
                    Code verified. Choose a new 4-digit MPIN for your account.
                  </Text>
                </View>

                <View style={styles.formSection}>
                  <View>
                    <Text style={styles.inputLabel}>NEW MPIN</Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'new' && styles.inputWrapperFocused,
                        hasFourDigits && !errors.newMpin && styles.inputWrapperFilled,
                        Boolean(errors.newMpin) && styles.inputWrapperError,
                      ]}
                    >
                      <Lock
                        size={18}
                        color={focusedField === 'new' ? colors.accent : colors.text3}
                        style={styles.inputIcon}
                      />
                      <TextInput
                        style={styles.textInput}
                        value={newMpin}
                        onChangeText={handleNewMpinChange}
                        placeholder="4 digits"
                        placeholderTextColor={colors.text3}
                        keyboardType="number-pad"
                        secureTextEntry={!showNewMpin}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                        maxLength={4}
                        onFocus={() => setFocusedField('new')}
                        onBlur={() => {
                          setFocusedField(null);
                          if (newMpin.length > 0) {
                            setErrors((prev) => ({
                              ...prev,
                              newMpin: validateNewMpin(newMpin),
                            }));
                          }
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => setShowNewMpin((prev) => !prev)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        activeOpacity={0.7}
                      >
                        {showNewMpin ? (
                          <EyeOff size={18} color={colors.text2} />
                        ) : (
                          <Eye size={18} color={colors.text3} />
                        )}
                      </TouchableOpacity>
                    </View>
                    {!!errors.newMpin && <Text style={styles.errorText}>{errors.newMpin}</Text>}
                  </View>

                  <View>
                    <Text style={styles.inputLabel}>CONFIRM NEW MPIN</Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'confirm' && styles.inputWrapperFocused,
                        confirmNewMpin.length === 4 &&
                          isMatch &&
                          !errors.confirmNewMpin &&
                          styles.inputWrapperFilled,
                        Boolean(errors.confirmNewMpin) && styles.inputWrapperError,
                      ]}
                    >
                      <Lock
                        size={18}
                        color={focusedField === 'confirm' ? colors.accent : colors.text3}
                        style={styles.inputIcon}
                      />
                      <TextInput
                        style={styles.textInput}
                        value={confirmNewMpin}
                        onChangeText={handleConfirmMpinChange}
                        placeholder="4 digits"
                        placeholderTextColor={colors.text3}
                        keyboardType="number-pad"
                        secureTextEntry={!showConfirmMpin}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                        maxLength={4}
                        onFocus={() => setFocusedField('confirm')}
                        onBlur={() => {
                          setFocusedField(null);
                          if (confirmNewMpin.length > 0) {
                            setErrors((prev) => ({
                              ...prev,
                              confirmNewMpin: validateConfirmNewMpin(newMpin, confirmNewMpin),
                            }));
                          }
                        }}
                      />
                      <TouchableOpacity
                        onPress={() => setShowConfirmMpin((prev) => !prev)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        activeOpacity={0.7}
                      >
                        {showConfirmMpin ? (
                          <EyeOff size={18} color={colors.text2} />
                        ) : (
                          <Eye size={18} color={colors.text3} />
                        )}
                      </TouchableOpacity>
                    </View>
                    {!!errors.confirmNewMpin && (
                      <Text style={styles.errorText}>{errors.confirmNewMpin}</Text>
                    )}
                  </View>

                  {show2FaField && (
                    <View>
                      <Text style={styles.inputLabel}>AUTHENTICATOR / BACKUP CODE (2FA)</Text>
                      <View
                        style={[
                          styles.inputWrapper,
                          focusedField === '2fa' && styles.inputWrapperFocused,
                          authenticatorCode.length >= 6 &&
                            !errors.authenticatorCode &&
                            styles.inputWrapperFilled,
                          Boolean(errors.authenticatorCode) && styles.inputWrapperError,
                        ]}
                      >
                        <ShieldCheck
                          size={18}
                          color={focusedField === '2fa' ? colors.accent : colors.text3}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.textInput}
                          value={authenticatorCode}
                          onChangeText={(text) => {
                            setAuthenticatorCode(text.toUpperCase());
                            if (errors.authenticatorCode) {
                              setErrors((prev) => ({ ...prev, authenticatorCode: null }));
                            }
                          }}
                          placeholder="6-digit TOTP or XXXX-XXXX"
                          placeholderTextColor={colors.text3}
                          autoCapitalize="characters"
                          autoCorrect={false}
                          autoComplete="off"
                          textContentType="none"
                          importantForAutofill="no"
                          maxLength={9}
                          onFocus={() => setFocusedField('2fa')}
                          onBlur={() => setFocusedField(null)}
                        />
                      </View>
                      {!!errors.authenticatorCode && (
                        <Text style={styles.errorText}>{errors.authenticatorCode}</Text>
                      )}
                    </View>
                  )}
                </View>

                <View style={styles.rulesRow}>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={hasFourDigits ? colors.pos : colors.text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, hasFourDigits && styles.ruleTextValid]}>
                      4 digits
                    </Text>
                  </View>

                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isNotSimple ? colors.pos : colors.text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, isNotSimple && styles.ruleTextValid]}>
                      Not 1111 or 1234
                    </Text>
                  </View>

                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isMatch ? colors.pos : colors.text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.ruleText, isMatch && styles.ruleTextValid]}>
                      Both entries match
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.updateBtn,
                    isFormValid ? styles.updateBtnActive : styles.updateBtnDisabled,
                  ]}
                  onPress={handleUpdateMpin}
                  disabled={loading}
                  activeOpacity={0.85}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {loading ? (
                    <ActivityIndicator size="small" color={colors.text1} />
                  ) : (
                    <>
                      <Text
                        style={[
                          styles.updateBtnText,
                          isFormValid ? styles.updateTextActive : styles.updateTextDisabled,
                        ]}
                      >
                        Update MPIN
                      </Text>
                      <ArrowRight
                        size={16}
                        color={isFormValid ? colors.text1 : colors.text3}
                        style={{ marginLeft: 6 }}
                      />
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.successContainer}>
                <View style={[styles.headerSection, styles.headerSectionSuccess]}>
                  <Text style={styles.titleNew}>MPIN</Text>
                  <Text style={styles.titleMpin}>updated</Text>
                  <Text style={[styles.subtitle, styles.subtitleSuccess]}>
                    Your new MPIN is set. Use it next time you log in or confirm a trade.
                  </Text>
                </View>

                <View style={styles.shieldContainer}>
                  <View style={styles.shieldCircle}>
                    <ShieldCheck size={26} color={colors.pos} strokeWidth={2} />
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.backLoginBtn}
                  onPress={handleBackToLogin}
                  activeOpacity={0.85}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.backLoginText}>Back to log in</Text>
                  <ArrowRight size={16} color={colors.text1} style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </View>
            )}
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
    minHeight: 46,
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
    paddingHorizontal: 22,
    paddingTop: 64,
    paddingBottom: 28,
  },
  scrollContentSuccess: {
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  headerSection: {
    marginBottom: 24,
    alignItems: 'center',
  },
  headerSectionSuccess: {
    marginBottom: 20,
  },
  titleNew: {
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
    marginTop: 10,
    textAlign: 'center',
    maxWidth: width * 0.88,
  },
  subtitleSuccess: {
    fontSize: 14,
    lineHeight: 21,
    maxWidth: width * 0.84,
  },
  formSection: {
    gap: 16,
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
    height: 50,
    paddingHorizontal: 14,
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
  textInput: {
    flex: 1,
    color: colors.text1,
    fontSize: 14,
    fontWeight: '500',
    height: 50,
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
  rulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 2,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleText: {
    color: colors.text3,
    fontSize: 11,
    fontWeight: '500',
  },
  ruleTextValid: {
    color: colors.pos,
  },
  updateBtn: {
    height: 50,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  updateBtnDisabled: {
    backgroundColor: colors.bg2,
  },
  updateBtnActive: {
    backgroundColor: colors.accent,
  },
  updateBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  updateTextDisabled: {
    color: colors.text3,
  },
  updateTextActive: {
    color: colors.text1,
  },
  successContainer: {
    width: '100%',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  shieldContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  shieldCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 194, 136, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 194, 136, 0.32)',
  },
  backLoginBtn: {
    width: '100%',
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLoginText: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '700',
  },
});
