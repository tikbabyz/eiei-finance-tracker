'use client';

import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CalendarClock, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { BudgetRepository } from '../../services/storage/BudgetRepository';
import { getCurrentMonthString, getTodayDateString } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { DashboardHeroCard } from './DashboardHeroCard';
import { UnifiedChartsCard } from './UnifiedChartsCard';
import { TodayPlanWidget } from './TodayPlanWidget';
import { UpcomingBillsStrip } from './UpcomingBillsStrip';
import { BudgetCeilingsWidget } from './BudgetCeilingsWidget';

type ActionHubTab = 'budget' | 'today' | 'bills';

export const DashboardView: React.FC = () => {
  const {
    plannerTasks,
    transactions,
    bookScopedTransactions,
    recurringTransactions,
    debts,
    categories,
    budgets,
    salaryPlan,
    savingsGoals,
  } = useFinance();
  const { bi } = useTranslation();

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthString());
  const [actionTab, setActionTab] = useState<ActionHubTab>('budget');

  const todayStr = getTodayDateString();

  const selectedMonthBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const budgetSummary = useMemo(
    () =>
      BudgetRepository.calculateSummary(
        selectedMonthBudget,
        bookScopedTransactions,
        categories,
        selectedMonth,
        todayStr
      ),
    [selectedMonthBudget, bookScopedTransactions, categories, selectedMonth, todayStr]
  );

  const todayTaskCount = useMemo(
    () => plannerTasks.filter((task) => task.date === todayStr).length,
    [plannerTasks, todayStr]
  );

  const upcomingBillsCount = useMemo(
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
      }).length,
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

  const handleSelectActionTab = (next: ActionHubTab) => {
    if (actionTab !== next) {
      SoundSynthesizer.playClickSound();
      setActionTab(next);
    }
  };

  return (
    <div
      className="animate-fade-in tt-bento-top"
      style={{ gap: '0.75rem', marginBottom: '0.5rem' }}
    >
      {/* Top Control Bar + Bento Row 1 (3-Column Desktop): Book Deck | Cashflow + Sparkline | Saving Goals Pebble Cards */}
      <DashboardHeroCard selectedMonth={selectedMonth} onChangeMonth={setSelectedMonth} />

      {/* Bento Row 2: Compact Analytics Card (Left) | 3-Tab Action Hub (Right: Budget Ceilings | Today | Bills & APR) */}
      <div className="tt-bento-row-2" style={{ gap: '0.75rem' }}>
        <UnifiedChartsCard selectedMonth={selectedMonth} />

        {/* Compact 3-Tab Action Hub: Budget Ceilings | Today | Bills & APR */}
        <section
          className="tt-action-hub"
          data-testid="dashboard-action-hub"
          style={{ padding: '0.9rem 1rem', gap: '0.72rem' }}
        >
          <div
            className="tt-action-hub-tabs no-scrollbar"
            role="tablist"
            aria-label={bi('ศูนย์จัดการด่วน', 'Quick Action Hub')}
            style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'budget'}
              data-testid="action-hub-tab-budget"
              className={`tt-action-hub-tab ${actionTab === 'budget' ? 'is-active' : ''}`}
              style={{ padding: '0.52rem 0.45rem', minHeight: '40px', fontSize: '0.78rem' }}
              onClick={() => handleSelectActionTab('budget')}
            >
              <Target size={13} aria-hidden="true" />
              <span>{bi('เพดานงบ', 'Budget')}</span>
              {budgetSummary.totalBudget > 0 && (
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.04rem 0.34rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor:
                      actionTab === 'budget'
                        ? 'rgba(255, 255, 255, 0.25)'
                        : budgetSummary.overallStatus === 'danger'
                          ? 'var(--color-expense-bg)'
                          : 'var(--accent-primary-soft)',
                    color:
                      actionTab === 'budget'
                        ? 'inherit'
                        : budgetSummary.overallStatus === 'danger'
                          ? 'var(--color-expense)'
                          : 'var(--accent-primary)',
                  }}
                >
                  {budgetSummary.overallPercentage}%
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'today'}
              data-testid="action-hub-tab-today"
              className={`tt-action-hub-tab ${actionTab === 'today' ? 'is-active' : ''}`}
              style={{ padding: '0.52rem 0.45rem', minHeight: '40px', fontSize: '0.78rem' }}
              onClick={() => handleSelectActionTab('today')}
            >
              <CalendarCheck2 size={13} aria-hidden="true" />
              <span>{bi('แผนวันนี้', 'Today')}</span>
              {todayTaskCount > 0 && (
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.04rem 0.34rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor:
                      actionTab === 'today' ? 'rgba(255, 255, 255, 0.25)' : 'var(--accent-primary-soft)',
                    color: actionTab === 'today' ? 'inherit' : 'var(--accent-primary)',
                  }}
                >
                  {todayTaskCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'bills'}
              data-testid="action-hub-tab-bills"
              className={`tt-action-hub-tab ${actionTab === 'bills' ? 'is-active' : ''}`}
              style={{ padding: '0.52rem 0.45rem', minHeight: '40px', fontSize: '0.78rem' }}
              onClick={() => handleSelectActionTab('bills')}
            >
              <CalendarClock size={13} aria-hidden="true" />
              <span>{bi('บิล & หนี้', 'Bills')}</span>
              {upcomingBillsCount > 0 && (
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.04rem 0.34rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor:
                      actionTab === 'bills' ? 'rgba(255, 255, 255, 0.25)' : 'var(--color-expense-bg)',
                    color: actionTab === 'bills' ? 'inherit' : 'var(--color-expense)',
                  }}
                >
                  {upcomingBillsCount}
                </span>
              )}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {actionTab === 'budget' && (
              <BudgetCeilingsWidget selectedMonth={selectedMonth} embedded />
            )}
            {actionTab === 'today' && <TodayPlanWidget embedded />}
            {actionTab === 'bills' && <UpcomingBillsStrip embedded />}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DashboardView;
