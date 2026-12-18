'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
  Maximize2,
  Minimize2,
  Minus,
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
  MAX_PLACED_STICKERS_PER_DAY,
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

const CELL_HEIGHT_STORAGE_KEY = 'cpk_mochi_cal_cell_height_v1';
const FULL_WIDTH_STORAGE_KEY = 'cpk_mochi_cal_full_width_v1';
const DEFAULT_CELL_HEIGHT = 176;
const MIN_CELL_HEIGHT = 110;
const MAX_CELL_HEIGHT = 340;
const CELL_HEIGHT_STEP = 24;

const CELL_HEIGHT_PRESETS = [
  { label: 'ปกติ', height: 140 },
  { label: 'ใหญ่', height: 184 },
  { label: 'ใหญ่มาก', height: 240 },
  { label: 'ยักษ์', height: 300 },
] as const;

// ============================================================================
// SSR-Safe External Store for Calendar Layout Preferences (cellHeight & fullWidth)
// ============================================================================
const prefListeners = new Set<() => void>();

function clampCellHeight(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CELL_HEIGHT;
  return Math.min(MAX_CELL_HEIGHT, Math.max(MIN_CELL_HEIGHT, Math.round(value)));
}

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
    if (e.key === CELL_HEIGHT_STORAGE_KEY || e.key === FULL_WIDTH_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    prefListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function getStoredCellHeight(): number {
  if (typeof window === 'undefined') return DEFAULT_CELL_HEIGHT;
  try {
    const raw = window.localStorage.getItem(CELL_HEIGHT_STORAGE_KEY);
    if (!raw) return DEFAULT_CELL_HEIGHT;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? clampCellHeight(parsed) : DEFAULT_CELL_HEIGHT;
  } catch {
    return DEFAULT_CELL_HEIGHT;
  }
}

function setStoredCellHeight(nextHeight: number): void {
  const clamped = clampCellHeight(nextHeight);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CELL_HEIGHT_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage quota errors
    }
  }
  emitPrefChange();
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

function getMaxPillsForHeight(height: number): number {
  if (height < 150) return 3;
  if (height < 210) return 4;
  if (height < 270) return 6;
  return 8;
}

function getStickerBaseSizeForHeight(height: number): number {
  if (height < 150) return 34;
  if (height < 220) return 42;
  return 50;
}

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

