import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../../constants/theme';

export type NeoButtonVariant = 'primary' | 'secondary' | 'accent' | 'info' | 'danger' | 'dark' | 'ghost';
export type NeoButtonSize = 'sm' | 'md' | 'lg';

interface NeoButtonProps {
  label: string;
  onPress: () => void;
  variant?: NeoButtonVariant;
  size?: NeoButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const VARIANT_STYLES: Record<NeoButtonVariant, { bg: string; fg: string; border: string; shadow: boolean }> = {
  primary: { bg: ThemeColors.primary, fg: ThemeColors.textPrimary, border: ThemeColors.border, shadow: true },
  secondary: { bg: ThemeColors.surface, fg: ThemeColors.textPrimary, border: ThemeColors.border, shadow: true },
  accent: { bg: ThemeColors.accent, fg: ThemeColors.textPrimary, border: ThemeColors.border, shadow: true },
  info: { bg: ThemeColors.accentBlue, fg: ThemeColors.textPrimary, border: ThemeColors.border, shadow: true },
  danger: { bg: ThemeColors.danger, fg: ThemeColors.textPrimary, border: ThemeColors.border, shadow: true },
  dark: { bg: ThemeColors.textPrimary, fg: ThemeColors.textInverse, border: ThemeColors.border, shadow: true },
  ghost: { bg: 'transparent', fg: ThemeColors.textPrimary, border: 'transparent', shadow: false },
};

const SIZE_STYLES: Record<NeoButtonSize, { minHeight: number; px: number; py: number; fontSize: number; iconSize: number }> = {
  sm: { minHeight: 38, px: ThemeSpacing.md, py: 7, fontSize: ThemeFonts.sizes.xs, iconSize: 15 },
  md: { minHeight: 44, px: ThemeSpacing.lg, py: 10, fontSize: ThemeFonts.sizes.sm, iconSize: 17 },
  lg: { minHeight: 50, px: ThemeSpacing.xl, py: 12, fontSize: ThemeFonts.sizes.md, iconSize: 19 },
};

/**
 * Tactile neubrutalist button primitive inspired by Astryx's composable variant pattern.
 * Depresses cleanly into its offset shadow on press for authentic mechanical feedback.
 */
export function NeoButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  style,
  textStyle,
}: NeoButtonProps) {
  const v = VARIANT_STYLES[variant];
  const s = SIZE_STYLES[size];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed, hovered }: any) => [
        styles.base,
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          minHeight: s.minHeight,
          paddingHorizontal: s.px,
          paddingVertical: s.py,
          borderWidth: variant === 'ghost' ? 0 : ThemeBorderWidth.default,
        },
        v.shadow && !pressed && (hovered ? ThemeShadow.button : ThemeShadow.xs),
        v.shadow && pressed && styles.pressed,
        hovered && !pressed && variant !== 'ghost' && styles.hovered,
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        Platform.OS === 'web' && ({ cursor: disabled ? 'not-allowed' : 'pointer', transition: 'transform 120ms ease, box-shadow 120ms ease' } as any),
        style,
      ]}
    >
      <View style={styles.content}>
        {icon ? <Ionicons name={icon} size={s.iconSize} color={v.fg} /> : null}
        <Text
          style={[
            styles.label,
            { color: v.fg, fontSize: s.fontSize },
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {iconRight ? <Ionicons name={iconRight} size={s.iconSize} color={v.fg} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: ThemeBorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ThemeSpacing.xs + 2,
  },
  label: {
    fontFamily: ThemeFonts.bold,
    letterSpacing: 0.1,
  },
  hovered: {
    transform: [{ translateX: -1 }, { translateY: -1 }],
  },
  pressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
});
