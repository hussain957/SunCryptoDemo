import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ImageBackground,
  StatusBar,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Circle,
  Path,
} from 'react-native-svg';
import { ArrowRight, ShieldCheck, FileCheck, BadgeCheck } from 'lucide-react-native';
import MoonLogo from '../components/MoonLogo';
import { colors, radius } from '../theme/colors';

const BG_SPLASH = require('../assets/images/bg_splash.png');
const ICON_ARROW = require('../assets/images/icon_arrow_right.png');

// 1. Candlestick Chart Icon (Futures) - Exact match to Figma / Moon Exchange
const FuturesCandleIcon = () => (
  <Svg width="25" height="25" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
    <Path
      fillRule="evenodd"
      d="M6 2h2v3h1.5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H8v5H6v-5H4.5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1H6V2zM16 4h2v5h1.5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H18v4h-2v-4h-1.5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1H16V4z"
    />
  </Svg>
);

// 2. Mountain / Trend Area Icon (Options) - Exact match to Figma / Moon Exchange
const OptionsTrendIcon = () => (
  <Svg width="25" height="25" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
    <Path
      fillRule="evenodd"
      d="M3 19.5V15l5.3-6.2a1 1 0 0 1 1.5 0l3.2 3.5 5.3-6.6a1 1 0 0 1 1.7.6v13.2H3zM2 21h20v1.5H2z"
    />
  </Svg>
);

// 3. Dual Users Icon (Copier) - Exact match to Figma / Moon Exchange
const CopierUsersIcon = () => (
  <Svg width="25" height="25" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
    <Path
      fillRule="evenodd"
      d="M9 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20.2C2 16.7 5.1 14 9 14s7 2.7 7 6.2V21H2v-.8zM16.3 11.4a3.4 3.4 0 1 0-.7-6.6 5.5 5.5 0 0 1 0 6.4c.2.1.5.2.7.2zM17.6 14.1c2.5.6 4.4 2.6 4.4 5.3V21h-4v-.8c0-2.5-1-4.6-2.6-6 .7-.1 1.5-.2 2.2-.1z"
    />
  </Svg>
);

// 4. Contests Icon - Exact match to Figma / Moon Exchange
const ContestsIcon = () => (
  <Svg width="25" height="25" viewBox="0 0 24 24" fill={colors.accent || '#3E63DD'}>
    <Path
      fillRule="evenodd"
      d="M6 3.5A.5.5 0 0 1 6.5 3h11a.5.5 0 0 1 .5.5V10a6 6 0 0 1-5 5.9V17h2a1 1 0 0 1 1 1v1H8v-1a1 1 0 0 1 1-1h2v-1.1A6 6 0 0 1 6 10zM4 5h2v5C4.3 10 3 8.6 3 6.8V6a1 1 0 0 1 1-1zM20 5h-2v5c1.7 0 3-1.4 3-3.2V6a1 1 0 0 0-1-1zM7 20h10a1 1 0 0 1 0 2H7a1 1 0 0 1 0-2z"
    />
  </Svg>
);

