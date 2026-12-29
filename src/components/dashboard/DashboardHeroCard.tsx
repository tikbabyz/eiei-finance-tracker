'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { AccountBook } from '../../types/book';
import { HealthGrade } from '../../types/advisor';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { HealthScoreEngine } from '../../services/analytics/HealthScoreEngine';
import { calculateBookWalletSnapshot } from '../../services/analytics/WalletBalanceEngine';
import { calculateDailyCumulativeSparkline, maskCurrency } from '../../utils/calculatorUtils';
import {
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';
import { CategoryIcon } from '../ui/CategoryIcon';
import { BookFormModal } from './BookFormModal';
import { CollapsibleBudgetStrip } from './CollapsibleBudgetStrip';
import { SavingsGoalsCarousel } from './SavingsGoalsCarousel';
import { SavingsDepositModal } from '../budget/SavingsDepositModal';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface DashboardHeroCardProps {
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
}

interface WalletPeekLayer {
  key: string;
  targetId: string | null;
  label: string;
  color: string;
  isAllBooks?: boolean;
}

function renderBookIcon(icon: string, size: number, color?: string) {
  if (icon === 'BookOpen') {
    return <BookOpen size={size} color={color} aria-hidden="true" />;
  }
  return <CategoryIcon icon={icon} size={size} color={color} />;
}

function formatThb(val: number, isEn: boolean, maxFractionDigits = 2): string {
  const rounded = round2(val);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}฿${abs.toLocaleString(isEn ? 'en-US' : 'th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  })}`;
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
    openQuickAdd,
  } = useFinance();
  const { bi, isEn, t, tBook, formatMonth, formatShortMonth } = useTranslation();

  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<AccountBook | null>(null);
  const [balanceViewMode, setBalanceViewMode] = useState<'cumulative' | 'monthly'>('cumulative');
  const [isSurplusDepositOpen, setIsSurplusDepositOpen] = useState(false);

  const currentMonth = getCurrentMonthString();
  const todayStr = getTodayDateString();
  const isCurrentMonth = selectedMonth === currentMonth;

  const activeBook = useMemo(
    () =>
      activeBookId === 'all'
        ? null
        : books.find((b) => b.id === activeBookId) ?? books[0] ?? null,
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

  // Real Money Flow Snapshot: Opening Balance + Prior-Month Carryover + Monthly Real Net + Transfers
  const walletSnapshot = useMemo(
    () => calculateBookWalletSnapshot(transactions, books, activeBookId, selectedMonth),
    [transactions, books, activeBookId, selectedMonth]
  );

  const totalSavingsWallet = useMemo(
    () => round2(savingsGoals.reduce((sum, g) => sum + Math.max(0, round2(g.currentAmount)), 0)),
    [savingsGoals]
  );

  const totalCombinedCash = round2(walletSnapshot.realCumulativeBalance + totalSavingsWallet);

  const displayedWalletBalance =
    balanceViewMode === 'cumulative'
      ? walletSnapshot.realCumulativeBalance
      : walletSnapshot.monthRealNet;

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
        label: bi('ยังไม่มีรายการเดือนนี้', 'No activity this month'),
        color: 'var(--text-secondary)',
        bg: 'var(--surface-2)',
        border: 'var(--border-color)',
      };
    }
    if (monthSummary.netBalance < 0) {
      return {
        label: bi('ใช้เกินรายรับ', 'Over income'),
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
    }
    if (savingsRatePct !== null && savingsRatePct >= 20) {
      return {
        label: bi('ออมได้เยี่ยม', 'Great savings'),
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
    }
    return {
      label: bi('สมดุลดี', 'Balanced'),
      color: 'var(--accent-primary)',
      bg: 'var(--accent-primary-soft)',
      border: 'var(--accent-primary-border)',
    };
  }, [
    monthSummary.totalIncome,
    monthSummary.totalExpense,
    monthSummary.netBalance,
    savingsRatePct,
    bi,
  ]);

  // Build 2–3 peeking stacked cards underneath the front bank card
  const peekLayers = useMemo<WalletPeekLayer[]>(() => {
    const layers: WalletPeekLayer[] = [];

    if (activeBookId === 'all') {
      for (const b of books.slice(0, 3)) {
        layers.push({
          key: `peek-book-${b.id}`,
          targetId: b.id,
          label: tBook(b),
          color: b.color,
        });
      }
    } else {
      const others = books.filter((b) => b.id !== activeBook?.id);
      for (const b of others.slice(0, 2)) {
        layers.push({
          key: `peek-book-${b.id}`,
          targetId: b.id,
          label: tBook(b),
          color: b.color,
        });
      }
      if (layers.length < 3) {
        layers.push({
          key: 'peek-all-books',
          targetId: 'all',
          label: bi('รวมทุกสมุด', 'All Books'),
          color: 'var(--accent-primary)',
          isAllBooks: true,
        });
      }
    }

    // Ensure at least 2 pastel card edges peek underneath even with a single book
    const fallbackPastels = ['#f09db8', '#9b85d4', '#5c85c6'];
    let idx = 0;
    while (layers.length < 2) {
      layers.push({
        key: `peek-decor-${idx}`,
        targetId: null,
        label: '',
        color: fallbackPastels[idx % fallbackPastels.length],
      });
      idx += 1;
    }

    return layers.slice(0, 3);
  }, [activeBookId, activeBook, books, tBook, bi]);

  // Build slim SVG Sparkline path geometry (height 62)
  const sparkGeom = useMemo(() => {
    const w = 280;
    const h = 62;
    const padX = 6;
    const padY = 7;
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

  const peekStepPx = 18;
  const cardBackground = activeBook
    ? `linear-gradient(135deg, ${activeBook.color} 0%, ${activeBook.color}e0 55%, ${activeBook.color}bf 100%)`
    : 'var(--color-primary-gradient)';
  const cardTextColor = activeBook ? '#ffffff' : 'var(--text-on-primary)';

  return (
    <section
      data-testid="dashboard-hero-card"
      style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
    >
      {/* 1. Compact Top Control Bar (~44px row) */}
      <div
        className="fintech-card"
        style={{
          padding: '0.4rem 0.78rem',
          minHeight: '44px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        {/* Left: Month Stepper + This Month */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <div
            className="cpk-month-stepper"
            role="group"
            aria-label={bi('เลือกเดือนสรุปผล', 'Select summary month')}
            style={{ padding: '0.14rem 0.24rem' }}
          >
            <button
              type="button"
              className="cpk-month-step-btn"
              style={{ width: '26px', height: '26px' }}
              aria-label={bi('เดือนก่อนหน้า', 'Previous month')}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                onChangeMonth(stepMonth(selectedMonth, -1));
              }}
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <span
              className="stat-number"
              data-testid="hero-selected-month"
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                padding: '0 0.38rem',
                whiteSpace: 'nowrap',
              }}
            >
              {formatMonth(selectedMonth)}
            </span>
            <button
              type="button"
              className="cpk-month-step-btn"
              style={{ width: '26px', height: '26px' }}
              aria-label={bi('เดือนถัดไป', 'Next month')}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                onChangeMonth(stepMonth(selectedMonth, 1));
              }}
            >
              <ChevronRight size={15} aria-hidden="true" />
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
                padding: '0.26rem 0.62rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--accent-primary-soft)',
                border: '1px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                fontSize: '0.73rem',
                fontWeight: 600,
              }}
            >
              {bi('เดือนนี้', 'This Month')}
            </button>
          )}
        </div>

        {/* Right: Total Combined Cash Pill (Spending + Savings) + Privacy Eye Toggle + Health Score Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span
            data-testid="total-combined-cash-pill"
            className="stat-number"
            title={bi(
              `กระเป๋าไว้ใช้ ${formatThb(walletSnapshot.realCumulativeBalance, isEn, 0)} + กระเป๋าเงินออม ${formatThb(totalSavingsWallet, isEn, 0)}`,
              `Spending Wallet ${formatThb(walletSnapshot.realCumulativeBalance, isEn, 0)} + Savings Wallet ${formatThb(totalSavingsWallet, isEn, 0)}`
            )}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.26rem 0.65rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              fontSize: '0.74rem',
              fontWeight: 700,
            }}
          >
            <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>
              {bi('เงินสดรวม:', 'Total Cash:')}
            </span>
            <span>{maskCurrency(formatThb(totalCombinedCash, isEn, 0), isPrivacyMode)}</span>
          </span>
          <button
            type="button"
            className="icon-btn"
            style={{ width: '32px', height: '32px' }}
            aria-label={bi('ซ่อนหรือแสดงยอดเงิน', 'Toggle balance visibility')}
            aria-pressed={isPrivacyMode}
            title={isPrivacyMode ? t('header.showBalances') : t('header.hideBalances')}
            data-testid="privacy-toggle-btn"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              togglePrivacyMode();
            }}
          >
            {isPrivacyMode ? (
              <EyeOff size={15} color="var(--accent-primary)" aria-hidden="true" />
            ) : (
              <Eye size={15} aria-hidden="true" />
            )}
          </button>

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
              gap: '0.3rem',
              padding: '0.28rem 0.68rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: healthTone.bg,
              border: `1px solid ${healthTone.border}`,
              color: healthTone.color,
              fontSize: '0.75rem',
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={13} aria-hidden="true" />
            <span className="stat-number">
              {bi(`สุขภาพ ${healthReport.overallScore}/100`, `Health ${healthReport.overallScore}/100`)}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Bento Row 1 (3-Column Desktop): Stacked Wallet Book Deck | Compact Cashflow + Sparkline | Saving Goals Pebble Cards */}
      <div className="tt-bento-row-1" style={{ gap: '0.75rem' }}>
        {/* COL 1: Stacked Wallet Bank-Card Deck */}
        <div
          className="tt-wallet-deck"
          style={{
            maxWidth: '100%',
            padding: '0.85rem 0.95rem 0.95rem',
            gap: '0.68rem',
          }}
        >
          {/* Compact Book Switcher Row + Pinned Always-Visible Add Button */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              width: '100%',
              minWidth: 0,
            }}
          >
            <div
              className="no-scrollbar"
              role="tablist"
              aria-label={t('header.selectBook')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.32rem',
                overflowX: 'auto',
                flex: '1 1 auto',
                minWidth: 0,
                paddingBottom: '0.1rem',
              }}
            >
            <button
              type="button"
              role="tab"
              aria-selected={activeBookId === 'all'}
              data-testid="book-tab-all"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveBookId('all');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.26rem',
                padding: '0.24rem 0.6rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.72rem',
                fontWeight: activeBookId === 'all' ? 700 : 600,
                backgroundColor:
                  activeBookId === 'all' ? 'var(--accent-primary)' : 'var(--surface-2)',
                color:
                  activeBookId === 'all' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
                border:
                  activeBookId === 'all'
                    ? '1px solid var(--accent-primary)'
                    : '1px solid var(--border-subtle)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <Layers size={11} aria-hidden="true" />
              <span>{bi('รวมทุกสมุด', 'All Books')}</span>
            </button>

            {books.map((book) => {
              const isActive = activeBookId === book.id;
              return (
                <button
                  key={book.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`book-tab-${book.id}`}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setActiveBookId(book.id);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.26rem',
                    padding: '0.24rem 0.6rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.72rem',
                    fontWeight: isActive ? 700 : 600,
                    backgroundColor: isActive ? `${book.color}24` : 'var(--surface-2)',
                    color: isActive ? book.color : 'var(--text-secondary)',
                    border: isActive
                      ? `1.5px solid ${book.color}`
                      : '1px solid var(--border-subtle)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {renderBookIcon(book.icon, 11, isActive ? book.color : undefined)}
                  <span>{tBook(book)}</span>
                </button>
              );
            })}
            </div>

            <button
              type="button"
              data-testid="add-book-btn"
              onClick={handleOpenAddBook}
              aria-label={bi('เพิ่มสมุดบัญชีใหม่', 'Add new account book')}
              title={bi('เพิ่มสมุดบัญชีใหม่', 'Add new account book')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
                padding: '0.26rem 0.62rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.72rem',
                fontWeight: 700,
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                border: '1.5px solid var(--accent-primary-border)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <Plus size={12} strokeWidth={2.5} aria-hidden="true" />
              <span>{bi('เพิ่ม', 'Add')}</span>
            </button>
          </div>

          {/* Stacked Wallet Bank-Card Stage */}
          <div
            className="tt-wallet-stack"
            style={{
              paddingTop: 0,
              paddingBottom: `${peekLayers.length * peekStepPx}px`,
              minHeight: 'auto',
              flex: 1,
              justifyContent: 'center',
            }}
          >
            {/* Front Bank Card */}
            <div
              className="tt-wallet-card"
              style={{
                zIndex: 5,
                minHeight: '164px',
                padding: '1rem 1.1rem',
                gap: '0.72rem',
                background: cardBackground,
                color: cardTextColor,
                textShadow: activeBook ? '0 1px 2px rgba(0, 0, 0, 0.14)' : undefined,
              }}
            >
              {/* Top Row: Golden EMV Chip + Tracked Book Name + Optional Edit */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                {/* Crisp SVG Golden EMV Chip (36x26px) */}
                <svg
                  width="36"
                  height="26"
                  viewBox="0 0 36 26"
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.18))',
                  }}
                >
                  <defs>
                    <linearGradient id="tt-emv-gold" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fae7ae" />
                      <stop offset="50%" stopColor="#e8c36c" />
                      <stop offset="100%" stopColor="#c99b3d" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="0.75"
                    y="0.75"
                    width="34.5"
                    height="24.5"
                    rx="5.5"
                    fill="url(#tt-emv-gold)"
                    stroke="rgba(122, 88, 24, 0.48)"
                    strokeWidth="1"
                  />
                  <line x1="0.75" y1="9.5" x2="12" y2="9.5" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                  <line x1="0.75" y1="16.5" x2="12" y2="16.5" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                  <line x1="24" y1="9.5" x2="35.25" y2="9.5" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                  <line x1="24" y1="16.5" x2="35.25" y2="16.5" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                  <rect
                    x="12"
                    y="6.5"
                    width="12"
                    height="13"
                    rx="2.5"
                    fill="none"
                    stroke="rgba(122, 88, 24, 0.48)"
                    strokeWidth="1"
                  />
                  <line x1="18" y1="0.75" x2="18" y2="6.5" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                  <line x1="18" y1="19.5" x2="18" y2="25.25" stroke="rgba(122, 88, 24, 0.48)" strokeWidth="1" />
                </svg>

                {/* Book Title + Edit Button */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-family-heading)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeBook ? tBook(activeBook) : bi('รวมทุกสมุด', 'ALL BOOKS')}
                  </span>

                  {activeBook && (
                    <button
                      type="button"
                      aria-label={bi(`แก้ไขสมุด ${tBook(activeBook)}`, `Edit book ${tBook(activeBook)}`)}
                      title={bi(
                        `ตั้งค่า / ยอดเงินตั้งต้น (${tBook(activeBook)})`,
                        `Settings / Opening balance (${tBook(activeBook)})`
                      )}
                      onClick={() => handleOpenEditBook(activeBook)}
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(255, 255, 255, 0.24)',
                        border: '1px solid rgba(255, 255, 255, 0.36)',
                        color: 'inherit',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Pencil size={11} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Middle Row: Balance Mode Switcher (Real Carryover vs Monthly) + Transfer Shortcut */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.4rem',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <div
                  role="group"
                  aria-label={bi('โหมดยอดเงินบนบัตร', 'Wallet balance display mode')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.12rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    border: '1px solid rgba(255, 255, 255, 0.28)',
                    backdropFilter: 'blur(6px)',
                    WebkitBackdropFilter: 'blur(6px)',
                  }}
                >
                  <button
                    type="button"
                    data-testid="wallet-mode-cumulative"
                    aria-pressed={balanceViewMode === 'cumulative'}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setBalanceViewMode('cumulative');
                    }}
                    style={{
                      padding: '0.14rem 0.48rem',
                      borderRadius: 'var(--radius-pill)',
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      backgroundColor:
                        balanceViewMode === 'cumulative' ? 'rgba(255, 255, 255, 0.92)' : 'transparent',
                      color:
                        balanceViewMode === 'cumulative' ? '#4a3734' : 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {bi('ยอดสะสมจริง', 'Real Balance')}
                  </button>
                  <button
                    type="button"
                    data-testid="wallet-mode-monthly"
                    aria-pressed={balanceViewMode === 'monthly'}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setBalanceViewMode('monthly');
                    }}
                    style={{
                      padding: '0.14rem 0.48rem',
                      borderRadius: 'var(--radius-pill)',
                      fontSize: '0.64rem',
                      fontWeight: 700,
                      backgroundColor:
                        balanceViewMode === 'monthly' ? 'rgba(255, 255, 255, 0.92)' : 'transparent',
                      color:
                        balanceViewMode === 'monthly' ? '#4a3734' : 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {bi('เดือนนี้', 'Monthly')}
                  </button>
                </div>

                {books.length >= 2 ? (
                  <button
                    type="button"
                    data-testid="wallet-transfer-btn"
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      openQuickAdd({
                        mode: 'transfer',
                        bookId: activeBook?.id,
                      });
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.22rem',
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      padding: '0.18rem 0.52rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'rgba(255, 255, 255, 0.22)',
                      border: '1px solid rgba(255, 255, 255, 0.34)',
                      color: 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <ArrowLeftRight size={10} aria-hidden="true" />
                    <span>{bi('โอนสมุด', 'Transfer')}</span>
                  </button>
                ) : (
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      padding: '0.16rem 0.48rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'rgba(255, 255, 255, 0.18)',
                      border: '1px solid rgba(255, 255, 255, 0.24)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t('wallet.txCount', { count: monthSummary.transactionCount })}
                  </span>
                )}
              </div>

              {/* Bottom Row: BALANCE label + Carryover Subline + Prominent Balance */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.06rem', minWidth: 0 }}>
                  <span
                    style={{
                      fontFamily: 'var(--font-family-heading)',
                      fontSize: '0.64rem',
                      fontWeight: 600,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      opacity: 0.88,
                    }}
                  >
                    {balanceViewMode === 'cumulative'
                      ? bi('ยอดคงเหลือจริง', 'REAL BALANCE')
                      : bi('สุทธิเดือนนี้', 'MONTH NET')}
                  </span>
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.64rem',
                      opacity: 0.84,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {balanceViewMode === 'cumulative'
                      ? bi(
                          `ยกมา ${maskCurrency(formatThb(walletSnapshot.carryoverFromPrior, isEn, 0), isPrivacyMode)} · เดือนนี้ ${walletSnapshot.monthRealNet >= 0 ? '+' : ''}${maskCurrency(formatThb(walletSnapshot.monthRealNet, isEn, 0), isPrivacyMode)}`,
                          `Carry ${maskCurrency(formatThb(walletSnapshot.carryoverFromPrior, isEn, 0), isPrivacyMode)} · Mo ${walletSnapshot.monthRealNet >= 0 ? '+' : ''}${maskCurrency(formatThb(walletSnapshot.monthRealNet, isEn, 0), isPrivacyMode)}`
                        )
                      : formatShortMonth(selectedMonth)}
                  </span>
                </div>

                <div
                  data-testid="summary-net-balance"
                  className="stat-number"
                  style={{
                    fontSize: 'clamp(1.22rem, 2.2vw, 1.58rem)',
                    fontWeight: 700,
                    lineHeight: 1.1,
                    textAlign: 'right',
                    letterSpacing: '-0.02em',
                    flexShrink: 0,
                  }}
                >
                  {maskCurrency(
                    `${displayedWalletBalance > 0 ? '+' : ''}${formatThb(displayedWalletBalance, isEn)}`,
                    isPrivacyMode
                  )}
                </div>
              </div>
            </div>

            {/* Peeking Stacked Cards Underneath */}
            {peekLayers.map((layer, idx) => {
              const bottomOffset = (peekLayers.length - 1 - idx) * peekStepPx;
              const sideInset = (idx + 1) * 9;
              const zIndex = 4 - idx;
              const isInteractive = layer.targetId !== null;
              const peekBg = layer.isAllBooks
                ? 'var(--color-primary-gradient)'
                : `linear-gradient(135deg, ${layer.color}d4 0%, ${layer.color}99 100%)`;

              if (!isInteractive) {
                return (
                  <div
                    key={layer.key}
                    aria-hidden="true"
                    className="tt-wallet-peek"
                    style={{
                      top: 'auto',
                      bottom: `${bottomOffset}px`,
                      left: `${sideInset}px`,
                      right: `${sideInset}px`,
                      height: '38px',
                      zIndex,
                      background: peekBg,
                      opacity: Math.max(0.45, 0.72 - idx * 0.14),
                      pointerEvents: 'none',
                      padding: 0,
                    }}
                  />
                );
              }

              return (
                <button
                  key={layer.key}
                  type="button"
                  className="tt-wallet-peek"
                  title={bi(`สลับไปสมุด ${layer.label}`, `Switch to ${layer.label}`)}
                  aria-label={bi(`สลับไปสมุด ${layer.label}`, `Switch to ${layer.label}`)}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    if (layer.targetId) {
                      setActiveBookId(layer.targetId);
                    }
                  }}
                  style={{
                    top: 'auto',
                    bottom: `${bottomOffset}px`,
                    left: `${sideInset}px`,
                    right: `${sideInset}px`,
                    height: '40px',
                    zIndex,
                    background: peekBg,
                    color: '#ffffff',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    padding: '0 0.85rem 0.22rem',
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textShadow: '0 1px 2px rgba(0, 0, 0, 0.18)',
                  }}
                >
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {layer.label}
                  </span>
                  <span style={{ opacity: 0.82, fontSize: '0.62rem' }}>
                    {bi('แตะสลับ', 'Switch')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* COL 2: Compact Monthly Cashflow + Sparkline + Embedded Budget Strip */}
        <div
          className="fintech-card"
          style={{
            maxWidth: '100%',
            minWidth: 0,
            padding: '0.88rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.62rem',
          }}
        >
          {/* Top Row: Status Pill + Savings Rate */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '0.18rem 0.58rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: statusPill.bg,
                  border: `1px solid ${statusPill.border}`,
                  color: statusPill.color,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                {statusPill.label}
              </span>
              {savingsRatePct !== null && (
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    color: savingsRatePct >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                >
                  {savingsRatePct >= 0
                    ? bi(`อัตราออม ${savingsRatePct}%`, `Savings ${savingsRatePct}%`)
                    : bi(`ติดลบ ${savingsRatePct}%`, `Deficit ${savingsRatePct}%`)}
                </span>
              )}
            </div>

            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              {t('dashboard.monthlySummary')}
            </span>
          </div>

          {/* 2-Column Clickable Expense & Income Tiles */}
          <div className="cpk-hero-metrics" style={{ gap: '0.55rem' }}>
            <button
              type="button"
              className="cpk-hero-metric-btn"
              data-testid="summary-total-expense"
              style={{ padding: '0.52rem 0.72rem', gap: '0.12rem' }}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTab('transactions');
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: 'var(--color-expense)',
                }}
              >
                <ArrowDownRight size={13} aria-hidden="true" />
                {t('wallet.expense')}
              </span>
              <span
                className="stat-number"
                style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-expense)' }}
              >
                {maskCurrency(formatThb(monthSummary.totalExpense, isEn), isPrivacyMode)}
              </span>
              <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                {t('wallet.txCount', { count: monthSummary.expenseCount })}
              </span>
            </button>

            <button
              type="button"
              className="cpk-hero-metric-btn"
              data-testid="summary-total-income"
              style={{ padding: '0.52rem 0.72rem', gap: '0.12rem' }}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTab('transactions');
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: 'var(--color-income)',
                }}
              >
                <ArrowUpRight size={13} aria-hidden="true" />
                {t('wallet.income')}
              </span>
              <span
                className="stat-number"
                style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-income)' }}
              >
                {maskCurrency(formatThb(monthSummary.totalIncome, isEn), isPrivacyMode)}
              </span>
              <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                {t('wallet.txCount', { count: monthSummary.incomeCount })}
              </span>
            </button>
          </div>

          {/* Slim Daily Cumulative Sparkline + Safe-to-Spend & Daily Avg Inline Mini-Chips */}
          <div
            className="cpk-hero-sparkline-box"
            style={{ padding: '0.62rem 0.78rem', gap: '0.45rem' }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.45rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {bi(
                  `เส้นสะสมรายวัน (${formatShortMonth(selectedMonth)})`,
                  `Daily Cumulative (${formatShortMonth(selectedMonth)})`
                )}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.48rem',
                  fontSize: '0.66rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '2.5px',
                      borderRadius: '2px',
                      backgroundColor: isNetPositive
                        ? 'var(--accent-primary)'
                        : 'var(--color-expense)',
                    }}
                  />
                  {bi('สุทธิ', 'Net')}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                  <span
                    style={{
                      width: '8px',
                      height: '2px',
                      borderRadius: '2px',
                      backgroundColor: 'var(--color-expense)',
                      opacity: 0.45,
                    }}
                  />
                  {bi('รายจ่าย', 'Expense')}
                </span>
              </span>
            </div>

            <div style={{ width: '100%' }}>
              <svg
                viewBox={`0 0 ${sparkGeom.w} ${sparkGeom.h}`}
                width="100%"
                height="62"
                preserveAspectRatio="none"
                role="img"
                aria-label={bi(
                  `กราฟเส้นสะสมรายวันประจำเดือน ${formatMonth(selectedMonth)}`,
                  `Daily cumulative cashflow sparkline for ${formatMonth(selectedMonth)}`
                )}
                style={{ display: 'block', overflow: 'visible' }}
              >
                <defs>
                  <linearGradient id="tt-spark-fill" x1="0" y1="0" x2="0" y2="1">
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

                <line
                  x1={6}
                  x2={sparkGeom.w - 6}
                  y1={sparkGeom.zeroY}
                  y2={sparkGeom.zeroY}
                  stroke="var(--border-color)"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />

                {sparkGeom.hasActivity ? (
                  <>
                    <path d={sparkGeom.netArea} fill="url(#tt-spark-fill)" />
                    <path
                      d={sparkGeom.expensePath}
                      fill="none"
                      stroke="var(--color-expense)"
                      strokeWidth={1.3}
                      strokeDasharray="3 3"
                      opacity={0.48}
                    />
                    <path
                      d={sparkGeom.netPath}
                      fill="none"
                      stroke={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {sparkGeom.lastNetPt && (
                      <circle
                        cx={sparkGeom.lastNetPt.x}
                        cy={sparkGeom.lastNetPt.y}
                        r={3.8}
                        fill={isNetPositive ? 'var(--accent-primary)' : 'var(--color-expense)'}
                        stroke="var(--bg-card)"
                        strokeWidth={1.8}
                      />
                    )}
                  </>
                ) : (
                  <text
                    x={sparkGeom.w / 2}
                    y={sparkGeom.h / 2 + 4}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="10.5"
                  >
                    {t('dashboard.noTransactions')}
                  </text>
                )}
              </svg>
            </div>

            {/* Inline Mini-Chips: Safe-to-Spend/day & Daily Avg Expense */}
            <div className="cpk-hero-daily-pills" style={{ gap: '0.45rem' }}>
              <button
                type="button"
                data-testid="summary-safe-to-spend-card"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveTab('planner');
                }}
                style={{
                  padding: '0.36rem 0.56rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.35rem',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.24rem',
                    fontSize: '0.68rem',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <CalendarCheck2 size={11} color="var(--color-income)" aria-hidden="true" />
                  {bi('Safe/วัน', 'Safe/day')}
                </span>
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color:
                      safeToSpend.status === 'deficit'
                        ? 'var(--color-expense)'
                        : safeToSpend.status === 'tight'
                          ? 'var(--color-warning)'
                          : 'var(--color-income)',
                  }}
                >
                  {maskCurrency(formatThb(safeToSpend.safeToSpendPerDay, isEn, 0), isPrivacyMode)}
                </span>
              </button>

              <div
                style={{
                  padding: '0.36rem 0.56rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.35rem',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.24rem',
                    fontSize: '0.68rem',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <TrendingDown size={11} color="var(--accent-primary)" aria-hidden="true" />
                  {bi('เฉลี่ย/วัน', 'Avg/day')}
                </span>
                <span
                  className="stat-number"
                  style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}
                >
                  {maskCurrency(formatThb(dailyAvgExpense, isEn, 0), isPrivacyMode)}
                </span>
              </div>
            </div>
          </div>

          {/* Last-Month Surplus 1-Click Save Chip */}
          {walletSnapshot.previousMonthSurplus > 0 && (
            <button
              type="button"
              data-testid="save-prev-surplus-btn"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                if (savingsGoals.length > 0) {
                  setIsSurplusDepositOpen(true);
                } else {
                  setActiveTab('advisor');
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.45rem',
                padding: '0.38rem 0.65rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-income-bg)',
                border: '1px solid var(--color-income-border)',
                color: 'var(--color-income)',
                fontSize: '0.71rem',
                fontWeight: 600,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', minWidth: 0 }}>
                <PiggyBank size={13} aria-hidden="true" />
                <span className="stat-number" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {bi(
                    `เงินเหลือเดือนก่อน +${maskCurrency(formatThb(walletSnapshot.previousMonthSurplus, isEn, 0), isPrivacyMode)}`,
                    `Last mo surplus +${maskCurrency(formatThb(walletSnapshot.previousMonthSurplus, isEn, 0), isPrivacyMode)}`
                  )}
                </span>
              </span>
              <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {bi('โอนออม →', 'Save →')}
              </span>
            </button>
          )}

          {/* Integrated Compact Monthly Budget Progress Strip */}
          <CollapsibleBudgetStrip selectedMonth={selectedMonth} embedded />
        </div>

        {/* COL 3: Saving Goals Pebble Cards (Always Visible Beside Book & Cashflow) */}
        <SavingsGoalsCarousel compactRowCard />
      </div>

      {/* Create / Edit Book Modal */}
      <BookFormModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        book={editingBook}
      />

      {/* Quick Save Last-Month Surplus Modal */}
      {savingsGoals.length > 0 && (
        <SavingsDepositModal
          isOpen={isSurplusDepositOpen}
          onClose={() => setIsSurplusDepositOpen(false)}
          goal={savingsGoals[0]}
          mode="deposit"
          initialAmount={walletSnapshot.previousMonthSurplus}
        />
      )}
    </section>
  );
};

export default DashboardHeroCard;
