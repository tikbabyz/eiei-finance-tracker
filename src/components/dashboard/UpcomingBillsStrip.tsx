'use client';

import React, { useMemo } from 'react';
import { CalendarClock, CreditCard, Flame, Repeat, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { DebtInterestEngine } from '../../services/analytics/DebtInterestEngine';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  formatThaiDateAD,
  getCurrentMonthString,
  getTodayDateString,
  parseLocalDate,
  round2,
} from '../../utils/dateUtils';
import { PlannedCashflowItem } from '../../types/planner';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatMoney2(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function getDueStatusBadge(
  item: PlannedCashflowItem,
  todayStr: string
): { label: string; color: string; bg: string } {
  if (item.status === 'overdue' || item.date < todayStr) {
    return {
      label: 'เลยกำหนด',
      color: 'var(--color-expense)',
      bg: 'var(--color-expense-bg)',
    };
  }
  if (item.status === 'due_today' || item.date === todayStr) {
    return {
      label: 'วันนี้',
      color: 'var(--color-warning)',
      bg: 'var(--color-warning-bg)',
    };
  }

  const diffDays = Math.max(
    1,
    Math.round((parseLocalDate(item.date).getTime() - parseLocalDate(todayStr).getTime()) / MS_PER_DAY)
  );
  return {
    label: `อีก ${diffDays} วัน`,
    color: 'var(--color-primary)',
    bg: 'var(--color-primary-bg)',
  };
}

export const UpcomingBillsStrip: React.FC = () => {
  const {
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    savingsGoals,
    isPrivacyMode,
    setActiveTab,
  } = useFinance();

  const todayStr = getTodayDateString();
  const currentMonth = getCurrentMonthString();

  const upcomingItems = useMemo(
    () =>
      CashflowPlannerEngine.getUpcomingCommitments(7, {
        transactions,
        recurringTransactions,
        debts,
        plannerTasks,
        categories,
        salaryPlan,
        savingsGoals,
        todayStr,
      }),
    [
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      savingsGoals,
      todayStr,
    ]
  );

  const interestSummary = useMemo(
    () => DebtInterestEngine.calculatePortfolioInterestSummary(debts, currentMonth),
    [debts, currentMonth]
  );

  const totalCommitment = useMemo(
    () => round2(upcomingItems.reduce((sum, item) => sum + item.amount, 0)),
    [upcomingItems]
  );

  const visibleItems = upcomingItems.slice(0, 4);

  const handleGoToAdvisor = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  return (
    <div
      className="fintech-card"
      data-testid="upcoming-bills-strip"
      style={{
        padding: '1.05rem 1.15rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.75rem',
      }}
    >
      <div>
        {/* Compact Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.45rem',
            marginBottom: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.48rem' }}>
            <CalendarClock size={17} color="var(--color-expense)" aria-hidden="true" />
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, margin: 0 }}>บิล &amp; ค่างวดใกล้ครบกำหนด</h3>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                ค้างชำระและครบกำหนดใน 7 วันข้างหน้า
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            {/* Daily Interest Burn Pill */}
            {interestSummary.totalDailyInterest > 0 && (
              <button
                type="button"
                data-testid="daily-interest-burn-badge"
                onClick={handleGoToAdvisor}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.26rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.56rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-warning-bg)',
                  border: '1px solid var(--color-warning-border)',
                  color: 'var(--color-warning)',
                }}
              >
                <Flame size={12} aria-hidden="true" />
                <span className="stat-number">
                  ดอกเบี้ย {maskCurrency(`฿${formatMoney2(interestSummary.totalDailyInterest)}`, isPrivacyMode)}/วัน
                </span>
              </button>
            )}

            {upcomingItems.length > 0 && (
              <span
                className="stat-number"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.56rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-expense-bg)',
                  color: 'var(--color-expense)',
                }}
              >
                รวม {maskCurrency(`฿${totalCommitment.toLocaleString('th-TH')}`, isPrivacyMode)}
              </span>
            )}
          </div>
        </div>

        {/* List */}
        {visibleItems.length === 0 ? (
          <div
            style={{
              padding: '1.25rem 0.85rem',
              textAlign: 'center',
              borderRadius: '11px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.38rem',
            }}
          >
            <CheckCircle2 size={22} color="var(--color-income)" aria-hidden="true" />
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              ไม่มีบิลหรือค่างวดครบกำหนดใน 7 วันข้างหน้า
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
            {visibleItems.map((item) => {
              const badge = getDueStatusBadge(item, todayStr);
              const isDebt = item.kind === 'debt_due';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={handleGoToAdvisor}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.6rem',
                    padding: '0.5rem 0.68rem',
                    borderRadius: '9px',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.52rem', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '8px',
                        backgroundColor: isDebt ? 'var(--color-expense-bg)' : 'var(--color-primary-bg)',
                        color: isDebt ? 'var(--color-expense)' : 'var(--color-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isDebt ? (
                        <CreditCard size={14} aria-hidden="true" />
                      ) : (
                        <Repeat size={14} aria-hidden="true" />
                      )}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.69rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{isDebt ? 'ค่างวดหนี้' : 'บิลประจำ'}</span>
                        <span>•</span>
                        <span>{formatThaiDateAD(item.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '0.14rem 0.46rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: badge.bg,
                        color: badge.color,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {badge.label}
                    </span>
                    <span
                      className="stat-number"
                      style={{
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {maskCurrency(`฿${item.amount.toLocaleString('th-TH')}`, isPrivacyMode)}
                    </span>
                  </div>
                </button>
              );
            })}

            {upcomingItems.length > 4 && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.15rem' }}>
                และอีก {upcomingItems.length - 4} รายการ
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Footer Action — Navigates to Advisor (Debts & Bills Hub) */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={handleGoToAdvisor}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.28rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--color-primary)',
          }}
        >
          <span>จัดการหนี้ &amp; บิลทั้งหมด</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default UpcomingBillsStrip;
