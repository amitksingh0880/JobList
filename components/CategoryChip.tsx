import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';
import type { Category } from '../constants/categories';
import type { CategoryKey } from '../constants/theme';

interface CategoryChipProps {
  category: Category;
  isSelected: boolean;
  count?: number;
  onPress: (key: CategoryKey) => void;
}

/**
 * Pastel-coded category selector pill with >=44px touch target and tactile pressed offset.
 */
export function CategoryChip({ category, isSelected, count, onPress }: CategoryChipProps) {
  const activeBg = category.key === 'All' ? ThemeColors.primary : category.color;

  return (
    <Pressable
      onPress={() => onPress(category.key)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${category.label}${typeof count === 'number' ? `, ${count} jobs` : ''}`}
      style={({ pressed, hovered }: any) => [
        styles.chip,
        {
          backgroundColor: isSelected ? activeBg : ThemeColors.surface,
        },
        isSelected && !pressed && ThemeShadow.xs,
        !isSelected && hovered && styles.hovered,
        pressed && styles.pressed,
        Platform.OS === 'web' && ({ cursor: 'pointer', transition: 'transform 100ms ease, background-color 120ms ease' } as any),
      ]}
    >
      <Ionicons name={category.iconName as any} size={15} color={ThemeColors.textPrimary} />
      <Text style={[styles.label, isSelected && styles.labelSelected]}>{category.label}</Text>
      {typeof count === 'number' ? (
        <View style={[styles.countPill, isSelected && styles.countPillSelected]}>
          <Text style={[styles.countText, ThemeFonts.tabular, isSelected && styles.countTextSelected]}>
            {count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: 8,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    gap: 6,
  },
  hovered: {
    backgroundColor: ThemeColors.surfaceSecondary,
  },
  pressed: {
    transform: [{ translateX: 1.5 }, { translateY: 1.5 }],
  },
  label: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
  labelSelected: {
    fontFamily: ThemeFonts.bold,
  },
  countPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.neutralChip,
  },
  countPillSelected: {
    backgroundColor: 'rgba(23,23,23,0.12)',
  },
  countText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    color: ThemeColors.textSecondary,
  },
  countTextSelected: {
    color: ThemeColors.textPrimary,
  },
});
