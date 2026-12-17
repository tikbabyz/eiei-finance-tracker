'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  ChevronLeft,
  ChevronRight,
  Plus,
  Receipt,
  CalendarArrowUp,
  Edit2,
  Trash2,
  CheckCircle2,
  CalendarCheck2,
  Sparkles,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  LifeCategory,
  PlannerTask,
  SafeToSpendBreakdown,
  TaskPriority,
} from '../../types/planner';
import {
  LIFE_CATEGORY_LIST,
  LIFE_CATEGORY_META,
  PlannerTaskModal,
  TASK_PRIORITY_META,
} from './PlannerTaskModal';
import {
  addDays,
  formatRelativeThaiDate,
  formatThaiDateAD,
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
  safeToSpend: SafeToSpendBreakdown;
  todayStr?: string;
}

export const DailyLifePlannerPanel: React.FC<DailyLifePlannerPanelProps> = ({
  safeToSpend,
  todayStr: propTodayStr,
}) => {
  const {
    plannerTasks,
    addPlannerTask,
    togglePlannerTask,
    movePlannerTaskToTomorrow,
    logPlannerTaskExpense,
    deletePlannerTask,
  } = useFinance();

  const todayStr = propTodayStr || getTodayDateString();
  const tomorrowStr = addDays(todayStr, 1);

  const [scopeMode, setScopeMode] = useState<DateScopeMode>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Fast Quick-Add Bar State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickCategory, setQuickCategory] = useState<LifeCategory>('personal');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickCost, setQuickCost] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  // Edit & Delete Modals
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState<PlannerTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const weekEndStr = addDays(todayStr, 6);
  const activeTargetDate =
    scopeMode === 'today'
      ? todayStr
      : scopeMode === 'tomorrow'
        ? tomorrowStr
        : selectedDate;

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

  // Planned cost for the selected scope (unlinked estimated costs for today/selected day, or total planned cost)
  const plannedEstimatedCost = useMemo(() => {
    return round2(
      scopedTasks.reduce((sum, task) => {
        if (!task.estimatedCost || task.estimatedCost <= 0) return sum;
        return sum + task.estimatedCost;
      }, 0)
    );
  }, [scopedTasks]);

  const dailySafeBudget = safeToSpend.safeToSpendPerDay;
  const comparisonBudget =
    scopeMode === 'week' ? round2(dailySafeBudget * 7) : dailySafeBudget;
  const isWithinSafeBudget =
    comparisonBudget >= 0 && plannedEstimatedCost <= comparisonBudget;
  const isOverBudget =
    comparisonBudget < 0 || plannedEstimatedCost > comparisonBudget;

  const handleSelectScope = (mode: DateScopeMode) => {
    setScopeMode(mode);
    if (mode === 'today') setSelectedDate(todayStr);
    if (mode === 'tomorrow') setSelectedDate(tomorrowStr);
  };

  const handleStepDay = (delta: number) => {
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
        date: scopeMode === 'week' ? todayStr : activeTargetDate,
        time: quickTime || undefined,
        lifeCategory: quickCategory,
        priority: quickPriority,
        isCompleted: false,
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
    const hasCost = Boolean(task.estimatedCost && task.estimatedCost > 0);
    const isLinked = Boolean(task.linkedTransactionId);
    const isBusy = busyTaskId === task.id;

    return (
      <div
        key={task.id}
        className="fintech-card"
        style={{
          padding: '0.85rem 1rem',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          opacity: task.isCompleted ? 0.68 : 1,
          borderLeft: `3.5px solid ${task.isCompleted ? 'var(--color-income)' : catMeta.color}`,
        }}
      >
        {/* Left: Checkbox + Details */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', flex: '1 1 250px', minWidth: 0 }}>
          <button
            type="button"
            role="checkbox"
            aria-checked={task.isCompleted}
            aria-label={task.isCompleted ? `ยกเลิกเสร็จสิ้น ${task.title}` : `ทำเครื่องหมายเสร็จสิ้น ${task.title}`}
            onClick={() => handleToggle(task)}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
              backgroundColor: 'transparent',
            }}
          >
            <span
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                border: task.isCompleted
                  ? '2px solid var(--color-income)'
                  : '2px solid var(--border-hover)',
                backgroundColor: task.isCompleted ? 'var(--color-income)' : 'var(--bg-input)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
            >
              {task.isCompleted && <Check size={14} strokeWidth={3} />}
            </span>
          </button>

          <div style={{ flex: 1, minWidth: 0, paddingTop: '0.2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              {task.time && (
                <span
                  className="stat-number"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    padding: '0.12rem 0.5rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                  }}
                >
                  <Clock size={11} />
                  {task.time}
                </span>
              )}

              <span
                style={{
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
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
                gap: '0.4rem',
                marginTop: '0.4rem',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.14rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: `color-mix(in srgb, ${catMeta.color} 13%, transparent)`,
                  color: catMeta.color,
                }}
              >
                {catMeta.renderIcon(12)}
                {catMeta.label}
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.14rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: priMeta.bg,
                  color: priMeta.color,
                }}
              >
                {priMeta.label}
              </span>

              {hasCost && (
                <span
                  className="stat-number"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '0.14rem 0.52rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: isLinked
                      ? 'var(--color-income-bg)'
                      : 'var(--color-warning-bg)',
                    color: isLinked ? 'var(--color-income)' : 'var(--color-warning)',
                  }}
                >
                  <Wallet size={11} />
                  คาดใช้ ฿{(task.estimatedCost ?? 0).toLocaleString('th-TH')}
                </span>
              )}

              {isLinked && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '0.14rem 0.52rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--color-income-bg)',
                    color: 'var(--color-income)',
                  }}
                >
                  <CheckCircle2 size={12} />
                  บันทึกรายจ่ายแล้ว
                </span>
              )}
            </div>

            {task.notes && (
              <p
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  marginTop: '0.35rem',
                  lineHeight: 1.45,
                }}
              >
                {task.notes}
              </p>
            )}
          </div>
        </div>

        {/* Right: Touch-friendly Actions (>=36px) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.375rem',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
          }}
        >
          {hasCost && !isLinked && (
            <Button
              variant="outline"
              size="sm"
              icon={<Receipt size={14} />}
              onClick={() => handleLogExpense(task)}
              isLoading={isBusy}
              style={{ minHeight: '36px' }}
              title="บันทึกรายจ่ายนี้ลงในรายการธุรกรรมทันที"
            >
              ลงรายจ่าย
            </Button>
          )}

          {!task.isCompleted && (
            <Button
              variant="secondary"
              size="sm"
              icon={<CalendarArrowUp size={14} />}
              onClick={() => handleMoveTomorrow(task)}
              disabled={isBusy}
              style={{ minHeight: '36px' }}
              title="เลื่อนกิจกรรมนี้ไปวันพรุ่งนี้"
            >
              เลื่อนไปพรุ่งนี้
            </Button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingTask(task);
              setIsTaskModalOpen(true);
            }}
            aria-label={`แก้ไข ${task.title}`}
            title="แก้ไขแผนงาน"
            className="icon-btn"
            style={{ width: '36px', height: '36px' }}
          >
            <Edit2 size={15} />
          </button>

          <button
            type="button"
            onClick={() => setDeletingTask(task)}
            aria-label={`ลบ ${task.title}`}
            title="ลบแผนงาน"
            className="icon-btn"
            style={{ width: '36px', height: '36px', color: 'var(--color-expense)' }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  const scopeDisplayLabel =
    scopeMode === 'week'
      ? `สัปดาห์นี้ (${formatThaiDateAD(todayStr)} – ${formatThaiDateAD(weekEndStr)})`
      : `${formatRelativeThaiDate(activeTargetDate, todayStr)} · ${formatThaiDateAD(activeTargetDate)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Date Scope Selector Bar */}
      <Card padding="sm">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {/* Quick Scope Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            {(
              [
                { key: 'today', label: 'วันนี้' },
                { key: 'tomorrow', label: 'พรุ่งนี้' },
                { key: 'week', label: 'สัปดาห์นี้ (7 วัน)' },
              ] as const
            ).map((pill) => {
              const active = scopeMode === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => handleSelectScope(pill.key)}
                  style={{
                    padding: '0.45rem 0.9rem',
                    minHeight: '36px',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.8375rem',
                    fontWeight: active ? 600 : 500,
                    border: active
                      ? '1.5px solid var(--color-primary)'
                      : '1px solid var(--border-color)',
                    backgroundColor: active ? 'var(--color-primary)' : 'var(--bg-surface-2)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Prev/Next Day + Native Date Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => handleStepDay(-1)}
              aria-label="วันก่อนหน้า"
              title="วันก่อนหน้า"
              className="icon-btn"
              style={{ width: '36px', height: '36px' }}
            >
              <ChevronLeft size={16} />
            </button>

            <input
              type="date"
              aria-label="เลือกวันที่แผนประจำวัน"
              value={activeTargetDate}
              onChange={(e) => handlePickDate(e.target.value)}
              className="input-field"
              style={{
                width: 'auto',
                minHeight: '36px',
                padding: '0.35rem 0.65rem',
                fontSize: '0.85rem',
              }}
            />

            <button
              type="button"
              onClick={() => handleStepDay(1)}
              aria-label="วันถัดไป"
              title="วันถัดไป"
              className="icon-btn"
              style={{ width: '36px', height: '36px' }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Card>

      {/* Daily Summary Strip (Progress + Safe-to-Spend Financial Link) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '0.9rem',
        }}
      >
        {/* Task Progress Card */}
        <Card padding="sm">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.55rem',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CalendarCheck2 size={18} color="var(--color-primary)" />
              <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {scopeDisplayLabel}
              </span>
            </div>
            <span
              className="stat-number"
              style={{
                fontSize: '0.8125rem',
                fontWeight: 700,
                color:
                  totalCount > 0 && completedCount === totalCount
                    ? 'var(--color-income)'
                    : 'var(--color-primary)',
              }}
            >
              เสร็จแล้ว {completedCount} / {totalCount} กิจกรรม
            </span>
          </div>

          <div
            style={{
              width: '100%',
              height: '8px',
              backgroundColor: 'var(--bg-surface-2)',
              borderRadius: 'var(--radius-pill)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${completionPct}%`,
                height: '100%',
                backgroundColor:
                  totalCount > 0 && completedCount === totalCount
                    ? 'var(--color-income)'
                    : 'var(--color-primary)',
                borderRadius: 'var(--radius-pill)',
                transition: 'width 0.35s ease',
              }}
            />
          </div>
        </Card>

        {/* Financial Link Card: Planned Cost vs Safe-to-Spend per Day */}
        <div
          className="fintech-card"
          style={{
            padding: '1rem',
            backgroundColor: isOverBudget
              ? 'var(--color-expense-bg)'
              : isWithinSafeBudget
                ? 'var(--color-income-bg)'
                : 'var(--color-warning-bg)',
            borderColor: isOverBudget
              ? 'var(--color-expense-border)'
              : isWithinSafeBudget
                ? 'var(--color-income-border)'
                : 'var(--color-warning-border)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '0.35rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            {isOverBudget ? (
              <AlertTriangle size={17} color="var(--color-expense)" />
            ) : (
              <Sparkles size={17} color="var(--color-income)" />
            )}
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: isOverBudget ? 'var(--color-expense)' : 'var(--color-income)',
              }}
            >
              {isOverBudget
                ? 'งบประมาณวันนี้ตึงตัว / เกิน Safe-to-Spend'
                : 'แผนใช้จ่ายอยู่ในกรอบ Safe-to-Spend'}
            </span>
          </div>

          <div
            className="stat-number"
            style={{
              fontSize: '0.92rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              lineHeight: 1.45,
            }}
          >
            {scopeMode === 'week' ? 'แผน 7 วันคาดใช้' : 'แผนวันนี้คาดใช้'}{' '}
            <strong style={{ color: isOverBudget ? 'var(--color-expense)' : 'var(--text-primary)' }}>
              ฿{plannedEstimatedCost.toLocaleString('th-TH')}
            </strong>{' '}
            · งบใช้ได้ปลอดภัยต่อวัน{' '}
            <strong style={{ color: dailySafeBudget >= 0 ? 'var(--color-income)' : 'var(--color-expense)' }}>
              {dailySafeBudget < 0 ? '-' : ''}฿{Math.abs(dailySafeBudget).toLocaleString('th-TH')}
            </strong>
          </div>
        </div>
      </div>

      {/* Fast Quick-Add Task Bar */}
      <Card padding="md">
        <form onSubmit={handleQuickAdd} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              เพิ่มแผนกิจกรรมด่วน ({formatRelativeThaiDate(scopeMode === 'week' ? todayStr : activeTargetDate, todayStr)})
            </span>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setIsTaskModalOpen(true);
              }}
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--color-primary)',
                cursor: 'pointer',
              }}
            >
              + เพิ่มแบบละเอียด (พร้อมโน้ต/หมวดรายจ่าย)
            </button>
          </div>

          {/* Primary Input Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(200px, 1fr) auto',
              gap: '0.55rem',
            }}
          >
            <input
              type="text"
              placeholder="เช่น ประชุมทีม, ซื้อของเข้าบ้าน, ออกกำลังกาย, จ่ายค่าเน็ต"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              maxLength={120}
              className="input-field"
              aria-label="ชื่อแผนกิจกรรมใหม่"
            />
            <Button
              type="submit"
              variant="primary"
              icon={<Plus size={16} />}
              isLoading={isQuickAdding}
              disabled={!quickTitle.trim()}
            >
              เพิ่มแผน
            </Button>
          </div>

          {/* Life Category Pills with Lucide Icons & Color Accents */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
            {LIFE_CATEGORY_LIST.map((cat) => {
              const active = quickCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setQuickCategory(cat.key)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.34rem 0.65rem',
                    minHeight: '34px',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.78rem',
                    fontWeight: active ? 600 : 500,
                    border: active ? `1.5px solid ${cat.color}` : '1px solid var(--border-color)',
                    backgroundColor: active
                      ? `color-mix(in srgb, ${cat.color} 14%, transparent)`
                      : 'var(--bg-surface-2)',
                    color: active ? cat.color : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.14s ease',
                  }}
                >
                  {cat.renderIcon(13)}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Secondary Compact Options Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            {/* Optional Time */}
            <input
              type="time"
              aria-label="เวลา (ไม่บังคับ)"
              value={quickTime}
              onChange={(e) => setQuickTime(e.target.value)}
              className="input-field"
              style={{ width: '126px', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
            />

            {/* Priority Pills */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              {(['high', 'medium', 'low'] as const).map((pKey) => {
                const meta = TASK_PRIORITY_META[pKey];
                const active = quickPriority === pKey;
                return (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => setQuickPriority(pKey)}
                    style={{
                      padding: '0.38rem 0.65rem',
                      minHeight: '34px',
                      borderRadius: 'var(--radius-pill)',
                      fontSize: '0.78rem',
                      fontWeight: active ? 600 : 500,
                      border: active ? `1.5px solid ${meta.color}` : '1px solid var(--border-color)',
                      backgroundColor: active ? meta.bg : 'var(--bg-surface-2)',
                      color: active ? meta.color : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {/* Optional Estimated Cost */}
            <div style={{ position: 'relative', width: '148px' }}>
              <span
                style={{
                  position: 'absolute',
                  left: '0.65rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              >
                ฿
              </span>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="คาดใช้ (บาท)"
                aria-label="ค่าใช้จ่ายประมาณการ"
                value={quickCost}
                onChange={(e) => setQuickCost(e.target.value)}
                className="input-field stat-number"
                style={{ padding: '0.4rem 0.6rem 0.4rem 1.55rem', fontSize: '0.82rem' }}
              />
            </div>
          </div>
        </form>
      </Card>

      {/* Chronological Schedule Checklist */}
      {scopedTasks.length === 0 ? (
        <div
          className="fintech-card"
          style={{
            padding: '2.75rem 1.25rem',
            textAlign: 'center',
            borderStyle: 'dashed',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CalendarCheck2 size={26} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
              ยังไม่มีแผนกิจกรรมสำหรับช่วงเวลานี้
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, maxWidth: '420px' }}>
              เริ่มเพิ่มแผนแรกของวัน เช่น งานสำคัญ นัดหมาย ออกกำลังกาย หรือธุระที่มีค่าใช้จ่าย เพื่อจัดระเบียบชีวิตและการเงินไปพร้อมกัน
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus size={15} />}
            onClick={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
          >
            เพิ่มแผนแรกของวันนี้
          </Button>
        </div>
      ) : scopeMode === 'week' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {groupedWeekTasks.map(([dateKey, dayTasks]) => (
            <div key={dateKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 0.25rem',
                }}
              >
                <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', margin: 0 }}>
                  {formatRelativeThaiDate(dateKey, todayStr)} — {formatThaiDateAD(dateKey)}
                </h4>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {dayTasks.filter((t) => t.isCompleted).length}/{dayTasks.length} เสร็จแล้ว
                </span>
              </div>
              {dayTasks.map(renderTaskRow)}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {scopedTasks.map(renderTaskRow)}
        </div>
      )}

      {/* Create/Edit Task Modal */}
      <PlannerTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        task={editingTask}
        defaultDate={scopeMode === 'week' ? todayStr : activeTargetDate}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        maxWidth="420px"
        title="ยืนยันการลบแผนงาน"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingTask(null)} disabled={isDeleting}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
            >
              ลบแผนงาน
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          คุณต้องการลบแผนงาน{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingTask?.title}&rdquo;
          </strong>{' '}
          ใช่หรือไม่?
        </p>
      </Modal>
    </div>
  );
};

export default DailyLifePlannerPanel;
