import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Home, BarChart2, TrendingUp, PieChart, Briefcase } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';

// Import Screens
import HomeScreen from '../screens/Home';
import MarketsScreen from '../screens/Markets';
import TradeScreen from '../screens/Trade';
import ChartsScreen from '../screens/Charts';
import PortfolioScreen from '../screens/Portfolio';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: 10,
        },
      }}>
      <Tab.Screen 
        name="HomeTab" 
        component={HomeScreen} 
        options={{ 
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> 
        }} 
      />
      <Tab.Screen 
        name="Markets" 
        component={MarketsScreen}
        options={{ 
          tabBarLabel: 'Markets',
          tabBarIcon: ({ color, size }) => <BarChart2 color={color} size={size} /> 
        }} 
      />
      <Tab.Screen 
        name="Trade" 
        component={TradeScreen}
        options={{ 
          tabBarLabel: 'Trade',
          tabBarIcon: ({ color, size }) => <TrendingUp color={color} size={size} /> 
        }} 
      />
      <Tab.Screen 
        name="Charts" 
        component={ChartsScreen}
        options={{ 
          tabBarLabel: 'Charts',
          tabBarIcon: ({ color, size }) => <PieChart color={color} size={size} /> 
        }} 
      />
      <Tab.Screen 
        name="Portfolio" 
        component={PortfolioScreen}
        options={{ 
          tabBarLabel: 'Portfolio',
          tabBarIcon: ({ color, size }) => <Briefcase color={color} size={size} /> 
        }} 
      />
    </Tab.Navigator>
  );
}
