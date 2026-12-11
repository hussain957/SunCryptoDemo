import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Image,
  PanResponder,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { ArrowLeft } from 'lucide-react-native';

const BREAK_OPTIONS = ['24 hours', '7 days', '30 days'];

export default function TradingLimits({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  // State
  const [lossLimit, setLossLimit] = useState(5000); // 1,000 to 1,00,000
  const [maxLeverage, setMaxLeverage] = useState(25); // 1 to 100
  const [realityCheck, setRealityCheck] = useState(true);
  const [selectedBreak, setSelectedBreak] = useState<string | null>('30 days');

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  // Smooth Non-linear Mapping for Daily Loss Limit:
  // 0% -> 1,000
  // 50% -> 50,000
  // 100% -> 1,00,000
  const getLossLimitPercent = (val: number) => {
    if (val <= 50000) {
      return Math.max(0, Math.min(50, ((val - 1000) / 49000) * 50));
    }
    return Math.max(50, Math.min(100, 50 + ((val - 50000) / 50000) * 50));
  };

  const getLossValFromPercent = (pct: number) => {
    const clampedPct = Math.max(0, Math.min(100, pct));
    if (clampedPct <= 50) {
      const v = 1000 + (clampedPct / 50) * 49000;
      return Math.round(v / 500) * 500;
    }
    const v = 50000 + ((clampedPct - 50) / 50) * 50000;
    return Math.round(v / 1000) * 1000;
  };

  // Linear Mapping for Max Leverage: 1 to 100
  const getLevPercent = (lev: number) => Math.max(0, Math.min(100, ((lev - 1) / 99) * 100));
  const getLevFromPercent = (pct: number) => {
    const clampedPct = Math.max(0, Math.min(100, pct));
    const v = 1 + (clampedPct / 100) * 99;
    return Math.max(1, Math.min(100, Math.round(v)));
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
        <Text style={styles.headerTitle}>Trading limits</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>

        {/* Subtitle Notice */}
        <Text style={styles.subNotice}>
          Set limits while you're calm. Lowering a limit is instant; raising one takes 24 hours.
        </Text>

        {/* Card 1: Daily loss limit */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Daily loss limit</Text>
            <Text style={styles.cardValueText}>₹{lossLimit.toLocaleString('en-IN')}</Text>
          </View>

          {/* Smooth Slider */}
          <SmoothSliderBar
            percent={getLossLimitPercent(lossLimit)}
            onPercentChange={(pct) => setLossLimit(getLossValFromPercent(pct))}
            isDark={isDark}
          />

          {/* Ticks */}
          <View style={styles.ticksRow}>
            <TouchableOpacity onPress={() => setLossLimit(1000)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>₹1,000</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLossLimit(50000)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>₹50,000</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLossLimit(100000)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>₹1,00,000</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.cardFooterText}>
            Used today ₹0 · new orders blocked once reached
          </Text>
        </View>

        {/* Card 2: Max leverage */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Max leverage</Text>
            <Text style={styles.cardValueText}>{maxLeverage}×</Text>
          </View>

          {/* Smooth Slider */}
          <SmoothSliderBar
            percent={getLevPercent(maxLeverage)}
            onPercentChange={(pct) => setMaxLeverage(getLevFromPercent(pct))}
            isDark={isDark}
          />

          {/* Ticks */}
          <View style={styles.ticksRow}>
            <TouchableOpacity onPress={() => setMaxLeverage(1)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>1×</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMaxLeverage(25)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>25×</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMaxLeverage(50)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>50×</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMaxLeverage(75)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>75×</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMaxLeverage(100)} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.tickText}>100×</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.cardFooterText}>
            Caps the leverage slider for all contracts
          </Text>
        </View>

        {/* Card 3: Reality check */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Reality check</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setRealityCheck(!realityCheck)}>
              <Image
                source={
                  realityCheck
                    ? require('../assets/images/toggle_icon_fill.png')
                    : require('../assets/images/toggle_icon.png')
                }
                style={styles.toggleImg}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>
          <Text style={[styles.cardFooterText, { marginTop: 6 }]}>
            Every 60 min: time spent and today's PnL
          </Text>
        </View>

        {/* Card 4: Take a break */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Take a break</Text>
          <Text style={styles.breakSubtitle}>
            Pause trading — you can still close positions and withdraw.
          </Text>

          <View style={styles.breakChipsRow}>
            {BREAK_OPTIONS.map((option) => {
              const isSelected = selectedBreak === option;
              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.breakChip, isSelected && styles.breakChipSelected]}
                  activeOpacity={0.8}
                  onPress={() => setSelectedBreak(isSelected ? null : option)}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text style={[styles.breakChipText, isSelected && styles.breakChipTextSelected]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// 100% Smooth, Butter-Smooth PanResponder Slider using Global pageX Coordinates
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
    height: 38,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
  },
  trackBackground: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    width: '100%',
  },
  trackFill: {
    height: '100%',
    backgroundColor: '#3E63DD',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3E63DD',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginLeft: -10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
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
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 14,
    },
    subNotice: {
      color: colors.text3 || (isDark ? '#8E929B' : '#71747A'),
      fontSize: 13,
      lineHeight: 18,
      marginBottom: 16,
      paddingHorizontal: 2,
    },

    // Cards
    card: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    cardTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '600',
    },
    cardValueText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    ticksRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6,
      marginBottom: 12,
      paddingHorizontal: 2,
    },
    tickText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '500',
    },
    cardFooterText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      lineHeight: 16,
    },

    // Toggle
    toggleImg: {
      width: 36,
      height: 23,
    },

    // Break
    breakSubtitle: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 4,
      marginBottom: 14,
      lineHeight: 16,
    },
    breakChipsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    breakChip: {
      backgroundColor: isDark ? (colors.bg2 || '#1F2026') : '#FFFFFF',
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.12)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    breakChipSelected: {
      backgroundColor: isDark ? '#5273E6' : '#16171B',
      borderColor: isDark ? '#5273E6' : '#16171B',
    },
    breakChipText: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 13,
      fontWeight: '600',
    },
    breakChipTextSelected: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
  });
