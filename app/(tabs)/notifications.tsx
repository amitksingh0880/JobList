import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonJobCard } from '../../components/SkeletonJobCard';
import { AppHeader } from '../../components/ui/AppHeader';
import { Badge } from '../../components/ui/Badge';
import { NeoButton } from '../../components/ui/NeoButton';
import { DocsIllustration } from '../../components/illustrations/HairlineIllustrations';
import { useJobs } from '../../hooks/useJobs';
import { useResponsive } from '../../hooks/useResponsive';
import {
  cleanDisplayText,
  formatIndianDate,
  isDirectPdfLink,
  openExternalLink,
} from '../../services/jobsService';
import { JOB_CATEGORIES } from '../../constants/categories';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeLayout,
  ThemeShadow,
  ThemeSpacing,
} from '../../constants/theme';
import type { CategoryKey } from '../../constants/theme';
import type { Job } from '../../types/job';

/**
 * Official Documents & Notifications Browser
 * Accurately reflects its true purpose: browsing official notification PDFs and apply portals
 * from the indexed dataset (not fake push notifications).
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const { isDesktop, jobGridColumns } = useResponsive();
  const { allJobs, loading } = useJobs();
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfOnly, setPdfOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryKey>('All');

  const jobsWithDocs = useMemo(() => allJobs.filter((job) => Boolean(job.notificationLink)), [allJobs]);
  const directPdfCount = useMemo(
    () => jobsWithDocs.filter((job) => isDirectPdfLink(job.notificationLink)).length,
    [jobsWithDocs]
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobsWithDocs.filter((job) => {
      if (pdfOnly && !isDirectPdfLink(job.notificationLink)) return false;
      if (categoryFilter !== 'All' && job.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.department.toLowerCase().includes(q) ||
        job.category.toLowerCase().includes(q) ||
        Boolean(job.qualification && job.qualification.toLowerCase().includes(q))
      );
    });
  }, [jobsWithDocs, searchQuery, pdfOnly, categoryFilter]);

  const horizontalPadding = isDesktop ? ThemeSpacing.xl : ThemeSpacing.lg;

  const headerBlock = (
    <View style={styles.headerBlock}>
      <AppHeader
        title="Official Documents"
        subtitle="Direct access to notification PDFs, advertisements, and official apply links."
        right={isDesktop ? <DocsIllustration size={84} /> : undefined}
      />

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Filter documents by exam, department, or qualification..."
      />

      {/* Document type switch + Category filter */}
      <View style={styles.filterRow}>
        <Pressable
          onPress={() => setPdfOnly(false)}
          accessibilityRole="button"
          accessibilityState={{ selected: !pdfOnly }}
          style={[
            styles.typeChip,
            !pdfOnly && styles.typeChipActive,
            Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
          ]}
        >
          <Text style={[styles.typeChipText, !pdfOnly && styles.typeChipTextActive]}>
            All ({jobsWithDocs.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setPdfOnly(true)}
          accessibilityRole="button"
          accessibilityState={{ selected: pdfOnly }}
          style={[
            styles.typeChip,
            pdfOnly && styles.typeChipActive,
            Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
          ]}
        >
          <Ionicons
            name="document-attach-outline"
            size={14}
            color={pdfOnly ? ThemeColors.textInverse : ThemeColors.textPrimary}
          />
          <Text style={[styles.typeChipText, pdfOnly && styles.typeChipTextActive]}>
            Direct PDFs ({directPdfCount})
          </Text>
        </Pressable>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScroll}
          style={styles.catScrollWrap}
        >
          {JOB_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setCategoryFilter(cat.key)}
                style={[
                  styles.catPill,
                  active && { backgroundColor: cat.key === 'All' ? ThemeColors.primary : cat.color },
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                ]}
              >
                <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <Text style={[styles.countText, ThemeFonts.tabular]}>
        Showing <Text style={styles.countStrong}>{filteredJobs.length}</Text>{' '}
        {filteredJobs.length === 1 ? 'document' : 'documents'}
      </Text>
    </View>
  );

  const renderDocCard = ({ item }: { item: Job }) => {
    const categoryColor =
      ThemeColors.categories[item.category as keyof typeof ThemeColors.categories] ??
      ThemeColors.surfaceSecondary;
    const isPdf = isDirectPdfLink(item.notificationLink);
    const hasDistinctApply = Boolean(item.applyLink) && item.applyLink !== item.notificationLink;

    return (
      <View style={jobGridColumns > 1 ? styles.gridCol : styles.singleCol}>
        <View style={styles.card}>
          <View style={[styles.stripe, { backgroundColor: categoryColor }]} />
          <View style={styles.cardBody}>
            <Pressable
              onPress={() => router.push(`/job/${item.id}`)}
              style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : undefined}
              accessibilityRole="button"
              accessibilityLabel={`View details for ${cleanDisplayText(item.title)}`}
            >
              <View style={styles.topRow}>
                <Badge
                  label={item.category === 'State' ? 'State PSC' : item.category}
                  tone="custom"
                  customBg={categoryColor}
                />
                <Badge
                  label={isPdf ? 'Official PDF' : 'Notice Link'}
                  tone={isPdf ? 'success' : 'warning'}
                  icon={isPdf ? 'document-attach-outline' : 'link-outline'}
                />
              </View>

              <Text style={styles.jobTitle} numberOfLines={2}>
                {cleanDisplayText(item.title)}
              </Text>

              <View style={styles.metaRow}>
                <Ionicons name="business-outline" size={14} color={ThemeColors.textMuted} />
                <Text style={styles.department} numberOfLines={1}>
                  {cleanDisplayText(item.department)}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={14} color={ThemeColors.textMuted} />
                <Text style={[styles.metaMuted, ThemeFonts.tabular]}>
                  Last date: {formatIndianDate(item.lastDate)}
                </Text>
              </View>
            </Pressable>

            <View style={styles.divider} />

            {/* Visually distinct PDF vs Apply Online actions */}
            <View style={styles.actions}>
              {item.notificationLink ? (
                <NeoButton
                  label={isPdf ? 'View PDF' : 'Open Notice'}
                  onPress={() => openExternalLink(item.notificationLink)}
                  variant="info"
                  size="sm"
                  icon="document-text-outline"
                  style={styles.actionBtn}
                />
              ) : null}
              {hasDistinctApply ? (
                <NeoButton
                  label="Apply Online"
                  onPress={() => openExternalLink(item.applyLink)}
                  variant="primary"
                  size="sm"
                  icon="open-outline"
                  style={styles.actionBtn}
                />
              ) : (
                <NeoButton
                  label="Full Details"
                  onPress={() => router.push(`/job/${item.id}`)}
                  variant="secondary"
                  size="sm"
                  iconRight="arrow-forward"
                  style={styles.actionBtn}
                />
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {loading ? (
        <ScrollView contentContainerStyle={[styles.scrollInner, { paddingHorizontal: horizontalPadding }]}>
          <View style={styles.constrained}>
            {headerBlock}
            <View style={styles.skeletonList}>
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonJobCard key={i} />
              ))}
            </View>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          key={`docs-cols-${jobGridColumns}`}
          data={filteredJobs}
          numColumns={jobGridColumns}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={headerBlock}
          ListEmptyComponent={
            <EmptyState
              variant="search"
              title="No documents found"
              subtitle="Adjust your search keyword, category, or PDF filter to browse available notices."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearchQuery('');
                setPdfOnly(false);
                setCategoryFilter('All');
              }}
            />
          }
          columnWrapperStyle={jobGridColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: horizontalPadding },
            filteredJobs.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          renderItem={renderDocCard}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollInner: {
    paddingBottom: ThemeSpacing.xxl,
  },
  constrained: {
    width: '100%',
    maxWidth: ThemeLayout.contentMaxWidth,
    alignSelf: 'center',
  },
  listContent: {
    width: '100%',
    maxWidth: ThemeLayout.contentMaxWidth,
    alignSelf: 'center',
    paddingBottom: ThemeSpacing.xxl,
  },
  listContentEmpty: {
    flexGrow: 1,
  },
  headerBlock: {
    gap: ThemeSpacing.md,
    marginBottom: ThemeSpacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 38,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
  },
  typeChipActive: {
    backgroundColor: ThemeColors.textPrimary,
  },
  typeChipText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  typeChipTextActive: {
    color: ThemeColors.textInverse,
  },
  catScrollWrap: {
    flexShrink: 1,
  },
  catScroll: {
    gap: 6,
    alignItems: 'center',
  },
  catPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    minHeight: 34,
    justifyContent: 'center',
  },
  catPillText: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: 12,
    color: ThemeColors.textSecondary,
  },
  catPillTextActive: {
    fontFamily: ThemeFonts.bold,
    color: ThemeColors.textPrimary,
  },
  countText: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textMuted,
  },
  countStrong: {
    fontFamily: ThemeFonts.display,
    color: ThemeColors.textPrimary,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.lg,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    height: '100%' as any,
    ...ThemeShadow.xs,
  },
  stripe: {
    width: 7,
    borderTopLeftRadius: ThemeBorderRadius.lg - 2,
    borderBottomLeftRadius: ThemeBorderRadius.lg - 2,
    borderRightWidth: ThemeBorderWidth.hairline,
    borderRightColor: ThemeColors.border,
  },
  cardBody: {
    flex: 1,
    padding: ThemeSpacing.lg,
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
    marginBottom: ThemeSpacing.sm,
  },
  jobTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: 16,
    lineHeight: 22,
    color: ThemeColors.textPrimary,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  department: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textSecondary,
    flex: 1,
  },
  metaMuted: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.borderSubtle,
    marginVertical: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: ThemeSpacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  skeletonList: {
    gap: ThemeSpacing.md,
  },
  columnWrapper: {
    gap: ThemeSpacing.md,
    marginBottom: ThemeSpacing.md,
  },
  gridCol: {
    flex: 1,
    minWidth: 0,
  },
  singleCol: {
    marginBottom: ThemeSpacing.md,
  },
});
