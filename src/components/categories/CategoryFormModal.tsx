'use client';

import React, { useState, useEffect } from 'react';
import { Tag, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Category } from '../../types/category';
import { TransactionType } from '../../types/transaction';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';


export interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  category?: Category | null; // if provided, edit mode; otherwise, create mode
}

const COLOR_PALETTE = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#14b8a6', // Teal
  '#84cc16', // Lime
  '#64748b', // Slate
];

const ICON_PRESETS = [
  '🍔', '🚗', '🏠', '🎮', '🏥', '✈️', '💻', '💰',
  '📈', '🎁', '🎓', '🛍️', '☕', '📱', '🚌', '⚡',
  '🛒', '🎬', '🏋️', '📚', '👕', '🐶', '🧾', '🍕'
];

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  category,
}) => {
  const { addCategory, updateCategory } = useFinance();
  const isEditing = Boolean(category);

  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [icon, setIcon] = useState(ICON_PRESETS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (category) {
      setName(category.name);
      setType(category.type);
      setColor(category.color);
      setIcon(category.icon);
    } else {
      setName('');
      setType('expense');
      setColor(COLOR_PALETTE[0]);
      setIcon(ICON_PRESETS[0]);
    }
    setErrorMsg(null);
  }, [category, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('กรุณาระบุชื่อหมวดหมู่');
      return;
    }

    setIsSubmitting(true);
    try {
      let ok = false;
      if (isEditing && category) {
        ok = await updateCategory(category.id, {
          name: name.trim(),
          color,
          icon,
        });
      } else {
        ok = await addCategory({
          name: name.trim(),
          type,
          color,
          icon,
        });
      }

      if (ok) {
        onClose();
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
          <Tag size={18} color="var(--color-primary)" />
          <span>{isEditing ? 'แก้ไขหมวดหมู่' : 'สร้างหมวดหมู่ใหม่'}</span>
        </div>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            ยกเลิก
          </Button>
          <Button
            variant="primary"
            isLoading={isSubmitting}
            onClick={handleSubmit}
            icon={<Check size={16} />}
          >
            {isEditing ? 'บันทึกการแก้ไข' : 'สร้างหมวดหมู่'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Category Type (only when creating) */}
        {!isEditing && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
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
              หมวดหมู่รายจ่าย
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
              หมวดหมู่รายรับ
            </button>
          </div>
        )}

        {/* Category Name */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">ชื่อหมวดหมู่ *</label>
          <input
            type="text"
            placeholder="เช่น อาหาร, เงินเดือน, ท่องเที่ยว..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="form-input"
            maxLength={50}
            required
          />
        </div>

        {/* Color Palette Picker */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">สีประจำหมวดหมู่</label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', padding: '0.25rem 0' }}>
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
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: isSelected ? '3px solid #ffffff' : '2px solid transparent',
                    boxShadow: isSelected ? '0 0 0 2px var(--color-primary)' : 'none',
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease',
                    transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                  }}
                >
                  {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Icon Presets Picker */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">ไอคอน</label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 1fr)',
              gap: '0.4rem',
              maxHeight: '140px',
              overflowY: 'auto',
              padding: '0.25rem',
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
                    fontSize: '1.25rem',
                    padding: '0.4rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: isSelected ? 'var(--color-primary-bg)' : 'var(--bg-card)',
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    transition: 'transform 0.15s ease',
                  }}
                >
                  {ic}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Preview Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.25rem' }}>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>ตัวอย่างแสดงผล:</span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
              padding: '0.3rem 0.75rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: `${color}20`,
              color: color,
              border: `1px solid ${color}40`,
              fontSize: '0.875rem',
              fontWeight: 500,
            }}
          >
            <CategoryIcon icon={icon} size={16} color={color} />
            <span>{name.trim() || 'ชื่อหมวดหมู่'}</span>
          </span>
        </div>

        {errorMsg && <p className="form-error">{errorMsg}</p>}
      </form>
    </Modal>
  );
};

export default CategoryFormModal;
