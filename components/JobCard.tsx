import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Job } from '../types/job';
import {
  cleanDisplayText,
  formatDeadline,
  formatSalaryShort,
  getDeadlineUrgency,
  isDirectPdfLink,
} from '../services/jobsService';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';
import { Badge, type BadgeTone } from './ui/Badge';

interface JobCardProps {
  job: Job;
  isBookmarked: boolean;
  onPress: () => void;
  onBookmark: () => void;
  showStatusBadge?: boolean;
  compact?: boolean;
}

const STATUS_LABEL: Record<Job['status'], { label: string; tone: BadgeTone }> = {
  latest: { label: 'Recruitment', tone: 'info' },
  results: { label: 'Result', tone: 'success' },
  admit_card: { label: 'Admit Card', tone: 'warning' },
  answer_key: { label: 'Answer Key', tone: 'neutral' },
};

/**
 * High-scannability recruitment listing card (~2-second scan).
 * Replaces double-nested bordered boxes with a single crisp card, pastel category stripe,
 * clear semantic deadline emphasis, and tactile hover/press states.
 */
export function JobCard({
  job,
  isBookmarked,
  onPress,
  onBookmark,
  showStatusBadge = false,
  compact = false,
}: JobCardProps) {
  const [cardHovered, setCardHovered] = useState(false);
  const [cardPressed, setCardPressed] = useState(false);

  const urgency = getDeadlineUrgency(job.lastDate);
  const deadlineText = formatDeadline(job.lastDate);
  const categoryColor =
    ThemeColors.categories[job.category as keyof typeof ThemeColors.categories] ??
    ThemeColors.surfaceSecondary;
  const displayTitle = cleanDisplayText(job.title);
  const shortSalary = formatSalaryShort(job.salary);
  const hasPdf = isDirectPdfLink(job.notificationLink);

  const deadlineTone: BadgeTone =
    urgency === 'critical'
      ? 'urgent'
      : urgency === 'warning'
      ? 'warning'
      : urgency === 'safe'
      ? 'success'
      : 'expired';

  const deadlineIcon: keyof typeof Ionicons.glyphMap =
    urgency === 'critical'
      ? 'flame-outline'
      : urgency === 'warning'
      ? 'time-outline'
      : urgency === 'safe'
      ? 'calendar-outline'
      : 'alert-circle-outline';

  const statusMeta = STATUS_LABEL[job.status];

  return (
    <View
      style={[
        styles.card,
        urgency === 'expired' && styles.cardExpired,
        !cardPressed && (cardHovered ? ThemeShadow.card : ThemeShadow.xs),
        cardHovered && !cardPressed && styles.cardHovered,
        cardPressed && styles.cardPressed,
        Platform.OS === 'web' &&
          ({ transition: 'transform 120ms ease, box-shadow 120ms ease' } as any),
      ]}
    >
      {/* Category pastel identity rail */}
      <View style={[styles.accentStripe, { backgroundColor: categoryColor }]} />

      <View style={[styles.body, compact && styles.bodyCompact]}>
        {/* Row 1: Category + Signals + Bookmark (sibling buttons — no nested <button>) */}
        <View style={styles.topRow}>
          <Pressable
            onPress={onPress}
            onHoverIn={() => setCardHovered(true)}
            onHoverOut={() => setCardHovered(false)}
            onPressIn={() => setCardPressed(true)}
            onPressOut={() => setCardPressed(false)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${displayTitle}`}
            style={[
              styles.badgeGroup,
              Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
            ]}
          >
            <Badge
              label={job.category === 'State' ? 'State PSC' : job.category}
              tone="custom"
              customBg={categoryColor}
              customText={ThemeColors.textPrimary}
            />
            {showStatusBadge ? <Badge label={statusMeta.label} tone={statusMeta.tone} /> : null}
            {job.isNew && urgency !== 'expired' ? <Badge label="New" tone="new" /> : null}
            {job.isUrgent && urgency !== 'expired' ? (
              <Badge label="Closing Soon" tone="urgent" icon="flame-outline" />
            ) : null}
          </Pressable>

          <Pressable
            onPress={onBookmark}
            onHoverIn={() => setCardHovered(true)}
            onHoverOut={() => setCardHovered(false)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? `Remove ${displayTitle} from saved` : `Save ${displayTitle}`}
            accessibilityState={{ selected: isBookmarked }}
            style={({ pressed, hovered }: any) => [
              styles.bookmarkBtn,
              isBookmarked && styles.bookmarkBtnActive,
              hovered && styles.bookmarkBtnHover,
              pressed && styles.bookmarkBtnPressed,
              Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
            ]}
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={18}
              color={ThemeColors.textPrimary}
            />
          </Pressable>
        </View>

        {/* Primary clickable body (title, org, metrics, deadline) */}
        <Pressable
          onPress={onPress}
          onHoverIn={() => setCardHovered(true)}
          onHoverOut={() => setCardHovered(false)}
          onPressIn={() => setCardPressed(true)}
          onPressOut={() => setCardPressed(false)}
          accessibilityRole="button"
          accessibilityLabel={`${displayTitle}, ${job.department}, ${deadlineText}`}
          style={[
            styles.mainPressable,
            Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
          ]}
        >
          {/* Row 2: Title + Recruiting Organization */}
          <View style={styles.titleBlock}>
            <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={2}>
              {displayTitle}
            </Text>
            <View style={styles.orgRow}>
              <Ionicons name="business-outline" size={14} color={ThemeColors.textMuted} />
              <Text style={styles.orgText} numberOfLines={1}>
                {cleanDisplayText(job.department)}
              </Text>
            </View>
          </View>

          {/* Subtle divider */}
          <View style={styles.divider} />

          {/* Row 3: Key Metrics & Deadline */}
          <View style={styles.footerRow}>
            <View style={styles.metaGroup}>
              {job.totalPosts > 0 ? (
                <View style={styles.metaItem}>
                  <Ionicons name="people-outline" size={14} color={ThemeColors.textSecondary} />
                  <Text style={[styles.metaText, ThemeFonts.tabular]}>
                    {job.totalPosts.toLocaleString('en-IN')} posts
                  </Text>
                </View>
              ) : null}

              {shortSalary && !compact ? (
                <View style={styles.metaItem}>
                  <Ionicons name="cash-outline" size={14} color={ThemeColors.textSecondary} />
                  <Text style={[styles.metaText, ThemeFonts.tabular]} numberOfLines={1}>
                    {shortSalary}
                  </Text>
                </View>
              ) : null}

              {hasPdf && !compact ? (
                <View style={styles.metaItem}>
                  <Ionicons name="document-text-outline" size={14} color={ThemeColors.infoText} />
                  <Text style={[styles.metaText, { color: ThemeColors.infoText }]}>PDF</Text>
                </View>
              ) : null}
            </View>

            <Badge label={deadlineText} tone={deadlineTone} icon={deadlineIcon} tabular />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.lg,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    height: '100%' as any,
  },
  cardExpired: {
    backgroundColor: ThemeColors.surfaceMuted,
  },
  cardHovered: {
    transform: [{ translateX: -1 }, { translateY: -2 }],
  },
  cardPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  accentStripe: {
    width: 7,
    borderTopLeftRadius: ThemeBorderRadius.lg - 2,
    borderBottomLeftRadius: ThemeBorderRadius.lg - 2,
    borderRightWidth: ThemeBorderWidth.hairline,
    borderRightColor: ThemeColors.border,
  },
  body: {
    flex: 1,
    padding: ThemeSpacing.lg,
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm + 2,
  },
  bodyCompact: {
    padding: ThemeSpacing.md,
    gap: ThemeSpacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
  },
  badgeGroup: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bookmarkBtnActive: {
    backgroundColor: ThemeColors.primaryLight,
  },
  bookmarkBtnHover: {
    backgroundColor: ThemeColors.surfaceSecondary,
  },
  bookmarkBtnPressed: {
    transform: [{ scale: 0.94 }],
  },
  mainPressable: {
    flex: 1,
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm + 2,
  },
  titleBlock: {
    gap: 4,
  },
  title: {
    fontFamily: ThemeFonts.display,
    fontSize: 16,
    lineHeight: 22,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.2,
  },
  titleCompact: {
    fontSize: 15,
    lineHeight: 20,
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  orgText: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textMuted,
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.borderSubtle,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
  },
  metaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: ThemeSpacing.md,
    flexShrink: 1,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textSecondary,
  },
});
