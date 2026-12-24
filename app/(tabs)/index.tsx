import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useJobs } from '../../hooks/useJobs';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useResponsive } from '../../hooks/useResponsive';
import {
  getCategoryCounts,
  getSnapshotSummary,
  getStatusCounts,
} from '../../services/jobsService';
import { JobCard } from '../../components/JobCard';
import { SkeletonJobCard } from '../../components/SkeletonJobCard';
import { CategoryChip } from '../../components/CategoryChip';
import { JobDetailSheet } from '../../components/JobDetailSheet';
import { EmptyState } from '../../components/EmptyState';
import { AppHeader } from '../../components/ui/AppHeader';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { JOB_CATEGORIES, JOB_TABS, type JobTabKey } from '../../constants/categories';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeLayout,
  ThemeShadow,
  ThemeSpacing,
} from '../../constants/theme';
import type { Job, JobSortBy } from '../../types/job';

const SORT_OPTIONS: { key: JobSortBy; label: string }[] = [
  { key: 'deadline', label: 'Deadline' },
  { key: 'newest', label: 'Newest' },
  { key: 'posts', label: 'Most Posts' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { isDesktop, isTablet, jobGridColumns } = useResponsive();
  const {
    jobs,
    allJobs,
    filter,
    loading,
    refreshing,
    onRefresh,
    setCategory,
    setStatus,
    setIncludeExpired,
    setSortBy,
    resetFilter,
  } = useJobs();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const snapshot = useMemo(() => getSnapshotSummary(allJobs), [allJobs]);
  const categoryCounts = useMemo(() => getCategoryCounts(allJobs), [allJobs]);
  const statusCounts = useMemo(
    () => getStatusCounts(allJobs, filter.category, Boolean(filter.includeExpired)),
    [allJobs, filter.category, filter.includeExpired]
  );

  const hasCustomFilter =
    filter.category !== 'All' || Boolean(filter.includeExpired) || (filter.sortBy ?? 'deadline') !== 'deadline';

  const handleJobPress = (job: Job) => {
    setSelectedJob(job);
    setSheetVisible(true);
  };

  const handleViewFull = () => {
    if (!selectedJob) return;
    const id = selectedJob.id;
    setSheetVisible(false);
    setTimeout(() => router.push(`/job/${id}`), 120);
  };

  const horizontalPadding = isDesktop ? ThemeSpacing.xl : ThemeSpacing.lg;

  const renderEmpty = () => {
    // Special honest guidance when all latest jobs in the bundled snapshot are past deadline
    if (filter.status === 'latest' && !filter.includeExpired && snapshot.expiredLatest > 0) {
      return (
        <EmptyState
          variant="category"
          title="No Active Deadlines in This Snapshot"
          subtitle={`All ${snapshot.totalLatest} Latest Jobs currently indexed are past their closing date. Browse archived notices to review details or switch to Results & Admit Cards.`}
          actionLabel={`Show ${snapshot.expiredLatest} Archived`}
          onAction={() => setIncludeExpired(true)}
          secondaryLabel="View Results"
          onSecondaryAction={() => setStatus('results')}
        />
      );
    }

    return (
      <EmptyState
        variant="category"
        title="No matching listings"
        subtitle="Try selecting another category or clearing your active filters."
        actionLabel="Reset Filters"
        onAction={resetFilter}
      />
    );
  };

  const listHeader = (
    <View style={styles.headerBlock}>
      {/* Screen Header */}
      <View style={styles.topHeaderRow}>
        {!isDesktop ? (
          <View style={styles.mobileLogoWrap}>
            <BrandLogo size={42} />
          </View>
        ) : null}
        <View style={styles.headerFlex}>
          <AppHeader
            title={isDesktop ? 'Government Job Feed' : 'Sarkari Naukri'}
            subtitle={
              isDesktop
                ? 'Browse verified recruitment notices, results, admit cards, and official PDFs.'
                : 'Indian government jobs, results & PDFs'
            }
            right={
              !isDesktop ? (
                <View style={styles.headerActions}>
                  <Pressable
                    style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
                    onPress={() => router.push('/search')}
                    accessibilityRole="button"
                    accessibilityLabel="Open search"
                  >
                    <Ionicons name="search" size={19} color={ThemeColors.textPrimary} />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
                    onPress={() => router.push('/notifications')}
                    accessibilityRole="button"
                    accessibilityLabel="Open official documents"
                  >
                    <Ionicons name="document-text-outline" size={19} color={ThemeColors.textPrimary} />
                  </Pressable>
                </View>
              ) : undefined
            }
          />
        </View>
      </View>

      {/* Desktop / Tablet Snapshot Overview Strip */}
      {(isDesktop || isTablet) && !loading ? (
        <View style={styles.summaryStrip}>
          <SummaryCard
            label="Active Latest"
            value={snapshot.activeLatest}
            meta={`${snapshot.expiredLatest} archived`}
            bg={ThemeColors.primaryLight}
          />
          <SummaryCard
            label="Results Out"
            value={snapshot.results}
            meta="Merit & scorecards"
            bg={ThemeColors.accent}
            onPress={() => setStatus('results')}
          />
          <SummaryCard
            label="Admit Cards"
            value={snapshot.admitCards}
            meta="Hall tickets & city"
            bg={ThemeColors.accentPeach}
            onPress={() => setStatus('admit_card')}
          />
          <SummaryCard
            label="Answer Keys"
            value={snapshot.answerKeys}
            meta="Response sheets"
            bg={ThemeColors.accentBlue}
            onPress={() => setStatus('answer_key')}
          />
        </View>
      ) : null}

      {/* Recruitment Status Segmented Tabs (with real dataset counts) */}
      <View style={styles.statusGrid}>
        {JOB_TABS.map((tab) => {
          const isActive = filter.status === tab.key;
          const count = statusCounts[tab.key];
          return (
            <Pressable
              key={tab.key}
              onPress={() => setStatus(tab.key as JobTabKey)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label}, ${count} listings`}
              style={({ pressed, hovered }: any) => [
                styles.statusTab,
                isDesktop || isTablet ? styles.statusTabWide : styles.statusTabMobile,
                { backgroundColor: isActive ? tab.color : ThemeColors.surface },
                isActive && !pressed && ThemeShadow.xs,
                !isActive && hovered && styles.statusTabHover,
                pressed && styles.statusTabPressed,
                Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
              ]}
            >
              <Text style={[styles.statusLabel, isActive && styles.statusLabelActive]} numberOfLines={1}>
                {tab.label}
              </Text>
              <View style={[styles.statusCount, isActive && styles.statusCountActive]}>
                <Text style={[styles.statusCountText, ThemeFonts.tabular]}>{count}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Category Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        {JOB_CATEGORIES.map((cat) => (
          <CategoryChip
            key={cat.key}
            category={cat}
            isSelected={filter.category === cat.key}
            count={categoryCounts[cat.key]}
            onPress={setCategory}
          />
        ))}
      </ScrollView>

      {/* Toolbar: Count + Sort + Archive Toggle + Reset */}
      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          <Text style={[styles.resultCount, ThemeFonts.tabular]}>
            <Text style={styles.resultCountStrong}>{jobs.length}</Text>{' '}
            {jobs.length === 1 ? 'listing' : 'listings'}
          </Text>

          {filter.status === 'latest' ? (
            <Pressable
              onPress={() => setIncludeExpired(!filter.includeExpired)}
              accessibilityRole="switch"
              accessibilityState={{ checked: Boolean(filter.includeExpired) }}
              style={({ pressed }) => [
                styles.toggleChip,
                filter.includeExpired && styles.toggleChipActive,
                pressed && styles.togglePressed,
                Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
              ]}
            >
              <Ionicons
                name={filter.includeExpired ? 'eye-outline' : 'eye-off-outline'}
                size={14}
                color={ThemeColors.textPrimary}
              />
              <Text style={styles.toggleText}>
                {filter.includeExpired ? 'Showing Expired' : 'Include Expired'}
              </Text>
            </Pressable>
          ) : null}

          {hasCustomFilter ? (
            <Pressable
              onPress={resetFilter}
              accessibilityRole="button"
              style={styles.resetBtn}
            >
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sortGroup}>
          {SORT_OPTIONS.map((opt) => {
            const active = (filter.sortBy ?? 'deadline') === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setSortBy(opt.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.sortBtn,
                  active && styles.sortBtnActive,
                  Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                ]}
              >
                <Text style={[styles.sortText, active && styles.sortTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {loading ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.constrained}>
            {listHeader}
            <View style={styles.skeletonGrid}>
              {Array.from({ length: 6 }).map((_, i) => (
                <View key={i} style={jobGridColumns > 1 ? styles.gridItemHalf : styles.gridItemFull}>
                  <SkeletonJobCard />
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          key={`home-cols-${jobGridColumns}`}
          data={jobs}
          numColumns={jobGridColumns}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={renderEmpty}
          columnWrapperStyle={jobGridColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: horizontalPadding },
            jobs.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ThemeColors.textPrimary}
              colors={[ThemeColors.textPrimary]}
            />
          }
          renderItem={({ item }) => (
            <View style={jobGridColumns > 1 ? styles.gridCol : styles.singleCol}>
              <JobCard
                job={item}
                isBookmarked={isBookmarked(item.id)}
                onPress={() => handleJobPress(item)}
                onBookmark={() => toggleBookmark(item.id)}
              />
            </View>
          )}
        />
      )}

      <JobDetailSheet
        job={selectedJob}
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        onViewFull={handleViewFull}
        isBookmarked={selectedJob ? isBookmarked(selectedJob.id) : false}
        onBookmark={() => selectedJob && toggleBookmark(selectedJob.id)}
      />
    </SafeAreaView>
  );
}

function SummaryCard({
  label,
  value,
  meta,
  bg,
  onPress,
}: {
  label: string;
  value: number;
  meta: string;
  bg: string;
  onPress?: () => void;
}) {
  const inner = (
    <View style={[styles.summaryCard, { backgroundColor: bg }]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, ThemeFonts.tabular]}>{value}</Text>
      <Text style={styles.summaryMeta}>{meta}</Text>
    </View>
  );

  if (!onPress) return <View style={styles.summaryWrap}>{inner}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.summaryWrap,
        pressed && { transform: [{ translateX: 1.5 }, { translateY: 1.5 }] },
        Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
      ]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollInner: {
    paddingBottom: ThemeSpacing.xxxl,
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
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm + 2,
  },
  mobileLogoWrap: {
    paddingTop: ThemeSpacing.sm,
  },
  headerFlex: {
    flex: 1,
    minWidth: 0,
  },
  headerActions: {
    flexDirection: 'row',
    gap: ThemeSpacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: ThemeBorderRadius.md,
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...ThemeShadow.xs,
  },
  iconBtnPressed: {
    transform: [{ translateX: 1.5 }, { translateY: 1.5 }],
  },

  // Summary strip (tablet/desktop)
  summaryStrip: {
    flexDirection: 'row',
    gap: ThemeSpacing.md,
  },
  summaryWrap: {
    flex: 1,
    minWidth: 0,
  },
  summaryCard: {
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
    gap: 2,
    ...ThemeShadow.xs,
  },
  summaryLabel: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  summaryValue: {
    fontFamily: ThemeFonts.display,
    fontSize: 26,
    lineHeight: 32,
    color: ThemeColors.textPrimary,
  },
  summaryMeta: {
    fontFamily: ThemeFonts.medium,
    fontSize: 11,
    color: ThemeColors.textSecondary,
  },

  // Status tabs
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
  },
  statusTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: 10,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    gap: ThemeSpacing.sm,
  },
  statusTabMobile: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  statusTabWide: {
    flex: 1,
    minWidth: 150,
  },
  statusTabHover: {
    backgroundColor: ThemeColors.surfaceSecondary,
  },
  statusTabPressed: {
    transform: [{ translateX: 1.5 }, { translateY: 1.5 }],
  },
  statusLabel: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textSecondary,
    flexShrink: 1,
  },
  statusLabelActive: {
    fontFamily: ThemeFonts.display,
    color: ThemeColors.textPrimary,
  },
  statusCount: {
    minWidth: 26,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.neutralChip,
    alignItems: 'center',
  },
  statusCountActive: {
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
  },
  statusCountText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    color: ThemeColors.textPrimary,
  },

  // Category chips
  categoryScroll: {
    gap: ThemeSpacing.sm,
    paddingVertical: 2,
  },

  // Toolbar
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
    paddingTop: ThemeSpacing.xs,
  },
  toolbarLeft: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
  },
  resultCount: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textMuted,
  },
  resultCountStrong: {
    fontFamily: ThemeFonts.display,
    color: ThemeColors.textPrimary,
  },
  toggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: ThemeSpacing.sm + 2,
    paddingVertical: 6,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    minHeight: 34,
  },
  toggleChipActive: {
    backgroundColor: ThemeColors.primaryLight,
  },
  togglePressed: {
    opacity: 0.8,
  },
  toggleText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  resetBtn: {
    paddingHorizontal: ThemeSpacing.sm,
    paddingVertical: 6,
  },
  resetText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.dangerText,
    textDecorationLine: 'underline',
  },
  sortGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    overflow: 'hidden',
  },
  sortBtn: {
    paddingHorizontal: ThemeSpacing.sm + 2,
    paddingVertical: 7,
    minHeight: 34,
    justifyContent: 'center',
  },
  sortBtnActive: {
    backgroundColor: ThemeColors.textPrimary,
  },
  sortText: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: 12,
    color: ThemeColors.textSecondary,
  },
  sortTextActive: {
    color: ThemeColors.textInverse,
    fontFamily: ThemeFonts.bold,
  },

  // Grid items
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
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.md,
  },
  gridItemHalf: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  gridItemFull: {
    width: '100%',
  },
});
