'use client';

import React, { useState } from 'react';
import { Target, Save, Check, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SavingsGoal } from '../../types/savingsGoal';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';

export interface SavingsGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal?: SavingsGoal | null;
}

const COLOR_PALETTE = [
  '#10b981',
  '#4f46e5',
  '#0284c7',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#f97316',
  '#14b8a6',
  '#84cc16',
] as const;

const ICON_PRESETS = [
  'PiggyBank',
  'Shield',
  'Home',
  'Car',
  'Plane',
  'GraduationCap',
  'Laptop',
  'Smartphone',
  'Heart',
  'Gift',
  'Sparkles',
  'Wallet',
  'Landmark',
  'Briefcase',
  'TrendingUp',
  'Baby',
  'HeartPulse',
  'Calendar',
] as const;

interface SavingsGoalFormBodyProps {
  goal?: SavingsGoal | null;
  onClose: () => void;
  onCreate: ReturnType<typeof useFinance>['addSavingsGoal'];
  onUpdate: ReturnType<typeof useFinance>['updateSavingsGoal'];
}

const SavingsGoalFormBody: React.FC<SavingsGoalFormBodyProps> = ({
  goal,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const isEditing = Boolean(goal);

  const [name, setName] = useState(goal?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.targetAmount) : '');
  const [currentAmount, setCurrentAmount] = useState(goal ? String(goal.currentAmount) : '0');
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [color, setColor] = useState(goal?.color || COLOR_PALETTE[0]);
  const [icon, setIcon] = useState(goal?.icon || ICON_PRESETS[0]);
  const [notes, setNotes] = useState(goal?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('กรุณาระบุชื่อเป้าหมายการออม');
      return;
    }

    const parsedTarget = Number.parseFloat(targetAmount);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setErrorMsg('กรุณาระบุยอดเป้าหมายที่มากกว่า 0');
      return;
    }

    const parsedCurrent = currentAmount.trim() === '' ? 0 : Number.parseFloat(currentAmount);
    if (!Number.isFinite(parsedCurrent) || parsedCurrent < 0) {
      setErrorMsg('จำนวนเงินสะสมเริ่มต้นต้องไม่ติดลบ');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && goal) {
        const success = await onUpdate(goal.id, {
          name: trimmedName,
          targetAmount: parsedTarget,
          currentAmount: parsedCurrent,
          deadline: deadline ? deadline : null,
          color,
          icon,
          notes: notes.trim(),
        });
        if (success) onClose();
      } else {
        const success = await onCreate({
          name: trimmedName,
          targetAmount: parsedTarget,
          currentAmount: parsedCurrent,
          deadline: deadline || undefined,
          color,
          icon,
          notes: notes.trim(),
        });
        if (success) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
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

      {/* Goal Name */}
      <div>
        <label
          htmlFor="goal-name"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          ชื่อเป้าหมาย <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="goal-name"
          type="text"
          placeholder="เช่น กองทุนสำรองฉุกเฉิน 6 เดือน, เงินดาวน์บ้าน, ทริปญี่ปุ่น"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
          className="input-field"
        />
      </div>

      {/* Target and Current Amounts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <div>
          <label
            htmlFor="goal-target"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.375rem' }}
          >
            ยอดเป้าหมาย (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <input
            id="goal-target"
            type="number"
            min="1"
            step="any"
            placeholder="0.00"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            required
            className="input-field stat-number"
            style={{ fontWeight: 700 }}
          />
        </div>

        <div>
          <label
            htmlFor="goal-current"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.375rem' }}
          >
            เงินสะสมปัจจุบัน (บาท)
          </label>
          <input
            id="goal-current"
            type="number"
            min="0"
            step="any"
            placeholder="0.00"
            value={currentAmount}
            onChange={(e) => setCurrentAmount(e.target.value)}
            className="input-field stat-number"
          />
        </div>
      </div>

      {/* Deadline with Clear Button */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '0.375rem',
          }}
        >
          <label htmlFor="goal-deadline" className="form-label">
            วันครบกำหนดเป้าหมาย (ไม่บังคับ)
          </label>
          {deadline && (
            <button
              type="button"
              onClick={() => setDeadline('')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={12} /> ล้างวันกำหนด
            </button>
          )}
        </div>
        <input
          id="goal-deadline"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="input-field"
        />
      </div>

      {/* Icon Picker */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.45rem' }}>
          เลือกไอคอนเป้าหมาย
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
            gap: '0.4rem',
          }}
        >
          {ICON_PRESETS.map((ic) => {
            const isSelected = icon === ic;
            return (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                aria-label={`เลือกไอคอน ${ic}`}
                style={{
                  height: '38px',
                  borderRadius: 'var(--radius-sm)',
                  border: isSelected
                    ? `2px solid ${color}`
                    : '1px solid var(--border-color)',
                  backgroundColor: isSelected
                    ? `color-mix(in srgb, ${color} 14%, transparent)`
                    : 'var(--bg-surface-2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <CategoryIcon
                  icon={ic}
                  size={18}
                  color={isSelected ? color : 'var(--text-secondary)'}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Palette Picker */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.45rem' }}>
          เลือกโทนสี
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {COLOR_PALETTE.map((c) => {
            const isSelected = color === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`เลือกสี ${c}`}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: c,
                  border: isSelected ? '2px solid var(--bg-card)' : 'none',
                  boxShadow: isSelected ? `0 0 0 2px ${c}` : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                }}
              >
                {isSelected && <Check size={14} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notes (maxLength 255 matching SavingsGoalSchema) */}
      <div>
        <label
          htmlFor="goal-notes"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          บันทึกเพิ่มเติม (ไม่บังคับ)
        </label>
        <input
          id="goal-notes"
          type="text"
          placeholder="เช่น โอนเข้าบัญชีออมทรัพย์พิเศษทุกวันที่ 25"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={255}
          className="input-field"
        />
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
          marginTop: '0.35rem',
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
          {isEditing ? 'บันทึกการแก้ไข' : 'สร้างเป้าหมาย'}
        </Button>
      </div>
    </form>
  );
};

export const SavingsGoalModal: React.FC<SavingsGoalModalProps> = ({
  isOpen,
  onClose,
  goal,
}) => {
  const { addSavingsGoal, updateSavingsGoal } = useFinance();
  const isEditing = Boolean(goal);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="500px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Target size={18} />
          </div>
          <span>{isEditing ? 'แก้ไขเป้าหมายการออม' : 'สร้างเป้าหมายการออมใหม่'}</span>
        </div>
      }
    >
      {isOpen && (
        <SavingsGoalFormBody
          key={goal ? `${goal.id}-${goal.updatedAt}` : 'new-goal'}
          goal={goal}
          onClose={onClose}
          onCreate={addSavingsGoal}
          onUpdate={updateSavingsGoal}
        />
      )}
    </Modal>
  );
};

export default SavingsGoalModal;
