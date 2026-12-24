import { useAppState } from '../context/AppStateContext';

/**
 * Shared jobs hook backed by AppStateContext so filters stay synchronized across tabs.
 */
export function useJobs() {
  const {
    jobs,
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
  } = useAppState();

  return {
    jobs,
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
  };
}
