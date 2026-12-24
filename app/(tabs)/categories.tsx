import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { JobCard } from '../../components/JobCard';
import { JobDetailSheet } from '../../components/JobDetailSheet';
import { EmptyState } from '../../components/EmptyState';
import { AppHeader } from '../../components/ui/AppHeader';
import { ProcessTrackIllustration } from '../../components/illustrations/HairlineIllustrations';
import { useJobs } from '../../hooks/useJobs';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useResponsive } from '../../hooks/useResponsive';
import { getCategoryCounts, getTopOrganizations } from '../../services/jobsService';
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
import type { Job } from '../../types/job';
import type { CategoryKey } from '../../constants/theme';

export default function CategoriesScreen() {
  const router = useRouter();
  const { isDesktop, isTablet, jobGridColumns } = useResponsive();
  const { allJobs, filter, setCategory } = useJobs();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<string | null>(null);

  const activeCat = filter.category;
  const catCounts = useMemo(() => getCategoryCounts(allJobs), [allJobs]);
  const topOrgs = useMemo(() => getTopOrganizations(allJobs, 8), [allJobs]);

  const filteredJobs = useMemo(() => {
    return allJobs.filter((job) => {
      const catMatch = activeCat === 'All' || job.category === activeCat;
      const orgMatch =
        !selectedOrg ||
        job.departmentShort.toLowerCase() === selectedOrg.toLowerCase() ||
        job.department.toLowerCase().includes(selectedOrg.toLowerCase());
      return catMatch && orgMatch;
    });
  }, [allJobs, activeCat, selectedOrg]);

  const horizontalPadding = isDesktop ? ThemeSpacing.xl : ThemeSpacing.lg;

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

  const handleSelectCategory = (key: CategoryKey) => {
    setSelectedOrg(null);
    setCategory(activeCat === key ? 'All' : key);
  };

  const categoriesOnly = JOB_CATEGORIES.filter((c) => c.key !== 'All');

  const headerContent = (
    <View style={styles.headerBlock}>
      <AppHeader
        title="Explore Categories"
        subtitle="Browse recruitments by exam body, sector, or top department."
        right={isDesktop ? <ProcessTrackIllustration size={82} /> : undefined}
      />

      {/* Distinct pastel category explorer tiles */}
      <View style={styles.categoryGrid}>
        {categoriesOnly.map((cat) => {
          const isActive = activeCat === cat.key;
          const count = catCounts[cat.key] || 0;
          return (
            <Pressable
              key={cat.key}
              onPress={() => handleSelectCategory(cat.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${cat.label}, ${count} listings`}
              style={({ pressed, hovered }: any) => [
                styles.catCard,
                isDesktop || isTablet ? styles.catCardWide : styles.catCardMobile,
                { backgroundColor: isActive ? cat.color : ThemeColors.surface },
                isActive && !pressed && ThemeShadow.card,
                !isActive && !pressed && ThemeShadow.xs,
                hovered && !isActive && styles.catCardHover,
                pressed && styles.catCardPressed,
                Platform.OS === 'web' &&
                  ({ cursor: 'pointer', transition: 'transform 120ms ease, box-shadow 120ms ease' } as any),
              ]}
            >
              <View style={styles.catTop}>
                <View style={[styles.catIconWrap, { backgroundColor: isActive ? ThemeColors.surface : cat.color }]}>
                  <Ionicons name={cat.iconName as any} size={18} color={ThemeColors.textPrimary} />
                </View>
                <View style={[styles.countChip, isActive && styles.countChipActive]}>
                  <Text style={[styles.countChipText, ThemeFonts.tabular]}>{count}</Text>
                </View>
              </View>

              <Text style={styles.catTitle}>{cat.label}</Text>
              <Text style={styles.catDesc} numberOfLines={2}>
                {cat.description}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Top Recruiting Organizations quick filter */}
      {topOrgs.length > 0 ? (
        <View style={styles.orgsSection}>
          <Text style={styles.orgsLabel}>Top Recruiting Bodies</Text>
          <View style={styles.orgsWrap}>
            {topOrgs.map((org) => {
              const active = selectedOrg === org.name;
              return (
                <Pressable
                  key={org.name}
                  onPress={() => setSelectedOrg(active ? null : org.name)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.orgChip,
                    active && styles.orgChipActive,
                    pressed && { opacity: 0.85 },
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                  ]}
                >
                  <Text style={[styles.orgChipText, active && styles.orgChipTextActive]}>
                    {org.name}
                  </Text>
                  <Text style={[styles.orgChipCount, ThemeFonts.tabular, active && styles.orgChipCountActive]}>
                    {org.count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Section bar */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          {selectedOrg
            ? `${selectedOrg} Listings`
            : activeCat === 'All'
            ? 'All Recruitments'
            : `${activeCat === 'State' ? 'State PSC' : activeCat} Recruitments`}
          <Text style={[styles.listCount, ThemeFonts.tabular]}>  ({filteredJobs.length})</Text>
        </Text>
        {activeCat !== 'All' || selectedOrg ? (
          <Pressable
            onPress={() => {
              setCategory('All');
              setSelectedOrg(null);
            }}
            accessibilityRole="button"
            style={styles.clearBtn}
          >
            <Text style={styles.clearBtnText}>Clear filter</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        key={`explore-cols-${jobGridColumns}`}
        data={filteredJobs}
        numColumns={jobGridColumns}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={headerContent}
        ListEmptyComponent={
          <EmptyState
            variant="category"
            title="No jobs in this filter"
            subtitle="Clear your category or organization selection to view all indexed notices."
            actionLabel="Show All Jobs"
            onAction={() => {
              setCategory('All');
              setSelectedOrg(null);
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
        renderItem={({ item }) => (
          <View style={jobGridColumns > 1 ? styles.gridCol : styles.singleCol}>
            <JobCard
              job={item}
              isBookmarked={isBookmarked(item.id)}
              onPress={() => handleJobPress(item)}
              onBookmark={() => toggleBookmark(item.id)}
              showStatusBadge
            />
          </View>
        )}
      />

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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ThemeColors.background,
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
    gap: ThemeSpacing.lg,
    marginBottom: ThemeSpacing.md,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.md,
  },
  catCard: {
    borderRadius: ThemeBorderRadius.lg,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
    gap: 6,
  },
  catCardMobile: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  catCardWide: {
    flexBasis: '23%',
    flexGrow: 1,
    minWidth: 180,
  },
  catCardHover: {
    transform: [{ translateX: -1 }, { translateY: -2 }],
  },
  catCardPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  catTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  catIconWrap: {
    width: 36,
    height: 36,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.surfaceSecondary,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
  },
  countChipActive: {
    backgroundColor: ThemeColors.surface,
  },
  countChipText: {
    fontFamily: ThemeFonts.display,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  catTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
  },
  catDesc: {
    fontFamily: ThemeFonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: ThemeColors.textSecondary,
  },
  orgsSection: {
    gap: ThemeSpacing.sm,
  },
  orgsLabel: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
  orgsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.xs + 2,
  },
  orgChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    minHeight: 36,
  },
  orgChipActive: {
    backgroundColor: ThemeColors.textPrimary,
  },
  orgChipText: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },
  orgChipTextActive: {
    color: ThemeColors.textInverse,
  },
  orgChipCount: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    color: ThemeColors.textMuted,
  },
  orgChipCountActive: {
    color: ThemeColors.primaryLight,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: ThemeSpacing.xs,
    borderTopWidth: 1,
    borderTopColor: ThemeColors.borderSubtle,
  },
  listTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.lg,
    color: ThemeColors.textPrimary,
  },
  listCount: {
    fontFamily: ThemeFonts.medium,
    color: ThemeColors.textMuted,
    fontSize: ThemeFonts.sizes.md,
  },
  clearBtn: {
    paddingHorizontal: ThemeSpacing.sm,
    paddingVertical: 6,
  },
  clearBtnText: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.dangerText,
    textDecorationLine: 'underline',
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
