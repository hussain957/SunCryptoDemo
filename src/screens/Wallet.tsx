import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  AUTH_STORAGE_KEYS,
  formatFuturesWalletAmount,
  isWithdrawLockActive,
  parseGatewayError,
} from '../services/authApiService';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ChevronRight,
  ShieldCheck,
  Receipt,
  Download,
  Landmark,
  Smartphone,
  Check,
  Circle,
  Clock,
  Wallet as WalletIcon,
  X,
  AlertCircle,
} from 'lucide-react-native';

type TabType = 'overview' | 'history' | 'bank';
type HistoryFilter = 'All' | 'Deposits' | 'Withdrawals' | 'Transfers' | 'Rewards';

interface Transaction {
  id: string;
  d: string;
  rd?: string;
  type: 'Withdrawal' | 'Deposit' | 'Transfer' | 'Reward';
  m: string;
  amt: string;
  st: 'Processing' | 'Credited' | 'Sent' | 'Returned' | 'Done';
  ref: string;
}

const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: '1',
    d: '14 Oct 2026, 09:12',
    rd: 'Today, 09:12',
    type: 'Withdrawal',
    m: 'IMPS → HDFC ••4321',
    amt: '−₹20,000',
    st: 'Processing',
    ref: 'UTR shown once sent',
  },
  {
    id: '2',
    d: '10 Oct 2026, 18:22',
    type: 'Deposit',
    m: 'UPI · rahul@okhdfc',
    amt: '+₹50,000',
    st: 'Credited',
    ref: 'UTR 428318220519',
  },
  {
    id: '3',
    d: '08 Oct 2026, 12:40',
    type: 'Transfer',
    m: 'Rewards wallet → Futures',
    amt: '₹1,000',
    st: 'Done',
    ref: 'TRF-20931',
  },
  {
    id: '4',
    d: '05 Oct 2026, 21:00',
    type: 'Reward',
    m: 'Weekly competition prize',
    amt: '+₹2,500',
    st: 'Credited',
    ref: 'CMP-7781',
  },
  {
    id: '5',
    d: '22 Sep 2026, 16:05',
    type: 'Withdrawal',
    m: 'IMPS → SBI ••1103',
    amt: '−₹1,50,000',
    st: 'Sent',
    ref: 'UTR 426519337402',
  },
  {
    id: '6',
    d: '18 Sep 2026, 10:31',
    type: 'Deposit',
    m: 'UPI · 98••••10@ybl',
    amt: '+₹15,000',
    st: 'Returned',
    ref: 'Paid from an account not in your name',
  },
  {
    id: '7',
    d: '02 Sep 2026, 11:05',
    type: 'Deposit',
    m: 'Bank transfer · RTGS',
    amt: '+₹31,66,000',
    st: 'Credited',
    ref: 'UTR SBINR52026090211',
  },
];

interface BankAccount {
  id: string;
  ab: string;
  name: string;
  sub: string;
  isPrimary: boolean;
}

const INITIAL_BANKS: BankAccount[] = [
  {
    id: 'hdfc',
    ab: 'HDFC',
    name: 'HDFC Bank ••4321',
    sub: 'Savings · HDFC0001234 · name matches PAN',
    isPrimary: true,
  },
  {
    id: 'sbi',
    ab: 'SBI',
    name: 'State Bank of India ••1103',
    sub: 'Savings · SBIN0004567 · name matches PAN',
    isPrimary: false,
  },
];

const INITIAL_UPIS = [
  {
    id: 'u1',
    handle: 'rahul@okhdfc',
    linked: 'Linked to HDFC ••4321',
    verified: true,
  },
  {
    id: 'u2',
    handle: '98••••10@ybl',
    linked: 'Linked to SBI ••1103',
    verified: true,
  },
];

