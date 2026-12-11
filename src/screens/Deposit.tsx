import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import AuthModal from '../components/AuthModal';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  AUTH_STORAGE_KEYS,
  generateUuidV4,
  parseGatewayError,
  SPOT_DEPOSIT_ASSETS,
  SpotDepositAssetSymbol,
  spotWalletDeposit,
} from '../services/authApiService';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CreditCard,
  Landmark,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react-native';

const CARD_LINES = Array.from({ length: 30 }, (_, i) => ({
  x1: -100 + i * 20,
  y1: 150,
  x2: i * 20,
  y2: 0,
}));

const PRESETS_BY_ASSET: Record<SpotDepositAssetSymbol, { label: string; value: string }[]> = {
  INR: [
    { label: '₹1,000', value: '1000' },
    { label: '₹5,000', value: '5000' },
    { label: '₹10,000', value: '10000' },
    { label: '₹50,000', value: '50000' },
  ],
  USDT: [
    { label: '$10', value: '10' },
    { label: '$50', value: '50' },
    { label: '$100', value: '100' },
    { label: '$500', value: '500' },
  ],
};

interface DepositMethod {
  id: string;
  name: string;
  sub: string;
  recommended?: boolean;
  icon: 'upi' | 'bank' | 'card';
}

const DEPOSIT_METHODS: DepositMethod[] = [
  {
    id: 'upi',
    name: 'UPI',
    sub: 'Instant · free',
    recommended: true,
    icon: 'upi',
  },
  {
    id: 'bank',
    name: 'Bank transfer',
    sub: 'IMPS / NEFT · free',
    icon: 'bank',
  },
  {
    id: 'card',
    name: 'Debit card',
    sub: 'Verified users only',
    icon: 'card',
  },
];

function sanitizeDecimalInput(text: string): string {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  const intPart = cleaned.slice(0, dotIdx);
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2);
  return `${intPart}.${decPart}`;
}

