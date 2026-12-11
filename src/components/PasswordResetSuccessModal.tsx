import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { ShieldCheck, Clock, ArrowRight, LockKeyhole } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';

interface PasswordResetSuccessModalProps {
  visible: boolean;
  message?: string | null;
  withdrawLockedUntil?: string | null;
  onBackToLogin: () => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseIsoTimestampMs(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;

  const trimmed = iso.trim();
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):?(\d{2}))?$/i,
  );
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    const utcBase = Date.UTC(year, month, day, hour, minute, second);

    if (!match[7] || match[7].toUpperCase() === 'Z') {
      return utcBase;
    }
    const sign = match[8] === '-' ? -1 : 1;
    const offH = Number(match[9] || 0);
    const offM = Number(match[10] || 0);
    const offsetMs = sign * (offH * 60 + offM) * 60 * 1000;
    return utcBase - offsetMs;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatIstDateTime(iso?: string | null): string | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return iso;

  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  const hour24 = Number(match[4]);
  const minute = match[5];
  const ampm = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const hh = hour12 < 10 ? `0${hour12}` : String(hour12);

  return `${day} ${MONTHS[monthIdx] || match[2]} ${year} · ${hh}:${minute} ${ampm} IST`;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export default function PasswordResetSuccessModal({
  visible,
  message,
  withdrawLockedUntil,
  onBackToLogin,
}: PasswordResetSuccessModalProps) {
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

    const updateRemaining = () => {
      const diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      setRemainingSeconds(diffSec);
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [visible, targetMs]);

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onBackToLogin}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.shieldOuterGlow}>
            <View style={styles.shieldCircle}>
              <ShieldCheck size={34} color={colors.pos} strokeWidth={2.2} />
            </View>
          </View>

          <Text style={styles.title}>Password Updated</Text>
          <Text style={styles.messageText}>
            {message || 'Password reset successfully. Please login again.'}
          </Text>

          {!!withdrawLockedUntil && (
            <View style={styles.lockCard}>
              <View style={styles.lockHeaderRow}>
                <LockKeyhole size={14} color="#F5A524" strokeWidth={2.2} />
                <Text style={styles.lockHeaderTitle}>WITHDRAWAL COOLDOWN ACTIVE</Text>
              </View>

              {remainingSeconds > 0 ? (
                <>
                  <View style={styles.timerRow}>
                    <View style={styles.timeUnitBox}>
                      <Text style={styles.timeDigit}>{pad2(hours)}</Text>
                      <Text style={styles.timeLabel}>HRS</Text>
                    </View>
                    <Text style={styles.timeColon}>:</Text>
                    <View style={styles.timeUnitBox}>
                      <Text style={styles.timeDigit}>{pad2(minutes)}</Text>
                      <Text style={styles.timeLabel}>MINS</Text>
                    </View>
                    <Text style={styles.timeColon}>:</Text>
                    <View style={styles.timeUnitBox}>
                      <Text style={styles.timeDigit}>{pad2(seconds)}</Text>
                      <Text style={styles.timeLabel}>SECS</Text>
                    </View>
                  </View>

                  {!!formattedUnlock && (
                    <View style={styles.unlockTimeRow}>
                      <Clock size={12} color={colors.text3} style={{ marginRight: 5 }} />
                      <Text style={styles.unlockTimeText}>Unlocks: {formattedUnlock}</Text>
                    </View>
                  )}
                </>
              ) : (
                <Text style={styles.unlockEndedText}>Withdrawal cooldown has ended.</Text>
              )}

              <Text style={styles.lockHintText}>
                For your account safety, crypto & INR withdrawals remain paused during this cooldown window after a password reset.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.loginBtn}
            onPress={onBackToLogin}
            activeOpacity={0.85}
            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Text style={styles.loginBtnText}>Back to log in</Text>
            <ArrowRight size={16} color={colors.text1} style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 10, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    backgroundColor: colors.bg1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  shieldOuterGlow: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.posSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  shieldCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 194, 136, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0, 194, 136, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.text1,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  messageText: {
    color: colors.text2,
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
    backgroundColor: colors.bg0,
    borderWidth: 1,
    borderColor: 'rgba(245, 165, 36, 0.35)',
    borderRadius: radius.md,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  timeDigit: {
    color: colors.text1,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timeLabel: {
    color: colors.text3,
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
    color: colors.text2,
    fontSize: 11,
    fontWeight: '600',
  },
  unlockEndedText: {
    color: colors.pos,
    fontSize: 13,
    fontWeight: '700',
    marginVertical: 6,
  },
  lockHintText: {
    color: colors.text3,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 8,
  },
  loginBtn: {
    width: '100%',
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginBtnText: {
    color: colors.text1,
    fontSize: 15,
    fontWeight: '700',
  },
});

