import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, LinearGradient, Stop, Rect, Line } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ApiResponseHandler from '../components/ApiResponseHandler';
import {
  AUTH_STORAGE_KEYS,
  getDevicePayload,
  getProfileUser,
  logoutUser,
  parseGatewayError,
  UserProfileData,
} from '../services/authApiService';
import {
  ArrowLeft,
  ChevronRight,
  Shield,
  FileText,
  Target,
  BadgeCheck,
  LayoutDashboard,
  Wallet,
  Zap,
  Users,
  TrendingUp,
  Bot,
  User,
  SlidersHorizontal,
  Terminal,
  Landmark,
  Scale,
  HeartHandshake,
  Settings,
  LifeBuoy,
  LogOut,
  Receipt,
  Moon,
  Sun,
} from 'lucide-react-native';

const VIP_LINES = Array.from({ length: 30 }, (_, i) => ({
  x1: -100 + i * 20,
  y1: 150,
  x2: i * 20,
  y2: 0,
}));

export default function Profile({ navigation }: any) {
  const { isDark, colors, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, token, profileData, updateProfileFromApi, logout } = useAuth();

  const [accountMode, setAccountMode] = useState<'REAL' | 'DEMO'>('REAL');
  const [layoutMode, setLayoutMode] = useState<'Simple' | 'Pro'>('Pro');
  const [profile, setProfile] = useState<UserProfileData | null>(profileData);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [loggingOutMode, setLoggingOutMode] = useState<'single' | 'all' | null>(null);
  const isFetchingProfileRef = useRef(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string, variant: ToastVariant = 'error') => {
    setToastMsg(msg);
    setToastVariant(variant);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 3500);
  }, []);

  const fetchUserProfile = useCallback(async () => {
    if (isFetchingProfileRef.current) return;
    isFetchingProfileRef.current = true;

    try {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));

      if (!activeToken) {
        return;
      }

      const res = await getProfileUser(activeToken);

      if (res?.data) {
        setProfile(res.data);
        await updateProfileFromApi(res.data);
      }
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        const expiredMsg = parsed.message || 'Session expired, please login again';
        await logout();
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Welcome' },
            {
              name: 'Login',
              params: {
                initialMessage: expiredMsg,
                initialMessageVariant: 'error',
              },
            },
          ],
        });
        return;
      }

      if (parsed.httpStatus === 403) {
        showToast(
          parsed.message || 'Your account has been suspended. Please contact support.',
          'error',
        );
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        showToast(parsed.message, 'error');
      }
    } finally {
      isFetchingProfileRef.current = false;
    }
  }, [token, updateProfileFromApi, logout, navigation, showToast]);

  useEffect(() => {
    fetchUserProfile();
    const unsub = navigation?.addListener?.('focus', () => {
      fetchUserProfile();
    });
    return () => {
      if (typeof unsub === 'function') unsub();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [fetchUserProfile, navigation]);

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const iconColor = colors.text1 || (isDark ? '#F0F2F5' : '#16171B');
  const iconSize = 20;

  const handleSignOut = () => {
    setShowSignOutModal(true);
  };

  const performLogout = async (allDevices: boolean) => {
    if (loggingOutMode) return;

    try {
      setLoggingOutMode(allDevices ? 'all' : 'single');
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));

      let exitMessage = 'Signed out';
      let exitVariant: ToastVariant = 'success';

      if (activeToken) {
        const devicePayload = getDevicePayload();
        const res = await logoutUser(
          {
            all_devices: allDevices,
            device_type: devicePayload.device_type,
            device_info: devicePayload.device_info,
          },
          activeToken,
        );
        exitMessage =
          res?.message ||
          (allDevices ? 'Logged out from all devices' : 'Logged out successfully');
      }

      await logout();
      setShowSignOutModal(false);
      navigation.reset({
        index: 1,
        routes: [
          { name: 'Welcome' },
          {
            name: 'Login',
            params: {
              initialMessage: exitMessage,
              initialMessageVariant: exitVariant,
            },
          },
        ],
      });
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        const expiredMsg = parsed.message || 'Session expired, please login again';
        await logout();
        setShowSignOutModal(false);
        navigation.reset({
          index: 1,
          routes: [
            { name: 'Welcome' },
            {
              name: 'Login',
              params: {
                initialMessage: expiredMsg,
                initialMessageVariant: 'error',
              },
            },
          ],
        });
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => showToast(msg, 'error'),
        });
      } else {
        showToast(parsed.message, 'error');
      }
    } finally {
      setLoggingOutMode(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />
      <AuthToast message={toastMsg} variant={toastVariant} />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || '#FFFFFF'} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={styles.headerThemeBtn}
          onPress={toggleTheme}
          activeOpacity={0.7}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
          {isDark ? (
            <Sun size={20} color="#F5A524" strokeWidth={2} />
          ) : (
            <Moon size={20} color="#3E63DD" strokeWidth={2} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 32 + insets.bottom }]}>
        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{user.initials || 'TR'}</Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName}>
              {profile?.name || (user.name && user.name !== 'Trader' ? user.name : 'My profile')}
            </Text>
            <Text style={styles.userSub}>
              {profile?.email || user.email || 'trader@email.com'} · UID{' '}
              {profile?.user_id || user.uid || '391790'}
            </Text>
            {!!profile?.mobile && (
              <Text style={styles.userSub}>{profile.mobile}</Text>
            )}
          </View>
        </View>

        {/* Level / 30D Volume VIP Banner */}
        <View style={styles.vipBanner}>
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            pointerEvents="none">
            <Defs>
              <LinearGradient id="vipCardGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#3E63DD" stopOpacity="1" />
                <Stop offset="1" stopColor="#14258A" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={12} fill="url(#vipCardGrad)" />
            {VIP_LINES.map((line, idx) => (
              <Line
                key={idx}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth={1.2}
              />
            ))}
          </Svg>

          <View style={styles.vipContent}>
            <View style={styles.vipTopRow}>
              <Text style={styles.vipLabel}>LEVEL · 30D TRADING VOLUME</Text>
              <View style={styles.bronzeBadge}>
                <Text style={styles.bronzeBadgeText}>BRONZE</Text>
              </View>
            </View>
            <View style={styles.progressBarTrack}>
              <View style={styles.progressBarFill} />
            </View>
            <Text style={styles.vipTargetText}>$0 / $1,000,000 to Silver</Text>
          </View>
        </View>

        {/* PREFERENCES */}
        <Text style={styles.sectionHeading}>PREFERENCES</Text>
        <View style={styles.groupCard}>
          {/* Account */}
          <View style={styles.rowItemNoBorder}>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Account</Text>
              <Text style={styles.itemSub}>Practise with ₹10L virtual money</Text>
            </View>
            <View style={styles.segmentContainer}>
              <TouchableOpacity
                style={[styles.segmentBtn, accountMode === 'REAL' && styles.segmentBtnActive]}
                onPress={() => setAccountMode('REAL')}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text
                  style={[
                    styles.segmentBtnText,
                    accountMode === 'REAL' && styles.segmentBtnTextActive,
                  ]}>
                  REAL
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, accountMode === 'DEMO' && styles.segmentBtnActive]}
                onPress={() => setAccountMode('DEMO')}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text
                  style={[
                    styles.segmentBtnText,
                    accountMode === 'DEMO' && styles.segmentBtnTextActive,
                  ]}>
                  DEMO
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.innerDivider} />

          {/* Layout */}
          <View style={styles.rowItemNoBorder}>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Layout</Text>
              <Text style={styles.itemSub}>Simple hides pro tools</Text>
            </View>
            <View style={styles.segmentContainer}>
              <TouchableOpacity
                style={[styles.segmentBtn, layoutMode === 'Simple' && styles.segmentBtnActive]}
                onPress={() => setLayoutMode('Simple')}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text
                  style={[
                    styles.segmentBtnText,
                    layoutMode === 'Simple' && styles.segmentBtnTextActive,
                  ]}>
                  Simple
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, layoutMode === 'Pro' && styles.segmentBtnActive]}
                onPress={() => setLayoutMode('Pro')}
                hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                <Text
                  style={[
                    styles.segmentBtnText,
                    layoutMode === 'Pro' && styles.segmentBtnTextActive,
                  ]}>
                  Pro
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ACCOUNT & SAFETY */}
        <Text style={styles.sectionHeading}>ACCOUNT & SAFETY</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('TradingLimits')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Shield size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Trading limits</Text>
              <Text style={styles.itemSub}>Daily loss limit ₹5,000 · cool-off · reality check</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Tax & TDS' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <FileText size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Tax report</Text>
              <Text style={styles.itemSub}>TDS deducted ₹13,887 this FY</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Quests')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Target size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Quests & achievements</Text>
              <Text style={styles.itemSub}>Level 4 · 340 / 500 XP · 3-day streak</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Verification')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <BadgeCheck size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Verification (KYC)</Text>
            </View>
            <View style={styles.unverifiedBadge}>
              <Text style={styles.unverifiedBadgeText}>
                {profile?.kyc_status === 'approved'
                  ? 'VERIFIED'
                  : profile?.kyc_status === 'pending'
                    ? 'PENDING'
                    : profile?.kyc_status === 'rejected'
                      ? 'REJECTED'
                      : profile?.kyc_status === 'resubmission_required'
                        ? 'RESUBMIT'
                        : 'UNVERIFIED'}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>

        {/* ACCOUNT CENTER */}
        <Text style={styles.sectionHeading}>ACCOUNT CENTER</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Overview' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <LayoutDashboard size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Account overview</Text>
              <Text style={styles.itemSub}>Balance, health and compliance</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Wallet')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Wallet size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Wallet</Text>
              <Text style={styles.itemSub}>Balances across your accounts</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Positions' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Zap size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Positions</Text>
              <Text style={styles.itemSub}>Every open position, with risk</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Sub accounts' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Users size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Sub accounts</Text>
              <Text style={styles.itemSub}>Separate strategies, one KYC</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Wallet')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <TrendingUp size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>PnL analytics</Text>
              <Text style={styles.itemSub}>What makes and loses you money</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Trading bots' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Bot size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Trading bots</Text>
              <Text style={styles.itemSub}>Automated strategies, 24×7</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>
        </View>

        {/* SETTINGS */}
        <Text style={styles.sectionHeading}>SETTINGS</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Profile' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <User size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Profile</Text>
              <Text style={styles.itemSub}>Personal details, verification, nominee</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Preferences' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <SlidersHorizontal size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Preferences</Text>
              <Text style={styles.itemSub}>Display, trading and notifications</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Security' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Shield size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Security</Text>
              <Text style={styles.itemSub}>2FA, anti-phishing, withdrawal whitelist</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('ApiKeyScreen')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Terminal size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>API keys</Text>
              <Text style={styles.itemSub}>Programmatic access for your tools</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Transaction logs' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <FileText size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Transaction logs</Text>
              <Text style={styles.itemSub}>Deposits, withdrawals, fees, funding, TDS</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>
        </View>

        {/* INDIA COMPLIANCE */}
        <Text style={styles.sectionHeading}>INDIA COMPLIANCE</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Tax & TDS' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Receipt size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Tax & TDS</Text>
              <Text style={styles.itemSub}>Everything you need to file ITR</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'FIU compliance' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Landmark size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>FIU compliance</Text>
              <Text style={styles.itemSub}>How we keep your account compliant</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Proof of reserves' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Scale size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Proof of reserves</Text>
              <Text style={styles.itemSub}>Backed 1:1 or more</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('AccountCenter', { initialTab: 'Responsible trading' })}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <HeartHandshake size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Responsible trading</Text>
              <Text style={styles.itemSub}>Limits and breaks that keep you in control</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>
        </View>

        {/* MORE */}
        <Text style={styles.sectionHeading}>MORE</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('ReferralProgram')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Users size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Referral program</Text>
              <Text style={styles.itemSub}>Invite & earn rewards</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('SettingsScreen')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <Settings size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Settings</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>

          <View style={styles.innerDivider} />

          <TouchableOpacity
            style={styles.navRow}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('SupportScreen')}
            hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
            <View style={styles.iconBox}>
              <LifeBuoy size={iconSize} color={iconColor} strokeWidth={1.8} />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.itemTitle}>Support</Text>
            </View>
            <ChevronRight size={18} color={colors.text3 || '#71747A'} />
          </TouchableOpacity>
        </View>

        {/* THEME & APPEARANCE (Chand & Suraj / Moon & Sun) */}
        <Text style={styles.sectionHeading}>THEME & APPEARANCE</Text>
        <View style={styles.themeCard}>
          <View style={styles.themeCardLeft}>
            <View
              style={[
                styles.themeCardIconBox,
                {
                  backgroundColor: isDark
                    ? 'rgba(62, 99, 221, 0.16)'
                    : 'rgba(245, 165, 36, 0.16)',
                },
              ]}>
              {isDark ? (
                <Moon size={20} color="#3E63DD" strokeWidth={2} />
              ) : (
                <Sun size={20} color="#F5A524" strokeWidth={2} />
              )}
            </View>
            <View style={styles.themeTextCol}>
              <Text style={styles.themeCardTitle}>Appearance</Text>
              <Text style={styles.themeCardSub}>
                {isDark ? 'Dark mode' : 'Light mode'}
              </Text>
            </View>
          </View>

          <View style={styles.themeSwitchTrack}>
            <TouchableOpacity
              style={[styles.themeOptionBtn, !isDark && styles.themeOptionBtnActive]}
              activeOpacity={0.8}
              onPress={() => isDark && toggleTheme()}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Sun
                size={15}
                color={!isDark ? '#F5A524' : (colors.text3 || '#71747A')}
                strokeWidth={2}
              />
              <Text
                style={[
                  styles.themeOptionText,
                  !isDark && styles.themeOptionTextActive,
                ]}>
                Light
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.themeOptionBtn, isDark && styles.themeOptionBtnActive]}
              activeOpacity={0.8}
              onPress={() => !isDark && toggleTheme()}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Moon
                size={15}
                color={isDark ? '#3E63DD' : (colors.text3 || '#71747A')}
                strokeWidth={2}
              />
              <Text
                style={[
                  styles.themeOptionText,
                  isDark && styles.themeOptionTextActive,
                ]}>
                Dark
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign out Card Button */}
        <TouchableOpacity
          style={styles.signOutBtnCard}
          activeOpacity={0.8}
          onPress={handleSignOut}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <View style={styles.signOutIconBox}>
            <LogOut size={18} color="#F43F5E" strokeWidth={2} />
          </View>
          <Text style={styles.signOutBtnText}>Sign out</Text>
        </TouchableOpacity>

        {/* Opinion Link */}
        <TouchableOpacity style={styles.opinionLink} activeOpacity={0.7} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Text style={styles.opinionLinkText}>Suggest a feature or share your opinion</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={showSignOutModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loggingOutMode) setShowSignOutModal(false);
        }}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <LogOut size={22} color="#F43F5E" strokeWidth={2.2} />
            </View>
            <Text style={styles.modalTitle}>Sign out</Text>
            <Text style={styles.modalDesc}>
              Choose whether to log out only from this device or end all active sessions across your devices.
            </Text>

            <TouchableOpacity
              style={styles.logoutSingleBtn}
              activeOpacity={0.85}
              disabled={Boolean(loggingOutMode)}
              onPress={() => performLogout(false)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loggingOutMode === 'single' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.logoutSingleText}>Log out this device</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutAllBtn}
              activeOpacity={0.85}
              disabled={Boolean(loggingOutMode)}
              onPress={() => performLogout(true)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loggingOutMode === 'all' ? (
                <ActivityIndicator size="small" color="#F43F5E" />
              ) : (
                <Text style={styles.logoutAllText}>Log out all devices</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutCancelBtn}
              activeOpacity={0.75}
              disabled={Boolean(loggingOutMode)}
              onPress={() => setShowSignOutModal(false)}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.logoutCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || '#0D0E10',
    },
    header: {
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || 'rgba(255,255,255,0.06)',
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.bg1 || 'rgba(255, 255, 255, 0.05)',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    headerTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 18,
      fontWeight: '700',
    },
    headerThemeBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.bg1 || 'rgba(255, 255, 255, 0.05)',
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    userCard: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
    },
    avatarCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: isDark ? '#D1D3D8' : '#3E63DD',
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(62,99,221,0.3)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 3,
      elevation: 3,
    },
    avatarText: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    userMeta: {
      marginLeft: 12,
    },
    userName: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    userSub: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },

    // VIP Banner
    vipBanner: {
      backgroundColor: '#14258A',
      borderRadius: 12,
      marginTop: 12,
      position: 'relative',
      overflow: 'hidden',
    },
    vipContent: {
      padding: 16,
      gap: 10,
      position: 'relative',
      zIndex: 2,
    },
    vipTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    vipLabel: {
      color: 'rgba(255, 255, 255, 0.95)',
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 0.6,
    },
    bronzeBadge: {
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    bronzeBadgeText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    progressBarTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: 'rgba(255, 255, 255, 0.25)',
      overflow: 'hidden',
      marginVertical: 2,
    },
    progressBarFill: {
      width: '4%',
      height: '100%',
      backgroundColor: '#FFFFFF',
      borderRadius: 2,
    },
    vipTargetText: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 12,
      fontWeight: '500',
    },

    // Sections
    sectionHeading: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.5,
      marginTop: 20,
      marginBottom: 8,
      paddingHorizontal: 2,
    },
    groupCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255,255,255,0.06)',
      overflow: 'hidden',
    },
    rowItemNoBorder: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    iconBox: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    rowTextCol: {
      flex: 1,
    },
    itemTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 14,
      fontWeight: '600',
    },
    itemSub: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    innerDivider: {
      height: 1,
      backgroundColor: colors.borderSubtle || 'rgba(255,255,255,0.05)',
      marginLeft: 54,
    },

    // Segment Toggle Buttons
    segmentContainer: {
      flexDirection: 'row',
      backgroundColor: colors.bg2 || '#1F2026',
      borderRadius: 10,
      padding: 3,
      gap: 2,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'transparent',
    },
    segmentBtn: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 8,
    },
    segmentBtnActive: {
      backgroundColor: isDark ? (colors.bg3 || '#2B2D35') : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.08,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    segmentBtnText: {
      color: colors.text3 || '#71747A',
      fontSize: 11,
      fontWeight: '700',
    },
    segmentBtnTextActive: {
      color: colors.text1 || '#FFFFFF',
    },

    // Badges
    unverifiedBadge: {
      backgroundColor: 'rgba(244, 63, 94, 0.15)',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    unverifiedBadgeText: {
      color: '#F43F5E',
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },

    // THEME & APPEARANCE CARD
    themeCard: {
      backgroundColor: colors.bg1 || '#16171B',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.06)',
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    themeCardLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    themeCardIconBox: {
      width: 38,
      height: 38,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    themeTextCol: {
      flex: 1,
    },
    themeCardTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    themeCardSub: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 2,
    },
    themeSwitchTrack: {
      flexDirection: 'row',
      backgroundColor: colors.bg2 || '#1F2026',
      borderRadius: 10,
      padding: 3,
      gap: 3,
      borderWidth: 1,
      borderColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.06)',
    },
    themeOptionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },
    themeOptionBtnActive: {
      backgroundColor: isDark ? (colors.bg3 || '#2B2D35') : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.08,
      shadowRadius: 2,
      elevation: isDark ? 0 : 1,
    },
    themeOptionText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      fontWeight: '600',
    },
    themeOptionTextActive: {
      color: colors.text1 || '#FFFFFF',
      fontWeight: '700',
    },

    // Sign out button
    signOutBtnCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(244, 63, 94, 0.08)',
      borderWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.2)',
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginTop: 24,
    },
    signOutIconBox: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: 'rgba(244, 63, 94, 0.15)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    signOutBtnText: {
      color: '#F43F5E',
      fontSize: 14,
      fontWeight: '700',
    },
    opinionLink: {
      alignItems: 'center',
      marginTop: 16,
      paddingVertical: 8,
    },
    opinionLinkText: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'center',
      paddingHorizontal: 22,
    },
    modalCard: {
      backgroundColor: colors.bg1 || '#16171C',
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.borderDefault || 'rgba(255, 255, 255, 0.08)',
      padding: 20,
      alignItems: 'center',
    },
    modalIconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: 'rgba(244, 63, 94, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    modalTitle: {
      color: colors.text1 || '#FFFFFF',
      fontSize: 18,
      fontWeight: '800',
      marginBottom: 6,
    },
    modalDesc: {
      color: colors.text2 || '#A1A5B0',
      fontSize: 13,
      lineHeight: 19,
      textAlign: 'center',
      marginBottom: 18,
    },
    logoutSingleBtn: {
      width: '100%',
      height: 46,
      borderRadius: 12,
      backgroundColor: '#F43F5E',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    logoutSingleText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    logoutAllBtn: {
      width: '100%',
      height: 46,
      borderRadius: 12,
      backgroundColor: 'rgba(244, 63, 94, 0.1)',
      borderWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.35)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    logoutAllText: {
      color: '#F43F5E',
      fontSize: 14,
      fontWeight: '700',
    },
    logoutCancelBtn: {
      width: '100%',
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoutCancelText: {
      color: colors.text2 || '#A1A5B0',
      fontSize: 14,
      fontWeight: '600',
    },
  });
