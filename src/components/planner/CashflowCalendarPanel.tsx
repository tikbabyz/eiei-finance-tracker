'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CreditCard,
  Plus,
  Receipt,
  Repeat,
  SmilePlus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MochiSticker, MochiStickerPackSheet } from './MochiStickers';
import { LIFE_CATEGORY_META, PlannerTaskModal } from './PlannerTaskModal';
import {
  CalendarDayCell,
  LifeCategory,
  MAX_STICKERS_PER_DAY,
  MochiStickerId,
  MonthlyCashflowCalendar,
  PlannedCashflowItem,
  PlannedItemStatus,
} from '../../types/planner';
import {
  formatRelativeThaiDate,
  formatThaiDateAD,
  formatThaiMonthAD,
  getCurrentMonthString,
  parseLocalDate,
  round2,
} from '../../utils/dateUtils';

const MONTH_TABS = [
  { num: 1, short: 'ม.ค.', full: 'มกราคม' },
  { num: 2, short: 'ก.พ.', full: 'กุมภาพันธ์' },
  { num: 3, short: 'มี.ค.', full: 'มีนาคม' },
  { num: 4, short: 'เม.ย.', full: 'เมษายน' },
  { num: 5, short: 'พ.ค.', full: 'พฤษภาคม' },
  { num: 6, short: 'มิ.ย.', full: 'มิถุนายน' },
  { num: 7, short: 'ก.ค.', full: 'กรกฎาคม' },
  { num: 8, short: 'ส.ค.', full: 'สิงหาคม' },
  { num: 9, short: 'ก.ย.', full: 'กันยายน' },
  { num: 10, short: 'ต.ค.', full: 'ตุลาคม' },
  { num: 11, short: 'พ.ย.', full: 'พฤศจิกายน' },
  { num: 12, short: 'ธ.ค.', full: 'ธันวาคม' },
] as const;

const WEEKDAYS_MON = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'] as const;
const WEEKDAYS_SUN = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

function getCommitmentStatusMeta(status: PlannedItemStatus) {
  switch (status) {
    case 'paid':
    case 'completed':
      return {
        label: 'จ่ายแล้ว',
        color: 'var(--mochi-income)',
        bg: 'var(--mochi-income-bg)',
      };
    case 'overdue':
      return {
        label: 'เลยกำหนด',
        color: 'var(--mochi-expense)',
        bg: 'var(--mochi-expense-bg)',
      };
    case 'due_today':
      return {
        label: 'ครบกำหนดวันนี้',
        color: 'var(--mochi-warning)',
        bg: 'var(--mochi-warning-bg)',
      };
    default:
      return {
        label: 'กำลังจะถึง',
        color: 'var(--mochi-blue-ink)',
        bg: 'var(--mochi-blue-soft)',
      };
  }
}

function getItemPillClass(item: PlannedCashflowItem): string {
  if (item.kind === 'debt_due') return 'mochi-pill-pink';
  if (item.kind === 'recurring_expense') return 'mochi-pill-butter';
  if (item.kind === 'recurring_income') return 'mochi-pill-mint';
  if (item.kind === 'daily_task') {
    const cat: LifeCategory | undefined = item.lifeCategory;
    switch (cat) {
      case 'work':
        return 'mochi-pill-lavender';
      case 'health':
        return 'mochi-pill-mint';
      case 'errand':
        return 'mochi-pill-butter';
      case 'finance':
        return 'mochi-pill-sky';
      case 'personal':
      case 'family':
        return 'mochi-pill-pink';
      default:
        return 'mochi-pill-lavender';
    }
  }
  return 'mochi-pill-sky';
}

export interface CashflowCalendarPanelProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  calendar: MonthlyCashflowCalendar;
  todayStr: string;
}

