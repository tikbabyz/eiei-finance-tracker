'use client';

import React, { useId, useState } from 'react';
import { Tag, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Category, CategoryBucket } from '../../types/category';
import { TransactionType } from '../../types/transaction';
import { useFinance } from '../../context/FinanceContext';
import { AVAILABLE_LUCIDE_ICONS, CategoryIcon } from '../ui/CategoryIcon';
import { inferExpenseCategoryBucket } from '../../constants/defaultCategories';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  category?: Category | null;
}

const COLOR_PALETTE: Array<{ hex: string; label: string }> = [
  { hex: '#dc5774', label: 'สีเบอร์รีคอรัล' },
  { hex: '#e08d58', label: 'สีพีชคาราเมล' },
  { hex: '#d48a28', label: 'สีน้ำผึ้งอำพัน' },
  { hex: '#2d9f74', label: 'สีเขียวมิ้นต์เซจ' },
  { hex: '#4aa89c', label: 'สีเขียวมัทฉะอมฟ้า' },
  { hex: '#6c8cc4', label: 'สีฟ้าคอร์นฟลาวเวอร์' },
  { hex: '#e8729a', label: 'สีสตรอว์เบอร์รีโรส' },
  { hex: '#9b85d4', label: 'สีม่วงลาเวนเดอร์' },
  { hex: '#e594b3', label: 'สีชมพูพาสเทล' },
  { hex: '#5c85c6', label: 'สีฟ้าพาสเทล' },
  { hex: '#7ba65a', label: 'สีเขียวใบชา' },
  { hex: '#8f756e', label: 'สีโกโก้อุ่น' },
];

const EMOJI_PRESETS = [
  '🍔', '🚗', '🏠', '🎮', '🏥', '✈️', '💻', '💰',
  '📈', '🎁', '🎓', '🛍️', '☕', '📱', '🚌', '⚡',
  '🛒', '🎬', '🏋️', '📚', '👕', '🐶', '🧾', '🍕',
];

const BUCKET_OPTIONS: Array<{ value: CategoryBucket; label: string; hint: string }> = [
  { value: 'needs', label: 'สิ่งจำเป็น (Needs)', hint: 'อาหาร ที่พัก เดินทาง สุขภาพ' },
  { value: 'wants', label: 'ไลฟ์สไตล์ (Wants)', hint: 'ช้อปปิ้ง ท่องเที่ยว บันเทิง' },
  { value: 'debt', label: 'หนี้สิน/ผ่อน (Debt)', hint: 'บัตรเครดิต ผ่อนชำระ สินเชื่อ' },
  { value: 'savings', label: 'ออม/ลงทุน (Savings)', hint: 'เงินออม กองทุน ลงทุนระยะยาว' },
];

const LUCIDE_ICON_SET = new Set<string>(AVAILABLE_LUCIDE_ICONS);

interface CategoryFormBodyProps {
  category?: Category | null;
  onClose: () => void;
}

