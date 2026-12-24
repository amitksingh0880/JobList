/**
 * Jobs Service — Abstraction layer for job data fetching, filtering, and formatting.
 * Loads pre-crawled government job vacancies from static JSON snapshot.
 */
import { Linking, Platform, Share } from 'react-native';
import { MOCK_JOBS } from '../data/jobs';
import type { Job, JobFilter, JobSortBy } from '../types/job';
import type { CategoryKey } from '../constants/theme';
import type { JobTabKey } from '../constants/categories';

/**
 * Fetch all deduplicated jobs.
 */
export async function fetchJobs(): Promise<Job[]> {
  const uniqueJobs: Job[] = [];
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();

  for (const job of MOCK_JOBS) {
    if (!job.applyLink) {
      uniqueJobs.push(job);
      continue;
    }
    const url = job.applyLink.toLowerCase().trim();
    const normTitle = job.title
      .toLowerCase()
      .replace(/recruitment|online form|apply|result|admit card|answer key|vacancy|vacancies|job/g, '')
      .replace(/[^a-z0-9]/g, '');

    if (seenUrls.has(url) || seenTitles.has(normTitle)) {
      continue;
    }

    seenUrls.add(url);
    seenTitles.add(normTitle);
    uniqueJobs.push(job);
  }

  return uniqueJobs;
}

/**
 * Fetch a single job by ID.
 */
export async function fetchJobById(id: string): Promise<Job | null> {
  const jobs = await fetchJobs();
  return jobs.find((j) => j.id === id) ?? null;
}

/**
 * Checks whether a date string parses to a plausible modern calendar year (2000-2100).
 * Protects UI from occasional malformed crawler dates (e.g., year 0249).
 */
export function isValidJobDate(dateStr?: string): boolean {
  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return false;
  const year = parsed.getFullYear();
  return year >= 2000 && year <= 2100;
}

/**
 * Formats an ISO date in en-IN format, returning a clean fallback if malformed.
 */
export function formatIndianDate(dateStr?: string, fallback = 'See official notice'): string {
  if (!isValidJobDate(dateStr)) return fallback;
  return new Date(dateStr!).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats job titles to remove leftover HTML entities and collapse extra whitespace.
 * Display-only — never mutates source data.
 */
export function cleanDisplayText(text: string): string {
  return text
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formats salary cleanly without cutting off mid-range.
 */
export function formatSalaryShort(salary?: string): string | null {
  if (!salary) return null;
  const cleaned = cleanDisplayText(salary).replace(/\/-\s*PM/i, '/mo').replace(/\s*Per Month/i, '/mo');
  if (cleaned.length <= 24) return cleaned;
  return cleaned.split(/[–-]/)[0].trim();
}

/**
 * Determines whether a notification link points to a direct PDF/document asset.
 */
export function isDirectPdfLink(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.endsWith('.pdf') ||
    lower.includes('.pdf?') ||
    lower.includes('files.govtjobsalert.in') ||
    lower.includes('drive.google.com/file')
  );
}

/**
 * Filter and sort jobs locally while preserving original business semantics:
 * - Expired jobs are hidden on `latest` unless `filter.includeExpired` is explicitly true.
 * - Search matches title, department, and category across all statuses.
 */
export function filterJobs(jobs: Job[], filter: JobFilter): Job[] {
  const query = filter.searchQuery.trim().toLowerCase();
  const orgFilter = filter.organization?.trim().toLowerCase() ?? '';

  const filtered = jobs.filter((job) => {
    const categoryMatch = filter.category === 'All' || job.category === filter.category;
    const statusMatch = job.status === filter.status;
    const orgMatch =
      !orgFilter ||
      orgFilter === 'all' ||
      job.departmentShort.toLowerCase() === orgFilter ||
      job.department.toLowerCase().includes(orgFilter);

    const searchMatch =
      !query ||
      job.title.toLowerCase().includes(query) ||
      job.department.toLowerCase().includes(query) ||
      job.category.toLowerCase().includes(query);

    if (filter.status === 'latest' && !filter.includeExpired) {
      const days = getDaysUntilDeadline(job.lastDate);
      if (days < 0) return false;
    }

    return categoryMatch && statusMatch && orgMatch && searchMatch;
  });

  const sortBy: JobSortBy = filter.sortBy ?? 'deadline';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'posts') {
      return (b.totalPosts || 0) - (a.totalPosts || 0);
    }
    if (sortBy === 'newest') {
      const ta = isValidJobDate(a.notificationDate) ? new Date(a.notificationDate).getTime() : 0;
      const tb = isValidJobDate(b.notificationDate) ? new Date(b.notificationDate).getTime() : 0;
      return tb - ta;
    }
    // Default: active closing soonest first, then most recently expired
    const da = getDaysUntilDeadline(a.lastDate);
    const db = getDaysUntilDeadline(b.lastDate);
    const aActive = da >= 0;
    const bActive = db >= 0;
    if (aActive && !bActive) return -1;
    if (!aActive && bActive) return 1;
    if (aActive && bActive) return da - db;
    return db - da;
  });
}

/**
 * Search across ALL statuses, including expired entries (preserving existing search rule).
 */
