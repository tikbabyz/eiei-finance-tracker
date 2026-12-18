'use client';

import React, { useMemo, useState } from 'react';
import { PieChart, PlusCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CategoryBreakdownItem } from '../../types/analytics';
import { TransactionType } from '../../types/transaction';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

interface DonutSegment {
  item: CategoryBreakdownItem;
  startAngle: number;
  endAngle: number;
  path: string;
}

function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeDonutSegment(
  x: number,
  y: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number
) {
  const sweep = Math.min(Math.max(endAngle - startAngle, 0.01), 359.99);
  const safeEndAngle = startAngle + sweep;

  const startOuter = polarToCartesian(x, y, outerRadius, startAngle);
  const endOuter = polarToCartesian(x, y, outerRadius, safeEndAngle);
  const startInner = polarToCartesian(x, y, innerRadius, safeEndAngle);
  const endInner = polarToCartesian(x, y, innerRadius, startAngle);

  const largeArcFlag = sweep <= 180 ? '0' : '1';

  return [
    'M',
    startOuter.x,
    startOuter.y,
    'A',
    outerRadius,
    outerRadius,
    0,
    largeArcFlag,
    1,
    endOuter.x,
    endOuter.y,
    'L',
    startInner.x,
    startInner.y,
    'A',
    innerRadius,
    innerRadius,
    0,
    largeArcFlag,
    0,
    endInner.x,
    endInner.y,
    'Z',
  ].join(' ');
}

function formatThb(val: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(val);
}

