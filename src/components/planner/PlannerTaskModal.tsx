'use client';

import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  User,
  HeartPulse,
  ShoppingBag,
  Wallet,
  Users,
  MoreHorizontal,
  Save,
  CalendarCheck2,
  X,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DateInput } from '../ui/DateInput';
import { useFinance } from '../../context/FinanceContext';
import { LifeCategory, PlannerTask, TaskPriority } from '../../types/planner';
import { Category } from '../../types/category';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { getTodayDateString } from '../../utils/dateUtils';

export interface LifeCategoryMeta {
  key: LifeCategory;
  label: string;
  color: string;
  renderIcon: (size?: number) => React.ReactNode;
}

export const LIFE_CATEGORY_META: Record<LifeCategory, LifeCategoryMeta> = {
  work: {
    key: 'work',
    label: 'งาน',
    color: '#4f46e5',
    renderIcon: (size = 14) => <Briefcase size={size} />,
  },
  personal: {
    key: 'personal',
    label: 'ส่วนตัว',
    color: '#0284c7',
    renderIcon: (size = 14) => <User size={size} />,
  },
  health: {
    key: 'health',
    label: 'สุขภาพ',
    color: '#059669',
    renderIcon: (size = 14) => <HeartPulse size={size} />,
  },
  errand: {
    key: 'errand',
    label: 'ธุระ/ซื้อของ',
    color: '#d97706',
    renderIcon: (size = 14) => <ShoppingBag size={size} />,
  },
  finance: {
    key: 'finance',
    label: 'การเงิน',
    color: '#7c3aed',
    renderIcon: (size = 14) => <Wallet size={size} />,
  },
  family: {
    key: 'family',
    label: 'ครอบครัว',
    color: '#db2777',
    renderIcon: (size = 14) => <Users size={size} />,
  },
  other: {
    key: 'other',
    label: 'อื่นๆ',
    color: '#64748b',
    renderIcon: (size = 14) => <MoreHorizontal size={size} />,
  },
};

export const LIFE_CATEGORY_LIST: LifeCategoryMeta[] = [
  LIFE_CATEGORY_META.work,
  LIFE_CATEGORY_META.personal,
  LIFE_CATEGORY_META.health,
  LIFE_CATEGORY_META.errand,
  LIFE_CATEGORY_META.finance,
  LIFE_CATEGORY_META.family,
  LIFE_CATEGORY_META.other,
];

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { key: TaskPriority; label: string; color: string; bg: string }
> = {
  high: {
    key: 'high',
    label: 'สำคัญมาก',
    color: 'var(--color-expense)',
    bg: 'var(--color-expense-bg)',
  },
  medium: {
    key: 'medium',
    label: 'ปกติ',
    color: 'var(--color-primary)',
    bg: 'var(--color-primary-bg)',
  },
  low: {
    key: 'low',
    label: 'ทั่วไป',
    color: 'var(--text-muted)',
    bg: 'var(--bg-surface-2)',
  },
};

export interface PlannerTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task?: PlannerTask | null;
  defaultDate?: string;
}

interface PlannerTaskFormBodyProps {
  task?: PlannerTask | null;
  defaultDate: string;
  expenseCategories: Category[];
  onClose: () => void;
  onCreate: ReturnType<typeof useFinance>['addPlannerTask'];
  onUpdate: ReturnType<typeof useFinance>['updatePlannerTask'];
}

