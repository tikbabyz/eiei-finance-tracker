'use client';

import React, { useId, useMemo, useState } from 'react';
import { PlusCircle, ArrowDownCircle, ArrowUpCircle, Repeat } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TransactionType } from '../../types/transaction';
import { Button } from '../ui/Button';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { getTodayDateString, round2 } from '../../utils/dateUtils';

export const TransactionForm: React.FC = () => {
  const { categories, addTransaction, recurringTransactions, setActiveTab } = useFinance();

  const amountId = useId();
  const dateId = useId();
  const categorySelectId = useId();
  const descId = useId();

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => getTodayDateString());
  const [categoryId, setCategoryId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRecurringCount = recurringTransactions.filter((r) => r.isActive).length;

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

  const handleTypeToggle = (nextType: TransactionType) => {
    if (type !== nextType) {
      SoundSynthesizer.playClickSound();
      setType(nextType);
      const nextMatching = categories.filter((c) => c.type === nextType);
      setCategoryId(nextMatching[0]?.id ?? '');
    }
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

    setIsSubmitting(true);
    try {
      const ok = await addTransaction({
        type,
        amount: round2(parsedAmount),
        date,
        categoryId: effectiveCategoryId,
        description: description.trim(),
      });

      if (ok) {
        SoundSynthesizer.playCoinSound();
        setAmount('');
        setDescription('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fintech-card" style={{ padding: '1.35rem', marginBottom: '1.25rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.15rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PlusCircle size={18} aria-hidden="true" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.025rem', fontWeight: 600, margin: 0 }}>บันทึกรายการธุรกรรม</h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
              กรอกรายรับ-รายจ่ายเพื่อคำนวณยอดเงินและงบประมาณแบบเรียลไทม์
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={<Repeat size={14} color="var(--color-primary)" aria-hidden="true" />}
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setActiveTab('planner');
          }}
        >
          จัดการรายการประจำ{activeRecurringCount > 0 ? ` (${activeRecurringCount})` : ''}
        </Button>
      </div>

      <form onSubmit={handleSubmit}>
        <div
          role="group"
          aria-label="เลือกประเภทรายการ"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.45rem',
            marginBottom: '1.15rem',
            padding: '0.3rem',
            backgroundColor: 'var(--bg-surface-2)',
            borderRadius: '12px',
          }}
        >
          <button
            type="button"
            aria-pressed={type === 'expense'}
            onClick={() => handleTypeToggle('expense')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.6rem 0.75rem',
              borderRadius: '9px',
              fontWeight: 600,
              fontSize: '0.9rem',
              backgroundColor: type === 'expense' ? 'var(--color-expense)' : 'transparent',
              color: type === 'expense' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            }}
          >
            <ArrowDownCircle size={17} aria-hidden="true" />
            <span>รายจ่าย</span>
          </button>

          <button
            type="button"
            aria-pressed={type === 'income'}
            onClick={() => handleTypeToggle('income')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.6rem 0.75rem',
              borderRadius: '9px',
              fontWeight: 600,
              fontSize: '0.9rem',
              backgroundColor: type === 'income' ? 'var(--color-income)' : 'transparent',
              color: type === 'income' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            }}
          >
            <ArrowUpCircle size={17} aria-hidden="true" />
            <span>รายรับ</span>
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor={amountId} className="form-label">
              จำนวนเงิน (บาท) *
            </label>
            <div style={{ position: 'relative' }}>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '0.9rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  fontWeight: 700,
                  color: type === 'income' ? 'var(--color-income)' : 'var(--color-expense)',
                }}
              >
                ฿
              </span>
              <input
                id={amountId}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-field stat-number"
                style={{ paddingLeft: '2.25rem', fontWeight: 700 }}
                required
              />
            </div>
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
              {matchingCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getCategoryEmoji(cat.icon)} {cat.name}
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
              placeholder="เช่น ซื้อกาแฟ, เงินเดือน, ค่าเน็ต..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
              maxLength={255}
            />
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="form-error" style={{ marginBottom: '0.85rem' }}>
            {errorMsg}
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="submit"
            variant={type === 'income' ? 'income' : 'expense'}
            size="md"
            isLoading={isSubmitting}
            icon={<PlusCircle size={17} aria-hidden="true" />}
          >
            บันทึก{type === 'income' ? 'รายรับ' : 'รายจ่าย'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default TransactionForm;
