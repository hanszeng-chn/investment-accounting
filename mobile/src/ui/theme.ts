export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  brand: string;
  brandDark: string;
  brandOverseas: string;
  pageBg: string;
  pageBgGrey: string;
  card: string;
  cardMuted: string;
  chip: string;
  float: string;
  text: string;
  textDescription: string;
  textSub: string;
  placeholder: string;
  separator: string;
  danger: string;
  success: string;
  alertBg: string;
}

export const lightColors: ThemeColors = {
  brand: '#21A3FF',
  brandDark: '#1791E5',
  brandOverseas: '#F09560',
  pageBg: '#FFFFFF',
  pageBgGrey: '#F5F5F5',
  card: '#FFFFFF',
  cardMuted: '#FAFAFA',
  chip: '#F5F5F5',
  float: '#FFFFFF',
  text: '#262626',
  textDescription: '#808080',
  textSub: '#BFBFBF',
  placeholder: '#D0D0D0',
  separator: '#E0E0E0',
  danger: '#E5605C',
  success: '#2EB88A',
  alertBg: '#1AEB5757',
};

export const darkColors: ThemeColors = {
  brand: '#1791E5',
  brandDark: '#1791E5',
  brandOverseas: '#F09560',
  pageBg: '#0A0A0A',
  pageBgGrey: '#0A0A0A',
  card: '#171717',
  cardMuted: '#1C1C1C',
  chip: '#212121',
  float: '#333333',
  text: '#DBDBDB',
  textDescription: '#808080',
  textSub: '#606060',
  placeholder: '#404040',
  separator: '#2E2E2E',
  danger: '#D9504C',
  success: '#24B28A',
  alertBg: '#1AEB5757',
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const typography = {
  caption: { fontSize: 12, lineHeight: 17 },
  footnote: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '500' as const },
  bodyLarge: { fontSize: 16, lineHeight: 22 },
  title: { fontSize: 18, lineHeight: 25, fontWeight: '500' as const },
  headline: { fontSize: 20, lineHeight: 28, fontWeight: '500' as const },
  display: { fontSize: 26, lineHeight: 39, fontWeight: '500' as const },
  amount: { fontFamily: 'FustatFinance-SemiBold', fontWeight: '500' as const },
} as const;

export function colorsFor(scheme: ColorScheme): ThemeColors {
  return scheme === 'dark' ? darkColors : lightColors;
}
