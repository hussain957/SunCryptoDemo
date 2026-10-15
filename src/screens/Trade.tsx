import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Modal, PanResponder, Dimensions, FlatList } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { Info, MoreVertical, SlidersHorizontal, Settings, ChevronDown, ChevronRight, Star, Calculator, CheckSquare, Square, LayoutGrid, AlignRight, X, Minus, Plus, Check, Search, BarChart2, FileText } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AuthModal from '../components/AuthModal';
import {
  fetchOrderBook,
  fetchTicker,
  fetchFunding,
  fetchContractDetails,
  fetchAvailableSymbols,
  fetchContracts,
  FuturesWebSocket,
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

export default function Trade({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const { activeSymbol, setActiveSymbol } = useMarket();
  const currentSymbol = activeSymbol;
  const setCurrentSymbol = setActiveSymbol;
  const [symbolModalVisible, setSymbolModalVisible] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [allSymbols, setAllSymbols] = useState<SymbolItem[]>([]);

  useEffect(() => {
    if (route?.params?.symbol && route.params.symbol !== activeSymbol) {
      setActiveSymbol(route.params.symbol);
    }
  }, [route?.params?.symbol]);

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

  const [activeTab, setActiveTab] = useState('Long');
  const [tpSl, setTpSl] = useState(false);
  const [reduceOnly, setReduceOnly] = useState(false);
  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [obFilter, setObFilter] = useState<'both' | 'asks' | 'bids'>('both');
  const [obModalVisible, setObModalVisible] = useState(false);
  const [depthModalVisible, setDepthModalVisible] = useState(false);
  const [depthValue, setDepthValue] = useState('0.05');
  const [bottomTab, setBottomTab] = useState<'positions' | 'orders'>('positions');
  const [manageModalVisible, setManageModalVisible] = useState(false);
  const [marginMode, setMarginMode] = useState<'Cross' | 'Isolated' | 'Portfolio'>('Cross');
  const [selectedMarginMode, setSelectedMarginMode] = useState<'Cross' | 'Isolated' | 'Portfolio'>('Cross');
  const [leverageModalVisible, setLeverageModalVisible] = useState(false);
  const [leverage, setLeverage] = useState(200);
  const [orderTypeModalVisible, setOrderTypeModalVisible] = useState(false);
  const [orderType, setOrderType] = useState('Market');
  const orderTypes = ['Limit', 'Market', 'Maker Only', 'Stop Limit', 'Stop Market', 'Trailing Stop', 'Take Profit Market', 'Take Profit Limit'];
  const [qtyTypeModalVisible, setQtyTypeModalVisible] = useState(false);
  const baseAsset = currentSymbol.replace(/USDT|INR/, '');
  const quoteAsset = currentSymbol.endsWith('INR') ? 'INR' : 'USD';
  const qtyTypes = ['Lot', quoteAsset, baseAsset];
  const [qtyType, setQtyType] = useState('Lot');
  const [qtyPercent, setQtyPercent] = useState<string | null>(null);

  // Contract Details & Fee Modal State
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [feeModalVisible, setFeeModalVisible] = useState(false);
  const [contractDetails, setContractDetails] = useState<any | null>(null);

  // Live Real-Time API & WebSocket States
  const [bids, setBids] = useState<OrderBookLevel[]>([]);
  const [asks, setAsks] = useState<OrderBookLevel[]>([]);
  const [ticker, setTicker] = useState<TickerData | null>(null);
  const [funding, setFunding] = useState<FundingData | null>(null);
  const [countdownStr, setCountdownStr] = useState('01:19:09');

  const wsRef = useRef<FuturesWebSocket | null>(null);

  // Connect to API & WebSocket
  useEffect(() => {
    let isMounted = true;

    // Clear old coin data immediately so only the selected coin's data is displayed
    setBids([]);
    setAsks([]);
    setTicker(null);
    setFunding(null);
    setContractDetails(null);

    // 1. Initial REST Snapshot
    const loadSnapshot = async () => {
      const [obData, tickData, fundData, detailData] = await Promise.all([
        fetchOrderBook(currentSymbol, 20),
        fetchTicker(currentSymbol),
        fetchFunding(currentSymbol),
        fetchContractDetails(currentSymbol),
      ]);

      if (!isMounted) return;
      if (obData.bids.length > 0) setBids(obData.bids);
      if (obData.asks.length > 0) setAsks(obData.asks);
      if (tickData) setTicker(tickData);
      console.log('=== [TRADE REST] Ticker Snapshot ===', tickData);
      if (fundData) {
        console.log('=== [TRADE REST] Funding Data ===', fundData);
        setFunding(fundData);
      }
      if (detailData) setContractDetails(detailData);
    };

    loadSnapshot();

    // 2. Real-time WebSocket Stream
    if (wsRef.current) {
      wsRef.current.destroy();
    }

    wsRef.current = new FuturesWebSocket(currentSymbol, {
      onOrderBook: (newBids, newAsks) => {
        if (!isMounted) return;
        if (newBids.length > 0) setBids(newBids);
        if (newAsks.length > 0) setAsks(newAsks);
      },
      onTicker: (newTicker) => {
        console.log('=== [TRADE WS] Live Ticker Update ===', newTicker);
        if (!isMounted) return;
        setTicker(newTicker);
      },
      onFunding: (newFunding) => {
        console.log('=== [TRADE WS] Live Funding Update ===', newFunding);
        if (!isMounted) return;
        setFunding(newFunding);
      },
    });

    return () => {
      isMounted = false;
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, [currentSymbol]);

  // Next funding countdown timer calculation
  useEffect(() => {
    const timer = setInterval(() => {
      if (!funding?.nextFundingTime) {
        setCountdownStr('--');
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

  const openAuth = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setAuthVisible(true);
  };

  const marks = [1, 2, 5, 10, 25, 50, 100, 200];
  const getLeveragePercent = () => {
    if (leverage <= 1) return 0;
    if (leverage >= 200) return 100;
    for (let i = 0; i < marks.length - 1; i++) {
      if (leverage >= marks[i] && leverage <= marks[i + 1]) {
        const range = marks[i + 1] - marks[i];
        const progress = (leverage - marks[i]) / range;
        const segmentWidth = 100 / (marks.length - 1);
        return (i * segmentWidth) + (progress * segmentWidth);
      }
    }
    return 0;
  };

  const [sliderWidth, setSliderWidth] = useState(0);

  const getLeverageFromPercent = (percent: number) => {
    if (percent <= 0) return 1;
    if (percent >= 100) return 200;
    const segmentWidth = 100 / (marks.length - 1);
    const index = Math.floor(percent / segmentWidth);
    if (index >= marks.length - 1) return 200;
    const progressInSegment = (percent % segmentWidth) / segmentWidth;
    const range = marks[index + 1] - marks[index];
    const value = marks[index] + (progressInSegment * range);
    return Math.max(1, Math.min(200, Math.round(value)));
  };

  const panResponder = React.useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => {
      if (sliderWidth > 24) {
        const positionX = evt.nativeEvent.locationX - 12;
        const trackWidth = sliderWidth - 24;
        const percent = Math.max(0, Math.min(100, (positionX / trackWidth) * 100));
        setLeverage(getLeverageFromPercent(percent));
      }
    },
    onPanResponderMove: (evt) => {
      if (sliderWidth > 24) {
        const positionX = evt.nativeEvent.locationX - 12;
        const trackWidth = sliderWidth - 24;
        const percent = Math.max(0, Math.min(100, (positionX / trackWidth) * 100));
        setLeverage(getLeverageFromPercent(percent));
      }
    },
  }), [sliderWidth]);

  // Formatted ticker & funding values (shows '--' when data is missing)
  const isINR = currentSymbol.endsWith('INR');
  const curSign = getCurrencySign(currentSymbol);
  const lastPrice = ticker?.lastPrice ? formatSymbolPrice(ticker.lastPrice, currentSymbol) : '--';
  const priceChangePercent = ticker?.priceChangePercent ? parseFloat(ticker.priceChangePercent) : null;
  const isPositiveChange = priceChangePercent !== null ? priceChangePercent >= 0 : true;
  const changeFormatted = priceChangePercent !== null ? `${isPositiveChange ? '+' : ''}${priceChangePercent.toFixed(2)}%` : '--';
  const quoteCurrency = isINR ? 'INR' : 'USDT';
  const quoteVolume24h = ticker?.quoteVolume ? `${curSign}${(parseFloat(ticker.quoteVolume) / 1e6).toFixed(1)}M` : '--';
  const baseVolume24h = ticker?.volume
    ? (parseFloat(ticker.volume) >= 1000 ? `${(parseFloat(ticker.volume) / 1e3).toFixed(1)}K` : parseFloat(ticker.volume).toFixed(2))
    : '--';
  const fundingRatePercent = funding?.fundingRate ? `${funding.fundingRate}${funding.fundingRate.endsWith('%') ? '' : '%'}` : '--';
  const markPriceFormatted = funding?.markPrice ? formatSymbolPrice(funding.markPrice, currentSymbol) : '--';
  const indexPriceFormatted = funding?.indexPrice ? formatSymbolPrice(funding.indexPrice, currentSymbol) : '--';

  // Empty placeholder rows with '--' if no order book depth received yet
  const emptyLevels = Array.from({ length: 7 }, () => ({ p: '--', s: '--', d: 0 }));
  const displayAsks = (asks.length > 0 ? asks : emptyLevels).slice(obFilter === 'both' ? -7 : -14);
  const displayBids = (bids.length > 0 ? bids : emptyLevels).slice(0, obFilter === 'both' ? 7 : 14);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* Top Margin Mode Header (Main Cross >) */}
      <TouchableOpacity
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 8,
          backgroundColor: colors.background,
        }}
        activeOpacity={0.7}
        onPress={() => {
          setSelectedMarginMode(marginMode);
          setManageModalVisible(true);
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 13, color: '#848E9C', fontWeight: '500' }}>Main</Text>
          <View style={{
            backgroundColor: '#1E2329',
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderRadius: 4,
            borderWidth: 1,
            borderColor: '#2B313A',
          }}>
            <Text style={{ fontSize: 11, color: '#848E9C', fontWeight: '600' }}>{marginMode}</Text>
          </View>
        </View>
        <ChevronRight size={14} color="#848E9C" />
      </TouchableOpacity>

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerLeft} onPress={() => setSymbolModalVisible(true)}>
          <Star color={colors.textSecondary} size={18} style={{ marginRight: 8, marginTop: 2 }} />
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.symbol}>{currentSymbol.replace('USDT', 'USD')}</Text>
              <ChevronDown size={16} color={colors.textPrimary} style={{ marginLeft: 2 }} />
            </View>
            <Text style={styles.symbolType}>{allSymbols.find(s => s.symbol === currentSymbol)?.name || 'Perpetual Contract'}</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.headerRight}>
          <Text style={[styles.currentPrice, { color: isPositiveChange ? colors.positive : colors.negative }]}>
            {lastPrice !== '--' ? `${curSign}${lastPrice}` : '--'} <MoreVertical size={14} color={isPositiveChange ? colors.positive : colors.negative} style={{ opacity: 0 }} />
          </Text>
          <Text style={[styles.priceChange, { color: isPositiveChange ? colors.positive : colors.negative }]}>{changeFormatted}</Text>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statsLeft}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>24h Vol ({quoteAsset})</Text>
            <Text style={styles.statValue}>{quoteVolume24h}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>24h Vol ({baseAsset})</Text>
            <Text style={styles.statValue}>{baseVolume24h}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>OI</Text>
            <Text style={styles.statValue}>{curSign}77.6M</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => setDetailsModalVisible(true)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ padding: 6 }}>
            <Calculator color={colors.textSecondary} size={16} style={{ marginRight: 12 }} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation?.navigate && navigation.navigate('Charts', { symbol: currentSymbol })}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ padding: 6 }}>
            <BarChart2 color={colors.primary} size={17} style={{ marginRight: 12 }} />
          </TouchableOpacity>
          <SlidersHorizontal color={colors.textSecondary} size={16} style={{ marginRight: 14 }} />
          <TouchableOpacity
            onPress={() => setFeeModalVisible(true)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ padding: 6 }}>
            <MoreVertical color={colors.textSecondary} size={16} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Funding Info (Tappable to view contract specs / funding breakdown) */}
      <TouchableOpacity
        style={styles.fundingInfo}
        activeOpacity={0.7}
        onPress={() => setDetailsModalVisible(true)}>
        <Text style={styles.fundingText}>Funding (8h) / Countdown</Text>
        <Text style={styles.fundingValue}>{fundingRatePercent} / {countdownStr}</Text>
      </TouchableOpacity>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View style={styles.mainTradeArea}>
          {/* Order Book Side */}
          <View style={styles.orderBook}>
            <View style={styles.orderBookHeader}>
              <Text style={styles.obLabel}>Price({currentSymbol.endsWith('INR') ? 'INR' : 'USD'})</Text>
              <Text style={styles.obLabel}>Size({currentSymbol.replace(/USDT|INR/, '')})</Text>
            </View>

            {/* Asks (Sell Orders) */}
            {(obFilter === 'both' || obFilter === 'asks') && displayAsks.map((item, i) => (
              <View key={'a' + i} style={styles.obRow}>
                <View style={[styles.depthBar, { width: `${item.d}%`, backgroundColor: 'rgba(246, 70, 93, 0.15)' }]} />
                <Text style={[styles.obPrice, { color: colors.negative }]}>{item.p}</Text>
                <Text style={styles.obSize}>{item.s}</Text>
              </View>
            ))}

            {/* Mid Spread View with Live Mark & Index Price (Delta Exchange style) */}
            <View style={styles.spreadView}>
              <Text style={[styles.spreadPrice, { color: isPositiveChange ? colors.positive : colors.negative }]}>
                {lastPrice !== '--' ? `${curSign}${lastPrice}` : '--'}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 8 }}>
                {/* Index Price badge (I) */}
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View
                    style={{
                      backgroundColor: colors.surfaceLight,
                      borderWidth: 0.8,
                      borderColor: colors.border,
                      borderRadius: 2,
                      width: 12,
                      height: 12,
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginRight: 3,
                    }}>
                    <Text style={{ fontSize: 8, fontWeight: 'bold', color: colors.textSecondary }}>I</Text>
                  </View>
                  <Text style={styles.spreadLabel}>{indexPriceFormatted}</Text>
                </View>

                {/* Mark Price badge (M) */}
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View
                    style={{
                      backgroundColor: colors.surfaceLight,
                      borderWidth: 0.8,
                      borderColor: colors.border,
                      borderRadius: 2,
                      width: 12,
                      height: 12,
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginRight: 3,
                    }}>
                    <Text style={{ fontSize: 8, fontWeight: 'bold', color: colors.textSecondary }}>M</Text>
                  </View>
                  <Text style={styles.spreadLabel}>{markPriceFormatted}</Text>
                </View>
              </View>
            </View>

            {/* Bids (Buy Orders) */}
            {(obFilter === 'both' || obFilter === 'bids') && displayBids.map((item, i) => (
              <View key={'b' + i} style={styles.obRow}>
                <View style={[styles.depthBar, { width: `${item.d}%`, backgroundColor: 'rgba(46, 189, 133, 0.12)' }]} />
                <Text style={[styles.obPrice, { color: colors.positive }]}>{item.p}</Text>
                <Text style={styles.obSize}>{item.s}</Text>
              </View>
            ))}

            <View style={{ flexDirection: 'row', marginTop: 12, justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity style={styles.obFooterBox} onPress={() => setDepthModalVisible(true)}>
                <LayoutGrid size={12} color={colors.textSecondary} style={{ marginRight: 6 }} />
                <Text style={styles.obFooterText}>{depthValue}</Text>
                <ChevronDown size={14} color={colors.textSecondary} style={{ marginLeft: 6 }} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.obFooterIconBox} onPress={() => setObModalVisible(true)}>
                <View style={{ width: 14, height: 14, justifyContent: 'space-between' }}>
                  {obFilter === 'both' ? (
                    <>
                      {/* Top (Sell / Asks): 2 red rows */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                        <View style={{ width: 7.5, height: 2, backgroundColor: colors.negative, borderRadius: 0.5 }} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                        <View style={{ width: 5.5, height: 2, backgroundColor: colors.negative, borderRadius: 0.5 }} />
                      </View>
                      {/* Bottom (Buy / Bids): 2 green rows */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                        <View style={{ width: 6.5, height: 2, backgroundColor: colors.positive, borderRadius: 0.5 }} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                        <View style={{ width: 8.5, height: 2, backgroundColor: colors.positive, borderRadius: 0.5 }} />
                      </View>
                    </>
                  ) : obFilter === 'bids' ? (
                    <>
                      {/* Bids only: 4 green rows */}
                      {[8, 5, 7, 6].map((w, idx) => (
                        <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                          <View style={{ width: w, height: 2, backgroundColor: colors.positive, borderRadius: 0.5 }} />
                        </View>
                      ))}
                    </>
                  ) : (
                    <>
                      {/* Asks only: 4 red rows */}
                      {[8, 6, 7, 5].map((w, idx) => (
                        <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ width: 4.5, height: 2, backgroundColor: '#848E9C', borderRadius: 0.5 }} />
                          <View style={{ width: w, height: 2, backgroundColor: colors.negative, borderRadius: 0.5 }} />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Order Entry Side */}
          <View style={styles.orderEntry}>
            <View style={styles.actionTabs}>
              <TouchableOpacity onPress={() => setActiveTab('Long')} style={[styles.actionTab, activeTab === 'Long' ? styles.activeLongTab : { backgroundColor: 'transparent' }]}>
                <Text style={[styles.actionTabText, activeTab === 'Long' ? { color: colors.positive } : { color: colors.textSecondary }]}>Long</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setActiveTab('Short')} style={[styles.actionTab, activeTab === 'Short' ? styles.activeShortTab : { backgroundColor: 'transparent' }]}>
                <Text style={[styles.actionTabText, activeTab === 'Short' ? { color: colors.negative } : { color: colors.textSecondary }]}>Short</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <TouchableOpacity style={styles.selectorField} onPress={() => setLeverageModalVisible(true)}>
                <Text style={styles.inputText}>{leverage}x</Text>
                <ChevronDown size={12} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.selectorField} onPress={() => setOrderTypeModalVisible(true)}>
                <Text style={styles.inputText}>{orderType}</Text>
                <ChevronDown size={12} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.qtyContainer}>
              <View style={styles.inputField}>
                <Text style={styles.inputLabel}>Qty</Text>
                <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center' }} onPress={() => setQtyTypeModalVisible(true)}>
                  <Text style={styles.inputText}>{qtyType}</Text>
                  <ChevronDown size={12} color={colors.textSecondary} style={{ marginLeft: 4 }} />
                </TouchableOpacity>
              </View>
              <View style={styles.qtySubtextRow}>
                <Text style={styles.qtySubtext}>~ {currentSymbol.replace(/USDT|INR/, '')}</Text>
                <Text style={styles.qtySubtext}>1 Lot = 0.001 {currentSymbol.replace(/USDT|INR/, '')}</Text>
              </View>
            </View>

            <View style={styles.percentageRow}>
              {['25%', '50%', '75%', '100%'].map((pct) => (
                <TouchableOpacity
                  key={pct}
                  style={[styles.pctBtn, qtyPercent === pct && { backgroundColor: 'rgba(255,153,0,0.1)', borderWidth: 1, borderColor: colors.primary, paddingVertical: 5 }]}
                  onPress={() => setQtyPercent(pct)}
                >
                  <Text style={[styles.pctText, qtyPercent === pct && { color: colors.primary, fontWeight: 'bold' }]}>{pct}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.checkboxRow} onPress={() => setTpSl(!tpSl)}>
              {tpSl ? <CheckSquare size={16} color={colors.primary} /> : <Square size={16} color={colors.textSecondary} />}
              <Text style={[styles.checkboxText, tpSl && { color: colors.textPrimary }]}>TP/SL</Text>
            </TouchableOpacity>

            {tpSl && (
              <View style={{ gap: 8, marginBottom: 16 }}>
                <View style={[styles.inputField, { paddingVertical: 8 }]}>
                  <Text style={styles.inputLabel}>Take Profit</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.inputText}>{isINR ? 'INR' : 'USDT'}</Text>
                  </View>
                </View>
                <View style={[styles.inputField, { paddingVertical: 8 }]}>
                  <Text style={styles.inputLabel}>Stop Loss</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.inputText}>{isINR ? 'INR' : 'USDT'}</Text>
                  </View>
                </View>
              </View>
            )}

            <View style={styles.reqAvblRow}>
              <Text style={styles.reqAvblLabel}>Req. | Avbl.</Text>
              <Text style={styles.reqAvblValue}>0 | - {isINR ? 'INR' : 'USDT'}</Text>
            </View>

            <View style={styles.authButtons}>
              <TouchableOpacity style={styles.tradeAuthBtn} onPress={() => openAuth('signup')}>
                <Text style={styles.tradeAuthBtnText}>Sign Up to Trade</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.tradeAuthBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, marginTop: 8 }]} onPress={() => openAuth('login')}>
                <Text style={[styles.tradeAuthBtnText, { color: colors.textPrimary }]}>Log In</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={[styles.checkboxRow, { marginTop: 16 }]} onPress={() => setReduceOnly(!reduceOnly)}>
              {reduceOnly ? <CheckSquare size={14} color={colors.textSecondary} /> : <Square size={14} color={colors.textSecondary} />}
              <Text style={styles.checkboxText}>Reduce Only</Text>
              <Info size={12} color={colors.textSecondary} style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            <View style={styles.bannerContainer}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerText}>Scalper Offer: save up to <Text style={{ color: colors.positive }}>100%</Text></Text>
                <Text style={styles.bannerText}>fees</Text>
              </View>
              <TouchableOpacity style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>Activate</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Delta Exchange Style Position and Open Orders Section */}
        <View style={styles.bottomTabsContainer}>
          {/* Tab Navigation */}
          <View style={styles.bottomTabsHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity
                style={styles.bottomTabButton}
                onPress={() => setBottomTab('positions')}
              >
                <Text style={[
                  styles.bottomTabTitle,
                  bottomTab === 'positions' && styles.activeBottomTabTitle
                ]}>
                  Position
                </Text>
                {bottomTab === 'positions' && <View style={styles.bottomTabIndicator} />}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.bottomTabButton}
                onPress={() => setBottomTab('orders')}
              >
                <Text style={[
                  styles.bottomTabTitle,
                  bottomTab === 'orders' && styles.activeBottomTabTitle
                ]}>
                  Open Orders (0)
                </Text>
                {bottomTab === 'orders' && <View style={styles.bottomTabIndicator} />}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={{ padding: 4 }}
              onPress={() => openAuth('login')}
            >
              <FileText size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          <View style={styles.bottomTabContent}>
            <View style={styles.emptyStateBox}>
              <View style={styles.emptyIconCircle}>
                <FileText size={28} color={colors.textSecondary} />
              </View>
              <Text style={styles.emptyStateTitle}>
                {bottomTab === 'positions' ? 'No Open Positions' : 'No Open Orders'}
              </Text>
              <Text style={styles.emptyStateSubtitle}>
                {bottomTab === 'positions'
                  ? 'Your open futures positions and unrealized P&L will show here.'
                  : 'Your active pending limit and stop orders will appear here.'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <AuthModal visible={authVisible} onClose={() => setAuthVisible(false)} initialMode={authMode} />

      {/* Symbol Selection Modal */}
      {symbolModalVisible && (
        <Modal transparent animationType="slide" visible={symbolModalVisible} onRequestClose={() => setSymbolModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setSymbolModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { maxHeight: '70%', paddingBottom: 24 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Select Market</Text>
                <TouchableOpacity onPress={() => setSymbolModalVisible(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceLight, borderRadius: 8, paddingHorizontal: 12, marginBottom: 16 }}>
                <Search size={16} color={colors.textSecondary} />
                <TextInput
                  placeholder="Search contract (e.g. BTC, ETH)..."
                  placeholderTextColor={colors.textSecondary}
                  value={symbolSearch}
                  onChangeText={setSymbolSearch}
                  style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 8, color: colors.textPrimary, fontSize: 14 }}
                />
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {allSymbols.filter(s => s.symbol.toLowerCase().includes(symbolSearch.toLowerCase())).map((item) => (
                  <TouchableOpacity
                    key={item.symbol}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                    onPress={() => {
                      setCurrentSymbol(item.symbol);
                      setSymbolModalVisible(false);
                      setSymbolSearch('');
                    }}
                  >
                    <View>
                      <Text style={{ color: item.symbol === currentSymbol ? colors.primary : colors.textPrimary, fontSize: 15, fontWeight: 'bold' }}>
                        {item.symbol}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>{item.name}</Text>
                    </View>
                    <View style={{ backgroundColor: item.quote === 'INR' ? 'rgba(240,185,11,0.15)' : 'rgba(46,189,133,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
                      <Text style={{ color: item.quote === 'INR' ? '#F0B90B' : colors.positive, fontSize: 11, fontWeight: 'bold' }}>{item.quote}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Orderbook Filter Modal (Delta Exchange Style with Red/Green Boxes) */}
      {obModalVisible && (
        <Modal transparent animationType="slide" visible={obModalVisible} onRequestClose={() => setObModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setObModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 30 }]}>
              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <View style={{ width: 24 }} />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Orderbook Layout</Text>
                <TouchableOpacity onPress={() => setObModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* 3 Layout Options */}
              <View style={{ gap: 10 }}>
                {/* 1. Default (Both Bids & Asks) */}
                <TouchableOpacity
                  style={[
                    styles.deltaLayoutCard,
                    obFilter === 'both' && { borderColor: colors.primary, backgroundColor: 'rgba(247, 147, 26, 0.08)' }
                  ]}
                  onPress={() => { setObFilter('both'); setObModalVisible(false); }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={styles.deltaLayoutBox}>
                      <View style={{ width: 20, height: 8, backgroundColor: colors.negative, borderRadius: 2, marginBottom: 3 }} />
                      <View style={{ width: 20, height: 8, backgroundColor: colors.positive, borderRadius: 2 }} />
                    </View>
                    <View>
                      <Text style={[styles.deltaLayoutTitle, obFilter === 'both' && { color: colors.primary }]}>Default</Text>
                      <Text style={styles.deltaLayoutDesc}>Buy and Sell orders (Default)</Text>
                    </View>
                  </View>
                  {obFilter === 'both' && <Check size={18} color={colors.primary} />}
                </TouchableOpacity>

                {/* 2. Buy Only (Bids) */}
                <TouchableOpacity
                  style={[
                    styles.deltaLayoutCard,
                    obFilter === 'bids' && { borderColor: colors.primary, backgroundColor: 'rgba(247, 147, 26, 0.08)' }
                  ]}
                  onPress={() => { setObFilter('bids'); setObModalVisible(false); }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={styles.deltaLayoutBox}>
                      <View style={{ width: 20, height: 18, backgroundColor: colors.positive, borderRadius: 2 }} />
                    </View>
                    <View>
                      <Text style={[styles.deltaLayoutTitle, obFilter === 'bids' && { color: colors.primary }]}>Bids Only</Text>
                      <Text style={styles.deltaLayoutDesc}>Show only Buy orders</Text>
                    </View>
                  </View>
                  {obFilter === 'bids' && <Check size={18} color={colors.primary} />}
                </TouchableOpacity>

                {/* 3. Sell Only (Asks) */}
                <TouchableOpacity
                  style={[
                    styles.deltaLayoutCard,
                    obFilter === 'asks' && { borderColor: colors.primary, backgroundColor: 'rgba(247, 147, 26, 0.08)' }
                  ]}
                  onPress={() => { setObFilter('asks'); setObModalVisible(false); }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={styles.deltaLayoutBox}>
                      <View style={{ width: 20, height: 18, backgroundColor: colors.negative, borderRadius: 2 }} />
                    </View>
                    <View>
                      <Text style={[styles.deltaLayoutTitle, obFilter === 'asks' && { color: colors.primary }]}>Asks Only</Text>
                      <Text style={styles.deltaLayoutDesc}>Show only Sell orders</Text>
                    </View>
                  </View>
                  {obFilter === 'asks' && <Check size={18} color={colors.primary} />}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Depth Selector Bottom Sheet Modal (Delta Exchange Style) */}
      {depthModalVisible && (
        <Modal transparent animationType="slide" visible={depthModalVisible} onRequestClose={() => setDepthModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDepthModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 30 }]}>
              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <View style={{ width: 24 }} />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Depth</Text>
                <TouchableOpacity onPress={() => setDepthModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Depth List Options */}
              <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                {['0.05', '0.1', '1', '10'].map((val) => {
                  const isSelected = depthValue === val;
                  return (
                    <TouchableOpacity
                      key={val}
                      style={{ width: '100%', paddingVertical: 16, alignItems: 'center' }}
                      onPress={() => {
                        setDepthValue(val);
                        setDepthModalVisible(false);
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: isSelected ? 'bold' : '500', color: isSelected ? colors.primary : colors.textPrimary }}>
                        {val}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Leverage Modal */}
      {leverageModalVisible && (
        <Modal transparent animationType="slide" visible={leverageModalVisible} onRequestClose={() => setLeverageModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setLeverageModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 30 }]}>

              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <View style={{ width: 24 }} />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Leverage</Text>
                <TouchableOpacity onPress={() => setLeverageModalVisible(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Leverage Control Input Box */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#1E2329',
                borderWidth: 1,
                borderColor: '#2B313A',
                borderRadius: 8,
                height: 48,
                paddingHorizontal: 8,
                marginBottom: 28,
              }}>
                <TouchableOpacity
                  style={{
                    width: 34,
                    height: 34,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#2B313A',
                    borderRadius: 6,
                  }}
                  onPress={() => setLeverage(prev => Math.max(1, prev - 1))}
                >
                  <Minus size={16} color="#848E9C" />
                </TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>{leverage}x</Text>
                <TouchableOpacity
                  style={{
                    width: 34,
                    height: 34,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#2B313A',
                    borderRadius: 6,
                  }}
                  onPress={() => setLeverage(prev => Math.min(200, prev + 1))}
                >
                  <Plus size={16} color="#848E9C" />
                </TouchableOpacity>
              </View>

              {/* Delta Realistic Slider */}
              <View style={{ marginBottom: 34, paddingHorizontal: 12 }}>
                <View
                  style={{ position: 'relative', height: 48, justifyContent: 'center' }}
                  onLayout={(e) => setSliderWidth(e.nativeEvent.layout.width)}
                  {...panResponder.panHandlers}
                >
                  {/* Track container with exact 12px inset so track starts and ends exactly at 1x and 200x ticks */}
                  <View style={{ position: 'absolute', left: 12, right: 12, height: 3.5, justifyContent: 'center' }} pointerEvents="none">
                    {/* Background Track */}
                    <View style={{ width: '100%', height: 3.5, borderRadius: 2, backgroundColor: '#3A404D', position: 'absolute' }} />
                    {/* Active Track (Orange) */}
                    <View
                      style={{
                        position: 'absolute',
                        left: 0,
                        width: `${getLeveragePercent()}%`,
                        height: 3.5,
                        borderRadius: 2,
                        backgroundColor: colors.primary,
                      }}
                    />
                    {/* Delta Thumb: Hollow Ring (Khali / Unfilled ring) */}
                    <View
                      style={{
                        position: 'absolute',
                        left: `${getLeveragePercent()}%`,
                        width: 16,
                        height: 16,
                        borderRadius: 8,
                        backgroundColor: '#1E2329',
                        borderWidth: 2.5,
                        borderColor: colors.primary,
                        marginLeft: -8,
                        elevation: 3,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.25,
                        shadowRadius: 2,
                      }}
                    />
                  </View>

                  {/* Vertical Tick Marks & Labels */}
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                    pointerEvents="none"
                  >
                    {marks.map((val) => {
                      const isPassed = val <= leverage;
                      return (
                        <View key={val} style={{ alignItems: 'center', width: 24 }}>
                          {/* Vertical notch tick */}
                          <View
                            style={{
                              width: 2,
                              height: 8,
                              borderRadius: 1,
                              backgroundColor: isPassed ? colors.primary : '#4E5564',
                            }}
                          />
                          {/* Label below tick */}
                          <Text
                            style={{
                              position: 'absolute',
                              top: 14,
                              fontSize: 10,
                              color: '#848E9C',
                              fontWeight: '400',
                              textAlign: 'center',
                              width: 36,
                            }}
                          >
                            {val}x
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Max Position */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, marginTop: 4 }}>
                <Text style={{ fontSize: 13, color: '#848E9C', fontWeight: '500' }}>Max Position at {leverage}x</Text>
                <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: 'bold' }}>
                  {isINR ? '83,00,000.0 INR' : `${(leverage * 10000).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} USD`}
                </Text>
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={{
                  backgroundColor: colors.primary,
                  paddingVertical: 14,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
                onPress={() => setLeverageModalVisible(false)}
              >
                <Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 15 }}>Set to {leverage}x</Text>
              </TouchableOpacity>

            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Order Type Modal */}
      {orderTypeModalVisible && (
        <Modal transparent animationType="slide" visible={orderTypeModalVisible} onRequestClose={() => setOrderTypeModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOrderTypeModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 30 }]}>

              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <View style={{ width: 24 }} />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Order Type</Text>
                <TouchableOpacity onPress={() => setOrderTypeModalVisible(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Options */}
              <View>
                {orderTypes.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={{ paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                    onPress={() => { setOrderType(type); setOrderTypeModalVisible(false); }}
                  >
                    <Text style={{ fontSize: 14, color: orderType === type ? colors.primary : colors.textPrimary, textAlign: 'center', flex: 1, marginLeft: 24 }}>{type}</Text>
                    <View style={{ width: 24, alignItems: 'flex-end' }}>
                      {orderType === type && <Check size={16} color={colors.primary} />}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Qty Type Modal (Dropdown) */}
      {qtyTypeModalVisible && (
        <Modal transparent animationType="fade" visible={qtyTypeModalVisible} onRequestClose={() => setQtyTypeModalVisible(false)}>
          <TouchableOpacity style={{ flex: 1, backgroundColor: 'transparent' }} activeOpacity={1} onPress={() => setQtyTypeModalVisible(false)}>
            <View style={{ position: 'absolute', top: 310, right: 16, backgroundColor: colors.surfaceLight, borderRadius: 8, width: 140, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, paddingVertical: 8, borderWidth: 1, borderColor: colors.border }}>
              {qtyTypes.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={{ paddingVertical: 14, paddingHorizontal: 20 }}
                  onPress={() => { setQtyType(type); setQtyTypeModalVisible(false); }}
                >
                  <Text style={{ color: qtyType === type ? colors.primary : colors.textPrimary, fontSize: 14 }}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Contract Details Modal (Calculator Icon Click) */}
      {detailsModalVisible && (
        <Modal transparent animationType="slide" visible={detailsModalVisible} onRequestClose={() => setDetailsModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setDetailsModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 28, maxHeight: '82%' }]}>
              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <View style={{ width: 24 }} />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>Contract Details</Text>
                <TouchableOpacity onPress={() => setDetailsModalVisible(false)}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {/* 2x3 Metrics Grid Card */}
                <View style={{ backgroundColor: colors.surfaceLight, borderRadius: 10, padding: 14, marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>24h Vol ({quoteAsset})</Text>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: colors.textPrimary, marginTop: 3 }}>
                        {quoteVolume24h}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
                        {baseVolume24h} {baseAsset}
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>OI</Text>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: colors.textPrimary, marginTop: 3 }}>
                        {curSign}58.2M
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>24h High</Text>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: colors.textPrimary, marginTop: 3 }}>
                        {curSign}{ticker?.highPrice ? formatSymbolPrice(ticker.highPrice, currentSymbol) : (isINR ? '79,80,000.00' : '84,250.00')}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>Funding</Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{ fontSize: 13, fontWeight: 'bold', color: parseFloat(funding?.fundingRate || '0') < 0 ? colors.negative : colors.positive, marginTop: 3 }}>
                        {fundingRatePercent} /8h
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>Next Funding In</Text>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: colors.textPrimary, marginTop: 3 }}>
                        {countdownStr}
                      </Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>24h Low</Text>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: colors.textPrimary, marginTop: 3 }}>
                        {curSign}{ticker?.lowPrice ? formatSymbolPrice(ticker.lowPrice, currentSymbol) : (isINR ? '78,90,000.00' : '82,916.70')}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Detailed Specifications Key-Value List */}
                <View style={{ gap: 14, marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Type</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      {contractDetails?.contractType === 'PERPETUAL' ? 'Linear' : (contractDetails?.contractType || 'Linear')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Lot Size</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      0.001 {contractDetails?.baseAsset || currentSymbol.replace(/USDT|INR/, '')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Effective Settlement Currency</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      {contractDetails?.market || (currentSymbol.endsWith('INR') ? 'INR' : 'USDT')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Initial Margin</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      {contractDetails?.maxLeverage ? `${(100 / parseFloat(contractDetails.maxLeverage)).toFixed(1)}%` : '0.5%'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Max Leverage</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      {contractDetails?.maxLeverage ? `${contractDetails.maxLeverage}x` : `${leverage}x`}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Maintenance Margin</Text>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                      {contractDetails?.maintMarginPercent ? `${contractDetails.maintMarginPercent}%` : (contractDetails?.maintenanceMarginPercentage ? `${contractDetails.maintenanceMarginPercentage}%` : '0.25%')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Underlying Index</Text>
                    <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '600' }}>
                      .{currentSymbol.replace(/USDT|INR/, '')}{isINR ? 'INR' : 'USD'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Position Limit</Text>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: '500' }}>
                        1,000.00 {contractDetails?.baseAsset || currentSymbol.replace(/USDT|INR/, '')}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                        {isINR ? '20,00,00,000 INR' : '2,500,000 USD'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>Status</Text>
                    <Text style={{ fontSize: 13, color: colors.positive, fontWeight: 'bold' }}>
                      Operational
                    </Text>
                  </View>
                </View>

                {/* See Full Contract Specs link */}
                <TouchableOpacity
                  style={{ alignSelf: 'center', marginBottom: 20 }}
                  onPress={() => setDetailsModalVisible(false)}
                >
                  <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>
                    See Full Contract Specs ↗
                  </Text>
                </TouchableOpacity>

                {/* Dismiss Button */}
                <TouchableOpacity
                  style={{
                    backgroundColor: 'transparent',
                    borderWidth: 1,
                    borderColor: '#E65100',
                    borderRadius: 8,
                    paddingVertical: 13,
                    alignItems: 'center',
                    marginBottom: 10,
                  }}
                  onPress={() => setDetailsModalVisible(false)}
                >
                  <Text style={{ color: '#F7931A', fontSize: 14, fontWeight: 'bold' }}>
                    Dismiss
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Fee for Selected Contract Modal (Three Dots / MoreVertical Click) */}
      {feeModalVisible && (
        <Modal transparent animationType="slide" visible={feeModalVisible} onRequestClose={() => setFeeModalVisible(false)}>
          <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setFeeModalVisible(false)}>
            <TouchableOpacity activeOpacity={1} style={[styles.modalContent, { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, borderTopLeftRadius: 16, borderTopRightRadius: 16 }]}>
              {/* Header */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <View style={{ width: 20 }} />
                <Text style={{ fontSize: 15, fontWeight: 'bold', color: colors.textPrimary }}>
                  Fee for selected contract
                </Text>
                <TouchableOpacity onPress={() => setFeeModalVisible(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Maker Fee & Taker Fee Columns */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 12, marginBottom: 24 }}>
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>
                    {contractDetails?.makerFee != null ? `${contractDetails.makerFee}%` : (isINR ? '0.05%' : '0.02%')}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                    Maker Fee
                  </Text>
                </View>

                {/* Vertical Divider */}
                <View style={{ width: 1, height: 32, backgroundColor: colors.border }} />

                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.textPrimary }}>
                    {contractDetails?.takerFee != null ? `${contractDetails.takerFee}%` : (isINR ? '0.1%' : '0.05%')}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                    Taker Fee
                  </Text>
                </View>
              </View>

              {/* Your Fee Voucher Card */}
              <View style={{ backgroundColor: colors.surfaceLight, borderRadius: 10, padding: 16, marginBottom: 24 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textPrimary }}>
                    Your Fee Voucher
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#F7931A' }}>
                    {curSign}0.00
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 16 }}>
                  Fee Voucher can be used for paying 100% of trading fees.
                </Text>
                <TouchableOpacity style={{ marginTop: 6 }}>
                  <Text style={{ fontSize: 11, color: '#F7931A', fontWeight: '500' }}>
                    Learn more
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Dismiss Button */}
              <TouchableOpacity
                style={{
                  backgroundColor: 'transparent',
                  borderWidth: 1,
                  borderColor: '#E65100',
                  borderRadius: 8,
                  paddingVertical: 13,
                  alignItems: 'center',
                  marginBottom: 8,
                }}
                onPress={() => setFeeModalVisible(false)}
              >
                <Text style={{ color: '#F7931A', fontSize: 14, fontWeight: 'bold' }}>
                  Dismiss
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Manage / Margin Mode Modal (Delta Exchange Style) */}
      {manageModalVisible && (
        <Modal
          transparent
          animationType="slide"
          visible={manageModalVisible}
          onRequestClose={() => setManageModalVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setManageModalVisible(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={[
                styles.modalContent,
                {
                  paddingHorizontal: 20,
                  paddingTop: 16,
                  paddingBottom: 28,
                  backgroundColor: '#181A20',
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                },
              ]}
            >
              {/* Header */}
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 20,
                }}
              >
                <View style={{ width: 24 }} />
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: 'bold',
                    color: colors.textPrimary,
                  }}
                >
                  Manage
                </Text>
                <TouchableOpacity
                  onPress={() => setManageModalVisible(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <X size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Account Info Box */}
              <View
                style={{
                  backgroundColor: '#1E2329',
                  borderRadius: 10,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  marginBottom: 20,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 13, color: '#848E9C' }}>
                    Account in Use
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: colors.textPrimary,
                    }}
                  >
                    Main
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 13, color: '#848E9C' }}>
                    Available Margin
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: colors.textPrimary,
                    }}
                  >
                    0 USD
                  </Text>
                </View>
              </View>

              {/* MARGIN MODE Title */}
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: '#848E9C',
                  letterSpacing: 0.8,
                  marginBottom: 12,
                }}
              >
                MARGIN MODE
              </Text>

              {/* Cards: Cross, Isolated, Portfolio */}
              <View style={{ gap: 12, marginBottom: 24 }}>
                {/* 1. Cross */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSelectedMarginMode('Cross')}
                  style={{
                    backgroundColor: '#1E2329',
                    borderRadius: 10,
                    padding: 16,
                    borderWidth: 1.5,
                    borderColor:
                      selectedMarginMode === 'Cross' ? '#F7931A' : '#2B313A',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: 'bold',
                          color: colors.textPrimary,
                        }}
                      >
                        Cross
                      </Text>
                      {marginMode === 'Cross' && (
                        <View
                          style={{
                            backgroundColor: 'rgba(247, 147, 26, 0.15)',
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 4,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              color: '#F7931A',
                              fontWeight: '600',
                            }}
                          >
                            Current
                          </Text>
                        </View>
                      )}
                    </View>
                    {selectedMarginMode === 'Cross' ? (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: '#F7931A',
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                      >
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: '#848E9C',
                        }}
                      />
                    )}
                  </View>

                  {/* Bullet points */}
                  <View style={{ gap: 6 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Trade all instruments / pairs
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Flexible leverage
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        PnL Offset
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* 2. Isolated */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSelectedMarginMode('Isolated')}
                  style={{
                    backgroundColor: '#1E2329',
                    borderRadius: 10,
                    padding: 16,
                    borderWidth: 1.5,
                    borderColor:
                      selectedMarginMode === 'Isolated' ? '#F7931A' : '#2B313A',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: 'bold',
                          color: colors.textPrimary,
                        }}
                      >
                        Isolated
                      </Text>
                      {marginMode === 'Isolated' && (
                        <View
                          style={{
                            backgroundColor: 'rgba(247, 147, 26, 0.15)',
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 4,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              color: '#F7931A',
                              fontWeight: '600',
                            }}
                          >
                            Current
                          </Text>
                        </View>
                      )}
                    </View>
                    {selectedMarginMode === 'Isolated' ? (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: '#F7931A',
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                      >
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: '#848E9C',
                        }}
                      />
                    )}
                  </View>

                  {/* Bullet points */}
                  <View style={{ gap: 6 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Trade all instruments / pairs
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Flexible leverage
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        No PnL Offset. Each position is independent
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* 3. Portfolio */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSelectedMarginMode('Portfolio')}
                  style={{
                    backgroundColor: '#1E2329',
                    borderRadius: 10,
                    padding: 16,
                    borderWidth: 1.5,
                    borderColor:
                      selectedMarginMode === 'Portfolio' ? '#F7931A' : '#2B313A',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: 'bold',
                          color: colors.textPrimary,
                        }}
                      >
                        Portfolio
                      </Text>
                      {marginMode === 'Portfolio' && (
                        <View
                          style={{
                            backgroundColor: 'rgba(247, 147, 26, 0.15)',
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 4,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              color: '#F7931A',
                              fontWeight: '600',
                            }}
                          >
                            Current
                          </Text>
                        </View>
                      )}
                    </View>
                    {selectedMarginMode === 'Portfolio' ? (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: '#F7931A',
                          justifyContent: 'center',
                          alignItems: 'center',
                        }}
                      >
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: '#848E9C',
                        }}
                      />
                    )}
                  </View>

                  {/* Bullet points */}
                  <View style={{ gap: 6 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Trade only BTC and ETH futures & options
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        PnL Offset
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Check size={14} color="#0ECB81" />
                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textSecondary,
                        }}
                      >
                        Risk Offset
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Action Button: Switch to X Margin OR Dismiss */}
              {selectedMarginMode !== marginMode ? (
                <TouchableOpacity
                  style={{
                    backgroundColor: '#F7931A',
                    borderRadius: 8,
                    paddingVertical: 14,
                    alignItems: 'center',
                  }}
                  onPress={() => {
                    setMarginMode(selectedMarginMode);
                    setManageModalVisible(false);
                  }}
                >
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: 'bold',
                    }}
                  >
                    Switch to {selectedMarginMode} Margin
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={{
                    backgroundColor: 'transparent',
                    borderWidth: 1,
                    borderColor: '#E65100',
                    borderRadius: 8,
                    paddingVertical: 13,
                    alignItems: 'center',
                  }}
                  onPress={() => setManageModalVisible(false)}
                >
                  <Text
                    style={{
                      color: '#F7931A',
                      fontSize: 14,
                      fontWeight: 'bold',
                    }}
                  >
                    Dismiss
                  </Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border },
  headerLeft: { flexDirection: 'row' },
  symbol: { color: colors.textPrimary, fontSize: 18, fontWeight: 'bold' },
  symbolType: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  headerRight: { alignItems: 'flex-end' },
  currentPrice: { fontSize: 18, fontWeight: 'bold' },
  priceChange: { fontSize: 12, marginTop: 2 },

  statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  statsLeft: { flexDirection: 'row', gap: 24 },
  statItem: { alignItems: 'flex-start' },
  statLabel: { color: colors.textSecondary, fontSize: 10 },
  statValue: { color: colors.textPrimary, fontSize: 11, fontWeight: '600', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },

  fundingInfo: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  fundingText: { color: colors.textSecondary, fontSize: 10 },
  fundingValue: { color: colors.textPrimary, fontSize: 10 },

  mainTradeArea: { flexDirection: 'row', flex: 1, padding: 12 },
  orderBook: { flex: 1.1, paddingRight: 12 },
  orderBookHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  obLabel: { color: colors.textSecondary, fontSize: 10 },
  obRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2, position: 'relative', overflow: 'hidden', paddingVertical: 2 },
  depthBar: { position: 'absolute', right: 0, top: 0, bottom: 0, borderRadius: 2 },
  obPrice: { fontSize: 12, fontWeight: '500' },
  obSize: { color: colors.textPrimary, fontSize: 12 },
  spreadView: { paddingVertical: 8, marginVertical: 4 },
  spreadPrice: { fontSize: 16, fontWeight: 'bold' },
  spreadLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 2 },
  obFooterBox: {
    backgroundColor: '#1E2329',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#2B313A',
  },
  obFooterIconBox: {
    backgroundColor: '#1E2329',
    width: 28,
    height: 28,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#2B313A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  obFooterText: { color: colors.textPrimary, fontSize: 12, fontWeight: '500' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.surface, padding: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  modalTitle: { color: colors.textSecondary, fontSize: 14, marginBottom: 16, fontWeight: 'bold' },
  modalOption: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  modalOptionText: { color: colors.textPrimary, fontSize: 16 },

  orderEntry: { flex: 1.4 },
  actionTabs: { flexDirection: 'row', backgroundColor: colors.surfaceLight, borderRadius: 6, padding: 2, marginBottom: 16 },
  actionTab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 4 },
  activeLongTab: { backgroundColor: '#023224', borderWidth: 1, borderColor: colors.positive },
  activeShortTab: { backgroundColor: '#38161D', borderWidth: 1, borderColor: colors.negative },
  actionTabText: { fontWeight: '600', fontSize: 13 },

  inputGroup: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  selectorField: { flex: 1, backgroundColor: colors.surfaceLight, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 4 },

  qtyContainer: { marginBottom: 12 },
  inputField: { backgroundColor: colors.surfaceLight, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 4 },
  inputLabel: { color: colors.textSecondary, fontSize: 12 },
  inputText: { color: colors.textPrimary, fontSize: 12 },
  qtySubtextRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, paddingHorizontal: 2 },
  qtySubtext: { color: colors.textSecondary, fontSize: 9 },

  percentageRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  pctBtn: { backgroundColor: colors.surfaceLight, flex: 1, marginHorizontal: 2, paddingVertical: 6, alignItems: 'center', borderRadius: 4 },
  pctText: { color: colors.textSecondary, fontSize: 10 },

  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  checkboxText: { color: colors.textSecondary, fontSize: 11, marginLeft: 6 },

  reqAvblRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  reqAvblLabel: { color: colors.textSecondary, fontSize: 11 },
  reqAvblValue: { color: colors.textPrimary, fontSize: 11, fontWeight: '500' },

  authButtons: { gap: 8 },
  tradeAuthBtn: { backgroundColor: colors.primary, paddingVertical: 10, borderRadius: 4, alignItems: 'center' },
  tradeAuthBtnText: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },

  bannerContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(51,185,145,0.05)', borderWidth: 1, borderColor: 'rgba(51,185,145,0.2)', padding: 8, borderRadius: 4, marginTop: 16 },
  bannerText: { color: colors.textSecondary, fontSize: 10 },
  bannerBtn: { backgroundColor: 'rgba(51,185,145,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4 },
  bannerBtnText: { color: colors.positive, fontSize: 10, fontWeight: 'bold' },

  /* Delta Orderbook Layout Modal Styles */
  deltaLayoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
  },
  deltaLayoutBox: {
    width: 32,
    height: 32,
    backgroundColor: colors.surface,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  deltaLayoutTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: 'bold',
  },
  deltaLayoutDesc: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },

  /* Delta Bottom Tabs Styles */
  bottomTabsContainer: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  bottomTabsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bottomTabButton: {
    paddingVertical: 14,
    marginRight: 24,
    position: 'relative',
  },
  bottomTabTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeBottomTabTitle: {
    color: colors.textPrimary,
    fontWeight: 'bold',
  },
  bottomTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.primary,
    borderRadius: 1,
  },
  bottomTabContent: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 180,
  },
  emptyStateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyStateTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
});
