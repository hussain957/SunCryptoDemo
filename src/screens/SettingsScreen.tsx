import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AntiPhishingModal from '../components/AntiPhishingModal';
import WithdrawalPasswordModal from '../components/WithdrawalPasswordModal';
import ChangePasswordModal from '../components/ChangePasswordModal';
import LoggedInDevicesModal from '../components/LoggedInDevicesModal';
import TwoFactorModal from '../components/TwoFactorModal';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import {
  AUTH_STORAGE_KEYS,
  getProfileUser,
  getUserSessions,
  UserSessionItem,
} from '../services/authApiService';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Check,
  X,
} from 'lucide-react-native';

const TABS = ['General', 'Trading', 'Security', 'Notifications'];

const THEME_OPTIONS = ['Dark', 'Light', 'System'];
const LANG_OPTIONS = ['English', 'हिन्दी', 'Español', 'Deutsch'];
const CURRENCY_OPTIONS = ['₹ INR', '$ USD'];
const TIMEZONE_OPTIONS = [
  'IST · UTC+5:30',
  'UTC · UTC+0',
  'EST · UTC-5',
  'SGT · UTC+8',
];
const LEVERAGE_OPTIONS = ['1×', '2×', '5×', '10×', '20×', '25×', '50×', '100×'];
const MARGIN_OPTIONS = ['Cross', 'Isolated'];

