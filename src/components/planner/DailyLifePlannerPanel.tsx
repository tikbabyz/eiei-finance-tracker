'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarArrowUp,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  Plus,
  Receipt,
  SmilePlus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../ui/Button';
import { DateInput } from '../ui/DateInput';
import { Modal } from '../ui/Modal';
import {
  LifeCategory,
  MAX_PLACED_STICKERS_PER_DAY,
  MochiStickerId,
  PlannerTask,
  PlannerTaskFlowType,
  TaskPriority,
} from '../../types/planner';
import {
  LIFE_CATEGORY_LIST,
  LIFE_CATEGORY_META,
  PlannerTaskModal,
  TASK_PRIORITY_META,
} from './PlannerTaskModal';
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
import {
  addDays,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

type DateScopeMode = 'today' | 'tomorrow' | 'week' | 'custom';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function getCategoryPillClass(cat: LifeCategory): string {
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

function sortPlannerTasks(tasks: PlannerTask[]): PlannerTask[] {
  return [...tasks].sort((a, b) => {
    // 1. Incomplete first
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }
    // 2. Date ascending (useful in 7-day scope)
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;

    // 3. Timed tasks ascending HH:MM before untimed
    const hasTimeA = Boolean(a.time);
    const hasTimeB = Boolean(b.time);
    if (hasTimeA && hasTimeB) {
      const timeCmp = (a.time ?? '').localeCompare(b.time ?? '');
      if (timeCmp !== 0) return timeCmp;
    } else if (hasTimeA !== hasTimeB) {
      return hasTimeA ? -1 : 1;
    }

    // 4. Priority high -> medium -> low
    const priorityCmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (priorityCmp !== 0) return priorityCmp;

    return a.createdAt.localeCompare(b.createdAt);
  });
}

export interface DailyLifePlannerPanelProps {
  todayStr?: string;
}

export const DailyLifePlannerPanel: React.FC<DailyLifePlannerPanelProps> = ({
  todayStr: propTodayStr,
}) => {
  const {
    plannerTasks,
    plannerJournal,
    updateMonthJournal,
    addPlacedSticker,
    updatePlacedSticker,
    removePlacedSticker,
    clearDayStickers,
    addPlannerTask,
    togglePlannerTask,
    movePlannerTaskToTomorrow,
    logPlannerTaskExpense,
    deletePlannerTask,
  } = useFinance();
  const { isEn, t, bi, formatDate, formatMonth, formatRelativeDate } = useTranslation();

  const todayStr = propTodayStr || getTodayDateString();
  const tomorrowStr = addDays(todayStr, 1);

  const [scopeMode, setScopeMode] = useState<DateScopeMode>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Fast Quick-Add Bar State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickCategory, setQuickCategory] = useState<LifeCategory>('personal');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickFlowType, setQuickFlowType] = useState<PlannerTaskFlowType>('expense');
  const [quickCost, setQuickCost] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  // Modals
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isStickerModalOpen, setIsStickerModalOpen] = useState(false);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [isStageDropTarget, setIsStageDropTarget] = useState(false);
  const [deletingTask, setDeletingTask] = useState<PlannerTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  // Month-keyed drafts for Memo & Quote preview/edit on the right page
  const [memoDraft, setMemoDraft] = useState<{ month: string; value: string } | null>(null);
  const [quoteDraft, setQuoteDraft] = useState<{ month: string; value: string } | null>(null);
  const memoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const weekEndStr = addDays(todayStr, 6);
  const activeTargetDate =
    scopeMode === 'today'
      ? todayStr
      : scopeMode === 'tomorrow'
        ? tomorrowStr
        : selectedDate;
  const stickerTargetDate = scopeMode === 'week' ? todayStr : activeTargetDate;
  const activeMonth = stickerTargetDate.slice(0, 7);

  const dayPlacedStickers = useMemo(
    () => getPlacedStickersForDate(plannerJournal, stickerTargetDate),
    [plannerJournal, stickerTargetDate]
  );
  const monthNote = plannerJournal.monthlyNotes[activeMonth];
  const memoValue =
    memoDraft && memoDraft.month === activeMonth
      ? memoDraft.value
      : (monthNote?.memo ?? '');
  const quoteValue =
    quoteDraft && quoteDraft.month === activeMonth
      ? quoteDraft.value
      : (monthNote?.quote ?? '');

  const scopedTasks = useMemo(() => {
    const filtered =
      scopeMode === 'week'
        ? plannerTasks.filter((t) => t.date >= todayStr && t.date <= weekEndStr)
        : plannerTasks.filter((t) => t.date === activeTargetDate);
    return sortPlannerTasks(filtered);
  }, [plannerTasks, scopeMode, todayStr, weekEndStr, activeTargetDate]);

  // Group tasks by date when viewing 7-day scope
  const groupedWeekTasks = useMemo(() => {
    if (scopeMode !== 'week') return [];
    const map = new Map<string, PlannerTask[]>();
    for (const task of scopedTasks) {
      const list = map.get(task.date) ?? [];
      list.push(task);
      map.set(task.date, list);
    }
    return Array.from(map.entries()).sort(([d1], [d2]) => d1.localeCompare(d2));
  }, [scopeMode, scopedTasks]);

  const totalCount = scopedTasks.length;
  const completedCount = scopedTasks.filter((t) => t.isCompleted).length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const plannedEstimatedCost = useMemo(() => {
    return round2(
      scopedTasks.reduce((sum, task) => {
        if (!task.estimatedCost || task.estimatedCost <= 0 || task.flowType === 'income') return sum;
        return sum + task.estimatedCost;
      }, 0)
    );
  }, [scopedTasks]);

  const plannedEstimatedIncome = useMemo(() => {
    return round2(
      scopedTasks.reduce((sum, task) => {
        if (!task.estimatedCost || task.estimatedCost <= 0 || task.flowType !== 'income') return sum;
        return sum + task.estimatedCost;
      }, 0)
    );
  }, [scopedTasks]);

  const handleSelectScope = (mode: DateScopeMode) => {
    SoundSynthesizer.playClickSound();
    setScopeMode(mode);
    if (mode === 'today') setSelectedDate(todayStr);
    if (mode === 'tomorrow') setSelectedDate(tomorrowStr);
  };

  const handleStepDay = (delta: number) => {
    SoundSynthesizer.playClickSound();
    const base = scopeMode === 'week' ? todayStr : activeTargetDate;
    const next = addDays(base, delta);
    setSelectedDate(next);
    if (next === todayStr) setScopeMode('today');
    else if (next === tomorrowStr) setScopeMode('tomorrow');
    else setScopeMode('custom');
  };

  const handlePickDate = (dateVal: string) => {
    if (!dateVal) return;
    setSelectedDate(dateVal);
    if (dateVal === todayStr) setScopeMode('today');
    else if (dateVal === tomorrowStr) setScopeMode('tomorrow');
    else setScopeMode('custom');
  };

  const handleMemoChange = (nextVal: string) => {
    setMemoDraft({ month: activeMonth, value: nextVal });
    if (memoTimerRef.current) clearTimeout(memoTimerRef.current);
    const targetMonth = activeMonth;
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
    if (memoDraft && memoDraft.month === activeMonth) {
      updateMonthJournal(activeMonth, { memo: memoDraft.value });
      setMemoDraft(null);
    }
  };

  const handleQuoteChange = (nextVal: string) => {
    setQuoteDraft({ month: activeMonth, value: nextVal });
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    const targetMonth = activeMonth;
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
    if (quoteDraft && quoteDraft.month === activeMonth) {
      updateMonthJournal(activeMonth, { quote: quoteDraft.value });
      setQuoteDraft(null);
    }
  };

  const handleAddSticker = (
    stickerId: MochiStickerId,
    initial?: { x: number; y: number; scale?: number; rotation?: number }
  ) => {
    SoundSynthesizer.playClickSound();
    addPlacedSticker(stickerTargetDate, stickerId, initial);
  };

  const handleClearStickers = () => {
    SoundSynthesizer.playClickSound();
    setSelectedStickerId(null);
    clearDayStickers(stickerTargetDate);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;

    const costNum = quickCost.trim() !== '' ? Number.parseFloat(quickCost) : undefined;
    const validCost =
      costNum !== undefined && Number.isFinite(costNum) && costNum > 0 ? costNum : undefined;

    setIsQuickAdding(true);
    SoundSynthesizer.playClickSound();
    try {
      const ok = await addPlannerTask({
        title: trimmed,
        date: stickerTargetDate,
        time: quickTime || undefined,
        lifeCategory: quickCategory,
        priority: quickPriority,
        isCompleted: false,
        flowType: validCost !== undefined ? quickFlowType : undefined,
        estimatedCost: validCost,
      });
      if (ok) {
        setQuickTitle('');
        setQuickTime('');
        setQuickCost('');
      }
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleToggle = async (task: PlannerTask) => {
    SoundSynthesizer.playClickSound();
    await togglePlannerTask(task.id);
  };

  const handleLogExpense = async (task: PlannerTask) => {
    setBusyTaskId(task.id);
    SoundSynthesizer.playCoinSound();
    try {
      await logPlannerTaskExpense(task.id);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleMoveTomorrow = async (task: PlannerTask) => {
    setBusyTaskId(task.id);
    SoundSynthesizer.playClickSound();
    try {
      await movePlannerTaskToTomorrow(task.id);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setIsDeleting(true);
    try {
      await deletePlannerTask(deletingTask.id);
      setDeletingTask(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const renderTaskRow = (task: PlannerTask) => {
    const catMeta = LIFE_CATEGORY_META[task.lifeCategory] ?? LIFE_CATEGORY_META.personal;
    const priMeta = TASK_PRIORITY_META[task.priority] ?? TASK_PRIORITY_META.medium;
    const pillClass = getCategoryPillClass(task.lifeCategory);
    const hasCost = Boolean(task.estimatedCost && task.estimatedCost > 0);
    const isLinked = Boolean(task.linkedTransactionId);
    const isBusy = busyTaskId === task.id;

    return (
      <div
        key={task.id}
        className="mochi-timeline-item"
        style={{
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          opacity: task.isCompleted ? 0.68 : 1,
        }}
      >
        {/* Left: Checkbox + Details */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', flex: '1 1 220px', minWidth: 0 }}>
          <button
            type="button"
            role="checkbox"
            aria-checked={task.isCompleted}
            aria-label={
              task.isCompleted
                ? bi(`ยกเลิกเสร็จสิ้น ${task.title}`, `Mark ${task.title} incomplete`)
                : bi(`ทำเครื่องหมายเสร็จสิ้น ${task.title}`, `Mark ${task.title} complete`)
            }
            onClick={() => void handleToggle(task)}
            className="mochi-priority-check"
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '8px',
              backgroundColor: task.isCompleted
                ? 'var(--mochi-accent-fill)'
                : 'var(--mochi-paper)',
              borderColor: task.isCompleted
                ? 'var(--mochi-accent-fill)'
                : 'var(--mochi-pink-accent)',
            }}
          >
            {task.isCompleted && <Check size={14} strokeWidth={3} />}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              {task.time && (
                <span className="mochi-timeline-time">
                  <Clock size={11} style={{ display: 'inline', marginRight: '3px', verticalAlign: '-1px' }} />
                  {task.time}
                </span>
              )}

              <span
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  color: 'var(--mochi-ink-strong)',
                  textDecoration: task.isCompleted ? 'line-through' : 'none',
                  wordBreak: 'break-word',
                }}
              >
                {task.title}
              </span>
            </div>

            {/* Meta badges */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.35rem',
                marginTop: '0.35rem',
              }}
            >
              <span className={`mochi-pill ${pillClass}`}>
                {catMeta.renderIcon(11)}
                <span>{isEn ? catMeta.labelEn : catMeta.label}</span>
              </span>

              <span
                className={`mochi-pill ${
                  task.priority === 'high'
                    ? 'mochi-pill-pink'
                    : task.priority === 'medium'
                      ? 'mochi-pill-sky'
                      : 'mochi-pill-butter'
                }`}
              >
                {isEn ? priMeta.labelEn : priMeta.label}
              </span>

              {hasCost && (
                <span
                  className={`mochi-pill ${
                    task.flowType === 'income' || isLinked ? 'mochi-pill-mint' : 'mochi-pill-butter'
                  }`}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  <Wallet size={10} />
                  <span>
                    {task.flowType === 'income'
                      ? `${bi('คาดรับ', 'Est. In')} +฿${(task.estimatedCost ?? 0).toLocaleString('th-TH')}`
                      : `${bi('คาดใช้', 'Est.')} -฿${(task.estimatedCost ?? 0).toLocaleString('th-TH')}`}
                  </span>
                </span>
              )}

              {isLinked && (
                <span className="mochi-pill mochi-pill-mint">
                  <CheckCircle2 size={11} />
                  <span>
                    {task.flowType === 'income'
                      ? bi('บันทึกรายรับแล้ว', 'Income logged')
                      : bi('บันทึกรายจ่ายแล้ว', 'Expense logged')}
                  </span>
                </span>
              )}
            </div>

            {task.notes && (
              <p
                style={{
                  fontSize: '0.76rem',
                  color: 'var(--mochi-ink-muted)',
                  marginTop: '0.3rem',
                  marginBottom: 0,
                  lineHeight: 1.45,
                }}
              >
                {task.notes}
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
          }}
        >
          {hasCost && !isLinked && (
            <button
              type="button"
              className="mochi-btn mochi-btn-soft mochi-btn-sm"
              style={
                task.flowType === 'income'
                  ? {
                      backgroundColor: 'var(--mochi-income-bg)',
                      color: 'var(--mochi-income)',
                      borderColor: 'var(--mochi-mint)',
                    }
                  : undefined
              }
              onClick={() => void handleLogExpense(task)}
              disabled={isBusy}
              title={
                task.flowType === 'income'
                  ? bi('บันทึกรายรับนี้ลงในรายการธุรกรรมทันที', 'Log this income to transactions now')
                  : bi('บันทึกรายจ่ายนี้ลงในรายการธุรกรรมทันที', 'Log this expense to transactions now')
              }
            >
              <Receipt size={13} />
              <span>
                {task.flowType === 'income'
                  ? `${bi('ลงรายรับ', 'Log Income')} +฿${(task.estimatedCost ?? 0).toLocaleString('th-TH')}`
                  : `${bi('ลงรายจ่าย', 'Log Expense')} ฿${(task.estimatedCost ?? 0).toLocaleString('th-TH')}`}
              </span>
            </button>
          )}

          {!task.isCompleted && (
            <button
              type="button"
              className="mochi-btn mochi-btn-sm"
              onClick={() => void handleMoveTomorrow(task)}
              disabled={isBusy}
              title={bi('เลื่อนกิจกรรมนี้ไปวันพรุ่งนี้', 'Move this task to tomorrow')}
            >
              <CalendarArrowUp size={13} />
              <span>{t('planner.moveToTomorrow')}</span>
            </button>
          )}

          <div className="tt-action-pair" style={{ marginLeft: '0.2rem' }}>
            <button
              type="button"
              onClick={() => {
                setEditingTask(task);
                setIsTaskModalOpen(true);
              }}
              aria-label={bi(`แก้ไข ${task.title}`, `Edit ${task.title}`)}
              title={t('planner.editTask')}
              className="mochi-icon-btn"
            >
              <Edit2 size={14} />
            </button>

            <button
              type="button"
              onClick={() => setDeletingTask(task)}
              aria-label={bi(`ลบ ${task.title}`, `Delete ${task.title}`)}
              title={bi('ลบแผนงาน', 'Delete task')}
              className="mochi-icon-btn"
              style={{ color: 'var(--mochi-expense)', backgroundColor: 'var(--mochi-expense-bg)' }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const scopeDisplayLabel =
    scopeMode === 'week'
      ? bi(
          `สัปดาห์นี้ (${formatDate(todayStr)} – ${formatDate(weekEndStr)})`,
          `Next 7 Days (${formatDate(todayStr)} – ${formatDate(weekEndStr)})`
        )
      : `${formatRelativeDate(activeTargetDate, todayStr)} · ${formatDate(activeTargetDate)}`;

  return (
    <div className="mochi-notebook">
      <div className="mochi-daily-spread">
        {/* LEFT MAIN DAILY PAGE */}
        <div className="mochi-daily-main">
          {/* Daily Notebook Header + Scope & Date Picker */}
          <div className="mochi-daily-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
              <MochiSticker id="mochi_coffee" size={36} decorative />
              <div style={{ minWidth: 0 }}>
                <h2 className="mochi-page-title" style={{ margin: 0, fontSize: '1.06rem' }}>
                  {bi('วางแผนรายวัน', 'Daily Planner')}
                </h2>
                <p
                  style={{
                    margin: '0.12rem 0 0 0',
                    fontSize: '0.78rem',
                    color: 'var(--mochi-ink-soft)',
                  }}
                >
                  {scopeDisplayLabel}
                </p>
              </div>
            </div>

            {/* Scope Pills + Date Stepper */}
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              {(
                [
                  { key: 'today', label: t('common.today') },
                  { key: 'tomorrow', label: t('common.tomorrow') },
                  { key: 'week', label: bi('7 วัน', '7 Days') },
                ] as const
              ).map((pill) => {
                const active = scopeMode === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => handleSelectScope(pill.key)}
                    className={`mochi-btn mochi-btn-sm ${active ? 'mochi-btn-primary' : ''}`.trim()}
                  >
                    {pill.label}
                  </button>
                );
              })}

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <button
                  type="button"
                  onClick={() => handleStepDay(-1)}
                  aria-label={bi('วันก่อนหน้า', 'Previous day')}
                  title={bi('วันก่อนหน้า', 'Previous day')}
                  className="mochi-icon-btn"
                >
                  <ChevronLeft size={15} />
                </button>
                <DateInput
                  ariaLabel={bi('เลือกวันที่แผนประจำวัน', 'Pick daily planner date')}
                  value={activeTargetDate}
                  onChange={handlePickDate}
                  compact
                />
                <button
                  type="button"
                  onClick={() => handleStepDay(1)}
                  aria-label={bi('วันถัดไป', 'Next day')}
                  title={bi('วันถัดไป', 'Next day')}
                  className="mochi-icon-btn"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Sticker of the Day Bar */}
          <div className="mochi-daily-sticker-bar">
            <span
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--mochi-ink-strong)',
              }}
            >
              {bi('สติกเกอร์ประจำวัน', 'Daily Stickers')} ({formatDate(stickerTargetDate)}):
            </span>

            {dayPlacedStickers.length > 0 ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                {dayPlacedStickers.map((st) => (
                  <button
                    key={st.instanceId}
                    type="button"
                    onClick={() => {
                      setSelectedStickerId(st.instanceId);
                      setIsStickerModalOpen(true);
                    }}
                    title={bi(
                      'แตะเพื่อจัดวาง / ย่อ-ขยาย / หมุนสติกเกอร์วันนี้',
                      'Tap to arrange, resize, or rotate stickers'
                    )}
                    style={{
                      background: 'var(--mochi-paper)',
                      border: '1px solid var(--mochi-border)',
                      borderRadius: '10px',
                      padding: '0.18rem',
                      cursor: 'pointer',
                      lineHeight: 1,
                      transform: `rotate(${Math.max(-18, Math.min(18, st.rotation))}deg)`,
                    }}
                  >
                    <MochiSticker id={st.stickerId} size={28} decorative />
                  </button>
                ))}
              </div>
            ) : (
              <span style={{ fontSize: '0.75rem', color: 'var(--mochi-ink-muted)' }}>
                {bi('ยังไม่มีสติกเกอร์', 'No stickers yet')}
              </span>
            )}

            <button
              type="button"
              className="mochi-btn mochi-btn-soft mochi-btn-sm"
              style={{ marginLeft: 'auto' }}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setIsStickerModalOpen(true);
              }}
            >
              <SmilePlus size={14} />
              <span>
                {bi('สติกเกอร์', 'Stickers')} ({dayPlacedStickers.length}/
                {MAX_PLACED_STICKERS_PER_DAY})
              </span>
            </button>
          </div>

          {/* Fast Quick-Add Task Stationery Card */}
          <div className="mochi-sidebar-card">
            <form onSubmit={handleQuickAdd} style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--mochi-ink-strong)' }}>
                  {bi('เพิ่มแผนกิจกรรมด่วน', 'Quick Add Task')} (
                  {formatRelativeDate(stickerTargetDate, todayStr)})
                </span>
                <button
                  type="button"
                  className="mochi-btn mochi-btn-ghost mochi-btn-sm"
                  onClick={() => {
                    setEditingTask(null);
                    setIsTaskModalOpen(true);
                  }}
                >
                  {bi('+ เพิ่มแบบละเอียด', '+ Detailed Form')}
                </button>
              </div>

              {/* Title + Submit */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(180px, 1fr) auto',
                  gap: '0.5rem',
                }}
              >
                <input
                  type="text"
                  placeholder={bi(
                    'เช่น ประชุมทีม, ซื้อของเข้าบ้าน, ออกกำลังกาย, จ่ายค่าเน็ต',
                    'e.g., Team meeting, Groceries, Workout, Pay internet bill'
                  )}
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  maxLength={120}
                  className="mochi-input"
                  aria-label={bi('ชื่อแผนกิจกรรมใหม่', 'New task title')}
                />
                <button
                  type="submit"
                  className="mochi-btn mochi-btn-primary"
                  disabled={isQuickAdding || !quickTitle.trim()}
                >
                  <Plus size={15} />
                  <span>{bi('เพิ่มแผน', 'Add')}</span>
                </button>
              </div>

              {/* Life Category Pastel Chips */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.32rem' }}>
                {LIFE_CATEGORY_LIST.map((cat) => {
                  const active = quickCategory === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setQuickCategory(cat.key)}
                      className={`mochi-btn mochi-btn-sm ${active ? 'mochi-btn-soft' : ''}`.trim()}
                      style={{
                        borderColor: active ? 'var(--mochi-pink-accent)' : 'var(--mochi-border)',
                      }}
                    >
                      {cat.renderIcon(12)}
                      <span>{isEn ? cat.labelEn : cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Secondary Options: Time, Priority, Estimated Cost */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                <input
                  type="time"
                  aria-label={bi('เวลา (ไม่บังคับ)', 'Time (optional)')}
                  value={quickTime}
                  onChange={(e) => setQuickTime(e.target.value)}
                  className="mochi-input"
                  style={{ width: '122px', padding: '0.34rem 0.5rem', fontSize: '0.8rem' }}
                />

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                  {(['high', 'medium', 'low'] as const).map((pKey) => {
                    const meta = TASK_PRIORITY_META[pKey];
                    const active = quickPriority === pKey;
                    return (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() => setQuickPriority(pKey)}
                        className={`mochi-btn mochi-btn-sm ${active ? 'mochi-btn-soft' : ''}`.trim()}
                      >
                        {isEn ? meta.labelEn : meta.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                  <button
                    type="button"
                    data-testid="daily-quick-flow-toggle"
                    onClick={() =>
                      setQuickFlowType((prev) => (prev === 'expense' ? 'income' : 'expense'))
                    }
                    className="mochi-btn mochi-btn-sm"
                    style={
                      quickFlowType === 'income'
                        ? {
                            backgroundColor: 'var(--mochi-income-bg)',
                            color: 'var(--mochi-income)',
                            borderColor: 'var(--mochi-mint)',
                            fontWeight: 700,
                          }
                        : {
                            backgroundColor: 'var(--mochi-expense-bg)',
                            color: 'var(--mochi-expense)',
                            fontWeight: 700,
                          }
                    }
                    title={bi('สลับประเภทเงินของแผนงาน (รายจ่าย / รายรับ)', 'Toggle expense or income')}
                  >
                    {quickFlowType === 'income' ? bi('+ รับ', '+ In') : bi('- จ่าย', '- Out')}
                  </button>

                  <div style={{ position: 'relative', width: '132px' }}>
                    <span
                      style={{
                        position: 'absolute',
                        left: '0.6rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        fontSize: '0.8rem',
                        color:
                          quickFlowType === 'income'
                            ? 'var(--mochi-income)'
                            : 'var(--mochi-ink-muted)',
                        pointerEvents: 'none',
                      }}
                    >
                      ฿
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder={
                        quickFlowType === 'income'
                          ? bi('คาดรับ (บาท)', 'Est. income')
                          : bi('คาดใช้ (บาท)', 'Est. cost')
                      }
                      aria-label={
                        quickFlowType === 'income'
                          ? bi('รายรับคาดการณ์', 'Expected income')
                          : t('planner.estimatedCost')
                      }
                      value={quickCost}
                      onChange={(e) => setQuickCost(e.target.value)}
                      className="mochi-input stat-number"
                      style={{ padding: '0.34rem 0.55rem 0.34rem 1.45rem', fontSize: '0.8rem' }}
                    />
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Chronological Timeline */}
          {scopedTasks.length === 0 ? (
            <div
              className="mochi-sidebar-card"
              style={{
                padding: '2.1rem 1.25rem',
                textAlign: 'center',
                borderStyle: 'dashed',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.65rem',
              }}
            >
              <MochiSticker id="mochi_sleepy" size={52} decorative />
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.2rem 0' }}>
                  {bi('ยังไม่มีแผนกิจกรรมสำหรับช่วงเวลานี้', 'No tasks planned for this period')}
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--mochi-ink-muted)', margin: 0, maxWidth: '380px' }}>
                  {bi(
                    'เริ่มจดแผนแรกของวัน เช่น นัดหมาย ออกกำลังกาย หรือธุระที่มีค่าใช้จ่าย เพื่อจัดระเบียบชีวิตและการเงินไปพร้อมกัน',
                    'Add your first task such as an appointment, workout, or errand with an estimated cost to stay organized.'
                  )}
                </p>
              </div>
              <button
                type="button"
                className="mochi-btn mochi-btn-primary mochi-btn-sm"
                onClick={() => {
                  setEditingTask(null);
                  setIsTaskModalOpen(true);
                }}
              >
                <Plus size={14} />
                <span>{bi('เพิ่มแผนแรกของวันนี้', 'Add First Task')}</span>
              </button>
            </div>
          ) : scopeMode === 'week' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {groupedWeekTasks.map(([dateKey, dayTasks]) => (
                <div key={dateKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0 0.25rem',
                    }}
                  >
                    <h4 style={{ fontSize: '0.84rem', fontWeight: 700, margin: 0 }}>
                      {formatRelativeDate(dateKey, todayStr)} — {formatDate(dateKey)}
                    </h4>
                    <span style={{ fontSize: '0.73rem', color: 'var(--mochi-ink-muted)' }}>
                      {dayTasks.filter((t) => t.isCompleted).length}/{dayTasks.length}{' '}
                      {t('planner.completed')}
                    </span>
                  </div>
                  <div className="mochi-timeline">{dayTasks.map(renderTaskRow)}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mochi-timeline">{scopedTasks.map(renderTaskRow)}</div>
          )}
        </div>

        {/* RIGHT COMPANION PAGE: Daily Progress & Planned Estimate + Washi Memo + Quote */}
        <aside
          className="mochi-daily-side"
          aria-label={bi('ความคืบหน้าและโน้ตประจำเดือน', 'Daily progress and monthly notes')}
        >
          {/* Daily Progress & Planned Estimate Card */}
          <div className="mochi-sidebar-card" style={{ paddingTop: '1.05rem' }}>
            <span className="mochi-washi mochi-washi-blue mochi-washi-right" aria-hidden="true" />
            <div className="mochi-card-heading">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <MochiSticker id="sparkle" size={22} decorative />
                <span>{bi('ความคืบหน้า & งบประมาณแผน', 'Daily Progress & Estimate')}</span>
              </span>
            </div>

            <div className="mochi-daily-summary-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div className="mochi-daily-stat-card">
                <span style={{ fontSize: '0.7rem', color: 'var(--mochi-ink-muted)' }}>
                  {bi('แผนที่เสร็จแล้ว', 'Tasks Completed')}
                </span>
                <strong
                  className="stat-number"
                  style={{
                    fontSize: '1.08rem',
                    fontWeight: 800,
                    color:
                      totalCount > 0 && completedCount === totalCount
                        ? 'var(--mochi-income)'
                        : 'var(--mochi-pink-deep)',
                  }}
                >
                  {completedCount}/{totalCount}
                </strong>
              </div>

              <div className="mochi-daily-stat-card">
                <span style={{ fontSize: '0.7rem', color: 'var(--mochi-ink-muted)' }}>
                  {plannedEstimatedIncome > 0 && plannedEstimatedCost === 0
                    ? bi('แผนคาดรับ', 'Planned Income')
                    : scopeMode === 'week'
                      ? bi('แผน 7 วันคาดใช้', '7-Day Est. Cost')
                      : bi('แผนวันนี้คาดใช้', 'Planned Est. Cost')}
                </span>
                <strong
                  className="stat-number"
                  style={{
                    fontSize: '1.04rem',
                    fontWeight: 800,
                    color:
                      plannedEstimatedIncome > 0 && plannedEstimatedCost === 0
                        ? 'var(--mochi-income)'
                        : 'var(--mochi-ink-strong)',
                  }}
                >
                  {plannedEstimatedIncome > 0 && plannedEstimatedCost === 0
                    ? `+฿${plannedEstimatedIncome.toLocaleString('th-TH')}`
                    : `฿${plannedEstimatedCost.toLocaleString('th-TH')}`}
                </strong>
                {plannedEstimatedIncome > 0 && plannedEstimatedCost > 0 && (
                  <span
                    className="stat-number"
                    style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--mochi-income)' }}
                  >
                    {bi('คาดรับ', 'In')} +฿{plannedEstimatedIncome.toLocaleString('th-TH')}
                  </span>
                )}
              </div>
            </div>

            {/* Encouraging Progress Whisper */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                marginTop: '0.6rem',
                padding: '0.48rem 0.65rem',
                borderRadius: '10px',
                backgroundColor:
                  totalCount > 0 && completedCount === totalCount
                    ? 'var(--mochi-mint-soft)'
                    : 'var(--mochi-pink-soft)',
                color:
                  totalCount > 0 && completedCount === totalCount
                    ? 'var(--mochi-income)'
                    : 'var(--mochi-pink-deep)',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              <Sparkles size={14} />
              <span>
                {totalCount === 0
                  ? bi('เริ่มเพิ่มแผนแรกเพื่อจัดระเบียบวันของคุณ ✿', 'Add your first task to plan your day ✿')
                  : completedCount === totalCount
                    ? bi('ทำครบทุกแผนแล้ว เก่งมากเลย! ✿', 'All tasks completed — great job! ✿')
                    : bi(
                        `เหลืออีก ${totalCount - completedCount} แผนที่รอดำเนินการ`,
                        `${totalCount - completedCount} task(s) remaining`
                      )}
              </span>
            </div>

            {/* Task Progress Bar */}
            <div style={{ marginTop: '0.75rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  marginBottom: '0.35rem',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <CalendarCheck2 size={14} color="var(--mochi-pink-accent)" />
                  {bi('ความคืบหน้ากิจกรรม', 'Task Progress')}
                </span>
                <span className="stat-number" style={{ color: 'var(--mochi-pink-deep)' }}>
                  {completedCount}/{totalCount} ({completionPct}%)
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '9px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--mochi-paper-warm)',
                  border: '1px solid var(--mochi-border)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${completionPct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    backgroundColor:
                      totalCount > 0 && completedCount === totalCount
                        ? 'var(--mochi-income)'
                        : 'var(--mochi-pink-accent)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Washi-Taped Monthly Memo Card */}
          <div className="mochi-memo-card">
            <span className="mochi-washi mochi-washi-cream mochi-washi-center" aria-hidden="true" />
            <span className="mochi-memo-bow" aria-hidden="true">
              <MochiSticker id="ribbon_bow" size={24} decorative />
            </span>
            <div className="mochi-card-heading" style={{ marginTop: '0.15rem' }}>
              <span>MEMO · {formatMonth(activeMonth)}</span>
            </div>
            <textarea
              className="mochi-memo-textarea"
              value={memoValue}
              onChange={(e) => handleMemoChange(e.target.value)}
              onBlur={handleMemoBlur}
              maxLength={1000}
              placeholder={bi(
                'จดโน้ตสั้นๆ ประจำเดือน...',
                'Monthly notes...'
              )}
              aria-label={bi('โน้ตประจำเดือนในหน้ารายวัน', 'Monthly memo')}
            />
          </div>

          {/* Washi-Taped Quote / Gratitude Card */}
          <div className="mochi-quote-card">
            <span className="mochi-washi mochi-washi-pink mochi-washi-left" aria-hidden="true" />
            <div className="mochi-card-heading">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <MochiSticker id="pink_heart" size={20} decorative />
                <span>{bi('QUOTE · ขอบคุณวันนี้', 'QUOTE · Daily Gratitude')}</span>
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
              aria-label={bi('คำคมหรือกำลังใจประจำวัน', 'Daily quote or gratitude')}
            />
          </div>
        </aside>
      </div>

      {/* Interactive Sticker Studio Modal */}
      <Modal
        isOpen={isStickerModalOpen}
        onClose={() => {
          setIsStickerModalOpen(false);
          setSelectedStickerId(null);
          setIsStageDropTarget(false);
        }}
        maxWidth="760px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MochiSticker id="sparkle" size={24} decorative />
            <span>
              {bi('ตกแต่งสติกเกอร์วันที่', 'Decorate Stickers for')}{' '}
              {formatDate(stickerTargetDate)}
            </span>
          </div>
        }
      >
        <div className="mochi-planner-scope" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div
            className={`mochi-day-stage ${isStageDropTarget ? 'is-drop-target' : ''}`.trim()}
            style={{ minHeight: '200px' }}
            onClick={() => setSelectedStickerId(null)}
            onDragOver={(e) => {
              const types = Array.from(e.dataTransfer.types);
              if (!types.includes(MOCHI_STICKER_DND_MIME) && !types.includes('text/plain')) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              setIsStageDropTarget(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsStageDropTarget(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsStageDropTarget(false);
              const raw = (
                e.dataTransfer.getData(MOCHI_STICKER_DND_MIME) ||
                e.dataTransfer.getData('text/plain')
              ).trim();
              if (!isMochiStickerKey(raw)) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.min(94, Math.max(6, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10));
              const y = Math.min(90, Math.max(12, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10));
              handleAddSticker(raw, { x, y, scale: 1, rotation: 0 });
            }}
          >
            {dayPlacedStickers.length === 0 && (
              <div className="mochi-day-stage-empty">
                <MochiSticker id="sparkle" size={30} decorative />
                <span>
                  {bi(
                    'แตะหรือลากสติกเกอร์ด้านล่างมาวางบนกระดานนี้ได้เลย ✨',
                    'Tap or drag stickers below onto this board ✨'
                  )}
                </span>
              </div>
            )}
            <InteractiveStickerLayer
              date={stickerTargetDate}
              stickers={dayPlacedStickers}
              baseSize={52}
              selectedInstanceId={selectedStickerId}
              onSelectInstance={setSelectedStickerId}
              onUpdateSticker={updatePlacedSticker}
              onRemoveSticker={removePlacedSticker}
            />
          </div>

          <MochiStickerPackSheet
            selectedStickers={dayPlacedStickers.map((s) => s.stickerId)}
            selectedDateLabel={formatDate(stickerTargetDate)}
            maxPerDay={MAX_PLACED_STICKERS_PER_DAY}
            onAddSticker={(sid) => handleAddSticker(sid)}
            onClearDay={handleClearStickers}
          />
        </div>
      </Modal>

      {/* Create/Edit Task Modal */}
      <PlannerTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        defaultDate={stickerTargetDate}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        maxWidth="420px"
        title={bi('ยืนยันการลบแผนงาน', 'Confirm Delete Task')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingTask(null)} disabled={isDeleting}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
            >
              {bi('ลบแผนงาน', 'Delete Task')}
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {bi('คุณต้องการลบแผนงาน ', 'Are you sure you want to delete ')}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingTask?.title}&rdquo;
          </strong>{' '}
          {bi('ใช่หรือไม่?', '?')}
        </p>
      </Modal>
    </div>
  );
};

export default DailyLifePlannerPanel;
