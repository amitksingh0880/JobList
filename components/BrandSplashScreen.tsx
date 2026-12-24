import React, { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import {
  Palette,
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';
import { BrandLogo } from './ui/BrandLogo';

interface BrandSplashScreenProps {
  /** Set true once fonts & initial state are ready to trigger exit transition. */
  ready: boolean;
  /** Called after the exit fade finishes so the root can unmount the overlay. */
  onFinish: () => void;
}

/**
 * Refined neubrutalist animated splash screen.
 * Pairs the vector BrandLogo with a subtle Hairline isometric background accent,
 * Space Grotesk wordmark, and a crisp mechanical progress track.
 */
export function BrandSplashScreen({ ready, onFinish }: BrandSplashScreenProps) {
  const [logoScale] = useState(() => new Animated.Value(0.86));
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [textShift] = useState(() => new Animated.Value(12));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(0.15));
  const [overlayOpacity] = useState(() => new Animated.Value(1));
  const [minDelayDone, setMinDelayDone] = useState(false);

  // Subtle entrance animation
  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(textShift, {
        toValue: 0,
        duration: 360,
        delay: 120,
        useNativeDriver: true,
      }),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 340,
        delay: 120,
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 0.78,
        duration: 680,
        useNativeDriver: false,
      }),
    ]).start();

    const timer = setTimeout(() => setMinDelayDone(true), 780);
    return () => clearTimeout(timer);
  }, [logoScale, logoOpacity, textShift, textOpacity, progress]);

  // Smooth exit once both app assets are ready and minimum splash beat elapsed
  useEffect(() => {
    if (!ready || !minDelayDone) return;

    Animated.timing(progress, {
      toValue: 1,
      duration: 180,
      useNativeDriver: false,
    }).start(() => {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onFinish();
      });
    });
  }, [ready, minDelayDone, progress, overlayOpacity, onFinish]);

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.overlay,
        { opacity: overlayOpacity },
        Platform.OS === 'web' && ({ pointerEvents: ready && minDelayDone ? 'none' : 'auto' } as any),
      ]}
      accessibilityLabel="Loading Sarkari Naukri"
    >
      {/* Subtle Hairline-inspired geometric background accents */}
      <View style={styles.bgDecor} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 800 800" preserveAspectRatio="xMidYMid slice">
          <Path
            d="M400 180 L610 285 L400 390 L190 285 Z"
            fill={Palette.lavenderSurface}
            stroke={Palette.lavenderBorder}
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <Path
            d="M400 410 L610 515 L400 620 L190 515 Z"
            fill="none"
            stroke={Palette.lavenderBorder}
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <Line x1="120" y1="140" x2="176" y2="112" stroke={Palette.lavenderBorder} strokeWidth="2" />
          <Circle cx="114" cy="144" r="5" fill={Palette.green} stroke={Palette.ink} strokeWidth="1.5" />
          <Line x1="628" y1="654" x2="684" y2="626" stroke={Palette.lavenderBorder} strokeWidth="2" />
          <Circle cx="690" cy="622" r="5" fill={Palette.blue} stroke={Palette.ink} strokeWidth="1.5" />
        </Svg>
      </View>

      {/* Center Brand Stage */}
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.logoFrame,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <BrandLogo size={108} />
        </Animated.View>

        <Animated.View
          style={[
            styles.copyBlock,
            {
              opacity: textOpacity,
              transform: [{ translateY: textShift }],
            },
          ]}
        >
          <Text style={styles.brandTitle}>Sarkari Naukri</Text>
          <Text style={styles.tagline}>Indian Government Jobs, Results & PDFs</Text>

          {/* Crisp neubrutalist progress track */}
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
        </Animated.View>
      </View>

      {/* Restrained footer note */}
      <Animated.View style={[styles.footer, { opacity: textOpacity }]}>
        <View style={styles.sectorPills}>
          <View style={[styles.dot, { backgroundColor: Palette.lavenderBlock }]} />
          <View style={[styles.dot, { backgroundColor: Palette.blue }]} />
          <View style={[styles.dot, { backgroundColor: Palette.yellowStrong }]} />
          <View style={[styles.dot, { backgroundColor: Palette.green }]} />
          <View style={[styles.dot, { backgroundColor: Palette.coral }]} />
        </View>
        <Text style={styles.footerText}>SSC · UPSC · Railway · Banking · State PSC</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    backgroundColor: ThemeColors.background,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: ThemeSpacing.xxl,
    paddingHorizontal: ThemeSpacing.xl,
  },
  bgDecor: {
    ...StyleSheet.absoluteFill,
    opacity: 0.75,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: ThemeSpacing.xl,
  },
  logoFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    alignItems: 'center',
    gap: ThemeSpacing.xs + 2,
  },
  brandTitle: {
    fontFamily: ThemeFonts.display,
    fontSize: 32,
    lineHeight: 38,
    color: ThemeColors.textPrimary,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.sm,
    color: ThemeColors.textMuted,
    textAlign: 'center',
  },
  progressTrack: {
    width: 176,
    height: 10,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    backgroundColor: ThemeColors.surface,
    overflow: 'hidden',
    marginTop: ThemeSpacing.lg,
    ...ThemeShadow.xs,
  },
  progressFill: {
    height: '100%',
    backgroundColor: ThemeColors.primary,
    borderRightWidth: ThemeBorderWidth.control,
    borderRightColor: ThemeColors.border,
  },
  footer: {
    alignItems: 'center',
    gap: ThemeSpacing.xs + 2,
  },
  sectorPills: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: ThemeBorderRadius.full,
    borderWidth: 1.5,
    borderColor: ThemeColors.border,
  },
  footerText: {
    fontFamily: ThemeFonts.semiBold,
    fontSize: 12,
    color: ThemeColors.textMuted,
    letterSpacing: 0.2,
  },
});
