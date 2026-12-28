'use client';

import React, { useMemo } from 'react';
import { CalendarCheck2, CheckSquare, Square, ArrowRight, Clock, Coins } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  getCurrentMonthString,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface TodayPlanWidgetProps {
  embedded?: boolean;
}

const PRIORITY_COLORS = {
  high: 'var(--color-expense)',
  medium: 'var(--color-warning)',
  low: 'var(--color-income)',
} as const;

export const TodayPlanWidget: React.FC<TodayPlanWidgetProps> = ({ embedded = false }) => {
  const {
    plannerTasks,
    transactions,
    recurringTransactions,
    debts,
    categories,
    budgets,
    savingsGoals,
    salaryPlan,
    isPrivacyMode,
    togglePlannerTask,
    setActiveTab,
  } = useFinance();
  const { bi, isEn, formatDate } = useTranslation();

  const todayStr = getTodayDateString();
  const currentMonth = getCurrentMonthString();

  const todayTasks = useMemo(
    () => plannerTasks.filter((t) => t.date === todayStr),
    [plannerTasks, todayStr]
  );

  const completedCount = useMemo(
    () => todayTasks.filter((t) => t.isCompleted).length,
    [todayTasks]
  );

  const todayEstimatedCost = useMemo(
    () =>
      round2(
        todayTasks
          .filter((t) => !t.linkedTransactionId && (t.estimatedCost ?? 0) > 0)
          .reduce((sum, t) => sum + (t.estimatedCost ?? 0), 0)
      ),
    [todayTasks]
  );

  const currentMonthBudget = useMemo(
    () => budgets.find((b) => b.month === currentMonth),
    [budgets, currentMonth]
  );

  const safeToSpendPerDay = useMemo(() => {
    const cal = CashflowPlannerEngine.buildMonthlyCashflowCalendar(currentMonth, {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      monthlyBudget: currentMonthBudget,
      savingsGoals,
      todayStr,
    });
    return cal.safeToSpend.safeToSpendPerDay;
  }, [
    currentMonth,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    currentMonthBudget,
    savingsGoals,
    todayStr,
  ]);

  const isOverDailySafe = todayEstimatedCost > 0 && todayEstimatedCost > safeToSpendPerDay;
  const visibleTasks = todayTasks.slice(0, 4);
  const allDone = todayTasks.length > 0 && completedCount === todayTasks.length;
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const handleToggle = async (id: string, currentlyCompleted: boolean) => {
    const ok = await togglePlannerTask(id);
    if (ok) {
      if (!currentlyCompleted) {
        SoundSynthesizer.playCoinSound();
      } else {
        SoundSynthesizer.playClickSound();
      }
    }
  };

  return (
    <div
      className={embedded ? undefined : 'fintech-card'}
      data-testid="today-plan-widget"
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
            <CalendarCheck2 size={15} color="var(--accent-primary)" aria-hidden="true" />
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: embedded ? '0.86rem' : '0.96rem', fontWeight: 700, margin: 0 }}>
                {bi('แผนวันนี้', "Today's Plan")}
              </h3>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {formatDate(todayStr)}
              </span>
            </div>
          </div>

          <span
            className="stat-number"
            style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '0.14rem 0.52rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: allDone ? 'var(--color-income-bg)' : 'var(--accent-primary-soft)',
              color: allDone ? 'var(--color-income)' : 'var(--accent-primary)',
            }}
          >
            {bi(`เสร็จ ${completedCount}/${todayTasks.length}`, `${completedCount}/${todayTasks.length} done`)}
          </span>
        </div>

        {/* Compact Estimated Cost vs Safe-to-Spend Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.4rem',
            padding: '0.42rem 0.65rem',
            borderRadius: '10px',
            backgroundColor: isOverDailySafe ? 'var(--color-warning-bg)' : 'var(--bg-surface-2)',
            border: isOverDailySafe
              ? '1px solid var(--color-warning-border)'
              : '1px solid var(--border-subtle)',
            fontSize: '0.73rem',
            marginBottom: '0.58rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', color: 'var(--text-secondary)' }}>
            <Coins size={12} color={isOverDailySafe ? 'var(--color-warning)' : 'var(--accent-primary)'} aria-hidden="true" />
            <span>{bi('แผนจ่ายวันนี้:', 'Planned today:')}</span>
            <strong
              className="stat-number"
              style={{ color: isOverDailySafe ? 'var(--color-warning)' : 'var(--text-primary)' }}
            >
              {maskCurrency(`฿${todayEstimatedCost.toLocaleString(numLocale)}`, isPrivacyMode)}
            </strong>
          </span>
          <span className="stat-number" style={{ color: 'var(--text-muted)' }}>
            {bi('Safe/วัน:', 'Safe/day:')}{' '}
            <strong
              style={{
                color: safeToSpendPerDay >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              {maskCurrency(`฿${Math.round(safeToSpendPerDay).toLocaleString(numLocale)}`, isPrivacyMode)}
            </strong>
          </span>
        </div>

        {/* Tasks Checklist */}
        {visibleTasks.length === 0 ? (
          <div
            style={{
              padding: '1.05rem 0.8rem',
              textAlign: 'center',
              borderRadius: '11px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              fontSize: '0.8rem',
            }}
          >
            {bi(
              'ยังไม่มีกิจกรรมในแผนวันนี้ — เพิ่มงานได้ในแท็บแพลนเนอร์',
              'No tasks planned for today — add one in the Planner tab'
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {visibleTasks.map((task) => (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.42rem 0.58rem',
                  borderRadius: '9px',
                  backgroundColor: task.isCompleted ? 'var(--bg-surface-2)' : 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  opacity: task.isCompleted ? 0.72 : 1,
                }}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.isCompleted}
                  aria-label={
                    task.isCompleted
                      ? bi(`ยกเลิกเสร็จสิ้น: ${task.title}`, `Mark incomplete: ${task.title}`)
                      : bi(`ทำเครื่องหมายเสร็จสิ้น: ${task.title}`, `Mark complete: ${task.title}`)
                  }
                  onClick={() => handleToggle(task.id, task.isCompleted)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    padding: '0.08rem 0',
                  }}
                >
                  {task.isCompleted ? (
                    <CheckSquare size={16} color="var(--color-income)" style={{ flexShrink: 0 }} aria-hidden="true" />
                  ) : (
                    <Square size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} aria-hidden="true" />
                  )}

                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      backgroundColor: PRIORITY_COLORS[task.priority],
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  />

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        textDecoration: task.isCompleted ? 'line-through' : 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {task.title}
                    </div>
                    {task.time && (
                      <div
                        className="stat-number"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          fontSize: '0.67rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Clock size={10} aria-hidden="true" />
                        <span>{isEn ? task.time : `${task.time} น.`}</span>
                      </div>
                    )}
                  </div>
                </button>

                {task.estimatedCost !== undefined && task.estimatedCost > 0 && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color: task.linkedTransactionId ? 'var(--color-income)' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}
                  >
                    {maskCurrency(`฿${task.estimatedCost.toLocaleString(numLocale)}`, isPrivacyMode)}
                  </span>
                )}
              </div>
            ))}

            {todayTasks.length > 4 && (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.1rem' }}>
                {bi(
                  `และอีก ${todayTasks.length - 4} กิจกรรมในวันนี้`,
                  `+${todayTasks.length - 4} more tasks today`
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Footer Action */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setActiveTab('planner');
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.24rem',
            fontSize: '0.76rem',
            fontWeight: 600,
            color: 'var(--accent-primary)',
          }}
        >
          <span>{bi('เปิดแพลนเนอร์ทั้งหมด', 'Open full planner')}</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default TodayPlanWidget;
