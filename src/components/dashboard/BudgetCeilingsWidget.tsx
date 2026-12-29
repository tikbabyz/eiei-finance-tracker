'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, SlidersHorizontal, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { BudgetRepository } from '../../services/storage/BudgetRepository';
import { BudgetSettingModal } from '../budget/BudgetSettingModal';
import { CategoryIcon } from '../ui/CategoryIcon';
import { maskCurrency } from '../../utils/calculatorUtils';
import { getTodayDateString } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface BudgetCeilingsWidgetProps {
  selectedMonth: string;
  embedded?: boolean;
}

function formatThb(val: number, isEn: boolean): string {
  return `฿${Math.round(val).toLocaleString(isEn ? 'en-US' : 'th-TH')}`;
}

export const BudgetCeilingsWidget: React.FC<BudgetCeilingsWidgetProps> = ({
  selectedMonth,
  embedded = false,
}) => {
  const { budgets, bookScopedTransactions, categories, isPrivacyMode } = useFinance();
  const { bi, isEn, tCat, formatMonth } = useTranslation();

  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);

  const todayStr = getTodayDateString();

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

  // Sort by highest % used first so ceilings closest to limit appear at the top
  const sortedCategories = useMemo(
    () => [...summary.categories].sort((a, b) => b.percentage - a.percentage || b.limit - a.limit),
    [summary.categories]
  );

  const overallColor =
    summary.overallStatus === 'danger'
      ? 'var(--color-expense)'
      : summary.overallStatus === 'warning'
        ? 'var(--color-warning)'
        : 'var(--color-income)';

  const handleOpenBudgetModal = () => {
    SoundSynthesizer.playClickSound();
    setIsBudgetModalOpen(true);
  };

  return (
    <div
      data-testid="dashboard-budget-ceilings"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.6rem',
        flex: 1,
        minHeight: 0,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.52rem', flex: 1, minHeight: 0 }}>
        {/* Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
            <Target size={15} color="var(--accent-primary)" aria-hidden="true" />
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {bi('เพดานงบรายหมวด', 'Category Budget Ceilings')}
              </span>
              <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)', marginLeft: '0.35rem' }}>
                ({formatMonth(selectedMonth)})
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="dashboard-edit-budget-btn"
            onClick={handleOpenBudgetModal}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.24rem',
              padding: '0.22rem 0.58rem',
              borderRadius: 'var(--radius-pill)',
              fontSize: '0.72rem',
              fontWeight: 700,
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1.5px solid var(--accent-primary-border)',
              color: 'var(--accent-primary)',
              whiteSpace: 'nowrap',
            }}
          >
            <SlidersHorizontal size={11} aria-hidden="true" />
            <span>{bi('ตั้งค่างบ', 'Set Budget')}</span>
          </button>
        </div>

        {/* Compact Overall Ceiling Summary Bar */}
        {summary.totalBudget > 0 && (
          <div
            style={{
              padding: '0.5rem 0.68rem',
              borderRadius: '10px',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.34rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.4rem',
                fontSize: '0.73rem',
                flexWrap: 'wrap',
              }}
            >
              <span className="stat-number" style={{ color: 'var(--text-secondary)' }}>
                {bi('ใช้ไป', 'Spent')}{' '}
                <strong style={{ color: overallColor }}>
                  {maskCurrency(formatThb(summary.totalSpent, isEn), isPrivacyMode)}
                </strong>{' '}
                / {maskCurrency(formatThb(summary.totalBudget, isEn), isPrivacyMode)}
              </span>
              <span
                className="stat-number"
                style={{
                  fontWeight: 700,
                  color: summary.totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                }}
              >
                {summary.totalRemaining >= 0
                  ? bi(
                      `เหลือ ${maskCurrency(formatThb(summary.totalRemaining, isEn), isPrivacyMode)}`,
                      `Left ${maskCurrency(formatThb(summary.totalRemaining, isEn), isPrivacyMode)}`
                    )
                  : bi(
                      `เกิน ${maskCurrency(formatThb(Math.abs(summary.totalRemaining), isEn), isPrivacyMode)}`,
                      `Over ${maskCurrency(formatThb(Math.abs(summary.totalRemaining), isEn), isPrivacyMode)}`
                    )}{' '}
                ({summary.overallPercentage}%)
              </span>
            </div>

            <div className="cpk-budget-bar-track" style={{ height: '6px' }}>
              <div
                className="cpk-budget-bar-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, summary.overallPercentage))}%`,
                  backgroundColor: overallColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Category Ceiling Rows */}
        {sortedCategories.length === 0 ? (
          <div
            style={{
              padding: '1.1rem 0.85rem',
              borderRadius: '11px',
              border: '1.5px dashed var(--border-color)',
              backgroundColor: 'var(--surface-2)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.45rem',
              color: 'var(--text-muted)',
              fontSize: '0.78rem',
            }}
          >
            <Target size={20} color="var(--accent-primary)" aria-hidden="true" />
            <span>
              {bi(
                'ยังไม่ได้ตั้งเพดานงบรายหมวด — กด "ตั้งค่างบ" เพื่อกำหนดเพดานแต่ละหมวดแล้วติดตามได้จากหน้านี้ทันที',
                'No category ceilings set yet — click "Set Budget" to track spending limits per category here'
              )}
            </span>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
              maxHeight: embedded ? '194px' : '320px',
              overflowY: 'auto',
              paddingRight: '0.14rem',
            }}
          >
            {sortedCategories.map((cat) => {
              const catLabel = tCat({ id: cat.categoryId, name: cat.categoryName });
              const statusColor =
                cat.status === 'danger'
                  ? 'var(--color-expense)'
                  : cat.status === 'warning'
                    ? 'var(--color-warning)'
                    : 'var(--color-income)';
              const statusBg =
                cat.status === 'danger'
                  ? 'var(--color-expense-bg)'
                  : cat.status === 'warning'
                    ? 'var(--color-warning-bg)'
                    : 'var(--color-income-bg)';
              const fillPct = Math.min(100, Math.max(0, cat.percentage));

              return (
                <div
                  key={cat.categoryId}
                  data-testid={`budget-ceiling-row-${cat.categoryId}`}
                  style={{
                    padding: '0.48rem 0.64rem',
                    borderRadius: '10px',
                    backgroundColor: 'var(--surface-2)',
                    border:
                      cat.status === 'danger'
                        ? '1px solid var(--color-expense-border)'
                        : '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.32rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.42rem',
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '7px',
                          backgroundColor: `${cat.color}20`,
                          color: cat.color,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <CategoryIcon icon={cat.icon} size={13} color={cat.color} />
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {catLabel}
                        </div>
                        <div
                          className="stat-number"
                          style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}
                        >
                          {bi('ใช้ไป', 'Spent')}{' '}
                          {maskCurrency(formatThb(cat.spent, isEn), isPrivacyMode)} /{' '}
                          {bi('เพดาน', 'Cap')}{' '}
                          {maskCurrency(formatThb(cat.limit, isEn), isPrivacyMode)}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        className="stat-number"
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: cat.remaining >= 0 ? 'var(--text-primary)' : 'var(--color-expense)',
                        }}
                      >
                        {cat.remaining >= 0
                          ? bi(
                              `เหลือ ${maskCurrency(formatThb(cat.remaining, isEn), isPrivacyMode)}`,
                              `Left ${maskCurrency(formatThb(cat.remaining, isEn), isPrivacyMode)}`
                            )
                          : bi(
                              `เกิน ${maskCurrency(formatThb(Math.abs(cat.remaining), isEn), isPrivacyMode)}`,
                              `Over ${maskCurrency(formatThb(Math.abs(cat.remaining), isEn), isPrivacyMode)}`
                            )}
                      </span>
                      <span
                        className="stat-number"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.16rem',
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.4rem',
                          borderRadius: 'var(--radius-pill)',
                          backgroundColor: statusBg,
                          color: statusColor,
                        }}
                      >
                        {cat.status === 'danger' || cat.status === 'warning' ? (
                          <AlertTriangle size={10} aria-hidden="true" />
                        ) : (
                          <CheckCircle2 size={10} aria-hidden="true" />
                        )}
                        {cat.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Slim Progress Bar */}
                  <div
                    style={{
                      width: '100%',
                      height: '5px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--bg-card)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${fillPct}%`,
                        height: '100%',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: statusColor,
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Direct In-Place Budget Setting Modal */}
      <BudgetSettingModal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        targetMonth={selectedMonth}
      />
    </div>
  );
};

export default BudgetCeilingsWidget;
