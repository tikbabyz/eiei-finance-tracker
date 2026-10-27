'use client';

import React, { useState, useEffect } from 'react';
import { Target, Save, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SavingsGoal } from '../../types/savingsGoal';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';

export interface SavingsGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal?: SavingsGoal | null; // If provided, edit mode
}

const COLOR_PALETTE = [
  '#10b981', // Emerald
  '#6366f1', // Indigo
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#f59e0b', // Amber
  '#f97316', // Orange
  '#14b8a6', // Teal
  '#84cc16', // Lime
];

const ICON_PRESETS = [
  'PiggyBank', '🎯', '🚗', '🏡', '💻', '✈️',
  '🎓', '💍', '🏖️', '📱', '🎁', '👶',
  '🚲', '⌚', '🛵', '🎸', '📷', '⛺'
];

export const SavingsGoalModal: React.FC<SavingsGoalModalProps> = ({
  isOpen,
  onClose,
  goal,
}) => {
  const { addSavingsGoal, updateSavingsGoal } = useFinance();
  const isEditing = Boolean(goal);

  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [icon, setIcon] = useState(ICON_PRESETS[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (goal) {
      setName(goal.name);
      setTargetAmount(String(goal.targetAmount));
      setCurrentAmount(String(goal.currentAmount));
      setDeadline(goal.deadline || '');
      setColor(goal.color || COLOR_PALETTE[0]);
      setIcon(goal.icon || ICON_PRESETS[0]);
      setNotes(goal.notes || '');
    } else {
      setName('');
      setTargetAmount('');
      setCurrentAmount('0');
      setDeadline('');
      setColor(COLOR_PALETTE[0]);
      setIcon(ICON_PRESETS[0]);
      setNotes('');
    }
    setErrorMsg(null);
  }, [goal, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedTarget = parseFloat(targetAmount);
    if (isNaN(parsedTarget) || parsedTarget <= 0) {
      setErrorMsg('กรุณาระบุจำนวนเงินเป้าหมายที่มากกว่า 0');
      return;
    }

    const parsedCurrent = currentAmount ? parseFloat(currentAmount) : 0;
    if (isNaN(parsedCurrent) || parsedCurrent < 0) {
      setErrorMsg('จำนวนเงินปัจจุบันต้องไม่ติดลบ');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && goal) {
        const success = await updateSavingsGoal(goal.id, {
          name,
          targetAmount: parsedTarget,
          currentAmount: parsedCurrent,
          deadline: deadline || undefined,
          color,
          icon,
          notes: notes || '',
        });
        if (success) onClose();
      } else {
        const success = await addSavingsGoal({
          name,
          targetAmount: parsedTarget,
          currentAmount: parsedCurrent,
          deadline: deadline || undefined,
          color,
          icon,
          notes: notes || '',
        });
        if (success) onClose();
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              background: `linear-gradient(135deg, ${color} 0%, #3b82f6 100%)`,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Target size={18} />
          </div>
          <span style={{ fontSize: '1.125rem', fontWeight: 600 }}>
            {isEditing ? 'แก้ไขเป้าหมายการออม' : 'สร้างเป้าหมายการออมใหม่'}
          </span>
        </div>
      }
      maxWidth="500px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
        {errorMsg && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: 'var(--color-danger)',
              fontSize: '0.875rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Goal Name */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            ชื่อเป้าหมาย <span style={{ color: 'var(--color-danger)' }}>*</span>
          </label>
          <input
            type="text"
            placeholder="เช่น เก็บเงินดาวน์รถ, กองทุนสำรองฉุกเฉิน, ทริปญี่ปุ่น"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
            className="input-field"
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-card)',
              backgroundColor: 'var(--bg-input, transparent)',
              color: 'var(--text-main)',
              fontSize: '1rem',
            }}
          />
        </div>

        {/* Target and Current Amounts Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--text-main)',
                marginBottom: '0.375rem',
              }}
            >
              ยอดเป้าหมาย (บาท) <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <input
              type="number"
              min="1"
              step="any"
              placeholder="0.00"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              required
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '1rem',
                fontWeight: 600,
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--text-main)',
                marginBottom: '0.375rem',
              }}
            >
              เงินสะสมเริ่มต้น (บาท)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="0.00"
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '1rem',
              }}
            />
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            วันครบกำหนดเป้าหมาย (ไม่บังคับ)
          </label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="input-field"
            style={{
              width: '100%',
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-card)',
              backgroundColor: 'var(--bg-input, transparent)',
              color: 'var(--text-main)',
              fontSize: '1rem',
            }}
          />
        </div>

        {/* Icon Preset Picker */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.5rem',
            }}
          >
            เลือกไอคอนเป้าหมาย
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(9, 1fr)',
              gap: '0.375rem',
            }}
          >
            {ICON_PRESETS.map((ic) => {
              const isSelected = icon === ic;
              return (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  style={{
                    height: '36px',
                    borderRadius: 'var(--radius-sm)',
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-card)',
                    backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.15)' : 'var(--bg-surface-elevated, transparent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: '1.125rem',
                  }}
                >
                  <CategoryIcon icon={ic} name="" size={18} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Palette Picker */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.5rem',
            }}
          >
            เลือกโทนสี
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {COLOR_PALETTE.map((c) => {
              const isSelected = color === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    backgroundColor: c,
                    border: isSelected ? '2px solid #ffffff' : 'none',
                    outline: isSelected ? `2px solid ${c}` : 'none',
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

        {/* Notes */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            บันทึกเพิ่มเติม (ไม่บังคับ)
          </label>
          <input
            type="text"
            placeholder="เช่น โอนเข้าบัญชีเงินฝากประจำทุกวันที่ 25"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={100}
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

        {/* Actions */}
        <div
          style={{
            position: 'sticky',
            bottom: 0,
            backgroundColor: 'var(--bg-card)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            marginTop: '0.5rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '0.875rem',
            paddingBottom: '0.25rem',
            zIndex: 5,
          }}
        >
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            ยกเลิก
          </Button>
          <Button type="submit" variant="primary" icon={<Save size={16} />} disabled={isSubmitting}>
            {isSubmitting ? 'กำลังบันทึก...' : isEditing ? 'บันทึกการแก้ไข' : 'สร้างเป้าหมาย'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
