import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ThemeColors, ThemeFonts, ThemeSpacing } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  compact?: boolean;
}

/**
 * Clean, restrained screen header without decorative eyebrow tells or oversized noise.
 */
export function AppHeader({ title, subtitle, right }: AppHeaderProps) {
  const { isDesktop } = useResponsive();

  return (
    <View style={[styles.header, isDesktop && styles.headerDesktop]}>
      <View style={styles.textWrap}>
        <Text style={[styles.title, isDesktop && styles.titleDesktop]}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: ThemeSpacing.md,
    paddingTop: ThemeSpacing.lg,
    paddingBottom: ThemeSpacing.md,
  },
  headerDesktop: {
    paddingTop: ThemeSpacing.xl,
    paddingBottom: ThemeSpacing.lg,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.xxl,
    lineHeight: ThemeFonts.lineHeights.xxl,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.6,
  },
  titleDesktop: {
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
  },
  subtitle: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: ThemeFonts.lineHeights.sm,
    color: ThemeColors.textMuted,
    marginTop: 4,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
  },
});
