'use client';

import React, { useState } from 'react';
import { CreditCard, Save } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { DebtItem, DebtType } from '../../types/debt';

export const DEBT_TYPE_META: Record<DebtType, { label: string; color: string }> = {
  installment_0: { label: 'ผ่อน 0%', color: '#0284c7' },
  credit_card: { label: 'บัตรเครดิต', color: '#e11d48' },
  mortgage: { label: 'สินเชื่อบ้าน', color: '#4f46e5' },
  auto_loan: { label: 'สินเชื่อรถ', color: '#7c3aed' },
  student_loan: { label: 'กยศ.', color: '#059669' },
  personal_loan: { label: 'สินเชื่อส่วนบุคคล', color: '#d97706' },
  other: { label: 'อื่นๆ', color: '#64748b' },
};

export const DEBT_TYPE_LIST: DebtType[] = [
  'installment_0',
  'credit_card',
  'mortgage',
  'auto_loan',
  'student_loan',
  'personal_loan',
  'other',
];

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

  const [name, setName] = useState(debt?.name ?? '');
  const [debtType, setDebtType] = useState<DebtType>(debt?.debtType ?? 'installment_0');
  const [isZeroPercent, setIsZeroPercent] = useState<boolean>(
    debt ? debt.isZeroPercent : true
  );
  const [totalAmount, setTotalAmount] = useState(debt ? String(debt.totalAmount) : '');
  const [remainingBalance, setRemainingBalance] = useState(
    debt ? String(debt.remainingBalance) : ''
  );
  const [interestRateAPR, setInterestRateAPR] = useState(
    debt ? String(debt.interestRateAPR) : '0'
  );
  const [monthlyPayment, setMonthlyPayment] = useState(
    debt ? String(debt.monthlyPayment) : ''
  );
  const [dueDayOfMonth, setDueDayOfMonth] = useState<string>(
    debt ? String(debt.dueDayOfMonth) : '25'
  );
  const [remainingMonths, setRemainingMonths] = useState(
    debt?.remainingMonths !== undefined ? String(debt.remainingMonths) : ''
  );
  const [totalMonths, setTotalMonths] = useState(
    debt?.totalMonths !== undefined ? String(debt.totalMonths) : ''
  );
  const [notes, setNotes] = useState(debt?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDebtTypeChange = (nextType: DebtType) => {
    setDebtType(nextType);
    if (nextType === 'installment_0') {
      setIsZeroPercent(true);
      setInterestRateAPR('0');
    } else if (debtType === 'installment_0' && isZeroPercent) {
      setIsZeroPercent(false);
    }
  };

  const handleZeroPercentToggle = (checked: boolean) => {
    setIsZeroPercent(checked);
    if (checked) {
      setInterestRateAPR('0');
    }
  };

  const handleTotalAmountBlur = () => {
    if (!isEditing && !remainingBalance && totalAmount) {
      setRemainingBalance(totalAmount);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('กรุณาระบุชื่อรายการหนี้สินหรือสินค้าผ่อนชำระ');
      return;
    }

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

    const parsedApr = isZeroPercent ? 0 : Number.parseFloat(interestRateAPR || '0');
    if (!Number.isFinite(parsedApr) || parsedApr < 0 || parsedApr > 100) {
      setErrorMsg('อัตราดอกเบี้ยต่อปี (APR) ต้องอยู่ระหว่าง 0 ถึง 100%');
      return;
    }

    const parsedMonthly = Number.parseFloat(monthlyPayment);
    if (!Number.isFinite(parsedMonthly) || parsedMonthly < 0) {
      setErrorMsg('ค่างวดต่อเดือนต้องไม่ติดลบ');
      return;
    }

    const parsedDueDay = Number.parseInt(dueDayOfMonth, 10);
    if (!Number.isInteger(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31) {
      setErrorMsg('วันครบกำหนดชำระต้องอยู่ระหว่างวันที่ 1 ถึง 31');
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
          totalAmount: parsedTotal,
          remainingBalance: parsedRemaining,
          interestRateAPR: parsedApr,
          monthlyPayment: parsedMonthly,
          dueDayOfMonth: parsedDueDay,
          remainingMonths: parsedRemMonths !== undefined ? parsedRemMonths : null,
          totalMonths: parsedTotalMonths !== undefined ? parsedTotalMonths : null,
          isZeroPercent,
          isActive: parsedRemaining > 0,
          notes: notes.trim() ? notes.trim() : null,
        });
        if (ok) onClose();
      } else {
        const ok = await onCreate({
          name: trimmedName,
          debtType,
          totalAmount: parsedTotal,
          remainingBalance: parsedRemaining,
          interestRateAPR: parsedApr,
          monthlyPayment: parsedMonthly,
          dueDayOfMonth: parsedDueDay,
          remainingMonths: parsedRemMonths,
          totalMonths: parsedTotalMonths,
          isZeroPercent,
          isActive: parsedRemaining > 0,
          notes: notes.trim() || undefined,
        });
        if (ok) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}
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
            placeholder="เช่น ผ่อน iPhone 0% 10 เดือน, บัตรเครดิต KTC, ผ่อนบ้าน"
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

      {/* Zero-Percent Toggle */}
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.7rem 0.875rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: isZeroPercent ? 'var(--color-info-bg)' : 'var(--bg-surface-2)',
          border: `1px solid ${isZeroPercent ? 'var(--color-info-border)' : 'var(--border-color)'}`,
          cursor: 'pointer',
          fontSize: '0.875rem',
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
        <span>เป็นรายการผ่อนชำระดอกเบี้ย 0% (ระบบจะตั้งอัตราดอกเบี้ย APR = 0% อัตโนมัติ)</span>
      </label>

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
          placeholder="เช่น บัตร KBank ตัดยอดวันที่ 25"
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
      maxWidth="560px"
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
