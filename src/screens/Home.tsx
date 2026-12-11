import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  AppState,
  Image,
  Modal,
  StatusBar,
  Dimensions,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import MoonLogo from '../components/MoonLogo';
import { useIsFocused } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import { formatFuturesWalletAmount, isWithdrawLockActive } from '../services/authApiService';
import {
  Search,
  CreditCard,
  ChevronRight,
  TrendingUp,
  Users,
  Briefcase,
  Megaphone,
  CandlestickChart,
  Plus,
  ScanLine,
  Wallet,
  Bell,
  Eye,
  EyeOff,
  ArrowDownToLine,
  ArrowUpFromLine,
  LogOut,
  X,
  Flashlight,
  Image as ImageIcon,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AuthModal from '../components/AuthModal';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import {
  fetchTickersBatch,
  fetchAvailableSymbols,
  fetchContracts,
  MultiTickerWebSocket,
  TickerData,
  formatSymbolPrice,
} from '../services/apiService';

const MARKET_TABS = ['Favs', 'All', 'Hot', 'Gainers', 'Losers', 'Volume'];

const TOP_FAVORITES = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'BNBUSDT',
];

interface CoinBadgeConfig {
  bg: string;
  text: string;
  label: string;
}

const COIN_CONFIG: Record<string, CoinBadgeConfig> = {
  BTC: { bg: '#F7931A', text: '#FFFFFF', label: 'B' },
  ETH: { bg: '#627EEA', text: '#FFFFFF', label: 'Ξ' },
  SOL: { bg: '#14F195', text: '#0D0E10', label: 'S' },
  XRP: { bg: '#23292F', text: '#FFFFFF', label: '✕' },
  DOGE: { bg: '#C2A633', text: '#FFFFFF', label: 'D' },
  BNB: { bg: '#F3BA2F', text: '#0D0E10', label: 'B' },
  SUI: { bg: '#4CA2FF', text: '#FFFFFF', label: '💧' },
  ADA: { bg: '#0033AD', text: '#FFFFFF', label: '₳' },
  AVAX: { bg: '#E84142', text: '#FFFFFF', label: 'A' },
  LINK: { bg: '#375BD2', text: '#FFFFFF', label: '⬡' },
  TRX: { bg: '#EF0027', text: '#FFFFFF', label: 'T' },
  MATIC: { bg: '#8247E5', text: '#FFFFFF', label: 'M' },
  POL: { bg: '#8247E5', text: '#FFFFFF', label: 'P' },
};

function getCoinBase(symbol: string): string {
  return symbol.replace('USDT', '').replace('USDC', '').replace('INR', '').replace('USDT', '');
}

function getDisplaySymbol(symbol: string): string {
  return symbol.replace('USDT', 'USD');
}

