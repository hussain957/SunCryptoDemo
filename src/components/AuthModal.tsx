import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { X, CheckCircle2, ChevronRight, Square, CheckSquare, ArrowLeft, Info, Mail } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';

const GoogleIcon = () => (
  <Svg width="18" height="18" viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.7 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

interface AuthModalProps {
  visible: boolean;
  onClose: () => void;
  initialMode: 'login' | 'signup';
}

export default function AuthModal({ visible, onClose, initialMode }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [view, setView] = useState<'main' | 'forgotEmail' | 'forgotPassword' | 'lost2fa' | 'securityVerification'>('main');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referral, setReferral] = useState('USER010');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [agreeTax, setAgreeTax] = useState(true);
  const [otp, setOtp] = useState('');
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setView('main');
    }
  }, [visible, initialMode]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={["top", "bottom", "left", "right"]}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

            {view === 'main' ? (
              <>
                {/* Header */}
                <View style={styles.header}>
                  <View style={styles.logoContainer}>
                    <View style={styles.logoIcon}>
                      <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold' }}>SC</Text>
                    </View>
                    <Text style={styles.logoText}>SunCrypto | INDIA</Text>
                  </View>
                  <View style={styles.headerRight}>
                    <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'signup' : 'login')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.headerToggleBtn}>{mode === 'login' ? 'Sign Up' : 'Log In'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <X size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.title}>{mode === 'login' ? 'Log In' : 'Sign Up'}</Text>

                <TouchableOpacity style={styles.googleBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.googleIconPlaceholder}>
                    <GoogleIcon />
                  </View>
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </TouchableOpacity>

                <View style={styles.dividerContainer}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* Inputs */}
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Email"
                    placeholderTextColor={colors.textSecondary}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                  />
                </View>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor={colors.textSecondary}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="off"
                    textContentType="none"
                    importantForAutofill="no"
                  />
                </View>

                {mode === 'signup' && (
                  <>
                    <View style={[styles.inputContainer, { flexDirection: 'row', alignItems: 'center' }]}>
                      <TextInput
                        style={[styles.input, { flex: 1, borderWidth: 0, paddingHorizontal: 0 }]}
                        placeholder="Referral Code (Optional)"
                        placeholderTextColor={colors.textSecondary}
                        value={referral}
                        onChangeText={setReferral}
                      />
                      <CheckCircle2 size={16} color={colors.positive} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                      <CheckCircle2 size={12} color={colors.positive} style={{ marginRight: 6 }} />
                      <Text style={{ color: colors.positive, fontSize: 11 }}>10% trading fees discount applied</Text>
                    </View>
                  </>
                )}

                <TouchableOpacity style={styles.submitBtn} onPress={() => {
                  if (mode === 'login') setView('securityVerification');
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>{mode === 'login' ? 'Log In' : 'Sign Up'}</Text>
                </TouchableOpacity>

                {/* Footer Links */}
                {mode === 'login' ? (
                  <>
                    <View style={styles.loginLinksRow}>
                      <TouchableOpacity onPress={() => setView('forgotEmail')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.linkText}>Forgot Email ID?</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setView('forgotPassword')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.linkText}>Forgot Password?</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setView('lost2fa')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.linkText}>Lost 2FA Token?</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.signupPromptRow}>
                      <Text style={styles.grayText}>Don't have an Account? </Text>
                      <TouchableOpacity onPress={() => setMode('signup')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.primaryText}>Sign Up</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.disclaimerText}>
                      I undertake to comply with Rule <Text style={styles.primaryText}>3(1)(b)</Text> of the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021.
                    </Text>
                  </>
                ) : (
                  <>
                    <View style={[styles.signupPromptRow, { marginTop: 16 }]}>
                      <Text style={styles.grayText}>Already have an account? </Text>
                      <TouchableOpacity onPress={() => setMode('login')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.primaryText}>Log In</Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.checkboxRow} onPress={() => setAgreeTerms(!agreeTerms)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {agreeTerms ? <CheckSquare size={16} color={colors.primary} /> : <Square size={16} color={colors.textSecondary} />}
                      <Text style={styles.checkboxText}>
                        I agree to SunCrypto India <Text style={styles.primaryTextUnderline}>Terms of Service</Text> and <Text style={styles.primaryTextUnderline}>Privacy Policy</Text>
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.checkboxRow} onPress={() => setAgreeTax(!agreeTax)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {agreeTax ? <CheckSquare size={16} color={colors.primary} /> : <Square size={16} color={colors.textSecondary} />}
                      <Text style={styles.checkboxText}>
                        I am currently residing in India and qualify as an Indian tax resident
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                <View style={styles.bottomFooter}>
                  <TouchableOpacity onPress={toggleTheme} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.grayText}>Appearance: {isDark ? 'Dark' : 'Light'}</Text>
                    <ChevronRight size={14} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <Text style={styles.grayText}>Version 2.31.0 (2.31.0)</Text>
                </View>
              </>
            ) : view === 'forgotEmail' ? (
              <>
                <View style={styles.subHeader}>
                  <TouchableOpacity onPress={() => setView('main')} style={{ paddingRight: 16 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowLeft size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subHeaderTitle}>Forgot Registered Email ID?</Text>
                </View>
                <Text style={styles.subText}>Please enter your registered phone number.</Text>
                <View style={styles.inputContainer}>
                  <TextInput style={styles.input} placeholder="Phone Number" placeholderTextColor={colors.textSecondary} keyboardType="phone-pad" />
                </View>
                <TouchableOpacity style={styles.submitBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>Send OTP</Text>
                </TouchableOpacity>
              </>
            ) : view === 'forgotPassword' ? (
              <>
                <View style={styles.subHeader}>
                  <TouchableOpacity onPress={() => setView('main')} style={{ paddingRight: 16 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowLeft size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subHeaderTitle}>Reset Password</Text>
                </View>
                <View style={styles.inputContainer}>
                  <TextInput style={styles.input} placeholder="Email" placeholderTextColor={colors.textSecondary} keyboardType="email-address" />
                </View>
                <View style={styles.alertBox}>
                  <Info size={16} color={colors.textSecondary} style={{ marginRight: 8, marginTop: 2 }} />
                  <Text style={styles.alertText}>Withdrawals will be disabled for 24 hours after you make password / 2FA changes to protect your account.</Text>
                </View>
                <TouchableOpacity style={styles.submitBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>Get Reset Code</Text>
                </TouchableOpacity>
              </>
            ) : view === 'lost2fa' ? (
              <>
                <View style={styles.subHeader}>
                  <TouchableOpacity onPress={() => setView('main')} style={{ paddingRight: 16 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowLeft size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subHeaderTitle}>Disable 2FA</Text>
                </View>
                <TouchableOpacity style={styles.googleBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={styles.googleIconPlaceholder}>
                    <GoogleIcon />
                  </View>
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </TouchableOpacity>

                <View style={styles.dividerContainer}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={styles.inputContainer}>
                  <TextInput style={styles.input} placeholder="Email" placeholderTextColor={colors.textSecondary} keyboardType="email-address" autoCapitalize="none" autoComplete="off" textContentType="none" importantForAutofill="no" />
                </View>
                <View style={styles.inputContainer}>
                  <TextInput style={styles.input} placeholder="Password" placeholderTextColor={colors.textSecondary} secureTextEntry autoComplete="off" textContentType="none" importantForAutofill="no" />
                </View>
                <TouchableOpacity style={styles.submitBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>Log In</Text>
                </TouchableOpacity>
              </>
            ) : view === 'securityVerification' ? (
              <>
                <View style={styles.subHeader}>
                  <TouchableOpacity onPress={() => setView('main')} style={{ paddingRight: 16, height: 40, justifyContent: 'center', alignItems: 'center' }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowLeft size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.subHeaderTitle}>Security Verification</Text>
                </View>

                <Text style={{ fontSize: 20, color: colors.textPrimary, fontWeight: 'bold', marginBottom: 8 }}>Email Verification</Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 24 }}>Enter the 6 digit code sent to mo**********@g****.com</Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <TextInput
                    autoFocus
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={setOtp}
                    style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                  />
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const isActive = otp.length === i;
                    const digit = otp[i] || '';
                    return (
                      <View key={i} style={{ width: 46, height: 48, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: isActive ? colors.primary : 'transparent', justifyContent: 'center', alignItems: 'center' }}>
                        {isActive && <View style={{ width: 2, height: 20, backgroundColor: colors.primary }} />}
                        {digit ? <Text style={{ fontSize: 20, color: colors.textPrimary, fontWeight: 'bold' }}>{digit}</Text> : null}
                      </View>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 24 }}>
                  <Text style={{ fontSize: 12, color: colors.primary }}>41s </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>Resend Code</Text>
                </View>

                <TouchableOpacity style={styles.submitBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>Submit</Text>
                </TouchableOpacity>

                <View style={[styles.alertBox, { paddingVertical: 16 }]}>
                  <Info size={16} color="#E8B923" style={{ marginRight: 12, marginTop: 2 }} />
                  <Text style={styles.alertText}>Tip: You can add phone number in your profile to get verification code via SMS</Text>
                </View>

                <View style={[styles.alertBox, { paddingVertical: 16, marginTop: -12 }]}>
                  <Mail size={16} color={colors.textSecondary} style={{ marginRight: 12, marginTop: 2 }} />
                  <Text style={styles.alertText}>Didn't receive the code? Refresh your email and check your 'Spam' folder.</Text>
                </View>
              </>
            ) : null}

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  logoContainer: { flexDirection: 'row', alignItems: 'center' },
  logoIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  logoText: { color: colors.textPrimary, fontSize: 14, fontWeight: 'bold' },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  headerToggleBtn: { color: colors.primary, fontSize: 14, fontWeight: 'bold', marginRight: 16 },
  closeBtn: { padding: 4, height: 40, justifyContent: 'center', alignItems: 'center', },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: 'bold', marginBottom: 24 },

  googleBtn: { backgroundColor: '#4285F4', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10, borderRadius: 4, marginBottom: 24 },
  googleIconPlaceholder: { width: 28, height: 28, backgroundColor: '#FFF', borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  googleBtnText: { color: '#FFF', fontSize: 15, fontWeight: '600' },

  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textSecondary, paddingHorizontal: 12, fontSize: 12 },

  inputContainer: { backgroundColor: colors.surface, borderRadius: 8, marginBottom: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border },
  input: { color: colors.textPrimary, paddingVertical: 14, fontSize: 14 },

  submitBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 8, alignItems: 'center', marginTop: 8, marginBottom: 24 },
  submitBtnText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },

  loginLinksRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  linkText: { color: colors.textSecondary, fontSize: 12 },

  signupPromptRow: { flexDirection: 'row', marginBottom: 16 },
  grayText: { color: colors.textSecondary, fontSize: 12 },
  primaryText: { color: colors.primary, fontSize: 12, fontWeight: 'bold' },
  primaryTextUnderline: { color: colors.primary, fontSize: 12, textDecorationLine: 'underline' },

  disclaimerText: { color: colors.textSecondary, fontSize: 11, lineHeight: 18, marginBottom: 32 },

  checkboxRow: { flexDirection: 'row', marginBottom: 16, paddingRight: 16 },
  checkboxText: { color: colors.textSecondary, fontSize: 11, lineHeight: 18, marginLeft: 12, flex: 1 },

  bottomFooter: { marginTop: 40, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 20 },

  subHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, paddingVertical: 8 },
  subHeaderTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: 'bold' },
  subText: { color: colors.textSecondary, fontSize: 13, marginBottom: 16 },
  alertBox: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 12, flexDirection: 'row', marginBottom: 24, borderWidth: 1, borderColor: colors.border },
  alertText: { color: colors.textSecondary, fontSize: 12, flex: 1, lineHeight: 18 },
});
