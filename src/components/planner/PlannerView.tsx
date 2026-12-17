'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CreditCard,
  Wallet,
  Target,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { DailyLifePlannerPanel } from './DailyLifePlannerPanel';
import { CashflowCalendarPanel } from './CashflowCalendarPanel';
import { DebtManagerPanel } from './DebtManagerPanel';
import { RecurringListPanel } from './RecurringListPanel';
import { SalaryPlannerCard } from '../budget/SalaryPlannerCard';
import { BudgetOverviewCard } from '../budget/BudgetOverviewCard';
import { SavingsGoalsSection } from '../budget/BudgetGoalsView';
import { getCurrentMonthString, getTodayDateString } from '../../utils/dateUtils';

type PlannerSubTab = 'daily' | 'calendar' | 'debts' | 'budget' | 'goals';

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

  const todayStr = getTodayDateString();
  const currentMonthStr = getCurrentMonthString();

  const [activeSubTab, setActiveSubTab] = useState<PlannerSubTab>('daily');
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

  // Selected month calendar for Calendar sub-tab (reuses todayCalendar if same month)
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

  const activeDebtsCount = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0).length,
    [debts]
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
      key: 'daily',
      label: 'แผนประจำวัน',
      icon: <CalendarCheck2 size={15} />,
      badge: pendingTodayCount > 0 ? pendingTodayCount : undefined,
    },
    {
      key: 'calendar',
      label: 'ปฏิทิน & Safe-to-Spend',
      icon: <CalendarDays size={15} />,
      badge: overdueCommitmentsCount > 0 ? overdueCommitmentsCount : undefined,
      badgeDanger: overdueCommitmentsCount > 0,
    },
    {
      key: 'debts',
      label: 'หนี้สิน & ผ่อนชำระ',
      icon: <CreditCard size={15} />,
      badge: activeDebtsCount > 0 ? activeDebtsCount : undefined,
    },
    {
      key: 'budget',
      label: 'งบ & เงินเดือน',
      icon: <Wallet size={15} />,
    },
    {
      key: 'goals',
      label: 'เป้าหมาย & รายการประจำ',
      icon: <Target size={15} />,
    },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Clean Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: 0,
            }}
          >
            วางแผนชีวิตและการเงิน
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            จัดการตารางชีวิตประจำวัน ปฏิทินกระแสเงินสด งบประมาณ หนี้สิน และเป้าหมายการออมในที่เดียว
          </p>
        </div>

        {/* Quick Safe-to-Spend Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.45rem 0.85rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor:
              todayCalendar.safeToSpend.safeToSpendPerDay >= 0
                ? 'var(--color-income-bg)'
                : 'var(--color-expense-bg)',
            border: `1px solid ${
              todayCalendar.safeToSpend.safeToSpendPerDay >= 0
                ? 'var(--color-income-border)'
                : 'var(--color-expense-border)'
            }`,
            fontSize: '0.8125rem',
          }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>ใช้ได้ปลอดภัย/วัน:</span>
          <strong
            className="stat-number"
            style={{
              color:
                todayCalendar.safeToSpend.safeToSpendPerDay >= 0
                  ? 'var(--color-income)'
                  : 'var(--color-expense)',
            }}
          >
            {todayCalendar.safeToSpend.safeToSpendPerDay < 0 ? '-' : ''}฿
            {Math.abs(todayCalendar.safeToSpend.safeToSpendPerDay).toLocaleString('th-TH')}
          </strong>
        </div>
      </div>

      {/* 5 Segmented Sub-Tabs */}
      <div style={{ display: 'flex', overflowX: 'auto' }} className="no-scrollbar">
        <div className="sub-tabs" role="tablist" aria-label="หมวดย่อยวางแผนชีวิตและการเงิน">
          {tabs.map((tab) => {
            const isActive = activeSubTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.key)}
                className={`sub-tab-btn ${isActive ? 'active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      padding: '0.08rem 0.42rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: tab.badgeDanger
                        ? 'var(--color-expense-bg)'
                        : isActive
                          ? 'var(--color-primary-bg)'
                          : 'var(--bg-card)',
                      color: tab.badgeDanger
                        ? 'var(--color-expense)'
                        : isActive
                          ? 'var(--color-primary)'
                          : 'var(--text-muted)',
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

      {/* Sub-Tab Content */}
      <div role="tabpanel">
        {activeSubTab === 'daily' && (
          <DailyLifePlannerPanel
            safeToSpend={todayCalendar.safeToSpend}
            todayStr={todayStr}
          />
        )}

        {activeSubTab === 'calendar' && (
          <CashflowCalendarPanel
            selectedMonth={calendarMonth}
            onChangeMonth={setCalendarMonth}
            calendar={currentCalendar}
            todayStr={todayStr}
          />
        )}

        {activeSubTab === 'debts' && <DebtManagerPanel />}

        {activeSubTab === 'budget' && (
          <div>
            <SalaryPlannerCard />
            <BudgetOverviewCard />
          </div>
        )}

        {activeSubTab === 'goals' && (
          <div>
            <SavingsGoalsSection />
            <RecurringListPanel />
          </div>
        )}
      </div>
    </div>
  );
}

export default PlannerView;