function formatVolumeNumber(volStr?: string): string {
  if (!volStr) return 'Vol $0.0';
  const val = parseFloat(volStr);
  if (isNaN(val) || val <= 0) return 'Vol $0.0';
  if (val >= 1e9) return `Vol $${(val / 1e9).toFixed(1)}B`;
  if (val >= 1e6) return `Vol $${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `Vol $${(val / 1e3).toFixed(1)}K`;
  return `Vol $${val.toFixed(1)}`;
}

export default function Home({ navigation, route }: any) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const {
    isLoggedIn,
    setIsLoggedIn,
    hideBalance,
    setHideBalance,
    user,
    logout,
    withdrawLockedUntil,
    futuresWallets,
    ensureFuturesAccount,
    fetchFuturesWallet,
  } = useAuth();
  const { unreadCount } = useNotifications();
  const [withdrawLockVisible, setWithdrawLockVisible] = useState(false);

  const displayedTotalBalance =
    isLoggedIn && futuresWallets.INR
      ? formatFuturesWalletAmount(
          futuresWallets.INR.inrBalance ?? futuresWallets.INR.walletBalance,
          'INR',
        )
      : isLoggedIn
        ? user.balance || '₹0.00'
        : user.balance || '₹32,16,000';

  useEffect(() => {
    if (!isFocused || !isLoggedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const acc = await ensureFuturesAccount({ force: false });
        if (!cancelled && acc?.ready) {
          await fetchFuturesWallet({ marginAsset: 'INR' });
        }
      } catch {
        // Non-fatal silent balance refresh on Home
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isFocused, isLoggedIn, ensureFuturesAccount, fetchFuturesWallet]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('success');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const initialMsg = route?.params?.initialMessage;
    const initialVar: ToastVariant = route?.params?.initialMessageVariant || 'success';
    if (typeof initialMsg === 'string' && initialMsg.trim().length > 0) {
      setToastMsg(initialMsg);
      setToastVariant(initialVar);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToastMsg(null), 3800);
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [route?.params?.initialMessage, route?.params?.initialMessageVariant]);

  const [activeMarketTab, setActiveMarketTab] = useState('Favs');
  const marketTabsScrollRef = useRef<any>(null);
  const marketTabLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToMarketTab = (tab: string) => {
    const layout = marketTabLayouts.current[tab];
    if (layout && marketTabsScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      marketTabsScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToMarketTab(activeMarketTab);
    }, 60);
    return () => clearTimeout(timer);
  }, [activeMarketTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [profileMenuVisible, setProfileMenuVisible] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);

  const [trackedSymbols, setTrackedSymbols] = useState<string[]>([]);
  const [tabContractsMap, setTabContractsMap] = useState<Record<string, string[]>>({});
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [, setLoading] = useState(true);

  const wsRef = useRef<MultiTickerWebSocket | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initData = async () => {
      try {
        const [
          availableSymbols,
          defaultContracts,
          gainersContracts,
          losersContracts,
          volumeContracts,
        ] = await Promise.all([
          fetchAvailableSymbols(),
          fetchContracts(),
          fetchContracts(undefined, 'topgainers'),
          fetchContracts(undefined, 'toplosers'),
          fetchContracts(undefined, 'volume'),
        ]);
        if (!isMounted) return;

        // Store server API sorted contract symbols per tab
        const nextTabMap = {
          Gainers: gainersContracts.map((c) => c.name),
          Losers: losersContracts.map((c) => c.name),
          Volume: volumeContracts.map((c) => c.name),
          Hot: defaultContracts.map((c) => c.name),
          All: (availableSymbols && availableSymbols.length > 0)
            ? availableSymbols
            : defaultContracts.map((c) => c.name),
        };
        setTabContractsMap(nextTabMap);

        // Combine symbols from all endpoints + ticker list
        const symbolSet = new Set<string>();
        [
          ...(defaultContracts || []),
          ...(gainersContracts || []),
          ...(losersContracts || []),
          ...(volumeContracts || []),
        ].forEach((c) => symbolSet.add(c.name));

        TOP_FAVORITES.forEach((s) => symbolSet.add(s));

        if (availableSymbols && availableSymbols.length > 0) {
          availableSymbols.forEach((s) => symbolSet.add(s));
        }
        const symbols = Array.from(symbolSet);
        if (symbols.length > 0) {
          setTrackedSymbols(symbols);

          // 1. Initial REST API Call for Tickers Batch
          const data = await fetchTickersBatch(symbols);
          if (isMounted) {
            setTickers(data);
            setLoading(false);
          }

          // 2. Real-time MultiTicker WebSocket Stream for continuous live updates
          if (wsRef.current) wsRef.current.destroy();
          wsRef.current = new MultiTickerWebSocket(symbols, (newTicker) => {
            if (!isMounted) return;
            setTickers((prev) => ({
              ...prev,
              [newTicker.symbol]: newTicker,
            }));
          });
        } else {
          setLoading(false);
        }
      } catch {
        if (isMounted) setLoading(false);
      }
    };

    initData();

    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && isMounted) {
        initData();
      }
    });

    return () => {
      isMounted = false;
      appStateSub.remove();
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, []);

  const openAuth = (mode: 'login' | 'signup') => {
    if (navigation && navigation.navigate) {
      if (mode === 'login') {
        navigation.navigate('Login');
        return;
      } else {
        navigation.navigate('Register');
        return;
      }
    }
    setAuthMode(mode);
    setAuthVisible(true);
  };

  const { setActiveSymbol } = useMarket();

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol);
    if (navigation && navigation.navigate) {
      navigation.navigate('Trade', { symbol });
    }
  };

  // Compute displayed list according to active tab and search query
  const displayedSymbols = useMemo(() => {
    let list: string[] = [];

    if (activeMarketTab === 'Favs') {
      const topSet = new Set(TOP_FAVORITES);
      const favList = TOP_FAVORITES.filter((s) => trackedSymbols.includes(s) || tickers[s]);
      const rest = trackedSymbols.filter((s) => !topSet.has(s));
      list = [...favList, ...rest];
    } else if (activeMarketTab === 'Gainers') {
      const base = tabContractsMap.Gainers?.length > 0 ? tabContractsMap.Gainers : trackedSymbols;
      list = [...base].sort((a, b) => {
        const chgA = tickers[a]?.priceChangePercent ? parseFloat(tickers[a].priceChangePercent) : -999;
        const chgB = tickers[b]?.priceChangePercent ? parseFloat(tickers[b].priceChangePercent) : -999;
        return chgB - chgA;
      });
    } else if (activeMarketTab === 'Losers') {
      const base = tabContractsMap.Losers?.length > 0 ? tabContractsMap.Losers : trackedSymbols;
      list = [...base].sort((a, b) => {
        const chgA = tickers[a]?.priceChangePercent ? parseFloat(tickers[a].priceChangePercent) : 999;
        const chgB = tickers[b]?.priceChangePercent ? parseFloat(tickers[b].priceChangePercent) : 999;
        return chgA - chgB;
      });
    } else if (activeMarketTab === 'Volume') {
      const base = tabContractsMap.Volume?.length > 0 ? tabContractsMap.Volume : trackedSymbols;
      list = [...base].sort((a, b) => {
        const volA = tickers[a]?.quoteVolume ? parseFloat(tickers[a].quoteVolume) : 0;
        const volB = tickers[b]?.quoteVolume ? parseFloat(tickers[b].quoteVolume) : 0;
        return volB - volA;
      });
    } else if (activeMarketTab === 'Hot') {
      list = tabContractsMap.Hot?.length > 0 ? tabContractsMap.Hot : TOP_FAVORITES;
    } else {
      // 'All'
      list = trackedSymbols.length > 0 ? trackedSymbols : TOP_FAVORITES;
    }

    if (searchQuery.trim().length > 0) {
      const query = searchQuery.trim().toUpperCase();
      list = list.filter((s) => s.toUpperCase().includes(query) || getCoinBase(s).includes(query));
    }

    return list;
  }, [activeMarketTab, searchQuery, trackedSymbols, tabContractsMap, tickers]);

  const renderCoinBadge = (base: string) => {
    const config = COIN_CONFIG[base] || {
      bg: colors.bg3 || '#26252A',
      text: colors.text1 || '#F2F3F5',
      label: base.charAt(0) || '●',
    };

    return (
      <View style={[styles.coinBadge, { backgroundColor: config.bg }]}>
        <Text style={[styles.coinBadgeText, { color: config.text }]}>
          {config.label}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}>
        {/* Top Header & Assets Card (Conditional on isLoggedIn) */}
        {isLoggedIn ? (
          <>
            {/* Logged In Top Header: TR avatar, search pill, 3 utility icons */}
            <View style={styles.loggedInHeader}>
              <TouchableOpacity
                style={styles.avatarButton}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.('Profile')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.avatarText}>{user.initials || 'TR'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.searchPill}
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.('AddInstrument')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Search size={15} color={colors.text3 || '#71747A'} />
                <Text
                  numberOfLines={1}
                  style={[styles.searchPillInput, { color: colors.text3 || '#71747A' }]}>
                  Search coins, pairs...
                </Text>
              </TouchableOpacity>

              <View style={styles.headerIconsRow}>
                <TouchableOpacity
                  style={styles.headerIconButton}
                  activeOpacity={0.6}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                  onPress={() => setScannerVisible(true)}>
                  <ScanLine size={19} color={colors.text1 || '#FFFFFF'} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.headerIconButton}
                  activeOpacity={0.6}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                  onPress={() => navigation?.navigate?.('Wallet')}>
                  <Wallet size={19} color={colors.text1 || '#FFFFFF'} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.headerIconButton}
                  activeOpacity={0.6}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                  onPress={() => navigation?.navigate?.('Notifications')}>
                  <Bell size={19} color={colors.text1 || '#FFFFFF'} />
                  {unreadCount > 0 && <View style={styles.bellBadgeDot} />}
                </TouchableOpacity>
              </View>
            </View>

            {/* Total Assets Section Header & Card */}
            <View style={styles.totalAssetsSection}>
              <View style={styles.totalAssetsHeader}>
                <Text style={styles.totalAssetsTitle}>TOTAL ASSETS</Text>
                <Text style={styles.totalAssetsSubTitle}>
                  Balance · {user.marginMode || 'Cross'}
                </Text>
              </View>

              <View style={styles.totalAssetsCard}>
                <Svg
                  style={StyleSheet.absoluteFill}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  pointerEvents="none">
                  <Defs>
                    <LinearGradient id="totalAssetsGrad" x1="0" y1="0" x2="1" y2="1">
                      <Stop
                        offset="0"
                        stopColor={isDark ? '#263462' : '#E6EEFF'}
                        stopOpacity="1"
                      />
                      <Stop
                        offset="0.6"
                        stopColor={isDark ? '#1C1D21' : '#FFFFFF'}
                        stopOpacity="1"
                      />
                      <Stop
                        offset="1"
                        stopColor={isDark ? '#1C1D21' : '#FFFFFF'}
                        stopOpacity="1"
                      />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100" height="100" fill="url(#totalAssetsGrad)" />
                </Svg>

                {/* Left Col: Balance & Hide numbers */}
                <View style={styles.assetsLeftCol}>
                  <Text style={styles.balanceValueText}>
                    {hideBalance ? '₹ ••••••' : displayedTotalBalance}
                  </Text>

                  <TouchableOpacity
                    style={styles.hideBalanceBtn}
                    activeOpacity={0.6}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                    onPress={() => setHideBalance((prev) => !prev)}>
                    {hideBalance ? (
                      <Eye size={15} color={colors.text3 || '#71747A'} />
                    ) : (
                      <EyeOff size={15} color={colors.text3 || '#71747A'} />
                    )}
                    <Text style={styles.hideBalanceBtnText}>
                      {hideBalance ? 'Show numbers' : 'Hide numbers'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Right Col: Deposit & Withdraw */}
                <View style={styles.assetsRightCol}>
                  <TouchableOpacity
                    style={styles.depositBtn}
                    activeOpacity={0.8}
                    onPress={() => navigation?.navigate?.('Deposit')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowDownToLine size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.depositBtnText}>Deposit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.withdrawBtn}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (isWithdrawLockActive(withdrawLockedUntil)) {
                        setWithdrawLockVisible(true);
                        return;
                      }
                      navigation?.navigate?.('Withdraw');
                    }}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <ArrowUpFromLine size={15} color={colors.text1 || '#FFFFFF'} style={{ marginRight: 6 }} />
                    <Text style={styles.withdrawBtnText}>Withdraw</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </>
        ) : (
          <>
            {/* Top Header */}
            <View style={styles.header}>
              <View style={styles.logoRow}>
                <MoonLogo height={22} color="#FFFFFF" accentColor={colors.accent || '#3E63DD'} showExchange={true} />
              </View>

              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={styles.signInBtn}
                  activeOpacity={0.8}
                  onPress={() => openAuth('login')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.signInBtnText}>Sign in</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.registerBtn}
                  activeOpacity={0.8}
                  onPress={() => openAuth('signup')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.registerBtnText}>Register</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Search Bar */}
            <TouchableOpacity
              style={styles.searchBar}
              activeOpacity={0.8}
              onPress={() => navigation?.navigate?.('AddInstrument')}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Search size={16} color={colors.text3 || '#71747A'} />
              <Text
                numberOfLines={1}
                style={[styles.searchInput, { color: colors.text3 || '#71747A' }]}>
                Search coins, pairs...
              </Text>
            </TouchableOpacity>

            {/* Assets CTA Card */}
            <TouchableOpacity
              style={styles.assetCard}
              activeOpacity={0.8}
              onPress={() => openAuth('login')}
              hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
              <View style={styles.assetIconWrapper}>
                <Svg width="26" height="26" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
                  <Path
                    fillRule="evenodd"
                    d="M4 4h13a2 2 0 0 1 2 2v1H5a1 1 0 0 0 0 2h15a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm13 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"
                  />
                </Svg>
              </View>
              <View style={styles.assetTextWrapper}>
                <Text style={styles.assetTitle}>Log in to see your assets</Text>
                <Text style={styles.assetSubtitle}>
                  Trade futures and options, copy top traders and track your balance.
                </Text>
              </View>
              <ChevronRight size={18} color={colors.text3 || '#71747A'} />
            </TouchableOpacity>
          </>
        )}

        {/* 4 Quick Action Cards */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.8}
            onPress={() => navigation?.navigate?.('Trade')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Image
              source={require('../assets/images/icon_futures.png')}
              style={{ width: 22, height: 22, tintColor: colors.accent || '#3E63DD' }}
              resizeMode="contain"
            />
            <Text style={styles.quickActionLabel}>Futures</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.8}
            onPress={() => navigation?.navigate?.('Trade')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Image
              source={require('../assets/images/icon_options.png')}
              style={{ width: 22, height: 22, tintColor: colors.accent || '#3E63DD' }}
              resizeMode="contain"
            />
            <Text style={styles.quickActionLabel}>Options</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.8}
            onPress={() => navigation?.navigate?.('CopyTrading')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Svg width="22" height="22" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
              <Path
                fillRule="evenodd"
                d="M9 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20.2C2 16.7 5.1 14 9 14s7 2.7 7 6.2V21H2v-.8zM16.3 11.4a3.4 3.4 0 1 0-.7-6.6 5.5 5.5 0 0 1 0 6.4c.2.1.5.2.7.2zM17.6 14.1c2.5.6 4.4 2.6 4.4 5.3V21h-4v-.8c0-2.5-1-4.6-2.6-6 .7-.1 1.5-.2 2.2-.1z"
              />
            </Svg>
            <Text style={styles.quickActionLabel}>Copier</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionCard}
            activeOpacity={0.8}
            onPress={() => navigation?.navigate?.('Portfolio')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Image
              source={require('../assets/images/icon_positions.png')}
              style={{ width: 22, height: 22, tintColor: colors.accent || '#3E63DD' }}
              resizeMode="contain"
            />
            <Text style={styles.quickActionLabel}>Positions</Text>
          </TouchableOpacity>
        </View>

        {/* Announcement Strip */}
        <TouchableOpacity
          style={styles.announcementStrip}
          activeOpacity={0.8}
          onPress={() => handleSelectSymbol('SUIUSDT')}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <View style={styles.announcementIconWrapper}>
            <Svg width="22" height="22" viewBox="0 0 24 24">
              <Path
                d="M3 10a1 1 0 0 1 1-1h3l7.2-4.2a.8.8 0 0 1 1.2.7v13a.8.8 0 0 1-1.2.7L7 15H4a1 1 0 0 1-1-1z"
                fill={colors.accent || '#3E63DD'}
                stroke={colors.accent || '#3E63DD'}
                strokeWidth={1}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M7.5 15.5l1 4.2a1 1 0 0 0 1 .8H10"
                fill="none"
                stroke={colors.accent || '#3E63DD'}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M18.5 9.5a3.4 3.4 0 0 1 0 5"
                fill="none"
                stroke={colors.accent || '#3E63DD'}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M21 7a7 7 0 0 1 0 10"
                fill="none"
                stroke={colors.accent || '#3E63DD'}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          </View>
          <Text style={styles.announcementText}>
            <Text style={styles.announcementTextWhite}>SUI </Text>
            <Text style={styles.announcementTextBlue}>IS LIVE ON MOON</Text>
          </Text>
          <ChevronRight size={16} color={colors.text3 || '#71747A'} />
        </TouchableOpacity>

        {/* Market Card Container (Figma mx-cd mx-m-mkt) */}
        <View style={styles.marketCard}>
          {/* Market Filter Tabs */}
          <ScrollView
            ref={marketTabsScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.marketTabsContainer}>
            {MARKET_TABS.map((tab) => {
              const isSelected = activeMarketTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onLayout={(e) => {
                    const { x, width } = e.nativeEvent.layout;
                    marketTabLayouts.current[tab] = { x, width };
                    if (activeMarketTab === tab) {
                      scrollToMarketTab(tab);
                    }
                  }}
                  style={[
                    styles.marketTab,
                    isSelected && styles.marketTabActive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => {
                    setActiveMarketTab(tab);
                    scrollToMarketTab(tab);
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text
                    style={[
                      styles.marketTabText,
                      isSelected && styles.marketTabTextActive,
                    ]}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Market Table Headers */}
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.tableHeaderText, styles.colPair]}>PAIR</Text>
            <Text style={[styles.tableHeaderText, styles.colPrice]}>PRICE</Text>
            <Text style={[styles.tableHeaderText, styles.colChange]} numberOfLines={1}>
              24H CHANGE
            </Text>
          </View>

          {/* Market Ticker Rows */}
          <View style={styles.coinList}>
            {displayedSymbols.map((sym, index) => {
              const t = tickers[sym];
              const base = getCoinBase(sym);
              const displayName = getDisplaySymbol(sym);
              const price = t?.lastPrice ? formatSymbolPrice(t.lastPrice, sym) : '--';
              const changeNum = t?.priceChangePercent ? parseFloat(t.priceChangePercent) : 0;
              const isPositive = changeNum >= 0;
              const changeStr = t?.priceChangePercent
                ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%`
                : '0.00%';
              const volumeStr = formatVolumeNumber(t?.quoteVolume);
              const isLast = index === displayedSymbols.length - 1;

              return (
                <TouchableOpacity
                  key={sym}
                  style={[styles.coinRow, isLast && styles.coinRowLast]}
                  activeOpacity={0.7}
                  onPress={() => handleSelectSymbol(sym)}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  {/* Column 1: Pair */}
                  <View style={styles.coinLeftCol}>
                    {renderCoinBadge(base)}
                    <View style={styles.coinNameWrapper}>
                      <Text style={styles.coinSymbolText}>{displayName}</Text>
                      <Text style={styles.coinSubText}>Perpetual</Text>
                    </View>
                  </View>

                  {/* Column 2: Price */}
                  <View style={styles.coinMidCol}>
                    <Text style={styles.coinPriceText}>{price}</Text>
                    <Text style={styles.coinVolText}>{volumeStr}</Text>
                  </View>

                  {/* Column 3: 24h Change Pill */}
                  <View style={styles.coinRightCol}>
                    <View
                      style={[
                        styles.changePill,
                        {
                          backgroundColor: isPositive
                            ? colors.posSoft || 'rgba(0,189,132,0.14)'
                            : colors.negSoft || 'rgba(242,78,83,0.14)',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.changePillText,
                          {
                            color: isPositive
                              ? colors.pos || '#00BD84'
                              : colors.neg || '#F24E53',
                          },
                        ]}>
                        {changeStr}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* + Add Instrument Button */}
          <TouchableOpacity
            style={styles.addInstrumentBtn}
            activeOpacity={0.8}
            onPress={() => navigation?.navigate?.('AddInstrument')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Plus size={14} color={colors.text2 || '#A2A6B0'} style={{ marginRight: 6 }} />
            <Text style={styles.addInstrumentText}>Add instrument</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <AuthModal
        visible={authVisible}
        onClose={() => setAuthVisible(false)}
        initialMode={authMode}
      />

      {/* User Profile Popup Modal */}
      <Modal
        visible={profileMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setProfileMenuVisible(false)}>
          <View style={styles.profileMenuCard}>
            <View style={styles.profileMenuHeader}>
              <View style={styles.avatarButton}>
                <Text style={styles.avatarText}>{user.initials || 'TR'}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.profileName}>{user.name || 'Trader'}</Text>
                <Text style={styles.profileEmail}>
                  {user.email} · UID {user.uid}
                </Text>
              </View>
            </View>

            <View style={styles.profileDivider} />

            <View style={styles.profileBalanceBox}>
              <Text style={styles.profileBalanceLabel}>TOTAL ASSETS</Text>
              <Text style={styles.profileBalanceVal}>{displayedTotalBalance}</Text>
            </View>

            <View style={styles.profileDivider} />

            <TouchableOpacity
              style={styles.profileMenuItem}
              activeOpacity={0.7}
              onPress={() => {
                logout();
                setProfileMenuVisible(false);
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <LogOut size={16} color="#F43F5E" style={{ marginRight: 10 }} />
              <Text style={styles.profileLogoutText}>Log out</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* QR Scanner Modal */}
      <Modal
        visible={scannerVisible}
        animationType="slide"
        onRequestClose={() => setScannerVisible(false)}>
        <SafeAreaView style={styles.scannerContainer}>
          <View style={styles.scannerHeader}>
            <TouchableOpacity
              style={styles.scannerCloseBtn}
              onPress={() => setScannerVisible(false)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <X size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.scannerTitle}>Scan QR Code</Text>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.scannerBody}>
            <View style={styles.viewfinderBox}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
              <View style={styles.scanLineAnimated} />
            </View>
            <Text style={styles.scannerHint}>
              Align the QR code within the frame to scan
            </Text>
          </View>

          <View style={styles.scannerFooter}>
            <TouchableOpacity style={styles.scannerActionBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Flashlight size={20} color="#FFFFFF" />
              <Text style={styles.scannerActionText}>Flashlight</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.scannerActionBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <ImageIcon size={20} color="#FFFFFF" />
              <Text style={styles.scannerActionText}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      <WithdrawalLockModal
        visible={withdrawLockVisible}
        withdrawLockedUntil={withdrawLockedUntil}
        onClose={() => setWithdrawLockVisible(false)}
      />

      <AuthToast message={toastMsg} variant={toastVariant} />
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || '#0D0E10',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 10,
    },

    // Logged In Top Header
    loggedInHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
    },
    avatarButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? '#D1D3D8' : '#E6E6E8',
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(22,23,27,0.1)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.25 : 0.08,
      shadowRadius: 3,
      elevation: 2,
    },
    avatarText: {
      color: '#0D0E10',
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    searchPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      height: 40,
      borderRadius: 20,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(22, 23, 27, 0.08)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.12)',
      paddingHorizontal: 12,
      marginHorizontal: 8,
    },
    searchPillInput: {
      flex: 1,
      marginLeft: 6,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      paddingVertical: 0,
    },
    headerIconsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    headerIconButton: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(22, 23, 27, 0.08)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    bellBadgeDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 7,
      height: 7,
      borderRadius: 3.5,
      backgroundColor: '#F43F5E',
      borderWidth: 1.5,
      borderColor: isDark ? '#0D0E10' : '#FFFFFF',
    },

    // Total Assets Section
    totalAssetsSection: {
      marginTop: 12,
    },
    totalAssetsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
      paddingHorizontal: 2,
    },
    totalAssetsTitle: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    totalAssetsSubTitle: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '500',
    },
    totalAssetsCard: {
      backgroundColor: colors.bg1 || (isDark ? '#1C1D21' : '#FFFFFF'),
      borderWidth: 1,
      borderColor: isDark ? 'rgba(62, 99, 221, 0.22)' : (colors.borderSubtle || 'rgba(22, 23, 27, 0.08)'),
      borderRadius: 16,
      paddingVertical: 16,
      paddingHorizontal: 16,
      minHeight: 120,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'relative',
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 6,
      elevation: isDark ? 0 : 2,
    },
    assetsLeftCol: {
      flex: 1,
      justifyContent: 'center',
    },
    balanceValueText: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 25,
      fontWeight: '800',
      letterSpacing: -0.5,
      marginBottom: 8,
    },
    hideBalanceBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : (colors.bg3 || '#F6F6F6'),
      paddingHorizontal: 10,
      height: 28,
      borderRadius: 14,
    },
    hideBalanceBtnText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
      fontWeight: '500',
    },
    assetsRightCol: {
      width: 124,
      gap: 8,
    },
    depositBtn: {
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.accentHover || '#3E63DD',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    depositBtnText: {
      color: '#FFFFFF',
      fontSize: 13.5,
      fontWeight: '700',
    },
    withdrawBtn: {
      height: 40,
      borderRadius: 10,
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : (colors.bg3 || '#F6F6F6'),
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.08)',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    withdrawBtnText: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 13.5,
      fontWeight: '600',
    },

    // Profile Dropdown Modal Styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'flex-start',
      paddingTop: 80,
      paddingHorizontal: 20,
    },
    profileMenuCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.1)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 16,
      elevation: 8,
    },
    profileMenuHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    profileName: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    profileEmail: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    profileDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.06)',
      marginVertical: 12,
    },
    profileBalanceBox: {
      backgroundColor: colors.bg0 || '#0D0E10',
      borderRadius: 10,
      padding: 12,
    },
    profileBalanceLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    profileBalanceVal: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 18,
      fontWeight: '800',
      marginTop: 4,
    },
    profileMenuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
    },
    profileLogoutText: {
      color: '#F43F5E',
      fontSize: 14,
      fontWeight: '600',
    },

    // Scanner Modal Styles
    scannerContainer: {
      flex: 1,
      backgroundColor: '#0D0E10',
    },
    scannerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    scannerCloseBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.1)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    scannerTitle: {
      color: '#FFFFFF',
      fontSize: 17,
      fontWeight: '700',
    },
    scannerBody: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    viewfinderBox: {
      width: 250,
      height: 250,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.03)',
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    corner: {
      position: 'absolute',
      width: 24,
      height: 24,
      borderColor: colors.accent || '#3E63DD',
    },
    cornerTL: {
      top: -2,
      left: -2,
      borderTopWidth: 3,
      borderLeftWidth: 3,
      borderTopLeftRadius: 12,
    },
    cornerTR: {
      top: -2,
      right: -2,
      borderTopWidth: 3,
      borderRightWidth: 3,
      borderTopRightRadius: 12,
    },
    cornerBL: {
      bottom: -2,
      left: -2,
      borderBottomWidth: 3,
      borderLeftWidth: 3,
      borderBottomLeftRadius: 12,
    },
    cornerBR: {
      bottom: -2,
      right: -2,
      borderBottomWidth: 3,
      borderRightWidth: 3,
      borderBottomRightRadius: 12,
    },
    scanLineAnimated: {
      width: '85%',
      height: 2,
      backgroundColor: colors.accent || '#3E63DD',
      borderRadius: 1,
    },
    scannerHint: {
      color: '#A2A6B0',
      fontSize: 13,
      textAlign: 'center',
      marginTop: 24,
    },
    scannerFooter: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 32,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.06)',
    },
    scannerActionBtn: {
      alignItems: 'center',
      gap: 6,
    },
    scannerActionText: {
      color: '#A2A6B0',
      fontSize: 12,
      fontWeight: '500',
    },

    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 6,
    },
    logoRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    logoText: {
      color: colors.text1 || '#F2F3F5',
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.5,
    },
    logoDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent || '#3E63DD',
      marginHorizontal: 1,
      marginTop: 2,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    signInBtn: {
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 8,
    },
    signInBtnText: {
      color: colors.text1 || '#F2F3F5',
      fontSize: 13,
      fontWeight: '600',
    },
    registerBtn: {
      backgroundColor: colors.accent || '#3E63DD',
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 8,
    },
    registerBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },

    // Search Bar
    searchBar: {
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 10,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      height: 40,
      marginTop: 12,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      color: colors.text1 || '#F2F3F5',
      fontSize: 13,
      paddingVertical: 0,
    },

    // Asset CTA Card
    assetCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 12,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 12,
    },
    assetIconWrapper: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    assetTextWrapper: {
      flex: 1,
      marginHorizontal: 10,
    },
    assetTitle: {
      color: colors.text1 || '#F2F3F5',
      fontSize: 13,
      fontWeight: '700',
    },
    assetSubtitle: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 11,
      lineHeight: 15,
      marginTop: 2,
    },

    // Quick Action Row
    quickActionsRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    quickActionCard: {
      flex: 1,
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },
    quickActionLabel: {
      color: colors.text1 || '#16171B',
      fontSize: 12,
      fontWeight: '600',
      marginTop: 6,
    },

    // Announcement Strip
    announcementStrip: {
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 13,
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },
    announcementIconWrapper: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    announcementText: {
      flex: 1,
      marginLeft: 10,
      fontSize: 13,
      letterSpacing: 0.3,
    },
    announcementTextWhite: {
      color: colors.text1 || '#16171B',
      fontWeight: '700',
    },
    announcementTextBlue: {
      color: colors.accent || '#3E63DD',
      fontWeight: '700',
    },

    // Market Card Container (Figma mx-cd mx-m-mkt)
    marketCard: {
      backgroundColor: colors.bg1 || '#FFFFFF',
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 8,
      marginTop: 12,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },

    // Market Tabs
    marketTabsContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingBottom: 8,
    },
    marketTab: {
      paddingHorizontal: 14,
      height: 32,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : (colors.bg3 || '#F6F6F6'),
    },
    marketTabActive: {
      backgroundColor: colors.activeFill || (isDark ? '#F2F3F5' : '#16171B'),
    },
    marketTabText: {
      color: colors.text2 || '#5E636E',
      fontSize: 12.5,
      fontWeight: '600',
    },
    marketTabTextActive: {
      color: colors.activeInk || (isDark ? '#0D0E10' : '#FFFFFF'),
      fontWeight: '700',
    },

    // Table Header
    tableHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    tableHeaderText: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    colPair: {
      flex: 2,
    },
    colPrice: {
      flex: 1.5,
      textAlign: 'right',
      paddingRight: 10,
    },
    colChange: {
      width: 82,
      textAlign: 'right',
    },

    // Coin List
    coinList: {},
    coinRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 4,
      minHeight: 56,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    coinRowLast: {
      borderBottomWidth: 0,
    },
    coinLeftCol: {
      flex: 2,
      flexDirection: 'row',
      alignItems: 'center',
    },
    coinBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    coinBadgeText: {
      fontSize: 12,
      fontWeight: '700',
    },
    coinNameWrapper: {
      justifyContent: 'center',
    },
    coinSymbolText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14.5,
      fontWeight: '600',
    },
    coinSubText: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11.5,
      marginTop: 2,
    },
    coinMidCol: {
      flex: 1.5,
      alignItems: 'flex-end',
      justifyContent: 'center',
      paddingRight: 10,
    },
    coinPriceText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    coinVolText: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
      marginTop: 2,
    },
    coinRightCol: {
      width: 82,
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    changePill: {
      width: 78,
      height: 28,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    changePillText: {
      fontSize: 12.5,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },

    // Bottom Button
    addInstrumentBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 8,
      paddingVertical: 10,
      marginTop: 10,
      marginBottom: 4,
    },
    addInstrumentText: {
      color: colors.text2 || '#555A65',
      fontSize: 13,
      fontWeight: '600',
    },
  });
