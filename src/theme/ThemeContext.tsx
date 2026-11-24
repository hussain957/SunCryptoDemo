import React, { createContext, useContext, useState } from 'react';
import { darkTokens, lightTokens } from './colors';

export const lightColors = {
  ...lightTokens,
  background: lightTokens.bg0,
  surface: lightTokens.bg1,
  surfaceLight: lightTokens.bg2,
  card: lightTokens.bg1,
  cardBg: lightTokens.cardBg,
  cardSubtleBg: lightTokens.cardSubtleBg,
  btnSecondaryBg: lightTokens.btnSecondaryBg,
  btnPrimaryBg: lightTokens.btnPrimaryBg,
  primary: lightTokens.accent,
  textPrimary: lightTokens.text1,
  textSecondary: lightTokens.text2,
  text: lightTokens.text1,
  subtext: lightTokens.text3,
  positive: lightTokens.pos,
  negative: lightTokens.neg,
  border: lightTokens.borderDefault,
};

export const darkColors = {
  ...darkTokens,
  background: darkTokens.bg0,
  surface: darkTokens.bg1,
  surfaceLight: darkTokens.bg2,
  card: darkTokens.bg1,
  cardBg: darkTokens.cardBg,
  cardSubtleBg: darkTokens.cardSubtleBg,
  btnSecondaryBg: darkTokens.btnSecondaryBg,
  btnPrimaryBg: darkTokens.btnPrimaryBg,
  primary: darkTokens.accent,
  textPrimary: darkTokens.text1,
  textSecondary: darkTokens.text2,
  text: darkTokens.text1,
  subtext: darkTokens.text3,
  positive: darkTokens.pos,
  negative: darkTokens.neg,
  border: darkTokens.borderDefault,
};

type ThemeContextType = {
  isDark: boolean;
  colors: typeof darkColors;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  colors: darkColors,
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [isDark, setIsDark] = useState(true);

  const toggleTheme = () => setIsDark(!isDark);

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        colors: isDark ? darkColors : lightColors,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