export default function Welcome({ navigation }: any) {
  const handleCreateAccount = () => {
    navigation.navigate('Register');
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  const handleExplore = () => {
    navigation.replace('MainTabs');
  };

  return (
    <ImageBackground source={BG_SPLASH} style={styles.container} resizeMode="cover">
      <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Top Section: Logo + Headline */}
        <View style={styles.topContainer}>
          <View style={styles.brandRow}>
            <MoonLogo height={30} color="#FFFFFF" accentColor={colors.accent || '#3E63DD'} showExchange={true} />
          </View>

          <View style={styles.headlineSection}>
            <Text style={styles.headWhite}>Made by</Text>
            <Text style={styles.headWhite}>Traders</Text>
            <Text style={styles.headFor}>for</Text>
            <Text style={styles.headBlue}>Traders</Text>
          </View>
        </View>

        <View style={styles.moonSpacer} />

        {/* Bottom Section: Controls & Cards */}
        <View style={styles.bottomSection}>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.createAccountBtn}
              onPress={handleCreateAccount}
              activeOpacity={0.85}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.createAccountText}>Create account</Text>
              <ArrowRight size={20} color="#FFFFFF" strokeWidth={2.2} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.loginBtn}
              onPress={handleLogin}
              activeOpacity={0.75}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.loginText}>Login</Text>
              <ArrowRight size={20} color={colors.text2 || '#A2A6B0'} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          <View style={styles.featureRow}>
            <TouchableOpacity
              style={styles.featureCard}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
              <View style={styles.iconContainer}>
                <FuturesCandleIcon />
              </View>
              <Text style={styles.featureLabel}>Futures</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.featureCard}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('MainTabs', { screen: 'Trade' })}
              hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
              <View style={styles.iconContainer}>
                <OptionsTrendIcon />
              </View>
              <Text style={styles.featureLabel}>Options</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.featureCard}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('CopyTrading')}
              hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
              <View style={styles.iconContainer}>
                <CopierUsersIcon />
              </View>
              <Text style={styles.featureLabel}>Copier</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.featureCard}
              activeOpacity={0.75}
              onPress={() => navigation.navigate('MainTabs', { screen: 'Portfolio' })}
              hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
              <View style={styles.iconContainer}>
                <ContestsIcon />
              </View>
              <Text style={styles.featureLabel}>Contests</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.trustBadgesRow}>
            <View style={styles.trustItem}>
              <View style={styles.trustIconBox}>
                <ShieldCheck size={20} color={colors.accent || '#3E63DD'} strokeWidth={2} />
              </View>
              <Text style={styles.trustLabel}>Secure trading</Text>
            </View>

            <View style={styles.trustItem}>
              <View style={styles.trustIconBox}>
                <FileCheck size={20} color={colors.accent || '#3E63DD'} strokeWidth={2} />
              </View>
              <Text style={styles.trustLabel}>FIU registered</Text>
            </View>

            <View style={styles.trustItem}>
              <View style={styles.trustIconBox}>
                <BadgeCheck size={20} color={colors.accent || '#3E63DD'} strokeWidth={2} />
              </View>
              <Text style={styles.trustLabel}>Proof of reserves</Text>
            </View>
          </View>

          <View style={styles.bottomLinkContainer}>
            <TouchableOpacity onPress={handleExplore} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.exploreText}>Explore without an account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg0,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topContainer: {
    alignItems: 'center',
    paddingTop: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextM: {
    color: colors.text1,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  brandMoonIcon: {
    marginHorizontal: 1.5,
    marginTop: 2,
  },
  brandTextOn: {
    color: colors.text1,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  headlineSection: {
    alignItems: 'center',
    marginTop: 12,
  },
  headWhite: {
    color: colors.text1,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 36,
  },
  headFor: {
    color: colors.text2,
    fontSize: 20,
    fontWeight: '400',
    lineHeight: 28,
    marginTop: 2,
  },
  headBlue: {
    color: colors.accent,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 36,
  },
  moonSpacer: {
    flex: 1,
  },
  bottomSection: {
    paddingBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  createAccountBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    height: 48,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  createAccountText: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '700',
  },
  loginBtn: {
    flex: 1,
    backgroundColor: colors.bg2,
    height: 48,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderDefault,
    gap: 8,
  },
  loginText: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '600',
  },
  featureRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    marginTop: 14,
  },
  featureCard: {
    flex: 1,
    backgroundColor: colors.bg1,
    marginHorizontal: 3.5,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  iconContainer: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  featureLabel: {
    color: colors.text1,
    fontSize: 12,
    fontWeight: '500',
  },
  trustBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    marginTop: 16,
  },
  trustItem: {
    alignItems: 'center',
    flex: 1,
  },
  trustIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.bg1,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  trustLabel: {
    color: colors.text2,
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  bottomLinkContainer: {
    alignItems: 'center',
    paddingBottom: 10,
    paddingTop: 14,
  },
  exploreText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
});