type StickerSelectionState =
  | { kind: 'id'; date: string; instanceId: string }
  | { kind: 'latest'; date: string; prevCount: number }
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
    addTransaction,
    recordDebtPayment,
    addPlannerTask,
    togglePlannerTask,
    logPlannerTaskExpense,
    openQuickAdd,
  } = useFinance();

  const storedCellHeight = useSyncExternalStore(
    subscribeCalendarPrefs,
    getStoredCellHeight,
    () => DEFAULT_CELL_HEIGHT
  );
  const isFullWidth = useSyncExternalStore(
    subscribeCalendarPrefs,
    getStoredFullWidth,
    () => false
  );

  const currentMonth = getCurrentMonthString();
  const [selectedDateState, setSelectedDateState] = useState<string | null>(null);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [taskModalDate, setTaskModalDate] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [showStickerPack, setShowStickerPack] = useState<boolean>(true);
  const [showSafeBreakdown, setShowSafeBreakdown] = useState<boolean>(false);

  // Free-form sticker selection & drag-and-drop target highlight
  const [stickerSelection, setStickerSelection] = useState<StickerSelectionState>(null);
  const [dropTargetDate, setDropTargetDate] = useState<string | null>(null);
  const [isModalStageDropTarget, setIsModalStageDropTarget] = useState<boolean>(false);

  // Live smooth height during bottom handle drag-resize
  const [liveDragHeight, setLiveDragHeight] = useState<number | null>(null);
  const resizeDragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    rowCount: number;
  } | null>(null);
  const liveDragHeightRef = useRef<number | null>(null);

  // Inline quick task add inside a specific calendar cell
  const [inlineQuickAddDate, setInlineQuickAddDate] = useState<string | null>(null);
  const [inlineQuickTitle, setInlineQuickTitle] = useState<string>('');
  const [isAddingInlineTask, setIsAddingInlineTask] = useState<boolean>(false);

  // Left-page Priorities input
  const [newPriorityText, setNewPriorityText] = useState('');

  // Day inspector & Expanded Modal quick task add
  const [quickDayTaskTitle, setQuickDayTaskTitle] = useState('');
  const [isAddingDayTask, setIsAddingDayTask] = useState(false);

  // Month-keyed drafts for Memo & Quote (avoids setState-in-effect)
  const [memoDraft, setMemoDraft] = useState<{ month: string; value: string } | null>(null);
  const [quoteDraft, setQuoteDraft] = useState<{ month: string; value: string } | null>(null);
  const memoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stickerDockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const cellHeight = liveDragHeight ?? storedCellHeight;
  const maxVisiblePills = getMaxPillsForHeight(cellHeight);
  const stickerBaseSize = getStickerBaseSizeForHeight(cellHeight);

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

  // Resolve currently selected sticker instanceId cleanly without useEffect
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

  const rowCount = Math.max(4, Math.ceil(gridCells.length / 7));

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

  const selectedCell = cellByDate.get(selectedDate);
  const selectedPlacedStickers = useMemo(
    () => getPlacedStickersForDate(plannerJournal, selectedDate),
    [plannerJournal, selectedDate]
  );

  const expandedCell = expandedDate ? cellByDate.get(expandedDate) : undefined;
  const expandedPlacedStickers = useMemo(
    () => (expandedDate ? getPlacedStickersForDate(plannerJournal, expandedDate) : []),
    [plannerJournal, expandedDate]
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
    setStickerSelection(null);
    if (!cell.inCurrentMonth) {
      const cellMonth = cell.date.slice(0, 7);
      navigateToMonth(cellMonth);
    }
    setSelectedDateState(cell.date);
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
    setShowStickerPack((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          stickerDockRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        });
      }
      return next;
    });
  };

  // Drag-and-Drop Handlers for Calendar Cells & Expanded Day Stage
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

  const handleCellDragOver = (e: React.DragEvent<HTMLDivElement>, dateStr: string) => {
    if (!hasStickerDragPayload(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (dropTargetDate !== dateStr) {
      setDropTargetDate(dateStr);
    }
  };

  const handleCellDragLeave = (e: React.DragEvent<HTMLDivElement>, dateStr: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (dropTargetDate === dateStr) {
      setDropTargetDate(null);
    }
  };

  const handleCellDrop = (e: React.DragEvent<HTMLDivElement>, cell: CalendarDayCell) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetDate(null);

    const stickerId = extractDroppedStickerId(e);
    if (!stickerId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 100 : 50;
    const rawY = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 100 : 50;
    const x = Math.min(94, Math.max(6, Math.round(rawX * 10) / 10));
    const y = Math.min(90, Math.max(12, Math.round(rawY * 10) / 10));

    if (!cell.inCurrentMonth) {
      navigateToMonth(cell.date.slice(0, 7));
    }
    setSelectedDateState(cell.date);
    handlePlaceStickerOnDate(cell.date, stickerId, { x, y, scale: 1, rotation: 0 });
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

  // Bottom Drag-Resize Handle Pointer Events
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    resizeDragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: cellHeight,
      rowCount,
    };
    liveDragHeightRef.current = cellHeight;
    setLiveDragHeight(cellHeight);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const deltaPerRow = (e.clientY - drag.startY) / drag.rowCount;
    const next = clampCellHeight(drag.startHeight + deltaPerRow);
    liveDragHeightRef.current = next;
    setLiveDragHeight(next);
  };

  const handleResizePointerEnd = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    const drag = resizeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    const finalHeight = liveDragHeightRef.current;
    resizeDragRef.current = null;
    liveDragHeightRef.current = null;
    setLiveDragHeight(null);
    if (commit && finalHeight !== null) {
      setStoredCellHeight(finalHeight);
    }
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
              <span>แผนชีวิตประจำวัน ({tasks.length})</span>
            </span>
          </div>

          {tasks.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              ยังไม่มีแผนกิจกรรมในวันนี้ ลองพิมพ์เพิ่มด้านบนได้เลย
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
              <span>บิลประจำ &amp; งวดผ่อนชำระ ({commitments.length})</span>
            </span>
          </div>

          {commitments.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              ไม่มีบิลประจำหรืองวดหนี้ครบกำหนดในวันนี้
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {commitments.map((item) => {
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
              <span>ธุรกรรมที่บันทึกแล้ว ({transactions.length})</span>
            </span>
          </div>

          {transactions.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--mochi-ink-muted)', margin: 0 }}>
              ยังไม่มีธุรกรรมที่บันทึกไว้ในวันนี้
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Top Notebook Controls Strip (Year + Today + Full-Width Focus + Mon/Sun + Sticker Drawer) */}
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
              style={{ fontSize: '0.84rem', padding: '0.3rem 0.78rem' }}
            >
              {activeMonthMeta.full} {selectedYear}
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
            className={`mochi-btn mochi-btn-sm ${isFullWidth ? 'mochi-btn-primary' : ''}`.trim()}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setStoredFullWidth(!isFullWidth);
            }}
            aria-pressed={isFullWidth}
            title={isFullWidth ? 'แสดงแถบข้างสมุดโน้ต' : 'ซ่อนแถบข้างเพื่อให้ปฏิทินกว้างเต็มหน้าจอ'}
          >
            {isFullWidth ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            <span>{isFullWidth ? 'แสดงแถบข้าง' : 'ขยายเต็มหน้า'}</span>
          </button>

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
            <span>{weekStartsOnMonday ? 'เริ่ม จันทร์' : 'เริ่ม อาทิตย์'}</span>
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
            {selectedPlacedStickers.length > 0 && (
              <span
                style={{
                  fontSize: '0.68rem',
                  padding: '0.02rem 0.36rem',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255,255,255,0.28)',
                }}
              >
                {selectedPlacedStickers.length}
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
          <div className={`mochi-notebook-spread ${isFullWidth ? 'is-full-width' : ''}`.trim()}>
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
                        getPlacedStickersForDate(plannerJournal, cell.date).length > 0);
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

              {/* 3. MEMO / โน้ตประจำเดือน */}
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

            {/* RIGHT MAIN PAGE (Spacious Calendar Canvas + Docked Sticker Drawer) */}
            <div className="mochi-spread-right">
              {/* Compact Safe-to-Spend Pastel Banner */}
              <div
                style={{
                  padding: '0.72rem 0.95rem',
                  borderRadius: '15px',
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
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <MochiSticker id="piggy_bank" size={30} decorative />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: isSafeDeficit
                            ? 'var(--mochi-expense)'
                            : isSafeTight
                              ? 'var(--mochi-warning)'
                              : 'var(--mochi-income)',
                        }}
                      >
                        {isSafeDeficit ? <AlertTriangle size={12} /> : <Sparkles size={12} />}
                        <span>Safe-to-Spend คงเหลือ ({formatThaiMonthAD(selectedMonth)})</span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          flexWrap: 'wrap',
                          gap: '0.45rem',
                          marginTop: '0.06rem',
                        }}
                      >
                        <strong
                          className="stat-number"
                          style={{
                            fontSize: '1.25rem',
                            fontWeight: 800,
                            color: isSafeDeficit ? 'var(--mochi-expense)' : 'var(--mochi-income)',
                          }}
                        >
                          {safeToSpend.safeToSpendTotal < 0 ? '-' : ''}฿
                          {Math.abs(safeToSpend.safeToSpendTotal).toLocaleString('th-TH')}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.75rem',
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
                      marginTop: '0.65rem',
                      paddingTop: '0.6rem',
                      borderTop: '1px dashed var(--mochi-border-strong)',
                    }}
                  >
                    <div
                      style={{
                        padding: '0.38rem 0.58rem',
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
                        padding: '0.38rem 0.58rem',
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
                        padding: '0.38rem 0.58rem',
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
                        padding: '0.38rem 0.58rem',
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

              {/* Easy Calendar Zoom & Size Control Bar */}
              <div className="mochi-zoom-bar" aria-label="ปรับขนาดช่องปฏิทิน">
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: 'var(--mochi-ink-soft)',
                    }}
                  >
                    ขนาดช่องวันที่:
                  </span>
                  <div className="mochi-zoom-presets" role="group" aria-label="ขนาดช่องปฏิทินสำเร็จรูป">
                    {CELL_HEIGHT_PRESETS.map((preset) => {
                      const isActive = Math.abs(cellHeight - preset.height) <= 10;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          className={`mochi-zoom-preset ${isActive ? 'is-active' : ''}`.trim()}
                          aria-pressed={isActive}
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            setStoredCellHeight(preset.height);
                          }}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mochi-zoom-stepper">
                  <button
                    type="button"
                    className="mochi-icon-btn"
                    style={{ width: '26px', height: '26px' }}
                    aria-label="ลดความสูงช่องปฏิทิน"
                    title="ลดความสูงช่องปฏิทิน"
                    disabled={cellHeight <= MIN_CELL_HEIGHT}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setStoredCellHeight(cellHeight - CELL_HEIGHT_STEP);
                    }}
                  >
                    <Minus size={13} />
                  </button>
                  <span style={{ minWidth: '40px', textAlign: 'center' }}>{cellHeight}px</span>
                  <button
                    type="button"
                    className="mochi-icon-btn"
                    style={{ width: '26px', height: '26px' }}
                    aria-label="เพิ่มความสูงช่องปฏิทิน"
                    title="เพิ่มความสูงช่องปฏิทิน"
                    disabled={cellHeight >= MAX_CELL_HEIGHT}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setStoredCellHeight(cellHeight + CELL_HEIGHT_STEP);
                    }}
                  >
                    <Plus size={13} />
                  </button>

                  <button
                    type="button"
                    className="mochi-btn mochi-btn-sm"
                    style={{ marginLeft: '0.2rem' }}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setExpandedDate(selectedDate);
                    }}
                    title="เปิดหน้าต่างขยายสำหรับวันที่ที่เลือก"
                  >
                    <Maximize2 size={12} />
                    <span>ขยายวันนี้</span>
                  </button>
                </div>
              </div>

              {/* Sticker Decoration Mode Hint Banner */}
              {showStickerPack && (
                <div className="mochi-deco-mode-banner" role="status">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Sparkles size={14} color="var(--mochi-pink-accent)" />
                    <span>
                      โหมดตกแต่งสติกเกอร์ · ลากสติกเกอร์ไปวางบนช่องวันที่ หรือแตะสติกเกอร์บนปฏิทินเพื่อย้าย / ย่อ-ขยาย / หมุนได้อิสระ
                    </span>
                  </span>
                  <button
                    type="button"
                    className="mochi-btn mochi-btn-sm"
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setShowStickerPack(false);
                    }}
                    title="ซ่อนแผงสติกเกอร์เพื่อให้ปฏิทินกว้างขึ้น"
                  >
                    <Minimize2 size={12} />
                    <span>ซ่อนแผง</span>
                  </button>
                </div>
              )}

              {/* Calendar Grid + Sticky Docked Sticker Sheet Workspace */}
              <div
                className={`mochi-cal-workspace ${showStickerPack ? 'has-sticker-dock' : ''}`.trim()}
              >
                {/* 7-Column Spacious Resizable Monthly Calendar Grid */}
                <div
                  className={`mochi-cal-wrap ${cellHeight >= 150 ? 'is-spacious' : ''}`.trim()}
                >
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

                  <div
                    className="mochi-cal-grid"
                    style={{ '--mochi-cell-height': `${cellHeight}px` } as React.CSSProperties}
                  >
                    {gridCells.map((cell) => {
                      const parsed = parseLocalDate(cell.date);
                      const isWeekend = parsed.getDay() === 0 || parsed.getDay() === 6;
                      const isSelected = cell.date === selectedDate && cell.inCurrentMonth;
                      const isDropTarget = dropTargetDate === cell.date;
                      const cellPlacedStickers = getPlacedStickersForDate(plannerJournal, cell.date);
                      const hasSelectedStickerInCell =
                        resolvedSelectedSticker !== null &&
                        resolvedSelectedSticker.date === cell.date;

                      // Collect highlightable pills (tasks, bills, debt due dates, recurring income)
                      const highlightItems = cell.inCurrentMonth
                        ? cell.items.filter((item) => item.kind !== 'actual_transaction')
                        : [];
                      const visiblePills = highlightItems.slice(0, maxVisiblePills);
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
                        isDropTarget ? 'is-drop-target' : '',
                        hasSelectedStickerInCell ? 'has-selected-sticker' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <div
                          key={cell.date}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectCell(cell)}
                          onDoubleClick={() => {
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
                          onDragOver={(e) => handleCellDragOver(e, cell.date)}
                          onDragLeave={(e) => handleCellDragLeave(e, cell.date)}
                          onDrop={(e) => handleCellDrop(e, cell)}
                          className={cellClass}
                          aria-label={`วันที่ ${formatThaiDateAD(cell.date)}`}
                          aria-pressed={isSelected}
                        >
                          {/* Top row: Day number + Today pill + Quick Action Buttons */}
                          <div className="mochi-cal-cell-top">
                            <span className="mochi-cal-day-badge-wrap">
                              <span className="mochi-cal-day-num">{cell.dayOfMonth}</span>
                              {cell.isToday && (
                                <span className="mochi-cal-today-tag">วันนี้</span>
                              )}
                            </span>

                            <span className="mochi-cal-cell-actions">
                              <button
                                type="button"
                                className="mochi-cal-quick-btn"
                                title="เพิ่มแผนกิจกรรมด่วนในวันนี้"
                                aria-label={`เพิ่มแผนด่วนวันที่ ${formatThaiDateAD(cell.date)}`}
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
                                title="ขยายดูรายละเอียดและตกแต่งวันนี้ (หรือดับเบิลคลิก)"
                                aria-label={`ขยายวันที่ ${formatThaiDateAD(cell.date)}`}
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
                                placeholder="เพิ่มแผนแล้วกด Enter..."
                                maxLength={120}
                                aria-label={`เพิ่มแผนด่วนสำหรับวันที่ ${formatThaiDateAD(cell.date)}`}
                              />
                              <button
                                type="submit"
                                className="mochi-cal-quick-btn"
                                disabled={isAddingInlineTask || !inlineQuickTitle.trim()}
                                aria-label="บันทึกแผนด่วน"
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
                                aria-label="ปิดช่องเพิ่มด่วน"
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

                          {/* GoodNotes-style Free-Form Interactive Sticker Canvas */}
                          <InteractiveStickerLayer
                            date={cell.date}
                            stickers={cellPlacedStickers}
                            baseSize={stickerBaseSize}
                            selectedInstanceId={
                              hasSelectedStickerInCell
                                ? resolvedSelectedSticker.instanceId
                                : null
                            }
                            onSelectInstance={(instanceId) => {
                              if (instanceId) {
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
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Drag-Resize Handle */}
                  <div
                    className={`mochi-cal-resize-handle ${liveDragHeight !== null ? 'is-resizing' : ''}`.trim()}
                    role="slider"
                    aria-label="ลากขึ้น-ลงเพื่อปรับความสูงช่องปฏิทิน"
                    aria-valuemin={MIN_CELL_HEIGHT}
                    aria-valuemax={MAX_CELL_HEIGHT}
                    aria-valuenow={cellHeight}
                    tabIndex={0}
                    onPointerDown={handleResizePointerDown}
                    onPointerMove={handleResizePointerMove}
                    onPointerUp={(e) => handleResizePointerEnd(e, true)}
                    onPointerCancel={(e) => handleResizePointerEnd(e, false)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                        e.preventDefault();
                        setStoredCellHeight(cellHeight + CELL_HEIGHT_STEP);
                      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                        e.preventDefault();
                        setStoredCellHeight(cellHeight - CELL_HEIGHT_STEP);
                      }
                    }}
                  >
                    <span className="mochi-cal-resize-grip" aria-hidden="true" />
                    <span>ลากขึ้น-ลงเพื่อยืด/หดช่องวันที่ · {cellHeight}px</span>
                  </div>
                </div>

                {/* Docked Sticky Sticker Pack Sheet (Easy Drag-and-Drop onto Calendar!) */}
                {showStickerPack && (
                  <div ref={stickerDockRef} className="mochi-sticker-dock">
                    <MochiStickerPackSheet
                      selectedStickers={selectedPlacedStickers.map((s) => s.stickerId)}
                      selectedDateLabel={formatThaiDateAD(selectedDate)}
                      maxPerDay={MAX_PLACED_STICKERS_PER_DAY}
                      onAddSticker={(stickerId) =>
                        handlePlaceStickerOnDate(selectedDate, stickerId)
                      }
                      onClearDay={() => handleClearStickersForDate(selectedDate)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Day Inspector Stationery Card */}
      <section
        className="mochi-sidebar-card"
        style={{ padding: '1rem 1.15rem' }}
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
              {selectedPlacedStickers.length > 0 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.18rem' }}>
                  {selectedPlacedStickers.map((st) => (
                    <MochiSticker key={st.instanceId} id={st.stickerId} size={24} decorative />
                  ))}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="mochi-btn mochi-btn-soft mochi-btn-sm"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setExpandedDate(selectedDate);
              }}
            >
              <Maximize2 size={13} />
              <span>ขยายตกแต่งวันนี้</span>
            </button>
            <button
              type="button"
              className="mochi-btn mochi-btn-primary mochi-btn-sm"
              onClick={() => setTaskModalDate(selectedDate)}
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
          onSubmit={(e) =>
            void handleQuickAddTaskForDate(
              e,
              selectedDate,
              quickDayTaskTitle,
              () => setQuickDayTaskTitle(''),
              setIsAddingDayTask
            )
          }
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

        {renderDayDetailsList(selectedCell)}
      </section>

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
                  {formatThaiDateAD(expandedDate)}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--mochi-ink-soft)', fontWeight: 500 }}>
                  {formatRelativeThaiDate(expandedDate, todayStr)} · ตกแต่งสติกเกอร์อิสระ &amp; จัดการรายการวันนี้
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
                className={`mochi-day-stage ${isModalStageDropTarget ? 'is-drop-target' : ''}`.trim()}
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
                aria-label="กระดานตกแต่งสติกเกอร์ประจำวัน"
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
                    <span>กระดานสติกเกอร์ ({expandedPlacedStickers.length}/{MAX_PLACED_STICKERS_PER_DAY})</span>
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
                      <span>ล้างทั้งหมด</span>
                    </button>
                  )}
                </div>

                {expandedPlacedStickers.length === 0 && (
                  <div className="mochi-day-stage-empty">
                    <MochiSticker id="sparkle" size={32} decorative />
                    <span>แตะสติกเกอร์ด้านขวา หรือลากมาวางบนกระดานนี้ได้เลย ✨</span>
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
                  <span>เพิ่มแผนละเอียด</span>
                </button>
                <button
                  type="button"
                  className="mochi-btn mochi-btn-sm"
                  onClick={() => openQuickAdd({ date: expandedDate })}
                >
                  <Wallet size={14} />
                  <span>ลงธุรกรรมวันนี้</span>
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
                  placeholder={`+ พิมพ์เพิ่มแผนวันที่ ${formatThaiDateAD(expandedDate)}...`}
                  maxLength={120}
                  aria-label="เพิ่มแผนกิจกรรมด่วนในหน้าต่างขยาย"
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

              {renderDayDetailsList(expandedCell)}
            </div>

            {/* Right Column: Embedded Sticker Pack Sheet (Tap or Drag onto Stage!) */}
            <div style={{ minWidth: 0 }}>
              <MochiStickerPackSheet
                selectedStickers={expandedPlacedStickers.map((s) => s.stickerId)}
                selectedDateLabel={formatThaiDateAD(expandedDate)}
                maxPerDay={MAX_PLACED_STICKERS_PER_DAY}
                onAddSticker={(stickerId) =>
                  handlePlaceStickerOnDate(expandedDate, stickerId)
                }
                onClearDay={() => handleClearStickersForDate(expandedDate)}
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
    </div>
  );
};

export default CashflowCalendarPanel;
