import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { X, User, AlertCircle } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import ApiResponseHandler from './ApiResponseHandler';
import AuthToast, { ToastVariant } from './AuthToast';
import {
  AUTH_STORAGE_KEYS,
  getDevicePayload,
  getProfileUser,
  NAME_REGEX,
  parseGatewayError,
  updateProfileNameUser,
} from '../services/authApiService';

interface ChangeNameModalProps {
  visible: boolean;
  currentName?: string | null;
  kycStatus?: string | null;
  navigation?: any;
  onClose: () => void;
  onSuccess?: (payload: { name: string; message: string }) => void;
}

export default function ChangeNameModal({
  visible,
  currentName,
  kycStatus,
  navigation,
  onClose,
  onSuccess,
}: ChangeNameModalProps) {
  const { isDark } = useTheme();
  const keyboardHeight = useKeyboardHeight(visible);
  const { token, profileData, updateProfileFromApi, logout } = useAuth();

  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('error');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showModalToast = (msg: string, variant: ToastVariant = 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    setToastVariant(variant);
    toastTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setToastMsg(null);
    }, 2800);
  };

  const isKycApproved = (kycStatus || profileData?.kyc_status) === 'approved';

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    setNameInput((currentName || '').trim());
    setNameError(null);
    setBannerMsg(null);
    setToastMsg(null);
    setLoading(false);
  }, [visible, currentName]);

  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const inputBg = isDark ? '#101114' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';
  const dangerCol = '#EF4444';
  const warnCol = isDark ? '#F5A524' : '#B26B00';

  const validateDisplayName = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed || !NAME_REGEX.test(trimmed)) {
      return 'Please enter a valid name';
    }
    return null;
  };

  const handleSessionAuthExpired = async (msg: string) => {
    await logout();
    onClose();
    navigation?.reset?.({
      index: 1,
      routes: [
        { name: 'Welcome' },
        {
          name: 'Login',
          params: {
            initialMessage: msg || 'Session expired, please login again',
            initialMessageVariant: 'error',
          },
        },
      ],
    });
  };

  const handleSave = async () => {
    if (loading) return;

    if (isKycApproved) {
      const kycMsg = "Name can't be changed after KYC verification";
      setBannerMsg(kycMsg);
      showModalToast(kycMsg, 'error');
      return;
    }

    const trimmed = nameInput.trim();
    const err = validateDisplayName(trimmed);
    if (err) {
      setNameError(err);
      setBannerMsg(err);
      showModalToast(err, 'error');
      return;
    }

    if (currentName && trimmed === currentName.trim()) {
      const msg = 'Please enter a different name to update';
      setNameError(msg);
      setBannerMsg(msg);
      showModalToast(msg, 'error');
      return;
    }

    try {
      setLoading(true);
      setNameError(null);
      setBannerMsg(null);

      const activeToken =
        token || (await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
      if (!activeToken) {
        await handleSessionAuthExpired('Session expired, please login again');
        return;
      }

      const devicePayload = getDevicePayload();
      const res = await updateProfileNameUser(
        {
          name: trimmed,
          device_type: devicePayload.device_type,
          device_info: devicePayload.device_info,
        },
        activeToken,
      );

      if (!mountedRef.current) return;

      if (res?.status !== undefined && String(res.status) !== '1') {
        const failMsg = res?.message || 'Unable to update profile name.';
        setBannerMsg(failMsg);
        showModalToast(failMsg, 'error');
        return;
      }

      const updatedName = (res?.data?.name || trimmed).trim();
      const successMsg = res?.message || 'Profile name updated successfully';

      try {
        const profileRes = await getProfileUser(activeToken);
        if (profileRes?.data) {
          await updateProfileFromApi(profileRes.data);
        } else if (profileData) {
          await updateProfileFromApi({ ...profileData, name: updatedName });
        }
      } catch {
        if (profileData) {
          await updateProfileFromApi({ ...profileData, name: updatedName });
        }
      }

      if (!mountedRef.current) return;
      onClose();
      onSuccess?.({ name: updatedName, message: successMsg });
    } catch (error: any) {
      if (!mountedRef.current) return;
      const parsed = parseGatewayError(error);

      if (parsed.isAuthExpired || parsed.httpStatus === 401) {
        await handleSessionAuthExpired(parsed.message);
        return;
      }

      if (parsed.httpStatus === 403) {
        const msg = parsed.message || "Name can't be changed after KYC verification";
        setBannerMsg(msg);
        showModalToast(msg, 'error');
        return;
      }

      if (parsed.httpStatus === 400) {
        setNameError(parsed.message);
        setBannerMsg(parsed.message);
        showModalToast(parsed.message, 'error');
        return;
      }

      if (parsed.isNetworkError || parsed.httpStatus === 500) {
        ApiResponseHandler({
          error,
          navigation,
          showToast: (msg) => {
            setBannerMsg(msg);
            showModalToast(msg, 'error');
          },
        });
      } else {
        setBannerMsg(parsed.message);
        showModalToast(parsed.message, 'error');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onClose();
      }}
    >
      <AuthToast message={toastMsg} variant={toastVariant} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight }
            : null,
        ]}
      >
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: text1 }]}>Update profile name</Text>
            <TouchableOpacity
              onPress={() => {
                if (!loading) onClose();
              }}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            >
              <X size={20} color={text2} />
            </TouchableOpacity>
          </View>

          {isKycApproved && (
            <View
              style={[
                styles.kycWarnBox,
                {
                  borderColor: 'rgba(245, 165, 36, 0.35)',
                  backgroundColor: 'rgba(245, 165, 36, 0.10)',
                },
              ]}
            >
              <AlertCircle size={15} color={warnCol} style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={[styles.kycWarnText, { color: warnCol }]}>
                Name can't be changed after KYC verification.
              </Text>
            </View>
          )}

          <Text style={[styles.label, { color: text3 }]}>FULL NAME</Text>
          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: inputBg,
                borderColor: nameError ? dangerCol : borderCol,
              },
            ]}
          >
            <User size={16} color={text3} style={{ marginRight: 10 }} />
            <TextInput
              style={[styles.input, { color: text1 }]}
              value={nameInput}
              editable={!isKycApproved && !loading}
              onChangeText={(text) => {
                setNameInput(text);
                if (nameError) {
                  setNameError(validateDisplayName(text));
                }
                if (bannerMsg) setBannerMsg(null);
              }}
              placeholder="e.g. Test Kumar User"
              placeholderTextColor={text3}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              maxLength={50}
            />
          </View>
          {!!nameError && (
            <Text style={[styles.errText, { color: dangerCol }]}>{nameError}</Text>
          )}

          <Text style={[styles.hintText, { color: text3 }]}>
            2–50 characters, must start with a letter (letters, spaces, ., &apos;, - allowed). Not allowed once KYC is approved.
          </Text>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: borderCol }]}
              activeOpacity={0.75}
              disabled={loading}
              onPress={onClose}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              <Text style={[styles.cancelBtnText, { color: text2 }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, isKycApproved && { opacity: 0.5 }]}
              activeOpacity={0.85}
              disabled={loading || isKycApproved}
              onPress={handleSave}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Save name</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  kycWarnBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  kycWarnText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  banner: {
    borderWidth: 1,
    borderColor: '#EF4444',
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  errText: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 5,
    marginLeft: 2,
  },
  hintText: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#3E63DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

