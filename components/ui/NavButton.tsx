import React, { forwardRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../../constants/theme';

type NavButtonProps = TabTriggerSlotProps & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  badgeCount?: number;
  variant: 'sidebar' | 'bottom';
};

/**
 * Custom navigation button for expo-router/ui TabTrigger (`asChild`).
 * Renders cleanly as either a desktop sidebar item or a mobile bottom tab item.
 */
export const NavButton = forwardRef<View, NavButtonProps>(
  ({ isFocused, label, icon, iconActive, badgeCount, variant, ...props }, ref) => {
    const showBadge = typeof badgeCount === 'number' && badgeCount > 0;

    if (variant === 'sidebar') {
      return (
        <Pressable
          ref={ref}
          {...props}
          accessibilityRole="tab"
          accessibilityState={{ selected: Boolean(isFocused) }}
          accessibilityLabel={showBadge ? `${label}, ${badgeCount} saved` : label}
          style={({ hovered, pressed }: any) => [
            styles.sidebarItem,
            isFocused && styles.sidebarItemActive,
            !isFocused && hovered && styles.sidebarItemHover,
            pressed && styles.sidebarItemPressed,
            Platform.OS === 'web' &&
              ({ cursor: 'pointer', transition: 'transform 100ms ease, background-color 120ms ease' } as any),
          ]}
        >
          <Ionicons
            name={isFocused ? iconActive : icon}
            size={20}
            color={ThemeColors.textPrimary}
          />
          <Text style={[styles.sidebarLabel, isFocused && styles.sidebarLabelActive]}>
            {label}
          </Text>
          {showBadge ? (
            <View style={styles.sidebarBadge}>
              <Text style={[styles.badgeText, ThemeFonts.tabular]}>{badgeCount}</Text>
            </View>
          ) : null}
        </Pressable>
      );
    }

    return (
      <Pressable
        ref={ref}
        {...props}
        accessibilityRole="tab"
        accessibilityState={{ selected: Boolean(isFocused) }}
        accessibilityLabel={showBadge ? `${label}, ${badgeCount} saved` : label}
        style={styles.bottomItem}
      >
        <View style={[styles.bottomIconWrap, isFocused && styles.bottomIconWrapActive]}>
          <Ionicons
            name={isFocused ? iconActive : icon}
            size={20}
            color={ThemeColors.textPrimary}
          />
          {showBadge ? (
            <View style={styles.bottomBadge}>
              <Text style={[styles.bottomBadgeText, ThemeFonts.tabular]}>
                {badgeCount! > 99 ? '99+' : badgeCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.bottomLabel, isFocused && styles.bottomLabelActive]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
);

NavButton.displayName = 'NavButton';

const styles = StyleSheet.create({
  // Desktop sidebar item
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.md,
    minHeight: 46,
    paddingHorizontal: ThemeSpacing.md,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: 'transparent',
  },
  sidebarItemHover: {
    backgroundColor: ThemeColors.surfaceSecondary,
    borderColor: ThemeColors.borderSubtle,
  },
  sidebarItemActive: {
    backgroundColor: ThemeColors.primaryLight,
    borderColor: ThemeColors.border,
    ...ThemeShadow.xs,
  },
  sidebarItemPressed: {
    transform: [{ translateX: 1.5 }, { translateY: 1.5 }],
  },
  sidebarLabel: {
    flex: 1,
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textSecondary,
  },
  sidebarLabelActive: {
    fontFamily: ThemeFonts.display,
    color: ThemeColors.textPrimary,
  },
  sidebarBadge: {
    minWidth: 24,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    color: ThemeColors.textPrimary,
  },

  // Mobile bottom tab item
  bottomItem: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 56,
    paddingVertical: 6,
  },
  bottomIconWrap: {
    width: 44,
    height: 30,
    borderRadius: ThemeBorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: ThemeBorderWidth.control,
    borderColor: 'transparent',
  },
  bottomIconWrapActive: {
    backgroundColor: ThemeColors.primaryLight,
    borderColor: ThemeColors.border,
  },
  bottomLabel: {
    fontFamily: ThemeFonts.medium,
    fontSize: 11,
    color: ThemeColors.textMuted,
  },
  bottomLabelActive: {
    fontFamily: ThemeFonts.bold,
    color: ThemeColors.textPrimary,
  },
  bottomBadge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.dangerSolid,
    borderWidth: 1.5,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBadgeText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 10,
    color: ThemeColors.textPrimary,
    lineHeight: 12,
  },
});
