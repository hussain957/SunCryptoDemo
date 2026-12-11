import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  Flame,
  CheckCircle2,
  Award,
  ShieldCheck,
  Compass,
  Star,
  Crown,
  Users,
  GraduationCap,
  Gem,
  Copy,
  Coffee,
  Trophy,
  Lock,
} from 'lucide-react-native';

const STREAK_DAYS = [
  { day: 'M', active: true },
  { day: 'T', active: true },
  { day: 'W', active: true },
  { day: 'T', active: false },
  { day: 'F', active: false },
  { day: 'S', active: false },
  { day: 'S', active: false },
];

interface QuestItem {
  id: string;
  title: string;
  reward: string;
  current: number;
  total: number;
  actionText: string;
  completed?: boolean;
}

const DAILY_QUESTS: QuestItem[] = [
  {
    id: 'd1',
    title: 'Place a trade with a stop-loss',
    reward: '+₹5',
    current: 0,
    total: 1,
    actionText: 'Trade',
  },
  {
    id: 'd2',
    title: 'Set TP/SL on a position',
    reward: '+₹2',
    current: 1,
    total: 1,
    actionText: 'Claim',
    completed: true,
  },
  {
    id: 'd3',
    title: 'Read 1 market analysis',
    reward: '+₹1',
    current: 0,
    total: 1,
    actionText: 'Read',
  },
  {
    id: 'd4',
    title: 'Check the economic calendar',
    reward: '+₹1',
    current: 1,
    total: 1,
    actionText: 'Claim',
    completed: true,
  },
  {
    id: 'd5',
    title: "Review your positions' risk",
    reward: '+₹3',
    current: 0,
    total: 1,
    actionText: 'Review',
  },
];

const WEEKLY_QUESTS: QuestItem[] = [
  {
    id: 'w1',
    title: 'Join a competition',
    reward: '+₹20',
    current: 0,
    total: 1,
    actionText: 'Join',
  },
  {
    id: 'w2',
    title: 'Copy a strategy',
    reward: '+₹25',
    current: 0,
    total: 1,
    actionText: 'Browse',
  },
  {
    id: 'w3',
    title: 'Refer a friend',
    reward: '+₹50',
    current: 0,
    total: 1,
    actionText: 'Invite',
  },
  {
    id: 'w4',
    title: 'Finish an academy chapter',
    reward: '+₹20',
    current: 0,
    total: 1,
    actionText: 'Watch',
  },
];

const STARTER_QUESTS: QuestItem[] = [
  {
    id: 's1',
    title: 'Complete KYC',
    reward: '+₹100',
    current: 0,
    total: 1,
    actionText: 'Verify',
  },
  {
    id: 's2',
    title: 'Make your first deposit',
    reward: '+₹50',
    current: 1,
    total: 1,
    actionText: 'Claim',
    completed: true,
  },
  {
    id: 's3',
    title: 'Place your first trade',
    reward: '+₹50',
    current: 1,
    total: 1,
    actionText: 'Claim',
    completed: true,
  },
  {
    id: 's4',
    title: 'Turn on 2FA',
    reward: '+₹20',
    current: 0,
    total: 1,
    actionText: 'Enable',
  },
  {
    id: 's5',
    title: 'Finish 2 interactive tutorials',
    reward: '+₹30',
    current: 2,
    total: 2,
    actionText: 'Claim',
    completed: true,
  },
];

interface BadgeItem {
  id: string;
  name: string;
  unlocked: boolean;
  icon: string;
}

const BADGES: BadgeItem[] = [
  { id: 'b1', name: 'First trade', unlocked: true, icon: 'award' },
  { id: 'b2', name: 'Risk manager', unlocked: true, icon: 'shield' },
  { id: 'b3', name: 'Navigator', unlocked: false, icon: 'compass' },
  { id: 'b4', name: '7-day streak', unlocked: false, icon: 'flame' },
  { id: 'b5', name: 'Rookie', unlocked: true, icon: 'star' },
  { id: 'b6', name: 'Top 100', unlocked: false, icon: 'crown' },
  { id: 'b7', name: 'Ambassador', unlocked: false, icon: 'users' },
  { id: 'b8', name: 'Scholar', unlocked: false, icon: 'scholar' },
  { id: 'b9', name: 'Diamond hands', unlocked: true, icon: 'gem' },
  { id: 'b10', name: 'Copycat', unlocked: false, icon: 'copy' },
  { id: 'b11', name: 'Took a break', unlocked: false, icon: 'coffee' },
  { id: 'b12', name: 'Elite', unlocked: false, icon: 'trophy' },
];

