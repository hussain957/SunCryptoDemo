import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { Search, ChevronDown, RefreshCw } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchContracts,
  fetchAvailableSymbols,
  fetchTickersBatch,
  MultiTickerWebSocket,
  TickerData,
  ContractInfo,
  formatSymbolPrice,
  getCurrencySign,
} from '../services/apiService';

const SEGMENTS = ['Futures', 'INR Markets', 'USDT Markets', 'Watchlist'];
const SUB_TABS = ['All', 'Layer-1', 'Crypto', 'DeFi'];

export default function Markets({ navigation }: any) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const [activeSegment, setActiveSegment] = useState('Futures');
  const [activeSubTab, setActiveSubTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [contracts, setContracts] = useState<ContractInfo[]>([]);
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const wsRef = useRef<MultiTickerWebSocket | null>(null);

  const loadData = async () => {
    try {
      // 1. Initial REST calls
      const [contractList, activeSymbols] = await Promise.all([
        fetchContracts(),
        fetchAvailableSymbols(),
      ]);


      const resolvedContracts: ContractInfo[] = contractList.length > 0
        ? contractList
        : activeSymbols.map((s) => ({
          name: s,
          contractName: s.replace('USDT', '').replace('INR', '') + ' Perpetual',
          maxLeverage: '150',
          market: s.endsWith('INR') ? 'INR' : 'USDT',
          tags: ['Crypto'],
        }));

      setContracts(resolvedContracts);

      console.log('=== [MARKETS REST] Total Contracts Loaded ===', {
        contractsCount: resolvedContracts.length,
        firstThree: resolvedContracts.slice(0, 3).map((c) => c.name),
        sample: resolvedContracts[0],
      });

      // Fetch batch tickers for top 30 symbols initially via REST
      const symbolsToFetch = resolvedContracts.slice(0, 30).map((c) => c.name);

      const tickersMap = await fetchTickersBatch(symbolsToFetch);
      console.log('=== [MARKETS REST] Initial Tickers Loaded ===', {
        tickersCount: Object.keys(tickersMap).length,
        symbolsWithTicker: Object.keys(tickersMap),
      });

      setTickers(tickersMap);
      setLoading(false);

      // 2. Real-time WebSocket Stream for live updates
      if (wsRef.current) wsRef.current.destroy();

      wsRef.current = new MultiTickerWebSocket(symbolsToFetch, (newTicker) => {
        setTickers((prev) => ({
          ...prev,
          [newTicker.symbol]: newTicker,
        }));
      });
    } catch (err) {
      console.warn('Error loading markets data:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Filter list
  const filteredContracts = contracts.filter((c) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = c.name.toLowerCase().includes(q);
      const matchContract = (c.contractName || '').toLowerCase().includes(q);
      if (!matchName && !matchContract) return false;
    }

    if (activeSegment === 'INR Markets') {
      return c.market === 'INR' || c.name.endsWith('INR');
    }
    if (activeSegment === 'USDT Markets') {
      return c.market === 'USDT' || c.name.endsWith('USDT');
    }

    if (activeSubTab !== 'All') {
      return (c.tags || []).some((t) => t.toLowerCase() === activeSubTab.toLowerCase());
    }

    return true;
  });

  useEffect(() => {
    if (contracts.length > 0) {
      console.log(`=== [MARKETS LIST] Segment: "${activeSegment}", SubTab: "${activeSubTab}" ===`, {
        totalContractsInDB: contracts.length,
        visibleItemsCount: filteredContracts.length,
        firstFiveSymbols: filteredContracts.slice(0, 5).map((c) => c.name),
        sampleItem: filteredContracts[0]
          ? {
              symbol: filteredContracts[0].name,
              contractName: filteredContracts[0].contractName,
              market: filteredContracts[0].market,
              maxLeverage: filteredContracts[0].maxLeverage,
              tags: filteredContracts[0].tags,
            }
          : null,
      });
    }
  }, [activeSegment, activeSubTab, contracts.length, filteredContracts.length]);

  const { setActiveSymbol } = useMarket();

  const handleSelectSymbol = (symbol: string) => {
    setActiveSymbol(symbol);
    if (navigation && navigation.navigate) {
      navigation.navigate('Trade', { symbol });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header Segments */}
      <View style={styles.header}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.headerTabs}>
          {SEGMENTS.map((tab) => (
            <TouchableOpacity key={tab} onPress={() => setActiveSegment(tab)} style={styles.headerTab}>
              <Text style={[styles.headerTabText, activeSegment === tab && styles.activeHeaderTabText]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={{ marginLeft: 8, padding: 4 }}
            onPress={() => setIsSearchOpen(!isSearchOpen)}>
            <Search color={isSearchOpen ? colors.primary : colors.textSecondary} size={20} />
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Optional Search Bar */}
      {isSearchOpen && (
        <View style={styles.searchBarContainer}>
          <Search color={colors.textSecondary} size={16} style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Search coin (e.g. BTC, ETH, SOL)..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
            autoFocus
          />
        </View>
      )}

      {/* Sub Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subTabsContainer}>
        {SUB_TABS.map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveSubTab(tab)}
            style={[styles.subTab, activeSubTab === tab && styles.activeSubTab]}>
            <Text style={[styles.subTabText, activeSubTab === tab && styles.activeSubTabText]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Table Area */}
      <View style={styles.tableWrapper}>
        {/* Table Header */}
        <View style={styles.listHeader}>
          <Text style={[styles.listHeaderText, { flex: 2 }]}>Contract</Text>
          <View style={styles.listHeaderRight}>
            <Text style={styles.listHeaderText}>
              Price <ChevronDown size={11} color={colors.textSecondary} />
            </Text>
            <Text style={[styles.listHeaderText, { marginLeft: 24 }]}>
              24h Chg. <ChevronDown size={11} color={colors.textSecondary} />
            </Text>
          </View>
        </View>

        {/* Content */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading Futures Market Data...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            }>
            {filteredContracts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No contracts matching filter.</Text>
              </View>
            ) : (
              filteredContracts.map((c) => {
                const tick = tickers[c.name];
                const price = tick?.lastPrice ? formatSymbolPrice(tick.lastPrice, c.name) : '--';
                const curSign = getCurrencySign(c.name);
                const changeNum = tick?.priceChangePercent ? parseFloat(tick.priceChangePercent) : 0;
                const isPositive = changeNum >= 0;
                const changeStr = tick?.priceChangePercent
                  ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%`
                  : '0.00%';
                const volumeStr = tick?.quoteVolume
                  ? `${curSign}${(parseFloat(tick.quoteVolume) / 1000000).toFixed(1)}M`
                  : '--';

                return (
                  <TouchableOpacity
                    key={c.name}
                    style={styles.marketItem}
                    activeOpacity={0.7}
                    onPress={() => handleSelectSymbol(c.name)}>
                    <View style={styles.marketItemLeft}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={styles.marketSymbol}>{c.name}</Text>
                        <View style={styles.leverageBadge}>
                          <Text style={styles.leverageText}>{c.maxLeverage || '100'}x</Text>
                        </View>
                      </View>
                      <Text style={styles.marketName} numberOfLines={1}>
                        {c.contractName || c.name} Perpetual
                      </Text>
                    </View>

                    <View style={styles.marketItemRight}>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text
                          style={[
                            styles.marketPrice,
                            { color: isPositive ? colors.positive : colors.negative },
                          ]}>
                          {price !== '--' ? `${curSign}${price}` : '--'}
                        </Text>
                        <Text style={styles.marketVolume}>{volumeStr}</Text>
                      </View>
                      <View
                        style={[
                          styles.marketChangeBtn,
                          {
                            backgroundColor: isPositive
                              ? 'rgba(0,200,83,0.15)'
                              : 'rgba(255,61,0,0.15)',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.marketChangeText,
                            { color: isPositive ? colors.positive : colors.negative },
                          ]}>
                          {changeStr}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
    headerTabs: { flexGrow: 0, marginBottom: 8 },
    headerTab: { marginRight: 16, paddingVertical: 4 },
    headerTabText: { color: colors.textSecondary, fontSize: 16, fontWeight: '500' },
    activeHeaderTabText: { color: colors.textPrimary, fontWeight: 'bold' },
    searchBarContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceLight,
      marginHorizontal: 16,
      marginBottom: 10,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },
    searchInput: { flex: 1, color: colors.textPrimary, fontSize: 13, padding: 0 },
    subTabsContainer: {
      paddingHorizontal: 16,
      marginBottom: 10,
      paddingBottom: 4,
      flexGrow: 0,
    },
    subTab: {
      paddingVertical: 5,
      paddingHorizontal: 14,
      borderRadius: 14,
      marginRight: 8,
      backgroundColor: colors.surfaceLight,
    },
    activeSubTab: { backgroundColor: colors.surface },
    subTabText: { color: colors.textSecondary, fontSize: 12 },
    activeSubTabText: { color: colors.textPrimary, fontWeight: 'bold' },
    tableWrapper: {
      flex: 1,
      backgroundColor: colors.surface,
      paddingTop: 8,
      borderTopLeftRadius: 14,
      borderTopRightRadius: 14,
    },
    listHeader: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    listHeaderText: { color: colors.textSecondary, fontSize: 11, flexDirection: 'row', alignItems: 'center' },
    listHeaderRight: { flexDirection: 'row', flex: 1.5, justifyContent: 'flex-end', alignItems: 'center' },
    marketItem: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      alignItems: 'center',
    },
    marketItemLeft: { flex: 2 },
    marketSymbol: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
    leverageBadge: {
      backgroundColor: 'rgba(242,116,5,0.15)',
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 4,
      marginLeft: 6,
    },
    leverageText: { color: colors.primary, fontSize: 9, fontWeight: 'bold' },
    marketName: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
    marketItemRight: { flex: 1.5, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
    marketPrice: { fontSize: 14, fontWeight: '600' },
    marketVolume: { color: colors.textSecondary, fontSize: 10, marginTop: 2, textAlign: 'right' },
    marketChangeBtn: { paddingVertical: 6, width: 72, alignItems: 'center', borderRadius: 4, marginLeft: 14 },
    marketChangeText: { fontWeight: 'bold', fontSize: 12 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingText: { color: colors.textSecondary, marginTop: 10, fontSize: 12 },
    emptyContainer: { padding: 40, alignItems: 'center' },
    emptyText: { color: colors.textSecondary },
  });

