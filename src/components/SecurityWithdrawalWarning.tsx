import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

interface SecurityWithdrawalWarningProps {
  message?: string;
  forceDark?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Displays a prominent upfront warning before security-sensitive actions
 * (Change Password, Change Email, Disable 2FA, Forgot Password) that trigger a
 * mandatory 24-hour withdrawal freeze.
 */
export default function SecurityWithdrawalWarning({
  message = 'For your security, withdrawals will be disabled for 24 hours after completing this change.',
  forceDark = false,
  style,
}: SecurityWithdrawalWarningProps) {
  const { isDark } = useTheme();
  const dark = forceDark || isDark;
  const warnColor = dark ? '#F5A524' : '#B26B00';
  const titleColor = dark ? '#FDE68A' : '#92400E';
  const bodyColor = dark ? '#E5C98B' : '#78350F';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: dark ? 'rgba(245, 165, 36, 0.12)' : 'rgba(245, 165, 36, 0.10)',
          borderColor: dark ? 'rgba(245, 165, 36, 0.36)' : 'rgba(178, 107, 0, 0.28)',
        },
        style,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: dark ? 'rgba(245, 165, 36, 0.18)' : 'rgba(245, 165, 36, 0.20)',
          },
        ]}
      >
        <AlertTriangle size={16} color={warnColor} />
      </View>
      <View style={styles.textCol}>
        <Text style={[styles.title, { color: titleColor }]}>
          Withdrawals will be disabled for 24h
        </Text>
        <Text style={[styles.body, { color: bodyColor }]}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  body: {
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
});

