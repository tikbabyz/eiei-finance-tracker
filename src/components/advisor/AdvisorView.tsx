'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  CreditCard,
  HeartPulse,
  PiggyBank,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { HealthScoreEngine } from '../../services/analytics/HealthScoreEngine';
import { SalaryAdvisorEngine } from '../../services/analytics/SalaryAdvisorEngine';
import { DebtManagerPanel } from '../planner/DebtManagerPanel';
import { RecurringListPanel } from '../planner/RecurringListPanel';
import { BudgetOverviewCard } from '../budget/BudgetOverviewCard';
import { SalaryPlannerCard } from '../budget/SalaryPlannerCard';
import { SavingsGoalsSection } from '../budget/BudgetGoalsView';
import { FinancialHealthCard } from './FinancialHealthCard';
import { InterestBurnCard } from './InterestBurnCard';
import { DebtPayoffComparatorCard } from './DebtPayoffComparatorCard';
import { GoalFeasibilityCard } from './GoalFeasibilityCard';
import { maskCurrency } from '../../utils/calculatorUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import {
  getCurrentMonthString,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { useTranslation } from '../../i18n/useTranslation';

type AdvisorSubTab = 'debts' | 'budget' | 'health';

export function AdvisorView() {
  const {
    transactions,
    categories,
    debts,
    savingsGoals,
    recurringTransactions,
    budgets,
    salaryPlan,
    isPrivacyMode,
  } = useFinance();
  const { bi, formatMonth, locale } = useTranslation();

  const [activeSubTab, setActiveSubTab] = useState<AdvisorSubTab>('debts');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentMonth = getCurrentMonthString();
  const todayStr = getTodayDateString();

  const currentMonthBudget = useMemo(
    () => budgets.find((b) => b.month === currentMonth),
    [budgets, currentMonth]
  );

  // 1. Holistic Financial Health Score (5 Pillars)
  const healthReport = useMemo(() => {
    return HealthScoreEngine.calculateFinancialHealth({
      transactions,
      categories,
      debts,
      savingsGoals,
      recurringTransactions,
      monthlyBudget: currentMonthBudget,
      salaryPlan,
      month: currentMonth,
      referenceDateStr: todayStr,
    });
  }, [
    transactions,
    categories,
    debts,
    savingsGoals,
    recurringTransactions,
    currentMonthBudget,
    salaryPlan,
    currentMonth,
    todayStr,
  ]);

  // 2. Effective Monthly Income (current month -> 3-month average -> base salary)
  const effectiveMonthlyIncome = useMemo(() => {
    if (healthReport.monthlyIncome > 0) {
      return healthReport.monthlyIncome;
    }
    const avg3m = SalaryAdvisorEngine.calculateAverageMonthlyIncome(transactions, {
      lookbackMonths: 3,
      referenceMonth: currentMonth,
    });
    if (avg3m > 0) {
      return avg3m;
    }
    return Math.max(0, round2(salaryPlan.baseSalary));
  }, [healthReport.monthlyIncome, transactions, currentMonth, salaryPlan.baseSalary]);

  // 3. Monthly Savings Capacity & Goal Feasibility Report
  const { monthlySavingsCapacity, capacityBasisLabel } = useMemo(() => {
    if (healthReport.monthlyIncome > 0 && healthReport.monthlyNet > 0) {
      return {
        monthlySavingsCapacity: healthReport.monthlyNet,
        capacityBasisLabel: bi('จากเงินเหลือเก็บเดือนนี้', 'from this month net savings'),
      };
    }
    if (effectiveMonthlyIncome > 0 && salaryPlan.savingsPercentage > 0) {
      return {
        monthlySavingsCapacity: round2(
          (effectiveMonthlyIncome * salaryPlan.savingsPercentage) / 100
        ),
        capacityBasisLabel: bi(
          `จากแผนออม ${salaryPlan.savingsPercentage}%`,
          `from ${salaryPlan.savingsPercentage}% savings plan`
        ),
      };
    }
    return {
      monthlySavingsCapacity: 0,
      capacityBasisLabel: bi('ยังไม่มีเงินเหลือเก็บ', 'no net savings yet'),
    };
  }, [
    healthReport.monthlyIncome,
    healthReport.monthlyNet,
    effectiveMonthlyIncome,
    salaryPlan.savingsPercentage,
    bi,
  ]);

  const goalFeasibilityReport = useMemo(() => {
    return HealthScoreEngine.analyzeGoalFeasibility(
      savingsGoals,
      monthlySavingsCapacity,
      todayStr
    );
  }, [savingsGoals, monthlySavingsCapacity, todayStr]);

  const activeDebtsCount = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0).length,
    [debts]
  );

  const subTabs: Array<{
    key: AdvisorSubTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      key: 'debts',
      label: bi('หนี้สิน & ดอกเบี้ย', 'Debts & Interest'),
      icon: <CreditCard size={15} aria-hidden="true" />,
      badge: activeDebtsCount > 0 ? activeDebtsCount : undefined,
    },
    {
      key: 'budget',
      label: bi('งบ & เงินเดือน', 'Budget & Salary'),
      icon: <Wallet size={15} aria-hidden="true" />,
    },
    {
      key: 'health',
      label: bi('เป้าออม & สุขภาพ', 'Goals & Health'),
      icon: <HeartPulse size={15} aria-hidden="true" />,
      badge: `${healthReport.overallScore}`,
    },
  ];

  const handleSelectSubTab = (key: AdvisorSubTab) => {
    if (activeSubTab !== key) {
      SoundSynthesizer.playClickSound();
      setActiveSubTab(key);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % subTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + subTabs.length) % subTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = subTabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      handleSelectSubTab(subTabs[nextIdx].key);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
      data-testid="advisor-hub-view"
    >
      {/* Header + Quick Summary Pills */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={20} color="var(--color-primary)" aria-hidden="true" />
            <h1
              style={{
                fontSize: '1.45rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {bi('หนี้ & ที่ปรึกษา', 'Debts & Money Plan')}
            </h1>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.18rem' }}>
            {bi(
              `ศูนย์รวมจัดการหนี้สิน ดอกเบี้ย งบประมาณ เงินเดือน เป้าออม และสุขภาพการเงิน (${formatMonth(currentMonth)})`,
              `Unified hub for debts, interest burn, budgets, salary planning, savings goals & health (${formatMonth(currentMonth)})`
            )}
          </p>
        </div>

        {/* Quick Summary Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.32rem',
              padding: '0.34rem 0.72rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            <Activity size={13} color="var(--color-primary)" aria-hidden="true" />
            {bi('สุขภาพ:', 'Health:')} {healthReport.overallScore}/100
          </span>

          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.32rem',
              padding: '0.34rem 0.72rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.78rem',
              fontWeight: 600,
              color:
                healthReport.debtServiceRatioPct > 40
                  ? 'var(--color-expense)'
                  : healthReport.debtServiceRatioPct > 30
                    ? 'var(--color-warning)'
                    : 'var(--text-primary)',
            }}
          >
            <CreditCard size={13} aria-hidden="true" />
            DSR {healthReport.debtServiceRatioPct.toFixed(1)}% ({activeDebtsCount} {bi('หนี้', 'debts')})
          </span>

          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.32rem',
              padding: '0.34rem 0.72rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--color-income)',
            }}
          >
            <PiggyBank size={13} aria-hidden="true" />
            {bi('กำลังออม', 'Savings')}{' '}
            {maskCurrency(
              `฿${monthlySavingsCapacity.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}`,
              isPrivacyMode
            )}
            {bi('/ด.', '/mo')}
          </span>
        </div>
      </div>

      {/* Cohesive 3-Tab Financial Hub Switcher */}
      <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
        <div
          className="cpk-advisor-subtabs no-scrollbar"
          role="tablist"
          aria-label={bi('หมวดหมู่เครื่องมือหนี้และที่ปรึกษาการเงิน', 'Debt and financial advisor sections')}
        >
          {subTabs.map((tab, idx) => {
            const isActive = activeSubTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`advisor-subtab-${tab.key}`}
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                data-testid={`advisor-subtab-${tab.key}`}
                onClick={() => handleSelectSubTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`cpk-advisor-subtab ${isActive ? 'is-active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '0.08rem 0.46rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: isActive
                        ? 'rgba(255, 255, 255, 0.25)'
                        : 'var(--accent-primary-soft)',
                      color: isActive ? 'var(--text-on-primary)' : 'var(--accent-primary)',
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

      {/* Sub-Tab Panel Content */}
      <div
        role="tabpanel"
        aria-labelledby={`advisor-subtab-${activeSubTab}`}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}
      >
        {activeSubTab === 'debts' && (
          <>
            <DebtManagerPanel />
            <InterestBurnCard debts={debts} currentMonth={currentMonth} />
            <DebtPayoffComparatorCard
              debts={debts}
              monthlyIncome={effectiveMonthlyIncome}
              referenceMonth={currentMonth}
            />
          </>
        )}

        {activeSubTab === 'budget' && (
          <>
            <BudgetOverviewCard />
            <SalaryPlannerCard />
            <RecurringListPanel />
          </>
        )}

        {activeSubTab === 'health' && (
          <>
            <SavingsGoalsSection />
            <GoalFeasibilityCard
              report={goalFeasibilityReport}
              capacityBasisLabel={capacityBasisLabel}
            />
            <FinancialHealthCard report={healthReport} />
          </>
        )}
      </div>
    </div>
  );
}

export default AdvisorView;
