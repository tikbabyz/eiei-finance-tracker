'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Edit2,
  Flame,
  History,
  Percent,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { DateInput } from '../ui/DateInput';
import {
  DebtDrawdownRecord,
  DebtItem,
  DebtMonthlyScheduleItem,
  DebtPaymentRecord,
  DebtType,
  getDebtPaymentForMonth,
  getNextUnpaidScheduleItem,
} from '../../types/debt';
import { DebtInterestEngine } from '../../services/analytics/DebtInterestEngine';
import { DEBT_TYPE_META, DebtFormModal } from './DebtFormModal';
import {
  formatThaiDateAD,
  getCurrentMonthString,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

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

const DRAWDOWN_ELIGIBLE_TYPES: ReadonlySet<DebtType> = new Set<DebtType>([
  'cash_card',
  'credit_card',
  'personal_loan',
  'bnpl',
]);

function formatShortMonthAD(monthStr: string): string {
  const [y, m] = monthStr.split('-');
  const idx = Number.parseInt(m ?? '1', 10) - 1;
  return `${THAI_SHORT_MONTHS[idx] ?? m} ${y}`;
}

function formatMoney2(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function getPreviewScheduleItems(
  schedule: DebtMonthlyScheduleItem[],
  currentMonth: string
): { items: DebtMonthlyScheduleItem[]; remainingExtra: number } {
  const sorted = [...schedule]
    .filter((item) => item.amount > 0)
    .sort((a, b) => a.month.localeCompare(b.month));

  if (sorted.length <= 3) {
    return { items: sorted, remainingExtra: 0 };
  }

  const firstUnpaidIdx = sorted.findIndex((item) => !item.isPaid);
  const startIdx =
    firstUnpaidIdx >= 0
      ? Math.max(0, Math.min(firstUnpaidIdx, sorted.length - 3))
      : Math.max(
          0,
          Math.min(
            sorted.findIndex((item) => item.month >= currentMonth),
            sorted.length - 3
          )
        );
  const safeStart = startIdx < 0 ? Math.max(0, sorted.length - 3) : startIdx;
  const items = sorted.slice(safeStart, safeStart + 3);
  const remainingExtra = Math.max(0, sorted.length - (safeStart + items.length));
  return { items, remainingExtra };
}

type CombinedHistoryEntry =
  | { kind: 'payment'; order: number; record: DebtPaymentRecord }
  | { kind: 'drawdown'; order: number; record: DebtDrawdownRecord };

function buildCombinedHistory(debt: DebtItem): CombinedHistoryEntry[] {
  const payments: CombinedHistoryEntry[] = (debt.paymentHistory ?? []).map((record, idx) => ({
    kind: 'payment',
    order: idx,
    record,
  }));
  const drawdowns: CombinedHistoryEntry[] = (debt.drawdownHistory ?? []).map((record, idx) => ({
    kind: 'drawdown',
    order: idx,
    record,
  }));

  return [...payments, ...drawdowns].sort((a, b) => {
    const dateDiff = b.record.date.localeCompare(a.record.date);
    if (dateDiff !== 0) return dateDiff;
    return b.order - a.order;
  });
}

interface PaymentPromptFormProps {
  debt: DebtItem;
  onClose: () => void;
  onRecord: ReturnType<typeof useFinance>['recordDebtPayment'];
}

const PaymentPromptForm: React.FC<PaymentPromptFormProps> = ({ debt, onClose, onRecord }) => {
  const isVariable = debt.paymentMode === 'variable';
  const isZeroInterest = debt.isZeroPercent || debt.interestRateAPR === 0;

  const unpaidScheduleItems = useMemo(
    () =>
      [...(debt.monthlySchedule ?? [])]
        .filter((item) => !item.isPaid && item.amount > 0)
        .sort((a, b) => a.month.localeCompare(b.month)),
    [debt.monthlySchedule]
  );

  const initialNextItem = useMemo(
    () => (isVariable ? getNextUnpaidScheduleItem(debt) ?? unpaidScheduleItems[0] : undefined),
    [isVariable, debt, unpaidScheduleItems]
  );

  const [selectedScheduleMonth, setSelectedScheduleMonth] = useState<string>(
    initialNextItem?.month ?? ''
  );

  const defaultAmount = initialNextItem
    ? initialNextItem.amount
    : debt.monthlyPayment > 0
      ? Math.min(debt.monthlyPayment, debt.remainingBalance)
      : debt.remainingBalance;

  const [amount, setAmount] = useState(String(round2(defaultAmount)));
  const [paymentDate, setPaymentDate] = useState<string>(() => getTodayDateString());
  const [customInterestOverride, setCustomInterestOverride] = useState<string | null>(null);
  const [feeStr, setFeeStr] = useState('');
  const [note, setNote] = useState('');
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const daysElapsed = useMemo(
    () => DebtInterestEngine.calculateDaysSinceDate(debt.lastPaymentDate, paymentDate),
    [debt.lastPaymentDate, paymentDate]
  );

  const autoAccruedInterest = useMemo(
    () =>
      isZeroInterest
        ? 0
        : DebtInterestEngine.calculateAccruedInterest(
            debt.remainingBalance,
            debt.interestRateAPR,
            daysElapsed
          ),
    [isZeroInterest, debt.remainingBalance, debt.interestRateAPR, daysElapsed]
  );

  const interestInputValue =
    isZeroInterest
      ? '0'
      : customInterestOverride !== null
        ? customInterestOverride
        : String(autoAccruedInterest);

  const parsedAmount = Number.parseFloat(amount) || 0;
  const parsedInterest = isZeroInterest
    ? 0
    : interestInputValue.trim() === ''
      ? 0
      : Math.max(0, Number.parseFloat(interestInputValue) || 0);
  const parsedFee = feeStr.trim() === '' ? 0 : Math.max(0, Number.parseFloat(feeStr) || 0);

  const split = useMemo(
    () =>
      DebtInterestEngine.calculatePaymentSplit(
        debt.remainingBalance,
        debt.interestRateAPR,
        parsedAmount,
        {
          days: daysElapsed,
          customInterest: parsedInterest,
          feePaid: parsedFee,
          isZeroPercent: isZeroInterest,
        }
      ),
    [
      debt.remainingBalance,
      debt.interestRateAPR,
      parsedAmount,
      daysElapsed,
      parsedInterest,
      parsedFee,
      isZeroInterest,
    ]
  );

  const costPortion = round2(split.interestPaid + split.feePaid);
  const totalApplied = round2(costPortion + split.principalPaid);
  const costBarPct = totalApplied > 0 ? Math.min(100, (costPortion / totalApplied) * 100) : 0;
  const principalBarPct =
    totalApplied > 0 ? Math.max(0, 100 - costBarPct) : 0;

  const handleSelectMonth = (monthStr: string) => {
    setSelectedScheduleMonth(monthStr);
    const matched = unpaidScheduleItems.find((item) => item.month === monthStr);
    if (matched) {
      setAmount(String(round2(matched.amount)));
    }
  };

  const handlePaymentDateChange = (nextDate: string) => {
    setPaymentDate(nextDate || getTodayDateString());
    setCustomInterestOverride(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = Number.parseFloat(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg('กรุณาระบุยอดชำระที่มากกว่า 0');
      return;
    }

    if (!paymentDate) {
      setErrorMsg('กรุณาระบุวันที่ชำระ');
      return;
    }

    const rawInterest = isZeroInterest
      ? 0
      : interestInputValue.trim() === ''
        ? 0
        : Number.parseFloat(interestInputValue);
    if (!Number.isFinite(rawInterest) || rawInterest < 0) {
      setErrorMsg('ดอกเบี้ยในรอบนี้ต้องไม่ติดลบ');
      return;
    }

    const rawFee = feeStr.trim() === '' ? 0 : Number.parseFloat(feeStr);
    if (!Number.isFinite(rawFee) || rawFee < 0) {
      setErrorMsg('ค่าธรรมเนียม/ค่าทวงถามต้องไม่ติดลบ');
      return;
    }

    setIsSubmitting(true);
    SoundSynthesizer.playCoinSound();
    try {
      const targetMonth =
        isVariable && selectedScheduleMonth ? selectedScheduleMonth : undefined;
      const trimmedNote = note.trim();
      const ok = await onRecord(debt.id, val, alsoLogExpense, {
        ...(targetMonth ? { targetMonth } : {}),
        interestPaid: round2(rawInterest),
        feePaid: round2(rawFee),
        paymentDate,
        ...(trimmedNote ? { note: trimmedNote } : {}),
        useInterestSplit: true,
      });
      if (ok) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.7rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
            fontSize: '0.85rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Debt Context Summary */}
      <div
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
            {debt.name}
          </span>
          {debt.provider && (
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
              {debt.provider}
            </span>
          )}
          <span
            className="stat-number"
            style={{
              fontSize: '0.7rem',
              fontWeight: 600,
              padding: '0.1rem 0.48rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: isZeroInterest ? 'var(--color-info-bg)' : 'var(--color-warning-bg)',
              color: isZeroInterest ? 'var(--color-info)' : 'var(--color-warning)',
            }}
          >
            {isZeroInterest ? 'ดอกเบี้ย 0%' : `APR ${debt.interestRateAPR}%/ปี`}
          </span>
        </div>
        <div
          className="stat-number"
          style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}
        >
          ยอดคงเหลือปัจจุบัน:{' '}
          <strong style={{ color: 'var(--color-expense)' }}>
            ฿{debt.remainingBalance.toLocaleString('th-TH')}
          </strong>{' '}
          {isVariable
            ? `· เหลือ ${unpaidScheduleItems.length} งวดในตาราง`
            : `· ค่างวดปกติ ฿${debt.monthlyPayment.toLocaleString('th-TH')}/เดือน`}
        </div>
      </div>

      {/* Exact-Month Picker for Variable Monthly Schedule Debts */}
      {isVariable && unpaidScheduleItems.length > 0 && (
        <div>
          <label
            htmlFor="debt-pay-month"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            เลือกงวดเดือนที่ชำระ <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <select
            id="debt-pay-month"
            value={selectedScheduleMonth}
            onChange={(e) => handleSelectMonth(e.target.value)}
            className="input-field stat-number"
            style={{ fontWeight: 600 }}
          >
            {unpaidScheduleItems.map((item) => (
              <option key={item.month} value={item.month}>
                {formatShortMonthAD(item.month)} — ฿{item.amount.toLocaleString('th-TH')}
                {item.note ? ` (${item.note})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Payment Amount + Payment Date */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="debt-pay-amount"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            จำนวนเงินที่ชำระงวดนี้ (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <input
            id="debt-pay-amount"
            type="number"
            min="0.01"
            step="any"
            required
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field stat-number"
            style={{ fontSize: '1.1rem', fontWeight: 700 }}
          />
        </div>

        <div>
          <label
            htmlFor="debt-pay-date"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            วันที่ชำระ (dd/mm/yyyy) <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <DateInput
            id="debt-pay-date"
            value={paymentDate}
            onChange={handlePaymentDateChange}
            ariaLabel="วันที่ชำระหนี้"
            required
          />
        </div>
      </div>

      {/* Interest & Fee Inputs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.35rem',
              marginBottom: '0.35rem',
            }}
          >
            <label htmlFor="debt-pay-interest" className="form-label" style={{ margin: 0 }}>
              ดอกเบี้ยในรอบนี้ (฿)
            </label>
            {!isZeroInterest && customInterestOverride !== null && (
              <button
                type="button"
                onClick={() => setCustomInterestOverride(null)}
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: 'var(--accent-primary)',
                  cursor: 'pointer',
                }}
              >
                ใช้ค่าคำนวณ (฿{formatMoney2(autoAccruedInterest)})
              </button>
            )}
          </div>
          <input
            id="debt-pay-interest"
            type="number"
            min="0"
            step="any"
            disabled={isZeroInterest}
            placeholder="0"
            value={interestInputValue}
            onChange={(e) => setCustomInterestOverride(e.target.value)}
            className="input-field stat-number"
          />
          <p style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {isZeroInterest
              ? 'หนี้ดอกเบี้ย 0% ตัดเงินต้นเต็มจำนวน'
              : `คำนวณจาก ${daysElapsed} วัน (แก้ให้ตรงใบแจ้งยอดจริงได้)`}
          </p>
        </div>

        <div>
          <label
            htmlFor="debt-pay-fee"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            ค่าธรรมเนียม/ค่าทวงถาม (฿)
          </label>
          <input
            id="debt-pay-fee"
            type="number"
            min="0"
            step="any"
            placeholder="0"
            value={feeStr}
            onChange={(e) => setFeeStr(e.target.value)}
            className="input-field stat-number"
          />
          <p style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            ไม่บังคับ (หักก่อนดอกเบี้ยตามเกณฑ์ ธปท.)
          </p>
        </div>
      </div>

      {/* Live Real-Time Principal vs Interest Split Preview Box */}
      {parsedAmount > 0 && (
        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              พรีวิวการตัดยอด (ตัดค่าธรรมเนียม → ดอกเบี้ย → เงินต้น)
            </span>
            <span className="stat-number" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              สัดส่วนดอกเบี้ย {split.interestSharePct.toFixed(1)}%
            </span>
          </div>

          {/* Stacked Dual-Color Bar: Rose = Interest+Fee, Mint = Principal */}
          <div
            role="img"
            aria-label={`ตัดดอกเบี้ยและค่าธรรมเนียม ${costBarPct.toFixed(0)}% ตัดเงินต้น ${principalBarPct.toFixed(0)}%`}
            style={{
              width: '100%',
              height: '12px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--surface-1)',
              border: '1px solid var(--border-subtle)',
              overflow: 'hidden',
              display: 'flex',
            }}
          >
            {costBarPct > 0 && (
              <div
                style={{
                  width: `${costBarPct}%`,
                  height: '100%',
                  backgroundColor: 'var(--color-expense)',
                  transition: 'width 0.25s ease',
                }}
              />
            )}
            {principalBarPct > 0 && (
              <div
                style={{
                  width: `${principalBarPct}%`,
                  height: '100%',
                  backgroundColor: 'var(--color-income)',
                  transition: 'width 0.25s ease',
                }}
              />
            )}
          </div>

          {/* Numeric Breakdown Grid */}
          <div
            className="stat-number"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '0.45rem',
            }}
          >
            <div
              style={{
                padding: '0.45rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>ตัดค่าธรรมเนียม</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-warning)' }}>
                ฿{formatMoney2(split.feePaid)}
              </div>
            </div>

            <div
              style={{
                padding: '0.45rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                ตัดดอกเบี้ย ({Math.round(split.interestSharePct)}%)
              </div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-expense)' }}>
                ฿{formatMoney2(split.interestPaid)}
              </div>
            </div>

            <div
              style={{
                padding: '0.45rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>ตัดเงินต้นจริง</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-income)' }}>
                ฿{formatMoney2(split.principalPaid)}
              </div>
            </div>

            <div
              style={{
                padding: '0.45rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-1)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>เงินต้นคงเหลือใหม่</div>
              <div
                style={{
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  color: split.newBalance === 0 ? 'var(--color-income)' : 'var(--text-primary)',
                }}
              >
                ฿{formatMoney2(split.newBalance)}
                {split.newBalance === 0 ? ' ✓' : ''}
              </div>
            </div>
          </div>

          {/* Immediate Split Warnings */}
          {!split.coversInterest ? (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
                padding: '0.58rem 0.72rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-expense-bg)',
                border: '1px solid var(--color-expense-border)',
                color: 'var(--color-expense)',
                fontSize: '0.78rem',
                fontWeight: 600,
                lineHeight: 1.4,
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>ยอดที่จ่ายยังไม่พอตัดดอกเบี้ยสะสม เงินต้นจะไม่ลดลง!</span>
            </div>
          ) : split.isMinimumTrap ? (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
                padding: '0.58rem 0.72rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-warning-bg)',
                border: '1px solid var(--color-warning-border)',
                color: 'var(--color-warning)',
                fontSize: '0.78rem',
                fontWeight: 600,
                lineHeight: 1.4,
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>ดอกเบี้ยสูงกว่า 45% ของยอดจ่าย ลองโปะเพิ่มเพื่อประหยัดดอกเบี้ย!</span>
            </div>
          ) : null}
        </div>
      )}

      {/* Optional Note */}
      <div>
        <label
          htmlFor="debt-pay-note"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          หมายเหตุ (ไม่บังคับ)
        </label>
        <input
          id="debt-pay-note"
          type="text"
          maxLength={120}
          placeholder="เช่น โปะเพิ่มจากโบนัส, จ่ายผ่านแอป"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input-field"
        />
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.7rem 0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-color)',
          cursor: 'pointer',
          fontSize: '0.84rem',
          color: 'var(--text-primary)',
        }}
      >
        <input
          type="checkbox"
          checked={alsoLogExpense}
          onChange={(e) => setAlsoLogExpense(e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: 'var(--accent-primary)' }}
        />
        <span>บันทึกรายจ่ายในธุรกรรมด้วย (แนะนำ เพื่อสะท้อนกระแสเงินสดจริง)</span>
      </label>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.6rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.85rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Banknote size={16} />}
          isLoading={isSubmitting}
          disabled={parsedAmount <= 0}
        >
          ยืนยันการจ่ายงวด
        </Button>
      </div>
    </form>
  );
};

interface DrawdownPromptFormProps {
  debt: DebtItem;
  onClose: () => void;
  onRecordDrawdown: ReturnType<typeof useFinance>['recordDebtDrawdown'];
}

const DrawdownPromptForm: React.FC<DrawdownPromptFormProps> = ({
  debt,
  onClose,
  onRecordDrawdown,
}) => {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState<string>(() => getTodayDateString());
  const [note, setNote] = useState('');
  const [alsoLogIncome, setAlsoLogIncome] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedAmount = Number.parseFloat(amount) || 0;
  const previewBalance = round2(debt.remainingBalance + Math.max(0, parsedAmount));
  const previewUtilization = useMemo(() => {
    if (!debt.creditLimit || debt.creditLimit <= 0) return null;
    return DebtInterestEngine.calculateCreditUtilization({
      ...debt,
      remainingBalance: previewBalance,
    });
  }, [debt, previewBalance]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = Number.parseFloat(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg('กรุณาระบุยอดกดเงินสดหรือรูดเพิ่มที่มากกว่า 0');
      return;
    }

    if (!date) {
      setErrorMsg('กรุณาระบุวันที่ทำรายการ');
      return;
    }

    setIsSubmitting(true);
    try {
      const trimmedNote = note.trim();
      const ok = await onRecordDrawdown(debt.id, val, {
        date,
        ...(trimmedNote ? { note: trimmedNote } : {}),
        alsoLogIncome,
      });
      if (ok) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.7rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
            fontSize: '0.85rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      <div
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
          {debt.name}
        </div>
        <div
          className="stat-number"
          style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}
        >
          ยอดหนี้คงเหลือปัจจุบัน:{' '}
          <strong style={{ color: 'var(--color-expense)' }}>
            ฿{debt.remainingBalance.toLocaleString('th-TH')}
          </strong>
          {debt.creditLimit && debt.creditLimit > 0
            ? ` · วงเงินรวม ฿${debt.creditLimit.toLocaleString('th-TH')}`
            : ''}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="drawdown-amount"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            จำนวนเงินที่กด / รูดเพิ่ม (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <input
            id="drawdown-amount"
            type="number"
            min="0.01"
            step="any"
            required
            autoFocus
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field stat-number"
            style={{ fontSize: '1.1rem', fontWeight: 700 }}
          />
        </div>

        <div>
          <label
            htmlFor="drawdown-date"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            วันที่ทำรายการ (dd/mm/yyyy) <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <DateInput
            id="drawdown-date"
            value={date}
            onChange={(next) => setDate(next || getTodayDateString())}
            ariaLabel="วันที่กดเงินสดหรือรูดเพิ่ม"
            required
          />
        </div>
      </div>

      {/* Live Preview of New Balance & Credit Utilization */}
      {parsedAmount > 0 && (
        <div
          className="stat-number"
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            fontSize: '0.8rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>ยอดหนี้คงเหลือใหม่:</span>
            <strong style={{ color: 'var(--color-expense)', fontSize: '0.92rem' }}>
              ฿{formatMoney2(previewBalance)}
            </strong>
          </div>

          {previewUtilization && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>อัตราใช้วงเงินใหม่:</span>
                <strong
                  style={{
                    color:
                      previewUtilization.status === 'high'
                        ? 'var(--color-expense)'
                        : previewUtilization.status === 'caution'
                          ? 'var(--color-warning)'
                          : 'var(--color-income)',
                  }}
                >
                  {previewUtilization.usagePct.toFixed(1)}% (เหลือวงเงิน ฿
                  {previewUtilization.available.toLocaleString('th-TH')})
                </strong>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '7px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--surface-1)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, previewUtilization.usagePct)}%`,
                    height: '100%',
                    backgroundColor:
                      previewUtilization.status === 'high'
                        ? 'var(--color-expense)'
                        : previewUtilization.status === 'caution'
                          ? 'var(--color-warning)'
                          : 'var(--color-income)',
                    borderRadius: 'var(--radius-pill)',
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
            </>
          )}
        </div>
      )}

      <div>
        <label
          htmlFor="drawdown-note"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          หมายเหตุ (ไม่บังคับ)
        </label>
        <input
          id="drawdown-note"
          type="text"
          maxLength={120}
          placeholder="เช่น กดใช้จ่ายฉุกเฉิน"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="input-field"
        />
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.7rem 0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-color)',
          cursor: 'pointer',
          fontSize: '0.84rem',
          color: 'var(--text-primary)',
        }}
      >
        <input
          type="checkbox"
          checked={alsoLogIncome}
          onChange={(e) => setAlsoLogIncome(e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: 'var(--accent-primary)' }}
        />
        <span>บันทึกรายรับเข้ากระเป๋าด้วย</span>
      </label>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.6rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.85rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Plus size={16} />}
          isLoading={isSubmitting}
          disabled={parsedAmount <= 0}
        >
          ยืนยันบันทึกใช้วงเงิน
        </Button>
      </div>
    </form>
  );
};

export const DebtManagerPanel: React.FC = () => {
  const { debts, deleteDebt, recordDebtPayment, recordDebtDrawdown } = useFinance();
  const currentMonth = getCurrentMonthString();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);
  const [drawdownDebt, setDrawdownDebt] = useState<DebtItem | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<DebtItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPaidOff, setShowPaidOff] = useState(false);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  const activeDebts = useMemo(
    () =>
      debts
        .filter((d) => d.isActive && d.remainingBalance > 0)
        .sort((a, b) => a.dueDayOfMonth - b.dueDayOfMonth),
    [debts]
  );

  const paidOffDebts = useMemo(
    () => debts.filter((d) => !d.isActive || d.remainingBalance <= 0),
    [debts]
  );

  const portfolioInterest = useMemo(
    () => DebtInterestEngine.calculatePortfolioInterestSummary(debts, currentMonth),
    [debts, currentMonth]
  );

  const kpi = useMemo(() => {
    const totalRemaining = round2(
      activeDebts.reduce((sum, d) => sum + d.remainingBalance, 0)
    );
    const totalMonthly = round2(
      activeDebts.reduce((sum, d) => {
        if (d.paymentMode === 'variable') {
          const info = getDebtPaymentForMonth(d, currentMonth);
          return sum + (info.scheduled && !info.isPaid ? info.amount : 0);
        }
        return sum + d.monthlyPayment;
      }, 0)
    );

    return {
      totalRemaining,
      totalMonthly,
      activeCount: activeDebts.length,
    };
  }, [activeDebts, currentMonth]);

  const toggleHistory = (debtId: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [debtId]: !prev[debtId] }));
  };

  const handleConfirmDelete = async () => {
    if (!deletingDebt) return;
    setIsDeleting(true);
    try {
      await deleteDebt(deletingDebt.id);
      setDeletingDebt(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const renderDebtCard = (debt: DebtItem, isPaidOff = false) => {
    const typeMeta = DEBT_TYPE_META[debt.debtType] ?? DEBT_TYPE_META.other;
    const isVariable = debt.paymentMode === 'variable';
    const isZero =
      debt.isZeroPercent || debt.debtType === 'installment_0' || debt.interestRateAPR === 0;
    const paidAmount = Math.max(0, round2(debt.totalAmount - debt.remainingBalance));
    const paidPct =
      debt.totalAmount > 0 ? Math.min(100, Math.round((paidAmount / debt.totalAmount) * 100)) : 100;

    const nextUnpaidItem = isVariable ? getNextUnpaidScheduleItem(debt) : undefined;
    const currentMonthInfo = isVariable ? getDebtPaymentForMonth(debt, currentMonth) : null;
    const previewSchedule = isVariable
      ? getPreviewScheduleItems(debt.monthlySchedule ?? [], currentMonth)
      : null;

    const displayMonthlyAmount = isVariable
      ? currentMonthInfo && currentMonthInfo.scheduled && !currentMonthInfo.isPaid
        ? currentMonthInfo.amount
        : (nextUnpaidItem?.amount ?? debt.monthlyPayment)
      : debt.monthlyPayment;

    const estimatedRemainingMonths =
      debt.remainingMonths !== undefined
        ? debt.remainingMonths
        : debt.monthlyPayment > 0 && debt.remainingBalance > 0
          ? Math.ceil(debt.remainingBalance / debt.monthlyPayment)
          : 0;

    // Thai Debt Engine Analytics
    const showInterestBurn = !isPaidOff && debt.interestRateAPR > 0 && !debt.isZeroPercent;
    const dailyInterest = showInterestBurn
      ? DebtInterestEngine.calculateDailyInterest(debt.remainingBalance, debt.interestRateAPR)
      : 0;
    const monthlyInterest = showInterestBurn
      ? DebtInterestEngine.calculateAccruedInterest(debt.remainingBalance, debt.interestRateAPR, 30)
      : 0;

    const utilization = DebtInterestEngine.calculateCreditUtilization(debt);
    const utilizationColor =
      utilization?.status === 'high'
        ? 'var(--color-expense)'
        : utilization?.status === 'caution'
          ? 'var(--color-warning)'
          : 'var(--color-income)';

    const hasMinRule =
      debt.minPaymentPct !== undefined || debt.minPaymentFloor !== undefined;
    const minInfo = !isPaidOff && hasMinRule ? DebtInterestEngine.calculateMinimumPayment(debt) : null;

    const canDrawdown = DRAWDOWN_ELIGIBLE_TYPES.has(debt.debtType);
    const historyCount =
      (debt.paymentHistory?.length ?? 0) + (debt.drawdownHistory?.length ?? 0);
    const isHistoryExpanded = Boolean(expandedHistoryIds[debt.id]);
    const combinedHistory = isHistoryExpanded ? buildCombinedHistory(debt) : [];

    return (
      <div
        key={debt.id}
        className="fintech-card"
        style={{
          padding: '1.1rem 1.2rem',
          opacity: isPaidOff ? 0.72 : 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        {/* Top Row: Name, Badges & Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 220px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <h3
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                }}
              >
                {debt.name}
              </h3>

              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.14rem 0.52rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: `color-mix(in srgb, ${typeMeta.color} 14%, transparent)`,
                  color: typeMeta.color,
                }}
              >
                {typeMeta.label}
              </span>

              {debt.provider && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.22rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '0.14rem 0.52rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--surface-2)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Store size={11} />
                  {debt.provider}
                </span>
              )}

              {isVariable && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '0.14rem 0.52rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'color-mix(in srgb, #ee4d2d 13%, transparent)',
                    color: '#ee4d2d',
                  }}
                >
                  <CalendarRange size={11} />
                  ยอดไม่เท่ากัน
                </span>
              )}

              <span
                className="stat-number"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.14rem 0.52rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: isZero ? 'var(--color-info-bg)' : 'var(--color-warning-bg)',
                  color: isZero ? 'var(--color-info)' : 'var(--color-warning)',
                }}
              >
                <Percent size={11} />
                {isZero ? '0%' : `${debt.interestRateAPR}% ต่อปี`}
              </span>

              {isPaidOff && (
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
                  <CheckCircle2 size={12} /> ปิดยอดแล้ว
                </span>
              )}
            </div>

            {/* Daily & Monthly Interest Burn Pill */}
            {showInterestBurn && (
              <div style={{ marginTop: '0.42rem' }}>
                <span
                  className="stat-number"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.2rem 0.62rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--color-expense-bg)',
                    border: '1px solid var(--color-expense-border)',
                    color: 'var(--color-expense)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                  }}
                >
                  <Flame size={12} />
                  <span>
                    ดอกเบี้ยวิ่งวันละ ฿{formatMoney2(dailyInterest)} · ~฿
                    {formatMoney2(monthlyInterest)}/เดือน
                  </span>
                </span>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.65rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                marginTop: '0.38rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Calendar size={12} />
                {debt.statementDay
                  ? `สรุปยอดทุกวันที่ ${debt.statementDay} · ครบกำหนดวันที่ ${debt.dueDayOfMonth}`
                  : `ครบกำหนดทุกวันที่ ${debt.dueDayOfMonth}`}
              </span>
              {!isPaidOff && estimatedRemainingMonths > 0 && (
                <span className="stat-number">
                  • เหลือ {estimatedRemainingMonths} งวด
                  {debt.totalMonths ? ` / ${debt.totalMonths} งวด` : ''}
                </span>
              )}
              {debt.notes && <span>• {debt.notes}</span>}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.4rem',
              flexShrink: 0,
            }}
          >
            {!isPaidOff && (
              <Button
                variant="primary"
                size="sm"
                icon={<Banknote size={15} />}
                onClick={() => setPayingDebt(debt)}
                style={{ minHeight: '36px' }}
              >
                บันทึกจ่ายงวด
              </Button>
            )}

            {canDrawdown && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => setDrawdownDebt(debt)}
                style={{ minHeight: '36px' }}
              >
                กด/รูดเพิ่ม
              </Button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingDebt(debt);
                setIsFormOpen(true);
              }}
              aria-label={`แก้ไข ${debt.name}`}
              title="แก้ไขข้อมูลหนี้"
              className="icon-btn"
              style={{ width: '36px', height: '36px' }}
            >
              <Edit2 size={15} />
            </button>

            <button
              type="button"
              onClick={() => setDeletingDebt(debt)}
              aria-label={`ลบ ${debt.name}`}
              title="ลบรายการหนี้"
              className="icon-btn"
              style={{ width: '36px', height: '36px', color: 'var(--color-expense)' }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {/* Credit Utilization Progress Bar */}
        {utilization && (
          <div
            style={{
              padding: '0.6rem 0.78rem',
              borderRadius: '10px',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.38rem',
            }}
          >
            <div
              className="stat-number"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.4rem',
                fontSize: '0.77rem',
              }}
            >
              <span style={{ fontWeight: 700, color: utilizationColor }}>
                ใช้วงเงินไป {utilization.usagePct.toFixed(1)}%
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                เหลือวงเงิน{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  ฿{utilization.available.toLocaleString('th-TH')}
                </strong>{' '}
                / ฿{utilization.limit.toLocaleString('th-TH')}
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: '6px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--surface-1)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, utilization.usagePct)}%`,
                  height: '100%',
                  backgroundColor: utilizationColor,
                  borderRadius: 'var(--radius-pill)',
                  transition: 'width 0.35s ease',
                }}
              />
            </div>
          </div>
        )}

        {/* Minimum Payment Info & Trap Warning */}
        {minInfo && minInfo.amount > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div
              className="stat-number"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                flexWrap: 'wrap',
                fontSize: '0.78rem',
                color: 'var(--text-secondary)',
              }}
            >
              <span>ยอดจ่ายขั้นต่ำรอบนี้:</span>
              <strong style={{ color: 'var(--text-primary)' }}>
                ฿{formatMoney2(minInfo.amount)}
              </strong>
              {(minInfo.pctUsed !== undefined || minInfo.floorUsed !== undefined) && (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                  (
                  {[
                    minInfo.pctUsed !== undefined ? `${minInfo.pctUsed}%` : null,
                    minInfo.floorUsed !== undefined
                      ? `ขั้นต่ำ ฿${minInfo.floorUsed.toLocaleString('th-TH')}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  )
                </span>
              )}
            </div>

            {minInfo.isMinTrap && (
              <div
                role="alert"
                className="stat-number"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  padding: '0.58rem 0.75rem',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-warning-bg)',
                  border: '1px solid var(--color-warning-border)',
                  color: 'var(--color-warning)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  lineHeight: 1.45,
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>
                  จ่ายขั้นต่ำจะถูกหักเป็นดอกเบี้ย ~฿{formatMoney2(minInfo.monthlyInterest)}{' '}
                  เหลือตัดต้นแค่ ฿{formatMoney2(Math.max(0, minInfo.principalReductionAtMin))}{' '}
                  แนะนำจ่ายเพิ่มกว่าขั้นต่ำ
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3-Month Upcoming Schedule Preview Strip for Variable Debts */}
        {isVariable && previewSchedule && previewSchedule.items.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.4rem',
              padding: '0.52rem 0.7rem',
              borderRadius: '10px',
              backgroundColor: 'var(--surface-2)',
              border: '1px dashed var(--border-color)',
            }}
            aria-label="ตารางยอดผ่อน 3 เดือนข้างหน้า"
          >
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                color: 'var(--text-muted)',
                marginRight: '0.15rem',
              }}
            >
              ตารางบิล:
            </span>
            {previewSchedule.items.map((item) => (
              <span
                key={item.month}
                className="stat-number"
                title={item.note || undefined}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  padding: '0.16rem 0.52rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  backgroundColor: item.isPaid
                    ? 'var(--color-income-bg)'
                    : item.month === currentMonth
                      ? 'color-mix(in srgb, #ee4d2d 13%, transparent)'
                      : 'var(--surface-1)',
                  border: '1px solid var(--border-subtle)',
                  color: item.isPaid
                    ? 'var(--color-income)'
                    : item.month === currentMonth
                      ? '#ee4d2d'
                      : 'var(--text-primary)',
                  opacity: item.isPaid ? 0.72 : 1,
                  textDecoration: item.isPaid ? 'line-through' : 'none',
                }}
              >
                {item.isPaid && <CheckCircle2 size={11} />}
                <span>{formatShortMonthAD(item.month)}:</span>
                <strong>฿{item.amount.toLocaleString('th-TH')}</strong>
              </span>
            ))}
            {previewSchedule.remainingExtra > 0 && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  paddingLeft: '0.15rem',
                }}
              >
                +{previewSchedule.remainingExtra} เดือน
              </span>
            )}
          </div>
        )}

        {/* Balance & Monthly Payment Progress */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.4rem',
            }}
          >
            <div className="stat-number">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>คงเหลือ: </span>
              <strong
                style={{
                  fontSize: '1.15rem',
                  color: isPaidOff ? 'var(--color-income)' : 'var(--color-expense)',
                }}
              >
                ฿{debt.remainingBalance.toLocaleString('th-TH')}
              </strong>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {' '}
                / ฿{debt.totalAmount.toLocaleString('th-TH')} (ชำระแล้ว {paidPct}%)
              </span>
            </div>

            <div className="stat-number" style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                {isVariable ? 'งวดถัดไป: ' : 'ค่างวด: '}
              </span>
              <strong>฿{displayMonthlyAmount.toLocaleString('th-TH')}</strong>
              {!isVariable && (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>/เดือน</span>
              )}
            </div>
          </div>

          <div
            style={{
              width: '100%',
              height: '8px',
              backgroundColor: 'var(--surface-2)',
              borderRadius: 'var(--radius-pill)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${paidPct}%`,
                height: '100%',
                backgroundColor: isPaidOff ? 'var(--color-income)' : typeMeta.color,
                borderRadius: 'var(--radius-pill)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>
        </div>

        {/* Collapsible Payment / Drawdown History */}
        {historyCount > 0 && (
          <div
            style={{
              borderTop: '1px dashed var(--border-subtle)',
              paddingTop: '0.6rem',
            }}
          >
            <button
              type="button"
              onClick={() => toggleHistory(debt.id)}
              aria-expanded={isHistoryExpanded}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                padding: '0.2rem 0.35rem',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer',
              }}
            >
              <History size={14} />
              <span>ประวัติการจ่าย / กดเพิ่ม ({historyCount})</span>
              {isHistoryExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {isHistoryExpanded && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  marginTop: '0.5rem',
                  maxHeight: '240px',
                  overflowY: 'auto',
                  paddingRight: '0.15rem',
                }}
              >
                {combinedHistory.map((entry) =>
                  entry.kind === 'payment' ? (
                    <div
                      key={`pay-${entry.record.id}`}
                      className="stat-number"
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.45rem',
                        padding: '0.5rem 0.68rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.42rem', flex: '1 1 230px' }}>
                        <ArrowDownLeft
                          size={14}
                          color="var(--color-income)"
                          style={{ flexShrink: 0, marginTop: '0.12rem' }}
                        />
                        <div>
                          <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                            จ่าย ฿{formatMoney2(entry.record.totalPaid)} →{' '}
                            <span style={{ color: 'var(--color-expense)' }}>
                              ตัดดอก ฿{formatMoney2(entry.record.interestPaid)}
                            </span>
                            {entry.record.feePaid > 0 && (
                              <span style={{ color: 'var(--color-warning)' }}>
                                {' '}
                                · ค่าธรรมเนียม ฿{formatMoney2(entry.record.feePaid)}
                              </span>
                            )}{' '}
                            ·{' '}
                            <span style={{ color: 'var(--color-income)' }}>
                              ตัดต้น ฿{formatMoney2(entry.record.principalPaid)}
                            </span>{' '}
                            · เหลือ ฿{formatMoney2(entry.record.balanceAfter)}
                          </div>
                          {(entry.record.targetMonth || entry.record.note) && (
                            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '0.12rem' }}>
                              {[
                                entry.record.targetMonth
                                  ? `งวด ${formatShortMonthAD(entry.record.targetMonth)}`
                                  : null,
                                entry.record.note ?? null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        {formatThaiDateAD(entry.record.date)}
                      </span>
                    </div>
                  ) : (
                    <div
                      key={`draw-${entry.record.id}`}
                      className="stat-number"
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.45rem',
                        padding: '0.5rem 0.68rem',
                        borderRadius: '10px',
                        backgroundColor: 'var(--color-expense-bg)',
                        border: '1px solid var(--color-expense-border)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.42rem', flex: '1 1 230px' }}>
                        <ArrowUpRight
                          size={14}
                          color="var(--color-expense)"
                          style={{ flexShrink: 0, marginTop: '0.12rem' }}
                        />
                        <div>
                          <div style={{ color: 'var(--color-expense)', fontWeight: 700 }}>
                            +กด/รูดเพิ่ม ฿{formatMoney2(entry.record.amount)}{' '}
                            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                              · เหลือ ฿{formatMoney2(entry.record.balanceAfter)}
                            </span>
                          </div>
                          {entry.record.note && (
                            <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)', marginTop: '0.12rem' }}>
                              {entry.record.note}
                            </div>
                          )}
                        </div>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        {formatThaiDateAD(entry.record.date)}
                      </span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Header + Add Button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            จัดการหนี้สิน &amp; รายการผ่อนชำระ
          </h2>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
            ติดตามยอดหนี้คงเหลือ บัตรกดเงินสด ดอกเบี้ยรายวัน บิล Shopee / TikTok PayLater และสัดส่วนตัดต้น-ตัดดอก
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          icon={<Plus size={16} />}
          onClick={() => {
            setEditingDebt(null);
            setIsFormOpen(true);
          }}
        >
          เพิ่มหนี้สิน / ผ่อนชำระ
        </Button>
      </div>

      {/* Upgraded 4-Card Summary KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '0.85rem',
        }}
      >
        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ยอดหนี้คงเหลือรวม</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color: kpi.totalRemaining > 0 ? 'var(--color-expense)' : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ฿{kpi.totalRemaining.toLocaleString('th-TH')}
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            รายการที่ยังผ่อนอยู่ {kpi.activeCount} รายการ
          </span>
        </Card>

        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ค่างวดเดือนนี้</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              marginTop: '0.2rem',
            }}
          >
            ฿{kpi.totalMonthly.toLocaleString('th-TH')}
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            รวมทุกสินเชื่อ บัตรกดเงินสด และ PayLater
          </span>
        </Card>

        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ดอกเบี้ยวิ่ง/เดือน</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color:
                portfolioInterest.totalMonthlyInterest > 0
                  ? 'var(--color-expense)'
                  : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ~฿{formatMoney2(portfolioInterest.totalMonthlyInterest)}
          </div>
          <span className="stat-number" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            วันละ ฿{formatMoney2(portfolioInterest.totalDailyInterest)}
            {portfolioInterest.minimumTrapCount > 0
              ? ` · เสี่ยงกับดักขั้นต่ำ ${portfolioInterest.minimumTrapCount} ใบ`
              : ''}
          </span>
        </Card>

        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ดอกเบี้ยจ่ายแล้วเดือนนี้</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.4rem',
              fontWeight: 800,
              color:
                portfolioInterest.interestPaidThisMonth > 0
                  ? 'var(--color-warning)'
                  : 'var(--text-primary)',
              marginTop: '0.2rem',
            }}
          >
            ฿{formatMoney2(portfolioInterest.interestPaidThisMonth)}
          </div>
          <span className="stat-number" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            สะสมทั้งหมด ฿{formatMoney2(portfolioInterest.interestPaidAllTime)}
          </span>
        </Card>
      </div>

      {/* Active Debts List */}
      {activeDebts.length === 0 && paidOffDebts.length === 0 ? (
        <div
          className="fintech-card"
          style={{
            padding: '2.75rem 1.25rem',
            borderStyle: 'dashed',
            textAlign: 'center',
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
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CreditCard size={26} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 0.25rem 0' }}>
              ยังไม่มีรายการหนี้สินหรือผ่อนชำระ
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, maxWidth: '460px' }}>
              เพิ่มบัตรกดเงินสด ยูเมะพลัส บิล Shopee SPayLater / TikTok PayLater บัตรเครดิต หรือรายการผ่อน 0% เพื่อให้ระบบช่วยคำนวณดอกเบี้ยรายวันและจำลองแผนปิดหนี้
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<Plus size={15} />}
            onClick={() => {
              setEditingDebt(null);
              setIsFormOpen(true);
            }}
          >
            เพิ่มรายการแรก
          </Button>
        </div>
      ) : (
        <>
          {activeDebts.length === 0 ? (
            <div
              className="fintech-card"
              style={{
                padding: '1.5rem',
                textAlign: 'center',
                backgroundColor: 'var(--color-income-bg)',
                borderColor: 'var(--color-income-border)',
              }}
            >
              <strong style={{ color: 'var(--color-income)', fontSize: '0.95rem' }}>
                ยอดเยี่ยม! คุณปิดยอดหนี้ทั้งหมดเรียบร้อยแล้ว
              </strong>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {activeDebts.map((debt) => renderDebtCard(debt, false))}
            </div>
          )}

          {/* Paid-Off Debts Collapsible Section */}
          {paidOffDebts.length > 0 && (
            <div style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setShowPaidOff((prev) => !prev)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  padding: '0.4rem 0.6rem',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                }}
              >
                {showPaidOff ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                <span>รายการที่ปิดยอดครบแล้ว ({paidOffDebts.length})</span>
              </button>

              {showPaidOff && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.5rem' }}>
                  {paidOffDebts.map((debt) => renderDebtCard(debt, true))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Debt Modal */}
      <DebtFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingDebt(null);
        }}
        debt={editingDebt}
      />

      {/* Record Installment Payment Modal (Principal vs Interest Split) */}
      <Modal
        isOpen={Boolean(payingDebt)}
        onClose={() => setPayingDebt(null)}
        maxWidth="540px"
        title="บันทึกจ่ายค่างวดหนี้สิน"
      >
        {payingDebt && (
          <PaymentPromptForm
            key={`${payingDebt.id}-${payingDebt.updatedAt}`}
            debt={payingDebt}
            onClose={() => setPayingDebt(null)}
            onRecord={recordDebtPayment}
          />
        )}
      </Modal>

      {/* Record Drawdown Modal */}
      <Modal
        isOpen={Boolean(drawdownDebt)}
        onClose={() => setDrawdownDebt(null)}
        maxWidth="480px"
        title="บันทึกกดเงินสด / รูดเพิ่ม"
      >
        {drawdownDebt && (
          <DrawdownPromptForm
            key={`${drawdownDebt.id}-${drawdownDebt.updatedAt}`}
            debt={drawdownDebt}
            onClose={() => setDrawdownDebt(null)}
            onRecordDrawdown={recordDebtDrawdown}
          />
        )}
      </Modal>

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingDebt)}
        onClose={() => setDeletingDebt(null)}
        maxWidth="420px"
        title="ยืนยันการลบรายการหนี้สิน"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingDebt(null)} disabled={isDeleting}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
            >
              ลบรายการหนี้
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          คุณต้องการลบรายการหนี้สิน{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingDebt?.name}&rdquo;
          </strong>{' '}
          ใช่หรือไม่? ธุรกรรมการชำระที่บันทึกไปแล้วจะไม่ถูกลบ
        </p>
      </Modal>
    </div>
  );
};

export default DebtManagerPanel;
