import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  AppState,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { ArrowLeft, Search, Star } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchTickersBatch,
  fetchAvailableSymbols,
  fetchContracts,
  MultiTickerWebSocket,
  TickerData,
  formatSymbolPrice,
} from '../services/apiService';

const DEFAULT_FAVORITES = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'BNBUSDT',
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
  ICP: 'Internet Computer',
  FIL: 'Filecoin',
  ARB: 'Arbitrum',
  OP: 'Optimism',
  INJ: 'Injective',
  TIA: 'Celestia',
  RENDER: 'Render',
  FET: 'Artificial Superintelligence',
  DASH: 'Dash',
  EWZ: 'iShares MSCI Brazil',
  HYPE: 'Hyperliquid',
  IDOL: 'Idol',
  OXY: 'Oxygen',
  PFE: 'Pfizer',
  SMR: 'Shimmer',
  SND: 'Sound',
  BRL: 'Brazilian Real',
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
  SUI: { bg: '#4CA2FF', text: '#FFFFFF', label: '💧' },
};

function getCoinBase(symbol: string): string {
  return symbol.replace('USDT', '').replace('USDC', '').replace('INR', '').replace('USDT', '');
}

function getDisplaySymbol(symbol: string): string {
  return symbol;
}

function getCoinFullName(base: string): string {
  return COIN_NAMES[base] || base;
}

