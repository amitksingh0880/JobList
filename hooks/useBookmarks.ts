import { useAppState } from '../context/AppStateContext';

/**
 * Shared bookmarks hook backed by AppStateContext + AsyncStorage (@sarkari_bookmarks).
 * Bookmark changes reflect immediately across every tab and detail screen.
 */
export function useBookmarks() {
  const {
    bookmarkedIds,
    bookmarksLoading,
    toggleBookmark,
    isBookmarked,
    clearBookmarks,
  } = useAppState();

  return {
    bookmarkedIds,
    toggleBookmark,
    isBookmarked,
    clearBookmarks,
    loading: bookmarksLoading,
  };
}
