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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

export default function VerifyOtp({ navigation, route }: any) {
  const { login } = useAuth();
  const phoneNumber = route?.params?.phoneNumber || '+91 9876543210';
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [timer, setTimer] = useState(28);

  const inputsRef = useRef<any[]>([]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const handleOtpChange = (value: string, index: number) => {
    setHasError(false);
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const isOtpComplete = otp.every((digit) => digit.length === 1);

  const handleVerify = () => {
    const code = otp.join('');
    if (code === '000000') {
      setHasError(true);
      return;
    }
    login();
    navigation.navigate('MainTabs');
  };

  const handleResend = () => {
    if (timer === 0) {
      setTimer(30);
      setOtp(['', '', '', '', '', '']);
      setHasError(false);
      inputsRef.current[0]?.focus();
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  return (
    <ImageBackground source={BG_MOON_TOP_RIGHT} style={styles.container} resizeMode="cover">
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
              <Text style={styles.titleVerify}>Verify</Text>
              <Text style={styles.titleOtp}>OTP</Text>
              <Text style={styles.subtitle}>
                Enter the 6-digit code sent to{' '}
                <Text style={styles.phoneHighlight}>{phoneNumber}</Text>.
              </Text>
            </View>

            <View style={styles.otpRow}>
              {otp.map((digit, index) => {
                const isCurrentFocused = focusedIndex === index;
                const isDigitFilled = digit.length > 0;

                return (
                  <View
                    key={index}
                    style={[
                      styles.otpBox,
                      isCurrentFocused && styles.otpBoxFocused,
                      isDigitFilled && styles.otpBoxFilled,
                      hasError && styles.otpBoxError,
                    ]}
                  >
                    <TextInput
                      ref={(ref) => {
                        inputsRef.current[index] = ref;
                      }}
                      style={[styles.otpInput, hasError && styles.otpInputError]}
                      value={digit}
                      onChangeText={(val) => handleOtpChange(val, index)}
                      onKeyPress={(e) => handleKeyPress(e, index)}
                      onFocus={() => setFocusedIndex(index)}
                      keyboardType="number-pad"
                      maxLength={1}
                      selectTextOnFocus
                    />
                  </View>
                );
              })}
            </View>

            {hasError && (
              <Text style={styles.errorText}>
                That code is not right. 2 tries left.
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.verifyBtn,
                isOtpComplete ? styles.verifyBtnActive : styles.verifyBtnDisabled,
              ]}
              onPress={handleVerify}
              disabled={!isOtpComplete}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.verifyBtnText,
                  isOtpComplete ? styles.verifyTextActive : styles.verifyTextDisabled,
                ]}
              >
                Verify
              </Text>
              <ArrowRight
                size={16}
                color={isOtpComplete ? colors.text1 : colors.text3}
                style={{ marginLeft: 6 }}
              />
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
                  <Text style={styles.resendTimerText}>Didn't get it? </Text>
                  <TouchableOpacity onPress={handleResend} activeOpacity={0.7}>
                    <Text style={styles.resendActiveText}>Resend OTP</Text>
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
    paddingHorizontal: 22,
    paddingTop: 105,
    paddingBottom: 28,
  },
  headerSection: {
    marginBottom: 28,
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
  subtitle: {
    color: colors.text2,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    maxWidth: width * 0.85,
  },
  phoneHighlight: {
    color: colors.text1,
    fontWeight: '700',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  otpBox: {
    width: (width - 44 - 40) / 6,
    height: 52,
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
  errorText: {
    color: colors.neg,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 14,
    marginTop: 2,
  },
  verifyBtn: {
    height: 50,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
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