export default function SettingsScreen({ navigation }: any) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { token, profileData, updateProfileFromApi } = useAuth();
  const insets = useSafeAreaInsets();

  // Navigation & Toast
  const [activeTab, setActiveTab] = useState('General');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // General Settings State
  const [selectedTheme, setSelectedTheme] = useState(isDark ? 'Dark' : 'Light');
  const [selectedLang, setSelectedLang] = useState('English');
  const [selectedCurrency, setSelectedCurrency] = useState('₹ INR');
  const [selectedTimezone, setSelectedTimezone] = useState('IST · UTC+5:30');

  // Trading Settings State
  const [tradingLayout, setTradingLayout] = useState<'Simple' | 'Pro'>('Pro');
  const [defaultLeverage, setDefaultLeverage] = useState('25×');
  const [defaultMarginMode, setDefaultMarginMode] = useState('Cross');
  const [confirmOrder, setConfirmOrder] = useState(true);
  const [suggestStopLoss, setSuggestStopLoss] = useState(true);
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(true);

  // Security Settings State
  const [twoFaActive, setTwoFaActive] = useState<boolean>(Boolean(profileData?.two_fa_enabled));
  const [antiPhishingCode, setAntiPhishingCode] = useState<string | null>(
    profileData?.anti_phishing_code ?? null,
  );
  const [withdrawalPinSet, setWithdrawalPinSet] = useState<boolean>(
    Boolean(profileData?.withdrawal_password_set),
  );
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [antiPhishingOpen, setAntiPhishingOpen] = useState(false);
  const [withdrawalPinOpen, setWithdrawalPinOpen] = useState(false);
  const [devicesModalOpen, setDevicesModalOpen] = useState(false);
  const [withdrawLockModal, setWithdrawLockModal] = useState<{
    visible: boolean;
    lockedUntil: string | null;
    message?: string;
  }>({ visible: false, lockedUntil: null });
  const [devicesList, setDevicesList] = useState<UserSessionItem[]>([]);

  useEffect(() => {
    if (typeof profileData?.two_fa_enabled === 'boolean') {
      setTwoFaActive(profileData.two_fa_enabled);
    }
    if (profileData?.anti_phishing_code !== undefined) {
      setAntiPhishingCode(profileData.anti_phishing_code);
    }
    if (typeof profileData?.withdrawal_password_set === 'boolean') {
      setWithdrawalPinSet(profileData.withdrawal_password_set);
    }
  }, [
    profileData?.two_fa_enabled,
    profileData?.anti_phishing_code,
    profileData?.withdrawal_password_set,
  ]);

  useEffect(() => {
    (async () => {
      try {
        const activeToken =
          token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
        if (!activeToken) return;
        const [profileRes, sessionsRes] = await Promise.allSettled([
          getProfileUser(activeToken),
          getUserSessions(activeToken),
        ]);
        if (profileRes.status === 'fulfilled' && profileRes.value?.data) {
          await updateProfileFromApi(profileRes.value.data);
          setTwoFaActive(Boolean(profileRes.value.data.two_fa_enabled));
          setAntiPhishingCode(profileRes.value.data.anti_phishing_code ?? null);
          setWithdrawalPinSet(Boolean(profileRes.value.data.withdrawal_password_set));
        }
        if (sessionsRes.status === 'fulfilled') {
          setDevicesList(sessionsRes.value.sessions);
        }
      } catch {
        // Non-fatal
      }
    })();
  }, [token, updateProfileFromApi]);

  // Dialog Modals State
  const [modalType, setModalType] = useState<'2fa' | 'pw' | 'devices' | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaErr, setTwoFaErr] = useState('');

  const [pwCur, setPwCur] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwErr, setPwErr] = useState('');

  // Notification Toggles State
  const [notifState, setNotifState] = useState<Record<string, boolean>>({
    price: true,
    fills: true,
    liq: true,
    news: false,
    push: true,
    email: true,
    sound: false,
  });

  // Dropdown Picker Modal
  const [pickerModal, setPickerModal] = useState<{
    visible: boolean;
    title: string;
    options: string[];
    selected: string;
    onSelect: (val: string) => void;
  }>({
    visible: false,
    title: '',
    options: [],
    selected: '',
    onSelect: () => {},
  });

  // Keep selected theme in sync with system theme changes
  useEffect(() => {
    setSelectedTheme(isDark ? 'Dark' : 'Light');
  }, [isDark]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const handlePickTheme = (t: string) => {
    setSelectedTheme(t);
    if (t === 'Dark' && !isDark) {
      toggleTheme();
    } else if (t === 'Light' && isDark) {
      toggleTheme();
    } else if (t === 'System') {
      showToast('System theme applied');
    }
  };

  const handlePickLang = (l: string) => {
    setSelectedLang(l);
    if (l !== 'English') {
      showToast(`${l} saved · translations coming soon`);
    } else {
      showToast('English selected');
    }
  };

  // 2FA Actions
  const handleEnable2FA = () => {
    if (!/^\d{6}$/.test(twoFaCode.trim())) {
      setTwoFaErr('Enter the 6-digit code from your app.');
      return;
    }
    setTwoFaActive(true);
    setModalType(null);
    setTwoFaCode('');
    setTwoFaErr('');
    showToast('Two-factor enabled');
  };

  const handleDisable2FA = () => {
    setTwoFaActive(false);
    setModalType(null);
    showToast('Two-factor turned off');
  };

  // Password Actions
  const handleUpdatePassword = () => {
    if (!pwCur.trim()) {
      setPwErr('Enter your current password.');
      return;
    }
    if (pwNew.length < 8 || !/\d/.test(pwNew)) {
      setPwErr('New password needs 8+ characters and a number.');
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwErr('Passwords do not match.');
      return;
    }
    setModalType(null);
    setPwCur('');
    setPwNew('');
    setPwConfirm('');
    setPwErr('');
    showToast('Password updated');
  };

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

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
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(34, insets.bottom + 24) }]}>

        {/* Top Horizontal Navigation Pills */}
        <View style={styles.pillsRow}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.pillBtn, isActive ? styles.pillBtnActive : styles.pillBtnInactive]}
                activeOpacity={0.7}
                onPress={() => setActiveTab(tab)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={[styles.pillText, isActive ? styles.pillTextActive : styles.pillTextInactive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ========================================================================= */}
        {/* TAB 1: GENERAL */}
        {/* ========================================================================= */}
        {activeTab === 'General' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionLabel}>DISPLAY</Text>

            {/* Row 1: Theme & Language */}
            <View style={styles.fieldGridRow}>
              {/* Field 1: Theme */}
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Theme</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Theme',
                      options: THEME_OPTIONS,
                      selected: selectedTheme,
                      onSelect: handlePickTheme,
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText}>{selectedTheme}</Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Field 2: Language */}
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Language</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Language',
                      options: LANG_OPTIONS,
                      selected: selectedLang,
                      onSelect: handlePickLang,
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText} numberOfLines={1}>
                    {selectedLang}
                  </Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Row 2: Show values in & Timezone */}
            <View style={styles.fieldGridRow}>
              {/* Field 3: Currency */}
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Show values in</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Show values in',
                      options: CURRENCY_OPTIONS,
                      selected: selectedCurrency,
                      onSelect: (v) => {
                        setSelectedCurrency(v);
                        showToast(`Currency set to ${v}`);
                      },
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText}>{selectedCurrency}</Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              {/* Field 4: Timezone */}
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Timezone</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Select Timezone',
                      options: TIMEZONE_OPTIONS,
                      selected: selectedTimezone,
                      onSelect: (v) => {
                        setSelectedTimezone(v);
                        showToast(`Timezone set to ${v}`);
                      },
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText} numberOfLines={1}>
                    {selectedTimezone}
                  </Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: TRADING */}
        {/* ========================================================================= */}
        {activeTab === 'Trading' && (
          <View style={styles.tabContent}>
            {/* Layout Switcher */}
            <View style={styles.layoutSwitcherRow}>
              <Text style={styles.rowLabelText}>Layout</Text>
              <View style={styles.segmentTrack}>
                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    tradingLayout === 'Simple' && styles.segmentBtnActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setTradingLayout('Simple')}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text
                    style={[
                      styles.segmentBtnText,
                      tradingLayout === 'Simple' && styles.segmentBtnTextActive,
                    ]}>
                    Simple
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.segmentBtn,
                    tradingLayout === 'Pro' && styles.segmentBtnActive,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setTradingLayout('Pro')}
                  hitSlop={{ top: 12, bottom: 12, left: 3, right: 3 }}>
                  <Text
                    style={[
                      styles.segmentBtnText,
                      tradingLayout === 'Pro' && styles.segmentBtnTextActive,
                    ]}>
                    Pro
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Dropdown Fields: Default leverage & margin mode */}
            <View style={styles.fieldGridRow}>
              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Default leverage</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Default Leverage',
                      options: LEVERAGE_OPTIONS,
                      selected: defaultLeverage,
                      onSelect: (v) => setDefaultLeverage(v),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText}>{defaultLeverage}</Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>

              <View style={styles.fieldCol}>
                <Text style={styles.fieldLabel}>Default margin mode</Text>
                <TouchableOpacity
                  style={styles.dropdownBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    setPickerModal({
                      visible: true,
                      title: 'Default Margin Mode',
                      options: MARGIN_OPTIONS,
                      selected: defaultMarginMode,
                      onSelect: (v) => setDefaultMarginMode(v),
                    })
                  }
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.dropdownValText}>{defaultMarginMode}</Text>
                  <ChevronDown size={14} color={colors.text3 || '#71747A'} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.hintText}>
              Applies to the next order you open. Leverage also updates the order panel now.
            </Text>

            {/* Trading Toggles */}
            <View style={styles.togglesContainer}>
              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Confirm before placing orders</Text>
                  <Text style={styles.toggleSub}>Shows a review step before every order</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setConfirmOrder(!confirmOrder)}
                  style={[styles.toggleTrack, confirmOrder && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, confirmOrder && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Suggest stop-loss on new orders</Text>
                  <Text style={styles.toggleSub}>Shows the “suggested” tag in the order panel</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSuggestStopLoss(!suggestStopLoss)}
                  style={[styles.toggleTrack, suggestStopLoss && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, suggestStopLoss && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleTextCol}>
                  <Text style={styles.toggleTitle}>Keyboard shortcuts (B / S / Ctrl K)</Text>
                  <Text style={styles.toggleSub}>B buys, S sells, Ctrl K opens search</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setKeyboardShortcuts(!keyboardShortcuts)}
                  style={[styles.toggleTrack, keyboardShortcuts && styles.toggleTrackActive]}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View style={[styles.toggleKnob, keyboardShortcuts && styles.toggleKnobActive]} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Trading Limits Link Row */}
            <View style={styles.limitsLinkContainer}>
              <Text style={styles.rowLabelText}>Trading limits</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation.navigate('TradingLimits')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.linkText}>Open →</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: SECURITY */}
        {/* ========================================================================= */}
        {activeTab === 'Security' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionLabel}>SECURITY</Text>

            <View style={styles.securityList}>
              {/* Row 1: 2FA */}
              <TouchableOpacity
                style={styles.secRow}
                activeOpacity={0.7}
                onPress={() => setTwoFaModalOpen(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>Two-factor authentication</Text>
                <View style={styles.secRowRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      twoFaActive ? styles.statusBadgePos : styles.statusBadgeWarn,
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        twoFaActive ? styles.statusBadgeTextPos : styles.statusBadgeTextWarn,
                      ]}>
                      {twoFaActive ? 'ON' : 'OFF · ENABLE'}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* Row 2: Change MPIN */}
              <TouchableOpacity
                style={styles.secRow}
                activeOpacity={0.7}
                onPress={() => setChangePwOpen(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>Change MPIN</Text>
                <ChevronRight size={14} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>

              {/* Row 2b: Anti-phishing code */}
              <TouchableOpacity
                style={styles.secRow}
                activeOpacity={0.7}
                onPress={() => setAntiPhishingOpen(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>Anti-phishing code</Text>
                <View style={styles.secRowRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      antiPhishingCode ? styles.statusBadgePos : styles.statusBadgeWarn,
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        antiPhishingCode ? styles.statusBadgeTextPos : styles.statusBadgeTextWarn,
                      ]}>
                      {antiPhishingCode ? `SET · ${antiPhishingCode}` : 'OFF · SET'}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* Row 2c: Withdrawal password (PIN) */}
              <TouchableOpacity
                style={styles.secRow}
                activeOpacity={0.7}
                onPress={() => setWithdrawalPinOpen(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>Withdrawal password (PIN)</Text>
                <View style={styles.secRowRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      withdrawalPinSet ? styles.statusBadgePos : styles.statusBadgeWarn,
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        withdrawalPinSet ? styles.statusBadgeTextPos : styles.statusBadgeTextWarn,
                      ]}>
                      {withdrawalPinSet ? 'SET · CHANGE' : 'OFF · SET PIN'}
                    </Text>
                  </View>
                  <ChevronRight size={14} color={colors.text3 || '#71747A'} />
                </View>
              </TouchableOpacity>

              {/* Row 3: Logged-in devices */}
              <TouchableOpacity
                style={styles.secRow}
                activeOpacity={0.7}
                onPress={() => setDevicesModalOpen(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>Logged-in devices ({devicesList.length})</Text>
                <ChevronRight size={14} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>

              {/* Row 4: API keys */}
              <TouchableOpacity
                style={[styles.secRow, { borderBottomWidth: 0 }]}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('ApiKeyScreen')}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.secRowTitle}>API keys</Text>
                <ChevronRight size={14} color={colors.text3 || '#71747A'} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: NOTIFICATIONS */}
        {/* ========================================================================= */}
        {activeTab === 'Notifications' && (
          <View style={styles.tabContent}>
            <View style={styles.togglesContainer}>
              {[
                { key: 'price', title: 'Price alerts', sub: 'When a price you set is reached' },
                { key: 'fills', title: 'Order fills', sub: 'When an order fills or is cancelled' },
                { key: 'liq', title: 'Liquidation warnings', sub: 'When margin ratio gets risky' },
                { key: 'news', title: 'News & economic events', sub: 'High-impact releases and headlines' },
                { key: 'push', title: 'Push notifications', sub: 'On this browser and the app' },
                { key: 'email', title: 'Email', sub: 'Daily summary and security notices' },
                { key: 'sound', title: 'Sound', sub: 'Play a tone for alerts' },
              ].map((item) => {
                const isOn = !!notifState[item.key];
                return (
                  <View key={item.key} style={styles.toggleRow}>
                    <View style={styles.toggleTextCol}>
                      <Text style={styles.toggleTitle}>{item.title}</Text>
                      <Text style={styles.toggleSub}>{item.sub}</Text>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        setNotifState((s) => ({ ...s, [item.key]: !s[item.key] }))
                      }
                      style={[styles.toggleTrack, isOn && styles.toggleTrackActive]}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={[styles.toggleKnob, isOn && styles.toggleKnobActive]} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* 2FA Setup / Enable / Disable / Backup Codes Modal */}
      <TwoFactorModal
        visible={twoFaModalOpen}
        twoFaEnabled={twoFaActive}
        navigation={navigation}
        onClose={() => setTwoFaModalOpen(false)}
        onStatusChanged={(enabled, msg, withdrawLockedUntil) => {
          setTwoFaActive(enabled);
          if (!enabled && withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message: msg,
            });
          } else {
            showToast(msg);
          }
        }}
      />

      {/* Change Password Modal (2-step /user/change-password) */}
      <ChangePasswordModal
        visible={changePwOpen}
        twoFaEnabled={twoFaActive}
        navigation={navigation}
        onClose={() => setChangePwOpen(false)}
        onSuccess={({ message, withdrawLockedUntil }) => {
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'MPIN updated');
          }
        }}
      />

      {/* Set Anti-Phishing Code Modal (POST /user/anti-phishing-code) */}
      <AntiPhishingModal
        visible={antiPhishingOpen}
        currentCode={antiPhishingCode}
        twoFaEnabled={twoFaActive}
        navigation={navigation}
        onClose={() => setAntiPhishingOpen(false)}
        onSuccess={({ antiPhishingCode: nextCode, message }) => {
          setAntiPhishingCode(nextCode);
          showToast(message || 'Anti-phishing code saved');
        }}
      />

      {/* Set / Change Withdrawal Password (PIN) Modal (POST /user/withdrawal-password) */}
      <WithdrawalPasswordModal
        visible={withdrawalPinOpen}
        withdrawalPasswordSet={withdrawalPinSet}
        twoFaEnabled={twoFaActive}
        navigation={navigation}
        onClose={() => setWithdrawalPinOpen(false)}
        onSuccess={({ message, withdrawLockedUntil }) => {
          setWithdrawalPinSet(true);
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message:
                message ||
                'Withdrawal password changed successfully. Withdrawals are locked for 24 hours for your protection.',
            });
          } else {
            showToast(message || 'Withdrawal password saved');
          }
        }}
      />

      {/* Logged-in Devices Modal (GET /user/sessions & DELETE /user/sessions/:session_id) */}
      <LoggedInDevicesModal
        visible={devicesModalOpen}
        initialSessions={devicesList}
        navigation={navigation}
        onClose={() => setDevicesModalOpen(false)}
        onSessionsChange={setDevicesList}
        onShowToast={showToast}
      />

      {/* 24h Withdrawals Disabled Countdown Popup */}
      <WithdrawalLockModal
        visible={withdrawLockModal.visible}
        withdrawLockedUntil={withdrawLockModal.lockedUntil}
        message={withdrawLockModal.message}
        onClose={() => setWithdrawLockModal({ visible: false, lockedUntil: null })}
      />

      {/* ========================================================================= */}
      {/* SECURITY DIALOG MODALS (Password, Logged-in devices) */}
      {/* ========================================================================= */}
      <Modal
        visible={modalType !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setModalType(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.dialogScrim}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setModalType(null)}
          />

          <View style={[styles.dialogCard, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
            <View style={styles.dialogDragHandle} />

            {/* Header */}
            <View style={styles.dialogHeader}>
              <View style={styles.dialogTitleCol}>
                <Text style={styles.dialogTitle}>
                  {modalType === '2fa'
                    ? twoFaActive
                      ? 'Two-factor authentication'
                      : 'Enable two-factor'
                    : modalType === 'pw'
                    ? 'Change MPIN'
                    : 'Logged-in devices'}
                </Text>
                <Text style={styles.dialogDesc}>
                  {modalType === '2fa'
                    ? twoFaActive
                      ? 'Your account is protected with an authenticator app.'
                      : 'Add the key below to Google Authenticator or Authy, then enter the 6-digit code.'
                    : modalType === 'pw'
                    ? 'Enter your 4-digit MPIN.'
                    : 'Log out any session you do not recognise.'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.dialogCloseBtn}
                onPress={() => setModalType(null)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={16} color={colors.text2 || '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* 1. TWO-FACTOR MODAL CONTENT */}
            {modalType === '2fa' && (
              <View style={styles.dialogBody}>
                {!twoFaActive ? (
                  <>
                    {/* Setup Key Box */}
                    <View style={styles.setupKeyBox}>
                      <Text style={styles.setupKeyLabel}>Setup key</Text>
                      <Text style={styles.setupKeyValue}>MOON 7QK2 9XFD 41AB</Text>
                    </View>

                    {/* Code input */}
                    <View style={styles.modalInputRow}>
                      <Text style={styles.modalInputAffix}>Code</Text>
                      <TextInput
                        style={styles.modalInputField}
                        placeholder="123456"
                        placeholderTextColor={colors.text3 || '#71747A'}
                        value={twoFaCode}
                        onChangeText={(txt) => {
                          setTwoFaCode(txt);
                          if (twoFaErr) setTwoFaErr('');
                        }}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                    </View>

                    {!!twoFaErr && <Text style={styles.modalErrText}>{twoFaErr}</Text>}

                    {/* Actions */}
                    <View style={styles.dialogBtnRow}>
                      <TouchableOpacity
                        style={styles.dialogCancelBtn}
                        activeOpacity={0.7}
                        onPress={() => setModalType(null)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.dialogCancelBtnText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.dialogCtaBtn}
                        activeOpacity={0.8}
                        onPress={handleEnable2FA}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.dialogCtaBtnText}>Enable 2FA</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.dialogBtnRow}>
                      <TouchableOpacity
                        style={styles.dialogCancelBtn}
                        activeOpacity={0.7}
                        onPress={() => setModalType(null)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={styles.dialogCancelBtnText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.dialogCtaBtn, { backgroundColor: '#FF4757' }]}
                        activeOpacity={0.8}
                        onPress={handleDisable2FA}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={[styles.dialogCtaBtnText, { color: '#FFFFFF' }]}>Turn off 2FA</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            )}

            {/* 2. CHANGE PASSWORD MODAL CONTENT */}
            {modalType === 'pw' && (
              <View style={styles.dialogBody}>
                <View style={styles.modalInputRow}>
                  <Text style={styles.modalInputAffix}>Current</Text>
                  <TextInput
                    style={styles.modalInputField}
                    placeholder=""
                    placeholderTextColor={colors.text3 || '#71747A'}
                    secureTextEntry
                    value={pwCur}
                    onChangeText={(txt) => {
                      setPwCur(txt);
                      if (pwErr) setPwErr('');
                    }}
                  />
                </View>

                <View style={styles.modalInputRow}>
                  <Text style={styles.modalInputAffix}>New</Text>
                  <TextInput
                    style={styles.modalInputField}
                    placeholder=""
                    placeholderTextColor={colors.text3 || '#71747A'}
                    secureTextEntry
                    value={pwNew}
                    onChangeText={(txt) => {
                      setPwNew(txt);
                      if (pwErr) setPwErr('');
                    }}
                  />
                </View>

                <View style={styles.modalInputRow}>
                  <Text style={styles.modalInputAffix}>Confirm</Text>
                  <TextInput
                    style={styles.modalInputField}
                    placeholder=""
                    placeholderTextColor={colors.text3 || '#71747A'}
                    secureTextEntry
                    value={pwConfirm}
                    onChangeText={(txt) => {
                      setPwConfirm(txt);
                      if (pwErr) setPwErr('');
                    }}
                  />
                </View>

                {!!pwErr && <Text style={styles.modalErrText}>{pwErr}</Text>}

                {/* Actions */}
                <View style={styles.dialogBtnRow}>
                  <TouchableOpacity
                    style={styles.dialogCancelBtn}
                    activeOpacity={0.7}
                    onPress={() => setModalType(null)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.dialogCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.dialogCtaBtn}
                    activeOpacity={0.8}
                    onPress={handleUpdatePassword}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.dialogCtaBtnText}>Update password</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* Dropdown Options Bottom Sheet Modal */}
      {/* ========================================================================= */}
      <Modal
        visible={pickerModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModal({ ...pickerModal, visible: false })}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setPickerModal({ ...pickerModal, visible: false })}
          />
          <View style={[styles.modalCard, { paddingBottom: Math.max(28, insets.bottom + 14) }]}>
            <View style={styles.modalDragHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{pickerModal.title}</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setPickerModal({ ...pickerModal, visible: false })}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={18} color={colors.text2 || '#555A65'} />
              </TouchableOpacity>
            </View>

            {pickerModal.options.map((opt) => {
              const isSelected = opt === pickerModal.selected;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.modalOption, isSelected && styles.modalOptionSelected]}
                  activeOpacity={0.7}
                  onPress={() => {
                    pickerModal.onSelect(opt);
                    setPickerModal({ ...pickerModal, visible: false });
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.modalOptionText, isSelected && styles.modalOptionTextSelected]}>
                    {opt}
                  </Text>
                  {isSelected && <Check size={16} color={isDark ? '#00BD84' : '#00875F'} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Toast Feedback */}
      {!!toastMsg && (
        <View style={styles.toastContainer}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}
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
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      height: 52,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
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
      paddingTop: 14,
    },

    // Horizontal Navigation Pills
    pillsRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 16,
    },
    pillBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pillBtnActive: {
      borderColor: isDark ? '#FFFFFF' : '#16171B',
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
    },
    pillBtnInactive: {
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: 'transparent',
    },
    pillText: {
      fontSize: 12,
      fontWeight: '500',
    },
    pillTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '600',
    },
    pillTextInactive: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },

    tabContent: {
      gap: 14,
    },

    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '600',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      marginBottom: 2,
    },

    // 2-Column Grid
    fieldGridRow: {
      flexDirection: 'row',
      gap: 10,
    },
    fieldCol: {
      flex: 1,
      gap: 6,
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    dropdownBtn: {
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#16171B' : '#FFFFFF',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 14,
    },
    dropdownValText: {
      fontSize: 14,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      flex: 1,
      marginRight: 6,
    },

    // Layout Switcher
    layoutSwitcherRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 2,
    },
    rowLabelText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    segmentTrack: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F0F1F3',
      gap: 4,
    },
    segmentBtn: {
      height: 26,
      paddingHorizontal: 14,
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'transparent',
    },
    segmentBtnActive: {
      backgroundColor: isDark ? '#26252A' : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 1,
    },
    segmentBtnText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },
    segmentBtnTextActive: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '600',
    },

    hintText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      lineHeight: 16,
      marginTop: -4,
    },

    // Toggles Container
    togglesContainer: {
      gap: 14,
      marginTop: 2,
    },
    toggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
    },
    toggleTextCol: {
      flex: 1,
      gap: 3,
    },
    toggleTitle: {
      fontSize: 14,
      fontWeight: '400',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    toggleSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      lineHeight: 16,
    },
    toggleTrack: {
      width: 36,
      height: 20,
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.18)' : '#D6D8DC',
      padding: 2,
      justifyContent: 'center',
    },
    toggleTrackActive: {
      backgroundColor: '#1F69FF',
    },
    toggleKnob: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: '#FFFFFF',
      alignSelf: 'flex-start',
    },
    toggleKnobActive: {
      backgroundColor: '#FFFFFF',
      alignSelf: 'flex-end',
    },

    // Limits Link Row
    limitsLinkContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 48,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      marginTop: 4,
    },
    linkText: {
      fontSize: 13.5,
      fontWeight: '600',
      color: '#1F69FF',
    },

    // Security List Rows
    securityList: {
      marginTop: 2,
    },
    secRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 48,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    secRowTitle: {
      fontSize: 14,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    secRowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    statusBadge: {
      height: 20,
      paddingHorizontal: 7,
      borderRadius: 4,
      justifyContent: 'center',
      alignItems: 'center',
    },
    statusBadgePos: {
      backgroundColor: isDark ? 'rgba(0, 192, 135, 0.15)' : 'rgba(0, 192, 135, 0.12)',
    },
    statusBadgeWarn: {
      backgroundColor: isDark ? 'rgba(255, 71, 87, 0.15)' : 'rgba(255, 71, 87, 0.12)',
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.3,
    },
    statusBadgeTextPos: {
      color: colors.pos || (isDark ? '#00BD84' : '#00875F'),
    },
    statusBadgeTextWarn: {
      color: '#FF4757',
    },

    // Security Dialog Modals
    dialogScrim: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'flex-end',
      padding: 0,
    },
    dialogCard: {
      width: '100%',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -3 },
      shadowOpacity: 0.18,
      shadowRadius: 12,
      elevation: 10,
    },
    dialogDragHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.2)',
      alignSelf: 'center',
      marginBottom: 8,
    },
    dialogHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    dialogTitleCol: {
      flex: 1,
      gap: 4,
    },
    dialogTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    dialogDesc: {
      fontSize: 13,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      lineHeight: 18,
    },
    dialogCloseBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    dialogBody: {
      gap: 12,
    },

    // Setup key box (2FA)
    setupKeyBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(22, 23, 27, 0.02)',
    },
    setupKeyLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    setupKeyValue: {
      fontSize: 13,
      fontWeight: '600',
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      letterSpacing: 0.5,
    },

    // Modal Input Row with affix
    modalInputRow: {
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      gap: 10,
    },
    modalInputAffix: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      minWidth: 54,
    },
    modalInputField: {
      flex: 1,
      height: '100%',
      fontSize: 14,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      paddingVertical: 0,
    },
    modalErrText: {
      fontSize: 12,
      color: '#FF4757',
      marginTop: -4,
    },

    // Modal Buttons Row
    dialogBtnRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    dialogCancelBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
    },
    dialogCancelBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    dialogCtaBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      justifyContent: 'center',
      alignItems: 'center',
    },
    dialogCtaBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? '#0D0E10' : '#FFFFFF',
    },

    // Devices List Card
    devicesCard: {
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 10,
      overflow: 'hidden',
    },
    deviceItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 12,
      gap: 10,
    },
    deviceItemBorderTop: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    deviceItemTextCol: {
      flex: 1,
      gap: 2,
    },
    deviceItemTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    deviceItemSub: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
    },
    deviceLogoutBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
    },
    deviceLogoutBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    dialogDoneBtn: {
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 4,
    },
    dialogDoneBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },

    // Modal Sheet
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      paddingTop: 12,
      paddingHorizontal: 20,
    },
    modalDragHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.2)',
      alignSelf: 'center',
      marginBottom: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    modalCloseBtn: {
      padding: 4,
    },
    modalOption: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.06)',
    },
    modalOptionSelected: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F9FAFB',
    },
    modalOptionText: {
      fontSize: 14,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    modalOptionTextSelected: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '600',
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
