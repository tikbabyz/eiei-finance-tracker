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
import { useTranslation } from '../../i18n/useTranslation';
import { LifeCategory, PlannerTask, PlannerTaskFlowType, TaskPriority } from '../../types/planner';
import { Category } from '../../types/category';
import { INTERNAL_TRANSFER_CATEGORY_IDS } from '../../constants/defaultCategories';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { getTodayDateString } from '../../utils/dateUtils';

export interface LifeCategoryMeta {
  key: LifeCategory;
  label: string;
  labelEn: string;
  color: string;
  renderIcon: (size?: number) => React.ReactNode;
}

export const LIFE_CATEGORY_META: Record<LifeCategory, LifeCategoryMeta> = {
  work: {
    key: 'work',
    label: 'งาน',
    labelEn: 'Work',
    color: '#4f46e5',
    renderIcon: (size = 14) => <Briefcase size={size} />,
  },
  personal: {
    key: 'personal',
    label: 'ส่วนตัว',
    labelEn: 'Personal',
    color: '#0284c7',
    renderIcon: (size = 14) => <User size={size} />,
  },
  health: {
    key: 'health',
    label: 'สุขภาพ',
    labelEn: 'Health',
    color: '#059669',
    renderIcon: (size = 14) => <HeartPulse size={size} />,
  },
  errand: {
    key: 'errand',
    label: 'ธุระ/ซื้อของ',
    labelEn: 'Errands',
    color: '#d97706',
    renderIcon: (size = 14) => <ShoppingBag size={size} />,
  },
  finance: {
    key: 'finance',
    label: 'การเงิน',
    labelEn: 'Finance',
    color: '#7c3aed',
    renderIcon: (size = 14) => <Wallet size={size} />,
  },
  family: {
    key: 'family',
    label: 'ครอบครัว',
    labelEn: 'Family',
    color: '#db2777',
    renderIcon: (size = 14) => <Users size={size} />,
  },
  other: {
    key: 'other',
    label: 'อื่นๆ',
    labelEn: 'Other',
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
  { key: TaskPriority; label: string; labelEn: string; color: string; bg: string }
> = {
  high: {
    key: 'high',
    label: 'สำคัญมาก',
    labelEn: 'High',
    color: 'var(--color-expense)',
    bg: 'var(--color-expense-bg)',
  },
  medium: {
    key: 'medium',
    label: 'ปกติ',
    labelEn: 'Medium',
    color: 'var(--color-primary)',
    bg: 'var(--color-primary-bg)',
  },
  low: {
    key: 'low',
    label: 'ทั่วไป',
    labelEn: 'Low',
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
  incomeCategories: Category[];
  onClose: () => void;
  onCreate: ReturnType<typeof useFinance>['addPlannerTask'];
  onUpdate: ReturnType<typeof useFinance>['updatePlannerTask'];
}

const PlannerTaskFormBody: React.FC<PlannerTaskFormBodyProps> = ({
  task,
  defaultDate,
  expenseCategories,
  incomeCategories,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const { isEn, t, bi, tCat } = useTranslation();
  const isEditing = Boolean(task);

  const [title, setTitle] = useState(task?.title ?? '');
  const [date, setDate] = useState(task?.date ?? defaultDate);
  const [time, setTime] = useState(task?.time ?? '');
  const [lifeCategory, setLifeCategory] = useState<LifeCategory>(task?.lifeCategory ?? 'personal');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [flowType, setFlowType] = useState<PlannerTaskFlowType>(task?.flowType ?? 'expense');
  const [estimatedCost, setEstimatedCost] = useState(
    task?.estimatedCost !== undefined ? String(task.estimatedCost) : ''
  );
  const [linkedCategoryId, setLinkedCategoryId] = useState(task?.linkedCategoryId ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeMoneyCategories = flowType === 'income' ? incomeCategories : expenseCategories;

  const handleSwitchFlowType = (next: PlannerTaskFlowType) => {
    if (flowType === next) return;
    setFlowType(next);
    setLinkedCategoryId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg(bi('กรุณาระบุชื่อกิจกรรมหรือแผนงาน', 'Please enter a task or activity title'));
      return;
    }

    if (!date) {
      setErrorMsg(bi('กรุณาระบุวันที่', 'Please select a date'));
      return;
    }

    let parsedCost: number | undefined;
    if (estimatedCost.trim() !== '') {
      const val = Number.parseFloat(estimatedCost);
      if (!Number.isFinite(val) || val < 0) {
        setErrorMsg(
          bi(
            'ค่าใช้จ่ายประมาณการต้องเป็นตัวเลขที่ไม่ติดลบ',
            'Estimated cost must be a non-negative number'
          )
        );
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
          flowType: parsedCost !== undefined ? flowType : null,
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
          flowType: parsedCost !== undefined ? flowType : undefined,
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
          {bi('ชื่อกิจกรรม / แผนงาน', 'Task / Activity Title')}{' '}
          <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="planner-task-title"
          type="text"
          required
          maxLength={120}
          autoFocus
          placeholder={bi(
            'เช่น ประชุมทีม, ซื้อของเข้าบ้าน, ออกกำลังกาย, จ่ายค่าเน็ต',
            'e.g., Team meeting, Groceries, Workout, Pay internet bill'
          )}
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
            {t('planner.taskDate')} <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <DateInput
            id="planner-task-date"
            required
            ariaLabel={bi('วันที่แผนงาน', 'Task date')}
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
              {bi('เวลา (ไม่บังคับ)', 'Time (optional)')}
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
                <X size={12} /> {t('calculator.clear')}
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
          {bi('หมวดกิจกรรมชีวิต', 'Life Category')}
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
                <span>{isEn ? cat.labelEn : cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Priority Pills */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          {bi('ระดับความสำคัญ', 'Priority Level')}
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
                {isEn ? meta.labelEn : meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Financial Link: Expense (-) or Income (+) & Linked Category */}
      <div
        style={{
          padding: '0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor:
            flowType === 'income' ? 'var(--color-income-bg)' : 'var(--bg-surface-2)',
          border:
            flowType === 'income'
              ? '1px solid var(--color-income-border)'
              : '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.45rem',
          }}
        >
          <span className="form-label" style={{ margin: 0 }}>
            {bi('เชื่อมโยงการเงิน (ไม่บังคับ)', 'Financial Link (optional)')}
          </span>
          <div
            role="group"
            aria-label={bi('ประเภทเงินของแผนงาน', 'Task cashflow type')}
            style={{
              display: 'inline-flex',
              padding: '0.16rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              gap: '0.2rem',
            }}
          >
            <button
              type="button"
              data-testid="planner-task-flow-expense"
              aria-pressed={flowType === 'expense'}
              onClick={() => handleSwitchFlowType('expense')}
              style={{
                padding: '0.22rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.74rem',
                fontWeight: 700,
                backgroundColor:
                  flowType === 'expense' ? 'var(--color-expense)' : 'transparent',
                color: flowType === 'expense' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              {bi('- รายจ่าย', '- Expense')}
            </button>
            <button
              type="button"
              data-testid="planner-task-flow-income"
              aria-pressed={flowType === 'income'}
              onClick={() => handleSwitchFlowType('income')}
              style={{
                padding: '0.22rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.74rem',
                fontWeight: 700,
                backgroundColor:
                  flowType === 'income' ? 'var(--color-income)' : 'transparent',
                color: flowType === 'income' ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              {bi('+ รายรับ', '+ Income')}
            </button>
          </div>
        </div>

        <div
          style={{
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
              {flowType === 'income'
                ? bi('คาดว่าจะมีรายรับ (บาท)', 'Expected Income (THB)')
                : bi('คาดว่ามีค่าใช้จ่าย (บาท)', 'Estimated Cost (THB)')}
            </label>
            <input
              id="planner-task-cost"
              type="number"
              min="0"
              step="any"
              placeholder={
                flowType === 'income'
                  ? bi('0 (ไม่มีรายรับ)', '0 (no income)')
                  : bi('0 (ไม่มีค่าใช้จ่าย)', '0 (no cost)')
              }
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
              {flowType === 'income'
                ? bi('หมวดหมู่รายรับ (สำหรับลงบัญชี)', 'Income Category (for logging)')
                : bi('หมวดหมู่รายจ่าย (สำหรับลงบัญชี)', 'Expense Category (for logging)')}
            </label>
            <select
              id="planner-task-exp-cat"
              value={linkedCategoryId}
              onChange={(e) => setLinkedCategoryId(e.target.value)}
              className="input-field"
            >
              <option value="">
                {flowType === 'income'
                  ? bi('-- อัตโนมัติ (รายได้อื่นๆ) --', '-- Auto (Other Income) --')
                  : bi('-- อัตโนมัติ (รายจ่ายทั่วไป) --', '-- Auto (Miscellaneous) --')}
              </option>
              {activeMoneyCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryEmoji(c.icon)} {tCat(c)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div>
        <label
          htmlFor="planner-task-notes"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          {bi('รายละเอียดเพิ่มเติม (ไม่บังคับ)', 'Additional Notes (optional)')}
        </label>
        <textarea
          id="planner-task-notes"
          rows={2}
          maxLength={255}
          placeholder={bi(
            'เช่น สถานที่ นัดหมาย หรือรายการสิ่งของที่ต้องซื้อ',
            'e.g., Location, meeting notes, or shopping list'
          )}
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
          {t('common.cancel')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Save size={16} />}
          isLoading={isSubmitting}
        >
          {isEditing ? bi('บันทึกการแก้ไข', 'Save Changes') : t('planner.addTask')}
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
  const { bi } = useTranslation();
  const expenseCategories = useMemo(
    () =>
      categories.filter((c) => c.type === 'expense' && !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)),
    [categories]
  );
  const incomeCategories = useMemo(
    () =>
      categories.filter((c) => c.type === 'income' && !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)),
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
          <span>
            {task
              ? bi('แก้ไขแผนชีวิตประจำวัน', 'Edit Daily Plan')
              : bi('เพิ่มแผนชีวิตประจำวัน', 'Add Daily Plan')}
          </span>
        </div>
      }
    >
      {isOpen && (
        <PlannerTaskFormBody
          key={task ? `${task.id}-${task.updatedAt}` : `new-task-${resolvedDefaultDate}`}
          task={task}
          defaultDate={resolvedDefaultDate}
          expenseCategories={expenseCategories}
          incomeCategories={incomeCategories}
          onClose={onClose}
          onCreate={addPlannerTask}
          onUpdate={updatePlannerTask}
        />
      )}
    </Modal>
  );
};

export default PlannerTaskModal;
