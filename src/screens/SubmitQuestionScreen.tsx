import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  Paperclip,
  Check,
  CheckCircle2,
  X,
  FileText,
  Moon,
  Sun,
} from 'lucide-react-native';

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

export default function SubmitQuestionScreen({ navigation, route }: any) {
  const { colors, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const initialCat = route?.params?.initialCategory || 'Deposits';
  const [selectedCat, setSelectedCat] = useState<string>(initialCat);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState('');

  const pillsScrollRef = useRef<any>(null);
  const pillLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});

  const handleSelectCat = (cat: string) => {
    setSelectedCat(cat);
    const layout = pillLayouts.current[cat];
    if (layout && pillsScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      pillsScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  useEffect(() => {
    if (initialCat) {
      const t = setTimeout(() => {
        handleSelectCat(initialCat);
      }, 300);
      return () => clearTimeout(t);
    }
  }, [initialCat]);

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2500);
  };

  const handleAttach = () => {
    const sampleFiles = ['screenshot_proof.png', 'transaction_receipt.pdf', 'trade_log.csv'];
    const nextFile = sampleFiles[attachedFiles.length % sampleFiles.length];
    if (attachedFiles.includes(nextFile)) {
      showToast('File already attached');
    } else {
      setAttachedFiles((prev) => [...prev, nextFile]);
      showToast(`Attached: ${nextFile}`);
    }
  };

  const handleRemoveFile = (fileName: string) => {
    setAttachedFiles((prev) => prev.filter((f) => f !== fileName));
  };

  const handleSubmit = () => {
    if (!subject.trim()) {
      setErrorMsg('Please enter a short subject for your question.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Please describe your question or issue in detail.');
      return;
    }

    setErrorMsg('');
    const randomTicket = '#' + Math.floor(1000 + Math.random() * 9000);
    setTicketId(randomTicket);
    setIsSubmitted(true);
    showToast(`Question submitted · Ticket ${randomTicket} created`);
  };

  const handleReset = () => {
    setIsSubmitted(false);
    setSubject('');
    setDescription('');
    setAttachedFiles([]);
    setErrorMsg('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header: ← Submit a question */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Submit a question</Text>
        <View style={{ flex: 1 }} />
        {/* <TouchableOpacity
          style={styles.headerThemeBtn}
          onPress={toggleTheme}
          activeOpacity={0.7}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
          {isDark ? (
            <Sun size={20} color="#F5A524" strokeWidth={2} />
          ) : (
            <Moon size={20} color="#3E63DD" strokeWidth={2} />
          )}
        </TouchableOpacity> */}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(34, insets.bottom + 24) }]}>

          {isSubmitted ? (
            <View style={styles.successCard}>
              <View style={styles.successIconBox}>
                <CheckCircle2 size={44} color="#10B981" strokeWidth={2} />
              </View>
              <Text style={styles.successTitle}>Question Submitted!</Text>
              <Text style={styles.successTicket}>Ticket ID: {ticketId}</Text>
              <Text style={styles.successDesc}>
                Thank you! Our support team typically replies within 1 hour. You will receive an update in your notifications and registered email.
              </Text>

              <TouchableOpacity
                style={styles.newQuestionBtn}
                activeOpacity={0.8}
                onPress={handleReset}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.newQuestionBtnText}>Submit another question</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backHomeBtn}
                activeOpacity={0.8}
                onPress={() => navigation.goBack()}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.backHomeBtnText}>Back to Help center</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.formContainer}>
              {/* SELECT CATEGORY */}
              <View style={styles.fieldSection}>
                <Text style={styles.sectionLabel}>SELECT CATEGORY</Text>
                <ScrollView
                  ref={pillsScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillsScrollContent}
                  style={styles.pillsScrollView}>
                  {ASK_CATEGORIES.map((cat) => {
                    const isSel = selectedCat === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onLayout={(e) => {
                          pillLayouts.current[cat] = e.nativeEvent.layout;
                        }}
                        style={[styles.catPillBtn, isSel && styles.catPillBtnActive]}
                        activeOpacity={0.7}
                        onPress={() => handleSelectCat(cat)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <Text style={[styles.catPillText, isSel && styles.catPillTextActive]}>
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* SUBJECT */}
              <View style={styles.fieldSection}>
                <Text style={styles.inputLabel}>Subject</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Short summary"
                    placeholderTextColor={colors.text3 || '#71747A'}
                    value={subject}
                    onChangeText={(t) => {
                      setSubject(t);
                      if (errorMsg) setErrorMsg('');
                    }}
                    autoCorrect={false}
                  />
                  {!!subject && (
                    <TouchableOpacity
                      onPress={() => setSubject('')}
                      hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <X size={15} color={colors.text3 || '#71747A'} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* DESCRIBE YOUR QUESTION */}
              <View style={styles.fieldSection}>
                <Text style={styles.inputLabel}>Describe your question</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Tell us what happened…"
                  placeholderTextColor={colors.text3 || '#71747A'}
                  multiline
                  numberOfLines={5}
                  value={description}
                  onChangeText={(t) => {
                    setDescription(t);
                    if (errorMsg) setErrorMsg('');
                  }}
                  textAlignVertical="top"
                />
              </View>

              {/* ATTACHED FILES LIST */}
              {attachedFiles.length > 0 && (
                <View style={styles.attachedFilesList}>
                  {attachedFiles.map((file) => (
                    <View key={file} style={styles.fileItemChip}>
                      <FileText size={14} color={isDark ? '#8DA4F0' : '#3E63DD'} />
                      <Text style={styles.fileItemName} numberOfLines={1}>
                        {file}
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleRemoveFile(file)}
                        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                        <X size={13} color={colors.text3 || '#71747A'} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* ATTACH FILES BUTTON */}
              <TouchableOpacity
                style={styles.attachBtn}
                activeOpacity={0.7}
                onPress={handleAttach}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Paperclip size={14} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
                <Text style={styles.attachBtnText}>Attach files (optional)</Text>
              </TouchableOpacity>

              {/* ERROR MESSAGE */}
              {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

              {/* SUBMIT BUTTON */}
              <TouchableOpacity
                style={styles.submitBtn}
                activeOpacity={0.8}
                onPress={handleSubmit}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={styles.submitBtnText}>Submit</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* TOAST NOTIFICATION */}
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
    headerThemeBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
    },
    formContainer: {
      gap: 14,
    },

    fieldSection: {
      gap: 8,
    },
    sectionLabel: {
      fontSize: 10.5,
      fontWeight: '600',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },

    pillsScrollView: {
      marginHorizontal: -16,
    },
    pillsScrollContent: {
      paddingHorizontal: 16,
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
      fontWeight: '600',
      color: isDark ? '#0D0E10' : '#FFFFFF',
    },

    inputLabel: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    inputWrap: {
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      backgroundColor: isDark ? '#16171B' : '#FFFFFF',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      gap: 8,
    },
    textInput: {
      flex: 1,
      height: '100%',
      fontSize: 14,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      paddingVertical: 0,
    },

    textArea: {
      height: 110,
      padding: 12,
      backgroundColor: isDark ? '#16171B' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      borderRadius: 12,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 14,
    },

    attachedFilesList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: -2,
    },
    fileItemChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(22, 23, 27, 0.04)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.08)',
    },
    fileItemName: {
      fontSize: 12,
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      maxWidth: 160,
    },

    attachBtn: {
      height: 42,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      backgroundColor: 'transparent',
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
    },
    attachBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },

    errorText: {
      fontSize: 12,
      color: '#FF4757',
      marginTop: -4,
    },

    submitBtn: {
      height: 46,
      borderRadius: 8,
      backgroundColor: '#3E63DD',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 2,
    },
    submitBtnText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#FFFFFF',
    },

    // Success State
    successCard: {
      paddingVertical: 36,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 12,
      backgroundColor: isDark ? '#16171B' : '#F9FAFB',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
    },
    successIconBox: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 6,
    },
    successTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    successTicket: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? '#8DA4F0' : '#3E63DD',
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    successDesc: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      textAlign: 'center',
      marginHorizontal: 10,
    },
    newQuestionBtn: {
      marginTop: 12,
      width: '100%',
      height: 44,
      borderRadius: 8,
      backgroundColor: '#3E63DD',
      justifyContent: 'center',
      alignItems: 'center',
    },
    newQuestionBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    backHomeBtn: {
      width: '100%',
      height: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.12)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    backHomeBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },

    toastContainer: {
      position: 'absolute',
      bottom: 24,
      alignSelf: 'center',
      backgroundColor: isDark ? '#2C2D32' : '#16171B',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      elevation: 5,
      zIndex: 999,
    },
    toastText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '500',
    },
  });
