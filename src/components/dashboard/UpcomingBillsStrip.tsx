'use client';

import React, { useMemo } from 'react';
import { CalendarClock, CreditCard, Flame, Repeat, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { DebtInterestEngine } from '../../services/analytics/DebtInterestEngine';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  getCurrentMonthString,
  getTodayDateString,
  parseLocalDate,
  round2,
} from '../../utils/dateUtils';
import { PlannedCashflowItem } from '../../types/planner';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface UpcomingBillsStripProps {
  embedded?: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatMoney2(value: number, isEn: boolean): string {
  return value.toLocaleString(isEn ? 'en-US' : 'th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export const UpcomingBillsStrip: React.FC<UpcomingBillsStripProps> = ({
  embedded = false,
}) => {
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
  const { bi, isEn, formatDate } = useTranslation();

  const todayStr = getTodayDateString();
  const currentMonth = getCurrentMonthString();
  const numLocale = isEn ? 'en-US' : 'th-TH';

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

  const getDueStatusBadge = (
    item: PlannedCashflowItem
  ): { label: string; color: string; bg: string } => {
    if (item.status === 'overdue' || item.date < todayStr) {
      return {
        label: bi('เลยกำหนด', 'Overdue'),
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
      };
    }
    if (item.status === 'due_today' || item.date === todayStr) {
      return {
        label: bi('วันนี้', 'Today'),
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
      };
    }

    const diffDays = Math.max(
      1,
      Math.round((parseLocalDate(item.date).getTime() - parseLocalDate(todayStr).getTime()) / MS_PER_DAY)
    );
    return {
      label: bi(`อีก ${diffDays} วัน`, `In ${diffDays}d`),
      color: 'var(--accent-primary)',
      bg: 'var(--accent-primary-soft)',
    };
  };

  const handleGoToAdvisor = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  return (
    <div
      className={embedded ? undefined : 'fintech-card'}
      data-testid="upcoming-bills-strip"
      style={{
        padding: embedded ? 0 : '1.05rem 1.15rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.65rem',
        flex: embedded ? 1 : undefined,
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
            gap: '0.4rem',
            marginBottom: '0.55rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem' }}>
            <CalendarClock size={15} color="var(--color-expense)" aria-hidden="true" />
            <div>
              <h3 style={{ fontSize: embedded ? '0.86rem' : '0.96rem', fontWeight: 700, margin: 0 }}>
                {bi('บิล & ค่างวด 7 วัน', 'Bills & Debts (7d)')}
              </h3>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', flexWrap: 'wrap' }}>
            {/* Daily Interest Burn Pill */}
            {interestSummary.totalDailyInterest > 0 && (
              <button
                type="button"
                data-testid="daily-interest-burn-badge"
                onClick={handleGoToAdvisor}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  fontSize: '0.69rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-warning-bg)',
                  border: '1px solid var(--color-warning-border)',
                  color: 'var(--color-warning)',
                }}
              >
                <Flame size={11} aria-hidden="true" />
                <span className="stat-number">
                  {bi(
                    `ดอกเบี้ย ${maskCurrency(`฿${formatMoney2(interestSummary.totalDailyInterest, isEn)}`, isPrivacyMode)}/วัน`,
                    `APR ${maskCurrency(`฿${formatMoney2(interestSummary.totalDailyInterest, isEn)}`, isPrivacyMode)}/d`
                  )}
                </span>
              </button>
            )}

            {upcomingItems.length > 0 && (
              <span
                className="stat-number"
                style={{
                  fontSize: '0.69rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-expense-bg)',
                  color: 'var(--color-expense)',
                }}
              >
                {bi('รวม', 'Total')} {maskCurrency(`฿${totalCommitment.toLocaleString(numLocale)}`, isPrivacyMode)}
              </span>
            )}
          </div>
        </div>

        {/* List */}
        {visibleItems.length === 0 ? (
          <div
            style={{
              padding: '1.15rem 0.8rem',
              textAlign: 'center',
              borderRadius: '11px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <CheckCircle2 size={20} color="var(--color-income)" aria-hidden="true" />
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              {bi(
                'ไม่มีบิลหรือค่างวดครบกำหนดใน 7 วันข้างหน้า',
                'No bills or debt installments due in the next 7 days'
              )}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
            {visibleItems.map((item) => {
              const badge = getDueStatusBadge(item);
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
                    gap: '0.52rem',
                    padding: '0.45rem 0.62rem',
                    borderRadius: '9px',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.48rem', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '8px',
                        backgroundColor: isDebt ? 'var(--color-expense-bg)' : 'var(--accent-primary-soft)',
                        color: isDebt ? 'var(--color-expense)' : 'var(--accent-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isDebt ? (
                        <CreditCard size={13} aria-hidden="true" />
                      ) : (
                        <Repeat size={13} aria-hidden="true" />
                      )}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '0.8rem',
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
                          gap: '0.32rem',
                          fontSize: '0.67rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>{isDebt ? bi('ค่างวดหนี้', 'Debt') : bi('บิลประจำ', 'Recurring')}</span>
                        <span>•</span>
                        <span>{formatDate(item.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 600,
                        padding: '0.12rem 0.42rem',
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
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {maskCurrency(`฿${item.amount.toLocaleString(numLocale)}`, isPrivacyMode)}
                    </span>
                  </div>
                </button>
              );
            })}

            {upcomingItems.length > 4 && (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.1rem' }}>
                {bi(
                  `และอีก ${upcomingItems.length - 4} รายการ`,
                  `+${upcomingItems.length - 4} more commitments`
                )}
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
            gap: '0.24rem',
            fontSize: '0.76rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}
        >
          <span>{bi('จัดการหนี้ & บิลทั้งหมด', 'Manage all debts & bills')}</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default UpcomingBillsStrip;
