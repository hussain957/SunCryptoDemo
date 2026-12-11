import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  StatusBar,
  TextInput,
  RefreshControl,
  Switch,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useMarket } from '../context/MarketContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  fetchFunding,
  fetchTickersBatch,
  MultiTickerWebSocket,
} from '../services/apiService';
import {
  addFuturesPositionMargin,
  AUTH_STORAGE_KEYS,
  cancelAllFuturesOpenOrders,
  cancelFuturesOrderByClientId,
  closeAllFuturesPositions,
  editFuturesOrderByClientId,
  formatFuturesWalletAmount,
  FuturesLeverageBracket,
  FuturesMarginAsset,
  FuturesMarginMode,
  FuturesOpenOrderItem,
  FuturesOpenPositionItem,
  FuturesPositionSide,
  generateUuidV4,
  getFuturesLeverageBrackets,
  getFuturesOpenOrders,
  GetFuturesOpenOrdersParams,
  getFuturesOpenPositions,
  GetFuturesOpenPositionsParams,
  getFuturesPositionById,
  lookupFuturesOrders,
  placeFuturesOrder,
  placeFuturesPositionTpSl,
  reduceFuturesPositionMargin,
  setFuturesPositionAutoTopUp,
} from '../services/authApiService';
import { Eye, EyeOff, MoreVertical, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Line } from 'react-native-svg';

interface PositionItem {
  id: string;
  positionId?: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  contractType?: string;
  side: 'LONG' | 'SHORT';
  positionSide?: FuturesPositionSide;
  size: string;
  notionalDisplay: string;
  rawQuantity: number;
  entry: string;
  rawEntryPrice?: number;
  mark: string;
  rawMarkPrice?: number;
  liqPrice: string;
  marginDisplay: string;
  realizedPnlDisplay?: string;
  realizedPnlPositive?: boolean;
  mmRiskPercent: number;
  mmRiskDisplay: string;
  mmRiskColor: string;
  positionSideDisplay: string;
  tp: string;
  sl: string;
  pnl: string;
  roeDisplay?: string;
  rawUnrealizedPnl: number;
  hasLivePnl: boolean;
  isPositive: boolean;
  riskPercent: number;
  riskColor: string;
  marginAsset: FuturesMarginAsset;
  leverage?: number;
  marginMode?: FuturesMarginMode;
  autoTopUp?: boolean;
  raw?: FuturesOpenPositionItem;
}

function resolveMaintMarginBracket(
  brackets: FuturesLeverageBracket[] | undefined,
  notional: number,
): { mmr: number; cum: number } {
  if (!brackets || brackets.length === 0) {
    return { mmr: 0.005, cum: 0 };
  }
  const matched =
    brackets.find((b) => {
      const floor = b.notionalFloor ?? 0;
      const cap = b.notionalCap;
      return notional >= floor && (cap === undefined || notional <= cap);
    }) || brackets[0];

  const rawMmr = matched?.maintMarginRatio;
  const mmr =
    rawMmr !== undefined && Number.isFinite(rawMmr) && rawMmr > 0
      ? rawMmr > 1
        ? rawMmr / 100
        : rawMmr
      : 0.005;
  const cum =
    matched?.cum !== undefined && Number.isFinite(matched.cum) ? matched.cum : 0;
  return { mmr, cum };
}

