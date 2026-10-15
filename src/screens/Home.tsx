import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useMarket } from '../context/MarketContext';
import { Gift, ShoppingBag, Cpu, Headphones, MoreHorizontal, ChevronDown, Search } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AuthModal from '../components/AuthModal';
import {
  fetchTickersBatch,
  fetchAvailableSymbols,
  MultiTickerWebSocket,
  TickerData,
  formatSymbolPrice,
  getCurrencySign,
} from '../services/apiService';

const MARKET_TABS = ['Top Gainers', 'Top Volume', 'Top Markets'];

export default function Home({ navigation }: any) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const [activeMarketTab, setActiveMarketTab] = useState('Top Gainers');
  const [activeSegment, setActiveSegment] = useState('Futures');
  const [authVisible, setAuthVisible] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const [trackedSymbols, setTrackedSymbols] = useState<string[]>([]);
  const [tickers, setTickers] = useState<Record<string, TickerData>>({});
  const [loading, setLoading] = useState(true);

  const wsRef = useRef<MultiTickerWebSocket | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initData = async () => {
      const symbols = await fetchAvailableSymbols();
      if (!isMounted) return;

      if (symbols && symbols.length > 0) {
        setTrackedSymbols(symbols);

        // 1. First Time REST API Call
        const data = await fetchTickersBatch(symbols);
        if (isMounted) {
          setTickers(data);
          setLoading(false);
        }

        // 2. Real-time WebSocket Stream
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
    };

    initData();

    return () => {
      isMounted = false;
      if (wsRef.current) {
        wsRef.current.destroy();
        wsRef.current = null;
      }
    };
  }, []);

  const openAuth = (mode: 'login' | 'signup') => {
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

  const ActionItem = ({ icon, label }: any) => (
    <View style={styles.actionItem}>
      <View style={styles.actionIconContainer}>{icon}</View>
      <Text style={styles.actionLabel}>{label}</Text>
    </View>
  );

  const Ticker = ({ symbol, displayName }: { symbol: string; displayName: string }) => {
    const t = tickers[symbol];
    const price = t?.lastPrice ? formatSymbolPrice(t.lastPrice, symbol) : '--';
    const curSign = getCurrencySign(symbol);
    const changeNum = t?.priceChangePercent ? parseFloat(t.priceChangePercent) : 0;
    const isPositive = changeNum >= 0;
    const changeStr = t?.priceChangePercent
      ? `${isPositive ? '+' : ''}${changeNum.toFixed(2)}%`
      : '0.00%';

    return (
      <TouchableOpacity
        style={styles.tickerItem}
        activeOpacity={0.7}
        onPress={() => handleSelectSymbol(symbol)}>
        <View style={styles.tickerHeader}>
          <Text style={styles.tickerSymbol}>{displayName}</Text>
          <View
            style={[
              styles.changeTag,
              {
                backgroundColor: isPositive
                  ? 'rgba(0,200,83,0.15)'
                  : 'rgba(255,61,0,0.15)',
              },
            ]}>
            <Text
              style={[
                styles.changeText,
                { color: isPositive ? colors.positive : colors.negative },
              ]}>
              {changeStr}
            </Text>
          </View>
        </View>
        <Text
          style={[
            styles.tickerPrice,
            { color: isPositive ? colors.positive : colors.negative },
          ]}>
          {price !== '--' ? `${curSign}${price}` : '--'}
        </Text>
      </TouchableOpacity>
    );
  };

  // Sort contracts according to active tab
  const sortedSymbols = [...trackedSymbols].sort((a, b) => {
    const tA = tickers[a];
    const tB = tickers[b];
    if (activeMarketTab === 'Top Gainers') {
      const chgA = tA?.priceChangePercent ? parseFloat(tA.priceChangePercent) : -999;
      const chgB = tB?.priceChangePercent ? parseFloat(tB.priceChangePercent) : -999;
      return chgB - chgA;
    }
    if (activeMarketTab === 'Top Volume') {
      const volA = tA?.quoteVolume ? parseFloat(tA.quoteVolume) : 0;
      const volB = tB?.quoteVolume ? parseFloat(tB.quoteVolume) : 0;
      return volB - volA;
    }
    return 0;
  });

  // Calculate advance / decline counts
  let advancers = 0;
  let decliners = 0;
  Object.values(tickers).forEach((t) => {
    const chg = parseFloat(t.priceChangePercent || '0');
    if (chg >= 0) advancers++;
    else decliners++;
  });
  const total = advancers + decliners || 1;
  const greenFlex = advancers / total;
  const redFlex = decliners / total;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>India's #1 Crypto FnO Exchange</Text>
          <View style={styles.authButtons}>
            <TouchableOpacity style={[styles.btn, styles.loginBtn]} onPress={() => openAuth('login')}>
              <Text style={styles.loginBtnText}>Log In</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.signupBtn]} onPress={() => openAuth('signup')}>
              <Text style={styles.signupBtnText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <ActionItem icon={<Gift color={colors.primary} size={24} />} label="Offers" />
          <ActionItem icon={<ShoppingBag color={colors.primary} size={24} />} label="Marketplace" />
          <ActionItem icon={<Cpu color={colors.primary} size={24} />} label="Algo Hub" />
          <ActionItem icon={<Headphones color={colors.primary} size={24} />} label="Support" />
          <ActionItem icon={<MoreHorizontal color={colors.primary} size={24} />} label="More" />
        </View>

        {/* Banner */}
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Diwali Scalper Offer</Text>
          <Text style={styles.bannerSubtext}>Zero Closing Fee | 100% Cashback On Opening Fees</Text>
        </View>

        {/* Top Real Tickers */}
        {trackedSymbols.length > 0 && (
          <View style={styles.tickers}>
            {trackedSymbols.slice(0, 3).map((sym) => {
              const base = sym.replace('USDT', '').replace('INR', '').replace('USDC', '');
              const quote = sym.endsWith('INR') ? 'INR' : sym.endsWith('USDC') ? 'USDC' : 'USDT';
              return (
                <Ticker key={sym} symbol={sym} displayName={`${base}/${quote}`} />
              );
            })}
          </View>
        )}

        {/* Dynamic Advance / Decline Distribution */}
        <View style={styles.priceDistribution}>
          <Text style={styles.distributionTitle}>Price Change Distribution</Text>
          <View style={styles.distributionBar}>
            <View style={[styles.distRed, { flex: Math.max(redFlex, 0.1) }]} />
            <View style={[styles.distGreen, { flex: Math.max(greenFlex, 0.1) }]} />
          </View>
          <View style={styles.distributionLabels}>
            <Text style={styles.distLabel}>Decliners: {decliners}</Text>
            <Text style={styles.distLabel}>Advancers: {advancers}</Text>
          </View>
        </View>

        {/* Markets Section */}
        <View style={styles.marketsContainer}>
          <View style={styles.marketSegments}>
            <TouchableOpacity
              onPress={() => setActiveSegment('Futures')}
              style={[styles.segment, activeSegment === 'Futures' && styles.activeSegment]}>
              <Text style={[styles.segmentText, activeSegment === 'Futures' && styles.activeSegmentText]}>
                Futures
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setActiveSegment('INR Markets')}
              style={[styles.segment, activeSegment === 'INR Markets' && styles.activeSegment]}>
              <Text style={[styles.segmentText, activeSegment === 'INR Markets' && styles.activeSegmentText]}>
                INR Markets
              </Text>
            </TouchableOpacity>
            <View style={styles.segmentLinks}>
              <TouchableOpacity onPress={() => handleSelectSymbol('BTCUSDT')}>
                <Text style={styles.segmentLink}>BTC</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleSelectSymbol('ETHUSDT')}>
                <Text style={styles.segmentLink}>ETH</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleSelectSymbol('SOLUSDT')}>
                <Text style={styles.segmentLink}>SOL</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.marketTabs}>
            {MARKET_TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveMarketTab(tab)}
                style={[styles.marketTab, activeMarketTab === tab && styles.activeMarketTab]}>
                <Text style={[styles.marketTabText, activeMarketTab === tab && styles.activeMarketTabText]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* List Section with Surface Background */}
          <View
            style={{
              backgroundColor: colors.surface,
              paddingTop: 8,
              paddingBottom: 24,
              borderTopLeftRadius: 12,
              borderTopRightRadius: 12,
            }}>
            {/* List Headers */}
            <View style={styles.listHeader}>
              <Text style={[styles.listHeaderText, { flex: 2 }]}>Contract</Text>
              <View style={styles.listHeaderRight}>
                <Text style={styles.listHeaderText}>
                  Price <ChevronDown size={12} color={colors.textSecondary} />
                </Text>
                <Text style={[styles.listHeaderText, { marginLeft: 20 }]}>
                  24h Chg. <ChevronDown size={12} color={colors.textSecondary} />
                </Text>
              </View>
            </View>

            {/* Dynamic List Items */}
            {sortedSymbols.map((sym) => {
              const tick = tickers[sym];
              const price = tick?.lastPrice ? formatSymbolPrice(tick.lastPrice, sym) : '--';
              const curSign = getCurrencySign(sym);
              const chg = tick?.priceChangePercent ? parseFloat(tick.priceChangePercent) : 0;
              const isPositive = chg >= 0;
              const chgStr = tick?.priceChangePercent
                ? `${isPositive ? '+' : ''}${chg.toFixed(2)}%`
                : '0.00%';
              const volStr = tick?.quoteVolume
                ? `${curSign}${(parseFloat(tick.quoteVolume) / 1000000).toFixed(1)}M`
                : '--';

              return (
                <TouchableOpacity
                  key={sym}
                  style={styles.marketItem}
                  activeOpacity={0.7}
                  onPress={() => handleSelectSymbol(sym)}>
                  <View style={styles.marketItemLeft}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={styles.marketSymbol}>{sym}</Text>
                    </View>
                    <Text style={styles.marketName}>{sym.replace('USDT', '').replace('INR', '')} Perpetual</Text>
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
                      <Text style={styles.marketVolume}>{volStr}</Text>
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
                        {chgStr}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <AuthModal visible={authVisible} onClose={() => setAuthVisible(false)} initialMode={authMode} />
    </SafeAreaView>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { padding: 16 },
    headerTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '600', marginBottom: 16 },
    authButtons: { flexDirection: 'row', gap: 12 },
    btn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', borderWidth: 1 },
    loginBtn: { borderColor: colors.primary, backgroundColor: 'transparent' },
    loginBtnText: { color: colors.primary, fontWeight: 'bold' },
    signupBtn: { borderColor: colors.primary, backgroundColor: colors.primary },
    signupBtnText: { color: colors.textPrimary, fontWeight: 'bold' },
    quickActions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 20 },
    actionItem: { alignItems: 'center' },
    actionIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    actionLabel: { color: colors.textPrimary, fontSize: 12 },
    banner: { marginHorizontal: 16, backgroundColor: '#E8F5E9', borderRadius: 8, padding: 16, marginBottom: 20 },
    bannerText: { color: '#2E7D32', fontSize: 16, fontWeight: 'bold' },
    bannerSubtext: { color: '#1B5E20', fontSize: 12, marginTop: 4 },
    tickers: { flexDirection: 'row', paddingHorizontal: 16, gap: 12 },
    tickerItem: { flex: 1, backgroundColor: colors.surface, borderRadius: 8, padding: 12 },
    tickerHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    tickerSymbol: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
    changeTag: { paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4 },
    changeText: { fontSize: 9, fontWeight: 'bold' },
    tickerPrice: { fontSize: 15, fontWeight: 'bold' },
    priceDistribution: { paddingHorizontal: 16, marginTop: 24 },
    distributionTitle: { color: colors.textSecondary, fontSize: 12, marginBottom: 8 },
    distributionBar: { flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden' },
    distRed: { backgroundColor: colors.negative },
    distGreen: { backgroundColor: colors.positive },
    distributionLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
    distLabel: { color: colors.textSecondary, fontSize: 11 },
    marketsContainer: { marginTop: 24 },
    marketSegments: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 16 },
    segment: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16 },
    activeSegment: { backgroundColor: colors.surface },
    segmentText: { color: colors.textSecondary, fontSize: 14 },
    activeSegmentText: { color: colors.primary, fontWeight: 'bold' },
    segmentLinks: { flexDirection: 'row', marginLeft: 12, gap: 12 },
    segmentLink: { color: colors.textSecondary, fontSize: 12 },
    marketTabs: { paddingHorizontal: 16, marginBottom: 12, paddingBottom: 8, paddingTop: 4, flexGrow: 0 },
    marketTab: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: 16, marginRight: 8, backgroundColor: colors.surfaceLight },
    activeMarketTab: { backgroundColor: colors.surface },
    marketTabText: { color: colors.textSecondary, fontSize: 12 },
    activeMarketTabText: { color: colors.textPrimary, fontWeight: 'bold' },
    listHeader: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 12 },
    listHeaderText: { color: colors.textSecondary, fontSize: 11, flexDirection: 'row', alignItems: 'center' },
    listHeaderRight: { flexDirection: 'row', flex: 1.5, justifyContent: 'flex-end' },
    marketItem: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
    marketItemLeft: { flex: 2 },
    marketSymbol: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
    marketName: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
    marketItemRight: { flex: 1.5, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
    marketPrice: { fontSize: 14, fontWeight: '600' },
    marketVolume: { color: colors.textSecondary, fontSize: 11, marginTop: 4, textAlign: 'right' },
    marketChangeBtn: { paddingVertical: 6, width: 70, alignItems: 'center', borderRadius: 4, marginLeft: 16 },
    marketChangeText: { fontWeight: 'bold', fontSize: 12 },
  });
