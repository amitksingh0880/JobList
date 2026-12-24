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
import { JobCard } from '../../components/JobCard';
import { SkeletonJobCard } from '../../components/SkeletonJobCard';
import { JobDetailSheet } from '../../components/JobDetailSheet';
import { EmptyState } from '../../components/EmptyState';
import { CategoryChip } from '../../components/CategoryChip';
import { AppHeader } from '../../components/ui/AppHeader';
import { useAppState } from '../../context/AppStateContext';
import { useResponsive } from '../../hooks/useResponsive';
import { searchAllJobs } from '../../services/jobsService';
import { JOB_CATEGORIES, QUICK_SEARCH_TERMS } from '../../constants/categories';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeLayout,
  ThemeSpacing,
} from '../../constants/theme';
import type { CategoryKey } from '../../constants/theme';
import type { Job } from '../../types/job';

export default function SearchScreen() {
  const router = useRouter();
  const { isDesktop, jobGridColumns } = useResponsive();
  const {
    allJobs,
    filter,
    loading,
    setSearchQuery,
    isBookmarked,
    toggleBookmark,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useAppState();

  const [scopeCategory, setScopeCategory] = useState<CategoryKey>('All');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const hasSearched = filter.searchQuery.trim().length > 0;

  // Preserves exact business rule: searches across ALL statuses, including expired entries
  const searchResults = useMemo(() => {
    if (!hasSearched) return [];
    return searchAllJobs(allJobs, filter.searchQuery, scopeCategory);
  }, [allJobs, filter.searchQuery, scopeCategory, hasSearched]);

  const handleApplyTerm = (term: string) => {
    setSearchQuery(term);
    addRecentSearch(term);
  };

  const handleJobPress = (job: Job) => {
    if (filter.searchQuery.trim().length >= 2) {
      addRecentSearch(filter.searchQuery);
    }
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

  const headerBlock = (
    <View style={styles.headerBlock}>
      <AppHeader
        title="Search Jobs"
        subtitle="Searches job title, department, and category across all statuses (including expired)."
      />

      <SearchBar
        value={filter.searchQuery}
        onChangeText={setSearchQuery}
        onSubmit={(text) => addRecentSearch(text)}
        placeholder="SSC, UPSC, Railway, Banking, Constable..."
        autoFocus={false}
        showShortcutHint
      />

      {/* Category scope filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scopeScroll}
      >
        {JOB_CATEGORIES.map((cat) => (
          <CategoryChip
            key={cat.key}
            category={cat}
            isSelected={scopeCategory === cat.key}
            onPress={setScopeCategory}
          />
        ))}
      </ScrollView>

      {/* Suggestions / Recent history when idle */}
      {!hasSearched ? (
        <View style={styles.suggestionsBlock}>
          {recentSearches.length > 0 ? (
            <View style={styles.chipSection}>
              <View style={styles.chipHeader}>
                <Text style={styles.chipTitle}>Recent Searches</Text>
                <Pressable onPress={clearRecentSearches} accessibilityRole="button">
                  <Text style={styles.clearLink}>Clear all</Text>
                </Pressable>
              </View>
              <View style={styles.chipWrap}>
                {recentSearches.map((term) => (
                  <View key={term} style={styles.recentPill}>
                    <Pressable
                      onPress={() => handleApplyTerm(term)}
                      style={styles.recentPillMain}
                      accessibilityRole="button"
                    >
                      <Ionicons name="time-outline" size={14} color={ThemeColors.textMuted} />
                      <Text style={styles.recentText}>{term}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => removeRecentSearch(term)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${term} from recent searches`}
                    >
                      <Ionicons name="close" size={14} color={ThemeColors.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.chipSection}>
            <Text style={styles.chipTitle}>Popular Keywords</Text>
            <View style={styles.chipWrap}>
              {QUICK_SEARCH_TERMS.map((term) => (
                <Pressable
                  key={term}
                  onPress={() => handleApplyTerm(term)}
                  accessibilityRole="button"
                  style={({ pressed, hovered }: any) => [
                    styles.quickPill,
                    hovered && styles.quickPillHover,
                    pressed && styles.quickPillPressed,
                    Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
                  ]}
                >
                  <Text style={styles.quickPillText}>{term}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : !loading ? (
        <View style={styles.resultsBar}>
          <Text style={[styles.resultsCount, ThemeFonts.tabular]}>
            <Text style={styles.resultsStrong}>{searchResults.length}</Text>{' '}
            {searchResults.length === 1 ? 'result' : 'results'} for “{filter.searchQuery.trim()}”
            {scopeCategory !== 'All' ? ` in ${scopeCategory === 'State' ? 'State PSC' : scopeCategory}` : ''}
          </Text>
          {scopeCategory !== 'All' || hasSearched ? (
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setScopeCategory('All');
              }}
              accessibilityRole="button"
            >
              <Text style={styles.clearLink}>Clear filters</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {loading && hasSearched ? (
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
          key={`search-cols-${jobGridColumns}`}
          data={hasSearched ? searchResults : []}
          numColumns={jobGridColumns}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={headerBlock}
          ListEmptyComponent={
            !hasSearched ? (
              <EmptyState
                variant="search"
                title="Find Any Exam or Department"
                subtitle="Type a keyword above or tap a suggested exam body to search across all recruitments, results, admit cards, and answer keys."
              />
            ) : (
              <EmptyState
                variant="search"
                title="No matching jobs found"
                subtitle={`No entries matched “${filter.searchQuery.trim()}”. Try a shorter keyword or reset the category filter.`}
                actionLabel="Clear Search"
                onAction={() => {
                  setSearchQuery('');
                  setScopeCategory('All');
                }}
              />
            )
          }
          columnWrapperStyle={jobGridColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={[
            styles.listContent,
            { paddingHorizontal: horizontalPadding },
            (!hasSearched || searchResults.length === 0) && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
  scopeScroll: {
    gap: ThemeSpacing.sm,
    paddingVertical: 2,
  },
  suggestionsBlock: {
    gap: ThemeSpacing.md,
    paddingTop: ThemeSpacing.xs,
  },
  chipSection: {
    gap: ThemeSpacing.sm,
  },
  chipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipTitle: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
  clearLink: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.dangerText,
    textDecorationLine: 'underline',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
  },
  recentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    borderRadius: ThemeBorderRadius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 36,
  },
  recentPillMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recentText: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textPrimary,
  },
  quickPill: {
    backgroundColor: ThemeColors.surfaceSecondary,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    borderRadius: ThemeBorderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  quickPillHover: {
    backgroundColor: ThemeColors.primaryLight,
  },
  quickPillPressed: {
    transform: [{ scale: 0.96 }],
  },
  quickPillText: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textPrimary,
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
    paddingTop: ThemeSpacing.xs,
  },
  resultsCount: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textMuted,
  },
  resultsStrong: {
    fontFamily: ThemeFonts.display,
    color: ThemeColors.textPrimary,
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
