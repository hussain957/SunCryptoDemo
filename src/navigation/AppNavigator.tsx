import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Splash from '../screens/Splash';
import Welcome from '../screens/Welcome';
import Login from '../screens/Login';
import Register from '../screens/Register';
import VerifyOtp from '../screens/VerifyOtp';
import ForgotMpin from '../screens/ForgotMpin';
import NewMpin from '../screens/NewMpin';
import AddInstrument from '../screens/AddInstrument';
import CopyTrading from '../screens/CopyTrading';
import Profile from '../screens/Profile';
import Deposit from '../screens/Deposit';
import Withdraw from '../screens/Withdraw';
import TradingLimits from '../screens/TradingLimits';
import TaxReport from '../screens/TaxReport';
import Quests from '../screens/Quests';
import AccountCenter from '../screens/AccountCenter';
import Verification from '../screens/Verification';
import Wallet from '../screens/Wallet';
import PersonalProfile from '../screens/PersonalProfile';
import ReferralProgram from '../screens/ReferralProgram';
import SettingsScreen from '../screens/SettingsScreen';
import ApiKeyScreen from '../screens/ApiKeyScreen';
import SupportScreen from '../screens/SupportScreen';
import SubmitQuestionScreen from '../screens/SubmitQuestionScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import TabNavigator from './TabNavigator';
import { StatusBar } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { isDark, colors } = useTheme();
  return (
    <NavigationContainer>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} {...({ backgroundColor: colors.background } as any)} />
      <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Splash">
        <Stack.Screen name="Splash" component={Splash} />
        <Stack.Screen name="Welcome" component={Welcome} />
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="Register" component={Register} />
        <Stack.Screen name="VerifyOtp" component={VerifyOtp} />
        <Stack.Screen name="ForgotMpin" component={ForgotMpin} />
        <Stack.Screen name="ForgotPassword" component={ForgotMpin} />
        <Stack.Screen name="NewMpin" component={NewMpin} />
        <Stack.Screen name="ResetPassword" component={NewMpin} />
        <Stack.Screen name="AddInstrument" component={AddInstrument} />
        <Stack.Screen name="CopyTrading" component={CopyTrading} />
        <Stack.Screen name="Profile" component={Profile} />
        <Stack.Screen name="Deposit" component={Deposit} />
        <Stack.Screen name="Withdraw" component={Withdraw} />
        <Stack.Screen name="TradingLimits" component={TradingLimits} />
        <Stack.Screen name="TaxReport" component={TaxReport} />
        <Stack.Screen name="Quests" component={Quests} />
        <Stack.Screen name="AccountCenter" component={AccountCenter} />
        <Stack.Screen name="Verification" component={Verification} />
        <Stack.Screen name="Wallet" component={Wallet} />
        <Stack.Screen name="PersonalProfile" component={PersonalProfile} />
        <Stack.Screen name="ReferralProgram" component={ReferralProgram} />
        <Stack.Screen name="ReferAndEarn" component={ReferralProgram} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="SettingsScreen" component={SettingsScreen} />
        <Stack.Screen name="ApiKeyScreen" component={ApiKeyScreen} />
        <Stack.Screen name="ApiKeys" component={ApiKeyScreen} />
        <Stack.Screen name="Support" component={SupportScreen} />
        <Stack.Screen name="SupportScreen" component={SupportScreen} />
        <Stack.Screen name="SubmitQuestion" component={SubmitQuestionScreen} />
        <Stack.Screen name="SubmitQuestionScreen" component={SubmitQuestionScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="NotificationsScreen" component={NotificationsScreen} />
        <Stack.Screen name="MainTabs" component={TabNavigator} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
