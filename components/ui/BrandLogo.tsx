import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Palette, ThemeColors, ThemeFonts, ThemeSpacing } from '../../constants/theme';

interface BrandLogoProps {
  size?: number;
  withShadow?: boolean;
}

/**
 * Sarkari Naukri Geometric Vector Emblem
 *
 * Unified with the generated app icon & splash artwork:
 * - Golden yellow shield (#FFD166) with crisp #171717 outline & offset shadow
 * - Minimal white government pediment / India Gate arch silhouette
 * - Mint circular verification seal (#CFF3D5) with checkmark
 */
export function BrandLogo({ size = 40, withShadow = true }: BrandLogoProps) {
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityRole="image"
      accessibilityLabel="Sarkari Naukri logo"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        {/* Shield hard offset shadow */}
        {withShadow ? (
          <Path
            d="M52 10 L82 22 C82 52 72 74 52 87 C32 74 22 52 22 22 Z"
            fill={Palette.ink}
          />
        ) : null}

        {/* Golden yellow shield body */}
        <Path
          d="M47 6 L77 18 C77 48 67 70 47 83 C27 70 17 48 17 18 Z"
          fill={Palette.yellowStrong}
          stroke={Palette.ink}
          strokeWidth="4.2"
          strokeLinejoin="round"
        />

        {/* Minimal white government pediment / arch silhouette */}
        <Path
          d="M32 34 L47 24 L62 34 Z"
          fill={Palette.white}
          stroke={Palette.ink}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <Path
          d="M29 34 H65 V40 H29 Z"
          fill={Palette.white}
          stroke={Palette.ink}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <Path
          d="M32 40 H62 V62 H53 V51 C53 47 50 44.5 47 44.5 C44 44.5 41 47 41 51 V62 H32 Z"
          fill={Palette.white}
          stroke={Palette.ink}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <Line x1="32" y1="51" x2="41" y2="51" stroke={Palette.ink} strokeWidth="2.8" />
        <Line x1="53" y1="51" x2="62" y2="51" stroke={Palette.ink} strokeWidth="2.8" />

        {/* Mint seal hard offset shadow */}
        {withShadow ? <Circle cx="76" cy="72" r="15" fill={Palette.ink} /> : null}

        {/* Mint verified opportunity seal */}
        <Circle
          cx="72"
          cy="68"
          r="15"
          fill={Palette.green}
          stroke={Palette.ink}
          strokeWidth="4"
        />
        <Path
          d="M65.5 68.2 L70.2 72.8 L79 63.2"
          stroke={Palette.ink}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

interface BrandWordmarkProps {
  logoSize?: number;
  subtitle?: string;
}

/**
 * Paired BrandLogo + Space Grotesk display wordmark for navigation headers and rails.
 */
export function BrandWordmark({
  logoSize = 40,
  subtitle = 'Govt. Job Index',
}: BrandWordmarkProps) {
  return (
    <View style={styles.lockup}>
      <BrandLogo size={logoSize} />
      <View style={styles.copy}>
        <Text style={styles.title}>Sarkari Naukri</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm + 2,
  },
  copy: {
    flexShrink: 1,
  },
  title: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.lg,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.4,
    lineHeight: 20,
  },
  subtitle: {
    fontFamily: ThemeFonts.medium,
    fontSize: 11,
    color: ThemeColors.textMuted,
    marginTop: 1,
  },
});