export default function AddInstrument({ navigation }: any) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { setActiveSymbol } = useMarket();

  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(DEFAULT_FAVORITES);
  const [trackedSymbols, setTrackedSymbols] = useState<string[]>([]);
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});

  const wsRef = useRef<MultiTickerWebSocket | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initData = async () => {
      try {
        const [availableSymbols, defaultContracts] = await Promise.all([
          fetchAvailableSymbols(),
          fetchContracts(),
        ]);
        if (!isMounted) return;

        const symbolSet = new Set<string>();
        DEFAULT_FAVORITES.forEach((s) => symbolSet.add(s));

        (defaultContracts || []).forEach((c) => symbolSet.add(c.name));
        (availableSymbols || []).forEach((s) => symbolSet.add(s));

        const symbols = Array.from(symbolSet);
        if (symbols.length > 0) {
          setTrackedSymbols(symbols);

          const data = await fetchTickersBatch(symbols);
          if (isMounted) {
            setTickers(data);
          }

          if (wsRef.current) wsRef.current.destroy();
          wsRef.current = new MultiTickerWebSocket(symbols, (newTicker) => {
            if (!isMounted) return;
            setTickers((prev) => ({
              ...prev,
              [newTicker.symbol]: newTicker,
            }));
          });
        }
      } catch {
        // Ignore market fetch error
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

  const toggleFavorite = (symbol: string) => {
    setFavorites((prev) => {
      if (prev.includes(symbol)) {
        return prev.filter((s) => s !== symbol);
      } else {
        return [...prev, symbol];
      }
    });
  };

  const handleSelect = (symbol: string) => {
    setActiveSymbol(symbol);
    navigation.navigate('Trade', { symbol });
  };

  // Filtered lists
  const { favList, otherList } = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();

    const all = trackedSymbols.length > 0 ? trackedSymbols : DEFAULT_FAVORITES;

    const favs = all.filter((s) => favorites.includes(s));
    const others = all.filter((s) => !favorites.includes(s));

    if (q.length === 0) {
      return { favList: favs, otherList: others };
    }

    const matches = (s: string) => {
      const base = getCoinBase(s).toUpperCase();
      const name = getCoinFullName(base).toUpperCase();
      return s.toUpperCase().includes(q) || base.includes(q) || name.includes(q);
    };

    return {
      favList: favs.filter(matches),
      otherList: others.filter(matches),
    };
  }, [trackedSymbols, favorites, searchQuery]);

  const renderBadge = (base: string) => {
    const branded = BRANDED_COINS[base];
    if (branded) {
      return (
        <View style={[styles.badgeContainer, { backgroundColor: branded.bg }]}>
          <Text style={[styles.badgeText, { color: branded.text }]}>{branded.label}</Text>
        </View>
      );
    }

    const shortLabel = base.length >= 2 ? base.substring(0, 2) : base;
    return (
      <View style={[styles.badgeContainer, { backgroundColor: colors.bg3 || '#26252A' }]}>
        <Text style={[styles.badgeText, { color: colors.text1 || '#F2F3F5', fontSize: 11 }]}>
          {shortLabel}
        </Text>
      </View>
    );
  };

  const renderRow = (sym: string, isFav: boolean) => {
    const base = getCoinBase(sym);
    const displayName = getDisplaySymbol(sym);
    const fullName = getCoinFullName(base);
    const t = tickers[sym];
    const price = t?.lastPrice ? formatSymbolPrice(t.lastPrice, sym) : '--';
    const chgNum = t?.priceChangePercent ? parseFloat(t.priceChangePercent) : 0;
    const isPositive = chgNum >= 0;
    const chgStr = t?.priceChangePercent
      ? `${isPositive ? '+' : ''}${chgNum.toFixed(2)}%`
      : '0.00%';

    return (
      <TouchableOpacity
        key={sym}
        style={styles.coinRow}
        activeOpacity={0.7}
        onPress={() => handleSelect(sym)}
        hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
        {/* Star Icon */}
        <TouchableOpacity
          style={styles.starTouch}
          activeOpacity={0.6}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          onPress={() => toggleFavorite(sym)}>
          <Star
            size={18}
            color={isFav ? '#F5A524' : colors.text3 || '#71747A'}
            fill={isFav ? '#F5A524' : 'transparent'}
          />
        </TouchableOpacity>

        {/* Coin Badge */}
        {renderBadge(base)}

        {/* Symbol & Full Name */}
        <View style={styles.coinInfoCol}>
          <Text style={styles.coinSymbol}>{displayName}</Text>
          <Text style={styles.coinFullName}>{fullName}</Text>
        </View>

        {/* Price & 24h Change */}
        <View style={styles.coinPriceCol}>
          <Text style={styles.coinPriceText}>{price}</Text>
          <Text
            style={[
              styles.coinChangeText,
              { color: isPositive ? colors.pos || '#00BD84' : colors.neg || '#F24E53' },
            ]}>
            {chgStr}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Header Row: Back Button + Search Bar */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={colors.text1 || '#F2F3F5'} />
        </TouchableOpacity>

        <View style={styles.searchBar}>
          <Search size={16} color={colors.text3 || '#71747A'} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search coins, pairs..."
            placeholderTextColor={colors.text3 || '#71747A'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={false}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}>
        {/* Section 1: Favourites */}
        {favList.length > 0 && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Favourites</Text>
            {favList.map((sym) => renderRow(sym, true))}
          </View>
        )}

        {/* Section 2: All markets */}
        {otherList.length > 0 && (
          <View style={[styles.sectionContainer, { marginTop: favList.length > 0 ? 16 : 0 }]}>
            <Text style={styles.sectionTitle}>All markets</Text>
            {otherList.map((sym) => renderRow(sym, false))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || '#0D0E10',
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },
    searchBar: {
      flex: 1,
      height: 40,
      backgroundColor: colors.bg1 || '#16171B',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.08)',
      borderRadius: 10,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      color: colors.text1 || '#F2F3F5',
      fontSize: 13,
      paddingVertical: 0,
    },
    scrollContent: {
      paddingTop: 8,
    },
    sectionContainer: {
      //
    },
    sectionTitle: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
      paddingHorizontal: 16,
      paddingVertical: 8,
      letterSpacing: 0.3,
    },
    coinRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 11,
      paddingHorizontal: 16,
    },
    starTouch: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: -8,
      marginRight: 4,
    },
    badgeContainer: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    badgeText: {
      fontSize: 13,
      fontWeight: '700',
    },
    coinInfoCol: {
      flex: 1,
      justifyContent: 'center',
    },
    coinSymbol: {
      color: colors.text1 || '#F2F3F5',
      fontSize: 14,
      fontWeight: '700',
    },
    coinFullName: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    coinPriceCol: {
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    coinPriceText: {
      color: colors.text1 || '#F2F3F5',
      fontSize: 14,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    coinChangeText: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
  });