export default function Deposit({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { isLoggedIn, token, user, logout, fetchFuturesWallet } = useAuth();

  const [selectedAsset, setSelectedAsset] = useState<SpotDepositAssetSymbol>('INR');
  const [assetDropdownVisible, setAssetDropdownVisible] = useState(false);
  const [amountInput, setAmountInput] = useState('5000');
  const [selectedPreset, setSelectedPreset] = useState<string>('5000');
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [depositLoading, setDepositLoading] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const amountInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  // Reuse the same Idempotency-Key UUID if retrying the exact same failed deposit (assetId + amount).
  // Generate a new UUID whenever asset/amount changes or after a deposit succeeds.
  const pendingIdempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const activeAssetConfig = SPOT_DEPOSIT_ASSETS[selectedAsset];
  const assetPresets = PRESETS_BY_ASSET[selectedAsset];
  const activeMethodObj = DEPOSIT_METHODS.find((m) => m.id === selectedMethod);

  const showToast = useCallback((msg: string, variant: ToastVariant = 'error') => {
    setToastMessage(msg);
    setToastVariant(variant);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleSelectAsset = (nextAsset: SpotDepositAssetSymbol) => {
    setAssetDropdownVisible(false);
    if (nextAsset === selectedAsset) return;
    setSelectedAsset(nextAsset);
    const defaultVal = nextAsset === 'INR' ? '5000' : '100';
    setAmountInput(defaultVal);
    setSelectedPreset(defaultVal);
    pendingIdempotencyRef.current = null;
  };

  const handleSelectPreset = (value: string) => {
    if (value === 'Custom') {
      setSelectedPreset('Custom');
      setTimeout(() => amountInputRef.current?.focus(), 50);
      return;
    }
    setSelectedPreset(value);
    setAmountInput(value);
  };

  const handleChangeAmountText = (text: string) => {
    const sanitized = sanitizeDecimalInput(text);
    setAmountInput(sanitized);
    const matchingPreset = assetPresets.find((p) => p.value === sanitized);
    setSelectedPreset(matchingPreset ? matchingPreset.value : 'Custom');
  };

  const formattedDisplayAmount = useMemo(() => {
    const numeric = Number(amountInput);
    if (!amountInput || !Number.isFinite(numeric) || numeric <= 0) {
      return `${activeAssetConfig.sign}0`;
    }
    if (selectedAsset === 'INR') {
      return `₹${numeric.toLocaleString('en-IN', {
        maximumFractionDigits: 2,
      })}`;
    }
    return `$${numeric.toLocaleString('en-US', {
      maximumFractionDigits: 2,
    })}`;
  }, [amountInput, activeAssetConfig.sign, selectedAsset]);

  const handleDepositSubmit = async () => {
    if (depositLoading) return;

    if (!isLoggedIn) {
      showToast('Please login first to continue with deposit', 'error');
      setAuthModalVisible(true);
      return;
    }

    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first to continue with deposit', 'error');
      setAuthModalVisible(true);
      return;
    }

    const numericAmount = Number(amountInput.trim());
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Please enter a valid deposit amount', 'error');
      amountInputRef.current?.focus();
      return;
    }

    const formattedAmount = numericAmount.toFixed(2);
    const assetId = activeAssetConfig.assetId;
    const signature = `${assetId}:${formattedAmount}`;

    const idempotencyKey =
      pendingIdempotencyRef.current?.signature === signature
        ? pendingIdempotencyRef.current.key
        : generateUuidV4();
    pendingIdempotencyRef.current = { signature, key: idempotencyKey };

    try {
      setDepositLoading(true);
      const res = await spotWalletDeposit(
        {
          assetId,
          amount: formattedAmount,
          idempotencyKey,
        },
        activeToken,
      );

      // Clear after success so the next deposit creates a brand new UUID
      pendingIdempotencyRef.current = null;
      showToast(
        res.message || `${formattedDisplayAmount} (${selectedAsset}) deposited successfully`,
        'success',
      );
      fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => {});
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        const expiredMsg = parsed.message || 'Session expired, please login again';
        showToast(expiredMsg, 'error');
        await logout();
        navigation?.reset?.({
          index: 1,
          routes: [
            { name: 'Welcome' },
            {
              name: 'Login',
              params: {
                initialMessage: expiredMsg,
                initialMessageVariant: 'error',
              },
            },
          ],
        });
        return;
      }

      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setDepositLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      <AuthToast message={toastMessage} variant={toastVariant} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Deposit</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>
        {/* Blue Account Card */}
        <View style={styles.mainAccountCard}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
            <Defs>
              <LinearGradient id="depCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#2F54EB" stopOpacity="1" />
                <Stop offset="100%" stopColor="#1D39C4" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#depCardGrad)" />
            {CARD_LINES.map((line, idx) => (
              <Line
                key={idx}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke="rgba(255, 255, 255, 0.09)"
                strokeWidth={1.2}
              />
            ))}
          </Svg>

          <View style={styles.cardContent}>
            <View style={styles.cardTopRow}>
              <View style={styles.cardTopLeft}>
                <Text style={styles.accountName}>Main account</Text>
                <View style={styles.crossBadge}>
                  <Text style={styles.crossBadgeText}>
                    {(user?.marginMode || 'CROSS').toUpperCase()}
                  </Text>
                </View>
              </View>
              <Text style={styles.uidText}>#MX-{user?.uid || '391790'}</Text>
            </View>
            <Text style={styles.balanceText}>
              {isLoggedIn ? user?.balance || '₹0.00' : '₹32,16,000.00'}
            </Text>
          </View>
        </View>

        {/* Proof of reserves note */}
        <View style={styles.trustNoteRow}>
          <ShieldCheck size={14} color="#10B981" />
          <Text style={styles.trustNoteText}>
            Your funds: proof of reserves 104% · insurance fund ₹42 Cr
          </Text>
        </View>

        {/* AMOUNT Section */}
        <Text style={styles.sectionHeading}>AMOUNT</Text>

        {/* Amount TextInput + INR/USDT Dropdown */}
        <View
          style={[
            styles.amountInputContainer,
            inputFocused && styles.amountInputContainerFocused,
          ]}>
          <Text style={styles.currencyPrefix}>{activeAssetConfig.sign}</Text>
          <TextInput
            ref={amountInputRef}
            style={styles.amountTextInput}
            value={amountInput}
            onChangeText={handleChangeAmountText}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder="Enter amount"
            placeholderTextColor={colors.text3 || '#71747A'}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />
          <View style={styles.inputDivider} />
          <TouchableOpacity
            style={styles.assetDropdownTrigger}
            activeOpacity={0.75}
            onPress={() => setAssetDropdownVisible(true)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.assetDropdownText}>{selectedAsset}</Text>
            <ChevronDown size={15} color={colors.text2 || '#A2A6B0'} />
          </TouchableOpacity>
        </View>

        {/* Preset Chips */}
        <View style={styles.amountChipsRow}>
          {assetPresets.map((preset) => {
            const isSelected = selectedPreset === preset.value;
            return (
              <TouchableOpacity
                key={preset.value}
                style={[styles.amountChip, isSelected && styles.amountChipSelected]}
                activeOpacity={0.8}
                onPress={() => handleSelectPreset(preset.value)}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text
                  style={[styles.amountChipText, isSelected && styles.amountChipTextSelected]}>
                  {preset.label}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[styles.amountChip, selectedPreset === 'Custom' && styles.amountChipSelected]}
            activeOpacity={0.8}
            onPress={() => handleSelectPreset('Custom')}
            hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
            <Text
              style={[
                styles.amountChipText,
                selectedPreset === 'Custom' && styles.amountChipTextSelected,
              ]}>
              Custom
            </Text>
          </TouchableOpacity>
        </View>

        {/* Deposit Methods Section */}
        <Text style={styles.methodsTitle}>Deposit methods</Text>
        <View style={styles.methodsGrid}>
          {DEPOSIT_METHODS.map((method) => {
            const isSelected = selectedMethod === method.id;
            return (
              <TouchableOpacity
                key={method.id}
                style={[styles.methodCard, isSelected && styles.methodCardSelected]}
                activeOpacity={0.8}
                onPress={() => setSelectedMethod(method.id)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                {method.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedBadgeText}>RECOMMENDED</Text>
                  </View>
                )}
                <View style={styles.methodIconBox}>
                  {method.icon === 'upi' && (
                    <Smartphone size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                  {method.icon === 'bank' && (
                    <Landmark size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                  {method.icon === 'card' && (
                    <CreditCard size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                </View>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodSub}>{method.sub}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Deposit CTA Button */}
        <TouchableOpacity
          style={[styles.depositCtaBtn, depositLoading && { opacity: 0.7 }]}
          activeOpacity={0.85}
          disabled={depositLoading}
          onPress={handleDepositSubmit}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          {depositLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.depositCtaText}>
              Deposit {formattedDisplayAmount} via {activeMethodObj?.name || 'UPI'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Footer Note Box */}
        <TouchableOpacity
          style={styles.footerNoteBox}
          activeOpacity={0.75}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.footerNoteText}>
            Some methods are only for verified users.{' '}
            <Text style={styles.verifyLinkText}>Verify your account →</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Asset Dropdown Modal (INR / USDT) */}
      <Modal
        visible={assetDropdownVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAssetDropdownVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setAssetDropdownVisible(false)}
          />
          <View style={[styles.dropdownSheet, { paddingBottom: Math.max(20, insets.bottom + 8) }]}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Select Deposit Asset</Text>
              <TouchableOpacity
                onPress={() => setAssetDropdownVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>
            {(['INR', 'USDT'] as SpotDepositAssetSymbol[]).map((assetKey) => {
              const item = SPOT_DEPOSIT_ASSETS[assetKey];
              const active = selectedAsset === assetKey;
              return (
                <TouchableOpacity
                  key={assetKey}
                  style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                  activeOpacity={0.8}
                  onPress={() => handleSelectAsset(assetKey)}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  <View style={styles.dropdownOptionLeft}>
                    <View style={[styles.assetBadgeCircle, active && styles.assetBadgeCircleActive]}>
                      <Text
                        style={[
                          styles.assetBadgeSign,
                          active && styles.assetBadgeSignActive,
                        ]}>
                        {item.sign}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.dropdownOptionSymbol}>{item.symbol}</Text>
                      <Text style={styles.dropdownOptionName}>{item.name}</Text>
                    </View>
                  </View>
                  {active && <Check size={18} color={colors.accent || '#3E63DD'} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      <AuthModal
        visible={authModalVisible}
        onClose={() => setAuthModalVisible(false)}
        initialMode="login"
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.10)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    headerTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 20,
      fontWeight: '700',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 8,
    },

    // Blue Main Account Card
    mainAccountCard: {
      backgroundColor: '#1E40AF',
      borderRadius: 14,
      position: 'relative',
      overflow: 'hidden',
    },
    cardContent: {
      padding: 16,
      minHeight: 96,
      justifyContent: 'space-between',
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    cardTopLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    accountName: {
      color: 'rgba(255, 255, 255, 0.95)',
      fontSize: 13,
      fontWeight: '600',
    },
    crossBadge: {
      backgroundColor: 'rgba(255, 255, 255, 0.20)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    crossBadgeText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    uidText: {
      color: 'rgba(255, 255, 255, 0.80)',
      fontSize: 11.5,
      fontWeight: '500',
      fontVariant: ['tabular-nums'],
    },
    balanceText: {
      color: '#FFFFFF',
      fontSize: 26,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      marginTop: 10,
    },

    // Trust Note
    trustNoteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 10,
      gap: 6,
    },
    trustNoteText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 12,
      fontWeight: '500',
    },

    // Amount Section
    sectionHeading: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.5,
      marginTop: 20,
      marginBottom: 10,
      textTransform: 'uppercase',
    },
    amountInputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 46,
      borderRadius: 10,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22, 23, 27, 0.12)',
      paddingHorizontal: 12,
      marginBottom: 10,
    },
    amountInputContainerFocused: {
      borderColor: colors.accent || '#3E63DD',
    },
    currencyPrefix: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      marginRight: 6,
    },
    amountTextInput: {
      flex: 1,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    inputDivider: {
      width: 1,
      height: 22,
      backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22, 23, 27, 0.10)',
      marginHorizontal: 10,
    },
    assetDropdownTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingVertical: 4,
      paddingHorizontal: 4,
    },
    assetDropdownText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
    },
    amountChipsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    amountChip: {
      flex: 1,
      height: 30,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22, 23, 27, 0.12)',
    },
    amountChipSelected: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    amountChipText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '500',
      fontVariant: ['tabular-nums'],
    },
    amountChipTextSelected: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },

    // Methods
    methodsTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
      marginTop: 22,
      marginBottom: 12,
    },
    methodsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    methodCard: {
      width: '48.2%',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 14,
      paddingVertical: 18,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.10)',
      minHeight: 110,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    methodCardSelected: {
      borderColor: '#0040E9',
      borderWidth: 1.5,
      backgroundColor: isDark ? 'rgba(0, 64, 233, 0.08)' : '#FFFFFF',
    },
    recommendedBadge: {
      position: 'absolute',
      top: -9,
      alignSelf: 'center',
      backgroundColor: '#0040E9',
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      zIndex: 10,
    },
    recommendedBadgeText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    methodIconBox: {
      marginBottom: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    methodName: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    methodSub: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
      textAlign: 'center',
    },

    // CTA
    depositCtaBtn: {
      backgroundColor: colors.accent || '#3E63DD',
      borderRadius: 10,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 24,
    },
    depositCtaText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },

    // Footer
    footerNoteBox: {
      marginTop: 16,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
    },
    footerNoteText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      lineHeight: 18,
    },
    verifyLinkText: {
      color: '#0040E9',
      fontSize: 12,
      fontWeight: '600',
    },

    // Dropdown Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'flex-end',
    },
    dropdownSheet: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      paddingHorizontal: 16,
      paddingTop: 16,
      borderTopWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    dropdownHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    dropdownTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
    },
    dropdownOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F8F9FB',
      marginBottom: 10,
    },
    dropdownOptionActive: {
      borderColor: colors.accent || '#3E63DD',
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.12)' : 'rgba(62, 99, 221, 0.06)',
    },
    dropdownOptionLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    assetBadgeCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    assetBadgeCircleActive: {
      backgroundColor: colors.accent || '#3E63DD',
    },
    assetBadgeSign: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
    },
    assetBadgeSignActive: {
      color: '#FFFFFF',
    },
    dropdownOptionSymbol: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    dropdownOptionName: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 1,
    },
  });
