'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { RecurringTransaction, RecurringFrequency } from '../../types/recurringTransaction';
import { Save, Repeat } from 'lucide-react';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface RecurringFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  recurring?: RecurringTransaction | null;
}

export const RecurringFormModal: React.FC<RecurringFormModalProps> = ({
  isOpen,
  onClose,
  recurring,
}) => {
  const { categories, addRecurringTransaction, updateRecurringTransaction } = useFinance();
  const isEditing = Boolean(recurring);

  const [name, setName] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (recurring) {
      setName(recurring.name);
      setType(recurring.type);
      setAmount(String(recurring.amount));
      setCategoryId(recurring.categoryId);
      setFrequency(recurring.frequency);
      setDayOfMonth(recurring.dayOfMonth || 1);
      setStartDate(recurring.startDate);
      setEndDate(recurring.endDate || '');
    } else {
      setName('');
      setType('expense');
      setAmount('');
      setFrequency('monthly');
      setDayOfMonth(1);
      setStartDate(new Date().toISOString().slice(0, 10));
      setEndDate('');
    }
    setErrorMsg(null);
  }, [recurring, isOpen]);

  useEffect(() => {
    if (!categoryId || !filteredCategories.some((c) => c.id === categoryId)) {
      if (filteredCategories.length > 0) {
        setCategoryId(filteredCategories[0].id);
      }
    }
  }, [type, filteredCategories, categoryId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('กรุณากรอกจำนวนเงินที่มากกว่า 0');
      return;
    }

    if (!name.trim()) {
      setErrorMsg('กรุณากรอกชื่อรายการประจำ');
      return;
    }

    if (!categoryId) {
      setErrorMsg('กรุณาเลือกหมวดหมู่');
      return;
    }

    setIsSubmitting(true);
    SoundSynthesizer.playClickSound();

    try {
      if (isEditing && recurring) {
        const ok = await updateRecurringTransaction(recurring.id, {
          name,
          type,
          amount: parsedAmount,
          categoryId,
          frequency,
          dayOfMonth: frequency === 'monthly' || frequency === 'yearly' ? dayOfMonth : undefined,
          startDate,
          endDate: endDate ? endDate : undefined,
        });
        if (ok) onClose();
      } else {
        const ok = await addRecurringTransaction({
          name,
          type,
          amount: parsedAmount,
          categoryId,
          frequency,
          dayOfMonth: frequency === 'monthly' || frequency === 'yearly' ? dayOfMonth : undefined,
          startDate,
          endDate: endDate ? endDate : undefined,
          isActive: true,
        });
        if (ok) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Repeat size={18} color="var(--color-primary)" />
          <span>{isEditing ? 'แก้ไขรายการประจำ' : 'สร้างรายการประจำใหม่'}</span>
        </div>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {errorMsg && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid var(--color-danger)',
              color: 'var(--color-danger)',
              fontSize: '0.875rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Type Toggle: Expense / Income */}
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
            ประเภทรายการ
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setType('expense')}
              style={{
                padding: '0.625rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.875rem',
                border: type === 'expense' ? '2px solid var(--color-danger)' : '1px solid var(--border-card)',
                backgroundColor: type === 'expense' ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
                color: type === 'expense' ? 'var(--color-danger)' : 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              รายจ่าย
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              style={{
                padding: '0.625rem',
                borderRadius: 'var(--radius-md)',
                fontWeight: 600,
                fontSize: '0.875rem',
                border: type === 'income' ? '2px solid var(--color-success)' : '1px solid var(--border-card)',
                backgroundColor: type === 'income' ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                color: type === 'income' ? 'var(--color-success)' : 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              รายรับ
            </button>
          </div>
        </div>

        {/* Name */}
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
            ชื่อรายการประจำ *
          </label>
          <input
            type="text"
            required
            placeholder="เช่น ค่าเช่าห้อง, เงินเดือน, Netflix, ค่าผ่อนรถ"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-field"
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-card)',
              backgroundColor: 'var(--bg-input, transparent)',
              color: 'var(--text-main)',
              fontSize: '0.9375rem',
            }}
          />
        </div>

        {/* Amount */}
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
            จำนวนเงิน (บาท) *
          </label>
          <input
            type="number"
            min="0"
            step="any"
            required
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field"
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-card)',
              backgroundColor: 'var(--bg-input, transparent)',
              color: 'var(--text-main)',
              fontSize: '1.125rem',
              fontWeight: 700,
            }}
          />
        </div>

        {/* Category */}
        <div>
          <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
            หมวดหมู่ *
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input-field"
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-card)',
              backgroundColor: 'var(--bg-input, transparent)',
              color: 'var(--text-main)',
              fontSize: '0.875rem',
            }}
          >
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Frequency & Target Day */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
              ความถี่
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '0.875rem',
              }}
            >
              <option value="monthly">รายเดือน</option>
              <option value="weekly">รายสัปดาห์</option>
              <option value="daily">รายวัน</option>
              <option value="yearly">รายปี</option>
            </select>
          </div>

          {(frequency === 'monthly' || frequency === 'yearly') && (
            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
                วันที่ในเดือน (1 - 31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Math.min(31, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                className="input-field"
                style={{
                  width: '100%',
                  padding: '0.625rem 0.875rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-card)',
                  backgroundColor: 'var(--bg-input, transparent)',
                  color: 'var(--text-main)',
                  fontSize: '0.875rem',
                }}
              />
            </div>
          )}
        </div>

        {/* Start Date & End Date */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
              วันที่เริ่มมีผล *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '0.875rem',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.375rem' }}>
              วันที่สิ้นสุด (ถ้ามี)
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '0.875rem',
              }}
            />
          </div>
        </div>

        {/* Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            marginTop: '0.5rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '0.875rem',
          }}
        >
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            ยกเลิก
          </Button>
          <Button type="submit" variant="primary" icon={<Save size={16} />} disabled={isSubmitting}>
            {isSubmitting ? 'กำลังบันทึก...' : isEditing ? 'บันทึกการแก้ไข' : 'สร้างรายการประจำ'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
