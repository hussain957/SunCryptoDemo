import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  AppState,
  Image,
  Dimensions,
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import {
  ChevronDown,
  ChevronRight,
  Star,
  MoreVertical,
  SlidersHorizontal,
  X,
  Minus,
  Plus,
  Check,
  Search,
  TrendingUp,
  Maximize,
  Minimize,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AuthModal from '../components/AuthModal';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import BinanceChart from '../components/BinanceChart';
import { useAuth } from '../context/AuthContext';
import {
  AUTH_STORAGE_KEYS,
  formatFuturesWalletAmount,
  futuresDeposit,
  FuturesLeverageBracket,
  FuturesMarginMode,
  FuturesOpenOrderItem,
  FuturesOrderType,
  FuturesPairPreferenceData,
  FuturesPositionMode,
  FuturesPositionSide,
  generateUuidV4,
  getFuturesLeverageBrackets,
  getFuturesOpenOrders,
  getFuturesPreference,
  lookupFuturesOrders,
  parseGatewayError,
  placeFuturesOrder,
  PlaceFuturesOrderRequest,
  setFuturesLeverage,
  setFuturesPreference,
} from '../services/authApiService';
import {
  fetchOrderBook,
  fetchTicker,
  fetchFunding,
  fetchContractDetails,
  fetchAvailableSymbols,
  fetchAllContractsMarkets,
  fetchContracts,
  fetchTickersBatch,
  fetchOpenInterest,
  FuturesWebSocket,
  MultiTickerWebSocket,
  OrderBookLevel,
  TickerData,
  FundingData,
  formatSymbolPrice,
  getCachedUsdtInrRate,
  getContractTradingRules,
  getCurrencySign,
} from '../services/apiService';

interface SymbolItem {
  symbol: string;
  name: string;
  base: string;
  quote: string;
}

const TIMEFRAMES = ['1m', '5m', '15m', '1H', '4H', '1D'];

interface OrderTypeConfig {
  label: string;
  apiType: FuturesOrderType;
  hint: string;
}

const ORDER_TYPES: OrderTypeConfig[] = [
  { label: 'Limit', apiType: 'LIMIT', hint: 'Buy or sell at your price or better.' },
  { label: 'Market', apiType: 'MARKET', hint: 'Fills right away at the best available price.' },
  { label: 'Stop Limit', apiType: 'STOP_LIMIT', hint: 'When the stop price is hit, a limit order is placed.' },
  { label: 'Stop Market', apiType: 'STOP_MARKET', hint: 'When the stop price is hit, a market order is placed.' },
];

const MARGIN_MODE_OPTIONS: { value: FuturesMarginMode; label: string; hint: string }[] = [
  {
    value: 'CROSS',
    label: 'Cross',
    hint: 'All cross positions share your available futures wallet balance as margin.',
  },
  {
    value: 'ISOLATED',
    label: 'Isolated',
    hint: 'Margin assigned to this pair is capped and isolated from the rest of your wallet.',
  },
];

const COIN_NAMES: Record<string, string> = {
  SUI: 'Sui',
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  SOL: 'Solana',
  XRP: 'XRP',
  DOGE: 'Dogecoin',
  BNB: 'BNB',
  AVAX: 'Avalanche',
  LINK: 'Chainlink',
  ADA: 'Cardano',
  LTC: 'Litecoin',
  DOT: 'Polkadot',
};

interface CoinBadgeConfig {
  bg: string;
  text: string;
  label: string;
}

const BRANDED_COINS: Record<string, CoinBadgeConfig> = {
  BTC: { bg: '#F7931A', text: '#FFFFFF', label: '₿' },
  ETH: { bg: '#627EEA', text: '#FFFFFF', label: 'Ξ' },
  SOL: { bg: '#14F195', text: '#0D0E10', label: '◎' },
  XRP: { bg: '#23292F', text: '#FFFFFF', label: '✕' },
  DOGE: { bg: '#C2A633', text: '#FFFFFF', label: 'Ð' },
  BNB: { bg: '#F3BA2F', text: '#0D0E10', label: '⬡' },
  SUI: { bg: '#4CA2FF', text: '#FFFFFF', label: 'SU' },
};

export default function Trade({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const isFocused = useIsFocused();
  const { activeSymbol, setActiveSymbol } = useMarket();
  const currentSymbol = activeSymbol || 'SUIUSDT';
  const setCurrentSymbol = setActiveSymbol;

  const {
    isLoggedIn,
    token,
    logout,
    futuresAccountReady,
    futuresAccountLoading,
    futuresWallets,
    futuresWalletLoading,
    futuresPositionMode,
    futuresPositionModeLoading,
    futuresPositionModeUpdating,
    ensureFuturesAccount,
    fetchFuturesWallet,
    fetchFuturesPositionMode,
    updateFuturesPositionMode,
  } = useAuth();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const futuresReadyRef = useRef(futuresAccountReady);
  futuresReadyRef.current = futuresAccountReady;
  const lastFuturesCheckAtRef = useRef<number>(0);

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

  const handleFuturesApiError = useCallback(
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

  const syncFuturesAccount = useCallback(
    async (force = false) => {
      if (!isLoggedIn) return null;

      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) return null;

      const now = Date.now();
      if (!force && now - lastFuturesCheckAtRef.current < 1500) {
        return null;
      }
      lastFuturesCheckAtRef.current = now;

      try {
        const res = await ensureFuturesAccount({
          force: true,
          tokenOverride: activeToken,
        });
        if (res?.ready) {
          await Promise.all([
            fetchFuturesWallet({
              marginAsset: 'INR',
              tokenOverride: activeToken,
            }),
            fetchFuturesPositionMode({
              tokenOverride: activeToken,
            }),
          ]);
        }
        return res;
      } catch (error: any) {
        await handleFuturesApiError(error);
        return null;
      }
    },
    [
      isLoggedIn,
      token,
      ensureFuturesAccount,
      fetchFuturesWallet,
      fetchFuturesPositionMode,
      handleFuturesApiError,
    ],
  );

  // Set up / verify futures engine account, INR futures wallet & position mode upon entering Futures
  useEffect(() => {
    if (!isFocused || !isLoggedIn) {
      return;
    }
    syncFuturesAccount(false);
  }, [isFocused, isLoggedIn, token, syncFuturesAccount]);

  const handleChangePositionMode = useCallback(
    async (nextMode: FuturesPositionMode) => {
      if (!isLoggedIn) {
        setDetailsModalVisible(false);
        handleOpenAuth();
        return;
      }
      if (futuresPositionModeUpdating || nextMode === futuresPositionMode) {
        return;
      }
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        setDetailsModalVisible(false);
        handleOpenAuth();
        return;
      }
      try {
        const res = await updateFuturesPositionMode(nextMode, {
          tokenOverride: activeToken,
        });
        const modeLabel =
          (res?.data?.positionMode || nextMode) === 'HEDGE' ? 'Hedge Mode' : 'One-Way Mode';
        showToast(res?.message || `Position mode switched to ${modeLabel}`, 'success');
      } catch (error: any) {
        await handleFuturesApiError(error);
      }
    },
    [
      isLoggedIn,
      token,
      futuresPositionMode,
      futuresPositionModeUpdating,
      updateFuturesPositionMode,
      handleFuturesApiError,
      showToast,
    ],
  );

  // Chart & Display states
  const [showChart, setShowChart] = useState(true);
  const [isChartFullScreen, setIsChartFullScreen] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState('15m');
  const [isFavorite, setIsFavorite] = useState(false);
  const [pageScrollEnabled, setPageScrollEnabled] = useState(true);

  // Symbol modal state
  const [symbolModalVisible, setSymbolModalVisible] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [symbolMarketTab, setSymbolMarketTab] = useState<'ALL' | 'INR' | 'USDT'>('ALL');
  const [allSymbols, setAllSymbols] = useState<SymbolItem[]>([]);
  const [marketTickers, setMarketTickers] = useState<Record<string, TickerData>>({});
  const marketWsRef = useRef<MultiTickerWebSocket | null>(null);

  // Order Form states
  const [orderSide, setOrderSide] = useState<'Buy' | 'Sell'>('Buy');
  const [orderType, setOrderType] = useState('Limit');
  const [orderTypeModalVisible, setOrderTypeModalVisible] = useState(false);

  const [marginMode, setMarginMode] = useState<FuturesMarginMode>('CROSS');
  const [marginModeModalVisible, setMarginModeModalVisible] = useState(false);
  const [preferencePositionSide, setPreferencePositionSide] =
    useState<FuturesPositionSide>('LONG');
  const [pairPreference, setPairPreference] = useState<FuturesPairPreferenceData | null>(null);
  const [pairMaxLeverage, setPairMaxLeverage] = useState<number>(100);
  const [leverageBrackets, setLeverageBrackets] = useState<FuturesLeverageBracket[]>([]);
  const [preferenceLoading, setPreferenceLoading] = useState(false);
  const [preferenceSaving, setPreferenceSaving] = useState(false);

  const [limitPrice, setLimitPrice] = useState('');
  const seededLimitSymbolRef = useRef<string | null>(null);
  const triggerInputRef = useRef<any>(null);
  const limitPriceInputRef = useRef<any>(null);
  const orderSizeInputRef = useRef<any>(null);
  const tpInputRef = useRef<any>(null);
  const slInputRef = useRef<any>(null);
  const [triggerPrice, setTriggerPrice] = useState('');
  const [orderSize, setOrderSize] = useState('');
  const [sizeUnit, setSizeUnit] = useState<'BASE' | 'INR' | 'USDT'>('BASE');
  const [sizeUnitModalVisible, setSizeUnitModalVisible] = useState(false);
  const [leverage, setLeverage] = useState(20);
  const [pendingLeverage, setPendingLeverage] = useState(20);
  const [pendingLongLeverage, setPendingLongLeverage] = useState(20);
  const [pendingShortLeverage, setPendingShortLeverage] = useState(20);
  const [leverageModalVisible, setLeverageModalVisible] = useState(false);
  const leverageDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFetchedPrefSymbolRef = useRef<string | null>(null);
  const lastFetchedBracketsSymbolRef = useRef<string | null>(null);

  const [tpSlEnabled, setTpSlEnabled] = useState(false);
  const [tpPrice, setTpPrice] = useState('');
  const [slPrice, setSlPrice] = useState('');
  const [reduceOnly, setReduceOnly] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderConfirmModalVisible, setOrderConfirmModalVisible] = useState(false);
  const [contractsRulesTick, setContractsRulesTick] = useState(0);
  const [openOrders, setOpenOrders] = useState<FuturesOpenOrderItem[]>([]);
  const [openOrdersLoading, setOpenOrdersLoading] = useState(false);
  const pendingOrderIdempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [futuresDepositModalVisible, setFuturesDepositModalVisible] = useState(false);
  const [futuresDepositAsset, setFuturesDepositAsset] = useState<'INR' | 'USDT'>('INR');
  const [futuresDepositAmount, setFuturesDepositAmount] = useState('10');
  const [futuresDepositLoading, setFuturesDepositLoading] = useState(false);
  const [futuresDepositFocused, setFuturesDepositFocused] = useState(false);
  const futuresDepositIdempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  const applyPairPreferenceData = useCallback(
    (
      data: FuturesPairPreferenceData,
      sideOverride?: FuturesPositionSide,
      modeOverride?: FuturesPositionMode,
    ) => {
      setPairPreference(data);
      if (data.maxLeverage && data.maxLeverage >= 1) {
        setPairMaxLeverage(data.maxLeverage);
      }
      const effectiveMode = modeOverride ?? futuresPositionMode;
      const effectiveSide = sideOverride ?? preferencePositionSide;
      const nextMargin =
        effectiveMode === 'HEDGE'
          ? effectiveSide === 'SHORT'
            ? data.shortMarginMode ?? data.marginMode
            : data.longMarginMode ?? data.marginMode
          : data.marginMode;
      const nextLev =
        effectiveMode === 'HEDGE'
          ? effectiveSide === 'SHORT'
            ? data.shortLeverage ?? data.leverage
            : data.longLeverage ?? data.leverage
          : data.leverage;
      setMarginMode(nextMargin);
      setLeverage(nextLev);
      setPendingLeverage(nextLev);
      setPendingLongLeverage(data.longLeverage ?? data.leverage);
      setPendingShortLeverage(data.shortLeverage ?? data.leverage);
    },
    [futuresPositionMode, preferencePositionSide],
  );

  const loadLeverageBrackets = useCallback(
    async (symbolOverride?: string, showErrorToast = false) => {
      const targetSymbol = (symbolOverride || currentSymbol || '').trim().toUpperCase();
      if (!targetSymbol) return null;

      try {
        const res = await getFuturesLeverageBrackets(targetSymbol);
        lastFetchedBracketsSymbolRef.current = targetSymbol;
        setLeverageBrackets(res.data.brackets);
        if (res.data.maxLeverage >= 1) {
          setPairMaxLeverage(res.data.maxLeverage);
          setLeverage((prev) => Math.min(prev, res.data.maxLeverage));
          setPendingLeverage((prev) => Math.min(prev, res.data.maxLeverage));
          setPendingLongLeverage((prev) => Math.min(prev, res.data.maxLeverage));
          setPendingShortLeverage((prev) => Math.min(prev, res.data.maxLeverage));
        }
        return res.data;
      } catch (error: any) {
        if (showErrorToast) {
          const parsed = parseGatewayError(error);
          showToast(parsed.message || 'Unable to load leverage brackets', 'error');
        }
        return null;
      }
    },
    [currentSymbol, showToast],
  );

  const handleOpenDetailsTools = useCallback(async () => {
    setDetailsModalVisible(true);
    loadLeverageBrackets(currentSymbol, false);
    if (!isLoggedIn) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) return;
    try {
      if (!futuresReadyRef.current) {
        await syncFuturesAccount(true);
      } else {
        await fetchFuturesPositionMode({ tokenOverride: activeToken });
      }
    } catch (error: any) {
      await handleFuturesApiError(error);
    }
  }, [
    currentSymbol,
    isLoggedIn,
    token,
    loadLeverageBrackets,
    syncFuturesAccount,
    fetchFuturesPositionMode,
    handleFuturesApiError,
  ]);

  const matchingLeverageBracket = useMemo(() => {
    if (!leverageBrackets.length) return null;
    const eligible = leverageBrackets.filter((b) => b.maxLeverage >= pendingLeverage);
    if (!eligible.length) return leverageBrackets[0];
    return eligible.reduce((best, cur) =>
      (cur.notionalCap ?? 0) > (best.notionalCap ?? 0) ? cur : best,
    );
  }, [leverageBrackets, pendingLeverage]);

  const loadPairPreference = useCallback(
    async (symbolOverride?: string, tokenOverride?: string | null) => {
      if (!isLoggedIn) return null;
      const targetSymbol = (symbolOverride || currentSymbol || '').trim().toUpperCase();
      if (!targetSymbol) return null;

      const activeToken =
        tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) return null;

      try {
        setPreferenceLoading(true);
        const res = await getFuturesPreference(targetSymbol, activeToken);
        lastFetchedPrefSymbolRef.current = targetSymbol;
        applyPairPreferenceData(res.data);
        return res.data;
      } catch (error: any) {
        await handleFuturesApiError(error);
        return null;
      } finally {
        setPreferenceLoading(false);
      }
    },
    [isLoggedIn, currentSymbol, token, applyPairPreferenceData, handleFuturesApiError],
  );

  const handleOpenFuturesDepositModal = useCallback(() => {
    if (!isLoggedIn) {
      handleOpenAuth();
      return;
    }
    setFuturesDepositAsset('INR');
    setFuturesDepositAmount('10');
    setFuturesDepositModalVisible(true);
  }, [isLoggedIn]);

  const handleFuturesDepositSubmit = useCallback(async () => {
    if (futuresDepositLoading) return;

    if (!isLoggedIn) {
      setFuturesDepositModalVisible(false);
      handleOpenAuth();
      return;
    }

    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      setFuturesDepositModalVisible(false);
      handleOpenAuth();
      return;
    }

    const numericAmount = Number(futuresDepositAmount.trim());
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Please enter a valid transfer amount', 'error');
      return;
    }

    const normalizedAmount = Number(numericAmount.toFixed(2));
    const signature = `${futuresDepositAsset}:${normalizedAmount}`;
    const idempotencyKey =
      futuresDepositIdempotencyRef.current?.signature === signature
        ? futuresDepositIdempotencyRef.current.key
        : generateUuidV4();
    futuresDepositIdempotencyRef.current = { signature, key: idempotencyKey };

    try {
      setFuturesDepositLoading(true);
      const res = await futuresDeposit(
        {
          amount: normalizedAmount,
          marginAsset: futuresDepositAsset,
          idempotencyKey,
        },
        activeToken,
      );

      futuresDepositIdempotencyRef.current = null;
      setFuturesDepositModalVisible(false);
      const sign = futuresDepositAsset === 'INR' ? '₹' : '$';
      showToast(
        res.message ||
        `${sign}${normalizedAmount} (${futuresDepositAsset}) transferred to Futures wallet`,
        'success',
      );
      fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => { });
    } catch (error: any) {
      await handleFuturesApiError(error);
    } finally {
      setFuturesDepositLoading(false);
    }
  }, [
    futuresDepositLoading,
    isLoggedIn,
    token,
    futuresDepositAmount,
    futuresDepositAsset,
    showToast,
    fetchFuturesWallet,
    handleFuturesApiError,
  ]);

  const loadOpenOrders = useCallback(
    async (symbolOverride?: string, tokenOverride?: string | null) => {
      if (!isLoggedIn) {
        setOpenOrders([]);
        return [];
      }
      const activeToken =
        tokenOverride ||
        token ||
        (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) return [];

      const sym = (symbolOverride || currentSymbol || '').trim().toUpperCase();
      try {
        setOpenOrdersLoading(true);
        const res = await getFuturesOpenOrders(
          sym ? { symbol: sym, marginAsset: 'INR' } : { marginAsset: 'INR' },
          activeToken,
        );
        setOpenOrders(res.data || []);
        return res.data || [];
      } catch (error: any) {
        await handleFuturesApiError(error);
        return [];
      } finally {
        setOpenOrdersLoading(false);
      }
    },
    [isLoggedIn, token, currentSymbol, handleFuturesApiError],
  );

  useEffect(() => {
    if (!isFocused || !isLoggedIn || !futuresAccountReady) {
      if (!isLoggedIn) {
        setOpenOrders([]);
      }
      return;
    }
    loadOpenOrders(currentSymbol);
  }, [isFocused, isLoggedIn, futuresAccountReady, currentSymbol, loadOpenOrders]);

  const savePairPreference = useCallback(
    async (options: {
      nextMarginMode?: FuturesMarginMode;
      nextLeverage?: number;
      nextPositionSide?: FuturesPositionSide;
      closeModals?: boolean;
    }): Promise<boolean> => {
      if (!isLoggedIn) {
        setMarginModeModalVisible(false);
        setLeverageModalVisible(false);
        handleOpenAuth();
        return false;
      }
      if (preferenceSaving) return false;

      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        setMarginModeModalVisible(false);
        setLeverageModalVisible(false);
        handleOpenAuth();
        return false;
      }

      const targetMarginMode = options.nextMarginMode ?? marginMode;
      const targetSide = options.nextPositionSide ?? preferencePositionSide;

      try {
        setPreferenceSaving(true);
        const res = await setFuturesPreference(
          {
            symbol: currentSymbol,
            marginMode: targetMarginMode,
          },
          activeToken,
          leverage,
        );
        const mergedPref: FuturesPairPreferenceData = {
          ...(pairPreference || res.data),
          ...res.data,
          marginMode: res.data.marginMode,
          longMarginMode: res.data.marginMode,
          shortMarginMode: res.data.marginMode,
          leverage: pairPreference?.leverage ?? res.data.leverage ?? leverage,
          longLeverage:
            pairPreference?.longLeverage ?? res.data.longLeverage ?? res.data.leverage ?? leverage,
          shortLeverage:
            pairPreference?.shortLeverage ??
            res.data.shortLeverage ??
            res.data.leverage ??
            leverage,
        };
        applyPairPreferenceData(mergedPref, targetSide);
        const modeText = res.data.marginMode === 'ISOLATED' ? 'Isolated' : 'Cross';
        showToast(res.message || `${res.data.symbol}: ${modeText}`, 'success');
        if (options.closeModals) {
          setMarginModeModalVisible(false);
          setLeverageModalVisible(false);
        }
        return true;
      } catch (error: any) {
        await handleFuturesApiError(error);
        return false;
      } finally {
        setPreferenceSaving(false);
      }
    },
    [
      isLoggedIn,
      preferenceSaving,
      token,
      marginMode,
      pairMaxLeverage,
      leverage,
      preferencePositionSide,
      currentSymbol,
      futuresPositionMode,
      applyPairPreferenceData,
      showToast,
      handleFuturesApiError,
    ],
  );

  const executeLeverageUpdate = useCallback(
    async (
      nextLeverage: number,
      targetSide: FuturesPositionSide,
      activeToken: string,
      applyVisibleSide = true,
    ): Promise<{ updatedLev: number; message?: string; symbol: string }> => {
      const targetLeverage = Math.max(1, Math.min(pairMaxLeverage, Math.round(nextLeverage)));
      const res = await setFuturesLeverage(
        {
          symbol: currentSymbol,
          leverage: targetLeverage,
          ...(futuresPositionMode === 'HEDGE' ? { positionSide: targetSide } : {}),
        },
        activeToken,
      );
      const updatedLev =
        futuresPositionMode === 'HEDGE'
          ? targetSide === 'SHORT'
            ? res.data.shortLeverage ?? res.data.leverage ?? targetLeverage
            : res.data.longLeverage ?? res.data.leverage ?? targetLeverage
          : res.data.leverage || targetLeverage;

      setPairPreference((prev) =>
        prev
          ? {
            ...prev,
            ...(applyVisibleSide ? { leverage: updatedLev } : {}),
            ...(futuresPositionMode === 'HEDGE'
              ? targetSide === 'SHORT'
                ? { shortLeverage: updatedLev }
                : { longLeverage: updatedLev }
              : { leverage: updatedLev }),
          }
          : {
            ...res.data,
            marginMode,
            leverage: updatedLev,
            ...(futuresPositionMode === 'HEDGE'
              ? targetSide === 'SHORT'
                ? { shortLeverage: updatedLev }
                : { longLeverage: updatedLev }
              : {}),
          },
      );

      if (futuresPositionMode === 'HEDGE') {
        if (targetSide === 'SHORT') {
          setPendingShortLeverage(updatedLev);
        } else {
          setPendingLongLeverage(updatedLev);
        }
      }
      if (applyVisibleSide) {
        setLeverage(updatedLev);
        setPendingLeverage(updatedLev);
      }

      return {
        updatedLev,
        message: res.message,
        symbol: res.data.symbol,
      };
    },
    [pairMaxLeverage, currentSymbol, futuresPositionMode, marginMode],
  );

  const saveLeverageOnly = useCallback(
    async (nextLeverage: number, closeModal = false): Promise<boolean> => {
      if (!isLoggedIn) {
        setLeverageModalVisible(false);
        handleOpenAuth();
        return false;
      }
      if (preferenceSaving) return false;

      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        setLeverageModalVisible(false);
        handleOpenAuth();
        return false;
      }

      const targetSide = preferencePositionSide;

      try {
        setPreferenceSaving(true);
        const result = await executeLeverageUpdate(nextLeverage, targetSide, activeToken, true);
        const sideText = futuresPositionMode === 'HEDGE' ? ` (${targetSide})` : '';
        showToast(
          result.message || `${result.symbol}${sideText} leverage set to ${result.updatedLev}×`,
          'success',
        );
        if (closeModal) {
          setLeverageModalVisible(false);
        }
        return true;
      } catch (error: any) {
        await handleFuturesApiError(error);
        return false;
      } finally {
        setPreferenceSaving(false);
      }
    },
    [
      isLoggedIn,
      preferenceSaving,
      token,
      preferencePositionSide,
      futuresPositionMode,
      executeLeverageUpdate,
      showToast,
      handleFuturesApiError,
    ],
  );

  const handleConfirmLeverageModal = useCallback(async () => {
    if (futuresPositionMode !== 'HEDGE') {
      await saveLeverageOnly(pendingLeverage, true);
      return;
    }

    if (!isLoggedIn) {
      setLeverageModalVisible(false);
      handleOpenAuth();
      return;
    }
    if (preferenceSaving) return;

    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      setLeverageModalVisible(false);
      handleOpenAuth();
      return;
    }

    const savedLong = pairPreference?.longLeverage ?? leverage;
    const savedShort = pairPreference?.shortLeverage ?? leverage;
    const longChanged = pendingLongLeverage !== savedLong;
    const shortChanged = pendingShortLeverage !== savedShort;

    const targets: { side: FuturesPositionSide; val: number }[] = [];
    if (longChanged) {
      targets.push({ side: 'LONG', val: pendingLongLeverage });
    }
    if (shortChanged) {
      targets.push({ side: 'SHORT', val: pendingShortLeverage });
    }
    if (targets.length === 0) {
      targets.push({
        side: preferencePositionSide,
        val: preferencePositionSide === 'SHORT' ? pendingShortLeverage : pendingLongLeverage,
      });
    }

    try {
      setPreferenceSaving(true);
      let lastMessage: string | undefined;
      for (const item of targets) {
        const res = await executeLeverageUpdate(
          item.val,
          item.side,
          activeToken,
          item.side === preferencePositionSide,
        );
        lastMessage = res.message;
      }
      const summaryText =
        targets.length === 2
          ? `${currentSymbol}: Long ${pendingLongLeverage}× · Short ${pendingShortLeverage}×`
          : lastMessage ||
          `${currentSymbol} (${targets[0].side}) leverage set to ${targets[0].val}×`;
      showToast(summaryText, 'success');
      setLeverageModalVisible(false);
    } catch (error: any) {
      await handleFuturesApiError(error);
    } finally {
      setPreferenceSaving(false);
    }
  }, [
    futuresPositionMode,
    saveLeverageOnly,
    pendingLeverage,
    isLoggedIn,
    preferenceSaving,
    token,
    pairPreference,
    leverage,
    pendingLongLeverage,
    pendingShortLeverage,
    preferencePositionSide,
    executeLeverageUpdate,
    currentSymbol,
    showToast,
    handleFuturesApiError,
  ]);

  const handleSelectPreferenceSide = useCallback(
    (side: FuturesPositionSide) => {
      setPreferencePositionSide(side);
      if (pairPreference) {
        applyPairPreferenceData(pairPreference, side);
      }
    },
    [pairPreference, applyPairPreferenceData],
  );

  const handleStepLeverage = useCallback(
    (delta: number) => {
      const nextVal = Math.max(1, Math.min(pairMaxLeverage, leverage + delta));
      if (nextVal === leverage) return;
      setLeverage(nextVal);
      setPendingLeverage(nextVal);
      if (futuresPositionMode === 'HEDGE') {
        setPairPreference((prev) =>
          prev
            ? {
              ...prev,
              ...(preferencePositionSide === 'SHORT'
                ? { shortLeverage: nextVal }
                : { longLeverage: nextVal }),
            }
            : prev,
        );
      }
      if (leverageDebounceRef.current) {
        clearTimeout(leverageDebounceRef.current);
      }
      if (isLoggedIn && futuresReadyRef.current) {
        leverageDebounceRef.current = setTimeout(() => {
          saveLeverageOnly(nextVal, false);
        }, 500);
      }
    },
    [
      pairMaxLeverage,
      leverage,
      futuresPositionMode,
      preferencePositionSide,
      isLoggedIn,
      saveLeverageOnly,
    ],
  );

  useEffect(() => {
    return () => {
      if (leverageDebounceRef.current) {
        clearTimeout(leverageDebounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pairPreference) return;
    const targetSide: FuturesPositionSide =
      futuresPositionMode === 'HEDGE'
        ? orderSide === 'Sell'
          ? 'SHORT'
          : 'LONG'
        : 'LONG';
    setPreferencePositionSide(targetSide);
    applyPairPreferenceData(pairPreference, targetSide, futuresPositionMode);
  }, [futuresPositionMode]);

  useEffect(() => {
    if (!isFocused) return;
    const sym = currentSymbol.trim().toUpperCase();
    if (sym && lastFetchedBracketsSymbolRef.current !== sym) {
      loadLeverageBrackets(sym, false);
    }
  }, [currentSymbol, isFocused, loadLeverageBrackets]);

  useEffect(() => {
    if (!isFocused || !isLoggedIn || !futuresAccountReady) {
      if (!isLoggedIn) {
        lastFetchedPrefSymbolRef.current = null;
      }
      return;
    }
    const sym = currentSymbol.trim().toUpperCase();
    if (lastFetchedPrefSymbolRef.current !== sym) {
      loadPairPreference(sym);
    }
  }, [currentSymbol, isFocused, isLoggedIn, futuresAccountReady, loadPairPreference]);

  // Live WebSocket & API States
  const [bids, setBids] = useState<OrderBookLevel[]>([]);
  const [asks, setAsks] = useState<OrderBookLevel[]>([]);
  const [ticker, setTicker] = useState<TickerData | null>(null);
  const [funding, setFunding] = useState<FundingData | null>(null);
  const [countdownStr, setCountdownStr] = useState('06:50:25');
  const [openInterest, setOpenInterest] = useState<string | null>(null);

  const wsRef = useRef<FuturesWebSocket | null>(null);

  const baseAsset = currentSymbol.replace('USDT', '').replace('USDC', '').replace('INR', '');
  const quoteAsset = currentSymbol.endsWith('INR') ? 'INR' : 'USDT';
  const displayName = currentSymbol;
  const fullName = `${COIN_NAMES[baseAsset] || baseAsset} perpetual`;


  // Route param sync
  useEffect(() => {
    if (route?.params?.symbol && route.params.symbol !== activeSymbol) {
      setActiveSymbol(route.params.symbol);
    }
  }, [route?.params?.symbol]);

  // Load contract list & symbols (ALL INR + ALL USDT)
  useEffect(() => {
    fetchAllContractsMarkets().then((contracts) => {
      let mapped: SymbolItem[] = [];
      if (contracts && contracts.length > 0) {
        mapped = contracts.map((c) => ({
          symbol: c.name,
          name: c.contractName || c.name.replace('USDT', '').replace('INR', '') + ' Perpetual',
          base: c.name.replace('USDT', '').replace('INR', ''),
          quote: c.name.endsWith('INR') ? 'INR' : 'USDT',
        }));
        setAllSymbols(mapped);
        setContractsRulesTick((t) => t + 1);
      } else {
        fetchAvailableSymbols().then((symbols) => {
          if (symbols && symbols.length > 0) {
            mapped = symbols.map((s) => ({
              symbol: s,
              name: s.replace('USDT', '').replace('INR', '') + ' Perpetual',
              base: s.replace('USDT', '').replace('INR', ''),
              quote: s.endsWith('INR') ? 'INR' : 'USDT',
            }));
            setAllSymbols(mapped);
          }
        });
      }

      const allSymbolNames = (mapped.length > 0 ? mapped : contracts || []).map(
        (c: any) => c.symbol || c.name,
      );
      if (allSymbolNames.length > 0) {
        const chunkSize = 40;
        for (let i = 0; i < allSymbolNames.length; i += chunkSize) {
          const chunk = allSymbolNames.slice(i, i + chunkSize);
          fetchTickersBatch(chunk).then((tickersMap) => {
            if (tickersMap && Object.keys(tickersMap).length > 0) {
              setMarketTickers((prev) => ({ ...prev, ...tickersMap }));
            }
          });
        }

        const wsSymbols = allSymbolNames.slice(0, 40);
        if (marketWsRef.current) marketWsRef.current.destroy();
        marketWsRef.current = new MultiTickerWebSocket(wsSymbols, (newTicker) => {
          setMarketTickers((prev) => ({
            ...prev,
            [newTicker.symbol]: newTicker,
          }));
        });
      }
    });

    return () => {
      if (marketWsRef.current) {
        marketWsRef.current.destroy();
        marketWsRef.current = null;
      }
    };
  }, []);

  // Connect API & WebSocket for currentSymbol

  useEffect(() => {
    let isMounted = true;

    setBids([]);
    setAsks([]);
    setTicker(null);
    setFunding(null);

    const loadSnapshot = async () => {
      try {
        const [obData, tickData, fundData, oiData] = await Promise.all([
          fetchOrderBook(currentSymbol, 20),
          fetchTicker(currentSymbol),
          fetchFunding(currentSymbol),
          fetchOpenInterest(currentSymbol),
        ]);

        if (!isMounted) return;
        if (obData?.bids && obData.bids.length > 0) setBids(obData.bids);
        if (obData?.asks && obData.asks.length > 0) setAsks(obData.asks);
        if (tickData) setTicker(tickData);
        if (fundData) {
          setFunding(fundData);
          if (fundData.openInterest) setOpenInterest(fundData.openInterest);
        }
        if (oiData?.openInterest) setOpenInterest(oiData.openInterest);
      } catch (err) {
      }
    };

    loadSnapshot();

    if (wsRef.current) {
      wsRef.current.destroy();
      wsRef.current = null;
    }

    const initWebSocket = () => {
      if (wsRef.current) wsRef.current.destroy();
      wsRef.current = new FuturesWebSocket(currentSymbol, {
        onOrderBook: (newBids, newAsks) => {
          if (!isMounted) return;
          if (newBids.length > 0) setBids(newBids);
          if (newAsks.length > 0) setAsks(newAsks);
        },
        onTicker: (newTicker) => {
          if (!isMounted) return;
          if (newTicker.openInterest) setOpenInterest(newTicker.openInterest);
          setTicker(newTicker);
        },
        onFunding: (newFunding) => {
          if (!isMounted) return;
          if (newFunding.openInterest) setOpenInterest(newFunding.openInterest);
          setFunding(newFunding);
        },
      });
    };

    initWebSocket();

    const unsubscribeFocus = navigation?.addListener ? navigation.addListener('focus', () => {
      if (isMounted) {
        loadSnapshot();
        if (!wsRef.current) initWebSocket();
        else wsRef.current.reconnect();
      }
    }) : undefined;

    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && isMounted) {
        loadSnapshot();
        if (wsRef.current) wsRef.current.reconnect();
        else initWebSocket();
      }
    });

    return () => {
      isMounted = false;
      unsubscribeFocus?.();
      appStateSub.remove();
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, [currentSymbol, navigation]);

  // Funding countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      if (!funding?.nextFundingTime) {
        setCountdownStr('06:50:25');
        return;
      }
      const diff = funding.nextFundingTime - Date.now();
      if (diff <= 0) {
        setCountdownStr('00:00:00');
        return;
      }
      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdownStr(
        `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [funding]);

  // Live ticker & funding values strictly from API / WebSocket
  const curSign = getCurrencySign(currentSymbol);
  const price = ticker?.lastPrice ? formatSymbolPrice(ticker.lastPrice, currentSymbol) : '--';
  const changeNum = ticker?.priceChangePercent ? parseFloat(ticker.priceChangePercent) : null;
  const isPositive = changeNum !== null ? changeNum >= 0 : true;
  const changeStr = changeNum !== null ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%` : '--';

  const high24h = ticker?.highPrice ? formatSymbolPrice(ticker.highPrice, currentSymbol) : '--';
  const low24h = ticker?.lowPrice ? formatSymbolPrice(ticker.lowPrice, currentSymbol) : '--';
  const fundingRateStr = funding?.fundingRate
    ? `${(parseFloat(funding.fundingRate) * 100).toFixed(4)}%`
    : '--';
  const vol24hStr = ticker?.quoteVolume
    ? (() => {
      const v = parseFloat(ticker.quoteVolume);
      if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
      if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
      if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
      return `$${v.toFixed(0)}`;
    })()
    : '--';

  // Live orderbook strictly from API / WebSocket (no hardcoded fallback)
  const emptyLevels: OrderBookLevel[] = Array(10).fill({ p: '--', s: '--', d: 0 });
  const displayAsks = (asks.length > 0 ? asks : emptyLevels).slice(-10);
  const displayBids = (bids.length > 0 ? bids : emptyLevels).slice(0, 10);

  // Live spread calculation
  const spreadStr = useMemo(() => {
    if (asks.length > 0 && bids.length > 0) {
      const askP = parseFloat(asks[0].p);
      const bidP = parseFloat(bids[0].p);
      if (!isNaN(askP) && !isNaN(bidP)) {
        return Math.max(0, askP - bidP).toFixed(4);
      }
    }
    return '0.0000';
  }, [asks, bids]);

  // Live buyer/seller ratio strictly from live orderbook levels
  const { bidPercent, askPercent } = useMemo(() => {
    let bidVol = 0;
    let askVol = 0;
    bids.slice(0, 10).forEach((b) => {
      const s = parseFloat(b.s);
      if (!isNaN(s)) bidVol += s;
    });
    asks.slice(0, 10).forEach((a) => {
      const s = parseFloat(a.s);
      if (!isNaN(s)) askVol += s;
    });
    const total = bidVol + askVol;
    if (total > 0) {
      const bPct = Math.round((bidVol / total) * 100);
      return { bidPercent: bPct, askPercent: 100 - bPct };
    }
    return { bidPercent: 50, askPercent: 50 };
  }, [bids, asks]);

  const apiOrderType: FuturesOrderType = useMemo(() => {
    const matched = ORDER_TYPES.find((o) => o.label === orderType);
    return matched ? matched.apiType : 'LIMIT';
  }, [orderType]);

  // Trigger & Limit price states
  const hasTrigger = apiOrderType === 'STOP_LIMIT' || apiOrderType === 'STOP_MARKET';
  const hasLimitPrice = apiOrderType === 'LIMIT' || apiOrderType === 'STOP_LIMIT';

  const stalePriceOnSwitchRef = useRef<string | null>(null);

  useEffect(() => {
    seededLimitSymbolRef.current = null;
    stalePriceOnSwitchRef.current = price;
    setLimitPrice('');
    setTriggerPrice('');
    setOrderSize('');
    setSizeUnit('BASE');
    pendingOrderIdempotencyRef.current = null;
  }, [currentSymbol]);

  useEffect(() => {
    const sym = (currentSymbol || '').trim().toUpperCase();
    if (!sym || seededLimitSymbolRef.current === sym) return;
    if (!price || price === '--') return;
    if (stalePriceOnSwitchRef.current !== null && price === stalePriceOnSwitchRef.current) {
      return;
    }
    const numericVal = parseFloat(String(price).replace(/,/g, ''));
    if (!Number.isFinite(numericVal) || numericVal <= 0) return;

    stalePriceOnSwitchRef.current = null;
    seededLimitSymbolRef.current = sym;
    setLimitPrice(price);
  }, [currentSymbol, price]);

  const handleSelectBookPrice = useCallback(
    (selectedPrice?: string | null) => {
      if (!selectedPrice || selectedPrice === '--') return;
      const numericVal = parseFloat(String(selectedPrice).replace(/,/g, ''));
      if (!Number.isFinite(numericVal) || numericVal <= 0) return;

      const sym = (currentSymbol || '').trim().toUpperCase();
      if (sym) {
        seededLimitSymbolRef.current = sym;
      }
      if (!hasLimitPrice && orderType === 'Market') {
        setOrderType('Limit');
      }
      setLimitPrice(selectedPrice);
    },
    [currentSymbol, hasLimitPrice, orderType],
  );

  const defaultTriggerPrice = useMemo(() => {
    if (!price || price === '--') return '';
    const num = parseFloat(price.replace(/,/g, ''));
    if (isNaN(num)) return '';
    const decimals = price.includes('.') ? price.split('.')[1].length : 2;
    return (orderSide === 'Buy' ? num * 1.01 : num * 0.99).toFixed(decimals);
  }, [price, orderSide]);

  const USDT_TO_INR_RATE = getCachedUsdtInrRate();

  const contractRules = useMemo(
    () => getContractTradingRules(currentSymbol),
    [currentSymbol, contractsRulesTick],
  );
  const pricePrecision = contractRules.pricePrecision;
  const quantityPrecision = contractRules.quantityPrecision;
  const isMarketExecType = apiOrderType === 'MARKET' || apiOrderType === 'STOP_MARKET';
  const activeMinQty = isMarketExecType
    ? contractRules.marketMinQty ?? contractRules.limitMinQty
    : contractRules.limitMinQty ?? contractRules.marketMinQty;
  const activeMaxQty = isMarketExecType
    ? contractRules.marketMaxQty ?? contractRules.limitMaxQty
    : contractRules.limitMaxQty ?? contractRules.marketMaxQty;

  const sanitizeDecimalInput = useCallback((raw: string, maxDecimals: number): string => {
    const cleaned = String(raw || '').replace(/[^0-9.]/g, '');
    if (maxDecimals <= 0) {
      return cleaned.replace(/\./g, '');
    }
    const dotIdx = cleaned.indexOf('.');
    if (dotIdx === -1) return cleaned;
    const intPart = cleaned.slice(0, dotIdx);
    const decPart = cleaned
      .slice(dotIdx + 1)
      .replace(/\./g, '')
      .slice(0, maxDecimals);
    return `${intPart}.${decPart}`;
  }, []);

  const parseNumericInput = useCallback((rawStr: string): number => {
    const n = Number(String(rawStr || '').replace(/,/g, '').trim());
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, []);

  const effectiveOrderPrice = useMemo(() => {
    if (hasLimitPrice) {
      const lp = parseNumericInput(limitPrice);
      if (lp > 0) return lp;
    }
    return parseNumericInput(price);
  }, [hasLimitPrice, limitPrice, price, parseNumericInput]);

  const resolvedBaseQty = useMemo(() => {
    const rawNum = parseNumericInput(orderSize);
    if (rawNum <= 0) return 0;
    if (sizeUnit === 'BASE') {
      return Number(rawNum.toFixed(quantityPrecision));
    }
    if (effectiveOrderPrice <= 0) return 0;
    if (sizeUnit === 'USDT') {
      return Number((rawNum / effectiveOrderPrice).toFixed(quantityPrecision));
    }
    return Number((rawNum / (effectiveOrderPrice * USDT_TO_INR_RATE)).toFixed(quantityPrecision));
  }, [orderSize, sizeUnit, effectiveOrderPrice, parseNumericInput, quantityPrecision, USDT_TO_INR_RATE]);

  const sizeValueUsdt = useMemo(
    () => (resolvedBaseQty > 0 && effectiveOrderPrice > 0 ? resolvedBaseQty * effectiveOrderPrice : 0),
    [resolvedBaseQty, effectiveOrderPrice],
  );

  const sizeValueInr = useMemo(
    () => sizeValueUsdt * USDT_TO_INR_RATE,
    [sizeValueUsdt, USDT_TO_INR_RATE],
  );

  const handleSelectSizeUnit = useCallback(
    (nextUnit: 'BASE' | 'INR' | 'USDT') => {
      if (nextUnit !== sizeUnit) {
        if (nextUnit === 'BASE') {
          setOrderSize(
            resolvedBaseQty > 0 ? String(Number(resolvedBaseQty.toFixed(quantityPrecision))) : '',
          );
        } else if (nextUnit === 'USDT') {
          setOrderSize(sizeValueUsdt > 0 ? sizeValueUsdt.toFixed(2) : '');
        } else if (nextUnit === 'INR') {
          setOrderSize(sizeValueInr > 0 ? sizeValueInr.toFixed(2) : '');
        }
        setSizeUnit(nextUnit);
      }
      setSizeUnitModalVisible(false);
    },
    [sizeUnit, resolvedBaseQty, sizeValueUsdt, sizeValueInr, quantityPrecision],
  );

  const validateAndBuildOrderPayload = useCallback(async (): Promise<{
    payload: PlaceFuturesOrderRequest;
    activeToken: string;
  } | null> => {
    if (!isLoggedIn) {
      handleOpenAuth();
      return null;
    }

    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      handleOpenAuth();
      return null;
    }

    if (!futuresReadyRef.current) {
      const acc = await syncFuturesAccount(true);
      if (!acc?.ready) {
        return null;
      }
    }

    const cleanNum = (rawStr: string): number | undefined => {
      const s = String(rawStr || '').replace(/,/g, '').trim();
      if (!s) return undefined;
      const n = Number(s);
      return Number.isFinite(n) ? n : NaN;
    };

    const qtyNum =
      sizeUnit === 'BASE'
        ? cleanNum(orderSize)
        : resolvedBaseQty > 0
          ? resolvedBaseQty
          : undefined;
    if (!reduceOnly && (qtyNum === undefined || isNaN(qtyNum) || qtyNum <= 0)) {
      showToast('Please enter a valid order quantity', 'error');
      return null;
    }
    if (qtyNum !== undefined && (isNaN(qtyNum) || qtyNum <= 0)) {
      showToast('Quantity must be a positive number', 'error');
      return null;
    }
    if (!reduceOnly && qtyNum !== undefined) {
      if (activeMinQty !== undefined && qtyNum < activeMinQty) {
        showToast(`Minimum quantity for ${currentSymbol} is ${activeMinQty} ${baseAsset}`, 'error');
        return null;
      }
      if (activeMaxQty !== undefined && qtyNum > activeMaxQty) {
        showToast(`Maximum quantity for ${currentSymbol} is ${activeMaxQty} ${baseAsset}`, 'error');
        return null;
      }
    }

    let priceNum: number | undefined;
    if (apiOrderType === 'LIMIT' || apiOrderType === 'STOP_LIMIT') {
      priceNum = cleanNum(limitPrice);
      if (priceNum === undefined || isNaN(priceNum) || priceNum <= 0) {
        showToast('Please enter a valid limit price', 'error');
        return null;
      }
    }

    let stopNum: number | undefined;
    if (apiOrderType === 'STOP_MARKET' || apiOrderType === 'STOP_LIMIT') {
      stopNum = cleanNum(triggerPrice || defaultTriggerPrice);
      if (stopNum === undefined || isNaN(stopNum) || stopNum <= 0) {
        showToast('Please enter a valid trigger (stop) price', 'error');
        return null;
      }
    }

    let tpNum: number | undefined;
    let slNum: number | undefined;
    if (!reduceOnly && tpSlEnabled) {
      if (tpPrice.trim()) {
        tpNum = cleanNum(tpPrice);
        if (tpNum === undefined || isNaN(tpNum) || tpNum <= 0) {
          showToast('Take-profit price must be a positive number', 'error');
          return null;
        }
      }
      if (slPrice.trim()) {
        slNum = cleanNum(slPrice);
        if (slNum === undefined || isNaN(slNum) || slNum <= 0) {
          showToast('Stop-loss price must be a positive number', 'error');
          return null;
        }
      }
    }

    const payload: PlaceFuturesOrderRequest = {
      symbol: currentSymbol.trim().toUpperCase(),
      side: orderSide === 'Buy' ? 'BUY' : 'SELL',
      type: apiOrderType,
      ...(qtyNum !== undefined ? { quantity: qtyNum } : {}),
      ...(priceNum !== undefined ? { price: priceNum } : {}),
      ...(stopNum !== undefined ? { stopPrice: stopNum } : {}),
      ...(tpNum !== undefined ? { takeProfitPrice: tpNum } : {}),
      ...(slNum !== undefined ? { stopLossPrice: slNum } : {}),
      ...(futuresPositionMode === 'HEDGE'
        ? { positionSide: orderSide === 'Buy' ? 'LONG' : 'SHORT' }
        : {}),
      ...(reduceOnly ? { reduceOnly: true } : {}),
      placeType: 'ORDER_FORM',
      marginAsset: 'INR',
    };

    return { payload, activeToken };
  }, [
    isLoggedIn,
    token,
    syncFuturesAccount,
    sizeUnit,
    orderSize,
    resolvedBaseQty,
    reduceOnly,
    apiOrderType,
    limitPrice,
    triggerPrice,
    defaultTriggerPrice,
    tpSlEnabled,
    tpPrice,
    slPrice,
    currentSymbol,
    orderSide,
    futuresPositionMode,
    showToast,
  ]);

  const handleRequestPlaceOrder = useCallback(async () => {
    if (placingOrder) return;
    const built = await validateAndBuildOrderPayload();
    if (!built) return;
    setOrderConfirmModalVisible(true);
  }, [placingOrder, validateAndBuildOrderPayload]);

  const handleConfirmPlaceOrder = useCallback(async () => {
    if (placingOrder) return;
    const built = await validateAndBuildOrderPayload();
    if (!built) return;
    const { payload, activeToken } = built;

    const signature = JSON.stringify(payload);
    const idempotencyKey =
      pendingOrderIdempotencyRef.current?.signature === signature
        ? pendingOrderIdempotencyRef.current.key
        : generateUuidV4().toLowerCase();
    pendingOrderIdempotencyRef.current = { signature, key: idempotencyKey };

    try {
      setPlacingOrder(true);
      const res = await placeFuturesOrder(payload, { idempotencyKey }, activeToken);
      pendingOrderIdempotencyRef.current = null;
      setOrderConfirmModalVisible(false);
      showToast(res.message || 'Order placed', 'success');
      await Promise.all([
        fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => null),
        loadOpenOrders(currentSymbol, activeToken),
      ]);
    } catch (error: any) {
      const status = error?.response?.status;
      const errMsg = String(error?.response?.data?.message || error?.message || '').toLowerCase();
      const isUnclearConfirmation =
        status === 502 ||
        (status === 503 && errMsg.includes('could not confirm')) ||
        errMsg.includes('could not confirm');
      if (isUnclearConfirmation) {
        const confirmId = String(
          error?.response?.data?.data?.clientOrderId || idempotencyKey,
        ).trim();
        try {
          const lookupRes = await lookupFuturesOrders([confirmId], activeToken);
          if (lookupRes.orders.length > 0) {
            pendingOrderIdempotencyRef.current = null;
            setOrderConfirmModalVisible(false);
            showToast('Order confirmed', 'success');
            await Promise.all([
              fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => null),
              loadOpenOrders(currentSymbol, activeToken),
            ]);
            return;
          }
        } catch {
          // Fall through to standard error handling
        }
      }
      const shouldKeepKeyForRetry =
        (status === 502 || status === 503) &&
        (errMsg.includes('could not confirm') || errMsg.includes('same idempotency-key'));
      if (!shouldKeepKeyForRetry) {
        pendingOrderIdempotencyRef.current = null;
      }
      await handleFuturesApiError(error);
    } finally {
      setPlacingOrder(false);
    }
  }, [
    placingOrder,
    validateAndBuildOrderPayload,
    currentSymbol,
    showToast,
    fetchFuturesWallet,
    loadOpenOrders,
    handleFuturesApiError,
  ]);

  const renderBadge = (base: string) => {
    const branded = BRANDED_COINS[base];
    if (branded) {
      return (
        <View style={[styles.coinBadge, { backgroundColor: branded.bg }]}>
          <Text style={[styles.coinBadgeText, { color: branded.text }]}>{branded.label}</Text>
        </View>
      );
    }
    const shortLabel = base.length >= 2 ? base.substring(0, 2) : base;
    return (
      <View style={[styles.coinBadge, { backgroundColor: colors.bg3 || '#26252A' }]}>
        <Text style={[styles.coinBadgeText, { color: colors.text1 || '#F2F3F5', fontSize: 11 }]}>
          {shortLabel}
        </Text>
      </View>
    );
  };

  const handleOpenAuth = () => {
    if (navigation && navigation.navigate) {
      navigation.navigate('Login');
      return;
    }
    setAuthMode('login');
    setAuthVisible(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />
      {/* 1. TOP HEADER */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.symbolSelector}
          activeOpacity={0.8}
          onPress={() => setSymbolModalVisible(true)}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          {renderBadge(baseAsset)}
          <View style={styles.symbolTextCol}>
            <View style={styles.symbolLine}>
              <Text style={styles.symbolName}>{displayName}</Text>
              <ChevronDown size={14} color={colors.text3 || '#71747A'} style={{ marginLeft: 4 }} />
            </View>
            <Text style={styles.symbolSubText}>{fullName}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerPriceCol}>
          <Text style={styles.headerPriceText}>{price}</Text>
          <Text
            style={[
              styles.headerChangeText,
              { color: isPositive ? colors.pos || '#00BD84' : colors.neg || '#F24E53' },
            ]}>
            {changeStr}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            activeOpacity={0.6}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
            onPress={() => setIsFavorite(!isFavorite)}>
            <Star
              size={20}
              color={isFavorite ? '#F5A524' : colors.text3 || '#71747A'}
              fill={isFavorite ? '#F5A524' : 'transparent'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            activeOpacity={0.6}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
            onPress={handleOpenDetailsTools}>
            <MoreVertical size={22} color={colors.text2 || '#A2A6B0'} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. STATS BAR */}
      <View style={styles.statsBar}>
        <View style={styles.statCol}>
          <Text style={styles.statLabel}>24h high</Text>
          <Text style={styles.statVal}>{high24h}</Text>
        </View>

        <View style={styles.statCol}>
          <Text style={styles.statLabel}>24h low</Text>
          <Text style={styles.statVal}>{low24h}</Text>
        </View>

        <View style={styles.statCol}>
          <Text style={styles.statLabel}>Funding · {countdownStr}</Text>
          <Text style={styles.statVal}>{fundingRateStr}</Text>
        </View>

        <View style={[styles.statCol, { alignItems: 'flex-end' }]}>
          <Text style={styles.statLabel}>24h volume</Text>
          <Text style={styles.statVal}>{vol24hStr}</Text>
        </View>
      </View>

      <ScrollView
        scrollEnabled={pageScrollEnabled}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={true}
        nestedScrollEnabled={true}
        contentContainerStyle={{
          paddingBottom: 100 + insets.bottom,
        }}>
        {/* 3. TIMEFRAME SELECTOR BAR */}
        <View style={styles.timeframeBar}>
          <View style={styles.timeframePills}>
            {TIMEFRAMES.map((tf) => {
              const isSelected = selectedTimeframe === tf;
              return (
                <TouchableOpacity
                  key={tf}
                  style={[styles.tfPill, isSelected && styles.tfPillActive]}
                  activeOpacity={0.7}
                  onPress={() => setSelectedTimeframe(tf)}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text style={[styles.tfText, isSelected && styles.tfTextActive]}>
                    {tf}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={styles.tfMoreBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <ChevronDown size={15} color={colors.text3 || '#71747A'} />
            </TouchableOpacity>
          </View>

          <View style={styles.chartActions}>
            <TouchableOpacity
              style={styles.chartActionBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setIsChartFullScreen(true)}>
              <Maximize size={16} color={colors.text2 || '#A2A6B0'} strokeWidth={1.8} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 4. EMBEDDED LIGHTWEIGHT CHART */}
        {showChart && (
          <View style={styles.chartWrapper}>
            <View style={styles.chartLegend}>
              <Text style={styles.chartLegendText}>
                {displayName} · {selectedTimeframe}  Vol {vol24hStr}
              </Text>
            </View>
            <View
              onStartShouldSetResponderCapture={(e) => {
                const { locationX } = e.nativeEvent;
                const screenWidth = Dimensions.get('window').width;
                if (locationX >= screenWidth - 85) {
                  setPageScrollEnabled(false);
                }
                return false;
              }}
              onTouchEnd={() => setPageScrollEnabled(true)}
              onTouchCancel={() => setPageScrollEnabled(true)}
              style={{
                height: 295,
                width: '100%',
                overflow: 'hidden',
              }}>
              <BinanceChart
                key={`${currentSymbol}-${selectedTimeframe}-${isDark ? 'dark' : 'light'}`}
                navigation={navigation}
                embedMode={true}
                embedTheme={isDark ? 'Dark' : 'Light'}
                embedSymbol={currentSymbol}
                embedDisplaySymbol={displayName}
                interval={selectedTimeframe.toLowerCase()}
                priceDecimal={currentSymbol.endsWith('INR') ? 2 : 3}
                onPriceUpdate={(priceStr: string) => {
                  const np = parseFloat(priceStr);
                  if (!isNaN(np) && ticker) {
                    setTicker((prev) => (prev ? { ...prev, lastPrice: priceStr } : null));
                  }
                }}
              />
            </View>
          </View>
        )}

        {/* 5. WORKSPACE: ORDER FORM (LEFT) + ORDER BOOK (RIGHT) */}
        <View style={styles.workspaceRow}>
          {/* LEFT: ORDER FORM */}
          <View style={styles.orderFormCol}>
            {/* Buy / Sell Buttons */}
            <View style={styles.sideButtonsRow}>
              <TouchableOpacity
                style={[
                  styles.sideBtn,
                  orderSide === 'Buy'
                    ? { backgroundColor: colors.pos || '#00BD84' }
                    : styles.sideBtnInactive,
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  setOrderSide('Buy');
                  if (futuresPositionMode === 'HEDGE') {
                    handleSelectPreferenceSide('LONG');
                  }
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text
                  style={[
                    styles.sideBtnText,
                    orderSide === 'Buy' ? styles.sideBtnTextActive : styles.sideBtnTextInactive,
                  ]}>
                  Buy
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sideBtn,
                  orderSide === 'Sell'
                    ? { backgroundColor: colors.neg || '#F24E53' }
                    : styles.sideBtnInactive,
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  setOrderSide('Sell');
                  if (futuresPositionMode === 'HEDGE') {
                    handleSelectPreferenceSide('SHORT');
                  }
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text
                  style={[
                    styles.sideBtnText,
                    orderSide === 'Sell' ? styles.sideBtnTextActive : styles.sideBtnTextInactive,
                  ]}>
                  Sell
                </Text>
              </TouchableOpacity>
            </View>

            {/* Margin Mode (Cross/Isolated) + Order Type (Limit/Market) Row */}
            <View style={styles.marginOrderRow}>
              <TouchableOpacity
                style={[styles.dropdownInput, styles.marginDropdownBtn]}
                activeOpacity={0.8}
                onPress={() => {
                  setMarginModeModalVisible(true);
                  if (isLoggedIn && futuresReadyRef.current) {
                    loadPairPreference(currentSymbol);
                  }
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.dropdownInputText} numberOfLines={1}>
                  {marginMode === 'ISOLATED' ? 'Isolated' : 'Cross'}
                </Text>
                <ChevronDown size={13} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dropdownInput, styles.orderTypeDropdownBtn]}
                activeOpacity={0.8}
                onPress={() => setOrderTypeModalVisible(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.dropdownInputText} numberOfLines={1}>
                  {orderType}
                </Text>
                <ChevronDown size={13} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* Trigger Row (Stop Limit, Stop Market) */}
            {hasTrigger && (
              <TouchableOpacity
                style={styles.fieldRow}
                activeOpacity={1}
                onPress={() => triggerInputRef.current?.focus()}>
                <Text style={styles.fieldLabel}>Trigger</Text>
                <View style={styles.fieldInputGroup}>
                  <TextInput
                    ref={triggerInputRef}
                    style={styles.fieldInput}
                    value={triggerPrice !== '' ? triggerPrice : defaultTriggerPrice}
                    maxLength={
                      triggerPrice.includes('.')
                        ? triggerPrice.indexOf('.') + 1 + pricePrecision
                        : undefined
                    }
                    onChangeText={(val) => {
                      const sanitized = sanitizeDecimalInput(val, pricePrecision);
                      if (sanitized === triggerPrice && val !== sanitized) {
                        triggerInputRef.current?.setNativeProps?.({ text: sanitized });
                      }
                      setTriggerPrice(sanitized);
                    }}
                    keyboardType="numeric"
                    selectTextOnFocus
                    placeholderTextColor={colors.text3 || '#71747A'}
                  />
                </View>
              </TouchableOpacity>
            )}

            {/* Price Row */}
            <TouchableOpacity
              style={styles.fieldRow}
              activeOpacity={1}
              disabled={!hasLimitPrice}
              onPress={() => limitPriceInputRef.current?.focus()}>
              <Text style={styles.fieldLabel}>Price</Text>
              {
                hasLimitPrice ? (
                  <View style={styles.fieldInputGroup} >
                    <TextInput
                      ref={limitPriceInputRef}
                      style={styles.fieldInput}
                      value={limitPrice}
                      maxLength={
                        limitPrice.includes('.')
                          ? limitPrice.indexOf('.') + 1 + pricePrecision
                          : undefined
                      }
                      onChangeText={(val) => {
                        const sanitized = sanitizeDecimalInput(val, pricePrecision);
                        if (sanitized === limitPrice && val !== sanitized) {
                          limitPriceInputRef.current?.setNativeProps?.({ text: sanitized });
                        }
                        setLimitPrice(sanitized);
                      }}
                      placeholder={price !== '--' ? price : '0.00'}
                      keyboardType={pricePrecision === 0 ? 'number-pad' : 'numeric'}
                      selectTextOnFocus
                      placeholderTextColor={colors.text3 || '#71747A'}
                    />
                    <TouchableOpacity
                      style={styles.bboBtn}
                      activeOpacity={0.7}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                      onPress={() => {
                        if (price && price !== '--') {
                          setLimitPrice(price);
                        }
                      }}>
                      <Text style={styles.bboBtnText}>BBO</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.fieldFixedText}>Market</Text>
                )}
            </TouchableOpacity>

            {/* Size Row */}
            <TouchableOpacity
              style={styles.fieldRow}
              activeOpacity={1}
              onPress={() => orderSizeInputRef.current?.focus()}>
              <Text style={styles.fieldLabel}>Size</Text>
              <View style={styles.fieldInputGroup}>
                <TextInput
                  ref={orderSizeInputRef}
                  style={styles.fieldInput}
                  value={orderSize}
                  maxLength={(() => {
                    const maxDec = sizeUnit === 'BASE' ? quantityPrecision : 2;
                    return orderSize.includes('.')
                      ? orderSize.indexOf('.') + 1 + maxDec
                      : undefined;
                  })()}
                  onChangeText={(val) => {
                    const maxDec = sizeUnit === 'BASE' ? quantityPrecision : 2;
                    const sanitized = sanitizeDecimalInput(val, maxDec);
                    if (
                      sizeUnit === 'BASE' &&
                      activeMaxQty !== undefined &&
                      sanitized !== '' &&
                      Number(sanitized) > activeMaxQty
                    ) {
                      const clamped = String(activeMaxQty);
                      if (clamped === orderSize) {
                        orderSizeInputRef.current?.setNativeProps?.({ text: clamped });
                      }
                      showToast(
                        `Maximum quantity for ${currentSymbol} is ${activeMaxQty} ${baseAsset}`,
                        'error',
                      );
                      setOrderSize(clamped);
                      return;
                    }
                    if (sanitized === orderSize && val !== sanitized) {
                      orderSizeInputRef.current?.setNativeProps?.({ text: sanitized });
                    }
                    setOrderSize(sanitized);
                  }}
                  keyboardType={
                    sizeUnit === 'BASE' && quantityPrecision === 0 ? 'number-pad' : 'numeric'
                  }
                  placeholder="0.00"
                  selectTextOnFocus
                  placeholderTextColor={colors.text3 || '#71747A'}
                />
                <TouchableOpacity
                  style={styles.unitBadge}
                  activeOpacity={0.7}
                  hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
                  onPress={() => setSizeUnitModalVisible(true)}>
                  <Text style={styles.fieldUnit}>
                    {sizeUnit === 'BASE' ? baseAsset : sizeUnit} ⬍
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
            {(activeMinQty !== undefined || activeMaxQty !== undefined) && (
              <View style={styles.qtyLimitsRow}>
                <Text
                  style={[
                    styles.qtyLimitsText,
                    resolvedBaseQty > 0 &&
                    ((activeMinQty !== undefined && resolvedBaseQty < activeMinQty) ||
                      (activeMaxQty !== undefined && resolvedBaseQty > activeMaxQty))
                      ? { color: colors.neg || '#F24E53' }
                      : null,
                  ]}>
                  Min: {activeMinQty ?? '—'} · Max:{' '}
                  {activeMaxQty !== undefined ? activeMaxQty.toLocaleString('en-IN') : '—'}{' '}
                  {baseAsset}
                </Text>
                <Text style={styles.qtyLimitsText}>
                  P:{pricePrecision} · Q:{quantityPrecision}
                </Text>
              </View>
            )}
            {sizeUnit !== 'BASE' && resolvedBaseQty > 0 && (
              <Text style={styles.sizeConversionHint}>
                ≈ {Number(resolvedBaseQty.toFixed(quantityPrecision))} {baseAsset} · $
                {sizeValueUsdt.toFixed(2)} · ₹{sizeValueInr.toFixed(2)}
              </Text>
            )}

            {/* Percentage Pills (10%, 25%, 50%, 75%, Max) */}
            <View style={styles.percentRow}>
              {['10%', '25%', '50%', '75%', 'Max'].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={styles.percentPill}
                  activeOpacity={0.7}
                  onPress={() => {
                    const pct = p === 'Max' ? 1 : parseInt(p, 10) / 100;
                    setOrderSize(Math.max(1, Math.round(1000 * pct)).toString());
                  }}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text style={styles.percentText}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Leverage Row: [-] 20x [+] */}
            <View style={styles.leverageRow}>
              <Text style={styles.fieldLabel}>
                {futuresPositionMode === 'HEDGE'
                  ? `Lev (${preferencePositionSide === 'SHORT' ? 'Short' : 'Long'})`
                  : 'Leverage'}
              </Text>
              <View style={styles.leverageCtrl}>
                <TouchableOpacity
                  style={styles.leverageStepBtn}
                  activeOpacity={0.7}
                  disabled={preferenceSaving}
                  onPress={() => handleStepLeverage(-1)}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Minus size={13} color={colors.text1 || '#F2F3F5'} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const initLong = pairPreference?.longLeverage ?? leverage;
                    const initShort = pairPreference?.shortLeverage ?? leverage;
                    setPendingLongLeverage(initLong);
                    setPendingShortLeverage(initShort);
                    setPendingLeverage(
                      futuresPositionMode === 'HEDGE' && preferencePositionSide === 'SHORT'
                        ? initShort
                        : initLong,
                    );
                    setLeverageModalVisible(true);
                    loadLeverageBrackets(currentSymbol, true);
                  }}
                  style={styles.leverageValTouch}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text style={styles.leverageValText}>{leverage}×</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.leverageStepBtn}
                  activeOpacity={0.7}
                  disabled={preferenceSaving}
                  onPress={() => handleStepLeverage(1)}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Plus size={13} color={colors.text1 || '#F2F3F5'} />
                </TouchableOpacity>
              </View>
            </View>
            {futuresPositionMode === 'HEDGE' && (
              <View style={styles.hedgeLevBar}>
                {(['LONG', 'SHORT'] as FuturesPositionSide[]).map((side) => {
                  const active = preferencePositionSide === side;
                  const sideLev =
                    side === 'SHORT'
                      ? pairPreference?.shortLeverage ?? leverage
                      : pairPreference?.longLeverage ?? leverage;
                  return (
                    <TouchableOpacity
                      key={side}
                      activeOpacity={0.75}
                      onPress={() => {
                        setOrderSide(side === 'SHORT' ? 'Sell' : 'Buy');
                        handleSelectPreferenceSide(side);
                      }}
                      style={[
                        styles.hedgeLevPill,
                        active &&
                        (side === 'LONG'
                          ? styles.hedgeLevPillLongActive
                          : styles.hedgeLevPillShortActive),
                      ]}
                      hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                      <Text
                        style={[
                          styles.hedgeLevText,
                          active &&
                          (side === 'LONG'
                            ? { color: colors.pos || '#00BD84' }
                            : { color: colors.neg || '#F24E53' }),
                        ]}>
                        {side === 'LONG' ? 'Long' : 'Short'} {sideLev}×
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* TP / SL Toggle & Inputs (disabled on Reduce only orders per API) */}
            {!reduceOnly && (
              <>
                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>TP / SL</Text>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                    onPress={() => setTpSlEnabled(!tpSlEnabled)}
                    style={[
                      styles.switchTrack,
                      { backgroundColor: tpSlEnabled ? '#0040E9' : (isDark ? '#33333E' : '#E6E7EA') },
                    ]}>
                    <View
                      style={[
                        styles.switchThumb,
                        { alignSelf: tpSlEnabled ? 'flex-end' : 'flex-start' },
                      ]}
                    />
                  </TouchableOpacity>
                </View>

                {tpSlEnabled && (
                  <View style={styles.tpSlInputsWrapper}>
                    <TouchableOpacity
                      style={styles.tpSlInputBox}
                      activeOpacity={1}
                      onPress={() => tpInputRef.current?.focus()}>
                      <Text style={styles.tpSlFieldLabel}>TP</Text>
                      <TextInput
                        ref={tpInputRef}
                        style={styles.tpSlFieldInput}
                        value={tpPrice}
                        onChangeText={setTpPrice}
                        placeholder="Optional"
                        placeholderTextColor={colors.text3 || '#71747A'}
                        keyboardType="numeric"
                        selectTextOnFocus
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.tpSlInputBox}
                      activeOpacity={1}
                      onPress={() => slInputRef.current?.focus()}>
                      <Text style={styles.tpSlFieldLabel}>SL</Text>
                      <TextInput
                        ref={slInputRef}
                        style={styles.tpSlFieldInput}
                        value={slPrice}
                        onChangeText={setSlPrice}
                        placeholder="Optional"
                        placeholderTextColor={colors.text3 || '#71747A'}
                        keyboardType="numeric"
                        selectTextOnFocus
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}

            {/* Reduce Only Switch */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Reduce only</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => {
                  const next = !reduceOnly;
                  setReduceOnly(next);
                  if (next) {
                    setTpSlEnabled(false);
                    if (apiOrderType === 'STOP_LIMIT' || apiOrderType === 'STOP_MARKET') {
                      setOrderType('Limit');
                    }
                  }
                }}
                style={[
                  styles.switchTrack,
                  { backgroundColor: reduceOnly ? '#0040E9' : (isDark ? '#33333E' : '#E6E7EA') },
                ]}>
                <View
                  style={[
                    styles.switchThumb,
                    { alignSelf: reduceOnly ? 'flex-end' : 'flex-start' },
                  ]}
                />
              </TouchableOpacity>
            </View>

            {/* Cost Summary Info */}
            <View style={styles.orderSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Cost</Text>
                <Text style={styles.summaryValue}>$78.83</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Liq. price</Text>
                <Text style={styles.summaryValue}>79,246.59</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Position mode</Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                  onPress={handleOpenDetailsTools}
                  style={styles.positionModeInlinePill}>
                  <Text style={styles.positionModeInlineText}>
                    {!isLoggedIn
                      ? 'One-Way'
                      : futuresPositionModeLoading
                        ? 'Loading...'
                        : futuresPositionMode === 'HEDGE'
                          ? 'Hedge'
                          : 'One-Way'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Available (INR)</Text>
                <View style={styles.availableValueWrap}>
                  <Text style={styles.summaryValue}>
                    {!isLoggedIn
                      ? '--'
                      : futuresWallets.INR
                        ? formatFuturesWalletAmount(
                          futuresWallets.INR.availableBalance,
                          'INR',
                        )
                        : futuresAccountLoading || futuresWalletLoading
                          ? 'Loading...'
                          : '₹0.00'}
                  </Text>
                  <TouchableOpacity
                    style={styles.availableAddBtn}
                    activeOpacity={0.75}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                    onPress={handleOpenFuturesDepositModal}>
                    <Plus size={11} color="#FFFFFF" strokeWidth={2.8} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* CTA BUTTON: When user is logged in -> Place Order; when NOT -> "Log in to trade" */}
            {isLoggedIn ? (
              <TouchableOpacity
                style={[
                  styles.loginToTradeBtn,
                  {
                    backgroundColor:
                      orderSide === 'Buy'
                        ? colors.pos || '#00BD84'
                        : colors.neg || '#F24E53',
                    opacity: futuresAccountLoading || placingOrder ? 0.75 : 1,
                  },
                ]}
                activeOpacity={0.8}
                disabled={futuresAccountLoading || placingOrder}
                onPress={handleRequestPlaceOrder}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {placingOrder ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.loginToTradeBtnText}>
                      {futuresAccountLoading
                        ? 'Setting up futures...'
                        : orderSide === 'Buy'
                          ? 'Buy / Long'
                          : 'Sell / Short'}
                    </Text>
                    {orderSize ? (
                      <Text style={styles.loginToTradeBtnSub}>
                        {sizeUnit === 'BASE'
                          ? orderSize
                          : resolvedBaseQty > 0
                            ? Number(resolvedBaseQty.toFixed(6))
                            : '0'}{' '}
                        {currentSymbol.replace(/USDT$|INR$/, '')} · {orderType}
                      </Text>
                    ) : null}
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.loginToTradeBtn}
                activeOpacity={0.8}
                onPress={handleOpenAuth}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.loginToTradeBtnText}>Log in to trade</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* RIGHT: ORDER BOOK */}
          <View style={styles.orderBookCol}>
            {/* Headers */}
            <View style={styles.obHeaderRow}>
              <Text style={styles.obColHeader}>Price</Text>
              <Text style={[styles.obColHeader, { textAlign: 'right' }]}>Size</Text>
            </View>

            {/* Asks (Sell Orders - Red) */}
            <View style={styles.obAsksContainer}>
              {displayAsks.map((item, idx) => (
                <TouchableOpacity
                  key={`ask-${idx}`}
                  style={styles.obRow}
                  activeOpacity={0.6}
                  disabled={!item.p || item.p === '--'}
                  hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
                  onPress={() => handleSelectBookPrice(item.p)}>
                  <View
                    style={[
                      styles.obDepthBar,
                      {
                        width: `${item.d}%`,
                        backgroundColor: 'rgba(242,78,83,0.14)',
                      },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="clip"
                    style={[styles.obPriceText, { color: colors.neg || '#F24E53' }]}>
                    {item.p}
                  </Text>
                  <Text numberOfLines={1} ellipsizeMode="clip" style={styles.obSizeText}>
                    {item.s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Spread / Mark Price in Center */}
            <TouchableOpacity
              style={styles.obSpreadBox}
              activeOpacity={0.65}
              disabled={!price || price === '--'}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => handleSelectBookPrice(price)}>
              <Text
                style={[
                  styles.obSpreadPrice,
                  { color: isPositive ? colors.pos || '#00BD84' : colors.neg || '#F24E53' },
                ]}>
                {price}
              </Text>
              <Text style={styles.obSpreadSubText}>Spread {spreadStr}</Text>
            </TouchableOpacity>

            {/* Bids (Buy Orders - Green) */}
            <View style={styles.obBidsContainer}>
              {displayBids.map((item, idx) => (
                <TouchableOpacity
                  key={`bid-${idx}`}
                  style={styles.obRow}
                  activeOpacity={0.6}
                  disabled={!item.p || item.p === '--'}
                  hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
                  onPress={() => handleSelectBookPrice(item.p)}>
                  <View
                    style={[
                      styles.obDepthBar,
                      {
                        width: `${item.d}%`,
                        backgroundColor: 'rgba(0,189,132,0.14)',
                      },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="clip"
                    style={[styles.obPriceText, { color: colors.pos || '#00BD84' }]}>
                    {item.p}
                  </Text>
                  <Text numberOfLines={1} ellipsizeMode="clip" style={styles.obSizeText}>
                    {item.s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Buyer/Seller Ratio Bar */}
            <View style={styles.ratioBarContainer}>
              <View style={[styles.ratioBarGreen, { flex: bidPercent / 100 }]}>
                <Text style={styles.ratioTextGreen}>B {bidPercent}%</Text>
              </View>
              <View style={[styles.ratioBarRed, { flex: askPercent / 100 }]}>
                <Text style={styles.ratioTextRed}>{askPercent}% S</Text>
              </View>
            </View>
          </View>
        </View>

        {/* OPEN ORDERS SECTION (GET /futures/open-orders)
        {isLoggedIn && (
          <View style={styles.openOrdersSection}>
            <View style={styles.openOrdersHeader}>
              <Text style={styles.openOrdersTitle}>
                Open Orders ({openOrders.length})
              </Text>
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                disabled={openOrdersLoading}
                onPress={() => loadOpenOrders(currentSymbol)}>
                <Text style={styles.openOrdersRefresh}>
                  {openOrdersLoading ? 'Refreshing...' : 'Refresh'}
                </Text>
              </TouchableOpacity>
            </View>

            {openOrders.length === 0 ? (
              <View style={styles.openOrdersEmptyCard}>
                <Text style={styles.openOrdersEmptyText}>
                  {openOrdersLoading ? 'Loading open orders...' : `No open orders for ${currentSymbol}`}
                </Text>
              </View>
            ) : (
              openOrders.map((ord, idx) => {
                const isBuy = String(ord.side).toUpperCase() === 'BUY';
                return (
                  <View
                    key={ord.orderId || ord.clientOrderId || `ord-${idx}`}
                    style={styles.openOrderCard}>
                    <View style={styles.openOrderTopRow}>
                      <View style={styles.openOrderBadgeRow}>
                        <Text
                          style={[
                            styles.openOrderSideBadge,
                            {
                              color: isBuy ? colors.pos || '#00BD84' : colors.neg || '#F24E53',
                              backgroundColor: isBuy
                                ? 'rgba(0, 189, 132, 0.14)'
                                : 'rgba(242, 78, 83, 0.14)',
                            },
                          ]}>
                          {ord.side} · {ord.type}
                        </Text>
                        <Text style={styles.openOrderSymbol}>{ord.symbol}</Text>
                      </View>
                      <Text style={styles.openOrderStatus}>{ord.status || 'OPEN'}</Text>
                    </View>
                    <View style={styles.openOrderMetaRow}>
                      <Text style={styles.openOrderMetaText}>
                        Qty: {ord.quantity ?? '--'}
                        {ord.price !== undefined ? ` · Price: ${ord.price}` : ''}
                        {ord.stopPrice !== undefined ? ` · Stop: ${ord.stopPrice}` : ''}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )} */}
      </ScrollView>

      {/* FULLSCREEN CHART MODAL (100% True Fullscreen matching Image 2 mx-chartfull) */}
      <Modal
        visible={isChartFullScreen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsChartFullScreen(false)}>
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: colors.bg0 || '#0D0E10',
          }}
          edges={['top', 'bottom']}>
          {/* Top Timeframe Selector Bar */}
          <View style={styles.timeframeBar}>
            <View style={styles.timeframePills}>
              {TIMEFRAMES.map((tf) => {
                const isSelected = selectedTimeframe === tf;
                return (
                  <TouchableOpacity
                    key={tf}
                    style={[styles.tfPill, isSelected && styles.tfPillActive]}
                    activeOpacity={0.7}
                    onPress={() => setSelectedTimeframe(tf)}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text style={[styles.tfText, isSelected && styles.tfTextActive]}>
                      {tf}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={styles.tfMoreBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <ChevronDown size={15} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <View style={styles.chartActions}>
              <TouchableOpacity
                style={styles.chartActionBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => setIsChartFullScreen(false)}>
                <Minimize size={16} color={colors.accent || '#3E63DD'} strokeWidth={1.8} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Chart Legend */}
          <View style={styles.chartLegend}>
            <Text style={styles.chartLegendText}>
              {displayName} · {selectedTimeframe}  Vol {vol24hStr}
            </Text>
          </View>

          {/* Fullscreen Interactive Candlestick Chart */}
          <View style={{ flex: 1, width: '100%' }}>
            <BinanceChart
              key={`${currentSymbol}-${selectedTimeframe}-${isDark ? 'dark' : 'light'}-fs`}
              navigation={navigation}
              embedMode={true}
              embedTheme={isDark ? 'Dark' : 'Light'}
              embedSymbol={currentSymbol}
              embedDisplaySymbol={displayName}
              interval={selectedTimeframe.toLowerCase()}
              priceDecimal={currentSymbol.endsWith('INR') ? 2 : 3}
              onPriceUpdate={(priceStr: string) => {
                const np = parseFloat(priceStr);
                if (!isNaN(np) && ticker) {
                  setTicker((prev) => (prev ? { ...prev, lastPrice: priceStr } : null));
                }
              }}
            />
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </SafeAreaView>
      </Modal>

      {/* SYMBOL SELECTION MODAL */}
      <Modal
        visible={symbolModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSymbolModalVisible(false)}>
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.symbolModalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Market</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                onPress={() => setSymbolModalVisible(false)}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBar}>
              <Search size={16} color={colors.text3 || '#71747A'} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search coins, pairs..."
                placeholderTextColor={colors.text3 || '#71747A'}
                value={symbolSearch}
                onChangeText={setSymbolSearch}
              />
            </View>

            <View style={styles.symbolMarketTabsRow}>
              {(['ALL', 'INR', 'USDT'] as const).map((tab) => {
                const active = symbolMarketTab === tab;
                const count =
                  tab === 'ALL'
                    ? allSymbols.length
                    : allSymbols.filter((s) => s.quote === tab).length;
                return (
                  <TouchableOpacity
                    key={tab}
                    activeOpacity={0.75}
                    onPress={() => setSymbolMarketTab(tab)}
                    style={[
                      styles.symbolMarketTabBtn,
                      active && styles.symbolMarketTabBtnActive,
                    ]}>
                    <Text
                      style={[
                        styles.symbolMarketTabText,
                        active && styles.symbolMarketTabTextActive,
                      ]}>
                      {tab === 'ALL' ? `All (${count})` : `${tab} (${count})`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView style={{ marginTop: 8 }}>
              {allSymbols
                .filter((s) => {
                  if (symbolMarketTab !== 'ALL' && s.quote !== symbolMarketTab) return false;
                  const q = symbolSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    s.symbol.toLowerCase().includes(q) ||
                    s.base.toLowerCase().includes(q) ||
                    s.name.toLowerCase().includes(q)
                  );
                })
                .map((item) => {
                  const tick = marketTickers[item.symbol];
                  const pr = tick?.lastPrice ? formatSymbolPrice(tick.lastPrice, item.symbol) : '--';
                  const ch = tick?.priceChangePercent ? parseFloat(tick.priceChangePercent) : 0;
                  const isPos = ch >= 0;

                  return (
                    <TouchableOpacity
                      key={item.symbol}
                      style={styles.symbolModalItem}
                      onPress={() => {
                        setCurrentSymbol(item.symbol);
                        setSymbolModalVisible(false);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {renderBadge(item.base)}
                        <View style={{ marginLeft: 10 }}>
                          <Text style={styles.modalSymbolText}>{item.symbol}</Text>
                          <Text style={styles.modalNameText}>{item.name}</Text>
                        </View>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.modalPriceText}>{pr}</Text>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '600',
                            color: isPos ? colors.pos || '#00BD84' : colors.neg || '#F24E53',
                          }}>
                          {isPos ? '+' : ''}
                          {ch.toFixed(2)}%
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </SafeAreaView>
      </Modal>

      {/* ORDER TYPE BOTTOM SHEET MODAL */}
      <Modal
        visible={orderTypeModalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setOrderTypeModalVisible(false)}>
        <View style={styles.bottomSheetOverlay}>
          <TouchableOpacity
            style={styles.bottomSheetBackdrop}
            activeOpacity={1}
            onPress={() => setOrderTypeModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>Order Type</Text>
              <TouchableOpacity
                style={styles.bottomSheetCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                onPress={() => setOrderTypeModalVisible(false)}>
                <X size={20} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.orderTypeList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}>
              {ORDER_TYPES.map((item) => {
                const isSelected = orderType === item.label;
                return (
                  <TouchableOpacity
                    key={item.label}
                    style={[
                      styles.orderTypeOption,
                      isSelected && styles.orderTypeOptionActive,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setOrderType(item.label);
                      if (
                        reduceOnly &&
                        (item.apiType === 'STOP_LIMIT' || item.apiType === 'STOP_MARKET')
                      ) {
                        setReduceOnly(false);
                      }
                      setOrderTypeModalVisible(false);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                    <View style={styles.orderTypeOptionLeft}>
                      <Text
                        style={[
                          styles.orderTypeOptionLabel,
                          isSelected && styles.orderTypeOptionLabelActive,
                        ]}>
                        {item.label}
                      </Text>
                      <Text style={styles.orderTypeOptionHint}>
                        {item.hint}
                      </Text>
                    </View>
                    {isSelected && (
                      <Check size={18} color={colors.accent || '#3E63DD'} strokeWidth={2.4} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* MARGIN MODE BOTTOM SHEET (ISOLATED / CROSS) - matching Order Type modal */}
      <Modal
        visible={marginModeModalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMarginModeModalVisible(false)}>
        <View style={styles.bottomSheetOverlay}>
          <TouchableOpacity
            style={styles.bottomSheetBackdrop}
            activeOpacity={1}
            onPress={() => setMarginModeModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.bottomSheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.bottomSheetTitle}>Margin Mode · {currentSymbol}</Text>
                {(preferenceLoading || preferenceSaving) && (
                  <ActivityIndicator size="small" color={colors.accent || '#3E63DD'} />
                )}
              </View>
              <TouchableOpacity
                style={styles.bottomSheetCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                onPress={() => setMarginModeModalVisible(false)}>
                <X size={20} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.orderTypeList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}>
              {MARGIN_MODE_OPTIONS.map((item) => {
                const isSelected = marginMode === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.orderTypeOption,
                      isSelected && styles.orderTypeOptionActive,
                      preferenceSaving && { opacity: 0.7 },
                    ]}
                    activeOpacity={0.7}
                    disabled={preferenceSaving}
                    onPress={async () => {
                      const ok = await savePairPreference({
                        nextMarginMode: item.value,
                        closeModals: true,
                      });
                      if (!isLoggedIn && !ok) {
                        return;
                      }
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                    <View style={styles.orderTypeOptionLeft}>
                      <Text
                        style={[
                          styles.orderTypeOptionLabel,
                          isSelected && styles.orderTypeOptionLabelActive,
                        ]}>
                        {item.label}
                      </Text>
                      <Text style={styles.orderTypeOptionHint}>{item.hint}</Text>
                    </View>
                    {isSelected && (
                      <Check size={18} color={colors.accent || '#3E63DD'} strokeWidth={2.4} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* LEVERAGE MODAL */}
      <Modal
        visible={leverageModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeverageModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setLeverageModalVisible(false)}
          />
          <View style={styles.leverageModalSheet}>
            <Text style={styles.modalTitle}>Adjust Leverage</Text>
            <Text style={styles.leverageSubMeta}>
              {currentSymbol} · {marginMode === 'ISOLATED' ? 'Isolated' : 'Cross'} ·{' '}
              {futuresPositionMode === 'HEDGE' ? `Hedge (${preferencePositionSide})` : 'One-Way'} ·
              Max {pairMaxLeverage}×
            </Text>
            {matchingLeverageBracket &&
              (matchingLeverageBracket.notionalCap !== undefined ||
                matchingLeverageBracket.maintMarginRatio !== undefined) && (
                <Text style={styles.leverageSubMeta}>
                  {matchingLeverageBracket.notionalCap !== undefined
                    ? `Max notional: ${matchingLeverageBracket.notionalCap.toLocaleString()} ${quoteAsset}`
                    : ''}
                  {matchingLeverageBracket.notionalCap !== undefined &&
                    matchingLeverageBracket.maintMarginRatio !== undefined
                    ? ' · '
                    : ''}
                  {matchingLeverageBracket.maintMarginRatio !== undefined
                    ? `MMR: ${(matchingLeverageBracket.maintMarginRatio * 100).toFixed(2)}%`
                    : ''}
                </Text>
              )}
            {futuresPositionMode === 'HEDGE' && (
              <View style={[styles.hedgeSideRow, { marginTop: 10, marginBottom: 0 }]}>
                {(['LONG', 'SHORT'] as FuturesPositionSide[]).map((side) => {
                  const sideActive = preferencePositionSide === side;
                  const displaySideLev =
                    side === 'SHORT' ? pendingShortLeverage : pendingLongLeverage;
                  return (
                    <TouchableOpacity
                      key={side}
                      activeOpacity={0.75}
                      onPress={() => {
                        setOrderSide(side === 'SHORT' ? 'Sell' : 'Buy');
                        setPreferencePositionSide(side);
                        if (pairPreference) {
                          setMarginMode(
                            side === 'SHORT'
                              ? pairPreference.shortMarginMode ?? pairPreference.marginMode
                              : pairPreference.longMarginMode ?? pairPreference.marginMode,
                          );
                          setLeverage(
                            side === 'SHORT'
                              ? pairPreference.shortLeverage ?? pairPreference.leverage
                              : pairPreference.longLeverage ?? pairPreference.leverage,
                          );
                        }
                        setPendingLeverage(displaySideLev);
                      }}
                      style={[styles.hedgeSidePill, sideActive && styles.hedgeSidePillActive]}
                      hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                      <Text
                        style={[
                          styles.hedgeSidePillText,
                          sideActive && styles.hedgeSidePillTextActive,
                        ]}>
                        {side} · {displaySideLev}×
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <Text style={styles.leverageDisplay}>{pendingLeverage}×</Text>
            <View style={styles.leveragePillsRow}>
              {Array.from(
                new Set([
                  ...[1, 5, 10, 20, 25, 50, 75, 100, 125].filter((l) => l <= pairMaxLeverage),
                  pairMaxLeverage,
                ]),
              )
                .sort((a, b) => a - b)
                .map((l) => (
                  <TouchableOpacity
                    key={l}
                    style={[
                      styles.leveragePill,
                      pendingLeverage === l && styles.leveragePillActive,
                    ]}
                    onPress={() => {
                      setPendingLeverage(l);
                      if (futuresPositionMode === 'HEDGE') {
                        if (preferencePositionSide === 'SHORT') {
                          setPendingShortLeverage(l);
                        } else {
                          setPendingLongLeverage(l);
                        }
                      }
                    }}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text
                      style={[
                        styles.leveragePillText,
                        pendingLeverage === l && { color: isDark ? '#0D0E10' : '#FFFFFF' },
                      ]}>
                      {l}x
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
            <TouchableOpacity
              style={[styles.confirmBtn, preferenceSaving && { opacity: 0.7 }]}
              disabled={preferenceSaving}
              onPress={handleConfirmLeverageModal}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {preferenceSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Confirm</Text>
              )}
            </TouchableOpacity>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      <AuthModal
        visible={authVisible}
        onClose={() => setAuthVisible(false)}
        initialMode={authMode}
      />

      {/* 5. DETAILS & MORE OPTIONS MODAL */}
      <Modal
        visible={detailsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailsModalVisible(false)}>
        <View style={styles.detailsModalBackdrop}>
          <TouchableOpacity
            style={styles.detailsModalOverlay}
            activeOpacity={1}
            onPress={() => setDetailsModalVisible(false)}
          />
          <View
            style={[
              styles.detailsModalSheet,
              {
                paddingBottom: Math.max(insets.bottom, 16) + 12,
                maxHeight: Dimensions.get('window').height * 0.85,
              },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.detailsModalHeader}>
              <Text style={styles.detailsModalTitle}>Contract Details & Tools</Text>
              <TouchableOpacity
                style={styles.detailsModalCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                onPress={() => setDetailsModalVisible(false)}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Position Mode Section (GET & PUT /futures/position-mode) */}
              <View style={styles.positionModeCard}>
                <View style={styles.positionModeHeaderRow}>
                  <View>
                    <Text style={styles.positionModeSectionTitle}>Position Mode</Text>
                    <Text style={styles.positionModeSectionSub}>
                      Close open positions & cancel orders before switching
                    </Text>
                  </View>
                  {futuresPositionModeLoading || futuresPositionModeUpdating ? (
                    <ActivityIndicator size="small" color={colors.accent || '#3E63DD'} />
                  ) : (
                    <View style={styles.positionModeActiveBadge}>
                      <Text style={styles.positionModeActiveBadgeText}>
                        {futuresPositionMode === 'HEDGE' ? 'HEDGE' : 'ONE_WAY'}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.positionModeOptionsRow}>
                  {(
                    [
                      {
                        mode: 'ONE_WAY' as FuturesPositionMode,
                        title: 'One-Way Mode',
                        desc: 'Hold a single net position (Long or Short) per pair',
                      },
                      {
                        mode: 'HEDGE' as FuturesPositionMode,
                        title: 'Hedge Mode',
                        desc: 'Hold Long and Short positions simultaneously',
                      },
                    ]
                  ).map((opt) => {
                    const isActive = futuresPositionMode === opt.mode;
                    return (
                      <TouchableOpacity
                        key={opt.mode}
                        activeOpacity={0.78}
                        disabled={futuresPositionModeUpdating}
                        onPress={() => handleChangePositionMode(opt.mode)}
                        style={[
                          styles.positionModeOptionCard,
                          isActive && styles.positionModeOptionCardActive,
                          futuresPositionModeUpdating && { opacity: 0.7 },
                        ]}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <View style={styles.positionModeOptionTop}>
                          <Text
                            style={[
                              styles.positionModeOptionTitle,
                              isActive && styles.positionModeOptionTitleActive,
                            ]}>
                            {opt.title}
                          </Text>
                          {isActive && (
                            <Check
                              size={15}
                              color={colors.accent || '#3E63DD'}
                              strokeWidth={2.5}
                            />
                          )}
                        </View>
                        <Text style={styles.positionModeOptionDesc}>{opt.desc}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.detailsStatsBox}>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Contract</Text>
                  <Text style={styles.detailsStatValue}>{currentSymbol} Perpetual</Text>
                </View>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Position Mode</Text>
                  <Text style={styles.detailsStatValue}>
                    {futuresPositionMode === 'HEDGE' ? 'Hedge (HEDGE)' : 'One-Way (ONE_WAY)'}
                  </Text>
                </View>
                {futuresPositionMode === 'HEDGE' ? (
                  <>
                    <View style={styles.detailsStatRow}>
                      <Text style={styles.detailsStatLabel}>Long (Margin / Lev)</Text>
                      <Text style={styles.detailsStatValue}>
                        {(pairPreference?.longMarginMode ?? marginMode) === 'ISOLATED'
                          ? 'Isolated'
                          : 'Cross'}{' '}
                        · {pairPreference?.longLeverage ?? leverage}×
                      </Text>
                    </View>
                    <View style={styles.detailsStatRow}>
                      <Text style={styles.detailsStatLabel}>Short (Margin / Lev)</Text>
                      <Text style={styles.detailsStatValue}>
                        {(pairPreference?.shortMarginMode ?? marginMode) === 'ISOLATED'
                          ? 'Isolated'
                          : 'Cross'}{' '}
                        · {pairPreference?.shortLeverage ?? leverage}×
                      </Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.detailsStatRow}>
                    <Text style={styles.detailsStatLabel}>Margin Mode & Leverage</Text>
                    <Text style={styles.detailsStatValue}>
                      {marginMode === 'ISOLATED' ? 'Isolated' : 'Cross'} ·{' '}
                      {pairPreference?.leverage ?? leverage}×
                    </Text>
                  </View>
                )}
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Index Price</Text>
                  <Text style={styles.detailsStatValue}>{price}</Text>
                </View>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>24h Range</Text>
                  <Text style={styles.detailsStatValue}>
                    {low24h} - {high24h}
                  </Text>
                </View>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Funding / Interval</Text>
                  <Text style={styles.detailsStatValue}>{fundingRateStr} / 8h</Text>
                </View>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Maker / Taker Fee</Text>
                  <Text style={styles.detailsStatValue}>0.02% / 0.05%</Text>
                </View>
                <View style={styles.detailsStatRow}>
                  <Text style={styles.detailsStatLabel}>Max Leverage</Text>
                  <Text style={styles.detailsStatValue}>{pairMaxLeverage}×</Text>
                </View>
              </View>

              <View style={styles.detailsActionsList}>
                <TouchableOpacity
                  style={styles.detailsActionItem}
                  activeOpacity={0.7}
                  onPress={() => {
                    loadLeverageBrackets(currentSymbol, true);
                    if (!isLoggedIn) {
                      setDetailsModalVisible(false);
                      handleOpenAuth();
                    } else {
                      fetchFuturesPositionMode().catch(handleFuturesApiError);
                      loadPairPreference(currentSymbol);
                    }
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.detailsActionItemText}>Refresh Trading Preferences</Text>
                  <ChevronRight size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.detailsActionItem}
                  activeOpacity={0.7}
                  onPress={() => setDetailsModalVisible(false)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.detailsActionItemText}>Fee Rates & VIP Tiers</Text>
                  <ChevronRight size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.detailsActionItem}
                  activeOpacity={0.7}
                  onPress={() => setDetailsModalVisible(false)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.detailsActionItemText}>Order & Trade History</Text>
                  <ChevronRight size={16} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* 6. TRANSFER SPOT -> FUTURES MODAL */}
      <Modal
        visible={futuresDepositModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFuturesDepositModalVisible(false)}>
        <KeyboardAvoidingView
          style={styles.bottomSheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <TouchableOpacity
            style={styles.bottomSheetBackdrop}
            activeOpacity={1}
            onPress={() => setFuturesDepositModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(22, insets.bottom + 12) },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.bottomSheetHeader}>
              <View>
                <Text style={styles.bottomSheetTitle}>Transfer to Futures</Text>
                <Text style={styles.futuresDepositSubTitle}>Spot Wallet → Futures Wallet</Text>
              </View>
              <TouchableOpacity
                onPress={() => setFuturesDepositModalVisible(false)}
                style={styles.bottomSheetCloseBtn}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            {/* Current Futures Wallet Balance Banner */}
            <View style={styles.futuresDepositRouteCard}>
              <View style={styles.futuresDepositRouteCol}>
                <Text style={styles.futuresDepositRouteCaption}>From</Text>
                <Text style={styles.futuresDepositRouteName}>Spot Wallet</Text>
              </View>
              <ChevronRight size={16} color={colors.accent || '#3E63DD'} />
              <View style={[styles.futuresDepositRouteCol, { alignItems: 'flex-end' }]}>
                <Text style={styles.futuresDepositRouteCaption}>To · Futures Available</Text>
                <Text style={styles.futuresDepositRouteName}>
                  {futuresWallets.INR
                    ? formatFuturesWalletAmount(futuresWallets.INR.availableBalance, 'INR')
                    : '₹0.00'}
                </Text>
              </View>
            </View>

            {/* Margin Asset Selector */}
            <Text style={styles.futuresDepositFieldLabel}>Margin Asset</Text>
            <View style={styles.hedgeSideRow}>
              {(['INR', 'USDT'] as const).map((assetOpt) => {
                const isActive = futuresDepositAsset === assetOpt;
                return (
                  <TouchableOpacity
                    key={assetOpt}
                    activeOpacity={0.75}
                    onPress={() => {
                      setFuturesDepositAsset(assetOpt);
                      futuresDepositIdempotencyRef.current = null;
                    }}
                    style={[styles.hedgeSidePill, isActive && styles.hedgeSidePillActive]}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text
                      style={[
                        styles.hedgeSidePillText,
                        isActive && styles.hedgeSidePillTextActive,
                      ]}>
                      {assetOpt === 'INR' ? '₹ INR' : '$ USDT'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Amount Input */}
            <Text style={styles.futuresDepositFieldLabel}>Transfer Amount</Text>
            <View
              style={[
                styles.futuresDepositInputWrap,
                futuresDepositFocused && styles.futuresDepositInputWrapFocused,
              ]}>
              <Text style={styles.futuresDepositCurrencySign}>
                {futuresDepositAsset === 'INR' ? '₹' : '$'}
              </Text>
              <TextInput
                style={styles.futuresDepositInput}
                value={futuresDepositAmount}
                onChangeText={(txt) => {
                  const cleaned = txt.replace(/[^0-9.]/g, '');
                  const dotIdx = cleaned.indexOf('.');
                  const sanitized =
                    dotIdx === -1
                      ? cleaned
                      : `${cleaned.slice(0, dotIdx)}.${cleaned
                        .slice(dotIdx + 1)
                        .replace(/\./g, '')
                        .slice(0, 2)}`;
                  setFuturesDepositAmount(sanitized);
                }}
                onFocus={() => setFuturesDepositFocused(true)}
                onBlur={() => setFuturesDepositFocused(false)}
                placeholder="0.00"
                placeholderTextColor={colors.text3 || '#71747A'}
                keyboardType="decimal-pad"
                returnKeyType="done"
              />
            </View>

            {/* Quick Amount Presets */}
            <View style={styles.futuresDepositPresetsRow}>
              {(futuresDepositAsset === 'INR' ? ['10', '100', '500', '1000', '5000'] : ['10', '50', '100', '500']).map(
                (preset) => {
                  const active = futuresDepositAmount === preset;
                  const sign = futuresDepositAsset === 'INR' ? '₹' : '$';
                  return (
                    <TouchableOpacity
                      key={preset}
                      activeOpacity={0.75}
                      onPress={() => setFuturesDepositAmount(preset)}
                      style={[styles.leveragePill, active && styles.leveragePillActive]}
                      hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                      <Text
                        style={[
                          styles.leveragePillText,
                          active && { color: isDark ? '#0D0E10' : '#FFFFFF' },
                        ]}>
                        {sign}
                        {Number(preset).toLocaleString('en-IN')}
                      </Text>
                    </TouchableOpacity>
                  );
                },
              )}
            </View>

            <TouchableOpacity
              style={[styles.confirmBtn, futuresDepositLoading && { opacity: 0.7 }]}
              activeOpacity={0.85}
              disabled={futuresDepositLoading}
              onPress={handleFuturesDepositSubmit}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {futuresDepositLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>
                  Transfer {futuresDepositAsset === 'INR' ? '₹' : '$'}
                  {futuresDepositAmount || '0'} to Futures
                </Text>
              )}
            </TouchableOpacity>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================ */}
      {/* ORDER SIZE UNIT MODAL (Qty / INR / USDT)                     */}
      {/* ============================================================ */}
      <Modal
        transparent
        visible={sizeUnitModalVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSizeUnitModalVisible(false)}>
        <View style={styles.bottomSheetOverlay}>
          <TouchableOpacity
            style={styles.bottomSheetBackdrop}
            activeOpacity={1}
            onPress={() => setSizeUnitModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.sizeUnitModalHeader}>
              <Text style={styles.modalTitle}>Order Size Unit</Text>
              <TouchableOpacity
                onPress={() => setSizeUnitModalVisible(false)}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sizeUnitSummaryCard}>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Quantity ({baseAsset})</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  {resolvedBaseQty > 0 ? Number(resolvedBaseQty.toFixed(6)) : '0'} {baseAsset}
                </Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Est. Value (USDT)</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  ${sizeValueUsdt.toFixed(2)} USDT
                </Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Est. Value (INR)</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  ₹{sizeValueInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR
                </Text>
              </View>
            </View>

            {(['BASE', futuresDepositAsset === 'USDT' ? 'USDT' : 'INR'] as const).map((unitOpt) => {
              const isSelected = sizeUnit === unitOpt;
              const title =
                unitOpt === 'BASE'
                  ? `${baseAsset} (Quantity)`
                  : unitOpt === 'INR'
                    ? 'INR (₹ Value)'
                    : 'USDT ($ Value)';
              const sub =
                unitOpt === 'BASE'
                  ? `${resolvedBaseQty > 0 ? Number(resolvedBaseQty.toFixed(6)) : '0'} ${baseAsset}`
                  : unitOpt === 'INR'
                    ? `₹${sizeValueInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (≈ $${sizeValueUsdt.toFixed(2)})`
                    : `$${sizeValueUsdt.toFixed(2)} USDT (≈ ₹${sizeValueInr.toFixed(2)})`;
              return (
                <TouchableOpacity
                  key={unitOpt}
                  activeOpacity={0.75}
                  style={[styles.sizeUnitOption, isSelected && styles.sizeUnitOptionActive]}
                  onPress={() => handleSelectSizeUnit(unitOpt)}>
                  <View>
                    <Text
                      style={[
                        styles.sizeUnitOptionTitle,
                        isSelected && { color: colors.accent || '#3E63DD' },
                      ]}>
                      {title}
                    </Text>
                    <Text style={styles.sizeUnitOptionSub}>{sub}</Text>
                  </View>
                  {isSelected && <Check size={18} color={colors.accent || '#3E63DD'} />}
                </TouchableOpacity>
              );
            })}
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* ORDER CONFIRMATION MODAL                                     */}
      {/* ============================================================ */}
      <Modal
        transparent
        visible={orderConfirmModalVisible}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          if (!placingOrder) setOrderConfirmModalVisible(false);
        }}>
        <View style={styles.bottomSheetOverlay}>
          <TouchableOpacity
            style={styles.bottomSheetBackdrop}
            activeOpacity={1}
            onPress={() => !placingOrder && setOrderConfirmModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.sizeUnitModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.modalTitle}>Confirm Order</Text>
                <View
                  style={[
                    styles.orderConfirmSidePill,
                    {
                      backgroundColor:
                        orderSide === 'Buy'
                          ? 'rgba(0, 189, 132, 0.16)'
                          : 'rgba(242, 78, 83, 0.16)',
                    },
                  ]}>
                  <Text
                    style={[
                      styles.orderConfirmSideText,
                      {
                        color:
                          orderSide === 'Buy'
                            ? colors.pos || '#00BD84'
                            : colors.neg || '#F24E53',
                      },
                    ]}>
                    {orderSide === 'Buy' ? 'BUY / LONG' : 'SELL / SHORT'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => !placingOrder && setOrderConfirmModalVisible(false)}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sizeUnitSummaryCard}>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Contract</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  {currentSymbol} · {marginMode === 'ISOLATED' ? 'Isolated' : 'Cross'} {leverage}x
                </Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Order Type</Text>
                <Text style={styles.sizeUnitSummaryVal}>{orderType}</Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Order Price</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  {hasLimitPrice ? `${limitPrice} USDT` : 'Market Price'}
                </Text>
              </View>
              {hasTrigger && (
                <View style={styles.sizeUnitSummaryRow}>
                  <Text style={styles.sizeUnitSummaryLabel}>Trigger Price</Text>
                  <Text style={styles.sizeUnitSummaryVal}>
                    {triggerPrice || defaultTriggerPrice} USDT
                  </Text>
                </View>
              )}
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Quantity</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  {resolvedBaseQty > 0 ? Number(resolvedBaseQty.toFixed(6)) : orderSize}{' '}
                  {baseAsset}
                </Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Order Value</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  ${sizeValueUsdt.toFixed(2)} (₹{sizeValueInr.toFixed(2)})
                </Text>
              </View>
              <View style={styles.sizeUnitSummaryRow}>
                <Text style={styles.sizeUnitSummaryLabel}>Est. Margin</Text>
                <Text style={styles.sizeUnitSummaryVal}>
                  ${leverage > 0 ? (sizeValueUsdt / leverage).toFixed(2) : '0.00'} (₹
                  {leverage > 0 ? (sizeValueInr / leverage).toFixed(2) : '0.00'})
                </Text>
              </View>
              {tpSlEnabled && !reduceOnly && (tpPrice.trim() || slPrice.trim()) ? (
                <View style={styles.sizeUnitSummaryRow}>
                  <Text style={styles.sizeUnitSummaryLabel}>TP / SL</Text>
                  <Text style={styles.sizeUnitSummaryVal}>
                    {tpPrice.trim() || '—'} / {slPrice.trim() || '—'}
                  </Text>
                </View>
              ) : null}
              {reduceOnly && (
                <View style={styles.sizeUnitSummaryRow}>
                  <Text style={styles.sizeUnitSummaryLabel}>Reduce Only</Text>
                  <Text style={styles.sizeUnitSummaryVal}>Yes</Text>
                </View>
              )}
            </View>

            <View style={styles.orderConfirmBtnRow}>
              <TouchableOpacity
                style={styles.orderConfirmCancelBtn}
                activeOpacity={0.8}
                disabled={placingOrder}
                onPress={() => setOrderConfirmModalVisible(false)}>
                <Text style={styles.orderConfirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.orderConfirmSubmitBtn,
                  {
                    backgroundColor:
                      orderSide === 'Buy'
                        ? colors.pos || '#00BD84'
                        : colors.neg || '#F24E53',
                    opacity: placingOrder ? 0.7 : 1,
                  },
                ]}
                activeOpacity={0.8}
                disabled={placingOrder}
                onPress={handleConfirmPlaceOrder}>
                {placingOrder ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.orderConfirmSubmitText}>
                    Confirm {orderSide === 'Buy' ? 'Buy / Long' : 'Sell / Short'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      <AuthToast message={toastMessage} variant={toastVariant} />
    </SafeAreaView >
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    scrollContent: {
      paddingBottom: 24,
    },

    // 1. Header
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
    },
    symbolSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    coinBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },
    coinBadgeText: {
      fontSize: 12,
      fontWeight: '800',
    },
    symbolTextCol: {
      justifyContent: 'center',
    },
    symbolLine: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    symbolName: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 15,
      fontWeight: '800',
    },
    symbolSubText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 1,
    },
    headerPriceCol: {
      alignItems: 'flex-end',
      marginRight: 12,
    },
    headerPriceText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 16,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    headerChangeText: {
      fontSize: 12,
      fontWeight: '700',
      marginTop: 1,
      fontVariant: ['tabular-nums'],
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    iconBtn: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // 2. Stats Bar
    statsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
    },
    statCol: {
      flex: 1,
    },
    statLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '500',
    },
    statVal: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 11,
      fontWeight: '700',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },

    // 3. Timeframe Bar
    timeframeBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
    },
    timeframePills: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tfPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    tfPillActive: {
      backgroundColor: isDark ? '#F2F3F5' : '#16171B',
    },
    tfText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
    },
    tfTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '700',
    },
    tfMoreBtn: {
      minWidth: 32,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    chartActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    chartActionBtn: {
      width: 32,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // 4. Chart Wrapper
    chartWrapper: {
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? '#000000' : '#FFFFFF',
    },
    chartLegend: {
      paddingHorizontal: 16,
      paddingTop: 6,
    },
    chartLegendText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '500',
    },

    // 5. Workspace (Form Left + Order Book Right)
    workspaceRow: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingTop: 12,
      gap: 10,
    },
    orderFormCol: {
      flex: 1.05,
    },
    orderBookCol: {
      flex: 0.95,
    },

    // Side Buttons (Buy / Sell)
    sideButtonsRow: {
      flexDirection: 'row',
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#F3F4F6',
      borderRadius: 8,
      padding: 3,
      marginBottom: 8,
      gap: 4,
      borderWidth: isDark ? 0 : 1,
      borderColor: isDark ? 'transparent' : 'rgba(22, 23, 27, 0.06)',
    },
    sideBtn: {
      flex: 1,
      height: 34,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sideBtnInactive: {
      backgroundColor: 'transparent',
    },
    sideBtnText: {
      fontSize: 13,
      fontWeight: '700',
    },
    sideBtnTextActive: {
      color: '#FFFFFF',
    },
    sideBtnTextInactive: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#71747A',
    },

    // Dropdown Input
    dropdownInput: {
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(11, 11, 18, 0.12)',
      borderRadius: 8,
      height: 38,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    dropdownInputText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 13,
      fontWeight: '600',
    },

    // Field Row (Price / Size)
    fieldRow: {
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#F0F1F3',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'transparent',
      borderRadius: 8,
      minHeight: 44,
      paddingHorizontal: 12,
      paddingVertical: 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    fieldLabel: {
      color: isDark ? '#71747A' : '#6B6B74',
      fontSize: 12,
    },
    fieldFixedText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 13,
      fontWeight: '600',
    },
    fieldInputGroup: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      marginLeft: 8,
    },
    fieldInput: {
      flex: 1,
      minWidth: 50,
      minHeight: 38,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    unitBadge: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
      marginLeft: 6,
      borderWidth: isDark ? 0 : 1,
      borderColor: isDark ? 'transparent' : 'rgba(11, 11, 18, 0.08)',
    },
    fieldUnit: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#6B6B74',
      fontSize: 11,
      fontWeight: '700',
    },
    bboBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      marginLeft: 6,
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(11, 11, 18, 0.10)',
    },
    bboBtnText: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#6B6B74',
      fontSize: 10,
      fontWeight: '700',
    },

    // Percentage Row
    percentRow: {
      flexDirection: 'row',
      gap: 4,
      marginBottom: 8,
    },
    percentPill: {
      flex: 1,
      backgroundColor: isDark ? 'transparent' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(11, 11, 18, 0.10)',
      borderRadius: 6,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    percentText: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#6B6B74',
      fontSize: 11,
      fontWeight: '600',
    },

    // Leverage Row
    leverageRow: {
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#F0F1F3',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'transparent',
      borderRadius: 8,
      height: 38,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    leverageCtrl: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    leverageStepBtn: {
      width: 26,
      height: 26,
      borderRadius: 6,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: isDark ? 0 : 1,
      borderColor: isDark ? 'transparent' : 'rgba(11, 11, 18, 0.08)',
    },
    leverageValTouch: {
      minWidth: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    leverageValText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 13,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },

    // Toggle Rows (TP/SL, Reduce only)
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 5,
      marginBottom: 4,
    },
    toggleLabel: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#6B6B74'),
      fontSize: 12,
      fontWeight: '500',
    },
    switchTrack: {
      width: 38,
      height: 22,
      borderRadius: 11,
      justifyContent: 'center',
      paddingHorizontal: 2,
    },
    switchThumb: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 1.5,
      elevation: 2,
    },

    // TP/SL Inputs
    tpSlInputsWrapper: {
      gap: 8,
      marginBottom: 10,
    },
    tpSlInputBox: {
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#F0F1F3',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'transparent',
      borderRadius: 8,
      minHeight: 42,
      paddingHorizontal: 12,
      paddingVertical: 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    tpSlFieldLabel: {
      color: isDark ? '#71747A' : '#6B6B74',
      fontSize: 12,
      fontWeight: '500',
    },
    tpSlFieldInput: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      paddingVertical: 6,
      minHeight: 36,
      flex: 1,
    },
    tpRiskCol: {
      gap: 2,
      marginTop: 2,
    },
    slRiskText: {
      color: colors.neg || '#F24E53',
      fontSize: 11,
      fontWeight: '500',
    },
    tpRiskText: {
      color: colors.pos || '#00BD84',
      fontSize: 11,
      fontWeight: '500',
    },

    // Order Summary
    orderSummary: {
      gap: 4,
      marginTop: 8,
      marginBottom: 12,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    availableLabelWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    marginAssetPills: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#1D1E23' : '#EFEFF2',
      borderRadius: 4,
      padding: 1,
      gap: 2,
    },
    marginAssetPill: {
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 3,
    },
    marginAssetPillActive: {
      backgroundColor: colors.accent || '#3E63DD',
    },
    marginAssetPillText: {
      fontSize: 9,
      fontWeight: '600',
      color: colors.text3 || '#71747A',
    },
    marginAssetPillTextActive: {
      color: '#FFFFFF',
    },
    summaryLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
    },
    summaryValue: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 11,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },

    // Login to Trade CTA
    loginToTradeBtn: {
      backgroundColor: colors.accent || '#3E63DD',
      height: 44,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    loginToTradeBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    loginToTradeBtnSub: {
      color: 'rgba(255,255,255,0.8)',
      fontSize: 10,
      fontWeight: '500',
      marginTop: 1,
    },

    // ORDER BOOK STYLES (RIGHT)
    obHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
      paddingHorizontal: 4,
    },
    obColHeader: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '600',
    },
    obAsksContainer: {
      gap: 2,
    },
    obBidsContainer: {
      gap: 2,
    },
    obRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 20,
      position: 'relative',
      paddingHorizontal: 4,
      overflow: 'hidden',
    },
    obDepthBar: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      borderRadius: 2,
    },
    obPriceText: {
      fontSize: 11,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      flexShrink: 0,
    },
    obSizeText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 11,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      flexShrink: 0,
    },
    obSpreadBox: {
      paddingVertical: 6,
      paddingHorizontal: 4,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    obSpreadPrice: {
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    obSpreadSubText: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      marginTop: 1,
    },
    ratioBarContainer: {
      flexDirection: 'row',
      height: 18,
      borderRadius: 4,
      overflow: 'hidden',
      marginTop: 8,
    },
    ratioBarGreen: {
      flex: 0.47,
      backgroundColor: isDark ? 'rgba(0,189,132,0.25)' : 'rgba(0,189,132,0.18)',
      justifyContent: 'center',
      paddingLeft: 4,
    },
    ratioTextGreen: {
      color: colors.pos || '#00BD84',
      fontSize: 9,
      fontWeight: '700',
    },
    ratioBarRed: {
      flex: 0.53,
      backgroundColor: isDark ? 'rgba(242,78,83,0.25)' : 'rgba(242,78,83,0.18)',
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingRight: 4,
    },
    ratioTextRed: {
      color: colors.neg || '#F24E53',
      fontSize: 9,
      fontWeight: '700',
    },

    // MODALS
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.65)',
    },
    symbolModalSheet: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },
    modalTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 10,
      height: 40,
      paddingHorizontal: 12,
      marginTop: 10,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
    },
    symbolModalItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
    },
    modalSymbolText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    modalNameText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
    },
    modalPriceText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },

    // Bottom Sheet (Order Type)
    bottomSheetOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0,0,0,0.65)',
    },
    bottomSheetBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    bottomSheetContainer: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      borderTopWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      paddingTop: 8,
      paddingHorizontal: 16,
      maxHeight: Dimensions.get('window').height * 0.75,
    },
    bottomSheetHandle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : 'rgba(22, 23, 27, 0.20)',
      alignSelf: 'center',
      marginBottom: 10,
    },
    bottomSheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      marginBottom: 6,
    },
    bottomSheetTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
    },
    bottomSheetCloseBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -8,
    },
    modalCloseBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -8,
    },
    orderTypeList: {
      maxHeight: 440,
    },
    orderTypeOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
      marginVertical: 2,
    },
    orderTypeOptionActive: {
      backgroundColor: 'rgba(62, 99, 221, 0.12)',
    },
    orderTypeOptionLeft: {
      flex: 1,
      marginRight: 10,
    },
    orderTypeOptionLabel: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 2,
    },
    orderTypeOptionLabelActive: {
      color: colors.accent || '#3E63DD',
      fontWeight: '700',
    },
    orderTypeOptionHint: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      lineHeight: 15,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.65)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    pickerModalBox: {
      width: '80%',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 12,
      paddingVertical: 8,
    },
    pickerOption: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    pickerOptionText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '500',
    },
    leverageModalSheet: {
      width: '90%',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 16,
      padding: 20,
      alignItems: 'center',
    },
    leverageDisplay: {
      color: colors.accent || '#3E63DD',
      fontSize: 32,
      fontWeight: '800',
      marginVertical: 16,
    },
    leveragePillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
      marginBottom: 20,
    },
    leveragePill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.12)',
    },
    leveragePillActive: {
      backgroundColor: isDark ? (colors.activeFill || '#F2F3F5') : '#16171B',
    },
    leveragePillText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
    },
    confirmBtn: {
      width: '100%',
      backgroundColor: colors.accent || '#3E63DD',
      height: 42,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    confirmBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    detailsModalBackdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
    },
    detailsModalOverlay: {
      flex: 1,
    },
    detailsModalSheet: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      borderTopColor: isDark ? (colors.borderSubtle || 'rgba(255, 255, 255, 0.12)') : 'rgba(22, 23, 27, 0.08)',
      paddingHorizontal: 20,
      paddingTop: 12,
    },
    detailsModalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    detailsModalTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
    },
    detailsModalCloseBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -8,
    },
    detailsStatsBox: {
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F3F4F6',
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255, 255, 255, 0.08)') : 'rgba(22, 23, 27, 0.06)',
      marginBottom: 16,
      gap: 10,
    },
    detailsStatRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    detailsStatLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12.5,
      fontWeight: '500',
    },
    detailsStatValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },
    detailsActionsList: {
      gap: 2,
    },
    detailsActionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? (colors.borderSubtle || 'rgba(255, 255, 255, 0.06)') : 'rgba(22, 23, 27, 0.06)',
    },
    detailsActionItemText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
    },
    positionModeInlinePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.16)' : 'rgba(62, 99, 221, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(62, 99, 221, 0.35)',
    },
    positionModeInlineText: {
      color: colors.accent || '#3E63DD',
      fontSize: 11,
      fontWeight: '700',
    },
    positionModeCard: {
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F3F4F6',
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255, 255, 255, 0.08)') : 'rgba(22, 23, 27, 0.06)',
      marginBottom: 14,
    },
    positionModeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
      gap: 10,
    },
    positionModeSectionTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    positionModeSectionSub: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
    },
    positionModeActiveBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(62, 99, 221, 0.16)',
    },
    positionModeActiveBadgeText: {
      color: colors.accent || '#3E63DD',
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    positionModeOptionsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    positionModeOptionCard: {
      flex: 1,
      borderRadius: 10,
      padding: 11,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255, 255, 255, 0.1)') : 'rgba(22, 23, 27, 0.12)',
    },
    positionModeOptionCardActive: {
      borderColor: colors.accent || '#3E63DD',
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.14)' : 'rgba(62, 99, 221, 0.08)',
    },
    positionModeOptionTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    positionModeOptionTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
    },
    positionModeOptionTitleActive: {
      color: colors.accent || '#3E63DD',
    },
    positionModeOptionDesc: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      lineHeight: 15,
    },
    marginOrderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    },
    marginDropdownBtn: {
      flex: 0.92,
      marginBottom: 0,
      paddingHorizontal: 10,
    },
    orderTypeDropdownBtn: {
      flex: 1.08,
      marginBottom: 0,
      paddingHorizontal: 10,
    },
    hedgeSideRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 6,
      marginBottom: 8,
    },
    hedgeSidePill: {
      flex: 1,
      height: 32,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.10)',
    },
    hedgeSidePillActive: {
      borderColor: colors.accent || '#3E63DD',
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.16)' : 'rgba(62, 99, 221, 0.10)',
    },
    hedgeSidePillText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
      fontWeight: '600',
    },
    hedgeSidePillTextActive: {
      color: colors.accent || '#3E63DD',
      fontWeight: '700',
    },
    leverageSubMeta: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
      marginTop: 4,
    },
    availableValueWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    availableAddBtn: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.accent || '#3E63DD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    futuresDepositSubTitle: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
      fontWeight: '500',
      marginTop: 2,
    },
    futuresDepositRouteCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 11,
      marginTop: 8,
      marginBottom: 14,
    },
    futuresDepositRouteCol: {
      flex: 1,
    },
    futuresDepositRouteCaption: {
      color: colors.text3 || '#71747A',
      fontSize: 10.5,
      fontWeight: '600',
    },
    futuresDepositRouteName: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    futuresDepositFieldLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginTop: 4,
      marginBottom: 4,
    },
    futuresDepositInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 46,
      borderRadius: 10,
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.12)',
      paddingHorizontal: 14,
      marginBottom: 12,
    },
    futuresDepositInputWrapFocused: {
      borderColor: colors.accent || '#3E63DD',
    },
    futuresDepositCurrencySign: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      marginRight: 6,
    },
    futuresDepositInput: {
      flex: 1,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 16,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      paddingVertical: 0,
    },
    futuresDepositPresetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 18,
    },
    hedgeLevBar: {
      flexDirection: 'row',
      gap: 6,
      marginTop: -2,
      marginBottom: 8,
    },
    hedgeLevPill: {
      flex: 1,
      height: 24,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
    },
    hedgeLevPillLongActive: {
      borderColor: colors.pos || '#00BD84',
      backgroundColor: 'rgba(0, 189, 132, 0.12)',
    },
    hedgeLevPillShortActive: {
      borderColor: colors.neg || '#F24E53',
      backgroundColor: 'rgba(242, 78, 83, 0.12)',
    },
    hedgeLevText: {
      color: colors.text3 || '#71747A',
      fontSize: 10.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    openOrdersSection: {
      paddingHorizontal: 14,
      marginTop: 14,
      marginBottom: 8,
    },
    openOrdersHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    openOrdersTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '700',
    },
    openOrdersRefresh: {
      color: colors.accent || '#3E63DD',
      fontSize: 12,
      fontWeight: '600',
    },
    openOrdersEmptyCard: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F8F9FB',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
    },
    openOrdersEmptyText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    openOrderCard: {
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 8,
    },
    openOrderTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    openOrderBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    openOrderSideBadge: {
      fontSize: 10.5,
      fontWeight: '700',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      overflow: 'hidden',
    },
    openOrderSymbol: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 12.5,
      fontWeight: '700',
    },
    openOrderStatus: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '600',
    },
    openOrderMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    openOrderMetaText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 11.5,
      fontVariant: ['tabular-nums'],
    },
    sizeConversionHint: {
      color: colors.text3 || '#71747A',
      fontSize: 10.5,
      textAlign: 'right',
      marginTop: -4,
      marginBottom: 6,
      fontVariant: ['tabular-nums'],
    },
    sizeUnitModalSheet: {
      width: '90%',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 16,
      padding: 18,
      alignItems: 'stretch',
    },
    sizeUnitModalHeader: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    sizeUnitSummaryCard: {
      width: '100%',
      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F4F5F7',
      borderRadius: 10,
      padding: 12,
      marginBottom: 12,
      gap: 8,
    },
    sizeUnitSummaryRow: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
    },
    sizeUnitSummaryLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    sizeUnitSummaryVal: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 12.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    sizeUnitOption: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
      marginBottom: 8,
    },
    sizeUnitOptionActive: {
      borderColor: colors.accent || '#3E63DD',
      backgroundColor: 'rgba(62, 99, 221, 0.10)',
    },
    sizeUnitOptionTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    sizeUnitOptionSub: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    orderConfirmSidePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    orderConfirmSideText: {
      fontSize: 11,
      fontWeight: '800',
    },
    orderConfirmBtnRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    orderConfirmCancelBtn: {
      flex: 1,
      height: 46,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(22, 23, 27, 0.12)',
    },
    orderConfirmCancelText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    orderConfirmSubmitBtn: {
      flex: 1.5,
      height: 46,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    orderConfirmSubmitText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
    qtyLimitsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: -4,
      marginBottom: 6,
      paddingHorizontal: 2,
    },
    qtyLimitsText: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    symbolMarketTabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    symbolMarketTabBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    symbolMarketTabBtnActive: {
      backgroundColor: colors.accent || '#3E63DD',
      borderColor: colors.accent || '#3E63DD',
    },
    symbolMarketTabText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
      fontWeight: '600',
    },
    symbolMarketTabTextActive: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
  });
