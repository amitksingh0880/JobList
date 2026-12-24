import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';

interface SkeletonBoxProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: object;
}

const SkeletonBox = ({
  width = '100%',
  height = 14,
  borderRadius = ThemeBorderRadius.sm,
  style,
}: SkeletonBoxProps) => {
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animate = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    animate.start();
    return () => animate.stop();
  }, [pulse]);

  const opacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: ThemeColors.surfaceSecondary,
          opacity,
        },
        style,
      ]}
    />
  );
};

/**
 * Neubrutalist loading skeleton aligned with JobCard proportions.
 */
export function SkeletonJobCard() {
  return (
    <View style={styles.card}>
      <View style={styles.accentStrip} />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <SkeletonBox width={74} height={22} borderRadius={ThemeBorderRadius.sm} />
          <SkeletonBox width={64} height={22} borderRadius={ThemeBorderRadius.sm} />
          <SkeletonBox width={30} height={30} borderRadius={ThemeBorderRadius.sm} style={{ marginLeft: 'auto' }} />
        </View>

        <SkeletonBox width="88%" height={18} style={{ marginTop: ThemeSpacing.sm }} />
        <SkeletonBox width="56%" height={14} style={{ marginTop: ThemeSpacing.xs + 2 }} />

        <View style={styles.divider} />

        <View style={styles.footer}>
          <SkeletonBox width={88} height={20} />
          <SkeletonBox width={96} height={20} />
          <SkeletonBox width={84} height={20} style={{ marginLeft: 'auto' }} />
        </View>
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
    ...ThemeShadow.xs,
  },
  accentStrip: {
    width: 6,
    borderTopLeftRadius: ThemeBorderRadius.lg - 2,
    borderBottomLeftRadius: ThemeBorderRadius.lg - 2,
    backgroundColor: ThemeColors.accentLavender,
  },
  body: {
    flex: 1,
    padding: ThemeSpacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.xs + 2,
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.borderSubtle,
    marginVertical: ThemeSpacing.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ThemeSpacing.sm,
  },
});
