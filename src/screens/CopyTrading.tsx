import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  ArrowLeft,
  ChevronLeft,
  Star,
  Search,
  Crown,
  Trophy,
  Briefcase,
  X,
  Plus,
} from 'lucide-react-native';
import MoonLogo from '../components/MoonLogo';

interface StrategyItem {
  id: string;
  name: string;
  user: string;
  days: number;
  pro: boolean;
  ret: number;
  risk: number;
  winRate: number;
  copiers: number;
  fee: string;
  avatar: string;
  sparkD: string;
}

const STRATEGIES: StrategyItem[] = [
  {
    id: '1',
    name: 'BTC Momentum',
    user: '@arjun_k',
    days: 90,
    pro: true,
    ret: 65.87,
    risk: 5,
    winRate: 52,
    copiers: 106,
    fee: '30%',
    avatar: 'BM',
    sparkD: 'M0,24 Q18,20 36,22 T72,12 T90,4',
  },
  {
    id: '2',
    name: 'ETH Swing Pro',
    user: '@rk.trades',
    days: 201,
    pro: true,
    ret: 53.30,
    risk: 6,
    winRate: 61,
    copiers: 201,
    fee: '30%',
    avatar: 'ES',
    sparkD: 'M0,26 Q18,24 36,18 T72,15 T90,6',
  },
  {
    id: '3',
    name: 'Macro Trend',
    user: '@sahil.m',
    days: 275,
    pro: false,
    ret: 88.10,
    risk: 7,
    winRate: 67,
    copiers: 64,
    fee: '35%',
    avatar: 'MT',
    sparkD: 'M0,28 Q18,22 36,20 T72,10 T90,2',
  },
  {
    id: '4',
    name: 'Grid Bot 3',
    user: '@algo_ravi',
    days: 238,
    pro: false,
    ret: 41.92,
    risk: 3,
    winRate: 64,
    copiers: 193,
    fee: '30%',
    avatar: 'GB',
    sparkD: 'M0,25 Q18,23 36,21 T72,16 T90,8',
  },
  {
    id: '5',
    name: 'Steady Alpha',
    user: '@meera.fx',
    days: 127,
    pro: false,
    ret: 32.14,
    risk: 3,
    winRate: 55,
    copiers: 221,
    fee: '15%',
    avatar: 'SA',
    sparkD: 'M0,26 Q18,25 36,20 T72,17 T90,10',
  },
  {
    id: '6',
    name: 'Funding Farmer',
    user: '@delta_neutral',
    days: 164,
    pro: true,
    ret: 18.40,
    risk: 2,
    winRate: 58,
    copiers: 148,
    fee: '20%',
    avatar: 'FF',
    sparkD: 'M0,24 Q18,22 36,20 T72,18 T90,12',
  },
  {
    id: '7',
    name: 'Scalp King',
    user: '@scalpk',
    days: 349,
    pro: false,
    ret: 71.20,
    risk: 8,
    winRate: 73,
    copiers: 58,
    fee: '30%',
    avatar: 'SK',
    sparkD: 'M0,27 Q18,21 36,23 T72,11 T90,3',
  },
  {
    id: '8',
    name: 'Low DD Hedge',
    user: '@hedgehog',
    days: 312,
    pro: false,
    ret: 12.75,
    risk: 2,
    winRate: 70,
    copiers: 312,
    fee: '10%',
    avatar: 'LH',
    sparkD: 'M0,25 Q18,24 36,22 T72,20 T90,15',
  },
];

// Leaderboard Master Data matching Moon Exchange HTML
// [name, user, days, roi, pnl, copiers, winRate, avgLev, dd, aum, sparkD]
const RAW_LEADERBOARD = [
  ['Macro Trend', 'sahil.m', 275, 88.10, 482300, 64, 67, 12, -4.2, '₹3.1 Cr', 'M0,24 Q20,22 40,18 T80,10 T100,2'],
  ['Scalp King', 'scalpk', 349, 71.20, 310950, 58, 73, 20, -8.8, '₹2.4 Cr', 'M0,26 Q20,24 40,16 T80,12 T100,4'],
  ['BTC Momentum', 'arjun_k', 90, 65.87, 264120, 106, 52, 10, -5.5, '₹5.6 Cr', 'M0,25 Q20,21 40,20 T80,12 T100,5'],
  ['ETH Swing Pro', 'rk.trades', 201, 53.30, 121760, 201, 61, 15, -14.8, '₹1.8 Cr', 'M0,26 Q20,23 40,18 T80,14 T100,6'],
  ['Grid Bot 3', 'algo_ravi', 238, 41.92, 98240, 193, 64, 5, -9.6, '₹1.1 Cr', 'M0,25 Q20,22 40,21 T80,16 T100,8'],
  ['Steady Alpha', 'meera.fx', 127, 32.14, 86510, 221, 55, 8, -6.2, '₹96 L', 'M0,24 Q20,23 40,20 T80,17 T100,10'],
  ['Funding Farmer', 'delta_neutral', 164, 18.40, 54980, 148, 58, 2, -2.4, '₹2.6 Cr', 'M0,23 Q20,22 40,19 T80,16 T100,12'],
  ['Low DD Hedge', 'hedgehog', 312, 12.75, 148400, 312, 70, 3, -3.1, '₹4.2 Cr', 'M0,25 Q20,24 40,21 T80,18 T100,14'],
];

const MAIN_TABS = ['Strategies', 'Leaderboard', 'Following', 'Portfolio', 'Manager area'] as const;
type MainTab = typeof MAIN_TABS[number];

