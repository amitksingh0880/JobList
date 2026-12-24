import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MOCK_JOBS } from '../../data/jobs';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useResponsive } from '../../hooks/useResponsive';
import {
  cleanDisplayText,
  fetchJobById,
  formatDeadline,
  formatIndianDate,
  getDeadlineUrgency,
  isDirectPdfLink,
  openExternalLink,
  shareJobDetails,
} from '../../services/jobsService';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { NeoButton } from '../../components/ui/NeoButton';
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

export function generateStaticParams() {
  return MOCK_JOBS.map((job) => ({ id: job.id }));
}

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(() => Boolean(id));
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['dates', 'eligibility', 'fee'])
  );

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchJobById(id).then((found) => {
      if (active) {
        setJob(found);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [id]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleShare = async () => {
    if (!job) return;
    const outcome = await shareJobDetails(job);
    if (outcome === 'copied') {
      setShareFeedback('Link copied');
      setTimeout(() => setShareFeedback(null), 2200);
    } else if (outcome === 'shared') {
      setShareFeedback('Shared');
      setTimeout(() => setShareFeedback(null), 1800);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={ThemeColors.textPrimary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!job) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerState}>
          <Text style={styles.notFoundTitle}>Recruitment not found</Text>
          <Text style={styles.notFoundSub}>This job ID does not exist in the current snapshot.</Text>
          <NeoButton label="Back to Jobs" onPress={handleBack} variant="primary" icon="arrow-back" />
        </View>
      </SafeAreaView>
    );
  }

  const categoryColor =
    ThemeColors.categories[job.category as keyof typeof ThemeColors.categories] ??
    ThemeColors.primaryLight;
  const bookmarked = isBookmarked(job.id);
  const urgency = getDeadlineUrgency(job.lastDate);
  const deadlineTone: BadgeTone =
    urgency === 'critical'
      ? 'urgent'
      : urgency === 'warning'
      ? 'warning'
      : urgency === 'safe'
      ? 'success'
      : 'expired';
  const isPdf = isDirectPdfLink(job.notificationLink);
  const hasDistinctPdf = Boolean(job.notificationLink) && job.notificationLink !== job.applyLink;

  const sections = [
    {
      key: 'dates',
      title: 'Important Dates',
      icon: 'calendar-outline' as const,
      content: (
        <View>
          {job.importantDates.map((d, i) => (
            <View
              key={`${d.label}-${i}`}
              style={[
                styles.dateRow,
                i < job.importantDates.length - 1 && styles.dateRowBorder,
              ]}
            >
              <Text style={styles.dateLabel}>{cleanDisplayText(d.label)}</Text>
              <Text style={[styles.dateValue, ThemeFonts.tabular]}>
                {formatIndianDate(d.date)}
              </Text>
            </View>
          ))}
        </View>
      ),
    },
    {
      key: 'eligibility',
      title: 'Eligibility & Age',
      icon: 'school-outline' as const,
      content: (
        <View style={styles.sectionBody}>
          <Text style={styles.fieldLabel}>Qualification</Text>
          <Text style={styles.fieldValue}>{cleanDisplayText(job.qualification)}</Text>

          <Text style={[styles.fieldLabel, { marginTop: ThemeSpacing.md }]}>Age Limit</Text>
          <Text style={[styles.fieldValue, ThemeFonts.tabular]}>
            {job.ageLimit.min} –{' '}
            {job.ageLimit.max === 999 ? 'No upper limit' : `${job.ageLimit.max} years`}
          </Text>

          {job.ageLimit.relaxation ? (
            <>
              <Text style={[styles.fieldLabel, { marginTop: ThemeSpacing.md }]}>Age Relaxation</Text>
              <Text style={styles.fieldValue}>{cleanDisplayText(job.ageLimit.relaxation)}</Text>
            </>
          ) : null}
        </View>
      ),
    },
    {
      key: 'fee',
      title: 'Application Fee',
      icon: 'wallet-outline' as const,
      content: (
        <View style={styles.feeTable}>
          <FeeRow label="General / OBC / EWS" fee={job.applicationFee.general} />
          <FeeRow label="SC / ST" fee={job.applicationFee.sc_st} />
          <FeeRow label="Female (All Categories)" fee={job.applicationFee.female} last />
        </View>
      ),
    },
    {
      key: 'howToApply',
      title: 'How to Apply',
      icon: 'clipboard-outline' as const,
      content: (
        <View style={styles.stepsList}>
          {job.howToApply.map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={styles.stepNumber}>
                <Text style={[styles.stepNumberText, ThemeFonts.tabular]}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{cleanDisplayText(step)}</Text>
            </View>
          ))}
        </View>
      ),
    },
    {
      key: 'description',
      title: 'About this Recruitment',
      icon: 'information-circle-outline' as const,
      content: <Text style={styles.descriptionText}>{cleanDisplayText(job.description)}</Text>,
    },
  ];

  const actionPanel = (
    <View style={styles.actionPanel}>
      <View style={styles.actionPanelHeader}>
        <Text style={styles.actionPanelTitle}>Application Actions</Text>
        <Badge label={formatDeadline(job.lastDate)} tone={deadlineTone} tabular />
      </View>

      <Text style={styles.actionPanelHint}>
        Always verify eligibility, dates, and fee rules inside the official advertisement before submitting.
      </Text>

      <View style={styles.actionButtonsStack}>
        {job.applyLink ? (
          <NeoButton
            label="Apply Online Now"
            onPress={() => openExternalLink(job.applyLink)}
            variant="primary"
            size="lg"
            icon="open-outline"
            fullWidth
          />
        ) : null}

        {hasDistinctPdf || (!job.applyLink && job.notificationLink) ? (
          <NeoButton
            label={isPdf ? 'Official Notification PDF' : 'Official Notification'}
            onPress={() => openExternalLink(job.notificationLink)}
            variant="info"
            size="md"
            icon="document-text-outline"
            fullWidth
          />
        ) : null}

        <View style={styles.secondaryActionRow}>
          <NeoButton
            label={bookmarked ? 'Saved' : 'Save Job'}
            onPress={() => toggleBookmark(job.id)}
            variant={bookmarked ? 'accent' : 'secondary'}
            size="md"
            icon={bookmarked ? 'bookmark' : 'bookmark-outline'}
            style={styles.halfBtn}
          />
          <NeoButton
            label={shareFeedback ?? 'Share'}
            onPress={handleShare}
            variant="secondary"
            size="md"
            icon={shareFeedback ? 'checkmark' : 'share-outline'}
            style={styles.halfBtn}
          />
        </View>
      </View>

      <View style={styles.panelMeta}>
        <View style={styles.panelMetaRow}>
          <Text style={styles.panelMetaLabel}>Category</Text>
          <Text style={styles.panelMetaValue}>
            {job.category === 'State' ? 'State PSC' : job.category}
          </Text>
        </View>
        {job.location ? (
          <View style={styles.panelMetaRow}>
            <Text style={styles.panelMetaLabel}>Location</Text>
            <Text style={styles.panelMetaValue}>{job.location}</Text>
          </View>
        ) : null}
        <View style={styles.panelMetaRow}>
          <Text style={styles.panelMetaLabel}>Last Date</Text>
          <Text style={[styles.panelMetaValue, ThemeFonts.tabular]}>
            {formatIndianDate(job.lastDate)}
          </Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Navigation Bar */}
      <View style={styles.topNav}>
        <View style={styles.topNavInner}>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color={ThemeColors.textPrimary} />
          </Pressable>

          <Text style={styles.navTitle} numberOfLines={1}>
            {cleanDisplayText(job.departmentShort || job.department)}
          </Text>

          <View style={styles.navActions}>
            {shareFeedback && !isDesktop ? (
              <View style={styles.toast}>
                <Text style={styles.toastText}>{shareFeedback}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={handleShare}
              style={({ pressed }) => [styles.navBtn, pressed && styles.navBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Share job"
            >
              <Ionicons name="share-outline" size={20} color={ThemeColors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => toggleBookmark(job.id)}
              style={({ pressed }) => [
                styles.navBtn,
                bookmarked && styles.navBtnActive,
                pressed && styles.navBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save job'}
            >
              <Ionicons
                name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={ThemeColors.textPrimary}
              />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: isDesktop ? ThemeSpacing.xl : ThemeSpacing.lg },
        ]}
      >
        <View style={[styles.layoutWrap, isDesktop && styles.layoutWrapDesktop]}>
          {/* Main Column */}
          <View style={styles.mainCol}>
            {/* Hero Card — clean single layer, no overflow shadow clipping */}
            <View style={styles.heroCard}>
              <View style={[styles.heroBanner, { backgroundColor: categoryColor }]}>
                <View style={styles.heroDeptRow}>
                  <View style={styles.deptAvatar}>
                    <Text style={styles.deptAvatarText}>
                      {(job.departmentShort || job.category).slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroDept}>{cleanDisplayText(job.department)}</Text>
                    <Text style={styles.heroDeptShort}>
                      {cleanDisplayText(job.departmentShort)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.heroBody}>
                <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
                  {cleanDisplayText(job.title)}
                </Text>

                <View style={styles.tagRow}>
                  <Badge
                    label={job.category === 'State' ? 'State PSC' : job.category}
                    tone="custom"
                    customBg={categoryColor}
                  />
                  <Badge label={formatDeadline(job.lastDate)} tone={deadlineTone} tabular />
                  {job.isNew && urgency !== 'expired' ? <Badge label="New" tone="new" /> : null}
                  {job.isUrgent && urgency !== 'expired' ? (
                    <Badge label="Closing Soon" tone="urgent" icon="flame-outline" />
                  ) : null}
                  {job.location ? (
                    <Badge label={job.location} tone="neutral" icon="location-outline" />
                  ) : null}
                </View>
              </View>
            </View>

            {/* Key Stats Grid */}
            <View style={styles.statsGrid}>
              <KeyStat
                icon="people-outline"
                label="Total Posts"
                value={job.totalPosts > 0 ? job.totalPosts.toLocaleString('en-IN') : 'See notice'}
                bg={ThemeColors.primaryLight}
              />
              <KeyStat
                icon="cash-outline"
                label="Pay Scale"
                value={job.salary ? cleanDisplayText(job.salary) : 'As per rules'}
                bg={ThemeColors.accent}
              />
              <KeyStat
                icon="time-outline"
                label="Last Date"
                value={formatIndianDate(job.lastDate)}
                bg={ThemeColors.accentPeach}
              />
              <KeyStat
                icon="calendar-outline"
                label="Notification Date"
                value={formatIndianDate(job.notificationDate)}
                bg={ThemeColors.accentBlue}
              />
            </View>

            {/* Collapsible Sections */}
            <View style={styles.accordions}>
              {sections.map((section) => (
                <AccordionSection
                  key={section.key}
                  title={section.title}
                  icon={section.icon}
                  isExpanded={expandedSections.has(section.key)}
                  onToggle={() => toggleSection(section.key)}
                >
                  {section.content}
                </AccordionSection>
              ))}
            </View>
          </View>

          {/* Desktop Action Panel */}
          {isDesktop ? <View style={styles.sideCol}>{actionPanel}</View> : null}
        </View>
      </ScrollView>

      {/* Mobile Docked Action Bar (visually distinct PDF vs Apply Online) */}
      {!isDesktop && (job.applyLink || job.notificationLink) ? (
        <View
          style={[
            styles.stickyBar,
            { paddingBottom: Math.max(insets.bottom, ThemeSpacing.md) },
          ]}
        >
          {hasDistinctPdf ? (
            <NeoButton
              label={isPdf ? 'PDF' : 'Notice'}
              onPress={() => openExternalLink(job.notificationLink)}
              variant="info"
              size="md"
              icon="document-text-outline"
              style={styles.stickyPdfBtn}
            />
          ) : null}
          {job.applyLink ? (
            <NeoButton
              label="Apply Online Now"
              onPress={() => openExternalLink(job.applyLink)}
              variant="primary"
              size="md"
              icon="open-outline"
              style={styles.stickyApplyBtn}
            />
          ) : job.notificationLink ? (
            <NeoButton
              label={isPdf ? 'View Official PDF' : 'Open Notification'}
              onPress={() => openExternalLink(job.notificationLink)}
              variant="info"
              size="md"
              icon="document-text-outline"
              style={styles.stickyApplyBtn}
            />
          ) : null}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function KeyStat({
  icon,
  label,
  value,
  bg,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  bg: string;
}) {
  return (
    <View style={[statStyles.card, { backgroundColor: bg }]}>
      <View style={statStyles.labelRow}>
        <Ionicons name={icon} size={15} color={ThemeColors.textPrimary} />
        <Text style={statStyles.label}>{label}</Text>
      </View>
      <Text style={[statStyles.value, ThemeFonts.tabular]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function AccordionSection({
  title,
  icon,
  isExpanded,
  onToggle,
  children,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={[accordionStyles.container, isExpanded && ThemeShadow.xs]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        style={[
          accordionStyles.trigger,
          Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
        ]}
      >
        <View style={accordionStyles.triggerLeft}>
          <Ionicons name={icon} size={19} color={ThemeColors.textPrimary} />
          <Text style={accordionStyles.triggerText}>{title}</Text>
        </View>
        <Ionicons
          name={isExpanded ? 'chevron-up' : 'chevron-down'}
          size={19}
          color={ThemeColors.textPrimary}
        />
      </Pressable>
      {isExpanded ? <View style={accordionStyles.content}>{children}</View> : null}
    </View>
  );
}

function FeeRow({ label, fee, last }: { label: string; fee: number; last?: boolean }) {
  return (
    <View style={[feeStyles.row, !last && feeStyles.rowBorder]}>
      <Text style={feeStyles.label}>{label}</Text>
      <Text
        style={[
          feeStyles.fee,
          ThemeFonts.tabular,
          fee === 0 && { color: ThemeColors.successText },
        ]}
      >
        {fee === 0 ? 'Free' : `₹${fee}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ThemeSpacing.xl,
    gap: ThemeSpacing.sm,
  },
  notFoundTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.xl,
    color: ThemeColors.textPrimary,
  },
  notFoundSub: {
    fontFamily: ThemeFonts.regular,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textMuted,
    marginBottom: ThemeSpacing.md,
    textAlign: 'center',
  },

  // Top nav
  topNav: {
    backgroundColor: ThemeColors.surface,
    borderBottomWidth: ThemeBorderWidth.default,
    borderBottomColor: ThemeColors.border,
  },
  topNavInner: {
    width: '100%',
    maxWidth: ThemeLayout.detailMaxWidth + ThemeSpacing.xl * 2,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ThemeSpacing.lg,
    paddingVertical: ThemeSpacing.sm + 2,
    gap: ThemeSpacing.sm,
  },
  navBtn: {
    width: 42,
    height: 42,
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...ThemeShadow.xs,
  },
  navBtnActive: {
    backgroundColor: ThemeColors.primaryLight,
  },
  navBtnPressed: {
    transform: [{ translateX: 1.5 }, { translateY: 1.5 }],
  },
  navTitle: {
    flex: 1,
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
    textAlign: 'center',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
  },
  toast: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ThemeBorderRadius.sm,
    backgroundColor: ThemeColors.textPrimary,
  },
  toastText: {
    fontFamily: ThemeFonts.bold,
    fontSize: 11,
    color: ThemeColors.textInverse,
  },

  // Body layout
  scrollContent: {
    paddingTop: ThemeSpacing.xl,
    paddingBottom: ThemeSpacing.xxxl,
  },
  layoutWrap: {
    width: '100%',
    maxWidth: ThemeLayout.detailMaxWidth,
    alignSelf: 'center',
    gap: ThemeSpacing.xl,
  },
  layoutWrapDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mainCol: {
    flex: 1,
    minWidth: 0,
    gap: ThemeSpacing.lg,
  },
  sideCol: {
    width: 320,
    flexShrink: 0,
  },

  // Hero card
  heroCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.xl,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    ...ThemeShadow.card,
  },
  heroBanner: {
    paddingHorizontal: ThemeSpacing.lg,
    paddingVertical: ThemeSpacing.md,
    borderTopLeftRadius: ThemeBorderRadius.xl - 2,
    borderTopRightRadius: ThemeBorderRadius.xl - 2,
    borderBottomWidth: ThemeBorderWidth.default,
    borderBottomColor: ThemeColors.border,
  },
  heroDeptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.md,
  },
  deptAvatar: {
    width: 44,
    height: 44,
    borderRadius: ThemeBorderRadius.sm,
    backgroundColor: ThemeColors.surface,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deptAvatarText: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
  },
  heroDept: {
    fontFamily: ThemeFonts.bold,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
  heroDeptShort: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.xs,
    color: ThemeColors.textSecondary,
    marginTop: 1,
  },
  heroBody: {
    padding: ThemeSpacing.lg,
    gap: ThemeSpacing.md,
  },
  heroTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.xl,
    lineHeight: 28,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.4,
  },
  heroTitleDesktop: {
    fontSize: 26,
    lineHeight: 33,
    letterSpacing: -0.6,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.xs + 2,
  },

  // Stats
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ThemeSpacing.md,
  },

  // Accordions
  accordions: {
    gap: ThemeSpacing.md,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: ThemeSpacing.sm + 2,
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
  sectionBody: {
    gap: 2,
  },
  fieldLabel: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textMuted,
  },
  fieldValue: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: 20,
    color: ThemeColors.textPrimary,
  },
  descriptionText: {
    fontFamily: ThemeFonts.regular,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: 22,
    color: ThemeColors.textSecondary,
  },
  feeTable: {
    borderRadius: ThemeBorderRadius.sm,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    overflow: 'hidden',
    backgroundColor: ThemeColors.surface,
  },
  stepsList: {
    gap: ThemeSpacing.sm + 2,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ThemeSpacing.sm + 2,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: ThemeBorderRadius.xs + 2,
    backgroundColor: ThemeColors.primaryLight,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  stepNumberText: {
    fontFamily: ThemeFonts.display,
    fontSize: 11,
    color: ThemeColors.textPrimary,
  },
  stepText: {
    flex: 1,
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    lineHeight: 20,
    color: ThemeColors.textSecondary,
  },

  // Desktop right action panel
  actionPanel: {
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.xl,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.lg,
    gap: ThemeSpacing.md,
    ...ThemeShadow.card,
  },
  actionPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ThemeSpacing.sm,
    flexWrap: 'wrap',
  },
  actionPanelTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.lg,
    color: ThemeColors.textPrimary,
  },
  actionPanelHint: {
    fontFamily: ThemeFonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: ThemeColors.textMuted,
  },
  actionButtonsStack: {
    gap: ThemeSpacing.sm,
  },
  secondaryActionRow: {
    flexDirection: 'row',
    gap: ThemeSpacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  panelMeta: {
    borderTopWidth: 1,
    borderTopColor: ThemeColors.borderSubtle,
    paddingTop: ThemeSpacing.md,
    gap: ThemeSpacing.xs + 2,
  },
  panelMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ThemeSpacing.md,
  },
  panelMetaLabel: {
    fontFamily: ThemeFonts.medium,
    fontSize: 12,
    color: ThemeColors.textMuted,
  },
  panelMetaValue: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textPrimary,
  },

  // Mobile sticky bar
  stickyBar: {
    flexDirection: 'row',
    gap: ThemeSpacing.sm,
    paddingHorizontal: ThemeSpacing.lg,
    paddingTop: ThemeSpacing.md,
    backgroundColor: ThemeColors.surface,
    borderTopWidth: ThemeBorderWidth.default,
    borderTopColor: ThemeColors.border,
  },
  stickyPdfBtn: {
    minWidth: 100,
  },
  stickyApplyBtn: {
    flex: 1,
  },
});

const statStyles = StyleSheet.create({
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 140,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    padding: ThemeSpacing.md,
    gap: 6,
    ...ThemeShadow.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontFamily: ThemeFonts.bold,
    fontSize: 12,
    color: ThemeColors.textSecondary,
  },
  value: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    lineHeight: 20,
    color: ThemeColors.textPrimary,
  },
});

const accordionStyles = StyleSheet.create({
  container: {
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    overflow: 'hidden',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: ThemeSpacing.lg,
    backgroundColor: ThemeColors.surface,
    minHeight: 56,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm + 2,
    flex: 1,
  },
  triggerText: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.md,
    color: ThemeColors.textPrimary,
  },
  content: {
    borderTopWidth: ThemeBorderWidth.default,
    borderTopColor: ThemeColors.border,
    padding: ThemeSpacing.lg,
    backgroundColor: ThemeColors.surfaceSubtle,
  },
});

const feeStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ThemeSpacing.md,
    paddingVertical: ThemeSpacing.sm + 2,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.borderSubtle,
  },
  label: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textSecondary,
    flex: 1,
  },
  fee: {
    fontFamily: ThemeFonts.display,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textPrimary,
  },
});
