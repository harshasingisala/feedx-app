import React from 'react';
import Svg, { Path, Rect, G } from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';

export type BrandMarkVariant = 'fx' | 'horizontal' | 'stacked';
export type BrandMarkTone = 'auto' | 'primary' | 'dark' | 'white' | 'black';

export interface FeedxBrandMarkProps {
  variant?: BrandMarkVariant;
  tone?: BrandMarkTone;
  size?: number;
  width?: number;
  height?: number;
}

/**
 * Official FEEDX Vector Identity System v1.0 (assets/brand/logos/*.svg & feedx.tokens.json).
 * Monogram geometry: 810 x 588 (W:H = 1.377551:1), clearSpaceHeightRatio = 0.25 (q = H / 4).
 * Preserves exact letter proportions, upward arrow geometry, and negative space with zero clipping.
 */
export function FeedxBrandMark({
  variant = 'fx',
  tone = 'auto',
  size = 40,
  width,
  height,
}: FeedxBrandMarkProps) {
  const { isDark } = useTheme();

  const resolvedTone =
    tone === 'auto' ? (isDark ? 'dark' : 'primary') : tone;

  const fFill =
    resolvedTone === 'white' || resolvedTone === 'dark'
      ? '#FFFFFF'
      : '#000000';

  const xFill =
    resolvedTone === 'white'
      ? '#FFFFFF'
      : resolvedTone === 'black'
      ? '#000000'
      : '#0055FF';

  if (variant === 'horizontal') {
    const h = height ?? (width ? (width * 200) / 975 : size);
    const w = width ?? (h * 975) / 200;
    return (
      <Svg
        width={w}
        height={h}
        viewBox="0 0 975 200"
        preserveAspectRatio="xMidYMid meet"
        accessibilityRole="image"
        accessibilityLabel="FEEDX"
      >
        <G transform="translate(0 0) scale(0.34)">
          <Path
            fill={fFill}
            d="M 88 0 H 544 L 445 120 H 127 V 221 H 354 L 287 324 H 127 V 588 H 70 C 31 588 0 557 0 519 V 90 C 0 40 39 0 88 0 Z"
          />
          <Path
            fill={xFill}
            d="M 810 9 L 607 67 L 662 95 L 519 268 L 476 221 H 354 L 449 344 L 244 588 H 388 L 517 424 L 646 588 H 796 L 585 344 L 752 143 L 788 180 Z"
          />
        </G>
        <Rect x="305" y="0" width="3" height="200" fill={fFill} />
        <G transform="translate(338 30) scale(1.4)">
          <Path fill={fFill} fillRule="evenodd" transform="translate(0 0)" d="M0 0H75V21H25V42H70V63H25V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(85 0)" d="M0 0H72V21H25V39H68V60H25V79H72V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(167 0)" d="M0 0H72V21H25V39H68V60H25V79H72V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(249 0)" d="M0 0H40C69 0 94 19 94 50S69 100 40 100H0ZM25 21V79H39C56 79 69 67 69 50S56 21 39 21Z" />
          <Path fill={xFill} fillRule="evenodd" transform="translate(350 0)" d="M0 0H28L51 32L74 0H103L66 49L105 100H76L51 66L25 100H-3L37 49Z" />
        </G>
      </Svg>
    );
  }

  if (variant === 'stacked') {
    const h = height ?? (width ? (width * 833) / 810 : size);
    const w = width ?? (h * 810) / 833;
    return (
      <Svg
        width={w}
        height={h}
        viewBox="0 0 810 833"
        preserveAspectRatio="xMidYMid meet"
        accessibilityRole="image"
        accessibilityLabel="FEEDX"
      >
        <Path
          fill={fFill}
          d="M 88 0 H 544 L 445 120 H 127 V 221 H 354 L 287 324 H 127 V 588 H 70 C 31 588 0 557 0 519 V 90 C 0 40 39 0 88 0 Z"
        />
        <Path
          fill={xFill}
          d="M 810 9 L 607 67 L 662 95 L 519 268 L 476 221 H 354 L 449 344 L 244 588 H 388 L 517 424 L 646 588 H 796 L 585 344 L 752 143 L 788 180 Z"
        />
        <G transform="translate(63.75 683) scale(1.5)">
          <Path fill={fFill} fillRule="evenodd" transform="translate(0 0)" d="M0 0H75V21H25V42H70V63H25V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(85 0)" d="M0 0H72V21H25V39H68V60H25V79H72V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(167 0)" d="M0 0H72V21H25V39H68V60H25V79H72V100H0Z" />
          <Path fill={fFill} fillRule="evenodd" transform="translate(249 0)" d="M0 0H40C69 0 94 19 94 50S69 100 40 100H0ZM25 21V79H39C56 79 69 67 69 50S56 21 39 21Z" />
          <Path fill={xFill} fillRule="evenodd" transform="translate(350 0)" d="M0 0H28L51 32L74 0H103L66 49L105 100H76L51 66L25 100H-3L37 49Z" />
        </G>
      </Svg>
    );
  }

  // FX standalone monogram (810 x 588, W:H = 1.377551:1)
  const h = height ?? (width ? (width * 588) / 810 : size);
  const w = width ?? (h * 810) / 588;
  return (
    <Svg
      width={w}
      height={h}
      viewBox="0 0 810 588"
      preserveAspectRatio="xMidYMid meet"
      accessibilityRole="image"
      accessibilityLabel="FX"
    >
      <Path
        fill={fFill}
        d="M 88 0 H 544 L 445 120 H 127 V 221 H 354 L 287 324 H 127 V 588 H 70 C 31 588 0 557 0 519 V 90 C 0 40 39 0 88 0 Z"
      />
      <Path
        fill={xFill}
        d="M 810 9 L 607 67 L 662 95 L 519 268 L 476 221 H 354 L 449 344 L 244 588 H 388 L 517 424 L 646 588 H 796 L 585 344 L 752 143 L 788 180 Z"
      />
    </Svg>
  );
}

export default FeedxBrandMark;
