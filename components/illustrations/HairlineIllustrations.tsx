import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { G, Path, Circle, Line, Rect } from 'react-native-svg';
import { Palette } from '../../constants/theme';

/**
 * Hairline-Inspired Isometric Vector Line Illustrations
 *
 * Adapted from @lucasmarkes/hairline's architectural aesthetic (crisp monochrome
 * isometric stroke geometry, minimal pastel planes, subtle pointer micro-response on web)
 * using cross-platform `react-native-svg` so illustrations render natively across
 * Web, iOS, and Android.
 *
 * Used selectively only on empty states and key structural anchors.
 */

interface IllustrationProps {
  size?: number;
}

function InteractiveFrame({ size = 148, children }: { size?: number; children: React.ReactNode }) {
  const [shift, setShift] = useState({ x: 0, y: 0 });

  const webPointerProps =
    Platform.OS === 'web'
      ? {
          onMouseMove: (e: any) => {
            const rect = e.currentTarget?.getBoundingClientRect?.();
            if (!rect) return;
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;
            setShift({ x: nx * 6, y: ny * 6 });
          },
          onMouseLeave: () => setShift({ x: 0, y: 0 }),
        }
      : {};

  return (
    <View
      {...(webPointerProps as any)}
      style={{
        width: size,
        height: size * 0.82,
        alignItems: 'center',
        justifyContent: 'center',
        ...(Platform.OS === 'web'
          ? ({
              transform: `translate(${shift.x}px, ${shift.y}px)`,
              transition: 'transform 180ms ease-out',
            } as any)
          : {}),
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </View>
  );
}

/** Isometric folder + floating bookmark ribbon for empty Saved Jobs. */
export function EmptyBookmarksIllustration({ size = 152 }: IllustrationProps) {
  return (
    <InteractiveFrame size={size}>
      <Svg width={size} height={size * 0.82} viewBox="0 0 180 148" fill="none">
        {/* Ground isometric grid hairlines */}
        <Path d="M22 104 L90 138 L158 104 L90 70 Z" fill={Palette.lavenderSurface} stroke={Palette.ink} strokeWidth={1.2} strokeDasharray="3 3" />
        {/* Folder back plane */}
        <Path d="M44 74 L90 50 L138 74 L138 98 L90 122 L44 98 Z" fill={Palette.yellow} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        {/* Inner index card sheet */}
        <Path d="M56 64 L98 43 L128 58 L86 79 Z" fill={Palette.white} stroke={Palette.ink} strokeWidth={1.6} strokeLinejoin="round" />
        <Line x1="72" y1="62" x2="98" y2="49" stroke={Palette.inkMuted} strokeWidth={1.2} />
        <Line x1="80" y1="68" x2="108" y2="54" stroke={Palette.inkMuted} strokeWidth={1.2} />
        {/* Folder front lip */}
        <Path d="M44 74 L90 97 L138 74 L138 98 L90 122 L44 98 Z" fill={Palette.lavenderBlock} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        <Path d="M44 74 L68 62 L90 73 L90 97 Z" fill={Palette.white} fillOpacity={0.3} stroke={Palette.ink} strokeWidth={1.2} strokeLinejoin="round" />
        {/* Floating bookmark pennant */}
        <G>
          <Path d="M104 20 L122 20 L122 52 L113 44 L104 52 Z" fill={Palette.coral} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
          <Circle cx="113" cy="30" r="2.2" fill={Palette.ink} />
        </G>
        {/* Subtle hairline callouts */}
        <Line x1="32" y1="54" x2="48" y2="46" stroke={Palette.ink} strokeWidth={1.2} strokeLinecap="round" />
        <Circle cx="28" cy="56" r="2" fill={Palette.green} stroke={Palette.ink} strokeWidth={1.2} />
      </Svg>
    </InteractiveFrame>
  );
}

/** Isometric magnifying lens over layered recruitment cards for Search empty/no-result states. */
export function EmptySearchIllustration({ size = 152 }: IllustrationProps) {
  return (
    <InteractiveFrame size={size}>
      <Svg width={size} height={size * 0.82} viewBox="0 0 180 148" fill="none">
        {/* Base diamond */}
        <Path d="M26 106 L90 136 L154 106 L90 76 Z" fill={Palette.lavenderSurface} stroke={Palette.ink} strokeWidth={1.2} strokeDasharray="3 3" />
        {/* Bottom stacked card */}
        <Path d="M44 92 L90 69 L136 92 L90 115 Z" fill={Palette.blue} stroke={Palette.ink} strokeWidth={1.6} strokeLinejoin="round" />
        {/* Top card */}
        <Path d="M44 76 L90 53 L136 76 L90 99 Z" fill={Palette.white} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        {/* Hairline text rows */}
        <Line x1="68" y1="74" x2="96" y2="60" stroke={Palette.ink} strokeWidth={1.4} strokeLinecap="round" />
        <Line x1="76" y1="80" x2="108" y2="64" stroke={Palette.inkMuted} strokeWidth={1.2} strokeLinecap="round" />
        <Line x1="84" y1="86" x2="102" y2="77" stroke={Palette.inkMuted} strokeWidth={1.2} strokeLinecap="round" />
        {/* Floating isometric loupe */}
        <G>
          <Line x1="116" y1="54" x2="136" y2="69" stroke={Palette.ink} strokeWidth={5} strokeLinecap="round" />
          <Line x1="116" y1="54" x2="136" y2="69" stroke={Palette.yellowStrong} strokeWidth={2.5} strokeLinecap="round" />
          <Circle cx="101" cy="44" r="19" fill={Palette.green} fillOpacity={0.35} stroke={Palette.ink} strokeWidth={2} />
          <Circle cx="101" cy="44" r="13" fill={Palette.white} fillOpacity={0.65} stroke={Palette.ink} strokeWidth={1.2} />
          <Path d="M94 38 Q98 34 104 35" stroke={Palette.ink} strokeWidth={1.4} strokeLinecap="round" />
        </G>
      </Svg>
    </InteractiveFrame>
  );
}

/** Isometric open archive box for empty categories or filtered-out states. */
export function EmptyCategoryIllustration({ size = 152 }: IllustrationProps) {
  return (
    <InteractiveFrame size={size}>
      <Svg width={size} height={size * 0.82} viewBox="0 0 180 148" fill="none">
        {/* Base footprint */}
        <Path d="M30 108 L90 136 L150 108 L90 80 Z" fill={Palette.lavenderSurface} stroke={Palette.ink} strokeWidth={1.2} strokeDasharray="3 3" />
        {/* Box inside shadow */}
        <Path d="M52 68 L90 49 L128 68 L90 87 Z" fill={Palette.ink} fillOpacity={0.08} stroke={Palette.ink} strokeWidth={1.4} strokeLinejoin="round" />
        {/* Left side wall */}
        <Path d="M52 68 L90 87 L90 120 L52 101 Z" fill={Palette.mint} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        {/* Right side wall */}
        <Path d="M90 87 L128 68 L128 101 L90 120 Z" fill={Palette.blue} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        {/* Left open flap */}
        <Path d="M52 68 L90 87 L70 102 L34 83 Z" fill={Palette.white} stroke={Palette.ink} strokeWidth={1.6} strokeLinejoin="round" />
        {/* Right open flap */}
        <Path d="M128 68 L90 87 L110 102 L146 83 Z" fill={Palette.yellow} stroke={Palette.ink} strokeWidth={1.6} strokeLinejoin="round" />
        {/* Floating geometric diamond */}
        <Path d="M90 22 L106 30 L90 38 L74 30 Z" fill={Palette.lavenderBlock} stroke={Palette.ink} strokeWidth={1.6} strokeLinejoin="round" />
        <Line x1="90" y1="38" x2="90" y2="56" stroke={Palette.inkMuted} strokeWidth={1.2} strokeDasharray="2 3" />
      </Svg>
    </InteractiveFrame>
  );
}

/** Compact isometric official gazette stack for the Official Documents screen header. */
export function DocsIllustration({ size = 84 }: IllustrationProps) {
  return (
    <InteractiveFrame size={size}>
      <Svg width={size} height={size * 0.82} viewBox="0 0 120 98" fill="none">
        <Path d="M18 62 L60 40 L102 62 L60 84 Z" fill={Palette.yellow} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        <Path d="M18 49 L60 27 L102 49 L60 71 Z" fill={Palette.green} stroke={Palette.ink} strokeWidth={1.8} strokeLinejoin="round" />
        <Path d="M18 36 L60 14 L102 36 L60 58 Z" fill={Palette.white} stroke={Palette.ink} strokeWidth={2} strokeLinejoin="round" />
        <Line x1="42" y1="34" x2="68" y2="21" stroke={Palette.ink} strokeWidth={1.6} strokeLinecap="round" />
        <Line x1="49" y1="40" x2="77" y2="26" stroke={Palette.inkMuted} strokeWidth={1.4} strokeLinecap="round" />
        <Circle cx="60" cy="43" r="6" fill={Palette.coral} stroke={Palette.ink} strokeWidth={1.6} />
      </Svg>
    </InteractiveFrame>
  );
}

/** Subtle 3-step isometric recruitment track accent for Explore / onboarding context. */
export function ProcessTrackIllustration({ size = 76 }: IllustrationProps) {
  return (
    <InteractiveFrame size={size}>
      <Svg width={size} height={size * 0.82} viewBox="0 0 110 90" fill="none">
        <Rect x="10" y="54" width="24" height="22" rx="4" fill={Palette.lavenderBlock} stroke={Palette.ink} strokeWidth={1.8} />
        <Rect x="42" y="38" width="24" height="38" rx="4" fill={Palette.blue} stroke={Palette.ink} strokeWidth={1.8} />
        <Rect x="74" y="20" width="24" height="56" rx="4" fill={Palette.green} stroke={Palette.ink} strokeWidth={1.8} />
        <Path d="M22 46 L54 30 L86 12" stroke={Palette.ink} strokeWidth={1.8} strokeLinecap="round" strokeDasharray="3 3" />
        <Circle cx="86" cy="12" r="4" fill={Palette.yellowStrong} stroke={Palette.ink} strokeWidth={1.6} />
      </Svg>
    </InteractiveFrame>
  );
}
