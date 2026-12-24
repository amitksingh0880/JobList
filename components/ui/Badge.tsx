import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
} from '../../constants/theme';

export type BadgeTone =
  | 'neutral'
  | 'new'
  | 'urgent'
  | 'warning'
  | 'expired'
  | 'info'
  | 'success'
  | 'dark'
  | 'custom';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  customBg?: string;
  customText?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  tabular?: boolean;
}

const TONES: Record<Exclude<BadgeTone, 'custom'>, { bg: string; fg: string; border: string }> = {
  neutral: { bg: ThemeColors.neutralChip, fg: ThemeColors.textSecondary, border: ThemeColors.border },
  new: { bg: ThemeColors.success, fg: ThemeColors.successText, border: ThemeColors.border },
  urgent: { bg: ThemeColors.danger, fg: ThemeColors.dangerText, border: ThemeColors.border },
  warning: { bg: ThemeColors.warning, fg: ThemeColors.warningText, border: ThemeColors.border },
  expired: { bg: ThemeColors.expiredBg, fg: ThemeColors.textMuted, border: ThemeColors.borderMuted },
  info: { bg: ThemeColors.info, fg: ThemeColors.infoText, border: ThemeColors.border },
  success: { bg: ThemeColors.success, fg: ThemeColors.successText, border: ThemeColors.border },
  dark: { bg: ThemeColors.textPrimary, fg: ThemeColors.textInverse, border: ThemeColors.border },
};

/**
 * High-contrast, restrained badge primitive — intentionally flat (no nested drop shadows)
 * so cards stay scannable and calm.
 */
export function Badge({
  label,
  tone = 'neutral',
  customBg,
  customText,
  icon,
  style,
  tabular = false,
}: BadgeProps) {
  const colors =
    tone === 'custom'
      ? { bg: customBg ?? ThemeColors.neutralChip, fg: customText ?? ThemeColors.textPrimary, border: ThemeColors.border }
      : TONES[tone];

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg, borderColor: colors.border }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={colors.fg} /> : null}
      <Text style={[styles.text, { color: colors.fg }, tabular && ThemeFonts.tabular]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
  },
});
