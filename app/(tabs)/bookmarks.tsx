import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { JobCard } from '../../components/JobCard';
import { JobDetailSheet } from '../../components/JobDetailSheet';
import { EmptyState } from '../../components/EmptyState';
import { AppHeader } from '../../components/ui/AppHeader';
import { Badge } from '../../components/ui/Badge';
import { NeoButton } from '../../components/ui/NeoButton';
import { useJobs } from '../../hooks/useJobs';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useResponsive } from '../../hooks/useResponsive';
import { getDaysUntilDeadline } from '../../services/jobsService';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeLayout,
  ThemeSpacing,
} from '../../constants/theme';
import type { Job } from '../../types/job';

export default function BookmarksScreen() {
  const router = useRouter();
  const { isDesktop, jobGridColumns } = useResponsive();
  const { allJobs } = useJobs();
  const { bookmarkedIds, isBookmarked, toggleBookmark, clearBookmarks } = useBookmarks();

  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const bookmarkedJobs = useMemo(
    () => allJobs.filter((j) => bookmarkedIds.has(j.id)),
    [allJobs, bookmarkedIds]
  );

  const activeCount = useMemo(
    () => bookmarkedJobs.filter((j) => getDaysUntilDeadline(j.lastDate) >= 0).length,
    [bookmarkedJobs]
  );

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

  const headerBlock = (
    <View style={styles.headerBlock}>
      <AppHeader
        title="Saved Jobs"
        subtitle={
          bookmarkedJobs.length > 0
            ? 'Synced across every tab and stored locally on this device.'
            : 'Bookmark any recruitment notice to track deadlines here.'
        }
        right={
          bookmarkedJobs.length > 0 ? (
            confirmClear ? (
              <View style={styles.confirmRow}>
                <NeoButton
                  label="Cancel"
                  onPress={() => setConfirmClear(false)}
                  variant="secondary"
                  size="sm"
                />
                <NeoButton
                  label="Remove All"
                  onPress={() => {
                    clearBookmarks();
                    setConfirmClear(false);
                  }}
                  variant="danger"
                  size="sm"
                />
              </View>
            ) : (
              <Pressable
                onPress={() => setConfirmClear(true)}
                accessibilityRole="button"
                style={styles.clearBtn}
              >
                <Text style={styles.clearText}>Clear all</Text>
              </Pressable>
            )
          ) : undefined
        }
      />

      {bookmarkedJobs.length > 0 ? (
        <View style={styles.statsRow}>
          <Badge
            label={`${bookmarkedJobs.length} Saved`}
            tone="custom"
            customBg={ThemeColors.primaryLight}
            tabular
          />
          <Badge label={`${activeCount} Active`} tone="success" tabular />
          <Badge
            label={`${bookmarkedJobs.length - activeCount} Past Deadline`}
            tone="expired"
            tabular
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        key={`saved-cols-${jobGridColumns}`}
        data={bookmarkedJobs}
        numColumns={jobGridColumns}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={headerBlock}
        ListEmptyComponent={
          <EmptyState
            variant="bookmarks"
            title="No Saved Jobs Yet"
            subtitle="Tap the bookmark icon on any listing to save it here for quick access to deadlines, fees, and PDF links."
            actionLabel="Browse Jobs"
            onAction={() => router.push('/')}
            secondaryLabel="Explore Categories"
            onSecondaryAction={() => router.push('/categories')}
          />
        }
        columnWrapperStyle={jobGridColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPadding },
          bookmarkedJobs.length === 0 && styles.listContentEmpty,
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
    gap: ThemeSpacing.sm,
    marginBottom: ThemeSpacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: ThemeSpacing.xs + 2,
  },
  clearBtn: {
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
  },
  clearText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.dangerText,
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