export function searchAllJobs(jobs: Job[], query: string, category: CategoryKey = 'All'): Job[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return jobs.filter((job) => {
    const categoryMatch = category === 'All' || job.category === category;
    const queryMatch =
      job.title.toLowerCase().includes(q) ||
      job.department.toLowerCase().includes(q) ||
      job.category.toLowerCase().includes(q);
    return categoryMatch && queryMatch;
  });
}

/**
 * Computes accurate per-status counts from the real dataset.
 */
export function getStatusCounts(
  jobs: Job[],
  category: CategoryKey = 'All',
  includeExpired = false
): Record<JobTabKey, number> {
  const counts: Record<JobTabKey, number> = {
    latest: 0,
    results: 0,
    admit_card: 0,
    answer_key: 0,
  };

  for (const job of jobs) {
    if (category !== 'All' && job.category !== category) continue;
    if (job.status === 'latest' && !includeExpired && getDaysUntilDeadline(job.lastDate) < 0) {
      continue;
    }
    counts[job.status] = (counts[job.status] ?? 0) + 1;
  }

  return counts;
}

/**
 * Computes accurate category counts across all jobs (or filtered by status/expired).
 */
export function getCategoryCounts(jobs: Job[]): Partial<Record<CategoryKey, number>> {
  const counts: Partial<Record<CategoryKey, number>> = { All: jobs.length };
  for (const job of jobs) {
    counts[job.category] = (counts[job.category] || 0) + 1;
  }
  return counts;
}

/**
 * Returns top recruiting organizations present in the dataset.
 */
export function getTopOrganizations(jobs: Job[], limit = 10): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const job of jobs) {
    const key = (job.departmentShort || job.department).trim();
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

/**
 * Honest snapshot metadata derived strictly from the current static JSON dataset.
 * Does NOT assume JSON file mtime is source publication date.
 */
export function getSnapshotSummary(jobs: Job[]) {
  const total = jobs.length;
  const activeLatest = jobs.filter(
    (j) => j.status === 'latest' && getDaysUntilDeadline(j.lastDate) >= 0
  ).length;
  const totalLatest = jobs.filter((j) => j.status === 'latest').length;
  const results = jobs.filter((j) => j.status === 'results').length;
  const admitCards = jobs.filter((j) => j.status === 'admit_card').length;
  const answerKeys = jobs.filter((j) => j.status === 'answer_key').length;
  const directPdfCount = jobs.filter((j) => isDirectPdfLink(j.notificationLink)).length;

  const validLastDates = jobs
    .map((j) => j.lastDate)
    .filter((d) => isValidJobDate(d))
    .map((d) => new Date(d).getTime())
    .sort((a, b) => b - a);

  const latestDeadline = validLastDates.length > 0 ? new Date(validLastDates[0]).toISOString() : null;

  return {
    total,
    activeLatest,
    totalLatest,
    expiredLatest: totalLatest - activeLatest,
    results,
    admitCards,
    answerKeys,
    directPdfCount,
    latestDeadline,
  };
}

/**
 * Get days until deadline.
 */
export function getDaysUntilDeadline(lastDate: string): number {
  if (!isValidJobDate(lastDate)) return -1;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const deadline = new Date(lastDate);
  const deadlineStart = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());
  const diff = deadlineStart.getTime() - todayStart.getTime();
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

/**
 * Returns a human-readable deadline string (preserves exact existing messages).
 */
export function formatDeadline(lastDate: string): string {
  if (!isValidJobDate(lastDate)) return 'See notice';
  const days = getDaysUntilDeadline(lastDate);
  if (days < 0) return 'Expired';
  if (days === 0) return 'Today is Last Day!';
  if (days === 1) return '1 day left';
  if (days <= 7) return `${days} days left`;
  return formatIndianDate(lastDate);
}

/**
 * Returns urgency level for styling.
 */
export function getDeadlineUrgency(lastDate: string): 'expired' | 'critical' | 'warning' | 'safe' {
  if (!isValidJobDate(lastDate)) return 'expired';
  const days = getDaysUntilDeadline(lastDate);
  if (days < 0) return 'expired';
  if (days <= 3) return 'critical';
  if (days <= 7) return 'warning';
  return 'safe';
}

/**
 * Cross-platform safe external link opener.
 */
export async function openExternalLink(url?: string): Promise<boolean> {
  if (!url || !/^https?:\/\//i.test(url.trim())) return false;
  const cleanUrl = url.trim();
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(cleanUrl, '_blank', 'noopener,noreferrer');
      return true;
    }
    await Linking.openURL(cleanUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Cross-platform share helper with web clipboard fallback so Share always works.
 */
export async function shareJobDetails(job: Job): Promise<'shared' | 'copied' | 'failed'> {
  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
  const deepLink = origin ? `${origin}/job/${job.id}` : `sarkarinaukri://job/${job.id}`;
  const message = `${cleanDisplayText(job.title)}\nDepartment: ${job.department}\nTotal Posts: ${
    job.totalPosts > 0 ? job.totalPosts.toLocaleString('en-IN') : 'See notice'
  }\nLast Date: ${formatIndianDate(job.lastDate)}\nDetails: ${deepLink}${
    job.applyLink ? `\nApply: ${job.applyLink}` : ''
  }`;

  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: cleanDisplayText(job.title), text: message, url: deepLink });
        return 'shared';
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(message);
        return 'copied';
      }
      return 'failed';
    }
    await Share.share({
      title: cleanDisplayText(job.title),
      message,
    });
    return 'shared';
  } catch {
    return 'failed';
  }
}
