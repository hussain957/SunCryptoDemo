/**
 * Moon Exchange · Foundations · Color Tokens
 * Generated directly from Dark.pdf & Light.pdf design system specifications.
 * Parity with Moon Exchange Dashboard 6.html
 */

export const darkTokens = {
  // Surface
  bg0: '#0D0E10',
  bg1: '#16171B',
  bg2: '#1C1D21',
  bg3: '#26252A',
  bg4: '#2F2E34',

  // Text
  text1: '#F2F3F5',
  text2: '#A2A6B0',
  text3: '#71747A',

  // Border
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderDefault: 'rgba(255, 255, 255, 0.12)',
  borderStrong: 'rgba(255, 255, 255, 0.20)',

  // Accent
  accent: '#3E63DD',
  accentHover: '#5273E6',
  accentPress: '#3452BC',
  accentSoft: 'rgba(62, 99, 221, 0.16)',
  accentText: '#8DA4F0',
  accentDeep: '#14258A',

  // Status
  pos: '#00BD84',
  posSoft: 'rgba(0, 189, 132, 0.14)',
  neg: '#F24E53',
  negSoft: 'rgba(242, 78, 83, 0.14)',
  warn: '#F5A524',
  warnSoft: 'rgba(245, 165, 36, 0.14)',

  // Semantic Controls & Buttons
  btnPrimaryBg: '#3E63DD',
  btnPrimaryText: '#FFFFFF',
  btnSecondaryBg: '#26252A',
  btnSecondaryText: '#F2F3F5',
  btnGhostBg: 'transparent',
  btnGhostText: '#A2A6B0',

  cardBg: '#16171B',
  cardSubtleBg: '#1C1D21',
  inputBg: '#1C1D21',

  // State
  hover: '#26252A',
  hoverOnBg3: '#34333A',
  activeBg: '#26252A',
  rowSelected: '#26252A',
  activeFill: '#F2F3F5',
  activeInk: '#0D0E10',
  segmentTrack: '#1C1D21',
  segmentOn: '#26252A',
  toggleOff: '#D9DBE1',
  toggleKnob: '#16171B',
  onPos: '#04120A',

  // Overlay
  scrim: 'rgba(0, 0, 0, 0.65)',

  // Brand
  white: '#FFFFFF',
};

export const lightTokens = {
  // Surface
  bg0: '#FFFFFF',
  bg1: '#FFFFFF',
  bg2: '#FAFAFA',
  bg3: '#F1F1F2',
  bg4: '#E6E6E8',

  // Text
  text1: '#16171B',
  text2: '#555A65',
  text3: '#71747A',

  // Border
  borderSubtle: 'rgba(22, 23, 27, 0.08)',
  borderDefault: 'rgba(22, 23, 27, 0.14)',
  borderStrong: 'rgba(22, 23, 27, 0.30)',

  // Accent
  accent: '#3E63DD',
  accentHover: '#3452BC',
  accentPress: '#2B45A3',
  accentSoft: 'rgba(62, 99, 221, 0.10)',
  accentText: '#2F4FC4',
  accentDeep: '#14258A',

  // Status
  pos: '#00875F',
  posSoft: 'rgba(0, 135, 95, 0.10)',
  neg: '#D6343A',
  negSoft: 'rgba(214, 52, 58, 0.09)',
  warn: '#B26B00',
  warnSoft: 'rgba(178, 107, 0, 0.12)',

  // Semantic Controls & Buttons
  btnPrimaryBg: '#3E63DD',
  btnPrimaryText: '#FFFFFF',
  btnSecondaryBg: '#F1F1F2',
  btnSecondaryText: '#16171B',
  btnGhostBg: 'transparent',
  btnGhostText: '#555A65',

  cardBg: '#FFFFFF',
  cardSubtleBg: '#FAFAFA',
  inputBg: '#FAFAFA',

  // State
  hover: '#F1F1F2',
  hoverOnBg3: '#E6E6E8',
  activeBg: '#F1F1F2',
  rowSelected: '#F1F1F2',
  activeFill: '#16171B',
  activeInk: '#FFFFFF',
  segmentTrack: '#FAFAFA',
  segmentOn: '#F1F1F2',
  toggleOff: '#B4B8C2',
  toggleKnob: '#FFFFFF',
  onPos: '#FFFFFF',

  // Overlay
  scrim: 'rgba(22, 23, 27, 0.40)',

  // Brand
  white: '#FFFFFF',
};

export const radius = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 16,
  pill: 9999,
};

export const spacing = {
  2: 2,
  4: 4,
  6: 6,
  8: 8,
  10: 10,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  // Semantic spacing
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Default export with backward-compatible aliases for existing components
export const colors = {
  ...darkTokens,
  background: darkTokens.bg0,
  surface: darkTokens.bg1,
  surfaceLight: darkTokens.bg2,
  primary: darkTokens.accent,
  textPrimary: darkTokens.text1,
  textSecondary: darkTokens.text2,
  positive: darkTokens.pos,
  negative: darkTokens.neg,
  border: darkTokens.borderDefault,
};
