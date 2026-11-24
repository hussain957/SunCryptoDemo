import React, { useState } from 'react';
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
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius } from '../theme/colors';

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
  const [referralCode, setReferralCode] = useState('');
  const [showReferral, setShowReferral] = useState(false);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [taxResidentAccepted, setTaxResidentAccepted] = useState(false);

  const [focusedField, setFocusedField] = useState<string | null>(null);

  const isFormValid =
    name.trim().length >= 2 &&
    mobileNumber.replace(/[^0-9]/g, '').length >= 10 &&
    email.includes('@') &&
    email.includes('.') &&
    mpin.length === 4 &&
    termsAccepted &&
    taxResidentAccepted;

  const handleCreateAccount = () => {
    if (isFormValid) {
      navigation.navigate('VerifyOtp', { phoneNumber: `+91 ${mobileNumber}` });
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <ImageBackground source={BG_SIGNUP} style={styles.container} resizeMode="cover">
      <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.topNavRow}>
          <TouchableOpacity
            style={styles.navCircleBtn}
            onPress={handleBack}
            activeOpacity={0.7}
          >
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
              <Text style={styles.titleCreate}>Create</Text>
              <Text style={styles.titleAccount}>account</Text>
            </View>

            <View style={styles.formSection}>
              <View
                style={[
                  styles.inputBox,
                  focusedField === 'name' && styles.inputBoxFocused,
                  name.length > 0 && styles.inputBoxFilled,
                ]}
              >
                <User size={18} color={focusedField === 'name' ? colors.accent : colors.text3} style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  value={name}
                  onChangeText={setName}
                  placeholder="Name"
                  placeholderTextColor={colors.text3}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              <View
                style={[
                  styles.inputBox,
                  focusedField === 'mobile' && styles.inputBoxFocused,
                  mobileNumber.length > 0 && styles.inputBoxFilled,
                ]}
              >
                <Phone size={18} color={focusedField === 'mobile' ? colors.accent : colors.text3} style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  value={mobileNumber}
                  onChangeText={setMobileNumber}
                  placeholder="Mobile number"
                  placeholderTextColor={colors.text3}
                  keyboardType="phone-pad"
                  maxLength={10}
                  onFocus={() => setFocusedField('mobile')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              <View
                style={[
                  styles.inputBox,
                  focusedField === 'email' && styles.inputBoxFocused,
                  email.length > 0 && styles.inputBoxFilled,
                ]}
              >
                <Mail size={18} color={focusedField === 'email' ? colors.accent : colors.text3} style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email"
                  placeholderTextColor={colors.text3}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              <View
                style={[
                  styles.inputBox,
                  focusedField === 'mpin' && styles.inputBoxFocused,
                  mpin.length > 0 && styles.inputBoxFilled,
                ]}
              >
                <Lock size={18} color={focusedField === 'mpin' ? colors.accent : colors.text3} style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  value={mpin}
                  onChangeText={setMpin}
                  placeholder="Create 4-digit MPIN"
                  placeholderTextColor={colors.text3}
                  keyboardType="numeric"
                  secureTextEntry
                  maxLength={4}
                  onFocus={() => setFocusedField('mpin')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              <TouchableOpacity
                style={styles.referralLinkBtn}
                onPress={() => setShowReferral(!showReferral)}
                activeOpacity={0.7}
              >
                <Text style={styles.referralLinkText}>
                  {showReferral ? 'Hide referral' : 'Have a referral?'}
                </Text>
              </TouchableOpacity>

              {showReferral && (
                <View
                  style={[
                    styles.inputBox,
                    focusedField === 'referral' && styles.inputBoxFocused,
                    referralCode.length > 0 && styles.inputBoxFilled,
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
                    onChangeText={setReferralCode}
                    placeholder="Referral code"
                    placeholderTextColor={colors.text3}
                    autoCapitalize="characters"
                    onFocus={() => setFocusedField('referral')}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>
              )}
            </View>

            <View style={styles.checkboxSection}>
              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setTermsAccepted(!termsAccepted)}
                activeOpacity={0.8}
              >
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
                onPress={() => setTaxResidentAccepted(!taxResidentAccepted)}
                activeOpacity={0.8}
              >
                <View style={[styles.customCheckbox, taxResidentAccepted && styles.customCheckboxActive]}>
                  {taxResidentAccepted && <Check size={13} color={colors.text1} strokeWidth={2.5} />}
                </View>
                <Text style={styles.checkboxText}>
                  I confirm that I am solely a tax resident of India and not of any other country.
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.createBtn,
                isFormValid ? styles.createBtnActive : styles.createBtnDisabled,
              ]}
              onPress={handleCreateAccount}
              disabled={!isFormValid}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.createBtnText,
                  isFormValid ? styles.createTextActive : styles.createTextDisabled,
                ]}
              >
                Create account
              </Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <Text style={styles.dividerText}>or sign up with</Text>
            </View>

            <View style={styles.socialSection}>
              <TouchableOpacity style={styles.socialBtn} activeOpacity={0.75}>
                <View style={styles.socialIconBox}>
                  <GoogleLogo />
                </View>
                <Text style={styles.socialBtnText}>Continue with Google</Text>
                <ArrowRight size={16} color={colors.text3} />
              </TouchableOpacity>

              <TouchableOpacity style={styles.socialBtn} activeOpacity={0.75}>
                <View style={styles.socialIconBox}>
                  <AppleLogo />
                </View>
                <Text style={styles.socialBtnText}>Continue with Apple</Text>
                <ArrowRight size={16} color={colors.text3} />
              </TouchableOpacity>
            </View>

            <View style={styles.bottomPromptRow}>
              <Text style={styles.promptNormal}>Already have an account? </Text>
              <TouchableOpacity onPress={handleLogin} activeOpacity={0.7}>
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
    marginBottom: 18,
  },
  titleCreate: {
    color: colors.text1,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  titleAccount: {
    color: colors.accent,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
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
  referralBoxActive: {
    borderColor: colors.accent,
    backgroundColor: colors.bg2,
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
  },
  createBtn: {
    height: 50,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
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
