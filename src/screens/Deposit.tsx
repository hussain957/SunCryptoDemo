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
import Svg, { Defs, LinearGradient, Stop, Rect, Line } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  ShieldCheck,
  Smartphone,
  Landmark,
  CreditCard,
  ArrowRight,
} from 'lucide-react-native';

const CARD_LINES = Array.from({ length: 30 }, (_, i) => ({
  x1: -100 + i * 20,
  y1: 150,
  x2: i * 20,
  y2: 0,
}));

const AMOUNT_PRESETS = ['₹1,000', '₹5,000', '₹10,000', '₹50,000', 'Custom'];

interface DepositMethod {
  id: string;
  name: string;
  sub: string;
  recommended?: boolean;
  icon: 'upi' | 'bank' | 'card';
}

const DEPOSIT_METHODS: DepositMethod[] = [
  {
    id: 'upi',
    name: 'UPI',
    sub: 'Instant · free',
    recommended: true,
    icon: 'upi',
  },
  {
    id: 'bank',
    name: 'Bank transfer',
    sub: 'IMPS / NEFT · free',
    icon: 'bank',
  },
  {
    id: 'card',
    name: 'Debit card',
    sub: 'Verified users only',
    icon: 'card',
  },
];

export default function Deposit({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [selectedAmount, setSelectedAmount] = useState('₹5,000');
  const [selectedMethod, setSelectedMethod] = useState('upi');

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const activeMethodObj = DEPOSIT_METHODS.find(m => m.id === selectedMethod);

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
        <Text style={styles.headerTitle}>Deposit</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>

        {/* Blue Account Card (Flat sleek gradient + lines, 1:1 with Figma) */}
        <View style={styles.mainAccountCard}>
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            pointerEvents="none">
            <Defs>
              <LinearGradient id="depCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#2F54EB" stopOpacity="1" />
                <Stop offset="100%" stopColor="#1D39C4" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#depCardGrad)" />
            {CARD_LINES.map((line, idx) => (
              <Line
                key={idx}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke="rgba(255, 255, 255, 0.09)"
                strokeWidth={1.2}
              />
            ))}
          </Svg>

          <View style={styles.cardContent}>
            <View style={styles.cardTopRow}>
              <View style={styles.cardTopLeft}>
                <Text style={styles.accountName}>Main account</Text>
                <View style={styles.crossBadge}>
                  <Text style={styles.crossBadgeText}>CROSS</Text>
                </View>
              </View>
              <Text style={styles.uidText}>#MX-391790</Text>
            </View>
            <Text style={styles.balanceText}>₹32,16,000.00</Text>
          </View>
        </View>

        {/* Proof of reserves note */}
        <View style={styles.trustNoteRow}>
          <ShieldCheck size={14} color="#10B981" />
          <Text style={styles.trustNoteText}>
            Your funds: proof of reserves 104% · insurance fund ₹42 Cr
          </Text>
        </View>

        {/* AMOUNT Section */}
        <Text style={styles.sectionHeading}>AMOUNT</Text>
        <View style={styles.amountChipsRow}>
          {AMOUNT_PRESETS.map(amt => {
            const isSelected = selectedAmount === amt;
            return (
              <TouchableOpacity
                key={amt}
                style={[styles.amountChip, isSelected && styles.amountChipSelected]}
                activeOpacity={0.8}
                onPress={() => setSelectedAmount(amt)}>
                <Text
                  style={[
                    styles.amountChipText,
                    isSelected && styles.amountChipTextSelected,
                  ]}>
                  {amt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Deposit Methods Section */}
        <Text style={styles.methodsTitle}>Deposit methods</Text>
        <View style={styles.methodsGrid}>
          {DEPOSIT_METHODS.map(method => {
            const isSelected = selectedMethod === method.id;
            return (
              <TouchableOpacity
                key={method.id}
                style={[
                  styles.methodCard,
                  isSelected && styles.methodCardSelected,
                ]}
                activeOpacity={0.8}
                onPress={() => setSelectedMethod(method.id)}>
                {method.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedBadgeText}>RECOMMENDED</Text>
                  </View>
                )}
                <View style={styles.methodIconBox}>
                  {method.icon === 'upi' && (
                    <Smartphone size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                  {method.icon === 'bank' && (
                    <Landmark size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                  {method.icon === 'card' && (
                    <CreditCard size={22} color={isDark ? '#FFFFFF' : '#16171B'} />
                  )}
                </View>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodSub}>{method.sub}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Deposit CTA Button */}
        <TouchableOpacity
          style={styles.depositCtaBtn}
          activeOpacity={0.85}
          onPress={() => { }}>
          <Text style={styles.depositCtaText}>
            Deposit {selectedAmount === 'Custom' ? '₹5,000' : selectedAmount} via {activeMethodObj?.name || 'UPI'}
          </Text>
        </TouchableOpacity>

        {/* Footer Note Box */}
        <View style={styles.footerNoteBox}>
          <Text style={styles.footerNoteText}>
            Some methods are only for verified users.{' '}
            <Text
              style={styles.verifyLinkText}
              onPress={() => navigation.navigate('Profile')}>
              Verify your account →
            </Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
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
      fontSize: 20,
      fontWeight: '700',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 8,
    },

    // Blue Main Account Card (Flat sleek gradient + lines, 1:1 with Figma)
    mainAccountCard: {
      backgroundColor: '#1E40AF',
      borderRadius: 14,
      position: 'relative',
      overflow: 'hidden',
    },
    cardContent: {
      padding: 16,
      minHeight: 96,
      justifyContent: 'space-between',
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    cardTopLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    accountName: {
      color: 'rgba(255, 255, 255, 0.95)',
      fontSize: 13,
      fontWeight: '600',
    },
    crossBadge: {
      backgroundColor: 'rgba(255, 255, 255, 0.20)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    crossBadgeText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    uidText: {
      color: 'rgba(255, 255, 255, 0.80)',
      fontSize: 11.5,
      fontWeight: '500',
      fontVariant: ['tabular-nums'],
    },
    balanceText: {
      color: '#FFFFFF',
      fontSize: 26,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      marginTop: 10,
    },

    // Trust Note
    trustNoteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 10,
      gap: 6,
    },
    trustNoteText: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      fontSize: 12,
      fontWeight: '500',
    },

    // Amount Chips
    sectionHeading: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.5,
      marginTop: 20,
      marginBottom: 10,
      textTransform: 'uppercase',
    },
    amountChipsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    amountChip: {
      flex: 1,
      height: 30,
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(22, 23, 27, 0.12)',
    },
    amountChipSelected: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    amountChipText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '500',
      fontVariant: ['tabular-nums'],
    },
    amountChipTextSelected: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },

    // Methods
    methodsTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
      marginTop: 22,
      marginBottom: 12,
    },
    methodsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    methodCard: {
      width: '48.2%',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
      borderRadius: 14,
      paddingVertical: 18,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(22, 23, 27, 0.10)',
      minHeight: 110,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    methodCardSelected: {
      borderColor: '#0040E9',
      borderWidth: 1.5,
      backgroundColor: isDark ? 'rgba(0, 64, 233, 0.08)' : '#FFFFFF',
    },
    recommendedBadge: {
      position: 'absolute',
      top: -9,
      alignSelf: 'center',
      backgroundColor: '#0040E9',
      borderRadius: 4,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      zIndex: 10,
    },
    recommendedBadgeText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    methodIconBox: {
      marginBottom: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    methodName: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    methodSub: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      marginTop: 2,
      textAlign: 'center',
    },

    // CTA
    depositCtaBtn: {
      backgroundColor: colors.accent || '#3E63DD',
      borderRadius: 10,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 24,
    },
    depositCtaText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },

    // Footer
    footerNoteBox: {
      marginTop: 16,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#FFFFFF',
    },
    footerNoteText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      lineHeight: 18,
    },
    verifyLinkText: {
      color: '#0040E9',
      fontSize: 12,
      fontWeight: '600',
    },
  });
