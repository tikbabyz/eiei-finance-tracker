'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Plus,
  Repeat,
  SmilePlus,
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
  MAX_PLACED_STICKERS_PER_DAY,
  MochiStickerId,
  PlannedCashflowItem,
} from '../../types/planner';
import {
  addDays,
  parseLocalDate,
  round2,
} from '../../utils/dateUtils';

const WEEKDAYS_SHORT_TH = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'] as const;
const WEEKDAYS_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_SHORT_TH = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;
const MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function getTaskPillClass(lifeCategory?: LifeCategory): string {
  switch (lifeCategory) {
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

function getCommitmentPillClass(item: PlannedCashflowItem): string {
  if (item.kind === 'recurring_income') return 'mochi-pill-mint';
  if (item.kind === 'debt_due') return 'mochi-pill-pink';
  return 'mochi-pill-butter';
}

function formatShortDayMonth(dateStr: string, isEn: boolean): string {
  const monthIdx = Number.parseInt(dateStr.slice(5, 7), 10) - 1;
  const dayNum = Number.parseInt(dateStr.slice(8, 10), 10);
  const months = isEn ? MONTHS_SHORT_EN : MONTHS_SHORT_TH;
  return isEn ? `${months[monthIdx] ?? ''} ${dayNum}` : `${dayNum} ${months[monthIdx] ?? ''}`;
}

export interface WeeklyMochiSpreadProps {
  todayStr: string;
}

export const WeeklyMochiSpread: React.FC<WeeklyMochiSpreadProps> = ({ todayStr }) => {
  const {
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    plannerJournal,
    setWeekStartsOnMonday,
    addPlacedSticker,
    updatePlacedSticker,
    removePlacedSticker,
    clearDayStickers,
    addPlannerTask,
    togglePlannerTask,
    addTransaction,
    recordDebtPayment,
  } = useFinance();
  const { isEn, t, bi, formatDate } = useTranslation();

  const [weekAnchorDate, setWeekAnchorDate] = useState<string>(todayStr);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [stickerModalDate, setStickerModalDate] = useState<string | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [isStageDropTarget, setIsStageDropTarget] = useState<boolean>(false);
  const [taskModalDate, setTaskModalDate] = useState<string | null>(null);
  const [quickAddDate, setQuickAddDate] = useState<string | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState<string>('');
  const [isSubmittingQuickAdd, setIsSubmittingQuickAdd] = useState<boolean>(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const weekStartsOnMonday = plannerJournal.weekStartsOnMonday;

  const weekDates = useMemo(() => {
    const anchor = parseLocalDate(weekAnchorDate);
    const dow = anchor.getDay(); // 0=Sun..6=Sat
    const offsetToStart = weekStartsOnMonday ? (dow + 6) % 7 : dow;
    const startDate = addDays(weekAnchorDate, -offsetToStart);
    return Array.from({ length: 7 }, (_, idx) => addDays(startDate, idx));
  }, [weekAnchorDate, weekStartsOnMonday]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDates[0];
    const last = weekDates[6];
    const firstYear = first.slice(0, 4);
    const lastYear = last.slice(0, 4);
    if (firstYear === lastYear) {
      return `${formatShortDayMonth(first, isEn)} – ${formatShortDayMonth(last, isEn)} ${lastYear}`;
    }
    return `${formatDate(first)} – ${formatDate(last)}`;
  }, [weekDates, isEn, formatDate]);

  const isCurrentWeek = weekDates.includes(todayStr);

  // Build calendar cells for the 1 or 2 months covered by this 7-day window
  const dayCellByDate = useMemo(() => {
    const uniqueMonths = Array.from(new Set(weekDates.map((d) => d.slice(0, 7))));
    const map = new Map<string, CalendarDayCell>();

    for (const monthStr of uniqueMonths) {
      const targetBudget = budgets.find((b) => b.month === monthStr);
      const cal = CashflowPlannerEngine.buildMonthlyCashflowCalendar(monthStr, {
        transactions,
        recurringTransactions,
        debts,
        plannerTasks,
        categories,
        salaryPlan,
        monthlyBudget: targetBudget,
        savingsGoals,
        todayStr,
      });
      for (const cell of cal.days) {
        map.set(cell.date, cell);
      }
    }

    return map;
  }, [
    weekDates,
    budgets,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    savingsGoals,
    todayStr,
  ]);

  const weeklySummary = useMemo(() => {
    let totalTasks = 0;
    let completedTasks = 0;
    let totalActualIncome = 0;
    let totalActualExpense = 0;
    let unpaidCommitments = 0;

    for (const date of weekDates) {
      const cell = dayCellByDate.get(date);
      if (!cell) continue;
      totalTasks += cell.taskCount;
      completedTasks += cell.completedTaskCount;
      totalActualIncome = round2(totalActualIncome + cell.actualInflow);
      totalActualExpense = round2(totalActualExpense + cell.actualOutflow);
      unpaidCommitments += cell.items.filter(
        (it) =>
          (it.kind === 'debt_due' || it.kind === 'recurring_expense') &&
          it.status !== 'paid'
      ).length;
    }

    return {
      totalTasks,
      completedTasks,
      totalActualIncome,
      totalActualExpense,
      unpaidCommitments,
    };
  }, [weekDates, dayCellByDate]);

  const handleToggleWeekStart = () => {
    SoundSynthesizer.playClickSound();
    setWeekStartsOnMonday(!weekStartsOnMonday);
  };

  const handleQuickAddSubmit = async (e: React.FormEvent, dateStr: string) => {
    e.preventDefault();
    const trimmed = quickAddTitle.trim();
    if (!trimmed) return;

    setIsSubmittingQuickAdd(true);
    SoundSynthesizer.playClickSound();
    try {
      const ok = await addPlannerTask({
        title: trimmed,
        date: dateStr,
        lifeCategory: 'personal',
        priority: 'medium',
        isCompleted: false,
      });
      if (ok) {
        setQuickAddTitle('');
        setQuickAddDate(null);
      }
    } finally {
      setIsSubmittingQuickAdd(false);
    }
  };

  const handleMarkCommitmentPaid = async (item: PlannedCashflowItem) => {
    if (item.status === 'paid') return;
    setBusyItemId(item.id);
    SoundSynthesizer.playCoinSound();
    try {
      if (item.kind === 'debt_due') {
        const targetMonth = item.date.length >= 7 ? item.date.slice(0, 7) : undefined;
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

  const handleAddSticker = (
    dateStr: string,
    stickerId: MochiStickerId,
    initial?: { x: number; y: number; scale?: number; rotation?: number }
  ) => {
    SoundSynthesizer.playClickSound();
    addPlacedSticker(dateStr, stickerId, initial);
  };

  const handleClearStickers = (dateStr: string) => {
    SoundSynthesizer.playClickSound();
    setSelectedStickerId(null);
    clearDayStickers(dateStr);
  };

  const activePlacedStickers = useMemo(
    () => (stickerModalDate ? getPlacedStickersForDate(plannerJournal, stickerModalDate) : []),
    [plannerJournal, stickerModalDate]
  );

  return (
    <div className="mochi-notebook">
      <div className="mochi-weekly-spread">
        {/* Weekly Spread Header */}
        <div className="mochi-page-header">
          <div className="mochi-page-title-wrap">
            <MochiSticker id="mochi_happy" size={32} decorative />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h2 className="mochi-page-title" style={{ margin: 0 }}>
                  {bi('แผนรายสัปดาห์', 'Weekly Planner')}
                </h2>
                <span className="mochi-page-year-pill">{weekRangeLabel}</span>
              </div>
              <p
                style={{
                  margin: '0.18rem 0 0 0',
                  fontSize: '0.76rem',
                  color: 'var(--mochi-ink-soft)',
                }}
              >
                {bi('เสร็จแล้ว', 'Done')} {weeklySummary.completedTasks}/{weeklySummary.totalTasks}{' '}
                {bi('แผน', 'tasks')}
                {weeklySummary.totalActualIncome > 0 && (
                  <>
                    {' '}
                    · {bi('รับจริง', 'In')}{' '}
                    <strong style={{ color: 'var(--mochi-income)' }}>
                      +฿{weeklySummary.totalActualIncome.toLocaleString('th-TH')}
                    </strong>
                  </>
                )}{' '}
                · {bi('จ่ายจริง', 'Out')}{' '}
                <strong style={{ color: 'var(--mochi-expense)' }}>
                  -฿{weeklySummary.totalActualExpense.toLocaleString('th-TH')}
                </strong>
                {weeklySummary.unpaidCommitments > 0 && (
                  <>
                    {' '}
                    · {bi('บิลรอจ่าย', 'Due bills')}{' '}
                    <strong style={{ color: 'var(--mochi-warning)' }}>
                      {weeklySummary.unpaidCommitments} {t('common.items')}
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mochi-toolbar-group">
            <button
              type="button"
              className="mochi-btn mochi-btn-sm"
              onClick={handleToggleWeekStart}
              title={bi(
                'สลับวันเริ่มต้นสัปดาห์ระหว่างวันจันทร์และวันอาทิตย์',
                'Switch week start between Monday and Sunday'
              )}
            >
              <CalendarDays size={13} />
              <span>
                {weekStartsOnMonday
                  ? bi('เริ่ม จ.', 'Start Mon')
                  : bi('เริ่ม อา.', 'Start Sun')}
              </span>
            </button>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <button
                type="button"
                className="mochi-btn mochi-btn-sm"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setWeekAnchorDate((prev) => addDays(prev, -7));
                }}
                aria-label={bi('สัปดาห์ก่อนหน้า', 'Previous week')}
              >
                <ChevronLeft size={14} />
                <span>{bi('สัปดาห์ก่อน', 'Prev')}</span>
              </button>

              <button
                type="button"
                className={`mochi-btn mochi-btn-sm ${isCurrentWeek ? 'mochi-btn-soft' : ''}`}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setWeekAnchorDate(todayStr);
                  setSelectedDate(todayStr);
                }}
              >
                {bi('สัปดาห์นี้', 'This Week')}
              </button>

              <button
                type="button"
                className="mochi-btn mochi-btn-sm"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setWeekAnchorDate((prev) => addDays(prev, 7));
                }}
                aria-label={bi('สัปดาห์ถัดไป', 'Next week')}
              >
                <span>{bi('สัปดาห์ถัดไป', 'Next')}</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* 7-Day Pastel Weekly Grid */}
        <div className="mochi-weekly-grid">
          {weekDates.map((dateStr) => {
            const parsed = parseLocalDate(dateStr);
            const weekdayShort = (isEn ? WEEKDAYS_SHORT_EN : WEEKDAYS_SHORT_TH)[parsed.getDay()];
            const isWeekend = parsed.getDay() === 0 || parsed.getDay() === 6;
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;

            const cell = dayCellByDate.get(dateStr);
            const dayPlacedStickers = getPlacedStickersForDate(plannerJournal, dateStr);

            const dayTasks = plannerTasks
              .filter((t) => t.date === dateStr)
              .sort((a, b) => {
                if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
                const tA = a.time ?? '99:99';
                const tB = b.time ?? '99:99';
                return tA.localeCompare(tB);
              });

            const dayCommitments = (cell?.items ?? []).filter(
              (item) =>
                item.kind === 'debt_due' ||
                item.kind === 'recurring_expense' ||
                item.kind === 'recurring_income'
            );

            const actualOutflow = cell?.actualOutflow ?? 0;
            const actualInflow = cell?.actualInflow ?? 0;
            const isAddingHere = quickAddDate === dateStr;

            return (
              <div
                key={dateStr}
                className={`mochi-weekly-col ${isToday ? 'is-today' : ''} ${
                  isSelected && !isToday ? 'is-selected' : ''
                }`.trim()}
                onClick={() => setSelectedDate(dateStr)}
              >
                {/* Pastel Column Header */}
                <div className="mochi-weekly-col-head">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: isWeekend ? 'var(--mochi-pink-deep)' : 'var(--mochi-ink-soft)',
                        }}
                      >
                        {weekdayShort}
                      </span>
                      <span
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: 'var(--mochi-ink-strong)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatShortDayMonth(dateStr, isEn)}
                      </span>
                    </div>
                    {isToday && (
                      <span
                        className="mochi-pill mochi-pill-pink"
                        style={{ marginTop: '0.2rem', fontSize: '0.62rem' }}
                      >
                        {bi('วันนี้ ✿', 'Today ✿')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="mochi-icon-btn"
                    style={{ width: '28px', height: '28px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      SoundSynthesizer.playClickSound();
                      setStickerModalDate(dateStr);
                    }}
                    title={bi(
                      `แปะสติกเกอร์วันที่ ${formatShortDayMonth(dateStr, false)}`,
                      `Add stickers for ${formatShortDayMonth(dateStr, true)}`
                    )}
                    aria-label={bi(
                      `แปะสติกเกอร์วันที่ ${formatDate(dateStr)}`,
                      `Add stickers for ${formatDate(dateStr)}`
                    )}
                  >
                    <SmilePlus size={14} />
                  </button>
                </div>

                {/* Day Stickers Strip */}
                {dayPlacedStickers.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.22rem',
                      padding: '0.35rem 0.55rem 0.1rem 0.55rem',
                    }}
                  >
                    {dayPlacedStickers.map((st) => (
                      <button
                        key={st.instanceId}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStickerModalDate(dateStr);
                          setSelectedStickerId(st.instanceId);
                        }}
                        title={bi('แตะเพื่อปรับสติกเกอร์วันนี้', 'Tap to edit stickers for this day')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          lineHeight: 1,
                          transform: `rotate(${Math.max(-18, Math.min(18, st.rotation))}deg)`,
                        }}
                      >
                        <MochiSticker id={st.stickerId} size={24} decorative />
                      </button>
                    ))}
                  </div>
                )}

                {/* Column Body: Tasks & Commitments */}
                <div className="mochi-weekly-col-body">
                  {/* Daily Tasks */}
                  {dayTasks.map((task) => {
                    const pillClass = getTaskPillClass(task.lifeCategory);
                    const catMeta = LIFE_CATEGORY_META[task.lifeCategory];
                    const catLabel = catMeta ? (isEn ? catMeta.labelEn : catMeta.label) : '';
                    return (
                      <div
                        key={task.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.35rem',
                          padding: '0.3rem 0.35rem',
                          borderRadius: '10px',
                          backgroundColor: 'var(--mochi-paper)',
                          border: '1px solid var(--mochi-border)',
                        }}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={task.isCompleted}
                          aria-label={bi(`สลับสถานะ ${task.title}`, `Toggle ${task.title}`)}
                          className="mochi-priority-check"
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '5px',
                            backgroundColor: task.isCompleted
                              ? 'var(--mochi-accent-fill)'
                              : 'var(--mochi-paper)',
                            borderColor: task.isCompleted
                              ? 'var(--mochi-accent-fill)'
                              : 'var(--mochi-pink-accent)',
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            SoundSynthesizer.playClickSound();
                            void togglePlannerTask(task.id);
                          }}
                        >
                          {task.isCompleted && <Check size={11} strokeWidth={3} />}
                        </button>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            className={`mochi-pill ${pillClass} ${
                              task.isCompleted ? 'mochi-pill-done' : ''
                            }`.trim()}
                            style={{
                              width: '100%',
                              justifyContent: 'flex-start',
                              whiteSpace: 'normal',
                              wordBreak: 'break-word',
                            }}
                            title={`${catLabel} · ${task.title}`}
                          >
                            {task.time && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '2px',
                                  opacity: 0.85,
                                  flexShrink: 0,
                                }}
                              >
                                <Clock size={10} />
                                {task.time}
                              </span>
                            )}
                            <span>{task.title}</span>
                          </div>
                          {task.estimatedCost !== undefined && task.estimatedCost > 0 && (
                            <div
                              style={{
                                fontSize: '0.64rem',
                                color:
                                  task.flowType === 'income'
                                    ? 'var(--mochi-income)'
                                    : 'var(--mochi-ink-muted)',
                                fontWeight: task.flowType === 'income' ? 700 : 500,
                                marginTop: '0.16rem',
                                paddingLeft: '0.2rem',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {task.flowType === 'income'
                                ? `${bi('คาดรับ', 'Est. In')} +฿${task.estimatedCost.toLocaleString('th-TH')}`
                                : `${bi('คาดใช้', 'Est.')} -฿${task.estimatedCost.toLocaleString('th-TH')}`}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Scheduled Bills / Debt Installments */}
                  {dayCommitments.map((item) => {
                    const isPaid = item.status === 'paid';
                    const isInflow = item.direction === 'inflow';
                    const isBusy = busyItemId === item.id;
                    const pillClass = getCommitmentPillClass(item);

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.22rem',
                          padding: '0.32rem 0.4rem',
                          borderRadius: '10px',
                          backgroundColor:
                            item.status === 'overdue'
                              ? 'var(--mochi-expense-bg)'
                              : 'var(--mochi-paper)',
                          border:
                            item.status === 'overdue'
                              ? '1px solid var(--mochi-expense)'
                              : '1px dashed var(--mochi-border-strong)',
                        }}
                      >
                        <div
                          className={`mochi-pill ${pillClass} ${
                            isPaid ? 'mochi-pill-done' : ''
                          }`.trim()}
                          style={{ width: '100%', justifyContent: 'flex-start' }}
                          title={item.title}
                        >
                          {item.kind === 'debt_due' ? (
                            <CreditCard size={10} style={{ flexShrink: 0 }} />
                          ) : (
                            <Repeat size={10} style={{ flexShrink: 0 }} />
                          )}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.title}
                          </span>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.25rem',
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          <span
                            style={{
                              color: isInflow ? 'var(--mochi-income)' : 'var(--mochi-expense)',
                            }}
                          >
                            {isInflow ? '+' : '-'}฿{item.amount.toLocaleString('th-TH')}
                          </span>
                          {isPaid ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '2px',
                                color: 'var(--mochi-income)',
                                fontSize: '0.63rem',
                              }}
                            >
                              <CheckCircle2 size={10} />
                              {isInflow ? bi('รับแล้ว', 'Received') : bi('จ่ายแล้ว', 'Paid')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleMarkCommitmentPaid(item);
                              }}
                              className="mochi-btn mochi-btn-soft"
                              style={{
                                padding: '0.12rem 0.42rem',
                                fontSize: '0.62rem',
                                borderRadius: '999px',
                              }}
                            >
                              {isInflow ? bi('รับแล้ว', 'Mark Received') : bi('จ่ายแล้ว', 'Mark Paid')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {dayTasks.length === 0 && dayCommitments.length === 0 && !isAddingHere && (
                    <div
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '0.6rem 0.25rem',
                        fontSize: '0.72rem',
                        color: 'var(--mochi-ink-muted)',
                      }}
                    >
                      {bi('วันสบายๆ ไม่มีรายการ', 'Clear day, no items')}
                    </div>
                  )}

                  {/* Inline Quick Add Form or Trigger Button */}
                  {isAddingHere ? (
                    <form
                      onSubmit={(e) => void handleQuickAddSubmit(e, dateStr)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        marginTop: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.3rem',
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={quickAddTitle}
                        onChange={(e) => setQuickAddTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setQuickAddDate(null);
                            setQuickAddTitle('');
                          }
                        }}
                        placeholder={bi('ชื่อแผนใหม่...', 'New task...')}
                        maxLength={120}
                        className="mochi-input"
                        style={{ padding: '0.32rem 0.5rem', fontSize: '0.75rem' }}
                      />
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button
                          type="submit"
                          disabled={isSubmittingQuickAdd || !quickAddTitle.trim()}
                          className="mochi-btn mochi-btn-primary mochi-btn-sm"
                          style={{ flex: 1, padding: '0.24rem 0.45rem', fontSize: '0.7rem' }}
                        >
                          {t('common.add')}
                        </button>
                        <button
                          type="button"
                          className="mochi-icon-btn"
                          style={{ width: '26px', height: '26px' }}
                          onClick={() => {
                            setQuickAddDate(null);
                            setQuickAddTitle('');
                          }}
                          aria-label={t('common.cancel')}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      style={{
                        marginTop: 'auto',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        paddingTop: '0.2rem',
                      }}
                    >
                      <button
                        type="button"
                        className="mochi-btn mochi-btn-ghost mochi-btn-sm"
                        style={{
                          flex: 1,
                          padding: '0.25rem 0.45rem',
                          fontSize: '0.72rem',
                          border: '1px dashed var(--mochi-border-strong)',
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuickAddDate(dateStr);
                          setQuickAddTitle('');
                        }}
                      >
                        <Plus size={12} />
                        <span>{bi('เพิ่ม...', 'Add...')}</span>
                      </button>
                      <button
                        type="button"
                        className="mochi-icon-btn"
                        style={{ width: '26px', height: '26px' }}
                        title={bi(
                          'เพิ่มแบบละเอียด (พร้อมเวลา/ค่าใช้จ่าย)',
                          'Add detailed task (with time/cost)'
                        )}
                        aria-label={bi(
                          `เพิ่มแผนละเอียดวันที่ ${formatDate(dateStr)}`,
                          `Add detailed task for ${formatDate(dateStr)}`
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTaskModalDate(dateStr);
                        }}
                      >
                        <Clock size={12} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Column Footer: Both Actual Income (+฿) and Actual Expense (-฿) */}
                <div
                  className="mochi-weekly-col-footer"
                  style={{ flexWrap: 'wrap', gap: '0.25rem' }}
                >
                  <span style={{ color: 'var(--mochi-ink-muted)', fontSize: '0.66rem' }}>
                    {bi('สรุปวัน', 'Daily')}
                  </span>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.28rem',
                      flexWrap: 'wrap',
                      justifyContent: 'flex-end',
                    }}
                  >
                    {actualInflow > 0 && (
                      <span
                        className="mochi-cal-cashflow-chip is-income"
                        style={{ padding: '0.06rem 0.34rem', fontSize: '0.66rem' }}
                      >
                        +฿{actualInflow.toLocaleString('th-TH')}
                      </span>
                    )}
                    {actualOutflow > 0 && (
                      <span
                        className="mochi-cal-cashflow-chip is-expense"
                        style={{ padding: '0.06rem 0.34rem', fontSize: '0.66rem' }}
                      >
                        -฿{actualOutflow.toLocaleString('th-TH')}
                      </span>
                    )}
                    {actualInflow === 0 && actualOutflow === 0 && (
                      <span style={{ color: 'var(--mochi-ink-muted)', fontSize: '0.68rem' }}>
                        ฿0
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Sticker Picker Modal for Selected Day */}
      <Modal
        isOpen={Boolean(stickerModalDate)}
        onClose={() => {
          setStickerModalDate(null);
          setSelectedStickerId(null);
          setIsStageDropTarget(false);
        }}
        maxWidth="760px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <MochiSticker id="sparkle" size={24} decorative />
            <span>
              {bi('สติกเกอร์ประจำวัน', 'Daily Stickers')}{' '}
              {stickerModalDate ? formatDate(stickerModalDate) : ''}
            </span>
          </div>
        }
      >
        {stickerModalDate && (
          <div className="mochi-planner-scope" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div
              className={`mochi-day-stage ${isStageDropTarget ? 'is-drop-target' : ''}`.trim()}
              style={{ minHeight: '185px' }}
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
                handleAddSticker(stickerModalDate, raw, { x, y, scale: 1, rotation: 0 });
              }}
            >
              {activePlacedStickers.length === 0 && (
                <div className="mochi-day-stage-empty">
                  <MochiSticker id="sparkle" size={28} decorative />
                  <span>
                    {bi(
                      'แตะหรือลากสติกเกอร์ด้านล่างมาวางบนกระดานนี้ได้เลย ✨',
                      'Tap or drag stickers below onto this board ✨'
                    )}
                  </span>
                </div>
              )}
              <InteractiveStickerLayer
                date={stickerModalDate}
                stickers={activePlacedStickers}
                baseSize={48}
                selectedInstanceId={selectedStickerId}
                onSelectInstance={setSelectedStickerId}
                onUpdateSticker={updatePlacedSticker}
                onRemoveSticker={removePlacedSticker}
              />
            </div>

            <MochiStickerPackSheet
              selectedStickers={activePlacedStickers.map((s) => s.stickerId)}
              selectedDateLabel={formatDate(stickerModalDate)}
              maxPerDay={MAX_PLACED_STICKERS_PER_DAY}
              onAddSticker={(sid) => handleAddSticker(stickerModalDate, sid)}
              onClearDay={() => handleClearStickers(stickerModalDate)}
            />
          </div>
        )}
      </Modal>

      {/* Detailed Task Modal for Selected Column Date */}
      <PlannerTaskModal
        isOpen={Boolean(taskModalDate)}
        onClose={() => setTaskModalDate(null)}
        defaultDate={taskModalDate ?? todayStr}
      />
    </div>
  );
};

export default WeeklyMochiSpread;
