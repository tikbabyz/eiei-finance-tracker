'use client';

import React, { useState, useMemo } from 'react';
import { PlusCircle, ArrowDownCircle, ArrowUpCircle, Repeat } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TransactionType } from '../../types/transaction';
import { Button } from '../ui/Button';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { RecurringManagerModal } from '../recurring/RecurringManagerModal';

export const TransactionForm: React.FC = () => {
  const { categories, addTransaction, recurringTransactions } = useFinance();

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRecurringModalOpen, setIsRecurringModalOpen] = useState(false);

  const activeRecurringCount = recurringTransactions.filter((r) => r.isActive).length;

  React.useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
  }, []);

  // Filter categories matching current type
  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  // Auto-select first matching category if current selection is invalid
  const currentCategoryValid = matchingCategories.some((c) => c.id === categoryId);
  const effectiveCategoryId = currentCategoryValid
    ? categoryId
    : matchingCategories[0]?.id || '';

  const handleTypeToggle = (nextType: TransactionType) => {
    if (type !== nextType) {
      SoundSynthesizer.playClickSound();
      setType(nextType);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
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
        amount: parsedAmount,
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
    <>
      <div
        className="glass-card"
        style={{
          padding: '1.75rem',
          marginBottom: '1.75rem',
          border: '1px solid var(--border-card)',
          boxShadow: 'var(--glass-specular)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-primary-gradient)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(99, 102, 241, 0.35)',
              }}
            >
              <PlusCircle size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
                บันทึกรายการธุรกรรม
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                กรอกข้อมูลการเงินของคุณเพื่อคำนวณยอดเงินและงบประมาณแบบเรียลไทม์
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Repeat size={14} color="var(--color-primary)" />}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setIsRecurringModalOpen(true);
            }}
            style={{
              borderColor: 'var(--color-primary)',
              backgroundColor: 'rgba(99, 102, 241, 0.08)',
              color: 'var(--color-primary)',
              fontWeight: 600,
              borderRadius: 'var(--radius-pill)',
              padding: '0.35rem 0.85rem',
            }}
          >
            รายการประจำอัตโนมัติ {activeRecurringCount > 0 && `(${activeRecurringCount})`}
          </Button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Spatial Type Switcher Pills */}
          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              marginBottom: '1.5rem',
              padding: '0.35rem',
              background: 'rgba(148, 163, 184, 0.1)',
              borderRadius: 'var(--radius-lg)',
            }}
          >
            <button
              type="button"
              onClick={() => handleTypeToggle('expense')}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.95rem',
                border: 'none',
                backgroundColor: type === 'expense' ? 'var(--color-expense-gradient)' : 'transparent',
                background: type === 'expense' ? 'var(--color-expense-gradient)' : 'transparent',
                color: type === 'expense' ? '#ffffff' : 'var(--text-secondary)',
                boxShadow: type === 'expense' ? '0 4px 16px rgba(255, 75, 110, 0.45)' : 'none',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                cursor: 'pointer',
              }}
            >
              <ArrowDownCircle size={18} />
              <span>รายจ่าย (Expense)</span>
            </button>

            <button
              type="button"
              onClick={() => handleTypeToggle('income')}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.95rem',
                border: 'none',
                backgroundColor: type === 'income' ? 'var(--color-income-gradient)' : 'transparent',
                background: type === 'income' ? 'var(--color-income-gradient)' : 'transparent',
                color: type === 'income' ? '#ffffff' : 'var(--text-secondary)',
                boxShadow: type === 'income' ? '0 4px 16px rgba(16, 229, 152, 0.45)' : 'none',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                cursor: 'pointer',
              }}
            >
              <ArrowUpCircle size={18} />
              <span>รายรับ (Income)</span>
            </button>
          </div>

          {/* Inputs Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1.25rem',
              marginBottom: '1.25rem',
            }}
          >
            {/* Amount Input */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">จำนวนเงิน (บาท) *</label>
              <div style={{ position: 'relative' }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '1rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    color: type === 'income' ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                >
                  ฿
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="form-input"
                  style={{
                    paddingLeft: '2.5rem',
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                  required
                />
              </div>
            </div>

            {/* Date Input */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">วันที่ *</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="form-input"
                required
              />
            </div>

            {/* Category Dropdown */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">หมวดหมู่ *</label>
              <select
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

            {/* Description Input */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">หมายเหตุ / รายละเอียด</label>
              <input
                type="text"
                placeholder="เช่น ซื้อกาแฟ, เงินเดือน, ค่าเน็ต..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="form-input"
                maxLength={255}
              />
            </div>
          </div>

          {errorMsg && <p className="form-error" style={{ marginBottom: '1rem' }}>{errorMsg}</p>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
            <Button
              type="submit"
              variant={type === 'income' ? 'success' : 'danger'}
              size="lg"
              isLoading={isSubmitting}
              icon={<PlusCircle size={18} />}
              style={{
                borderRadius: 'var(--radius-pill)',
                padding: '0.65rem 1.75rem',
                boxShadow: type === 'income' 
                  ? '0 4px 18px rgba(16, 229, 152, 0.4)' 
                  : '0 4px 18px rgba(255, 75, 110, 0.4)',
              }}
            >
              บันทึก{type === 'income' ? 'รายรับ' : 'รายจ่าย'}
            </Button>
          </div>
        </form>
      </div>

      <RecurringManagerModal
        isOpen={isRecurringModalOpen}
        onClose={() => setIsRecurringModalOpen(false)}
      />
    </>
  );
};

export default TransactionForm;
