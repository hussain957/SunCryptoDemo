import React, { useState } from 'react';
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
import { useTheme } from '../theme/ThemeContext';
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

export default function PersonalProfile({ navigation }: any) {
  const { colors, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  // Nominee State
  const [nomineeAdded, setNomineeAdded] = useState(false);
  const [nomineeName, setNomineeName] = useState('Priya Sharma');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [nomineeModalVisible, setNomineeModalVisible] = useState(false);
  const [inputName, setInputName] = useState('');
  const [inputRelation, setInputRelation] = useState('Spouse');

  // Change Modal State (for Email / Mobile)
  const [changeModalVisible, setChangeModalVisible] = useState(false);
  const [changeType, setChangeType] = useState<'email' | 'mobile'>('email');
  const [changeInput, setChangeInput] = useState('');

  const showToast = (msg: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert('', msg);
    }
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
    setChangeType(type);
    setChangeInput('');
    setChangeModalVisible(true);
  };

  const handleSaveChange = () => {
    if (!changeInput.trim()) {
      showToast(`Please enter valid ${changeType}`);
      return;
    }
    setChangeModalVisible(false);
    showToast(changeType === 'email' ? 'Verification code sent to email' : 'OTP sent to mobile');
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
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <ArrowLeft size={18} color={text1} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: text1 }]}>Profile</Text>
        </View>

        {/* Theme Toggle Button for instant Light/Dark verification */}
        <TouchableOpacity
          style={[styles.themeBtn, { backgroundColor: btnSecondaryBg }]}
          onPress={toggleTheme}
          activeOpacity={0.7}>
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
            {/* Full Name */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Full name (as per PAN)</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>Rahul Sharma</Text>
            </View>

            {/* UID */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>UID</Text>
              <Text style={[styles.rowValue, styles.monoText, { color: text1 }]}>48 120 993</Text>
            </View>

            {/* Email with Change button */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Email</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text1 }]}>r••••••@gmail.com</Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => handleOpenChange('email')}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Mobile with Change button */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Mobile</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text1 }]}>+91 98•••••210</Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => handleOpenChange('mobile')}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* PAN */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>PAN</Text>
              <Text style={[styles.rowValue, styles.monoText, { color: text1 }]}>ABCPS••••K</Text>
            </View>

            {/* Date of Birth */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Date of birth</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>••/••/1994</Text>
            </View>

            {/* Address */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Address</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>Bengaluru, Karnataka</Text>
            </View>

            {/* Member Since */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Member since</Text>
              <Text style={[styles.rowValue, { color: text1 }]}>Mar 2024</Text>
            </View>

            {/* Telegram with Link button */}
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <Text style={[styles.rowLabel, { color: text2 }]}>Telegram</Text>
              <View style={styles.valueWithBtn}>
                <Text style={[styles.rowValue, { color: text3 }]}>Not linked</Text>
                <TouchableOpacity
                  style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
                  activeOpacity={0.8}
                  onPress={() => showToast('Open @MoonExchangeBot to link')}>
                  <Text style={[styles.smallBtnText, { color: text1 }]}>Link</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* ---------------- CARD 2: VERIFICATION ---------------- */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: text1 }]}>Verification</Text>
          </View>

          <View style={styles.stepList}>
            {/* PAN Verified */}
            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: posSoft }]}>
                <CheckCircle2 size={15} color={posColor} />
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>PAN verified</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>NSDL · 12 Mar 2024</Text>
              </View>
            </View>

            {/* Aadhaar e-KYC */}
            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: posSoft }]}>
                <CheckCircle2 size={15} color={posColor} />
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Aadhaar e-KYC</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>DigiLocker · 12 Mar 2024</Text>
              </View>
            </View>

            {/* Video / Selfie */}
            <View style={[styles.stepItem, { borderBottomColor: borderSubtleCol }]}>
              <View style={[styles.iconDot, { backgroundColor: posSoft }]}>
                <CheckCircle2 size={15} color={posColor} />
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Video / selfie liveness</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>12 Mar 2024</Text>
              </View>
            </View>

            {/* Periodic re-KYC due */}
            <View style={[styles.stepItem, { borderBottomWidth: 0 }]}>
              <View style={[styles.iconDot, { backgroundColor: warnSoft }]}>
                <Clock size={15} color={warnColor} />
              </View>
              <View style={styles.stepTextCol}>
                <Text style={[styles.stepTitle, { color: text1 }]}>Periodic re-KYC due</Text>
                <Text style={[styles.stepSub, { color: text3 }]}>
                  Mar 2027 · we’ll remind you 30 days before
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ---------------- CARD 3: NOMINEE ---------------- */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.cardHeaderWithBtn}>
            <Text style={[styles.cardTitle, { color: text1 }]}>Nominee</Text>
            <TouchableOpacity
              style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
              activeOpacity={0.8}
              onPress={() => {
                setInputName(nomineeAdded ? nomineeName : '');
                setInputRelation(nomineeAdded ? nomineeRelation : 'Spouse');
                setNomineeModalVisible(true);
              }}>
              <Text style={[styles.smallBtnText, { color: text1 }]}>
                {nomineeAdded ? 'Edit nominee' : '+ Add nominee'}
              </Text>
            </TouchableOpacity>
          </View>

          {nomineeAdded ? (
            <View style={[styles.nomineeBox, { backgroundColor: isDark ? '#1C1D21' : '#FAFAFA', borderColor: borderSubtleCol }]}>
              <View style={styles.nomineeRow}>
                <View style={[styles.iconDot, { backgroundColor: posSoft }]}>
                  <Users size={14} color={posColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.nomineeName, { color: text1 }]}>{nomineeName}</Text>
                  <Text style={[styles.nomineeRel, { color: text3 }]}>{nomineeRelation} · Verified</Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={[styles.nomineeDesc, { color: text2 }]}>
              Add a nominee so your funds reach your family without a court process. Recommended for every Indian investor.
            </Text>
          )}
        </View>

        {/* ---------------- CARD 4: LINKED BANK ACCOUNTS ---------------- */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.cardHeaderWithBtn}>
            <Text style={[styles.cardTitle, { color: text1 }]}>Linked bank accounts</Text>
            <TouchableOpacity
              style={[styles.smallBtn, { backgroundColor: btnSecondaryBg }]}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Wallet', { initialTab: 'bank' })}>
              <Text style={[styles.smallBtnText, { color: text1 }]}>Manage</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rowsList}>
            {/* Bank 1 */}
            <View style={[styles.row, { borderBottomColor: borderSubtleCol }]}>
              <View style={styles.bankNameCol}>
                <Building2 size={16} color={text2} style={{ marginRight: 8 }} />
                <Text style={[styles.rowLabel, { color: text1 }]}>HDFC Bank ••4321</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: posSoft }]}>
                <View style={[styles.statusDot, { backgroundColor: posColor }]} />
                <Text style={[styles.statusPillText, { color: posColor }]}>Primary · verified</Text>
              </View>
            </View>

            {/* Bank 2 */}
            <View style={[styles.row, { borderBottomWidth: 0 }]}>
              <View style={styles.bankNameCol}>
                <Building2 size={16} color={text2} style={{ marginRight: 8 }} />
                <Text style={[styles.rowLabel, { color: text1 }]}>SBI ••1103</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(22,23,27,0.06)' }]}>
                <Text style={[styles.statusPillText, { color: text3 }]}>Verified</Text>
              </View>
            </View>
          </View>
        </View>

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
              <TouchableOpacity onPress={() => setNomineeModalVisible(false)}>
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
                    onPress={() => setInputRelation(rel)}>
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
              onPress={handleSaveNominee}>
              <Text style={styles.modalPrimaryBtnText}>Save nominee</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ---------------- MODAL: CHANGE EMAIL / MOBILE ---------------- */}
      <Modal
        visible={changeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setChangeModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: text1 }]}>
                Change {changeType === 'email' ? 'Email Address' : 'Mobile Number'}
              </Text>
              <TouchableOpacity onPress={() => setChangeModalVisible(false)}>
                <X size={20} color={text2} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: text3, marginTop: 14 }]}>
              New {changeType === 'email' ? 'Email' : 'Mobile Number'}
            </Text>
            <TextInput
              style={[styles.input, { backgroundColor: isDark ? '#1C1D21' : '#FAFAFA', borderColor: borderCol, color: text1 }]}
              placeholder={changeType === 'email' ? 'name@example.com' : '+91 98765 43210'}
              placeholderTextColor={text3}
              keyboardType={changeType === 'email' ? 'email-address' : 'phone-pad'}
              autoCapitalize="none"
              value={changeInput}
              onChangeText={setChangeInput}
            />

            <Text style={[styles.modalHint, { color: text3 }]}>
              We will send a verification code to confirm this change.
            </Text>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              activeOpacity={0.85}
              onPress={handleSaveChange}>
              <Text style={styles.modalPrimaryBtnText}>Send verification code</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
