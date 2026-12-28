'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MochiSticker } from './MochiStickers';
import { CashflowCalendarPanel } from './CashflowCalendarPanel';
import { WeeklyMochiSpread } from './WeeklyMochiSpread';
import { DailyLifePlannerPanel } from './DailyLifePlannerPanel';
import { maskCurrency } from '../../utils/calculatorUtils';
import { getCurrentMonthString, getTodayDateString } from '../../utils/dateUtils';
import './mochi-planner.css';

type PlannerSubTab = 'monthly' | 'weekly' | 'daily';

export function PlannerView() {
  const {
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    isPrivacyMode,
  } = useFinance();

  const todayStr = getTodayDateString();
  const currentMonthStr = getCurrentMonthString();

  const [activeSubTab, setActiveSubTab] = useState<PlannerSubTab>('monthly');
  const [calendarMonth, setCalendarMonth] = useState<string>(currentMonthStr);

  // Current month calendar for live Daily Safe-to-Spend context
  const todayCalendar = useMemo(() => {
    const currentBudget = budgets.find((b) => b.month === currentMonthStr);
    return CashflowPlannerEngine.buildMonthlyCashflowCalendar(currentMonthStr, {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      monthlyBudget: currentBudget,
      savingsGoals,
      todayStr,
    });
  }, [
    currentMonthStr,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    todayStr,
  ]);

  // Selected month calendar for Monthly Notebook Spread
  const currentCalendar = useMemo(() => {
    if (calendarMonth === currentMonthStr) {
      return todayCalendar;
    }
    const targetBudget = budgets.find((b) => b.month === calendarMonth);
    return CashflowPlannerEngine.buildMonthlyCashflowCalendar(calendarMonth, {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      monthlyBudget: targetBudget,
      savingsGoals,
      todayStr,
    });
  }, [
    calendarMonth,
    currentMonthStr,
    todayCalendar,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    todayStr,
  ]);

  const pendingTodayCount = useMemo(
    () => plannerTasks.filter((t) => t.date === todayStr && !t.isCompleted).length,
    [plannerTasks, todayStr]
  );

  const overdueCommitmentsCount = todayCalendar.overdueItems.length;

  const safeStatusClass =
    todayCalendar.safeToSpend.status === 'deficit'
      ? 'is-tight'
      : todayCalendar.safeToSpend.status === 'tight'
        ? 'is-caution'
        : 'is-healthy';

  const tabs: Array<{
    key: PlannerSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeDanger?: boolean;
  }> = [
    {
      key: 'monthly',
      label: 'รายเดือน',
      icon: <CalendarDays size={15} aria-hidden="true" />,
      badge: overdueCommitmentsCount > 0 ? overdueCommitmentsCount : undefined,
      badgeDanger: overdueCommitmentsCount > 0,
    },
    {
      key: 'weekly',
      label: 'รายสัปดาห์',
      icon: <CalendarRange size={15} aria-hidden="true" />,
    },
    {
      key: 'daily',
      label: 'รายวัน',
      icon: <CalendarCheck2 size={15} aria-hidden="true" />,
      badge: pendingTodayCount > 0 ? pendingTodayCount : undefined,
    },
  ];

  const safeAmountFormatted = `${todayCalendar.safeToSpend.safeToSpendPerDay < 0 ? '-' : ''}฿${Math.abs(todayCalendar.safeToSpend.safeToSpendPerDay).toLocaleString('th-TH')}`;

  return (
    <div
      className="mochi-planner-scope animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
    >
      {/* Pure 3-Spread Stationery Notebook Top Bar */}
      <header className="mochi-planner-toolbar mochi-planner-topbar" style={{ marginBottom: 0 }}>
        <div className="mochi-topbar-brand">
          <MochiSticker id="mochi_bear" size={28} decorative />
          <h1 className="mochi-topbar-title">CPK Planner</h1>
        </div>

        <div className="mochi-view-switcher-wrap no-scrollbar">
          <div
            className="mochi-view-switcher"
            role="tablist"
            aria-label="มุมมองสมุดวางแผน CPK Planner"
          >
            {tabs.map((tab) => {
              const isActive = activeSubTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`planner-tab-${tab.key}`}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setActiveSubTab(tab.key);
                  }}
                  className={`mochi-view-tab ${isActive ? 'is-active' : ''}`.trim()}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className="stat-number"
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        padding: '0.04rem 0.36rem',
                        borderRadius: '999px',
                        backgroundColor: tab.badgeDanger
                          ? 'var(--mochi-expense-bg)'
                          : isActive
                            ? 'var(--mochi-paper)'
                            : 'var(--mochi-pink-soft)',
                        color: tab.badgeDanger
                          ? 'var(--mochi-expense)'
                          : 'var(--mochi-pink-deep)',
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Safe-to-Spend per Day Pastel Pill */}
        <div className={`mochi-safe-pill ${safeStatusClass}`}>
          <MochiSticker id="coin_star" size={16} decorative />
          <span className="mochi-safe-pill-label">ใช้ได้/วัน</span>
          <strong className="stat-number">
            {maskCurrency(safeAmountFormatted, isPrivacyMode)}
          </strong>
        </div>
      </header>

      {/* Active Notebook Spread Content */}
      <div role="tabpanel">
        {activeSubTab === 'monthly' && (
          <CashflowCalendarPanel
            selectedMonth={calendarMonth}
            onChangeMonth={setCalendarMonth}
            calendar={currentCalendar}
            todayStr={todayStr}
          />
        )}

        {activeSubTab === 'weekly' && <WeeklyMochiSpread todayStr={todayStr} />}

        {activeSubTab === 'daily' && (
          <DailyLifePlannerPanel
            safeToSpend={todayCalendar.safeToSpend}
            todayStr={todayStr}
          />
        )}
      </div>
    </div>
  );
}

export default PlannerView;
