import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  AppState,
  Animated,
  StatusBar,
  TextInput,
  Dimensions,
} from 'react-native';
import Svg, { Path, Polygon, Polyline, Circle } from 'react-native-svg';
import MoonLogo from '../components/MoonLogo';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { useAuth } from '../context/AuthContext';
import {
  ChevronRight,
  Newspaper,
  Star,
  Plus,
  Search,
  ScanLine,
  Wallet,
  Bell,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchAllContractsMarkets,
  fetchContracts,
  fetchAvailableSymbols,
  fetchTickersBatch,
  MultiTickerWebSocket,
  TickerData,
  ContractInfo,
  formatSymbolPrice,
} from '../services/apiService';

const MARKET_NAV_TABS = ['Overview', 'Watchlist', 'Futures', 'Options'];

const CALENDAR_DAYS = [
  { day: 'Mon', date: '13', active: true },
  { day: 'Tue', date: '14', active: false },
  { day: 'Wed', date: '15', active: false },
  { day: 'Thu', date: '16', active: false },
  { day: 'Fri', date: '17', active: false },
  { day: 'Sat', date: '18', active: false },
  { day: 'Sun', date: '19', active: false },
];

const ECONOMIC_EVENTS = [
  {
    time: '18:00',
    title: 'USD · Core CPI (MoM)',
    subtitle: 'US · Forecast 0.3% · Previous 0.3%',
    impact: 3, // red bars
  },
  {
    time: '18:00',
    title: 'USD · CPI (YoY)',
    subtitle: 'US · Forecast 2.9% · Previous 3.0%',
    impact: 3, // red bars
  },
  {
    time: '20:30',
    title: 'USD · Cleveland Fed CPI (MoM)',
    subtitle: 'US · Forecast 0.3% · Previous 0.3%',
    impact: 2, // orange bars
  },
];

const TRENDING_NEWS = [
  {
    id: '1',
    title: 'Bitcoin holds above $82K as ETF inflows return',
    time: '15:21',
  },
  {
    id: '2',
    title: 'RBI keeps repo rate unchanged, signals data-...',
    time: '14:56',
  },
  {
    id: '3',
    title: 'Ethereum gas fees drop to 2026 lows after network...',
    time: '14:49',
  },
];

const COIN_NAMES: Record<string, string> = {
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
  NEAR: 'NEAR Protocol',
  SUI: 'Sui',
  APT: 'Aptos',
  TRX: 'TRON',
  MATIC: 'Polygon',
  POL: 'Polygon',
  SHIB: 'Shiba Inu',
  PEPE: 'Pepe',
  UNI: 'Uniswap',
  ATOM: 'Cosmos',
};

const COIN_LEVERAGE: Record<string, string> = {
  BTC: '100x',
  ETH: '100x',
  SOL: '50x',
  XRP: '50x',
  DOGE: '25x',
  BNB: '50x',
  AVAX: '25x',
  LINK: '25x',
  ADA: '25x',
  LTC: '25x',
  DOT: '25x',
  SUI: '25x',
};

interface CoinBadgeConfig {
  bg: string;
  text: string;
  label: string;
}

