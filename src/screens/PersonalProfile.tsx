import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ToastAndroid,
  Platform,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AuthToast, { ToastVariant } from '../components/AuthToast';
import ChangeEmailModal from '../components/ChangeEmailModal';
import ChangeMobileModal from '../components/ChangeMobileModal';
import ChangeNameModal from '../components/ChangeNameModal';
import WithdrawalLockModal from '../components/WithdrawalLockModal';
import {
  AUTH_STORAGE_KEYS,
  getProfileUser,
  UserProfileData,
} from '../services/authApiService';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldCheck,
  User,
  Users,
  Building2,
  X,
  ExternalLink,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react-native';

const PROFILE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatProfileDate(iso?: string | null): string {
  if (!iso || typeof iso !== 'string') return '—';
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  const [, y, m, d] = match;
  return `${d} ${PROFILE_MONTHS[Number(m) - 1] || m} ${y}`;
}

function formatKycStatus(status?: string | null): string {
  switch (status) {
    case 'approved':
      return 'Verified';
    case 'pending':
      return 'Pending review';
    case 'rejected':
      return 'Rejected';
    case 'resubmission_required':
      return 'Resubmission required';
    case 'not_started':
    default:
      return 'Not started';
  }
}

export default function PersonalProfile({ navigation }: any) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { token, user, profileData, updateProfileFromApi } = useAuth();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<UserProfileData | null>(profileData);
  const fetchingProfileRef = useRef(false);

  const loadProfile = useCallback(async () => {
    if (fetchingProfileRef.current) return;
    fetchingProfileRef.current = true;
    try {
      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) return;
      const res = await getProfileUser(activeToken);
      if (res?.data) {
        setProfile(res.data);
        await updateProfileFromApi(res.data);
      }
    } catch {
      // Handled via auth flow
    } finally {
      fetchingProfileRef.current = false;
    }
  }, [token, updateProfileFromApi]);

  useEffect(() => {
    if (profileData) setProfile(profileData);
  }, [profileData]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Nominee State
  const [nomineeAdded, setNomineeAdded] = useState(false);
  const [nomineeName, setNomineeName] = useState('Priya Sharma');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [nomineeModalVisible, setNomineeModalVisible] = useState(false);
  const [inputName, setInputName] = useState('');
  const [inputRelation, setInputRelation] = useState('Spouse');

  // Change Modal State (for Name / Email / Mobile)
  const [changeNameModalVisible, setChangeNameModalVisible] = useState(false);
  const [changeEmailModalVisible, setChangeEmailModalVisible] = useState(false);
  const [changeMobileModalVisible, setChangeMobileModalVisible] = useState(false);
  const [withdrawLockModal, setWithdrawLockModal] = useState<{
    visible: boolean;
    lockedUntil: string | null;
    message?: string;
  }>({ visible: false, lockedUntil: null });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('success');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, variant: ToastVariant = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastVariant(variant);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2800);
  };

  // Theming
  const pageBg = isDark ? '#0D0E10' : '#FFFFFF';
  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const borderSubtleCol = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)';
  const btnSecondaryBg = isDark ? '#26252A' : '#F1F1F2';
  const posColor = isDark ? '#00BD84' : '#00875F';
  const posSoft = isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)';
  const warnColor = isDark ? '#F5A524' : '#B26B00';
  const warnSoft = isDark ? 'rgba(245, 165, 36, 0.14)' : 'rgba(178, 107, 0, 0.12)';

  const handleOpenChange = (type: 'email' | 'mobile') => {
    if (type === 'email') {
      setChangeEmailModalVisible(true);
      return;
    }
    setChangeMobileModalVisible(true);
  };

  const handleSaveNominee = () => {
    if (!inputName.trim()) {
      showToast('Please enter nominee full name');
      return;
    }
    setNomineeName(inputName.trim());
    setNomineeRelation(inputRelation);
    setNomineeAdded(true);
    setNomineeModalVisible(false);
    showToast(`Nominee added · ${inputName.trim()} (${inputRelation})`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: pageBg }]} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: pageBg } as any)}
      />

      {/* Top Header */}
      <View style={[styles.header, { backgroundColor: pageBg, borderBottomColor: borderSubtleCol }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: btnSecondaryBg }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <ArrowLeft size={18} color={text1} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: text1 }]}>Profile</Text>
        </View>

        {/* Theme Toggle Button for instant Light/Dark verification */}
        <TouchableOpacity
          style={[styles.themeBtn, { backgroundColor: btnSecondaryBg }]}
          onPress={toggleTheme}
          activeOpacity={0.7}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          {isDark ? <Sun size={17} color="#F5A524" /> : <Moon size={17} color="#555A65" />}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}>

        {/* Title Section (Figma ac-h) */}
        <View style={styles.titleSection}>
          <Text style={[styles.pageTitle, { color: text1 }]}>Profile</Text>
          <Text style={[styles.pageSubTitle, { color: text2 }]}>
            Personal details, verification and nominee.
          </Text>
        </View>

        {/* ---------------- CARD 1: PERSONAL DETAILS ---------------- */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: text1 }]}>Personal details</Text>
          </View>

          <View style={styles.rowsList}>
            {/* Full Name with Change button */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Full name</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text1 }]}>
                  {profile?.name || (user.name && user.name !== 'Trader' ? user.name : '—')}
                </Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => setChangeNameModalVisible(true)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* UID */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>UID</Text>
              <Text style={[styles.rowValue, styles.monoText, { color: text1 }]}>
                {profile?.user_id || user.uid || '—'}
              </Text>
            </View>

            {/* Email with Change button */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Email</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text1 }]}>
                  {profile?.email || user.email || '—'}
                </Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => handleOpenChange('email')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Mobile with Change button */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Mobile</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text1 }]}>
                  {profile?.mobile || user.phone || '—'}
                </Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => handleOpenChange('mobile')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Account Status */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Account status</Text>
              <View style={[styles.statusPill, { backgroundColor: profile?.account_status === 'active' ? posSoft : warnSoft }]}>
                <View style={[styles.statusDot, { backgroundColor: profile?.account_status === 'active' ? posColor : warnColor }]} />
                <Text style={[styles.statusPillText, { color: profile?.account_status === 'active' ? posColor : warnColor }]}>
                  {profile?.account_status
                    ? profile.account_status.charAt(0).toUpperCase() + profile.account_status.slice(1)
                    : '—'}
                </Text>
              </View>
            </View>

            {/* Referral Code */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Referral code</Text>
              <Text style={[styles.rowValue, styles.monoText, { color: text1 }]}>
                {profile?.referral_code || '—'}
              </Text>
            </View>

            {/* Member Since */}
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Member since</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>
                {formatProfileDate(profile?.created_at)}
              </Text>
            </View>

            {/* Commented out — fields not available in GET /user/profile yet
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>PAN</Text>
              <Text style={[styles.rowValue, styles.monoText, { color: text1 }]}>ABCPS••••K</Text>
            </View>
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Date of birth</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>••/••/1994</Text>
            </View>
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Address</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>Bengaluru, Karnataka</Text>
            </View>
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Telegram</Text>
              ...
            </View>
            */}
          </View>
        </View>

        {/* ---------------- CARD 2: VERIFICATION (Dynamic from GET /user/profile) ---------------- */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: text1 }]}>Verification & security status</Text>
          </View>

          <View style={styles.stepList}>
            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: profile?.email_verified ? posSoft : warnSoft }]}>
                {profile?.email_verified ? (
                  <CheckCircle2 size={15} color={posColor} />
                ) : (
                  <Clock size={15} color={warnColor} />
                )}
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Email verification</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>
                  {profile?.email_verified ? 'Verified' : 'Not verified'}
                </Text>
              </View>
            </View>

            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: profile?.mobile_verified ? posSoft : warnSoft }]}>
                {profile?.mobile_verified ? (
                  <CheckCircle2 size={15} color={posColor} />
                ) : (
                  <Clock size={15} color={warnColor} />
                )}
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Mobile verification</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>
                  {profile?.mobile_verified ? 'Verified' : 'Not verified'}
                </Text>
              </View>
            </View>

            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: profile?.kyc_status === 'approved' ? posSoft : warnSoft }]}>
                {profile?.kyc_status === 'approved' ? (
                  <CheckCircle2 size={15} color={posColor} />
                ) : (
                  <Clock size={15} color={warnColor} />
                )}
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>KYC verification</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>{formatKycStatus(profile?.kyc_status)}</Text>
              </View>
            </View>

            <View style={[styles.stepItem, { borderBottomWidth: 0 }]}>
              <View style={[styles.iconDot, { backgroundColor: profile?.two_fa_enabled ? posSoft : warnSoft }]}>
                {profile?.two_fa_enabled ? (
                  <CheckCircle2 size={15} color={posColor} />
                ) : (
                  <Clock size={15} color={warnColor} />
                )}
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Two-factor authentication (2FA)</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>
                  {profile?.two_fa_enabled ? 'Enabled' : 'Disabled'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Commented out — static mock PAN/Aadhaar/Liveness, Nominee & Linked bank accounts (APIs not integrated yet)
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text>Nominee & Linked bank accounts</Text>
        </View>
        */}

      </ScrollView>

      {/* ---------------- MODAL: ADD / EDIT NOMINEE ---------------- */}
      <Modal
        visible={nomineeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNomineeModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: text1 }]}>
                {nomineeAdded ? 'Edit nominee' : 'Add nominee'}
              </Text>
              <TouchableOpacity onPress={() => setNomineeModalVisible(false)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={20} color={text2} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: text3, marginTop: 14 }]}>Full Name</Text>
            <TextInput
              style={[styles.input, { backgroundColor: isDark ? '#1C1D21' : '#FAFAFA', borderColor: borderCol, color: text1 }]}
              placeholder="e.g. Priya Sharma"
              placeholderTextColor={text3}
              value={inputName}
              onChangeText={setInputName}
            />

            <Text style={[styles.inputLabel, { color: text3, marginTop: 14 }]}>Relationship</Text>
            <View style={styles.relationRow}>
              {['Spouse', 'Child', 'Parent', 'Sibling'].map((rel) => {
                const isSelected = inputRelation === rel;
                return (
                  <TouchableOpacity
                    key={rel}
                    style={[
                      styles.relPill,
                      isSelected
                        ? { backgroundColor: '#3E63DD', borderColor: '#3E63DD' }
                        : { backgroundColor: btnSecondaryBg, borderColor: 'transparent' },
                    ]}
                    onPress={() => setInputRelation(rel)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.relPillText, { color: isSelected ? '#FFFFFF' : text1 }]}>
                      {rel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              activeOpacity={0.85}
              onPress={handleSaveNominee}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.modalPrimaryBtnText}>Save nominee</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ---------------- MODAL: CHANGE EMAIL (2-STEP API) ---------------- */}
      <ChangeEmailModal
        visible={changeEmailModalVisible}
        currentEmail={profile?.email || user.email}
        navigation={navigation}
        onClose={() => setChangeEmailModalVisible(false)}
        onSuccess={({ email, message, withdrawLockedUntil }) => {
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  email,
                  email_verified: true,
                  ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
                }
              : prev,
          );
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'Email changed successfully');
          }
        }}
      />

      {/* ---------------- MODAL: CHANGE MOBILE (2-STEP API) ---------------- */}
      <ChangeMobileModal
        visible={changeMobileModalVisible}
        currentMobile={profile?.mobile || user.phone}
        navigation={navigation}
        onClose={() => setChangeMobileModalVisible(false)}
        onSuccess={({ mobile, message, withdrawLockedUntil }) => {
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  mobile,
                  mobile_verified: true,
                  ...(withdrawLockedUntil ? { withdraw_locked_until: withdrawLockedUntil } : {}),
                }
              : prev,
          );
          if (withdrawLockedUntil) {
            setWithdrawLockModal({
              visible: true,
              lockedUntil: withdrawLockedUntil,
              message,
            });
          } else {
            showToast(message || 'Mobile number changed successfully');
          }
        }}
      />

      {/* ---------------- MODAL: UPDATE PROFILE NAME (PUT /user/profile) ---------------- */}
      <ChangeNameModal
        visible={changeNameModalVisible}
        currentName={profile?.name || (user.name && user.name !== 'Trader' ? user.name : '')}
        kycStatus={profile?.kyc_status}
        navigation={navigation}
        onClose={() => setChangeNameModalVisible(false)}
        onSuccess={({ name, message }) => {
          setProfile((prev) => (prev ? { ...prev, name } : prev));
          showToast(message || 'Profile name updated successfully', 'success');
        }}
      />

      {/* 24h Withdrawals Disabled Countdown Popup */}
      <WithdrawalLockModal
        visible={withdrawLockModal.visible}
        withdrawLockedUntil={withdrawLockModal.lockedUntil}
        message={withdrawLockModal.message}
        onClose={() => setWithdrawLockModal({ visible: false, lockedUntil: null })}
      />

      <AuthToast message={toastMsg} variant={toastVariant} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  themeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  titleSection: {
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSubTitle: {
    fontSize: 13.5,
    marginTop: 4,
    lineHeight: 18,
  },

  /* Card Spec matching Figma .ac-card */
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    marginBottom: 8,
  },
  cardHeaderWithBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* Row Spec matching Figma .ac-row */
  rowsList: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 46,
  },
  rowLabel: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  rowValue: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  monoText: {
    fontVariant: ['tabular-nums'],
  },
  valueWithBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  smallBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },

  /* Verification Steps */
  stepList: {
    width: '100%',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepTextCol: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  stepSub: {
    fontSize: 12,
    marginTop: 2,
  },

  /* Nominee */
  nomineeDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  nomineeBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  nomineeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nomineeName: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  nomineeRel: {
    fontSize: 12,
    marginTop: 2,
  },

  /* Bank items */
  bankNameCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginRight: 5,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '600',
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  modalHint: {
    fontSize: 11.5,
    marginTop: 6,
  },
  relationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  relPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  relPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalPrimaryBtn: {
    backgroundColor: '#3E63DD',
    borderRadius: 10,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  modalPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
