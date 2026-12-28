'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { BudgetRepository } from '../../services/storage/BudgetRepository';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface CollapsibleBudgetStripProps {
  selectedMonth: string;
}

function formatThb(val: number): string {
  return `฿${Math.round(val).toLocaleString('th-TH')}`;
}

export const CollapsibleBudgetStrip: React.FC<CollapsibleBudgetStripProps> = ({
  selectedMonth,
}) => {
  const {
    budgets,
    bookScopedTransactions,
    categories,
    isPrivacyMode,
    setActiveTab,
  } = useFinance();

  const [isExpanded, setIsExpanded] = useState(true);

  const todayStr = getTodayDateString();
  const currentMonth = getCurrentMonthString();

  const monthBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const summary = useMemo(
    () =>
      BudgetRepository.calculateSummary(
        monthBudget,
        bookScopedTransactions,
        categories,
        selectedMonth,
        todayStr
      ),
    [monthBudget, bookScopedTransactions, categories, selectedMonth, todayStr]
  );

  const remainingDays = useMemo(() => {
    const year = Number.parseInt(selectedMonth.slice(0, 4), 10);
    const monthNum = Number.parseInt(selectedMonth.slice(5, 7), 10);
    const daysInMonth = Math.max(1, getDaysInMonth(year, monthNum));

    if (selectedMonth < currentMonth) return 0;
    if (selectedMonth > currentMonth) return daysInMonth;
    const todayDay = Number.parseInt(todayStr.slice(8, 10), 10) || 1;
    return Math.max(1, daysInMonth - todayDay + 1);
  }, [selectedMonth, currentMonth, todayStr]);

  const dailyRemainingBudget = useMemo(() => {
    if (remainingDays <= 0 || summary.totalRemaining <= 0) return 0;
    return round2(summary.totalRemaining / remainingDays);
  }, [remainingDays, summary.totalRemaining]);

  const handleGoToBudget = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('advisor');
  };

  // Super-compact 1-line CTA when no budget is configured for selectedMonth
  if (summary.totalBudget <= 0) {
    return (
      <section
        className="cpk-budget-strip"
        data-testid="collapsible-budget-strip"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
          borderStyle: 'dashed',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
          <Target size={16} color="var(--accent-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            ยังไม่ได้ตั้งงบประมาณเดือนนี้ ({formatThaiMonthAD(selectedMonth)})
          </span>
        </div>
        <button
          type="button"
          onClick={handleGoToBudget}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.28rem',
            fontSize: '0.82rem',
            fontWeight: 700,
            color: 'var(--accent-primary)',
            whiteSpace: 'nowrap',
          }}
        >
          <span>ตั้งงบเลย</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </section>
    );
  }

  const barColor =
    summary.overallStatus === 'danger'
      ? 'var(--color-expense)'
      : summary.overallStatus === 'warning'
        ? 'var(--color-warning)'
        : 'var(--accent-primary)';

  const ringRadius = 13;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedPct = Math.min(100, Math.max(0, summary.overallPercentage));
  const ringOffset = ringCircumference * (1 - clampedPct / 100);

  return (
    <section className="cpk-budget-strip" data-testid="collapsible-budget-strip">
      {/* Compact Header Pill Row */}
      <div className="cpk-budget-strip-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Mini SVG Donut Progress Ring */}
          <div style={{ position: 'relative', width: '34px', height: '34px', flexShrink: 0 }}>
            <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
              <circle
                cx="17"
                cy="17"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth="4"
              />
              <circle
                cx="17"
                cy="17"
                r={ringRadius}
                fill="none"
                stroke={barColor}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 17 17)"
              />
            </svg>
            <span
              className="stat-number"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.58rem',
                fontWeight: 700,
                color: barColor,
              }}
            >
              {summary.overallPercentage}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              งบประมาณเดือนนี้
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                padding: '0.14rem 0.52rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              {remainingDays > 0 ? `เหลืออีก ${remainingDays} วัน` : 'สิ้นสุดเดือนแล้ว'}
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '0.76rem',
                fontWeight: 600,
                color: summary.totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              งบคงเหลือ/วัน {maskCurrency(formatThb(dailyRemainingBudget), isPrivacyMode)}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <button
            type="button"
            onClick={handleGoToBudget}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--accent-primary)',
            }}
          >
            <span>ตั้งค่างบ</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-expanded={isExpanded}
            data-testid="budget-strip-toggle"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setIsExpanded((prev) => !prev);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.22rem',
              padding: '0.24rem 0.58rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-color)',
              fontSize: '0.73rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            {isExpanded ? (
              <>
                <ChevronUp size={13} aria-hidden="true" />
                <span>ย่อ</span>
              </>
            ) : (
              <>
                <ChevronDown size={13} aria-hidden="true" />
                <span>ขยาย</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Progress Body */}
      {isExpanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div className="cpk-budget-bar-track">
            <div
              className="cpk-budget-bar-fill"
              style={{
                width: `${clampedPct}%`,
                background:
                  summary.overallStatus === 'safe'
                    ? 'var(--color-primary-gradient)'
                    : barColor,
              }}
            />
            {summary.elapsedMonthPct > 0 && summary.elapsedMonthPct < 100 && (
              <div
                title={`เวลาของเดือนผ่านไป ${summary.elapsedMonthPct}%`}
                style={{
                  position: 'absolute',
                  left: `${summary.elapsedMonthPct}%`,
                  top: 0,
                  bottom: 0,
                  width: '2px',
                  backgroundColor: 'var(--text-primary)',
                  opacity: 0.45,
                }}
              />
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.4rem',
              fontSize: '0.78rem',
            }}
          >
            <span className="stat-number" style={{ color: 'var(--text-secondary)' }}>
              ใช้ไป{' '}
              <strong style={{ color: barColor }}>
                {maskCurrency(formatThb(summary.totalSpent), isPrivacyMode)}
              </strong>{' '}
              / {maskCurrency(formatThb(summary.totalBudget), isPrivacyMode)} ({summary.overallPercentage}%)
            </span>

            <span className="stat-number" style={{ color: 'var(--text-secondary)' }}>
              {summary.totalRemaining >= 0 ? 'คงเหลือ ' : 'เกินงบ '}
              <strong
                style={{
                  color: summary.totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                }}
              >
                {maskCurrency(formatThb(Math.abs(summary.totalRemaining)), isPrivacyMode)}
              </strong>
            </span>
          </div>
        </div>
      )}
    </section>
  );
};

export default CollapsibleBudgetStrip;
