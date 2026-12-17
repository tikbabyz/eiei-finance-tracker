'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, PlusCircle, AlertTriangle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

function formatCompactThb(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}฿${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}฿${k >= 100 ? Math.round(k) : k.toFixed(k % 1 === 0 ? 0 : 1)}k`;
  }
  return `${sign}฿${Math.round(abs)}`;
}

function formatFullThb(value: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 10000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  let niceNormalized = 10;
  if (normalized <= 1.2) niceNormalized = 1.2;
  else if (normalized <= 1.5) niceNormalized = 1.5;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 3) niceNormalized = 3;
  else if (normalized <= 4) niceNormalized = 4;
  else if (normalized <= 5) niceNormalized = 5;
  else if (normalized <= 6) niceNormalized = 6;
  else if (normalized <= 8) niceNormalized = 8;
  return niceNormalized * magnitude;
}

export const SixMonthCashflowChart: React.FC = () => {
  const { transactions, openQuickAdd } = useFinance();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const series = useMemo(
    () => AnalyticsEngine.calculateMonthlyCashflowSeries(transactions, 6),
    [transactions]
  );

  const hasAnyData = useMemo(
    () => series.some((pt) => pt.income > 0 || pt.expense > 0),
    [series]
  );

  // Default focused point: hovered/tapped month or latest month with data (or last month)
  const defaultFocusIdx = useMemo(() => {
    for (let i = series.length - 1; i >= 0; i--) {
      if (series[i].income > 0 || series[i].expense > 0) {
        return i;
      }
    }
    return Math.max(0, series.length - 1);
  }, [series]);

  const selectedIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < series.length
      ? activeIndex
      : defaultFocusIdx;
  const focusedPoint = series[selectedIndex] ?? null;

  // Chart layout metrics
  const viewWidth = 580;
  const viewHeight = 236;
  const padTop = 18;
  const padRight = 18;
  const padBottom = 34;
  const padLeft = 58;
  const plotWidth = viewWidth - padLeft - padRight;
  const plotHeight = viewHeight - padTop - padBottom;

  const rawMax = useMemo(() => {
    let m = 0;
    for (const pt of series) {
      m = Math.max(m, pt.income, pt.expense);
    }
    return m;
  }, [series]);

  const yMax = computeNiceMax(rawMax);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(yMax * ratio));

  const groupWidth = series.length > 0 ? plotWidth / series.length : plotWidth;
  const barWidth = Math.min(24, Math.max(12, groupWidth * 0.27));
  const barGap = 5;

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(yMax, val));
    return padTop + plotHeight - (clamped / yMax) * plotHeight;
  };

  // Net trend polyline coordinates (clamped cleanly within [0, yMax] so line stays in plot)
  const netPoints = series.map((pt, idx) => {
    const cx = padLeft + groupWidth * idx + groupWidth / 2;
    const cy = getY(Math.max(0, pt.net));
    return { cx, cy, isDeficit: pt.net < 0, pt };
  });

  const netPolyline = netPoints.map((p) => `${p.cx},${p.cy}`).join(' ');

  const ariaSummary = series
    .map((pt) => `${pt.label} รับ ${pt.income} จ่าย ${pt.expense} สุทธิ ${pt.net}`)
    .join(', ');

  return (
    <div
      className="fintech-card"
      data-testid="six-month-cashflow-chart"
      style={{
        padding: '1.35rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      {/* Header & Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BarChart3 size={18} color="var(--color-primary)" aria-hidden="true" />
            <h3 style={{ fontSize: '1.025rem', fontWeight: 600 }}>กระแสเงินสดย้อนหลัง 6 เดือน</h3>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
            แตะหรือชี้ที่เดือนเพื่อดูยอดรายรับ รายจ่าย และอัตราการออมจริง
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.8rem',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '3px',
                backgroundColor: 'var(--color-income)',
              }}
            />
            รายรับ
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '3px',
                backgroundColor: 'var(--color-expense)',
              }}
            />
            รายจ่าย
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: '12px',
                height: '2.5px',
                borderRadius: '2px',
                backgroundColor: 'var(--color-primary)',
              }}
            />
            สุทธิ
          </span>
        </div>
      </div>

      {!hasAnyData ? (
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
          <BarChart3 size={34} strokeWidth={1.5} aria-hidden="true" />
          <p style={{ fontSize: '0.875rem' }}>ยังไม่มีข้อมูลกระแสเงินสดในช่วง 6 เดือนที่ผ่านมา</p>
          <Button
            variant="primary"
            size="sm"
            icon={<PlusCircle size={15} aria-hidden="true" />}
            onClick={() => openQuickAdd()}
          >
            + บันทึกรายการแรก
          </Button>
        </div>
      ) : (
        <>
          {/* Interactive Focused Month Tooltip Strip */}
          {focusedPoint && (
            <div
              data-testid="cashflow-focused-tooltip"
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {AnalyticsEngine.formatMonthLabel(focusedPoint.month)}
                </span>
                {focusedPoint.net < 0 ? (
                  <span
                    className="stat-number"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--color-expense-bg)',
                      color: 'var(--color-expense)',
                      border: '1px solid var(--color-expense-border)',
                    }}
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    ขาดดุล {focusedPoint.income > 0 ? `${focusedPoint.savingsRate.toFixed(1)}%` : ''}
                  </span>
                ) : (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor:
                        focusedPoint.savingsRate > 0 ? 'var(--color-income-bg)' : 'var(--bg-card)',
                      color:
                        focusedPoint.savingsRate > 0 ? 'var(--color-income)' : 'var(--text-muted)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    อัตราออม {focusedPoint.savingsRate.toFixed(1)}%
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.9rem',
                  flexWrap: 'wrap',
                  fontSize: '0.8rem',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>รับ: </span>
                  <strong className="stat-number" style={{ color: 'var(--color-income)' }}>
                    {formatFullThb(focusedPoint.income)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>จ่าย: </span>
                  <strong className="stat-number" style={{ color: 'var(--color-expense)' }}>
                    {formatFullThb(focusedPoint.expense)}
                  </strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>สุทธิ: </span>
                  <strong
                    className="stat-number"
                    style={{
                      color: focusedPoint.net >= 0 ? 'var(--color-primary)' : 'var(--color-expense)',
                    }}
                  >
                    {focusedPoint.net >= 0 ? '+' : ''}
                    {formatFullThb(focusedPoint.net)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Responsive SVG Grouped Bar + Net Trend Chart */}
          <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              viewBox={`0 0 ${viewWidth} ${viewHeight}`}
              width="100%"
              height="auto"
              role="img"
              aria-label={`กราฟกระแสเงินสดย้อนหลัง 6 เดือน: ${ariaSummary}`}
              style={{ display: 'block', overflow: 'visible' }}
            >
              {/* Horizontal Gridlines & Y-Axis Labels */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      x2={viewWidth - padRight}
                      y1={y}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                      strokeWidth={1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10.5"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatCompactThb(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Grouped Month Bars & Interactive Column Targets */}
              {series.map((pt, idx) => {
                const groupX = padLeft + groupWidth * idx;
                const centerX = groupX + groupWidth / 2;
                const isSelected = idx === selectedIndex;

                const incH = Math.max(0, (pt.income / yMax) * plotHeight);
                const expH = Math.max(0, (pt.expense / yMax) * plotHeight);
                const incY = padTop + plotHeight - incH;
                const expY = padTop + plotHeight - expH;

                const incX = centerX - barWidth - barGap / 2;
                const expX = centerX + barGap / 2;

                return (
                  <g
                    key={pt.month}
                    role="button"
                    tabIndex={0}
                    aria-label={`${AnalyticsEngine.formatMonthLabel(pt.month)}: รายรับ ${formatFullThb(pt.income)}, รายจ่าย ${formatFullThb(pt.expense)}, สุทธิ ${formatFullThb(pt.net)}`}
                    style={{ cursor: 'pointer', outline: 'none' }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setActiveIndex(idx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        SoundSynthesizer.playClickSound();
                        setActiveIndex(idx);
                      }
                    }}
                  >
                    {/* Subtle Column Highlight */}
                    <rect
                      x={groupX + 3}
                      y={padTop - 4}
                      width={Math.max(0, groupWidth - 6)}
                      height={plotHeight + 8}
                      rx={8}
                      fill={isSelected ? 'var(--color-primary-bg)' : 'transparent'}
                      style={{ transition: 'fill 0.15s ease' }}
                    />

                    {/* Income Bar */}
                    {incH > 0 && (
                      <rect
                        x={incX}
                        y={incY}
                        width={barWidth}
                        height={Math.max(2, incH)}
                        rx={4}
                        fill="var(--color-income)"
                        opacity={isSelected ? 1 : 0.82}
                        style={{ transition: 'opacity 0.15s ease' }}
                      />
                    )}

                    {/* Expense Bar */}
                    {expH > 0 && (
                      <rect
                        x={expX}
                        y={expY}
                        width={barWidth}
                        height={Math.max(2, expH)}
                        rx={4}
                        fill="var(--color-expense)"
                        opacity={isSelected ? 1 : 0.82}
                        style={{ transition: 'opacity 0.15s ease' }}
                      />
                    )}

                    {/* X-Axis Month Label */}
                    <text
                      x={centerX}
                      y={viewHeight - 10}
                      textAnchor="middle"
                      fill={isSelected ? 'var(--text-primary)' : 'var(--text-muted)'}
                      fontSize="11"
                      fontWeight={isSelected ? 700 : 500}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}

              {/* Indigo Net Trend Polyline & Dots */}
              {netPoints.length > 1 && (
                <polyline
                  points={netPolyline}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              )}

              {netPoints.map((p, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <circle
                    key={`dot-${p.pt.month}`}
                    cx={p.cx}
                    cy={p.cy}
                    r={isSelected ? 5.5 : 4}
                    fill={p.isDeficit ? 'var(--color-expense)' : 'var(--color-primary)'}
                    stroke="var(--bg-card)"
                    strokeWidth={2}
                    pointerEvents="none"
                  />
                );
              })}
            </svg>
          </div>
        </>
      )}
    </div>
  );
};

export default SixMonthCashflowChart;
