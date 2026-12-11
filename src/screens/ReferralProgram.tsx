import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  PanResponder,
  Share,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  Copy,
  Check,
  Share2,
  Users,
  Trophy,
  History,
  CheckCircle2,
} from 'lucide-react-native';

const TABS = ['Invite a friend', 'Referral history', 'Leaderboard'];

const MILESTONES = [
  { n: '1', r: '₹100', active: true },
  { n: '5', r: '₹750' },
  { n: '10', r: 'Silver VIP' },
  { n: '25', r: '₹5,000' },
  { n: '50', r: '₹15K' },
];

const RF_SUM = [
  { label: 'Friends invited', val: '8' },
  { label: 'Trading now', val: '5' },
  { label: 'Total earned', val: '₹3,940', isPos: true },
  { label: 'Pending', val: '₹420' },
];

const RF_FRIENDS = [
  { init: 'AK', u: 'anu.k••••@gmail.com', d: 'Joined 02 Oct', st: 'Trading', tone: 'pos', e: '₹1,860' },
  { init: 'RS', u: '+91 98••••••21', d: 'Joined 28 Sep', st: 'Trading', tone: 'pos', e: '₹1,120' },
  { init: 'MP', u: 'meera.p••••@outlook.com', d: 'Joined 24 Sep', st: 'Trading', tone: 'pos', e: '₹540' },
  { init: 'VJ', u: 'vijay••••@gmail.com', d: 'Joined 19 Sep', st: 'Trading', tone: 'pos', e: '₹310' },
  { init: 'DT', u: '+91 70••••••04', d: 'Joined 15 Sep', st: 'Trading', tone: 'pos', e: '₹110' },
  { init: 'SN', u: 'sneha••••@yahoo.com', d: 'Joined 09 Oct', st: 'KYC done', tone: 'warn', e: '₹0' },
  { init: 'KR', u: '+91 99••••••58', d: 'Joined 11 Oct', st: 'Signed up', tone: 'mut', e: '₹0' },
  { init: 'AB', u: 'abhi••••@gmail.com', d: 'Joined 12 Oct', st: 'Signed up', tone: 'mut', e: '₹0' },
];

const RF_PAYOUTS = [
  { t: 'Weekly payout', d: '13 Oct 2026', a: '₹1,120' },
  { t: 'Weekly payout', d: '06 Oct 2026', a: '₹980' },
  { t: 'Weekly payout', d: '29 Sep 2026', a: '₹760' },
  { t: 'Weekly payout', d: '22 Sep 2026', a: '₹660' },
];

const LB_THIS_MONTH = [
  { u: 'cryptoguru', n: '142 friends', e: '₹1,84,200' },
  { u: 'tradewithanu', n: '96 friends', e: '₹96,450' },
  { u: 'bullrun_in', n: '81 friends', e: '₹71,900' },
  { u: 'sahil.m', n: '64 friends', e: '₹54,300' },
  { u: 'ravi_t', n: '58 friends', e: '₹41,780' },
  { u: 'meera.fx', n: '44 friends', e: '₹33,120' },
  { u: 'delta_neutral', n: '39 friends', e: '₹28,650' },
  { u: 'algo_ravi', n: '31 friends', e: '₹21,400' },
  { u: 'hodl.ind', n: '27 friends', e: '₹17,980' },
  { u: 'priya.trades', n: '22 friends', e: '₹14,210' },
];

const LB_ALL_TIME = [
  { u: 'cryptoguru', n: '1210 friends', e: '₹21,46,000' },
  { u: 'bullrun_in', n: '884 friends', e: '₹14,08,500' },
  { u: 'tradewithanu', n: '702 friends', e: '₹11,72,300' },
  { u: 'sahil.m', n: '515 friends', e: '₹8,64,900' },
  { u: 'meera.fx', n: '433 friends', e: '₹6,90,200' },
  { u: 'ravi_t', n: '401 friends', e: '₹6,12,700' },
  { u: 'algo_ravi', n: '318 friends', e: '₹4,88,100' },
  { u: 'hodl.ind', n: '276 friends', e: '₹4,02,600' },
  { u: 'delta_neutral', n: '240 friends', e: '₹3,51,800' },
  { u: 'priya.trades', n: '198 friends', e: '₹2,86,400' },
];