export const CashflowCalendarPanel: React.FC<CashflowCalendarPanelProps> = ({
  selectedMonth,
  onChangeMonth,
  calendar,
  todayStr,
}) => {
  const {
    categories,
    plannerTasks,
    plannerJournal,
    setWeekStartsOnMonday,
    updateMonthJournal,
    addMonthPriority,
    toggleMonthPriority,
    deleteMonthPriority,
    toggleDaySticker,
    clearDayStickers,
    addTransaction,
    recordDebtPayment,
    addPlannerTask,
    togglePlannerTask,
    logPlannerTaskExpense,
    openQuickAdd,
  } = useFinance();

  const currentMonth = getCurrentMonthString();
  const [selectedDateState, setSelectedDateState] = useState<string | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [showStickerPack, setShowStickerPack] = useState<boolean>(true);
  const [showSafeBreakdown, setShowSafeBreakdown] = useState<boolean>(true);

  // Left-page Priorities input
  const [newPriorityText, setNewPriorityText] = useState('');

  // Day inspector quick task add
  const [quickDayTaskTitle, setQuickDayTaskTitle] = useState('');
  const [isAddingDayTask, setIsAddingDayTask] = useState(false);

  // Month-keyed drafts for Memo & Quote (avoids setState-in-effect)
  const [memoDraft, setMemoDraft] = useState<{ month: string; value: string } | null>(null);
  const [quoteDraft, setQuoteDraft] = useState<{ month: string; value: string } | null>(null);
  const memoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stickerPackSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const selectedYear = Number.parseInt(selectedMonth.slice(0, 4), 10);
  const selectedMonthNum = Number.parseInt(selectedMonth.slice(5, 7), 10);
  const activeMonthMeta = MONTH_TABS[selectedMonthNum - 1] ?? MONTH_TABS[0];
  const weekStartsOnMonday = plannerJournal.weekStartsOnMonday;
  const weekdayHeaders = weekStartsOnMonday ? WEEKDAYS_MON : WEEKDAYS_SUN;

  const monthJournal = plannerJournal.monthlyNotes[selectedMonth];
  const monthPriorities = monthJournal?.priorities ?? [];
  const memoValue =
    memoDraft && memoDraft.month === selectedMonth
      ? memoDraft.value
      : (monthJournal?.memo ?? '');
  const quoteValue =
    quoteDraft && quoteDraft.month === selectedMonth
      ? quoteDraft.value
      : (monthJournal?.quote ?? '');

  // Flush any pending journal drafts before switching months
  const flushDraftsForMonth = (monthKey: string) => {
    if (memoTimerRef.current) {
      clearTimeout(memoTimerRef.current);
      memoTimerRef.current = null;
    }
    if (quoteTimerRef.current) {
      clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = null;
    }
    if (memoDraft && memoDraft.month === monthKey) {
      updateMonthJournal(monthKey, { memo: memoDraft.value });
      setMemoDraft(null);
    }
    if (quoteDraft && quoteDraft.month === monthKey) {
      updateMonthJournal(monthKey, { quote: quoteDraft.value });
      setQuoteDraft(null);
    }
  };

  const navigateToMonth = (nextMonth: string) => {
    if (nextMonth !== selectedMonth) {
      flushDraftsForMonth(selectedMonth);
      onChangeMonth(nextMonth);
    }
  };

  // Derived selected date guaranteed to belong to selectedMonth
  const selectedDate = useMemo(() => {
    if (selectedDateState && selectedDateState.startsWith(selectedMonth)) {
      return selectedDateState;
    }
    if (selectedMonth === todayStr.slice(0, 7)) {
      return todayStr;
    }
    return `${selectedMonth}-01`;
  }, [selectedDateState, selectedMonth, todayStr]);

  const gridCells = useMemo(
    () => CashflowPlannerEngine.getCalendarGridCells(calendar, weekStartsOnMonday),
    [calendar, weekStartsOnMonday]
  );

  // Track which months in the selected year have tasks, notes, or stickers for tab dots
  const activeMonthsInYear = useMemo(() => {
    const yearPrefix = `${selectedYear}-`;
    const set = new Set<number>();
    for (const task of plannerTasks) {
      if (task.date.startsWith(yearPrefix)) {
        set.add(Number.parseInt(task.date.slice(5, 7), 10));
      }
    }
    for (const [mKey, note] of Object.entries(plannerJournal.monthlyNotes)) {
      if (
        mKey.startsWith(yearPrefix) &&
        (note.priorities.length > 0 || note.memo.trim().length > 0 || note.quote.trim().length > 0)
      ) {
        set.add(Number.parseInt(mKey.slice(5, 7), 10));
      }
    }
    for (const [dKey, list] of Object.entries(plannerJournal.dayStickers)) {
      if (dKey.startsWith(yearPrefix) && list.length > 0) {
        set.add(Number.parseInt(dKey.slice(5, 7), 10));
      }
    }
    return set;
  }, [selectedYear, plannerTasks, plannerJournal.monthlyNotes, plannerJournal.dayStickers]);

  const selectedCell: CalendarDayCell | undefined = useMemo(
    () => calendar.days.find((d) => d.date === selectedDate),
    [calendar.days, selectedDate]
  );

  const selectedDayStickers = useMemo(
    () => plannerJournal.dayStickers[selectedDate] ?? [],
    [plannerJournal.dayStickers, selectedDate]
  );

  const { safeToSpend } = calendar;
  const expectedIncome = round2(
    safeToSpend.actualIncomeToDate + safeToSpend.expectedRemainingIncome
  );
  const remainingBillsAndDebts = round2(
    safeToSpend.upcomingRecurringExpenses + safeToSpend.upcomingDebtPayments
  );
  const isSafeDeficit = safeToSpend.safeToSpendTotal < 0;
  const isSafeTight = safeToSpend.status === 'tight';

  const dayItems = useMemo(() => selectedCell?.items ?? [], [selectedCell]);

  const dayTasks = useMemo(
    () => dayItems.filter((item) => item.kind === 'daily_task'),
    [dayItems]
  );
  const dayCommitments = useMemo(
    () =>
      dayItems.filter(
        (item) =>
          item.kind === 'debt_due' ||
          item.kind === 'recurring_expense' ||
          item.kind === 'recurring_income'
      ),
    [dayItems]
  );
  const dayTransactions = useMemo(
    () => dayItems.filter((item) => item.kind === 'actual_transaction'),
    [dayItems]
  );

  const taskById = useMemo(
    () => new Map(plannerTasks.map((t) => [t.id, t])),
    [plannerTasks]
  );

  const handleMemoChange = (nextVal: string) => {
    setMemoDraft({ month: selectedMonth, value: nextVal });
    if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
    const targetMonth = selectedMonth;
    memoTimerRef.current = setTimeout(() => {
      updateMonthJournal(targetMonth, { memo: nextVal });
      memoTimerRef.current = null;
    }, 450);
  };

  const handleMemoBlur = () => {
    if (memoTimerRef.current) {
      clearTimeout(memoTimerRef.current);
      memoTimerRef.current = null;
    }
    if (memoDraft && memoDraft.month === selectedMonth) {
      updateMonthJournal(selectedMonth, { memo: memoDraft.value });
      setMemoDraft(null);
    }
  };

  const handleQuoteChange = (nextVal: string) => {
    setQuoteDraft({ month: selectedMonth, value: nextVal });
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    const targetMonth = selectedMonth;
    quoteTimerRef.current = setTimeout(() => {
      updateMonthJournal(targetMonth, { quote: nextVal });
      quoteTimerRef.current = null;
    }, 450);
  };

  const handleQuoteBlur = () => {
    if (quoteTimerRef.current) {
      clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = null;
    }
    if (quoteDraft && quoteDraft.month === selectedMonth) {
      updateMonthJournal(selectedMonth, { quote: quoteDraft.value });
      setQuoteDraft(null);
    }
  };

  const handleAddPriority = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPriorityText.trim();
    if (!trimmed) return;
    SoundSynthesizer.playClickSound();
    const ok = addMonthPriority(selectedMonth, trimmed);
    if (ok) {
      setNewPriorityText('');
    }
  };

  const handleQuickAddDayTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickDayTaskTitle.trim();
    if (!trimmed) return;
    setIsAddingDayTask(true);
    SoundSynthesizer.playClickSound();
    try {
      const ok = await addPlannerTask({
        title: trimmed,
        date: selectedDate,
        lifeCategory: 'personal',
        priority: 'medium',
        isCompleted: false,
      });
      if (ok) {
        setQuickDayTaskTitle('');
      }
    } finally {
      setIsAddingDayTask(false);
    }
  };

  const handleMarkCommitmentPaid = async (item: PlannedCashflowItem) => {
    if (item.status === 'paid') return;
    setBusyItemId(item.id);
    SoundSynthesizer.playCoinSound();

    try {
      if (item.kind === 'debt_due') {
        await recordDebtPayment(item.sourceId, item.amount, true);
      } else if (item.kind === 'recurring_expense' || item.kind === 'recurring_income') {
        const txType = item.kind === 'recurring_income' ? 'income' : 'expense';
        const fallbackCat =
          categories.find((c) => c.id === item.categoryId)?.id ||
          categories.find((c) => c.type === txType)?.id ||
          '';

        if (fallbackCat) {
          await addTransaction({
            type: txType,
            amount: item.amount,
            categoryId: fallbackCat,
            date: item.date,
            description: `${item.title} [รายการประจำ]`,
          });
        }
      }
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSelectCell = (cell: CalendarDayCell) => {
    SoundSynthesizer.playClickSound();
    if (!cell.inCurrentMonth) {
      const cellMonth = cell.date.slice(0, 7);
      navigateToMonth(cellMonth);
    }
    setSelectedDateState(cell.date);
  };

  const handleToggleStickerOnSelectedDay = (stickerId: MochiStickerId) => {
    SoundSynthesizer.playClickSound();
    toggleDaySticker(selectedDate, stickerId);
  };

  const handleClearStickersOnSelectedDay = () => {
    SoundSynthesizer.playClickSound();
    clearDayStickers(selectedDate);
  };

  const handleToggleStickerPanel = () => {
    SoundSynthesizer.playClickSound();
    setShowStickerPack((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          stickerPackSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        });
      }
      return next;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Top Notebook Controls Strip (Year Switcher + Today + Mon/Sun Toggle + Sticker Toggle) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.55rem',
        }}
      >
        <div className="mochi-toolbar-group">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              type="button"
              className="mochi-icon-btn"
              aria-label="ปีก่อนหน้า"
              title="ปีก่อนหน้า"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                navigateToMonth(`${selectedYear - 1}-${String(selectedMonthNum).padStart(2, '0')}`);
              }}
            >
              <ChevronLeft size={15} />
            </button>
            <span
              className="mochi-page-year-pill"
              style={{ fontSize: '0.82rem', padding: '0.28rem 0.75rem' }}
            >
              {selectedYear}
            </span>
            <button
              type="button"
              className="mochi-icon-btn"
              aria-label="ปีถัดไป"
              title="ปีถัดไป"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                navigateToMonth(`${selectedYear + 1}-${String(selectedMonthNum).padStart(2, '0')}`);
              }}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <button
            type="button"
            className={`mochi-btn mochi-btn-sm ${
              selectedMonth === currentMonth ? 'mochi-btn-soft' : ''
            }`.trim()}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              navigateToMonth(currentMonth);
              setSelectedDateState(todayStr);
            }}
          >
            เดือนนี้
          </button>
        </div>

        <div className="mochi-toolbar-group">
          <button
            type="button"
            className="mochi-btn mochi-btn-sm"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setWeekStartsOnMonday(!weekStartsOnMonday);
            }}
            title="สลับวันเริ่มต้นสัปดาห์ (จันทร์ / อาทิตย์)"
          >
            <CalendarDays size={13} />
            <span>{weekStartsOnMonday ? 'เริ่ม จันทร์ (Mon)' : 'เริ่ม อาทิตย์ (Sun)'}</span>
          </button>

          <button
            type="button"
            className={`mochi-btn mochi-btn-sm ${
              showStickerPack ? 'mochi-btn-blue' : 'mochi-btn-soft'
            }`.trim()}
            onClick={handleToggleStickerPanel}
            aria-expanded={showStickerPack}
          >
            <SmilePlus size={14} />
            <span>สติกเกอร์</span>
            {selectedDayStickers.length > 0 && (
              <span
                style={{
                  fontSize: '0.68rem',
                  padding: '0.02rem 0.35rem',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255,255,255,0.28)',
                }}
              >
                {selectedDayStickers.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Notebook + 12 Pastel Month Index Tabs */}
      <div>
        <div className="mochi-month-tabs-wrap">
          <div className="mochi-month-tabs" role="tablist" aria-label="แถบดัชนี 12 เดือน">
            {MONTH_TABS.map((m) => {
              const isActive = m.num === selectedMonthNum;
              const targetMonthKey = `${selectedYear}-${String(m.num).padStart(2, '0')}`;
              const hasActivity = activeMonthsInYear.has(m.num);
              return (
                <button
                  key={m.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-month={String(m.num)}
                  className={`mochi-month-tab ${isActive ? 'is-active' : ''}`.trim()}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    navigateToMonth(targetMonthKey);
                  }}
                  title={`${m.full} ${selectedYear}`}
                >
                  <span>{m.short}</span>
                  {hasActivity && <span className="mochi-month-tab-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Open 2-Page Digital Notebook Frame */}
        <div className="mochi-notebook">
          <div className="mochi-notebook-spread">
            {/* LEFT PAGE SIDEBAR */}
            <aside className="mochi-spread-left" aria-label="แถบข้างสมุดโน้ตประจำเดือน">
              {/* 1. Cute Month Title + Mini Reference Calendar */}
              <div className="mochi-sidebar-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.4rem',
                    marginBottom: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                    <h2
                      className="mochi-page-title"
                      style={{ margin: 0, fontSize: '1.12rem' }}
                    >
                      {activeMonthMeta.full}
                    </h2>
                    <span className="mochi-page-year-pill">{selectedYear}</span>
                  </div>
                  <MochiSticker id="flower" size={24} decorative />
                </div>

                <div className="mochi-mini-cal-grid" aria-label="ปฏิทินย่อประจำเดือน">
                  {weekdayHeaders.map((wd) => (
                    <span key={wd} className="mochi-mini-cal-dow">
                      {wd}
                    </span>
                  ))}
                  {gridCells.map((cell) => {
                    const isSelected = cell.date === selectedDate && cell.inCurrentMonth;
                    const hasActivity =
                      cell.inCurrentMonth &&
                      (cell.taskCount > 0 ||
                        cell.items.length > 0 ||
                        (plannerJournal.dayStickers[cell.date]?.length ?? 0) > 0);
                    return (
                      <button
                        key={`mini-${cell.date}`}
                        type="button"
                        onClick={() => handleSelectCell(cell)}
                        aria-label={`เลือกวันที่ ${formatThaiDateAD(cell.date)}`}
                        className={[
                          'mochi-mini-cal-day',
                          !cell.inCurrentMonth ? 'is-outside' : '',
                          cell.isToday ? 'is-today' : '',
                          isSelected ? 'is-selected' : '',
                          hasActivity ? 'has-activity' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {cell.dayOfMonth}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. THIS MONTH'S PRIORITIES */}
              <div className="mochi-priorities-card">
                <div className="mochi-card-heading">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MochiSticker id="sparkle" size={18} decorative />
                    <span>เป้าหมายสำคัญเดือนนี้</span>
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: 'var(--mochi-pink-deep)',
                      backgroundColor: 'var(--mochi-pink-soft)',
                      padding: '0.08rem 0.42rem',
                      borderRadius: '999px',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {monthPriorities.filter((p) => p.done).length}/{monthPriorities.length}
                  </span>
                </div>

                {monthPriorities.length > 0 ? (
                  <div className="mochi-priority-list">
                    {monthPriorities.map((item) => (
                      <div
                        key={item.id}
                        className={`mochi-priority-item ${item.done ? 'is-done' : ''}`.trim()}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.done}
                          aria-label={`สลับสถานะเป้าหมาย ${item.text}`}
                          className="mochi-priority-check"
                          style={{ borderRadius: '999px' }}
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            toggleMonthPriority(selectedMonth, item.id);
                          }}
                        >
                          {item.done && <Check size={11} strokeWidth={3} />}
                        </button>
                        <span className="mochi-priority-text">{item.text}</span>
                        <button
                          type="button"
                          className="mochi-priority-delete"
                          aria-label={`ลบเป้าหมาย ${item.text}`}
                          title="ลบเป้าหมายนี้"
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            deleteMonthPriority(selectedMonth, item.id);
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    style={{
                      fontSize: '0.74rem',
                      color: 'var(--mochi-ink-muted)',
                      margin: '0 0 0.55rem 0',
                    }}
                  >
                    จด 3 สิ่งสำคัญที่อยากทำให้สำเร็จในเดือนนี้
                  </p>
                )}

                <form onSubmit={handleAddPriority} className="mochi-priority-form">
                  <input
                    type="text"
                    className="mochi-input"
                    value={newPriorityText}
                    onChange={(e) => setNewPriorityText(e.target.value)}
                    placeholder="+ เพิ่มเป้าหมายเดือนนี้..."
                    maxLength={120}
                    aria-label="เพิ่มเป้าหมายสำคัญประจำเดือน"
                  />
                  <button
                    type="submit"
                    className="mochi-icon-btn"
                    disabled={!newPriorityText.trim()}
                    aria-label="บันทึกเป้าหมายเดือนนี้"
                    title="เพิ่มเป้าหมาย"
                    style={{
                      backgroundColor: 'var(--mochi-pink-soft)',
                      borderColor: 'var(--mochi-pink)',
                    }}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              </div>

              {/* 3. MEMO / โน้ตประจำเดือน (Washi-Taped Blush Lined Sticky Note) */}
              <div className="mochi-memo-card">
                <span className="mochi-washi mochi-washi-cream mochi-washi-center" aria-hidden="true" />
                <span className="mochi-memo-bow" aria-hidden="true">
                  <MochiSticker id="ribbon_bow" size={26} decorative />
                </span>
                <div className="mochi-card-heading" style={{ marginTop: '0.15rem' }}>
                  <span>MEMO · โน้ตประจำเดือน</span>
                </div>
                <textarea
                  className="mochi-memo-textarea"
                  value={memoValue}
                  onChange={(e) => handleMemoChange(e.target.value)}
                  onBlur={handleMemoBlur}
                  maxLength={1000}
                  placeholder="จดบันทึกนัดหมายสำคัญ ไอเดีย หรือเตือนความจำเดือนนี้..."
                  aria-label="โน้ตประจำเดือน"
                />
              </div>

              {/* 4. QUOTE / ขอบคุณวันนี้ */}
              <div className="mochi-quote-card">
                <span className="mochi-washi mochi-washi-pink mochi-washi-left" aria-hidden="true" />
                <div className="mochi-card-heading">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MochiSticker id="pink_heart" size={22} decorative />
                    <span>QUOTE · ขอบคุณวันนี้</span>
                  </span>
                </div>
                <textarea
                  className="mochi-quote-input"
                  value={quoteValue}
                  onChange={(e) => handleQuoteChange(e.target.value)}
                  onBlur={handleQuoteBlur}
                  maxLength={240}
                  rows={2}
                  placeholder="เริ่มต้นทุกวันด้วยความสุขและขอบคุณตัวเอง ✿"
                  aria-label="คำคมหรือสิ่งขอบคุณประจำเดือน"
                />
              </div>
            </aside>

            {/* RIGHT MAIN PAGE */}
            <div className="mochi-spread-right">
              {/* Compact Safe-to-Spend Pastel Banner */}
              <div
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '16px',
                  backgroundColor: isSafeDeficit
                    ? 'var(--mochi-expense-bg)'
                    : isSafeTight
                      ? 'var(--mochi-butter-soft)'
                      : 'var(--mochi-mint-soft)',
                  border: `1.5px solid ${
                    isSafeDeficit
                      ? 'var(--mochi-pink)'
                      : isSafeTight
                        ? 'var(--mochi-butter)'
                        : 'var(--mochi-mint)'
                  }`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <MochiSticker id="piggy_bank" size={34} decorative />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: isSafeDeficit
                            ? 'var(--mochi-expense)'
                            : isSafeTight
                              ? 'var(--mochi-warning)'
                              : 'var(--mochi-income)',
                        }}
                      >
                        {isSafeDeficit ? <AlertTriangle size={13} /> : <Sparkles size={13} />}
                        <span>Safe-to-Spend คงเหลือ ({formatThaiMonthAD(selectedMonth)})</span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          marginTop: '0.1rem',
                        }}
                      >
                        <strong
                          className="stat-number"
                          style={{
                            fontSize: '1.35rem',
                            fontWeight: 800,
                            color: isSafeDeficit ? 'var(--mochi-expense)' : 'var(--mochi-income)',
                          }}
                        >
                          {safeToSpend.safeToSpendTotal < 0 ? '-' : ''}฿
                          {Math.abs(safeToSpend.safeToSpendTotal).toLocaleString('th-TH')}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            color: 'var(--mochi-ink-soft)',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          ({safeToSpend.safeToSpendPerDay < 0 ? '-' : ''}฿
                          {Math.abs(safeToSpend.safeToSpendPerDay).toLocaleString('th-TH')} / วัน · อีก{' '}
                          {safeToSpend.remainingDaysInMonth} วัน)
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="mochi-btn mochi-btn-sm"
                    onClick={() => setShowSafeBreakdown((prev) => !prev)}
                    aria-expanded={showSafeBreakdown}
                  >
                    <span>สูตรคำนวณ</span>
                    {showSafeBreakdown ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {showSafeBreakdown && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                      gap: '0.45rem',
                      marginTop: '0.7rem',
                      paddingTop: '0.65rem',
                      borderTop: '1px dashed var(--mochi-border-strong)',
                    }}
                  >
                    <div
                      style={{
                        padding: '0.4rem 0.6rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--mochi-paper)',
                        border: '1px solid var(--mochi-border)',
                      }}
                    >
                      <div style={{ fontSize: '0.66rem', color: 'var(--mochi-ink-muted)' }}>
                        รายได้คาดการณ์
                      </div>
                      <div
                        className="stat-number"
                        style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--mochi-income)' }}
                      >
                        +฿{expectedIncome.toLocaleString('th-TH')}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '0.4rem 0.6rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--mochi-paper)',
                        border: '1px solid var(--mochi-border)',
                      }}
                    >
                      <div style={{ fontSize: '0.66rem', color: 'var(--mochi-ink-muted)' }}>
                        − ใช้ไปแล้ว
                      </div>
                      <div
                        className="stat-number"
                        style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--mochi-expense)' }}
                      >
                        -฿{safeToSpend.actualExpenseToDate.toLocaleString('th-TH')}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '0.4rem 0.6rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--mochi-paper)',
                        border: '1px solid var(--mochi-border)',
                      }}
                    >
                      <div style={{ fontSize: '0.66rem', color: 'var(--mochi-ink-muted)' }}>
                        − บิล/งวดคงเหลือ
                      </div>
                      <div
                        className="stat-number"
                        style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--mochi-warning)' }}
                      >
                        -฿{remainingBillsAndDebts.toLocaleString('th-TH')}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '0.4rem 0.6rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--mochi-paper)',
                        border: '1px solid var(--mochi-border)',
                      }}
                    >
                      <div style={{ fontSize: '0.66rem', color: 'var(--mochi-ink-muted)' }}>
                        − เป้าออม
                      </div>
                      <div
                        className="stat-number"
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: 'var(--mochi-blue-ink)',
                        }}
                      >
                        -฿{safeToSpend.plannedSavingsTarget.toLocaleString('th-TH')}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 7-Column Pastel Monthly Calendar Grid */}
              <div className="mochi-cal-wrap">
                <div className="mochi-cal-weekdays">
                  {weekdayHeaders.map((wd, idx) => {
                    const isWeekendHeader = weekStartsOnMonday
                      ? idx === 5 || idx === 6
                      : idx === 0 || idx === 6;
                    return (
                      <div
                        key={wd}
                        className={`mochi-cal-weekday ${isWeekendHeader ? 'is-weekend' : ''}`.trim()}
                      >
                        {wd}
                      </div>
                    );
                  })}
                </div>

                <div className="mochi-cal-grid">
                  {gridCells.map((cell) => {
                    const parsed = parseLocalDate(cell.date);
                    const isWeekend = parsed.getDay() === 0 || parsed.getDay() === 6;
                    const isSelected = cell.date === selectedDate && cell.inCurrentMonth;
                    const cellStickers = plannerJournal.dayStickers[cell.date] ?? [];
                    const visibleStickers = cellStickers.slice(0, 3);
                    const extraStickerCount = Math.max(0, cellStickers.length - 3);

                    // Collect highlightable pills (tasks, bills, debt due dates, recurring income)
                    const highlightItems = cell.inCurrentMonth
                      ? cell.items.filter((item) => item.kind !== 'actual_transaction')
                      : [];
                    const visiblePills = highlightItems.slice(0, 2);
                    const extraPillCount = Math.max(0, highlightItems.length - visiblePills.length);

                    const hasUnpaidDue =
                      cell.inCurrentMonth &&
                      cell.items.some(
                        (it) =>
                          (it.kind === 'debt_due' || it.kind === 'recurring_expense') &&
                          it.status !== 'paid'
                      );

                    const cellClass = [
                      'mochi-cal-cell',
                      isWeekend ? 'is-weekend' : '',
                      !cell.inCurrentMonth ? 'is-outside' : '',
                      cell.isToday ? 'is-today' : '',
                      isSelected ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => handleSelectCell(cell)}
                        className={cellClass}
                        aria-label={`วันที่ ${formatThaiDateAD(cell.date)}`}
                        aria-pressed={isSelected}
                      >
                        {/* Top row: Day number + up to 3 Mochi Stickers */}
                        <div className="mochi-cal-cell-top">
                          <span className="mochi-cal-day-num">{cell.dayOfMonth}</span>

                          {visibleStickers.length > 0 && (
                            <span className="mochi-cal-stickers">
                              {visibleStickers.map((sid) => (
                                <MochiSticker key={sid} id={sid} size={22} decorative />
                              ))}
                              {extraStickerCount > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    color: 'var(--mochi-pink-deep)',
                                    alignSelf: 'center',
                                  }}
                                >
                                  +{extraStickerCount}
                                </span>
                              )}
                            </span>
                          )}
                        </div>

                        {/* Middle: Up to 2 Pastel Highlight Pills + overflow */}
                        {cell.inCurrentMonth && visiblePills.length > 0 && (
                          <div className="mochi-cal-pills">
                            {visiblePills.map((item) => {
                              const pillClass = getItemPillClass(item);
                              const isDone =
                                item.status === 'completed' || item.status === 'paid';
                              return (
                                <span
                                  key={item.id}
                                  className={`mochi-pill ${pillClass} ${
                                    isDone ? 'mochi-pill-done' : ''
                                  }`.trim()}
                                  title={item.title}
                                >
                                  {item.title}
                                </span>
                              );
                            })}
                            {extraPillCount > 0 && (
                              <span
                                style={{
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  color: 'var(--mochi-ink-muted)',
                                  paddingLeft: '0.2rem',
                                }}
                              >
                                +{extraPillCount} รายการ
                              </span>
                            )}
                          </div>
                        )}

                        {/* Bottom: Compact Cashflow / Due Chip */}
                        {cell.inCurrentMonth &&
                          (cell.hasOverdue ? (
                            <span className="mochi-cal-cashflow-chip is-expense">
                              ค้างชำระ
                            </span>
                          ) : hasUnpaidDue ? (
                            <span className="mochi-cal-cashflow-chip is-due">
                              ครบกำหนดบิล
                            </span>
                          ) : cell.actualOutflow > 0 ? (
                            <span className="mochi-cal-cashflow-chip is-expense">
                              -฿{cell.actualOutflow.toLocaleString('th-TH')}
                            </span>
                          ) : cell.actualInflow > 0 ? (
                            <span className="mochi-cal-cashflow-chip is-income">
                              +฿{cell.actualInflow.toLocaleString('th-TH')}
                            </span>
                          ) : null)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Day Inspector & Mochi Deco Sticker Pack Sheet */}
      <div
        ref={stickerPackSectionRef}
        style={{
          display: 'grid',
          gridTemplateColumns: showStickerPack
            ? 'repeat(auto-fit, minmax(310px, 1fr))'
            : 'minmax(0, 1fr)',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* Selected Day Inspector Stationery Card */}
        <section
          className="mochi-sidebar-card"
          style={{ padding: '1rem 1.1rem' }}
          aria-label={`รายละเอียดวันที่ ${formatThaiDateAD(selectedDate)}`}
        >
          <span className="mochi-washi mochi-washi-blue mochi-washi-right" aria-hidden="true" />

          {/* Header */}
          <div className="mochi-page-header" style={{ marginBottom: '0.85rem' }}>
            <div>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: 'var(--mochi-pink-deep)',
                }}
              >
                {formatRelativeThaiDate(selectedDate, todayStr)}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <h3 className="mochi-page-title" style={{ margin: 0, fontSize: '1.08rem' }}>
                  {formatThaiDateAD(selectedDate)}
                </h3>
                {selectedDayStickers.length > 0 && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.18rem' }}>
                    {selectedDayStickers.map((sid) => (
                      <MochiSticker key={sid} id={sid} size={24} decorative />
                    ))}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="mochi-btn mochi-btn-primary mochi-btn-sm"
                onClick={() => setIsTaskModalOpen(true)}
              >
                <Plus size={14} />
                <span>เพิ่มแผนละเอียด</span>
              </button>
              <button
                type="button"
                className="mochi-btn mochi-btn-sm"
                onClick={() => openQuickAdd({ date: selectedDate })}
              >
                <Wallet size={14} />
                <span>ลงธุรกรรม</span>
              </button>
            </div>
          </div>

          {/* Quick Inline "+ เพิ่มแผนวันนี้" Bar */}
          <form
            onSubmit={handleQuickAddDayTask}
            style={{
              display: 'flex',
              gap: '0.45rem',
              marginBottom: '1rem',
            }}
          >
            <input
              type="text"
              className="mochi-input"
              value={quickDayTaskTitle}
              onChange={(e) => setQuickDayTaskTitle(e.target.value)}
              placeholder={`+ เพิ่มแผนวันนี้ (${formatThaiDateAD(selectedDate)})...`}
              maxLength={120}
              aria-label="เพิ่มแผนกิจกรรมด่วนสำหรับวันที่เลือก"
            />
            <button
              type="submit"
              className="mochi-btn mochi-btn-soft mochi-btn-sm"
              disabled={isAddingDayTask || !quickDayTaskTitle.trim()}
            >
              <Plus size={14} />
              <span>เพิ่ม</span>
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Section 1: Daily Tasks */}
            <div>
              <div className="mochi-card-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <CalendarCheck2 size={15} color="var(--mochi-pink-accent)" />
                  <span>แผนชีวิตประจำวัน ({dayTasks.length})</span>
                </span>
              </div>

              {dayTasks.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
                  ยังไม่มีแผนกิจกรรมในวันนี้ ลองพิมพ์เพิ่มด้านบนได้เลย
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
                  {dayTasks.map((item) => {
                    const task = taskById.get(item.sourceId);
                    const isCompleted = task ? task.isCompleted : item.status === 'completed';
                    const catMeta = item.lifeCategory
                      ? LIFE_CATEGORY_META[item.lifeCategory]
                      : LIFE_CATEGORY_META.personal;
                    const pillClass = getItemPillClass(item);

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          padding: '0.55rem 0.7rem',
                          borderRadius: '12px',
                          backgroundColor: 'var(--mochi-paper-warm)',
                          border: '1px solid var(--mochi-border)',
                          opacity: isCompleted ? 0.68 : 1,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isCompleted}
                            aria-label={`สลับสถานะ ${item.title}`}
                            className="mochi-priority-check"
                            style={{
                              width: '20px',
                              height: '20px',
                              backgroundColor: isCompleted
                                ? 'var(--mochi-accent-fill)'
                                : 'var(--mochi-paper)',
                              borderColor: isCompleted
                                ? 'var(--mochi-accent-fill)'
                                : 'var(--mochi-pink-accent)',
                            }}
                            onClick={() => {
                              SoundSynthesizer.playClickSound();
                              void togglePlannerTask(item.sourceId);
                            }}
                          >
                            {isCompleted && <Check size={12} strokeWidth={3} />}
                          </button>

                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '0.84rem',
                                fontWeight: 600,
                                color: 'var(--mochi-ink-strong)',
                                textDecoration: isCompleted ? 'line-through' : 'none',
                              }}
                            >
                              {item.time ? `${item.time} · ` : ''}
                              {item.title}
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                marginTop: '0.18rem',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span className={`mochi-pill ${pillClass}`}>{catMeta.label}</span>
                              {item.amount > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.7rem',
                                    color: 'var(--mochi-ink-muted)',
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  คาดใช้ ฿{item.amount.toLocaleString('th-TH')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {item.amount > 0 && !item.linkedTransactionId && (
                          <button
                            type="button"
                            className="mochi-btn mochi-btn-soft mochi-btn-sm"
                            onClick={() => {
                              SoundSynthesizer.playCoinSound();
                              void logPlannerTaskExpense(item.sourceId);
                            }}
                          >
                            <Receipt size={12} />
                            <span>ลงรายจ่าย</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Scheduled Bills & Debt Installments */}
            <div>
              <div className="mochi-card-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <CreditCard size={15} color="var(--mochi-expense)" />
                  <span>บิลประจำ &amp; งวดผ่อนชำระ ({dayCommitments.length})</span>
                </span>
              </div>

              {dayCommitments.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
                  ไม่มีบิลประจำหรืองวดหนี้ครบกำหนดในวันนี้
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {dayCommitments.map((item) => {
                    const statusMeta = getCommitmentStatusMeta(item.status);
                    const isPaid = item.status === 'paid';
                    const isInflow = item.direction === 'inflow';
                    const isBusy = busyItemId === item.id;

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '12px',
                          backgroundColor:
                            item.status === 'overdue'
                              ? 'var(--mochi-expense-bg)'
                              : 'var(--mochi-paper-warm)',
                          border:
                            item.status === 'overdue'
                              ? '1.5px solid var(--mochi-expense)'
                              : '1px solid var(--mochi-border)',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: '1 1 150px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {item.kind === 'debt_due' ? (
                              <CreditCard size={13} color="var(--mochi-expense)" />
                            ) : (
                              <Repeat
                                size={13}
                                color={isInflow ? 'var(--mochi-income)' : 'var(--mochi-warning)'}
                              />
                            )}
                            <span
                              style={{
                                fontSize: '0.84rem',
                                fontWeight: 600,
                                color: 'var(--mochi-ink-strong)',
                              }}
                            >
                              {item.title}
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontSize: '0.67rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '999px',
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
                              }}
                            >
                              {item.status === 'overdue' ? (
                                <AlertOctagon size={10} />
                              ) : isPaid ? (
                                <CheckCircle2 size={10} />
                              ) : (
                                <Clock size={10} />
                              )}
                              {isPaid && isInflow ? 'รับแล้ว' : statusMeta.label}
                            </span>
                          </div>
                          <div
                            className="stat-number"
                            style={{
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              color: isInflow ? 'var(--mochi-income)' : 'var(--mochi-expense)',
                              marginTop: '0.18rem',
                            }}
                          >
                            {isInflow ? '+' : '-'}฿{item.amount.toLocaleString('th-TH')}
                          </div>
                        </div>

                        {!isPaid && (
                          <button
                            type="button"
                            className={`mochi-btn mochi-btn-sm ${
                              isInflow ? 'mochi-btn-blue' : 'mochi-btn-primary'
                            }`.trim()}
                            disabled={isBusy}
                            onClick={() => void handleMarkCommitmentPaid(item)}
                          >
                            <CheckCircle2 size={13} />
                            <span>{isInflow ? 'บันทึกรับแล้ว' : 'บันทึกจ่ายแล้ว'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 3: Actual Transactions */}
            <div>
              <div className="mochi-card-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Receipt size={15} color="var(--mochi-income)" />
                  <span>ธุรกรรมที่บันทึกแล้ว ({dayTransactions.length})</span>
                </span>
              </div>

              {dayTransactions.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
                  ยังไม่มีธุรกรรมที่บันทึกไว้ในวันนี้
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                  {dayTransactions.map((tx) => {
                    const isInflow = tx.direction === 'inflow';
                    return (
                      <div
                        key={tx.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          padding: '0.5rem 0.7rem',
                          borderRadius: '10px',
                          backgroundColor: 'var(--mochi-paper-warm)',
                          border: '1px solid var(--mochi-border)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              color: 'var(--mochi-ink-strong)',
                            }}
                          >
                            {tx.title}
                          </div>
                          {tx.categoryName && (
                            <div style={{ fontSize: '0.7rem', color: 'var(--mochi-ink-muted)' }}>
                              {tx.categoryName}
                            </div>
                          )}
                        </div>
                        <span
                          className="stat-number"
                          style={{
                            fontSize: '0.84rem',
                            fontWeight: 700,
                            color: isInflow ? 'var(--mochi-income)' : 'var(--mochi-expense)',
                            flexShrink: 0,
                          }}
                        >
                          {isInflow ? '+' : '-'}฿{tx.amount.toLocaleString('th-TH')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Adorable Daily Deco Sticker Pack Sheet (right beside Day Inspector) */}
        {showStickerPack && (
          <MochiStickerPackSheet
            selectedStickers={selectedDayStickers}
            selectedDateLabel={formatThaiDateAD(selectedDate)}
            maxPerDay={MAX_STICKERS_PER_DAY}
            onToggleSticker={handleToggleStickerOnSelectedDay}
            onClearDay={handleClearStickersOnSelectedDay}
          />
        )}
      </div>

      {/* Add Task for Selected Day Modal */}
      <PlannerTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        defaultDate={selectedDate}
      />
    </div>
  );
};

export default CashflowCalendarPanel;
