import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  Search,
  Rocket,
  BadgeCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChartCandlestick,
  Receipt,
  Lock,
  Copy,
  Trophy,
  Crown,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Paperclip,
  ExternalLink,
  X,
  Send,
  Check,
} from 'lucide-react-native';

interface CategoryItem {
  id: string;
  n: string;
  icon: any;
}

const CATEGORIES: CategoryItem[] = [
  { id: 'start', n: 'Getting started', icon: Rocket },
  { id: 'kyc', n: 'Account & KYC', icon: BadgeCheck },
  { id: 'deposits', n: 'Deposits', icon: ArrowDownToLine },
  { id: 'withdrawals', n: 'Withdrawals', icon: ArrowUpFromLine },
  { id: 'futures', n: 'Futures trading', icon: ChartCandlestick },
  { id: 'fees', n: 'Fees', icon: Receipt },
  { id: 'security', n: 'Security & 2FA', icon: Lock },
  { id: 'copy', n: 'Copy trading', icon: Copy },
  { id: 'contests', n: 'Competitions & rewards', icon: Trophy },
  { id: 'vip', n: 'VIP Club', icon: Crown },
];

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

const POPULAR_FAQS: FaqItem[] = [
  {
    id: 'f1',
    q: 'Why is my withdrawal pending?',
    a: 'INR withdrawals are processed via IMPS/NEFT within 15–30 minutes during bank working hours. Crypto withdrawals require standard blockchain network confirmations (usually 3–12 blocks) before funds reflect in your destination wallet.',
  },
  {
    id: 'f2',
    q: 'How is liquidation price calculated?',
    a: 'Liquidation price is calculated based on your entry price, chosen leverage, maintenance margin requirement (MMR), and initial margin. You can verify your exact liquidation price anytime in the order preview dialog and open positions tab.',
  },
  {
    id: 'f3',
    q: 'How do funding payments work?',
    a: 'Funding occurs every 8 hours (00:00, 08:00, 16:00 UTC). When the funding rate is positive, long positions pay shorts; when negative, shorts pay longs. Moon Exchange charges 0% commission on funding exchanges.',
  },
  {
    id: 'f4',
    q: 'How do I complete KYC?',
    a: 'Go to Profile → Verification (KYC). Submit your PAN card, Aadhaar number via DigiLocker OTP verification, and a 3-second live selfie check. Automated approval takes less than 2 minutes.',
  },
];

const ASK_CATEGORIES = [
  'Deposits',
  'Withdrawals',
  'Account verification',
  'Promotions / bonuses',
  'Trading platform',
  'Copy trading',
  'VIP Club',
  'Complaints',
  'Other',
];

