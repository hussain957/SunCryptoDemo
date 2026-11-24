import React, { useState } from 'react';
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
import { ArrowLeft, User, ArrowRight } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

export default function ForgotMpin({ navigation }: any) {
  const [identifier, setIdentifier] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const isFilled = identifier.trim().length >= 4;

  const handleSendCode = () => {
    if (isFilled) {
      navigation.navigate('NewMpin');
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const handleLogin = () => {
    navigation.navigate('Login');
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
              <Text style={styles.titleForgot}>Forgot</Text>
              <Text style={styles.titleMpin}>MPIN</Text>
              <Text style={styles.subtitle}>
                Enter the email or phone number on your account. We will send you a one-time code.
              </Text>
            </View>

            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>EMAIL OR PHONE NUMBER</Text>
              <View
                style={[
                  styles.inputWrapper,
                  isFocused && styles.inputWrapperFocused,
                  isFilled && styles.inputWrapperFilled,
                ]}
              >
                <User size={18} color={isFocused ? colors.accent : colors.text3} style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="name@email.com or 10-digit phone"
                  placeholderTextColor={colors.text3}
                  autoCapitalize="none"
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.sendBtn,
                isFilled ? styles.sendBtnActive : styles.sendBtnDisabled,
              ]}
              onPress={handleSendCode}
              disabled={!isFilled}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.sendBtnText,
                  isFilled ? styles.sendTextActive : styles.sendTextDisabled,
                ]}
              >
                Send code
              </Text>
              <ArrowRight
                size={16}
                color={isFilled ? colors.text1 : colors.text3}
                style={{ marginLeft: 6 }}
              />
            </TouchableOpacity>

            <View style={styles.bottomPromptRow}>
              <Text style={styles.promptNormal}>Remembered it? </Text>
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
    paddingTop: 105,
    paddingBottom: 28,
  },
  headerSection: {
    marginBottom: 28,
  },
  titleForgot: {
    color: colors.text1,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  titleMpin: {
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
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    color: colors.text1,
    fontSize: 15,
    fontWeight: '500',
    height: 52,
    padding: 0,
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
    marginTop: 36,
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
