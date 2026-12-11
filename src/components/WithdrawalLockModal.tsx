import React, { useEffect, useMemo, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LockKeyhole, Clock, ShieldAlert } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { formatIstDateTime, parseIsoTimestampMs } from '../services/authApiService';
import { radius } from '../theme/colors';

interface WithdrawalLockModalProps {
  visible: boolean;
  title?: string;
  message?: string | null;
  withdrawLockedUntil?: string | null;
  buttonText?: string;
  onClose: () => void;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export default function WithdrawalLockModal({
  visible,
  title = 'Withdrawals Disabled',
  message,
  withdrawLockedUntil,
  buttonText = 'Okay, got it',
  onClose,
}: WithdrawalLockModalProps) {
  const { isDark } = useTheme();
  const targetMs = useMemo(() => parseIsoTimestampMs(withdrawLockedUntil), [withdrawLockedUntil]);
  const formattedUnlock = useMemo(
    () => formatIstDateTime(withdrawLockedUntil),
    [withdrawLockedUntil],
  );

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!targetMs) return 0;
    return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!visible || !targetMs) {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      setRemainingSeconds(Math.max(0, Math.floor((targetMs - Date.now()) / 1000)));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [visible, targetMs]);

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  const cardBg = isDark ? '#16171B' : '#FFFFFF';
  const boxBg = isDark ? '#0D0E10' : '#F8F9FA';
  const text1 = isDark ? '#F2F3F5' : '#16171B';
  const text2 = isDark ? '#A2A6B0' : '#555A65';
  const text3 = isDark ? '#71747A' : '#71747A';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.14)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.iconOuterGlow}>
            <View style={styles.iconCircle}>
              <ShieldAlert size={32} color="#F5A524" strokeWidth={2.2} />
            </View>
          </View>

          <Text style={[styles.title, { color: text1 }]}>{title}</Text>
          <Text style={[styles.messageText, { color: text2 }]}>
            {message ||
              'For your account security, crypto and INR withdrawals are temporarily disabled after a recent security change.'}
          </Text>

          <View style={styles.lockCard}>
            <View style={styles.lockHeaderRow}>
              <LockKeyhole size={14} color="#F5A524" strokeWidth={2.2} />
              <Text style={styles.lockHeaderTitle}>WITHDRAWALS PAUSED · TIME LEFT</Text>
            </View>

            {targetMs && remainingSeconds > 0 ? (
              <>
                <View style={styles.timerRow}>
                  <View style={[styles.timeUnitBox, { backgroundColor: boxBg }]}>
                    <Text style={[styles.timeDigit, { color: text1 }]}>{pad2(hours)}</Text>
                    <Text style={[styles.timeLabel, { color: text3 }]}>HRS</Text>
                  </View>
                  <Text style={styles.timeColon}>:</Text>
                  <View style={[styles.timeUnitBox, { backgroundColor: boxBg }]}>
                    <Text style={[styles.timeDigit, { color: text1 }]}>{pad2(minutes)}</Text>
                    <Text style={[styles.timeLabel, { color: text3 }]}>MINS</Text>
                  </View>
                  <Text style={styles.timeColon}>:</Text>
                  <View style={[styles.timeUnitBox, { backgroundColor: boxBg }]}>
                    <Text style={[styles.timeDigit, { color: text1 }]}>{pad2(seconds)}</Text>
                    <Text style={[styles.timeLabel, { color: text3 }]}>SECS</Text>
                  </View>
                </View>

                {!!formattedUnlock && (
                  <View style={styles.unlockTimeRow}>
                    <Clock size={12} color={text3} style={{ marginRight: 5 }} />
                    <Text style={[styles.unlockTimeText, { color: text2 }]}>
                      Unlocks: {formattedUnlock}
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <Text style={styles.unlockEndedText}>
                {withdrawLockedUntil
                  ? 'Withdrawal cooldown has ended. You can withdraw now.'
                  : 'Withdrawals are paused for 24 hours after security changes.'}
              </Text>
            )}

            <Text style={[styles.lockHintText, { color: text3 }]}>
              Trading, deposits, and viewing your portfolio continue to work normally during this 24-hour protection window.
            </Text>
          </View>

          <TouchableOpacity style={styles.ctaBtn} onPress={onClose} activeOpacity={0.85} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.ctaBtnText}>{buttonText}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 10, 0.80)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  iconOuterGlow: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(245, 165, 36, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(245, 165, 36, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(245, 165, 36, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  lockCard: {
    width: '100%',
    marginTop: 18,
    backgroundColor: 'rgba(245, 165, 36, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 165, 36, 0.28)',
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  lockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  lockHeaderTitle: {
    color: '#F5A524',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timeUnitBox: {
    minWidth: 64,
    borderWidth: 1,
    borderColor: 'rgba(245, 165, 36, 0.35)',
    borderRadius: radius.md,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  timeDigit: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timeLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  timeColon: {
    color: '#F5A524',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 12,
  },
  unlockTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  unlockTimeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  unlockEndedText: {
    color: '#00BD84',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 4,
  },
  lockHintText: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 10,
  },
  ctaBtn: {
    width: '100%',
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: '#3E63DD',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  ctaBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});

