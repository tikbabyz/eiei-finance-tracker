'use client';

import React from 'react';
import { ArrowRight, CheckCircle2, PiggyBank, Plus } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';
import { maskCurrency } from '../../utils/calculatorUtils';
import { round2 } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

function formatThb(val: number): string {
  return `฿${Math.round(val).toLocaleString('th-TH')}`;
}

export const SavingsGoalsCarousel: React.FC = () => {
  const { savingsGoals, isPrivacyMode, setActiveTab } = useFinance();

  const handleGoToGoals = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  return (
    <section data-testid="savings-goals-carousel" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      {/* Mini Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          padding: '0 0.15rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem' }}>
          <PiggyBank size={16} color="var(--accent-primary)" aria-hidden="true" />
          <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            เป้าหมายการออม
          </h2>
          {savingsGoals.length > 0 && (
            <span
              className="stat-number"
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '0.08rem 0.48rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              {savingsGoals.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleGoToGoals}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.24rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}
        >
          <span>จัดการเป้าหมาย</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>

      {/* Horizontal Scrollable Goal Cards */}
      <div className="cpk-goals-carousel no-scrollbar">
        {savingsGoals.map((goal) => {
          const target = Math.max(0, round2(goal.targetAmount));
          const saved = Math.max(0, round2(goal.currentAmount));
          const remaining = Math.max(0, round2(target - saved));
          const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
          const isCompleted = target > 0 && saved >= target;
          const accent = goal.color || 'var(--accent-primary)';

          return (
            <button
              key={goal.id}
              type="button"
              className="cpk-goal-pill-card"
              onClick={handleGoToGoals}
              data-testid={`goal-carousel-card-${goal.id}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem', width: '100%' }}>
                <span
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '11px',
                    backgroundColor: `${accent}20`,
                    color: accent,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <CategoryIcon icon={goal.icon || 'PiggyBank'} size={17} color={accent} />
                </span>

                <span
                  className="stat-number"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.16rem 0.52rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: isCompleted ? 'var(--color-income-bg)' : 'var(--accent-primary-soft)',
                    color: isCompleted ? 'var(--color-income)' : 'var(--accent-primary)',
                  }}
                >
                  {isCompleted && <CheckCircle2 size={11} aria-hidden="true" />}
                  {pct}%
                </span>
              </div>

              <div style={{ width: '100%', minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {goal.name}
                </div>
                <div
                  className="stat-number"
                  style={{
                    fontSize: '0.72rem',
                    color: 'var(--text-muted)',
                    marginTop: '0.12rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isCompleted
                    ? `ครบเป้า ${maskCurrency(formatThb(target), isPrivacyMode)}`
                    : `ออมแล้ว ${maskCurrency(formatThb(saved), isPrivacyMode)} • เหลือ ${maskCurrency(formatThb(remaining), isPrivacyMode)}`}
                </div>
              </div>

              {/* Strawberry-Pink Progress Bar */}
              <div
                style={{
                  width: '100%',
                  height: '6px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--surface-2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 'var(--radius-pill)',
                    background: isCompleted
                      ? 'var(--color-income-gradient)'
                      : 'var(--color-primary-gradient)',
                    transition: 'width 0.35s ease',
                  }}
                />
              </div>
            </button>
          );
        })}

        {/* + New Goal Card */}
        <button
          type="button"
          className="cpk-goal-add-card"
          data-testid="add-goal-carousel-btn"
          onClick={handleGoToGoals}
        >
          <span
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              backgroundColor: 'var(--bg-card)',
              border: '1.5px solid var(--accent-primary-border)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <span>เป้าหมายใหม่</span>
        </button>
      </div>
    </section>
  );
};

export default SavingsGoalsCarousel;