export default function CopyTrading({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<MainTab>('Leaderboard');
  const [strategyFilter, setStrategyFilter] = useState<'Featured' | 'Best performers' | 'High win ratio'>('Featured');
  const [favorites, setFavorites] = useState<string[]>(['BTC Momentum']);

  // Leaderboard states - Default to 'All time' as shown in Figma screenshot
  const [lbPeriod, setLbPeriod] = useState<'7D' | '30D' | '90D' | 'All time'>('All time');
  const [lbRankBy, setLbRankBy] = useState<'ROI' | 'PnL' | 'Win rate' | 'Copiers'>('ROI');
  const [lbSearch, setLbSearch] = useState('');

  // Portfolio states
  const [portStatus, setPortStatus] = useState<'Active' | 'Closed'>('Active');
  const [portTimeframe, setPortTimeframe] = useState<'1W' | '1M' | '3M' | 'All'>('1M');

  // Copy modal state
  const [copyModalItem, setCopyModalItem] = useState<{ name: string; fee?: string } | null>(null);
  const [copyAmount, setCopyAmount] = useState('25000');

  const styles = useMemo(() => createStyles(colors, windowWidth, isDark), [colors, windowWidth, isDark]);

  const toggleFav = (id: string) => {
    setFavorites(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const displayedStrategies = useMemo(() => {
    let list = [...STRATEGIES];
    if (strategyFilter === 'Best performers') {
      list.sort((a, b) => b.ret - a.ret);
    } else if (strategyFilter === 'High win ratio') {
      list.sort((a, b) => b.winRate - a.winRate);
    }
    return list;
  }, [strategyFilter]);

  // Dynamic Leaderboard Calculation matching Moon Exchange spec
  const { topPodium, restList } = useMemo(() => {
    const pk = { '7D': 0.24, '30D': 1, '90D': 2.3, 'All time': 4.1 }[lbPeriod] || 4.1;

    const getSortVal = (x: any) => {
      if (!x) return 0;
      switch (lbRankBy) {
        case 'PnL':
          return Number(x[4]) || 0;
        case 'Win rate':
          return Number(x[6]) || 0;
        case 'Copiers':
          return Number(x[5]) || 0;
        case 'ROI':
        default:
          return Number(x[3]) || 0;
      }
    };

    let sorted = [...RAW_LEADERBOARD].sort((a, b) => getSortVal(b) - getSortVal(a));
    if (lbSearch.trim()) {
      const q = lbSearch.toLowerCase();
      sorted = sorted.filter(
        x => (x[0] as string).toLowerCase().includes(q) || (x[1] as string).toLowerCase().includes(q)
      );
    }

    const perLabel = lbPeriod === 'All time' ? 'ALL-TIME' : lbPeriod;
    const pnlLabel = lbPeriod === 'All time' ? 'All-time PnL' : `${lbPeriod} PnL`;

    const mapped = sorted.map((x, index) => {
      const [name, user, days, roi, pnl, copiers, winRate, avgLev, dd, aum, sparkD] = x as [
        string, string, number, number, number, number, number, number, number, string, string
      ];
      const rankNum = index + 1;
      const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2);
      const computedRoi = '+' + ((roi as number) * pk).toFixed(2) + '%';
      const computedPnl = '+₹' + Math.round((pnl as number) * pk).toLocaleString('en-IN');

      return {
        name,
        user: '@' + user,
        days,
        initials,
        rankNum,
        roi: computedRoi,
        pnl: computedPnl,
        copiers: String(copiers),
        winRate: winRate + '%',
        avgLev: avgLev + 'x',
        drawdown: (dd as number) < 0 ? `−${Math.abs(dd as number)}%` : `+${dd}%`,
        aum,
        sparkD,
        perLabel: `${perLabel} ROI`,
        pnlLabel,
      };
    });

    const top = lbSearch.trim() ? [] : mapped.slice(0, 3);
    const rest = lbSearch.trim() ? mapped : mapped.slice(3);

    return { topPodium: top, restList: rest };
  }, [lbPeriod, lbRankBy, lbSearch]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation?.goBack?.()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Copy trading</Text>
      </View>

      {/* Main Segment Tabs */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScrollContent}>
          {MAIN_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                activeOpacity={0.7}
                onPress={() => setActiveTab(tab)}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Content based on Active Tab */}
      <ScrollView
        style={styles.contentScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollInner}>
        {/* TAB 1: STRATEGIES */}
        {activeTab === 'Strategies' && (
          <View>
            {/* Filter Pills */}
            <View style={styles.filterPillsRow}>
              {(['Featured', 'Best performers', 'High win ratio'] as const).map((filter) => {
                const isSelected = strategyFilter === filter;
                return (
                  <TouchableOpacity
                    key={filter}
                    style={[styles.filterPill, isSelected && styles.filterPillActive]}
                    onPress={() => setStrategyFilter(filter)}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                      {filter}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.strategiesCountText}>
              {displayedStrategies.length} strategies
            </Text>

            {/* Strategy Cards */}
            {displayedStrategies.map((item) => {
              const isFav = favorites.includes(item.id);
              return (
                <View key={item.id} style={styles.strategyCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>{item.avatar}</Text>
                    </View>

                    <View style={styles.nameCol}>
                      <Text style={styles.stratName}>{item.name}</Text>
                      <Text style={styles.stratHandle}>{item.user} · {item.days} days</Text>
                    </View>

                    <View style={styles.headerRightBox}>
                      {item.pro && (
                        <View style={styles.proBadge}>
                          <Briefcase size={10} color="#3E63DD" style={{ marginRight: 3 }} />
                          <Text style={styles.proBadgeText}>PRO</Text>
                        </View>
                      )}
                      <TouchableOpacity
                        style={styles.starBtn}
                        activeOpacity={0.6}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        onPress={() => toggleFav(item.id)}>
                        <Star
                          size={18}
                          color={isFav ? '#F5A623' : '#71747A'}
                          fill={isFav ? '#F5A623' : 'none'}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Return Row & Sparkline */}
                  <View style={styles.returnRow}>
                    <View>
                      <Text style={styles.returnLabel}>30D RETURN</Text>
                      <Text style={styles.returnValue}>+{item.ret.toFixed(2)}%</Text>
                    </View>
                    <View style={styles.sparklineContainer}>
                      <Svg width="90" height="30" viewBox="0 0 90 30">
                        <Path
                          d={item.sparkD}
                          fill="none"
                          stroke="#00BD84"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                  </View>

                  {/* Risk Level Bars */}
                  <View style={styles.riskBarsRow}>
                    {[1, 2, 3, 4, 5, 6].map((bar) => {
                      const isFilled = bar <= item.risk;
                      return (
                        <View
                          key={bar}
                          style={[
                            styles.riskBar,
                            isFilled && styles.riskBarFilled,
                          ]}
                        />
                      );
                    })}
                  </View>

                  {/* Stats Grid */}
                  <View style={styles.statsRow}>
                    <View style={styles.statCol}>
                      <Text style={styles.statLabel}>Win rate</Text>
                      <Text style={styles.statVal}>{item.winRate}%</Text>
                    </View>
                    <View style={styles.statCol}>
                      <Text style={styles.statLabel}>Copiers</Text>
                      <Text style={styles.statVal}>{item.copiers}</Text>
                    </View>
                    <View style={styles.statCol}>
                      <Text style={styles.statLabel}>Fee</Text>
                      <Text style={styles.statVal}>{item.fee}</Text>
                    </View>
                  </View>

                  {/* Buttons Row */}
                  <View style={styles.actionButtonsRow}>
                    <TouchableOpacity
                      style={styles.copyButton}
                      activeOpacity={0.8}
                      onPress={() => setCopyModalItem(item)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.copyButtonText}>Copy</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.simulateButton}
                      activeOpacity={0.8}
                      onPress={() => setCopyModalItem(item)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.simulateButtonText}>Simulate</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* TAB 2: LEADERBOARD - 1:1 Matching Figma media_1794907631655_e36ad936.png */}
        {activeTab === 'Leaderboard' && (
          <View>
            <Text style={styles.sectionTitleBig}>Leaderboard</Text>
            <Text style={styles.sectionSubtitle}>
              Top copy-trading strategies ranked by verified returns. Updated every hour.
            </Text>

            {/* Period Selector Pills */}
            <View style={styles.periodRow}>
              {(['7D', '30D', '90D', 'All time'] as const).map((per) => {
                const isSel = lbPeriod === per;
                return (
                  <TouchableOpacity
                    key={per}
                    style={[styles.periodPill, isSel && styles.periodPillActive]}
                    onPress={() => setLbPeriod(per)}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text style={[styles.periodPillText, isSel && styles.periodPillTextActive]}>
                      {per}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Rank By Row */}
            <View style={styles.rankByRow}>
              <Text style={styles.rankByLabel}>Rank by</Text>
              {(['ROI', 'PnL', 'Win rate', 'Copiers'] as const).map((rk) => {
                const isSel = lbRankBy === rk;
                return (
                  <TouchableOpacity
                    key={rk}
                    style={[styles.rankByPill, isSel && styles.rankByPillActive]}
                    onPress={() => setLbRankBy(rk)}
                    hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                    <Text style={[styles.rankByPillText, isSel && styles.rankByPillTextActive]}>
                      {rk}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Search Input */}
            <View style={styles.searchTradersBox}>
              <Search size={15} color={colors.text3 || '#71747A'} />
              <TextInput
                style={styles.searchTradersInput}
                placeholder="Search traders"
                placeholderTextColor={colors.text3 || '#71747A'}
                value={lbSearch}
                onChangeText={setLbSearch}
              />
            </View>

            {/* Top Podium Horizontal Cards (Card 1, Card 2, Card 3) */}
            {topPodium.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.lbHorizScroll}
                contentContainerStyle={{ paddingRight: 16 }}>
                {topPodium.map((item) => (
                  <View
                    key={item.name}
                    style={[
                      styles.topPodiumCard,
                      item.rankNum === 1 && styles.topPodiumCardFirst,
                    ]}>
                    {/* Header */}
                    <View style={styles.cardHeader}>
                      <View style={styles.avatarCircle}>
                        <Text style={styles.avatarText}>{item.initials}</Text>
                      </View>
                      <View style={styles.nameCol}>
                        <Text style={styles.stratName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.stratHandle} numberOfLines={1}>{item.user} · {item.days} days</Text>
                      </View>
                      <View style={[styles.rankTag, item.rankNum === 1 ? styles.rankTag1 : styles.rankTagDefault]}>
                        {item.rankNum === 1 ? (
                          <Crown size={12} color="#F59E0B" />
                        ) : (
                          <Trophy size={11} color="#A2A6B0" />
                        )}
                        <Text style={[styles.rankTagText, item.rankNum === 1 && styles.rankTagText1]}>
                          #{item.rankNum}
                        </Text>
                      </View>
                    </View>

                    {/* Return Row */}
                    <View style={styles.returnRow}>
                      <View>
                        <Text style={styles.returnLabel}>{item.perLabel}</Text>
                        <Text style={styles.returnValue}>{item.roi}</Text>
                      </View>
                      <View style={styles.sparklineContainer}>
                        <Svg width="110" height="34" viewBox="0 0 100 28">
                          <Path
                            d={item.sparkD}
                            fill="none"
                            stroke="#00BD84"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </View>
                    </View>

                    {/* 2x2 Stats: Col 1 = PnL & Win rate, Col 2 = Copiers & Avg lev */}
                    <View style={styles.podiumStatsGrid}>
                      <View style={styles.podiumStatCol}>
                        <Text style={styles.statLabel}>{item.pnlLabel}</Text>
                        <Text style={[styles.statVal, { color: '#00BD84' }]}>{item.pnl}</Text>
                      </View>
                      <View style={styles.podiumStatCol}>
                        <Text style={styles.statLabel}>Copiers</Text>
                        <Text style={styles.statVal}>{item.copiers}</Text>
                      </View>
                    </View>

                    <View style={[styles.podiumStatsGrid, { marginTop: 8 }]}>
                      <View style={styles.podiumStatCol}>
                        <Text style={styles.statLabel}>Win rate</Text>
                        <Text style={styles.statVal}>{item.winRate}</Text>
                      </View>
                      <View style={styles.podiumStatCol}>
                        <Text style={styles.statLabel}>Avg lev.</Text>
                        <Text style={styles.statVal}>{item.avgLev}</Text>
                      </View>
                    </View>

                    {/* Buttons: [ Copy ] [ Profile ] */}
                    <View style={[styles.actionButtonsRow, { marginTop: 14 }]}>
                      <TouchableOpacity
                        style={styles.copyButton}
                        activeOpacity={0.8}
                        onPress={() => setCopyModalItem(item)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.copyButtonText}>Copy</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.profileButton}
                        activeOpacity={0.8}
                        onPress={() => setCopyModalItem(item)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.profileButtonText}>Profile</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Rest of the Ranked Traders - Vertical Card List Matching Figma Screenshot */}
            <View style={styles.restListContainer}>
              {restList.map((item) => (
                <View key={item.name} style={styles.restTraderCard}>
                  {/* Top row: Rank, Avatar, Name/User, and ROI right aligned */}
                  <View style={styles.restCardTopRow}>
                    <Text style={styles.rankNumberText}>#{item.rankNum}</Text>
                    <View style={styles.avatarCircleSmall}>
                      <Text style={styles.avatarTextSmall}>{item.initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.restTraderName}>{item.name}</Text>
                      <Text style={styles.restTraderUser}>{item.user}</Text>
                    </View>
                    <Text style={styles.restRoiVal}>{item.roi}</Text>
                  </View>

                  {/* Stats Row 1: PnL, Win rate, Drawdown */}
                  <View style={styles.restStatsRow}>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>PnL</Text>
                      <Text style={[styles.statVal, { color: '#00BD84' }]}>{item.pnl}</Text>
                    </View>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>Win rate</Text>
                      <Text style={styles.statVal}>{item.winRate}</Text>
                    </View>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>Drawdown</Text>
                      <Text style={[styles.statVal, { color: '#F43F5E' }]}>{item.drawdown}</Text>
                    </View>
                  </View>

                  {/* Stats Row 2: Leverage tag, Copiers, AUM */}
                  <View style={[styles.restStatsRow, { marginTop: 8 }]}>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>Leverage</Text>
                      <View style={styles.levBadgeOrange}>
                        <Text style={styles.levBadgeText}>{item.avgLev}</Text>
                      </View>
                    </View>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>Copiers</Text>
                      <Text style={styles.statVal}>{item.copiers}</Text>
                    </View>
                    <View style={styles.restStatCol}>
                      <Text style={styles.statLabel}>AUM</Text>
                      <Text style={styles.statVal}>{item.aum}</Text>
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.restButtonsRow}>
                    <TouchableOpacity
                      style={styles.copyButtonSmall}
                      activeOpacity={0.8}
                      onPress={() => setCopyModalItem(item)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.copyButtonText}>Copy</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.profileButtonSmall}
                      activeOpacity={0.8}
                      onPress={() => setCopyModalItem(item)}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.profileButtonText}>Profile</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 3: FOLLOWING */}
        {activeTab === 'Following' && (
          <View>
            <Text style={styles.sectionTitleBig}>Following</Text>
            <Text style={styles.sectionSubtitle}>
              You're copying 3 traders. Their trades are mirrored in your futures account at your copy ratio.
            </Text>

            <View style={styles.followingActionsRow}>
              <TouchableOpacity style={styles.pauseAllBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.pauseAllBtnText}>Pause all</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.findTradersBtn} onPress={() => setActiveTab('Strategies')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Search size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.findTradersBtnText}>Find traders</Text>
              </TouchableOpacity>
            </View>

            {/* 2x2 Stats Summary */}
            <View style={styles.statsSummaryGrid}>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>ALLOCATED</Text>
                <Text style={styles.summaryVal}>₹2,40,000</Text>
                <Text style={styles.summarySub}>across 3 traders</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>CURRENT VALUE</Text>
                <Text style={styles.summaryVal}>₹2,71,860</Text>
                <Text style={styles.summarySub}>updated live</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>TOTAL PNL</Text>
                <Text style={[styles.summaryVal, { color: '#00BD84' }]}>+₹31,860</Text>
                <Text style={[styles.summarySub, { color: '#00BD84' }]}>+13.28% all time</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>TODAY</Text>
                <Text style={[styles.summaryVal, { color: '#00BD84' }]}>+₹4,215</Text>
                <Text style={[styles.summarySub, { color: '#00BD84' }]}>+1.58%</Text>
              </View>
            </View>

            {/* Open Positions Card */}
            <View style={styles.openPositionsCard}>
              <Text style={styles.summaryLabel}>OPEN POSITIONS</Text>
              <View style={styles.openPosRow}>
                <Text style={styles.summaryVal}>7</Text>
                <Text style={styles.summarySub}>margin used ₹64,300</Text>
              </View>
            </View>

            {/* Traders You Follow */}
            <View style={styles.tradersHeaderRow}>
              <Text style={styles.tradersFollowTitle}>Traders you follow</Text>
              <Text style={styles.tradersSlots}>3 of 10 slots</Text>
            </View>

            <View style={styles.followedList}>
              {[
                { name: 'BTC Momentum', user: '@arjun_k', status: 'Copying', al: '₹1,00,000', pnl: '+₹18,420', pp: '+18.42%', lev: '10x avg' },
                { name: 'Grid Bot 3', user: '@algo_ravi', status: 'Copying', al: '₹80,000', pnl: '+₹9,860', pp: '+12.33%', lev: '5x avg' },
                { name: 'Steady Alpha', user: '@meera.fx', status: 'Paused', al: '₹60,000', pnl: '+₹3,580', pp: '+5.97%', lev: '8x avg' },
              ].map((item) => (
                <View key={item.name} style={styles.followedItemCard}>
                  <View style={styles.cardHeader}>
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View style={styles.nameCol}>
                      <Text style={styles.stratName}>{item.name}</Text>
                      <Text style={styles.stratHandle}>{item.user}</Text>
                    </View>
                    <View style={[styles.statusBadge, item.status === 'Copying' ? styles.statusBadgeCopying : styles.statusBadgePaused]}>
                      <Text style={[styles.statusBadgeText, item.status === 'Copying' ? styles.statusTextCopying : styles.statusTextPaused]}>
                        {item.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.followedStatsRow}>
                    <View>
                      <Text style={styles.statLabel}>Allocated</Text>
                      <Text style={styles.statVal}>{item.al}</Text>
                    </View>
                    <View>
                      <Text style={styles.statLabel}>PnL</Text>
                      <Text style={[styles.statVal, { color: '#00BD84' }]}>{item.pnl} ({item.pp})</Text>
                    </View>
                    <View>
                      <Text style={styles.statLabel}>Leverage</Text>
                      <Text style={styles.statVal}>{item.lev}</Text>
                    </View>
                    <TouchableOpacity style={styles.manageBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <Text style={styles.manageBtnText}>{item.status === 'Paused' ? 'Resume' : 'Manage'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 4: PORTFOLIO - 1:1 Matching Figma media_1794907672001_cfee1265.jpg */}
        {activeTab === 'Portfolio' && (
          <View>
            {/* Active / Closed Toggle */}
            <View style={styles.portfolioToggleRow}>
              {(['Active (3)', 'Closed (2)'] as const).map((seg) => {
                const isSel = (seg.startsWith('Active') && portStatus === 'Active') || (seg.startsWith('Closed') && portStatus === 'Closed');
                return (
                  <TouchableOpacity
                    key={seg}
                    style={[styles.portTogglePill, isSel && styles.portTogglePillActive]}
                    onPress={() => setPortStatus(seg.startsWith('Active') ? 'Active' : 'Closed')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.portToggleText, isSel && styles.portToggleTextActive]}>
                      {seg}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Total Copy PnL Chart Card */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.chartTitleLabel}>TOTAL COPY PNL</Text>
                  <Text style={styles.chartBigValue}>+$187.40</Text>
                </View>

                <View style={styles.timeframePillsRow}>
                  {(['1W', '1M', '3M', 'All'] as const).map((tf) => {
                    const isSel = portTimeframe === tf;
                    return (
                      <TouchableOpacity
                        key={tf}
                        style={[styles.tfPill, isSel && styles.tfPillActive]}
                        onPress={() => setPortTimeframe(tf)}
                        hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                        <Text style={[styles.tfPillText, isSel && styles.tfPillTextActive]}>
                          {tf}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Large Area SVG Line Chart */}
              <View style={styles.mainSvgChartBox}>
                <Svg width="100%" height="110" viewBox="0 0 320 110">
                  <Defs>
                    <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor="#00BD84" stopOpacity="0.25" />
                      <Stop offset="100%" stopColor="#00BD84" stopOpacity="0.0" />
                    </LinearGradient>
                  </Defs>
                  <Path
                    d="M0,90 Q40,85 80,70 T160,55 T240,40 T320,15 L320,110 L0,110 Z"
                    fill="url(#chartGrad)"
                  />
                  <Path
                    d="M0,90 Q40,85 80,70 T160,55 T240,40 T320,15"
                    fill="none"
                    stroke="#00BD84"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            </View>

            {/* 2x2 Stats Summary */}
            <View style={styles.statsSummaryGrid}>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>ALLOCATED</Text>
                <Text style={styles.summaryVal}>₹2,40,000</Text>
                <Text style={styles.summarySub}>across 3 traders</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>CURRENT VALUE</Text>
                <Text style={styles.summaryVal}>₹2,71,860</Text>
                <Text style={styles.summarySub}>updated live</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>UNREALISED PNL</Text>
                <Text style={[styles.summaryVal, { color: '#00BD84' }]}>+₹31,860</Text>
                <Text style={[styles.summarySub, { color: '#00BD84' }]}>+13.28%</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>REALISED PNL</Text>
                <Text style={[styles.summaryVal, { color: '#00BD84' }]}>+₹5,060</Text>
                <Text style={styles.summarySub}>from 2 closed copies</Text>
              </View>
            </View>

            {/* Active or Closed List below 2x2 summary */}
            {portStatus === 'Active' ? (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.tradersFollowTitle, { marginBottom: 10 }]}>Active Copies</Text>
                {[
                  { name: 'BTC Momentum', user: '@arjun_k', sub: 'Avg leverage 10x · copy ratio 5% · margin ₹48,200', al: '₹1,00,000', pnl: '+₹18,420', pp: '+18.42%', status: 'Copying' },
                  { name: 'Grid Bot 3', user: '@algo_ravi', sub: 'Avg leverage 5x · copy ratio 4% · margin ₹11,600', al: '₹80,000', pnl: '+₹9,860', pp: '+12.33%', status: 'Copying' },
                  { name: 'Steady Alpha', user: '@meera.fx', sub: 'Avg leverage 8x · copy ratio 3% · margin ₹4,500', al: '₹60,000', pnl: '+₹3,580', pp: '+5.97%', status: 'Paused' },
                ].map((item) => (
                  <View key={item.name} style={[styles.followedItemCard, { marginBottom: 10 }]}>
                    <View style={styles.cardHeader}>
                      <View style={styles.avatarCircle}>
                        <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
                      </View>
                      <View style={styles.nameCol}>
                        <Text style={styles.stratName}>{item.name}</Text>
                        <Text style={styles.stratHandle}>{item.sub}</Text>
                      </View>
                      <View style={[styles.statusBadge, item.status === 'Copying' ? styles.statusBadgeCopying : styles.statusBadgePaused]}>
                        <Text style={[styles.statusBadgeText, item.status === 'Copying' ? styles.statusTextCopying : styles.statusTextPaused]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.followedStatsRow}>
                      <View>
                        <Text style={styles.statLabel}>Allocated</Text>
                        <Text style={styles.statVal}>{item.al}</Text>
                      </View>
                      <View>
                        <Text style={styles.statLabel}>PnL</Text>
                        <Text style={[styles.statVal, { color: '#00BD84' }]}>{item.pnl} ({item.pp})</Text>
                      </View>
                      <TouchableOpacity style={styles.manageBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.manageBtnText}>{item.status === 'Paused' ? 'Resume' : 'Manage'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.tradersFollowTitle, { marginBottom: 10 }]}>Closed Copies</Text>
                {[
                  { name: 'ETH Swing Pro', user: '@rk.trades', period: '12 Aug – 28 Sep 2026', al: '₹50,000', pnl: '+₹6,240', roi: '+12.48%', meta: '47 days · 38 trades copied' },
                  { name: 'Funding Farmer', user: '@delta_neutral', period: '02 Jul – 10 Aug 2026', al: '₹40,000', pnl: '−₹1,180', roi: '−2.95%', meta: '39 days · 22 trades copied' },
                ].map((item) => (
                  <View key={item.name} style={[styles.followedItemCard, { marginBottom: 10 }]}>
                    <View style={styles.cardHeader}>
                      <View style={styles.avatarCircle}>
                        <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
                      </View>
                      <View style={styles.nameCol}>
                        <Text style={styles.stratName}>{item.name}</Text>
                        <Text style={styles.stratHandle}>{item.period}</Text>
                      </View>
                      <Text style={[styles.statVal, { color: item.pnl.startsWith('+') ? '#00BD84' : '#F43F5E' }]}>
                        {item.pnl} ({item.roi})
                      </Text>
                    </View>
                    <View style={[styles.followedStatsRow, { justifyContent: 'space-between' }]}>
                      <Text style={styles.summarySub}>{item.meta}</Text>
                      <TouchableOpacity style={styles.manageBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.manageBtnText}>Copy again</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* TAB 5: MANAGER AREA */}
        {activeTab === 'Manager area' && (
          <View>
            <Text style={styles.sectionTitleBig}>Manager area</Text>
            <Text style={styles.sectionSubtitle}>
              Publish a strategy and earn fees on investor profits.
            </Text>

            <TouchableOpacity style={styles.createStrategyBtn} activeOpacity={0.8} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Plus size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.createStrategyBtnText}>Create strategy</Text>
            </TouchableOpacity>

            {/* 3 Step Cards */}
            <View style={styles.managerStepsCol}>
              <View style={styles.managerStepCard}>
                <Text style={styles.stepNum}>01</Text>
                <Text style={styles.stepTitle}>Create</Text>
                <Text style={styles.stepDesc}>Name, category, fee, min. investment</Text>
              </View>

              <View style={styles.managerStepCard}>
                <Text style={styles.stepNum}>02</Text>
                <Text style={styles.stepTitle}>Trade</Text>
                <Text style={styles.stepDesc}>Your futures trades are mirrored to investors</Text>
              </View>

              <View style={styles.managerStepCard}>
                <Text style={styles.stepNum}>03</Text>
                <Text style={styles.stepTitle}>Earn</Text>
                <Text style={styles.stepDesc}>Fees on investor profits, paid out weekly</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Copy Setup Modal */}
      <Modal
        visible={!!copyModalItem}
        transparent
        animationType="slide"
        onRequestClose={() => setCopyModalItem(null)}>
        <View style={styles.modalScrim}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Copy {copyModalItem?.name}</Text>
              <TouchableOpacity onPress={() => setCopyModalItem(null)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={20} color={colors.text2 || '#A2A6B0'} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Their trades are mirrored in your futures account at your copy ratio. Stop any time.
            </Text>

            <View style={styles.modalFieldGroup}>
              <Text style={styles.fieldLabel}>Amount (INR)</Text>
              <View style={styles.fieldInputBox}>
                <Text style={styles.currencyPrefix}>₹</Text>
                <TextInput
                  style={styles.fieldInput}
                  keyboardType="numeric"
                  value={copyAmount}
                  onChangeText={setCopyAmount}
                />
              </View>
            </View>

            <View style={styles.modalInfoRow}>
              <Text style={styles.modalInfoKey}>Copy ratio</Text>
              <Text style={styles.modalInfoVal}>5%</Text>
            </View>

            <View style={styles.modalInfoRow}>
              <Text style={styles.modalInfoKey}>Max leverage</Text>
              <Text style={styles.modalInfoVal}>10x</Text>
            </View>

            <View style={styles.modalInfoRow}>
              <Text style={styles.modalInfoKey}>Profit share</Text>
              <Text style={styles.modalInfoVal}>{copyModalItem?.fee || '20%'}</Text>
            </View>

            <TouchableOpacity
              style={styles.confirmCopyBtn}
              activeOpacity={0.8}
              onPress={() => setCopyModalItem(null)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.confirmCopyBtnText}>Start Copying</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(colors: any, windowWidth: number, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.10)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    headerTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 18,
      fontWeight: '700',
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    signInBtn: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.borderDefault || (isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.12)'),
      backgroundColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    signInBtnText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },
    registerBtn: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 6,
      backgroundColor: colors.accent || '#3E63DD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    registerBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '600',
    },

    // Tabs
    tabsWrapper: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)'),
    },
    tabsScrollContent: {
      paddingHorizontal: 16,
      paddingBottom: 8,
      gap: 8,
    },
    tabButton: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 8,
      backgroundColor: 'transparent',
    },
    tabButtonActive: {
      backgroundColor: isDark ? (colors.bg2 || '#1E1F25') : '#16171B',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#16171B',
    },
    tabButtonText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 13,
      fontWeight: '500',
    },
    tabButtonTextActive: {
      color: '#FFFFFF',
      fontWeight: '600',
    },

    // Content Scroll
    contentScroll: {
      flex: 1,
    },
    scrollInner: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 40,
    },

    // Filter pills
    filterPillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      marginBottom: 6,
    },
    filterPill: {
      paddingVertical: 6,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    filterPillActive: {
      borderBottomColor: colors.accent || '#3E63DD',
    },
    filterPillText: {
      color: colors.text3 || '#71747A',
      fontSize: 13,
      fontWeight: '500',
    },
    filterPillTextActive: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '700',
    },
    strategiesCountText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginVertical: 10,
    },

    // Strategy Card
    strategyCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? (colors.borderSubtle || 'rgba(255,255,255,0.06)') : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    avatarCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: '#23252E',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    avatarText: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 13,
    },
    nameCol: {
      flex: 1,
    },
    stratName: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    stratHandle: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    headerRightBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    proBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(62, 99, 221, 0.15)',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 3,
    },
    proBadgeText: {
      color: colors.accent || '#3E63DD',
      fontSize: 10,
      fontWeight: '800',
    },
    starBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -8,
    },

    // Return Row
    returnRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      marginTop: 12,
      marginBottom: 8,
    },
    returnLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    returnValue: {
      color: '#00BD84',
      fontSize: 22,
      fontWeight: '800',
      marginTop: 2,
    },
    sparklineContainer: {
      alignItems: 'flex-end',
    },

    // Risk Meter
    riskBarsRow: {
      flexDirection: 'row',
      gap: 5,
      marginBottom: 12,
    },
    riskBar: {
      width: 24,
      height: 3,
      borderRadius: 2,
      backgroundColor: '#262830',
    },
    riskBarFilled: {
      backgroundColor: '#F59E0B',
    },

    // Stats Grid
    statsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.05)',
      marginBottom: 12,
    },
    statCol: {
      flex: 1,
    },
    statLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginBottom: 2,
    },
    statVal: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },

    // Action Buttons
    actionButtonsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    copyButton: {
      flex: 1,
      height: 36,
      borderRadius: 8,
      backgroundColor: colors.accentHover || '#3E63DD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    copyButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },
    simulateButton: {
      flex: 1,
      height: 36,
      borderRadius: 8,
      backgroundColor: isDark ? (colors.bg2 || '#1F2026') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(22, 23, 27, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    simulateButtonText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },

    // Leaderboard Section
    sectionTitleBig: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 18,
      fontWeight: '800',
      marginBottom: 4,
    },
    sectionSubtitle: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 14,
    },
    periodRow: {
      flexDirection: 'row',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderRadius: 12,
      padding: 4,
      height: 44,
      alignItems: 'center',
      marginBottom: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    periodPill: {
      flex: 1,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 8,
    },
    periodPillActive: {
      backgroundColor: isDark ? (colors.bg3 || '#2B2D35') : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.06,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    periodPillText: {
      color: colors.text3 || '#71747A',
      fontSize: 13,
      fontWeight: '600',
    },
    periodPillTextActive: {
      color: isDark ? '#FFFFFF' : '#16171B',
    },
    rankByRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
    },
    rankByLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginRight: 4,
    },
    rankByPill: {
      paddingHorizontal: 12,
      height: 32,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 16,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderWidth: 1,
      borderColor: isDark ? 'transparent' : 'rgba(22, 23, 27, 0.06)',
    },
    rankByPillActive: {
      backgroundColor: isDark ? (colors.bg3 || '#2B2D35') : '#16171B',
      borderColor: isDark ? 'transparent' : '#16171B',
    },
    rankByPillText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
    },
    rankByPillTextActive: {
      color: '#FFFFFF',
    },
    searchTradersBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F3F4F6',
      borderRadius: 8,
      paddingHorizontal: 10,
      height: 40,
      gap: 8,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.08)',
    },
    searchTradersInput: {
      flex: 1,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      paddingVertical: 0,
    },
    lbHorizScroll: {
      marginHorizontal: -16,
      paddingLeft: 16,
      marginBottom: 16,
    },
    topPodiumCard: {
      width: Math.round(windowWidth * 0.84),
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      padding: 16,
      marginRight: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    topPodiumCardFirst: {
      borderColor: '#F59E0B',
      borderWidth: 1.5,
    },
    rankTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 4,
    },
    rankTag1: {
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
    },
    rankTagDefault: {
      backgroundColor: isDark ? '#262830' : '#E5E7EB',
    },
    rankTagText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#4B5563'),
      fontSize: 11,
      fontWeight: '700',
    },
    rankTagText1: {
      color: '#F59E0B',
    },
    profileButton: {
      flex: 1,
      height: 36,
      borderRadius: 8,
      backgroundColor: isDark ? 'transparent' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22, 23, 27, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    profileButtonText: {
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },
    podiumStatsGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    podiumStatCol: {
      flex: 1,
    },

    // Rest List in Leaderboard
    restListContainer: {
      gap: 12,
    },
    restTraderCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    restCardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    rankNumberText: {
      color: colors.text3 || '#71747A',
      fontSize: 13,
      fontWeight: '700',
      width: 24,
    },
    avatarCircleSmall: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: isDark ? '#23252E' : '#E5E7EB',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    avatarTextSmall: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontWeight: '700',
      fontSize: 12,
    },
    restTraderName: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    restTraderUser: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 1,
    },
    restRoiVal: {
      color: '#00BD84',
      fontSize: 16,
      fontWeight: '800',
    },
    restStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    restStatCol: {
      flex: 1,
    },
    levBadgeOrange: {
      alignSelf: 'flex-start',
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
      marginTop: 2,
    },
    levBadgeText: {
      color: '#F59E0B',
      fontSize: 11,
      fontWeight: '700',
    },
    restButtonsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22, 23, 27, 0.06)',
    },
    copyButtonSmall: {
      flex: 1,
      height: 34,
      borderRadius: 8,
      backgroundColor: colors.accentHover || '#3E63DD',
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileButtonSmall: {
      flex: 1,
      height: 34,
      borderRadius: 8,
      backgroundColor: isDark ? 'transparent' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(22, 23, 27, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },

    // Following Tab
    followingActionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 16,
    },
    pauseAllBtn: {
      flex: 1,
      height: 38,
      borderRadius: 8,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(22, 23, 27, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    pauseAllBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },
    findTradersBtn: {
      flex: 1,
      height: 38,
      borderRadius: 8,
      backgroundColor: colors.accentHover || '#3E63DD',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    findTradersBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },
    statsSummaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginBottom: 10,
    },
    summaryBox: {
      width: (windowWidth - 32 - 10) / 2,
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 10,
      padding: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    summaryLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    summaryVal: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    summarySub: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
    },
    openPositionsCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 10,
      padding: 12,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
      marginBottom: 16,
    },
    openPosRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 10,
    },
    tradersHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    tradersFollowTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    tradersSlots: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    followedList: {
      gap: 10,
    },
    followedItemCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 4,
    },
    statusBadgeCopying: {
      backgroundColor: 'rgba(34, 197, 94, 0.15)',
    },
    statusBadgePaused: {
      backgroundColor: 'rgba(245, 158, 11, 0.15)',
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    statusTextCopying: {
      color: '#00BD84',
    },
    statusTextPaused: {
      color: '#F59E0B',
    },
    followedStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.05)',
    },
    manageBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: colors.bg3 || '#2B2D35',
    },
    manageBtnText: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 12,
      fontWeight: '600',
    },

    // Portfolio Tab
    portfolioToggleRow: {
      flexDirection: 'row',
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 8,
      padding: 3,
      marginBottom: 12,
    },
    portTogglePill: {
      flex: 1,
      paddingVertical: 7,
      alignItems: 'center',
      borderRadius: 6,
    },
    portTogglePillActive: {
      backgroundColor: colors.bg3 || '#2B2D35',
    },
    portToggleText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
    },
    portToggleTextActive: {
      color: '#FFFFFF',
    },
    chartCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
      marginBottom: 10,
    },
    chartHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    chartTitleLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    chartBigValue: {
      color: '#00BD84',
      fontSize: 22,
      fontWeight: '800',
      marginTop: 2,
    },
    timeframePillsRow: {
      flexDirection: 'row',
      backgroundColor: '#202228',
      borderRadius: 6,
      padding: 2,
    },
    tfPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 4,
    },
    tfPillActive: {
      backgroundColor: colors.bg3 || '#32353E',
    },
    tfPillText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '600',
    },
    tfPillTextActive: {
      color: '#FFFFFF',
    },
    mainSvgChartBox: {
      marginTop: 10,
      height: 110,
      overflow: 'hidden',
    },

    // Manager Area
    createStrategyBtn: {
      height: 42,
      borderRadius: 8,
      backgroundColor: colors.accent || '#3E63DD',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 20,
    },
    createStrategyBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    managerStepsCol: {
      gap: 12,
    },
    managerStepCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
    },
    stepNum: {
      color: colors.accent || '#3E63DD',
      fontSize: 11,
      fontWeight: '800',
      marginBottom: 4,
    },
    stepTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
      marginBottom: 4,
    },
    stepDesc: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
    },

    // Modal
    modalScrim: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      paddingBottom: 36,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.1)',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    modalTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 18,
      fontWeight: '700',
    },
    modalSubtitle: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 20,
    },
    modalFieldGroup: {
      marginBottom: 16,
    },
    fieldLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginBottom: 6,
    },
    fieldInputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bg2 || '#202228',
      borderRadius: 8,
      paddingHorizontal: 12,
      height: 44,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
    },
    currencyPrefix: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 16,
      fontWeight: '600',
      marginRight: 6,
    },
    fieldInput: {
      flex: 1,
      color: colors.text1 || '#FFFFFF',
      fontSize: 16,
      fontWeight: '600',
    },
    modalInfoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    modalInfoKey: {
      color: colors.text2 || '#A2A6B0',
      fontSize: 13,
    },
    modalInfoVal: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
    },
    confirmCopyBtn: {
      height: 46,
      borderRadius: 10,
      backgroundColor: colors.accent || '#3E63DD',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    confirmCopyBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
  });
}
