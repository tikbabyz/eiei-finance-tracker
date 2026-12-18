'use client';

import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  CalendarCheck2,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { HealthScoreEngine } from '../../services/analytics/HealthScoreEngine';
import { getCurrentMonthString, getTodayDateString } from '../../utils/dateUtils';
import { HealthGrade } from '../../types/advisor';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

function formatThb(val: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: maxFractionDigits === 0 ? 0 : 2,
    maximumFractionDigits: maxFractionDigits,
  }).format(val);
}

function getHealthGradeColor(grade: HealthGrade): { color: string; bg: string; border: string } {
  switch (grade) {
    case 'excellent':
      return {
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
    case 'good':
      return {
        color: 'var(--color-primary)',
        bg: 'var(--color-primary-bg)',
        border: 'var(--color-primary-border)',
      };
    case 'fair':
      return {
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
        border: 'var(--color-warning-border)',
      };
    default:
      return {
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
  }
}

export const SummaryCards: React.FC = () => {
  const {
    summary,
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    recurringTransactions,
    salaryPlan,
    setActiveTab,
  } = useFinance();

  const currentMonth = getCurrentMonthString();
  const todayStr = getTodayDateString();

  const currentMonthBudget = useMemo(
    () => budgets.find((b) => b.month === currentMonth),
    [budgets, currentMonth]
  );

  const cashflowCalendar = useMemo(
    () =>
      CashflowPlannerEngine.buildMonthlyCashflowCalendar(currentMonth, {
        transactions,
        recurringTransactions,
        debts,
        plannerTasks,
        categories,
        salaryPlan,
        monthlyBudget: currentMonthBudget,
        savingsGoals,
        todayStr,
      }),
    [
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
    ]
  );

  const healthReport = useMemo(
    () =>
      HealthScoreEngine.calculateFinancialHealth({
        transactions,
        categories,
        debts,
        savingsGoals,
        recurringTransactions,
        monthlyBudget: currentMonthBudget,
        salaryPlan,
        month: currentMonth,
        referenceDateStr: todayStr,
      }),
    [
      transactions,
      categories,
      debts,
      savingsGoals,
      recurringTransactions,
      currentMonthBudget,
      salaryPlan,
      currentMonth,
      todayStr,
    ]
  );

  const isNetPositive = summary.netBalance >= 0;
  const periodSavingsRate =
    summary.totalIncome > 0
      ? Math.round((summary.netBalance / summary.totalIncome) * 1000) / 10
      : null;

  const { safeToSpend } = cashflowCalendar;
  const safeTone =
    safeToSpend.status === 'deficit'
      ? { color: 'var(--color-expense)', bg: 'var(--color-expense-bg)', label: 'เกินงบปลอดภัย' }
      : safeToSpend.status === 'tight'
        ? { color: 'var(--color-warning)', bg: 'var(--color-warning-bg)', label: 'ค่อนข้างตึง' }
        : { color: 'var(--color-income)', bg: 'var(--color-income-bg)', label: 'ใช้จ่ายคล่องตัว' };

  const healthTone = getHealthGradeColor(healthReport.grade);
  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(100, Math.max(0, healthReport.overallScore)) / 100);

  const goToTab = (tab: 'planner' | 'advisor') => {
    SoundSynthesizer.playClickSound();
    setActiveTab(tab);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', marginBottom: '1.35rem' }}>
      {/* 4-Card Hero Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
          gap: '1.15rem',
        }}
      >
        {/* 1. Net Balance */}
        <div
          className="fintech-card"
          style={{
            padding: '1.2rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderTop: `3px solid ${isNetPositive ? 'var(--color-primary)' : 'var(--color-expense)'}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              ยอดคงเหลือสุทธิ
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: isNetPositive ? 'var(--color-primary-bg)' : 'var(--color-expense-bg)',
                color: isNetPositive ? 'var(--color-primary)' : 'var(--color-expense)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Wallet size={17} aria-hidden="true" />
            </div>
          </div>

          <div style={{ marginTop: '0.7rem' }}>
            <div
              data-testid="summary-net-balance"
              className="stat-number"
              style={{
                fontSize: '1.55rem',
                fontWeight: 700,
                color: isNetPositive ? 'var(--text-primary)' : 'var(--color-expense)',
                lineHeight: 1.2,
              }}
            >
              {formatThb(summary.netBalance)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.4rem',
                marginTop: '0.45rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>{summary.transactionCount} รายการ</span>
              {periodSavingsRate !== null && (
                <span
                  className="stat-number"
                  style={{
                    padding: '0.12rem 0.5rem',
                    borderRadius: 'var(--radius-pill)',
                    fontWeight: 600,
                    fontSize: '0.72rem',
                    backgroundColor:
                      periodSavingsRate >= 0 ? 'var(--color-income-bg)' : 'var(--color-expense-bg)',
                    color: periodSavingsRate >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                >
                  {periodSavingsRate >= 0 ? `ออม ${periodSavingsRate}%` : `ติดลบ ${periodSavingsRate}%`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Total Income */}
        <div
          className="fintech-card"
          style={{
            padding: '1.2rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderTop: '3px solid var(--color-income)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              รายรับรวม
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-income-bg)',
                color: 'var(--color-income)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <TrendingUp size={17} aria-hidden="true" />
            </div>
          </div>

          <div style={{ marginTop: '0.7rem' }}>
            <div
              data-testid="summary-total-income"
              className="stat-number"
              style={{
                fontSize: '1.55rem',
                fontWeight: 700,
                color: 'var(--color-income)',
                lineHeight: 1.2,
              }}
            >
              {formatThb(summary.totalIncome)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                marginTop: '0.45rem',
              }}
            >
              <ArrowUpRight size={14} color="var(--color-income)" aria-hidden="true" />
              <span>{summary.incomeCount} รายการรับ</span>
            </div>
          </div>
        </div>

        {/* 3. Total Expense */}
        <div
          className="fintech-card"
          style={{
            padding: '1.2rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderTop: '3px solid var(--color-expense)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              รายจ่ายรวม
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-expense-bg)',
                color: 'var(--color-expense)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <TrendingDown size={17} aria-hidden="true" />
            </div>
          </div>

          <div style={{ marginTop: '0.7rem' }}>
            <div
              data-testid="summary-total-expense"
              className="stat-number"
              style={{
                fontSize: '1.55rem',
                fontWeight: 700,
                color: 'var(--color-expense)',
                lineHeight: 1.2,
              }}
            >
              {formatThb(summary.totalExpense)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                marginTop: '0.45rem',
              }}
            >
              <ArrowDownRight size={14} color="var(--color-expense)" aria-hidden="true" />
              <span>{summary.expenseCount} รายการจ่าย</span>
            </div>
          </div>
        </div>

        {/* 4. Safe-to-Spend per Day (Clicks straight to Planner) */}
        <button
          type="button"
          onClick={() => goToTab('planner')}
          data-testid="summary-safe-to-spend-card"
          className="fintech-card fintech-card-interactive"
          style={{
            padding: '1.2rem 1.35rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            textAlign: 'left',
            borderTop: `3px solid ${safeTone.color}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', width: '100%' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Safe-to-Spend ต่อวัน
            </span>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: safeTone.bg,
                color: safeTone.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <CalendarCheck2 size={17} aria-hidden="true" />
            </div>
          </div>

          <div style={{ marginTop: '0.7rem', width: '100%' }}>
            <div
              className="stat-number"
              style={{
                fontSize: '1.55rem',
                fontWeight: 700,
                color: safeTone.color,
                lineHeight: 1.2,
              }}
            >
              {formatThb(safeToSpend.safeToSpendPerDay, 0)}
              <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-muted)', marginLeft: '0.2rem' }}>
                /วัน
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.4rem',
                marginTop: '0.45rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>
                {safeTone.label} • เหลือ {safeToSpend.remainingDaysInMonth} วัน
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                }}
              >
                แผน <ChevronRight size={14} aria-hidden="true" />
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Financial Health Score Quick Card (Clicks straight to Advisor) */}
      <button
        type="button"
        onClick={() => goToTab('advisor')}
        data-testid="summary-health-score-card"
        className="fintech-card fintech-card-interactive"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          textAlign: 'left',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.95rem', flex: '1 1 280px', minWidth: 0 }}>
          {/* Compact SVG Score Gauge */}
          <div style={{ position: 'relative', width: '52px', height: '52px', flexShrink: 0 }}>
            <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="none"
                stroke="var(--bg-surface-2)"
                strokeWidth="5"
              />
              <circle
                cx="26"
                cy="26"
                r={ringRadius}
                fill="none"
                stroke={healthTone.color}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 26 26)"
              />
            </svg>
            <div
              className="stat-number"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.92rem',
                fontWeight: 700,
                color: healthTone.color,
              }}
            >
              {healthReport.overallScore}
            </div>
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <ShieldCheck size={16} color={healthTone.color} aria-hidden="true" />
              <span style={{ fontSize: '0.925rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                คะแนนสุขภาพการเงิน {healthReport.overallScore}/100
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.15rem 0.55rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: healthTone.bg,
                  color: healthTone.color,
                  border: `1px solid ${healthTone.border}`,
                }}
              >
                {healthReport.gradeLabel}
              </span>
            </div>
            <p
              style={{
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                marginTop: '0.25rem',
                lineHeight: 1.4,
              }}
            >
              {healthReport.summaryMessage}
            </p>
          </div>
        </div>

        {/* Key Pillar Snapshot + CTA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span
              className="stat-number"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.6rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              ออมจริง {healthReport.savingsRatePct.toFixed(1)}%
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.6rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              หนี้/รายได้ {healthReport.debtServiceRatioPct.toFixed(1)}%
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '0.75rem',
                padding: '0.25rem 0.6rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              สำรอง {healthReport.emergencyFundMonths.toFixed(1)} ด.
            </span>
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.2rem',
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'var(--color-primary)',
            }}
          >
            ดูคำแนะนำที่ปรึกษา <ChevronRight size={15} aria-hidden="true" />
          </span>
        </div>
      </button>
    </div>
  );
};

export default SummaryCards;
