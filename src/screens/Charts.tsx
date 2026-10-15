import BinanceChart from "../components/BinanceChart";
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Modal,
  TextInput,
  PanResponder,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Star,
  ChevronDown,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  BarChart2,
  Layers,
  Search,
  X,
} from 'lucide-react-native';
import Svg, { Rect, Line, Text as SvgText } from 'react-native-svg';
import {
  fetchOrderBook,
  fetchTicker,
  fetchFunding,
  fetchRecentTrades,
  fetchKlines,
  fetchAvailableSymbols,
  fetchContracts,
  FuturesWebSocket,
  OrderBookLevel,
  TickerData,
  FundingData,
  TradeItem,
  KlineItem,
  formatSymbolPrice,
  getCurrencySign,
} from '../services/apiService';

const TIME_FRAMES = ['1m', '5m', '15m', '1h', '4h', '1d'];

interface SymbolItem {
  symbol: string;
  name: string;
  base: string;
  quote: string;
}

export default function Charts({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const { activeSymbol, setActiveSymbol } = useMarket();
  const symbol = activeSymbol;
  const setSymbol = setActiveSymbol;
  const [activeTab, setActiveTab] = useState<'chart' | 'orderbook' | 'trades'>('chart');
  const [timeframe, setTimeframe] = useState('1h');

  // Modal State
  const [symbolModalVisible, setSymbolModalVisible] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [allSymbols, setAllSymbols] = useState<SymbolItem[]>([]);
  const [scrollEnabled, setScrollEnabled] = useState(true);

  // Real-time states
  const [ticker, setTicker] = useState<TickerData | null>(null);
  const [funding, setFunding] = useState<FundingData | null>(null);
  const [klines, setKlines] = useState<KlineItem[]>([]);
  const [bids, setBids] = useState<OrderBookLevel[]>([]);
  const [asks, setAsks] = useState<OrderBookLevel[]>([]);
  const [trades, setTrades] = useState<TradeItem[]>([]);
  const [loadingChart, setLoadingChart] = useState(true);

  // Interactive scrubbing / crosshair state
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [scrubY, setScrubY] = useState<number | null>(null);
  const [candleCountdown, setCandleCountdown] = useState<string>('--:--');

  const wsRef = useRef<FuturesWebSocket | null>(null);
  const chartScrollRef = useRef<any>(null);
  const hasInitialScrolledRef = useRef<boolean>(false);

  // Sync route params
  useEffect(() => {
    if (route?.params?.symbol && route.params.symbol !== activeSymbol) {
      setActiveSymbol(route.params.symbol);
    }
  }, [route?.params?.symbol]);

  // Load available contracts / symbols for picker
  useEffect(() => {
    fetchContracts().then((contracts) => {
      if (contracts && contracts.length > 0) {
        const mapped: SymbolItem[] = contracts.map((c) => ({
          symbol: c.name,
          name: c.contractName || c.name.replace('USDT', '').replace('INR', '') + ' Perpetual',
          base: c.name.replace('USDT', '').replace('INR', ''),
          quote: c.name.endsWith('INR') ? 'INR' : 'USDT',
        }));
        setAllSymbols(mapped);
      } else {
        fetchAvailableSymbols().then((symbols) => {
          if (symbols && symbols.length > 0) {
            const mapped: SymbolItem[] = symbols.map((s) => ({
              symbol: s,
              name: s.replace('USDT', '').replace('INR', '') + ' Perpetual',
              base: s.replace('USDT', '').replace('INR', ''),
              quote: s.endsWith('INR') ? 'INR' : 'USDT',
            }));
            setAllSymbols(mapped);
          }
        });
      }
    });
  }, []);

  // First time REST API call + Live WebSocket updates
  useEffect(() => {
    let isMounted = true;
    hasInitialScrolledRef.current = false;
    setLoadingChart(true);
    setTicker(null);
    setFunding(null);
    setKlines([]);
    setBids([]);
    setAsks([]);
    setTrades([]);
    setScrubIndex(null);

    const loadData = async () => {
      const [tickData, fundData, klinesData, obData, tradesData] = await Promise.all([
        fetchTicker(symbol),
        fetchFunding(symbol),
        fetchKlines(symbol, timeframe, 120),
        fetchOrderBook(symbol, 20),
        fetchRecentTrades(symbol, 30),
      ]);

      if (!isMounted) return;
      if (tickData) setTicker(tickData);
      if (fundData) setFunding(fundData);
      if (klinesData.length > 0) setKlines(klinesData);
      if (obData.bids.length > 0) setBids(obData.bids);
      if (obData.asks.length > 0) setAsks(obData.asks);
      if (tradesData.length > 0) setTrades(tradesData);
      setLoadingChart(false);
    };

    loadData();

    // Connect WebSocket
    if (wsRef.current) wsRef.current.destroy();

    wsRef.current = new FuturesWebSocket(symbol, {
      onTicker: (t) => {
        if (!isMounted) return;
        setTicker(t);
        const p = parseFloat(t.lastPrice);
        if (!isNaN(p)) {
          setKlines((prev) => {
            if (prev.length === 0) return prev;
            const updated = [...prev];
            const last = { ...updated[updated.length - 1] };
            last.close = p;
            if (p > last.high) last.high = p;
            if (p < last.low) last.low = p;
            updated[updated.length - 1] = last;
            return updated;
          });
        }
      },
      onFunding: (f) => {
        if (isMounted) setFunding(f);
      },
      onOrderBook: (b, a) => {
        if (!isMounted) return;
        if (b.length > 0) setBids(b);
        if (a.length > 0) setAsks(a);
      },
      onTrade: (t) => {
        if (!isMounted) return;
        setTrades((prev) => [t, ...prev.slice(0, 40)]);
      },
      onKline: (k) => {
        if (!isMounted) return;
        setKlines((prev) => {
          if (prev.length === 0) return [k];
          const last = prev[prev.length - 1];
          if (last.time === k.time) {
            return [...prev.slice(0, -1), k];
          }
          return [...prev.slice(1), k];
        });
      },
      klineInterval: timeframe,
    });

    // Polling fallback to keep depth fresh
    const obInterval = setInterval(async () => {
      if (!isMounted) return;
      const obData = await fetchOrderBook(symbol, 20);
      if (isMounted) {
        if (obData.bids.length > 0) setBids(obData.bids);
        if (obData.asks.length > 0) setAsks(obData.asks);
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(obInterval);
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, [symbol, timeframe]);

  // Candle Countdown Timer
  useEffect(() => {
    const timer = setInterval(() => {
      if (klines.length === 0) {
        setCandleCountdown('--:--');
        return;
      }
      const latest = klines[klines.length - 1];
      let targetTime = latest.closeTime;
      if (!targetTime) {
        const mult: Record<string, number> = {
          '1m': 60 * 1000,
          '5m': 5 * 60 * 1000,
          '15m': 15 * 60 * 1000,
          '1h': 60 * 60 * 1000,
          '4h': 4 * 60 * 60 * 1000,
          '1d': 24 * 60 * 60 * 1000,
        };
        targetTime = latest.time + (mult[timeframe] || 60 * 60 * 1000);
      }
      const diff = Math.max(0, targetTime - Date.now());
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setCandleCountdown(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    }, 1000);

    return () => clearInterval(timer);
  }, [klines, timeframe]);

  const isINR = symbol.endsWith('INR');
  const curSign = getCurrencySign(symbol);
  const lastPrice = ticker?.lastPrice ? formatSymbolPrice(ticker.lastPrice, symbol) : '--';
  const priceChangePercent = ticker?.priceChangePercent ? parseFloat(ticker.priceChangePercent) : null;
  const isPositive = priceChangePercent !== null ? priceChangePercent >= 0 : true;
  const changeStr = priceChangePercent !== null ? `${isPositive ? '+' : ''}${priceChangePercent.toFixed(2)}%` : '--';

  // Chart Dimensions & Geometry
  const screenWidth = Dimensions.get('window').width;
  const chartHeight = 500;
  const priceAxisWidth = 76;
  const candleStep = 11;
  const candleWidth = 6.5;

  const candlePlotTop = 15;
  const candlePlotHeight = 350;
  const candlePlotBottom = candlePlotTop + candlePlotHeight;

  const volumePlotTop = 380;
  const volumePlotHeight = 75;
  const volumePlotBottom = volumePlotTop + volumePlotHeight;

  // Active or hovered candle
  const activeCandle = scrubIndex !== null && klines[scrubIndex] ? klines[scrubIndex] : klines[klines.length - 1];

  // PanResponder for Interactive Crosshair Scrubbing (Long press / touch)
  const panResponder = useRef(
    React.useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => false,
          onMoveShouldSetPanResponder: (evt, gestureState) => {
            return Math.abs(gestureState.dy) > 10;
          },
          onPanResponderGrant: (evt) => {
            const x = evt.nativeEvent.locationX;
            const y = evt.nativeEvent.locationY;
            if (klines.length > 0) {
              const idx = Math.min(klines.length - 1, Math.max(0, Math.floor(x / candleStep)));
              setScrubIndex(idx);
              setScrubY(y);
            }
          },
          onPanResponderMove: (evt) => {
            const x = evt.nativeEvent.locationX;
            const y = evt.nativeEvent.locationY;
            if (klines.length > 0) {
              const idx = Math.min(klines.length - 1, Math.max(0, Math.floor(x / candleStep)));
              setScrubIndex(idx);
              setScrubY(y);
            }
          },
          onPanResponderRelease: () => {
            setScrubIndex(null);
            setScrubY(null);
          },
          onPanResponderTerminate: () => {
            setScrubIndex(null);
            setScrubY(null);
          },
        }),
      [klines.length, candleStep]
    )
  ).current;

  // Render Delta-grade Candlestick + Volume Chart
  const renderCandlestickChart = () => {
    if (klines.length === 0) {
      return (
        <View style={{ height: chartHeight, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={{ color: colors.textSecondary, marginTop: 8, fontSize: 12 }}>
            Loading Candlesticks...
          </Text>
        </View>
      );
    }

    let minPrice = Infinity;
    let maxPrice = -Infinity;
    let maxVolume = 0.001;

    klines.forEach((k) => {
      if (k.low < minPrice) minPrice = k.low;
      if (k.high > maxPrice) maxPrice = k.high;
      if (k.volume > maxVolume) maxVolume = k.volume;
    });

    if (minPrice === maxPrice) {
      minPrice -= 1;
      maxPrice += 1;
    }

    const priceRange = maxPrice - minPrice;
    const visiblePlotWidth = screenWidth - priceAxisWidth;
    const totalSvgWidth = Math.max(visiblePlotWidth, klines.length * candleStep + 30);

    const getY = (val: number) => {
      return candlePlotTop + candlePlotHeight - ((val - minPrice) / priceRange) * candlePlotHeight;
    };

    // Current price level line
    const currentPriceNum = ticker?.lastPrice ? parseFloat(ticker.lastPrice) : activeCandle?.close || null;
    const currentPriceY = currentPriceNum ? getY(currentPriceNum) : null;
    const isCurrentInView = currentPriceY !== null && currentPriceY >= candlePlotTop - 5 && currentPriceY <= candlePlotBottom + 5;

    // Crosshair price & time
    const scrubbedPrice =
      scrubY !== null
        ? minPrice + ((candlePlotBottom - scrubY) / candlePlotHeight) * priceRange
        : null;

    const scrubbedTimeStr =
      scrubIndex !== null && klines[scrubIndex]
        ? new Date(klines[scrubIndex].time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : null;

    // 8 Grid and price ticks
    const priceTicks = [0, 0.14, 0.28, 0.42, 0.57, 0.71, 0.85, 1.0];

    return (
      <View style={{ height: chartHeight, flexDirection: 'row', backgroundColor: colors.surface }}>
        {/* Horizontal Scroll Area for Candlestick + Volume + Time SVG */}
        <ScrollView
          ref={chartScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          bounces={false}
          onContentSizeChange={() => {
            if (!hasInitialScrolledRef.current) {
              hasInitialScrolledRef.current = true;
              chartScrollRef.current?.scrollToEnd({ animated: false });
            }
          }}
          style={{ flex: 1 }}
          contentContainerStyle={{ width: totalSvgWidth }}>
          <View style={{ width: totalSvgWidth, height: chartHeight }} {...panResponder.panHandlers}>
            <Svg width={totalSvgWidth} height={chartHeight}>
              {/* Horizontal Grid lines across Candlesticks area */}
              {priceTicks.map((pct, idx) => {
                const y = candlePlotTop + candlePlotHeight * pct;
                return (
                  <Line
                    key={`grid-${idx}`}
                    x1={0}
                    y1={y}
                    x2={totalSvgWidth}
                    y2={y}
                    stroke={colors.border}
                    strokeWidth={0.5}
                    strokeDasharray="3, 3"
                  />
                );
              })}

              {/* Volume separator baseline */}
              <Line
                x1={0}
                y1={volumePlotTop - 5}
                x2={totalSvgWidth}
                y2={volumePlotTop - 5}
                stroke={colors.border}
                strokeWidth={0.6}
                strokeDasharray="2, 2"
              />

              {/* Candlesticks & Volume Bars */}
              {klines.map((k, i) => {
                const x = i * candleStep + (candleStep - candleWidth) / 2;
                const openY = getY(k.open);
                const closeY = getY(k.close);
                const highY = getY(k.high);
                const lowY = getY(k.low);

                const isBull = k.close >= k.open;
                const color = isBull ? colors.positive : colors.negative;
                const bodyY = Math.min(openY, closeY);
                const bodyHeight = Math.max(2, Math.abs(closeY - openY));

                // Volume bar
                const vHeight = Math.max(2, (k.volume / maxVolume) * (volumePlotHeight - 10));
                const vY = volumePlotBottom - vHeight;

                return (
                  <React.Fragment key={i}>
                    {/* Volume Bar */}
                    <Rect
                      x={x}
                      y={vY}
                      width={candleWidth}
                      height={vHeight}
                      fill={color}
                      opacity={0.4}
                      rx={0.5}
                    />

                    {/* Wick */}
                    <Line
                      x1={x + candleWidth / 2}
                      y1={highY}
                      x2={x + candleWidth / 2}
                      y2={lowY}
                      stroke={color}
                      strokeWidth={1}
                    />

                    {/* Body */}
                    <Rect
                      x={x}
                      y={bodyY}
                      width={candleWidth}
                      height={bodyHeight}
                      fill={color}
                      rx={0.8}
                    />
                  </React.Fragment>
                );
              })}

              {/* Timestamp text labels along bottom X-axis */}
              {klines.map((k, idx) => {
                // Show label every 15 candles
                if (idx % 15 !== 0 && idx !== klines.length - 1) return null;
                const x = idx * candleStep;
                const d = new Date(k.time);
                const label =
                  timeframe === '1d'
                    ? `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`
                    : `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
                return (
                  <SvgText
                    key={`time-${idx}`}
                    x={x}
                    y={chartHeight - 12}
                    fontSize="9"
                    fill={colors.textSecondary}
                    textAnchor="middle">
                    {label}
                  </SvgText>
                );
              })}

              {/* Current Live Price Horizontal Dashed Line across whole canvas */}
              {isCurrentInView && currentPriceY !== null && (
                <Line
                  x1={0}
                  y1={currentPriceY}
                  x2={totalSvgWidth}
                  y2={currentPriceY}
                  stroke={isPositive ? colors.positive : colors.negative}
                  strokeWidth={1}
                  strokeDasharray="3, 3"
                />
              )}

              {/* Interactive Crosshair Lines */}
              {scrubIndex !== null && (
                <Line
                  x1={scrubIndex * candleStep + candleStep / 2}
                  y1={candlePlotTop}
                  x2={scrubIndex * candleStep + candleStep / 2}
                  y2={volumePlotBottom}
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth={1}
                  strokeDasharray="3, 3"
                />
              )}

              {scrubY !== null && scrubY >= candlePlotTop && scrubY <= candlePlotBottom && (
                <Line
                  x1={0}
                  y1={scrubY}
                  x2={totalSvgWidth}
                  y2={scrubY}
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth={1}
                  strokeDasharray="3, 3"
                />
              )}
            </Svg>

            {/* Floating Crosshair Time Pill in SVG overlay */}
            {scrubIndex !== null && scrubbedTimeStr && (
              <View
                style={{
                  position: 'absolute',
                  left: Math.max(0, scrubIndex * candleStep - 25),
                  bottom: 6,
                  backgroundColor: colors.surfaceLight,
                  borderWidth: 1,
                  borderColor: colors.textPrimary,
                  paddingHorizontal: 5,
                  paddingVertical: 2,
                  borderRadius: 3,
                }}>
                <Text style={{ color: colors.textPrimary, fontSize: 8.5, fontWeight: 'bold', fontFamily: 'monospace' }}>
                  {scrubbedTimeStr}
                </Text>
              </View>
            )}

            {/* Volume Label watermark */}
            <View style={{ position: 'absolute', left: 10, top: volumePlotTop - 18 }}>
              <Text style={{ fontSize: 9.5, color: colors.textSecondary, fontWeight: '600' }}>
                Vol: {activeCandle ? (activeCandle.volume > 1000 ? `${(activeCandle.volume / 1000).toFixed(2)}K` : activeCandle.volume.toFixed(2)) : '--'}
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Pinned Right Price Axis Column */}
        <View
          style={{
            width: priceAxisWidth,
            height: chartHeight,
            borderLeftWidth: 1,
            borderLeftColor: colors.border,
            backgroundColor: colors.surface,
            position: 'relative',
          }}>
          {/* Price Tick Labels */}
          {priceTicks.map((pct, idx) => {
            const priceVal = maxPrice - priceRange * pct;
            const topPos = candlePlotTop + candlePlotHeight * pct - 7;
            return (
              <View
                key={`tick-${idx}`}
                style={{
                  position: 'absolute',
                  top: topPos,
                  left: 4,
                  right: 2,
                }}>
                <Text
                  style={{
                    fontSize: 9.5,
                    color: colors.textSecondary,
                    fontFamily: 'monospace',
                  }}
                  numberOfLines={1}>
                  {formatSymbolPrice(priceVal, symbol)}
                </Text>
              </View>
            );
          })}

          {/* Current Live Price Tag & Countdown pinned on right */}
          {isCurrentInView && currentPriceY !== null && (
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: Math.max(candlePlotTop, Math.min(candlePlotBottom - 22, currentPriceY - 12)),
                backgroundColor: isPositive ? colors.positive : colors.negative,
                paddingHorizontal: 2,
                paddingVertical: 3,
                borderRadius: 2,
                alignItems: 'center',
                zIndex: 99,
                elevation: 4,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.3,
                shadowRadius: 2,
              }}>
              <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: 'bold', fontFamily: 'monospace' }}>
                {lastPrice}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.95)', fontSize: 8, fontFamily: 'monospace', marginTop: 1 }}>
                {candleCountdown}
              </Text>
            </View>
          )}

          {/* Floating Crosshair Price Pill pinned on right */}
          {scrubY !== null && scrubbedPrice !== null && (
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: Math.max(candlePlotTop, Math.min(candlePlotBottom - 16, scrubY - 8)),
                backgroundColor: colors.surfaceLight,
                borderWidth: 1,
                borderColor: colors.textPrimary,
                paddingHorizontal: 2,
                paddingVertical: 2,
                borderRadius: 2,
                alignItems: 'center',
                zIndex: 20,
              }}>
              <Text
                style={{
                  color: colors.textPrimary,
                  fontSize: 9,
                  fontWeight: 'bold',
                  fontFamily: 'monospace',
                }}>
                {formatSymbolPrice(scrubbedPrice, symbol)}
              </Text>
            </View>
          )}

          {/* Bottom Timezone indicator (Delta style) */}
          <View style={{ position: 'absolute', bottom: 10, left: 4 }}>
            <Text style={{ fontSize: 8, color: colors.textSecondary }}>UTC+5:30</Text>
          </View>
        </View>
      </View>
    );
  };

  const handleNavigateToTrade = () => {
    if (navigation && navigation.navigate) {
      navigation.navigate('Trade', { symbol });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={{ flexDirection: 'row', alignItems: 'center' }}
          onPress={() => setSymbolModalVisible(true)}>
          <Star color={colors.textSecondary} size={18} style={{ marginRight: 8 }} />
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.symbol}>{symbol.replace('USDT', 'USD')}</Text>
              <ChevronDown size={16} color={colors.textPrimary} style={{ marginLeft: 2 }} />
            </View>
            <Text style={styles.symbolType}>{allSymbols.find((s) => s.symbol === symbol)?.name || `${symbol} Perpetual`}</Text>
          </View>
        </TouchableOpacity>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.currentPrice, { color: isPositive ? colors.positive : colors.negative }]}>
            {lastPrice !== '--' ? `${curSign}${lastPrice}` : '--'}
          </Text>
          <Text style={[styles.priceChange, { color: isPositive ? colors.positive : colors.negative }]}>
            {changeStr}
          </Text>
        </View>
      </View>

      {/* View Segment Tabs (Charts / Order Book / Recent Trades) */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'chart' && styles.activeSegmentBtn]}
          onPress={() => setActiveTab('chart')}>
          <Text style={[styles.segmentBtnText, activeTab === 'chart' && styles.activeSegmentText]}>
            Charts
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'orderbook' && styles.activeSegmentBtn]}
          onPress={() => setActiveTab('orderbook')}>
          <Text
            style={[styles.segmentBtnText, activeTab === 'orderbook' && styles.activeSegmentText]}>
            Order Book
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'trades' && styles.activeSegmentBtn]}
          onPress={() => setActiveTab('trades')}>
          <Text style={[styles.segmentBtnText, activeTab === 'trades' && styles.activeSegmentText]}>
            Recent Trades
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      {activeTab === 'chart' ? (
        <ScrollView
          style={{ flex: 1 }}
          scrollEnabled={scrollEnabled}
          showsVerticalScrollIndicator={false}
          bounces={false}
          nestedScrollEnabled={true}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <BinanceChart
            key={symbol}
            navigation={navigation}
            embedMode={true}
            embedSymbol={symbol}
            embedDisplaySymbol={symbol.replace('USDT', '/USDT')}
            setScrollEnabled={setScrollEnabled}
            priceDecimal={symbol.endsWith('INR') ? 2 : 2}
          />
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
        >

        {/* Tab 2: Full Order Book */}
        {activeTab === 'orderbook' && (
          <View style={styles.orderBookFull}>
            <View style={styles.obFullHeader}>
              <Text style={styles.obFullCol}>Price ({isINR ? 'INR' : 'USD'})</Text>
              <Text style={[styles.obFullCol, { textAlign: 'right' }]}>Size</Text>
              <Text style={[styles.obFullCol, { textAlign: 'right' }]}>Total</Text>
            </View>

            {/* Asks (Red) */}
            {(asks.length > 0 ? asks.slice(0, 10) : Array.from({ length: 7 }, () => ({ p: '--', s: '--', total: '--', d: 0 }))).map((a, i) => (
              <View key={`ask-${i}`} style={styles.obFullRow}>
                <View
                  style={[
                    styles.depthBar,
                    {
                      width: `${a.d}%`,
                      backgroundColor: 'rgba(255, 61, 0, 0.12)',
                    },
                  ]}
                />
                <Text style={[styles.obFullText, { color: a.p === '--' ? colors.textSecondary : colors.negative }]}>{a.p}</Text>
                <Text style={[styles.obFullText, { textAlign: 'right', color: a.s === '--' ? colors.textSecondary : colors.textPrimary }]}>
                  {a.s}
                </Text>
                <Text style={[styles.obFullText, { textAlign: 'right', color: colors.textSecondary }]}>
                  {a.total || a.s}
                </Text>
              </View>
            ))}

            {/* Spread Row */}
            <View style={styles.fullSpreadRow}>
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: isPositive ? colors.positive : colors.negative }}>
                {lastPrice !== '--' ? `${curSign}${lastPrice}` : '--'}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                Mark: {funding?.markPrice ? `${curSign}${formatSymbolPrice(funding.markPrice, symbol)}` : '--'}
              </Text>
            </View>

            {/* Bids (Green) */}
            {(bids.length > 0 ? bids.slice(0, 10) : Array.from({ length: 7 }, () => ({ p: '--', s: '--', total: '--', d: 0 }))).map((b, i) => (
              <View key={`bid-${i}`} style={styles.obFullRow}>
                <View
                  style={[
                    styles.depthBar,
                    {
                      width: `${b.d}%`,
                      backgroundColor: 'rgba(0, 200, 83, 0.12)',
                    },
                  ]}
                />
                <Text style={[styles.obFullText, { color: b.p === '--' ? colors.textSecondary : colors.positive }]}>{b.p}</Text>
                <Text style={[styles.obFullText, { textAlign: 'right', color: b.s === '--' ? colors.textSecondary : colors.textPrimary }]}>
                  {b.s}
                </Text>
                <Text style={[styles.obFullText, { textAlign: 'right', color: colors.textSecondary }]}>
                  {b.total || b.s}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Tab 3: Recent Trades */}
        {activeTab === 'trades' && (
          <View style={styles.tradesContainer}>
            <View style={styles.tradesHeader}>
              <Text style={styles.tradeCol}>Price ({isINR ? 'INR' : 'USD'})</Text>
              <Text style={[styles.tradeCol, { textAlign: 'center' }]}>Size</Text>
              <Text style={[styles.tradeCol, { textAlign: 'right' }]}>Time / Side</Text>
            </View>

            {trades.length === 0 ? (
              <View style={{ paddingVertical: 36, alignItems: 'center' }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>-- No recent trades --</Text>
              </View>
            ) : (
              trades.map((t, idx) => (
                <View key={`${t.id}-${idx}`} style={styles.tradeRow}>
                  <Text
                    style={[
                      styles.tradeText,
                      { color: t.isBuy ? colors.positive : colors.negative, fontWeight: '600' },
                    ]}>
                    {t.price} {t.isBuy ? '▲' : '▼'}
                  </Text>
                  <Text
                    style={[
                      styles.tradeText,
                      { textAlign: 'center', color: colors.textPrimary },
                    ]}>
                    {t.size}
                  </Text>
                  <Text
                    style={[
                      styles.tradeText,
                      { textAlign: 'right', color: colors.textSecondary },
                    ]}>
                    {t.time} <Text style={{ color: t.isBuy ? colors.positive : colors.negative, fontWeight: 'bold' }}>{t.isBuy ? 'B' : 'S'}</Text>
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
        </ScrollView>
      )}

      {/* Trade CTA Button (Commented)
      <View style={styles.ctaBottomBar}>
        <TouchableOpacity
          style={styles.ctaButton}
          activeOpacity={0.8}
          onPress={handleNavigateToTrade}>
          <Text style={styles.ctaButtonText}>Trade {symbol.replace('USDT', 'USD')}</Text>
        </TouchableOpacity>
      </View>
      */}

      {/* Symbol Selection Modal */}
      {symbolModalVisible && (
        <Modal
          visible={symbolModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setSymbolModalVisible(false)}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSymbolModalVisible(false)}>
            <TouchableOpacity
              activeOpacity={1}
              style={[styles.modalCard, { maxHeight: '70%', paddingBottom: 24 }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Market</Text>
                <TouchableOpacity onPress={() => setSymbolModalVisible(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalSearchBox}>
                <Search size={16} color={colors.textSecondary} />
                <TextInput
                  placeholder="Search contract (e.g. BTC, ETH)..."
                  placeholderTextColor={colors.textSecondary}
                  value={symbolSearch}
                  onChangeText={setSymbolSearch}
                  style={styles.modalSearchInput}
                />
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {allSymbols
                  .filter((s) => s.symbol.toLowerCase().includes(symbolSearch.toLowerCase()))
                  .map((item) => (
                    <TouchableOpacity
                      key={item.symbol}
                      style={styles.symbolPickRow}
                      onPress={() => {
                        setSymbol(item.symbol);
                        setSymbolModalVisible(false);
                        setSymbolSearch('');
                      }}>
                      <View>
                        <Text
                          style={[
                            styles.symbolPickName,
                            { color: item.symbol === symbol ? colors.primary : colors.textPrimary },
                          ]}>
                          {item.symbol}
                        </Text>
                        <Text style={styles.symbolPickSub}>{item.name}</Text>
                      </View>
                      <View
                        style={{
                          backgroundColor:
                            item.quote === 'INR'
                              ? 'rgba(240,185,11,0.15)'
                              : 'rgba(46,189,133,0.15)',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 4,
                        }}>
                        <Text
                          style={{
                            color: item.quote === 'INR' ? '#F0B90B' : colors.positive,
                            fontSize: 11,
                            fontWeight: 'bold',
                          }}>
                          {item.quote}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    symbol: { color: colors.textPrimary, fontSize: 18, fontWeight: 'bold' },
    symbolType: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
    currentPrice: { fontSize: 18, fontWeight: 'bold' },
    priceChange: { fontSize: 12, marginTop: 2 },

    segmentBar: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 16,
    },
    segmentBtn: { paddingVertical: 4 },
    activeSegmentBtn: { borderBottomWidth: 2, borderBottomColor: colors.primary },
    segmentBtnText: { color: colors.textSecondary, fontSize: 13, fontWeight: '500' },
    activeSegmentText: { color: colors.textPrimary, fontWeight: 'bold' },

    tfBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: colors.surface,
    },
    tfBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 },
    activeTfBtn: { backgroundColor: colors.surfaceLight },
    tfBtnText: { color: colors.textSecondary, fontSize: 12 },
    activeTfText: { color: colors.primary, fontWeight: 'bold' },

    ohlcBar: {
      flexDirection: 'column',
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
      backgroundColor: colors.surface,
    },
    ohlcWatermark: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
      marginBottom: 4,
    },
    ohlcValuesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    ohlcItem: {
      fontSize: 10.5,
      color: colors.textSecondary,
    },
    ohlcNum: {
      fontSize: 10.5,
      fontWeight: 'bold',
      fontFamily: 'monospace',
      color: colors.textPrimary,
    },

    chartBox: {
      backgroundColor: colors.surface,
      marginHorizontal: 0,
      marginVertical: 4,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderTopColor: colors.border,
      borderBottomColor: colors.border,
      overflow: 'hidden',
    },

    marketStatsBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      marginHorizontal: 12,
      marginBottom: 16,
      padding: 12,
      borderRadius: 8,
    },
    marketStatItem: { alignItems: 'center' },
    statLabel: { fontSize: 10, color: colors.textSecondary, marginBottom: 4 },
    statValue: { fontSize: 12, color: colors.textPrimary, fontWeight: '600' },

    orderBookFull: { padding: 16, backgroundColor: colors.surface, margin: 12, borderRadius: 8 },
    obFullHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    obFullCol: { flex: 1, color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
    obFullRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 5,
      position: 'relative',
    },
    obFullText: { flex: 1, fontSize: 12, fontFamily: 'monospace' },
    depthBar: { position: 'absolute', right: 0, top: 0, bottom: 0, borderRadius: 2 },
    fullSpreadRow: {
      paddingVertical: 10,
      marginVertical: 6,
      alignItems: 'center',
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderTopColor: colors.border,
      borderBottomColor: colors.border,
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 4,
    },

    tradesContainer: { padding: 16, backgroundColor: colors.surface, margin: 12, borderRadius: 8 },
    tradesHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tradeCol: { flex: 1, color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
    tradeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 6,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.surfaceLight,
    },
    tradeText: { flex: 1, fontSize: 11, fontFamily: 'monospace' },

    ctaBottomBar: {
      padding: 16,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    ctaButton: {
      backgroundColor: colors.primary,
      paddingVertical: 14,
      borderRadius: 8,
      alignItems: 'center',
    },
    ctaButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },

    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: 16,
      maxHeight: 520,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    modalTitle: { fontSize: 16, fontWeight: 'bold', color: colors.textPrimary },
    modalSearchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceLight,
      borderRadius: 8,
      paddingHorizontal: 10,
      marginBottom: 12,
    },
    modalSearchInput: {
      flex: 1,
      color: colors.textPrimary,
      paddingVertical: 8,
      paddingHorizontal: 6,
      fontSize: 13,
    },
    symbolPickRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    symbolPickName: { fontSize: 14, fontWeight: 'bold' },
    symbolPickSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
    symbolBadge: {
      backgroundColor: 'rgba(242,116,5,0.15)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    symbolBadgeText: { color: colors.primary, fontSize: 10, fontWeight: 'bold' },
  });
