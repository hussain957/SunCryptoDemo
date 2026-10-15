import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { History } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const TABS = ['Balances', 'Positions', 'Orders', 'Stop Orders'];

export default function Portfolio() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('Positions');

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.tabsContainer}>
          {TABS.map(tab => (
            <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={styles.tab}>
              <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
              {activeTab === tab && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.historyBtn}>
          <History color={colors.textSecondary} size={20} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.messageText}>Please Login to view {activeTab}</Text>
        <TouchableOpacity style={styles.loginBtn}>
          <Text style={styles.loginBtnText}>Login</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabsContainer: { flex: 1, flexDirection: 'row' },
  tab: { paddingVertical: 16, marginRight: 24, position: 'relative' },
  tabText: { color: colors.textSecondary, fontSize: 14 },
  activeTabText: { color: colors.textPrimary, fontWeight: 'bold' },
  activeIndicator: { position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, backgroundColor: colors.primary },
  historyBtn: { padding: 8 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  messageText: { color: colors.textPrimary, fontSize: 16, marginBottom: 24 },
  loginBtn: { backgroundColor: colors.primary, paddingVertical: 12, paddingHorizontal: 32, borderRadius: 8 },
  loginBtnText: { color: colors.textPrimary, fontWeight: 'bold', fontSize: 16 },
});
