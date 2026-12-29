'use client';

import React, { useState } from 'react';
import { ArrowRight, PiggyBank, Plus } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { SavingsGoal } from '../../types/savingsGoal';
import { GoalIllustration } from '../budget/GoalIllustration';
import { calculateGoalPercent, GoalPercentPillBar } from '../budget/GoalPercentPillBar';
import { SavingsDepositModal } from '../budget/SavingsDepositModal';
import { SavingsGoalModal } from '../budget/SavingsGoalModal';
import { maskCurrency } from '../../utils/calculatorUtils';
import { round2 } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface SavingsGoalsCarouselProps {
  /** Compact Bento Row-1 card placed beside Book & Cashflow */
  compactRowCard?: boolean;
  /** Legacy embedded mode alias */
  embedded?: boolean;
}

function formatThb(val: number, isEn: boolean): string {
  return `฿${Math.round(val).toLocaleString(isEn ? 'en-US' : 'th-TH')}`;
}

export const SavingsGoalsCarousel: React.FC<SavingsGoalsCarouselProps> = ({
  compactRowCard = false,
  embedded = false,
}) => {
  const { savingsGoals, isPrivacyMode, setActiveTab } = useFinance();
  const { bi, isEn, t } = useTranslation();

  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const handleGoToGoals = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  const handleOpenGoalDeposit = (goal: SavingsGoal) => {
    SoundSynthesizer.playClickSound();
    setDepositGoal(goal);
  };

  const handleOpenCreateGoal = () => {
    SoundSynthesizer.playClickSound();
    setIsCreateModalOpen(true);
  };

  const isRowPanel = compactRowCard || embedded;

  const totalSavingsWallet = round2(
    savingsGoals.reduce((sum, g) => sum + Math.max(0, round2(g.currentAmount)), 0)
  );
  const totalSavingsTarget = round2(
    savingsGoals.reduce((sum, g) => sum + Math.max(0, round2(g.targetAmount)), 0)
  );
  const totalSavingsPct = calculateGoalPercent(totalSavingsWallet, totalSavingsTarget);

  const content = (
    <>
      {/* Header Row: Savings Wallet Total + Pinned Add Button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          <PiggyBank size={15} color="var(--color-income)" aria-hidden="true" />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.38rem', minWidth: 0, flexWrap: 'wrap' }}>
            <h2
              style={{
                fontSize: '0.86rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
                whiteSpace: 'nowrap',
              }}
            >
              {bi('กระเป๋าเงินออม', 'Savings Wallet')}
            </h2>
            <span
              data-testid="savings-wallet-total"
              className="stat-number"
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '0.08rem 0.48rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-income-bg)',
                border: '1px solid var(--color-income-border)',
                color: 'var(--color-income)',
                whiteSpace: 'nowrap',
              }}
              title={
                totalSavingsTarget > 0
                  ? bi(
                      `รวมออมแล้ว ${formatThb(totalSavingsWallet, isEn)} จากเป้า ${formatThb(totalSavingsTarget, isEn)} (${totalSavingsPct}%)`,
                      `Saved ${formatThb(totalSavingsWallet, isEn)} of ${formatThb(totalSavingsTarget, isEn)} (${totalSavingsPct}%)`
                    )
                  : undefined
              }
            >
              {maskCurrency(formatThb(totalSavingsWallet, isEn), isPrivacyMode)}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
          <button
            type="button"
            data-testid="add-goal-header-btn"
            onClick={handleOpenCreateGoal}
            aria-label={bi('เพิ่มเป้าหมายการออมใหม่', 'Add new savings goal')}
            title={bi('เพิ่มเป้าหมายการออมใหม่', 'Add new savings goal')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.2rem',
              padding: '0.24rem 0.58rem',
              borderRadius: 'var(--radius-pill)',
              fontSize: '0.72rem',
              fontWeight: 700,
              backgroundColor: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
              border: '1.5px solid var(--accent-primary-border)',
              whiteSpace: 'nowrap',
            }}
          >
            <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
            <span>{bi('เพิ่ม', 'Add')}</span>
          </button>

          <button
            type="button"
            onClick={handleGoToGoals}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.2rem',
              fontSize: '0.74rem',
              fontWeight: 600,
              color: 'var(--accent-primary)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>{bi('ทั้งหมด', 'All')}</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Horizontal Pebble Saving Goals Row */}
      <div
        className="tt-goal-pebble-row no-scrollbar"
        role="list"
        aria-label={t('dashboard.savingsGoals')}
      >
        {savingsGoals.map((goal) => {
          const target = Math.max(0, round2(goal.targetAmount));
          const saved = Math.max(0, round2(goal.currentAmount));
          const pct = calculateGoalPercent(saved, target);
          const isCompleted = target > 0 && saved >= target;
          const accent = goal.color || 'var(--accent-primary)';

          return (
            <button
              key={goal.id}
              type="button"
              role="listitem"
              className="tt-goal-pebble-card"
              onClick={() => handleOpenGoalDeposit(goal)}
              data-testid={`goal-carousel-card-${goal.id}`}
              title={bi(
                `${goal.name}: ออมแล้ว ${formatThb(saved, isEn)} / ${formatThb(target, isEn)} (${pct}%) — แตะเพื่อฝากเงินออม`,
                `${goal.name}: Saved ${formatThb(saved, isEn)} / ${formatThb(target, isEn)} (${pct}%) — tap to deposit`
              )}
            >
              {/* Top-left cute pastel illustration on soft halo */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  width: '100%',
                }}
              >
                <GoalIllustration icon={goal.icon || 'PiggyBank'} size={54} accentColor={accent} />
              </div>

              {/* Goal Name + Compact Saved Readout */}
              <div style={{ width: '100%', minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    lineHeight: 1.25,
                  }}
                >
                  {goal.name}
                </div>
                <div
                  className="stat-number"
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-muted)',
                    marginTop: '0.12rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isCompleted
                    ? bi('ครบเป้าแล้ว!', 'Goal reached!')
                    : `${maskCurrency(formatThb(saved, isEn), isPrivacyMode)} / ${maskCurrency(
                        formatThb(target, isEn),
                        isPrivacyMode
                      )}`}
                </div>
              </div>

              {/* Thick Rounded Pill Bar with Centered Percentage */}
              <GoalPercentPillBar
                percentage={pct}
                color={isCompleted ? undefined : accent}
                height={20}
                ariaLabel={`${goal.name} ${pct}%`}
              />
            </button>
          );
        })}

        {/* Show inviting Pebble + New Goal Card when no goals exist yet */}
        {savingsGoals.length === 0 && (
          <button
            type="button"
            className="tt-goal-pebble-add"
            data-testid="add-goal-carousel-btn"
            onClick={handleOpenCreateGoal}
            style={{ width: '100%', minHeight: '142px', flex: '1 1 auto' }}
          >
            <span
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-card)',
                border: '1.5px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-xs)',
              }}
            >
              <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span>{bi('เป้าหมายใหม่', 'New Goal')}</span>
            <span style={{ fontSize: '0.7rem', fontWeight: 400, color: 'var(--text-muted)' }}>
              {bi('แตะเพื่อเริ่มตั้งเป้าออม', 'Tap to start a savings goal')}
            </span>
          </button>
        )}
      </div>

      {/* Subtle footer hint */}
      {savingsGoals.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            paddingTop: '0.05rem',
          }}
        >
          <span>{bi('แตะการ์ดเพื่อฝากเงินออมด่วน', 'Tap a card for quick deposit')}</span>
          {savingsGoals.length > 2 && (
            <span>{bi('เลื่อนดูเพิ่ม →', 'Swipe →')}</span>
          )}
        </div>
      )}

      {/* Quick Deposit Modal */}
      <SavingsDepositModal
        isOpen={Boolean(depositGoal)}
        onClose={() => setDepositGoal(null)}
        goal={depositGoal}
        mode="deposit"
      />

      {/* Quick Create Goal Modal */}
      <SavingsGoalModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </>
  );

  if (isRowPanel) {
    return (
      <section
        className="tt-goal-pebble-panel tt-bento-goals-col"
        data-testid="savings-goals-carousel"
      >
        {content}
      </section>
    );
  }

  return (
    <section
      data-testid="savings-goals-carousel"
      style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
    >
      {content}
    </section>
  );
};

export default SavingsGoalsCarousel;
