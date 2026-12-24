import React, { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Job } from '../types/job';
import {
  cleanDisplayText,
  formatDeadline,
  formatIndianDate,
  getDeadlineUrgency,
  isDirectPdfLink,
  openExternalLink,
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
import { NeoButton } from './ui/NeoButton';

interface JobDetailSheetProps {
  job: Job | null;
  visible: boolean;
  onClose: () => void;
  onViewFull: () => void;
  isBookmarked: boolean;
  onBookmark: () => void;
}

/**
 * Responsive quick-preview drawer (21st.dev pattern adapted natively):
 * - Mobile: bottom sheet with reactive window height and safe-area padding.
 * - Desktop / Tablet web: centered dialog with Escape-to-close support.
 */
export function JobDetailSheet({
  job,
  visible,
  onClose,
  onViewFull,
  isBookmarked,
  onBookmark,
}: JobDetailSheetProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDialog = width >= 768;

  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: visible ? 220 : 180,
      useNativeDriver: true,
    }).start();
  }, [visible, anim]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, onClose]);

  if (!job) return null;

  const categoryColor =
    ThemeColors.categories[job.category as keyof typeof ThemeColors.categories] ??
    ThemeColors.surfaceSecondary;
  const urgency = getDeadlineUrgency(job.lastDate);
  const deadlineTone: BadgeTone =
    urgency === 'critical'
      ? 'urgent'
      : urgency === 'warning'
      ? 'warning'
      : urgency === 'safe'
      ? 'success'
      : 'expired';
  const hasPdf = isDirectPdfLink(job.notificationLink);
  const showDistinctPdf =
    Boolean(job.notificationLink) && job.notificationLink !== job.applyLink;

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [isDialog ? 24 : Math.min(height, 700), 0],
  });

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [isDialog ? 0.96 : 1, 1],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, isDialog && styles.overlayCentered]}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={[styles.backdrop, { opacity: anim }]} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.surface,
            isDialog
              ? [styles.dialog, { maxHeight: Math.max(420, height * 0.86) }]
              : [
                  styles.sheet,
                  {
                    maxHeight: Math.max(380, height * 0.88),
                    paddingBottom: Math.max(insets.bottom, ThemeSpacing.md),
                  },
                ],
            {
              opacity: isDialog ? anim : 1,
              transform: [{ translateY }, { scale }],
            },
          ]}
        >
          {/* Mobile handle indicator */}
          {!isDialog ? <View style={styles.handle} /> : null}

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Badge
                label={job.category === 'State' ? 'State PSC' : job.category}
                tone="custom"
                customBg={categoryColor}
              />
              <Badge label={formatDeadline(job.lastDate)} tone={deadlineTone} tabular />
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={onBookmark}
                accessibilityRole="button"
                accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Save job'}
                style={[styles.iconBtn, isBookmarked && styles.iconBtnActive]}
                hitSlop={8}
              >
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={19}
                  color={ThemeColors.textPrimary}
                />
              </Pressable>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close preview"
                style={styles.iconBtn}
                hitSlop={8}
              >
                <Ionicons name="close" size={20} color={ThemeColors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Title Hero Block */}
            <View style={[styles.heroBlock, { backgroundColor: categoryColor }]}>
              <Text style={styles.title}>{cleanDisplayText(job.title)}</Text>
              <View style={styles.orgRow}>
                <Ionicons name="business-outline" size={15} color={ThemeColors.textPrimary} />
                <Text style={styles.department}>{cleanDisplayText(job.department)}</Text>
              </View>
            </View>

            {/* Key Stats 2x2 */}
            <View style={styles.statsGrid}>
              <StatTile
                icon="people-outline"
                label="Total Posts"
                value={job.totalPosts > 0 ? job.totalPosts.toLocaleString('en-IN') : 'See notice'}
              />
              <StatTile
                icon="calendar-outline"
                label="Last Date"
                value={formatIndianDate(job.lastDate)}
              />
              <StatTile
                icon="hourglass-outline"
                label="Age Limit"
                value={`${job.ageLimit.min}–${job.ageLimit.max === 999 ? 'No limit' : `${job.ageLimit.max} yrs`}`}
              />
              <StatTile
                icon="wallet-outline"
                label="Gen. Fee"
                value={job.applicationFee.general === 0 ? 'Free' : `₹${job.applicationFee.general}`}
              />
            </View>

            {/* Qualification */}
            <View style={styles.infoBox}>
              <Text style={styles.sectionTitle}>Qualification</Text>
              <Text style={styles.sectionBody}>{cleanDisplayText(job.qualification)}</Text>
            </View>

            {/* Important Dates (top 4) */}
            {job.importantDates.length > 0 ? (
              <View style={styles.infoBox}>
                <Text style={styles.sectionTitle}>Key Dates</Text>
                {job.importantDates.slice(0, 4).map((d, i) => (
                  <View
                    key={`${d.label}-${i}`}
                    style={[
                      styles.dateRow,
                      i < Math.min(job.importantDates.length, 4) - 1 && styles.dateRowBorder,
                    ]}
                  >
                    <Text style={styles.dateLabel}>{cleanDisplayText(d.label)}</Text>
                    <Text style={[styles.dateValue, ThemeFonts.tabular]}>
                      {formatIndianDate(d.date)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>

          {/* Actions Footer — clearly separates Official PDF from Apply Online */}
          <View style={styles.footer}>
            <NeoButton
              label="Full Details"
              onPress={onViewFull}
              variant="secondary"
              iconRight="arrow-forward"
              style={styles.footerBtn}
            />
            {showDistinctPdf ? (
              <NeoButton
                label={hasPdf ? 'PDF' : 'Notice'}
                onPress={() => openExternalLink(job.notificationLink)}
                variant="info"
                icon="document-text-outline"
              />
            ) : null}
            {job.applyLink ? (
              <NeoButton
                label="Apply Online"
                onPress={() => openExternalLink(job.applyLink)}
                variant="primary"
                icon="open-outline"
                style={styles.footerBtnPrimary}
              />
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={statStyles.card}>
      <View style={statStyles.labelRow}>
        <Ionicons name={icon} size={14} color={ThemeColors.textMuted} />
        <Text style={statStyles.label}>{label}</Text>
      </View>
      <Text style={[statStyles.value, ThemeFonts.tabular]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlayCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: ThemeSpacing.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(23, 23, 23, 0.45)',
  },
  surface: {
    backgroundColor: ThemeColors.background,
    borderColor: ThemeColors.border,
    overflow: 'hidden',
  },
  sheet: {
    borderTopLeftRadius: ThemeBorderRadius.xxl,
    borderTopRightRadius: ThemeBorderRadius.xxl,
    borderTopWidth: ThemeBorderWidth.strong,
    borderLeftWidth: ThemeBorderWidth.default,
    borderRightWidth: ThemeBorderWidth.default,
    ...ThemeShadow.sheet,
  },
  dialog: {
    width: '100%',
    maxWidth: 620,
    borderRadius: ThemeBorderRadius.xl,
    borderWidth: ThemeBorderWidth.strong,
    ...ThemeShadow.cardHover,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.border,
    alignSelf: 'center',
    marginTop: ThemeSpacing.sm + 2,
    opacity: 0.35,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
    paddingHorizontal: ThemeSpacing.lg,
    paddingTop: ThemeSpacing.md,
    paddingBottom: ThemeSpacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: ThemeSpacing.xs + 2,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: ThemeSpacing.xs + 2,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: ThemeColors.primaryLight,
  },
  scrollContent: {
    paddingHorizontal: ThemeSpacing.lg,
    paddingTop: ThemeSpacing.xs,
    paddingBottom: ThemeSpacing.lg,
    gap: ThemeSpacing.md,
  },
  heroBlock: {
    borderRadius: ThemeBorderRadius.lg,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.lg,
    gap: ThemeSpacing.xs + 2,
  },
  title: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.xl,
    lineHeight: ThemeFonts.lineHeights.xl,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.4,
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  department: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
    flex: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.sm,
  },
  infoBox: {
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
  },
  sectionTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
    marginBottom: ThemeSpacing.xs + 2,
  },
  sectionBody: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: 20,
    color: ThemeColors.textSecondary,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: ThemeSpacing.sm,
    gap: ThemeSpacing.md,
  },
  dateRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.borderSubtle,
  },
  dateLabel: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textSecondary,
    flex: 1,
  },
  dateValue: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
    paddingHorizontal: ThemeSpacing.lg,
    paddingVertical: ThemeSpacing.md,
    borderTopWidth: ThemeBorderWidth.default,
    borderTopColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
  },
  footerBtn: {
    flex: 1,
  },
  footerBtnPrimary: {
    flex: 1.2,
  },
});

const statStyles = StyleSheet.create({
  card: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  label: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: 11,
    color: ThemeColors.textMuted,
  },
  value: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
  },
});
