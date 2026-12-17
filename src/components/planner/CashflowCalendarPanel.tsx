'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  CheckCircle2,
  AlertOctagon,
  Clock,
  CreditCard,
  Repeat,
  CalendarCheck2,
  Receipt,
  Sparkles,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  CalendarDayCell,
  MonthlyCashflowCalendar,
  PlannedCashflowItem,
  PlannedItemStatus,
} from '../../types/planner';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { LIFE_CATEGORY_META, PlannerTaskModal } from './PlannerTaskModal';
import {
  formatRelativeThaiDate,
  formatThaiDateAD,
  formatThaiMonthAD,
  getCurrentMonthString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const WEEKDAY_HEADERS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

function getCommitmentStatusMeta(status: PlannedItemStatus) {
  switch (status) {
    case 'paid':
    case 'completed':
      return {
        label: 'จ่ายแล้ว',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
      };
    case 'overdue':
      return {
        label: 'เลยกำหนด',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
      };
    case 'due_today':
      return {
        label: 'ครบกำหนดวันนี้',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
      };
    default:
      return {
        label: 'กำลังจะถึง',
        color: 'var(--color-info)',
        bg: 'var(--color-info-bg)',
      };
  }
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
    addTransaction,
    recordDebtPayment,
    togglePlannerTask,
    logPlannerTaskExpense,
    openQuickAdd,
  } = useFinance();

  const currentMonth = getCurrentMonthString();
  const [selectedDateState, setSelectedDateState] = useState<string | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  // Derived selected date guaranteed to belong to selectedMonth (no useEffect needed)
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
    () => CashflowPlannerEngine.getCalendarGridCells(calendar, false),
    [calendar]
  );

  const selectedCell: CalendarDayCell | undefined = useMemo(
    () => calendar.days.find((d) => d.date === selectedDate),
    [calendar.days, selectedDate]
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

  const taskById = useMemo(() => {
    const map = new Map(plannerTasks.map((t) => [t.id, t]));
    return map;
  }, [plannerTasks]);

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
    if (!cell.inCurrentMonth) {
      const cellMonth = cell.date.slice(0, 7);
      onChangeMonth(cellMonth);
    }
    setSelectedDateState(cell.date);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Hero Safe-to-Spend Banner */}
      <div
        className="fintech-card"
        style={{
          padding: '1.25rem 1.35rem',
          backgroundColor: isSafeDeficit
            ? 'var(--color-expense-bg)'
            : isSafeTight
              ? 'var(--color-warning-bg)'
              : 'var(--color-income-bg)',
          borderColor: isSafeDeficit
            ? 'var(--color-expense-border)'
            : isSafeTight
              ? 'var(--color-warning-border)'
              : 'var(--color-income-border)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.3rem' }}>
              {isSafeDeficit ? (
                <AlertTriangle size={18} color="var(--color-expense)" />
              ) : (
                <Sparkles size={18} color={isSafeTight ? 'var(--color-warning)' : 'var(--color-income)'} />
              )}
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: isSafeDeficit
                    ? 'var(--color-expense)'
                    : isSafeTight
                      ? 'var(--color-warning)'
                      : 'var(--color-income)',
                }}
              >
                Safe-to-Spend คงเหลือทั้งเดือน ({formatThaiMonthAD(selectedMonth)})
              </span>
            </div>

            <div
              className="stat-number"
              style={{
                fontSize: '2rem',
                fontWeight: 800,
                lineHeight: 1.15,
                color: isSafeDeficit ? 'var(--color-expense)' : 'var(--color-income)',
              }}
            >
              {safeToSpend.safeToSpendTotal < 0 ? '-' : ''}฿
              {Math.abs(safeToSpend.safeToSpendTotal).toLocaleString('th-TH')}
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              {isSafeDeficit
                ? 'รายจ่ายและภาระผูกพันเดือนนี้เกินรายได้คาดการณ์ ควรชะลอรายจ่ายไม่จำเป็น'
                : `เหลืออีก ${safeToSpend.remainingDaysInMonth} วันในเดือนนี้`}
            </p>
          </div>

          <div
            style={{
              padding: '0.85rem 1.1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              minWidth: '190px',
            }}
          >
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              ใช้ได้อย่างปลอดภัยต่อวัน
            </div>
            <div
              className="stat-number"
              style={{
                fontSize: '1.45rem',
                fontWeight: 800,
                color: safeToSpend.safeToSpendPerDay >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                marginTop: '0.15rem',
              }}
            >
              {safeToSpend.safeToSpendPerDay < 0 ? '-' : ''}฿
              {Math.abs(safeToSpend.safeToSpendPerDay).toLocaleString('th-TH')}
              <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                {' '}
                / วัน
              </span>
            </div>
          </div>
        </div>

        {/* Transparent 4-Item Breakdown Formula Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.55rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>รายได้คาดการณ์</div>
            <div className="stat-number" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-income)' }}>
              +฿{expectedIncome.toLocaleString('th-TH')}
            </div>
          </div>

          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>− ใช้ไปแล้ว</div>
            <div className="stat-number" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-expense)' }}>
              -฿{safeToSpend.actualExpenseToDate.toLocaleString('th-TH')}
            </div>
          </div>

          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>− บิล/ค่างวดคงเหลือ</div>
            <div className="stat-number" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-warning)' }}>
              -฿{remainingBillsAndDebts.toLocaleString('th-TH')}
            </div>
          </div>

          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>− เป้าออม</div>
            <div className="stat-number" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-primary)' }}>
              -฿{safeToSpend.plannedSavingsTarget.toLocaleString('th-TH')}
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Calendar + Day Inspector Layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.15rem',
          alignItems: 'start',
        }}
      >
        {/* Monthly Calendar Grid Card */}
        <Card padding="md">
          {/* Calendar Month Navigator */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.9rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <button
                type="button"
                onClick={() => onChangeMonth(stepMonth(selectedMonth, -1))}
                aria-label="เดือนก่อนหน้า"
                className="icon-btn"
                style={{ width: '36px', height: '36px' }}
              >
                <ChevronLeft size={16} />
              </button>
              <h3
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                  minWidth: '132px',
                  textAlign: 'center',
                }}
              >
                {formatThaiMonthAD(selectedMonth)}
              </h3>
              <button
                type="button"
                onClick={() => onChangeMonth(stepMonth(selectedMonth, 1))}
                aria-label="เดือนถัดไป"
                className="icon-btn"
                style={{ width: '36px', height: '36px' }}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {selectedMonth !== currentMonth && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onChangeMonth(currentMonth);
                  setSelectedDateState(todayStr);
                }}
              >
                เดือนนี้
              </Button>
            )}
          </div>

          {/* Legend */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              marginBottom: '0.75rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-income)',
                }}
              />
              รายรับ
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-expense)',
                }}
              />
              บิล/งวดหนี้
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-primary)',
                }}
              />
              แผนชีวิต
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="calendar-grid" style={{ marginBottom: '0.35rem' }}>
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                style={{
                  textAlign: 'center',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  padding: '0.2rem 0',
                }}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="calendar-grid">
            {gridCells.map((cell) => {
              const isSelected = cell.date === selectedDate && cell.inCurrentMonth;
              const hasIncome = cell.actualInflow > 0 || cell.plannedInflow > 0;
              const hasBillOrDebt = cell.items.some(
                (it) =>
                  (it.kind === 'debt_due' || it.kind === 'recurring_expense') &&
                  it.status !== 'paid'
              );
              const hasExpenseActual = cell.actualOutflow > 0;
              const hasTasks = cell.taskCount > 0;

              const cellClassName = [
                'calendar-cell',
                !cell.inCurrentMonth ? 'calendar-cell-outside' : '',
                cell.isToday ? 'calendar-cell-today' : '',
                isSelected ? 'calendar-cell-selected' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => handleSelectCell(cell)}
                  className={cellClassName}
                  style={{
                    borderColor:
                      cell.hasOverdue && cell.inCurrentMonth
                        ? 'var(--color-expense)'
                        : undefined,
                    backgroundColor:
                      cell.hasOverdue && cell.inCurrentMonth && !cell.isToday && !isSelected
                        ? 'var(--color-expense-bg)'
                        : undefined,
                  }}
                  aria-label={`วันที่ ${formatThaiDateAD(cell.date)}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                    }}
                  >
                    <span
                      className="stat-number"
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: cell.isToday || isSelected ? 700 : 500,
                        color: cell.isToday ? 'var(--color-primary)' : 'var(--text-primary)',
                      }}
                    >
                      {cell.dayOfMonth}
                    </span>
                    {cell.hasOverdue && cell.inCurrentMonth && (
                      <span
                        title="มีรายการค้างชำระ"
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-expense)',
                        }}
                      />
                    )}
                  </div>

                  {/* Indicator Dots & Compact Count */}
                  {cell.inCurrentMonth && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.25rem',
                        marginTop: '0.35rem',
                      }}
                    >
                      {hasIncome && (
                        <span
                          title="มีรายรับ"
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--color-income)',
                          }}
                        />
                      )}
                      {(hasBillOrDebt || hasExpenseActual) && (
                        <span
                          title={hasBillOrDebt ? 'มีบิลหรือค่างวดครบกำหนด' : 'มีรายจ่าย'}
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor:
                              cell.hasOverdue || cell.hasDebtDue
                                ? 'var(--color-expense)'
                                : 'var(--color-warning)',
                          }}
                        />
                      )}
                      {hasTasks && (
                        <span
                          title={`แผนกิจกรรม ${cell.taskCount} รายการ`}
                          className="stat-number"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                          }}
                        >
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              backgroundColor: 'var(--color-primary)',
                            }}
                          />
                          {cell.taskCount}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Day Inspector Panel */}
        <Card padding="md">
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.65rem',
              paddingBottom: '0.875rem',
              borderBottom: '1px solid var(--border-subtle)',
              marginBottom: '1rem',
            }}
          >
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)' }}>
                {formatRelativeThaiDate(selectedDate, todayStr)}
              </span>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {formatThaiDateAD(selectedDate)}
              </h3>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => setIsTaskModalOpen(true)}
              >
                เพิ่มแผนวันนี้
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Wallet size={14} />}
                onClick={() => openQuickAdd({ date: selectedDate })}
              >
                ลงธุรกรรม
              </Button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {/* Section 1: Daily Life Tasks */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '0.5rem',
                }}
              >
                <CalendarCheck2 size={15} color="var(--color-primary)" />
                <span>แผนชีวิตประจำวันของวันนี้ ({dayTasks.length})</span>
              </div>

              {dayTasks.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  ยังไม่มีแผนกิจกรรมในวันนี้
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {dayTasks.map((item) => {
                    const task = taskById.get(item.sourceId);
                    const isCompleted = task ? task.isCompleted : item.status === 'completed';
                    const catMeta = item.lifeCategory
                      ? LIFE_CATEGORY_META[item.lifeCategory]
                      : LIFE_CATEGORY_META.personal;

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          padding: '0.6rem 0.75rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-surface-2)',
                          border: '1px solid var(--border-color)',
                          opacity: isCompleted ? 0.68 : 1,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                          <button
                            type="button"
                            onClick={() => {
                              SoundSynthesizer.playClickSound();
                              void togglePlannerTask(item.sourceId);
                            }}
                            aria-label={`สลับสถานะ ${item.title}`}
                            style={{
                              width: '22px',
                              height: '22px',
                              borderRadius: '6px',
                              border: isCompleted
                                ? '2px solid var(--color-income)'
                                : '2px solid var(--border-hover)',
                              backgroundColor: isCompleted ? 'var(--color-income)' : 'var(--bg-card)',
                              color: '#ffffff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              cursor: 'pointer',
                            }}
                          >
                            {isCompleted && <Check size={13} strokeWidth={3} />}
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '0.86rem',
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                                textDecoration: isCompleted ? 'line-through' : 'none',
                              }}
                            >
                              {item.time ? `${item.time} · ` : ''}
                              {item.title}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {catMeta.label}
                              {item.amount > 0
                                ? ` · คาดใช้ ฿${item.amount.toLocaleString('th-TH')}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        {item.amount > 0 && !item.linkedTransactionId && (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<Receipt size={13} />}
                            onClick={() => {
                              SoundSynthesizer.playCoinSound();
                              void logPlannerTaskExpense(item.sourceId);
                            }}
                          >
                            ลงรายจ่าย
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 2: Recurring Bills & Debt Installments */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '0.5rem',
                }}
              >
                <CreditCard size={15} color="var(--color-expense)" />
                <span>บิลประจำ &amp; งวดผ่อนชำระ ({dayCommitments.length})</span>
              </div>

              {dayCommitments.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  ไม่มีบิลประจำหรืองวดหนี้ครบกำหนดในวันนี้
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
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
                          gap: '0.55rem',
                          padding: '0.68rem 0.8rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-surface-2)',
                          border:
                            item.status === 'overdue'
                              ? '1px solid var(--color-expense-border)'
                              : '1px solid var(--border-color)',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: '1 1 160px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {item.kind === 'debt_due' ? (
                              <CreditCard size={14} color="var(--color-expense)" />
                            ) : (
                              <Repeat
                                size={14}
                                color={isInflow ? 'var(--color-income)' : 'var(--color-warning)'}
                              />
                            )}
                            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {item.title}
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontSize: '0.6875rem',
                                fontWeight: 600,
                                padding: '0.1rem 0.45rem',
                                borderRadius: 'var(--radius-pill)',
                                backgroundColor: statusMeta.bg,
                                color: statusMeta.color,
                              }}
                            >
                              {item.status === 'overdue' ? (
                                <AlertOctagon size={11} />
                              ) : isPaid ? (
                                <CheckCircle2 size={11} />
                              ) : (
                                <Clock size={11} />
                              )}
                              {isPaid && isInflow ? 'รับแล้ว' : statusMeta.label}
                            </span>
                          </div>
                          <div
                            className="stat-number"
                            style={{
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              color: isInflow ? 'var(--color-income)' : 'var(--color-expense)',
                              marginTop: '0.2rem',
                            }}
                          >
                            {isInflow ? '+' : '-'}฿{item.amount.toLocaleString('th-TH')}
                          </div>
                        </div>

                        {!isPaid && (
                          <Button
                            variant={isInflow ? 'income' : 'primary'}
                            size="sm"
                            icon={<CheckCircle2 size={14} />}
                            onClick={() => handleMarkCommitmentPaid(item)}
                            isLoading={isBusy}
                          >
                            {isInflow ? 'บันทึกรับแล้ว' : 'บันทึกจ่ายแล้ว'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 3: Recorded Actual Transactions */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: '0.5rem',
                }}
              >
                <Receipt size={15} color="var(--color-income)" />
                <span>รายการธุรกรรมที่บันทึกแล้วในวันนี้ ({dayTransactions.length})</span>
              </div>

              {dayTransactions.length === 0 ? (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  ยังไม่มีธุรกรรมที่บันทึกไว้ในวันนี้
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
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
                          padding: '0.55rem 0.75rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--bg-surface-2)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                            {tx.title}
                          </div>
                          {tx.categoryName && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {tx.categoryName}
                            </div>
                          )}
                        </div>
                        <span
                          className="stat-number"
                          style={{
                            fontSize: '0.875rem',
                            fontWeight: 700,
                            color: isInflow ? 'var(--color-income)' : 'var(--color-expense)',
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
        </Card>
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
