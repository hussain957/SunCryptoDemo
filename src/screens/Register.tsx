import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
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
  User,
  Phone,
  Mail,
  Lock,
  Gift,
  Check,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius } from '../theme/colors';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  getDevicePayload,
  getOptionalFcmToken,
  normalizeEmailInput,
  normalizeIndianPhoneInput,
  parseGatewayError,
  signupStep1,
  SignupStep1Request,
  validateEmail,
  validateIndianPhone,
  validateName,
  validateReferralId,
  validateSignupMpin,
} from '../services/authApiService';

const BG_SIGNUP = require('../assets/images/bg_signup.png');

// Official Google 'G' Logo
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

// Official Apple Logo (from Figma / Moon Exchange)
const AppleLogo = () => (
  <Svg width="18" height="18" viewBox="0 0 24 24" fill={colors.white}>
    <Path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </Svg>
);

export default function Register({ navigation }: any) {
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [mpin, setMpin] = useState('');
  const [showMpin, setShowMpin] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [showReferral, setShowReferral] = useState(false);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [taxResidentAccepted, setTaxResidentAccepted] = useState(false);

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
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
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const isFormValid =
    !validateName(name) &&
    !validateIndianPhone(mobileNumber) &&
    !validateEmail(email) &&
    !validateSignupMpin(mpin) &&
    !validateReferralId(referralCode) &&
    termsAccepted &&
    taxResidentAccepted;

  const handleMobileChange = (text: string) => {
    const normalized = normalizeIndianPhoneInput(text);
    setMobileNumber(normalized);
    if (errors.mobile) {
      setErrors((prev) => ({ ...prev, mobile: validateIndianPhone(normalized) }));
    }
  };

  const handleMpinChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
    setMpin(digits);
    if (errors.mpin) {
      setErrors((prev) => ({ ...prev, mpin: validateSignupMpin(digits) }));
    }
  };

  const handleReferralChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 12);
    setReferralCode(digits);
    if (errors.referral) {
      setErrors((prev) => ({ ...prev, referral: validateReferralId(digits) }));
    }
  };

  const runFieldValidation = (field: string) => {
    let msg: string | null = null;
    if (field === 'name') msg = validateName(name);
    else if (field === 'mobile') msg = validateIndianPhone(mobileNumber);
    else if (field === 'email') msg = validateEmail(email);
    else if (field === 'mpin') msg = validateSignupMpin(mpin);
    else if (field === 'referral') msg = validateReferralId(referralCode);
    setErrors((prev) => ({ ...prev, [field]: msg }));
  };

  const validateAllFields = (): boolean => {
    const nextErrors: Record<string, string | null> = {
      name: validateName(name),
      mobile: validateIndianPhone(mobileNumber),
      email: validateEmail(email),
      mpin: validateSignupMpin(mpin),
      referral: showReferral && referralCode.trim().length > 0 ? validateReferralId(referralCode) : null,
      checkboxes:
        !termsAccepted || !taxResidentAccepted
          ? 'Please accept Terms & Privacy Policy and confirm Indian tax residency'
          : null,
    };
    setErrors(nextErrors);

    const firstError =
      nextErrors.name ||
      nextErrors.mobile ||
      nextErrors.email ||
      nextErrors.mpin ||
      nextErrors.referral ||
      nextErrors.checkboxes;

    if (firstError) {
      showToast(firstError, 'error');
      return false;
    }
    return true;
  };

  const handleCreateAccount = async () => {
    if (loading) return;
    if (!validateAllFields()) return;

    const devicePayload = getDevicePayload();
    const fcmToken = await getOptionalFcmToken();
    const payload: SignupStep1Request = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      country_code: '91',
      phone: mobileNumber.trim(),
      mpin: mpin.trim(),
      ...(referralCode.trim() ? { referral_id: referralCode.trim() } : {}),
      device_type: devicePayload.device_type,
      device_info: devicePayload.device_info,
      ...(fcmToken ? { fcm_token: fcmToken } : {}),
    };

    try {
      setLoading(true);
      const res = await signupStep1(payload);
      if (res?.data?.otp_session_id) {
        const backendMsg = res.message || 'OTP sent to your email and mobile number';
        showToast(backendMsg, 'success');
        navigation.navigate('VerifyOtp', {
          purpose: 'signup',
          otpSessionId: res.data.otp_session_id,
          emailMasked: res.data.email_masked || payload.email,
          mobileMasked: res.data.mobile_masked || `+91 ${payload.phone}`,
          resendAfter: res.data.resend_after ?? 60,
          step1Payload: payload,
          displayName: payload.name,
          initialMessage: backendMsg,
          initialMessageVariant: 'success',
        });
      } else {
        showToast(res?.message || 'Unable to start signup. Please try again.', 'error');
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
      navigation.reset({
        index: 0,
        routes: [{ name: 'Welcome' }],
      });
    }
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <ImageBackground source={BG_SIGNUP} style={styles.container} resizeMode="cover">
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
              <Text style={styles.titleRow}>
                <Text style={styles.titleCreate}>Create </Text>
                <Text style={styles.titleAccount}>account</Text>
              </Text>
            </View>

            <View style={styles.formSection}>
              <View>
                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'name' && styles.inputBoxFocused,
                    name.length > 0 && !errors.name && styles.inputBoxFilled,
                    Boolean(errors.name) && styles.inputBoxError,
                  ]}
                >
                  <User size={18} color={focusedField === 'name' ? colors.accent : colors.text3} style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    value={name}
                    onChangeText={(text) => {
                      setName(text);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: validateName(text) }));
                    }}
                    placeholder="Full name"
                    placeholderTextColor={colors.text3}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={50}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => {
                      setFocusedField(null);
                      if (name.length > 0) runFieldValidation('name');
                    }}
                  />
                </View>
                {!!errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
              </View>

              <View>
                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'mobile' && styles.inputBoxFocused,
                    mobileNumber.length > 0 && !errors.mobile && styles.inputBoxFilled,
                    Boolean(errors.mobile) && styles.inputBoxError,
                  ]}
                >
                  <Phone size={18} color={focusedField === 'mobile' ? colors.accent : colors.text3} style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    value={mobileNumber}
                    onChangeText={handleMobileChange}
                    placeholder="Mobile number"
                    placeholderTextColor={colors.text3}
                    keyboardType="phone-pad"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={10}
                    onFocus={() => setFocusedField('mobile')}
                    onBlur={() => {
                      setFocusedField(null);
                      if (mobileNumber.length > 0) runFieldValidation('mobile');
                    }}
                  />
                </View>
                {!!errors.mobile && <Text style={styles.errorText}>{errors.mobile}</Text>}
              </View>

              <View>
                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'email' && styles.inputBoxFocused,
                    email.length > 0 && !errors.email && styles.inputBoxFilled,
                    Boolean(errors.email) && styles.inputBoxError,
                  ]}
                >
                  <Mail size={18} color={focusedField === 'email' ? colors.accent : colors.text3} style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    value={email}
                    onChangeText={(text) => {
                      const cleaned = normalizeEmailInput(text);
                      setEmail(cleaned);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: validateEmail(cleaned) }));
                    }}
                    placeholder="Email address"
                    placeholderTextColor={colors.text3}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={254}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => {
                      setFocusedField(null);
                      if (email.length > 0) runFieldValidation('email');
                    }}
                  />
                </View>
                {!!errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
              </View>

              <View>
                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'mpin' && styles.inputBoxFocused,
                    mpin.length > 0 && !errors.mpin && styles.inputBoxFilled,
                    Boolean(errors.mpin) && styles.inputBoxError,
                  ]}
                >
                  <Lock size={18} color={focusedField === 'mpin' ? colors.accent : colors.text3} style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    value={mpin}
                    onChangeText={handleMpinChange}
                    placeholder="4-digit MPIN"
                    placeholderTextColor={colors.text3}
                    keyboardType="number-pad"
                    secureTextEntry={!showMpin}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                    maxLength={4}
                    onFocus={() => setFocusedField('mpin')}
                    onBlur={() => {
                      setFocusedField(null);
                      if (mpin.length > 0) runFieldValidation('mpin');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => setShowMpin((prev) => !prev)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                    activeOpacity={0.7}
                  >
                    {showMpin ? (
                      <EyeOff size={18} color={colors.text3} />
                    ) : (
                      <Eye size={18} color={colors.text3} />
                    )}
                  </TouchableOpacity>
                </View>
                {!!errors.mpin && <Text style={styles.errorText}>{errors.mpin}</Text>}
              </View>

              <TouchableOpacity
                style={styles.referralLinkBtn}
                onPress={() => setShowReferral(!showReferral)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.referralLinkText}>
                  {showReferral ? 'Hide referral' : 'Have a referral?'}
                </Text>
              </TouchableOpacity>

              {showReferral && (
                <View>
                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'referral' && styles.inputBoxFocused,
                      referralCode.length > 0 && !errors.referral && styles.inputBoxFilled,
                      Boolean(errors.referral) && styles.inputBoxError,
                    ]}
                  >
                    <Gift
                      size={18}
                      color={focusedField === 'referral' ? colors.accent : colors.text3}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.textInput}
                      value={referralCode}
                      onChangeText={handleReferralChange}
                      placeholder="Referral code"
                      placeholderTextColor={colors.text3}
                      keyboardType="number-pad"
                      maxLength={12}
                      onFocus={() => setFocusedField('referral')}
                      onBlur={() => {
                        setFocusedField(null);
                        if (referralCode.length > 0) runFieldValidation('referral');
                      }}
                    />
                  </View>
                  {!!errors.referral && <Text style={styles.errorText}>{errors.referral}</Text>}
                </View>
              )}
            </View>

            <View style={styles.checkboxSection}>
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => {
                  const next = !termsAccepted;
                  setTermsAccepted(next);
                  if (next && taxResidentAccepted && errors.checkboxes) {
                    setErrors((prev) => ({ ...prev, checkboxes: null }));
                  }
                }}
                activeOpacity={0.8}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={[styles.customCheckbox, termsAccepted && styles.customCheckboxActive]}>
                  {termsAccepted && <Check size={13} color={colors.text1} strokeWidth={2.5} />}
                </View>
                <Text style={styles.checkboxText}>
                  I have read and understood the{' '}
                  <Text style={styles.blueLink}>Terms & Conditions</Text>,{' '}
                  <Text style={styles.blueLink}>Privacy Policy</Text> and{' '}
                  <Text style={styles.blueLink}>KYC/AML Policy</Text>.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => {
                  const next = !taxResidentAccepted;
                  setTaxResidentAccepted(next);
                  if (termsAccepted && next && errors.checkboxes) {
                    setErrors((prev) => ({ ...prev, checkboxes: null }));
                  }
                }}
                activeOpacity={0.8}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={[styles.customCheckbox, taxResidentAccepted && styles.customCheckboxActive]}>
                  {taxResidentAccepted && <Check size={13} color={colors.text1} strokeWidth={2.5} />}
                </View>
                <Text style={styles.checkboxText}>
                  I confirm that I am solely a tax resident of India and not of any other country.
                </Text>
              </TouchableOpacity>
              {!!errors.checkboxes && <Text style={styles.errorText}>{errors.checkboxes}</Text>}
            </View>

            <TouchableOpacity
              style={[
                styles.createBtn,
                isFormValid ? styles.createBtnActive : styles.createBtnDisabled,
              ]}
              onPress={handleCreateAccount}
              disabled={loading}
              activeOpacity={0.85}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loading ? (
                <ActivityIndicator size="small" color={colors.text1} />
              ) : (
                <View style={styles.createBtnInner}>
                  <Text
                    style={[
                      styles.createBtnText,
                      isFormValid ? styles.createTextActive : styles.createTextDisabled,
                    ]}
                  >
                    Create account
                  </Text>
                  <ArrowRight
                    size={16}
                    color={isFormValid ? colors.text1 : colors.text3}
                    style={{ marginLeft: 8 }}
                  />
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <Text style={styles.dividerText}>or sign up with</Text>
            </View>

            <View style={styles.socialSection}>
              <TouchableOpacity style={styles.socialBtn} activeOpacity={0.75} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.socialIconBox}>
                  <GoogleLogo />
                </View>
                <Text style={styles.socialBtnText}>Continue with Google</Text>
                <ArrowRight size={16} color={colors.text3} />
              </TouchableOpacity>

              {Platform.OS === 'ios' && (
                <TouchableOpacity style={styles.socialBtn} activeOpacity={0.75} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.socialIconBox}>
                    <AppleLogo />
                  </View>
                  <Text style={styles.socialBtnText}>Continue with Apple</Text>
                  <ArrowRight size={16} color={colors.text3} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.bottomPromptRow}>
              <Text style={styles.promptNormal}>Already have an account? </Text>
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
    paddingTop: 18,
    paddingBottom: 28,
  },
  headerSection: {
    marginBottom: 22,
    alignItems: 'center',
  },
  titleRow: {
    textAlign: 'center',
  },
  titleCreate: {
    color: colors.text1,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 36,
  },
  titleAccount: {
    color: colors.accent,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 36,
  },
  formSection: {
    gap: 12,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.lg,
    height: 50,
    paddingHorizontal: 16,
  },
  inputBoxFocused: {
    borderColor: colors.accent,
  },
  inputBoxFilled: {
    borderColor: colors.accent,
  },
  inputBoxError: {
    borderColor: colors.neg,
  },
  errorText: {
    color: colors.neg,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 4,
    lineHeight: 15,
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    color: colors.text1,
    fontSize: 14,
    fontWeight: '500',
    height: 50,
    padding: 0,
  },
  referralLinkBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 2,
    marginTop: -4,
    marginBottom: 2,
  },
  referralLinkText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  checkboxSection: {
    marginTop: 14,
    gap: 12,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  customCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  customCheckboxActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  checkboxText: {
    flex: 1,
    color: colors.text2,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '400',
  },
  blueLink: {
    color: colors.accent,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  createBtn: {
    height: 50,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  createBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnDisabled: {
    backgroundColor: colors.bg2,
  },
  createBtnActive: {
    backgroundColor: colors.accent,
  },
  createBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  createTextDisabled: {
    color: colors.text3,
  },
  createTextActive: {
    color: colors.text1,
  },
  dividerRow: {
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerText: {
    color: colors.text3,
    fontSize: 12,
    fontWeight: '500',
  },
  socialSection: {
    gap: 10,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    height: 50,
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
    marginTop: 24,
    paddingBottom: 8,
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
