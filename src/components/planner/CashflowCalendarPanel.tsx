'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertOctagon,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Repeat,
  SmilePlus,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { Modal } from '../ui/Modal';
import {
  isMochiStickerKey,
  MOCHI_STICKER_DND_MIME,
  MochiSticker,
  MochiStickerPackSheet,
} from './MochiStickers';
import {
  getPlacedStickersForDate,
  InteractiveStickerLayer,
} from './InteractiveStickerLayer';
import { LIFE_CATEGORY_META, PlannerTaskModal } from './PlannerTaskModal';
import {
  CalendarDayCell,
  LifeCategory,
  MAX_MONTH_STICKERS,
  MAX_PLACED_STICKERS_PER_DAY,
  MochiStickerId,
  MonthlyCashflowCalendar,
  PLACED_STICKER_BOUNDS,
  PlannedCashflowItem,
  PlannedItemStatus,
} from '../../types/planner';
import {
  getCurrentMonthString,
  parseLocalDate,
  stepMonth,
} from '../../utils/dateUtils';

const MONTH_TABS = [
  { num: 1, shortTh: 'ม.ค.', fullTh: 'มกราคม', shortEn: 'Jan', fullEn: 'January' },
  { num: 2, shortTh: 'ก.พ.', fullTh: 'กุมภาพันธ์', shortEn: 'Feb', fullEn: 'February' },
  { num: 3, shortTh: 'มี.ค.', fullTh: 'มีนาคม', shortEn: 'Mar', fullEn: 'March' },
  { num: 4, shortTh: 'เม.ย.', fullTh: 'เมษายน', shortEn: 'Apr', fullEn: 'April' },
  { num: 5, shortTh: 'พ.ค.', fullTh: 'พฤษภาคม', shortEn: 'May', fullEn: 'May' },
  { num: 6, shortTh: 'มิ.ย.', fullTh: 'มิถุนายน', shortEn: 'Jun', fullEn: 'June' },
  { num: 7, shortTh: 'ก.ค.', fullTh: 'กรกฎาคม', shortEn: 'Jul', fullEn: 'July' },
  { num: 8, shortTh: 'ส.ค.', fullTh: 'สิงหาคม', shortEn: 'Aug', fullEn: 'August' },
  { num: 9, shortTh: 'ก.ย.', fullTh: 'กันยายน', shortEn: 'Sep', fullEn: 'September' },
  { num: 10, shortTh: 'ต.ค.', fullTh: 'ตุลาคม', shortEn: 'Oct', fullEn: 'October' },
  { num: 11, shortTh: 'พ.ย.', fullTh: 'พฤศจิกายน', shortEn: 'Nov', fullEn: 'November' },
  { num: 12, shortTh: 'ธ.ค.', fullTh: 'ธันวาคม', shortEn: 'Dec', fullEn: 'December' },
] as const;

const WEEKDAYS_MON_TH = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'] as const;
const WEEKDAYS_SUN_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;
const WEEKDAYS_MON_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const WEEKDAYS_SUN_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const FULL_WIDTH_STORAGE_KEY = 'cpk_mochi_cal_full_width_v1';
const MAX_VISIBLE_PILLS = 4;

// ============================================================================
// SSR-Safe External Store for Calendar Full-Width Preference
// ============================================================================
const prefListeners = new Set<() => void>();

function emitPrefChange(): void {
  prefListeners.forEach((listener) => listener());
}

