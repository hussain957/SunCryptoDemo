import React, { useState, useEffect, useRef, useMemo } from 'react';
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
import AuthModal from '../components/AuthModal';
import BinanceChart from '../components/BinanceChart';
import { useAuth } from '../context/AuthContext';
import {
  fetchOrderBook,
  fetchTicker,
  fetchFunding,
  fetchContractDetails,
  fetchAvailableSymbols,
  fetchContracts,
  fetchTickersBatch,
  fetchOpenInterest,
  FuturesWebSocket,
  MultiTickerWebSocket,
  OrderBookLevel,
  TickerData,
  FundingData,
  formatSymbolPrice,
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
  hint: string;
}

const ORDER_TYPES: OrderTypeConfig[] = [
  { label: 'Limit', hint: 'Buy or sell at your price or better.' },
  { label: 'Market', hint: 'Fills right away at the best available price.' },
  { label: 'Maker Only', hint: 'Only adds liquidity — cancelled if it would fill instantly. Pays maker fees.' },
  { label: 'Stop Limit', hint: 'When the stop price is hit, a limit order is placed.' },
  { label: 'Stop Market', hint: 'When the stop price is hit, a market order is placed.' },
  { label: 'Trailing Stop', hint: 'The stop follows price by the trail amount and fires when price reverses.' },
  { label: 'Take Profit Market', hint: 'When the trigger price is hit, closes at market.' },
  { label: 'Take Profit Limit', hint: 'When the trigger price is hit, a limit order is placed.' },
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
  const { isLoggedIn } = useAuth();

  const { activeSymbol, setActiveSymbol } = useMarket();
  const currentSymbol = activeSymbol || 'SUIUSDT';
  const setCurrentSymbol = setActiveSymbol;

  // Chart & Display states
  const [showChart, setShowChart] = useState(true);
  const [isChartFullScreen, setIsChartFullScreen] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState('15m');
  const [isFavorite, setIsFavorite] = useState(false);
  const [pageScrollEnabled, setPageScrollEnabled] = useState(true);

  // Symbol modal state
  const [symbolModalVisible, setSymbolModalVisible] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [allSymbols, setAllSymbols] = useState<SymbolItem[]>([]);
  const [marketTickers, setMarketTickers] = useState<Record<string, TickerData>>({});
  const marketWsRef = useRef<MultiTickerWebSocket | null>(null);

  // Order Form states
  const [orderSide, setOrderSide] = useState<'Buy' | 'Sell'>('Buy');
  const [orderType, setOrderType] = useState('Limit');
  const [orderTypeModalVisible, setOrderTypeModalVisible] = useState(false);

  const [limitPrice, setLimitPrice] = useState('');
  const [triggerPrice, setTriggerPrice] = useState('');
  const [orderSize, setOrderSize] = useState('0.02');
  const [leverage, setLeverage] = useState(21);
  const [leverageModalVisible, setLeverageModalVisible] = useState(false);

  const [tpSlEnabled, setTpSlEnabled] = useState(true);
  const [tpPrice, setTpPrice] = useState('85,009.26');
  const [slPrice, setSlPrice] = useState('80,539.44');
  const [reduceOnly, setReduceOnly] = useState(false);
  const [postOnly, setPostOnly] = useState(false);

  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);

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

  // Load contract list & symbols
  useEffect(() => {
    fetchContracts().then((contracts) => {
      let mapped: SymbolItem[] = [];
      if (contracts && contracts.length > 0) {
        mapped = contracts.map((c) => ({
          symbol: c.name,
          name: c.contractName || c.name.replace('USDT', '').replace('INR', '') + ' Perpetual',
          base: c.name.replace('USDT', '').replace('INR', ''),
          quote: c.name.endsWith('INR') ? 'INR' : 'USDT',
        }));
        setAllSymbols(mapped);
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

      const symbolsToFetch = (mapped.length > 0 ? mapped : contracts || []).slice(0, 30).map((c: any) => c.symbol || c.name);
      if (symbolsToFetch.length > 0) {
        fetchTickersBatch(symbolsToFetch).then((tickersMap) => {
          if (tickersMap && Object.keys(tickersMap).length > 0) {
            setMarketTickers(tickersMap);
          }
        });

        if (marketWsRef.current) marketWsRef.current.destroy();
        marketWsRef.current = new MultiTickerWebSocket(symbolsToFetch, (newTicker) => {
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
        // silent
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

  // Trigger & Limit price states
  const hasTrigger = /Stop|Take Profit|Trailing/.test(orderType);
  const hasLimitPrice = ['Limit', 'Maker Only', 'Stop Limit', 'Take Profit Limit'].includes(orderType);

  const defaultTriggerPrice = useMemo(() => {
    if (!price || price === '--') return '';
    const num = parseFloat(price.replace(/,/g, ''));
    if (isNaN(num)) return '';
    const decimals = price.includes('.') ? price.split('.')[1].length : 2;
    if (orderType === 'Trailing Stop') {
      return (num * 0.005).toFixed(decimals);
    }
    return (orderSide === 'Buy' ? num * 1.01 : num * 0.99).toFixed(decimals);
  }, [price, orderSide, orderType]);

  useEffect(() => {
    setLimitPrice('');
    setTriggerPrice('');
  }, [currentSymbol]);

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
          onPress={() => setSymbolModalVisible(true)}>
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
            onPress={() => setDetailsModalVisible(true)}>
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
                  onPress={() => setSelectedTimeframe(tf)}>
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
                onPress={() => setOrderSide('Buy')}>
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
                onPress={() => setOrderSide('Sell')}>
                <Text
                  style={[
                    styles.sideBtnText,
                    orderSide === 'Sell' ? styles.sideBtnTextActive : styles.sideBtnTextInactive,
                  ]}>
                  Sell
                </Text>
              </TouchableOpacity>
            </View>

            {/* Order Type Dropdown */}
            <TouchableOpacity
              style={styles.dropdownInput}
              activeOpacity={0.8}
              onPress={() => setOrderTypeModalVisible(true)}>
              <Text style={styles.dropdownInputText}>{orderType}</Text>
              <ChevronDown size={14} color={colors.text3 || '#71747A'} />
            </TouchableOpacity>

            {/* Trigger Row (Stop Limit, Stop Market, Trailing Stop, Take Profit) */}
            {hasTrigger && (
              <View style={styles.fieldRow}>
                <Text style={styles.fieldLabel}>
                  {orderType === 'Trailing Stop' ? 'Trail' : 'Trigger'}
                </Text>
                <View style={styles.fieldInputGroup}>
                  <TextInput
                    style={styles.fieldInput}
                    value={triggerPrice !== '' ? triggerPrice : defaultTriggerPrice}
                    onChangeText={setTriggerPrice}
                    keyboardType="numeric"
                    placeholderTextColor={colors.text3 || '#71747A'}
                  />
                </View>
              </View>
            )}

            {/* Price Row */}
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>Price</Text>
              {
                hasLimitPrice ? (
                  <View style={styles.fieldInputGroup} >
                    <TextInput
                      style={styles.fieldInput}
                      value={limitPrice !== '' ? limitPrice : price}
                      onChangeText={setLimitPrice}
                      keyboardType="numeric"
                      placeholderTextColor={colors.text3 || '#71747A'}
                    />
                    <TouchableOpacity
                      style={styles.bboBtn}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      onPress={() => setLimitPrice(price)}>
                      <Text style={styles.bboBtnText}>BBO</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.fieldFixedText}>Market</Text>
                )}
            </View>

            {/* Size Row */}
            <View style={styles.fieldRow}>
              <Text style={styles.fieldLabel}>Size</Text>
              <View style={styles.fieldInputGroup}>
                <TextInput
                  style={styles.fieldInput}
                  value={orderSize}
                  onChangeText={setOrderSize}
                  keyboardType="numeric"
                  placeholderTextColor={colors.text3 || '#71747A'}
                />
                <View style={styles.unitBadge}>
                  <Text style={styles.fieldUnit}>{baseAsset} ⬍</Text>
                </View>
              </View>
            </View>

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
                  }}>
                  <Text style={styles.percentText}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Leverage Row: [-] 10x [+] */}
            <View style={styles.leverageRow}>
              <Text style={styles.fieldLabel}>Leverage</Text>
              <View style={styles.leverageCtrl}>
                <TouchableOpacity
                  style={styles.leverageStepBtn}
                  activeOpacity={0.7}
                  onPress={() => setLeverage((prev) => Math.max(1, prev - 1))}>
                  <Minus size={13} color={colors.text1 || '#F2F3F5'} />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setLeverageModalVisible(true)}
                  style={styles.leverageValTouch}>
                  <Text style={styles.leverageValText}>{leverage}×</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.leverageStepBtn}
                  activeOpacity={0.7}
                  onPress={() => setLeverage((prev) => Math.min(100, prev + 1))}>
                  <Plus size={13} color={colors.text1 || '#F2F3F5'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* TP / SL Toggle & Inputs */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>TP / SL</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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
                <View style={styles.tpSlInputBox}>
                  <Text style={styles.tpSlFieldLabel}>TP</Text>
                  <TextInput
                    style={styles.tpSlFieldInput}
                    value={tpPrice}
                    onChangeText={setTpPrice}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.tpSlInputBox}>
                  <Text style={styles.tpSlFieldLabel}>SL</Text>
                  <TextInput
                    style={styles.tpSlFieldInput}
                    value={slPrice}
                    onChangeText={setSlPrice}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.tpRiskCol}>
                  <Text style={styles.slRiskText}>If SL hits −₹3,755</Text>
                  <Text style={styles.tpRiskText}>If TP hits +₹3,755</Text>
                </View>
              </View>
            )}

            {/* Reduce Only Switch */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Reduce only</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => setReduceOnly(!reduceOnly)}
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

            {/* Post Only Switch */}
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Post only</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => setPostOnly(!postOnly)}
                style={[
                  styles.switchTrack,
                  { backgroundColor: postOnly ? '#0040E9' : (isDark ? '#33333E' : '#E6E7EA') },
                ]}>
                <View
                  style={[
                    styles.switchThumb,
                    { alignSelf: postOnly ? 'flex-end' : 'flex-start' },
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
                <Text style={styles.summaryLabel}>Available</Text>
                <Text style={styles.summaryValue}>$4,239.21</Text>
              </View>
            </View>

            {/* CTA BUTTON: When user is logged in -> Buy/Sell; when NOT -> "Log in to trade" */}
            {isLoggedIn ? (
              <TouchableOpacity
                style={[
                  styles.loginToTradeBtn,
                  {
                    backgroundColor:
                      orderSide === 'Buy'
                        ? colors.pos || '#00BD84'
                        : colors.neg || '#F24E53',
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => {}}>
                <Text style={styles.loginToTradeBtnText}>
                  {orderSide === 'Buy' ? 'Buy / Long' : 'Sell / Short'}
                </Text>
                {orderSize ? (
                  <Text style={styles.loginToTradeBtnSub}>
                    {orderSize} {currentSymbol.replace(/USDT$|INR$/, '')} · {orderType}
                  </Text>
                ) : null}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.loginToTradeBtn}
                activeOpacity={0.8}
                onPress={handleOpenAuth}>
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
                <View key={`ask-${idx}`} style={styles.obRow}>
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
                </View>
              ))}
            </View>

            {/* Spread / Mark Price in Center */}
            <View style={styles.obSpreadBox}>
              <Text
                style={[
                  styles.obSpreadPrice,
                  { color: isPositive ? colors.pos || '#00BD84' : colors.neg || '#F24E53' },
                ]}>
                {price}
              </Text>
              <Text style={styles.obSpreadSubText}>Spread {spreadStr}</Text>
            </View>

            {/* Bids (Buy Orders - Green) */}
            <View style={styles.obBidsContainer}>
              {displayBids.map((item, idx) => (
                <View key={`bid-${idx}`} style={styles.obRow}>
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
                </View>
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
                    onPress={() => setSelectedTimeframe(tf)}>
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

            <ScrollView style={{ marginTop: 10 }}>
              {allSymbols
                .filter(
                  (s) =>
                    s.symbol.toLowerCase().includes(symbolSearch.toLowerCase()) ||
                    s.base.toLowerCase().includes(symbolSearch.toLowerCase())
                )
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
                      }}>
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
                      setOrderTypeModalVisible(false);
                    }}>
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
        </View>
      </Modal>

      {/* LEVERAGE MODAL */}
      <Modal
        visible={leverageModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeverageModalVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setLeverageModalVisible(false)}>
          <View style={styles.leverageModalSheet}>
            <Text style={styles.modalTitle}>Adjust Leverage</Text>
            <Text style={styles.leverageDisplay}>{leverage}×</Text>
            <View style={styles.leveragePillsRow}>
              {[5, 10, 20, 25, 50, 100].map((l) => (
                <TouchableOpacity
                  key={l}
                  style={[styles.leveragePill, leverage === l && styles.leveragePillActive]}
                  onPress={() => setLeverage(l)}>
                  <Text style={[styles.leveragePillText, leverage === l && { color: '#0D0E10' }]}>
                    {l}x
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => setLeverageModalVisible(false)}>
              <Text style={styles.confirmBtnText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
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
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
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

            <View style={styles.detailsStatsBox}>
              <View style={styles.detailsStatRow}>
                <Text style={styles.detailsStatLabel}>Contract</Text>
                <Text style={styles.detailsStatValue}>{currentSymbol} Perpetual</Text>
              </View>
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
                <Text style={styles.detailsStatValue}>100×</Text>
              </View>
            </View>

            <View style={styles.detailsActionsList}>
              <TouchableOpacity
                style={styles.detailsActionItem}
                activeOpacity={0.7}
                onPress={() => setDetailsModalVisible(false)}>
                <Text style={styles.detailsActionItemText}>Trading Preferences</Text>
                <ChevronRight size={16} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.detailsActionItem}
                activeOpacity={0.7}
                onPress={() => setDetailsModalVisible(false)}>
                <Text style={styles.detailsActionItemText}>Fee Rates & VIP Tiers</Text>
                <ChevronRight size={16} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.detailsActionItem}
                activeOpacity={0.7}
                onPress={() => setDetailsModalVisible(false)}>
                <Text style={styles.detailsActionItemText}>Order & Trade History</Text>
                <ChevronRight size={16} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>
          </View>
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
      height: 38,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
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
      flexDirection: 'row',
      alignItems: 'center',
    },
    fieldInput: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12'),
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      paddingVertical: 0,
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
      gap: 6,
      marginBottom: 8,
    },
    tpSlInputBox: {
      backgroundColor: isDark ? (colors.bg3 || '#26252A') : '#F0F1F3',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.08)') : 'transparent',
      borderRadius: 8,
      height: 38,
      paddingHorizontal: 12,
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
      paddingVertical: 0,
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
  });
