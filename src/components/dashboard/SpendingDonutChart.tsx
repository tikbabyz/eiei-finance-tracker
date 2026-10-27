'use client';

import React, { useState } from 'react';
import { PieChart, AlertCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CategoryBreakdownItem } from '../../types/analytics';
import { CategoryIcon } from '../ui/CategoryIcon';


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
  const sweep = Math.min(endAngle - startAngle, 359.99);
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

export const SpendingDonutChart: React.FC = () => {
  const { categoryBreakdown, summary } = useFinance();
  const [hoveredCategory, setHoveredCategory] = useState<CategoryBreakdownItem | null>(null);

  // Filter only expenses for spending breakdown
  const expenseBreakdown = categoryBreakdown.filter((item) => item.categoryType === 'expense');

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const size = 260;
  const center = size / 2;
  const outerRadius = 100;
  const innerRadius = 65;

  // Calculate cumulative angles for segments
  let currentAngle = 0;
  const segments = expenseBreakdown.map((item) => {
    const sweep = (item.percentage / 100) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      item,
      startAngle,
      endAngle,
      path: describeDonutSegment(center, center, outerRadius, innerRadius, startAngle, endAngle),
    };
  });

  return (
    <div
      className="glass-card"
      style={{
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <PieChart size={18} color="var(--color-primary)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>สัดส่วนค่าใช้จ่ายตามหมวดหมู่</h3>
        </div>
        <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
          {expenseBreakdown.length} หมวดหมู่
        </span>
      </div>

      {expenseBreakdown.length === 0 ? (
        <div
          style={{
            minHeight: '260px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            color: 'var(--text-muted)',
            textAlign: 'center',
          }}
        >
          <AlertCircle size={32} strokeWidth={1.5} />
          <p style={{ fontSize: '0.875rem' }}>ยังไม่มีรายการรายจ่ายในช่วงเวลาที่เลือก</p>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '1.5rem',
          }}
        >
          {/* SVG Donut */}
          <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              {segments.map((seg, i) => (
                <path
                  key={seg.item.categoryId || i}
                  d={seg.path}
                  fill={seg.item.color || '#94a3b8'}
                  style={{
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease, opacity 0.15s ease',
                    transformOrigin: `${center}px ${center}px`,
                    transform:
                      hoveredCategory?.categoryId === seg.item.categoryId ? 'scale(1.04)' : 'scale(1)',
                    opacity:
                      !hoveredCategory || hoveredCategory.categoryId === seg.item.categoryId
                        ? 1
                        : 0.65,
                  }}
                  onMouseEnter={() => setHoveredCategory(seg.item)}
                  onMouseLeave={() => setHoveredCategory(null)}
                />
              ))}
            </svg>

            {/* Donut Center Display */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                pointerEvents: 'none',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {hoveredCategory ? hoveredCategory.categoryName : 'จ่ายรวม'}
              </div>
              <div
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: hoveredCategory?.color || 'var(--color-expense)',
                }}
              >
                {hoveredCategory
                  ? `${hoveredCategory.percentage}%`
                  : formatCurrency(summary.totalExpense)}
              </div>
            </div>
          </div>

          {/* Category Breakdown Legend */}
          <div
            style={{
              flex: 1,
              minWidth: '220px',
              maxHeight: '260px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              paddingRight: '0.25rem',
            }}
          >
            {expenseBreakdown.map((item) => {
              const isHovered = hoveredCategory?.categoryId === item.categoryId;
              return (
                <div
                  key={item.categoryId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.4rem 0.625rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: isHovered ? 'var(--color-primary-bg)' : 'transparent',
                    border: isHovered
                      ? '1px solid var(--border-focus)'
                      : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={() => setHoveredCategory(item)}
                  onMouseLeave={() => setHoveredCategory(null)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <CategoryIcon icon={item.icon} size={15} color={item.color} />
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
                      {item.categoryName}
                    </span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 600 }}>
                      {formatCurrency(item.totalAmount)}
                    </div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                      {item.percentage}% ({item.transactionCount} รายการ)
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SpendingDonutChart;