const BRANDED_COINS: Record<string, CoinBadgeConfig> = {
  BTC: { bg: '#F7931A', text: '#FFFFFF', label: 'B' },
  ETH: { bg: '#627EEA', text: '#FFFFFF', label: 'Ξ' },
  SOL: { bg: '#14F195', text: '#0D0E10', label: 'S' },
  XRP: { bg: '#23292F', text: '#FFFFFF', label: '✕' },
  DOGE: { bg: '#C2A633', text: '#FFFFFF', label: 'D' },
  BNB: { bg: '#F3BA2F', text: '#0D0E10', label: 'B' },
  SUI: { bg: '#4CA2FF', text: '#FFFFFF', label: '💧' },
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

// Exact RNG and Sparkline generator from Moon Exchange dashboard
const rng = (seed: number) => {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const getSparklineData = (symbol: string, changePercent: number) => {
  const sym = symbol.replace('USDT', '').replace('USDC', '').replace('INR', '') + 'USDT';
  const r = rng(sym.charCodeAt(0) * 977 + sym.length * 131);
  let v = 0;
  const a: number[] = [];
  for (let i = 0; i < 24; i++) {
    v += (r() - 0.5) * 1.6 + changePercent / 8;
    a.push(v);
  }
  const lo = Math.min(...a);
  const k = Math.max(...a) - lo || 1;
  const points = a.map((y, i) => ({
    x: parseFloat(((i * 100) / 23).toFixed(1)),
    y: parseFloat((29 - ((y - lo) / k) * 26).toFixed(1)),
  }));

  const pts = points.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${pts} 100,32 0,32`;
  const lastPoint = points[points.length - 1];

  return { pts, area, lastPoint };
};

const sparklineStyles = StyleSheet.create({
  container: {
    width: '100%',
    height: 32,
    marginTop: 6,
  },
});

const AnimatedSparkline = ({
  symbol,
  changePercent,
  color,
}: {
  symbol: string;
  changePercent: number;
  color: string;
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    // Reveal fade animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // Continuous beacon dot pulse animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    return () => pulse.stop();
  }, [fadeAnim, pulseAnim]);

  const { pts, area, lastPoint } = useMemo(
    () => getSparklineData(symbol, changePercent),
    [symbol, changePercent]
  );

  return (
    <Animated.View style={[sparklineStyles.container, { opacity: fadeAnim }]}>
      <Svg
        width="100%"
        height="32"
        viewBox="0 0 100 32"
        preserveAspectRatio="none">
        <Polygon points={area} fill={color} opacity={0.12} />
        <Polyline
          points={pts}
          fill="none"
          stroke={color}
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle
          cx={lastPoint.x}
          cy={lastPoint.y}
          r="2.2"
          fill={color}
        />
      </Svg>
    </Animated.View>
  );
};

export default function Markets({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const insets = useSafeAreaInsets();
  const { setActiveSymbol } = useMarket();
  const { isLoggedIn, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const [activeTab, setActiveTab] = useState('Overview');
  const tabsScrollRef = useRef<any>(null);
  const tabLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const scrollToTab = (tab: string) => {
    const layout = tabLayouts.current[tab];
    if (layout && tabsScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      tabsScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToTab(activeTab);
    }, 60);
    return () => clearTimeout(timer);
  }, [activeTab]);
  const [favorites, setFavorites] = useState<string[]>([
    'BTCUSDT',
    'ETHUSDT',
    'SOLUSDT',
    'XRPUSDT',
    'DOGEUSDT',
    'BNBUSDT',
  ]);
  const [contracts, setContracts] = useState<ContractInfo[]>([]);
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [quoteMarketTab, setQuoteMarketTab] = useState<'ALL' | 'INR' | 'USDT'>('ALL');
  const [, setLoading] = useState(true);

  const wsRef = useRef<MultiTickerWebSocket | null>(null);

  const loadData = async () => {
    try {
      const [contractList, activeSymbols] = await Promise.all([
        fetchAllContractsMarkets(),
        fetchAvailableSymbols(),
      ]);

      const resolvedContracts: ContractInfo[] =
        contractList && contractList.length > 0
          ? contractList
          : (activeSymbols || []).map((s) => ({
            name: s,
            contractName: s.replace('USDT', '').replace('INR', '') + ' Perpetual',
            maxLeverage: '100',
            market: s.endsWith('INR') ? 'INR' : 'USDT',
            tags: ['Crypto'],
          }));

      setContracts(resolvedContracts);

      const symbolSet = new Set<string>();
      ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT'].forEach((s) =>
        symbolSet.add(s)
      );
      resolvedContracts.forEach((c) => symbolSet.add(c.name));
      const symbolsToFetch = Array.from(symbolSet);

      const chunkSize = 40;
      const tickerChunks: Promise<void>[] = [];
      for (let i = 0; i < symbolsToFetch.length; i += chunkSize) {
        const chunk = symbolsToFetch.slice(i, i + chunkSize);
        tickerChunks.push(
          fetchTickersBatch(chunk).then((chunkMap) => {
            if (chunkMap && Object.keys(chunkMap).length > 0) {
              setTickers((prev) => ({ ...prev, ...chunkMap }));
            }
          }),
        );
      }
      await Promise.all(tickerChunks);
      setLoading(false);

      const wsSymbols = symbolsToFetch.slice(0, 40);
      if (wsRef.current) wsRef.current.destroy();
      wsRef.current = new MultiTickerWebSocket(wsSymbols, (newTicker) => {
        setTickers((prev) => ({
          ...prev,
          [newTicker.symbol]: newTicker,
        }));
      });
    } catch {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        loadData();
      }
    });

    return () => {
      appStateSub.remove();
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, []);

  const toggleFavorite = (symbol: string) => {
    setFavorites((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    );
  };

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol);
    navigation.navigate('Trade', { symbol });
  };

  const renderCoinBadge = (base: string) => {
    const branded = BRANDED_COINS[base];
    if (branded) {
      return (
        <View style={[styles.coinBadge, { backgroundColor: branded.bg }]}>
          <Text style={[styles.coinBadgeText, { color: branded.text }]}>{branded.label}</Text>
        </View>
      );
    }
    const label = base.length >= 2 ? base.substring(0, 2) : base;
    return (
      <View style={[styles.coinBadge, { backgroundColor: colors.bg3 || '#26252A' }]}>
        <Text style={[styles.coinBadgeText, { color: colors.text1 || '#F2F3F5', fontSize: 11 }]}>
          {label}
        </Text>
      </View>
    );
  };

  const topCoins = [
    'BTCUSDT',
    'ETHUSDT',
    'SOLUSDT',
    'XRPUSDT',
    'DOGEUSDT',
    'BNBUSDT',
  ];

  // Table list data based on active tab
  const tableSymbols = useMemo(() => {
    const all = contracts.length > 0 ? contracts.map((c) => c.name) : favorites;
    let list = all;
    if (activeTab === 'Watchlist') {
      list = all.filter((s) => favorites.includes(s));
    } else if (activeTab === 'Options') {
      list = all.slice(0, 6);
    } else if (activeTab !== 'Futures') {
      return [];
    }

    if (quoteMarketTab !== 'ALL') {
      list = list.filter((s) =>
        quoteMarketTab === 'INR' ? s.toUpperCase().endsWith('INR') : s.toUpperCase().endsWith('USDT'),
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => s.toLowerCase().includes(q));
    }
    return list;
  }, [activeTab, contracts, favorites, quoteMarketTab, searchQuery]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}>
        {/* Top Header */}
        {isLoggedIn ? (
          <View style={styles.loggedInHeader}>
            <TouchableOpacity
              style={styles.avatarButton}
              activeOpacity={0.8}
              onPress={() => navigation?.navigate?.('Profile')}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.avatarText}>{user?.initials || 'TR'}</Text>
            </TouchableOpacity>

            <View style={styles.searchPill}>
              <Search size={15} color={colors.text3 || '#71747A'} />
              <TextInput
                style={styles.searchPillInput}
                placeholder="Search coins, pairs..."
                placeholderTextColor={colors.text3 || '#71747A'}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.headerIconsRow}>
              <TouchableOpacity
                style={styles.headerIconButton}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => { }}>
                <ScanLine size={19} color={colors.text1 || (isDark ? '#F2F3F5' : '#16171B')} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconButton}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => navigation?.navigate?.('Portfolio')}>
                <Wallet size={19} color={colors.text1 || (isDark ? '#F2F3F5' : '#16171B')} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconButton}
                activeOpacity={0.6}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                onPress={() => { }}>
                <Bell size={19} color={colors.text1 || (isDark ? '#F2F3F5' : '#16171B')} />
                <View style={styles.bellBadgeDot} />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.header}>
            <View style={styles.logoRow}>
              <MoonLogo height={22} color="#FFFFFF" accentColor={colors.accent || '#3E63DD'} showExchange={true} />
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.signInBtn}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Login')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.signInBtnText}>Sign in</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.registerBtn}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('Register')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.registerBtnText}>Register</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Segment Navigation Tabs: Overview, Watchlist, Futures, Options */}
        <ScrollView
          ref={tabsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.segmentedTabsContainer}>
          {MARKET_NAV_TABS.map((tab) => {
            const isSelected = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  tabLayouts.current[tab] = { x, width };
                  if (activeTab === tab) {
                    scrollToTab(tab);
                  }
                }}
                style={[styles.segmentedTab, isSelected && styles.segmentedTabActive]}
                activeOpacity={0.8}
                onPress={() => {
                  setActiveTab(tab);
                  scrollToTab(tab);
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text
                  style={[
                    styles.segmentedTabText,
                    isSelected && styles.segmentedTabTextActive,
                  ]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'Overview' && (
          <View>
            {/* 1. TOP COINS */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>TOP COINS</Text>
              <TouchableOpacity
                onPress={() => setActiveTab('Futures')}
                style={styles.seeAllTouch}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.seeAllText}>See all &gt;</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.topCoinsScroll}>
              {topCoins.map((sym) => {
                const t = tickers[sym];
                const base = getCoinBase(sym);
                const fullName = COIN_NAMES[base] || base;
                const price = t?.lastPrice ? formatSymbolPrice(t.lastPrice, sym) : '--';
                const chgNum = t?.priceChangePercent ? parseFloat(t.priceChangePercent) : 0;
                const isPositive = chgNum >= 0;
                const chgStr = t?.priceChangePercent
                  ? `${isPositive ? '+' : ''}${chgNum.toFixed(2)}%`
                  : '0.00%';

                return (
                  <TouchableOpacity
                    key={sym}
                    style={styles.topCoinCard}
                    activeOpacity={0.8}
                    onPress={() => handleSelectSymbol(sym)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <View style={styles.topCoinHeader}>
                      {renderCoinBadge(base)}
                      <View style={{ marginLeft: 8 }}>
                        <Text style={styles.topCoinSymbol}>{base}</Text>
                        <Text style={styles.topCoinFullName}>{fullName}</Text>
                      </View>
                    </View>

                    <Text style={styles.topCoinPrice}>{price}</Text>
                    <Text
                      style={[
                        styles.topCoinChange,
                        { color: isPositive ? colors.pos || '#00875F' : colors.neg || '#D6343A' },
                      ]}>
                      {chgStr}
                    </Text>

                    <AnimatedSparkline
                      symbol={sym}
                      changePercent={chgNum}
                      color={isPositive ? colors.pos || '#00875F' : colors.neg || '#D6343A'}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* 2. ECONOMIC CALENDAR CARD */}
            <View style={styles.cardContainer}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>ECONOMIC CALENDAR</Text>
                <TouchableOpacity style={styles.seeAllTouch} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.cardHeaderSub}>Mon 13 Oct &gt;</Text>
                </TouchableOpacity>
              </View>

              {/* Days Row */}
              <View style={styles.calendarDaysRow}>
                {CALENDAR_DAYS.map((d) => (
                  <View
                    key={d.day}
                    style={[
                      styles.calendarDayBox,
                      d.active && styles.calendarDayBoxActive,
                    ]}>
                    <Text
                      style={[
                        styles.calendarDayText,
                        d.active && styles.calendarDayTextActive,
                      ]}>
                      {d.day}
                    </Text>
                    <Text
                      style={[
                        styles.calendarDateText,
                        d.active && styles.calendarDateTextActive,
                      ]}>
                      {d.date}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Events List */}
              <View style={styles.economicEventsList}>
                {ECONOMIC_EVENTS.map((item, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.economicEventRow,
                      idx < ECONOMIC_EVENTS.length - 1 && styles.economicBorderBottom,
                    ]}>
                    <Text style={styles.eventTime}>{item.time}</Text>
                    <View style={styles.eventInfoCol}>
                      <Text style={styles.eventTitle}>{item.title}</Text>
                      <Text style={styles.eventSubtitle}>{item.subtitle}</Text>
                    </View>
                    <View style={styles.impactCol}>
                      {[...Array(item.impact)].map((_, i) => (
                        <View
                          key={i}
                          style={[
                            styles.impactBar,
                            {
                              backgroundColor:
                                item.impact === 3
                                  ? colors.neg || '#D6343A'
                                  : colors.warn || '#B26B00',
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* 3. TRENDING NEWS CARD */}
            <View style={styles.cardContainer}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>TRENDING NEWS</Text>
                <TouchableOpacity style={styles.seeAllTouch} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.cardHeaderSub}>Today &gt;</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.newsList}>
                {TRENDING_NEWS.map((news, idx) => (
                  <TouchableOpacity
                    key={news.id}
                    style={[
                      styles.newsItemRow,
                      idx < TRENDING_NEWS.length - 1 && styles.newsBorderBottom,
                    ]}
                    activeOpacity={0.7}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <View style={styles.newsIconBox}>
                      <Newspaper size={18} color={colors.text2 || '#5E636E'} />
                    </View>
                    <Text style={styles.newsTitle} numberOfLines={2}>
                      {news.title}
                    </Text>
                    <Text style={styles.newsTime}>{news.time}</Text>
                    <ChevronRight size={14} color={colors.text3 || '#71747A'} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 4. CRYPTO HEATMAP CARD */}
            <View style={styles.cardContainer}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>CRYPTO HEATMAP</Text>
                <TouchableOpacity style={styles.seeAllTouch} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.cardHeaderSub}>24h change &gt;</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.heatmapGrid}>
                <View style={styles.heatmapRowTop}>
                  {/* BTC Block */}
                  {(() => {
                    const btcChg = tickers.BTCUSDT?.priceChangePercent
                      ? parseFloat(tickers.BTCUSDT.priceChangePercent)
                      : 0.64;
                    const btcPos = btcChg >= 0;
                    return (
                      <TouchableOpacity
                        style={[
                          styles.heatmapBlock,
                          styles.heatmapBtc,
                          {
                            backgroundColor: btcPos
                              ? colors.posSoft || 'rgba(0, 135, 95, 0.12)'
                              : colors.negSoft || 'rgba(214, 52, 58, 0.10)',
                          },
                        ]}
                        activeOpacity={0.8}
                        onPress={() => handleSelectSymbol('BTCUSDT')}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.heatmapBtcSymbol}>BTC</Text>
                        <Text
                          style={[
                            styles.heatmapPosChange,
                            { color: btcPos ? colors.pos || '#00875F' : colors.neg || '#D6343A' },
                          ]}>
                          {`${btcPos ? '+' : ''}${btcChg.toFixed(2)}%`}
                        </Text>
                        <Text style={styles.heatmapVol}>
                          {formatVolumeNumber(tickers.BTCUSDT?.quoteVolume || '1500000')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })()}

                  {/* Right side blocks */}
                  <View style={styles.heatmapColRight}>
                    {/* ETH Block */}
                    {(() => {
                      const ethChg = tickers.ETHUSDT?.priceChangePercent
                        ? parseFloat(tickers.ETHUSDT.priceChangePercent)
                        : -0.14;
                      const ethPos = ethChg >= 0;
                      return (
                        <TouchableOpacity
                          style={[
                            styles.heatmapBlock,
                            styles.heatmapEth,
                            {
                              backgroundColor: ethPos
                                ? colors.posSoft || 'rgba(0, 135, 95, 0.12)'
                                : colors.negSoft || 'rgba(214, 52, 58, 0.10)',
                            },
                          ]}
                          activeOpacity={0.8}
                          onPress={() => handleSelectSymbol('ETHUSDT')}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text style={styles.heatmapSymbol}>ETH</Text>
                          <Text
                            style={[
                              styles.heatmapNegChange,
                              { color: ethPos ? colors.pos || '#00875F' : colors.neg || '#D6343A' },
                            ]}>
                            {`${ethPos ? '+' : ''}${ethChg.toFixed(2)}%`}
                          </Text>
                          <Text style={styles.heatmapVol}>
                            {formatVolumeNumber(tickers.ETHUSDT?.quoteVolume || '842100')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })()}

                    {/* SOL & XRP Row */}
                    <View style={styles.heatmapRowSub}>
                      <TouchableOpacity
                        style={[styles.heatmapBlock, styles.heatmapSol]}
                        activeOpacity={0.8}
                        onPress={() => handleSelectSymbol('SOLUSDT')}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.heatmapSymbol}>SOL</Text>
                        <Text style={styles.heatmapPosChange}>+2.10%</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.heatmapBlock, styles.heatmapXrp]}
                        activeOpacity={0.8}
                        onPress={() => handleSelectSymbol('XRPUSDT')}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.heatmapSymbol}>XRP</Text>
                        <Text style={styles.heatmapNegChange}>-1.20%</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* Bottom Row */}
                <View style={styles.heatmapRowBottom}>
                  <TouchableOpacity
                    style={[styles.heatmapBlock, styles.heatmapDoge]}
                    activeOpacity={0.8}
                    onPress={() => handleSelectSymbol('DOGEUSDT')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.heatmapSymbol}>DOGE</Text>
                    <Text style={styles.heatmapPosChange}>+3.40%</Text>
                    <Text style={styles.heatmapVol}>Vol $188.9K</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.heatmapBlock, styles.heatmapOthers]}
                    activeOpacity={0.8}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.heatmapSymbol}>Others</Text>
                    <Text style={styles.heatmapPosChange}>+0.51%</Text>
                    <Text style={styles.heatmapVol}>9 pairs</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* TABS 2, 3, 4: WATCHLIST, FUTURES, OPTIONS */}
        {activeTab !== 'Overview' && (
          <View style={styles.marketCard}>
            <View style={styles.quoteFilterRow}>
              {(['ALL', 'INR', 'USDT'] as const).map((tab) => {
                const active = quoteMarketTab === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    activeOpacity={0.75}
                    onPress={() => setQuoteMarketTab(tab)}
                    style={[
                      styles.quoteFilterBtn,
                      active && styles.quoteFilterBtnActive,
                    ]}>
                    <Text
                      style={[
                        styles.quoteFilterText,
                        active && styles.quoteFilterTextActive,
                      ]}>
                      {tab === 'ALL' ? 'All' : tab}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Table Column Headers */}
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.tableHeaderText, styles.colPair]}>PAIR</Text>
              <Text style={[styles.tableHeaderText, styles.colPrice]}>PRICE</Text>
              <Text style={[styles.tableHeaderText, styles.colChange]} numberOfLines={1}>
                24H CHANGE
              </Text>
            </View>

            {/* Market Ticker Rows */}
            <View style={styles.coinList}>
              {tableSymbols.map((sym, index) => {
                const t = tickers[sym];
                const base = getCoinBase(sym);
                const displayName = getDisplaySymbol(sym);
                const fullName = COIN_NAMES[base] || base;
                const leverage = COIN_LEVERAGE[base] || '25x';
                const price = t?.lastPrice ? formatSymbolPrice(t.lastPrice, sym) : '--';
                const chgNum = t?.priceChangePercent ? parseFloat(t.priceChangePercent) : 0;
                const isPositive = chgNum >= 0;
                const chgStr = t?.priceChangePercent
                  ? `${isPositive ? '+' : ''}${chgNum.toFixed(2)}%`
                  : '0.00%';
                const volumeStr = formatVolumeNumber(t?.quoteVolume);
                const isFav = favorites.includes(sym);
                const isLast = index === tableSymbols.length - 1;

                return (
                  <TouchableOpacity
                    key={sym}
                    style={[styles.coinRow, isLast && styles.coinRowLast]}
                    activeOpacity={0.7}
                    onPress={() => handleSelectSymbol(sym)}
                    hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                    {/* Star for Watchlist */}
                    {activeTab === 'Watchlist' && (
                      <TouchableOpacity
                        style={styles.starTouch}
                        activeOpacity={0.6}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        onPress={() => toggleFavorite(sym)}>
                        <Star size={16} color="#F5A524" fill="#F5A524" />
                      </TouchableOpacity>
                    )}

                    {/* Column 1: Pair */}
                    <View style={styles.coinLeftCol}>
                      {renderCoinBadge(base)}
                      <View style={styles.coinNameWrapper}>
                        <Text style={styles.coinSymbolText}>{displayName}</Text>
                        <Text style={styles.coinSubText}>
                          {fullName} · {leverage}
                        </Text>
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
                          {chgStr}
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
              onPress={() => navigation.navigate('AddInstrument')}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Plus size={14} color={colors.text2 || '#5E636E'} style={{ marginRight: 6 }} />
              <Text style={styles.addInstrumentText}>Add instrument</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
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

    // Logged In Top Header (Identical to Home.tsx)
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

    // Logged Out Header Fallback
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

    // Segment Navigation Tabs: Overview, Watchlist, Futures, Options
    segmentedTabsContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 12,
      marginBottom: 14,
    },
    segmentedTab: {
      paddingHorizontal: 16,
      height: 34,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : (colors.bg3 || '#F6F6F6'),
    },
    segmentedTabActive: {
      backgroundColor: colors.activeFill || (isDark ? '#F2F3F5' : '#16171B'),
    },
    segmentedTabText: {
      color: colors.text2 || '#5E636E',
      fontSize: 13,
      fontWeight: '600',
    },
    segmentedTabTextActive: {
      color: colors.activeInk || (isDark ? '#0D0E10' : '#FFFFFF'),
      fontWeight: '700',
    },

    // Sections Header
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    sectionTitle: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    seeAllTouch: {
      paddingVertical: 2,
    },
    seeAllText: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Top Coins
    topCoinsScroll: {
      gap: 10,
      paddingBottom: 4,
    },
    topCoinCard: {
      width: 152,
      backgroundColor: colors.bg1 || '#FFFFFF',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
      borderRadius: 16,
      padding: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },
    topCoinHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },
    topCoinSymbol: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    topCoinFullName: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
    },
    topCoinPrice: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 15.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      marginTop: 4,
    },
    topCoinChange: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },

    // Unified Card Container for Economic Calendar, Trending News, Heatmap
    cardContainer: {
      backgroundColor: colors.bg1 || '#FFFFFF',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 6,
      marginTop: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    cardHeaderTitle: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    cardHeaderSub: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Calendar Days
    calendarDaysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    calendarDayBox: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 6,
      borderRadius: 8,
      marginHorizontal: 2,
      backgroundColor: 'transparent',
    },
    calendarDayBoxActive: {
      backgroundColor: colors.activeFill || (isDark ? '#F2F3F5' : '#16171B'),
    },
    calendarDayText: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
      fontWeight: '500',
    },
    calendarDayTextActive: {
      color: colors.activeInk || (isDark ? '#0D0E10' : '#FFFFFF'),
      fontWeight: '700',
    },
    calendarDateText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
      marginTop: 2,
    },
    calendarDateTextActive: {
      color: colors.activeInk || (isDark ? '#0D0E10' : '#FFFFFF'),
      fontWeight: '700',
    },

    // Economic Events
    economicEventsList: {},
    economicEventRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    economicBorderBottom: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    eventTime: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 12.5,
      fontWeight: '600',
      width: 48,
      fontVariant: ['tabular-nums'],
    },
    eventInfoCol: {
      flex: 1,
      marginLeft: 8,
    },
    eventTitle: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13.5,
      fontWeight: '600',
    },
    eventSubtitle: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11.5,
      marginTop: 2,
    },
    impactCol: {
      flexDirection: 'row',
      gap: 3,
      marginLeft: 8,
    },
    impactBar: {
      width: 3,
      height: 12,
      borderRadius: 1.5,
    },

    // Trending News
    newsList: {},
    newsItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    newsBorderBottom: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
    },
    newsIconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: isDark ? (colors.bg2 || '#1C1D21') : (colors.bg3 || '#F6F6F6'),
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    newsTitle: {
      flex: 1,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '500',
      lineHeight: 18,
    },
    newsTime: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11.5,
      marginHorizontal: 8,
    },

    // Crypto Heatmap
    heatmapGrid: {
      gap: 6,
      marginBottom: 6,
    },
    heatmapRowTop: {
      flexDirection: 'row',
      gap: 6,
      height: 136,
    },
    heatmapBlock: {
      borderRadius: 10,
      padding: 10,
      justifyContent: 'flex-end',
    },
    heatmapBtc: {
      flex: 1.1,
      backgroundColor: colors.posSoft || 'rgba(0, 135, 95, 0.12)',
    },
    heatmapBtcSymbol: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 20,
      fontWeight: '700',
    },
    heatmapColRight: {
      flex: 1.3,
      gap: 6,
    },
    heatmapEth: {
      flex: 1,
      backgroundColor: colors.negSoft || 'rgba(214, 52, 58, 0.10)',
    },
    heatmapRowSub: {
      flex: 1,
      flexDirection: 'row',
      gap: 6,
    },
    heatmapSol: {
      flex: 1,
      backgroundColor: colors.posSoft || 'rgba(0, 135, 95, 0.12)',
    },
    heatmapXrp: {
      flex: 1,
      backgroundColor: colors.negSoft || 'rgba(214, 52, 58, 0.10)',
    },
    heatmapRowBottom: {
      flexDirection: 'row',
      gap: 6,
      height: 60,
    },
    heatmapDoge: {
      flex: 1,
      backgroundColor: colors.posSoft || 'rgba(0, 135, 95, 0.12)',
    },
    heatmapOthers: {
      flex: 1,
      backgroundColor: colors.posSoft || 'rgba(0, 135, 95, 0.10)',
    },
    heatmapSymbol: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    heatmapPosChange: {
      color: colors.pos || '#00875F',
      fontSize: 13,
      fontWeight: '700',
      marginTop: 2,
    },
    heatmapNegChange: {
      color: colors.neg || '#D6343A',
      fontSize: 13,
      fontWeight: '700',
      marginTop: 2,
    },
    heatmapVol: {
      color: colors.text3 || (isDark ? '#71747A' : '#5E636E'),
      fontSize: 11,
      marginTop: 2,
    },

    // Tabs 2, 3, 4 Market Card
    marketCard: {
      backgroundColor: colors.bg1 || '#FFFFFF',
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 8,
      marginTop: 4,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 3,
      elevation: isDark ? 0 : 1,
    },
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
    starTouch: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 2,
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
      color: colors.text2 || '#5E636E',
      fontSize: 13,
      fontWeight: '600',
    },
    quoteFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10,
    },
    quoteFilterBtn: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    quoteFilterBtnActive: {
      backgroundColor: colors.accent || '#3E63DD',
      borderColor: colors.accent || '#3E63DD',
    },
    quoteFilterText: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
      fontWeight: '600',
    },
    quoteFilterTextActive: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
  });
