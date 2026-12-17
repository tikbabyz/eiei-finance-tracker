'use client';

import React, { useId, useMemo, useState } from 'react';
import { Edit3, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Transaction, TransactionType } from '../../types/transaction';
import { useFinance } from '../../context/FinanceContext';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { round2 } from '../../utils/dateUtils';

export interface EditTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
}

interface EditTransactionFormBodyProps {
  transaction: Transaction;
  onClose: () => void;
}

const EditTransactionFormBody: React.FC<EditTransactionFormBodyProps> = ({
  transaction,
  onClose,
}) => {
  const { categories, updateTransaction } = useFinance();

  const amountId = useId();
  const dateId = useId();
  const categorySelectId = useId();
  const descId = useId();

  const [type, setType] = useState<TransactionType>(transaction.type);
  const [amount, setAmount] = useState<string>(String(transaction.amount));
  const [date, setDate] = useState<string>(transaction.date);
  const [categoryId, setCategoryId] = useState<string>(transaction.categoryId);
  const [description, setDescription] = useState<string>(transaction.description || '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const effectiveCategoryId = useMemo(() => {
    if (matchingCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return matchingCategories[0]?.id ?? '';
  }, [matchingCategories, categoryId]);

  const handleTypeChange = (nextType: TransactionType) => {
    if (type === nextType) return;
    SoundSynthesizer.playClickSound();
    setType(nextType);
    const nextMatching = categories.filter((c) => c.type === nextType);
    setCategoryId(nextMatching[0]?.id ?? '');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = Number.parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('กรุณาระบุจำนวนเงินที่ถูกต้อง (มากกว่า 0)');
      return;
    }

    if (!effectiveCategoryId) {
      setErrorMsg('กรุณาเลือกหมวดหมู่');
      return;
    }

    if (!date) {
      setErrorMsg('กรุณาระบุวันที่');
      return;
    }

    setIsLoading(true);
    try {
      const ok = await updateTransaction(transaction.id, {
        type,
        amount: round2(parsedAmount),
        date,
        categoryId: effectiveCategoryId,
        description: description.trim(),
      });
      if (ok) {
        SoundSynthesizer.playClickSound();
        onClose();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      <div
        role="group"
        aria-label="เลือกประเภทรายการ"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}
      >
        <button
          type="button"
          aria-pressed={type === 'expense'}
          onClick={() => handleTypeChange('expense')}
          style={{
            padding: '0.55rem',
            borderRadius: '10px',
            fontSize: '0.875rem',
            fontWeight: 600,
            border:
              type === 'expense'
                ? '1.5px solid var(--color-expense)'
                : '1px solid var(--border-color)',
            backgroundColor: type === 'expense' ? 'var(--color-expense-bg)' : 'var(--bg-surface-2)',
            color: type === 'expense' ? 'var(--color-expense)' : 'var(--text-secondary)',
          }}
        >
          รายจ่าย
        </button>
        <button
          type="button"
          aria-pressed={type === 'income'}
          onClick={() => handleTypeChange('income')}
          style={{
            padding: '0.55rem',
            borderRadius: '10px',
            fontSize: '0.875rem',
            fontWeight: 600,
            border:
              type === 'income'
                ? '1.5px solid var(--color-income)'
                : '1px solid var(--border-color)',
            backgroundColor: type === 'income' ? 'var(--color-income-bg)' : 'var(--bg-surface-2)',
            color: type === 'income' ? 'var(--color-income)' : 'var(--text-secondary)',
          }}
        >
          รายรับ
        </button>
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label htmlFor={amountId} className="form-label">
          จำนวนเงิน (บาท) *
        </label>
        <input
          id={amountId}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          max="999999999.99"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="input-field stat-number"
          required
        />
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label htmlFor={dateId} className="form-label">
          วันที่ *
        </label>
        <input
          id={dateId}
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="input-field"
          required
        />
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label htmlFor={categorySelectId} className="form-label">
          หมวดหมู่ *
        </label>
        <select
          id={categorySelectId}
          value={effectiveCategoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="form-select"
          required
        >
          {matchingCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {getCategoryEmoji(c.icon)} {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label htmlFor={descId} className="form-label">
          หมายเหตุ / รายละเอียด
        </label>
        <input
          id={descId}
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input-field"
          maxLength={255}
        />
      </div>

      {errorMsg && (
        <p role="alert" className="form-error" style={{ margin: 0 }}>
          {errorMsg}
        </p>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '0.6rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={isLoading}
          icon={<Check size={16} aria-hidden="true" />}
        >
          บันทึกการแก้ไข
        </Button>
      </div>
    </form>
  );
};

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  isOpen,
  onClose,
  transaction,
}) => {
  if (!transaction) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Edit3 size={18} color="var(--color-primary)" aria-hidden="true" />
          <span>แก้ไขรายการ</span>
        </div>
      }
    >
      {isOpen && (
        <EditTransactionFormBody
          key={transaction.id}
          transaction={transaction}
          onClose={onClose}
        />
      )}
    </Modal>
  );
};

export default EditTransactionModal;