export default function Wallet({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const isFocused = useIsFocused();
  const {
    isLoggedIn,
    token,
    logout,
    withdrawLockedUntil,
    futuresWallets,
    futuresWalletLoading,
    ensureFuturesAccount,
    fetchFuturesWallet,
  } = useAuth();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [showBalance, setShowBalance] = useState<boolean>(true);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('All');
  const [withdrawLockVisible, setWithdrawLockVisible] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Balances
  const [futuresBalance, setFuturesBalance] = useState<number>(3216000);
  const [rewardsBalance, setRewardsBalance] = useState<number>(1250);

  const inrFuturesWallet = futuresWallets.INR;
  const displayedInrFuturesBalance =
    isLoggedIn && inrFuturesWallet
      ? inrFuturesWallet.inrBalance ?? inrFuturesWallet.walletBalance
      : isLoggedIn
        ? 0
        : futuresBalance;

  // Bank & UPI state
  const [banks, setBanks] = useState<BankAccount[]>(INITIAL_BANKS);
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newIfsc, setNewIfsc] = useState('');
  const [bankError, setBankError] = useState('');

  // Transfer modal
  const [transferVisible, setTransferVisible] = useState(false);
  const [transferFrom, setTransferFrom] = useState<'futures' | 'rewards'>('rewards');
  const [transferAmount, setTransferAmount] = useState('');

  const totalBalance = displayedInrFuturesBalance + rewardsBalance;

  // Theming colors directly matching Moon Exchange spec (Light.pdf & Dark.pdf)
  const pageBg = isDark ? '#0D0E10' : '#FFFFFF';
  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.12)';
  const borderSubtleCol = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)';
  const text1Col = isDark ? '#F2F3F5' : '#16171B';
  const text2Col = isDark ? '#A2A6B0' : '#555A65';
  const text3Col = isDark ? '#71747A' : '#71747A';
  const posColor = isDark ? '#00BD84' : '#00875F';

  // .mx-b secondary button background token (--bg-3)
  const btnSecondaryBg = isDark ? '#26252A' : '#F1F1F2';

  const historyFilterScrollRef = useRef<any>(null);
  const historyFilterLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToHistoryFilter = (filter: string) => {
    const layout = historyFilterLayouts.current[filter];
    if (layout && historyFilterScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      historyFilterScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToHistoryFilter(historyFilter);
    }, 60);
    return () => clearTimeout(timer);
  }, [historyFilter]);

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

  const handleFuturesWalletError = useCallback(
    async (error: any) => {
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
    },
    [logout, navigation, showToast],
  );

  const lastWalletSyncAtRef = useRef<number>(0);

  const syncWalletFutures = useCallback(
    async (force = false) => {
      if (!isLoggedIn) return null;
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) return null;

      const now = Date.now();
      if (!force && now - lastWalletSyncAtRef.current < 1500) {
        return null;
      }
      lastWalletSyncAtRef.current = now;

      try {
        const accRes = await ensureFuturesAccount({
          force: true,
          tokenOverride: activeToken,
        });
        if (accRes?.ready) {
          return await fetchFuturesWallet({
            marginAsset: 'INR',
            tokenOverride: activeToken,
          });
        }
        return null;
      } catch (error: any) {
        await handleFuturesWalletError(error);
        return null;
      }
    },
    [isLoggedIn, token, ensureFuturesAccount, fetchFuturesWallet, handleFuturesWalletError],
  );

  useEffect(() => {
    if (!isFocused || !isLoggedIn) {
      return;
    }
    syncWalletFutures(false);
  }, [isFocused, isLoggedIn, token, syncWalletFutures]);

  const handleMoveRewards = () => {
    if (rewardsBalance <= 0) {
      showToast('No rewards balance available to move');
      return;
    }
    const moved = rewardsBalance;
    setFuturesBalance(prev => prev + moved);
    setRewardsBalance(0);
    showToast(`₹${moved.toLocaleString('en-IN')} moved to your futures account`, 'success');
  };

  const handleTransferSubmit = () => {
    const amt = parseFloat(transferAmount.replace(/,/g, ''));
    if (!amt || isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid transfer amount');
      return;
    }
    if (transferFrom === 'rewards') {
      if (amt > rewardsBalance) {
        showToast('Insufficient rewards balance');
        return;
      }
      setRewardsBalance(prev => prev - amt);
      setFuturesBalance(prev => prev + amt);
      showToast(`₹${amt.toLocaleString('en-IN')} transferred to Futures`, 'success');
    } else {
      if (amt > futuresBalance) {
        showToast('Insufficient futures balance');
        return;
      }
      setFuturesBalance(prev => prev - amt);
      setRewardsBalance(prev => prev + amt);
      showToast(`₹${amt.toLocaleString('en-IN')} transferred to Rewards`);
    }
    setTransferVisible(false);
    setTransferAmount('');
  };

  const handleMakePrimary = (id: string) => {
    setBanks(prev =>
      prev.map(b => ({
        ...b,
        isPrimary: b.id === id,
      }))
    );
    showToast('Primary bank account updated');
  };

  const handleAddBank = () => {
    setBankError('');
    if (!newAccNumber || newAccNumber.length < 8) {
      setBankError('Please enter a valid bank account number');
      return;
    }
    if (!newIfsc || newIfsc.length < 11) {
      setBankError('Please enter a valid 11-character IFSC code');
      return;
    }

    const shortAcc = newAccNumber.slice(-4);
    const ab = newIfsc.slice(0, 4).toUpperCase();
    const newBank: BankAccount = {
      id: `bank_${Date.now()}`,
      ab: ab,
      name: `${ab} Bank ••${shortAcc}`,
      sub: `Savings · ${newIfsc.toUpperCase()} · name matches PAN`,
      isPrimary: false,
    };

    setBanks(prev => [...prev, newBank]);
    setNewAccNumber('');
    setNewIfsc('');
    showToast('Bank added · ₹1 verified, name matches PAN');
  };

  const filteredTransactions = INITIAL_TRANSACTIONS.filter(t => {
    if (historyFilter === 'All') return true;
    if (historyFilter === 'Deposits') return t.type === 'Deposit';
    if (historyFilter === 'Withdrawals') return t.type === 'Withdrawal';
    if (historyFilter === 'Transfers') return t.type === 'Transfer';
    if (historyFilter === 'Rewards') return t.type === 'Reward';
    return true;
  });

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'Processing':
        return {
          bg: isDark ? 'rgba(245, 165, 36, 0.16)' : '#FEF3C7',
          color: isDark ? '#F5A524' : '#B26B00',
        };
      case 'Credited':
      case 'Done':
      case 'Sent':
        return {
          bg: isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)',
          color: isDark ? '#00BD84' : '#00875F',
        };
      case 'Returned':
        return {
          bg: isDark ? 'rgba(242, 78, 83, 0.14)' : 'rgba(214, 52, 58, 0.10)',
          color: isDark ? '#F24E53' : '#D6343A',
        };
      default:
        return {
          bg: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
          color: text2Col,
        };
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: pageBg }]}
      edges={['top', 'left', 'right']}>
      {/* Header (Left-aligned with circular back button) */}
      <View style={[styles.header, { backgroundColor: pageBg }]}>
        <TouchableOpacity
          style={[
            styles.backBtn,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#FFFFFF',
              borderColor: borderCol,
            },
          ]}
          onPress={() => navigation?.goBack?.()}
          activeOpacity={0.7}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <ArrowLeft size={18} color={text1Col} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: text1Col }]}>Wallet</Text>
      </View>

      {/* Sub-Nav Bar (Overview | History | Bank & UPI - Exact pill tabs matching HTML spec) */}
      <View style={styles.subNavBar}>
        <TouchableOpacity
          style={[
            styles.subNavItem,
            {
              backgroundColor: activeTab === 'overview'
                ? (isDark ? '#26252A' : '#F1F1F2')
                : 'transparent',
            },
          ]}
          onPress={() => setActiveTab('overview')}
          activeOpacity={0.8}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <WalletIcon
            size={15}
            color={activeTab === 'overview' ? text1Col : text2Col}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.subNavText,
              { color: activeTab === 'overview' ? text1Col : text2Col },
              activeTab === 'overview' && styles.subNavTextActive,
            ]}>
            Overview
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.subNavItem,
            {
              backgroundColor: activeTab === 'history'
                ? (isDark ? '#26252A' : '#F1F1F2')
                : 'transparent',
            },
          ]}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.8}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Clock
            size={15}
            color={activeTab === 'history' ? text1Col : text2Col}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.subNavText,
              { color: activeTab === 'history' ? text1Col : text2Col },
              activeTab === 'history' && styles.subNavTextActive,
            ]}>
            History
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.subNavItem,
            {
              backgroundColor: activeTab === 'bank'
                ? (isDark ? '#26252A' : '#F1F1F2')
                : 'transparent',
            },
          ]}
          onPress={() => setActiveTab('bank')}
          activeOpacity={0.8}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Landmark
            size={15}
            color={activeTab === 'bank' ? text1Col : text2Col}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.subNavText,
              { color: activeTab === 'bank' ? text1Col : text2Col },
              activeTab === 'bank' && styles.subNavTextActive,
            ]}>
            Bank & UPI
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">

        {/* ===================== TAB 1: OVERVIEW ===================== */}
        {activeTab === 'overview' && (
          <View style={styles.tabContainer}>
            {/* Total Balance Header */}
            <View style={styles.balanceHeaderSection}>
              <View style={styles.totalBalanceRow}>
                <Text style={[styles.balanceLabel, { color: text3Col }]}>TOTAL BALANCE</Text>
                <TouchableOpacity
                  onPress={() => setShowBalance(!showBalance)}
                  style={styles.eyeBtn}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {showBalance ? (
                    <Eye size={14} color={text3Col} />
                  ) : (
                    <EyeOff size={14} color={text3Col} />
                  )}
                </TouchableOpacity>
              </View>

              <Text style={[styles.balanceAmount, { color: text1Col }]}>
                {showBalance
                  ? `₹${totalBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : '••••••••'}
              </Text>

              <Text style={[styles.balanceSubtext, { color: text2Col }]}>
                Futures account {formatFuturesWalletAmount(displayedInrFuturesBalance, 'INR')} + Rewards wallet ₹{rewardsBalance.toLocaleString('en-IN')}
              </Text>
            </View>

            {/* Action Buttons Row */}
            <View style={styles.actionButtonsRow}>
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.accent || '#3E63DD' }]}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.('Deposit')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <ArrowDownToLine size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.primaryActionBtnText}>Deposit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryActionBtn,
                  {
                    backgroundColor: btnSecondaryBg,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  if (isWithdrawLockActive(withdrawLockedUntil)) {
                    setWithdrawLockVisible(true);
                    return;
                  }
                  navigation?.navigate?.('Withdraw');
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <ArrowUpFromLine size={15} color={text1Col} style={{ marginRight: 6 }} />
                <Text style={[styles.secondaryActionBtnText, { color: text1Col }]}>Withdraw</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryActionBtn,
                  {
                    backgroundColor: btnSecondaryBg,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => setTransferVisible(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <ArrowLeftRight size={15} color={text1Col} style={{ marginRight: 6 }} />
                <Text style={[styles.secondaryActionBtnText, { color: text1Col }]}>Transfer</Text>
              </TouchableOpacity>
            </View>

            {/* Metrics Grid */}
            <View style={styles.metricsGrid}>
              <View
                style={[
                  styles.metricCard,
                  {
                    backgroundColor: isDark ? '#16171B' : '#FAFAFB',
                    borderColor: borderCol,
                  },
                ]}>
                <Text style={[styles.metricLabel, { color: text3Col }]}>AVAILABLE TO TRADE (INR)</Text>
                <Text style={[styles.metricValue, { color: text1Col }]}>
                  {!showBalance
                    ? '••••••'
                    : isLoggedIn && inrFuturesWallet
                      ? formatFuturesWalletAmount(inrFuturesWallet.availableBalance, 'INR')
                      : isLoggedIn && futuresWalletLoading
                        ? 'Loading...'
                        : isLoggedIn
                          ? '₹0.00'
                          : '₹31,40,250'}
                </Text>
              </View>

              <View
                style={[
                  styles.metricCard,
                  {
                    backgroundColor: isDark ? '#16171B' : '#FAFAFB',
                    borderColor: borderCol,
                  },
                ]}>
                <Text style={[styles.metricLabel, { color: text3Col }]}>IN OPEN POSITIONS (INR)</Text>
                <Text style={[styles.metricValue, { color: text1Col }]}>
                  {!showBalance
                    ? '••••••'
                    : isLoggedIn && inrFuturesWallet
                      ? formatFuturesWalletAmount(inrFuturesWallet.lockedBalance, 'INR')
                      : isLoggedIn && futuresWalletLoading
                        ? 'Loading...'
                        : isLoggedIn
                          ? '₹0.00'
                          : '₹75,750'}
                </Text>
              </View>

              <View
                style={[
                  styles.metricCard,
                  styles.metricCardFull,
                  {
                    backgroundColor: isDark ? '#16171B' : '#FAFAFB',
                    borderColor: borderCol,
                  },
                ]}>
                <Text style={[styles.metricLabel, { color: text3Col }]}>WITHDRAWABLE NOW (INR)</Text>
                <Text style={[styles.metricValue, { color: text1Col }]}>
                  {!showBalance
                    ? '••••••'
                    : isLoggedIn && inrFuturesWallet
                      ? formatFuturesWalletAmount(inrFuturesWallet.withdrawableBalance, 'INR')
                      : isLoggedIn && futuresWalletLoading
                        ? 'Loading...'
                        : isLoggedIn
                          ? '₹0.00'
                          : '₹31,40,250'}
                </Text>
              </View>
            </View>

            {/* Account Cards */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTagLabel, { color: text3Col }]}>FUTURES ACCOUNT</Text>
                <View
                  style={[
                    styles.tagBadge,
                    {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22,23,27,0.06)',
                    },
                  ]}>
                  <Text style={[styles.tagBadgeText, { color: text2Col }]}>INR · CROSS</Text>
                </View>
              </View>
              <Text style={[styles.accountCardAmount, { color: text1Col }]}>
                {!showBalance
                  ? '••••••'
                  : isLoggedIn && inrFuturesWallet
                    ? formatFuturesWalletAmount(
                        inrFuturesWallet.inrBalance ?? inrFuturesWallet.walletBalance,
                        'INR',
                      )
                    : isLoggedIn && futuresWalletLoading
                      ? 'Loading...'
                      : isLoggedIn
                        ? '₹0.00'
                        : `₹${futuresBalance.toLocaleString('en-IN')}`}
              </Text>
              <Text style={[styles.accountCardSub, { color: text3Col }]}>
                {isLoggedIn && inrFuturesWallet
                  ? `INR futures wallet · Avail ${formatFuturesWalletAmount(inrFuturesWallet.availableBalance, 'INR')}`
                  : 'INR margin for futures and options.'}
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTagLabel, { color: text3Col }]}>REWARDS WALLET</Text>
              </View>
              <Text style={[styles.accountCardAmount, { color: text1Col }]}>
                ₹{rewardsBalance.toLocaleString('en-IN')}
              </Text>
              <Text style={[styles.accountCardSub, { color: text3Col }]}>
                Prizes, fee rebates and referral earnings.
              </Text>
              <TouchableOpacity
                style={[
                  styles.moveBtn,
                  {
                    backgroundColor: btnSecondaryBg,
                  },
                ]}
                activeOpacity={0.8}
                onPress={handleMoveRewards}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={[styles.moveBtnText, { color: text1Col }]}>Move to futures account</Text>
              </TouchableOpacity>
            </View>

            {/* Recent Activity Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: text1Col }]}>Recent activity</Text>
                <TouchableOpacity
                  style={styles.seeAllRow}
                  activeOpacity={0.7}
                  onPress={() => setActiveTab('history')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.seeAllText, { color: text2Col }]}>See all</Text>
                  <ChevronRight size={14} color={text2Col} />
                </TouchableOpacity>
              </View>

              <View style={styles.activityList}>
                {INITIAL_TRANSACTIONS.slice(0, 3).map((item, index) => {
                  const badge = getStatusBadge(item.st);
                  const isPositive = item.amt.startsWith('+');
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.historyItemRow,
                        index > 0 && {
                          borderTopWidth: 1,
                          borderTopColor: borderSubtleCol,
                        },
                      ]}>
                      <View style={styles.historyLeftCol}>
                        <Text style={[styles.historyTypeTitle, { color: text1Col }]}>
                          {item.type}
                        </Text>
                        <Text style={[styles.historyMethodText, { color: text2Col }]}>
                          {item.m}
                        </Text>
                        <Text style={[styles.historyDateText, { color: text3Col }]}>
                          {item.rd || item.d}
                        </Text>
                      </View>

                      <View style={styles.historyRightCol}>
                        <Text
                          style={[
                            styles.historyAmountText,
                            {
                              color: isPositive ? posColor : text1Col,
                            },
                          ]}>
                          {item.amt}
                        </Text>
                        <View style={[styles.statusBadgePill, { backgroundColor: badge.bg }]}>
                          <View style={[styles.badgeDot, { backgroundColor: badge.color }]} />
                          <Text style={[styles.statusBadgePillText, { color: badge.color }]}>
                            {item.st}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Verification Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: text1Col }]}>Verification</Text>
                <View
                  style={[
                    styles.kycStatusBadge,
                    {
                      backgroundColor: isDark ? 'rgba(242, 78, 83, 0.14)' : 'rgba(214, 52, 58, 0.10)',
                    },
                  ]}>
                  <View style={[styles.badgeDot, { backgroundColor: isDark ? '#F24E53' : '#D6343A' }]} />
                  <Text style={[styles.kycStatusBadgeText, { color: isDark ? '#F24E53' : '#D6343A' }]}>
                    Not verified
                  </Text>
                </View>
              </View>

              <View style={styles.kycStepsRow}>
                {['PAN', 'Aadhaar', 'Selfie', 'Bank account'].map((step, idx) => (
                  <View key={idx} style={styles.kycStepItem}>
                    <Circle size={10} color={text3Col} style={{ marginRight: 5 }} />
                    <Text style={[styles.kycStepText, { color: text2Col }]}>{step}</Text>
                  </View>
                ))}
              </View>

              <Text style={[styles.kycNote, { color: text3Col }]}>
                Takes about 2 minutes. Needed to withdraw.
              </Text>

              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.accent || '#3E63DD', marginTop: 10 }]}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.('Verification')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.primaryActionBtnText}>Verify now · 2 min</Text>
              </TouchableOpacity>
              
            </View>

            {/* Your Money is Safe Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.safetyHeader}>
                <ShieldCheck size={16} color={posColor} style={{ marginRight: 6 }} />
                <Text style={[styles.cardTitle, { color: text1Col }]}>Your money is safe</Text>
              </View>
              <Text style={[styles.safetyText, { color: text2Col }]}>
                Proof of reserves <Text style={{ color: text1Col, fontWeight: '600' }}>104%</Text> · Insurance fund <Text style={{ color: text1Col, fontWeight: '600' }}>₹42 Cr</Text> · audited 01 Oct ↗
              </Text>
              <Text style={[styles.safetySub, { color: text3Col }]}>
                FIU-IND registered reporting entity.
              </Text>
            </View>

            {/* Tax Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                },
              ]}>
              <View style={styles.safetyHeader}>
                <Receipt size={16} color={text2Col} style={{ marginRight: 6 }} />
                <Text style={[styles.cardTitle, { color: text1Col }]}>Tax</Text>
              </View>
              <Text style={[styles.safetyText, { color: text2Col }]}>
                1% TDS on crypto sales is deducted when you trade. INR deposits and withdrawals have no TDS.
              </Text>
              <TouchableOpacity
                style={[
                  styles.moveBtn,
                  {
                    backgroundColor: btnSecondaryBg,
                    marginTop: 10,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.('TaxReport')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Download size={14} color={text1Col} style={{ marginRight: 6 }} />
                <Text style={[styles.moveBtnText, { color: text1Col }]}>Tax report FY 26-27</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ===================== TAB 2: HISTORY ===================== */}
        {activeTab === 'history' && (
          <View style={styles.tabContainer}>
            {/* Header info */}
            <View style={styles.historyHeaderSection}>
              <Text style={[styles.historyMainHeading, { color: text1Col }]}>History</Text>
              <Text style={[styles.historySubHeading, { color: text3Col }]}>
                Every deposit, withdrawal, transfer and reward.
              </Text>

              {/* Download Statement Button */}
              <TouchableOpacity
                style={[
                  styles.downloadStatementBtn,
                  {
                    backgroundColor: btnSecondaryBg,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => showToast('Statement download started')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Download size={15} color={text1Col} style={{ marginRight: 8 }} />
                <Text style={[styles.downloadStatementBtnText, { color: text1Col }]}>
                  Download statement
                </Text>
              </TouchableOpacity>
            </View>

            {/* Filter Chips - Rounded Pills with proper Light / Dark styling */}
            <ScrollView
              ref={historyFilterScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}>
              {(['All', 'Deposits', 'Withdrawals', 'Transfers', 'Rewards'] as HistoryFilter[]).map(f => {
                const isSelected = historyFilter === f;
                return (
                  <TouchableOpacity
                    key={f}
                    onLayout={(e) => {
                      const { x, width } = e.nativeEvent.layout;
                      historyFilterLayouts.current[f] = { x, width };
                      if (historyFilter === f) {
                        scrollToHistoryFilter(f);
                      }
                    }}
                    style={[
                      styles.filterPill,
                      isSelected
                        ? {
                            backgroundColor: isDark ? '#FFFFFF' : '#16171B',
                            borderColor: isDark ? '#FFFFFF' : '#16171B',
                          }
                        : {
                            backgroundColor: isDark ? '#16171B' : '#FFFFFF',
                            borderColor: borderCol,
                          },
                    ]}
                    onPress={() => {
                      setHistoryFilter(f);
                      scrollToHistoryFilter(f);
                    }}
                    activeOpacity={0.7}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text
                      style={[
                        styles.filterPillText,
                        isSelected
                          ? { color: isDark ? '#0D0E10' : '#FFFFFF', fontWeight: '700' }
                          : { color: text2Col, fontWeight: '500' },
                      ]}>
                      {f}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Transaction List Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  paddingHorizontal: 16,
                  paddingVertical: 4,
                  borderRadius: 16,
                },
              ]}>
              {filteredTransactions.length === 0 ? (
                <View style={styles.emptyView}>
                  <Text style={[styles.emptyText, { color: text3Col }]}>Nothing here yet.</Text>
                </View>
              ) : (
                filteredTransactions.map((tx, idx) => {
                  const badge = getStatusBadge(tx.st);
                  const isPositive = tx.amt.startsWith('+');
                  return (
                    <View
                      key={tx.id}
                      style={[
                        styles.historyItemRow,
                        idx > 0 && {
                          borderTopWidth: 1,
                          borderTopColor: borderSubtleCol,
                        },
                      ]}>
                      {/* Left Column: Type, Method, Date, Reference */}
                      <View style={styles.historyLeftCol}>
                        <Text style={[styles.historyTypeTitle, { color: text1Col }]}>
                          {tx.type}
                        </Text>
                        <Text style={[styles.historyMethodText, { color: text2Col }]}>
                          {tx.m}
                        </Text>
                        <Text style={[styles.historyDateText, { color: text3Col }]}>
                          {tx.d}
                        </Text>
                        <Text style={[styles.historyRefText, { color: text3Col }]}>
                          {tx.ref}
                        </Text>
                      </View>

                      {/* Right Column: Amount, Status Pill with Dot */}
                      <View style={styles.historyRightCol}>
                        <Text
                          style={[
                            styles.historyAmountText,
                            {
                              color: isPositive ? posColor : text1Col,
                            },
                          ]}>
                          {tx.amt}
                        </Text>

                        <View style={[styles.statusBadgePill, { backgroundColor: badge.bg }]}>
                          <View style={[styles.badgeDot, { backgroundColor: badge.color }]} />
                          <Text style={[styles.statusBadgePillText, { color: badge.color }]}>
                            {tx.st}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* ===================== TAB 3: BANK & UPI ===================== */}
        {activeTab === 'bank' && (
          <View style={styles.tabContainer}>
            {/* Header info */}
            <View style={{ marginBottom: 14 }}>
              <Text style={[styles.historyMainHeading, { color: text1Col }]}>
                Bank accounts & UPI
              </Text>
              <Text style={[styles.historySubHeading, { color: text3Col }]}>
                You can only deposit from and withdraw to these. They must be in your name.
              </Text>
            </View>

            {/* Bank Accounts Section */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  borderRadius: 16,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: text1Col }]}>Bank accounts</Text>
                <Text style={[styles.cardHeaderSub, { color: text3Col }]}>
                  {banks.length} of 5
                </Text>
              </View>

              <View style={styles.bankList}>
                {banks.map((bank, index) => (
                  <View
                    key={bank.id}
                    style={[
                      styles.bankItemRow,
                      index > 0 && {
                        borderTopWidth: 1,
                        borderTopColor: borderSubtleCol,
                      },
                    ]}>
                    <View
                      style={[
                        styles.bankAvatar,
                        {
                          backgroundColor: isDark ? '#26252A' : '#F1F1F2',
                          borderColor: borderCol,
                        },
                      ]}>
                      <Text style={[styles.bankAvatarText, { color: text1Col }]}>
                        {bank.ab}
                      </Text>
                    </View>

                    <View style={styles.bankInfo}>
                      <Text style={[styles.bankName, { color: text1Col }]}>
                        {bank.name}
                      </Text>
                      <Text style={[styles.bankSub, { color: text3Col }]}>
                        {bank.sub}
                      </Text>
                    </View>

                    {bank.isPrimary ? (
                      <View
                        style={[
                          styles.primaryBadge,
                          {
                            backgroundColor: isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.primaryBadgeText,
                            { color: posColor },
                          ]}>
                          PRIMARY
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.makePrimaryBtn,
                          {
                            backgroundColor: btnSecondaryBg,
                          },
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleMakePrimary(bank.id)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={[styles.makePrimaryBtnText, { color: text1Col }]}>
                          Make primary
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            </View>

            {/* UPI IDs Section */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  borderRadius: 16,
                },
              ]}>
              <View style={styles.cardHeaderRow}>
                <Text style={[styles.cardTitle, { color: text1Col }]}>UPI IDs</Text>
                <Text style={[styles.cardHeaderSub, { color: text3Col }]}>
                  For instant deposits
                </Text>
              </View>

              <View style={styles.bankList}>
                {INITIAL_UPIS.map((upi, index) => (
                  <View
                    key={upi.id}
                    style={[
                      styles.bankItemRow,
                      index > 0 && {
                        borderTopWidth: 1,
                        borderTopColor: borderSubtleCol,
                      },
                    ]}>
                    <View
                      style={[
                        styles.bankAvatar,
                        {
                          backgroundColor: isDark ? '#26252A' : '#F1F1F2',
                          borderColor: borderCol,
                        },
                      ]}>
                      <Smartphone size={16} color={text2Col} />
                    </View>

                    <View style={styles.bankInfo}>
                      <Text style={[styles.bankName, { color: text1Col }]}>
                        {upi.handle}
                      </Text>
                      <Text style={[styles.bankSub, { color: text3Col }]}>
                        {upi.linked}
                      </Text>
                    </View>

                    <View style={styles.verifiedRow}>
                      <Check size={12} color={posColor} style={{ marginRight: 4 }} />
                      <Text
                        style={[
                          styles.verifiedText,
                          { color: posColor },
                        ]}>
                        Verified
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Add a Bank Account Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: borderCol,
                  borderRadius: 16,
                },
              ]}>
              <View style={styles.safetyHeader}>
                <Landmark size={16} color={text2Col} style={{ marginRight: 6 }} />
                <Text style={[styles.cardTitle, { color: text1Col }]}>Add a bank account</Text>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: text3Col }]}>Account number</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#1C1D21' : '#FFFFFF',
                      borderColor: borderCol,
                      color: text1Col,
                    },
                  ]}
                  placeholder="Enter"
                  placeholderTextColor={text3Col}
                  keyboardType="numeric"
                  value={newAccNumber}
                  onChangeText={setNewAccNumber}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: text3Col }]}>IFSC</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? '#1C1D21' : '#FFFFFF',
                      borderColor: borderCol,
                      color: text1Col,
                    },
                  ]}
                  placeholder="e.g. HDFC0001234"
                  placeholderTextColor={text3Col}
                  autoCapitalize="characters"
                  value={newIfsc}
                  onChangeText={setNewIfsc}
                />
              </View>

              {bankError ? (
                <View style={styles.errorRow}>
                  <AlertCircle size={13} color={isDark ? '#F24E53' : '#D6343A'} style={{ marginRight: 5 }} />
                  <Text style={[styles.errorText, { color: isDark ? '#F24E53' : '#D6343A' }]}>
                    {bankError}
                  </Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.noteBox,
                  {
                    backgroundColor: isDark ? '#1C1D21' : '#F8F9FA',
                    borderColor: borderSubtleCol,
                  },
                ]}>
                <ShieldCheck size={16} color={text2Col} style={{ marginRight: 8, marginTop: 1 }} />
                <Text style={[styles.noteText, { color: text2Col }]}>
                  We send ₹1 to this account to check that the name matches your PAN. It takes under a minute.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.accent || '#3E63DD', marginTop: 14 }]}
                activeOpacity={0.8}
                onPress={handleAddBank}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.primaryActionBtnText}>Verify and add</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ===================== TRANSFER MODAL ===================== */}
      <Modal
        visible={transferVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTransferVisible(false)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: cardBg,
                borderColor: borderCol,
              },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: text1Col }]}>Transfer funds</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setTransferVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={18} color={text2Col} />
              </TouchableOpacity>
            </View>

            {/* From / To Selectors */}
            <View style={styles.transferDirections}>
              <TouchableOpacity
                style={[
                  styles.transferPill,
                  transferFrom === 'rewards'
                    ? { backgroundColor: colors.accent, borderColor: colors.accent }
                    : { backgroundColor: isDark ? '#1C1D21' : '#F1F1F2', borderColor: 'transparent' },
                ]}
                onPress={() => setTransferFrom('rewards')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text
                  style={[
                    styles.transferPillText,
                    { color: transferFrom === 'rewards' ? '#FFFFFF' : text2Col },
                  ]}>
                  Rewards → Futures
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.transferPill,
                  transferFrom === 'futures'
                    ? { backgroundColor: colors.accent, borderColor: colors.accent }
                    : { backgroundColor: isDark ? '#1C1D21' : '#F1F1F2', borderColor: 'transparent' },
                ]}
                onPress={() => setTransferFrom('futures')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text
                  style={[
                    styles.transferPillText,
                    { color: transferFrom === 'futures' ? '#FFFFFF' : text2Col },
                  ]}>
                  Futures → Rewards
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.transferBalanceHint}>
              <Text style={[styles.transferHintText, { color: text3Col }]}>
                Available:{' '}
                <Text style={{ color: text1Col, fontWeight: '600' }}>
                  ₹
                  {transferFrom === 'rewards'
                    ? rewardsBalance.toLocaleString('en-IN')
                    : futuresBalance.toLocaleString('en-IN')}
                </Text>
              </Text>
            </View>

            {/* Amount input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: text3Col }]}>Amount (₹)</Text>
              <View
                style={[
                  styles.amountInputRow,
                  {
                    backgroundColor: isDark ? '#1C1D21' : '#FFFFFF',
                    borderColor: borderCol,
                  },
                ]}>
                <TextInput
                  style={[styles.amountInputText, { color: text1Col }]}
                  placeholder="0"
                  placeholderTextColor={text3Col}
                  keyboardType="numeric"
                  value={transferAmount}
                  onChangeText={setTransferAmount}
                />
                <TouchableOpacity
                  style={[
                    styles.maxBtn,
                    { backgroundColor: isDark ? '#26252A' : '#E6E6E8' },
                  ]}
                  onPress={() => {
                    const max = transferFrom === 'rewards' ? rewardsBalance : futuresBalance;
                    setTransferAmount(max.toString());
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.maxBtnText, { color: text1Col }]}>Max</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryActionBtn, { backgroundColor: colors.accent || '#3E63DD', marginTop: 14 }]}
              activeOpacity={0.8}
              onPress={handleTransferSubmit}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.primaryActionBtnText}>Confirm transfer</Text>
            </TouchableOpacity>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      <WithdrawalLockModal
        visible={withdrawLockVisible}
        withdrawLockedUntil={withdrawLockedUntil}
        onClose={() => setWithdrawLockVisible(false)}
      />

      <AuthToast message={toastMessage} variant={toastVariant} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 10,
    gap: 6,
  },
  subNavItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 38,
    borderRadius: 10,
  },
  subNavText: {
    fontSize: 13,
    fontWeight: '500',
  },
  subNavTextActive: {
    fontWeight: '600',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tabContainer: {
    gap: 12,
  },

  /* Overview Tab */
  balanceHeaderSection: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  totalBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginRight: 6,
  },
  eyeBtn: {
    padding: 2,
  },
  balanceAmount: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  balanceSubtext: {
    fontSize: 12.5,
    fontWeight: '400',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4,
  },
  primaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 0,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricCard: {
    width: '48.8%',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  metricCardFull: {
    width: '100%',
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
  },

  /* Cards */
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  cardHeaderSub: {
    fontSize: 12,
  },
  cardTagLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  walletAssetSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    padding: 2,
    gap: 2,
  },
  walletAssetPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  walletAssetPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  accountCardAmount: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  accountCardSub: {
    fontSize: 12,
    marginBottom: 2,
  },
  moveBtn: {
    height: 38,
    borderRadius: 10,
    borderWidth: 0,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  moveBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '500',
  },
  activityList: {
    marginTop: 4,
  },
  kycStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    gap: 5,
  },
  kycStatusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  kycStepsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginVertical: 8,
  },
  kycStepItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kycStepText: {
    fontSize: 12,
    fontWeight: '500',
  },
  kycNote: {
    fontSize: 12,
    marginTop: 2,
  },
  safetyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  safetyText: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 4,
  },
  safetySub: {
    fontSize: 11.5,
  },

  /* History Tab */
  historyHeaderSection: {
    marginBottom: 8,
  },
  historyMainHeading: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  historySubHeading: {
    fontSize: 13,
    marginBottom: 12,
  },
  downloadStatementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: 10,
    borderWidth: 0,
    borderColor: 'transparent',
    marginBottom: 4,
  },
  downloadStatementBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
    marginBottom: 8,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 13,
  },

  /* History List & Rows */
  historyItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  historyLeftCol: {
    flex: 1,
    marginRight: 12,
  },
  historyTypeTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  historyMethodText: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 3,
  },
  historyDateText: {
    fontSize: 12,
    marginBottom: 2,
  },
  historyRefText: {
    fontSize: 11.5,
  },
  historyRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
  },
  historyAmountText: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 5,
  },
  statusBadgePillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  emptyView: {
    paddingVertical: 36,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13.5,
  },

  /* Bank & UPI Tab */
  bankList: {
    marginTop: 4,
  },
  bankItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  bankAvatar: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bankAvatarText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  bankInfo: {
    flex: 1,
    marginRight: 8,
  },
  bankName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  bankSub: {
    fontSize: 12,
  },
  primaryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  primaryBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  makePrimaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  makePrimaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputGroup: {
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 6,
  },
  textInput: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  errorText: {
    fontSize: 12,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 12,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },

  /* Transfer Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  modalCloseBtn: {
    padding: 4,
  },
  transferDirections: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  transferPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transferPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  transferBalanceHint: {
    marginBottom: 6,
  },
  transferHintText: {
    fontSize: 12,
  },
  amountInputRow: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  amountInputText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  maxBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  maxBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