const PlannerTaskFormBody: React.FC<PlannerTaskFormBodyProps> = ({
  task,
  defaultDate,
  expenseCategories,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const isEditing = Boolean(task);

  const [title, setTitle] = useState(task?.title ?? '');
  const [date, setDate] = useState(task?.date ?? defaultDate);
  const [time, setTime] = useState(task?.time ?? '');
  const [lifeCategory, setLifeCategory] = useState<LifeCategory>(task?.lifeCategory ?? 'personal');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [estimatedCost, setEstimatedCost] = useState(
    task?.estimatedCost !== undefined ? String(task.estimatedCost) : ''
  );
  const [linkedCategoryId, setLinkedCategoryId] = useState(task?.linkedCategoryId ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('กรุณาระบุชื่อกิจกรรมหรือแผนงาน');
      return;
    }

    if (!date) {
      setErrorMsg('กรุณาระบุวันที่');
      return;
    }

    let parsedCost: number | undefined;
    if (estimatedCost.trim() !== '') {
      const val = Number.parseFloat(estimatedCost);
      if (!Number.isFinite(val) || val < 0) {
        setErrorMsg('ค่าใช้จ่ายประมาณการต้องเป็นตัวเลขที่ไม่ติดลบ');
        return;
      }
      if (val > 0) {
        parsedCost = val;
      }
    }

    setIsSubmitting(true);
    try {
      if (isEditing && task) {
        // Explicitly send all fields (including defaulted fields) for Zod v4 partial safety
        const ok = await onUpdate(task.id, {
          title: trimmedTitle,
          date,
          time: time ? time : null,
          lifeCategory,
          priority,
          isCompleted: task.isCompleted,
          estimatedCost: parsedCost !== undefined ? parsedCost : null,
          linkedCategoryId: linkedCategoryId ? linkedCategoryId : null,
          linkedTransactionId: task.linkedTransactionId ?? null,
          notes: notes.trim() ? notes.trim() : null,
        });
        if (ok) onClose();
      } else {
        const ok = await onCreate({
          title: trimmedTitle,
          date,
          time: time || undefined,
          lifeCategory,
          priority,
          isCompleted: false,
          estimatedCost: parsedCost,
          linkedCategoryId: linkedCategoryId || undefined,
          notes: notes.trim() || undefined,
        });
        if (ok) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}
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

      {/* Title */}
      <div>
        <label
          htmlFor="planner-task-title"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          ชื่อกิจกรรม / แผนงาน <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="planner-task-title"
          type="text"
          required
          maxLength={120}
          autoFocus
          placeholder="เช่น ประชุมทีม, ซื้อของเข้าบ้าน, ออกกำลังกาย, จ่ายค่าเน็ต"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input-field"
        />
      </div>

      {/* Date & Optional Time */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <div>
          <label
            htmlFor="planner-task-date"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            วันที่ <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <DateInput
            id="planner-task-date"
            required
            ariaLabel="วันที่แผนงาน"
            value={date}
            onChange={setDate}
          />
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.35rem',
            }}
          >
            <label htmlFor="planner-task-time" className="form-label">
              เวลา (ไม่บังคับ)
            </label>
            {time && (
              <button
                type="button"
                onClick={() => setTime('')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.15rem',
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={12} /> ล้าง
              </button>
            )}
          </div>
          <input
            id="planner-task-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="input-field"
          />
        </div>
      </div>

      {/* Life Category Pills */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          หมวดกิจกรรมชีวิต
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {LIFE_CATEGORY_LIST.map((cat) => {
            const isSelected = lifeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setLifeCategory(cat.key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.4rem 0.72rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.8rem',
                  fontWeight: isSelected ? 600 : 500,
                  border: isSelected ? `1.5px solid ${cat.color}` : '1px solid var(--border-color)',
                  backgroundColor: isSelected
                    ? `color-mix(in srgb, ${cat.color} 14%, transparent)`
                    : 'var(--bg-surface-2)',
                  color: isSelected ? cat.color : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {cat.renderIcon(13)}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Priority Pills */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          ระดับความสำคัญ
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
          {(['high', 'medium', 'low'] as const).map((pKey) => {
            const meta = TASK_PRIORITY_META[pKey];
            const isSelected = priority === pKey;
            return (
              <button
                key={pKey}
                type="button"
                onClick={() => setPriority(pKey)}
                style={{
                  padding: '0.5rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.8125rem',
                  fontWeight: isSelected ? 600 : 500,
                  border: isSelected ? `1.5px solid ${meta.color}` : '1px solid var(--border-color)',
                  backgroundColor: isSelected ? meta.bg : 'var(--bg-surface-2)',
                  color: isSelected ? meta.color : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Financial Link: Estimated Cost & Expense Category */}
      <div
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="planner-task-cost"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            คาดว่ามีค่าใช้จ่าย (บาท)
          </label>
          <input
            id="planner-task-cost"
            type="number"
            min="0"
            step="any"
            placeholder="0 (ไม่มีค่าใช้จ่าย)"
            value={estimatedCost}
            onChange={(e) => setEstimatedCost(e.target.value)}
            className="input-field stat-number"
          />
        </div>

        <div>
          <label
            htmlFor="planner-task-exp-cat"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.35rem' }}
          >
            หมวดหมู่รายจ่าย (สำหรับลงบัญชี)
          </label>
          <select
            id="planner-task-exp-cat"
            value={linkedCategoryId}
            onChange={(e) => setLinkedCategoryId(e.target.value)}
            className="input-field"
          >
            <option value="">-- อัตโนมัติ (รายจ่ายทั่วไป) --</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryEmoji(c.icon)} {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notes */}
      <div>
        <label
          htmlFor="planner-task-notes"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          รายละเอียดเพิ่มเติม (ไม่บังคับ)
        </label>
        <textarea
          id="planner-task-notes"
          rows={2}
          maxLength={255}
          placeholder="เช่น สถานที่ นัดหมาย หรือรายการสิ่งของที่ต้องซื้อ"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="input-field"
          style={{ resize: 'vertical' }}
        />
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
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
          {isEditing ? 'บันทึกการแก้ไข' : 'เพิ่มแผนงาน'}
        </Button>
      </div>
    </form>
  );
};

export const PlannerTaskModal: React.FC<PlannerTaskModalProps> = ({
  isOpen,
  onClose,
  task,
  defaultDate,
}) => {
  const { categories, addPlannerTask, updatePlannerTask } = useFinance();
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const resolvedDefaultDate = defaultDate || getTodayDateString();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="540px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <span
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CalendarCheck2 size={17} />
          </span>
          <span>{task ? 'แก้ไขแผนชีวิตประจำวัน' : 'เพิ่มแผนชีวิตประจำวัน'}</span>
        </div>
      }
    >
      {isOpen && (
        <PlannerTaskFormBody
          key={task ? `${task.id}-${task.updatedAt}` : `new-task-${resolvedDefaultDate}`}
          task={task}
          defaultDate={resolvedDefaultDate}
          expenseCategories={expenseCategories}
          onClose={onClose}
          onCreate={addPlannerTask}
          onUpdate={updatePlannerTask}
        />
      )}
    </Modal>
  );
};

export default PlannerTaskModal;
