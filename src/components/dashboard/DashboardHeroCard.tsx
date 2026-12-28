'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AccountBook } from '../../types/book';
import { HealthGrade } from '../../types/advisor';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { HealthScoreEngine } from '../../services/analytics/HealthScoreEngine';
import { calculateDailyCumulativeSparkline, maskCurrency } from '../../utils/calculatorUtils';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';
import { CategoryIcon } from '../ui/CategoryIcon';
import { BookFormModal } from './BookFormModal';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface DashboardHeroCardProps {
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
}

function renderBookIcon(icon: string, size: number, color?: string) {
  if (icon === 'BookOpen') {
    return <BookOpen size={size} color={color} aria-hidden="true" />;
  }
  return <CategoryIcon icon={icon} size={size} color={color} />;
}

function formatThb(val: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: maxFractionDigits === 0 ? 0 : 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(round2(val));
}

function getHealthBadgeColors(grade: HealthGrade) {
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

export const DashboardHeroCard: React.FC<DashboardHeroCardProps> = ({
  selectedMonth,
  onChangeMonth,
}) => {
  const {
    books,
    activeBookId,
    setActiveBookId,
    bookScopedTransactions,
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    recurringTransactions,
    salaryPlan,
    isPrivacyMode,
    togglePrivacyMode,
    setActiveTab,
  } = useFinance();

  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<AccountBook | null>(null);

  const currentMonth = getCurrentMonthString();
  const todayStr = getTodayDateString();
  const isCurrentMonth = selectedMonth === currentMonth;

  const activeBook = useMemo(
    () => (activeBookId === 'all' ? null : books.find((b) => b.id === activeBookId) ?? books[0] ?? null),
    [activeBookId, books]
  );

  // Month-scoped transactions within the active book
  const monthTransactions = useMemo(
    () => bookScopedTransactions.filter((tx) => tx.date.startsWith(selectedMonth)),
    [bookScopedTransactions, selectedMonth]
  );

  const monthSummary = useMemo(
    () => AnalyticsEngine.calculateSummary(monthTransactions),
    [monthTransactions]
  );

  // Daily cumulative sparkline points
  const sparklinePoints = useMemo(
    () => calculateDailyCumulativeSparkline(bookScopedTransactions, selectedMonth),
    [bookScopedTransactions, selectedMonth]
  );

  // Average daily expense across elapsed days of selectedMonth
  const dailyAvgExpense = useMemo(() => {
    const year = Number.parseInt(selectedMonth.slice(0, 4), 10);
    const monthNum = Number.parseInt(selectedMonth.slice(5, 7), 10);
    const daysInMonth = Math.max(1, getDaysInMonth(year, monthNum));

    let elapsedDays = daysInMonth;
    if (selectedMonth === currentMonth) {
      elapsedDays = Math.max(1, Number.parseInt(todayStr.slice(8, 10), 10) || 1);
    } else if (selectedMonth > currentMonth) {
      elapsedDays = 1;
    }

    return round2(monthSummary.totalExpense / elapsedDays);
  }, [selectedMonth, currentMonth, todayStr, monthSummary.totalExpense]);

  // Safe-to-Spend & Financial Health Score for selectedMonth
  const selectedMonthBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const cashflowCalendar = useMemo(
    () =>
      CashflowPlannerEngine.buildMonthlyCashflowCalendar(selectedMonth, {
        transactions: bookScopedTransactions,
        recurringTransactions,
        debts,
        plannerTasks,
        categories,
        salaryPlan,
        monthlyBudget: selectedMonthBudget,
        savingsGoals,
        todayStr,
      }),
    [
      selectedMonth,
      bookScopedTransactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      selectedMonthBudget,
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
        monthlyBudget: selectedMonthBudget,
        salaryPlan,
        month: selectedMonth,
        referenceDateStr: todayStr,
      }),
    [
      transactions,
      categories,
      debts,
      savingsGoals,
      recurringTransactions,
      selectedMonthBudget,
      salaryPlan,
      selectedMonth,
      todayStr,
    ]
  );

  const savingsRatePct =
    monthSummary.totalIncome > 0
      ? round2((monthSummary.netBalance / monthSummary.totalIncome) * 100)
      : null;

  // Status pill logic
  const statusPill = useMemo(() => {
    if (monthSummary.totalIncome === 0 && monthSummary.totalExpense === 0) {
      return {
        label: 'ยังไม่มีรายการเดือนนี้',
        color: 'var(--text-secondary)',
        bg: 'var(--surface-2)',
        border: 'var(--border-color)',
      };
    }
    if (monthSummary.netBalance < 0) {
      return {
        label: 'ใช้เกินรายรับ',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
    }
    if (savingsRatePct !== null && savingsRatePct >= 20) {
      return {
        label: 'ออมได้เยี่ยม',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
    }
    return {
      label: 'สมดุลดี',
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-bg)',
      border: 'var(--color-primary-border)',
    };
  }, [monthSummary.totalIncome, monthSummary.totalExpense, monthSummary.netBalance, savingsRatePct]);

  // Build SVG Sparkline path geometry (cumulative Net + subtle Expense curve)
  const sparkGeom = useMemo(() => {
    const w = 280;
    const h = 84;
    const padX = 8;
    const padY = 10;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    if (sparklinePoints.length === 0) {
      return {
        w,
        h,
        netPath: '',
        netArea: '',
        expensePath: '',
        zeroY: padY + plotH / 2,
        lastNetPt: null as { x: number; y: number } | null,
        hasActivity: false,
      };
    }

    const hasActivity = sparklinePoints.some((p) => p.income > 0 || p.expense > 0);
    const values = sparklinePoints.flatMap((p) => [p.net, 0]);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal || 1;

    const maxExp = Math.max(...sparklinePoints.map((p) => p.expense), 1);
    const stepX = sparklinePoints.length > 1 ? plotW / (sparklinePoints.length - 1) : 0;

    const toY = (val: number) => padY + plotH - ((val - minVal) / span) * plotH;
    const zeroY = toY(0);

    const netCoords = sparklinePoints.map((p, i) => ({
      x: round2(padX + i * stepX),
      y: round2(toY(p.net)),
    }));

    const expCoords = sparklinePoints.map((p, i) => ({
      x: round2(padX + i * stepX),
      y: round2(padY + plotH - (p.expense / maxExp) * (plotH * 0.85)),
    }));

    const netPath = netCoords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');
    const netArea = `${netPath} L${netCoords[netCoords.length - 1].x},${round2(zeroY)} L${netCoords[0].x},${round2(zeroY)} Z`;
    const expensePath = expCoords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');

    return {
      w,
      h,
      netPath,
      netArea,
      expensePath,
      zeroY: round2(zeroY),
      lastNetPt: netCoords[netCoords.length - 1],
      hasActivity,
    };
  }, [sparklinePoints]);

  const healthTone = getHealthBadgeColors(healthReport.grade);
  const { safeToSpend } = cashflowCalendar;
  const isNetPositive = monthSummary.netBalance >= 0;

  const handleOpenAddBook = () => {
    SoundSynthesizer.playClickSound();
    setEditingBook(null);
    setIsBookModalOpen(true);
  };

  const handleOpenEditBook = (book: AccountBook) => {
    SoundSynthesizer.playClickSound();
    setEditingBook(book);
    setIsBookModalOpen(true);
  };

  return (
    <section className="cpk-hero-shell" data-testid="dashboard-hero-card">
      {/* 1. Rosy Pastel Book Switcher Strip */}
      <div className="cpk-book-strip no-scrollbar" role="tablist" aria-label="เลือกสมุดบัญชี">
        {/* All Books Tile */}
        <div className={`cpk-book-tile ${activeBookId === 'all' ? 'is-active' : ''}`}>
          <button
            type="button"
            role="tab"
            aria-selected={activeBookId === 'all'}
            data-testid="book-tab-all"
            className="cpk-book-tile-btn"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setActiveBookId('all');
            }}
          >
            <span
              className="cpk-book-tile-icon"
              style={{
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }}
            >
              <Layers size={14} aria-hidden="true" />
            </span>
            <span>รวมทุกสมุด</span>
          </button>
        </div>

        {/* Individual Account Books */}
        {books.map((book) => {
          const isActive = activeBookId === book.id;
          return (
            <div key={book.id} className={`cpk-book-tile ${isActive ? 'is-active' : ''}`}>
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`book-tab-${book.id}`}
                className="cpk-book-tile-btn"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveBookId(book.id);
                }}
              >
                <span
                  className="cpk-book-tile-icon"
                  style={{
                    backgroundColor: `${book.color}22`,
                    color: book.color,
                  }}
                >
                  {renderBookIcon(book.icon, 14, book.color)}
                </span>
                <span>{book.name}</span>
              </button>

              {isActive && !book.isDefault && (
                <button
                  type="button"
                  className="cpk-book-edit-btn"
                  aria-label={`แก้ไขสมุด ${book.name}`}
                  title={`แก้ไขสมุด ${book.name}`}
                  onClick={() => handleOpenEditBook(book)}
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}

        {/* + Add New Book */}
        <button
          type="button"
          className="cpk-book-add-btn"
          data-testid="add-book-btn"
          onClick={handleOpenAddBook}
        >
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
          <span>เพิ่มสมุด</span>
        </button>
      </div>

      {/* 2. Elevated Paper Hero Card */}
      <div className="cpk-hero-card">
        {/* Header Row: Active Book | Month Stepper | Privacy Eye | Health Score */}
        <div className="cpk-hero-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '10px',
                backgroundColor: activeBook ? `${activeBook.color}20` : 'var(--accent-primary-soft)',
                color: activeBook ? activeBook.color : 'var(--accent-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {activeBook ? (
                renderBookIcon(activeBook.icon, 16, activeBook.color)
              ) : (
                <Layers size={16} aria-hidden="true" />
              )}
            </span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeBook ? activeBook.name : `รวมทุกสมุด (${books.length})`}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                สรุปยอดประจำเดือน • {monthSummary.transactionCount} รายการ
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            {/* Month Stepper */}
            <div className="cpk-month-stepper" role="group" aria-label="เลือกเดือนสรุปผล">
              <button
                type="button"
                className="cpk-month-step-btn"
                aria-label="เดือนก่อนหน้า"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  onChangeMonth(stepMonth(selectedMonth, -1));
                }}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <span
                className="stat-number"
                data-testid="hero-selected-month"
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  padding: '0 0.35rem',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatThaiMonthAD(selectedMonth)}
              </span>
              <button
                type="button"
                className="cpk-month-step-btn"
                aria-label="เดือนถัดไป"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  onChangeMonth(stepMonth(selectedMonth, 1));
                }}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  onChangeMonth(currentMonth);
                }}
                style={{
                  padding: '0.32rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--accent-primary-soft)',
                  border: '1px solid var(--accent-primary-border)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                }}
              >
                เดือนนี้
              </button>
            )}

            {/* Privacy Mode Eye Toggle */}
            <button
              type="button"
              className="icon-btn"
              style={{ width: '34px', height: '34px' }}
              aria-label="ซ่อนหรือแสดงยอดเงิน"
              aria-pressed={isPrivacyMode}
              title={isPrivacyMode ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}
              data-testid="privacy-toggle-btn"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                togglePrivacyMode();
              }}
            >
              {isPrivacyMode ? (
                <EyeOff size={16} color="var(--accent-primary)" aria-hidden="true" />
              ) : (
                <Eye size={16} aria-hidden="true" />
              )}
            </button>

            {/* Health Score Mini-Badge */}
            <button
              type="button"
              data-testid="hero-health-badge"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTab('advisor');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.32rem',
                padding: '0.34rem 0.72rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: healthTone.bg,
                border: `1px solid ${healthTone.border}`,
                color: healthTone.color,
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span className="stat-number">สุขภาพ {healthReport.overallScore}/100</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Body */}
        <div className="cpk-hero-body">
          {/* Left: Status Pill, Big Net Balance, Clickable Expense & Income */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.2rem 0.62rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: statusPill.bg,
                    border: `1px solid ${statusPill.border}`,
                    color: statusPill.color,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                  }}
                >
                  {statusPill.label}
                </span>
                {savingsRatePct !== null && (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color: savingsRatePct >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                    }}
                  >
                    {savingsRatePct >= 0 ? `อัตราออม ${savingsRatePct}%` : `ติดลบ ${savingsRatePct}%`}
                  </span>
                )}
              </div>

              <div style={{ marginTop: '0.45rem' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  ยอดคงเหลือสุทธิเดือนนี้
                </div>
                <div
                  data-testid="summary-net-balance"
                  className="stat-number"
                  style={{
                    fontSize: 'clamp(1.65rem, 3.2vw, 2.15rem)',
                    fontWeight: 700,
                    lineHeight: 1.15,
                    color: isNetPositive ? 'var(--text-primary)' : 'var(--color-expense)',
                    marginTop: '0.12rem',
                  }}
                >
                  {maskCurrency(
                    `${monthSummary.netBalance > 0 ? '+' : ''}${formatThb(monthSummary.netBalance)}`,
                    isPrivacyMode
                  )}
                </div>
              </div>
            </div>

            {/* Clickable Expense & Income Summary Buttons */}
            <div className="cpk-hero-metrics">
              <button
                type="button"
                className="cpk-hero-metric-btn"
                data-testid="summary-total-expense"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveTab('transactions');
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: 'var(--color-expense)',
                  }}
                >
                  <ArrowDownRight size={14} aria-hidden="true" />
                  รายจ่าย
                </span>
                <span
                  className="stat-number"
                  style={{ fontSize: '1.12rem', fontWeight: 700, color: 'var(--color-expense)' }}
                >
                  {maskCurrency(formatThb(monthSummary.totalExpense), isPrivacyMode)}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {monthSummary.expenseCount} รายการ
                </span>
              </button>

              <button
                type="button"
                className="cpk-hero-metric-btn"
                data-testid="summary-total-income"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveTab('transactions');
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: 'var(--color-income)',
                  }}
                >
                  <ArrowUpRight size={14} aria-hidden="true" />
                  รายรับ
                </span>
                <span
                  className="stat-number"
                  style={{ fontSize: '1.12rem', fontWeight: 700, color: 'var(--color-income)' }}
                >
                  {maskCurrency(formatThb(monthSummary.totalIncome), isPrivacyMode)}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {monthSummary.incomeCount} รายการ
                </span>
              </button>
            </div>
          </div>

          {/* Right: Daily Cumulative Sparkline + Safe-to-Spend & Daily Avg */}
          <div className="cpk-hero-sparkline-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                เส้นสะสมรายวัน ({formatThaiMonthAD(selectedMonth)})
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  fontSize: '0.68rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '2.5px',
                      borderRadius: '2px',
                      backgroundColor: isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)',
                    }}
                  />
                  สุทธิ
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '2px',
                      borderRadius: '2px',
                      backgroundColor: 'var(--color-expense)',
                      opacity: 0.45,
                    }}
                  />
                  รายจ่ายสะสม
                </span>
              </span>
            </div>

            {/* Crisp Responsive SVG Sparkline */}
            <div style={{ width: '100%' }}>
              <svg
                viewBox={`0 0 ${sparkGeom.w} ${sparkGeom.h}`}
                width="100%"
                height="84"
                preserveAspectRatio="none"
                role="img"
                aria-label={`กราฟเส้นสะสมรายวันประจำเดือน ${formatThaiMonthAD(selectedMonth)}`}
                style={{ display: 'block', overflow: 'visible' }}
              >
                <defs>
                  <linearGradient id="cpk-spark-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                      stopOpacity="0.24"
                    />
                    <stop
                      offset="100%"
                      stopColor={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                      stopOpacity="0.02"
                    />
                  </linearGradient>
                </defs>

                {/* Baseline */}
                <line
                  x1={8}
                  x2={sparkGeom.w - 8}
                  y1={sparkGeom.zeroY}
                  y2={sparkGeom.zeroY}
                  stroke="var(--border-color)"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />

                {sparkGeom.hasActivity ? (
                  <>
                    <path d={sparkGeom.netArea} fill="url(#cpk-spark-fill)" />
                    <path
                      d={sparkGeom.expensePath}
                      fill="none"
                      stroke="var(--color-expense)"
                      strokeWidth={1.4}
                      strokeDasharray="3 3"
                      opacity={0.48}
                    />
                    <path
                      d={sparkGeom.netPath}
                      fill="none"
                      stroke={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {sparkGeom.lastNetPt && (
                      <circle
                        cx={sparkGeom.lastNetPt.x}
                        cy={sparkGeom.lastNetPt.y}
                        r={4.2}
                        fill={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                        stroke="var(--bg-card)"
                        strokeWidth={2}
                      />
                    )}
                  </>
                ) : (
                  <text
                    x={sparkGeom.w / 2}
                    y={sparkGeom.h / 2 + 4}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="11"
                  >
                    ยังไม่มีข้อมูลเคลื่อนไหวในเดือนนี้
                  </text>
                )}
              </svg>
            </div>

            {/* Safe-to-Spend/วัน & จ่ายเฉลี่ย/วัน */}
            <div className="cpk-hero-daily-pills">
              <button
                type="button"
                data-testid="summary-safe-to-spend-card"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveTab('planner');
                }}
                style={{
                  padding: '0.52rem 0.68rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.12rem',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.7rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <CalendarCheck2 size={12} color="var(--color-income)" aria-hidden="true" />
                  Safe-to-Spend/วัน
                </span>
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    color:
                      safeToSpend.status === 'deficit'
                        ? 'var(--color-expense)'
                        : safeToSpend.status === 'tight'
                          ? 'var(--color-warning)'
                          : 'var(--color-income)',
                  }}
                >
                  {maskCurrency(formatThb(safeToSpend.safeToSpendPerDay, 0), isPrivacyMode)}
                  <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    /วัน
                  </span>
                </span>
              </button>

              <div
                style={{
                  padding: '0.52rem 0.68rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.12rem',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.7rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <TrendingDown size={12} color="var(--accent-primary)" aria-hidden="true" />
                  จ่ายเฉลี่ย/วัน
                </span>
                <span
                  className="stat-number"
                  style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}
                >
                  {maskCurrency(formatThb(dailyAvgExpense, 0), isPrivacyMode)}
                  <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    /วัน
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create / Edit Book Modal */}
      <BookFormModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        book={editingBook}
      />
    </section>
  );
};

export default DashboardHeroCard;