export const SpendingDonutChart: React.FC = () => {
  const { expenseBreakdown, incomeBreakdown, summary, openQuickAdd } = useFinance();
  const [mode, setMode] = useState<TransactionType>('expense');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeBreakdown = mode === 'expense' ? expenseBreakdown : incomeBreakdown;
  const activeTotal = mode === 'expense' ? summary.totalExpense : summary.totalIncome;

  const activeCategoryId = hoveredId ?? selectedId;
  const highlightedItem = useMemo(
    () => activeBreakdown.find((item) => item.categoryId === activeCategoryId) ?? null,
    [activeBreakdown, activeCategoryId]
  );

  const size = 236;
  const center = size / 2;
  const outerRadius = 96;
  const innerRadius = 66;

  // Pure functional angle accumulation (no mutable outer counter inside render)
  const segments = useMemo<DonutSegment[]>(() => {
    return activeBreakdown.reduce<DonutSegment[]>((acc, item) => {
      const startAngle = acc.length > 0 ? acc[acc.length - 1].endAngle : 0;
      const sweep = (item.percentage / 100) * 360;
      const endAngle = startAngle + sweep;
      acc.push({
        item,
        startAngle,
        endAngle,
        path: describeDonutSegment(center, center, outerRadius, innerRadius, startAngle, endAngle),
      });
      return acc;
    }, []);
  }, [activeBreakdown, center, outerRadius, innerRadius]);

  const handleModeSwitch = (nextMode: TransactionType) => {
    if (mode !== nextMode) {
      SoundSynthesizer.playClickSound();
      setMode(nextMode);
      setSelectedId(null);
      setHoveredId(null);
    }
  };

  const handleToggleSlice = (catId: string) => {
    SoundSynthesizer.playClickSound();
    setSelectedId((prev) => (prev === catId ? null : catId));
  };

  const ariaBreakdown = activeBreakdown
    .slice(0, 5)
    .map((item) => `${item.categoryName} ${item.percentage}%`)
    .join(', ');

  return (
    <div
      className="fintech-card"
      data-testid="spending-donut-chart"
      style={{
        padding: '1.35rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem',
      }}
    >
      {/* Header with Expense / Income Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <PieChart size={18} color="var(--color-primary)" aria-hidden="true" />
          <h3 style={{ fontSize: '1.025rem', fontWeight: 600 }}>
            สัดส่วน{mode === 'expense' ? 'รายจ่าย' : 'รายรับ'}ตามหมวดหมู่
          </h3>
        </div>

        <div className="sub-tabs" role="group" aria-label="สลับดูรายจ่ายหรือรายรับ">
          <button
            type="button"
            aria-pressed={mode === 'expense'}
            onClick={() => handleModeSwitch('expense')}
            className={`sub-tab-btn ${mode === 'expense' ? 'active' : ''}`}
            style={{
              padding: '0.3rem 0.7rem',
              fontSize: '0.78rem',
              color: mode === 'expense' ? 'var(--color-expense)' : undefined,
            }}
          >
            รายจ่าย ({expenseBreakdown.length})
          </button>
          <button
            type="button"
            aria-pressed={mode === 'income'}
            onClick={() => handleModeSwitch('income')}
            className={`sub-tab-btn ${mode === 'income' ? 'active' : ''}`}
            style={{
              padding: '0.3rem 0.7rem',
              fontSize: '0.78rem',
              color: mode === 'income' ? 'var(--color-income)' : undefined,
            }}
          >
            รายรับ ({incomeBreakdown.length})
          </button>
        </div>
      </div>

      {activeBreakdown.length === 0 ? (
        <div
          style={{
            minHeight: '230px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            color: 'var(--text-muted)',
            textAlign: 'center',
            padding: '1rem',
          }}
        >
          <PieChart size={34} strokeWidth={1.5} aria-hidden="true" />
          <p style={{ fontSize: '0.875rem' }}>
            ยังไม่มีรายการ{mode === 'expense' ? 'รายจ่าย' : 'รายรับ'}ในช่วงเวลาที่เลือก
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={<PlusCircle size={15} aria-hidden="true" />}
            onClick={() => openQuickAdd({ type: mode })}
          >
            + บันทึกรายการแรก
          </Button>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '1.25rem',
          }}
        >
          {/* SVG Donut */}
          <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              role="img"
              aria-label={`แผนภูมิวงกลมสัดส่วน${mode === 'expense' ? 'รายจ่าย' : 'รายรับ'}: ${ariaBreakdown}`}
            >
              {segments.map((seg) => {
                const isActive = highlightedItem?.categoryId === seg.item.categoryId;
                return (
                  <path
                    key={seg.item.categoryId}
                    d={seg.path}
                    fill={seg.item.color || 'var(--text-muted)'}
                    role="button"
                    tabIndex={0}
                    aria-label={`${seg.item.categoryName} ${formatThb(seg.item.totalAmount)} (${seg.item.percentage}%)`}
                    aria-pressed={selectedId === seg.item.categoryId}
                    style={{
                      cursor: 'pointer',
                      outline: 'none',
                      transition: 'transform 0.16s ease, opacity 0.16s ease',
                      transformOrigin: `${center}px ${center}px`,
                      transform: isActive ? 'scale(1.04)' : 'scale(1)',
                      opacity: !highlightedItem || isActive ? 1 : 0.52,
                    }}
                    onMouseEnter={() => setHoveredId(seg.item.categoryId)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleToggleSlice(seg.item.categoryId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleSlice(seg.item.categoryId);
                      }
                    }}
                  />
                );
              })}
            </svg>

            {/* Donut Center Display (strict maxWidth so text never collides with inner ring) */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                pointerEvents: 'none',
                width: '112px',
                maxWidth: '112px',
                padding: '0 0.25rem',
              }}
            >
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {highlightedItem
                  ? highlightedItem.categoryName
                  : mode === 'expense'
                    ? 'รายจ่ายรวม'
                    : 'รายรับรวม'}
              </div>
              <div
                className="stat-number"
                style={{
                  fontSize: highlightedItem ? '1.1rem' : '0.92rem',
                  fontWeight: 700,
                  color:
                    highlightedItem?.color ||
                    (mode === 'expense' ? 'var(--color-expense)' : 'var(--color-income)'),
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginTop: '0.1rem',
                }}
              >
                {highlightedItem ? `${highlightedItem.percentage}%` : formatThb(activeTotal)}
              </div>
              {highlightedItem && (
                <div
                  className="stat-number"
                  style={{
                    fontSize: '0.7rem',
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatThb(highlightedItem.totalAmount)}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Legend List */}
          <div
            style={{
              flex: 1,
              minWidth: '205px',
              maxHeight: '236px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
              paddingRight: '0.2rem',
            }}
          >
            {activeBreakdown.map((item) => {
              const isHighlighted = highlightedItem?.categoryId === item.categoryId;
              const isPinned = selectedId === item.categoryId;
              return (
                <button
                  key={item.categoryId}
                  type="button"
                  aria-pressed={isPinned}
                  onClick={() => handleToggleSlice(item.categoryId)}
                  onMouseEnter={() => setHoveredId(item.categoryId)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '10px',
                    backgroundColor: isHighlighted ? 'var(--color-primary-bg)' : 'transparent',
                    border: isPinned
                      ? '1px solid var(--color-primary)'
                      : isHighlighted
                        ? '1px solid var(--color-primary-border)'
                        : '1px solid transparent',
                    textAlign: 'left',
                    transition: 'background-color 0.15s ease, border-color 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '50%',
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <CategoryIcon icon={item.icon} size={15} color={item.color} />
                    <span
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: isHighlighted ? 600 : 500,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.categoryName}
                    </span>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="stat-number" style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                      {formatThb(item.totalAmount)}
                    </div>
                    <div className="stat-number" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {item.percentage}% ({item.transactionCount})
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SpendingDonutChart;
