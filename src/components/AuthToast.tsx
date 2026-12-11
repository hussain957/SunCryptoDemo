import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { colors, radius } from '../theme/colors';

export type ToastVariant = 'error' | 'success' | 'info';

interface AuthToastProps {
  message: string | null;
  variant?: ToastVariant;
}

export default function AuthToast({ message, variant = 'error' }: AuthToastProps) {
  if (!message) {
    return null;
  }

  const isSuccess = variant === 'success';
  const borderColor = isSuccess ? colors.pos : colors.neg;
  const iconColor = isSuccess ? colors.pos : colors.neg;

  return (
    <View style={styles.toastWrapper} pointerEvents="none">
      <View style={[styles.toastCard, { borderColor }]}>
        {isSuccess ? (
          <CheckCircle2 size={16} color={iconColor} style={styles.toastIcon} />
        ) : (
          <AlertCircle size={16} color={iconColor} style={styles.toastIcon} />
        )}
        <Text style={styles.toastText} numberOfLines={3}>
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrapper: {
    position: 'absolute',
    top: 56,
    left: 16,
    right: 16,
    zIndex: 999,
    alignItems: 'center',
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: colors.bg2,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  toastIcon: {
    marginRight: 10,
  },
  toastText: {
    flex: 1,
    color: colors.text1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
