import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchJobs, filterJobs } from '../services/jobsService';
import type { Job, JobFilter, JobSortBy } from '../types/job';
import type { CategoryKey } from '../constants/theme';
import type { JobTabKey } from '../constants/categories';

const BOOKMARKS_KEY = '@sarkari_bookmarks';
const RECENT_SEARCHES_KEY = '@sarkari_recent_searches';
const MAX_RECENT_SEARCHES = 8;

const DEFAULT_FILTER: JobFilter = {
  category: 'All',
  status: 'latest',
  searchQuery: '',
  includeExpired: false,
  organization: 'All',
  sortBy: 'deadline',
};

interface AppStateContextValue {
  // Jobs
  jobs: Job[];
  allJobs: Job[];
  filter: JobFilter;
  loading: boolean;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  setCategory: (category: CategoryKey) => void;
  setStatus: (status: JobTabKey) => void;
  setSearchQuery: (query: string) => void;
  setIncludeExpired: (include: boolean) => void;
  setOrganization: (org: string) => void;
  setSortBy: (sort: JobSortBy) => void;
  resetFilter: () => void;

  // Bookmarks (synchronized across all tabs)
  bookmarkedIds: Set<string>;
  bookmarksLoading: boolean;
  toggleBookmark: (jobId: string) => void;
  isBookmarked: (jobId: string) => boolean;
  clearBookmarks: () => void;

  // Recent searches (persisted locally)
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [filter, setFilter] = useState<JobFilter>(DEFAULT_FILTER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarksLoading, setBookmarksLoading] = useState(true);

  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const loadJobs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const jobs = await fetchJobs();
      setAllJobs(jobs);
    } catch {
      setError('Failed to load jobs. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchJobs()
      .then((jobs) => {
        if (active) {
          setAllJobs(jobs);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError('Failed to load jobs. Please try again.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const loadPersisted = async () => {
      try {
        const [storedBookmarks, storedSearches] = await Promise.all([
          AsyncStorage.getItem(BOOKMARKS_KEY),
          AsyncStorage.getItem(RECENT_SEARCHES_KEY),
        ]);
        if (storedBookmarks) {
          const parsed = JSON.parse(storedBookmarks);
          if (Array.isArray(parsed)) {
            setBookmarkedIds(new Set(parsed.filter((item): item is string => typeof item === 'string')));
          }
        }
        if (storedSearches) {
          const parsed = JSON.parse(storedSearches);
          if (Array.isArray(parsed)) {
            setRecentSearches(
              parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT_SEARCHES)
            );
          }
        }
      } catch {
        // Non-critical persistence errors fail silently
      } finally {
        setBookmarksLoading(false);
      }
    };
    loadPersisted();
  }, []);

  const persistBookmarks = useCallback(async (ids: Set<string>) => {
    try {
      await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...ids]));
    } catch {
      // fail silently
    }
  }, []);

  const persistRecentSearches = useCallback(async (items: string[]) => {
    try {
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
    } catch {
      // fail silently
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadJobs(true);
  }, [loadJobs]);

  const setCategory = useCallback((category: CategoryKey) => {
    setFilter((prev) => ({ ...prev, category }));
  }, []);

  const setStatus = useCallback((status: JobTabKey) => {
    setFilter((prev) => ({ ...prev, status }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilter((prev) => ({ ...prev, searchQuery }));
  }, []);

  const setIncludeExpired = useCallback((includeExpired: boolean) => {
    setFilter((prev) => ({ ...prev, includeExpired }));
  }, []);

  const setOrganization = useCallback((organization: string) => {
    setFilter((prev) => ({ ...prev, organization }));
  }, []);

  const setSortBy = useCallback((sortBy: JobSortBy) => {
    setFilter((prev) => ({ ...prev, sortBy }));
  }, []);

  const resetFilter = useCallback(() => {
    setFilter(DEFAULT_FILTER);
  }, []);

  const toggleBookmark = useCallback(
    (jobId: string) => {
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (next.has(jobId)) {
          next.delete(jobId);
        } else {
          next.add(jobId);
        }
        persistBookmarks(next);
        return next;
      });
    },
    [persistBookmarks]
  );

  const isBookmarked = useCallback((jobId: string) => bookmarkedIds.has(jobId), [bookmarkedIds]);

  const clearBookmarks = useCallback(() => {
    const empty = new Set<string>();
    setBookmarkedIds(empty);
    persistBookmarks(empty);
  }, [persistBookmarks]);

  const addRecentSearch = useCallback(
    (query: string) => {
      const cleaned = query.trim();
      if (cleaned.length < 2) return;
      setRecentSearches((prev) => {
        const deduped = prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase());
        const next = [cleaned, ...deduped].slice(0, MAX_RECENT_SEARCHES);
        persistRecentSearches(next);
        return next;
      });
    },
    [persistRecentSearches]
  );

  const removeRecentSearch = useCallback(
    (query: string) => {
      setRecentSearches((prev) => {
        const next = prev.filter((item) => item !== query);
        persistRecentSearches(next);
        return next;
      });
    },
    [persistRecentSearches]
  );

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    persistRecentSearches([]);
  }, [persistRecentSearches]);

  const filteredJobs = useMemo(() => filterJobs(allJobs, filter), [allJobs, filter]);

  const value = useMemo<AppStateContextValue>(
    () => ({
      jobs: filteredJobs,
      allJobs,
      filter,
      loading,
      error,
      refreshing,
      onRefresh,
      setCategory,
      setStatus,
      setSearchQuery,
      setIncludeExpired,
      setOrganization,
      setSortBy,
      resetFilter,
      bookmarkedIds,
      bookmarksLoading,
      toggleBookmark,
      isBookmarked,
      clearBookmarks,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
    }),
    [
      filteredJobs,
      allJobs,
      filter,
      loading,
      error,
      refreshing,
      onRefresh,
      setCategory,
      setStatus,
      setSearchQuery,
      setIncludeExpired,
      setOrganization,
      setSortBy,
      resetFilter,
      bookmarkedIds,
      bookmarksLoading,
      toggleBookmark,
      isBookmarked,
      clearBookmarks,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
