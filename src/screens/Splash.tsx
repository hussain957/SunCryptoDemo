import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { AUTH_STORAGE_KEYS } from '../services/authApiService';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Splash({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const { isAuthLoading, token, isLoggedIn } = useAuth();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [minDelayPassed, setMinDelayPassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayPassed(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!minDelayPassed || isAuthLoading) return;

    let active = true;
    (async () => {
      const storedToken = await AsyncStorage.getItem(AUTH_STORAGE_KEYS.TOKEN).catch(() => null);
      if (!active) return;

      const hasValidSession = Boolean(storedToken || (token && isLoggedIn));
      navigation.reset({
        index: 0,
        routes: [{ name: hasValidSession ? 'MainTabs' : 'Welcome' }],
      });
    })();

    return () => {
      active = false;
    };
  }, [minDelayPassed, isAuthLoading, token, isLoggedIn, navigation]);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={styles.logoContainer}>
        {/* Placeholder for Delta Exchange Logo */}
        <View style={styles.logoIcon}>
          <View style={[styles.triangle, styles.orangeTriangle]} />
          <View style={[styles.triangle, styles.greenTriangle]} />
          <View style={[styles.triangle, styles.blueTriangle]} />
        </View>
        <Text style={styles.logoText}>
          Delta<Text style={styles.exchangeText}>.Exchange | INDIA</Text>
        </Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoIcon: {
    width: 40,
    height: 40,
    marginRight: 10,
    position: 'relative',
  },
  triangle: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    position: 'absolute',
  },
  orangeTriangle: {
    borderTopWidth: 0,
    borderRightWidth: 15,
    borderBottomWidth: 15,
    borderLeftWidth: 15,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.primary,
    borderLeftColor: 'transparent',
    left: 5,
    top: 5,
    transform: [{ rotate: '45deg' }],
  },
  greenTriangle: {
    borderTopWidth: 0,
    borderRightWidth: 12,
    borderBottomWidth: 12,
    borderLeftWidth: 12,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.positive,
    borderLeftColor: 'transparent',
    left: 20,
    top: 15,
    transform: [{ rotate: '-45deg' }],
  },
  blueTriangle: {
    borderTopWidth: 0,
    borderRightWidth: 10,
    borderBottomWidth: 10,
    borderLeftWidth: 10,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#2196F3',
    borderLeftColor: 'transparent',
    left: -5,
    top: 18,
    transform: [{ rotate: '90deg' }],
  },
  logoText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
  exchangeText: {
    fontSize: 16,
    fontWeight: 'normal',
    color: colors.textSecondary,
  },
});
