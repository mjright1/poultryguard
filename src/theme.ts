import { createDarkTheme, createLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components';

const brandRamp: BrandVariants = {
  10: '#061F12',
  20: '#10391F',
  30: '#184C2B',
  40: '#205F37',
  50: '#287243',
  60: '#2F7D4A',
  70: '#3B8A56',
  80: '#4C9865',
  90: '#62A775',
  100: '#79B687',
  110: '#91C59A',
  120: '#ABD4AF',
  130: '#C4E2C7',
  140: '#D8EEDB',
  150: '#E8F6EA',
  160: '#F3FBF4',
};

const fontFamilyBase = '"Segoe UI Variable", Inter, "Segoe UI", system-ui, sans-serif';

export const lightTheme: Theme = {
  ...createLightTheme(brandRamp),
  fontFamilyBase,
  colorNeutralBackground1: '#FFFFFF',
  colorNeutralBackground2: '#F5F7F2',
  colorNeutralBackground3: '#EDF1E9',
  colorNeutralForeground1: '#18251D',
  colorNeutralForeground2: '#68766D',
  colorNeutralStroke1: '#D8DFD7',
};

export const darkTheme: Theme = {
  ...createDarkTheme(brandRamp),
  fontFamilyBase,
  colorNeutralBackground1: '#1C2820',
  colorNeutralBackground2: '#141D17',
  colorNeutralBackground3: '#26352B',
  colorNeutralForeground1: '#EFF5EF',
  colorNeutralForeground2: '#B0BDB3',
  colorNeutralStroke1: '#3C4B40',
};

export type ResolvedTheme = 'light' | 'dark';
