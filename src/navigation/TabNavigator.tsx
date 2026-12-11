import React from 'react';
import { Image } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Home, LayoutGrid } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

// Import Screens
import HomeScreen from '../screens/Home';
import MarketsScreen from '../screens/Markets';
import TradeScreen from '../screens/Trade';
import ChartsScreen from '../screens/Charts';
import PortfolioScreen from '../screens/Portfolio';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ICON_BARCHART = require('../assets/images/icon_barchart.png');
const ICON_FUTURES = require('../assets/images/icon_futures.png');
const ICON_POSITIONS = require('../assets/images/icon_positions.png');

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bg1 || '#16171B',
          borderTopColor: colors.borderSubtle || 'rgba(255, 255, 255, 0.08)',
          borderTopWidth: 1,
          height: 56 + insets.bottom,
          paddingBottom: 6 + insets.bottom,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.accent || '#3E63DD',
        tabBarInactiveTintColor: colors.text3 || '#71747A',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
        tabBarItemStyle: {
          minHeight: 48,
          paddingVertical: 2,
        },
      }}>
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size || 20} />,
        }}
      />
      <Tab.Screen
        name="Markets"
        component={MarketsScreen}
        options={{
          tabBarLabel: 'Market',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={ICON_BARCHART}
              style={{ width: size || 20, height: size || 20, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Trade"
        component={TradeScreen}
        options={{
          tabBarLabel: 'Trade',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={ICON_FUTURES}
              style={{ width: size || 20, height: size || 20, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Portfolio"
        component={PortfolioScreen}
        options={{
          tabBarLabel: 'Positions',
          tabBarIcon: ({ color, size }) => (
            <Image
              source={ICON_POSITIONS}
              style={{ width: size || 20, height: size || 20, tintColor: color }}
              resizeMode="contain"
            />
          ),
        }}
      />
      <Tab.Screen
        name="Charts"
        component={ChartsScreen}
        options={{
          tabBarLabel: 'More',
          tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size || 20} />,
        }}
      />
    </Tab.Navigator>
  );
}