export default function SupportScreen({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals state
  const [askModalVisible, setAskModalVisible] = useState(false);
  const [selectedAskCat, setSelectedAskCat] = useState('Deposits');
  const [askSubject, setAskSubject] = useState('');
  const [askDesc, setAskDesc] = useState('');
  const [askErr, setAskErr] = useState('');

  const askPillsScrollRef = useRef<any>(null);
  const askPillLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const handleSelectAskCat = (cat: string) => {
    setSelectedAskCat(cat);
    const layout = askPillLayouts.current[cat];
    if (layout && askPillsScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      askPillsScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'bot' | 'user'; text: string; time: string }>>([
    {
      sender: 'bot',
      text: 'Hello! I am Moon Support Assistant. How can we help you today?',
      time: 'Just now',
    },
  ]);

  const [categoryModal, setCategoryModal] = useState<CategoryItem | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return CATEGORIES;
    const q = searchQuery.toLowerCase();
    return CATEGORIES.filter((c) => c.n.toLowerCase().includes(q));
  }, [searchQuery]);

  const filteredFaqs = useMemo(() => {
    if (!searchQuery.trim()) return POPULAR_FAQS;
    const q = searchQuery.toLowerCase();
    return POPULAR_FAQS.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
  }, [searchQuery]);

  const handleSubmitQuestion = () => {
    if (!askSubject.trim()) {
      setAskErr('Please enter a subject.');
      return;
    }
    if (!askDesc.trim()) {
      setAskErr('Please describe your question.');
      return;
    }
    setAskModalVisible(false);
    setAskSubject('');
    setAskDesc('');
    setAskErr('');
    showToast('Question submitted · Ticket #MX-8921 opened');
  };

  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [
      ...prev,
      { sender: 'user', text: userMsg, time: 'Just now' },
    ]);
    setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: `Thank you for reaching out regarding "${userMsg.slice(0, 30)}...". A specialist will respond shortly.`,
          time: 'Just now',
        },
      ]);
    }, 800);
  };

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header: ← Help center */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help center</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(34, insets.bottom + 24) }]}>

        {/* Title: How can we help? */}
        <Text style={styles.mainHeading}>How can we help?</Text>

        {/* Search input box */}
        <View style={styles.searchBox}>
          <Search size={15} color={colors.text3 || '#71747A'} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search for answers"
            placeholderTextColor={colors.text3 || '#71747A'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <X size={15} color={colors.text3 || '#71747A'} />
            </TouchableOpacity>
          )}
        </View>

        {/* Subtitle */}
        <Text style={styles.subText}>Or choose a category below.</Text>

        {/* 2-Column Categories Grid */}
        <View style={styles.gridContainer}>
          {filteredCategories.map((cat) => {
            const IconComp = cat.icon;
            return (
              <TouchableOpacity
                key={cat.id}
                style={styles.categoryCard}
                activeOpacity={0.7}
                onPress={() => setCategoryModal(cat)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <IconComp size={16} color={isDark ? '#8DA4F0' : '#3E63DD'} strokeWidth={1.8} />
                <Text style={styles.categoryName} numberOfLines={1}>
                  {cat.n}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Section: Popular right now */}
        <Text style={styles.sectionTitle}>Popular right now</Text>

        <View style={styles.faqsList}>
          {filteredFaqs.map((faq) => {
            const isExpanded = expandedFaq === faq.id;
            return (
              <View key={faq.id} style={styles.faqItem}>
                <TouchableOpacity
                  style={styles.faqHeader}
                  activeOpacity={0.7}
                  onPress={() => setExpandedFaq(isExpanded ? null : faq.id)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.faqQuestion}>{faq.q}</Text>
                  {isExpanded ? (
                    <ChevronUp size={16} color={colors.text3 || '#71747A'} />
                  ) : (
                    <ChevronDown size={16} color={colors.text3 || '#71747A'} />
                  )}
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.faqAnswerContainer}>
                    <Text style={styles.faqAnswerText}>{faq.a}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* System Status Row */}
        <View style={styles.statusRow}>
          <View style={styles.statusLeft}>
            <View style={styles.statusPulseDot} />
            <Text style={styles.statusText}>All systems operational</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => showToast('Status: 100% operational')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.statusLinkText}>Status page ↗</Text>
          </TouchableOpacity>
        </View>

        {/* Still need help? */}
        <Text style={styles.sectionTitle}>Still need help?</Text>

        <View style={styles.helpActionsRow}>
          <TouchableOpacity
            style={styles.chatPrimaryBtn}
            activeOpacity={0.8}
            onPress={() => setChatModalVisible(true)}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <MessageCircle size={14} color="#FFFFFF" strokeWidth={2} style={{ marginRight: 6 }} />
            <Text style={styles.chatPrimaryBtnText}>Live chat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.askOutlineBtn}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('SubmitQuestionScreen')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.askOutlineBtnText}>Submit a question</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ========================================================================= */}
      {/* 1. SUBMIT A QUESTION BOTTOM SHEET MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={askModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAskModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetScrim}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setAskModalVisible(false)}
          />

          <View style={[styles.bottomSheetCard, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Submit a question</Text>
                <Text style={styles.sheetDesc}>Our support team typically replies within 1 hour.</Text>
              </View>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setAskModalVisible(false)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={16} color={colors.text2 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <View style={styles.sheetBody}>
                {/* Category Pills */}
                <Text style={styles.fieldSectionLabel}>SELECT CATEGORY</Text>
                <ScrollView
                  ref={askPillsScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillsScrollContent}
                  style={styles.pillsScrollView}>
                  {ASK_CATEGORIES.map((cat) => {
                    const isSel = selectedAskCat === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onLayout={(e) => {
                          askPillLayouts.current[cat] = e.nativeEvent.layout;
                        }}
                        style={[styles.catPillBtn, isSel && styles.catPillBtnActive]}
                        activeOpacity={0.7}
                        onPress={() => handleSelectAskCat(cat)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={[styles.catPillText, isSel && styles.catPillTextActive]}>
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Subject */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>Subject</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Short summary"
                    placeholderTextColor={colors.text3 || '#71747A'}
                    value={askSubject}
                    onChangeText={(txt) => {
                      setAskSubject(txt);
                      if (askErr) setAskErr('');
                    }}
                  />
                </View>

                {/* Describe question */}
                <View style={styles.inputGroup}>
                  <Text style={styles.fieldLabel}>Describe your question</Text>
                  <TextInput
                    style={[styles.textInput, styles.textAreaInput]}
                    placeholder="Tell us what happened…"
                    placeholderTextColor={colors.text3 || '#71747A'}
                    multiline
                    textAlignVertical="top"
                    value={askDesc}
                    onChangeText={(txt) => {
                      setAskDesc(txt);
                      if (askErr) setAskErr('');
                    }}
                  />
                </View>

                {/* Attach files button */}
                <TouchableOpacity
                  style={styles.attachBtn}
                  activeOpacity={0.7}
                  onPress={() => showToast('File picker opened')}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Paperclip size={14} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} style={{ marginRight: 6 }} />
                  <Text style={styles.attachBtnText}>Attach files (optional)</Text>
                </TouchableOpacity>

                {!!askErr && <Text style={styles.errorText}>{askErr}</Text>}

                {/* Submit button */}
                <TouchableOpacity
                  style={styles.submitBtn}
                  activeOpacity={0.8}
                  onPress={handleSubmitQuestion}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.submitBtnText}>Submit</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 2. LIVE CHAT BOTTOM SHEET MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={chatModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setChatModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetScrim}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setChatModalVisible(false)}
          />

          <View style={[styles.bottomSheetCard, { height: '80%', paddingBottom: Math.max(20, insets.bottom + 10) }]}>
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Live Support</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <View style={styles.statusPulseDot} />
                  <Text style={{ fontSize: 12, color: colors.pos || '#00BD84' }}>Online · Typically replies in 2m</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setChatModalVisible(false)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={16} color={colors.text2 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1, paddingVertical: 10 }}>
              {chatMessages.map((msg, i) => (
                <View
                  key={i}
                  style={[
                    styles.chatMsgBubble,
                    msg.sender === 'user' ? styles.chatMsgUser : styles.chatMsgBot,
                  ]}>
                  <Text
                    style={[
                      styles.chatMsgText,
                      msg.sender === 'user' && { color: '#FFFFFF' },
                    ]}>
                    {msg.text}
                  </Text>
                  <Text
                    style={[
                      styles.chatMsgTime,
                      msg.sender === 'user' && { color: 'rgba(255,255,255,0.7)' },
                    ]}>
                    {msg.time}
                  </Text>
                </View>
              ))}
            </ScrollView>

            {/* Chat Input Bar */}
            <View style={styles.chatInputRow}>
              <TextInput
                style={styles.chatTextInput}
                placeholder="Type your message..."
                placeholderTextColor={colors.text3 || '#71747A'}
                value={chatInput}
                onChangeText={setChatInput}
                onSubmitEditing={handleSendChat}
              />
              <TouchableOpacity
                style={styles.chatSendBtn}
                activeOpacity={0.8}
                onPress={handleSendChat}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Send size={15} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* 3. CATEGORY DETAILS BOTTOM SHEET MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={categoryModal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setCategoryModal(null)}>
        <View style={styles.sheetScrim}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setCategoryModal(null)}
          />

          <View style={[styles.bottomSheetCard, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>{categoryModal?.n}</Text>
                <Text style={styles.sheetDesc}>Frequently asked questions & step-by-step guides.</Text>
              </View>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setCategoryModal(null)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={16} color={colors.text2 || '#71747A'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetBody}>
              <Text style={{ fontSize: 13, color: colors.text2 || '#A2A6B0', lineHeight: 19 }}>
                Guides and documentation for {categoryModal?.n} are fully updated with the latest regulations, APIs, and exchange rules.
              </Text>

              <TouchableOpacity
                style={styles.chatPrimaryBtn}
                activeOpacity={0.8}
                onPress={() => {
                  setCategoryModal(null);
                  setChatModalVisible(true);
                }}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <MessageCircle size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.chatPrimaryBtnText}>Ask about {categoryModal?.n}</Text>
              </TouchableOpacity>
            </View>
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
      gap: 12,
    },

    mainHeading: {
      fontSize: 22,
      fontWeight: '600',
      letterSpacing: -0.4,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },

    searchBox: {
      height: 42,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#16171B' : '#FFFFFF',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      gap: 8,
    },
    searchIcon: {
      flexShrink: 0,
    },
    searchInput: {
      flex: 1,
      height: '100%',
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      paddingVertical: 0,
    },

    subText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: 2,
    },

    // 2-Column Grid
    gridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryCard: {
      width: '48.8%',
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#F5F6F8',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      gap: 8,
    },
    categoryName: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      flex: 1,
    },

    // Section Titles
    sectionTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      marginTop: 6,
    },

    // FAQs List
    faqsList: {
      gap: 0,
    },
    faqItem: {
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    faqHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      gap: 12,
    },
    faqQuestion: {
      fontSize: 13.5,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
      flex: 1,
    },
    faqAnswerContainer: {
      paddingBottom: 12,
      paddingTop: 2,
    },
    faqAnswerText: {
      fontSize: 12.5,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      lineHeight: 18,
    },

    // Status Row
    statusRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },
    statusLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statusPulseDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.pos || '#00BD84',
    },
    statusText: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },
    statusLinkText: {
      fontSize: 12,
      fontWeight: '500',
      color: '#1F69FF',
    },

    // Help Actions Row
    helpActionsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    chatPrimaryBtn: {
      flex: 1,
      height: 40,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 14,
    },
    chatPrimaryBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    askOutlineBtn: {
      flex: 1,
      height: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 14,
    },
    askOutlineBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },

    // Bottom Sheet Modals
    sheetScrim: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'flex-end',
    },
    bottomSheetCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      paddingHorizontal: 20,
      paddingTop: 12,
      gap: 14,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
    },
    sheetDragHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.2)',
      alignSelf: 'center',
      marginBottom: 8,
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    sheetTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    sheetDesc: {
      fontSize: 12.5,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      marginTop: 2,
    },
    sheetCloseBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    sheetBody: {
      gap: 12,
      paddingBottom: 8,
    },

    // Question Modal Details
    fieldSectionLabel: {
      fontSize: 10.5,
      fontWeight: '600',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      marginTop: 4,
    },
    pillsScrollView: {
      marginHorizontal: -20,
    },
    pillsScrollContent: {
      paddingHorizontal: 20,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    catPillBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: 'transparent',
      justifyContent: 'center',
      alignItems: 'center',
    },
    catPillBtnActive: {
      borderColor: isDark ? '#FFFFFF' : '#16171B',
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
    },
    catPillText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },
    catPillTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '600',
    },

    inputGroup: {
      gap: 6,
    },
    fieldLabel: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
    },
    textInput: {
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
      paddingHorizontal: 14,
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    textAreaInput: {
      height: 100,
      paddingTop: 10,
    },
    attachBtn: {
      height: 38,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    attachBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    errorText: {
      fontSize: 12,
      color: '#FF4757',
    },
    submitBtn: {
      height: 46,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 4,
    },
    submitBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#FFFFFF',
    },

    // Chat Styles
    chatMsgBubble: {
      padding: 12,
      borderRadius: 12,
      marginBottom: 8,
      maxWidth: '82%',
    },
    chatMsgBot: {
      alignSelf: 'flex-start',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F0F1F3',
    },
    chatMsgUser: {
      alignSelf: 'flex-end',
      backgroundColor: '#1F69FF',
    },
    chatMsgText: {
      fontSize: 13.5,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      lineHeight: 18,
    },
    chatMsgTime: {
      fontSize: 10,
      color: colors.text3 || '#71747A',
      marginTop: 4,
      alignSelf: 'flex-end',
    },
    chatInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    chatTextInput: {
      flex: 1,
      height: 42,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF',
      paddingHorizontal: 12,
      fontSize: 13.5,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    chatSendBtn: {
      width: 42,
      height: 42,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      justifyContent: 'center',
      alignItems: 'center',
    },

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