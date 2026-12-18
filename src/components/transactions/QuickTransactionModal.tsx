'use client';

import React, { useId, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarCheck2,
  PlusCircle,
  RotateCcw,
} from 'lucide-react';
import { QuickAddPreset, useFinance } from '../../context/FinanceContext';
import { TransactionType } from '../../types/transaction';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { CategoryIcon } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { getTodayDateString, round2 } from '../../utils/dateUtils';

const QUICK_AMOUNT_CHIPS = [50, 100, 300, 500, 1000] as const;

interface QuickTransactionFormBodyProps {
  preset: QuickAddPreset | null;
  onClose: () => void;
}

const QuickTransactionFormBody: React.FC<QuickTransactionFormBodyProps> = ({ preset, onClose }) => {
  const {
    categories,
    plannerTasks,
    addTransaction,
    logPlannerTaskExpense,
    updatePlannerTask,
  } = useFinance();

  const amountId = useId();
  const dateId = useId();
  const descId = useId();

  const initialType: TransactionType = preset?.type ?? 'expense';
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<string>(
    preset?.amount !== undefined && preset.amount > 0 ? String(preset.amount) : ''
  );
  const [date, setDate] = useState<string>(() => preset?.date || getTodayDateString());
  const [categoryId, setCategoryId] = useState<string>(preset?.categoryId ?? '');
  const [description, setDescription] = useState<string>(preset?.description ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const linkedTask = useMemo(
    () =>
      preset?.linkedTaskId
        ? plannerTasks.find((t) => t.id === preset.linkedTaskId) ?? null
        : null,
    [preset, plannerTasks]
  );

  const handleTypeChange = (nextType: TransactionType) => {
    if (type === nextType) return;
    SoundSynthesizer.playClickSound();
    setType(nextType);
    const nextMatching = categories.filter((c) => c.type === nextType);
    setCategoryId(nextMatching[0]?.id ?? '');
    setErrorMsg(null);
  };

  const handleQuickAddAmount = (delta: number) => {
    SoundSynthesizer.playClickSound();
    const current = Number.parseFloat(amount);
    const base = Number.isFinite(current) && current > 0 ? current : 0;
    const next = round2(base + delta);
    setAmount(String(next));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = Number.parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท');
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
      let ok = false;

      if (
        linkedTask &&
        !linkedTask.linkedTransactionId &&
        type === 'expense' &&
        linkedTask.estimatedCost !== undefined &&
        Math.abs(round2(linkedTask.estimatedCost) - round2(parsedAmount)) < 0.01 &&
        date === linkedTask.date &&
        (!description.trim() || description.trim() === linkedTask.title)
      ) {
        ok = await logPlannerTaskExpense(linkedTask.id, effectiveCategoryId);
      } else {
        ok = await addTransaction({
          type,
          amount: round2(parsedAmount),
          date,
          categoryId: effectiveCategoryId,
          description: description.trim(),
        });

        if (ok && linkedTask && !linkedTask.isCompleted) {
          await updatePlannerTask(linkedTask.id, {
            isCompleted: true,
            estimatedCost: round2(parsedAmount),
            linkedCategoryId: effectiveCategoryId,
          });
        }
      }

      if (ok) {
        SoundSynthesizer.playCoinSound();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Linked Planner Task Info */}
      {linkedTask && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.6rem 0.85rem',
            borderRadius: '10px',
            backgroundColor: 'var(--color-primary-bg)',
            border: '1px solid var(--color-primary-border)',
            fontSize: '0.8rem',
            color: 'var(--text-primary)',
          }}
        >
          <CalendarCheck2 size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>
            เชื่อมโยงกับแผนงาน: <strong>{linkedTask.title}</strong> (จะทำเครื่องหมายเสร็จสิ้นอัตโนมัติ)
          </span>
        </div>
      )}

      {/* Expense / Income Segmented Toggle */}
      <div
        role="group"
        aria-label="เลือกประเภทรายการ"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.45rem',
          padding: '0.3rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <button
          type="button"
          aria-pressed={type === 'expense'}
          onClick={() => handleTypeChange('expense')}
          data-testid="quick-add-type-expense"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            padding: '0.6rem 0.75rem',
            borderRadius: '9px',
            fontSize: '0.9rem',
            fontWeight: 600,
            backgroundColor: type === 'expense' ? 'var(--color-expense)' : 'transparent',
            color: type === 'expense' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            boxShadow: type === 'expense' ? 'var(--shadow-xs)' : 'none',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          <ArrowDownCircle size={17} aria-hidden="true" />
          <span>รายจ่าย</span>
        </button>

        <button
          type="button"
          aria-pressed={type === 'income'}
          onClick={() => handleTypeChange('income')}
          data-testid="quick-add-type-income"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            padding: '0.6rem 0.75rem',
            borderRadius: '9px',
            fontSize: '0.9rem',
            fontWeight: 600,
            backgroundColor: type === 'income' ? 'var(--color-income)' : 'transparent',
            color: type === 'income' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            boxShadow: type === 'income' ? 'var(--shadow-xs)' : 'none',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          <ArrowUpCircle size={17} aria-hidden="true" />
          <span>รายรับ</span>
        </button>
      </div>

      {/* Large Tabular Amount Input + Quick-Add Chips */}
      <div className="form-group" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label htmlFor={amountId} className="form-label">
            จำนวนเงิน (บาท) *
          </label>
          {amount && (
            <button
              type="button"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setAmount('');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
              }}
            >
              <RotateCcw size={12} aria-hidden="true" />
              ล้างยอด
            </button>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '1rem',
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: '1.5rem',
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
            max="999999999.99"
            placeholder="0.00"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            autoFocus
            required
            data-testid="quick-add-amount-input"
            className="input-field stat-number"
            style={{
              paddingLeft: '2.65rem',
              paddingTop: '0.7rem',
              paddingBottom: '0.7rem',
              fontSize: '1.65rem',
              fontWeight: 700,
              color: type === 'income' ? 'var(--color-income)' : 'var(--color-expense)',
            }}
          />
        </div>

        {/* Quick-Add Amount Chips */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.4rem',
            marginTop: '0.45rem',
          }}
        >
          {QUICK_AMOUNT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleQuickAddAmount(chip)}
              className="stat-number"
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.78rem',
                fontWeight: 600,
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              +{chip.toLocaleString('th-TH')}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Category Icon Chips Grid */}
      <div className="form-group" style={{ marginBottom: 0 }}>
        <span className="form-label">หมวดหมู่ *</span>
        <div
          role="group"
          aria-label="เลือกหมวดหมู่"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))',
            gap: '0.45rem',
            maxHeight: '185px',
            overflowY: 'auto',
            padding: '0.15rem',
          }}
        >
          {matchingCategories.map((cat) => {
            const isSelected = effectiveCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setCategoryId(cat.id);
                  if (errorMsg) setErrorMsg(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.5rem 0.6rem',
                  borderRadius: '10px',
                  textAlign: 'left',
                  backgroundColor: isSelected
                    ? `color-mix(in srgb, ${cat.color} 15%, transparent)`
                    : 'var(--bg-surface-2)',
                  border: isSelected
                    ? `1.5px solid ${cat.color}`
                    : '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                  transition: 'border-color 0.14s ease, background-color 0.14s ease',
                  minHeight: '42px',
                }}
              >
                <span
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '7px',
                    backgroundColor: `color-mix(in srgb, ${cat.color} 18%, transparent)`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <CategoryIcon icon={cat.icon} size={15} color={cat.color} />
                </span>
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: isSelected ? 600 : 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date + Optional Description */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.85rem',
        }}
      >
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
          <label htmlFor={descId} className="form-label">
            หมายเหตุ (ไม่บังคับ)
          </label>
          <input
            id={descId}
            type="text"
            placeholder="เช่น กาแฟเช้า, ค่ารถไฟฟ้า, เงินเดือน..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field"
            maxLength={255}
          />
        </div>
      </div>

      {errorMsg && (
        <p role="alert" className="form-error" style={{ margin: 0 }}>
          {errorMsg}
        </p>
      )}

      {/* Form Actions */}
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
          variant={type === 'income' ? 'income' : 'expense'}
          size="md"
          isLoading={isSubmitting}
          icon={<PlusCircle size={17} aria-hidden="true" />}
          data-testid="quick-add-submit-btn"
        >
          บันทึก{type === 'income' ? 'รายรับ' : 'รายจ่าย'}
        </Button>
      </div>
    </form>
  );
};

export const QuickTransactionModal: React.FC = () => {
  const { isQuickAddOpen, quickAddPreset, closeQuickAdd } = useFinance();

  const formKey = `${quickAddPreset?.linkedTaskId ?? 'free'}-${quickAddPreset?.type ?? 'expense'}-${quickAddPreset?.amount ?? ''}-${quickAddPreset?.categoryId ?? ''}-${quickAddPreset?.date ?? ''}-${quickAddPreset?.description ?? ''}`;

  return (
    <Modal
      isOpen={isQuickAddOpen}
      onClose={closeQuickAdd}
      maxWidth="540px"
      data-testid="quick-transaction-modal"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <PlusCircle size={18} color="var(--color-primary)" aria-hidden="true" />
          <span>บันทึกรายการด่วน</span>
        </div>
      }
    >
      {isQuickAddOpen && (
        <QuickTransactionFormBody
          key={formKey}
          preset={quickAddPreset}
          onClose={closeQuickAdd}
        />
      )}
    </Modal>
  );
};

export default QuickTransactionModal;
