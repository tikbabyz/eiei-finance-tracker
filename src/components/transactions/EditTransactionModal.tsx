'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Edit3, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Transaction, TransactionType } from '../../types/transaction';
import { useFinance } from '../../context/FinanceContext';
import { getCategoryEmoji } from '../ui/CategoryIcon';


export interface EditTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
}

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  isOpen,
  onClose,
  transaction,
}) => {
  const { categories, updateTransaction } = useFinance();

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (transaction) {
      setType(transaction.type);
      setAmount(transaction.amount.toString());
      setDate(transaction.date);
      setCategoryId(transaction.categoryId);
      setDescription(transaction.description || '');
      setErrorMsg(null);
    }
  }, [transaction]);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('กรุณาระบุจำนวนเงินที่ถูกต้อง');
      return;
    }

    if (!categoryId) {
      setErrorMsg('กรุณาเลือกหมวดหมู่');
      return;
    }

    setIsLoading(true);
    try {
      const ok = await updateTransaction(transaction.id, {
        type,
        amount: parsedAmount,
        date,
        categoryId,
        description: description.trim(),
      });
      if (ok) {
        onClose();
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!transaction) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Edit3 size={18} color="var(--color-primary)" />
          <span>แก้ไขรายการ</span>
        </div>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            ยกเลิก
          </Button>
          <Button
            variant="primary"
            isLoading={isLoading}
            onClick={handleSubmit}
            icon={<Check size={16} />}
          >
            บันทึกการแก้ไข
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <button
            type="button"
            onClick={() => setType('expense')}
            style={{
              flex: 1,
              padding: '0.5rem',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.875rem',
              fontWeight: 600,
              border: type === 'expense' ? '2px solid var(--color-expense)' : '1px solid var(--border-card)',
              backgroundColor: type === 'expense' ? 'var(--color-expense-bg)' : 'transparent',
              color: type === 'expense' ? 'var(--color-expense)' : 'var(--text-secondary)',
            }}
          >
            รายจ่าย
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            style={{
              flex: 1,
              padding: '0.5rem',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.875rem',
              fontWeight: 600,
              border: type === 'income' ? '2px solid var(--color-income)' : '1px solid var(--border-card)',
              backgroundColor: type === 'income' ? 'var(--color-income-bg)' : 'transparent',
              color: type === 'income' ? 'var(--color-income)' : 'var(--text-secondary)',
            }}
          >
            รายรับ
          </button>
        </div>

        <div className="form-group">
          <label className="form-label">จำนวนเงิน (บาท) *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="form-input"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">วันที่ *</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="form-input"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">หมวดหมู่ *</label>
          <select
            value={categoryId}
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

        <div className="form-group">
          <label className="form-label">หมายเหตุ / รายละเอียด</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="form-input"
            maxLength={255}
          />
        </div>

        {errorMsg && <p className="form-error">{errorMsg}</p>}
      </form>
    </Modal>
  );
};

export default EditTransactionModal;
