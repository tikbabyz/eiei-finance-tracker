'use client';

import React from 'react';

export function calculateGoalPercent(currentAmount: number, targetAmount: number): number {
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return 0;
  }
  const safeCurrent = Number.isFinite(currentAmount) ? Math.max(0, currentAmount) : 0;
  return Math.min(100, Math.max(0, Math.round((safeCurrent / targetAmount) * 100)));
}

export interface GoalPercentPillBarProps {
  percentage: number;
  color?: string;
  height?: number;
  ariaLabel?: string;
}

/**
 * Thick rounded pill progress bar with crisp centered percentage label using a
 * dual-layer clipped overlay so text remains razor-sharp at every fill level (e.g. 22%, 50%, 94%).
 */
export const GoalPercentPillBar: React.FC<GoalPercentPillBarProps> = ({
  percentage,
  color,
  height = 20,
  ariaLabel,
}) => {
  const clampedPct = Number.isFinite(percentage)
    ? Math.min(100, Math.max(0, Math.round(percentage)))
    : 0;
  const isCompleted = clampedPct >= 100;

  // Give tiny non-zero percentages a cute rounded dot/pill width like the reference (22% -> rounded pill)
  const visualFillPct = clampedPct === 0 ? 0 : Math.max(clampedPct, 16);
  const clipRightPct = Math.max(0, 100 - visualFillPct);

  const fillBackground = isCompleted
    ? 'var(--color-income-gradient)'
    : color || 'var(--color-primary-gradient)';

  return (
    <div
      className="tt-goal-pct-bar"
      role="progressbar"
      aria-valuenow={clampedPct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel || `${clampedPct}%`}
      style={{ height: `${height}px` }}
    >
      {/* Base light track text (dark readable ink) */}
      <span className="tt-goal-pct-label tt-goal-pct-label-base stat-number" aria-hidden="true">
        {clampedPct}%
      </span>

      {/* Filled pastel/accent pill */}
      {clampedPct > 0 && (
        <div
          className="tt-goal-pct-fill"
          style={{
            width: `${visualFillPct}%`,
            background: fillBackground,
          }}
        />
      )}

      {/* Clipped inverse text over the filled segment for crisp contrast at 50% etc. */}
      {clampedPct > 0 && (
        <span
          className="tt-goal-pct-label tt-goal-pct-label-fill stat-number"
          aria-hidden="true"
          style={{
            clipPath: `inset(0 ${clipRightPct}% 0 0 round 9999px)`,
          }}
        >
          {clampedPct}%
        </span>
      )}
    </div>
  );
};

export default GoalPercentPillBar;