function mapApiPositionToItem(
  pos: FuturesOpenPositionItem,
  idx: number,
  liveMarkPrice?: number,
  brackets?: FuturesLeverageBracket[],
): PositionItem {
  const baseAsset =
    pos.baseAsset || pos.symbol.replace(/(USDT|INR|USD|BUSD|USDC)$/i, '') || pos.symbol;
  const quoteAsset = pos.quoteAsset || (pos.symbol.endsWith('INR') ? 'INR' : 'USDT');
  const markPrice =
    liveMarkPrice !== undefined && Number.isFinite(liveMarkPrice) && liveMarkPrice > 0
      ? liveMarkPrice
      : pos.markPrice;

  let pnlVal = pos.unrealizedPnl;
  if (
    pnlVal === undefined &&
    markPrice !== undefined &&
    pos.entryPrice !== undefined &&
    pos.quantity > 0
  ) {
    const diff =
      pos.side === 'SHORT' ? pos.entryPrice - markPrice : markPrice - pos.entryPrice;
    pnlVal = diff * pos.quantity;
  }

  const hasLivePnl = pnlVal !== undefined && Number.isFinite(pnlVal);
  const safePnlVal = hasLivePnl ? (pnlVal as number) : 0;
  const isPos = safePnlVal >= 0;
  const quoteSign = quoteAsset === 'INR' ? '₹' : '$';
  const absPnlStr = Math.abs(safePnlVal).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const marginForRoe =
    pos.margin && pos.margin > 0
      ? pos.margin
      : pos.entryPrice && pos.quantity > 0 && pos.leverage && pos.leverage > 0
        ? (pos.entryPrice * pos.quantity) / pos.leverage
        : 0;

  const computedRoe =
    pos.pnlPercent !== undefined
      ? pos.pnlPercent
      : hasLivePnl && marginForRoe > 0
        ? (safePnlVal / marginForRoe) * 100
        : undefined;
  const roeDisplay =
    computedRoe !== undefined && Number.isFinite(computedRoe)
      ? `${computedRoe >= 0 ? '+' : ''}${computedRoe.toFixed(2)}%`
      : undefined;

  const riskPercent =
    computedRoe !== undefined
      ? Math.max(5, Math.min(100, Math.round(Math.abs(computedRoe))))
      : isPos
        ? 72
        : 28;

  const notionalNum =
    markPrice !== undefined && Number.isFinite(markPrice) && markPrice > 0 && pos.quantity > 0
      ? markPrice * pos.quantity
      : pos.positionSize ??
        (pos.entryPrice !== undefined && pos.quantity > 0
          ? pos.entryPrice * pos.quantity
          : undefined);
  const notionalDisplay =
    notionalNum !== undefined && Number.isFinite(notionalNum)
      ? `${notionalNum.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} ${quoteAsset}`
      : '—';

  const marginDisplay =
    pos.marginAsset === 'INR' && pos.marginInMarginAsset !== undefined
      ? `₹${pos.marginInMarginAsset.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : pos.margin !== undefined
        ? `${pos.margin.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} ${quoteAsset}`
        : '—';

  const liqPrice =
    pos.liquidationPrice !== undefined && pos.liquidationPrice > 0
      ? pos.liquidationPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
      : '--';

  const realizedNum = pos.realizedProfit;
  const realizedPnlDisplay =
    realizedNum !== undefined && Number.isFinite(realizedNum) && realizedNum !== 0
      ? `${realizedNum >= 0 ? '+' : '-'}${Math.abs(realizedNum).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })} ${quoteAsset}`
      : realizedNum === 0
        ? `0.00 ${quoteAsset}`
        : undefined;

  const notionalForMm =
    notionalNum !== undefined && Number.isFinite(notionalNum) && notionalNum > 0
      ? notionalNum
      : (markPrice ?? pos.entryPrice ?? 0) * pos.quantity;
  const { mmr, cum } = resolveMaintMarginBracket(brackets, notionalForMm);
  const maintMargin = Math.max(0, notionalForMm * mmr - cum);
  const positionEquity = (pos.margin && pos.margin > 0 ? pos.margin : marginForRoe) + safePnlVal;
  const mmRiskPercent =
    notionalForMm > 0
      ? positionEquity > 0
        ? Math.min(100, Math.max(0, (maintMargin / positionEquity) * 100))
        : 100
      : 0;
  const mmRiskDisplay = `${mmRiskPercent.toFixed(2)}%`;
  const mmRiskColor =
    mmRiskPercent >= 70 ? '#F43F5E' : mmRiskPercent >= 30 ? '#F59E0B' : '#10B981';
  const positionSideDisplay = pos.positionSide ?? pos.side;

  return {
    id: pos.positionId || `${pos.symbol}-${pos.side}-${idx}`,
    positionId: pos.positionId,
    symbol: pos.symbol,
    baseAsset,
    quoteAsset,
    contractType: pos.contractType === 'PERPETUAL' ? 'PERP' : pos.contractType,
    side: pos.side,
    positionSide: pos.positionSide ?? pos.side,
    size: String(pos.quantity ?? 0),
    notionalDisplay,
    rawQuantity: pos.quantity ?? 0,
    entry:
      pos.entryPrice !== undefined
        ? pos.entryPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
        : '—',
    rawEntryPrice: pos.entryPrice,
    mark:
      markPrice !== undefined
        ? markPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
        : '—',
    rawMarkPrice: markPrice,
    liqPrice,
    marginDisplay,
    realizedPnlDisplay,
    realizedPnlPositive: realizedNum !== undefined ? realizedNum >= 0 : true,
    mmRiskPercent,
    mmRiskDisplay,
    mmRiskColor,
    positionSideDisplay,
    tp:
      pos.takeProfitPrice !== undefined
        ? pos.takeProfitPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
        : '—',
    sl:
      pos.stopLossPrice !== undefined
        ? pos.stopLossPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
        : 'no SL',
    pnl: hasLivePnl ? `${isPos ? '+' : '-'}${quoteSign}${absPnlStr}` : '—',
    roeDisplay,
    rawUnrealizedPnl: safePnlVal,
    hasLivePnl,
    isPositive: isPos,
    riskPercent,
    riskColor: isPos ? '#10B981' : '#F43F5E',
    marginAsset: pos.marginAsset || 'INR',
    leverage: pos.leverage,
    marginMode: pos.marginMode,
    autoTopUp: pos.autoTopUp,
    raw: pos,
  };
}

interface PendingItem {
  id: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  contractType?: string;
  type: string;
  badgeLabel: string;
  isTpSlOrder: boolean;
  side: 'BUY' | 'SELL';
  amountDisplay: string;
  orderPriceDisplay: string;
  triggerPriceDisplay: string;
  price: string;
  mark: string;
  reduceOnly: string;
  marginDisplay: string;
  timeDisplay: string;
  marginAsset?: string;
  stopPrice?: string;
  positionSide?: string;
  clientOrderId?: string;
  raw?: FuturesOpenOrderItem;
}

type PositionModalType =
  | 'close_position'
  | 'close_market'
  | 'close_limit'
  | 'share'
  | 'share_pnl'
  | 'tp_sl'
  | 'add_margin'
  | null;

const SHARE_LINES = Array.from({ length: 45 }, (_, i) => ({
  x1: -120 + i * 14,
  y1: 220,
  x2: 120 + i * 14,
  y2: -20,
}));

export default function Portfolio({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { isLoggedIn, token, logout, futuresWallets, fetchFuturesWallet } = useAuth();
  const { activeSymbol } = useMarket();
  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [activeTab, setActiveTab] = useState<'positions' | 'pending'>('positions');
  const [hideBalance, setHideBalance] = useState(false);
  const [positions, setPositions] = useState<PositionItem[]>([]);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<PendingItem[]>([]);
  const [pendingOrdersLoading, setPendingOrdersLoading] = useState(false);
  const [positionActionLoading, setPositionActionLoading] = useState(false);
  const [pendingSymbolFilter, setPendingSymbolFilter] = useState<string>('ALL');
  const [pendingSortOrder, setPendingSortOrder] = useState<'desc' | 'asc'>('desc');
  const [pendingMarginAsset, setPendingMarginAsset] = useState<FuturesMarginAsset>('INR');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const pendingSymbolChips = useMemo(() => {
    const base = ['ALL', activeSymbol?.trim().toUpperCase(), 'BTCUSDT', 'ETHUSDT', 'SOLUSDT'].filter(
      (x): x is string => Boolean(x),
    );
    return Array.from(new Set(base));
  }, [activeSymbol]);

  const loadPendingOrders = useCallback(
    async (overrides?: {
      symbol?: string;
      sortOrder?: 'desc' | 'asc';
      marginAsset?: FuturesMarginAsset;
    }) => {
      if (!isLoggedIn) {
        setPendingOrders([]);
        return;
      }
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        setPendingOrders([]);
        return;
      }

      const targetSymbol = (overrides?.symbol ?? pendingSymbolFilter).trim().toUpperCase();
      const targetSort = overrides?.sortOrder ?? pendingSortOrder;
      const targetAsset = overrides?.marginAsset ?? pendingMarginAsset;

      const queryParams: GetFuturesOpenOrdersParams = {
        marginAsset: targetAsset,
        pageSize: 50,
        sortOrder: targetSort,
        ...(targetSymbol !== 'ALL' ? { symbol: targetSymbol } : {}),
      };

      try {
        setPendingOrdersLoading(true);
        const res = await getFuturesOpenOrders(queryParams, activeToken);
        const mapped: PendingItem[] = (res.data || []).map((ord, idx) => {
          const side: 'BUY' | 'SELL' =
            String(ord.side || '').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
          const baseAsset =
            ord.baseAsset || ord.symbol.replace(/(USDT|INR|USD|BUSD|USDC)$/i, '') || '';
          const quoteAsset = ord.quoteAsset || (ord.symbol.endsWith('INR') ? 'INR' : 'USDT');
          const contractType = ord.contractType === 'PERPETUAL' ? 'PERP' : ord.contractType;
          const ordType = String(ord.type || '').toUpperCase();
          const subType = String(ord.subType || '').toUpperCase();
          const isTpSlOrder =
            ord.linkType === 'ORDER_TP_SL' ||
            subType === 'STOP_LOSS' ||
            subType === 'TAKE_PROFIT';

          const humanType =
            subType === 'STOP_LOSS'
              ? 'Stop Loss'
              : subType === 'TAKE_PROFIT'
                ? 'Take Profit'
                : ordType === 'STOP_MARKET'
                  ? 'Stop Market'
                  : ordType === 'STOP_LIMIT'
                    ? 'Stop Limit'
                    : ordType === 'LIMIT'
                      ? 'Limit'
                      : ordType === 'MARKET'
                        ? 'Market'
                        : ordType;

          const filledStr = ord.executedQty !== undefined ? String(ord.executedQty) : '0';
          const qtyStr = ord.quantity !== undefined ? String(ord.quantity) : '0';
          const amountDisplay = `${filledStr} / ${qtyStr}${baseAsset ? ` ${baseAsset}` : ''}`;

          const isMarketExecution = ordType === 'MARKET' || ordType === 'STOP_MARKET';
          const effectiveLimitPrice = ord.limitPrice ?? ord.price;
          const orderPriceDisplay = isMarketExecution
            ? 'Market'
            : effectiveLimitPrice !== undefined
              ? effectiveLimitPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
              : '—';

          const triggerPriceDisplay =
            ord.stopPrice !== undefined
              ? ord.stopPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
              : '—';

          const marginAsset = String(ord.marginAsset || targetAsset).toUpperCase();
          const lockedVal =
            marginAsset === 'INR' && ord.lockedMarginInMarginAsset !== undefined
              ? ord.lockedMarginInMarginAsset
              : ord.lockedMargin;
          const marginDisplay =
            lockedVal !== undefined && lockedVal > 0
              ? `${marginAsset === 'INR' ? '₹' : '$'}${lockedVal.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })} (${marginAsset})`
              : marginAsset;

          let timeDisplay = '—';
          if (ord.createdAt) {
            const dt = new Date(ord.createdAt);
            if (!Number.isNaN(dt.getTime())) {
              timeDisplay = dt.toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              });
            }
          }

          const priceStr =
            effectiveLimitPrice !== undefined
              ? effectiveLimitPrice.toLocaleString('en-IN', { maximumFractionDigits: 4 })
              : triggerPriceDisplay;
          const markOrStop =
            ord.stopPrice !== undefined
              ? `stop ${triggerPriceDisplay}`
              : `wallet ${marginAsset}`;

          return {
            id: ord.orderId || ord.clientOrderId || `open-${idx}`,
            symbol: ord.symbol,
            baseAsset,
            quoteAsset,
            contractType,
            side,
            type: `${ordType} ${side} ${qtyStr}`,
            badgeLabel: `${side} · ${humanType}`,
            isTpSlOrder,
            amountDisplay,
            orderPriceDisplay,
            triggerPriceDisplay,
            price: priceStr,
            mark: markOrStop,
            reduceOnly: ord.reduceOnly ? 'Yes' : 'No',
            marginDisplay,
            timeDisplay,
            marginAsset,
            stopPrice: ord.stopPrice !== undefined ? String(ord.stopPrice) : undefined,
            positionSide: ord.positionSide,
            clientOrderId: ord.clientOrderId,
            raw: ord,
          };
        });
        setPendingOrders(mapped);
      } catch (error: any) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } finally {
        setPendingOrdersLoading(false);
      }
    },
    [
      isLoggedIn,
      token,
      pendingSymbolFilter,
      pendingSortOrder,
      pendingMarginAsset,
      navigation,
      logout,
      showToast,
    ],
  );

  const loadOpenPositions = useCallback(
    async (overrides?: {
      symbol?: string;
      marginAsset?: FuturesMarginAsset;
    }) => {
      if (!isLoggedIn) {
        setPositions([]);
        return;
      }
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (!activeToken) {
        setPositions([]);
        return;
      }

      const targetSymbol = (overrides?.symbol ?? pendingSymbolFilter).trim().toUpperCase();
      const targetAsset = overrides?.marginAsset ?? pendingMarginAsset;

      const queryParams: GetFuturesOpenPositionsParams = {
        marginAsset: targetAsset,
        pageSize: 50,
        ...(targetSymbol !== 'ALL' ? { symbol: targetSymbol } : {}),
      };

      try {
        setPositionsLoading(true);
        const res = await getFuturesOpenPositions(queryParams, activeToken);
        const rawList = res.data || [];
        const uniqueSymbols = Array.from(
          new Set(rawList.map((p) => p.symbol).filter(Boolean)),
        );

        const markMap: Record<string, number> = {};
        if (uniqueSymbols.length > 0) {
          const [fundingResults, tickerMap, bracketResults] = await Promise.all([
            Promise.all(uniqueSymbols.map((sym) => fetchFunding(sym).catch(() => null))),
            fetchTickersBatch(uniqueSymbols).catch(() => ({} as Record<string, any>)),
            Promise.all(
              uniqueSymbols.map((sym) =>
                bracketsBySymbolRef.current[sym]?.length
                  ? Promise.resolve(null)
                  : getFuturesLeverageBrackets(sym).catch(() => null),
              ),
            ),
          ]);
          uniqueSymbols.forEach((sym, i) => {
            const fetchedBrackets = bracketResults[i]?.data?.brackets;
            if (fetchedBrackets && fetchedBrackets.length > 0) {
              bracketsBySymbolRef.current[sym] = fetchedBrackets;
            }
            const fMark = Number(fundingResults[i]?.markPrice);
            const tLast = Number(tickerMap[sym]?.lastPrice);
            if (Number.isFinite(fMark) && fMark > 0) {
              markMap[sym] = fMark;
              markPriceMapRef.current[sym] = fMark;
              fundingMarkReadyRef.current[sym] = true;
            } else if (Number.isFinite(tLast) && tLast > 0) {
              markMap[sym] = tLast;
              if (!markPriceMapRef.current[sym]) {
                markPriceMapRef.current[sym] = tLast;
              }
            }
          });
        }

        const mapped = rawList.map((pos, idx) =>
          mapApiPositionToItem(
            pos,
            idx,
            markMap[pos.symbol] ?? markPriceMapRef.current[pos.symbol],
            bracketsBySymbolRef.current[pos.symbol],
          ),
        );
        setPositions(mapped);
      } catch (error: any) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } finally {
        setPositionsLoading(false);
      }
    },
    [
      isLoggedIn,
      token,
      pendingSymbolFilter,
      pendingMarginAsset,
      navigation,
      logout,
      showToast,
    ],
  );

  const markPriceMapRef = useRef<Record<string, number>>({});
  const fundingMarkReadyRef = useRef<Record<string, boolean>>({});
  const bracketsBySymbolRef = useRef<Record<string, FuturesLeverageBracket[]>>({});
  const positionSymbolsKey = useMemo(
    () =>
      Array.from(new Set(positions.map((p) => p.symbol).filter(Boolean)))
        .sort()
        .join(','),
    [positions],
  );

  const displayPositions = useMemo(() => {
    return positions.map((pos) => {
      const expectedExitSide = pos.side === 'LONG' ? 'SELL' : 'BUY';
      let matchedTp: number | undefined;
      let matchedSl: number | undefined;

      pendingOrders.forEach((ord) => {
        if (String(ord.symbol || '').toUpperCase() !== pos.symbol) return;

        const subType = String(ord.raw?.subType || '').toUpperCase();
        if (subType !== 'TAKE_PROFIT' && subType !== 'STOP_LOSS') return;

        const triggerVal = ord.raw?.stopPrice ?? ord.raw?.price;
        if (triggerVal === undefined || !Number.isFinite(triggerVal) || triggerVal <= 0) return;

        const ordPosId = ord.raw?.raw?.positionId ?? (ord.raw as any)?.positionId;
        if (ordPosId && pos.positionId) {
          if (String(ordPosId).toLowerCase() !== String(pos.positionId).toLowerCase()) return;
        } else if (ord.positionSide) {
          if (String(ord.positionSide).toUpperCase() !== pos.side) return;
        } else {
          if (String(ord.side || '').toUpperCase() !== expectedExitSide) return;
        }

        if (subType === 'TAKE_PROFIT' && matchedTp === undefined) {
          matchedTp = triggerVal;
        }
        if (subType === 'STOP_LOSS' && matchedSl === undefined) {
          matchedSl = triggerVal;
        }
      });

      const nextTp =
        pos.tp !== '—' && pos.tp !== '--'
          ? pos.tp
          : matchedTp !== undefined
            ? matchedTp.toLocaleString('en-IN', { maximumFractionDigits: 4 })
            : '--';
      const nextSl =
        pos.sl !== 'no SL' && pos.sl !== '—' && pos.sl !== '--'
          ? pos.sl
          : matchedSl !== undefined
            ? matchedSl.toLocaleString('en-IN', { maximumFractionDigits: 4 })
            : '--';

      if (nextTp === pos.tp && nextSl === pos.sl) return pos;
      return { ...pos, tp: nextTp, sl: nextSl };
    });
  }, [positions, pendingOrders]);

  useEffect(() => {
    if (!isFocused || !isLoggedIn) {
      if (!isLoggedIn) {
        setPositions([]);
        setPendingOrders([]);
      }
      return;
    }
    loadOpenPositions();
    loadPendingOrders();
    fetchFuturesWallet({ marginAsset: 'INR' }).catch(() => {});
  }, [isFocused, isLoggedIn, loadOpenPositions, loadPendingOrders, fetchFuturesWallet]);

  useEffect(() => {
    if (!isFocused || !isLoggedIn || !positionSymbolsKey) {
      return;
    }
    const symbols = positionSymbolsKey.split(',').filter(Boolean);
    if (symbols.length === 0) return;

    const updateSymbolMarkPrice = (rawSym: string, nextMark: number, fromFunding: boolean) => {
      const sym = String(rawSym || '').trim().toUpperCase();
      if (!sym || !Number.isFinite(nextMark) || nextMark <= 0) return;

      if (fromFunding) {
        fundingMarkReadyRef.current[sym] = true;
      } else if (fundingMarkReadyRef.current[sym]) {
        return;
      }

      if (markPriceMapRef.current[sym] === nextMark) return;
      markPriceMapRef.current[sym] = nextMark;

      setPositions((prev) => {
        let changed = false;
        const next = prev.map((p, idx) => {
          if (p.symbol !== sym || !p.raw) return p;
          changed = true;
          return mapApiPositionToItem(p.raw, idx, nextMark, bracketsBySymbolRef.current[sym]);
        });
        return changed ? next : prev;
      });
    };

    const ws = new MultiTickerWebSocket(
      symbols,
      (ticker) => {
        const last = Number(ticker?.lastPrice);
        if (ticker?.symbol && Number.isFinite(last) && last > 0) {
          updateSymbolMarkPrice(ticker.symbol, last, false);
        }
      },
      (funding) => {
        const mark = Number(funding?.markPrice);
        if (funding?.symbol && Number.isFinite(mark) && mark > 0) {
          updateSymbolMarkPrice(funding.symbol, mark, true);
        }
      },
    );

    return () => {
      ws.destroy();
    };
  }, [isFocused, isLoggedIn, positionSymbolsKey]);

  // Alerts visibility
  const [showLiqAlert, setShowLiqAlert] = useState(true);
  const [showSlAlert, setShowSlAlert] = useState(true);

  // Dropdown menus states (anchored via pageY coordinates)
  const [pnlMenuPos, setPnlMenuPos] = useState<{ y: number } | null>(null);
  const [activePositionMenu, setActivePositionMenu] = useState<{
    pos: PositionItem;
    y: number;
  } | null>(null);
  const [activeOrderMenu, setActiveOrderMenu] = useState<{
    order: PendingItem;
    y: number;
  } | null>(null);

  // Position-specific Action Modals (Screenshots 1-6)
  const [activePositionModal, setActivePositionModal] = useState<PositionModalType>(null);
  const [selectedPosition, setSelectedPosition] = useState<PositionItem | null>(null);
  const [closeSizePercent, setCloseSizePercent] = useState<'25%' | '50%' | '75%' | '100%'>('100%');
  const [limitPrice, setLimitPrice] = useState('');
  const [tpPrice, setTpPrice] = useState('');
  const [tpPercent, setTpPercent] = useState('');
  const [slPrice, setSlPrice] = useState('');
  const [slPercent, setSlPercent] = useState('');
  const [tpLegs, setTpLegs] = useState<
    Array<{ id: string; price: string; quantity: string; percent: string; clientOrderId?: string }>
  >([]);
  const [slLegs, setSlLegs] = useState<
    Array<{ id: string; price: string; quantity: string; percent: string; clientOrderId?: string }>
  >([]);
  const [cancelingTpSlLegId, setCancelingTpSlLegId] = useState<string | null>(null);
  const [marginToAdd, setMarginToAdd] = useState('10');
  const [marginActionMode, setMarginActionMode] = useState<'add' | 'reduce'>('add');
  const [autoTopUpLoadingId, setAutoTopUpLoadingId] = useState<string | null>(null);

  // Other Modals & Popups
  const [closeAllModalVisible, setCloseAllModalVisible] = useState(false);
  const [closeAllWalletsScope, setCloseAllWalletsScope] = useState(false);
  const [cancelAllOrdersModalVisible, setCancelAllOrdersModalVisible] = useState(false);
  const [cancelAllWalletsScope, setCancelAllWalletsScope] = useState(false);
  const [cancelOrderModalVisible, setCancelOrderModalVisible] = useState(false);
  const [editOrderModalVisible, setEditOrderModalVisible] = useState(false);
  const [orderDetailModalVisible, setOrderDetailModalVisible] = useState(false);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailData, setOrderDetailData] = useState<any>(null);
  const [editOrderPrice, setEditOrderPrice] = useState('');
  const [editOrderStopPrice, setEditOrderStopPrice] = useState('');
  const [editOrderQuantity, setEditOrderQuantity] = useState('');
  const [selectedPendingOrder, setSelectedPendingOrder] = useState<PendingItem | null>(null);
  const editOrderInitialRef = useRef<{ price: string; stopPrice: string; quantity: string }>({
    price: '',
    stopPrice: '',
    quantity: '',
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const initialTpLegsRef = useRef<Array<{ price: number; quantity: number }>>([]);
  const initialSlLegsRef = useRef<Array<{ price: number; quantity: number }>>([]);

  const openPositionModal = async (type: PositionModalType, pos: PositionItem) => {
    setActivePositionMenu(null);
    setSelectedPosition(pos);
    setCloseSizePercent('100%');
    setLimitPrice(pos.rawMarkPrice ? String(pos.rawMarkPrice) : pos.mark !== '—' ? pos.mark : '');

    const posEntry = pos.rawEntryPrice || 0;
    const posQty = pos.rawQuantity || 0;
    const posMargin =
      pos.raw?.margin && pos.raw.margin > 0
        ? pos.raw.margin
        : posEntry > 0 && posQty > 0 && pos.leverage
          ? (posEntry * posQty) / pos.leverage
          : 0;
    const isShort = pos.side === 'SHORT';
    const expectedExitSide = pos.side === 'LONG' ? 'SELL' : 'BUY';

    const computeLegPercent = (priceVal: number, legQtyVal: number, isSl: boolean): string => {
      if (
        !Number.isFinite(priceVal) ||
        priceVal <= 0 ||
        posEntry <= 0 ||
        legQtyVal <= 0 ||
        posMargin <= 0 ||
        posQty <= 0
      ) {
        return '';
      }
      const legMargin = posMargin * (legQtyVal / posQty);
      if (legMargin <= 0) return '';
      const pnl = (isShort ? posEntry - priceVal : priceVal - posEntry) * legQtyVal;
      const pct = (pnl / legMargin) * 100;
      return isSl ? Math.abs(pct).toFixed(1) : pct.toFixed(1);
    };

    const matchedTpOrders: Array<{ price: number; quantity: number; clientOrderId?: string }> = [];
    const matchedSlOrders: Array<{ price: number; quantity: number; clientOrderId?: string }> = [];

    pendingOrders.forEach((ord) => {
      if (String(ord.symbol || '').toUpperCase() !== pos.symbol) return;
      const subType = String(ord.raw?.subType || '').toUpperCase();
      if (subType !== 'TAKE_PROFIT' && subType !== 'STOP_LOSS') return;

      const triggerVal = Number(ord.raw?.stopPrice ?? ord.raw?.price);
      if (!Number.isFinite(triggerVal) || triggerVal <= 0) return;

      const ordPosId = ord.raw?.raw?.positionId ?? (ord.raw as any)?.positionId;
      if (ordPosId && pos.positionId) {
        if (String(ordPosId).toLowerCase() !== String(pos.positionId).toLowerCase()) return;
      } else if (ord.positionSide) {
        if (String(ord.positionSide).toUpperCase() !== pos.side) return;
      } else {
        if (String(ord.side || '').toUpperCase() !== expectedExitSide) return;
      }

      const rawOrdQty = Number(ord.raw?.quantity ?? (ord as any)?.quantity);
      const ordQty = Number.isFinite(rawOrdQty) && rawOrdQty > 0 ? rawOrdQty : posQty;
      const ordClientOrderId = ord.clientOrderId || ord.raw?.clientOrderId || ord.id;

      if (subType === 'TAKE_PROFIT') {
        matchedTpOrders.push({ price: triggerVal, quantity: ordQty, clientOrderId: ordClientOrderId });
      } else {
        matchedSlOrders.push({ price: triggerVal, quantity: ordQty, clientOrderId: ordClientOrderId });
      }
    });

    const initTp =
      pos.tp !== '—' && pos.tp !== '--' && pos.tp !== 'no SL' ? pos.tp.replace(/,/g, '') : '';
    const initSl =
      pos.sl !== 'no SL' && pos.sl !== '—' && pos.sl !== '--' ? pos.sl.replace(/,/g, '') : '';
    setTpPrice(initTp);
    setTpPercent('');
    setSlPrice(initSl);
    setSlPercent('');

    const defaultQtyStr = posQty > 0 ? String(posQty) : '';
    const initialTpList =
      matchedTpOrders.length > 0
        ? matchedTpOrders.slice(0, 10).map((item, idx) => ({
            id: `tp-existing-${idx}-${Date.now()}`,
            price: String(item.price),
            quantity: String(item.quantity),
            percent: computeLegPercent(item.price, item.quantity, false),
            clientOrderId: item.clientOrderId,
          }))
        : [
            {
              id: 'tp-1',
              price: initTp,
              quantity: defaultQtyStr,
              percent: initTp ? computeLegPercent(Number(initTp), posQty, false) : '',
            },
          ];

    const initialSlList =
      matchedSlOrders.length > 0
        ? matchedSlOrders.slice(0, 10).map((item, idx) => ({
            id: `sl-existing-${idx}-${Date.now()}`,
            price: String(item.price),
            quantity: String(item.quantity),
            percent: computeLegPercent(item.price, item.quantity, true),
            clientOrderId: item.clientOrderId,
          }))
        : [
            {
              id: 'sl-1',
              price: initSl,
              quantity: defaultQtyStr,
              percent: initSl ? computeLegPercent(Number(initSl), posQty, true) : '',
            },
          ];

    initialTpLegsRef.current = initialTpList
      .filter((l) => Number(l.price) > 0 && Number(l.quantity) > 0)
      .map((l) => ({ price: Number(l.price), quantity: Number(l.quantity) }));
    initialSlLegsRef.current = initialSlList
      .filter((l) => Number(l.price) > 0 && Number(l.quantity) > 0)
      .map((l) => ({ price: Number(l.price), quantity: Number(l.quantity) }));

    setTpLegs(initialTpList);
    setSlLegs(initialSlList);
    setMarginActionMode('add');
    setMarginToAdd('10');
    setActivePositionModal(type);

    if (pos.positionId && isLoggedIn) {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
      if (activeToken) {
        getFuturesPositionById(pos.positionId, activeToken)
          .then((res) => {
            if (res.data) {
              const updated = mapApiPositionToItem(
                res.data,
                0,
                pos.rawMarkPrice,
                bracketsBySymbolRef.current[pos.symbol],
              );
              setSelectedPosition(updated);
            }
          })
          .catch(() => {});
      }
    }
  };

  const handleCloseSinglePosition = async (mode: 'close_position' | 'close_market' | 'close_limit') => {
    if (!selectedPosition || positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    const closeSide = selectedPosition.side === 'LONG' ? 'SELL' : 'BUY';
    const pctNum = parseInt(closeSizePercent, 10) / 100;
    const partialQty =
      selectedPosition.rawQuantity > 0
        ? Number((selectedPosition.rawQuantity * pctNum).toFixed(6))
        : undefined;

    let parsedLimit: number | undefined;
    if (mode === 'close_limit') {
      const n = Number(limitPrice.replace(/,/g, '').trim());
      if (!Number.isFinite(n) || n <= 0) {
        showToast('Please enter a valid limit price', 'error');
        return;
      }
      parsedLimit = n;
    }

    const closeOrderIdempotencyKey = generateUuidV4().toLowerCase();

    try {
      setPositionActionLoading(true);
      const res = await placeFuturesOrder(
        {
          symbol: selectedPosition.symbol,
          side: closeSide,
          type: mode === 'close_limit' ? 'LIMIT' : 'MARKET',
          ...(mode === 'close_limit' || (mode === 'close_market' && closeSizePercent !== '100%')
            ? { quantity: partialQty }
            : {}),
          ...(parsedLimit !== undefined ? { price: parsedLimit } : {}),
          reduceOnly: true,
          placeType: 'POSITION',
          ...(selectedPosition.positionId ? { positionId: selectedPosition.positionId } : {}),
          ...(selectedPosition.positionSide
            ? { positionSide: selectedPosition.positionSide }
            : {}),
          marginAsset: selectedPosition.marginAsset || 'INR',
        },
        { idempotencyKey: closeOrderIdempotencyKey },
        activeToken,
      );
      showToast(res.message || 'Order placed', 'success');
      setActivePositionModal(null);
      await Promise.all([
        loadOpenPositions(),
        loadPendingOrders(),
        fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => null),
      ]);
    } catch (error: any) {
      const httpStatus = error?.response?.status;
      const errMsg = String(error?.response?.data?.message || error?.message || '').toLowerCase();
      if (httpStatus === 502 || errMsg.includes('could not confirm')) {
        const confirmId = String(
          error?.response?.data?.data?.clientOrderId || closeOrderIdempotencyKey,
        ).trim();
        try {
          const lookupRes = await lookupFuturesOrders([confirmId], activeToken);
          if (lookupRes.orders.length > 0) {
            showToast('Order confirmed', 'success');
            setActivePositionModal(null);
            await Promise.all([
              loadOpenPositions(),
              loadPendingOrders(),
              fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => null),
            ]);
            return;
          }
        } catch {
          // Fall through to standard error handling
        }
      }
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleSaveTpSl = async () => {
    if (!selectedPosition || positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    const qty = selectedPosition.rawQuantity > 0 ? selectedPosition.rawQuantity : undefined;
    if (!qty) {
      showToast('Position quantity not available', 'error');
      return;
    }
    if (!selectedPosition.positionId) {
      showToast('Position ID not available', 'error');
      return;
    }

    const parseLegs = (
      legs: Array<{ id: string; price: string; quantity: string; percent: string }>,
      label: string,
    ): { valid: Array<{ quantity: number; price: number }>; error?: string } => {
      const filled = legs.filter((l) => l.price.trim() !== '');
      const valid: Array<{ quantity: number; price: number }> = [];
      for (let i = 0; i < filled.length; i += 1) {
        const p = Number(filled[i].price.replace(/,/g, '').trim());
        const q = Number(filled[i].quantity.replace(/,/g, '').trim());
        if (!Number.isFinite(p) || p <= 0) {
          return { valid: [], error: `${label} #${i + 1} price must be a positive number` };
        }
        if (!Number.isFinite(q) || q <= 0) {
          return { valid: [], error: `${label} #${i + 1} quantity must be a positive number` };
        }
        valid.push({ quantity: q, price: p });
      }
      const totalQ = valid.reduce((acc, item) => acc + item.quantity, 0);
      if (totalQ > qty + 1e-9) {
        return {
          valid: [],
          error: `Total ${label} quantity (${Number(totalQ.toFixed(6))}) exceeds position size (${qty})`,
        };
      }
      return { valid };
    };

    const parsedTp = parseLegs(tpLegs, 'Take Profit');
    if (parsedTp.error) {
      showToast(parsedTp.error, 'error');
      return;
    }
    const parsedSl = parseLegs(slLegs, 'Stop Loss');
    if (parsedSl.error) {
      showToast(parsedSl.error, 'error');
      return;
    }

    const isSameLegList = (
      a: Array<{ quantity: number; price: number }>,
      b: Array<{ quantity: number; price: number }>,
    ) =>
      a.length > 0 &&
      a.length === b.length &&
      a.every(
        (item, idx) =>
          Math.abs(item.price - b[idx].price) < 1e-9 &&
          Math.abs(item.quantity - b[idx].quantity) < 1e-9,
      );

    const tpUnchanged = isSameLegList(parsedTp.valid, initialTpLegsRef.current);
    const slUnchanged = isSameLegList(parsedSl.valid, initialSlLegsRef.current);

    const sendTpLegs = tpUnchanged && !slUnchanged ? [] : parsedTp.valid;
    const sendSlLegs = slUnchanged && !tpUnchanged ? [] : parsedSl.valid;

    try {
      setPositionActionLoading(true);
      const res = await placeFuturesPositionTpSl(
        selectedPosition.positionId,
        {
          ...(sendTpLegs.length > 0 ? { takeProfit: sendTpLegs } : {}),
          ...(sendSlLegs.length > 0 ? { stopLoss: sendSlLegs } : {}),
        },
        { idempotencyKey: generateUuidV4().toLowerCase() },
        activeToken,
      );

      showToast(res.message || 'TP / SL order placed', 'success');
      setActivePositionModal(null);
      await Promise.all([loadOpenPositions(), loadPendingOrders()]);
    } catch (error: any) {
      const rejected = error?.response?.data?.data?.rejectedOrders;
      const rejectedReason = Array.isArray(rejected)
        ? rejected[0]?.reason || rejected[0]?.message || rejected[0]?.error
        : undefined;
      if (rejectedReason && typeof rejectedReason === 'string') {
        showToast(rejectedReason, 'error');
        return;
      }
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleMarginChange = async () => {
    if (!selectedPosition || positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    if (!selectedPosition.positionId) {
      showToast('Position ID not available', 'error');
      return;
    }

    const amountNum = Number(marginToAdd.replace(/,/g, '').trim());
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 1_000_000_000) {
      showToast('Please enter a valid positive amount', 'error');
      return;
    }

    try {
      setPositionActionLoading(true);
      const idempKey = generateUuidV4().toLowerCase();
      const res =
        marginActionMode === 'add'
          ? await addFuturesPositionMargin(
              selectedPosition.positionId,
              amountNum,
              { idempotencyKey: idempKey },
              activeToken,
            )
          : await reduceFuturesPositionMargin(
              selectedPosition.positionId,
              amountNum,
              { idempotencyKey: idempKey },
              activeToken,
            );
      showToast(
        res.message ||
          (marginActionMode === 'add'
            ? 'Margin added successfully'
            : 'Margin reduced successfully'),
        'success',
      );
      setActivePositionModal(null);
      await Promise.all([
        loadOpenPositions(),
        fetchFuturesWallet({
          marginAsset: selectedPosition.marginAsset || 'INR',
          tokenOverride: activeToken,
        }).catch(() => null),
      ]);
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleToggleAutoTopUp = async (pos: PositionItem, nextEnabled: boolean) => {
    if (!pos.positionId || autoTopUpLoadingId === pos.id) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    try {
      setAutoTopUpLoadingId(pos.id);
      const res = await setFuturesPositionAutoTopUp(pos.positionId, nextEnabled, activeToken);
      showToast(
        res.message || `Auto top-up ${nextEnabled ? 'enabled' : 'disabled'}`,
        'success',
      );
      setPositions((prev) =>
        prev.map((item) =>
          item.id === pos.id
            ? {
                ...item,
                autoTopUp: nextEnabled,
                raw: item.raw ? { ...item.raw, autoTopUp: nextEnabled } : item.raw,
              }
            : item,
        ),
      );
      if (selectedPosition?.id === pos.id) {
        setSelectedPosition((prev) =>
          prev
            ? {
                ...prev,
                autoTopUp: nextEnabled,
                raw: prev.raw ? { ...prev.raw, autoTopUp: nextEnabled } : prev.raw,
              }
            : prev,
        );
      }
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setAutoTopUpLoadingId(null);
    }
  };

  const openOrderDetailModal = async (targetOrder: PendingItem) => {
    setSelectedPendingOrder(targetOrder);
    setOrderDetailData(targetOrder.raw?.raw ?? targetOrder.raw ?? null);
    setOrderDetailModalVisible(true);

    const clientOrderId =
      targetOrder.clientOrderId || targetOrder.raw?.clientOrderId || targetOrder.id;
    if (!clientOrderId) return;

    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) return;

    try {
      setOrderDetailLoading(true);
      const res = await lookupFuturesOrders([clientOrderId], activeToken);
      if (res.orders.length > 0) {
        setOrderDetailData(res.orders[0]);
      }
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setOrderDetailLoading(false);
    }
  };

  const openEditOrderModal = (targetOrder: PendingItem) => {
    setSelectedPendingOrder(targetOrder);
    const rawOrd = targetOrder.raw;
    const rawLimit = rawOrd?.limitPrice ?? rawOrd?.price;
    const ordType = String(rawOrd?.type || '').toUpperCase();
    const isMarketExec = ordType === 'MARKET' || ordType === 'STOP_MARKET';
    const initPrice =
      !isMarketExec && rawLimit !== undefined && Number(rawLimit) > 0 ? String(rawLimit) : '';
    const initStop =
      rawOrd?.stopPrice !== undefined && Number(rawOrd.stopPrice) > 0
        ? String(rawOrd.stopPrice)
        : '';
    const initQty =
      rawOrd?.quantity !== undefined && Number(rawOrd.quantity) > 0
        ? String(rawOrd.quantity)
        : '';
    editOrderInitialRef.current = {
      price: initPrice,
      stopPrice: initStop,
      quantity: initQty,
    };
    setEditOrderPrice(initPrice);
    setEditOrderStopPrice(initStop);
    setEditOrderQuantity(initQty);
    setEditOrderModalVisible(true);
  };

  const handleEditPendingOrder = async () => {
    if (!selectedPendingOrder || positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    const clientOrderId =
      selectedPendingOrder.clientOrderId ||
      selectedPendingOrder.raw?.clientOrderId ||
      selectedPendingOrder.id;
    if (!clientOrderId) {
      showToast('Order clientOrderId not available', 'error');
      return;
    }

    const rawOrd = selectedPendingOrder.raw;
    const ordType = String(rawOrd?.type || '').toUpperCase();
    const showPriceField = ordType === 'LIMIT' || ordType === 'STOP_LIMIT';
    const showStopField =
      ordType === 'STOP_MARKET' ||
      ordType === 'STOP_LIMIT' ||
      rawOrd?.stopPrice !== undefined;

    const payload: { quantity?: number; price?: number; stopPrice?: number } = {};
    const qtyTrim = editOrderQuantity.replace(/,/g, '').trim();
    const priceTrim = editOrderPrice.replace(/,/g, '').trim();
    const stopTrim = editOrderStopPrice.replace(/,/g, '').trim();

    const qtyChanged = qtyTrim !== editOrderInitialRef.current.quantity;
    const priceChanged = priceTrim !== editOrderInitialRef.current.price;
    const stopChanged = stopTrim !== editOrderInitialRef.current.stopPrice;

    const includeAllValid = !qtyChanged && !priceChanged && !stopChanged;

    if ((qtyChanged || includeAllValid) && qtyTrim !== '') {
      const q = Number(qtyTrim);
      if (!Number.isFinite(q) || q <= 0) {
        showToast('quantity must be a positive number', 'error');
        return;
      }
      payload.quantity = q;
    }
    if (showPriceField && (priceChanged || includeAllValid) && priceTrim !== '') {
      const p = Number(priceTrim);
      if (!Number.isFinite(p) || p <= 0) {
        showToast('price must be a positive number', 'error');
        return;
      }
      payload.price = p;
    }
    if (showStopField && (stopChanged || includeAllValid) && stopTrim !== '') {
      const sp = Number(stopTrim);
      if (!Number.isFinite(sp) || sp <= 0) {
        showToast('stopPrice must be a positive number', 'error');
        return;
      }
      payload.stopPrice = sp;
    }

    if (
      payload.quantity === undefined &&
      payload.price === undefined &&
      payload.stopPrice === undefined
    ) {
      showToast('Send at least one of quantity, price or stopPrice', 'error');
      return;
    }

    try {
      setPositionActionLoading(true);
      const res = await editFuturesOrderByClientId(clientOrderId, payload, activeToken);
      showToast(res.message || 'Order updated', 'success');
      setEditOrderModalVisible(false);
      await Promise.all([
        loadPendingOrders(),
        loadOpenPositions(),
        fetchFuturesWallet({ marginAsset: pendingMarginAsset, tokenOverride: activeToken }).catch(
          () => null,
        ),
      ]);
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleCancelSingleOrder = async () => {
    if (!selectedPendingOrder || positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    const clientOrderId =
      selectedPendingOrder.clientOrderId ||
      selectedPendingOrder.raw?.clientOrderId ||
      selectedPendingOrder.id;
    if (!clientOrderId) {
      showToast('Order clientOrderId not available', 'error');
      return;
    }

    try {
      setPositionActionLoading(true);
      const res = await cancelFuturesOrderByClientId(clientOrderId, activeToken);
      showToast(res.message || 'Order cancelled', 'success');
      setCancelOrderModalVisible(false);
      await Promise.all([
        loadPendingOrders(),
        fetchFuturesWallet({ marginAsset: pendingMarginAsset, tokenOverride: activeToken }).catch(
          () => null,
        ),
      ]);
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleCloseAllPositions = async () => {
    if (positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    try {
      setPositionActionLoading(true);
      const res = await closeAllFuturesPositions(
        closeAllWalletsScope ? undefined : { marginAsset: pendingMarginAsset },
        activeToken,
      );
      showToast(res.message || 'All open positions closed', 'success');
      setCloseAllModalVisible(false);
      await Promise.all([
        loadOpenPositions(),
        loadPendingOrders(),
        fetchFuturesWallet({ marginAsset: 'INR', tokenOverride: activeToken }).catch(() => null),
      ]);
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleCancelAllOrders = async () => {
    if (positionActionLoading) return;
    const activeToken =
      token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
    if (!activeToken) {
      showToast('Please login first', 'error');
      return;
    }

    try {
      setPositionActionLoading(true);
      const res = await cancelAllFuturesOpenOrders(
        cancelAllWalletsScope ? undefined : { marginAsset: pendingMarginAsset },
        activeToken,
      );
      showToast(res.message || 'All open orders cancelled', 'success');
      setCancelAllOrdersModalVisible(false);
      await Promise.all([
        loadPendingOrders(),
        fetchFuturesWallet({ marginAsset: pendingMarginAsset, tokenOverride: activeToken }).catch(
          () => null,
        ),
      ]);
    } catch (error: any) {
      ApiResponseHandler({
        error,
        navigation,
        onAuthExpired: logout,
        showToast: (msg) => showToast(msg, 'error'),
      });
    } finally {
      setPositionActionLoading(false);
    }
  };

  const handleCopyLink = () => {
    setCopiedLink(true);
    setTimeout(() => {
      setCopiedLink(false);
      setActivePositionModal(null);
    }, 1200);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']} >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />

      <AuthToast message={toastMessage} variant={toastVariant} />

      {/* Screen Title */}
      <View style={styles.header} >
        <Text style={styles.screenTitle}>Positions</Text>
      </View >

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={positionsLoading || pendingOrdersLoading}
            onRefresh={() => {
              loadOpenPositions();
              loadPendingOrders();
              if (isLoggedIn) {
                fetchFuturesWallet({ marginAsset: pendingMarginAsset }).catch(() => {});
              }
            }}
            tintColor={colors.accent || '#3E63DD'}
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 24 + insets.bottom },
        ]}>

        {/* TODAY'S PNL CARD */}
        <View style={styles.pnlCard}>
          <View style={styles.pnlTopRow}>
            <TouchableOpacity
              style={styles.pnlLabelRow}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setHideBalance(!hideBalance)}>
              <Text style={styles.pnlLabel}>TODAY'S PNL</Text>
              {hideBalance ? (
                <EyeOff size={15} color="#71747A" style={{ marginLeft: 6 }} />
              ) : (
                <Eye size={15} color="#71747A" style={{ marginLeft: 6 }} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.moreBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
              onPress={(evt) => {
                const y = evt.nativeEvent.pageY || 120;
                setPnlMenuPos({ y: y + 8 });
              }}>
              <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
            </TouchableOpacity>
          </View>

          <View style={styles.pnlValueRow}>
            {(() => {
              const totalPnl = positions.reduce((sum, p) => sum + (p.rawUnrealizedPnl || 0), 0);
              const totalMargin = positions.reduce((sum, p) => {
                const m =
                  p.raw?.margin && p.raw.margin > 0
                    ? p.raw.margin
                    : p.rawEntryPrice && p.rawQuantity > 0 && p.leverage && p.leverage > 0
                      ? (p.rawEntryPrice * p.rawQuantity) / p.leverage
                      : 0;
                return sum + m;
              }, 0);
              const pnlPct = totalMargin > 0 ? (totalPnl / totalMargin) * 100 : 0;
              const prefix = totalPnl >= 0 ? '+' : '-';
              const hasUsdtQuote = positions.some((p) => p.quoteAsset === 'USDT');
              const currencySymbol = hasUsdtQuote || pendingMarginAsset === 'USDT' ? '$' : '₹';
              const formattedTotal = isLoggedIn
                ? `${prefix}${currencySymbol}${Math.abs(totalPnl).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : '+$19.85';
              const formattedPct = isLoggedIn
                ? `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%`
                : '+0.47%';
              return (
                <>
                  <Text
                    style={[
                      styles.pnlValue,
                      isLoggedIn && totalPnl < 0 ? { color: '#F43F5E' } : null,
                    ]}>
                    {hideBalance ? '••••••' : formattedTotal}
                  </Text>
                  {!hideBalance && (
                    <Text
                      style={[
                        styles.pnlPercent,
                        isLoggedIn && totalPnl < 0 ? { color: '#F43F5E' } : null,
                      ]}>
                      {formattedPct}
                    </Text>
                  )}
                </>
              );
            })()}
          </View>
        </View>

        {/* ALERT 1: Liquidation Warning */}
        {(() => {
          const liqTarget = positions.find(
            (p) => p.marginMode === 'ISOLATED' && p.mmRiskPercent >= 70,
          );
          if (!showLiqAlert || !liqTarget) return null;
          return (
            <View style={styles.liqAlertCard}>
              <Text style={styles.liqAlertText}>
                <Text style={styles.liqAlertBold}>{liqTarget.symbol}</Text> MM Risk{' '}
                {liqTarget.mmRiskDisplay}
              </Text>
              <TouchableOpacity
                style={styles.alertActionBtn}
                activeOpacity={0.75}
                onPress={() => openPositionModal('add_margin', liqTarget)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.alertActionBtnText}>Add margin</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.alertCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => setShowLiqAlert(false)}>
                <X size={16} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>
          );
        })()}

        {/* ALERT 2: No Stop-loss Warning */}
        {(() => {
          const noSlPos = displayPositions.find(
            (p) => p.sl === 'no SL' || p.sl === '--' || p.sl === '—',
          );
          if (!showSlAlert || !noSlPos) return null;
          return (
            <View style={styles.slAlertCard}>
              <Text style={styles.slAlertText}>
                <Text style={styles.slAlertBold}>{noSlPos.symbol}</Text> has no stop-loss
              </Text>
              <TouchableOpacity
                style={styles.alertActionBtn}
                activeOpacity={0.75}
                onPress={() => openPositionModal('tp_sl', noSlPos)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.alertActionBtnText}>Add SL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.alertCloseBtn}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => setShowSlAlert(false)}>
                <X size={16} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>
          );
        })()}

        {/* SEGMENTED TABS: Positions (3) | Pending (2) */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeTab === 'positions' && styles.segmentTabActive,
            ]}
            activeOpacity={0.8}
            onPress={() => {
              setActiveTab('positions');
              loadOpenPositions();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text
              style={[
                styles.segmentTabText,
                activeTab === 'positions' && styles.segmentTabTextActive,
              ]}>
              Positions
            </Text>
            <View
              style={[
                styles.badgePill,
                activeTab === 'positions' && styles.badgePillActive,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  activeTab === 'positions' && styles.badgeTextActive,
                ]}>
                {positions.length}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeTab === 'pending' && styles.segmentTabActive,
            ]}
            activeOpacity={0.8}
            onPress={() => {
              setActiveTab('pending');
              loadPendingOrders();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text
              style={[
                styles.segmentTabText,
                activeTab === 'pending' && styles.segmentTabTextActive,
              ]}>
              Pending
            </Text>
            <View
              style={[
                styles.badgePill,
                activeTab === 'pending' && styles.badgePillActive,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  activeTab === 'pending' && styles.badgeTextActive,
                ]}>
                {pendingOrders.length}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* POSITIONS LIST */}
        {activeTab === 'positions' && (
          <View style={styles.itemsList}>
            <View style={styles.pendingFilterBar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pendingFilterChips}>
                {pendingSymbolChips.map((sym) => {
                  const active = pendingSymbolFilter === sym;
                  return (
                    <TouchableOpacity
                      key={sym}
                      activeOpacity={0.75}
                      hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                      onPress={() => {
                        setPendingSymbolFilter(sym);
                        loadOpenPositions({ symbol: sym });
                      }}
                      style={[
                        styles.pendingFilterChip,
                        active && styles.pendingFilterChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.pendingFilterChipText,
                          active && styles.pendingFilterChipTextActive,
                        ]}>
                        {sym === 'ALL' ? 'All pairs' : sym}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.pendingFilterRight}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                  onPress={() => {
                    const nextAsset: FuturesMarginAsset =
                      pendingMarginAsset === 'INR' ? 'USDT' : 'INR';
                    setPendingMarginAsset(nextAsset);
                    loadOpenPositions({ marginAsset: nextAsset });
                  }}
                  style={styles.pendingMetaChip}>
                  <Text style={styles.pendingMetaChipText}>{pendingMarginAsset}</Text>
                </TouchableOpacity>
                {positions.length > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    onPress={() => {
                      setCloseAllWalletsScope(false);
                      setCloseAllModalVisible(true);
                    }}
                    style={styles.cancelAllChip}>
                    <Text style={styles.cancelAllChipText}>Close all</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {positions.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  {positionsLoading
                    ? 'Loading open positions...'
                    : isLoggedIn
                      ? 'No open positions'
                      : 'Log in to view open positions'}
                </Text>
              </View>
            ) : (
              displayPositions.map((pos) => (
                <View key={pos.id} style={styles.card}>
                  {/* Header: Symbol, PERP, Side/Margin/Leverage, Live PnL + ROE, Menu */}
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <Text style={styles.itemSymbol}>{pos.symbol}</Text>
                      {pos.contractType && (
                        <View style={styles.perpTag}>
                          <Text style={styles.perpTagText}>{pos.contractType}</Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.posSideBadge,
                          pos.side === 'LONG' ? styles.longBadge : styles.shortBadge,
                        ]}>
                        <Text
                          style={[
                            styles.posSideBadgeText,
                            pos.side === 'LONG'
                              ? styles.longBadgeText
                              : styles.shortBadgeText,
                          ]}>
                          {pos.side}
                          {pos.marginMode ? ` · ${pos.marginMode === 'ISOLATED' ? 'Iso' : 'Cross'}` : ''}
                          {pos.leverage ? ` ${pos.leverage}x` : ''}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.itemHeaderRight}>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={[
                            styles.itemPnl,
                            {
                              color: !pos.hasLivePnl
                                ? colors.text2 || '#A2A6B0'
                                : pos.isPositive
                                  ? '#10B981'
                                  : '#F43F5E',
                            },
                          ]}>
                          {pos.pnl}
                        </Text>
                        {pos.roeDisplay && (
                          <Text
                            style={[
                              styles.itemRoeText,
                              { color: pos.isPositive ? '#10B981' : '#F43F5E' },
                            ]}>
                            {pos.roeDisplay}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.itemMoreBtn}
                        activeOpacity={0.6}
                        hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                        onPress={(evt) => {
                          const y = evt.nativeEvent.pageY || 240;
                          setActivePositionMenu({ pos, y: y + 8 });
                        }}>
                        <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Exchange-standard 2x3 Position Metrics Grid */}
                  <View style={styles.posMetricsGrid}>
                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Size ({pos.baseAsset})</Text>
                      <Text style={styles.posMetricValue}>
                        {pos.size} {pos.baseAsset}
                      </Text>
                      <Text style={styles.posMetricSub}>{pos.notionalDisplay}</Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Margin ({pos.marginAsset})</Text>
                      <Text style={styles.posMetricValue}>{pos.marginDisplay}</Text>
                    </View>

                    <View style={[styles.posMetricCell, { alignItems: 'flex-end' }]}>
                      <Text style={styles.posMetricLabel}>Realized PnL</Text>
                      <Text
                        style={[
                          styles.posMetricValue,
                          pos.realizedPnlDisplay
                            ? { color: pos.realizedPnlPositive ? '#10B981' : '#F43F5E' }
                            : null,
                        ]}>
                        {pos.realizedPnlDisplay || '—'}
                      </Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Entry Price</Text>
                      <Text style={styles.posMetricValue}>{pos.entry}</Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Mark Price</Text>
                      <Text style={styles.posMetricValue}>{pos.mark}</Text>
                    </View>

                    <View style={[styles.posMetricCell, { alignItems: 'flex-end' }]}>
                      <Text style={styles.posMetricLabel}>Liq. Price</Text>
                      <Text
                        style={[
                          styles.posMetricValue,
                          pos.liqPrice !== '--' ? { color: '#F59E0B' } : null,
                        ]}>
                        {pos.liqPrice}
                      </Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>MM Risk</Text>
                      <Text style={[styles.posMetricValue, { color: pos.mmRiskColor }]}>
                        {pos.mmRiskDisplay}
                      </Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Position Size</Text>
                      <Text style={styles.posMetricValue}>{pos.notionalDisplay}</Text>
                    </View>

                    <View style={[styles.posMetricCell, { alignItems: 'flex-end' }]}>
                      <Text style={styles.posMetricLabel}>Mode / Lev</Text>
                      <Text style={styles.posMetricValue}>
                        {pos.marginMode === 'ISOLATED' ? 'Isolated' : 'Cross'}{' '}
                        {pos.leverage ? `${pos.leverage}x` : ''}
                      </Text>
                    </View>
                  </View>

                  {/* TP / SL + Auto Top-Up + Quick Actions */}
                  <View style={styles.itemBottomRow}>
                    <View style={styles.posTpSlRow}>
                      <Text style={styles.itemTpSl}>
                        TP {pos.tp} · SL {pos.sl}
                      </Text>
                      {pos.marginMode === 'ISOLATED' && pos.positionId && (
                        <TouchableOpacity
                          style={[
                            styles.autoTopUpBadge,
                            pos.autoTopUp && styles.autoTopUpBadgeActive,
                          ]}
                          activeOpacity={0.75}
                          disabled={autoTopUpLoadingId === pos.id}
                          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                          onPress={() => handleToggleAutoTopUp(pos, !pos.autoTopUp)}>
                          <Text
                            style={[
                              styles.autoTopUpText,
                              !pos.autoTopUp && { color: colors.text3 || '#71747A' },
                            ]}>
                            {autoTopUpLoadingId === pos.id
                              ? 'Updating...'
                              : `Auto Top-Up: ${pos.autoTopUp ? 'ON' : 'OFF'}`}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.posQuickActions}>
                      <TouchableOpacity
                        style={styles.posQuickBtn}
                        activeOpacity={0.75}
                        hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                        onPress={() => openPositionModal('tp_sl', pos)}>
                        <Text style={styles.posQuickBtnText}>TP / SL</Text>
                      </TouchableOpacity>
                      {pos.marginMode === 'ISOLATED' && (
                        <TouchableOpacity
                          style={styles.posQuickBtn}
                          activeOpacity={0.75}
                          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                          onPress={() => openPositionModal('add_margin', pos)}>
                          <Text style={styles.posQuickBtnText}>Add Margin</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.posQuickBtnDanger}
                        activeOpacity={0.75}
                        hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                        onPress={() => openPositionModal('close_position', pos)}>
                        <Text style={styles.posQuickBtnDangerText}>Close</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* PENDING ORDERS LIST */}
        {activeTab === 'pending' && (
          <View style={styles.itemsList}>
            <View style={styles.pendingFilterBar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pendingFilterChips}>
                {pendingSymbolChips.map((sym) => {
                  const active = pendingSymbolFilter === sym;
                  return (
                    <TouchableOpacity
                      key={sym}
                      activeOpacity={0.75}
                      hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                      onPress={() => {
                        setPendingSymbolFilter(sym);
                        loadPendingOrders({ symbol: sym });
                      }}
                      style={[
                        styles.pendingFilterChip,
                        active && styles.pendingFilterChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.pendingFilterChipText,
                          active && styles.pendingFilterChipTextActive,
                        ]}>
                        {sym === 'ALL' ? 'All pairs' : sym}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.pendingFilterRight}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                  onPress={() => {
                    const nextAsset: FuturesMarginAsset =
                      pendingMarginAsset === 'INR' ? 'USDT' : 'INR';
                    setPendingMarginAsset(nextAsset);
                    loadPendingOrders({ marginAsset: nextAsset });
                  }}
                  style={styles.pendingMetaChip}>
                  <Text style={styles.pendingMetaChipText}>{pendingMarginAsset}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                  onPress={() => {
                    const nextSort = pendingSortOrder === 'desc' ? 'asc' : 'desc';
                    setPendingSortOrder(nextSort);
                    loadPendingOrders({ sortOrder: nextSort });
                  }}
                  style={styles.pendingMetaChip}>
                  <Text style={styles.pendingMetaChipText}>
                    {pendingSortOrder === 'desc' ? 'Newest' : 'Oldest'}
                  </Text>
                </TouchableOpacity>
                {pendingOrders.length > 0 && (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    onPress={() => {
                      setCancelAllWalletsScope(false);
                      setCancelAllOrdersModalVisible(true);
                    }}
                    style={styles.cancelAllChip}>
                    <Text style={styles.cancelAllChipText}>Cancel all</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {pendingOrders.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  {pendingOrdersLoading
                    ? 'Loading pending orders...'
                    : isLoggedIn
                      ? 'No pending orders'
                      : 'Log in to view pending orders'}
                </Text>
              </View>
            ) : (
              pendingOrders.map((order) => (
                <View key={order.id} style={styles.card}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <Text style={styles.itemSymbol}>{order.symbol}</Text>
                      {order.contractType && (
                        <View style={styles.perpTag}>
                          <Text style={styles.perpTagText}>{order.contractType}</Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.posSideBadge,
                          order.side === 'BUY' ? styles.longBadge : styles.shortBadge,
                        ]}>
                        <Text
                          style={[
                            styles.posSideBadgeText,
                            order.side === 'BUY'
                              ? styles.longBadgeText
                              : styles.shortBadgeText,
                          ]}>
                          {order.badgeLabel}
                        </Text>
                      </View>
                      {order.isTpSlOrder && (
                        <View style={styles.autoTopUpBadge}>
                          <Text style={styles.autoTopUpText}>TP/SL</Text>
                        </View>
                      )}
                    </View>

                    <TouchableOpacity
                      style={styles.itemMoreBtn}
                      activeOpacity={0.6}
                      hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                      onPress={(evt) => {
                        const y = evt.nativeEvent.pageY || 240;
                        setActiveOrderMenu({ order, y: y + 8 });
                      }}>
                      <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.posMetricsGrid}>
                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Filled / Amount</Text>
                      <Text style={styles.posMetricValue}>{order.amountDisplay}</Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Order Price</Text>
                      <Text style={styles.posMetricValue}>{order.orderPriceDisplay}</Text>
                    </View>

                    <View style={[styles.posMetricCell, { alignItems: 'flex-end' }]}>
                      <Text style={styles.posMetricLabel}>Trigger Price</Text>
                      <Text style={styles.posMetricValue}>{order.triggerPriceDisplay}</Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Wallet</Text>
                      <Text style={styles.posMetricValue}>{order.marginDisplay}</Text>
                    </View>

                    <View style={styles.posMetricCell}>
                      <Text style={styles.posMetricLabel}>Reduce Only</Text>
                      <Text style={styles.posMetricValue}>
                        {order.reduceOnly}
                        {order.positionSide ? ` · ${order.positionSide}` : ''}
                      </Text>
                    </View>

                    <View style={[styles.posMetricCell, { alignItems: 'flex-end' }]}>
                      <Text style={styles.posMetricLabel}>Time</Text>
                      <Text style={styles.posMetricValue}>{order.timeDisplay}</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* BOTTOM SUMMARY FOOTER */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Wallet</Text>
              <Text style={styles.summaryValue}>
                {isLoggedIn && futuresWallets.INR
                  ? formatFuturesWalletAmount(futuresWallets.INR.walletBalance, 'INR')
                  : '₹3,52,860'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Margin used</Text>
              <Text style={styles.summaryValue}>
                {isLoggedIn && futuresWallets.INR
                  ? formatFuturesWalletAmount(futuresWallets.INR.lockedBalance, 'INR')
                  : '₹27,640'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Margin ratio</Text>
              <Text style={styles.summaryValue}>
                {isLoggedIn && futuresWallets.INR
                  ? (() => {
                      const walletBal = Number(futuresWallets.INR?.walletBalance || 0);
                      const lockedBal = Number(futuresWallets.INR?.lockedBalance || 0);
                      return walletBal > 0 ? `${((lockedBal / walletBal) * 100).toFixed(1)}%` : '0.0%';
                    })()
                  : '7.8%'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryCol}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Unreal. PnL</Text>
              {(() => {
                const totalPnl = positions.reduce((sum, p) => sum + (p.rawUnrealizedPnl || 0), 0);
                const hasLive = positions.some((p) => p.hasLivePnl);
                const hasUsdtQuote = positions.some((p) => p.quoteAsset === 'USDT');
                const sign = hasUsdtQuote || pendingMarginAsset === 'USDT' ? '$' : '₹';
                const color = !isLoggedIn
                  ? '#10B981'
                  : !hasLive
                    ? colors.text2 || '#A2A6B0'
                    : totalPnl >= 0
                      ? '#10B981'
                      : '#F43F5E';
                const text = !isLoggedIn
                  ? '+₹1,410'
                  : !hasLive
                    ? '—'
                    : `${totalPnl >= 0 ? '+' : '-'}${sign}${Math.abs(totalPnl).toLocaleString(
                        'en-IN',
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                      )}`;
                return (
                  <Text style={[styles.summaryValue, { color, fontWeight: '700' }]}>
                    {text}
                  </Text>
                );
              })()}
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Available</Text>
              <Text style={styles.summaryValue}>
                {isLoggedIn && futuresWallets.INR
                  ? formatFuturesWalletAmount(futuresWallets.INR.availableBalance, 'INR')
                  : '₹3,26,630'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Open positions</Text>
              <Text style={styles.summaryValue}>
                {isLoggedIn ? String(positions.length) : '3'}
              </Text>
            </View>
          </View>
        </View>

      </ScrollView>

      {/* ======================================================== */}
      {/* 1. ANCHORED TODAY'S PNL DROPDOWN MODAL                   */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!pnlMenuPos}
        animationType="none"
        onRequestClose={() => setPnlMenuPos(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setPnlMenuPos(null)}>
          {pnlMenuPos && (
            <View
              style={[
                styles.anchoredPnlMenu,
                { top: Math.min(pnlMenuPos.y, 450), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setPnlMenuPos(null);
                  setCloseAllModalVisible(true);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextRed}>Close all</Text>
              </TouchableOpacity>
              <View style={styles.menuItemDivider} />
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setPnlMenuPos(null);
                  if (positions[0]) {
                    openPositionModal('share_pnl', positions[0]);
                  } else {
                    setSelectedPosition(null);
                    setActivePositionModal('share_pnl');
                  }
                }}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>Share</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 2. ANCHORED POSITION DROPDOWN MODAL (6 Actions)          */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activePositionMenu}
        animationType="none"
        onRequestClose={() => setActivePositionMenu(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setActivePositionMenu(null)}>
          {activePositionMenu && (
            <View
              style={[
                styles.anchoredPositionMenu,
                { top: Math.min(activePositionMenu.y, 420), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_position', activePositionMenu.pos)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextRed}>Close position</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_market', activePositionMenu.pos)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>Close at market</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_limit', activePositionMenu.pos)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>Close at limit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('share', activePositionMenu.pos)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>Share</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('tp_sl', activePositionMenu.pos)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>TP / SL</Text>
              </TouchableOpacity>

              {activePositionMenu.pos.marginMode === 'ISOLATED' && (
                <TouchableOpacity
                  style={styles.menuItem}
                  activeOpacity={0.75}
                  onPress={() => openPositionModal('add_margin', activePositionMenu.pos)}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  <Text style={styles.menuItemTextWhite}>Add margin</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 3. ANCHORED PENDING ORDER DROPDOWN MODAL (Cancel order)  */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activeOrderMenu}
        animationType="none"
        onRequestClose={() => setActiveOrderMenu(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setActiveOrderMenu(null)}>
          {activeOrderMenu && (
            <View
              style={[
                styles.anchoredOrderMenu,
                { top: Math.min(activeOrderMenu.y, 450), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  const targetOrder = activeOrderMenu.order;
                  setActiveOrderMenu(null);
                  openOrderDetailModal(targetOrder);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextWhite}>Order details</Text>
              </TouchableOpacity>
              <View style={styles.menuItemDivider} />
              {!activeOrderMenu.order.isTpSlOrder && (
                <>
                  <TouchableOpacity
                    style={styles.menuItem}
                    activeOpacity={0.75}
                    onPress={() => {
                      const targetOrder = activeOrderMenu.order;
                      setActiveOrderMenu(null);
                      openEditOrderModal(targetOrder);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                    <Text style={styles.menuItemTextWhite}>Modify order</Text>
                  </TouchableOpacity>
                  <View style={styles.menuItemDivider} />
                </>
              )}
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  const targetOrder = activeOrderMenu.order;
                  setActiveOrderMenu(null);
                  setSelectedPendingOrder(targetOrder);
                  setCancelOrderModalVisible(true);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <Text style={styles.menuItemTextRed}>Cancel order</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 4. 6 POSITION ACTION BOTTOM SHEETS (Screenshots 1 - 6)    */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activePositionModal}
        animationType="slide"
        onRequestClose={() => setActivePositionModal(null)}>
        <KeyboardAvoidingView
          style={styles.bottomSheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setActivePositionModal(null)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}/>
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            {/* Grab Handle */}
            <View style={styles.sheetHandle} />

            {/* Header */}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {activePositionModal === 'close_position' && 'Close position'}
                {activePositionModal === 'close_market' && 'Close at market'}
                {activePositionModal === 'close_limit' && 'Close at limit'}
                {activePositionModal === 'share' && 'Share'}
                {activePositionModal === 'share_pnl' && 'Share PnL'}
                {activePositionModal === 'tp_sl' && 'TP / SL'}
                {activePositionModal === 'add_margin' && 'Adjust margin'}
              </Text>
              <TouchableOpacity
                onPress={() => setActivePositionModal(null)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* Subtitle */}
            <Text style={styles.sheetSubtitle}>
              {activePositionModal === 'close_position' &&
                'Closes the whole position immediately at the current market price.'}
              {activePositionModal === 'close_market' &&
                'Close all or part of the position instantly at the current market price.'}
              {activePositionModal === 'close_limit' &&
                'Set a price to exit at. The order waits in Open orders until the market reaches it.'}
              {activePositionModal === 'share' &&
                'Share your position result. Your account details are never included.'}
              {activePositionModal === 'share_pnl' &&
                'Share your result for today. Account details are never included.'}
              {activePositionModal === 'tp_sl' &&
                'Attach automatic exits. They trigger on their own when price touches the level.'}
              {activePositionModal === 'add_margin' &&
                'Add collateral to this position to move its liquidation price further away.'}
            </Text>

            {/* Common Position Info Box (Seen in all 6 screenshots!) */}
            {activePositionModal !== 'share_pnl' && (
              <View style={styles.sheetPosInfoBox}>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Position</Text>
                  <Text
                    style={[
                      styles.sheetPosInfoValue,
                      { color: selectedPosition?.side === 'SHORT' ? '#F43F5E' : '#10B981' },
                    ]}>
                    {selectedPosition?.side === 'LONG' ? 'Long' : 'Short'}{' '}
                    {selectedPosition?.size}{' '}
                    {selectedPosition?.baseAsset || selectedPosition?.symbol.replace(/USDT$|INR$/, '')}
                  </Text>
                </View>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Entry</Text>
                  <Text style={styles.sheetPosInfoValue}>{selectedPosition?.entry}</Text>
                </View>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Mark</Text>
                  <Text style={styles.sheetPosInfoValue}>{selectedPosition?.mark}</Text>
                </View>
              </View>
            )}

            {/* 1. Close position Content */}
            {activePositionModal === 'close_position' && (
              <>
                <Text style={styles.sheetSubDescription}>
                  Estimated PnL {selectedPosition?.pnl} · taker fee 0.05%. This cannot be undone.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.sheetDestructiveBtn,
                      positionActionLoading && { opacity: 0.6 },
                    ]}
                    activeOpacity={0.8}
                    disabled={positionActionLoading}
                    onPress={() => handleCloseSinglePosition('close_position')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {positionActionLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.sheetDestructiveBtnText}>
                        Close {selectedPosition?.size} {selectedPosition?.symbol.replace(/USDT$|INR$/, '')}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 2. Close at market Content */}
            {activePositionModal === 'close_market' && (
              <>
                <Text style={styles.sheetFieldLabel}>Close size</Text>
                <View style={styles.sizePillsRow}>
                  {(['25%', '50%', '75%', '100%'] as const).map((size) => {
                    const isSelected = closeSizePercent === size;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.sizePill, isSelected && styles.sizePillActive]}
                        activeOpacity={0.8}
                        onPress={() => setCloseSizePercent(size)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text
                          style={[
                            styles.sizePillText,
                            isSelected && styles.sizePillTextActive,
                          ]}>
                          {size}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.sheetSubDescription}>
                  You will close {selectedPosition?.size} {selectedPosition?.symbol.slice(0, 3)} at about{' '}
                  {selectedPosition?.mark}. Est. PnL {selectedPosition?.pnl}.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.shareCopyBtn,
                      positionActionLoading && { opacity: 0.6 },
                    ]}
                    activeOpacity={0.8}
                    disabled={positionActionLoading}
                    onPress={() => handleCloseSinglePosition('close_market')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {positionActionLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.shareCopyBtnText}>
                        Close {closeSizePercent} at market
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 3. Close at limit Content */}
            {activePositionModal === 'close_limit' && (
              <>
                <Text style={styles.sheetFieldLabel}>Close size</Text>
                <View style={styles.sizePillsRow}>
                  {(['25%', '50%', '75%', '100%'] as const).map((size) => {
                    const isSelected = closeSizePercent === size;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.sizePill, isSelected && styles.sizePillActive]}
                        activeOpacity={0.8}
                        onPress={() => setCloseSizePercent(size)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text
                          style={[
                            styles.sizePillText,
                            isSelected && styles.sizePillTextActive,
                          ]}>
                          {size}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.sheetInputRow}>
                  <Text style={styles.sheetInputLabel}>Limit price</Text>
                  <View style={styles.sheetInputRight}>
                    <TextInput
                      style={styles.sheetTextInput}
                      value={limitPrice}
                      onChangeText={setLimitPrice}
                      keyboardType="numeric"
                      placeholderTextColor="#71747A"
                    />
                    <Text style={styles.sheetCurrencyText}>USD</Text>
                  </View>
                </View>
                <Text style={styles.sheetSubDescription}>
                  Reduce-only: it can only shrink this position, never open or grow one. Closing{' '}
                  {selectedPosition?.size} {selectedPosition?.symbol.slice(0, 3)}.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.shareCopyBtn,
                      positionActionLoading && { opacity: 0.6 },
                    ]}
                    activeOpacity={0.8}
                    disabled={positionActionLoading}
                    onPress={() => handleCloseSinglePosition('close_limit')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    {positionActionLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.shareCopyBtnText}>Place limit exit</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 4. Share position Content & Share PnL Content */}
            {(activePositionModal === 'share' || activePositionModal === 'share_pnl') && (
              <>
                <View style={styles.shareGradientCard}>
                  <Svg
                    width="100%"
                    height="100%"
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none">
                    <Defs>
                      <LinearGradient id="posShareGrad" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor="#3069FE" stopOpacity="1" />
                        <Stop offset="0.45" stopColor="#255BF0" stopOpacity="1" />
                        <Stop offset="1" stopColor="#1B42D8" stopOpacity="1" />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="500" rx={14} fill="url(#posShareGrad)" />
                    {SHARE_LINES.map((line, idx) => (
                      <Line
                        key={idx}
                        x1={line.x1}
                        y1={line.y1}
                        x2={line.x2}
                        y2={line.y2}
                        stroke="rgba(255, 255, 255, 0.12)"
                        strokeWidth={1.2}
                      />
                    ))}
                  </Svg>

                  <View style={styles.shareContent}>
                    <Text style={styles.shareCardHeader}>
                      {activePositionModal === 'share_pnl'
                        ? "Today's PnL · All positions"
                        : `${selectedPosition?.symbol} · Long ${selectedPosition?.size} ${selectedPosition?.symbol.slice(0, 3)}`}
                    </Text>
                    <Text style={styles.shareCardBigPercent}>
                      {activePositionModal === 'share_pnl' ? '+0.47%' : '+10.06%'}
                    </Text>
                    <Text style={styles.shareCardFooter}>
                      {activePositionModal === 'share_pnl'
                        ? '+$19.85 today · 3 positions'
                        : `PnL ${selectedPosition?.pnl} · Entry ${selectedPosition?.entry} · Mark ${selectedPosition?.mark}`}
                    </Text>
                  </View>
                </View>
                <Text style={styles.shareNoteText}>
                  {activePositionModal === 'share_pnl'
                    ? 'Balance and position sizes are hidden.'
                    : 'Entry and mark prices are shown; size is hidden.'}
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={handleCopyLink}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.shareCopyBtnText}>
                      {copiedLink ? 'Copied!' : 'Copy link'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 5. TP / SL Content (Split Multi-Leg up to 10 TP + 10 SL) */}
            {activePositionModal === 'tp_sl' && (() => {
              const posEntry = selectedPosition?.rawEntryPrice || 0;
              const posQty = selectedPosition?.rawQuantity || 0;
              const posMargin =
                selectedPosition?.raw?.margin && selectedPosition.raw.margin > 0
                  ? selectedPosition.raw.margin
                  : posEntry > 0 && posQty > 0 && selectedPosition?.leverage
                    ? (posEntry * posQty) / selectedPosition.leverage
                    : 0;
              const isShort = selectedPosition?.side === 'SHORT';
              const quoteUnit = selectedPosition?.quoteAsset || 'USDT';
              const baseUnit = selectedPosition?.baseAsset || 'QTY';
              const quoteSign = quoteUnit === 'INR' ? '₹' : '$';

              const formatCalcPrice = (p: number) => {
                if (!Number.isFinite(p) || p <= 0) return '';
                if (posEntry >= 1000) return p.toFixed(2);
                if (posEntry >= 1) return p.toFixed(4);
                return p.toFixed(5);
              };

              const updateTpLeg = (
                idx: number,
                field: 'price' | 'quantity' | 'percent',
                val: string,
              ) => {
                setTpLegs((prev) =>
                  prev.map((leg, i) => {
                    if (i !== idx) return leg;
                    const legQty = Number(leg.quantity.replace(/,/g, '').trim()) || posQty;
                    const legMargin = posQty > 0 ? posMargin * (legQty / posQty) : posMargin;
                    if (field === 'quantity') {
                      return { ...leg, quantity: val };
                    }
                    if (field === 'price') {
                      const p = Number(val.replace(/,/g, '').trim());
                      let nextPct = '';
                      if (Number.isFinite(p) && p > 0 && posEntry > 0 && legQty > 0 && legMargin > 0) {
                        const pnl = (isShort ? posEntry - p : p - posEntry) * legQty;
                        nextPct = ((pnl / legMargin) * 100).toFixed(1);
                      }
                      return { ...leg, price: val, percent: nextPct };
                    }
                    const pct = Number(val.replace(/,/g, '').trim());
                    let nextPrice = leg.price;
                    if (Number.isFinite(pct) && pct > 0 && posEntry > 0 && legQty > 0 && legMargin > 0) {
                      const targetPnl = legMargin * (pct / 100);
                      const delta = targetPnl / legQty;
                      nextPrice = formatCalcPrice(
                        isShort ? Math.max(0.0001, posEntry - delta) : posEntry + delta,
                      );
                    } else if (!val.trim()) {
                      nextPrice = '';
                    }
                    return { ...leg, percent: val, price: nextPrice };
                  }),
                );
              };

              const updateSlLeg = (
                idx: number,
                field: 'price' | 'quantity' | 'percent',
                val: string,
              ) => {
                setSlLegs((prev) =>
                  prev.map((leg, i) => {
                    if (i !== idx) return leg;
                    const legQty = Number(leg.quantity.replace(/,/g, '').trim()) || posQty;
                    const legMargin = posQty > 0 ? posMargin * (legQty / posQty) : posMargin;
                    if (field === 'quantity') {
                      return { ...leg, quantity: val };
                    }
                    if (field === 'price') {
                      const p = Number(val.replace(/,/g, '').trim());
                      let nextPct = '';
                      if (Number.isFinite(p) && p > 0 && posEntry > 0 && legQty > 0 && legMargin > 0) {
                        const pnl = (isShort ? posEntry - p : p - posEntry) * legQty;
                        nextPct = Math.abs((pnl / legMargin) * 100).toFixed(1);
                      }
                      return { ...leg, price: val, percent: nextPct };
                    }
                    const cleaned = val.replace(/-/g, '');
                    const pct = Number(cleaned.replace(/,/g, '').trim());
                    let nextPrice = leg.price;
                    if (Number.isFinite(pct) && pct > 0 && posEntry > 0 && legQty > 0 && legMargin > 0) {
                      const targetLoss = legMargin * (pct / 100);
                      const delta = targetLoss / legQty;
                      nextPrice = formatCalcPrice(
                        isShort ? posEntry + delta : Math.max(0.0001, posEntry - delta),
                      );
                    } else if (!cleaned.trim()) {
                      nextPrice = '';
                    }
                    return { ...leg, percent: cleaned, price: nextPrice };
                  }),
                );
              };

              const splitQtyEqually = (totalQty: number, count: number): number[] => {
                if (count <= 0 || totalQty <= 0) return [];
                const qtyStr = String(totalQty);
                const dotIdx = qtyStr.indexOf('.');
                const baseDecimals = dotIdx >= 0 ? qtyStr.length - dotIdx - 1 : 0;
                const decimals = Math.min(8, Math.max(baseDecimals + 2, 4));
                const factor = Math.pow(10, decimals);
                const each = Math.floor((totalQty / count) * factor) / factor;
                const result = Array.from({ length: count }, () => each);
                const allocatedExceptLast = each * (count - 1);
                result[count - 1] = Number(Math.max(0, totalQty - allocatedExceptLast).toFixed(decimals));
                return result;
              };

              const addTpLeg = () => {
                if (tpLegs.length >= 10) return;
                setTpLegs((prev) => {
                  const usedQty = prev.reduce(
                    (acc, l) => acc + (Number(l.quantity.replace(/,/g, '').trim()) || 0),
                    0,
                  );
                  const rem = Number((posQty - usedQty).toFixed(8));
                  if (rem > 1e-8 && prev.some((l) => Number(l.quantity.replace(/,/g, '').trim()) > 0)) {
                    return [
                      ...prev,
                      {
                        id: `tp-${Date.now()}`,
                        price: '',
                        quantity: String(rem),
                        percent: '',
                      },
                    ];
                  }
                  const nextCount = prev.length + 1;
                  const shares = splitQtyEqually(posQty, nextCount);
                  const updatedPrev = prev.map((leg, idx) => ({
                    ...leg,
                    quantity: shares[idx] !== undefined ? String(shares[idx]) : leg.quantity,
                  }));
                  return [
                    ...updatedPrev,
                    {
                      id: `tp-${Date.now()}`,
                      price: '',
                      quantity: shares[nextCount - 1] !== undefined ? String(shares[nextCount - 1]) : '',
                      percent: '',
                    },
                  ];
                });
              };

              const addSlLeg = () => {
                if (slLegs.length >= 10) return;
                setSlLegs((prev) => {
                  const usedQty = prev.reduce(
                    (acc, l) => acc + (Number(l.quantity.replace(/,/g, '').trim()) || 0),
                    0,
                  );
                  const rem = Number((posQty - usedQty).toFixed(8));
                  if (rem > 1e-8 && prev.some((l) => Number(l.quantity.replace(/,/g, '').trim()) > 0)) {
                    return [
                      ...prev,
                      {
                        id: `sl-${Date.now()}`,
                        price: '',
                        quantity: String(rem),
                        percent: '',
                      },
                    ];
                  }
                  const nextCount = prev.length + 1;
                  const shares = splitQtyEqually(posQty, nextCount);
                  const updatedPrev = prev.map((leg, idx) => ({
                    ...leg,
                    quantity: shares[idx] !== undefined ? String(shares[idx]) : leg.quantity,
                  }));
                  return [
                    ...updatedPrev,
                    {
                      id: `sl-${Date.now()}`,
                      price: '',
                      quantity: shares[nextCount - 1] !== undefined ? String(shares[nextCount - 1]) : '',
                      percent: '',
                    },
                  ];
                });
              };

              const handleRemoveTpSlLeg = async (side: 'tp' | 'sl', idx: number) => {
                if (cancelingTpSlLegId || positionActionLoading) return;
                const list = side === 'tp' ? tpLegs : slLegs;
                const setList = side === 'tp' ? setTpLegs : setSlLegs;
                const leg = list[idx];
                if (!leg) return;

                const removeLocally = () => {
                  setList((prev) => {
                    const filtered = prev.filter((_, i) => i !== idx);
                    if (filtered.length === 0) {
                      return [
                        {
                          id: `${side}-${Date.now()}`,
                          price: '',
                          quantity: posQty > 0 ? String(posQty) : '',
                          percent: '',
                        },
                      ];
                    }
                    return filtered;
                  });
                };

                if (!leg.clientOrderId) {
                  removeLocally();
                  return;
                }

                const activeToken =
                  token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null));
                if (!activeToken) {
                  showToast('Please login first', 'error');
                  return;
                }

                try {
                  setCancelingTpSlLegId(leg.id);
                  const res = await cancelFuturesOrderByClientId(leg.clientOrderId, activeToken);
                  showToast(res.message || 'Order cancelled', 'success');
                  removeLocally();
                  if (side === 'tp') {
                    initialTpLegsRef.current = initialTpLegsRef.current.filter((_, i) => i !== idx);
                  } else {
                    initialSlLegsRef.current = initialSlLegsRef.current.filter((_, i) => i !== idx);
                  }
                  await Promise.all([loadPendingOrders(), loadOpenPositions()]);
                } catch (error: any) {
                  ApiResponseHandler({
                    error,
                    navigation,
                    onAuthExpired: logout,
                    showToast: (msg) => showToast(msg, 'error'),
                  });
                } finally {
                  setCancelingTpSlLegId(null);
                }
              };

              const totalTpQty = tpLegs.reduce(
                (acc, l) =>
                  acc +
                  (l.price.trim() !== '' || tpLegs.length > 1
                    ? Number(l.quantity.replace(/,/g, '').trim()) || 0
                    : 0),
                0,
              );
              const totalSlQty = slLegs.reduce(
                (acc, l) =>
                  acc +
                  (l.price.trim() !== '' || slLegs.length > 1
                    ? Number(l.quantity.replace(/,/g, '').trim()) || 0
                    : 0),
                0,
              );

              return (
                <>
                  <ScrollView
                    style={{ maxHeight: 360 }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled">
                    {/* Take Profit Block */}
                    <View style={styles.tpSlSectionBox}>
                      <View style={styles.tpSlHeaderRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.sheetInputLabel}>Take Profit</Text>
                          <Text
                            style={[
                              styles.tpSlQtyCounter,
                              totalTpQty > posQty + 1e-9 ? { color: '#F43F5E' } : null,
                            ]}>
                            {Number(totalTpQty.toFixed(6))}/{posQty} {baseUnit}
                          </Text>
                        </View>
                        {tpLegs.length < 10 && (
                          <TouchableOpacity
                            style={styles.tpSlAddLegBtn}
                            activeOpacity={0.75}
                            onPress={addTpLeg}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Text style={styles.tpSlAddLegText}>+ Add TP</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {tpLegs.map((leg, idx) => {
                        const pNum = Number(leg.price.replace(/,/g, '').trim());
                        const qNum = Number(leg.quantity.replace(/,/g, '').trim()) || posQty;
                        const estPnl =
                          Number.isFinite(pNum) && pNum > 0 && posEntry > 0 && qNum > 0
                            ? (isShort ? posEntry - pNum : pNum - posEntry) * qNum
                            : null;
                        const legMargin = posQty > 0 ? posMargin * (qNum / posQty) : posMargin;
                        const estRoe =
                          estPnl !== null && legMargin > 0 ? (estPnl / legMargin) * 100 : null;

                        return (
                          <View key={leg.id} style={styles.tpSlLegCard}>
                            <View style={styles.tpSlHeaderRow}>
                              <Text style={styles.tpSlLegTag}>TP #{idx + 1}</Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Text
                                  style={[
                                    styles.tpSlEstText,
                                    {
                                      color:
                                        estPnl === null
                                          ? '#71747A'
                                          : estPnl >= 0
                                            ? '#10B981'
                                            : '#F43F5E',
                                    },
                                  ]}>
                                  {estPnl !== null
                                    ? `${estPnl >= 0 ? '+' : '-'}${quoteSign}${Math.abs(estPnl).toFixed(2)}${
                                        estRoe !== null ? ` (${estRoe >= 0 ? '+' : ''}${estRoe.toFixed(1)}%)` : ''
                                      }`
                                    : 'Enter price or ROI %'}
                                </Text>
                                {(tpLegs.length > 1 || Boolean(leg.clientOrderId)) && (
                                  <TouchableOpacity
                                    disabled={cancelingTpSlLegId === leg.id}
                                    onPress={() => handleRemoveTpSlLeg('tp', idx)}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    {cancelingTpSlLegId === leg.id ? (
                                      <ActivityIndicator size="small" color="#F43F5E" />
                                    ) : (
                                      <X size={14} color="#F43F5E" />
                                    )}
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>

                            <View style={styles.tpSlDualRow}>
                              <View style={[styles.sheetInputRight, { flex: 1.4 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.price}
                                  onChangeText={(v) => updateTpLeg(idx, 'price', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="Price"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>{quoteUnit}</Text>
                              </View>
                              <View style={[styles.sheetInputRight, { flex: 1.1 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.quantity}
                                  onChangeText={(v) => updateTpLeg(idx, 'quantity', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="Qty"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>{baseUnit}</Text>
                              </View>
                              <View style={[styles.sheetInputRight, { flex: 0.85 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.percent}
                                  onChangeText={(v) => updateTpLeg(idx, 'percent', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="ROI"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>%</Text>
                              </View>
                            </View>

                            {idx === 0 && (
                              <View style={styles.tpSlPillsRow}>
                                {['10', '25', '50', '100', '150'].map((pct) => {
                                  const active = leg.percent === pct || leg.percent === `${pct}.0`;
                                  return (
                                    <TouchableOpacity
                                      key={`tp-${pct}`}
                                      style={[styles.tpSlPctPill, active && styles.tpSlPctPillActive]}
                                      activeOpacity={0.75}
                                      onPress={() => updateTpLeg(0, 'percent', pct)}
                                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                                      <Text
                                        style={[
                                          styles.tpSlPctPillText,
                                          active && styles.tpSlPctPillTextActive,
                                        ]}>
                                        +{pct}%
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>

                    {/* Stop Loss Block */}
                    <View style={styles.tpSlSectionBox}>
                      <View style={styles.tpSlHeaderRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.sheetInputLabel}>Stop Loss</Text>
                          <Text
                            style={[
                              styles.tpSlQtyCounter,
                              totalSlQty > posQty + 1e-9 ? { color: '#F43F5E' } : null,
                            ]}>
                            {Number(totalSlQty.toFixed(6))}/{posQty} {baseUnit}
                          </Text>
                        </View>
                        {slLegs.length < 10 && (
                          <TouchableOpacity
                            style={styles.tpSlAddLegBtn}
                            activeOpacity={0.75}
                            onPress={addSlLeg}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Text style={styles.tpSlAddLegText}>+ Add SL</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {slLegs.map((leg, idx) => {
                        const pNum = Number(leg.price.replace(/,/g, '').trim());
                        const qNum = Number(leg.quantity.replace(/,/g, '').trim()) || posQty;
                        const estPnl =
                          Number.isFinite(pNum) && pNum > 0 && posEntry > 0 && qNum > 0
                            ? (isShort ? posEntry - pNum : pNum - posEntry) * qNum
                            : null;
                        const legMargin = posQty > 0 ? posMargin * (qNum / posQty) : posMargin;
                        const estRoe =
                          estPnl !== null && legMargin > 0 ? (estPnl / legMargin) * 100 : null;

                        return (
                          <View key={leg.id} style={styles.tpSlLegCard}>
                            <View style={styles.tpSlHeaderRow}>
                              <Text style={styles.tpSlLegTag}>SL #{idx + 1}</Text>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Text
                                  style={[
                                    styles.tpSlEstText,
                                    {
                                      color:
                                        estPnl === null
                                          ? '#71747A'
                                          : estPnl >= 0
                                            ? '#10B981'
                                            : '#F43F5E',
                                    },
                                  ]}>
                                  {estPnl !== null
                                    ? `${estPnl >= 0 ? '+' : '-'}${quoteSign}${Math.abs(estPnl).toFixed(2)}${
                                        estRoe !== null ? ` (${estRoe >= 0 ? '+' : ''}${estRoe.toFixed(1)}%)` : ''
                                      }`
                                    : 'Enter price or Loss %'}
                                </Text>
                                {(slLegs.length > 1 || Boolean(leg.clientOrderId)) && (
                                  <TouchableOpacity
                                    disabled={cancelingTpSlLegId === leg.id}
                                    onPress={() => handleRemoveTpSlLeg('sl', idx)}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    {cancelingTpSlLegId === leg.id ? (
                                      <ActivityIndicator size="small" color="#F43F5E" />
                                    ) : (
                                      <X size={14} color="#F43F5E" />
                                    )}
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>

                            <View style={styles.tpSlDualRow}>
                              <View style={[styles.sheetInputRight, { flex: 1.4 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.price}
                                  onChangeText={(v) => updateSlLeg(idx, 'price', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="Price"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>{quoteUnit}</Text>
                              </View>
                              <View style={[styles.sheetInputRight, { flex: 1.1 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.quantity}
                                  onChangeText={(v) => updateSlLeg(idx, 'quantity', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="Qty"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>{baseUnit}</Text>
                              </View>
                              <View style={[styles.sheetInputRight, { flex: 0.85 }]}>
                                <TextInput
                                  style={styles.sheetTextInput}
                                  value={leg.percent}
                                  onChangeText={(v) => updateSlLeg(idx, 'percent', v)}
                                  keyboardType="numeric"
                                  selectTextOnFocus
                                  placeholder="Loss"
                                  placeholderTextColor="#71747A"
                                />
                                <Text style={styles.sheetCurrencyText}>%</Text>
                              </View>
                            </View>

                            {idx === 0 && (
                              <View style={styles.tpSlPillsRow}>
                                {['10', '25', '50', '75'].map((pct) => {
                                  const active = leg.percent === pct || leg.percent === `${pct}.0`;
                                  return (
                                    <TouchableOpacity
                                      key={`sl-${pct}`}
                                      style={[styles.tpSlPctPill, active && styles.tpSlPctPillActiveRed]}
                                      activeOpacity={0.75}
                                      onPress={() => updateSlLeg(0, 'percent', pct)}
                                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                                      <Text
                                        style={[
                                          styles.tpSlPctPillText,
                                          active && styles.tpSlPctPillTextActiveRed,
                                        ]}>
                                        -{pct}%
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>

                  <Text style={[styles.sheetSubDescription, { marginTop: 6, marginBottom: 12 }]}>
                    Split TP/SL: set up to 10 TP and 10 SL legs (total qty ≤ {posQty} {baseUnit}).
                  </Text>
                  <View style={styles.sheetButtonsRow}>
                    <TouchableOpacity
                      style={styles.sheetCancelBtn}
                      activeOpacity={0.8}
                      onPress={() => setActivePositionModal(null)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.shareCopyBtn,
                        positionActionLoading && { opacity: 0.6 },
                      ]}
                      activeOpacity={0.8}
                      disabled={positionActionLoading}
                      onPress={handleSaveTpSl}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {positionActionLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.shareCopyBtnText}>Save TP / SL</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}

            {/* 6. Add / Reduce Margin & Auto Top-Up Content */}
            {activePositionModal === 'add_margin' && (() => {
              const quoteUnit = selectedPosition?.quoteAsset || 'USDT';
              const currentMargin = selectedPosition?.raw?.margin ?? 0;
              const parsedAmount = Number(marginToAdd.replace(/,/g, '').trim());
              const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
              const projectedMargin =
                marginActionMode === 'add'
                  ? currentMargin + validAmount
                  : Math.max(0, currentMargin - validAmount);
              const isIsolated = selectedPosition?.marginMode === 'ISOLATED';

              return (
                <>
                  {/* Add / Reduce Toggle */}
                  <View style={styles.sizePillsRow}>
                    <TouchableOpacity
                      style={[
                        styles.sizePill,
                        marginActionMode === 'add' && styles.sizePillActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => setMarginActionMode('add')}
                      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}>
                      <Text
                        style={[
                          styles.sizePillText,
                          marginActionMode === 'add' && styles.sizePillTextActive,
                        ]}>
                        Add Margin
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.sizePill,
                        marginActionMode === 'reduce' && styles.sizePillActive,
                      ]}
                      activeOpacity={0.8}
                      onPress={() => setMarginActionMode('reduce')}
                      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}>
                      <Text
                        style={[
                          styles.sizePillText,
                          marginActionMode === 'reduce' && styles.sizePillTextActive,
                        ]}>
                        Reduce Margin
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Amount Input Box */}
                  <View style={styles.sheetInputRow}>
                    <Text style={styles.sheetInputLabel}>
                      {marginActionMode === 'add' ? 'Add amount' : 'Reduce amount'}
                    </Text>
                    <View style={styles.sheetInputRight}>
                      <TextInput
                        style={styles.sheetTextInput}
                        value={marginToAdd}
                        onChangeText={setMarginToAdd}
                        keyboardType="numeric"
                        selectTextOnFocus
                        placeholder="0.00"
                        placeholderTextColor="#71747A"
                      />
                      <Text style={styles.sheetCurrencyText}>{quoteUnit}</Text>
                    </View>
                  </View>

                  {/* Quick Amount Pills */}
                  <View style={[styles.tpSlPillsRow, { marginBottom: 12 }]}>
                    {['5', '10', '25', '50'].map((amt) => {
                      const active = marginToAdd === amt;
                      return (
                        <TouchableOpacity
                          key={`margin-${amt}`}
                          style={[styles.tpSlPctPill, active && styles.tpSlPctPillActive]}
                          activeOpacity={0.75}
                          onPress={() => setMarginToAdd(amt)}
                          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                          <Text
                            style={[
                              styles.tpSlPctPillText,
                              active && styles.tpSlPctPillTextActive,
                            ]}>
                            {amt} {quoteUnit}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Margin Preview & Mode Notice */}
                  <Text style={styles.sheetSubDescription}>
                    {!isIsolated
                      ? 'Note: Margin can only be added to or removed from an Isolated position.'
                      : `Current Margin: ${currentMargin.toFixed(2)} ${quoteUnit} → New Margin: ${projectedMargin.toFixed(2)} ${quoteUnit}`}
                  </Text>

                  {/* Auto Top-Up Toggle Row */}
                  {selectedPosition?.positionId && (
                    <View style={styles.autoTopUpRow}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.autoTopUpRowTitle}>Auto Top-Up Margin</Text>
                        <Text style={styles.autoTopUpRowSub}>
                          Automatically add margin when close to liquidation
                        </Text>
                      </View>
                      <Switch
                        value={Boolean(selectedPosition.autoTopUp)}
                        disabled={autoTopUpLoadingId === selectedPosition.id}
                        onValueChange={(val) => handleToggleAutoTopUp(selectedPosition, val)}
                        trackColor={{ false: '#3A3C42', true: '#3E63DD' }}
                        thumbColor="#FFFFFF"
                      />
                    </View>
                  )}

                  <View style={styles.sheetButtonsRow}>
                    <TouchableOpacity
                      style={styles.sheetCancelBtn}
                      activeOpacity={0.8}
                      onPress={() => setActivePositionModal(null)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.shareCopyBtn,
                        positionActionLoading && { opacity: 0.6 },
                      ]}
                      activeOpacity={0.8}
                      disabled={positionActionLoading}
                      onPress={handleMarginChange}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {positionActionLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.shareCopyBtnText}>
                          {marginActionMode === 'add' ? 'Add' : 'Reduce'} {marginToAdd || 0} {quoteUnit}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}

          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </KeyboardAvoidingView>
      </Modal>

      {/* ======================================================== */}
      {/* 5. CANCEL ORDER CONFIRMATION MODAL (Screenshot 1 Match)  */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={cancelOrderModalVisible}
        animationType="slide"
        onRequestClose={() => setCancelOrderModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setCancelOrderModalVisible(false)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}/>
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Cancel order</Text>
              <TouchableOpacity
                onPress={() => setCancelOrderModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetDescription}>
              The pending order will be removed from the book.
            </Text>
            {selectedPendingOrder && (
              <Text style={styles.sheetSubDescription}>
                {selectedPendingOrder.symbol} · Price {selectedPendingOrder.price} · mark{' '}
                {selectedPendingOrder.mark}
              </Text>
            )}

            <View style={styles.sheetButtonsRow}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                activeOpacity={0.8}
                onPress={() => setCancelOrderModalVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sheetDestructiveBtn,
                  positionActionLoading && { opacity: 0.6 },
                ]}
                activeOpacity={0.8}
                disabled={positionActionLoading}
                onPress={handleCancelSingleOrder}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {positionActionLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetDestructiveBtnText}>Cancel order</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 5b. EDIT / MODIFY PENDING ORDER MODAL                    */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={editOrderModalVisible}
        animationType="slide"
        onRequestClose={() => setEditOrderModalVisible(false)}>
        <KeyboardAvoidingView
          style={styles.bottomSheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setEditOrderModalVisible(false)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}/>
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Modify order</Text>
              <TouchableOpacity
                onPress={() => setEditOrderModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            {selectedPendingOrder && (() => {
              const rawOrd = selectedPendingOrder.raw;
              const ordType = String(rawOrd?.type || '').toUpperCase();
              const showPriceField = ordType === 'LIMIT' || ordType === 'STOP_LIMIT';
              const showStopField =
                ordType === 'STOP_MARKET' ||
                ordType === 'STOP_LIMIT' ||
                rawOrd?.stopPrice !== undefined;
              const quoteUnit =
                rawOrd?.quoteAsset ||
                (selectedPendingOrder.symbol.endsWith('INR') ? 'INR' : 'USDT');
              const baseUnit =
                rawOrd?.baseAsset ||
                selectedPendingOrder.symbol.replace(/(USDT|INR|USD|BUSD|USDC)$/i, '') ||
                'QTY';

              return (
                <>
                  <Text style={styles.sheetDescription}>
                    Update price, trigger price, or quantity for this open order.
                  </Text>
                  <Text style={styles.sheetSubDescription}>
                    {selectedPendingOrder.symbol} · {selectedPendingOrder.side} ·{' '}
                    {selectedPendingOrder.type}
                  </Text>

                  {showPriceField && (
                    <View style={styles.sheetInputRow}>
                      <Text style={styles.sheetInputLabel}>Limit Price</Text>
                      <View style={styles.sheetInputRight}>
                        <TextInput
                          style={styles.sheetTextInput}
                          value={editOrderPrice}
                          onChangeText={setEditOrderPrice}
                          keyboardType="numeric"
                          selectTextOnFocus
                          placeholder="Enter limit price"
                          placeholderTextColor="#71747A"
                        />
                        <Text style={styles.sheetCurrencyText}>{quoteUnit}</Text>
                      </View>
                    </View>
                  )}

                  {showStopField && (
                    <View style={styles.sheetInputRow}>
                      <Text style={styles.sheetInputLabel}>Trigger Price</Text>
                      <View style={styles.sheetInputRight}>
                        <TextInput
                          style={styles.sheetTextInput}
                          value={editOrderStopPrice}
                          onChangeText={setEditOrderStopPrice}
                          keyboardType="numeric"
                          selectTextOnFocus
                          placeholder="Enter trigger price"
                          placeholderTextColor="#71747A"
                        />
                        <Text style={styles.sheetCurrencyText}>{quoteUnit}</Text>
                      </View>
                    </View>
                  )}

                  <View style={styles.sheetInputRow}>
                    <Text style={styles.sheetInputLabel}>Quantity</Text>
                    <View style={styles.sheetInputRight}>
                      <TextInput
                        style={styles.sheetTextInput}
                        value={editOrderQuantity}
                        onChangeText={setEditOrderQuantity}
                        keyboardType="numeric"
                        selectTextOnFocus
                        placeholder="Enter quantity"
                        placeholderTextColor="#71747A"
                      />
                      <Text style={styles.sheetCurrencyText}>{baseUnit}</Text>
                    </View>
                  </View>

                  <View style={styles.sheetButtonsRow}>
                    <TouchableOpacity
                      style={styles.sheetCancelBtn}
                      activeOpacity={0.8}
                      onPress={() => setEditOrderModalVisible(false)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.shareCopyBtn,
                        positionActionLoading && { opacity: 0.6 },
                      ]}
                      activeOpacity={0.8}
                      disabled={positionActionLoading}
                      onPress={handleEditPendingOrder}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      {positionActionLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.shareCopyBtnText}>Save changes</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </KeyboardAvoidingView>
      </Modal>

      {/* ======================================================== */}
      {/* 5c. ORDER DETAILS MODAL (POST /futures/orders/lookup)    */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={orderDetailModalVisible}
        animationType="slide"
        onRequestClose={() => setOrderDetailModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setOrderDetailModalVisible(false)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}/>
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Order details</Text>
              <TouchableOpacity
                onPress={() => setOrderDetailModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            {orderDetailLoading && (
              <View style={{ paddingVertical: 12, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={isDark ? '#FFFFFF' : '#0F0F12'} />
              </View>
            )}

            {selectedPendingOrder && (() => {
              const d = orderDetailData || {};
              const rows: Array<{ label: string; value: string }> = [
                { label: 'Symbol', value: String(d.symbol || selectedPendingOrder.symbol || '—') },
                {
                  label: 'Side / Type',
                  value: `${String(d.side || selectedPendingOrder.side || '—')} · ${String(
                    d.subType || d.type || selectedPendingOrder.type || '—',
                  )}`,
                },
                { label: 'Status', value: String(d.status || 'OPEN') },
                {
                  label: 'Quantity',
                  value: `${d.filledQuantity ?? 0} / ${d.quantity ?? selectedPendingOrder.raw?.quantity ?? '—'}`,
                },
                {
                  label: 'Price',
                  value:
                    d.price != null && Number(d.price) > 0
                      ? String(d.price)
                      : selectedPendingOrder.orderPriceDisplay,
                },
                ...(d.stopPrice != null && Number(d.stopPrice) > 0
                  ? [{ label: 'Trigger Price', value: String(d.stopPrice) }]
                  : []),
                ...(d.avgPrice != null && Number(d.avgPrice) > 0
                  ? [{ label: 'Avg Price', value: String(d.avgPrice) }]
                  : []),
                {
                  label: 'Wallet',
                  value: String(d.marginAsset || selectedPendingOrder.marginAsset || 'INR'),
                },
                {
                  label: 'Client Order ID',
                  value: String(
                    d.clientOrderId ||
                      selectedPendingOrder.clientOrderId ||
                      selectedPendingOrder.id ||
                      '—',
                  ),
                },
              ];

              return (
                <View style={{ gap: 8, marginTop: 4 }}>
                  {rows.map((r) => (
                    <View
                      key={r.label}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingVertical: 4,
                      }}>
                      <Text style={styles.posMetricLabel}>{r.label}</Text>
                      <Text
                        style={[styles.posMetricValue, { maxWidth: '64%', textAlign: 'right' }]}
                        numberOfLines={1}
                        ellipsizeMode="middle">
                        {r.value}
                      </Text>
                    </View>
                  ))}
                  <TouchableOpacity
                    style={[styles.sheetCancelBtn, { marginTop: 10 }]}
                    activeOpacity={0.8}
                    onPress={() => setOrderDetailModalVisible(false)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.sheetCancelBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 6. CLOSE ALL POSITIONS CONFIRMATION MODAL                */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={closeAllModalVisible}
        animationType="slide"
        onRequestClose={() => setCloseAllModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setCloseAllModalVisible(false)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}/>
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Close all positions</Text>
              <TouchableOpacity
                onPress={() => setCloseAllModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sizePillsRow}>
              <TouchableOpacity
                style={[styles.sizePill, !closeAllWalletsScope && styles.sizePillActive]}
                activeOpacity={0.8}
                onPress={() => setCloseAllWalletsScope(false)}
                hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}>
                <Text
                  style={[
                    styles.sizePillText,
                    !closeAllWalletsScope && styles.sizePillTextActive,
                  ]}>
                  {pendingMarginAsset} Wallet
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sizePill, closeAllWalletsScope && styles.sizePillActive]}
                activeOpacity={0.8}
                onPress={() => setCloseAllWalletsScope(true)}
                hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}>
                <Text
                  style={[
                    styles.sizePillText,
                    closeAllWalletsScope && styles.sizePillTextActive,
                  ]}>
                  All Wallets
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetDescription}>
              {closeAllWalletsScope
                ? 'Closes all open positions across both INR and USDT wallets at market price.'
                : `Closes ${positions.length} open ${pendingMarginAsset}-wallet positions (${positions.map((p) => p.symbol).join(', ')}) at the current market price.`}
            </Text>
            <Text style={styles.sheetSubDescription}>
              {(() => {
                const totalPnl = positions.reduce((sum, p) => sum + (p.rawUnrealizedPnl || 0), 0);
                const sign = positions.some((p) => p.quoteAsset === 'USDT') || pendingMarginAsset === 'USDT' ? '$' : '₹';
                return `Estimated net PnL ${totalPnl >= 0 ? '+' : '-'}${sign}${Math.abs(totalPnl).toFixed(2)}. This cannot be undone.`;
              })()}
            </Text>

            <View style={styles.sheetButtonsRow}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                activeOpacity={0.8}
                onPress={() => setCloseAllModalVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sheetDestructiveBtn,
                  (positionActionLoading || positions.length === 0) && { opacity: 0.6 },
                ]}
                activeOpacity={0.8}
                disabled={positionActionLoading || positions.length === 0}
                onPress={handleCloseAllPositions}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {positionActionLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetDestructiveBtnText}>
                    Close all ({positions.length})
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 7. CANCEL ALL OPEN ORDERS CONFIRMATION MODAL             */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={cancelAllOrdersModalVisible}
        animationType="slide"
        onRequestClose={() => setCancelAllOrdersModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setCancelAllOrdersModalVisible(false)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Cancel all open orders</Text>
              <TouchableOpacity
                onPress={() => setCancelAllOrdersModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sizePillsRow}>
              <TouchableOpacity
                style={[styles.sizePill, !cancelAllWalletsScope && styles.sizePillActive]}
                activeOpacity={0.8}
                onPress={() => setCancelAllWalletsScope(false)}
                hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}>
                <Text
                  style={[
                    styles.sizePillText,
                    !cancelAllWalletsScope && styles.sizePillTextActive,
                  ]}>
                  {pendingMarginAsset} Wallet
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sizePill, cancelAllWalletsScope && styles.sizePillActive]}
                activeOpacity={0.8}
                onPress={() => setCancelAllWalletsScope(true)}
                hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}>
                <Text
                  style={[
                    styles.sizePillText,
                    cancelAllWalletsScope && styles.sizePillTextActive,
                  ]}>
                  All Wallets
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetDescription}>
              {cancelAllWalletsScope
                ? 'Cancels all open orders across both INR and USDT wallets.'
                : `Cancels ${pendingOrders.length} open ${pendingMarginAsset}-wallet orders.`}
            </Text>
            <Text style={styles.sheetSubDescription}>
              This action cannot be undone.
            </Text>

            <View style={styles.sheetButtonsRow}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                activeOpacity={0.8}
                onPress={() => setCancelAllOrdersModalVisible(false)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.sheetCancelBtnText}>Keep orders</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sheetDestructiveBtn,
                  positionActionLoading && { opacity: 0.6 },
                ]}
                activeOpacity={0.8}
                disabled={positionActionLoading}
                onPress={handleCancelAllOrders}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {positionActionLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetDestructiveBtnText}>
                    Cancel all ({pendingOrders.length})
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
          <AuthToast message={toastMessage} variant={toastVariant} />
        </View>
      </Modal>

    </SafeAreaView >
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 12,
    },
    screenTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.5,
    },
    scrollContent: {
      paddingHorizontal: 16,
    },

    // TODAY'S PNL CARD
    pnlCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    pnlTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    pnlLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    pnlLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    moreBtn: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -6,
    },
    pnlValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginTop: 2,
    },
    pnlValue: {
      color: colors.pos || '#00BD84',
      fontSize: 32,
      fontWeight: '800',
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
    },
    pnlPercent: {
      color: colors.pos || '#00BD84',
      fontSize: 14,
      fontWeight: '700',
      marginLeft: 8,
      marginBottom: 2,
      fontVariant: ['tabular-nums'],
    },

    // ANCHORED DROPDOWN MENUS (Fixed overlay)
    anchoredPnlMenu: {
      position: 'absolute',
      width: 140,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    anchoredOrderMenu: {
      position: 'absolute',
      width: 140,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    anchoredPositionMenu: {
      position: 'absolute',
      width: 160,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    menuItem: {
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    menuItemTextRed: {
      color: '#F43F5E',
      fontSize: 13,
      fontWeight: '600',
    },
    menuItemTextWhite: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13,
      fontWeight: '500',
    },
    menuItemDivider: {
      height: 1,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.06)',
    },

    // ALERTS
    liqAlertCard: {
      backgroundColor: isDark ? 'rgba(242, 85, 90, 0.14)' : 'rgba(242, 85, 90, 0.10)',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(242, 85, 90, 0.25)' : 'transparent',
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
    },
    liqAlertText: {
      flex: 1,
      color: isDark ? '#F2F3F5' : '#16171B',
      fontSize: 12.5,
      fontWeight: '500',
      marginRight: 8,
    },
    liqAlertBold: {
      color: colors.neg || '#F24E53',
      fontWeight: '700',
    },
    slAlertCard: {
      backgroundColor: isDark ? 'rgba(245, 196, 81, 0.14)' : 'rgba(245, 196, 81, 0.14)',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(245, 196, 81, 0.25)' : 'transparent',
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
    },
    slAlertText: {
      flex: 1,
      color: isDark ? '#F2F3F5' : '#16171B',
      fontSize: 12.5,
      fontWeight: '500',
      marginRight: 8,
    },
    slAlertBold: {
      color: isDark ? '#FBBF24' : '#D97706',
      fontWeight: '700',
    },
    alertActionBtn: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      borderRadius: 7,
      height: 28,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 1.5,
      elevation: isDark ? 0 : 1,
    },
    alertActionBtnText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '700',
    },
    alertCloseBtn: {
      width: 26,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 4,
    },

    // SEGMENTED TABS
    segmentContainer: {
      flexDirection: 'row',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F4F5F7',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'transparent' : 'rgba(22, 23, 27, 0.06)',
      padding: 4,
      marginBottom: 14,
    },
    segmentTab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 9,
    },
    segmentTabActive: {
      backgroundColor: isDark ? (colors.bg2 || '#22242B') : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.06,
      shadowRadius: 3,
      elevation: isDark ? 0 : 2,
    },
    segmentTabText: {
      color: colors.text3 || '#71747A',
      fontSize: 13,
      fontWeight: '600',
    },
    segmentTabTextActive: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '700',
    },
    badgePill: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#E5E7EB',
      borderRadius: 10,
      paddingHorizontal: 6,
      paddingVertical: 1,
      marginLeft: 6,
    },
    badgePillActive: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
    },
    badgeText: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#4B5563',
      fontSize: 11,
      fontWeight: '700',
    },
    badgeTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
    },

    // LIST & CARDS
    itemsList: {
      gap: 10,
      marginBottom: 14,
    },
    emptyState: {
      paddingVertical: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: colors.text3 || '#71747A',
      fontSize: 14,
    },
    card: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    itemHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    itemHeaderLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      rowGap: 4,
      marginRight: 6,
    },
    itemSymbol: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    posSideBadge: {
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      marginLeft: 8,
    },
    longBadge: {
      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.12)',
    },
    posSideBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    longBadgeText: {
      color: isDark ? '#10B981' : '#059669',
      fontSize: 11,
      fontWeight: '700',
    },
    shortBadge: {
      backgroundColor: isDark ? 'rgba(244, 63, 94, 0.15)' : 'rgba(244, 63, 94, 0.12)',
    },
    shortBadgeText: {
      color: isDark ? '#F43F5E' : '#E11D48',
      fontSize: 11,
      fontWeight: '700',
    },
    itemHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    itemPnl: {
      fontSize: 15,
      fontWeight: '700',
    },
    itemMoreBtn: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -10,
      marginLeft: 4,
    },
    itemPriceRow: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#525866'),
      fontSize: 12,
      marginTop: 8,
      fontWeight: '500',
    },
    itemBottomRow: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    itemTpSl: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 4,
    },
    riskBarWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    riskTrack: {
      width: 70,
      height: 4,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 2,
      overflow: 'hidden',
    },
    riskFill: {
      height: '100%',
      borderRadius: 2,
    },
    riskText: {
      fontSize: 11,
      fontWeight: '600',
      marginLeft: 6,
    },

    // SUMMARY CARD
    summaryCard: {
      flexDirection: 'row',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      justifyContent: 'space-between',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    summaryCol: {
      width: '47%',
      gap: 6,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
    },
    summaryValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 11.5,
      fontWeight: '600',
    },

    // BOTTOM SHEETS & POPUP DIALOGS
    bottomSheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    backdropTouchArea: {
      ...StyleSheet.absoluteFill,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.15)',
      alignSelf: 'center',
      marginBottom: 16,
    },
    bottomSheetContainer: {
      width: '100%',
      backgroundColor: isDark ? '#121316' : '#FFFFFF',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      paddingHorizontal: 20,
      paddingTop: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -10 },
      shadowOpacity: isDark ? 0.5 : 0.15,
      shadowRadius: 20,
      elevation: 20,
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    sheetTitle: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 19,
      fontWeight: '700',
    },
    sheetSubtitle: {
      color: isDark ? '#8E929B' : '#71747A',
      fontSize: 13,
      lineHeight: 18,
      marginTop: 4,
      marginBottom: 16,
    },
    sheetCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetDescription: {
      color: isDark ? '#FFFFFF' : '#71747A',
      fontSize: 13,
      lineHeight: 18,
      marginBottom: 6,
    },
    sheetSubDescription: {
      color: isDark ? '#8E929B' : '#16171B',
      fontSize: 12.5,
      lineHeight: 17,
      marginBottom: 20,
    },

    // POSITION INFO BOX (Seen in all 6 screenshots!)
    sheetPosInfoBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: isDark ? '#1F2026' : '#F4F5F7',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      paddingVertical: 10,
      paddingHorizontal: 14,
      marginBottom: 16,
    },
    sheetPosInfoCol: {
      flex: 1,
    },
    sheetPosInfoLabel: {
      color: '#71747A',
      fontSize: 11,
      marginBottom: 3,
    },
    sheetPosInfoValue: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13,
      fontWeight: '700',
    },

    // SIZE PILLS (Close at market & limit)
    sheetFieldLabel: {
      color: '#71747A',
      fontSize: 11.5,
      fontWeight: '600',
      marginBottom: 8,
    },
    sizePillsRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    sizePill: {
      flex: 1,
      height: 38,
      backgroundColor: isDark ? '#1E2026' : '#F4F5F7',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sizePillActive: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    sizePillText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '600',
    },
    sizePillTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '700',
    },

    // INPUT BOXES (Limit price, TP/SL, Margin)
    sheetInputRow: {
      minHeight: 54,
      backgroundColor: isDark ? '#181A20' : '#F4F5F7',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 12,
    },
    sheetInputLabel: {
      color: isDark ? '#A2A6B0' : '#525866',
      fontSize: 12.5,
      fontWeight: '600',
      minWidth: 78,
    },
    sheetInputRight: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#0F1115' : '#FFFFFF',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(22, 23, 27, 0.16)',
      paddingHorizontal: 10,
      height: 40,
    },
    sheetTextInput: {
      flex: 1,
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'left',
      paddingVertical: 6,
    },
    sheetCurrencyText: {
      color: '#71747A',
      fontSize: 12,
      fontWeight: '700',
      marginLeft: 8,
    },

    // BUTTONS
    sheetButtonsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    sheetCancelBtn: {
      flex: 1,
      height: 48,
      backgroundColor: isDark ? '#1C1E23' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.14)',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetCancelBtnText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 14,
      fontWeight: '600',
    },
    sheetDestructiveBtn: {
      flex: 1.3,
      height: 48,
      backgroundColor: '#E53E3E',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetDestructiveBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },

    // SHARE PNL CARD & BUTTONS
    shareGradientCard: {
      width: '100%',
      backgroundColor: '#255BF0',
      borderRadius: 14,
      overflow: 'hidden',
      paddingVertical: 20,
      paddingHorizontal: 20,
      position: 'relative',
    },
    shareContent: {
      position: 'relative',
      zIndex: 2,
      gap: 10,
    },
    shareCardHeader: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      fontWeight: '500',
    },
    shareCardBigPercent: {
      color: '#FFFFFF',
      fontSize: 34,
      fontWeight: '700',
      letterSpacing: -0.5,
      marginVertical: 2,
    },
    shareCardFooter: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      fontWeight: '500',
    },
    shareNoteText: {
      color: isDark ? '#8E929B' : '#71747A',
      fontSize: 12.5,
      lineHeight: 18,
      marginTop: 16,
      marginBottom: 20,
    },
    shareCopyBtn: {
      flex: 1,
      height: 48,
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shareCopyBtnText: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    pendingFilterBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
      gap: 8,
    },
    pendingFilterChips: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingRight: 4,
    },
    pendingFilterChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    pendingFilterChipActive: {
      backgroundColor: colors.accent || '#3E63DD',
      borderColor: colors.accent || '#3E63DD',
    },
    pendingFilterChipText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 11,
      fontWeight: '600',
    },
    pendingFilterChipTextActive: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
    pendingFilterRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    pendingMetaChip: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22, 23, 27, 0.10)',
    },
    pendingMetaChipText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 11,
      fontWeight: '700',
    },
    perpTag: {
      marginLeft: 6,
      paddingHorizontal: 5,
      paddingVertical: 1.5,
      borderRadius: 4,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F3F4F6',
    },
    perpTagText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#4B5563'),
      fontSize: 9.5,
      fontWeight: '700',
    },
    itemRoeText: {
      fontSize: 11,
      fontWeight: '600',
      marginTop: 1,
    },
    posMetricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
      rowGap: 10,
    },
    posMetricCell: {
      width: '33.33%',
    },
    posMetricLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10.5,
      fontWeight: '500',
      marginBottom: 2,
    },
    posMetricValue: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 12.5,
      fontWeight: '700',
    },
    posMetricSub: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      marginTop: 1,
    },
    posTpSlRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 8,
    },
    autoTopUpBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      borderRadius: 6,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.08)',
    },
    autoTopUpBadgeActive: {
      backgroundColor: 'rgba(62, 99, 221, 0.16)',
      borderColor: 'rgba(62, 99, 221, 0.4)',
    },
    autoTopUpText: {
      color: colors.accent || '#3E63DD',
      fontSize: 10,
      fontWeight: '700',
    },
    autoTopUpRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: isDark ? '#181A20' : '#F4F5F7',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.1)',
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 14,
    },
    autoTopUpRowTitle: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13,
      fontWeight: '700',
    },
    autoTopUpRowSub: {
      color: '#71747A',
      fontSize: 11,
      marginTop: 2,
    },
    posQuickActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    posQuickBtn: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.07)' : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    posQuickBtnText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 11.5,
      fontWeight: '600',
    },
    posQuickBtnDanger: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(244, 63, 94, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.28)',
    },
    posQuickBtnDangerText: {
      color: '#F43F5E',
      fontSize: 11.5,
      fontWeight: '700',
    },
    cancelAllChip: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: 'rgba(244, 63, 94, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.30)',
    },
    cancelAllChipText: {
      color: '#F43F5E',
      fontSize: 11,
      fontWeight: '700',
    },
    tpSlSectionBox: {
      backgroundColor: isDark ? '#181A20' : '#F4F5F7',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      padding: 12,
      marginBottom: 12,
      gap: 8,
    },
    tpSlHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    tpSlEstText: {
      fontSize: 11.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    tpSlDualRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    tpSlPillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    tpSlPctPill: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    tpSlPctPillActive: {
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
      borderColor: '#10B981',
    },
    tpSlPctPillActiveRed: {
      backgroundColor: 'rgba(244, 63, 94, 0.16)',
      borderColor: '#F43F5E',
    },
    tpSlPctPillText: {
      color: isDark ? '#A2A6B0' : '#525866',
      fontSize: 11,
      fontWeight: '700',
    },
    tpSlPctPillTextActive: {
      color: '#10B981',
    },
    tpSlPctPillTextActiveRed: {
      color: '#F43F5E',
    },
    tpSlQtyCounter: {
      color: '#71747A',
      fontSize: 11,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    tpSlAddLegBtn: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: 'rgba(62, 99, 221, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(62, 99, 221, 0.35)',
    },
    tpSlAddLegText: {
      color: colors.accent || '#3E63DD',
      fontSize: 11,
      fontWeight: '700',
    },
    tpSlLegCard: {
      gap: 6,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.06)',
    },
    tpSlLegTag: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 11,
      fontWeight: '700',
    },
  });
