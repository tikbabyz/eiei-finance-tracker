'use client';

import React, { useMemo } from 'react';
import { CalendarClock, CreditCard, Repeat, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import {
  formatThaiDateAD,
  getTodayDateString,
  parseLocalDate,
  round2,
} from '../../utils/dateUtils';
import { PlannedCashflowItem } from '../../types/planner';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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
    setActiveTab,
  } = useFinance();

  const todayStr = getTodayDateString();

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

  const totalCommitment = useMemo(
    () => round2(upcomingItems.reduce((sum, item) => sum + item.amount, 0)),
    [upcomingItems]
  );

  const visibleItems = upcomingItems.slice(0, 5);

  return (
    <div
      className="fintech-card"
      data-testid="upcoming-bills-strip"
      style={{
        padding: '1.35rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.9rem',
      }}
    >
      <div>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginBottom: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CalendarClock size={18} color="var(--color-expense)" aria-hidden="true" />
            <div>
              <h3 style={{ fontSize: '1.025rem', fontWeight: 600 }}>บิล &amp; ค่างวดใกล้ถึงกำหนด</h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                รายการค้างชำระและครบกำหนดใน 7 วันข้างหน้า
              </span>
            </div>
          </div>

          {upcomingItems.length > 0 && (
            <span
              className="stat-number"
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                padding: '0.2rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-expense-bg)',
                color: 'var(--color-expense)',
              }}
            >
              รวม ฿{totalCommitment.toLocaleString('th-TH')}
            </span>
          )}
        </div>

        {/* List */}
        {visibleItems.length === 0 ? (
          <div
            style={{
              padding: '1.65rem 1rem',
              textAlign: 'center',
              borderRadius: '12px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <CheckCircle2 size={26} color="var(--color-income)" aria-hidden="true" />
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
              ไม่มีบิลหรือค่างวดครบกำหนดใน 7 วันข้างหน้า
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {visibleItems.map((item) => {
              const badge = getDueStatusBadge(item, todayStr);
              const isDebt = item.kind === 'debt_due';

              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.7rem',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9px',
                        backgroundColor: isDebt ? 'var(--color-expense-bg)' : 'var(--color-primary-bg)',
                        color: isDebt ? 'var(--color-expense)' : 'var(--color-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isDebt ? (
                        <CreditCard size={15} aria-hidden="true" />
                      ) : (
                        <Repeat size={15} aria-hidden="true" />
                      )}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '0.85rem',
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
                          gap: '0.4rem',
                          fontSize: '0.72rem',
                          color: 'var(--text-muted)',
                          marginTop: '0.1rem',
                        }}
                      >
                        <span>{isDebt ? 'ค่างวดหนี้' : 'บิลประจำ'}</span>
                        <span>•</span>
                        <span>{formatThaiDateAD(item.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        padding: '0.15rem 0.5rem',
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
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      ฿{item.amount.toLocaleString('th-TH')}
                    </span>
                  </div>
                </div>
              );
            })}

            {upcomingItems.length > 5 && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.2rem' }}>
                และอีก {upcomingItems.length - 5} รายการ
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Action */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.25rem' }}>
        <button
          type="button"
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setActiveTab('planner');
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.82rem',
            fontWeight: 600,
            color: 'var(--color-primary)',
          }}
        >
          <span>จัดการปฏิทิน &amp; บิลทั้งหมด</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default UpcomingBillsStrip;
