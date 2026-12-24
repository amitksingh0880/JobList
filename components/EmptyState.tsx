import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';
import {
  EmptyBookmarksIllustration,
  EmptyCategoryIllustration,
  EmptySearchIllustration,
} from './illustrations/HairlineIllustrations';
import { NeoButton } from './ui/NeoButton';

export type EmptyStateVariant = 'search' | 'bookmarks' | 'category' | 'generic';

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

/**
 * Context-aware neubrutalist empty state integrating selective Hairline isometric SVGs
 * and actionable recovery CTAs.
 */
export function EmptyState({
  variant = 'generic',
  icon = 'document-text-outline',
  title,
  subtitle,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  const renderVisual = () => {
    if (variant === 'bookmarks') return <EmptyBookmarksIllustration size={156} />;
    if (variant === 'search') return <EmptySearchIllustration size={156} />;
    if (variant === 'category') return <EmptyCategoryIllustration size={156} />;
    return (
      <View style={styles.iconFallback}>
        <Ionicons name={icon} size={36} color={ThemeColors.textPrimary} />
      </View>
    );
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        {renderVisual()}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {(actionLabel && onAction) || (secondaryLabel && onSecondaryAction) ? (
          <View style={styles.actions}>
            {actionLabel && onAction ? (
              <NeoButton label={actionLabel} onPress={onAction} variant="primary" size="md" />
            ) : null}
            {secondaryLabel && onSecondaryAction ? (
              <NeoButton
                label={secondaryLabel}
                onPress={onSecondaryAction}
                variant="secondary"
                size="md"
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ThemeSpacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    borderRadius: ThemeBorderRadius.lg,
    paddingHorizontal: ThemeSpacing.xl,
    paddingVertical: ThemeSpacing.xxl,
    alignItems: 'center',
    ...ThemeShadow.card,
  },
  iconFallback: {
    width: 72,
    height: 72,
    borderRadius: ThemeBorderRadius.lg,
    backgroundColor: ThemeColors.primaryLight,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ThemeSpacing.sm,
  },
  title: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.xl,
    lineHeight: ThemeFonts.lineHeights.xl,
    color: ThemeColors.textPrimary,
    textAlign: 'center',
    marginTop: ThemeSpacing.sm,
  },
  subtitle: {
    fontFamily: ThemeFonts.regular,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: 20,
    color: ThemeColors.textMuted,
    textAlign: 'center',
    marginTop: ThemeSpacing.xs + 2,
    maxWidth: 360,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: ThemeSpacing.sm,
    marginTop: ThemeSpacing.lg,
  },
});
