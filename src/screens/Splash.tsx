import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Splash({ navigation }: any) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    // Navigate to Main Tabs after 2 seconds
    const timer = setTimeout(() => {
      navigation.replace('MainTabs');
    }, 2000);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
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