const CategoryFormBody: React.FC<CategoryFormBodyProps> = ({ category, onClose }) => {
  const { addCategory, updateCategory } = useFinance();
  const isEditing = Boolean(category);
  const nameInputId = useId();

  const [name, setName] = useState<string>(category?.name ?? '');
  const [type, setType] = useState<TransactionType>(category?.type ?? 'expense');
  const [color, setColor] = useState<string>(category?.color ?? COLOR_PALETTE[6].hex);
  const [icon, setIcon] = useState<string>(category?.icon ?? AVAILABLE_LUCIDE_ICONS[0]);
  const [bucket, setBucket] = useState<CategoryBucket>(
    category?.type === 'expense'
      ? (category.bucket ?? inferExpenseCategoryBucket(category) ?? 'needs')
      : 'needs'
  );
  const [iconTab, setIconTab] = useState<'lucide' | 'emoji'>(() =>
    category?.icon && !LUCIDE_ICON_SET.has(category.icon) ? 'emoji' : 'lucide'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
          ...(category.type === 'expense' ? { bucket } : {}),
        });
      } else {
        ok = await addCategory({
          name: name.trim(),
          type,
          color,
          icon,
          ...(type === 'expense' ? { bucket } : {}),
        });
      }

      if (ok) {
        SoundSynthesizer.playClickSound();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Category Type (create mode only) */}
      {!isEditing && (
        <div
          role="group"
          aria-label="เลือกประเภทหมวดหมู่"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}
        >
          <button
            type="button"
            aria-pressed={type === 'expense'}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setType('expense');
            }}
            style={{
              padding: '0.55rem',
              borderRadius: '10px',
              fontSize: '0.875rem',
              fontWeight: 600,
              border:
                type === 'expense'
                  ? '1.5px solid var(--color-expense)'
                  : '1px solid var(--border-color)',
              backgroundColor:
                type === 'expense' ? 'var(--color-expense-bg)' : 'var(--bg-surface-2)',
              color: type === 'expense' ? 'var(--color-expense)' : 'var(--text-secondary)',
            }}
          >
            หมวดหมู่รายจ่าย
          </button>
          <button
            type="button"
            aria-pressed={type === 'income'}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setType('income');
            }}
            style={{
              padding: '0.55rem',
              borderRadius: '10px',
              fontSize: '0.875rem',
              fontWeight: 600,
              border:
                type === 'income'
                  ? '1.5px solid var(--color-income)'
                  : '1px solid var(--border-color)',
              backgroundColor:
                type === 'income' ? 'var(--color-income-bg)' : 'var(--bg-surface-2)',
              color: type === 'income' ? 'var(--color-income)' : 'var(--text-secondary)',
            }}
          >
            หมวดหมู่รายรับ
          </button>
        </div>
      )}

      {/* Category Name */}
      <div className="form-group" style={{ marginBottom: 0 }}>
        <label htmlFor={nameInputId} className="form-label">
          ชื่อหมวดหมู่ *
        </label>
        <input
          id={nameInputId}
          type="text"
          placeholder="เช่น อาหาร, เงินเดือน, ท่องเที่ยว..."
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          className="input-field"
          maxLength={50}
          required
        />
      </div>

      {/* Expense Bucket Selector (for Salary Advisor & 4-bucket budgeting) */}
      {type === 'expense' && (
        <div className="form-group" style={{ marginBottom: 0 }}>
          <span className="form-label">กลุ่มจัดสรรงบประมาณ (Expense Bucket)</span>
          <div
            role="group"
            aria-label="เลือกกลุ่มจัดสรรงบประมาณ"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.45rem',
            }}
          >
            {BUCKET_OPTIONS.map((opt) => {
              const isSelected = bucket === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setBucket(opt.value);
                  }}
                  style={{
                    padding: '0.5rem 0.65rem',
                    borderRadius: '10px',
                    textAlign: 'left',
                    border: isSelected
                      ? '1.5px solid var(--color-primary)'
                      : '1px solid var(--border-color)',
                    backgroundColor: isSelected
                      ? 'var(--color-primary-bg)'
                      : 'var(--bg-surface-2)',
                    transition: 'border-color 0.14s ease, background-color 0.14s ease',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: isSelected ? 'var(--color-primary)' : 'var(--text-primary)',
                    }}
                  >
                    {opt.label}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                    {opt.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color Palette Picker */}
      <div className="form-group" style={{ marginBottom: 0 }}>
        <span className="form-label">สีประจำหมวดหมู่</span>
        <div
          role="group"
          aria-label="เลือกสีประจำหมวดหมู่"
          style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', padding: '0.2rem 0' }}
        >
          {COLOR_PALETTE.map((swatch) => {
            const isSelected = color.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={`เลือก${swatch.label}`}
                aria-pressed={isSelected}
                title={swatch.label}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setColor(swatch.hex);
                }}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: swatch.hex,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: isSelected ? '3px solid var(--bg-card)' : '2px solid transparent',
                  boxShadow: isSelected ? `0 0 0 2px ${swatch.hex}` : 'none',
                  transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                  transition: 'transform 0.14s ease',
                }}
              >
                {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Icon Picker with Lucide & Emoji Tabs */}
      <div className="form-group" style={{ marginBottom: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.25rem',
          }}
        >
          <span className="form-label">ไอคอน</span>
          <div className="sub-tabs" role="tablist" aria-label="ประเภทชุดไอคอน">
            <button
              type="button"
              role="tab"
              aria-selected={iconTab === 'lucide'}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setIconTab('lucide');
              }}
              className={`sub-tab-btn ${iconTab === 'lucide' ? 'active' : ''}`}
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
            >
              ไอคอนเวกเตอร์
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={iconTab === 'emoji'}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setIconTab('emoji');
              }}
              className={`sub-tab-btn ${iconTab === 'emoji' ? 'active' : ''}`}
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
            >
              อิโมจิ
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(42px, 1fr))',
            gap: '0.4rem',
            maxHeight: '150px',
            overflowY: 'auto',
            padding: '0.3rem',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {iconTab === 'lucide'
            ? AVAILABLE_LUCIDE_ICONS.map((iconName) => {
                const isSelected = icon === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    aria-label={`เลือกไอคอน ${iconName}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setIcon(iconName);
                    }}
                    style={{
                      height: '38px',
                      borderRadius: '9px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? 'var(--bg-card)' : 'transparent',
                      border: isSelected
                        ? `1.5px solid ${color}`
                        : '1px solid transparent',
                      color: isSelected ? color : 'var(--text-secondary)',
                    }}
                  >
                    <CategoryIcon icon={iconName} size={18} color={isSelected ? color : undefined} />
                  </button>
                );
              })
            : EMOJI_PRESETS.map((ic) => {
                const isSelected = icon === ic;
                return (
                  <button
                    key={ic}
                    type="button"
                    aria-label={`เลือกอิโมจิ ${ic}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      SoundSynthesizer.playClickSound();
                      setIcon(ic);
                    }}
                    style={{
                      height: '38px',
                      fontSize: '1.15rem',
                      borderRadius: '9px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? 'var(--bg-card)' : 'transparent',
                      border: isSelected
                        ? `1.5px solid ${color}`
                        : '1px solid transparent',
                    }}
                  >
                    {ic}
                  </button>
                );
              })}
        </div>
      </div>

      {/* Live Preview */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ตัวอย่างแสดงผล:</span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.8rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
            color,
            border: `1px solid color-mix(in srgb, ${color} 32%, transparent)`,
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <CategoryIcon icon={icon} size={16} color={color} />
          <span>{name.trim() || 'ชื่อหมวดหมู่'}</span>
        </span>
      </div>

      {errorMsg && (
        <p role="alert" className="form-error" style={{ margin: 0 }}>
          {errorMsg}
        </p>
      )}

      {/* Actions inside form */}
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
        <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={isSubmitting}
          icon={<Check size={16} aria-hidden="true" />}
        >
          {isEditing ? 'บันทึกการแก้ไข' : 'สร้างหมวดหมู่'}
        </Button>
      </div>
    </form>
  );
};

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  category,
}) => {
  const isEditing = Boolean(category);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="540px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Tag size={18} color="var(--color-primary)" aria-hidden="true" />
          <span>{isEditing ? 'แก้ไขหมวดหมู่' : 'สร้างหมวดหมู่ใหม่'}</span>
        </div>
      }
    >
      {isOpen && (
        <CategoryFormBody
          key={category?.id ?? 'create-category'}
          category={category}
          onClose={onClose}
        />
      )}
    </Modal>
  );
};

export default CategoryFormModal;