function subscribeCalendarPrefs(listener: () => void): () => void {
  prefListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      prefListeners.delete(listener);
    };
  }
  const handleStorage = (e: StorageEvent) => {
    if (e.key === FULL_WIDTH_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    prefListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function getStoredFullWidth(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(FULL_WIDTH_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function setStoredFullWidth(nextValue: boolean): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FULL_WIDTH_STORAGE_KEY, nextValue ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }
  emitPrefChange();
}

// SSR-Safe viewport media query store for >= 1320px docked sticker panel default
function subscribeWideDesktop(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(min-width: 1320px)');
  mq.addEventListener('change', listener);
  return () => {
    mq.removeEventListener('change', listener);
  };
}

function getWideDesktopSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(min-width: 1320px)').matches;
}

interface ActiveDragSticker {
  stickerId: MochiStickerId;
  clientX: number;
  clientY: number;
  isOverNotebook: boolean;
  target: 'notebook' | 'modal';
}

function getCommitmentStatusMeta(status: PlannedItemStatus, isEn: boolean) {
  switch (status) {
    case 'paid':
    case 'completed':
      return {
        label: isEn ? 'Paid' : 'จ่ายแล้ว',
        color: 'var(--mochi-income)',
        bg: 'var(--mochi-income-bg)',
      };
    case 'overdue':
      return {
        label: isEn ? 'Overdue' : 'เลยกำหนด',
        color: 'var(--mochi-expense)',
        bg: 'var(--mochi-expense-bg)',
      };
    case 'due_today':
      return {
        label: isEn ? 'Due Today' : 'ครบกำหนดวันนี้',
        color: 'var(--mochi-warning)',
        bg: 'var(--mochi-warning-bg)',
      };
    default:
      return {
        label: isEn ? 'Upcoming' : 'กำลังจะถึง',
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

type StickerSelectionState =
  | { kind: 'id'; date: string; instanceId: string }
  | { kind: 'latest'; date: string; prevCount: number }
  | null;

type MonthStickerSelectionState =
  | { kind: 'id'; month: string; instanceId: string }
  | { kind: 'latest'; month: string; prevCount: number }
  | null;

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
    addPlacedSticker,
    updatePlacedSticker,
    removePlacedSticker,
    clearDayStickers,
    addMonthSticker,
    updateMonthSticker,
    removeMonthSticker,
    clearMonthStickers,
    addTransaction,
    recordDebtPayment,
    addPlannerTask,
    togglePlannerTask,
    logPlannerTaskExpense,
    openQuickAdd,
  } = useFinance();
  const { isEn, t, bi, formatDate, formatMonth, formatRelativeDate } = useTranslation();

  const isFullWidth = useSyncExternalStore(
    subscribeCalendarPrefs,
    getStoredFullWidth,
    () => false
  );
  const isWideDesktop = useSyncExternalStore(
    subscribeWideDesktop,
    getWideDesktopSnapshot,
    () => false
  );

  const currentMonth = getCurrentMonthString();
  const [selectedDateState, setSelectedDateState] = useState<string | null>(null);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [taskModalDate, setTaskModalDate] = useState<string | null>(null);
  const [isMobileYearPickerOpen, setIsMobileYearPickerOpen] = useState<boolean>(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [stickerPackOverride, setStickerPackOverride] = useState<boolean | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  const showStickerPack = stickerPackOverride ?? isWideDesktop;

  // Page-wide free-form month stickers + legacy per-day sticker selection
  const [monthStickerSelection, setMonthStickerSelection] =
    useState<MonthStickerSelectionState>(null);
  const [stickerSelection, setStickerSelection] = useState<StickerSelectionState>(null);
  const [isNotebookDropTarget, setIsNotebookDropTarget] = useState<boolean>(false);
  const [isModalStageDropTarget, setIsModalStageDropTarget] = useState<boolean>(false);
  const [activeDragSticker, setActiveDragSticker] = useState<ActiveDragSticker | null>(null);

  // Inline quick task add inside a specific calendar cell
  const [inlineQuickAddDate, setInlineQuickAddDate] = useState<string | null>(null);
  const [inlineQuickTitle, setInlineQuickTitle] = useState<string>('');
  const [isAddingInlineTask, setIsAddingInlineTask] = useState<boolean>(false);

  // Left-page Priorities input
  const [newPriorityText, setNewPriorityText] = useState('');

  // Expanded Modal quick task add
  const [quickDayTaskTitle, setQuickDayTaskTitle] = useState('');
  const [isAddingDayTask, setIsAddingDayTask] = useState(false);

  // Month-keyed drafts for Memo & Quote (avoids setState-in-effect)
  const [memoDraft, setMemoDraft] = useState<{ month: string; value: string } | null>(null);
  const [quoteDraft, setQuoteDraft] = useState<{ month: string; value: string } | null>(null);
  const memoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stickerDockRef = useRef<HTMLDivElement | null>(null);
  const notebookRef = useRef<HTMLDivElement | null>(null);
  const modalStageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const selectedYear = Number.parseInt(selectedMonth.slice(0, 4), 10);
  const selectedMonthNum = Number.parseInt(selectedMonth.slice(5, 7), 10);
  const activeMonthMeta = MONTH_TABS[selectedMonthNum - 1] ?? MONTH_TABS[0];
  const activeMonthFullLabel = isEn ? activeMonthMeta.fullEn : activeMonthMeta.fullTh;
  const weekStartsOnMonday = plannerJournal.weekStartsOnMonday;
  const weekdayHeaders = weekStartsOnMonday
    ? isEn
      ? WEEKDAYS_MON_EN
      : WEEKDAYS_MON_TH
    : isEn
      ? WEEKDAYS_SUN_EN
      : WEEKDAYS_SUN_TH;

  const monthStickers = useMemo(
    () => plannerJournal.monthStickers?.[selectedMonth] ?? [],
    [plannerJournal.monthStickers, selectedMonth]
  );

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
      setMonthStickerSelection(null);
      setStickerSelection(null);
      setInlineQuickAddDate(null);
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

  // Resolve currently selected page-wide month sticker cleanly without useEffect
  const resolvedSelectedMonthStickerId = useMemo<string | null>(() => {
    if (!monthStickerSelection || monthStickerSelection.month !== selectedMonth) return null;
    if (monthStickerSelection.kind === 'id') {
      return monthStickers.some((s) => s.instanceId === monthStickerSelection.instanceId)
        ? monthStickerSelection.instanceId
        : null;
    }
    if (monthStickers.length > monthStickerSelection.prevCount) {
      return monthStickers[monthStickers.length - 1]?.instanceId ?? null;
    }
    return null;
  }, [monthStickerSelection, selectedMonth, monthStickers]);

  // Resolve currently selected legacy/modal day sticker cleanly without useEffect
  const resolvedSelectedSticker = useMemo<{ date: string; instanceId: string } | null>(() => {
    if (!stickerSelection) return null;
    const list = getPlacedStickersForDate(plannerJournal, stickerSelection.date);
    if (stickerSelection.kind === 'id') {
      const exists = list.some((s) => s.instanceId === stickerSelection.instanceId);
      return exists ? { date: stickerSelection.date, instanceId: stickerSelection.instanceId } : null;
    }
    if (list.length > stickerSelection.prevCount) {
      const newest = list[list.length - 1];
      return newest ? { date: stickerSelection.date, instanceId: newest.instanceId } : null;
    }
    return null;
  }, [stickerSelection, plannerJournal]);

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
    for (const [mKey, list] of Object.entries(plannerJournal.monthStickers ?? {})) {
      if (mKey.startsWith(yearPrefix) && list.length > 0) {
        set.add(Number.parseInt(mKey.slice(5, 7), 10));
      }
    }
    for (const [dKey, list] of Object.entries(plannerJournal.dayStickers)) {
      if (dKey.startsWith(yearPrefix) && list.length > 0) {
        set.add(Number.parseInt(dKey.slice(5, 7), 10));
      }
    }
    for (const [dKey, list] of Object.entries(plannerJournal.placedStickers)) {
      if (dKey.startsWith(yearPrefix) && list.length > 0) {
        set.add(Number.parseInt(dKey.slice(5, 7), 10));
      }
    }
    return set;
  }, [
    selectedYear,
    plannerTasks,
    plannerJournal.monthlyNotes,
    plannerJournal.monthStickers,
    plannerJournal.dayStickers,
    plannerJournal.placedStickers,
  ]);

  const cellByDate = useMemo(() => {
    const map = new Map<string, CalendarDayCell>();
    for (const day of calendar.days) {
      map.set(day.date, day);
    }
    for (const cell of gridCells) {
      if (!map.has(cell.date)) {
        map.set(cell.date, cell);
      }
    }
    return map;
  }, [calendar.days, gridCells]);

  const expandedCell = expandedDate ? cellByDate.get(expandedDate) : undefined;
  const expandedPlacedStickers = useMemo(
    () => (expandedDate ? getPlacedStickersForDate(plannerJournal, expandedDate) : []),
    [plannerJournal, expandedDate]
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

  const handleQuickAddTaskForDate = async (
    e: React.FormEvent,
    targetDate: string,
    title: string,
    onSuccess: () => void,
    setBusy: (b: boolean) => void
  ) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setBusy(true);
    SoundSynthesizer.playClickSound();
    try {
      const ok = await addPlannerTask({
        title: trimmed,
        date: targetDate,
        lifeCategory: 'personal',
        priority: 'medium',
        isCompleted: false,
      });
      if (ok) {
        onSuccess();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMarkCommitmentPaid = async (item: PlannedCashflowItem) => {
    if (item.status === 'paid') return;
    setBusyItemId(item.id);
    SoundSynthesizer.playCoinSound();

    try {
      if (item.kind === 'debt_due') {
        const targetMonth = item.date.length >= 7 ? item.date.slice(0, 7) : selectedMonth;
        await recordDebtPayment(item.sourceId, item.amount, true, targetMonth);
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
    setMonthStickerSelection(null);
    setStickerSelection(null);
    if (!cell.inCurrentMonth) {
      const cellMonth = cell.date.slice(0, 7);
      navigateToMonth(cellMonth);
    }
    setSelectedDateState(cell.date);
  };

  const handlePlaceMonthSticker = useCallback(
    (
      stickerId: MochiStickerId,
      initial?: { x?: number; y?: number; scale?: number; rotation?: number }
    ) => {
      const prevCount = monthStickers.length;
      SoundSynthesizer.playClickSound();
      const ok = addMonthSticker(selectedMonth, stickerId, initial);
      if (ok) {
        setStickerSelection(null);
        setMonthStickerSelection({ kind: 'latest', month: selectedMonth, prevCount });
      }
    },
    [monthStickers.length, selectedMonth, addMonthSticker]
  );

  const handleClearCurrentMonthStickers = () => {
    SoundSynthesizer.playClickSound();
    setMonthStickerSelection(null);
    clearMonthStickers(selectedMonth);
  };

  const handlePlaceStickerOnDate = useCallback(
    (
      targetDate: string,
      stickerId: MochiStickerId,
      initial?: { x: number; y: number; scale?: number; rotation?: number }
    ) => {
      const prevCount = getPlacedStickersForDate(plannerJournal, targetDate).length;
      SoundSynthesizer.playClickSound();
      const ok = addPlacedSticker(targetDate, stickerId, initial);
      if (ok) {
        setStickerSelection({ kind: 'latest', date: targetDate, prevCount });
      }
    },
    [plannerJournal, addPlacedSticker]
  );

  const handleClearStickersForDate = (targetDate: string) => {
    SoundSynthesizer.playClickSound();
    setStickerSelection(null);
    clearDayStickers(targetDate);
  };

  const handleToggleStickerPanel = () => {
    SoundSynthesizer.playClickSound();
    const next = !showStickerPack;
    setStickerPackOverride(next);
    if (next && isWideDesktop) {
      window.requestAnimationFrame(() => {
        stickerDockRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    }
  };

  // Custom Pointer-Event Drag Ghost (works across iPadOS Touch, Apple Pencil, and Desktop Mouse)
  const isPointInRect = (x: number, y: number, rect: DOMRect | undefined): boolean => {
    if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  };

  const handleStartPointerDrag = useCallback(
    (
      stickerId: MochiStickerId,
      clientX: number,
      clientY: number,
      target: 'notebook' | 'modal'
    ) => {
      const targetEl = target === 'modal' ? modalStageRef.current : notebookRef.current;
      const isOver = isPointInRect(clientX, clientY, targetEl?.getBoundingClientRect());
      setActiveDragSticker({
        stickerId,
        clientX,
        clientY,
        isOverNotebook: isOver,
        target,
      });
    },
    []
  );

  const activeDragMeta = activeDragSticker
    ? { stickerId: activeDragSticker.stickerId, target: activeDragSticker.target }
    : null;
  const activeDragStickerId = activeDragMeta?.stickerId ?? null;
  const activeDragTarget = activeDragMeta?.target ?? null;

  useEffect(() => {
    if (!activeDragStickerId || !activeDragTarget) return;

    const getTargetEl = () =>
      activeDragTarget === 'modal' ? modalStageRef.current : notebookRef.current;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = getTargetEl()?.getBoundingClientRect();
      const isOver = isPointInRect(e.clientX, e.clientY, rect);
      setActiveDragSticker((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              isOverNotebook: isOver,
            }
          : null
      );
    };

    const handleTouchMove = (e: TouchEvent) => {
      // Prevent iPadOS Safari page scrolling while dragging a ghost sticker
      e.preventDefault();
    };

    const handlePointerUp = (e: PointerEvent) => {
      const rect = getTargetEl()?.getBoundingClientRect();
      if (rect && isPointInRect(e.clientX, e.clientY, rect)) {
        const rawX = ((e.clientX - rect.left) / rect.width) * 100;
        const rawY = ((e.clientY - rect.top) / rect.height) * 100;

        if (activeDragTarget === 'notebook') {
          const x = Math.min(
            PLACED_STICKER_BOUNDS.MAX_X,
            Math.max(PLACED_STICKER_BOUNDS.MIN_X, Math.round(rawX * 10) / 10)
          );
          const y = Math.min(
            PLACED_STICKER_BOUNDS.MAX_Y,
            Math.max(PLACED_STICKER_BOUNDS.MIN_Y, Math.round(rawY * 10) / 10)
          );
          handlePlaceMonthSticker(activeDragStickerId, { x, y, scale: 1.2, rotation: 0 });
          if (typeof window !== 'undefined' && window.innerWidth < 1320) {
            setStickerPackOverride(false);
          }
        } else if (activeDragTarget === 'modal' && expandedDate) {
          const x = Math.min(94, Math.max(6, Math.round(rawX * 10) / 10));
          const y = Math.min(90, Math.max(12, Math.round(rawY * 10) / 10));
          handlePlaceStickerOnDate(expandedDate, activeDragStickerId, {
            x,
            y,
            scale: 1,
            rotation: 0,
          });
        }
      }
      setActiveDragSticker(null);
    };

    const handlePointerCancel = () => {
      setActiveDragSticker(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [
    activeDragStickerId,
    activeDragTarget,
    expandedDate,
    handlePlaceMonthSticker,
    handlePlaceStickerOnDate,
  ]);

  // Drag-and-Drop Handlers for the Entire Page-Wide Notebook & Expanded Day Stage
  const hasStickerDragPayload = (e: React.DragEvent): boolean => {
    const types = Array.from(e.dataTransfer.types);
    return types.includes(MOCHI_STICKER_DND_MIME) || types.includes('text/plain');
  };

  const extractDroppedStickerId = (e: React.DragEvent): MochiStickerId | null => {
    const raw =
      e.dataTransfer.getData(MOCHI_STICKER_DND_MIME) ||
      e.dataTransfer.getData('text/plain');
    const trimmed = raw.trim();
    return isMochiStickerKey(trimmed) ? trimmed : null;
  };

  const handleNotebookDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasStickerDragPayload(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isNotebookDropTarget) {
      setIsNotebookDropTarget(true);
    }
  };

  const handleNotebookDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsNotebookDropTarget(false);
  };

  const handleNotebookDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasStickerDragPayload(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setIsNotebookDropTarget(false);

    const stickerId = extractDroppedStickerId(e);
    if (!stickerId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 100 : 50;
    const rawY = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 100 : 50;
    const x = Math.min(
      PLACED_STICKER_BOUNDS.MAX_X,
      Math.max(PLACED_STICKER_BOUNDS.MIN_X, Math.round(rawX * 10) / 10)
    );
    const y = Math.min(
      PLACED_STICKER_BOUNDS.MAX_Y,
      Math.max(PLACED_STICKER_BOUNDS.MIN_Y, Math.round(rawY * 10) / 10)
    );

    handlePlaceMonthSticker(stickerId, { x, y, scale: 1.2, rotation: 0 });
  };

  const handleModalStageDrop = (e: React.DragEvent<HTMLDivElement>, targetDate: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsModalStageDropTarget(false);

    const stickerId = extractDroppedStickerId(e);
    if (!stickerId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 100 : 50;
    const rawY = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 100 : 50;
    const x = Math.min(94, Math.max(6, Math.round(rawX * 10) / 10));
    const y = Math.min(90, Math.max(12, Math.round(rawY * 10) / 10));

    handlePlaceStickerOnDate(targetDate, stickerId, { x, y, scale: 1, rotation: 0 });
  };

  // Reusable renderer for Day Tasks / Commitments / Actual Transactions
  const renderDayDetailsList = (targetCell: CalendarDayCell | undefined) => {
    const items = targetCell?.items ?? [];
    const tasks = items.filter((item) => item.kind === 'daily_task');
    const commitments = items.filter(
      (item) =>
        item.kind === 'debt_due' ||
        item.kind === 'recurring_expense' ||
        item.kind === 'recurring_income'
    );
    const transactions = items.filter((item) => item.kind === 'actual_transaction');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Section 1: Daily Tasks */}
        <div>
          <div className="mochi-card-heading">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <CalendarCheck2 size={15} color="var(--mochi-pink-accent)" />
              <span>
                {bi('แผนชีวิตประจำวัน', 'Daily Tasks')} ({tasks.length})
              </span>
            </span>
          </div>

          {tasks.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              {bi(
                'ยังไม่มีแผนกิจกรรมในวันนี้ ลองพิมพ์เพิ่มด้านบนได้เลย',
                'No tasks planned for this day. Add one above!'
              )}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
              {tasks.map((item) => {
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
                        aria-label={bi(`สลับสถานะ ${item.title}`, `Toggle ${item.title}`)}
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
                          <span className={`mochi-pill ${pillClass}`}>
                            {isEn ? catMeta.labelEn : catMeta.label}
                          </span>
                          {item.amount > 0 && (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: item.direction === 'inflow' ? 700 : 500,
                                color:
                                  item.direction === 'inflow'
                                    ? 'var(--mochi-income)'
                                    : 'var(--mochi-ink-muted)',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {item.direction === 'inflow'
                                ? `${bi('คาดรับ', 'Est. In')} +฿${item.amount.toLocaleString('th-TH')}`
                                : `${bi('คาดใช้', 'Est.')} -฿${item.amount.toLocaleString('th-TH')}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {item.amount > 0 && !item.linkedTransactionId && (
                      <button
                        type="button"
                        className="mochi-btn mochi-btn-soft mochi-btn-sm"
                        style={
                          item.direction === 'inflow'
                            ? {
                                backgroundColor: 'var(--mochi-income-bg)',
                                color: 'var(--mochi-income)',
                                borderColor: 'var(--mochi-mint)',
                              }
                            : undefined
                        }
                        onClick={() => {
                          SoundSynthesizer.playCoinSound();
                          void logPlannerTaskExpense(item.sourceId);
                        }}
                      >
                        <Receipt size={12} />
                        <span>
                          {item.direction === 'inflow'
                            ? bi('ลงรายรับ', 'Log Income')
                            : bi('ลงรายจ่าย', 'Log Expense')}
                        </span>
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
              <span>
                {bi('บิลประจำ & งวดผ่อนชำระ', 'Scheduled Bills & Installments')} ({commitments.length})
              </span>
            </span>
          </div>

          {commitments.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              {bi(
                'ไม่มีบิลประจำหรืองวดหนี้ครบกำหนดในวันนี้',
                'No recurring bills or installments due on this day'
              )}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {commitments.map((item) => {
                const statusMeta = getCommitmentStatusMeta(item.status, isEn);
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
                          {isPaid && isInflow ? bi('รับแล้ว', 'Received') : statusMeta.label}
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
                        <span>
                          {isInflow
                            ? bi('บันทึกรับแล้ว', 'Mark Received')
                            : bi('บันทึกจ่ายแล้ว', 'Mark Paid')}
                        </span>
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
              <span>
                {bi('ธุรกรรมที่บันทึกแล้ว', 'Recorded Transactions')} ({transactions.length})
              </span>
            </span>
          </div>

          {transactions.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              {bi('ยังไม่มีธุรกรรมที่บันทึกไว้ในวันนี้', 'No transactions recorded on this day')}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
              {transactions.map((tx) => {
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
    );
  };

  const selectedDayCell = useMemo(
    () => calendar.days.find((d) => d.date === selectedDate),
    [calendar.days, selectedDate]
  );

  const selectedDayStickers = useMemo(
    () => getPlacedStickersForDate(plannerJournal, selectedDate),
    [plannerJournal, selectedDate]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
      {/* =====================================================================
          MOBILE (< 768px): Clean Spiral Stationery Calendar + Selected Day Agenda
          ===================================================================== */}
      <div className="tt-mcal-shell" data-testid="mobile-spiral-calendar">
        {/* Spiral Stationery Calendar Card */}
        <section className="tt-mcal-card" aria-label={bi('ปฏิทินรายเดือน', 'Monthly calendar')}>
          {/* Pastel Header Banner with Binder Rings */}
          <div className="tt-mcal-header">
            <button
              type="button"
              className="tt-mcal-nav-btn"
              aria-label={bi('เดือนก่อนหน้า', 'Previous month')}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                if (isMobileYearPickerOpen) {
                  navigateToMonth(`${selectedYear - 1}-${String(selectedMonthNum).padStart(2, '0')}`);
                } else {
                  navigateToMonth(stepMonth(selectedMonth, -1));
                }
              }}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="tt-mcal-month-trigger"
              aria-expanded={isMobileYearPickerOpen}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setIsMobileYearPickerOpen((prev) => !prev);
              }}
            >
              <span>
                {isMobileYearPickerOpen
                  ? `${selectedYear}`
                  : `${activeMonthFullLabel} ${selectedYear}`}
              </span>
            </button>

            <button
              type="button"
              className="tt-mcal-nav-btn"
              aria-label={bi('เดือนถัดไป', 'Next month')}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                if (isMobileYearPickerOpen) {
                  navigateToMonth(`${selectedYear + 1}-${String(selectedMonthNum).padStart(2, '0')}`);
                } else {
                  navigateToMonth(stepMonth(selectedMonth, 1));
                }
              }}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>

            {/* Cute Stationery Spiral Binder Notches */}
            <div className="tt-mcal-rings" aria-hidden="true">
              <span className="tt-mcal-ring" />
              <span className="tt-mcal-ring" />
              <span className="tt-mcal-ring" />
              <span className="tt-mcal-ring" />
              <span className="tt-mcal-ring" />
              <span className="tt-mcal-ring" />
            </div>
          </div>

          {/* Body: Either 12-Month Year Grid OR 7-Column Clean Day Grid */}
          {isMobileYearPickerOpen ? (
            <div className="tt-mcal-year-grid" role="grid" aria-label={bi('เลือกเดือน', 'Select month')}>
              {MONTH_TABS.map((m) => {
                const isActive = m.num === selectedMonthNum;
                const hasActivity = activeMonthsInYear.has(m.num);
                const targetKey = `${selectedYear}-${String(m.num).padStart(2, '0')}`;
                return (
                  <button
                    key={m.num}
                    type="button"
                    className={`tt-mcal-year-cell ${isActive ? 'is-active' : ''}`.trim()}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      navigateToMonth(targetKey);
                      setIsMobileYearPickerOpen(false);
                    }}
                  >
                    <span>{isEn ? m.shortEn : m.shortTh}</span>
                    {hasActivity && <span className="tt-mcal-year-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="tt-mcal-body">
              {/* Weekday Row */}
              <div className="tt-mcal-weekdays">
                {weekdayHeaders.map((wd) => (
                  <span key={wd} className="tt-mcal-weekday">
                    {wd}
                  </span>
                ))}
              </div>

              {/* Clean Spacious Day Grid */}
              <div className="tt-mcal-days">
                {gridCells.map((cell) => {
                  const isSelected = cell.date === selectedDate;
                  const hasIncome = cell.actualInflow > 0 || cell.plannedInflow > 0;
                  const hasExpense = cell.actualOutflow > 0 || cell.hasDebtDue;
                  const hasTask = cell.taskCount > 0;
                  const hasReminder = cell.hasOverdue || cell.hasDebtDue;
                  const dayStickers = getPlacedStickersForDate(plannerJournal, cell.date);

                  let toneClass = '';
                  if (cell.inCurrentMonth && !isSelected) {
                    if (hasIncome && hasExpense) toneClass = 'is-mixed';
                    else if (hasExpense) toneClass = 'is-expense';
                    else if (hasIncome) toneClass = 'is-income';
                    else if (hasTask) toneClass = 'is-task';
                  }

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      className={`tt-mcal-day-btn ${cell.inCurrentMonth ? '' : 'is-outside'}`.trim()}
                      aria-label={formatDate(cell.date)}
                      aria-pressed={isSelected}
                      onClick={() => {
                        SoundSynthesizer.playClickSound();
                        if (!cell.inCurrentMonth) {
                          navigateToMonth(cell.date.slice(0, 7));
                        }
                        setSelectedDateState(cell.date);
                      }}
                    >
                      <span
                        className={`tt-mcal-day-chip ${cell.isToday ? 'is-today' : ''} ${
                          isSelected ? 'is-selected' : ''
                        } ${toneClass}`.trim()}
                      >
                        <span className="stat-number">{cell.dayOfMonth}</span>
                        {hasReminder && cell.inCurrentMonth && (
                          <span className="tt-mcal-reminder-dot" aria-hidden="true" />
                        )}
                      </span>

                      {dayStickers.length > 0 && cell.inCurrentMonth && (
                        <span className="tt-mcal-mini-sticker" aria-hidden="true">
                          <MochiSticker id={dayStickers[0].stickerId} size={14} decorative />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Compact Legend + Today Jump */}
              <div className="tt-mcal-legend">
                <div className="tt-mcal-legend-dots">
                  <span className="tt-mcal-legend-item">
                    <i style={{ backgroundColor: 'var(--mochi-income-bg)', border: '1px solid var(--mochi-income)' }} />
                    {bi('รายรับ', 'Income')}
                  </span>
                  <span className="tt-mcal-legend-item">
                    <i
                      style={{
                        backgroundColor:
                          'color-mix(in srgb, var(--mochi-pink-soft) 52%, var(--mochi-pink-accent) 48%)',
                        border: '1px solid var(--mochi-pink-accent)',
                      }}
                    />
                    {bi('รายจ่าย/บิล', 'Expense')}
                  </span>
                  <span className="tt-mcal-legend-item">
                    <i style={{ backgroundColor: 'var(--mochi-butter)', border: '1px solid var(--mochi-butter-ink)' }} />
                    {bi('แผนงาน', 'Task')}
                  </span>
                </div>
                {selectedDate !== todayStr && (
                  <button
                    type="button"
                    className="tt-mcal-today-link"
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      navigateToMonth(currentMonth);
                      setSelectedDateState(todayStr);
                    }}
                  >
                    {bi('วันนี้', 'Today')}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Selected Day Clean Agenda Card (Right below calendar, like reference!) */}
        <section className="tt-mcal-agenda" aria-label={bi('รายการประจำวันที่เลือก', 'Selected day agenda')}>
          {/* Selected Date Header + Cashflow Pills + Sticker Studio Button */}
          <div className="tt-mcal-agenda-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0 }}>
              <h3 className="tt-mcal-agenda-title">
                {formatRelativeDate(selectedDate, todayStr)} · {formatDate(selectedDate)}
              </h3>
              {(selectedDayCell?.actualInflow ?? 0) > 0 && (
                <span className="mochi-cal-cashflow-chip is-income" style={{ width: 'auto', padding: '0.12rem 0.48rem' }}>
                  +฿{Math.round(selectedDayCell!.actualInflow).toLocaleString('th-TH')}
                </span>
              )}
              {(selectedDayCell?.actualOutflow ?? 0) > 0 && (
                <span className="mochi-cal-cashflow-chip is-expense" style={{ width: 'auto', padding: '0.12rem 0.48rem' }}>
                  -฿{Math.round(selectedDayCell!.actualOutflow).toLocaleString('th-TH')}
                </span>
              )}
            </div>

            <button
              type="button"
              className="mochi-btn mochi-btn-soft mochi-btn-sm"
              style={{ flexShrink: 0 }}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setExpandedDate(selectedDate);
              }}
              aria-label={bi('ตกแต่งสติกเกอร์และขยายวัน', 'Stickers and day details')}
            >
              <SmilePlus size={14} aria-hidden="true" />
              <span>{selectedDayStickers.length > 0 ? `${selectedDayStickers.length}` : bi('สติกเกอร์', 'Stickers')}</span>
            </button>
          </div>

          {/* Clean Agenda Rows */}
          {(() => {
            const dayItems = selectedDayCell?.items ?? [];
            const dayTasks = dayItems.filter((it) => it.kind === 'daily_task');
            const dayBills = dayItems.filter(
              (it) =>
                it.kind === 'debt_due' ||
                it.kind === 'recurring_expense' ||
                it.kind === 'recurring_income'
            );
            const dayTxs = dayItems.filter((it) => it.kind === 'actual_transaction');
            const hasAny = dayTasks.length > 0 || dayBills.length > 0 || dayTxs.length > 0;

            if (!hasAny) {
              return (
                <p className="tt-mcal-agenda-empty">
                  {bi('ยังไม่มีรายการในวันนี้', 'No items for this day')}
                </p>
              );
            }

            return (
              <div className="tt-mcal-agenda-list">
                {/* Bills & Installments */}
                {dayBills.map((item) => {
                  const isPaid = item.status === 'paid';
                  const isInflow = item.direction === 'inflow';
                  const isBusy = busyItemId === item.id;
                  return (
                    <div key={item.id} className="tt-mcal-agenda-row">
                      <span
                        className="tt-mcal-row-pill-dot"
                        style={{
                          backgroundColor: isPaid
                            ? 'var(--mochi-mint)'
                            : item.status === 'overdue'
                              ? 'var(--mochi-expense)'
                              : 'var(--mochi-pink-accent)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="tt-mcal-row-text">
                        <span className={`tt-mcal-row-title ${isPaid ? 'is-done' : ''}`.trim()}>
                          {item.title}
                        </span>
                        <span
                          className="stat-number"
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: isInflow ? 'var(--mochi-income)' : 'var(--mochi-expense)',
                          }}
                        >
                          {isInflow ? '+' : '-'}฿{item.amount.toLocaleString('th-TH')}
                        </span>
                      </div>
                      {!isPaid && (
                        <button
                          type="button"
                          className="mochi-btn mochi-btn-soft mochi-btn-sm"
                          disabled={isBusy}
                          onClick={() => void handleMarkCommitmentPaid(item)}
                        >
                          {isInflow ? bi('รับแล้ว', 'Got it') : bi('จ่ายแล้ว', 'Paid')}
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Daily Planner Tasks with Reference-Style Toggle Switch */}
                {dayTasks.map((item) => {
                  const task = taskById.get(item.sourceId);
                  const isDone = task ? task.isCompleted : item.status === 'completed';
                  return (
                    <div key={item.id} className="tt-mcal-agenda-row">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isDone}
                        aria-label={item.title}
                        className={`tt-mcal-toggle-pill ${isDone ? 'is-done' : ''}`.trim()}
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          void togglePlannerTask(item.sourceId);
                        }}
                      >
                        <span className="tt-mcal-toggle-knob" />
                      </button>

                      <div className="tt-mcal-row-text">
                        <span className={`tt-mcal-row-title ${isDone ? 'is-done' : ''}`.trim()}>
                          {item.title}
                          {item.time ? ` (${item.time})` : ''}
                        </span>
                        {item.amount > 0 && (
                          <span
                            className="stat-number"
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color:
                                item.direction === 'inflow'
                                  ? 'var(--mochi-income)'
                                  : 'var(--mochi-ink-soft)',
                            }}
                          >
                            {item.direction === 'inflow' ? '+' : '-'}฿
                            {item.amount.toLocaleString('th-TH')}
                          </span>
                        )}
                      </div>

                      {item.amount > 0 && !item.linkedTransactionId && (
                        <button
                          type="button"
                          className="mochi-btn mochi-btn-soft mochi-btn-sm"
                          style={
                            item.direction === 'inflow'
                              ? {
                                  backgroundColor: 'var(--mochi-income-bg)',
                                  color: 'var(--mochi-income)',
                                  borderColor: 'var(--mochi-mint)',
                                }
                              : undefined
                          }
                          onClick={() => {
                            SoundSynthesizer.playCoinSound();
                            void logPlannerTaskExpense(item.sourceId);
                          }}
                        >
                          {item.direction === 'inflow' ? bi('ลงรับ', 'Log +') : bi('ลงจ่าย', 'Log -')}
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Actual Logged Transactions */}
                {dayTxs.map((tx) => {
                  const isInflow = tx.direction === 'inflow';
                  return (
                    <div key={tx.id} className="tt-mcal-agenda-row">
                      <span
                        className="tt-mcal-row-pill-dot"
                        style={{
                          backgroundColor: isInflow ? 'var(--mochi-income)' : 'var(--mochi-pink-accent)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="tt-mcal-row-text">
                        <span className="tt-mcal-row-title">{tx.title}</span>
                        <span
                          className="stat-number"
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: isInflow ? 'var(--mochi-income)' : 'var(--mochi-expense)',
                          }}
                        >
                          {isInflow ? '+' : '-'}฿{tx.amount.toLocaleString('th-TH')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Bottom Direct Actions (Just like + new event / add reminder in reference!) */}
          <div className="tt-mcal-agenda-actions">
            <button
              type="button"
              className="tt-mcal-action-link"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setTaskModalDate(selectedDate);
              }}
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span>{bi('เพิ่มแผน / กิจกรรมใหม่', 'New event / plan')}</span>
            </button>

            <div className="tt-mcal-action-money-row">
              <button
                type="button"
                className="tt-mcal-money-btn is-expense"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  openQuickAdd({ mode: 'expense', type: 'expense', date: selectedDate });
                }}
              >
                <Wallet size={14} aria-hidden="true" />
                <span>{bi('- ลงรายจ่าย', '- Expense')}</span>
              </button>
              <button
                type="button"
                className="tt-mcal-money-btn is-income"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  openQuickAdd({ mode: 'income', type: 'income', date: selectedDate });
                }}
              >
                <Wallet size={14} aria-hidden="true" />
                <span>{bi('+ ลงรายรับ', '+ Income')}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* =====================================================================
          DESKTOP & IPAD (>= 768px): Full GoodNotes 2-Page Digital Notebook Spread
          ===================================================================== */}
      <div className="tt-mcal-desktop-shell">
      {/* Top Notebook Controls Strip (Year + Today + Mobile Notes + Full-Width Focus + Mon/Sun + Sticker Drawer) */}
      <div
        className="mochi-cal-controls-strip"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.45rem',
        }}
      >
        <div className="mochi-toolbar-group">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <button
              type="button"
              className="mochi-icon-btn"
              aria-label={bi('ปีก่อนหน้า', 'Previous year')}
              title={bi('ปีก่อนหน้า', 'Previous year')}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                navigateToMonth(`${selectedYear - 1}-${String(selectedMonthNum).padStart(2, '0')}`);
              }}
            >
              <ChevronLeft size={15} />
            </button>
            <span
              className="mochi-page-year-pill"
              style={{ fontSize: '0.82rem', padding: '0.24rem 0.7rem' }}
            >
              {activeMonthFullLabel} {selectedYear}
            </span>
            <button
              type="button"
              className="mochi-icon-btn"
              aria-label={bi('ปีถัดไป', 'Next year')}
              title={bi('ปีถัดไป', 'Next year')}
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
            {bi('เดือนนี้', 'This Month')}
          </button>
        </div>

        <div className="mochi-toolbar-group">
          {/* iPad Portrait / Mobile (< 1024px) collapsible sidebar toggle */}
          <button
            type="button"
            className={`mochi-btn mochi-btn-sm mochi-mobile-sidebar-toggle ${
              isMobileSidebarOpen ? 'mochi-btn-primary' : 'mochi-btn-soft'
            }`.trim()}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setIsMobileSidebarOpen((prev) => !prev);
            }}
            aria-expanded={isMobileSidebarOpen}
            title={bi(
              'เปิด/ซ่อนปฏิทินย่อ เป้าหมาย โน้ต และคำคมเดือนนี้',
              'Show/hide mini calendar, priorities, memo, and quote'
            )}
          >
            <BookOpen size={13} />
            <span>{bi('โน้ตเดือนนี้', 'Monthly Notes')}</span>
          </button>

          {/* Desktop & iPad Landscape (>= 1024px) full-width calendar toggle */}
          <button
            type="button"
            className={`mochi-btn mochi-btn-sm mochi-desktop-sidebar-toggle ${
              isFullWidth ? 'mochi-btn-primary' : ''
            }`.trim()}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setStoredFullWidth(!isFullWidth);
            }}
            aria-pressed={isFullWidth}
            title={
              isFullWidth
                ? bi('แสดงแถบข้างสมุดโน้ต', 'Show notebook sidebar')
                : bi('ซ่อนแถบข้างเพื่อให้ปฏิทินกว้างเต็มหน้าจอ', 'Hide sidebar for full-width calendar')
            }
          >
            {isFullWidth ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            <span>
              {isFullWidth
                ? bi('แสดงแถบข้าง', 'Show Sidebar')
                : bi('ขยายเต็มหน้า', 'Full Width')}
            </span>
          </button>

          <button
            type="button"
            className="mochi-btn mochi-btn-sm"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setWeekStartsOnMonday(!weekStartsOnMonday);
            }}
            title={bi(
              'สลับวันเริ่มต้นสัปดาห์ (จันทร์ / อาทิตย์)',
              'Switch week start (Monday / Sunday)'
            )}
          >
            <CalendarDays size={13} />
            <span>
              {weekStartsOnMonday
                ? bi('เริ่ม จันทร์', 'Start Mon')
                : bi('เริ่ม อาทิตย์', 'Start Sun')}
            </span>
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
            <span>{t('planner.stickers')}</span>
            {monthStickers.length > 0 && (
              <span
                style={{
                  fontSize: '0.68rem',
                  padding: '0.02rem 0.36rem',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255,255,255,0.28)',
                }}
              >
                {monthStickers.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Notebook + 12 Pastel Month Index Tabs alongside Docked Sticker Sheet */}
      <div className={`mochi-cal-workspace ${showStickerPack ? 'has-sticker-dock' : ''}`.trim()}>
        <div style={{ minWidth: 0 }}>
          <div className="mochi-month-tabs-wrap">
            <div
              className="mochi-month-tabs"
              role="tablist"
              aria-label={bi('แถบดัชนี 12 เดือน', '12-Month index tabs')}
            >
              {MONTH_TABS.map((m) => {
                const isActive = m.num === selectedMonthNum;
                const targetMonthKey = `${selectedYear}-${String(m.num).padStart(2, '0')}`;
                const hasActivity = activeMonthsInYear.has(m.num);
                const shortLabel = isEn ? m.shortEn : m.shortTh;
                const fullLabel = isEn ? m.fullEn : m.fullTh;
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
                    title={`${fullLabel} ${selectedYear}`}
                  >
                    <span>{shortLabel}</span>
                    {hasActivity && <span className="mochi-month-tab-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Open 2-Page Digital Notebook Frame (Entire Notebook = Free-Form Sticker Drop Canvas!) */}
          <div
            ref={notebookRef}
            className={`mochi-notebook ${
              isNotebookDropTarget ||
              (activeDragSticker?.target === 'notebook' && activeDragSticker.isOverNotebook)
                ? 'is-drop-target'
                : ''
            }`.trim()}
            onClick={() => {
              if (monthStickerSelection) setMonthStickerSelection(null);
              if (stickerSelection) setStickerSelection(null);
            }}
            onDragOver={handleNotebookDragOver}
            onDragLeave={handleNotebookDragLeave}
            onDrop={handleNotebookDrop}
          >
            <div className={`mochi-notebook-spread ${isFullWidth ? 'is-full-width' : ''}`.trim()}>
            {/* LEFT PAGE SIDEBAR */}
            <aside
              className={`mochi-spread-left ${
                isMobileSidebarOpen ? 'is-mobile-sidebar-open' : ''
              }`.trim()}
              aria-label={bi('แถบข้างสมุดโน้ตประจำเดือน', 'Monthly notebook sidebar')}
            >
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
                      {activeMonthFullLabel}
                    </h2>
                    <span className="mochi-page-year-pill">{selectedYear}</span>
                  </div>
                  <MochiSticker id="flower" size={24} decorative />
                </div>

                <div
                  className="mochi-mini-cal-grid"
                  aria-label={bi('ปฏิทินย่อประจำเดือน', 'Mini monthly calendar')}
                >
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
                        getPlacedStickersForDate(plannerJournal, cell.date).length > 0);
                    return (
                      <button
                        key={`mini-${cell.date}`}
                        type="button"
                        onClick={() => handleSelectCell(cell)}
                        aria-label={bi(
                          `เลือกวันที่ ${formatDate(cell.date)}`,
                          `Select ${formatDate(cell.date)}`
                        )}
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
                    <span>{bi('เป้าหมายสำคัญเดือนนี้', "This Month's Priorities")}</span>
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
                          aria-label={bi(
                            `สลับสถานะเป้าหมาย ${item.text}`,
                            `Toggle priority ${item.text}`
                          )}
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
                          aria-label={bi(`ลบเป้าหมาย ${item.text}`, `Delete priority ${item.text}`)}
                          title={bi('ลบเป้าหมายนี้', 'Delete priority')}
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
                    {bi(
                      'จด 3 สิ่งสำคัญที่อยากทำให้สำเร็จในเดือนนี้',
                      'Jot down your top 3 priorities for this month'
                    )}
                  </p>
                )}

                <form onSubmit={handleAddPriority} className="mochi-priority-form">
                  <input
                    type="text"
                    className="mochi-input"
                    value={newPriorityText}
                    onChange={(e) => setNewPriorityText(e.target.value)}
                    placeholder={bi('+ เพิ่มเป้าหมายเดือนนี้...', '+ Add a monthly priority...')}
                    maxLength={120}
                    aria-label={bi('เพิ่มเป้าหมายสำคัญประจำเดือน', 'Add monthly priority')}
                  />
                  <button
                    type="submit"
                    className="mochi-icon-btn"
                    disabled={!newPriorityText.trim()}
                    aria-label={bi('บันทึกเป้าหมายเดือนนี้', 'Save monthly priority')}
                    title={bi('เพิ่มเป้าหมาย', 'Add priority')}
                    style={{
                      backgroundColor: 'var(--mochi-pink-soft)',
                      borderColor: 'var(--mochi-pink)',
                    }}
                  >
                    <Plus size={15} />
                  </button>
                </form>
              </div>

              {/* 3. MEMO / โน้ตประจำเดือน */}
              <div className="mochi-memo-card">
                <span className="mochi-washi mochi-washi-cream mochi-washi-center" aria-hidden="true" />
                <span className="mochi-memo-bow" aria-hidden="true">
                  <MochiSticker id="ribbon_bow" size={26} decorative />
                </span>
                <div className="mochi-card-heading" style={{ marginTop: '0.15rem' }}>
                  <span>{bi('MEMO · โน้ตประจำเดือน', 'MEMO · Monthly Notes')}</span>
                </div>
                <textarea
                  className="mochi-memo-textarea"
                  value={memoValue}
                  onChange={(e) => handleMemoChange(e.target.value)}
                  onBlur={handleMemoBlur}
                  maxLength={1000}
                  rows={3}
                  placeholder={bi(
                    'จดบันทึกนัดหมายสำคัญ ไอเดีย หรือเตือนความจำเดือนนี้...',
                    'Write down reminders, ideas, or key dates for this month...'
                  )}
                  aria-label={t('planner.memo')}
                />
              </div>

              {/* 4. QUOTE / ขอบคุณวันนี้ */}
              <div className="mochi-quote-card">
                <span className="mochi-washi mochi-washi-pink mochi-washi-left" aria-hidden="true" />
                <div className="mochi-card-heading">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MochiSticker id="pink_heart" size={22} decorative />
                    <span>{bi('QUOTE · ขอบคุณวันนี้', 'QUOTE · Gratitude')}</span>
                  </span>
                </div>
                <textarea
                  className="mochi-quote-input"
                  value={quoteValue}
                  onChange={(e) => handleQuoteChange(e.target.value)}
                  onBlur={handleQuoteBlur}
                  maxLength={240}
                  rows={2}
                  placeholder={bi(
                    'เริ่มต้นทุกวันด้วยความสุขและขอบคุณตัวเอง ✿',
                    'Start every day with joy and gratitude ✿'
                  )}
                  aria-label={t('planner.quote')}
                />
              </div>
            </aside>

            {/* RIGHT MAIN PAGE (Spacious Calendar Canvas + Docked Sticker Drawer) */}
            <div className="mochi-spread-right">
              {/* 7-Column Clean Monthly Calendar Grid */}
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
                    const cellPlacedStickers = getPlacedStickersForDate(plannerJournal, cell.date);
                    const hasSelectedStickerInCell =
                      resolvedSelectedSticker !== null &&
                      resolvedSelectedSticker.date === cell.date;

                    // Collect highlightable pills (tasks, bills, debt due dates, recurring income)
                    const highlightItems = cell.inCurrentMonth
                      ? cell.items.filter((item) => item.kind !== 'actual_transaction')
                      : [];
                    const visiblePills = highlightItems.slice(0, MAX_VISIBLE_PILLS);
                    const extraPillCount = Math.max(0, highlightItems.length - visiblePills.length);

                    const hasUnpaidDue =
                      cell.inCurrentMonth &&
                      cell.items.some(
                        (it) =>
                          (it.kind === 'debt_due' || it.kind === 'recurring_expense') &&
                          it.status !== 'paid'
                      );

                    const isInlineQuickAddingHere = inlineQuickAddDate === cell.date;

                    const cellClass = [
                      'mochi-cal-cell',
                      isWeekend ? 'is-weekend' : '',
                      !cell.inCurrentMonth ? 'is-outside' : '',
                      cell.isToday ? 'is-today' : '',
                      isSelected ? 'is-selected' : '',
                      hasSelectedStickerInCell ? 'has-selected-sticker' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <div
                        key={cell.date}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectCell(cell);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          SoundSynthesizer.playClickSound();
                          if (!cell.inCurrentMonth) {
                            navigateToMonth(cell.date.slice(0, 7));
                          }
                          setSelectedDateState(cell.date);
                          setExpandedDate(cell.date);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectCell(cell);
                          }
                        }}
                        className={cellClass}
                        aria-label={bi(
                          `วันที่ ${formatDate(cell.date)}`,
                          `Date ${formatDate(cell.date)}`
                        )}
                        aria-pressed={isSelected}
                      >
                        {/* Top row: Day number + Today pill + Quick Action Buttons */}
                        <div className="mochi-cal-cell-top">
                          <span className="mochi-cal-day-badge-wrap">
                            <span className="mochi-cal-day-num">{cell.dayOfMonth}</span>
                            {cell.isToday && (
                              <span className="mochi-cal-today-tag">{t('common.today')}</span>
                            )}
                          </span>

                          <span className="mochi-cal-cell-actions">
                            <button
                              type="button"
                              className="mochi-cal-quick-btn"
                              title={bi('เพิ่มแผนกิจกรรมด่วนในวันนี้', 'Quick add task for this day')}
                              aria-label={bi(
                                `เพิ่มแผนด่วนวันที่ ${formatDate(cell.date)}`,
                                `Quick add task for ${formatDate(cell.date)}`
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                SoundSynthesizer.playClickSound();
                                setSelectedDateState(cell.date);
                                setInlineQuickAddDate((prev) =>
                                  prev === cell.date ? null : cell.date
                                );
                                setInlineQuickTitle('');
                              }}
                            >
                              <Plus size={12} strokeWidth={2.5} />
                            </button>
                            <button
                              type="button"
                              className="mochi-cal-quick-btn"
                              title={bi(
                                'ขยายดูรายละเอียดวันนี้ (หรือดับเบิลคลิก)',
                                'Expand day details (or double-click)'
                              )}
                              aria-label={bi(
                                `ขยายวันที่ ${formatDate(cell.date)}`,
                                `Expand ${formatDate(cell.date)}`
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                SoundSynthesizer.playClickSound();
                                setSelectedDateState(cell.date);
                                setExpandedDate(cell.date);
                              }}
                            >
                              <Maximize2 size={11} strokeWidth={2.4} />
                            </button>
                          </span>
                        </div>

                        {/* Optional Fast Inline Quick-Add Bar directly inside Cell */}
                        {isInlineQuickAddingHere && (
                          <form
                            className="mochi-cell-quick-form"
                            onClick={(e) => e.stopPropagation()}
                            onSubmit={(e) =>
                              void handleQuickAddTaskForDate(
                                e,
                                cell.date,
                                inlineQuickTitle,
                                () => {
                                  setInlineQuickTitle('');
                                  setInlineQuickAddDate(null);
                                },
                                setIsAddingInlineTask
                              )
                            }
                          >
                            <input
                              type="text"
                              autoFocus
                              className="mochi-cell-quick-input"
                              value={inlineQuickTitle}
                              onChange={(e) => setInlineQuickTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.stopPropagation();
                                  setInlineQuickAddDate(null);
                                  setInlineQuickTitle('');
                                }
                              }}
                              placeholder={bi('เพิ่มแผนแล้วกด Enter...', 'Add task & press Enter...')}
                              maxLength={120}
                              aria-label={bi(
                                `เพิ่มแผนด่วนสำหรับวันที่ ${formatDate(cell.date)}`,
                                `Quick add task for ${formatDate(cell.date)}`
                              )}
                            />
                            <button
                              type="submit"
                              className="mochi-cal-quick-btn"
                              disabled={isAddingInlineTask || !inlineQuickTitle.trim()}
                              aria-label={bi('บันทึกแผนด่วน', 'Save quick task')}
                              style={{
                                backgroundColor: 'var(--mochi-accent-fill)',
                                borderColor: 'var(--mochi-accent-fill)',
                                color: '#ffffff',
                              }}
                            >
                              <Check size={11} strokeWidth={3} />
                            </button>
                            <button
                              type="button"
                              className="mochi-cal-quick-btn"
                              aria-label={bi('ปิดช่องเพิ่มด่วน', 'Close quick add')}
                              onClick={() => {
                                setInlineQuickAddDate(null);
                                setInlineQuickTitle('');
                              }}
                            >
                              <X size={11} />
                            </button>
                          </form>
                        )}

                        {/* Middle: Dynamic Pastel Highlight Pills + overflow */}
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
                                  {item.time ? `${item.time} ` : ''}
                                  {item.title}
                                </span>
                              );
                            })}
                            {extraPillCount > 0 && (
                              <span
                                style={{
                                  fontSize: '0.64rem',
                                  fontWeight: 700,
                                  color: 'var(--mochi-ink-muted)',
                                  paddingLeft: '0.2rem',
                                }}
                              >
                                +{extraPillCount} {bi('รายการ', 'more')}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Bottom: Stacked Cashflow & Due Chips (Shows BOTH Income +฿ and Expense -฿!) */}
                        {cell.inCurrentMonth &&
                          (cell.hasOverdue ||
                            hasUnpaidDue ||
                            cell.actualInflow > 0 ||
                            cell.plannedInflow > 0 ||
                            cell.actualOutflow > 0) && (
                            <div className="mochi-cal-cashflow-stack">
                              {cell.hasOverdue ? (
                                <span className="mochi-cal-cashflow-chip is-expense">
                                  {bi('ค้างชำระ', 'Overdue')}
                                </span>
                              ) : hasUnpaidDue ? (
                                <span className="mochi-cal-cashflow-chip is-due">
                                  {bi('ครบกำหนดบิล', 'Bill Due')}
                                </span>
                              ) : null}

                              {cell.actualInflow > 0 ? (
                                <span
                                  className="mochi-cal-cashflow-chip is-income"
                                  data-testid={`cal-income-chip-${cell.date}`}
                                >
                                  +฿{cell.actualInflow.toLocaleString('th-TH')}
                                </span>
                              ) : cell.plannedInflow > 0 ? (
                                <span
                                  className="mochi-cal-cashflow-chip is-income is-planned"
                                  data-testid={`cal-planned-income-chip-${cell.date}`}
                                  title={bi('รายรับคาดการณ์', 'Planned income')}
                                >
                                  +฿{cell.plannedInflow.toLocaleString('th-TH')}
                                </span>
                              ) : null}

                              {cell.actualOutflow > 0 && (
                                <span
                                  className="mochi-cal-cashflow-chip is-expense"
                                  data-testid={`cal-expense-chip-${cell.date}`}
                                >
                                  -฿{cell.actualOutflow.toLocaleString('th-TH')}
                                </span>
                              )}
                            </div>
                          )}

                        {/* Preserve any legacy per-day stickers without losing user data */}
                        {cellPlacedStickers.length > 0 && (
                          <InteractiveStickerLayer
                            date={cell.date}
                            stickers={cellPlacedStickers}
                            baseSize={38}
                            selectedInstanceId={
                              hasSelectedStickerInCell
                                ? resolvedSelectedSticker.instanceId
                                : null
                            }
                            onSelectInstance={(instanceId) => {
                              if (instanceId) {
                                setMonthStickerSelection(null);
                                setSelectedDateState(cell.date);
                                setStickerSelection({
                                  kind: 'id',
                                  date: cell.date,
                                  instanceId,
                                });
                              } else {
                                setStickerSelection(null);
                              }
                            }}
                            onUpdateSticker={updatePlacedSticker}
                            onRemoveSticker={removePlacedSticker}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Page-Wide Free-Form Interactive Sticker Canvas over the ENTIRE Notebook! */}
          <InteractiveStickerLayer
            targetKey={selectedMonth}
            stickers={monthStickers}
            baseSize={56}
            isPageWide
            bounds={{
              minX: PLACED_STICKER_BOUNDS.MIN_X,
              maxX: PLACED_STICKER_BOUNDS.MAX_X,
              minY: PLACED_STICKER_BOUNDS.MIN_Y,
              maxY: PLACED_STICKER_BOUNDS.MAX_Y,
              minScale: PLACED_STICKER_BOUNDS.MIN_SCALE,
              maxScale: PLACED_STICKER_BOUNDS.MAX_SCALE,
            }}
            selectedInstanceId={resolvedSelectedMonthStickerId}
            onSelectInstance={(instanceId) => {
              if (instanceId) {
                setStickerSelection(null);
                setMonthStickerSelection({
                  kind: 'id',
                  month: selectedMonth,
                  instanceId,
                });
              } else {
                setMonthStickerSelection(null);
              }
            }}
            onUpdateSticker={updateMonthSticker}
            onRemoveSticker={removeMonthSticker}
          />
        </div>
      </div>

      {/* Docked Sticky Sticker Pack Sheet (Desktop >= 1320px) / Slide-Over Floating Drawer (< 1320px) */}
      {showStickerPack && (
        <div ref={stickerDockRef} className="mochi-sticker-dock">
          <MochiStickerPackSheet
            selectedStickers={monthStickers.map((s) => s.stickerId)}
            selectedDateLabel={formatMonth(selectedMonth)}
            maxCount={MAX_MONTH_STICKERS}
            isPageScope
            onAddSticker={(stickerId) => handlePlaceMonthSticker(stickerId)}
            onClearDay={handleClearCurrentMonthStickers}
            onClose={() => {
              SoundSynthesizer.playClickSound();
              setStickerPackOverride(false);
            }}
            onPointerDragStart={(stickerId, x, y) =>
              handleStartPointerDrag(stickerId, x, y, 'notebook')
            }
          />
        </div>
      )}
    </div>
      </div>

      {/* Spacious Expanded Day Modal (56px Free-Form Sticker Stage + Full Details + Sticker Pack) */}
      <Modal
        isOpen={Boolean(expandedDate)}
        onClose={() => {
          setExpandedDate(null);
          setIsModalStageDropTarget(false);
        }}
        maxWidth="920px"
        title={
          expandedDate ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <MochiSticker id="mochi_happy" size={28} decorative />
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.2 }}>
                  {formatDate(expandedDate)}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--mochi-ink-soft)', fontWeight: 500 }}>
                  {formatRelativeDate(expandedDate, todayStr)} ·{' '}
                  {bi('ตกแต่งสติกเกอร์อิสระ & จัดการรายการวันนี้', 'Decorate stickers & manage daily items')}
                </div>
              </div>
            </div>
          ) : (
            ''
          )
        }
      >
        {expandedDate && (
          <div className="mochi-planner-scope mochi-expanded-day-grid">
            {/* Left Column: Big Interactive Sticker Stage + Quick Add + Full Lists */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', minWidth: 0 }}>
              {/* Large 56px Interactive Sticker Canvas Stage */}
              <div
                ref={modalStageRef}
                className={`mochi-day-stage ${
                  isModalStageDropTarget ||
                  (activeDragSticker?.target === 'modal' && activeDragSticker.isOverNotebook)
                    ? 'is-drop-target'
                    : ''
                }`.trim()}
                onClick={() => setStickerSelection(null)}
                onDragOver={(e) => {
                  if (!hasStickerDragPayload(e)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                  setIsModalStageDropTarget(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsModalStageDropTarget(false);
                  }
                }}
                onDrop={(e) => handleModalStageDrop(e, expandedDate)}
                aria-label={bi('กระดานตกแต่งสติกเกอร์ประจำวัน', 'Daily sticker board')}
              >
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
                  <span
                    className="mochi-pill mochi-pill-pink"
                    style={{ fontSize: '0.7rem' }}
                  >
                    <Sparkles size={11} />
                    <span>
                      {bi('กระดานสติกเกอร์', 'Sticker Board')} ({expandedPlacedStickers.length}/
                      {MAX_PLACED_STICKERS_PER_DAY})
                    </span>
                  </span>
                  {expandedPlacedStickers.length > 0 && (
                    <button
                      type="button"
                      className="mochi-btn mochi-btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClearStickersForDate(expandedDate);
                      }}
                    >
                      <Trash2 size={12} />
                      <span>{bi('ล้างทั้งหมด', 'Clear All')}</span>
                    </button>
                  )}
                </div>

                {expandedPlacedStickers.length === 0 && (
                  <div className="mochi-day-stage-empty">
                    <MochiSticker id="sparkle" size={32} decorative />
                    <span>
                      {bi(
                        'แตะสติกเกอร์ด้านขวา หรือลากมาวางบนกระดานนี้ได้เลย ✨',
                        'Tap a sticker on the right or drag it onto this board ✨'
                      )}
                    </span>
                  </div>
                )}

                <InteractiveStickerLayer
                  date={expandedDate}
                  stickers={expandedPlacedStickers}
                  baseSize={56}
                  selectedInstanceId={
                    resolvedSelectedSticker && resolvedSelectedSticker.date === expandedDate
                      ? resolvedSelectedSticker.instanceId
                      : null
                  }
                  onSelectInstance={(instanceId) => {
                    if (instanceId) {
                      setStickerSelection({
                        kind: 'id',
                        date: expandedDate,
                        instanceId,
                      });
                    } else {
                      setStickerSelection(null);
                    }
                  }}
                  onUpdateSticker={updatePlacedSticker}
                  onRemoveSticker={removePlacedSticker}
                />
              </div>

              {/* Quick Actions & Quick Add Form */}
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="mochi-btn mochi-btn-primary mochi-btn-sm"
                  onClick={() => setTaskModalDate(expandedDate)}
                >
                  <Plus size={14} />
                  <span>{bi('เพิ่มแผนละเอียด', 'Add Detailed Task')}</span>
                </button>
                <button
                  type="button"
                  data-testid="calendar-log-income-btn"
                  className="mochi-btn mochi-btn-sm"
                  style={{
                    backgroundColor: 'var(--mochi-income-bg)',
                    color: 'var(--mochi-income)',
                    borderColor: 'var(--mochi-mint)',
                  }}
                  onClick={() => openQuickAdd({ type: 'income', date: expandedDate })}
                >
                  <Wallet size={14} />
                  <span>{bi('+ ลงรายรับ', '+ Log Income')}</span>
                </button>
                <button
                  type="button"
                  data-testid="calendar-log-expense-btn"
                  className="mochi-btn mochi-btn-sm"
                  onClick={() => openQuickAdd({ type: 'expense', date: expandedDate })}
                >
                  <Wallet size={14} />
                  <span>{bi('- ลงรายจ่าย', '- Log Expense')}</span>
                </button>
              </div>

              <form
                onSubmit={(e) =>
                  void handleQuickAddTaskForDate(
                    e,
                    expandedDate,
                    quickDayTaskTitle,
                    () => setQuickDayTaskTitle(''),
                    setIsAddingDayTask
                  )
                }
                style={{ display: 'flex', gap: '0.45rem' }}
              >
                <input
                  type="text"
                  className="mochi-input"
                  value={quickDayTaskTitle}
                  onChange={(e) => setQuickDayTaskTitle(e.target.value)}
                  placeholder={bi(
                    `+ พิมพ์เพิ่มแผนวันที่ ${formatDate(expandedDate)}...`,
                    `+ Add task for ${formatDate(expandedDate)}...`
                  )}
                  maxLength={120}
                  aria-label={bi('เพิ่มแผนกิจกรรมด่วนในหน้าต่างขยาย', 'Quick add task in expanded day view')}
                />
                <button
                  type="submit"
                  className="mochi-btn mochi-btn-soft mochi-btn-sm"
                  disabled={isAddingDayTask || !quickDayTaskTitle.trim()}
                >
                  <Plus size={14} />
                  <span>{t('common.add')}</span>
                </button>
              </form>

              {renderDayDetailsList(expandedCell)}
            </div>

            {/* Right Column: Embedded Sticker Pack Sheet (Tap or Drag onto Stage!) */}
            <div style={{ minWidth: 0 }}>
              <MochiStickerPackSheet
                selectedStickers={expandedPlacedStickers.map((s) => s.stickerId)}
                selectedDateLabel={formatDate(expandedDate)}
                maxPerDay={MAX_PLACED_STICKERS_PER_DAY}
                onAddSticker={(stickerId) =>
                  handlePlaceStickerOnDate(expandedDate, stickerId)
                }
                onClearDay={() => handleClearStickersForDate(expandedDate)}
                onPointerDragStart={(stickerId, x, y) =>
                  handleStartPointerDrag(stickerId, x, y, 'modal')
                }
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Add Task for Selected Day Modal */}
      <PlannerTaskModal
        isOpen={Boolean(taskModalDate)}
        onClose={() => setTaskModalDate(null)}
        defaultDate={taskModalDate ?? selectedDate}
      />

      {/* Floating Custom Pointer-Event Drag Ghost (iPad Touch / Apple Pencil / Desktop Mouse) */}
      {activeDragSticker &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`mochi-drag-ghost ${
              activeDragSticker.isOverNotebook ? 'is-over-target' : ''
            }`.trim()}
            style={{
              left: `${activeDragSticker.clientX}px`,
              top: `${activeDragSticker.clientY}px`,
            }}
            aria-hidden="true"
          >
            <MochiSticker id={activeDragSticker.stickerId} size={60} decorative />
          </div>,
          document.body
        )}
    </div>
  );
};

export default CashflowCalendarPanel;
