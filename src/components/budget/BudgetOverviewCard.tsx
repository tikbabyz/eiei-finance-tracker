'use client';

import React, { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import {
  Target,
  Settings,
  AlertTriangle,
  CheckCircle,
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gauge,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { InfoTip } from '../ui/InfoTip';
import { CategoryIcon } from '../ui/CategoryIcon';
import { BudgetSettingModal } from './BudgetSettingModal';
import { BudgetPacingStatus, BudgetStatusLevel } from '../../types/budget';
import {
  getCurrentMonthString,
  isValidMonthString,
  stepMonth,
} from '../../utils/dateUtils';
import { useTranslation } from '../../i18n/useTranslation';

function getPacingMeta(pacingStatus: BudgetPacingStatus, isEn: boolean) {
  switch (pacingStatus) {
    case 'over':
      return {
        label: isEn ? 'Over Budget' : 'เกินงบ',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
    case 'fast':
      return {
        label: isEn ? 'Spending Fast' : 'ใช้เร็วกว่ากำหนด',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
        border: 'var(--color-warning-border)',
      };
    default:
      return {
        label: isEn ? 'On Pace' : 'ตามแผน',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
  }
}

export const BudgetOverviewCard: React.FC = () => {
  const {
    budgets,
    budgetSummary,
    selectedBudgetMonth,
    setSelectedBudgetMonth,
    copyBudgetFromPreviousMonth,
  } = useFinance();
  const { bi, tCat, formatMonth, isEn, locale } = useTranslation();
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const currentMonth = getCurrentMonthString();
  const effectiveMonth =
    selectedBudgetMonth && isValidMonthString(selectedBudgetMonth)
      ? selectedBudgetMonth
      : currentMonth;

  const prevMonth = stepMonth(effectiveMonth, -1);
  const hasPrevMonthBudget = budgets.some((b) => b.month === prevMonth);

  const {
    totalBudget,
    totalSpent,
    totalRemaining,
    overallPercentage,
    overallStatus,
    unbudgetedSpent,
    elapsedMonthPct,
    pacingStatus,
    categories,
  } = budgetSummary;

  const handlePrevMonth = () => {
    setSelectedBudgetMonth(stepMonth(effectiveMonth, -1));
  };

  const handleNextMonth = () => {
    setSelectedBudgetMonth(stepMonth(effectiveMonth, 1));
  };

  const handleJumpCurrentMonth = () => {
    setSelectedBudgetMonth(currentMonth);
  };

  const handleCopyPreviousMonth = async () => {
    setIsCopying(true);
    try {
      await copyBudgetFromPreviousMonth(effectiveMonth);
    } finally {
      setIsCopying(false);
    }
  };

  const getStatusColor = (status: BudgetStatusLevel) => {
    switch (status) {
      case 'danger':
        return 'var(--color-expense)';
      case 'warning':
        return 'var(--color-warning)';
      default:
        return 'var(--color-income)';
    }
  };

  const getStatusBadge = (status: BudgetStatusLevel, pct: number) => {
    switch (status) {
      case 'danger':
        return {
          icon: <AlertOctagon size={13} />,
          text: bi(`เกินงบ (${pct}%)`, `Over (${pct}%)`),
          bg: 'var(--color-expense-bg)',
          color: 'var(--color-expense)',
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={13} />,
          text: bi(`ใกล้แตะงบ (${pct}%)`, `Near Limit (${pct}%)`),
          bg: 'var(--color-warning-bg)',
          color: 'var(--color-warning)',
        };
      default:
        return {
          icon: <CheckCircle size={13} />,
          text: bi(`ปกติ (${pct}%)`, `Healthy (${pct}%)`),
          bg: 'var(--color-income-bg)',
          color: 'var(--color-income)',
        };
    }
  };

  const overallBadge = getStatusBadge(overallStatus, overallPercentage);
  const overallColor = getStatusColor(overallStatus);
  const pacingMeta = getPacingMeta(pacingStatus, isEn);

  return (
    <>
      <Card style={{ marginBottom: '1.5rem' }}>
        {/* Header Bar: Title, Local ICT Month Navigator & Action Buttons */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1.15rem',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Target size={21} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <h2
                style={{
                  fontSize: '1.06rem',
                  fontWeight: 700,
                  margin: 0,
                  color: 'var(--text-primary)',
                }}
              >
                {bi('งบประมาณรายจ่าย', 'Monthly Budget')}
              </h2>
              <InfoTip
                text={bi(
                  `ติดตามสัดส่วนการใช้จ่ายเทียบเวลาที่ผ่านไปของเดือน ${formatMonth(effectiveMonth)}`,
                  `Track spending pace against elapsed days for ${formatMonth(effectiveMonth)}`
                )}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Local ICT Month Navigator */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                borderRadius: 'var(--radius-pill)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface-2)',
                padding: '0.2rem 0.35rem',
              }}
            >
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label={bi('เดือนก่อนหน้า', 'Previous month')}
                title={bi('เดือนก่อนหน้า', 'Previous month')}
                className="icon-btn-ghost"
              >
                <ChevronLeft size={16} />
              </button>

              <span
                style={{
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  padding: '0 0.5rem',
                  minWidth: '124px',
                  textAlign: 'center',
                }}
              >
                {formatMonth(effectiveMonth)}
              </span>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label={bi('เดือนถัดไป', 'Next month')}
                title={bi('เดือนถัดไป', 'Next month')}
                className="icon-btn-ghost"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {effectiveMonth !== currentMonth && (
              <Button variant="ghost" size="sm" onClick={handleJumpCurrentMonth}>
                {bi('เดือนนี้', 'This Month')}
              </Button>
            )}

            {hasPrevMonthBudget && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy size={14} />}
                onClick={handleCopyPreviousMonth}
                isLoading={isCopying}
                title={bi(
                  `คัดลอกงบประมาณจาก ${formatMonth(prevMonth)}`,
                  `Copy budget from ${formatMonth(prevMonth)}`
                )}
              >
                {bi('คัดลอกงบจากเดือนก่อน', 'Copy Last Month')}
              </Button>
            )}

            <Button
              variant="primary"
              size="sm"
              icon={<Settings size={15} />}
              onClick={() => setIsModalOpen(true)}
            >
              {bi('ตั้งค่างบประมาณ', 'Set Budget')}
            </Button>
          </div>
        </div>

        {/* Content Body */}
        {totalBudget > 0 ? (
          <div style={{ paddingTop: '1.25rem' }}>
            {/* Top Metrics Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: '0.875rem',
                marginBottom: '1.25rem',
              }}
            >
              {/* Total Budget Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {bi('งบประมาณรวมที่ตั้งไว้', 'Total Monthly Budget')}
                </span>
                <div
                  className="stat-number"
                  style={{
                    fontSize: '1.45rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginTop: '0.25rem',
                  }}
                >
                  ฿{totalBudget.toLocaleString(numLocale)}
                </div>
              </div>

              {/* Total Spent Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {bi('ใช้จ่ายไปแล้ว', 'Spent So Far')}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: overallBadge.bg,
                      color: overallBadge.color,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                    }}
                  >
                    {overallBadge.icon}
                    {overallBadge.text}
                  </span>
                </div>
                <div
                  className="stat-number"
                  style={{
                    fontSize: '1.45rem',
                    fontWeight: 700,
                    color: overallColor,
                    marginTop: '0.25rem',
                  }}
                >
                  ฿{totalSpent.toLocaleString(numLocale)}
                </div>
              </div>

              {/* Remaining Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {totalRemaining >= 0
                    ? bi('งบประมาณคงเหลือ', 'Budget Remaining')
                    : bi('ยอดที่ใช้เกินงบ', 'Over Budget By')}
                </span>
                <div
                  className="stat-number"
                  style={{
                    fontSize: '1.45rem',
                    fontWeight: 700,
                    color: totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                    marginTop: '0.25rem',
                  }}
                >
                  {totalRemaining < 0 ? '-' : ''}฿{Math.abs(totalRemaining).toLocaleString(numLocale)}
                </div>
              </div>
            </div>

            {/* Overall Progress Gauge + Elapsed-Month Pacing Indicator */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  marginBottom: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {bi('ความคืบหน้างบประมาณรวม', 'Overall Budget Progress')}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.18rem 0.58rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: pacingMeta.bg,
                      border: `1px solid ${pacingMeta.border}`,
                      color: pacingMeta.color,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                    }}
                  >
                    <Gauge size={12} />
                    {bi('จังหวะการใช้เงิน:', 'Pace:')} {pacingMeta.label}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {bi('ผ่านไปแล้ว', 'Month elapsed')}{' '}
                    <strong className="stat-number">{elapsedMonthPct}%</strong>{' '}
                    {bi('ของเดือน', '')}
                  </span>
                  <span className="stat-number" style={{ fontSize: '0.9375rem', fontWeight: 700, color: overallColor }}>
                    {bi(`ใช้ไป ${overallPercentage}%`, `${overallPercentage}% used`)}
                  </span>
                </div>
              </div>

              <div
                style={{
                  width: '100%',
                  height: '12px',
                  backgroundColor: 'var(--bg-surface-2)',
                  borderRadius: 'var(--radius-pill)',
                  position: 'relative',
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, overallPercentage)}%`,
                    height: '100%',
                    backgroundColor: overallColor,
                    borderRadius: 'var(--radius-pill)',
                    transition: 'width 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
                {elapsedMonthPct > 0 && elapsedMonthPct < 100 && (
                  <div
                    title={bi(
                      `เวลาของเดือนผ่านไปแล้ว ${elapsedMonthPct}%`,
                      `${elapsedMonthPct}% of the month has elapsed`
                    )}
                    style={{
                      position: 'absolute',
                      left: `${elapsedMonthPct}%`,
                      top: 0,
                      bottom: 0,
                      width: '2px',
                      backgroundColor: 'var(--text-primary)',
                      opacity: 0.65,
                    }}
                  />
                )}
              </div>
            </div>

            {/* Unbudgeted Spending Warning Row */}
            {unbudgetedSpent > 0 && (
              <div
                role="status"
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-warning-bg)',
                  border: '1px solid var(--color-warning-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  marginBottom: '1.35rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <AlertTriangle size={17} color="var(--color-warning)" style={{ flexShrink: 0 }} />
                  <div>
                    <div
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {bi('รายจ่ายนอกหมวดที่ตั้งเพดานงบ', 'Spending Outside Category Caps')}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {bi(
                        'มียอดใช้จ่ายจากหมวดหมู่ที่ยังไม่ได้กำหนดวงเงินย่อย (รวมอยู่ในยอดใช้จ่ายรวมแล้ว)',
                        'Expenses in categories without individual limits (already counted in total spending)'
                      )}
                    </div>
                  </div>
                </div>
                <strong
                  className="stat-number"
                  style={{ fontSize: '0.95rem', color: 'var(--color-warning)' }}
                >
                  ฿{unbudgetedSpent.toLocaleString(numLocale)}
                </strong>
              </div>
            )}

            {/* Category Limits Breakdown */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.4rem',
                  marginBottom: '0.875rem',
                }}
              >
                <h3 style={{ fontSize: '0.975rem', fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
                  {bi(
                    `เพดานงบรายหมวดหมู่ (${categories.length} หมวด)`,
                    `Category Budget Limits (${categories.length})`
                  )}
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {bi('แจ้งเตือนเมื่อใช้แตะ 75% และ 100%', 'Alerts at 75% and 100%')}
                </span>
              </div>

              {categories.length === 0 ? (
                <div
                  style={{
                    padding: '1.15rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px dashed var(--border-color)',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.85rem',
                  }}
                >
                  {bi(
                    'ยังไม่ได้กำหนดเพดานงบแยกรายหมวดหมู่ — กดปุ่ม "ตั้งค่างบประมาณ" เพื่อคุมวงเงินเฉพาะหมวด',
                    'No per-category limits configured yet — click "Set Budget" to cap specific categories'
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {categories.map((cat) => {
                    const catBadge = getStatusBadge(cat.status, cat.percentage);
                    const catColor = getStatusColor(cat.status);
                    const catLabel = tCat({ id: cat.categoryId, name: cat.categoryName });

                    return (
                      <div
                        key={cat.categoryId}
                        style={{
                          padding: '0.875rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-surface-2)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                            marginBottom: '0.5rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                            <div
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: `color-mix(in srgb, ${cat.color} 15%, transparent)`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <CategoryIcon
                                icon={cat.icon}
                                name={catLabel}
                                color={cat.color}
                                size={18}
                              />
                            </div>
                            <div>
                              <span
                                style={{
                                  fontSize: '0.9rem',
                                  fontWeight: 600,
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {catLabel}
                              </span>
                              <div
                                className="stat-number"
                                style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
                              >
                                {bi('ใช้ไป', 'Spent')} ฿{cat.spent.toLocaleString(numLocale)} /{' '}
                                {bi('เพดาน', 'Cap')} ฿{cat.limit.toLocaleString(numLocale)}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {cat.remaining >= 0
                                  ? bi('คงเหลือ: ', 'Left: ')
                                  : bi('เกินงบ: ', 'Over: ')}
                              </span>
                              <strong
                                className="stat-number"
                                style={{
                                  fontSize: '0.875rem',
                                  color:
                                    cat.remaining >= 0
                                      ? 'var(--color-income)'
                                      : 'var(--color-expense)',
                                }}
                              >
                                ฿{Math.abs(cat.remaining).toLocaleString(numLocale)}
                              </strong>
                            </div>

                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.2rem 0.5rem',
                                borderRadius: 'var(--radius-pill)',
                                backgroundColor: catBadge.bg,
                                color: catBadge.color,
                                fontSize: '0.72rem',
                                fontWeight: 600,
                              }}
                            >
                              {catBadge.icon}
                              {cat.percentage}%
                            </span>
                          </div>
                        </div>

                        {/* Category Progress Bar */}
                        <div
                          style={{
                            width: '100%',
                            height: '7px',
                            backgroundColor: 'var(--bg-card)',
                            borderRadius: 'var(--radius-pill)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.min(100, cat.percentage)}%`,
                              height: '100%',
                              backgroundColor: catColor,
                              borderRadius: 'var(--radius-pill)',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Empty / Zero Budget State */
          <div
            style={{
              padding: '2.25rem 1rem',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.9rem',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Target size={28} />
            </div>
            <div>
              <h3
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  margin: '0 0 0.25rem 0',
                }}
              >
                {bi(
                  `ยังไม่ได้กำหนดงบประมาณประจำเดือน ${formatMonth(effectiveMonth)}`,
                  `No budget set for ${formatMonth(effectiveMonth)}`
                )}
              </h3>
              <p
                style={{
                  fontSize: '0.85rem',
                  color: 'var(--text-muted)',
                  margin: 0,
                  maxWidth: '430px',
                }}
              >
                {totalSpent > 0
                  ? bi(
                      `เดือนนี้มีรายจ่ายที่บันทึกแล้ว ฿${totalSpent.toLocaleString('th-TH')} — ตั้งงบประมาณเพื่อให้ระบบช่วยติดตามจังหวะการใช้เงิน`,
                      `You have already logged ฿${totalSpent.toLocaleString('en-US')} in expenses this month — set a budget to monitor your pace.`
                    )
                  : bi(
                      'การกำหนดงบประมาณช่วยให้คุณวางแผน ควบคุมรายจ่าย และติดตามจังหวะการใช้เงินในแต่ละเดือน',
                      'Setting a monthly budget helps you plan, control expenses, and pace spending throughout the month.'
                    )}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              {hasPrevMonthBudget && (
                <Button
                  variant="secondary"
                  size="md"
                  icon={<Copy size={16} />}
                  onClick={handleCopyPreviousMonth}
                  isLoading={isCopying}
                >
                  {bi(
                    `คัดลอกงบจากเดือนก่อน (${formatMonth(prevMonth)})`,
                    `Copy Previous Month (${formatMonth(prevMonth)})`
                  )}
                </Button>
              )}
              <Button
                variant="primary"
                size="md"
                icon={<Settings size={16} />}
                onClick={() => setIsModalOpen(true)}
              >
                {bi('กำหนดงบประมาณเดือนนี้', 'Set Monthly Budget')}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Budget Setting Modal */}
      <BudgetSettingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        targetMonth={effectiveMonth}
      />
    </>
  );
};

export default BudgetOverviewCard;
