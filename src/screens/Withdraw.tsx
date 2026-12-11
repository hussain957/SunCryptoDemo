import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import {
  AUTH_STORAGE_KEYS,
  getProfileUser,
  isWithdrawLockActive,
} from '../services/authApiService';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react-native';

export default function Withdraw({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const { token, withdrawLockedUntil, updateProfileFromApi } = useAuth();
  const insets = useSafeAreaInsets();

  const [amount, setAmount] = useState('');
  const [lockModalDismissed, setLockModalDismissed] = useState(false);

  const isLocked = isWithdrawLockActive(withdrawLockedUntil);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const activeToken =
          token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
        if (!activeToken || !active) return;
        const res = await getProfileUser(activeToken);
        if (active && res?.data) {
          await updateProfileFromApi(res.data);
        }
      } catch {
        // Non-fatal
      }
    })();
    return () => {
      active = false;
    };
  }, [token, updateProfileFromApi]);

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const maxAmount = '31,40,250';

  const handleMaxPress = () => {
    setAmount('3140250');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Withdraw</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>

        {/* Verification Checklist Card */}
        <View style={styles.verificationCard}>
          <Text style={styles.verificationTitle}>
            Finish verification to withdraw · 2 of 3 done
          </Text>

          <View style={styles.stepsContainer}>
            {/* Step 1: Phone */}
            <View style={styles.stepRow}>
              <View style={styles.stepIndicatorCol}>
                <View style={styles.stepCompletedCircle}>
                  <Check size={12} color="#FFFFFF" strokeWidth={3} />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContentCol}>
                <Text style={styles.stepName}>Phone</Text>
                <Text style={styles.stepSub}>Verified with OTP</Text>
              </View>
            </View>

            {/* Step 2: Bank account */}
            <View style={styles.stepRow}>
              <View style={styles.stepIndicatorCol}>
                <View style={styles.stepCompletedCircle}>
                  <Check size={12} color="#FFFFFF" strokeWidth={3} />
                </View>
                <View style={styles.stepLine} />
              </View>
              <View style={styles.stepContentCol}>
                <Text style={styles.stepName}>Bank account</Text>
                <Text style={styles.stepSub}>HDFC Bank ••4321 verified</Text>
              </View>
            </View>

            {/* Step 3: KYC */}
            <View style={styles.stepRow}>
              <View style={styles.stepIndicatorCol}>
                <View style={styles.stepPendingCircle}>
                  <View style={styles.stepPendingDot} />
                </View>
              </View>
              <View style={styles.stepContentCol}>
                <Text style={styles.stepName}>KYC</Text>
                <Text style={styles.stepSub}>PAN, Aadhaar and selfie · about 2 min</Text>
              </View>
            </View>
          </View>

          {/* KYC CTA inside card */}
          <TouchableOpacity
            style={styles.kycBtn}
            activeOpacity={0.85}
            onPress={() => navigation?.navigate?.('Verification')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.kycBtnText}>Complete KYC (2 min) · +₹100 rebate</Text>
          </TouchableOpacity>
        </View>

        {/* FROM Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>From</Text>
          <TouchableOpacity style={styles.selectBox} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.selectText}>Main account · ₹31,40,250 available</Text>
            <ChevronDown size={18} color={isDark ? '#A2A6B0' : '#555A65'} />
          </TouchableOpacity>
        </View>

        {/* TO Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>To</Text>
          <TouchableOpacity style={styles.selectBox} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.selectText}>HDFC Bank ••4321</Text>
            <ChevronDown size={18} color={isDark ? '#A2A6B0' : '#555A65'} />
          </TouchableOpacity>
        </View>

        {/* AMOUNT Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Amount</Text>
          <View style={styles.amountInputContainer}>
            <Text style={styles.currencySymbol}>₹</Text>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={isDark ? '#71747A' : '#A2A6B0'}
              keyboardType="decimal-pad"
            />
            <TouchableOpacity
              style={styles.maxBtn}
              activeOpacity={0.6}
              onPress={handleMaxPress}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.maxBtnText}>MAX</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.helperRow}>
            <Text style={styles.helperText}>Fee ₹10</Text>
            <Text style={styles.helperText}>Arrives in ~30 min</Text>
          </View>
        </View>

        {/* Withdraw CTA */}
        <TouchableOpacity
          style={styles.withdrawBtn}
          activeOpacity={0.85}
          onPress={() => {
            if (isLocked) {
              setLockModalDismissed(false);
            }
          }}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Text style={styles.withdrawBtnText}>
            {isLocked ? 'Withdrawals Locked (24h)' : 'Withdraw'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <WithdrawalLockModal
        visible={isLocked && !lockModalDismissed}
        withdrawLockedUntil={withdrawLockedUntil}
        onClose={() => {
          setLockModalDismissed(true);
          if (navigation?.canGoBack?.()) {
            navigation.goBack();
          }
        }}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? (colors.bg0 || '#0D0E10') : '#FFFFFF',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    backBtn: {
      padding: 4,
      marginRight: 12,
    },
    headerTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 18,
      fontWeight: '700',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },

    // Verification Card
    verificationCard: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.10)',
      marginBottom: 20,
    },
    verificationTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13.5,
      fontWeight: '600',
      marginBottom: 16,
    },
    stepsContainer: {
      marginBottom: 16,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    stepIndicatorCol: {
      alignItems: 'center',
      width: 24,
      marginRight: 12,
    },
    stepCompletedCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: isDark ? '#00BD84' : '#00875F',
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepPendingCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: '#0040E9',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
    },
    stepPendingDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#0040E9',
    },
    stepLine: {
      width: 2,
      height: 28,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      marginVertical: 2,
    },
    stepContentCol: {
      flex: 1,
      paddingBottom: 16,
    },
    stepName: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 18,
    },
    stepSub: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 12,
      marginTop: 2,
      fontWeight: '400',
    },
    kycBtn: {
      backgroundColor: '#5273E6',
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kycBtnText: {
      color: '#FFFFFF',
      fontSize: 13.5,
      fontWeight: '600',
    },

    // Form Fields
    fieldGroup: {
      marginBottom: 18,
    },
    fieldLabel: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 12,
      fontWeight: '500',
      marginBottom: 8,
    },
    selectBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 48,
    },
    selectText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },

    // Amount Input
    amountInputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 48,
    },
    currencySymbol: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 15,
      fontWeight: '600',
      marginRight: 6,
    },
    amountInput: {
      flex: 1,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '600',
      paddingVertical: 0,
      fontVariant: ['tabular-nums'],
    },
    maxBtn: {
      paddingHorizontal: 6,
      paddingVertical: 4,
    },
    maxBtnText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    helperRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
      paddingHorizontal: 2,
    },
    helperText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      fontSize: 12,
      fontWeight: '400',
      fontVariant: ['tabular-nums'],
    },

    // Withdraw CTA
    withdrawBtn: {
      backgroundColor: colors.accent || '#3E63DD',
      borderRadius: 10,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 10,
    },
    withdrawBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
  });

