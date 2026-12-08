import React from 'react';
import RewardEarnedPopup from './RewardEarnedPopup';
import { rewardService, AwardRewardResult } from '@/services/rewardService';
import { DAILY_TARGET_TOKENS } from '@/constants/rewardConfig';
import { useGamification } from '@/context/GamificationContext';

interface RewardSuccessModalProps {
  visible: boolean;
  activityType?: string;
  coinsEarned: number;
  title?: string;
  message?: string;
  onClose: () => void;
}

export default function RewardSuccessModal({
  visible,
  activityType = 'quiz_completed',
  coinsEarned,
  title,
  message,
  onClose,
}: RewardSuccessModalProps) {
  const { streak, todayPoints } = useGamification();
  const config = rewardService.getRewardConfig(activityType, false, coinsEarned);
  const currentTokens = todayPoints || streak?.xp_points || 0;
  const awarded = coinsEarned || config.defaultPoints;

  const mockData: AwardRewardResult = {
    success: true,
    pointsAwarded: awarded,
    previousPoints: Math.max(0, currentTokens - awarded),
    newPoints: currentTokens,
    dailyGoal: DAILY_TARGET_TOKENS,
    dailyGoalReached: currentTokens >= DAILY_TARGET_TOKENS,
    streakMaintained: true,
    currentStreak: streak?.current_streak ?? 0,
    alreadyEarned: false,
    tier: config.tier,
    sourceLabel: config.sourceLabel,
    activityName: title || config.activityName,
  };

  return (
    <RewardEarnedPopup
      visible={visible}
      data={mockData}
      onClose={onClose}
    />
  );
}
