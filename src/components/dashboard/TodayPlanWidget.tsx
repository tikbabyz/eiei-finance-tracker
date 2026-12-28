'use client';

import React, { useMemo } from 'react';
import { CalendarCheck2, CheckSquare, Square, ArrowRight, Clock, Coins } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  formatThaiDateAD,
  getCurrentMonthString,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const PRIORITY_COLORS = {
  high: 'var(--color-expense)',
  medium: 'var(--color-warning)',
  low: 'var(--color-income)',
} as const;

export const TodayPlanWidget: React.FC = () => {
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
      className="fintech-card"
      data-testid="today-plan-widget"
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
            <CalendarCheck2 size={17} color="var(--color-primary)" aria-hidden="true" />
            <div>
              <h3 style={{ fontSize: '0.96rem', fontWeight: 700, margin: 0 }}>แผนวันนี้</h3>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {formatThaiDateAD(todayStr)}
              </span>
            </div>
          </div>

          <span
            className="stat-number"
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.18rem 0.58rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: allDone ? 'var(--color-income-bg)' : 'var(--color-primary-bg)',
              color: allDone ? 'var(--color-income)' : 'var(--color-primary)',
            }}
          >
            เสร็จ {completedCount}/{todayTasks.length}
          </span>
        </div>

        {/* Compact Estimated Cost vs Safe-to-Spend Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.45rem',
            padding: '0.48rem 0.72rem',
            borderRadius: '10px',
            backgroundColor: isOverDailySafe ? 'var(--color-warning-bg)' : 'var(--bg-surface-2)',
            border: isOverDailySafe
              ? '1px solid var(--color-warning-border)'
              : '1px solid var(--border-subtle)',
            fontSize: '0.75rem',
            marginBottom: '0.68rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', color: 'var(--text-secondary)' }}>
            <Coins size={13} color={isOverDailySafe ? 'var(--color-warning)' : 'var(--color-primary)'} aria-hidden="true" />
            <span>แผนจ่ายวันนี้:</span>
            <strong
              className="stat-number"
              style={{ color: isOverDailySafe ? 'var(--color-warning)' : 'var(--text-primary)' }}
            >
              {maskCurrency(`฿${todayEstimatedCost.toLocaleString('th-TH')}`, isPrivacyMode)}
            </strong>
          </span>
          <span className="stat-number" style={{ color: 'var(--text-muted)' }}>
            Safe/วัน:{' '}
            <strong
              style={{
                color: safeToSpendPerDay >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              {maskCurrency(`฿${Math.round(safeToSpendPerDay).toLocaleString('th-TH')}`, isPrivacyMode)}
            </strong>
          </span>
        </div>

        {/* Tasks Checklist */}
        {visibleTasks.length === 0 ? (
          <div
            style={{
              padding: '1.15rem 0.85rem',
              textAlign: 'center',
              borderRadius: '11px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              fontSize: '0.82rem',
            }}
          >
            ยังไม่มีกิจกรรมในแผนวันนี้ — เพิ่มงานได้ในแท็บแพลนเนอร์
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
            {visibleTasks.map((task) => (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.55rem',
                  padding: '0.45rem 0.62rem',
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
                  aria-label={`${task.isCompleted ? 'ยกเลิกเสร็จสิ้น' : 'ทำเครื่องหมายเสร็จสิ้น'}: ${task.title}`}
                  onClick={() => handleToggle(task.id, task.isCompleted)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.48rem',
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    padding: '0.1rem 0',
                  }}
                >
                  {task.isCompleted ? (
                    <CheckSquare size={17} color="var(--color-income)" style={{ flexShrink: 0 }} aria-hidden="true" />
                  ) : (
                    <Square size={17} color="var(--text-muted)" style={{ flexShrink: 0 }} aria-hidden="true" />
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
                        fontSize: '0.82rem',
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
                          fontSize: '0.68rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Clock size={10} aria-hidden="true" />
                        <span>{task.time} น.</span>
                      </div>
                    )}
                  </div>
                </button>

                {task.estimatedCost !== undefined && task.estimatedCost > 0 && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: task.linkedTransactionId ? 'var(--color-income)' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}
                  >
                    {maskCurrency(`฿${task.estimatedCost.toLocaleString('th-TH')}`, isPrivacyMode)}
                  </span>
                )}
              </div>
            ))}

            {todayTasks.length > 4 && (
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.15rem' }}>
                และอีก {todayTasks.length - 4} กิจกรรมในวันนี้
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
            gap: '0.28rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--color-primary)',
          }}
        >
          <span>เปิดแพลนเนอร์ทั้งหมด</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default TodayPlanWidget;
