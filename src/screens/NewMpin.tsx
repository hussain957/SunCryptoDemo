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

const { width } = Dimensions.get('window');
const BG_MOON_TOP_RIGHT = require('../assets/images/bg_login.png');

export default function NewMpin({ navigation }: any) {
  const [newMpin, setNewMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [showNewMpin, setShowNewMpin] = useState(false);
  const [showConfirmMpin, setShowConfirmMpin] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [focusedField, setFocusedField] = useState<'new' | 'confirm' | null>(null);

  const hasFourDigits = newMpin.length === 4;
  const isNotSimple =
    newMpin.length > 0 &&
    newMpin !== '1111' &&
    newMpin !== '1234' &&
    newMpin !== '0000' &&
    newMpin !== '2222' &&
    newMpin !== '3333';
  const isMatch =
    confirmMpin.length === 4 && newMpin.length === 4 && newMpin === confirmMpin;

  const isFormValid = hasFourDigits && isNotSimple && isMatch;

  const handleUpdateMpin = () => {
    if (isFormValid) {
      setIsSuccess(true);
    }
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login');
  };

  const handleBack = () => {
    if (isSuccess) {
      setIsSuccess(false);
    } else {
      navigation.goBack();
    }
  };

  return (
    <ImageBackground source={BG_MOON_TOP_RIGHT} style={styles.container} resizeMode="cover">
      <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.topNavRow}>
          {!isSuccess && (
            <TouchableOpacity
              style={styles.navCircleBtn}
              onPress={handleBack}
              activeOpacity={0.7}
            >
              <ArrowLeft size={18} color={colors.text1} />
            </TouchableOpacity>
          )}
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
                        newMpin.length > 0 && styles.inputWrapperFilled,
                      ]}
                    >
                      <Lock size={18} color={focusedField === 'new' ? colors.accent : colors.text3} style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        value={newMpin}
                        onChangeText={setNewMpin}
                        placeholder="4 digits"
                        placeholderTextColor={colors.text3}
                        keyboardType="numeric"
                        secureTextEntry={!showNewMpin}
                        maxLength={4}
                        onFocus={() => setFocusedField('new')}
                        onBlur={() => setFocusedField(null)}
                      />
                      <TouchableOpacity
                        onPress={() => setShowNewMpin(!showNewMpin)}
                        activeOpacity={0.7}
                      >
                        {showNewMpin ? (
                          <EyeOff size={18} color={colors.text2} />
                        ) : (
                          <Eye size={18} color={colors.text3} />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View>
                    <Text style={styles.inputLabel}>CONFIRM NEW MPIN</Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'confirm' && styles.inputWrapperFocused,
                        confirmMpin.length > 0 && styles.inputWrapperFilled,
                      ]}
                    >
                      <Lock size={18} color={focusedField === 'confirm' ? colors.accent : colors.text3} style={styles.inputIcon} />
                      <TextInput
                        style={styles.textInput}
                        value={confirmMpin}
                        onChangeText={setConfirmMpin}
                        placeholder="4 digits"
                        placeholderTextColor={colors.text3}
                        keyboardType="numeric"
                        secureTextEntry={!showConfirmMpin}
                        maxLength={4}
                        onFocus={() => setFocusedField('confirm')}
                        onBlur={() => setFocusedField(null)}
                      />
                      <TouchableOpacity
                        onPress={() => setShowConfirmMpin(!showConfirmMpin)}
                        activeOpacity={0.7}
                      >
                        {showConfirmMpin ? (
                          <EyeOff size={18} color={colors.text2} />
                        ) : (
                          <Eye size={18} color={colors.text3} />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <View style={styles.rulesRow}>
                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={hasFourDigits ? colors.pos : colors.text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.ruleText,
                        hasFourDigits && styles.ruleTextValid,
                      ]}
                    >
                      4 digits
                    </Text>
                  </View>

                  <View style={styles.ruleItem}>
                    <Check
                      size={12}
                      color={isNotSimple && hasFourDigits ? colors.pos : colors.text3}
                      strokeWidth={2.5}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.ruleText,
                        isNotSimple && hasFourDigits && styles.ruleTextValid,
                      ]}
                    >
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
                    <Text
                      style={[
                        styles.ruleText,
                        isMatch && styles.ruleTextValid,
                      ]}
                    >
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
                  disabled={!isFormValid}
                  activeOpacity={0.85}
                >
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
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.successContainer}>
                <View style={styles.headerSection}>
                  <Text style={styles.titleNew}>MPIN</Text>
                  <Text style={styles.titleMpin}>updated</Text>
                  <Text style={styles.subtitle}>
                    Your new MPIN is set. Use it next time you log in or confirm a trade.
                  </Text>
                </View>

                <View style={styles.shieldContainer}>
                  <View style={styles.shieldOuterGlow}>
                    <View style={styles.shieldCircle}>
                      <ShieldCheck size={36} color={colors.pos} strokeWidth={2.2} />
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.backLoginBtn}
                  onPress={handleBackToLogin}
                  activeOpacity={0.85}
                >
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
    paddingHorizontal: 22,
    paddingTop: 105,
    paddingBottom: 28,
  },
  headerSection: {
    marginBottom: 26,
  },
  titleNew: {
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
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 2,
    height: 52,
    padding: 0,
  },
  rulesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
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
    marginTop: 24,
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
    flex: 1,
  },
  shieldContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 45,
  },
  shieldOuterGlow: {
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    backgroundColor: colors.posSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.pos,
  },
  shieldCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.onPos,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLoginBtn: {
    backgroundColor: colors.accent,
    height: 50,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  backLoginText: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '700',
  },
});
