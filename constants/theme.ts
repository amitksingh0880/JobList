import { Platform, type TextStyle } from 'react-native';

/**
 * Sarkari Naukri Design System Tokens
 *
 * Refined Neubrutalist Identity — adapted from Astryx's tiered token architecture
 * (primitive palette -> semantic roles -> component tokens) using native StyleSheet
 * primitives with zero runtime styling overhead.
 */

export const Palette = {
  ink: '#171717',
  inkSoft: '#3F3A4D',
  inkMuted: '#625B71',
  inkSubtle: '#787185',
  white: '#FFFFFF',

  lavenderBg: '#F8F4FF',
  lavenderSurface: '#F0EAFB',
  lavenderBlock: '#E7D9FF',
  lavenderBorder: '#D5C7F2',

  yellow: '#FFE9A8',
  yellowStrong: '#FFD166',
  yellowDeep: '#C98A00',

  green: '#CFF3D5',
  greenStrong: '#8FE0A4',
  greenDeep: '#12613A',

  blue: '#CDE8FF',
  blueStrong: '#9CD1FF',
  blueDeep: '#134E8E',

  coral: '#FFD6CF',
  coralStrong: '#FF8A7A',
  coralDeep: '#99221A',

  peach: '#FFE0C9',
  pink: '#FAD6E4',
  mint: '#D4F4E7',
  orange: '#FFD8A8',
} as const;

export const ThemeColors = {
  // Brand & Interactive
  primary: Palette.yellowStrong,
  primaryLight: Palette.yellow,
  primaryDark: Palette.yellowDeep,

  // Accents
  accent: Palette.green,
  accentSecondary: Palette.lavenderSurface,
  accentPeach: Palette.coral,
  accentBlue: Palette.blue,
  accentLavender: Palette.lavenderBlock,

  // Surfaces
  background: Palette.lavenderBg,
  surface: Palette.white,
  surfaceMuted: '#FCFBFE',
  surfaceSubtle: '#FCFAFF',
  surfaceFocus: '#FFFDF7',
  surfaceSecondary: Palette.lavenderSurface,
  surfaceElevated: Palette.white,
  surfaceMint: Palette.mint,

  // Borders
  border: Palette.ink,
  borderSubtle: Palette.lavenderBorder,
  borderMuted: '#8E8899',

  // Text (all primary/secondary tones satisfy WCAG AA on white & lavender)
  textPrimary: Palette.ink,
  textSecondary: Palette.inkSoft,
  textMuted: Palette.inkMuted,
  textOnAccent: Palette.ink,
  textInverse: Palette.white,

  // Semantic states
  success: Palette.green,
  successText: Palette.greenDeep,
  warning: Palette.yellow,
  warningText: '#7A5200',
  danger: Palette.coral,
  dangerSolid: Palette.coralStrong,
  dangerText: Palette.coralDeep,
  info: Palette.blue,
  infoText: Palette.blueDeep,
  expiredBg: '#EFECEF',
  neutralChip: '#ECE8F4',

  // Category palette — calm, intentional pastel blocks with high contrast ink
  categories: {
    SSC: Palette.lavenderBlock,
    UPSC: Palette.blue,
    Railway: Palette.yellow,
    Banking: Palette.green,
    Police: Palette.coral,
    Teaching: Palette.pink,
    Defence: Palette.orange,
    State: Palette.mint,
    All: Palette.white,
  },
} as const;

/**
 * 4px baseline spacing scale.
 */
export const ThemeSpacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/**
 * Typography tokens paired via @expo-google-fonts:
 * - Display / Numeric / Headings: Space Grotesk
 * - Body / UI / Metadata: Plus Jakarta Sans
 */
export const ThemeFonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  displaySemiBold: 'SpaceGrotesk_600SemiBold',
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
  sizes: {
    xs: 12,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  lineHeights: {
    xs: 16,
    sm: 18,
    md: 22,
    lg: 24,
    xl: 26,
    xxl: 30,
    xxxl: 38,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  } as TextStyle,
} as const;

export const ThemeBorderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export const ThemeBorderWidth = {
  hairline: 1,
  control: 1.5,
  default: 2,
  strong: 2.5,
} as const;

/**
 * Restrained neubrutalist offset shadows (consistent ink color #171717).
 * Uses `boxShadow` on web for razor-sharp hard offset shadows and native shadow props on iOS/Android.
 */
export const ThemeShadow = {
  none: Platform.select({
    web: { boxShadow: 'none' } as any,
    default: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
  }),
  xs: Platform.select({
    web: { boxShadow: `2px 2px 0px ${Palette.ink}` } as any,
    default: {
      shadowColor: Palette.ink,
      shadowOffset: { width: 2, height: 2 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 2,
    },
  }),
  button: Platform.select({
    web: { boxShadow: `3px 3px 0px ${Palette.ink}` } as any,
    default: {
      shadowColor: Palette.ink,
      shadowOffset: { width: 3, height: 3 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 3,
    },
  }),
  card: Platform.select({
    web: { boxShadow: `4px 4px 0px ${Palette.ink}` } as any,
    default: {
      shadowColor: Palette.ink,
      shadowOffset: { width: 4, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 4,
    },
  }),
  cardHover: Platform.select({
    web: { boxShadow: `6px 6px 0px ${Palette.ink}` } as any,
    default: {
      shadowColor: Palette.ink,
      shadowOffset: { width: 5, height: 5 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 6,
    },
  }),
  sheet: Platform.select({
    web: { boxShadow: `0px -6px 0px ${Palette.ink}` } as any,
    default: {
      shadowColor: Palette.ink,
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 1,
      shadowRadius: 0,
      elevation: 10,
    },
  }),
} as const;

export const ThemeBreakpoints = {
  tablet: 640,
  desktop: 1024,
  wide: 1280,
} as const;

export const ThemeLayout = {
  sidebarWidth: 248,
  contentMaxWidth: 1200,
  detailMaxWidth: 1080,
  mobileTabBarHeight: 68,
} as const;

export type CategoryKey = keyof typeof ThemeColors.categories;
