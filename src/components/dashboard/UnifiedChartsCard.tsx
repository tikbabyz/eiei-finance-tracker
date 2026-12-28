'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, PieChart, PlusCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CategoryBreakdownItem } from '../../types/analytics';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { maskCurrency } from '../../utils/calculatorUtils';
import { formatThaiMonthAD, round2 } from '../../utils/dateUtils';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

type ChartTab = 'expense' | 'income' | 'cashflow';

export interface UnifiedChartsCardProps {
  selectedMonth: string;
}

const PASTEL_FALLBACK_COLORS = [
  '#e8729a',
  '#f09d51',
  '#5c85c6',
  '#46a6a6',
  '#9b85d4',
  '#e07a5f',
  '#2d9f74',
  '#d48a28',
] as const;

interface DonutSlice {
  item: CategoryBreakdownItem;
  color: string;
  startAngle: number;
  endAngle: number;
  midAngle: number;
  path: string;
}

interface FloatingBadge {
  item: CategoryBreakdownItem;
  color: string;
  sliceMidAngle: number;
  placedAngle: number;
  lineStart: { x: number; y: number };
  lineEnd: { x: number; y: number };
  pos: { x: number; y: number };
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: round2(cx + radius * Math.cos(rad)),
    y: round2(cy + radius * Math.sin(rad)),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = Math.min(Math.max(endAngle - startAngle, 0.01), 359.99);
  const safeEnd = startAngle + sweep;

  const startOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, safeEnd);
  const startInner = polarToCartesian(cx, cy, innerR, safeEnd);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = sweep <= 180 ? '0' : '1';

  return [
    'M',
    startOuter.x,
    startOuter.y,
    'A',
    outerR,
    outerR,
    0,
    largeArc,
    1,
    endOuter.x,
    endOuter.y,
    'L',
    startInner.x,
    startInner.y,
    'A',
    innerR,
    innerR,
    0,
    largeArc,
    0,
    endInner.x,
    endInner.y,
    'Z',
  ].join(' ');
}

function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Gently separates circular badge angles so floating Category Icons never collide.
 */
