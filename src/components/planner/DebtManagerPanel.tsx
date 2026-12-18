'use client';

import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Calendar,
  CalendarRange,
  Percent,
  ChevronDown,
  ChevronUp,
  Banknote,
  Store,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  DebtItem,
  DebtMonthlyScheduleItem,
  getDebtPaymentForMonth,
  getNextUnpaidScheduleItem,
} from '../../types/debt';
import { DEBT_TYPE_META, DebtFormModal } from './DebtFormModal';
import { getCurrentMonthString, round2 } from '../../utils/dateUtils';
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

function formatShortMonthAD(monthStr: string): string {
  const [y, m] = monthStr.split('-');
  const idx = Number.parseInt(m ?? '1', 10) - 1;
  return `${THAI_SHORT_MONTHS[idx] ?? m} ${y}`;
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

  // Prefer starting at the earliest unpaid item, or current month, so upcoming bills are front and center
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

interface PaymentPromptFormProps {
  debt: DebtItem;
  onClose: () => void;
  onRecord: ReturnType<typeof useFinance>['recordDebtPayment'];
}

const PaymentPromptForm: React.FC<PaymentPromptFormProps> = ({ debt, onClose, onRecord }) => {
  const isVariable = debt.paymentMode === 'variable';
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
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedAmount = Number.parseFloat(amount) || 0;
  const nextRemaining = Math.max(0, round2(debt.remainingBalance - parsedAmount));

  const handleSelectMonth = (monthStr: string) => {
    setSelectedScheduleMonth(monthStr);
    const matched = unpaidScheduleItems.find((item) => item.month === monthStr);
    if (matched) {
      setAmount(String(round2(matched.amount)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = Number.parseFloat(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg('กรุณาระบุยอดชำระที่มากกว่า 0');
      return;
    }

    setIsSubmitting(true);
    SoundSynthesizer.playCoinSound();
    try {
      const targetMonth =
        isVariable && selectedScheduleMonth ? selectedScheduleMonth : undefined;
      const ok = await onRecord(debt.id, val, alsoLogExpense, targetMonth);
      if (ok) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
            {debt.name}
          </span>
          {debt.provider && (
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 600,
                padding: '0.1rem 0.48rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
              }}
            >
              {debt.provider}
            </span>
          )}
        </div>
        <div
          className="stat-number"
          style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}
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
            style={{ display: 'block', marginBottom: '0.4rem' }}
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
          style={{ fontSize: '1.15rem', fontWeight: 700 }}
        />
        {parsedAmount > 0 && (
          <p
            className="stat-number"
            style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}
          >
            ยอดคงเหลือหลังชำระ:{' '}
            <strong
              style={{ color: nextRemaining === 0 ? 'var(--color-income)' : 'var(--text-primary)' }}
            >
              ฿{nextRemaining.toLocaleString('th-TH')}
              {nextRemaining === 0 ? ' (ปิดยอดครบสมบูรณ์!)' : ''}
            </strong>
          </p>
        )}
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.7rem 0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
          cursor: 'pointer',
          fontSize: '0.875rem',
          color: 'var(--text-primary)',
        }}
      >
        <input
          type="checkbox"
          checked={alsoLogExpense}
          onChange={(e) => setAlsoLogExpense(e.target.checked)}
          style={{ width: '17px', height: '17px', accentColor: 'var(--color-primary)' }}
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

export const DebtManagerPanel: React.FC = () => {
  const { debts, deleteDebt, recordDebtPayment } = useFinance();
  const currentMonth = getCurrentMonthString();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);
  const [deletingDebt, setDeletingDebt] = useState<DebtItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showPaidOff, setShowPaidOff] = useState(false);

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
    const zeroPercentDebts = activeDebts.filter(
      (d) => d.isZeroPercent || d.debtType === 'installment_0'
    );
    const zeroPercentMonthly = round2(
      zeroPercentDebts.reduce((sum, d) => {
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
      zeroPercentMonthly,
      zeroPercentCount: zeroPercentDebts.length,
    };
  }, [activeDebts, currentMonth]);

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

    return (
      <div
        key={debt.id}
        className="fintech-card"
        style={{
          padding: '1.1rem 1.2rem',
          opacity: isPaidOff ? 0.68 : 1,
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
                    backgroundColor: 'var(--bg-surface-2)',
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

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.65rem',
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                marginTop: '0.35rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <Calendar size={12} />
                ครบกำหนดทุกวันที่ {debt.dueDayOfMonth}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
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
              backgroundColor: 'var(--bg-surface-2)',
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
              backgroundColor: 'var(--bg-surface-2)',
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
            ติดตามยอดหนี้คงเหลือ งวดผ่อน 0% บิล Shopee / TikTok PayLater ที่ยอดไม่เท่ากันแต่ละเดือน และวันครบกำหนดชำระ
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

      {/* Summary KPI Strip */}
      <div className="grid-cards">
        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ยอดหนี้คงเหลือรวม</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: kpi.totalRemaining > 0 ? 'var(--color-expense)' : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ฿{kpi.totalRemaining.toLocaleString('th-TH')}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            รายการที่ยังผ่อนอยู่ {kpi.activeCount} รายการ
          </span>
        </Card>

        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ค่างวดรวมเดือนนี้</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              marginTop: '0.2rem',
            }}
          >
            ฿{kpi.totalMonthly.toLocaleString('th-TH')}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            รวมทุกสินเชื่อ บัตรเครดิต และ PayLater
          </span>
        </Card>

        <Card padding="sm">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ยอดผ่อน 0% เดือนนี้</span>
          <div
            className="stat-number"
            style={{
              fontSize: '1.45rem',
              fontWeight: 800,
              color: kpi.zeroPercentMonthly > 0 ? 'var(--color-info)' : 'var(--text-muted)',
              marginTop: '0.2rem',
            }}
          >
            ฿{kpi.zeroPercentMonthly.toLocaleString('th-TH')}
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            ผ่อน 0% ที่ใช้งานอยู่ {kpi.zeroPercentCount} รายการ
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
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, maxWidth: '440px' }}>
              เพิ่มรายการผ่อน 0% บิล Shopee SPayLater / TikTok PayLater บัตรเครดิต หรือสินเชื่อต่างๆ เพื่อให้ระบบช่วยเตือนวันครบกำหนดและจำลองแผนปิดหนี้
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

      {/* Record Installment Payment Modal */}
      <Modal
        isOpen={Boolean(payingDebt)}
        onClose={() => setPayingDebt(null)}
        maxWidth="460px"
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
