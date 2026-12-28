'use client';

import React from 'react';
import { ArrowRight, CheckCircle2, PiggyBank, Plus } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CategoryIcon } from '../ui/CategoryIcon';
import { maskCurrency } from '../../utils/calculatorUtils';
import { round2 } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface SavingsGoalsCarouselProps {
  embedded?: boolean;
}

function formatThb(val: number, isEn: boolean): string {
  return `฿${Math.round(val).toLocaleString(isEn ? 'en-US' : 'th-TH')}`;
}

export const SavingsGoalsCarousel: React.FC<SavingsGoalsCarouselProps> = ({
  embedded = false,
}) => {
  const { savingsGoals, isPrivacyMode, setActiveTab } = useFinance();
  const { bi, isEn, t } = useTranslation();

  const handleGoToGoals = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  if (embedded) {
    return (
      <div
        data-testid="savings-goals-carousel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.6rem',
          flex: 1,
          minHeight: 0,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
          {/* Compact Subheader */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
              <PiggyBank size={15} color="var(--accent-primary)" aria-hidden="true" />
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {t('dashboard.savingsGoals')}
              </span>
              {savingsGoals.length > 0 && (
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '0.06rem 0.44rem',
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
              data-testid="add-goal-carousel-btn"
              onClick={handleGoToGoals}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.22rem',
                padding: '0.2rem 0.56rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--accent-primary-soft)',
                border: '1px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
              <span>{bi('เป้าหมายใหม่', 'New Goal')}</span>
            </button>
          </div>

          {/* Vertical Compact Mini-Cards */}
          {savingsGoals.length === 0 ? (
            <div
              style={{
                padding: '1.15rem 0.85rem',
                textAlign: 'center',
                borderRadius: '11px',
                border: '1px dashed var(--border-color)',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <PiggyBank size={22} color="var(--accent-primary)" aria-hidden="true" />
              <span>
                {bi(
                  'ยังไม่มีเป้าหมายการออม — ตั้งเป้าหมายเพื่อติดตามความคืบหน้า',
                  'No savings goals yet — create one to track your progress'
                )}
              </span>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.42rem',
                maxHeight: '214px',
                overflowY: 'auto',
                paddingRight: '0.12rem',
              }}
            >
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
                    onClick={handleGoToGoals}
                    data-testid={`goal-carousel-card-${goal.id}`}
                    style={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.38rem',
                      padding: '0.52rem 0.68rem',
                      borderRadius: '10px',
                      backgroundColor: 'var(--surface-2)',
                      border: '1px solid var(--border-subtle)',
                      textAlign: 'left',
                      transition: 'border-color 0.15s ease, background-color 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.48rem',
                        width: '100%',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.46rem', minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '8px',
                            backgroundColor: `${accent}22`,
                            color: accent,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <CategoryIcon icon={goal.icon || 'PiggyBank'} size={14} color={accent} />
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: '0.8rem',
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
                              fontSize: '0.69rem',
                              color: 'var(--text-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isCompleted
                              ? bi(
                                  `ครบเป้า ${maskCurrency(formatThb(target, isEn), isPrivacyMode)}`,
                                  `Reached ${maskCurrency(formatThb(target, isEn), isPrivacyMode)}`
                                )
                              : bi(
                                  `ออมแล้ว ${maskCurrency(formatThb(saved, isEn), isPrivacyMode)} • เหลือ ${maskCurrency(formatThb(remaining, isEn), isPrivacyMode)}`,
                                  `Saved ${maskCurrency(formatThb(saved, isEn), isPrivacyMode)} • ${maskCurrency(formatThb(remaining, isEn), isPrivacyMode)} left`
                                )}
                          </div>
                        </div>
                      </div>

                      <span
                        className="stat-number"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.18rem',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.12rem 0.44rem',
                          borderRadius: 'var(--radius-pill)',
                          backgroundColor: isCompleted ? 'var(--color-income-bg)' : 'var(--accent-primary-soft)',
                          color: isCompleted ? 'var(--color-income)' : 'var(--accent-primary)',
                          flexShrink: 0,
                        }}
                      >
                        {isCompleted && <CheckCircle2 size={10} aria-hidden="true" />}
                        {pct}%
                      </span>
                    </div>

                    <div
                      style={{
                        width: '100%',
                        height: '5px',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: 'var(--bg-card)',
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
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={handleGoToGoals}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              fontSize: '0.76rem',
              fontWeight: 600,
              color: 'var(--accent-primary)',
            }}
          >
            <span>{bi('จัดการเป้าหมายทั้งหมด', 'Manage all goals')}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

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
            {t('dashboard.savingsGoals')}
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
          <span>{bi('จัดการเป้าหมาย', 'Manage goals')}</span>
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
                    ? bi(
                        `ครบเป้า ${maskCurrency(formatThb(target, isEn), isPrivacyMode)}`,
                        `Reached ${maskCurrency(formatThb(target, isEn), isPrivacyMode)}`
                      )
                    : bi(
                        `ออมแล้ว ${maskCurrency(formatThb(saved, isEn), isPrivacyMode)} • เหลือ ${maskCurrency(formatThb(remaining, isEn), isPrivacyMode)}`,
                        `Saved ${maskCurrency(formatThb(saved, isEn), isPrivacyMode)} • ${maskCurrency(formatThb(remaining, isEn), isPrivacyMode)} left`
                      )}
                </div>
              </div>

              {/* Progress Bar */}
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
          <span>{bi('เป้าหมายใหม่', 'New Goal')}</span>
        </button>
      </div>
    </section>
  );
};

export default SavingsGoalsCarousel;
