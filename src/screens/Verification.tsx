import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ChevronDown,
  CreditCard,
  Fingerprint,
  Camera,
  Landmark,
  Lock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  MailCheck,
  RefreshCw,
  Sparkles,
} from 'lucide-react-native';

const STEP_NAMES = [
  'Before you start',
  'PAN',
  'Aadhaar',
  'Selfie',
  'Bank account',
  'About you',
  'Review & submit',
];

const OCCUPATIONS = [
  'Salaried',
  'Self-employed',
  'Business owner',
  'Student',
  'Retired',
  'Homemaker',
  'Other',
];

const INCOMES = [
  'Below ₹5 lakh',
  '₹5–10 lakh',
  '₹10–25 lakh',
  '₹25 lakh–1 crore',
  'Above ₹1 crore',
];

const SOURCES = [
  'Salary',
  'Business income',
  'Investments',
  'Savings',
  'Inheritance or gift',
  'Other',
];

const BIZ_DOCS = [
  'Entity PAN and certificate of incorporation or registration',
  'Board resolution or authority letter naming who can trade',
  'Details of owners with 10% or more (beneficial owners)',
  'Entity bank account statement or cancelled cheque',
  'GST certificate, if registered',
];

export default function Verification({ navigation }: any) {
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();

  // Tab: 'ind' | 'biz'
  const [kycType, setKycType] = useState<'ind' | 'biz'>('ind');
  // Overall Status: 'none' | 'submitted' | 'fix' | 'verified'
  const [kycStatus, setKycStatus] = useState<'none' | 'submitted' | 'fix' | 'verified'>('fix');
  const [kycPhase, setKycPhase] = useState<number>(1);
  // Steps 1 to 7
  const [step, setStep] = useState<number>(4);
  const [maxStep, setMaxStep] = useState<number>(7);

  // Form Fields
  // Step 2: PAN & DOB
  const [pan, setPan] = useState<string>('ABCPS1234F');
  const [dob, setDob] = useState<string>('14/02/1994');
  const [isCitizen, setIsCitizen] = useState<boolean>(true);

  // Step 3: Aadhaar
  const [aadhaarMethod, setAadhaarMethod] = useState<'digi' | 'otp'>('digi');
  const [aadhaarBusy, setAadhaarBusy] = useState<boolean>(false);
  const [aadhaarDone, setAadhaarDone] = useState<boolean>(false);
  const [aadhaarNumber, setAadhaarNumber] = useState<string>('5421 8901 7210');
  const [aadhaarOtp, setAadhaarOtp] = useState<string>('');
  const [aadhaarOtpSent, setAadhaarOtpSent] = useState<boolean>(false);

  // Step 4: Selfie
  const [selfieBusy, setSelfieBusy] = useState<boolean>(false);
  const [selfieDone, setSelfieDone] = useState<boolean>(false);

  // Step 5: Bank Account
  const [accNumber, setAccNumber] = useState<string>('50100012345678');
  const [accNumberConfirm, setAccNumberConfirm] = useState<string>('50100012345678');
  const [ifsc, setIfsc] = useState<string>('HDFC0004521');
  const [bankBusy, setBankBusy] = useState<boolean>(false);
  const [bankDone, setBankDone] = useState<boolean>(false);

  // Step 6: About You
  const [occupation, setOccupation] = useState<string>('Salaried');
  const [income, setIncome] = useState<string>('₹10–25 lakh');
  const [sourceOfFunds, setSourceOfFunds] = useState<string>('Salary');
  const [activePicker, setActivePicker] = useState<'occ' | 'inc' | 'src' | null>(null);

  const [declPep, setDeclPep] = useState<boolean>(true);
  const [declOwnFunds, setDeclOwnFunds] = useState<boolean>(true);
  const [declRisk, setDeclRisk] = useState<boolean>(true);

  // Step 7: Final Confirm
  const [finalConsent, setFinalConsent] = useState<boolean>(true);

  // Business Tab state
  const [bizSent, setBizSent] = useState<boolean>(false);

  // Validation logic
  const isPanValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(pan.trim());
  const isPanBad = pan.length === 10 && !isPanValid;

  const dm = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob.trim());
  const age = dm ? (Date.now() - new Date(+dm[3], +dm[2] - 1, +dm[1]).getTime()) / 31557600000 : 0;
  const isDobValid = !!dm && age >= 18 && age < 110;
  const isDobBad = dob.length === 10 && !isDobValid;

  const isStep2Valid = isPanValid && isDobValid && isCitizen;
  const isAccMatch = accNumber.length >= 9 && accNumber === accNumberConfirm;
  const isIfscValid = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.trim());
  const isStep5Valid = isAccMatch && isIfscValid && bankDone;
  const isStep6Valid = declPep && declOwnFunds && declRisk;

  // Navigation between steps
  const goToStep = (s: number) => {
    setStep(s);
    setMaxStep(prev => Math.max(prev, s));
  };

  const nextStep = () => {
    const n = Math.min(7, step + 1);
    setStep(n);
    setMaxStep(prev => Math.max(prev, n));
  };

  // Actions
  const handleDigiLocker = () => {
    setAadhaarBusy(true);
    setTimeout(() => {
      setAadhaarBusy(false);
      setAadhaarDone(true);
    }, 1200);
  };

  const handleSendAadhaarOtp = () => {
    if (aadhaarNumber.replace(/\D/g, '').length === 12) {
      setAadhaarOtpSent(true);
    }
  };

  const handleTakeSelfie = () => {
    setSelfieBusy(true);
    setSelfieDone(false);
    setTimeout(() => {
      setSelfieBusy(false);
      setSelfieDone(true);
    }, 1400);
  };

  const handleVerifyBank = () => {
    if (!isAccMatch || !isIfscValid) return;
    setBankBusy(true);
    setTimeout(() => {
      setBankBusy(false);
      setBankDone(true);
    }, 1300);
  };

  const handleSubmitKyc = () => {
    if (!finalConsent) return;
    setKycStatus('submitted');
    setKycPhase(1);
    setTimeout(() => {
      setKycPhase(2);
      setTimeout(() => {
        setKycStatus('fix');
        setStep(4);
        setSelfieDone(false);
      }, 2200);
    }, 1800);
  };

  // Theme colors
  const bg = isDark ? '#0D0E10' : '#FFFFFF';
  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const cardSubtleBg = isDark ? '#1C1D21' : '#FAFAFA';
  const textPrimary = isDark ? '#F2F3F5' : '#16171B';
  const textSecondary = isDark ? '#A2A6B0' : '#555A65';
  const textMuted = isDark ? '#71747A' : '#71747A';
  const border = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.14)';
  const borderSubtle = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(22, 23, 27, 0.08)';
  const accent = '#3E63DD';
  const posGreen = isDark ? '#00BD84' : '#00875F';
  const posSoft = isDark ? 'rgba(0, 189, 132, 0.14)' : 'rgba(0, 135, 95, 0.10)';
  const warnColor = isDark ? '#F5A524' : '#B26B00';
  const warnSoft = isDark ? 'rgba(245, 165, 36, 0.14)' : 'rgba(178, 107, 0, 0.12)';
  const negRed = isDark ? '#F24E53' : '#D6343A';
  const negSoft = isDark ? 'rgba(242, 78, 83, 0.14)' : 'rgba(214, 52, 58, 0.09)';
  const inputBg = isDark ? '#1C1D21' : '#FAFAFA';
  const btnSecondaryBg = isDark ? '#26252A' : '#F1F1F2';
  const btnDisabledBg = isDark ? '#26252A' : '#E6E6E8';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <ArrowLeft size={20} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Verification (KYC)</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContainer, { paddingBottom: insets.bottom + 40 }]}>

        {/* Banner Title & Subtitle */}
        <View style={styles.titleSection}>
          <Text style={[styles.mainHeading, { color: textPrimary }]}>Verify your identity</Text>
          <Text style={[styles.mainSubHeading, { color: textSecondary }]}>
            Indian law (PMLA, FIU-IND) requires this before you deposit, trade or withdraw.
          </Text>
        </View>

        {/* Segmented Switcher (Individual vs Company) */}
        {kycStatus !== 'verified' && (
          <View style={[styles.tabSegmentContainer, { backgroundColor: isDark ? '#1C1D21' : '#FAFAFA', borderColor: border }]}>
            <TouchableOpacity
              style={[
                styles.tabSegmentBtn,
                kycType === 'ind' && [styles.tabSegmentBtnActive, { backgroundColor: isDark ? '#26252A' : '#FFFFFF' }],
              ]}
              activeOpacity={0.8}
              onPress={() => setKycType('ind')}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text
                style={[
                  styles.tabSegmentText,
                  { color: kycType === 'ind' ? textPrimary : textSecondary },
                  kycType === 'ind' && { fontWeight: '600' },
                ]}>
                Individual
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabSegmentBtn,
                kycType === 'biz' && [styles.tabSegmentBtnActive, { backgroundColor: isDark ? '#26252A' : '#FFFFFF' }],
              ]}
              activeOpacity={0.8}
              onPress={() => setKycType('biz')}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text
                style={[
                  styles.tabSegmentText,
                  { color: kycType === 'biz' ? textPrimary : textSecondary },
                  kycType === 'biz' && { fontWeight: '600' },
                ]}>
                Company, LLP or trust
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ----------------- COMPANY / BIZ TAB ----------------- */}
        {kycType === 'biz' && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={[styles.stepTag, { color: textMuted }]}>BUSINESS ACCOUNTS</Text>
            <Text style={[styles.cardHeading, { color: textPrimary }]}>
              Verify a company, LLP, partnership, trust or HUF
            </Text>
            <Text style={[styles.cardSubText, { color: textSecondary }]}>
              Takes 1–2 working days. A named authorised person completes their own individual KYC first.
            </Text>

            <View style={[styles.docListCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
              {BIZ_DOCS.map((doc, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.docRow,
                    idx < BIZ_DOCS.length - 1 && { borderBottomColor: borderSubtle, borderBottomWidth: 1 },
                  ]}>
                  <View style={[styles.docNumberCircle, { backgroundColor: isDark ? '#27282E' : '#E8EAEE' }]}>
                    <Text style={[styles.docNumberText, { color: textPrimary }]}>{idx + 1}</Text>
                  </View>
                  <Text style={[styles.docText, { color: textPrimary }]}>{doc}</Text>
                </View>
              ))}
            </View>

            {!bizSent ? (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: accent }]}
                activeOpacity={0.85}
                onPress={() => setBizSent(true)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.primaryBtnText}>Request a secure upload link</Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.verifiedCard, { backgroundColor: posSoft, borderColor: posGreen }]}>
                <MailCheck size={18} color={posGreen} style={{ marginRight: 8, marginTop: 1 }} />
                <Text style={[styles.verifiedCardText, { color: textPrimary }]}>
                  Link sent to <Text style={{ fontWeight: '600' }}>ra••••@gmail.com</Text>. It stays valid for 7 days.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* ----------------- INDIVIDUAL TAB ----------------- */}
        {kycType === 'ind' && (kycStatus === 'none' || kycStatus === 'fix') && (
          <View>
            {/* Vertical Steps Card matching Figma / HTML */}
            <View style={[styles.verticalStepsCard, { backgroundColor: cardBg, borderColor: border }]}>
              {STEP_NAMES.map((name, i) => {
                const stepNum = i + 1;
                const isFix = kycStatus === 'fix';
                const isActive = isFix ? stepNum === 4 : step === stepNum;
                const isDone = isFix ? stepNum !== 4 : stepNum < maxStep || stepNum < step;
                return (
                  <TouchableOpacity
                    key={name}
                    style={[
                      styles.verticalStepRow,
                      isActive && [
                        styles.verticalStepRowActive,
                        { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)' },
                      ],
                    ]}
                    activeOpacity={0.7}
                    onPress={() => goToStep(stepNum)}>
                    <View
                      style={[
                        styles.verticalStepCircle,
                        isActive && { backgroundColor: accent },
                        !isActive && isDone && { backgroundColor: isDark ? 'rgba(0, 189, 132, 0.16)' : 'rgba(0, 135, 95, 0.14)' },
                        !isActive && !isDone && { backgroundColor: isDark ? '#27282E' : '#E4E6EB' },
                      ]}>
                      {isDone && !isActive ? (
                        <Check size={12} color={posGreen} strokeWidth={2.5} />
                      ) : (
                        <Text
                          style={[
                            styles.verticalStepCircleText,
                            { color: isActive ? '#FFFFFF' : textMuted },
                          ]}>
                          {stepNum}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.verticalStepLabel,
                        { color: isActive ? textPrimary : isDone ? textPrimary : textSecondary },
                        isActive && { fontWeight: '600' },
                      ]}>
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <Text style={[styles.stepperFootnote, { color: textMuted }]}>
                Progress saves as you go. You can leave and come back.
              </Text>
            </View>

            {/* STEP 1: Before you start */}
            {step === 1 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 1 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>Before you start</Text>
                <Text style={[styles.cardSubText, { color: textSecondary }]}>
                  It takes about 2 minutes. Keep these ready — we check everything instantly.
                </Text>

                {/* 2x2 Ready Cards Grid */}
                <View style={styles.grid2x2}>
                  <View style={[styles.gridCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                    <CreditCard size={20} color={accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.gridCardTitle, { color: textPrimary }]}>PAN card</Text>
                    <Text style={[styles.gridCardSub, { color: textMuted }]}>Number and date of birth</Text>
                  </View>

                  <View style={[styles.gridCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                    <Fingerprint size={20} color={accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.gridCardTitle, { color: textPrimary }]}>Aadhaar</Text>
                    <Text style={[styles.gridCardSub, { color: textMuted }]}>Via DigiLocker or OTP</Text>
                  </View>

                  <View style={[styles.gridCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                    <Camera size={20} color={accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.gridCardTitle, { color: textPrimary }]}>A selfie</Text>
                    <Text style={[styles.gridCardSub, { color: textMuted }]}>Good light, no cap or glasses</Text>
                  </View>

                  <View style={[styles.gridCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                    <Landmark size={20} color={accent} style={{ marginBottom: 6 }} />
                    <Text style={[styles.gridCardTitle, { color: textPrimary }]}>Bank account</Text>
                    <Text style={[styles.gridCardSub, { color: textMuted }]}>In your own name</Text>
                  </View>
                </View>

                {/* Encryption Security Footnote */}
                <View style={[styles.securityNote, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                  <Lock size={15} color={textMuted} style={{ marginRight: 8, marginTop: 1 }} />
                  <Text style={[styles.securityNoteText, { color: textSecondary }]}>
                    Your documents are encrypted and shared only with FIU-IND when the law requires it.
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: accent }]}
                  activeOpacity={0.85}
                  onPress={() => {
                    setStep(2);
                    setMaxStep(prev => Math.max(prev, 2));
                  }}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.primaryBtnText}>Start verification</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 2: Your PAN */}
            {step === 2 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 2 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>Your PAN</Text>

                {/* PAN Number Input */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>PAN number</Text>
                  <View
                    style={[
                      styles.textInputBox,
                      { backgroundColor: inputBg, borderColor: isPanBad ? negRed : isPanValid ? posGreen : border },
                    ]}>
                    <TextInput
                      style={[styles.textInput, { color: textPrimary, letterSpacing: 1 }]}
                      value={pan}
                      onChangeText={val => setPan(val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                      placeholder="ABCDE1234F"
                      placeholderTextColor={textMuted}
                      autoCapitalize="characters"
                      maxLength={10}
                    />
                    {isPanValid && <Check size={16} color={posGreen} />}
                  </View>
                  <Text style={[styles.inputHint, { color: isPanBad ? negRed : textMuted }]}>
                    {isPanBad
                      ? "That doesn't look like a PAN. It's 5 letters, 4 numbers, then 1 letter."
                      : '10 characters, as printed on your card.'}
                  </Text>
                </View>

                {/* Verified Name on PAN Banner */}
                {isPanValid && (
                  <View style={[styles.verifiedCard, { backgroundColor: posSoft, borderColor: posGreen }]}>
                    <CheckCircle2 size={16} color={posGreen} style={{ marginRight: 8, marginTop: 1 }} />
                    <Text style={[styles.verifiedCardText, { color: textPrimary }]}>
                      Name on PAN: <Text style={{ fontWeight: '600' }}>RAHUL SHARMA</Text> · PAN is active and linked to Aadhaar.
                    </Text>
                  </View>
                )}

                {/* Date of Birth Input */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Date of birth</Text>
                  <View
                    style={[
                      styles.textInputBox,
                      { backgroundColor: inputBg, borderColor: isDobBad ? negRed : border },
                    ]}>
                    <TextInput
                      style={[styles.textInput, { color: textPrimary }]}
                      value={dob}
                      onChangeText={val => {
                        let clean = val.replace(/\D/g, '').slice(0, 8);
                        if (clean.length > 4) {
                          clean = clean.slice(0, 2) + '/' + clean.slice(2, 4) + '/' + clean.slice(4);
                        } else if (clean.length > 2) {
                          clean = clean.slice(0, 2) + '/' + clean.slice(2);
                        }
                        setDob(clean);
                      }}
                      placeholder="DD/MM/YYYY"
                      placeholderTextColor={textMuted}
                      keyboardType="numeric"
                      maxLength={10}
                    />
                  </View>
                  <Text style={[styles.inputHint, { color: isDobBad ? negRed : textMuted }]}>
                    {isDobBad
                      ? 'You must be 18 or older, with a valid date (DD/MM/YYYY).'
                      : 'You must be 18 or older.'}
                  </Text>
                </View>

                {/* Citizen Checkbox */}
                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => setIsCitizen(!isCitizen)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.checkboxBox,
                      isCitizen && { backgroundColor: accent, borderColor: accent },
                      !isCitizen && { borderColor: border, backgroundColor: isDark ? '#1E1F24' : '#FFFFFF' },
                    ]}>
                    {isCitizen && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkboxText, { color: textPrimary }]}>
                    I am an Indian citizen and tax resident of India.
                  </Text>
                </TouchableOpacity>

                {/* Continue CTA */}
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: isStep2Valid ? accent : btnDisabledBg },
                  ]}
                  disabled={!isStep2Valid}
                  activeOpacity={0.85}
                  onPress={nextStep}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.primaryBtnText, !isStep2Valid && { color: textMuted }]}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 3: Your Aadhaar */}
            {step === 3 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 3 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>Your Aadhaar</Text>

                {/* Method selector tabs */}
                <View style={styles.aadhaarChoiceRow}>
                  <TouchableOpacity
                    style={[
                      styles.aadhaarChoiceBtn,
                      { backgroundColor: cardSubtleBg, borderColor: aadhaarMethod === 'digi' ? accent : borderSubtle },
                      aadhaarMethod === 'digi' && { borderWidth: 1.5 },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setAadhaarMethod('digi')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.aadhaarChoiceTitle, { color: textPrimary }]}>DigiLocker</Text>
                    <Text style={[styles.aadhaarChoiceSub, { color: textMuted }]}>
                      Fastest · no Aadhaar number to type
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.aadhaarChoiceBtn,
                      { backgroundColor: cardSubtleBg, borderColor: aadhaarMethod === 'otp' ? accent : borderSubtle },
                      aadhaarMethod === 'otp' && { borderWidth: 1.5 },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setAadhaarMethod('otp')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.aadhaarChoiceTitle, { color: textPrimary }]}>Aadhaar OTP</Text>
                    <Text style={[styles.aadhaarChoiceSub, { color: textMuted }]}>
                      OTP to your Aadhaar-linked mobile
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* DigiLocker Sub-form */}
                {aadhaarMethod === 'digi' && (
                  <View style={{ gap: 12 }}>
                    <Text style={[styles.cardSubText, { color: textSecondary }]}>
                      You’ll sign in to DigiLocker and allow Moon Exchange to read your Aadhaar once.
                    </Text>

                    {!aadhaarDone && (
                      <TouchableOpacity
                        style={[styles.secondaryActionBtn, { borderColor: border, backgroundColor: cardSubtleBg }]}
                        activeOpacity={0.8}
                        disabled={aadhaarBusy}
                        onPress={handleDigiLocker}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        {aadhaarBusy ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <ActivityIndicator size="small" color={accent} style={{ marginRight: 8 }} />
                            <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>
                              Connecting to DigiLocker…
                            </Text>
                          </View>
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>
                              Continue with DigiLocker
                            </Text>
                            <ExternalLink size={14} color={textPrimary} style={{ marginLeft: 6 }} />
                          </View>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {/* Aadhaar OTP Sub-form */}
                {aadhaarMethod === 'otp' && (
                  <View style={{ gap: 12 }}>
                    <View style={styles.inputGroup}>
                      <Text style={[styles.inputLabel, { color: textSecondary }]}>Aadhaar number</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <View style={[styles.textInputBox, { flex: 1, backgroundColor: inputBg, borderColor: border }]}>
                          <TextInput
                            style={[styles.textInput, { color: textPrimary, letterSpacing: 1.5 }]}
                            value={aadhaarNumber}
                            onChangeText={val => {
                              const clean = val.replace(/\D/g, '').slice(0, 12);
                              const spaced = clean.replace(/(\d{4})(?=\d)/g, '$1 ');
                              setAadhaarNumber(spaced);
                            }}
                            placeholder="1234 5678 9012"
                            placeholderTextColor={textMuted}
                            keyboardType="numeric"
                          />
                        </View>
                        <TouchableOpacity
                          style={[
                            styles.sendOtpBtn,
                            {
                              backgroundColor:
                                aadhaarNumber.replace(/\D/g, '').length === 12
                                  ? accent
                                  : isDark
                                    ? '#27282E'
                                    : '#D8DAE0',
                            },
                          ]}
                          disabled={aadhaarNumber.replace(/\D/g, '').length !== 12}
                          onPress={handleSendAadhaarOtp}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text style={styles.sendOtpBtnText}>Send OTP</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {aadhaarOtpSent && (
                      <View style={styles.inputGroup}>
                        <Text style={[styles.inputLabel, { color: textSecondary }]}>6-digit OTP</Text>
                        <View style={[styles.textInputBox, { backgroundColor: inputBg, borderColor: border }]}>
                          <TextInput
                            style={[styles.textInput, { color: textPrimary, letterSpacing: 4 }]}
                            value={aadhaarOtp}
                            onChangeText={val => {
                              const clean = val.replace(/\D/g, '').slice(0, 6);
                              setAadhaarOtp(clean);
                              if (clean.length === 6) {
                                setAadhaarDone(true);
                              }
                            }}
                            placeholder="••••••"
                            placeholderTextColor={textMuted}
                            keyboardType="numeric"
                            maxLength={6}
                          />
                        </View>
                      </View>
                    )}
                  </View>
                )}

                {/* Verified Aadhaar Card */}
                {aadhaarDone && (
                  <View style={[styles.verifiedCard, { backgroundColor: posSoft, borderColor: posGreen }]}>
                    <CheckCircle2 size={16} color={posGreen} style={{ marginRight: 8, marginTop: 1 }} />
                    <Text style={[styles.verifiedCardText, { color: textPrimary }]}>
                      <Text style={{ fontWeight: '600' }}>RAHUL SHARMA</Text> · born 14/02/1994 · Flat 302, Silver Oak, Baner, Pune 411045 · Name matches PAN. Aadhaar saved as{' '}
                      {aadhaarMethod === 'otp' ? 'XXXX XXXX ' + (aadhaarNumber.replace(/\D/g, '').slice(8) || '7210') : 'XXXX XXXX 7210'}.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: aadhaarDone ? accent : btnDisabledBg },
                  ]}
                  disabled={!aadhaarDone}
                  activeOpacity={0.85}
                  onPress={nextStep}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.primaryBtnText, !aadhaarDone && { color: textMuted }]}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 4: Take a selfie */}
            {step === 4 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                {kycStatus === 'fix' ? (
                  <>
                    <Text style={[styles.stepTag, { color: negRed }]}>ONE THING TO FIX</Text>
                    <Text style={[styles.cardHeading, { color: textPrimary }]}>Your selfie was too dark</Text>
                    <Text style={[styles.cardSubText, { color: textSecondary }]}>
                      Everything else passed and is saved. Retake only the selfie, in brighter light, facing a window.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.stepTag, { color: textMuted }]}>STEP 4 OF 7</Text>
                    <Text style={[styles.cardHeading, { color: textPrimary }]}>Take a selfie</Text>
                  </>
                )}

                {/* Camera View Area Mockup */}
                <View style={[styles.cameraFrame, { backgroundColor: '#090A0C', borderColor: borderSubtle }]}>
                  {/* Oval silhouette */}
                  <View
                    style={[
                      styles.ovalSilhouette,
                      {
                        borderColor: selfieDone ? posGreen : accent,
                        borderStyle: selfieDone ? 'solid' : 'dashed',
                      },
                    ]}>
                    {selfieDone && (
                      <View style={[styles.selfieSuccessPop, { backgroundColor: posGreen }]}>
                        <Check size={24} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                    {selfieBusy && <ActivityIndicator size="large" color={accent} />}
                  </View>

                  <Text style={[styles.cameraStatusText, { color: '#A2A6B0' }]}>
                    {selfieBusy
                      ? 'Hold still…'
                      : selfieDone
                        ? 'Looks good · face matched with Aadhaar photo'
                        : 'Fit your face in the oval · good light · no cap or glasses'}
                  </Text>
                </View>

                {/* Buttons row */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    style={[
                      styles.secondaryActionBtn,
                      { flex: 1, borderColor: border, backgroundColor: cardSubtleBg },
                    ]}
                    activeOpacity={0.8}
                    disabled={selfieBusy}
                    onPress={handleTakeSelfie}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Camera size={16} color={textPrimary} style={{ marginRight: 6 }} />
                    <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>
                      {selfieDone ? 'Retake' : 'Take selfie'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      { flex: 1, backgroundColor: selfieDone ? accent : btnDisabledBg },
                    ]}
                    disabled={!selfieDone}
                    activeOpacity={0.85}
                    onPress={() => {
                      if (!selfieDone) return;
                      if (kycStatus === 'fix') {
                        setKycStatus('verified');
                      } else {
                        nextStep();
                      }
                    }}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.primaryBtnText, !selfieDone && { color: textMuted }]}>Continue</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.inputHint, { color: textMuted, marginTop: 4 }]}>
                  The camera only turns on while this step is open. On a laptop with no camera, we’ll text you a link to finish on your phone.
                </Text>
              </View>
            )}

            {/* STEP 5: Your bank account */}
            {step === 5 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 5 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>Your bank account</Text>
                <Text style={[styles.cardSubText, { color: textSecondary }]}>
                  You’ll deposit from and withdraw to this account. It must be in your name.
                </Text>

                {/* Account Number */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Account number</Text>
                  <View style={[styles.textInputBox, { backgroundColor: inputBg, borderColor: border }]}>
                    <TextInput
                      style={[styles.textInput, { color: textPrimary }]}
                      value={accNumber}
                      onChangeText={val => setAccNumber(val.replace(/\D/g, ''))}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Re-enter Account Number */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Re-enter account number</Text>
                  <View
                    style={[
                      styles.textInputBox,
                      {
                        backgroundColor: inputBg,
                        borderColor: isAccMatch ? posGreen : accNumberConfirm.length >= accNumber.length ? negRed : border,
                      },
                    ]}>
                    <TextInput
                      style={[styles.textInput, { color: textPrimary }]}
                      value={accNumberConfirm}
                      onChangeText={val => setAccNumberConfirm(val.replace(/\D/g, ''))}
                      keyboardType="numeric"
                    />
                    {isAccMatch && <Check size={16} color={posGreen} />}
                  </View>
                  <Text
                    style={[
                      styles.inputHint,
                      {
                        color: isAccMatch
                          ? posGreen
                          : accNumberConfirm.length >= accNumber.length
                            ? negRed
                            : textMuted,
                      },
                    ]}>
                    {isAccMatch
                      ? 'Account numbers match.'
                      : accNumberConfirm.length >= accNumber.length
                        ? "Account numbers don't match."
                        : 'Type it again to avoid mistakes.'}
                  </Text>
                </View>

                {/* IFSC */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>IFSC</Text>
                  <View style={[styles.textInputBox, { backgroundColor: inputBg, borderColor: border }]}>
                    <TextInput
                      style={[styles.textInput, { color: textPrimary, letterSpacing: 0.5 }]}
                      value={ifsc}
                      onChangeText={val => setIfsc(val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))}
                      maxLength={11}
                      autoCapitalize="characters"
                    />
                  </View>
                  <Text style={[styles.inputHint, { color: textMuted }]}>
                    11 characters. It’s on your cheque book or bank app.
                  </Text>
                </View>

                {/* Verify with ₹1 Button */}
                <TouchableOpacity
                  style={[
                    styles.secondaryActionBtn,
                    { borderColor: border, backgroundColor: cardSubtleBg },
                  ]}
                  activeOpacity={0.8}
                  disabled={!isAccMatch || !isIfscValid || bankBusy}
                  onPress={handleVerifyBank}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  {bankBusy ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <ActivityIndicator size="small" color={accent} style={{ marginRight: 8 }} />
                      <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>Sending ₹1…</Text>
                    </View>
                  ) : (
                    <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>
                      {bankDone ? 'Verified with ₹1' : 'Verify with ₹1'}
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Bank Verified Banner */}
                {bankDone && (
                  <View style={[styles.verifiedCard, { backgroundColor: posSoft, borderColor: posGreen }]}>
                    <CheckCircle2 size={16} color={posGreen} style={{ marginRight: 8, marginTop: 1 }} />
                    <Text style={[styles.verifiedCardText, { color: textPrimary }]}>
                      We sent ₹1 to this account. Name at bank: <Text style={{ fontWeight: '600' }}>RAHUL SHARMA</Text>, matches your PAN.
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: isStep5Valid ? accent : btnDisabledBg },
                  ]}
                  disabled={!isStep5Valid}
                  activeOpacity={0.85}
                  onPress={nextStep}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.primaryBtnText, !isStep5Valid && { color: textMuted }]}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 6: A bit about you */}
            {step === 6 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 6 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>A bit about you</Text>
                <Text style={[styles.cardSubText, { color: textSecondary }]}>
                  Anti-money-laundering rules require these. They don’t affect what you can trade.
                </Text>

                {/* Occupation selector */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Occupation</Text>
                  <TouchableOpacity
                    style={[styles.selectBox, { backgroundColor: inputBg, borderColor: border }]}
                    activeOpacity={0.8}
                    onPress={() => setActivePicker(activePicker === 'occ' ? null : 'occ')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.selectText, { color: textPrimary }]}>{occupation}</Text>
                    <ChevronDown size={16} color={textMuted} />
                  </TouchableOpacity>
                  {activePicker === 'occ' && (
                    <View style={[styles.dropdownList, { backgroundColor: cardSubtleBg, borderColor: border }]}>
                      {OCCUPATIONS.map(item => (
                        <TouchableOpacity
                          key={item}
                          style={[
                            styles.dropdownItem,
                            occupation === item && { backgroundColor: isDark ? '#27282E' : '#E8EAEE' },
                          ]}
                          onPress={() => {
                            setOccupation(item);
                            setActivePicker(null);
                          }}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text
                            style={[
                              styles.dropdownItemText,
                              { color: textPrimary },
                              occupation === item && { fontWeight: '600', color: accent },
                            ]}>
                            {item}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                {/* Annual Income selector */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Annual income</Text>
                  <TouchableOpacity
                    style={[styles.selectBox, { backgroundColor: inputBg, borderColor: border }]}
                    activeOpacity={0.8}
                    onPress={() => setActivePicker(activePicker === 'inc' ? null : 'inc')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.selectText, { color: textPrimary }]}>{income}</Text>
                    <ChevronDown size={16} color={textMuted} />
                  </TouchableOpacity>
                  {activePicker === 'inc' && (
                    <View style={[styles.dropdownList, { backgroundColor: cardSubtleBg, borderColor: border }]}>
                      {INCOMES.map(item => (
                        <TouchableOpacity
                          key={item}
                          style={[
                            styles.dropdownItem,
                            income === item && { backgroundColor: isDark ? '#27282E' : '#E8EAEE' },
                          ]}
                          onPress={() => {
                            setIncome(item);
                            setActivePicker(null);
                          }}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text
                            style={[
                              styles.dropdownItemText,
                              { color: textPrimary },
                              income === item && { fontWeight: '600', color: accent },
                            ]}>
                            {item}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                {/* Main Source of Funds selector */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: textSecondary }]}>Main source of funds</Text>
                  <TouchableOpacity
                    style={[styles.selectBox, { backgroundColor: inputBg, borderColor: border }]}
                    activeOpacity={0.8}
                    onPress={() => setActivePicker(activePicker === 'src' ? null : 'src')}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={[styles.selectText, { color: textPrimary }]}>{sourceOfFunds}</Text>
                    <ChevronDown size={16} color={textMuted} />
                  </TouchableOpacity>
                  {activePicker === 'src' && (
                    <View style={[styles.dropdownList, { backgroundColor: cardSubtleBg, borderColor: border }]}>
                      {SOURCES.map(item => (
                        <TouchableOpacity
                          key={item}
                          style={[
                            styles.dropdownItem,
                            sourceOfFunds === item && { backgroundColor: isDark ? '#27282E' : '#E8EAEE' },
                          ]}
                          onPress={() => {
                            setSourceOfFunds(item);
                            setActivePicker(null);
                          }}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          <Text
                            style={[
                              styles.dropdownItemText,
                              { color: textPrimary },
                              sourceOfFunds === item && { fontWeight: '600', color: accent },
                            ]}>
                            {item}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                {/* 3 Declarations Checkboxes */}
                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => setDeclPep(!declPep)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.checkboxBox,
                      declPep && { backgroundColor: accent, borderColor: accent },
                      !declPep && { borderColor: border, backgroundColor: isDark ? '#1E1F24' : '#FFFFFF' },
                    ]}>
                    {declPep && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkboxText, { color: textPrimary }]}>
                    I’m not a politically exposed person (PEP), or a relative or close associate of one.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => setDeclOwnFunds(!declOwnFunds)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.checkboxBox,
                      declOwnFunds && { backgroundColor: accent, borderColor: accent },
                      !declOwnFunds && { borderColor: border, backgroundColor: isDark ? '#1E1F24' : '#FFFFFF' },
                    ]}>
                    {declOwnFunds && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkboxText, { color: textPrimary }]}>
                    I’ll trade only with my own money, for myself.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => setDeclRisk(!declRisk)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.checkboxBox,
                      declRisk && { backgroundColor: accent, borderColor: accent },
                      !declRisk && { borderColor: border, backgroundColor: isDark ? '#1E1F24' : '#FFFFFF' },
                    ]}>
                    {declRisk && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkboxText, { color: textPrimary }]}>
                    I understand crypto products are unregulated and can be highly risky. There may be no regulatory recourse for any loss.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: isStep6Valid ? accent : btnDisabledBg },
                  ]}
                  disabled={!isStep6Valid}
                  activeOpacity={0.85}
                  onPress={nextStep}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.primaryBtnText, !isStep6Valid && { color: textMuted }]}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 7: Check and submit */}
            {step === 7 && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
                <Text style={[styles.stepTag, { color: textMuted }]}>STEP 7 OF 7</Text>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>Check and submit</Text>

                {/* Review table */}
                <View style={[styles.reviewCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
                  {[
                    { label: 'Name', value: 'RAHUL SHARMA', targetStep: 2 },
                    { label: 'PAN', value: pan.slice(0, 5) + '••••' + pan.slice(-1), targetStep: 2 },
                    { label: 'Date of birth', value: dob, targetStep: 2 },
                    {
                      label: 'Aadhaar',
                      value:
                        aadhaarMethod === 'otp'
                          ? 'XXXX XXXX ' + (aadhaarNumber.replace(/\D/g, '').slice(8) || '7210') + ' · via OTP'
                          : 'XXXX XXXX 7210 · via DigiLocker',
                      targetStep: 3,
                    },
                    { label: 'Selfie', value: 'Matched with Aadhaar photo', targetStep: 4 },
                    {
                      label: 'Bank',
                      value: ifsc.slice(0, 4) + ' ••' + accNumber.slice(-4) + ' · name matches PAN',
                      targetStep: 5,
                    },
                    { label: 'Occupation', value: `${occupation} · ${income} · ${sourceOfFunds}`, targetStep: 6 },
                  ].map((row, idx, arr) => (
                    <View
                      key={row.label}
                      style={[
                        styles.reviewRow,
                        idx < arr.length - 1 && { borderBottomColor: borderSubtle, borderBottomWidth: 1 },
                      ]}>
                      <Text style={[styles.reviewLabel, { color: textSecondary }]}>{row.label}</Text>
                      <Text style={[styles.reviewValue, { color: textPrimary }]}>{row.value}</Text>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setStep(row.targetStep)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={[styles.reviewEditLink, { color: accent }]}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                {/* Consent checkbox */}
                <TouchableOpacity
                  style={styles.checkboxRow}
                  activeOpacity={0.8}
                  onPress={() => setFinalConsent(!finalConsent)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <View
                    style={[
                      styles.checkboxBox,
                      finalConsent && { backgroundColor: accent, borderColor: accent },
                      !finalConsent && { borderColor: border, backgroundColor: isDark ? '#1E1F24' : '#FFFFFF' },
                    ]}>
                    {finalConsent && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={[styles.checkboxText, { color: textPrimary }]}>
                    I confirm these details are true. Moon Exchange may share them with FIU-IND when the law requires it.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: finalConsent ? accent : btnDisabledBg },
                  ]}
                  disabled={!finalConsent}
                  activeOpacity={0.85}
                  onPress={handleSubmitKyc}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={[styles.primaryBtnText, !finalConsent && { color: textMuted }]}>
                    Submit for verification
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* ----------------- SUBMITTED / IN REVIEW STATE ----------------- */}
        {kycType === 'ind' && kycStatus === 'submitted' && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={[styles.stepTag, { color: posGreen }]}>SUBMITTED</Text>
            <Text style={[styles.cardHeading, { color: textPrimary }]}>We’re checking your details</Text>
            <Text style={[styles.cardSubText, { color: textSecondary }]}>
              Most checks finish in under 30 minutes. We’ll text and email you when it’s done.
            </Text>

            {/* Timeline */}
            <View style={[styles.timelineCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle }]}>
              {/* Item 1: Submitted */}
              <View style={styles.timelineItem}>
                <View style={[styles.timelineIconCircle, { backgroundColor: posSoft }]}>
                  <Check size={12} color={posGreen} strokeWidth={2.5} />
                </View>
                <View style={styles.timelineLine} />
                <View style={styles.timelineContent}>
                  <Text style={[styles.timelineTitle, { color: textPrimary }]}>Submitted</Text>
                  <Text style={[styles.timelineSub, { color: posGreen }]}>just now</Text>
                </View>
              </View>

              {/* Item 2: Auto checks */}
              <View style={styles.timelineItem}>
                <View style={[styles.timelineIconCircle, { backgroundColor: posSoft }]}>
                  <Check size={12} color={posGreen} strokeWidth={2.5} />
                </View>
                <View style={styles.timelineLine} />
                <View style={styles.timelineContent}>
                  <Text style={[styles.timelineTitle, { color: textPrimary }]}>
                    Automatic checks · PAN, Aadhaar, selfie, bank
                  </Text>
                  <Text style={[styles.timelineSub, { color: posGreen }]}>passed</Text>
                </View>
              </View>

              {/* Item 3: Compliance review */}
              <View style={styles.timelineItem}>
                <View style={[styles.timelineIconCircle, { backgroundColor: warnSoft }]}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: warnColor }} />
                </View>
                <View style={styles.timelineLine} />
                <View style={styles.timelineContent}>
                  <Text style={[styles.timelineTitle, { color: textPrimary }]}>Compliance review</Text>
                  <Text style={[styles.timelineSub, { color: textMuted }]}>usually under 30 min</Text>
                </View>
              </View>

              {/* Item 4: Verified */}
              <View style={[styles.timelineItem, { paddingBottom: 0 }]}>
                <View style={[styles.timelineIconCircle, { backgroundColor: isDark ? '#27282E' : '#E8EAEE' }]}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: textMuted }} />
                </View>
                <View style={styles.timelineContent}>
                  <Text style={[styles.timelineTitle, { color: textMuted }]}>Verified · deposits unlock</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 8 }]}
              activeOpacity={0.85}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={styles.primaryBtnText}>Explore markets meanwhile</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ----------------- FULLY VERIFIED STATE ----------------- */}
        {kycType === 'ind' && kycStatus === 'verified' && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.verifiedBigCircle, { backgroundColor: posSoft }]}>
                <Check size={22} color={posGreen} strokeWidth={3} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardHeading, { color: textPrimary }]}>You’re verified</Text>
                <Text style={[styles.cardSubText, { color: textMuted }]}>
                  Full KYC since 17 Oct 2026 · re-check due Oct 2028
                </Text>
              </View>
              <View style={[styles.verifiedBadge, { backgroundColor: posSoft, borderColor: posGreen }]}>
                <Text style={[styles.verifiedBadgeText, { color: posGreen }]}>Verified</Text>
              </View>
            </View>

            <View style={[styles.reviewCard, { backgroundColor: cardSubtleBg, borderColor: borderSubtle, marginTop: 14 }]}>
              {[
                { label: 'Name', value: 'RAHUL SHARMA' },
                { label: 'PAN', value: 'ABCPS••••F' },
                { label: 'Date of birth', value: '14/02/1994' },
                { label: 'Aadhaar', value: 'XXXX XXXX 7210 · via DigiLocker' },
                { label: 'Bank', value: 'HDFC ••5678 · name matches PAN' },
              ].map((row, idx, arr) => (
                <View
                  key={row.label}
                  style={[
                    styles.reviewRow,
                    idx < arr.length - 1 && { borderBottomColor: borderSubtle, borderBottomWidth: 1 },
                  ]}>
                  <Text style={[styles.reviewLabel, { color: textSecondary }]}>{row.label}</Text>
                  <Text style={[styles.reviewValue, { color: textPrimary }]}>{row.value}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.secondaryActionBtn, { borderColor: border, backgroundColor: cardSubtleBg, marginTop: 12 }]}
              activeOpacity={0.8}
              onPress={() => {
                setKycStatus('none');
                setStep(1);
                setMaxStep(1);
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={[styles.secondaryActionBtnText, { color: textPrimary }]}>Update details</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  scrollContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  titleSection: {
    marginBottom: 16,
  },
  mainHeading: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  mainSubHeading: {
    fontSize: 13,
    lineHeight: 18,
  },
  tabSegmentContainer: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    marginBottom: 16,
  },
  tabSegmentBtn: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSegmentBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabSegmentText: {
    fontSize: 13,
    fontWeight: '500',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    marginBottom: 16,
  },
  stepTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  cardSubText: {
    fontSize: 13,
    lineHeight: 18,
  },
  verticalStepsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    gap: 2,
    marginBottom: 16,
  },
  verticalStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 12,
  },
  verticalStepRowActive: {},
  verticalStepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalStepCircleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  verticalStepLabel: {
    fontSize: 13,
  },
  stepperFootnote: {
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
  },

  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '48.2%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  gridCardTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  gridCardSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  securityNoteText: {
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  textInputBox: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  inputHint: {
    fontSize: 11,
  },
  verifiedCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  verifiedCardText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxText: {
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  aadhaarChoiceRow: {
    gap: 10,
  },
  aadhaarChoiceBtn: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  aadhaarChoiceTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  aadhaarChoiceSub: {
    fontSize: 12,
  },
  sendOtpBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOtpBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cameraFrame: {
    height: 220,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  ovalSilhouette: {
    width: 110,
    height: 140,
    borderRadius: 55,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  selfieSuccessPop: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraStatusText: {
    position: 'absolute',
    bottom: 12,
    fontSize: 11.5,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  selectBox: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 13,
  },
  dropdownList: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 4,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownItemText: {
    fontSize: 13,
  },
  reviewCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  reviewLabel: {
    width: 90,
    fontSize: 12,
  },
  reviewValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
  },
  reviewEditLink: {
    fontSize: 12,
    fontWeight: '600',
  },
  timelineCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    position: 'relative',
    paddingBottom: 20,
  },
  timelineIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    zIndex: 2,
  },
  timelineLine: {
    position: 'absolute',
    top: 22,
    left: 10,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
  },
  timelineContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timelineTitle: {
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
  },
  timelineSub: {
    fontSize: 11,
    fontWeight: '500',
    marginLeft: 8,
  },
  verifiedBigCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  verifiedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  docListCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
  },
  docNumberCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docNumberText: {
    fontSize: 11,
    fontWeight: '600',
  },
  docText: {
    fontSize: 12.5,
    lineHeight: 17,
    flex: 1,
  },
});
