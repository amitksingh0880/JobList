import { useWindowDimensions } from 'react-native';
import { ThemeBreakpoints } from '../constants/theme';

/**
 * Reactive breakpoint hook for consistent cross-platform responsive layouts.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  const isCompact = width < ThemeBreakpoints.tablet;
  const isTablet = width >= ThemeBreakpoints.tablet && width < ThemeBreakpoints.desktop;
  const isDesktop = width >= ThemeBreakpoints.desktop;
  const isWide = width >= ThemeBreakpoints.wide;

  const jobGridColumns = isWide ? 2 : isDesktop ? 2 : isTablet ? 2 : 1;
  const categoryGridColumns = isDesktop ? 4 : isTablet ? 4 : 2;

  return {
    width,
    height,
    isCompact,
    isTablet,
    isDesktop,
    isWide,
    jobGridColumns,
    categoryGridColumns,
  };
}
