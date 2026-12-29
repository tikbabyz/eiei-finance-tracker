'use client';

import React, { useState } from 'react';
import { Target, Save, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DateInput } from '../ui/DateInput';
import { SavingsGoal } from '../../types/savingsGoal';
import { useFinance } from '../../context/FinanceContext';
import {
  GOAL_ILLUSTRATION_GROUP_TABS,
  GOAL_ILLUSTRATION_KEYS,
  GOAL_ILLUSTRATION_META,
  GoalIllustration,
  GoalIllustrationGroup,
} from './GoalIllustration';
import { calculateGoalPercent, GoalPercentPillBar } from './GoalPercentPillBar';
import { useTranslation } from '../../i18n/useTranslation';

export interface SavingsGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal?: SavingsGoal | null;
}

const COLOR_PALETTE = [
  '#2d9f74',
  '#e8729a',
  '#6c8cc4',
  '#5c85c6',
  '#9b85d4',
  '#dc5774',
  '#d48a28',
  '#e08d58',
  '#4aa89c',
  '#7ba65a',
] as const;

type IconFilterGroup = 'all' | GoalIllustrationGroup;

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
  const { bi, isEn } = useTranslation();
  const isEditing = Boolean(goal);

  const [name, setName] = useState(goal?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.targetAmount) : '');
  const [currentAmount, setCurrentAmount] = useState(
    goal && goal.currentAmount > 0 ? String(goal.currentAmount) : ''
  );
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [color, setColor] = useState(goal?.color || COLOR_PALETTE[0]);
  const [icon, setIcon] = useState(goal?.icon || GOAL_ILLUSTRATION_KEYS[0]);
  const [iconGroup, setIconGroup] = useState<IconFilterGroup>('all');
  const [notes, setNotes] = useState(goal?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleIcons =
    iconGroup === 'all'
      ? GOAL_ILLUSTRATION_KEYS
      : GOAL_ILLUSTRATION_KEYS.filter((k) => GOAL_ILLUSTRATION_META[k].group === iconGroup);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(bi('กรุณาระบุชื่อเป้าหมายการออม', 'Please enter a savings goal name'));
      return;
    }

    const parsedTarget = Number.parseFloat(targetAmount);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setErrorMsg(bi('กรุณาระบุยอดเป้าหมายที่มากกว่า 0', 'Target amount must be greater than 0'));
      return;
    }

    const parsedCurrent = currentAmount.trim() === '' ? 0 : Number.parseFloat(currentAmount);
    if (!Number.isFinite(parsedCurrent) || parsedCurrent < 0) {
      setErrorMsg(bi('จำนวนเงินสะสมเริ่มต้นต้องไม่ติดลบ', 'Current savings must not be negative'));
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

      {/* Live Pebble Card Preview */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0.65rem',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--surface-2)',
          border: '1px dashed var(--border-color)',
        }}
      >
        <div
          className="tt-goal-pebble-card"
          style={{ width: '164px', cursor: 'default', pointerEvents: 'none' }}
        >
          <GoalIllustration icon={icon} size={50} accentColor={color} />
          <div
            style={{
              fontSize: '0.84rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {name.trim() || bi('เป้าหมายการออม', 'Saving Goal')}
          </div>
          <GoalPercentPillBar
            percentage={calculateGoalPercent(
              Number.parseFloat(currentAmount) || 0,
              Number.parseFloat(targetAmount) || 100
            )}
            color={color}
            height={20}
          />
        </div>
      </div>

      {/* Goal Name */}
      <div>
        <label
          htmlFor="goal-name"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          {bi('ชื่อเป้าหมาย', 'Goal Name')} <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="goal-name"
          type="text"
          placeholder={bi(
            'เช่น กองทุนสำรองฉุกเฉิน 6 เดือน, เงินดาวน์บ้าน, ทริปญี่ปุ่น',
            'e.g., 6-Month Emergency Fund, Japan Trip, Home Down Payment'
          )}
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
            {bi('ยอดเป้าหมาย (บาท)', 'Target Amount (THB)')}{' '}
            <span style={{ color: 'var(--color-expense)' }}>*</span>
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
            {bi('เงินสะสมปัจจุบัน (บาท)', 'Current Saved (THB)')}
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

      {/* Deadline */}
      <div>
        <label
          htmlFor="goal-deadline"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          {bi('วันครบกำหนดเป้าหมาย (ไม่บังคับ)', 'Target Deadline (Optional)')}
        </label>
        <DateInput
          id="goal-deadline"
          value={deadline}
          onChange={setDeadline}
          ariaLabel={bi('วันครบกำหนดเป้าหมาย', 'Target deadline')}
          clearable
        />
      </div>

      {/* Icon Picker with Category Tabs & Compact Scroll Grid */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.45rem',
            flexWrap: 'wrap',
          }}
        >
          <span className="form-label" style={{ margin: 0 }}>
            {bi('เลือกไอคอนเป้าหมาย', 'Goal Icon')} ({visibleIcons.length})
          </span>
          <div
            role="tablist"
            aria-label={bi('หมวดหมู่ไอคอนเป้าหมาย', 'Goal icon categories')}
            style={{
              display: 'flex',
              gap: '0.3rem',
              overflowX: 'auto',
              scrollbarWidth: 'none',
            }}
          >
            {GOAL_ILLUSTRATION_GROUP_TABS.map((tab) => {
              const isActive = iconGroup === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setIconGroup(tab.key)}
                  style={{
                    flexShrink: 0,
                    padding: '0.2rem 0.58rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: isActive
                      ? `1.5px solid ${color}`
                      : '1px solid var(--border-color)',
                    backgroundColor: isActive
                      ? `color-mix(in srgb, ${color} 15%, transparent)`
                      : 'var(--bg-surface-2)',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {isEn ? tab.labelEn : tab.labelTh}
                </button>
              );
            })}
          </div>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
            gap: '0.4rem',
            maxHeight: '196px',
            overflowY: 'auto',
            paddingRight: '0.2rem',
          }}
        >
          {visibleIcons.map((ic) => {
            const isSelected = icon === ic;
            const meta = GOAL_ILLUSTRATION_META[ic];
            const label = isEn ? meta.labelEn : meta.labelTh;
            return (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                title={label}
                aria-label={bi(`เลือกไอคอน ${label}`, `Select icon ${label}`)}
                aria-pressed={isSelected}
                style={{
                  height: '46px',
                  borderRadius: 'var(--radius-md)',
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
                <GoalIllustration
                  icon={ic}
                  size={34}
                  accentColor={color}
                  showHalo={false}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Palette Picker */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.45rem' }}>
          {bi('เลือกโทนสี', 'Accent Color')}
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {COLOR_PALETTE.map((c) => {
            const isSelected = color === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={bi(`เลือกสี ${c}`, `Select color ${c}`)}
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
          {bi('บันทึกเพิ่มเติม (ไม่บังคับ)', 'Notes (Optional)')}
        </label>
        <input
          id="goal-notes"
          type="text"
          placeholder={bi(
            'เช่น โอนเข้าบัญชีออมทรัพย์พิเศษทุกวันที่ 25',
            'e.g., Auto-transfer on the 25th of every month'
          )}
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
          {bi('ยกเลิก', 'Cancel')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Save size={16} />}
          isLoading={isSubmitting}
        >
          {isEditing ? bi('บันทึกการแก้ไข', 'Save Changes') : bi('สร้างเป้าหมาย', 'Create Goal')}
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
  const { bi } = useTranslation();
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
          <span>
            {isEditing
              ? bi('แก้ไขเป้าหมายการออม', 'Edit Savings Goal')
              : bi('สร้างเป้าหมายการออมใหม่', 'New Savings Goal')}
          </span>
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
