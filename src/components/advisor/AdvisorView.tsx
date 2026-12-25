'use client';

import React, { useMemo } from 'react';
import { Sparkles, Activity, CreditCard, PiggyBank } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { HealthScoreEngine } from '../../services/analytics/HealthScoreEngine';
import { SalaryAdvisorEngine } from '../../services/analytics/SalaryAdvisorEngine';
import { FinancialHealthCard } from './FinancialHealthCard';
import { InterestBurnCard } from './InterestBurnCard';
import { DebtPayoffComparatorCard } from './DebtPayoffComparatorCard';
import { GoalFeasibilityCard } from './GoalFeasibilityCard';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';

export function AdvisorView() {
  const {
    transactions,
    categories,
    debts,
    savingsGoals,
    recurringTransactions,
    budgets,
    salaryPlan,
  } = useFinance();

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
        capacityBasisLabel: 'จากเงินเหลือเก็บเดือนนี้',
      };
    }
    if (effectiveMonthlyIncome > 0 && salaryPlan.savingsPercentage > 0) {
      return {
        monthlySavingsCapacity: round2(
          (effectiveMonthlyIncome * salaryPlan.savingsPercentage) / 100
        ),
        capacityBasisLabel: `จากแผนออม ${salaryPlan.savingsPercentage}%`,
      };
    }
    return {
      monthlySavingsCapacity: 0,
      capacityBasisLabel: 'ยังไม่มีเงินเหลือเก็บ',
    };
  }, [
    healthReport.monthlyIncome,
    healthReport.monthlyNet,
    effectiveMonthlyIncome,
    salaryPlan.savingsPercentage,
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

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}
    >
      {/* Header + Quick Summary Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.9rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={20} color="var(--color-primary)" />
            <h1
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              ที่ปรึกษาการเงินอัจฉริยะ
            </h1>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            วิเคราะห์สุขภาพการเงิน กลยุทธ์ปลดหนี้ และแผนเป้าหมายการออมประจำเดือน{' '}
            {formatThaiMonthAD(currentMonth)}
          </p>
        </div>

        {/* Quick Summary Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.38rem 0.75rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            <Activity size={14} color="var(--color-primary)" />
            คะแนนสุขภาพ: {healthReport.overallScore}/100
          </span>

          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.38rem 0.75rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              fontWeight: 600,
              color:
                healthReport.debtServiceRatioPct > 40
                  ? 'var(--color-expense)'
                  : healthReport.debtServiceRatioPct > 30
                    ? 'var(--color-warning)'
                    : 'var(--text-primary)',
            }}
          >
            <CreditCard size={14} />
            DSR {healthReport.debtServiceRatioPct.toFixed(1)}% ({activeDebtsCount} หนี้)
          </span>

          <span
            className="stat-number"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.38rem 0.75rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--color-income)',
            }}
          >
            <PiggyBank size={14} />
            กำลังออม ฿{monthlySavingsCapacity.toLocaleString('th-TH')}/ด.
          </span>
        </div>
      </div>

      {/* Focused High-Signal Advisor Cards */}
      <FinancialHealthCard report={healthReport} />

      <InterestBurnCard debts={debts} currentMonth={currentMonth} />

      <DebtPayoffComparatorCard
        debts={debts}
        monthlyIncome={effectiveMonthlyIncome}
        referenceMonth={currentMonth}
      />

      <GoalFeasibilityCard
        report={goalFeasibilityReport}
        capacityBasisLabel={capacityBasisLabel}
      />
    </div>
  );
}

export default AdvisorView;