export default function Quests({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [claimedList, setClaimedList] = useState<string[]>([]);

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const handleClaim = (id: string) => {
    setClaimedList((prev) => [...prev, id]);
  };

  const renderBadgeIcon = (badge: BadgeItem) => {
    if (!badge.unlocked) {
      return <Lock size={20} color={isDark ? '#555964' : '#9CA3AF'} strokeWidth={1.8} />;
    }
    const color = '#5273E6';
    switch (badge.icon) {
      case 'award':
        return <Award size={18} color={color} strokeWidth={1.8} />;
      case 'shield':
        return <ShieldCheck size={18} color={color} strokeWidth={1.8} />;
      case 'compass':
        return <Compass size={18} color={color} strokeWidth={1.8} />;
      case 'flame':
        return <Flame size={18} color={color} strokeWidth={1.8} />;
      case 'star':
        return <Star size={18} color={color} strokeWidth={1.8} />;
      case 'crown':
        return <Crown size={18} color={color} strokeWidth={1.8} />;
      case 'users':
        return <Users size={18} color={color} strokeWidth={1.8} />;
      case 'scholar':
        return <GraduationCap size={18} color={color} strokeWidth={1.8} />;
      case 'gem':
        return <Gem size={18} color={color} strokeWidth={1.8} />;
      case 'copy':
        return <Copy size={18} color={color} strokeWidth={1.8} />;
      case 'coffee':
        return <Coffee size={18} color={color} strokeWidth={1.8} />;
      case 'trophy':
        return <Trophy size={18} color={color} strokeWidth={1.8} />;
      default:
        return <Star size={18} color={color} strokeWidth={1.8} />;
    }
  };

  const renderQuestCard = (quest: QuestItem) => {
    const isClaimed = claimedList.includes(quest.id);
    const isClaimable = quest.completed && !isClaimed;

    return (
      <View key={quest.id} style={styles.questCard}>
        {/* Top Row: Title + Reward Pill */}
        <View style={styles.questTopRow}>
          <View style={styles.questTitleRow}>
            {quest.completed && (
              <CheckCircle2
                size={16}
                color={isDark ? '#00BD84' : '#00875F'}
                style={{ marginRight: 6 }}
              />
            )}
            <Text style={styles.questTitle}>{quest.title}</Text>
          </View>
          <View style={styles.rewardPill}>
            <Text style={styles.rewardPillText}>{quest.reward}</Text>
          </View>
        </View>

        {/* Progress Slider Track & Fill */}
        <View style={styles.questProgressBarTrack}>
          <View
            style={[
              styles.questProgressBarFill,
              {
                width: `${Math.min(100, Math.max(0, (quest.current / quest.total) * 100))}%`,
              },
            ]}
          />
        </View>

        {/* Bottom Row: Progress + Action Button */}
        <View style={styles.questBottomRow}>
          <Text style={styles.progressText}>
            {quest.current} / {quest.total}
          </Text>

          {isClaimable ? (
            <TouchableOpacity
              style={styles.claimBtn}
              activeOpacity={0.8}
              onPress={() => handleClaim(quest.id)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.claimBtnText}>Claim</Text>
            </TouchableOpacity>
          ) : isClaimed ? (
            <View style={styles.claimedBadge}>
              <Text style={styles.claimedBadgeText}>Claimed</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.actionBtn}
              activeOpacity={0.8}
              onPress={() => {
                if (quest.actionText === 'Verify') {
                  navigation?.navigate?.('Verification');
                }
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.actionBtnText}>{quest.actionText} →</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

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
        <Text style={styles.headerTitle}>Quests & achievements</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>

        {/* Card 1: Level 4 · Trader */}
        <View style={styles.card}>
          <View style={styles.levelHeaderRow}>
            <Text style={styles.levelTitle}>Level 4 · Trader</Text>
            <Text style={styles.xpText}>340 / 500 XP</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <View style={styles.progressBarFill} />
          </View>
          <Text style={styles.levelSubText}>
            Level 5 unlocks a 5% fee discount for 7 days
          </Text>
        </View>

        {/* Card 2: Streak Card */}
        <View style={styles.card}>
          <View style={styles.streakTopRow}>
            <View style={styles.streakLeft}>
              <Flame size={16} color="#FB923C" style={{ marginRight: 6 }} />
              <Text style={styles.streakTitle}>3-day learning streak</Text>
            </View>
            <Text style={styles.streakRebate}>Day 7 = +₹50 rebate</Text>
          </View>

          {/* Days Row */}
          <View style={styles.streakDaysRow}>
            {STREAK_DAYS.map((d, index) => (
              <View
                key={index}
                style={[
                  styles.daySquare,
                  d.active ? styles.daySquareActive : styles.daySquareInactive,
                ]}>
                <Text
                  style={[
                    styles.daySquareText,
                    d.active ? styles.daySquareTextActive : styles.daySquareTextInactive,
                  ]}>
                  {d.day}
                </Text>
              </View>
            ))}
          </View>

          <Text style={styles.streakFooterText}>
            Finish any daily quest to keep your streak — no trade needed
          </Text>
        </View>

        {/* Section 1: Daily quests */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Daily quests</Text>
          <Text style={styles.sectionSubtitle}>Resets in 08:12:33</Text>
        </View>
        {DAILY_QUESTS.map(renderQuestCard)}

        {/* Section 2: Weekly quests */}
        <View style={[styles.sectionHeaderRow, { marginTop: 14 }]}>
          <Text style={styles.sectionTitle}>Weekly quests</Text>
        </View>
        {WEEKLY_QUESTS.map(renderQuestCard)}

        {/* Section 3: Starter quests */}
        <View style={[styles.sectionHeaderRow, { marginTop: 14 }]}>
          <Text style={styles.sectionTitle}>Starter quests</Text>
        </View>
        {STARTER_QUESTS.map(renderQuestCard)}

        {/* Section 4: Badges (Flat on canvas, 1:1 with Figma) */}
        <View style={[styles.sectionHeaderRow, { marginTop: 18 }]}>
          <Text style={styles.sectionTitle}>Badges</Text>
          <Text style={styles.sectionSubtitle}>4 / 12 unlocked</Text>
        </View>
        <View style={styles.badgesGrid}>
          {BADGES.map((b) => (
            <View key={b.id} style={styles.badgeItem}>
              <View style={b.unlocked ? styles.badgeIconBoxUnlocked : styles.badgeIconBoxLocked}>
                {renderBadgeIcon(b)}
              </View>
              <Text
                style={[
                  styles.badgeName,
                  {
                    color: b.unlocked
                      ? (colors.text1 || (isDark ? '#FFFFFF' : '#16171B'))
                      : (isDark ? '#71747A' : '#9CA3AF'),
                  },
                ]}>
                {b.name}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? (colors.bg0 || '#0D0E10') : '#FFFFFF',
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    backBtn: {
      padding: 4,
      marginRight: 12,
    },
    headerTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 18,
      fontWeight: '700',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },

    // Card general (Level & Streak)
    card: {
      backgroundColor: isDark ? '#16171B' : '#F0F1F3',
      borderRadius: 12,
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
      padding: 16,
      marginBottom: 12,
    },

    // Level
    levelHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    levelTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    xpText: {
      color: isDark ? '#A2A6B0' : '#555A65',
      fontSize: 13,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    progressBarTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.10)',
      overflow: 'hidden',
      marginBottom: 8,
    },
    progressBarFill: {
      width: '68%',
      height: '100%',
      backgroundColor: '#5273E6',
      borderRadius: 2,
    },
    levelSubText: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      lineHeight: 16,
    },

    // Streak
    streakTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    streakLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    streakTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
    },
    streakRebate: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      fontWeight: '500',
    },
    streakDaysRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    daySquare: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    daySquareActive: {
      backgroundColor: isDark ? '#F59E0B' : '#B45309',
    },
    daySquareInactive: {
      backgroundColor: isDark ? '#212228' : '#FFFFFF',
    },
    daySquareText: {
      fontSize: 13,
      fontWeight: '700',
    },
    daySquareTextActive: {
      color: '#FFFFFF',
    },
    daySquareTextInactive: {
      color: isDark ? '#71747A' : '#9CA3AF',
    },
    streakFooterText: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      lineHeight: 16,
    },

    // Section Headers
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
      marginBottom: 10,
      paddingHorizontal: 2,
    },
    sectionTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    sectionSubtitle: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },

    // Quest Card (Soft surface, 1:1 with Figma)
    questCard: {
      backgroundColor: isDark ? '#16171B' : '#F0F1F3',
      borderRadius: 12,
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
      padding: 16,
      marginBottom: 10,
    },
    questTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    questTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      paddingRight: 8,
    },
    questTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '600',
      flexShrink: 1,
    },
    rewardPill: {
      backgroundColor: isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)',
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    rewardPillText: {
      color: isDark ? '#00BD84' : '#00875F',
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    questProgressBarTrack: {
      height: 3,
      borderRadius: 1.5,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E4E9',
      overflow: 'hidden',
      marginVertical: 10,
    },
    questProgressBarFill: {
      height: '100%',
      backgroundColor: '#5273E6',
      borderRadius: 1.5,
    },
    questBottomRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    progressText: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      fontWeight: '500',
      fontVariant: ['tabular-nums'],
    },
    claimBtn: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 6,
    },
    claimBtnText: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    claimedBadge: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#E5E7EB',
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    claimedBadgeText: {
      color: isDark ? '#71747A' : '#555A65',
      fontSize: 12,
      fontWeight: '600',
    },
    actionBtn: {
      backgroundColor: colors.btnSecondaryBg || (isDark ? '#26252A' : '#F1F1F2'),
      borderWidth: 0,
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    actionBtnText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 12,
      fontWeight: '600',
    },

    // Badges Grid (Flat on canvas, 1:1 with Figma)
    badgesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 16,
      marginBottom: 20,
      paddingHorizontal: 4,
    },
    badgeItem: {
      width: '48%',
      paddingVertical: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeIconBoxUnlocked: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? 'rgba(62, 99, 221, 0.20)' : '#E8EEFE',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    badgeIconBoxLocked: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    badgeName: {
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
  });
