import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TabList, TabSlot, TabTrigger, useTabsWithTriggers } from 'expo-router/ui';
import type { UseTabsWithTriggersOptions } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useResponsive } from '../../hooks/useResponsive';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useJobs } from '../../hooks/useJobs';
import { formatIndianDate, getSnapshotSummary } from '../../services/jobsService';
import { NavButton } from '../../components/ui/NavButton';
import { BrandWordmark } from '../../components/ui/BrandLogo';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeLayout,
  ThemeSpacing,
} from '../../constants/theme';

const NAV_ITEMS = [
  {
    name: 'index',
    href: '/' as const,
    label: 'Home',
    shortLabel: 'Home',
    icon: 'home-outline' as const,
    iconActive: 'home' as const,
  },
  {
    name: 'categories',
    href: '/categories' as const,
    label: 'Explore',
    shortLabel: 'Explore',
    icon: 'compass-outline' as const,
    iconActive: 'compass' as const,
  },
  {
    name: 'search',
    href: '/search' as const,
    label: 'Search',
    shortLabel: 'Search',
    icon: 'search-outline' as const,
    iconActive: 'search' as const,
  },
  {
    name: 'notifications',
    href: '/notifications' as const,
    label: 'Official Docs',
    shortLabel: 'Docs',
    icon: 'document-text-outline' as const,
    iconActive: 'document-text' as const,
  },
  {
    name: 'bookmarks',
    href: '/bookmarks' as const,
    label: 'Saved',
    shortLabel: 'Saved',
    icon: 'bookmark-outline' as const,
    iconActive: 'bookmark' as const,
  },
];

const TAB_TRIGGERS: UseTabsWithTriggersOptions['triggers'] = NAV_ITEMS.map((item) => ({
  type: 'internal',
  name: item.name,
  href: item.href,
}));

/**
 * Responsive application shell powered by expo-router/ui (SDK 56).
 * Uses `useTabsWithTriggers` so screens stay registered regardless of wrapper layout
 * or desktop/mobile breakpoint switching.
 */
export default function TabsLayout() {
  const { isDesktop } = useResponsive();
  const insets = useSafeAreaInsets();
  const { bookmarkedIds } = useBookmarks();
  const { allJobs } = useJobs();

  const { NavigationContent } = useTabsWithTriggers({
    triggers: TAB_TRIGGERS,
  });

  const snapshot = useMemo(() => getSnapshotSummary(allJobs), [allJobs]);
  const savedCount = bookmarkedIds.size;

  return (
    <NavigationContent>
      <View style={[styles.shell, isDesktop ? styles.shellDesktop : styles.shellMobile]}>
        {/* Desktop Sidebar Rail */}
        {isDesktop ? (
          <View style={styles.sidebar}>
            {/* Brand Lockup */}
            <View style={styles.brand}>
              <BrandWordmark logoSize={42} subtitle="Govt. Job Index" />
            </View>

            {/* Primary Destinations */}
            <TabList style={styles.sidebarNav}>
              {NAV_ITEMS.map((item) => (
                <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
                  <NavButton
                    label={item.label}
                    icon={item.icon}
                    iconActive={item.iconActive}
                    badgeCount={item.name === 'bookmarks' ? savedCount : undefined}
                    variant="sidebar"
                  />
                </TabTrigger>
              ))}
            </TabList>

            {/* Honest Snapshot Footer Card */}
            <View style={styles.snapshotCard}>
              <View style={styles.snapshotHeader}>
                <Ionicons name="layers-outline" size={14} color={ThemeColors.textPrimary} />
                <Text style={styles.snapshotTitle}>Indexed Snapshot</Text>
              </View>
              <View style={styles.snapshotGrid}>
                <View style={styles.snapshotMetric}>
                  <Text style={[styles.snapshotNum, ThemeFonts.tabular]}>{snapshot.total}</Text>
                  <Text style={styles.snapshotLabel}>Records</Text>
                </View>
                <View style={styles.snapshotMetric}>
                  <Text style={[styles.snapshotNum, ThemeFonts.tabular]}>
                    {snapshot.directPdfCount}
                  </Text>
                  <Text style={styles.snapshotLabel}>PDFs</Text>
                </View>
              </View>
              {snapshot.latestDeadline ? (
                <Text style={styles.snapshotFoot}>
                  Latest deadline in file: {formatIndianDate(snapshot.latestDeadline)}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Active Screen Slot */}
        <View style={styles.content}>
          <TabSlot />
        </View>

        {/* Mobile / Tablet Docked Bottom Navigation */}
        {!isDesktop ? (
          <TabList
            style={[
              styles.bottomBar,
              {
                paddingBottom: Math.max(insets.bottom, 6),
              },
            ]}
          >
            {NAV_ITEMS.map((item) => (
              <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
                <NavButton
                  label={item.shortLabel}
                  icon={item.icon}
                  iconActive={item.iconActive}
                  badgeCount={item.name === 'bookmarks' ? savedCount : undefined}
                  variant="bottom"
                />
              </TabTrigger>
            ))}
          </TabList>
        ) : null}
      </View>
    </NavigationContent>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  shellDesktop: {
    flexDirection: 'row',
  },
  shellMobile: {
    flexDirection: 'column',
  },
  content: {
    flex: 1,
    minWidth: 0,
    backgroundColor: ThemeColors.background,
  },

  // Sidebar
  sidebar: {
    width: ThemeLayout.sidebarWidth,
    backgroundColor: ThemeColors.surface,
    borderRightWidth: ThemeBorderWidth.default,
    borderRightColor: ThemeColors.border,
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: ThemeSpacing.xl,
    justifyContent: 'space-between',
    gap: ThemeSpacing.xl,
  },
  brand: {
    paddingHorizontal: ThemeSpacing.xs,
  },
  sidebarNav: {
    flex: 1,
    flexDirection: 'column',
    gap: ThemeSpacing.xs + 2,
    marginTop: ThemeSpacing.sm,
  },
  snapshotCard: {
    backgroundColor: ThemeColors.surfaceSecondary,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
    gap: ThemeSpacing.sm,
  },
  snapshotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  snapshotTitle: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  snapshotGrid: {
    flexDirection: 'row',
    gap: ThemeSpacing.sm,
  },
  snapshotMetric: {
    flex: 1,
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  snapshotNum: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
  },
  snapshotLabel: {
    fontFamily: ThemeFonts.medium,
    fontSize: 11,
    color: ThemeColors.textMuted,
  },
  snapshotFoot: {
    fontFamily: ThemeFonts.medium,
    fontSize: 11,
    lineHeight: 15,
    color: ThemeColors.textMuted,
  },

  // Bottom Navigation (docked cleanly — never obscures list content)
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ThemeColors.surface,
    borderTopWidth: ThemeBorderWidth.default,
    borderTopColor: ThemeColors.border,
    paddingHorizontal: ThemeSpacing.xs,
    paddingTop: 4,
  },
});
