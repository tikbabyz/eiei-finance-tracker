'use client';

import React, { useMemo } from 'react';
import { CalendarCheck2, CheckSquare, Square, ArrowRight, Clock, Coins } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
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
  const visibleTasks = todayTasks.slice(0, 5);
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
            marginBottom: '0.8rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CalendarCheck2 size={18} color="var(--color-primary)" aria-hidden="true" />
            <div>
              <h3 style={{ fontSize: '1.025rem', fontWeight: 600 }}>แผนวันนี้</h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {formatThaiDateAD(todayStr)}
              </span>
            </div>
          </div>

          <span
            className="stat-number"
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '0.2rem 0.65rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: allDone ? 'var(--color-income-bg)' : 'var(--color-primary-bg)',
              color: allDone ? 'var(--color-income)' : 'var(--color-primary)',
            }}
          >
            เสร็จ {completedCount}/{todayTasks.length}
          </span>
        </div>

        {/* Estimated Cost vs Safe-to-Spend Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            padding: '0.6rem 0.85rem',
            borderRadius: '10px',
            backgroundColor: isOverDailySafe ? 'var(--color-warning-bg)' : 'var(--bg-surface-2)',
            border: isOverDailySafe
              ? '1px solid var(--color-warning-border)'
              : '1px solid var(--border-subtle)',
            fontSize: '0.78rem',
            marginBottom: '0.85rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)' }}>
            <Coins size={14} color={isOverDailySafe ? 'var(--color-warning)' : 'var(--color-primary)'} aria-hidden="true" />
            <span>ค่าใช้จ่ายแผนวันนี้:</span>
            <strong
              className="stat-number"
              style={{ color: isOverDailySafe ? 'var(--color-warning)' : 'var(--text-primary)' }}
            >
              ฿{todayEstimatedCost.toLocaleString('th-TH')}
            </strong>
          </span>
          <span className="stat-number" style={{ color: 'var(--text-muted)' }}>
            Safe-to-Spend:{' '}
            <strong
              style={{
                color: safeToSpendPerDay >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              ฿{Math.round(safeToSpendPerDay).toLocaleString('th-TH')}/วัน
            </strong>
          </span>
        </div>

        {/* Tasks Checklist */}
        {visibleTasks.length === 0 ? (
          <div
            style={{
              padding: '1.5rem 1rem',
              textAlign: 'center',
              borderRadius: '12px',
              border: '1px dashed var(--border-color)',
              color: 'var(--text-muted)',
              fontSize: '0.85rem',
            }}
          >
            ยังไม่มีกิจกรรมในแผนวันนี้ — เพิ่มงานหรือรายการที่ต้องทำในหน้าวางแผนได้เลย
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {visibleTasks.map((task) => (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  padding: '0.55rem 0.7rem',
                  borderRadius: '10px',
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
                    gap: '0.55rem',
                    flex: 1,
                    minWidth: 0,
                    textAlign: 'left',
                    padding: '0.15rem 0',
                  }}
                >
                  {task.isCompleted ? (
                    <CheckSquare size={18} color="var(--color-income)" style={{ flexShrink: 0 }} aria-hidden="true" />
                  ) : (
                    <Square size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} aria-hidden="true" />
                  )}

                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: PRIORITY_COLORS[task.priority],
                      flexShrink: 0,
                    }}
                    aria-hidden="true"
                  />

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '0.85rem',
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
                          gap: '0.25rem',
                          fontSize: '0.72rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Clock size={11} aria-hidden="true" />
                        <span>{task.time} น.</span>
                      </div>
                    )}
                  </div>
                </button>

                {task.estimatedCost !== undefined && task.estimatedCost > 0 && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: task.linkedTransactionId ? 'var(--color-income)' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}
                  >
                    ฿{task.estimatedCost.toLocaleString('th-TH')}
                  </span>
                )}
              </div>
            ))}

            {todayTasks.length > 5 && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', paddingTop: '0.2rem' }}>
                และอีก {todayTasks.length - 5} กิจกรรมในวันนี้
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
          <span>เปิดแผนทั้งหมด</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default TodayPlanWidget;
