'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { BudgetRepository } from '../../services/storage/BudgetRepository';
import { BudgetSettingModal } from '../budget/BudgetSettingModal';
import { maskCurrency } from '../../utils/calculatorUtils';
import {
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface CollapsibleBudgetStripProps {
  selectedMonth: string;
  embedded?: boolean;
}

function formatThb(val: number, isEn: boolean): string {
  return `฿${Math.round(val).toLocaleString(isEn ? 'en-US' : 'th-TH')}`;
}

export const CollapsibleBudgetStrip: React.FC<CollapsibleBudgetStripProps> = ({
  selectedMonth,
  embedded = false,
}) => {
  const {
    budgets,
    bookScopedTransactions,
    categories,
    isPrivacyMode,
  } = useFinance();
  const { bi, isEn, t, tCat, formatShortMonth } = useTranslation();

  const [isExpanded, setIsExpanded] = useState(!embedded);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);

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

  const handleOpenBudgetModal = () => {
    SoundSynthesizer.playClickSound();
    setIsBudgetModalOpen(true);
  };

  // Super-compact 1-line CTA when no budget is configured for selectedMonth
  if (summary.totalBudget <= 0) {
    return (
      <>
        <section
          className={embedded ? undefined : 'cpk-budget-strip'}
          data-testid="collapsible-budget-strip"
          style={
            embedded
              ? {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                  paddingTop: '0.62rem',
                  borderTop: '1.5px dashed var(--border-subtle)',
                }
              : {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  borderStyle: 'dashed',
                }
          }
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
            <Target size={14} color="var(--accent-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span style={{ fontSize: embedded ? '0.76rem' : '0.84rem', color: 'var(--text-secondary)' }}>
              {bi(
                `ยังไม่ได้ตั้งงบเดือนนี้ (${formatShortMonth(selectedMonth)})`,
                `No budget set for ${formatShortMonth(selectedMonth)}`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenBudgetModal}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              padding: '0.18rem 0.54rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1px solid var(--accent-primary-border)',
              fontSize: embedded ? '0.73rem' : '0.8rem',
              fontWeight: 700,
              color: 'var(--accent-primary)',
              whiteSpace: 'nowrap',
            }}
          >
            <SlidersHorizontal size={11} aria-hidden="true" />
            <span>{t('dashboard.setBudget')}</span>
          </button>
        </section>
        <BudgetSettingModal
          isOpen={isBudgetModalOpen}
          onClose={() => setIsBudgetModalOpen(false)}
          targetMonth={selectedMonth}
        />
      </>
    );
  }

  const barColor =
    summary.overallStatus === 'danger'
      ? 'var(--color-expense)'
      : summary.overallStatus === 'warning'
        ? 'var(--color-warning)'
        : 'var(--accent-primary)';

  const ringRadius = embedded ? 11 : 13;
  const ringSize = embedded ? 28 : 34;
  const ringCenter = ringSize / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedPct = Math.min(100, Math.max(0, summary.overallPercentage));
  const ringOffset = ringCircumference * (1 - clampedPct / 100);

  return (
    <section
      className={embedded ? undefined : 'cpk-budget-strip'}
      data-testid="collapsible-budget-strip"
      style={
        embedded
          ? {
              display: 'flex',
              flexDirection: 'column',
              gap: '0.48rem',
              paddingTop: '0.62rem',
              borderTop: '1.5px dashed var(--border-subtle)',
            }
          : undefined
      }
    >
      {/* Compact Header Row */}
      <div className="cpk-budget-strip-head" style={{ gap: '0.45rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', minWidth: 0 }}>
          {/* Mini SVG Donut Progress Ring */}
          <div style={{ position: 'relative', width: `${ringSize}px`, height: `${ringSize}px`, flexShrink: 0 }}>
            <svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`} aria-hidden="true">
              <circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth={embedded ? '3.4' : '4'}
              />
              <circle
                cx={ringCenter}
                cy={ringCenter}
                r={ringRadius}
                fill="none"
                stroke={barColor}
                strokeWidth={embedded ? '3.4' : '4'}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform={`rotate(-90 ${ringCenter} ${ringCenter})`}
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
                fontSize: embedded ? '0.52rem' : '0.58rem',
                fontWeight: 700,
                color: barColor,
              }}
            >
              {summary.overallPercentage}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
            <span style={{ fontSize: embedded ? '0.8rem' : '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {t('dashboard.monthlyBudget')}
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '0.74rem',
                color: 'var(--text-secondary)',
              }}
            >
              <strong style={{ color: barColor }}>
                {maskCurrency(formatThb(summary.totalSpent, isEn), isPrivacyMode)}
              </strong>{' '}
              / {maskCurrency(formatThb(summary.totalBudget, isEn), isPrivacyMode)}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem' }}>
          <button
            type="button"
            onClick={handleOpenBudgetModal}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.22rem',
              fontSize: '0.74rem',
              fontWeight: 600,
              color: 'var(--accent-primary)',
            }}
          >
            <SlidersHorizontal size={11} aria-hidden="true" />
            <span>{bi('ตั้งค่างบ', 'Edit')}</span>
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
              gap: '0.18rem',
              padding: '0.18rem 0.5rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-color)',
              fontSize: '0.7rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            {isExpanded ? (
              <>
                <ChevronUp size={12} aria-hidden="true" />
                <span>{bi('ย่อ', 'Less')}</span>
              </>
            ) : (
              <>
                <ChevronDown size={12} aria-hidden="true" />
                <span>{bi('รายละเอียด', 'Details')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Always-visible slim progress track for quick scanning */}
      <div className="cpk-budget-bar-track" style={{ height: embedded ? '7px' : '9px' }}>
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
            title={bi(
              `เวลาของเดือนผ่านไป ${summary.elapsedMonthPct}%`,
              `Month elapsed: ${summary.elapsedMonthPct}%`
            )}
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

      {/* Expandable Details */}
      {isExpanded && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.45rem',
            fontSize: '0.74rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', flexWrap: 'wrap' }}>
            <span
              className="stat-number"
              style={{
                fontSize: '0.7rem',
                fontWeight: 600,
                padding: '0.12rem 0.48rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              {remainingDays > 0
                ? bi(`เหลืออีก ${remainingDays} วัน`, `${remainingDays}d left`)
                : bi('สิ้นสุดเดือนแล้ว', 'Month ended')}
            </span>
            <span
              className="stat-number"
              style={{
                fontWeight: 600,
                color: summary.totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              {bi('เฉลี่ยคงเหลือ/วัน', 'Daily left')}{' '}
              {maskCurrency(formatThb(dailyRemainingBudget, isEn), isPrivacyMode)}
            </span>
          </div>

          <span className="stat-number" style={{ color: 'var(--text-secondary)' }}>
            {summary.totalRemaining >= 0
              ? `${t('dashboard.budgetRemaining')} `
              : `${t('dashboard.budgetOver')} `}
            <strong
              style={{
                color: summary.totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              {maskCurrency(formatThb(Math.abs(summary.totalRemaining), isEn), isPrivacyMode)}
            </strong>
          </span>

          {/* Top 3 Category Ceilings Preview when expanded */}
          {summary.categories.length > 0 && (
            <div
              style={{
                width: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '0.35rem',
                marginTop: '0.25rem',
              }}
            >
              {[...summary.categories]
                .sort((a, b) => b.percentage - a.percentage)
                .slice(0, 3)
                .map((cat) => {
                  const catColor =
                    cat.status === 'danger'
                      ? 'var(--color-expense)'
                      : cat.status === 'warning'
                        ? 'var(--color-warning)'
                        : 'var(--color-income)';
                  return (
                    <div
                      key={cat.categoryId}
                      style={{
                        padding: '0.28rem 0.48rem',
                        borderRadius: '8px',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.3rem',
                        fontSize: '0.67rem',
                      }}
                    >
                      <span
                        style={{
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {tCat({ id: cat.categoryId, name: cat.categoryName })}
                      </span>
                      <strong className="stat-number" style={{ color: catColor, flexShrink: 0 }}>
                        {cat.percentage}%
                      </strong>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      <BudgetSettingModal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        targetMonth={selectedMonth}
      />
    </section>
  );
};

export default CollapsibleBudgetStrip;
