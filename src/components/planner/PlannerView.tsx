'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MochiSticker } from './MochiStickers';
import { CashflowCalendarPanel } from './CashflowCalendarPanel';
import { WeeklyMochiSpread } from './WeeklyMochiSpread';
import { DailyLifePlannerPanel } from './DailyLifePlannerPanel';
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
  } = useFinance();
  const { bi } = useTranslation();

  const todayStr = getTodayDateString();
  const currentMonthStr = getCurrentMonthString();

  const [activeSubTab, setActiveSubTab] = useState<PlannerSubTab>('monthly');
  const [calendarMonth, setCalendarMonth] = useState<string>(currentMonthStr);

  // Current month calendar for live overdue badge context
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

  const tabs: Array<{
    key: PlannerSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeDanger?: boolean;
  }> = [
    {
      key: 'monthly',
      label: bi('รายเดือน', 'Monthly'),
      icon: <CalendarDays size={15} aria-hidden="true" />,
      badge: overdueCommitmentsCount > 0 ? overdueCommitmentsCount : undefined,
      badgeDanger: overdueCommitmentsCount > 0,
    },
    {
      key: 'weekly',
      label: bi('รายสัปดาห์', 'Weekly'),
      icon: <CalendarRange size={15} aria-hidden="true" />,
    },
    {
      key: 'daily',
      label: bi('รายวัน', 'Daily'),
      icon: <CalendarCheck2 size={15} aria-hidden="true" />,
      badge: pendingTodayCount > 0 ? pendingTodayCount : undefined,
    },
  ];

  return (
    <div
      className="mochi-planner-scope animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
    >
      {/* Pure 3-Spread Stationery Notebook Top Bar */}
      <header className="mochi-planner-toolbar mochi-planner-topbar" style={{ marginBottom: 0 }}>
        <div className="mochi-topbar-brand">
          <MochiSticker id="mochi_bear" size={28} decorative />
          <h1 className="mochi-topbar-title">TT Planner</h1>
        </div>

        <div className="mochi-view-switcher-wrap no-scrollbar">
          <div
            className="mochi-view-switcher"
            role="tablist"
            aria-label={bi('มุมมองสมุดวางแผน TT Planner', 'TT Planner notebook views')}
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

        {activeSubTab === 'daily' && <DailyLifePlannerPanel todayStr={todayStr} />}
      </div>
    </div>
  );
}

export default PlannerView;
