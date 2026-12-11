import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RefreshCw, Shield, Smartphone, X } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import {
  AUTH_STORAGE_KEYS,
  formatIstDateTime,
  getUserSessions,
  parseGatewayError,
  revokeSessionUser,
  UserSessionItem,
} from '../services/authApiService';

interface LoggedInDevicesModalProps {
  visible: boolean;
  initialSessions?: UserSessionItem[];
  navigation?: any;
  onClose: () => void;
  onSessionsChange?: (sessions: UserSessionItem[]) => void;
  onShowToast?: (message: string) => void;
}

export default function LoggedInDevicesModal({
  visible,
  initialSessions,
  navigation,
  onClose,
  onSessionsChange,
  onShowToast,
}: LoggedInDevicesModalProps) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { token, logout } = useAuth();

  const [sessions, setSessions] = useState<UserSessionItem[]>(initialSessions || []);
  const [loading, setLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAllOthers, setRevokingAllOthers] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalToast, setModalToast] = useState<string | null>(null);
  const [modalToastVariant, setModalToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showModalToast = (msg: string, variant: ToastVariant = 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setModalToastVariant(variant);
    setModalToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setModalToast(null);
    }, 2800);
  };

  const onCloseRef = useRef(onClose);
  const onSessionsChangeRef = useRef(onSessionsChange);
  const onShowToastRef = useRef(onShowToast);
  const fetchingRef = useRef(false);
  const hasFetchedOnceRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
    onSessionsChangeRef.current = onSessionsChange;
    onShowToastRef.current = onShowToast;
  });

  useEffect(() => {
    if (initialSessions && initialSessions.length > 0) {
      setSessions(initialSessions);
      hasFetchedOnceRef.current = true;
    }
  }, [initialSessions]);

  const handleSessionAuthExpired = useCallback(
    async (message: string) => {
      await logout();
      onCloseRef.current();
      navigation?.reset?.({
        index: 1,
        routes: [
          { name: 'Welcome' },
          {
            name: 'Login',
            params: {
              initialMessage: message || 'Session expired, please login again',
              initialMessageVariant: 'error',
            },
          },
        ],
      });
    },
    [logout, navigation],
  );

  const fetchSessions = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    hasFetchedOnceRef.current = true;
    try {
      setLoading(true);
      setErrorMsg(null);
      const activeToken = token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }
      const res = await getUserSessions(activeToken);
      hasFetchedOnceRef.current = true;
      setSessions(res.sessions);
      onSessionsChangeRef.current?.(res.sessions);
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            setErrorMsg(msg);
            showModalToast(msg, 'error');
          },
        });
      } else {
        const msg = parsed.message || 'Unable to load active sessions.';
        setErrorMsg(msg);
        showModalToast(msg, 'error');
      }
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  }, [token, handleSessionAuthExpired]);

  useEffect(() => {
    if (visible && !hasFetchedOnceRef.current) {
      fetchSessions();
    }
  }, [visible, fetchSessions]);

  const handleRevokeSession = async (session: UserSessionItem) => {
    if (revokingId || revokingAllOthers || session.is_current) return;
    try {
      setRevokingId(session.session_id);
      setErrorMsg(null);
      const activeToken = token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const res = await revokeSessionUser(session.session_id, activeToken);
      const next = sessions.filter((s) => s.session_id !== session.session_id);
      setSessions(next);
      onSessionsChangeRef.current?.(next);
      onShowToastRef.current?.(res?.message || 'Device logged out');
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }
      if (parsed.httpStatus === 404) {
        const next = sessions.filter((s) => s.session_id !== session.session_id);
        setSessions(next);
        onSessionsChangeRef.current?.(next);
        const msg = parsed.message || 'Session already ended';
        showModalToast(msg, 'error');
        onShowToastRef.current?.(msg);
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            setErrorMsg(msg);
            showModalToast(msg, 'error');
          },
        });
      } else {
        const msg = parsed.message || 'Could not log out this device.';
        setErrorMsg(msg);
        showModalToast(msg, 'error');
      }
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllOtherDevices = async () => {
    const others = sessions.filter((s) => !s.is_current);
    if (others.length === 0 || revokingId || revokingAllOthers) return;

    try {
      setRevokingAllOthers(true);
      setErrorMsg(null);
      const activeToken = token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const results = await Promise.allSettled(
        others.map((s) => revokeSessionUser(s.session_id, activeToken)),
      );

      for (const r of results) {
        if (r.status === 'rejected') {
          const parsed = parseGatewayError(r.reason);
          if (parsed.isAuthExpired || parsed.httpStatus === 401) {
            await handleSessionAuthExpired(parsed.message);
            return;
          }
        }
      }

      const remaining = sessions.filter((s) => s.is_current);
      setSessions(remaining);
      onSessionsChangeRef.current?.(remaining);
      onShowToastRef.current?.('All other devices logged out');
    } catch (error: any) {
      const parsed = parseGatewayError(error);
      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }
      if (parsed.isNetworkError || parsed.httpStatus === 400 || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          onAuthExpired: logout,
          showToast: (msg) => {
            setErrorMsg(msg);
            showModalToast(msg, 'error');
          },
        });
      } else {
        const msg = parsed.message || 'Failed to log out other devices.';
        setErrorMsg(msg);
        showModalToast(msg, 'error');
      }
    } finally {
      setRevokingAllOthers(false);
    }
  };

  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const boxBg = isDark ? '#101114' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(22, 23, 27, 0.10)';
  const dangerCol = '#EF4444';
  const posCol = isDark ? '#00BD84' : '#00875F';

  const hasOtherSessions = sessions.some((s) => !s.is_current);

  const renderSessionMeta = (item: UserSessionItem): string => {
    const parts: string[] = [];
    if (item.location) parts.push(item.location);
    if (item.ip) parts.push(item.ip);
    const ts = formatIstDateTime(item.last_active_at || item.created_at);
    if (item.is_current) {
      parts.push('This device');
    } else if (ts) {
      parts.push(ts);
    }
    return parts.length > 0 ? parts.join(' · ') : 'Active session';
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (!revokingId && !revokingAllOthers) onClose();
      }}
    >
      <AuthToast message={modalToast} variant={modalToastVariant} />
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => {
            if (!revokingId && !revokingAllOthers) onClose();
          }}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: cardBg,
              borderColor: borderCol,
              paddingBottom: Math.max(24, insets.bottom + 14),
            },
          ]}
        >
          <View
            style={[
              styles.dragHandle,
              { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(22,23,27,0.16)' },
            ]}
          />

          <View style={styles.headerTop}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[styles.title, { color: text1 }]}>Logged-in devices</Text>
              <Text style={[styles.desc, { color: text3 }]}>
                Log out any active session you do not recognise.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                style={[styles.iconCircle, { backgroundColor: boxBg, borderColor: borderCol }]}
                onPress={fetchSessions}
                disabled={loading || revokingAllOthers}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                {loading ? (
                  <ActivityIndicator size="small" color="#3E63DD" />
                ) : (
                  <RefreshCw size={14} color={text2} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.iconCircle, { backgroundColor: boxBg, borderColor: borderCol }]}
                onPress={() => {
                  if (!revokingId && !revokingAllOthers) onClose();
                }}
                activeOpacity={0.7}
                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <X size={15} color={text2} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {loading && sessions.length === 0 ? (
              <View style={[styles.stateBox, { backgroundColor: boxBg, borderColor: borderCol }]}>
                <ActivityIndicator size="small" color="#3E63DD" />
                <Text style={[styles.stateText, { color: text3 }]}>Loading active devices...</Text>
              </View>
            ) : sessions.length === 0 ? (
              <View style={[styles.stateBox, { backgroundColor: boxBg, borderColor: borderCol }]}>
                <Shield size={20} color={text3} />
                <Text style={[styles.stateText, { color: text3 }]}>
                  No active device sessions found.
                </Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={fetchSessions}
                  activeOpacity={0.75}
                  hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={[styles.listBox, { backgroundColor: boxBg, borderColor: borderCol }]}>
                {sessions.map((item, idx) => {
                  const isBusy = revokingId === item.session_id;
                  return (
                    <View
                      key={item.session_id}
                      style={[
                        styles.deviceRow,
                        idx < sessions.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: borderCol,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.deviceIconWrap,
                          {
                            backgroundColor: item.is_current
                              ? 'rgba(0, 189, 132, 0.14)'
                              : 'rgba(62, 99, 221, 0.12)',
                          },
                        ]}
                      >
                        <Smartphone size={16} color={item.is_current ? posCol : '#3E63DD'} />
                      </View>

                      <View style={styles.deviceInfoCol}>
                        <View style={styles.deviceNameRow}>
                          <Text style={[styles.deviceName, { color: text1 }]} numberOfLines={1}>
                            {item.device}
                          </Text>
                          {item.is_current && (
                            <View style={styles.currentPill}>
                              <Text style={[styles.currentPillText, { color: posCol }]}>
                                CURRENT
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.deviceMeta, { color: text3 }]} numberOfLines={2}>
                          {renderSessionMeta(item)}
                        </Text>
                      </View>

                      {!item.is_current && (
                        <TouchableOpacity
                          style={styles.logoutBtn}
                          activeOpacity={0.75}
                          disabled={Boolean(revokingId) || revokingAllOthers}
                          onPress={() => handleRevokeSession(item)}
                          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                          {isBusy ? (
                            <ActivityIndicator size="small" color={dangerCol} />
                          ) : (
                            <Text style={[styles.logoutBtnText, { color: dangerCol }]}>
                              Log out
                            </Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {hasOtherSessions && (
            <TouchableOpacity
              style={styles.revokeAllBtn}
              activeOpacity={0.75}
              disabled={revokingAllOthers || Boolean(revokingId)}
              onPress={handleRevokeAllOtherDevices}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {revokingAllOthers ? (
                <ActivityIndicator size="small" color={dangerCol} />
              ) : (
                <Text style={[styles.revokeAllBtnText, { color: dangerCol }]}>
                  Log out all other devices
                </Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.doneBtn,
              {
                backgroundColor: isDark ? '#26252A' : '#F1F1F2',
                borderColor: borderCol,
              },
            ]}
            activeOpacity={0.75}
            onPress={() => {
              if (!revokingId && !revokingAllOthers) onClose();
            }}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={[styles.doneBtnText, { color: text1 }]}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  desc: {
    fontSize: 12.5,
    marginTop: 3,
    lineHeight: 17,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  errText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  stateBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stateText: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(62, 99, 221, 0.16)',
  },
  retryBtnText: {
    color: '#3E63DD',
    fontSize: 12,
    fontWeight: '700',
  },
  listBox: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  deviceIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  deviceInfoCol: {
    flex: 1,
    marginRight: 8,
  },
  deviceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  deviceName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  currentPill: {
    backgroundColor: 'rgba(0, 189, 132, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  currentPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  deviceMeta: {
    fontSize: 11.5,
    marginTop: 3,
    lineHeight: 16,
  },
  logoutBtn: {
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 64,
    alignItems: 'center',
  },
  logoutBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  revokeAllBtn: {
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  revokeAllBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  doneBtn: {
    borderWidth: 1,
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