const INR = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export default function ReferralProgram({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('Invite a friend');
  const [copied, setCopied] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Calculator State
  const [friendsCount, setFriendsCount] = useState(10); // 1 to 50
  const [volIndex, setVolIndex] = useState(67); // 1 to 100

  // Leaderboard Period
  const [lbPeriod, setLbPeriod] = useState<'This month' | 'All time'>('This month');

  const inviteLink = 'moon.exchange/r/TRADER39';

  // Calculator formulas matching HTML:
  // vol = 1e5 * Math.pow(1000, (vv - 1) / 99)
  // earn = f * vol * 0.0005 * 0.15
  const calcVolume = Math.round(1e5 * Math.pow(1000, (volIndex - 1) / 99));
  const monthlyEarnings = Math.round(friendsCount * calcVolume * 0.0005 * 0.15);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const handleCopy = () => {
    setCopied(true);
    showToast('Invite link copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async (platform?: string) => {
    const text = `Join Moon Exchange using my invite link: https://${inviteLink} and get 10% off fees!`;
    if (platform === 'whatsapp') {
      Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`).catch(() => {
        Share.share({ message: text });
      });
    } else if (platform === 'telegram') {
      Linking.openURL(`tg://msg?text=${encodeURIComponent(text)}`).catch(() => {
        Share.share({ message: text });
      });
    } else if (platform === 'x') {
      Linking.openURL(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`).catch(() => {
        Share.share({ message: text });
      });
    } else {
      Share.share({ message: text });
    }
  };

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Refer & Earn</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(34, insets.bottom + 20) }]}>

        {/* Horizontal Navigation Pills */}
        <View style={styles.pillsRow}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.pillBtn, isActive && styles.pillBtnActive]}
                activeOpacity={0.7}
                onPress={() => setActiveTab(tab)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ========================================================================= */}
        {/* TAB 1: INVITE A FRIEND */}
        {/* ========================================================================= */}
        {activeTab === 'Invite a friend' && (
          <View style={styles.tabContent}>
            {/* Card 1: Your invite link */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Your invite link</Text>
                <View style={styles.badgeAccent}>
                  <Text style={styles.badgeAccentText}>15% of fees</Text>
                </View>
              </View>

              <View style={styles.inputCopyRow}>
                <View style={styles.inputBox}>
                  <Text style={styles.inputMonoText} numberOfLines={1}>
                    {inviteLink}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.copyBtn}
                  activeOpacity={0.8}
                  onPress={handleCopy}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {copied ? (
                    <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                  ) : (
                    <Copy size={13} color="#FFFFFF" strokeWidth={2} />
                  )}
                  <Text style={styles.copyBtnText}>{copied ? 'Copied' : 'Copy link'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.shareGrid}>
                <View style={styles.shareRow}>
                  <TouchableOpacity
                    style={styles.shareBtn}
                    activeOpacity={0.7}
                    onPress={() => handleShare('whatsapp')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.shareBtnText}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareBtn}
                    activeOpacity={0.7}
                    onPress={() => handleShare('telegram')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.shareBtnText}>Telegram</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.shareRow}>
                  <TouchableOpacity
                    style={styles.shareBtn}
                    activeOpacity={0.7}
                    onPress={() => handleShare('x')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.shareBtnText}>X</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareBtn}
                    activeOpacity={0.7}
                    onPress={() => handleShare()}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.shareBtnText}>More ↗</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.inviteNoticeText}>
                Your friends get <Text style={styles.inviteNoticeBold}>10% off fees for 6 months</Text>.
              </Text>
            </View>

            {/* Card 2: What could you earn? (Calculator) */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>What could you earn?</Text>
                <View style={styles.badgeAccent}>
                  <Text style={styles.badgeAccentText}>CALCULATOR</Text>
                </View>
              </View>

              {/* Slider 1: Friends who trade */}
              <View style={styles.sliderSection}>
                <View style={styles.sliderHeaderRow}>
                  <Text style={styles.sliderLabel}>Friends who trade</Text>
                  <Text style={styles.sliderValueText}>{friendsCount}</Text>
                </View>

                <SmoothSliderBar
                  percent={((friendsCount - 1) / 49) * 100}
                  onPercentChange={(pct) => {
                    const count = Math.round(1 + (pct / 100) * 49);
                    setFriendsCount(Math.max(1, Math.min(50, count)));
                  }}
                  isDark={isDark}
                />

                <View style={styles.ticksRow}>
                  <TouchableOpacity onPress={() => setFriendsCount(1)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>1</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFriendsCount(25)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>25</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFriendsCount(50)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>50</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Slider 2: Avg. monthly volume each */}
              <View style={styles.sliderSection}>
                <View style={styles.sliderHeaderRow}>
                  <Text style={styles.sliderLabel}>Avg. monthly volume each</Text>
                  <Text style={styles.sliderValueText}>{INR(calcVolume)}</Text>
                </View>

                <SmoothSliderBar
                  percent={((volIndex - 1) / 99) * 100}
                  onPercentChange={(pct) => {
                    const idx = Math.round(1 + (pct / 100) * 99);
                    setVolIndex(Math.max(1, Math.min(100, idx)));
                  }}
                  isDark={isDark}
                />

                <View style={styles.ticksRow}>
                  <TouchableOpacity onPress={() => setVolIndex(1)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>₹1L</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setVolIndex(50)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>₹31L</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setVolIndex(100)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.tickText}>₹10Cr</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Earnings Result */}
              <View style={styles.earningsResultRow}>
                <Text style={styles.earningsLabel}>You earn / month</Text>
                <Text style={styles.earningsValue}>{INR(monthlyEarnings)}</Text>
              </View>
              <Text style={styles.earningsYearSub}>
                {INR(monthlyEarnings * 12)} in year one · then 10% for life
              </Text>
            </View>

            {/* Milestones Grid (2 columns: 2 + 2 + 1 centered) */}
            <View style={styles.milestonesGrid}>
              <View style={styles.milestonesRow}>
                <View
                  style={[
                    styles.milestoneCard,
                    MILESTONES[0].active && styles.milestoneCardActive,
                  ]}>
                  <Text style={styles.milestoneNum}>{MILESTONES[0].n}</Text>
                  <Text style={styles.milestoneReward}>{MILESTONES[0].r}</Text>
                </View>
                <View
                  style={[
                    styles.milestoneCard,
                    MILESTONES[1].active && styles.milestoneCardActive,
                  ]}>
                  <Text style={styles.milestoneNum}>{MILESTONES[1].n}</Text>
                  <Text style={styles.milestoneReward}>{MILESTONES[1].r}</Text>
                </View>
              </View>

              <View style={styles.milestonesRow}>
                <View
                  style={[
                    styles.milestoneCard,
                    MILESTONES[2].active && styles.milestoneCardActive,
                  ]}>
                  <Text style={styles.milestoneNum}>{MILESTONES[2].n}</Text>
                  <Text style={styles.milestoneReward}>{MILESTONES[2].r}</Text>
                </View>
                <View
                  style={[
                    styles.milestoneCard,
                    MILESTONES[3].active && styles.milestoneCardActive,
                  ]}>
                  <Text style={styles.milestoneNum}>{MILESTONES[3].n}</Text>
                  <Text style={styles.milestoneReward}>{MILESTONES[3].r}</Text>
                </View>
              </View>

              <View style={styles.milestonesRowCenter}>
                <View
                  style={[
                    styles.milestoneCard,
                    styles.milestoneCardSingle,
                    MILESTONES[4].active && styles.milestoneCardActive,
                  ]}>
                  <Text style={styles.milestoneNum}>{MILESTONES[4].n}</Text>
                  <Text style={styles.milestoneReward}>{MILESTONES[4].r}</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: REFERRAL HISTORY */}
        {/* ========================================================================= */}
        {activeTab === 'Referral history' && (
          <View style={styles.tabContent}>
            {/* Top 4 Stats Grid */}
            <View style={styles.statsGrid}>
              {RF_SUM.map((s) => (
                <View key={s.label} style={styles.statCard}>
                  <Text style={styles.statLabel}>{s.label}</Text>
                  <Text style={[styles.statValue, s.isPos && styles.statValuePos]}>
                    {s.val}
                  </Text>
                </View>
              ))}
            </View>

            {/* Friends Card */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Your friends</Text>
                <Text style={styles.cardHeaderSub}>You earn 15% of their fees</Text>
              </View>

              <View style={styles.listContainer}>
                {RF_FRIENDS.map((f, idx) => (
                  <View
                    key={f.u}
                    style={[
                      styles.friendRow,
                      idx > 0 && styles.rowBorderTop,
                    ]}>
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText}>{f.init}</Text>
                    </View>

                    <View style={styles.friendInfoCol}>
                      <Text style={styles.friendUserText} numberOfLines={1}>
                        {f.u}
                      </Text>
                      <Text style={styles.friendDateText}>{f.d}</Text>
                    </View>

                    <View
                      style={[
                        styles.statusChip,
                        f.tone === 'pos' && styles.statusChipPos,
                        f.tone === 'warn' && styles.statusChipWarn,
                        f.tone === 'mut' && styles.statusChipMut,
                      ]}>
                      <Text
                        style={[
                          styles.statusChipText,
                          f.tone === 'pos' && styles.statusChipTextPos,
                          f.tone === 'warn' && styles.statusChipTextWarn,
                          f.tone === 'mut' && styles.statusChipTextMut,
                        ]}>
                        {f.st}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.friendEarnText,
                        f.e !== '₹0' && styles.friendEarnTextPos,
                      ]}>
                      {f.e}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Payouts Card */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Payouts</Text>
                <Text style={styles.cardHeaderSub}>Every Monday · to Rewards wallet</Text>
              </View>

              <View style={styles.listContainer}>
                {RF_PAYOUTS.map((p, idx) => (
                  <View
                    key={p.d}
                    style={[
                      styles.payoutRow,
                      idx > 0 && styles.rowBorderTop,
                    ]}>
                    <View style={styles.payoutInfoCol}>
                      <Text style={styles.payoutTitleText}>{p.t}</Text>
                      <Text style={styles.payoutDateText}>{p.d} · credited</Text>
                    </View>
                    <Text style={styles.payoutAmountText}>+{p.a}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: LEADERBOARD */}
        {/* ========================================================================= */}
        {activeTab === 'Leaderboard' && (
          <View style={styles.tabContent}>
            {/* Period Segmented Control */}
            <View style={styles.periodSegmentRow}>
              {(['This month', 'All time'] as const).map((p) => {
                const isSelected = lbPeriod === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.periodBtn, isSelected && styles.periodBtnActive]}
                    activeOpacity={0.7}
                    onPress={() => setLbPeriod(p)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.periodText, isSelected && styles.periodTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Your Rank Card */}
            <View style={styles.yourRankCard}>
              <View style={styles.yourRankAvatarBox}>
                <Text style={styles.yourRankAvatarText}>YO</Text>
              </View>
              <View style={styles.yourRankInfoCol}>
                <Text style={styles.yourRankTitle}>
                  Your rank {lbPeriod === 'This month' ? '#128' : '#412'}
                </Text>
                <Text style={styles.yourRankSub}>
                  8 friends · ranked by friends who trade
                </Text>
              </View>
              <Text style={styles.yourRankEarnText}>₹3,940</Text>
            </View>

            {/* Leaderboard Table Card */}
            <View style={styles.card}>
              <View style={styles.listContainer}>
                {(lbPeriod === 'This month' ? LB_THIS_MONTH : LB_ALL_TIME).map((item, idx) => {
                  const rank = idx + 1;
                  const rankColor =
                    rank === 1
                      ? '#FFB800'
                      : rank === 2
                      ? (isDark ? '#D1D5DB' : '#71747A')
                      : rank === 3
                      ? '#C8875A'
                      : (colors.text3 || '#71747A');

                  return (
                    <View
                      key={item.u}
                      style={[
                        styles.lbRow,
                        idx > 0 && styles.rowBorderTop,
                      ]}>
                      <Text style={[styles.lbRankText, { color: rankColor }]}>
                        {rank}
                      </Text>

                      <View style={styles.avatarBox}>
                        <Text style={styles.avatarText}>
                          {item.u.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>

                      <View style={styles.lbUserCol}>
                        <Text style={styles.lbUsernameText}>@{item.u}</Text>
                        <Text style={styles.lbFriendsCountText}>{item.n}</Text>
                      </View>

                      <Text style={styles.lbEarnText}>{item.e}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <Text style={styles.lbDisclaimerText}>
              Ranked by referral earnings. Updated daily. Rankings carry no prizes.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Toast Feedback */}
      {!!toastMsg && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// 100% Smooth Touch PanResponder Slider
function SmoothSliderBar({
  percent,
  onPercentChange,
  isDark,
}: {
  percent: number;
  onPercentChange: (pct: number) => void;
  isDark: boolean;
}) {
  const containerRef = useRef<any>(null);
  const layoutRef = useRef({ pageX: 0, width: 0 });

  const measureLayout = () => {
    containerRef.current?.measure?.((_x: number, _y: number, width: number, _height: number, pageX: number) => {
      if (width > 0) {
        layoutRef.current = { pageX, width };
      }
    });
  };

  const handleTouch = (pageX: number) => {
    const { pageX: trackPageX, width } = layoutRef.current;
    if (width <= 0) return;
    const currentX = pageX - trackPageX;
    const clampedX = Math.max(0, Math.min(width, currentX));
    const pct = (clampedX / width) * 100;
    onPercentChange(pct);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        containerRef.current?.measure?.((_x: number, _y: number, width: number, _height: number, pageX: number) => {
          if (width > 0) {
            layoutRef.current = { pageX, width };
          }
          handleTouch(evt.nativeEvent.pageX);
        });
      },
      onPanResponderMove: (evt) => {
        handleTouch(evt.nativeEvent.pageX);
      },
    }),
  ).current;

  const clampedPercent = Math.max(0, Math.min(100, percent));

  return (
    <View
      ref={containerRef}
      style={sliderStyles.container}
      onLayout={measureLayout}
      {...panResponder.panHandlers}>
      {/* Background Track */}
      <View
        style={[
          sliderStyles.trackBackground,
          {
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.12)'
              : 'rgba(22, 23, 27, 0.08)',
          },
        ]}>
        {/* Filled Track */}
        <View style={[sliderStyles.trackFill, { width: `${clampedPercent}%` }]} />
      </View>

      {/* Thumb */}
      <View
        pointerEvents="none"
        style={[
          sliderStyles.thumb,
          {
            left: `${clampedPercent}%`,
          },
        ]}
      />
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  container: {
    height: 34,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  trackBackground: {
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    width: '100%',
  },
  trackFill: {
    height: '100%',
    backgroundColor: '#1F69FF',
    borderRadius: 2.5,
  },
  thumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#1F69FF',
    marginLeft: -9,
    shadowColor: '#1F69FF',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 3,
  },
});

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      height: 52,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: -6,
      marginRight: 6,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 12,
    },

    // Horizontal Navigation Pills
    pillsRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 14,
    },
    pillBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F5F6F8',
      justifyContent: 'center',
      alignItems: 'center',
    },
    pillBtnActive: {
      borderColor: isDark ? '#FFFFFF' : '#16171B',
      backgroundColor: isDark ? '#F2F3F5' : '#16171B',
    },
    pillText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    pillTextActive: {
      color: isDark ? '#16171B' : '#FFFFFF',
      fontWeight: '600',
    },

    tabContent: {
      gap: 12,
    },

    // Card Styles
    card: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    cardHeaderSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },

    // Badge
    badgeAccent: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.16)' : 'rgba(31, 105, 255, 0.08)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(31, 105, 255, 0.25)' : 'rgba(31, 105, 255, 0.2)',
    },
    badgeAccentText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#1F69FF',
    },

    // Invite Link & Copy
    inputCopyRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 10,
    },
    inputBox: {
      flex: 1,
      height: 38,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.1)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F5F6F8',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    inputMonoText: {
      fontFamily: 'monospace',
      fontSize: 13,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    copyBtn: {
      height: 38,
      paddingHorizontal: 14,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      justifyContent: 'center',
    },
    copyBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '600',
    },

    // Share Grid
    shareGrid: {
      gap: 8,
      marginVertical: 4,
    },
    shareRow: {
      flexDirection: 'row',
      gap: 8,
    },
    shareBtn: {
      flex: 1,
      height: 38,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    shareBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    inviteNoticeText: {
      textAlign: 'center',
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    inviteNoticeBold: {
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },

    // Calculator Section
    sliderSection: {
      marginBottom: 12,
    },
    sliderHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 2,
    },
    sliderLabel: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    sliderValueText: {
      fontSize: 13,
      fontWeight: '700',
      fontFamily: 'monospace',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    ticksRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
      marginTop: 2,
    },
    tickText: {
      fontFamily: 'monospace',
      fontSize: 10,
      color: colors.text3 || '#71747A',
    },
    earningsResultRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginTop: 4,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
    },
    earningsLabel: {
      fontSize: 13,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    earningsValue: {
      fontFamily: 'monospace',
      fontSize: 22,
      fontWeight: '700',
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },
    earningsYearSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },

    // Milestones Grid
    milestonesGrid: {
      gap: 10,
      marginTop: 2,
    },
    milestonesRow: {
      flexDirection: 'row',
      gap: 10,
    },
    milestonesRowCenter: {
      flexDirection: 'row',
      justifyContent: 'center',
    },
    milestoneCard: {
      flex: 1,
      height: 60,
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    milestoneCardSingle: {
      flex: 0,
      width: '48.5%',
    },
    milestoneCardActive: {
      borderWidth: 1.5,
      borderColor: '#1F69FF',
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.06)' : 'rgba(31, 105, 255, 0.03)',
    },
    milestoneNum: {
      fontFamily: 'monospace',
      fontSize: 16,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    milestoneReward: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },

    // History Stats Grid
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    statCard: {
      width: '48.5%',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 12,
      gap: 4,
    },
    statLabel: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
    },
    statValue: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    statValuePos: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },

    // List Container
    listContainer: {
      gap: 0,
    },
    rowBorderTop: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
    },

    // Friend Rows
    friendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
    },
    avatarBox: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#EBECEF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    friendInfoCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    friendUserText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    friendDateText: {
      fontSize: 11,
      color: colors.text3 || '#71747A',
    },
    statusChip: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    statusChipPos: {
      backgroundColor: isDark ? 'rgba(0, 192, 135, 0.15)' : 'rgba(0, 192, 135, 0.1)',
    },
    statusChipWarn: {
      backgroundColor: isDark ? 'rgba(255, 184, 0, 0.15)' : 'rgba(255, 184, 0, 0.1)',
    },
    statusChipMut: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    statusChipText: {
      fontSize: 11,
      fontWeight: '600',
    },
    statusChipTextPos: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },
    statusChipTextWarn: {
      color: '#FFB800',
    },
    statusChipTextMut: {
      color: colors.text3 || '#71747A',
    },
    friendEarnText: {
      minWidth: 54,
      textAlign: 'right',
      fontFamily: 'monospace',
      fontSize: 13,
      fontWeight: '600',
      color: colors.text3 || '#71747A',
    },
    friendEarnTextPos: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },

    // Payout Rows
    payoutRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
    },
    payoutInfoCol: {
      gap: 2,
    },
    payoutTitleText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    payoutDateText: {
      fontSize: 11,
      color: colors.text3 || '#71747A',
    },
    payoutAmountText: {
      fontFamily: 'monospace',
      fontSize: 13,
      fontWeight: '700',
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },

    // Leaderboard
    periodSegmentRow: {
      flexDirection: 'row',
      gap: 6,
    },
    periodBtn: {
      height: 28,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F5F6F8',
      justifyContent: 'center',
      alignItems: 'center',
    },
    periodBtnActive: {
      borderColor: isDark ? '#FFFFFF' : '#16171B',
      backgroundColor: isDark ? '#F2F3F5' : '#16171B',
    },
    periodText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    periodTextActive: {
      color: isDark ? '#16171B' : '#FFFFFF',
      fontWeight: '600',
    },

    // Your Rank Card
    yourRankCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 12,
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderWidth: 1.5,
      borderColor: '#1F69FF',
    },
    yourRankAvatarBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: isDark ? 'rgba(31, 105, 255, 0.2)' : 'rgba(31, 105, 255, 0.1)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    yourRankAvatarText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#1F69FF',
    },
    yourRankInfoCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    yourRankTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    yourRankSub: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
    },
    yourRankEarnText: {
      fontFamily: 'monospace',
      fontSize: 14,
      fontWeight: '700',
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },

    // Leaderboard Rows
    lbRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
    },
    lbRankText: {
      width: 22,
      fontFamily: 'monospace',
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
    },
    lbUserCol: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    lbUsernameText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    lbFriendsCountText: {
      fontSize: 11,
      color: colors.text3 || '#71747A',
    },
    lbEarnText: {
      fontFamily: 'monospace',
      fontSize: 13,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    lbDisclaimerText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      textAlign: 'center',
      marginTop: 2,
    },

    // Toast
    toastContainer: {
      position: 'absolute',
      bottom: 24,
      alignSelf: 'center',
      backgroundColor: '#16171B',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 5,
    },
    toastText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '600',
    },
  });

