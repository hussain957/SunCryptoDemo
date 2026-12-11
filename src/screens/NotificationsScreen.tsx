import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import {
  useNotifications,
  NotificationItem,
  NotificationTone,
} from '../context/NotificationContext';
import {
  ArrowLeft,
  Pin,
  CircleCheck,
  BellRing,
  Landmark,
  BellOff,
} from 'lucide-react-native';

const FILTER_TABS = ['All', 'Unread', 'Account', 'Trading', 'Price alerts', 'Offers'] as const;
type FilterTab = (typeof FILTER_TABS)[number];

export default function NotificationsScreen({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { notifications, unreadCount, markAsRead, markAllRead } = useNotifications();

  const [activeFilter, setActiveFilter] = useState<FilterTab>('All');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const pillsScrollRef = useRef<any>(null);
  const pillLayouts = useRef<{ [key: string]: { x: number; width: number } }>({});
  const toastTimerRef = useRef<any>(null);

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  };

  const handleSelectFilter = (tab: FilterTab) => {
    setActiveFilter(tab);
    const layout = pillLayouts.current[tab];
    if (layout && pillsScrollRef.current) {
      const screenWidth = Dimensions.get('window').width;
      const targetX = Math.max(0, layout.x - screenWidth / 2 + layout.width / 2);
      pillsScrollRef.current.scrollTo({ x: targetX, animated: true });
    }
  };

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'All') return notifications;
    if (activeFilter === 'Unread') return notifications.filter((item) => item.unread);
    return notifications.filter((item) => item.category === activeFilter);
  }, [notifications, activeFilter]);

  const getToneColors = (tone: NotificationTone) => {
    switch (tone) {
      case 'accent':
        return {
          bg: isDark ? 'rgba(62, 99, 221, 0.16)' : 'rgba(0, 64, 233, 0.09)',
          fg: isDark ? '#6B93FF' : '#0040E9',
        };
      case 'pos':
        return {
          bg: isDark ? 'rgba(34, 197, 94, 0.14)' : 'rgba(21, 128, 61, 0.10)',
          fg: isDark ? '#22C55E' : '#15803D',
        };
      case 'warn':
        return {
          bg: isDark ? 'rgba(245, 196, 81, 0.14)' : 'rgba(245, 196, 81, 0.25)',
          fg: isDark ? '#F5C451' : '#A16207',
        };
      case 'info':
      default:
        return {
          bg: isDark ? 'rgba(141, 164, 175, 0.16)' : 'rgba(141, 164, 175, 0.22)',
          fg: isDark ? '#8DA4AF' : '#4B6572',
        };
    }
  };

  const renderIcon = (item: NotificationItem, fgColor: string) => {
    switch (item.icon) {
      case 'pin':
        return <Pin size={19} color={fgColor} strokeWidth={1.9} />;
      case 'circle-check':
        return <CircleCheck size={19} color={fgColor} strokeWidth={1.9} />;
      case 'bell-ring':
        return <BellRing size={19} color={fgColor} strokeWidth={1.9} />;
      case 'landmark':
      default:
        return <Landmark size={19} color={fgColor} strokeWidth={1.9} />;
    }
  };

  const handleMarkAllRead = () => {
    if (unreadCount === 0) {
      showToast('All notifications are already read');
      return;
    }
    markAllRead();
    showToast('All notifications marked as read');
  };

  const handleNotificationPress = (item: NotificationItem) => {
    if (item.unread) {
      markAsRead(item.id);
      showToast('Marked as read');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: isDark ? colors.bg0 || '#0D0E10' : '#F8FAFA' } as any)}
      />

      {/* Sticky Top Header: ← Notifications | Mark all read */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <ArrowLeft size={19} color={colors.text1 || (isDark ? '#F2F3F5' : '#0B0B12')} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Notifications</Text>

        <TouchableOpacity
          onPress={handleMarkAllRead}
          activeOpacity={0.7}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Text
            style={[
              styles.markAllText,
              unreadCount === 0 && styles.markAllTextDone,
            ]}>
            Mark all read
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}>
        {/* Horizontal Filter Pills */}
        <ScrollView
          ref={pillsScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.pillsScrollView}
          contentContainerStyle={styles.pillsScrollContent}>
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab;
            return (
              <TouchableOpacity
                key={tab}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  pillLayouts.current[tab] = { x, width };
                }}
                style={[styles.pillBtn, isActive && styles.pillBtnActive]}
                activeOpacity={0.75}
                onPress={() => handleSelectFilter(tab)}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Grouped Notification Card */}
        {filteredNotifications.length > 0 ? (
          <View style={styles.groupCard}>
            {filteredNotifications.map((item, idx) => {
              const tone = getToneColors(item.tone);
              const isLast = idx === filteredNotifications.length - 1;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.notifRow, !isLast && styles.notifRowBorder]}
                  activeOpacity={0.72}
                  onPress={() => handleNotificationPress(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 14, right: 14 }}>
                  <View style={[styles.iconBox, { backgroundColor: tone.bg }]}>
                    {renderIcon(item, tone.fg)}
                  </View>

                  <View style={styles.contentCol}>
                    <Text style={styles.tagText}>{item.tag}</Text>
                    <Text
                      style={[
                        styles.notifText,
                        item.unread && styles.notifTextUnread,
                      ]}>
                      {item.text}
                    </Text>
                  </View>

                  <View style={styles.timeCol}>
                    <Text style={styles.timeText}>{item.time}</Text>
                    {item.unread && <View style={styles.unreadDot} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <BellOff size={22} color={colors.text3 || '#8A8A90'} strokeWidth={1.8} />
            </View>
            <Text style={styles.emptyTitle}>No {activeFilter.toLowerCase()} notifications</Text>
            <Text style={styles.emptySub}>
              Updates for this category will appear here as they arrive.
            </Text>
          </View>
        )}

        {/* Footer */}
        <Text style={styles.footerText}>You're all caught up</Text>
      </ScrollView>

      {/* Toast Banner */}
      {!!toastMsg && (
        <View style={[styles.toastBox, { bottom: Math.max(24, insets.bottom + 14) }]}>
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
      backgroundColor: isDark ? colors.bg0 || '#0D0E10' : '#F8FAFA',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      minHeight: 58,
      gap: 12,
      backgroundColor: isDark ? colors.bg0 || '#0D0E10' : '#F8FAFA',
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(11, 11, 18, 0.05)',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(11, 11, 18, 0.08)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      flex: 1,
      fontSize: 21,
      fontWeight: '700',
      color: isDark ? colors.text1 || '#F2F3F5' : '#0B0B12',
      letterSpacing: -0.2,
    },
    markAllText: {
      fontSize: 13,
      fontWeight: '600',
      color: isDark ? '#6B93FF' : '#0040E9',
    },
    markAllTextDone: {
      color: colors.text3 || '#8A8A90',
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 8,
    },
    pillsScrollView: {
      marginHorizontal: -16,
      marginBottom: 14,
      flexGrow: 0,
    },
    pillsScrollContent: {
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    pillBtn: {
      height: 35,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(11, 11, 18, 0.12)',
      backgroundColor: isDark ? 'transparent' : '#FFFFFF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    pillBtnActive: {
      backgroundColor: isDark ? '#F2F3F5' : '#0B0B12',
      borderColor: isDark ? '#F2F3F5' : '#0B0B12',
    },
    pillText: {
      fontSize: 13.5,
      fontWeight: '500',
      color: isDark ? '#A2A6B0' : '#5C5C66',
    },
    pillTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '600',
    },
    groupCard: {
      backgroundColor: isDark ? colors.bg1 || '#16171B' : '#FFFFFF',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(11, 11, 18, 0.07)',
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.04,
      shadowRadius: 8,
      elevation: isDark ? 0 : 1,
    },
    notifRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: 14,
    },
    notifRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(11, 11, 18, 0.07)',
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    contentCol: {
      flex: 1,
      gap: 4,
    },
    tagText: {
      fontSize: 10.5,
      fontWeight: '600',
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: isDark ? '#A2A6B0' : '#5C5C66',
    },
    notifText: {
      fontSize: 15,
      lineHeight: 20.5,
      fontWeight: '400',
      color: isDark ? '#F2F3F5' : '#0B0B12',
    },
    notifTextUnread: {
      fontWeight: '500',
    },
    timeCol: {
      alignItems: 'flex-end',
      gap: 6,
      paddingTop: 2,
      minWidth: 24,
    },
    timeText: {
      fontSize: 12,
      color: isDark ? '#71747A' : '#8A8A90',
      fontVariant: ['tabular-nums'],
    },
    unreadDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: isDark ? '#6B93FF' : '#0040E9',
    },
    emptyCard: {
      backgroundColor: isDark ? colors.bg1 || '#16171B' : '#FFFFFF',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(11, 11, 18, 0.07)',
      paddingVertical: 34,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 8,
    },
    emptyIconBox: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(11, 11, 18, 0.05)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: isDark ? '#F2F3F5' : '#0B0B12',
    },
    emptySub: {
      fontSize: 13,
      textAlign: 'center',
      color: isDark ? '#71747A' : '#8A8A90',
    },
    footerText: {
      textAlign: 'center',
      fontSize: 12.5,
      color: isDark ? '#71747A' : '#8A8A90',
      marginTop: 16,
    },
    toastBox: {
      position: 'absolute',
      alignSelf: 'center',
      backgroundColor: isDark ? '#26252A' : '#16171B',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.1)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 4,
    },
    toastText: {
      fontSize: 12.5,
      fontWeight: '500',
      color: '#FFFFFF',
    },
  });

