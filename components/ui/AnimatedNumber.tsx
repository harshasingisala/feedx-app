import React, { useEffect, useRef, useState } from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { MOTION_DURATIONS } from '@/constants/motion';

export interface AnimatedNumberProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  style?: StyleProp<TextStyle>;
}

const formatVal = (val: number, decimals: number) =>
  decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = MOTION_DURATIONS.countUp,
  prefix = '',
  suffix = '',
  decimals = 0,
  style,
}) => {
  const numericValue = Number(value) || 0;
  const [formatted, setFormatted] = useState<string>(() => formatVal(numericValue, decimals));
  const lastTargetRef = useRef<number>(numericValue);
  const lastFormattedRef = useRef<string>(formatVal(numericValue, decimals));

  useEffect(() => {
    const startVal = lastTargetRef.current;
    const endVal = Number(value) || 0;
    lastTargetRef.current = endVal;

    if (startVal === endVal || duration <= 0) {
      const nextText = formatVal(endVal, decimals);
      if (lastFormattedRef.current !== nextText) {
        lastFormattedRef.current = nextText;
        setFormatted(nextText);
      }
      return;
    }

    let startTime: number | null = null;
    let animationFrameId: number;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const easeOutProgress = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * easeOutProgress;
      const nextText = formatVal(progress < 1 ? current : endVal, decimals);

      if (lastFormattedRef.current !== nextText) {
        lastFormattedRef.current = nextText;
        setFormatted(nextText);
      }

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [value, duration, decimals]);

  return (
    <Text style={style}>
      {prefix}{formatted}{suffix}
    </Text>
  );
};

export default AnimatedNumber;
