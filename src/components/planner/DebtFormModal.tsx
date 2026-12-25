'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Info,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import {
  DebtItem,
  DebtMonthlyScheduleItem,
  DebtPaymentMode,
  DebtType,
  THAI_DEBT_PRODUCT_PRESETS,
  ThaiDebtProductPreset,
  recomputeVariableDebtTotals,
} from '../../types/debt';
import {
  getCurrentMonthString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

export const DEBT_TYPE_META: Record<DebtType, { label: string; color: string }> = {
  cash_card: { label: 'บัตรกดเงินสด', color: '#db2777' },
  bnpl: { label: 'Shopee / TikTok PayLater', color: '#ee4d2d' },
  credit_card: { label: 'บัตรเครดิต', color: '#e11d48' },
  installment_0: { label: 'ผ่อน 0%', color: '#0284c7' },
  personal_loan: { label: 'สินเชื่อส่วนบุคคล', color: '#d97706' },
  mortgage: { label: 'สินเชื่อบ้าน', color: '#4f46e5' },
  auto_loan: { label: 'สินเชื่อรถ', color: '#7c3aed' },
  student_loan: { label: 'กยศ.', color: '#059669' },
  other: { label: 'อื่นๆ', color: '#64748b' },
};

export const DEBT_TYPE_LIST: DebtType[] = [
  'cash_card',
  'bnpl',
  'credit_card',
  'installment_0',
  'personal_loan',
  'mortgage',
  'auto_loan',
  'student_loan',
  'other',
];

const REVOLVING_DEBT_TYPES: ReadonlySet<DebtType> = new Set<DebtType>([
  'cash_card',
  'credit_card',
  'personal_loan',
]);

function isRevolvingDebtType(dt: DebtType): boolean {
  return REVOLVING_DEBT_TYPES.has(dt);
}

const PROVIDER_QUICK_CHIPS = [
  'ยูเมะพลัส (Umay+)',
  'Shopee SEasyCash',
  'Shopee SPayLater',
  'TikTok PayLater',
  'Lazada PayLater',
  'บัตรเครดิต',
] as const;

const THAI_SHORT_MONTHS = [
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

function formatShortMonthAD(monthStr: string): string {
  const [y, m] = monthStr.split('-');
  const idx = Number.parseInt(m ?? '1', 10) - 1;
  return `${THAI_SHORT_MONTHS[idx] ?? m} ${y}`;
}

interface ScheduleDraftRow {
  month: string; // YYYY-MM
  amountStr: string;
  note: string;
  isPaid: boolean;
  paidAt?: string;
}

function toScheduleDraftRows(items: DebtMonthlyScheduleItem[]): ScheduleDraftRow[] {
  return [...items]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((item) => ({
      month: item.month,
      amountStr: item.amount > 0 ? String(item.amount) : '',
      note: item.note ?? '',
      isPaid: Boolean(item.isPaid),
      ...(item.paidAt ? { paidAt: item.paidAt } : {}),
    }));
}

function buildGeneratedSchedule(
  startMonth: string,
  count: number,
  existingRows: ScheduleDraftRow[]
): ScheduleDraftRow[] {
  const existingByMonth = new Map(existingRows.map((row) => [row.month, row]));
  const result: ScheduleDraftRow[] = [];
  for (let i = 0; i < count; i++) {
    const m = stepMonth(startMonth, i);
    const preserved = existingByMonth.get(m);
    if (preserved) {
      result.push(preserved);
    } else {
      result.push({
        month: m,
        amountStr: '',
        note: '',
        isPaid: false,
      });
    }
  }
  return result;
}

export interface DebtFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  debt?: DebtItem | null;
}

interface DebtFormBodyProps {
  debt?: DebtItem | null;
  onClose: () => void;
  onCreate: ReturnType<typeof useFinance>['addDebt'];
  onUpdate: ReturnType<typeof useFinance>['updateDebt'];
}

const DebtFormBody: React.FC<DebtFormBodyProps> = ({ debt, onClose, onCreate, onUpdate }) => {
  const isEditing = Boolean(debt);
  const currentMonthStr = getCurrentMonthString();

  const [selectedPresetKey, setSelectedPresetKey] = useState<ThaiDebtProductPreset['key'] | null>(
    null
  );

  const [name, setName] = useState(debt?.name ?? '');
  const [debtType, setDebtType] = useState<DebtType>(debt?.debtType ?? 'installment_0');
  const [provider, setProvider] = useState(debt?.provider ?? '');
  const [paymentMode, setPaymentMode] = useState<DebtPaymentMode>(debt?.paymentMode ?? 'fixed');
  const [isZeroPercent, setIsZeroPercent] = useState<boolean>(
    debt ? debt.isZeroPercent : false
  );
  const [totalAmount, setTotalAmount] = useState(debt ? String(debt.totalAmount) : '');
  const [remainingBalance, setRemainingBalance] = useState(
    debt ? String(debt.remainingBalance) : ''
  );
  const [interestRateAPR, setInterestRateAPR] = useState(
    debt ? String(debt.interestRateAPR) : ''
  );
  const [monthlyPayment, setMonthlyPayment] = useState(
    debt ? String(debt.monthlyPayment) : ''
  );
  const [dueDayOfMonth, setDueDayOfMonth] = useState<string>(
    debt ? String(debt.dueDayOfMonth) : ''
  );
  const [remainingMonths, setRemainingMonths] = useState(
    debt?.remainingMonths !== undefined ? String(debt.remainingMonths) : ''
  );
  const [totalMonths, setTotalMonths] = useState(
    debt?.totalMonths !== undefined ? String(debt.totalMonths) : ''
  );
  const [notes, setNotes] = useState(debt?.notes ?? '');

  // Thai Revolving Credit & Minimum Payment Optional Fields (default completely empty)
  const [creditLimit, setCreditLimit] = useState(
    debt?.creditLimit !== undefined ? String(debt.creditLimit) : ''
  );
  const [statementDay, setStatementDay] = useState(
    debt?.statementDay !== undefined ? String(debt.statementDay) : ''
  );
  const [minPaymentPct, setMinPaymentPct] = useState(
    debt?.minPaymentPct !== undefined ? String(debt.minPaymentPct) : ''
  );
  const [minPaymentFloor, setMinPaymentFloor] = useState(
    debt?.minPaymentFloor !== undefined ? String(debt.minPaymentFloor) : ''
  );
  const [revolvingOpen, setRevolvingOpen] = useState<boolean>(() => {
    if (debt) {
      return (
        isRevolvingDebtType(debt.debtType) ||
        debt.creditLimit !== undefined ||
        debt.statementDay !== undefined ||
        debt.minPaymentPct !== undefined ||
        debt.minPaymentFloor !== undefined
      );
    }
    return false;
  });

  // Variable Monthly Schedule Builder State
  const [scheduleStartMonth, setScheduleStartMonth] = useState<string>(() => {
    if (debt?.monthlySchedule && debt.monthlySchedule.length > 0) {
      const sorted = [...debt.monthlySchedule].sort((a, b) => a.month.localeCompare(b.month));
      return sorted[0].month;
    }
    return currentMonthStr;
  });
  const [scheduleRows, setScheduleRows] = useState<ScheduleDraftRow[]>(() =>
    debt?.monthlySchedule && debt.monthlySchedule.length > 0
      ? toScheduleDraftRows(debt.monthlySchedule)
      : buildGeneratedSchedule(currentMonthStr, 3, [])
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activePreset = useMemo(
    () => THAI_DEBT_PRODUCT_PRESETS.find((p) => p.key === selectedPresetKey) ?? null,
    [selectedPresetKey]
  );

  // Parsed schedule items for live totals preview
  const parsedScheduleItems = useMemo<DebtMonthlyScheduleItem[]>(() => {
    return scheduleRows
      .map((row) => {
        const parsed = Number.parseFloat(row.amountStr);
        const amount = Number.isFinite(parsed) && parsed > 0 ? round2(parsed) : 0;
        const trimmedNote = row.note.trim();
        return {
          month: row.month,
          amount,
          isPaid: row.isPaid,
          ...(row.paidAt ? { paidAt: row.paidAt } : {}),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        };
      })
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [scheduleRows]);

  const variableTotals = useMemo(
    () => recomputeVariableDebtTotals(parsedScheduleItems),
    [parsedScheduleItems]
  );

  const handleApplyPreset = (preset: ThaiDebtProductPreset) => {
    setSelectedPresetKey(preset.key);
    setProvider(preset.provider);
    setDebtType(preset.debtType);
    setPaymentMode(preset.paymentMode);
    setIsZeroPercent(preset.isZeroPercent);
    setInterestRateAPR(String(preset.referenceApr));
    setMinPaymentPct(preset.minPaymentPct !== undefined ? String(preset.minPaymentPct) : '');
    setMinPaymentFloor(preset.minPaymentFloor !== undefined ? String(preset.minPaymentFloor) : '');

    if (preset.paymentMode === 'variable' && scheduleRows.length === 0) {
      setScheduleRows(buildGeneratedSchedule(scheduleStartMonth, 3, []));
    }
    if (
      isRevolvingDebtType(preset.debtType) ||
      preset.minPaymentPct !== undefined ||
      preset.minPaymentFloor !== undefined
    ) {
      setRevolvingOpen(true);
    }
  };

  const handleApplyPresetReferenceApr = () => {
    if (!activePreset) return;
    setIsZeroPercent(false);
    setInterestRateAPR(String(activePreset.referenceApr));
    if (activePreset.minPaymentPct !== undefined) {
      setMinPaymentPct(String(activePreset.minPaymentPct));
    }
    if (activePreset.minPaymentFloor !== undefined) {
      setMinPaymentFloor(String(activePreset.minPaymentFloor));
    }
  };

  const handleDebtTypeChange = (nextType: DebtType) => {
    setDebtType(nextType);
    if (isRevolvingDebtType(nextType)) {
      setRevolvingOpen(true);
    }
    if (nextType === 'installment_0') {
      setIsZeroPercent(true);
      setInterestRateAPR('');
    } else if (nextType === 'bnpl') {
      if (!isEditing) {
        setPaymentMode('variable');
        setScheduleRows((prev) =>
          prev.length > 0 ? prev : buildGeneratedSchedule(scheduleStartMonth, 3, [])
        );
      }
    } else if (debtType === 'installment_0' && isZeroPercent) {
      setIsZeroPercent(false);
    }
  };

  const handlePaymentModeChange = (nextMode: DebtPaymentMode) => {
    setPaymentMode(nextMode);
    if (nextMode === 'variable' && scheduleRows.length === 0) {
      setScheduleRows(buildGeneratedSchedule(scheduleStartMonth, 3, []));
    }
  };

  const handleZeroPercentToggle = (checked: boolean) => {
    setIsZeroPercent(checked);
    if (checked) {
      setInterestRateAPR('');
    }
  };

  const handleTotalAmountBlur = () => {
    if (!isEditing && !remainingBalance && totalAmount) {
      setRemainingBalance(totalAmount);
    }
  };

  const handleGenerateSchedule = (monthCount: number) => {
    setScheduleRows((prev) => buildGeneratedSchedule(scheduleStartMonth, monthCount, prev));
  };

  const handleAddNextScheduleMonth = () => {
    setScheduleRows((prev) => {
      if (prev.length === 0) {
        return [{ month: scheduleStartMonth, amountStr: '', note: '', isPaid: false }];
      }
      const sorted = [...prev].sort((a, b) => a.month.localeCompare(b.month));
      const lastMonth = sorted[sorted.length - 1].month;
      const nextMonth = stepMonth(lastMonth, 1);
      return [...sorted, { month: nextMonth, amountStr: '', note: '', isPaid: false }];
    });
  };

  const handleUpdateScheduleRow = (
    month: string,
    patch: Partial<Pick<ScheduleDraftRow, 'amountStr' | 'note' | 'isPaid'>>
  ) => {
    setScheduleRows((prev) =>
      prev.map((row) => (row.month === month ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveScheduleRow = (month: string) => {
    setScheduleRows((prev) => prev.filter((row) => row.month !== month));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('กรุณาระบุชื่อรายการหนี้สินหรือสินค้าผ่อนชำระ');
      return;
    }

    const parsedApr = isZeroPercent
      ? 0
      : interestRateAPR.trim() === ''
        ? 0
        : Number.parseFloat(interestRateAPR);
    if (!Number.isFinite(parsedApr) || parsedApr < 0 || parsedApr > 100) {
      setErrorMsg('อัตราดอกเบี้ยต่อปี (APR) ต้องอยู่ระหว่าง 0 ถึง 100%');
      return;
    }

    const parsedDueDay = Number.parseInt(dueDayOfMonth, 10);
    if (!Number.isInteger(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31) {
      setErrorMsg('วันครบกำหนดชำระต้องอยู่ระหว่างวันที่ 1 ถึง 31');
      return;
    }

    // Validate 4 optional Thai revolving credit / minimum payment fields
    let parsedCreditLimit: number | undefined;
    if (creditLimit.trim() !== '') {
      const val = Number.parseFloat(creditLimit);
      if (!Number.isFinite(val) || val < 0 || val > 999999999.99) {
        setErrorMsg('วงเงินบัตร/สินเชื่อต้องไม่ติดลบ');
        return;
      }
      parsedCreditLimit = round2(val);
    }

    let parsedStatementDay: number | undefined;
    if (statementDay.trim() !== '') {
      const val = Number.parseInt(statementDay, 10);
      if (!Number.isInteger(val) || val < 1 || val > 31) {
        setErrorMsg('วันสรุปยอดต้องอยู่ระหว่างวันที่ 1 ถึง 31');
        return;
      }
      parsedStatementDay = val;
    }

    let parsedMinPaymentPct: number | undefined;
    if (minPaymentPct.trim() !== '') {
      const val = Number.parseFloat(minPaymentPct);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        setErrorMsg('อัตราจ่ายขั้นต่ำ (%) ต้องอยู่ระหว่าง 0 ถึง 100%');
        return;
      }
      parsedMinPaymentPct = round2(val);
    }

    let parsedMinPaymentFloor: number | undefined;
    if (minPaymentFloor.trim() !== '') {
      const val = Number.parseFloat(minPaymentFloor);
      if (!Number.isFinite(val) || val < 0 || val > 999999999.99) {
        setErrorMsg('ยอดขั้นต่ำไม่น้อยกว่า (฿) ต้องไม่ติดลบ');
        return;
      }
      parsedMinPaymentFloor = round2(val);
    }

    const trimmedProvider = provider.trim();

    if (paymentMode === 'variable') {
      const validRows = parsedScheduleItems.filter((item) => item.amount > 0);
      if (validRows.length === 0) {
        setErrorMsg('กรุณาระบุยอดชำระอย่างน้อย 1 เดือน (มากกว่า 0 บาท) ในตารางรายเดือน');
        return;
      }

      const totals = recomputeVariableDebtTotals(validRows);
      if (totals.totalAmount <= 0) {
        setErrorMsg('ยอดรวมในตารางผ่อนชำระต้องมากกว่า 0 บาท');
        return;
      }

      setIsSubmitting(true);
      try {
        if (isEditing && debt) {
          const ok = await onUpdate(debt.id, {
            name: trimmedName,
            debtType,
            provider: trimmedProvider ? trimmedProvider : null,
            paymentMode: 'variable',
            monthlySchedule: validRows,
            totalAmount: totals.totalAmount,
            remainingBalance: totals.remainingBalance,
            interestRateAPR: parsedApr,
            monthlyPayment: totals.nextMonthlyPayment,
            dueDayOfMonth: parsedDueDay,
            remainingMonths: totals.remainingMonths,
            totalMonths: totals.totalMonths,
            isZeroPercent,
            isActive: totals.remainingBalance > 0,
            creditLimit: parsedCreditLimit !== undefined ? parsedCreditLimit : null,
            statementDay: parsedStatementDay !== undefined ? parsedStatementDay : null,
            minPaymentPct: parsedMinPaymentPct !== undefined ? parsedMinPaymentPct : null,
            minPaymentFloor: parsedMinPaymentFloor !== undefined ? parsedMinPaymentFloor : null,
            notes: notes.trim() ? notes.trim() : null,
          });
          if (ok) onClose();
        } else {
          const ok = await onCreate({
            name: trimmedName,
            debtType,
            provider: trimmedProvider || undefined,
            paymentMode: 'variable',
            monthlySchedule: validRows,
            totalAmount: totals.totalAmount,
            remainingBalance: totals.remainingBalance,
            interestRateAPR: parsedApr,
            monthlyPayment: totals.nextMonthlyPayment,
            dueDayOfMonth: parsedDueDay,
            remainingMonths: totals.remainingMonths,
            totalMonths: totals.totalMonths,
            isZeroPercent,
            isActive: totals.remainingBalance > 0,
            creditLimit: parsedCreditLimit,
            statementDay: parsedStatementDay,
            minPaymentPct: parsedMinPaymentPct,
            minPaymentFloor: parsedMinPaymentFloor,
            notes: notes.trim() || undefined,
          });
          if (ok) onClose();
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Fixed Monthly Installment Validation & Submit
    const parsedTotal = Number.parseFloat(totalAmount);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setErrorMsg('ยอดหนี้ทั้งหมดต้องมากกว่า 0');
      return;
    }

    const parsedRemaining =
      remainingBalance.trim() === '' ? parsedTotal : Number.parseFloat(remainingBalance);
    if (!Number.isFinite(parsedRemaining) || parsedRemaining < 0) {
      setErrorMsg('ยอดคงเหลือต้องไม่ติดลบ');
      return;
    }

    const parsedMonthly = Number.parseFloat(monthlyPayment);
    if (!Number.isFinite(parsedMonthly) || parsedMonthly < 0) {
      setErrorMsg('ค่างวดต่อเดือนต้องไม่ติดลบ');
      return;
    }

    let parsedRemMonths: number | undefined;
    if (remainingMonths.trim() !== '') {
      const val = Number.parseInt(remainingMonths, 10);
      if (!Number.isInteger(val) || val < 0) {
        setErrorMsg('จำนวนงวดคงเหลือต้องเป็นจำนวนเต็มที่ไม่ติดลบ');
        return;
      }
      parsedRemMonths = val;
    }

    let parsedTotalMonths: number | undefined;
    if (totalMonths.trim() !== '') {
      const val = Number.parseInt(totalMonths, 10);
      if (!Number.isInteger(val) || val < 1) {
        setErrorMsg('จำนวนงวดทั้งหมดต้องมากกว่าหรือเท่ากับ 1');
        return;
      }
      parsedTotalMonths = val;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && debt) {
        const ok = await onUpdate(debt.id, {
          name: trimmedName,
          debtType,
          provider: trimmedProvider ? trimmedProvider : null,
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: parsedTotal,
          remainingBalance: parsedRemaining,
          interestRateAPR: parsedApr,
          monthlyPayment: parsedMonthly,
          dueDayOfMonth: parsedDueDay,
          remainingMonths: parsedRemMonths !== undefined ? parsedRemMonths : null,
          totalMonths: parsedTotalMonths !== undefined ? parsedTotalMonths : null,
          isZeroPercent,
          isActive: parsedRemaining > 0,
          creditLimit: parsedCreditLimit !== undefined ? parsedCreditLimit : null,
          statementDay: parsedStatementDay !== undefined ? parsedStatementDay : null,
          minPaymentPct: parsedMinPaymentPct !== undefined ? parsedMinPaymentPct : null,
          minPaymentFloor: parsedMinPaymentFloor !== undefined ? parsedMinPaymentFloor : null,
          notes: notes.trim() ? notes.trim() : null,
        });
        if (ok) onClose();
      } else {
        const ok = await onCreate({
          name: trimmedName,
          debtType,
          provider: trimmedProvider || undefined,
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: parsedTotal,
          remainingBalance: parsedRemaining,
          interestRateAPR: parsedApr,
          monthlyPayment: parsedMonthly,
          dueDayOfMonth: parsedDueDay,
          remainingMonths: parsedRemMonths,
          totalMonths: parsedTotalMonths,
          isZeroPercent,
          isActive: parsedRemaining > 0,
          creditLimit: parsedCreditLimit,
          statementDay: parsedStatementDay,
          minPaymentPct: parsedMinPaymentPct,
          minPaymentFloor: parsedMinPaymentFloor,
          notes: notes.trim() || undefined,
        });
        if (ok) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasAnyRevolvingValue = Boolean(
    creditLimit.trim() || statementDay.trim() || minPaymentPct.trim() || minPaymentFloor.trim()
  );

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
            fontSize: '0.875rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* 1-Click Thai Credit Product Template Strip (Create Mode Only) */}
      {!isEditing && (
        <div
          style={{
            padding: '0.8rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Sparkles size={14} color="var(--accent-primary)" />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              เทมเพลตสินเชื่อ/บัตรยอดนิยมในไทย (คลิกเพื่อตั้งค่าไว)
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {THAI_DEBT_PRODUCT_PRESETS.map((preset) => {
              const isSelected = selectedPresetKey === preset.key;
              const typeColor = DEBT_TYPE_META[preset.debtType]?.color ?? 'var(--accent-primary)';
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  aria-pressed={isSelected}
                  style={{
                    padding: '0.32rem 0.72rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.76rem',
                    fontWeight: isSelected ? 700 : 600,
                    border: isSelected
                      ? `1.5px solid ${typeColor}`
                      : '1px solid var(--border-color)',
                    backgroundColor: isSelected
                      ? `color-mix(in srgb, ${typeColor} 14%, var(--surface-1))`
                      : 'var(--surface-1)',
                    color: isSelected ? typeColor : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'border-color 0.14s ease, background-color 0.14s ease',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {activePreset && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
                padding: '0.62rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-primary-soft)',
                border: '1px solid var(--accent-primary-border)',
                fontSize: '0.77rem',
                color: 'var(--text-primary)',
                lineHeight: 1.45,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.42rem', flex: '1 1 240px' }}>
                <Info
                  size={15}
                  color="var(--accent-primary)"
                  style={{ flexShrink: 0, marginTop: '0.1rem' }}
                />
                <span>
                  <strong>เกณฑ์อ้างอิง ธปท.:</strong> {activePreset.tip}
                </span>
              </div>
              <button
                type="button"
                onClick={handleApplyPresetReferenceApr}
                className="stat-number"
                style={{
                  padding: '0.24rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  border: '1px solid var(--accent-primary-border)',
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                ใช้ดอกเบี้ยอ้างอิง {activePreset.referenceApr}%
              </button>
            </div>
          )}
        </div>
      )}

      {/* Name & Type */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="debt-name"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            ชื่อหนี้สิน / รายการผ่อน <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <input
            id="debt-name"
            type="text"
            required
            maxLength={80}
            autoFocus
            placeholder="เช่น บัตรกดเงินสด ยูเมะพลัส, Shopee SPayLater, ผ่อน iPhone"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label
            htmlFor="debt-type"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            ประเภทหนี้สิน
          </label>
          <select
            id="debt-type"
            value={debtType}
            onChange={(e) => handleDebtTypeChange(e.target.value as DebtType)}
            className="input-field"
          >
            {DEBT_TYPE_LIST.map((dt) => (
              <option key={dt} value={dt}>
                {DEBT_TYPE_META[dt].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Optional Provider + 1-Click Quick Chips */}
      <div>
        <label
          htmlFor="debt-provider"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          ผู้ให้บริการ (ไม่บังคับ)
        </label>
        <input
          id="debt-provider"
          type="text"
          maxLength={60}
          placeholder="เช่น ยูเมะพลัส (Umay+), Shopee SPayLater, KBank"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="input-field"
        />
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.35rem',
            marginTop: '0.45rem',
          }}
        >
          {PROVIDER_QUICK_CHIPS.map((chip) => {
            const isActive = provider.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setProvider(chip);
                  if (!isEditing) {
                    if (
                      chip === 'Shopee SPayLater' ||
                      chip === 'TikTok PayLater' ||
                      chip === 'Lazada PayLater'
                    ) {
                      setDebtType('bnpl');
                      setPaymentMode('variable');
                    } else if (chip === 'ยูเมะพลัส (Umay+)') {
                      setDebtType('cash_card');
                      setRevolvingOpen(true);
                    } else if (chip === 'Shopee SEasyCash') {
                      setDebtType('personal_loan');
                      setPaymentMode('variable');
                      setRevolvingOpen(true);
                    } else if (chip === 'บัตรเครดิต') {
                      setDebtType('credit_card');
                      setRevolvingOpen(true);
                    }
                  }
                }}
                style={{
                  padding: '0.25rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.75rem',
                  fontWeight: isActive ? 700 : 500,
                  border: isActive
                    ? '1.5px solid var(--accent-primary)'
                    : '1px solid var(--border-color)',
                  backgroundColor: isActive
                    ? 'var(--accent-primary-soft)'
                    : 'var(--surface-2)',
                  color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Payment Mode Switcher: Fixed vs Variable Monthly Installments */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          รูปแบบการผ่อนชำระ
        </span>
        <div
          role="radiogroup"
          aria-label="รูปแบบการผ่อนชำระ"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '0.5rem',
          }}
        >
          <button
            type="button"
            role="radio"
            aria-checked={paymentMode === 'fixed'}
            onClick={() => handlePaymentModeChange('fixed')}
            style={{
              padding: '0.62rem 0.8rem',
              borderRadius: 'var(--radius-md)',
              textAlign: 'left',
              border:
                paymentMode === 'fixed'
                  ? '1.5px solid var(--accent-primary)'
                  : '1px solid var(--border-color)',
              backgroundColor:
                paymentMode === 'fixed' ? 'var(--accent-primary-soft)' : 'var(--surface-2)',
              color: paymentMode === 'fixed' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>ยอดเท่ากันทุกเดือน / บัตรหมุนเวียน</div>
            <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.12rem' }}>
              บัตรกดเงินสด, บัตรเครดิต, ผ่อน 0%, สินเชื่อบ้าน/รถ
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={paymentMode === 'variable'}
            onClick={() => handlePaymentModeChange('variable')}
            style={{
              padding: '0.62rem 0.8rem',
              borderRadius: 'var(--radius-md)',
              textAlign: 'left',
              border:
                paymentMode === 'variable'
                  ? '1.5px solid #ee4d2d'
                  : '1px solid var(--border-color)',
              backgroundColor:
                paymentMode === 'variable'
                  ? 'color-mix(in srgb, #ee4d2d 12%, transparent)'
                  : 'var(--surface-2)',
              color: paymentMode === 'variable' ? '#ee4d2d' : 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              ยอดไม่เท่ากันแต่ละเดือน (Shopee / TikTok)
            </div>
            <div style={{ fontSize: '0.72rem', opacity: 0.85, marginTop: '0.12rem' }}>
              ระบุยอดบิลจริงแยกทีละเดือน คำนวณยอดรวมให้อัตโนมัติ
            </div>
          </button>
        </div>
      </div>

      {/* Zero-Percent Toggle */}
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.65rem 0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: isZeroPercent ? 'var(--color-info-bg)' : 'var(--surface-2)',
          border: `1px solid ${isZeroPercent ? 'var(--color-info-border)' : 'var(--border-color)'}`,
          cursor: 'pointer',
          fontSize: '0.84rem',
          fontWeight: 500,
          color: 'var(--text-primary)',
        }}
      >
        <input
          type="checkbox"
          checked={isZeroPercent}
          onChange={(e) => handleZeroPercentToggle(e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: 'var(--color-info)' }}
        />
        <span>เป็นรายการผ่อนชำระดอกเบี้ย 0% (ตั้งอัตราดอกเบี้ย APR = 0% อัตโนมัติ)</span>
      </label>

      {paymentMode === 'variable' ? (
        /* VARIABLE MONTHLY INSTALLMENT SCHEDULE BUILDER */
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            padding: '0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <CalendarRange size={15} color="#ee4d2d" />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                ตารางยอดชำระรายเดือน
              </span>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>เริ่มเดือน:</span>
              <button
                type="button"
                onClick={() => setScheduleStartMonth((m) => stepMonth(m, -1))}
                aria-label="เลื่อนเดือนเริ่มต้นก่อนหน้า"
                style={{
                  padding: '0.18rem 0.45rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                ‹
              </button>
              <span
                className="stat-number"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  minWidth: '68px',
                  textAlign: 'center',
                }}
              >
                {formatShortMonthAD(scheduleStartMonth)}
              </span>
              <button
                type="button"
                onClick={() => setScheduleStartMonth((m) => stepMonth(m, 1))}
                aria-label="เลื่อนเดือนเริ่มต้นถัดไป"
                style={{
                  padding: '0.18rem 0.45rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--text-secondary)',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                ›
              </button>
            </div>
          </div>

          {/* Quick Generator Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {([3, 6, 12] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => handleGenerateSchedule(cnt)}
                style={{
                  padding: '0.28rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                สร้างตาราง {cnt} เดือน
              </button>
            ))}
            <button
              type="button"
              onClick={handleAddNextScheduleMonth}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.28rem 0.68rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.74rem',
                fontWeight: 600,
                border: '1px dashed var(--accent-primary)',
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                cursor: 'pointer',
              }}
            >
              <Plus size={12} />
              <span>เพิ่มเดือนถัดไป</span>
            </button>
          </div>

          {/* Editable Monthly Rows */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              maxHeight: '260px',
              overflowY: 'auto',
              paddingRight: '0.15rem',
            }}
          >
            {scheduleRows.map((row) => (
              <div
                key={row.month}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isEditing
                    ? '84px minmax(105px, 130px) minmax(0, 1fr) auto auto'
                    : '84px minmax(105px, 130px) minmax(0, 1fr) auto',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.4rem 0.5rem',
                  borderRadius: '10px',
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  opacity: row.isPaid ? 0.68 : 1,
                }}
              >
                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatShortMonthAD(row.month)}
                </span>

                <div style={{ position: 'relative' }}>
                  <span
                    style={{
                      position: 'absolute',
                      left: '0.5rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      fontSize: '0.78rem',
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
                    placeholder="0.00"
                    aria-label={`ยอดชำระเดือน ${formatShortMonthAD(row.month)}`}
                    value={row.amountStr}
                    onChange={(e) =>
                      handleUpdateScheduleRow(row.month, { amountStr: e.target.value })
                    }
                    className="input-field stat-number"
                    style={{
                      padding: '0.32rem 0.45rem 0.32rem 1.35rem',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                    }}
                  />
                </div>

                <input
                  type="text"
                  maxLength={120}
                  placeholder="หมายเหตุ เช่น หูฟัง + เสื้อ"
                  aria-label={`หมายเหตุเดือน ${formatShortMonthAD(row.month)}`}
                  value={row.note}
                  onChange={(e) =>
                    handleUpdateScheduleRow(row.month, { note: e.target.value })
                  }
                  className="input-field"
                  style={{
                    padding: '0.32rem 0.5rem',
                    fontSize: '0.78rem',
                  }}
                />

                {isEditing && (
                  <label
                    title="ทำเครื่องหมายว่าจ่ายงวดเดือนนี้แล้ว"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.22rem',
                      fontSize: '0.72rem',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={row.isPaid}
                      onChange={(e) =>
                        handleUpdateScheduleRow(row.month, { isPaid: e.target.checked })
                      }
                      style={{ accentColor: 'var(--color-income)' }}
                    />
                    <span>จ่ายแล้ว</span>
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => handleRemoveScheduleRow(row.month)}
                  aria-label={`ลบเดือน ${formatShortMonthAD(row.month)}`}
                  title="ลบแถวเดือนนี้"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {/* Live Auto-Summary Pill */}
          <div
            className="stat-number"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.4rem',
              padding: '0.52rem 0.75rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1px solid var(--border-color)',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            <span>
              รวมยอดคงเหลือ{' '}
              <strong style={{ color: 'var(--color-expense)' }}>
                ฿{variableTotals.remainingBalance.toLocaleString('th-TH')}
              </strong>{' '}
              · เหลือ <strong>{variableTotals.remainingMonths}</strong> งวด · งวดถัดไป{' '}
              <strong style={{ color: 'var(--accent-primary)' }}>
                ฿{variableTotals.nextMonthlyPayment.toLocaleString('th-TH')}
              </strong>
            </span>
          </div>

          {/* Due Day & Optional APR for Variable Debts */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label
                htmlFor="debt-due-day"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                วันครบกำหนดทุกเดือน (1–31) <span style={{ color: 'var(--color-expense)' }}>*</span>
              </label>
              <input
                id="debt-due-day"
                type="number"
                min="1"
                max="31"
                required
                placeholder="เช่น 25"
                value={dueDayOfMonth}
                onChange={(e) => setDueDayOfMonth(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-apr"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ดอกเบี้ยต่อปี (% APR)
              </label>
              <input
                id="debt-apr"
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="0"
                disabled={isZeroPercent}
                value={isZeroPercent ? '0' : interestRateAPR}
                onChange={(e) => setInterestRateAPR(e.target.value)}
                className="input-field stat-number"
              />
            </div>
          </div>
        </div>
      ) : (
        /* FIXED MONTHLY INSTALLMENT FIELDS */
        <>
          {/* Total Amount & Remaining Balance */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label
                htmlFor="debt-total"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ยอดหนี้เริ่มต้นทั้งหมด (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
              </label>
              <input
                id="debt-total"
                type="number"
                min="0.01"
                step="any"
                required
                placeholder="0.00"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                onBlur={handleTotalAmountBlur}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-remaining"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ยอดหนี้คงเหลือปัจจุบัน (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
              </label>
              <input
                id="debt-remaining"
                type="number"
                min="0"
                step="any"
                required
                placeholder="0.00"
                value={remainingBalance}
                onChange={(e) => setRemainingBalance(e.target.value)}
                className="input-field stat-number"
                style={{ fontWeight: 700 }}
              />
            </div>
          </div>

          {/* Monthly Payment, APR & Due Day */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <div>
              <label
                htmlFor="debt-monthly"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ค่างวดต่อเดือน (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
              </label>
              <input
                id="debt-monthly"
                type="number"
                min="0"
                step="any"
                required
                placeholder="0.00"
                value={monthlyPayment}
                onChange={(e) => setMonthlyPayment(e.target.value)}
                className="input-field stat-number"
                style={{ fontWeight: 600 }}
              />
            </div>

            <div>
              <label
                htmlFor="debt-apr"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ดอกเบี้ยต่อปี (% APR)
              </label>
              <input
                id="debt-apr"
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="0"
                disabled={isZeroPercent}
                value={isZeroPercent ? '0' : interestRateAPR}
                onChange={(e) => setInterestRateAPR(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-due-day"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                วันครบกำหนด (1–31) <span style={{ color: 'var(--color-expense)' }}>*</span>
              </label>
              <input
                id="debt-due-day"
                type="number"
                min="1"
                max="31"
                required
                placeholder="เช่น 25"
                value={dueDayOfMonth}
                onChange={(e) => setDueDayOfMonth(e.target.value)}
                className="input-field stat-number"
              />
            </div>
          </div>

          {/* Optional Remaining Months & Total Months */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label
                htmlFor="debt-rem-months"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                จำนวนงวดคงเหลือ (ไม่บังคับ)
              </label>
              <input
                id="debt-rem-months"
                type="number"
                min="0"
                step="1"
                placeholder="เช่น 6"
                value={remainingMonths}
                onChange={(e) => setRemainingMonths(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-total-months"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                จำนวนงวดทั้งหมด (ไม่บังคับ)
              </label>
              <input
                id="debt-total-months"
                type="number"
                min="1"
                step="1"
                placeholder="เช่น 10"
                value={totalMonths}
                onChange={(e) => setTotalMonths(e.target.value)}
                className="input-field stat-number"
              />
            </div>
          </div>
        </>
      )}

      {/* Collapsible Revolving Credit / Minimum Payment Section */}
      <div
        style={{
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-subtle)',
          overflow: 'hidden',
        }}
      >
        <button
          type="button"
          onClick={() => setRevolvingOpen((prev) => !prev)}
          aria-expanded={revolvingOpen}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.72rem 0.9rem',
            backgroundColor: 'transparent',
            color: 'var(--text-primary)',
            fontSize: '0.84rem',
            fontWeight: 700,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span>ข้อมูลบัตรหมุนเวียน / เกณฑ์ขั้นต่ำ (ไม่บังคับ)</span>
            {hasAnyRevolvingValue && !revolvingOpen && (
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  padding: '0.1rem 0.48rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                กรอกไว้แล้ว
              </span>
            )}
          </span>
          {revolvingOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {revolvingOpen && (
          <div
            style={{
              padding: '0.15rem 0.9rem 0.9rem',
              borderTop: '1px dashed var(--border-subtle)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.75rem',
              marginTop: '0.15rem',
            }}
          >
            <div style={{ paddingTop: '0.55rem' }}>
              <label
                htmlFor="debt-credit-limit"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                วงเงินบัตร/สินเชื่อ (฿)
              </label>
              <input
                id="debt-credit-limit"
                type="number"
                min="0"
                step="any"
                placeholder="เช่น 30,000"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div style={{ paddingTop: '0.55rem' }}>
              <label
                htmlFor="debt-statement-day"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                วันสรุปยอด (1–31)
              </label>
              <input
                id="debt-statement-day"
                type="number"
                min="1"
                max="31"
                step="1"
                placeholder="เช่น 12"
                value={statementDay}
                onChange={(e) => setStatementDay(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-min-pct"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                จ่ายขั้นต่ำ (%)
              </label>
              <input
                id="debt-min-pct"
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="เช่น 3 หรือ 8"
                value={minPaymentPct}
                onChange={(e) => setMinPaymentPct(e.target.value)}
                className="input-field stat-number"
              />
            </div>

            <div>
              <label
                htmlFor="debt-min-floor"
                className="form-label"
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                ขั้นต่ำไม่น้อยกว่า (฿)
              </label>
              <input
                id="debt-min-floor"
                type="number"
                min="0"
                step="any"
                placeholder="เช่น 200"
                value={minPaymentFloor}
                onChange={(e) => setMinPaymentFloor(e.target.value)}
                className="input-field stat-number"
              />
            </div>
          </div>
        )}
      </div>

      {/* Notes */}
      <div>
        <label
          htmlFor="debt-notes"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          หมายเหตุ (ไม่บังคับ)
        </label>
        <input
          id="debt-notes"
          type="text"
          maxLength={255}
          placeholder="เช่น บิลตัดรอบทุกวันที่ 10 จ่ายผ่านแอป"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="input-field"
        />
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.9rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Save size={16} />}
          isLoading={isSubmitting}
        >
          {isEditing ? 'บันทึกการแก้ไข' : 'เพิ่มรายการหนี้สิน'}
        </Button>
      </div>
    </form>
  );
};

export const DebtFormModal: React.FC<DebtFormModalProps> = ({ isOpen, onClose, debt }) => {
  const { addDebt, updateDebt } = useFinance();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="660px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <span
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-expense-bg)',
              color: 'var(--color-expense)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CreditCard size={17} />
          </span>
          <span>{debt ? 'แก้ไขข้อมูลหนี้สิน / ผ่อนชำระ' : 'เพิ่มรายการหนี้สิน / ผ่อนชำระ'}</span>
        </div>
      }
    >
      {isOpen && (
        <DebtFormBody
          key={debt ? `${debt.id}-${debt.updatedAt}` : 'new-debt'}
          debt={debt}
          onClose={onClose}
          onCreate={addDebt}
          onUpdate={updateDebt}
        />
      )}
    </Modal>
  );
};

export default DebtFormModal;