function resolveNonOverlappingAngles(rawAngles: number[], minGapDeg: number): number[] {
  const n = rawAngles.length;
  if (n <= 1) return rawAngles.map(normalizeAngle);

  const indexed = rawAngles
    .map((angle, origIdx) => ({ angle: normalizeAngle(angle), origIdx }))
    .sort((a, b) => a.angle - b.angle);

  const angles = indexed.map((entry) => entry.angle);
  const safeGap = Math.min(minGapDeg, 330 / n);

  for (let iter = 0; iter < 18; iter++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      const nextIdx = (i + 1) % n;
      const a = angles[i];
      const b = angles[nextIdx];
      let diff = nextIdx === 0 ? b + 360 - a : b - a;
      if (diff < 0) diff += 360;
      if (diff < safeGap) {
        const push = (safeGap - diff) / 2;
        angles[i] = normalizeAngle(a - push);
        angles[nextIdx] = normalizeAngle(b + push);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const result = new Array<number>(n);
  indexed.forEach((entry, sortedIdx) => {
    result[entry.origIdx] = angles[sortedIdx];
  });
  return result;
}

function formatThb(val: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(round2(val));
}

function formatCompactThb(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}฿${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${sign}฿${k >= 100 ? Math.round(k) : k.toFixed(k % 1 === 0 ? 0 : 1)}k`;
  }
  return `${sign}฿${Math.round(abs)}`;
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 10000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  let nice = 10;
  if (normalized <= 1.2) nice = 1.2;
  else if (normalized <= 1.5) nice = 1.5;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 2.5) nice = 2.5;
  else if (normalized <= 3) nice = 3;
  else if (normalized <= 4) nice = 4;
  else if (normalized <= 5) nice = 5;
  else if (normalized <= 6) nice = 6;
  else if (normalized <= 8) nice = 8;
  return nice * magnitude;
}

export const UnifiedChartsCard: React.FC<UnifiedChartsCardProps> = ({ selectedMonth }) => {
  const { bookScopedTransactions, categories, isPrivacyMode, openQuickAdd } = useFinance();

  const [activeTab, setActiveTab] = useState<ChartTab>('expense');
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [cashflowFocusIdx, setCashflowFocusIdx] = useState<number | null>(null);

  // Month-filtered transactions for Expense/Income Icon-Ring Donut
  const monthTransactions = useMemo(
    () => bookScopedTransactions.filter((tx) => tx.date.startsWith(selectedMonth)),
    [bookScopedTransactions, selectedMonth]
  );

  const expenseBreakdown = useMemo(
    () => AnalyticsEngine.calculateCategoryBreakdown(monthTransactions, categories, 'expense'),
    [monthTransactions, categories]
  );

  const incomeBreakdown = useMemo(
    () => AnalyticsEngine.calculateCategoryBreakdown(monthTransactions, categories, 'income'),
    [monthTransactions, categories]
  );

  const activeBreakdown = activeTab === 'income' ? incomeBreakdown : expenseBreakdown;
  const activeTotal = useMemo(
    () => round2(activeBreakdown.reduce((sum, item) => sum + item.totalAmount, 0)),
    [activeBreakdown]
  );

  const highlightedCatId = hoveredCatId ?? selectedCatId;
  const highlightedItem = useMemo(
    () => activeBreakdown.find((item) => item.categoryId === highlightedCatId) ?? null,
    [activeBreakdown, highlightedCatId]
  );

  // Donut geometry constants (viewBox 0 0 320 320)
  const size = 320;
  const center = 160;
  const outerR = 92;
  const innerR = 56;
  const pctLabelR = 74;
  const badgeR = 132;

  const slices = useMemo<DonutSlice[]>(() => {
    return activeBreakdown.reduce<DonutSlice[]>((acc, item, idx) => {
      const startAngle = acc.length > 0 ? acc[acc.length - 1].endAngle : 0;
      const sweep = (item.percentage / 100) * 360;
      const endAngle = startAngle + sweep;
      const midAngle = startAngle + sweep / 2;
      const color = item.color || PASTEL_FALLBACK_COLORS[idx % PASTEL_FALLBACK_COLORS.length];

      acc.push({
        item,
        color,
        startAngle,
        endAngle,
        midAngle,
        path: describeDonutArc(center, center, outerR, innerR, startAngle, endAngle),
      });
      return acc;
    }, []);
  }, [activeBreakdown]);

  // Top up to 8 slices get floating circular Category Icon badges around outer ring
  const floatingBadges = useMemo<FloatingBadge[]>(() => {
    const topSlices = slices.slice(0, 8);
    if (topSlices.length === 0) return [];

    const placedAngles = resolveNonOverlappingAngles(
      topSlices.map((s) => s.midAngle),
      32
    );

    return topSlices.map((slice, i) => {
      const placedAngle = placedAngles[i];
      return {
        item: slice.item,
        color: slice.color,
        sliceMidAngle: slice.midAngle,
        placedAngle,
        lineStart: polarToCartesian(center, center, outerR + 3, slice.midAngle),
        lineEnd: polarToCartesian(center, center, badgeR - 18, placedAngle),
        pos: polarToCartesian(center, center, badgeR, placedAngle),
      };
    });
  }, [slices]);

  // 6-Month Cashflow Series ending at selectedMonth
  const cashflowSeries = useMemo(
    () => AnalyticsEngine.calculateMonthlyCashflowSeries(bookScopedTransactions, 6, selectedMonth),
    [bookScopedTransactions, selectedMonth]
  );

  const hasCashflowData = useMemo(
    () => cashflowSeries.some((pt) => pt.income > 0 || pt.expense > 0),
    [cashflowSeries]
  );

  const defaultCashflowIdx = useMemo(() => {
    for (let i = cashflowSeries.length - 1; i >= 0; i--) {
      if (cashflowSeries[i].income > 0 || cashflowSeries[i].expense > 0) return i;
    }
    return Math.max(0, cashflowSeries.length - 1);
  }, [cashflowSeries]);

  const activeCashflowIdx =
    cashflowFocusIdx !== null && cashflowFocusIdx >= 0 && cashflowFocusIdx < cashflowSeries.length
      ? cashflowFocusIdx
      : defaultCashflowIdx;
  const focusedMonthPt = cashflowSeries[activeCashflowIdx] ?? null;

  // Cashflow SVG dimensions
  const cfW = 620;
  const cfH = 232;
  const cfPadTop = 18;
  const cfPadRight = 18;
  const cfPadBottom = 34;
  const cfPadLeft = 58;
  const cfPlotW = cfW - cfPadLeft - cfPadRight;
  const cfPlotH = cfH - cfPadTop - cfPadBottom;

  const cfRawMax = useMemo(() => {
    let m = 0;
    for (const pt of cashflowSeries) {
      m = Math.max(m, pt.income, pt.expense);
    }
    return m;
  }, [cashflowSeries]);

  const cfYMax = computeNiceMax(cfRawMax);
  const cfYTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(cfYMax * r));
  const cfGroupW = cashflowSeries.length > 0 ? cfPlotW / cashflowSeries.length : cfPlotW;
  const cfBarW = Math.min(26, Math.max(12, cfGroupW * 0.27));
  const cfBarGap = 5;

  const getCfY = (val: number) => {
    const clamped = Math.max(0, Math.min(cfYMax, val));
    return cfPadTop + cfPlotH - (clamped / cfYMax) * cfPlotH;
  };

  const cfNetPoints = cashflowSeries.map((pt, idx) => ({
    cx: cfPadLeft + cfGroupW * idx + cfGroupW / 2,
    cy: getCfY(Math.max(0, pt.net)),
    isDeficit: pt.net < 0,
    pt,
  }));

  const cfNetPolyline = cfNetPoints.map((p) => `${p.cx},${p.cy}`).join(' ');

  const handleSwitchTab = (next: ChartTab) => {
    if (activeTab !== next) {
      SoundSynthesizer.playClickSound();
      setActiveTab(next);
      setSelectedCatId(null);
      setHoveredCatId(null);
    }
  };

  const handleToggleSlice = (catId: string) => {
    SoundSynthesizer.playClickSound();
    setSelectedCatId((prev) => (prev === catId ? null : catId));
  };

  return (
    <section className="cpk-unified-chart-card" data-testid="unified-charts-card">
      {/* Header + Segmented Switcher */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {activeTab === 'cashflow' ? (
            <BarChart3 size={18} color="var(--accent-primary)" aria-hidden="true" />
          ) : (
            <PieChart size={18} color="var(--accent-primary)" aria-hidden="true" />
          )}
          <div>
            <h2 style={{ fontSize: '1.02rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              {activeTab === 'expense'
                ? 'สัดส่วนรายจ่ายตามหมวดหมู่'
                : activeTab === 'income'
                  ? 'สัดส่วนรายรับตามหมวดหมู่'
                  : 'กระแสเงินสดย้อนหลัง 6 เดือน'}
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              {activeTab === 'cashflow'
                ? `สิ้นสุดเดือน ${formatThaiMonthAD(selectedMonth)}`
                : `ประจำเดือน ${formatThaiMonthAD(selectedMonth)}`}
            </p>
          </div>
        </div>

        {/* 3-Mode Segmented Control */}
        <div className="sub-tabs no-scrollbar" role="tablist" aria-label="สลับมุมมองกราฟวิเคราะห์">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'expense'}
            data-testid="chart-tab-expense"
            className={`sub-tab-btn ${activeTab === 'expense' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('expense')}
          >
            <span>รายจ่าย</span>
            {expenseBreakdown.length > 0 && (
              <span className="stat-number" style={{ fontSize: '0.72rem', opacity: 0.8 }}>
                ({expenseBreakdown.length})
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'income'}
            data-testid="chart-tab-income"
            className={`sub-tab-btn ${activeTab === 'income' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('income')}
          >
            <span>รายรับ</span>
            {incomeBreakdown.length > 0 && (
              <span className="stat-number" style={{ fontSize: '0.72rem', opacity: 0.8 }}>
                ({incomeBreakdown.length})
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cashflow'}
            data-testid="chart-tab-cashflow"
            className={`sub-tab-btn ${activeTab === 'cashflow' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('cashflow')}
          >
            <span>เทรนด์ 6 เดือน</span>
          </button>
        </div>
      </div>

      {/* Tab Content: Expense / Income Icon-Ring Donut */}
      {activeTab !== 'cashflow' ? (
        activeBreakdown.length === 0 ? (
          <div
            style={{
              minHeight: '220px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.75rem',
              padding: '1.5rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: '1.5px dashed var(--border-color)',
              backgroundColor: 'var(--surface-2)',
              textAlign: 'center',
            }}
          >
            <PieChart size={34} color="var(--text-muted)" strokeWidth={1.6} aria-hidden="true" />
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              ยังไม่มีรายการ{activeTab === 'expense' ? 'รายจ่าย' : 'รายรับ'}ในเดือน{' '}
              {formatThaiMonthAD(selectedMonth)}
            </p>
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle size={15} aria-hidden="true" />}
              onClick={() => openQuickAdd({ type: activeTab })}
            >
              บันทึกรายการ
            </Button>
          </div>
        ) : (
          <div className="cpk-donut-layout">
            {/* Signature Icon-Ring Donut Stage */}
            <div className="cpk-donut-stage" data-testid="icon-ring-donut">
              <svg
                viewBox={`0 0 ${size} ${size}`}
                width="100%"
                height="100%"
                role="img"
                aria-label={`แผนภูมิวงกลม${activeTab === 'expense' ? 'รายจ่าย' : 'รายรับ'}เดือน ${formatThaiMonthAD(selectedMonth)}`}
                style={{ display: 'block', overflow: 'visible' }}
              >
                {/* Soft leader lines from slice outer edge to floating icon badges */}
                {floatingBadges.map((b) => {
                  const isActive = highlightedItem?.categoryId === b.item.categoryId;
                  return (
                    <line
                      key={`leader-${b.item.categoryId}`}
                      x1={b.lineStart.x}
                      y1={b.lineStart.y}
                      x2={b.lineEnd.x}
                      y2={b.lineEnd.y}
                      stroke={b.color}
                      strokeWidth={isActive ? 2 : 1.25}
                      strokeDasharray="2 2"
                      opacity={!highlightedItem || isActive ? 0.72 : 0.25}
                    />
                  );
                })}

                {/* Donut Slices */}
                {slices.map((slice) => {
                  const isActive = highlightedItem?.categoryId === slice.item.categoryId;
                  const pctPos = polarToCartesian(center, center, pctLabelR, slice.midAngle);

                  return (
                    <g key={slice.item.categoryId}>
                      <path
                        d={slice.path}
                        fill={slice.color}
                        stroke="var(--bg-card)"
                        strokeWidth={2}
                        role="button"
                        tabIndex={0}
                        aria-label={`${slice.item.categoryName} ${slice.item.percentage}%`}
                        aria-pressed={selectedCatId === slice.item.categoryId}
                        style={{
                          cursor: 'pointer',
                          outline: 'none',
                          transformOrigin: `${center}px ${center}px`,
                          transform: isActive ? 'scale(1.045)' : 'scale(1)',
                          opacity: !highlightedItem || isActive ? 1 : 0.48,
                          transition: 'transform 0.16s ease, opacity 0.16s ease',
                        }}
                        onMouseEnter={() => setHoveredCatId(slice.item.categoryId)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onClick={() => handleToggleSlice(slice.item.categoryId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleSlice(slice.item.categoryId);
                          }
                        }}
                      />
                      {slice.item.percentage >= 6 && (
                        <text
                          x={pctPos.x}
                          y={pctPos.y + 3.5}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10.5"
                          fontWeight="700"
                          pointerEvents="none"
                          style={{
                            textShadow: '0 1px 3px rgba(0, 0, 0, 0.35)',
                            opacity: !highlightedItem || isActive ? 1 : 0.45,
                          }}
                        >
                          {Math.round(slice.item.percentage)}%
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Floating Circular White-Bordered Category Icon Badges */}
              {floatingBadges.map((badge) => {
                const isActive = highlightedItem?.categoryId === badge.item.categoryId;
                return (
                  <button
                    key={`badge-${badge.item.categoryId}`}
                    type="button"
                    className={`cpk-donut-badge ${isActive ? 'is-active' : ''}`}
                    aria-label={`${badge.item.categoryName} ${badge.item.percentage}%`}
                    title={`${badge.item.categoryName} (${badge.item.percentage}%)`}
                    onClick={() => handleToggleSlice(badge.item.categoryId)}
                    onMouseEnter={() => setHoveredCatId(badge.item.categoryId)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    style={{
                      left: `${(badge.pos.x / size) * 100}%`,
                      top: `${(badge.pos.y / size) * 100}%`,
                      backgroundColor: `${badge.color}20`,
                      color: badge.color,
                      opacity: !highlightedItem || isActive ? 1 : 0.55,
                    }}
                  >
                    <span
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--bg-card)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <CategoryIcon icon={badge.item.icon} size={14} color={badge.color} />
                    </span>
                  </button>
                );
              })}

              {/* Center Readout */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: '104px',
                  maxWidth: '104px',
                  textAlign: 'center',
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {highlightedItem
                    ? highlightedItem.categoryName
                    : activeTab === 'expense'
                      ? 'รายจ่ายรวม'
                      : 'รายรับรวม'}
                </div>

                <div
                  className="stat-number"
                  style={{
                    fontSize: highlightedItem ? '1.05rem' : '0.92rem',
                    fontWeight: 700,
                    color:
                      highlightedItem?.color ||
                      (activeTab === 'expense' ? 'var(--color-expense)' : 'var(--color-income)'),
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: '0.1rem',
                  }}
                >
                  {highlightedItem
                    ? `${highlightedItem.percentage}%`
                    : maskCurrency(formatThb(activeTotal, 0), isPrivacyMode)}
                </div>

                <div
                  className="stat-number"
                  style={{
                    fontSize: '0.66rem',
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: '0.06rem',
                  }}
                >
                  {highlightedItem
                    ? maskCurrency(formatThb(highlightedItem.totalAmount, 0), isPrivacyMode)
                    : `${activeBreakdown.length} หมวดหมู่`}
                </div>
              </div>
            </div>

            {/* Ranked Category Breakdown List */}
            <div className="cpk-donut-list">
              {activeBreakdown.map((item, idx) => {
                const isHighlighted = highlightedItem?.categoryId === item.categoryId;
                const color = item.color || PASTEL_FALLBACK_COLORS[idx % PASTEL_FALLBACK_COLORS.length];

                return (
                  <button
                    key={item.categoryId}
                    type="button"
                    aria-pressed={selectedCatId === item.categoryId}
                    className={`cpk-donut-row ${isHighlighted ? 'is-active' : ''}`}
                    onClick={() => handleToggleSlice(item.categoryId)}
                    onMouseEnter={() => setHoveredCatId(item.categoryId)}
                    onMouseLeave={() => setHoveredCatId(null)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.58rem', minWidth: 0, flex: 1 }}>
                      <span
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: `${color}22`,
                          border: `1.5px solid ${color}45`,
                          color,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <CategoryIcon icon={item.icon} size={15} color={color} />
                      </span>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.categoryName}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {item.transactionCount} รายการ
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
                      <span
                        className="stat-number"
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.14rem 0.48rem',
                          borderRadius: 'var(--radius-pill)',
                          backgroundColor: `${color}20`,
                          color,
                        }}
                      >
                        {item.percentage}%
                      </span>
                      <span
                        className="stat-number"
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          minWidth: '72px',
                          textAlign: 'right',
                        }}
                      >
                        {maskCurrency(formatThb(item.totalAmount, 0), isPrivacyMode)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )
      ) : !hasCashflowData ? (
        <div
          style={{
            minHeight: '220px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            padding: '1.5rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: '1.5px dashed var(--border-color)',
            backgroundColor: 'var(--surface-2)',
            textAlign: 'center',
          }}
        >
          <BarChart3 size={34} color="var(--text-muted)" strokeWidth={1.6} aria-hidden="true" />
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            ยังไม่มีข้อมูลกระแสเงินสดในช่วง 6 เดือนที่ผ่านมา
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={<PlusCircle size={15} aria-hidden="true" />}
            onClick={() => openQuickAdd()}
          >
            บันทึกรายการ
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* Legend + Focused Month Summary Bar */}
          {focusedMonthPt && (
            <div
              style={{
                padding: '0.72rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--surface-2)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.6rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {AnalyticsEngine.formatMonthLabel(focusedMonthPt.month)}
                </span>
                {focusedMonthPt.net < 0 ? (
                  <span
                    className="stat-number"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.22rem',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.14rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--color-expense-bg)',
                      color: 'var(--color-expense)',
                    }}
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    ขาดดุล
                  </span>
                ) : (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '0.14rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--color-income-bg)',
                      color: 'var(--color-income)',
                    }}
                  >
                    ออม {focusedMonthPt.savingsRate.toFixed(1)}%
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  flexWrap: 'wrap',
                  fontSize: '0.8rem',
                }}
              >
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>รับ: </span>
                  <strong className="stat-number" style={{ color: 'var(--color-income)' }}>
                    {maskCurrency(formatThb(focusedMonthPt.income, 0), isPrivacyMode)}
                  </strong>
                </span>
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>จ่าย: </span>
                  <strong className="stat-number" style={{ color: 'var(--color-expense)' }}>
                    {maskCurrency(formatThb(focusedMonthPt.expense, 0), isPrivacyMode)}
                  </strong>
                </span>
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>สุทธิ: </span>
                  <strong
                    className="stat-number"
                    style={{
                      color: focusedMonthPt.net >= 0 ? 'var(--accent-primary)' : 'var(--color-expense)',
                    }}
                  >
                    {maskCurrency(
                      `${focusedMonthPt.net >= 0 ? '+' : ''}${formatThb(focusedMonthPt.net, 0)}`,
                      isPrivacyMode
                    )}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Responsive 6-Month SVG Grouped Bar + Net Line */}
          <div style={{ width: '100%', overflow: 'hidden' }}>
            <svg
              viewBox={`0 0 ${cfW} ${cfH}`}
              width="100%"
              height="auto"
              role="img"
              aria-label={`กราฟกระแสเงินสด 6 เดือนสิ้นสุด ${formatThaiMonthAD(selectedMonth)}`}
              style={{ display: 'block', overflow: 'visible' }}
            >
              {cfYTicks.map((tick) => {
                const y = getCfY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={cfPadLeft}
                      x2={cfW - cfPadRight}
                      y1={y}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                      strokeWidth={1}
                    />
                    <text
                      x={cfPadLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10.5"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {isPrivacyMode ? '••' : formatCompactThb(tick)}
                    </text>
                  </g>
                );
              })}

              {cashflowSeries.map((pt, idx) => {
                const groupX = cfPadLeft + cfGroupW * idx;
                const cx = groupX + cfGroupW / 2;
                const isSelected = idx === activeCashflowIdx;

                const incH = Math.max(0, (pt.income / cfYMax) * cfPlotH);
                const expH = Math.max(0, (pt.expense / cfYMax) * cfPlotH);
                const incY = cfPadTop + cfPlotH - incH;
                const expY = cfPadTop + cfPlotH - expH;

                const incX = cx - cfBarW - cfBarGap / 2;
                const expX = cx + cfBarGap / 2;

                return (
                  <g
                    key={pt.month}
                    role="button"
                    tabIndex={0}
                    aria-label={`${AnalyticsEngine.formatMonthLabel(pt.month)}`}
                    style={{ cursor: 'pointer', outline: 'none' }}
                    onMouseEnter={() => setCashflowFocusIdx(idx)}
                    onFocus={() => setCashflowFocusIdx(idx)}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setCashflowFocusIdx(idx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        SoundSynthesizer.playClickSound();
                        setCashflowFocusIdx(idx);
                      }
                    }}
                  >
                    <rect
                      x={groupX + 3}
                      y={cfPadTop - 4}
                      width={Math.max(0, cfGroupW - 6)}
                      height={cfPlotH + 8}
                      rx={8}
                      fill={isSelected ? 'var(--accent-primary-soft)' : 'transparent'}
                    />
                    {incH > 0 && (
                      <rect
                        x={incX}
                        y={incY}
                        width={cfBarW}
                        height={Math.max(2, incH)}
                        rx={4}
                        fill="var(--color-income)"
                        opacity={isSelected ? 1 : 0.8}
                      />
                    )}
                    {expH > 0 && (
                      <rect
                        x={expX}
                        y={expY}
                        width={cfBarW}
                        height={Math.max(2, expH)}
                        rx={4}
                        fill="var(--color-expense)"
                        opacity={isSelected ? 1 : 0.8}
                      />
                    )}
                    <text
                      x={cx}
                      y={cfH - 10}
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

              {cfNetPoints.length > 1 && (
                <polyline
                  points={cfNetPolyline}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              )}

              {cfNetPoints.map((p, idx) => (
                <circle
                  key={`cf-dot-${p.pt.month}`}
                  cx={p.cx}
                  cy={p.cy}
                  r={idx === activeCashflowIdx ? 5.2 : 3.8}
                  fill={p.isDeficit ? 'var(--color-expense)' : 'var(--accent-primary)'}
                  stroke="var(--bg-card)"
                  strokeWidth={2}
                  pointerEvents="none"
                />
              ))}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
};

export default UnifiedChartsCard;
