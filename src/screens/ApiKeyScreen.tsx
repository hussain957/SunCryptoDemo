import React, { useState } from 'react';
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
import { useTheme } from '../theme/ThemeContext';
import {
  ArrowLeft,
  X,
  ExternalLink,
  Shield,
  Check,
} from 'lucide-react-native';

interface ApiKeyItem {
  id: string;
  label: string;
  permissions: string;
  ipWhitelist: string;
}

const INITIAL_KEYS: ApiKeyItem[] = [
  {
    id: '1',
    label: 'trading-bot',
    permissions: 'Read · Trade',
    ipWhitelist: '2 IPs',
  },
];

export default function ApiKeyScreen({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [keysList, setKeysList] = useState<ApiKeyItem[]>(INITIAL_KEYS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingKeyId, setEditingKeyId] = useState<string | null>(null);
  const [formLabel, setFormLabel] = useState('');
  const [formIps, setFormIps] = useState('');
  const [allowTrade, setAllowTrade] = useState(true);
  const [formErr, setFormErr] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const handleOpenCreate = () => {
    setEditingKeyId(null);
    setFormLabel('');
    setFormIps('');
    setAllowTrade(true);
    setFormErr('');
    setModalVisible(true);
  };

  const handleOpenEdit = (item: ApiKeyItem) => {
    setEditingKeyId(item.id);
    setFormLabel(item.label);
    setFormIps(item.ipWhitelist);
    setAllowTrade(item.permissions.includes('Trade'));
    setFormErr('');
    setModalVisible(true);
  };

  const handleDeleteKey = (id: string) => {
    setKeysList((prev) => prev.filter((k) => k.id !== id));
    showToast('API key deleted');
  };

  const handleSaveKey = () => {
    if (!formLabel.trim()) {
      setFormErr('Enter a label for your key.');
      return;
    }
    const permissions = allowTrade ? 'Read · Trade' : 'Read only';
    const ipWhitelist = formIps.trim() ? formIps.trim() : 'Unrestricted (90d)';

    if (editingKeyId) {
      setKeysList((prev) =>
        prev.map((k) =>
          k.id === editingKeyId
            ? { ...k, label: formLabel.trim(), permissions, ipWhitelist }
            : k
        )
      );
      showToast('API key updated');
    } else {
      const newKey: ApiKeyItem = {
        id: String(Date.now()),
        label: formLabel.trim(),
        permissions,
        ipWhitelist,
      };
      setKeysList((prev) => [...prev, newKey]);
      showToast('New API key created · copy secret now');
    }
    setModalVisible(false);
  };

  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF') } as any)}
      />

      {/* Header: ← API */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
          <ArrowLeft size={20} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>API</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(34, insets.bottom + 20) }]}>

        {/* Top Info Card: Build with the Moon Exchange API */}
        <View style={styles.infoCard}>
          <Text style={styles.infoCardTitle}>Build with the Moon Exchange API</Text>
          <Text style={styles.infoCardSub}>
            REST + WebSocket for market data, orders and positions.
          </Text>
          <TouchableOpacity
            style={styles.docsBtn}
            activeOpacity={0.7}
            onPress={() => showToast('Opening docs in browser...')}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.docsBtnText}>Read API docs</Text>
            <ExternalLink size={13} color={colors.text1 || (isDark ? '#FFFFFF' : '#16171B')} />
          </TouchableOpacity>
        </View>

        {/* Section: Your API keys */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Your API keys</Text>
          <TouchableOpacity
            style={styles.createKeyBtn}
            activeOpacity={0.8}
            onPress={handleOpenCreate}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.createKeyBtnText}>+ Create API key</Text>
          </TouchableOpacity>
        </View>

        {/* Table / List of Keys */}
        <View style={styles.tableCard}>
          {/* Table Header */}
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.tableHeadCol, { flex: 1.3 }]}>LABEL</Text>
            <Text style={[styles.tableHeadCol, { flex: 1.2 }]}>PERMISSIONS</Text>
            <Text style={[styles.tableHeadCol, { flex: 1.1 }]}>IP WHITELIST</Text>
            <View style={{ width: 88 }} />
          </View>

          {/* Table Rows */}
          {keysList.length > 0 ? (
            keysList.map((item, index) => (
              <View
                key={item.id}
                style={[
                  styles.tableDataRow,
                  index > 0 && styles.rowBorderTop,
                ]}>
                <Text style={[styles.tableLabelText, { flex: 1.3 }]} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={[styles.tablePermText, { flex: 1.2 }]} numberOfLines={1}>
                  {item.permissions}
                </Text>
                <Text style={[styles.tableIpText, { flex: 1.1 }]} numberOfLines={1}>
                  {item.ipWhitelist}
                </Text>
                <View style={styles.tableActionsCol}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleOpenEdit(item)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.editActionText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleDeleteKey(item.id)}
                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                    <Text style={styles.deleteActionText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No API keys created yet.</Text>
            </View>
          )}
        </View>

        {/* Footnote */}
        <Text style={styles.footNoteText}>
          Keys never have withdrawal permission. Requires 2FA.
        </Text>
      </ScrollView>

      {/* Create / Edit API Key Bottom Sheet Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalScrim}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setModalVisible(false)}
          />

          <View style={[styles.bottomSheetCard, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
            <View style={styles.dragHandle} />

            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingKeyId ? 'Edit API key' : 'Create API key'}
                </Text>
                <Text style={styles.modalSub}>
                  Programmatic access for market data and order placement.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalVisible(false)}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={16} color={colors.text2 || '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* Inputs */}
            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Label</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. trading-bot"
                  placeholderTextColor={colors.text3 || '#71747A'}
                  value={formLabel}
                  onChangeText={(txt) => {
                    setFormLabel(txt);
                    if (formErr) setFormErr('');
                  }}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>IP Whitelist (comma separated)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. 203.0.113.19, 203.0.113.20"
                  placeholderTextColor={colors.text3 || '#71747A'}
                  value={formIps}
                  onChangeText={setFormIps}
                  autoCapitalize="none"
                />
              </View>

              {/* Permission Toggle */}
              <TouchableOpacity
                style={styles.permRow}
                activeOpacity={0.8}
                onPress={() => setAllowTrade(!allowTrade)}
                hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                <View style={styles.permTextCol}>
                  <Text style={styles.permTitle}>Trading permission</Text>
                  <Text style={styles.permSub}>Allows opening and closing orders</Text>
                </View>
                <View style={[styles.checkboxBox, allowTrade && styles.checkboxBoxActive]}>
                  {allowTrade && <Check size={14} color="#FFFFFF" strokeWidth={2.5} />}
                </View>
              </TouchableOpacity>

              {!!formErr && <Text style={styles.errorText}>{formErr}</Text>}

              {/* Buttons */}
              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  activeOpacity={0.7}
                  onPress={() => setModalVisible(false)}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.modalCancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSubmitBtn}
                  activeOpacity={0.8}
                  onPress={handleSaveKey}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.modalSubmitBtnText}>
                    {editingKeyId ? 'Save changes' : 'Create key'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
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
      gap: 16,
    },

    // Info Card
    infoCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      gap: 8,
    },
    infoCardTitle: {
      fontSize: 15.5,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    infoCardSub: {
      fontSize: 13,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#555A65'),
      lineHeight: 18,
    },
    docsBtn: {
      height: 36,
      paddingHorizontal: 14,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      marginTop: 4,
    },
    docsBtnText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },

    // Section Header
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 4,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    createKeyBtn: {
      height: 28,
      paddingHorizontal: 12,
      borderRadius: 8,
      backgroundColor: '#1F69FF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    createKeyBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#FFFFFF',
    },

    // Table Card
    tableCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      overflow: 'hidden',
    },
    tableHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(22, 23, 27, 0.02)',
    },
    tableHeadCol: {
      fontSize: 10.5,
      fontWeight: '600',
      letterSpacing: 0.5,
      color: colors.text3 || '#71747A',
    },
    tableDataRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    rowBorderTop: {
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.06)',
    },
    tableLabelText: {
      fontSize: 12.5,
      fontWeight: '600',
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    tablePermText: {
      fontSize: 12,
      color: colors.text1 || (isDark ? '#F2F3F5' : '#16171B'),
    },
    tableIpText: {
      fontSize: 12,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
    },
    tableActionsCol: {
      width: 88,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 12,
    },
    editActionText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: '#1F69FF',
    },
    deleteActionText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: '#FF4757',
    },

    emptyContainer: {
      paddingVertical: 24,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 13,
      color: colors.text3 || '#71747A',
    },

    footNoteText: {
      fontSize: 12,
      color: colors.text3 || '#71747A',
      marginTop: -4,
    },

    // Modal Scrim & Card (Bottom Sheet)
    modalScrim: {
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
    dragHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.2)',
      alignSelf: 'center',
      marginBottom: 8,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    modalSub: {
      fontSize: 12.5,
      color: colors.text2 || (isDark ? '#A2A6B0' : '#71747A'),
      marginTop: 2,
      lineHeight: 16,
    },
    modalCloseBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalBody: {
      gap: 12,
    },
    inputGroup: {
      gap: 6,
    },
    inputLabel: {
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
    permRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },
    permTextCol: {
      flex: 1,
      gap: 2,
    },
    permTitle: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    permSub: {
      fontSize: 11.5,
      color: colors.text3 || '#71747A',
    },
    checkboxBox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.3)' : '#9CA3AF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    checkboxBoxActive: {
      backgroundColor: '#1F69FF',
      borderColor: '#1F69FF',
    },
    errorText: {
      fontSize: 12,
      color: '#FF4757',
    },
    modalBtnRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 4,
    },
    modalCancelBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalCancelBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
    },
    modalSubmitBtn: {
      flex: 1,
      height: 44,
      borderRadius: 8,
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalSubmitBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? '#0D0E10' : '#FFFFFF',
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

