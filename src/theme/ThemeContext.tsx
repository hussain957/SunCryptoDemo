import React, { createContext, useContext, useState, useEffect } from 'react';
import { Appearance } from 'react-native';

export const lightColors = {
  background: '#F5F5F5',
  surface: '#FFFFFF',
  surfaceLight: '#F0F0F0',
  primary: '#F27405',
  textPrimary: '#121212',
  textSecondary: '#666666',
  positive: '#2EBD85',
  negative: '#F6465D',
  border: '#E0E0E0',
};

export const darkColors = {
  background: '#16181E',
  surface: '#1E2026',
  surfaceLight: '#22252D',
  primary: '#F27405',
  textPrimary: '#FFFFFF',
  textSecondary: '#848E9C',
  positive: '#2EBD85',
  negative: '#F6465D',
  border: '#23272E',
};

type ThemeContextType = {
  isDark: boolean;
  colors: typeof darkColors;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  colors: darkColors,
  toggleTheme: () => { },
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [isDark, setIsDark] = useState(true);

  const toggleTheme = () => setIsDark(!isDark);

  return (
    <ThemeContext.Provider value={{ isDark, colors: isDark ? darkColors : lightColors, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
