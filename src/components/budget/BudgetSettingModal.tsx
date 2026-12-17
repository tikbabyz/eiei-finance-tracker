'use client';

import React, { useMemo, useState } from 'react';
import { Target, Plus, Trash2, Save, AlertTriangle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon, getCategoryEmoji } from '../ui/CategoryIcon';
import { CategoryBudgetLimit, MonthlyBudget } from '../../types/budget';
import { Category } from '../../types/category';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  isValidMonthString,
  round2,
} from '../../utils/dateUtils';

export interface BudgetSettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetMonth?: string;
}

interface LimitDraft {
  categoryId: string;
  limit: string;
}

interface BudgetSettingFormProps {
  initialMonth: string;
  budgets: MonthlyBudget[];
  categories: Category[];
  onSave: ReturnType<typeof useFinance>['setMonthlyBudget'];
  onSelectMonth: (month: string) => void;
  onClose: () => void;
}

function buildInitialDrafts(budgets: MonthlyBudget[], month: string): {
  totalBudget: string;
  categoryLimits: LimitDraft[];
} {
  const existing = budgets.find((b) => b.month === month);
  if (!existing) {
    return { totalBudget: '', categoryLimits: [] };
  }
  return {
    totalBudget: existing.totalBudget > 0 ? String(existing.totalBudget) : '',
    categoryLimits: existing.categoryLimits.map((cl) => ({
      categoryId: cl.categoryId,
      limit: String(cl.limit),
    })),
  };
}

const BudgetSettingForm: React.FC<BudgetSettingFormProps> = ({
  initialMonth,
  budgets,
  categories,
  onSave,
  onSelectMonth,
  onClose,
}) => {
  const initialDrafts = buildInitialDrafts(budgets, initialMonth);

  const [month, setMonth] = useState<string>(initialMonth);
  const [totalBudget, setTotalBudget] = useState<string>(initialDrafts.totalBudget);
  const [categoryLimits, setCategoryLimits] = useState<LimitDraft[]>(
    initialDrafts.categoryLimits
  );
  const [selectedCatToAdd, setSelectedCatToAdd] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const availableCategories = useMemo(
    () =>
      expenseCategories.filter((c) => !categoryLimits.some((cl) => cl.categoryId === c.id)),
    [expenseCategories, categoryLimits]
  );

  const parsedTotal = Number.parseFloat(totalBudget);
  const safeTotalBudget = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? round2(parsedTotal) : 0;

  const categoryLimitsSum = useMemo(() => {
    let sum = 0;
    for (const cl of categoryLimits) {
      const val = Number.parseFloat(cl.limit);
      if (Number.isFinite(val) && val > 0) {
        sum += val;
      }
    }
    return round2(sum);
  }, [categoryLimits]);

  const exceedsTotalBudget = safeTotalBudget > 0 && categoryLimitsSum > safeTotalBudget;
  const excessAmount = round2(Math.max(0, categoryLimitsSum - safeTotalBudget));

  const handleMonthChange = (newMonth: string) => {
    setMonth(newMonth);
    const nextDraft = buildInitialDrafts(budgets, newMonth);
    setTotalBudget(nextDraft.totalBudget);
    setCategoryLimits(nextDraft.categoryLimits);
    setErrorMsg(null);
  };

  const handleAddCategoryLimit = () => {
    if (!selectedCatToAdd) return;
    setCategoryLimits((prev) => [...prev, { categoryId: selectedCatToAdd, limit: '' }]);
    setSelectedCatToAdd('');
  };

  const handleRemoveCategoryLimit = (categoryId: string) => {
    setCategoryLimits((prev) => prev.filter((cl) => cl.categoryId !== categoryId));
  };

  const handleLimitAmountChange = (categoryId: string, val: string) => {
    setCategoryLimits((prev) =>
      prev.map((cl) => (cl.categoryId === categoryId ? { ...cl, limit: val } : cl))
    );
  };

  const handleMatchTotalToCategories = () => {
    if (categoryLimitsSum > 0) {
      setTotalBudget(String(categoryLimitsSum));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidMonthString(month)) {
      setErrorMsg('กรุณาเลือกเดือนที่ถูกต้อง');
      return;
    }

    const totalNum = totalBudget.trim() === '' ? 0 : Number.parseFloat(totalBudget);
    if (!Number.isFinite(totalNum) || totalNum < 0) {
      setErrorMsg('กรุณาระบุงบประมาณรวมประจำเดือนเป็นตัวเลขที่มากกว่าหรือเท่ากับ 0');
      return;
    }

    // Only include category limits > 0 (omitting 0 or empty instead of failing Zod .positive())
    const formattedLimits: CategoryBudgetLimit[] = [];
    for (const cl of categoryLimits) {
      if (cl.limit.trim() === '') continue;
      const parsedLimit = Number.parseFloat(cl.limit);
      if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
        const catObj = categories.find((c) => c.id === cl.categoryId);
        setErrorMsg(`กรุณาระบุเพดานงบของหมวด "${catObj?.name || 'หมวดหมู่'}" เป็นตัวเลขที่ไม่ติดลบ`);
        return;
      }
      if (parsedLimit > 0) {
        formattedLimits.push({
          categoryId: cl.categoryId,
          limit: round2(parsedLimit),
        });
      }
    }

    setIsSubmitting(true);
    try {
      const success = await onSave({
        month,
        totalBudget: round2(totalNum),
        categoryLimits: formattedLimits,
      });

      if (success) {
        onSelectMonth(month);
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}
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

      {/* Month Selector */}
      <div>
        <label
          htmlFor="budget-month"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          ประจำเดือน <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="budget-month"
          type="month"
          value={month}
          onChange={(e) => handleMonthChange(e.target.value)}
          required
          className="input-field"
        />
        {isValidMonthString(month) && (
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            เดือนที่เลือก: {formatThaiMonthAD(month)}
          </p>
        )}
      </div>

      {/* Total Monthly Budget */}
      <div>
        <label
          htmlFor="budget-total"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          งบประมาณรายจ่ายรวมทั้งหมด (บาท) <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <div style={{ position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: '0.875rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              fontWeight: 600,
              pointerEvents: 'none',
            }}
          >
            ฿
          </span>
          <input
            id="budget-total"
            type="number"
            min="0"
            step="any"
            placeholder="0.00"
            value={totalBudget}
            onChange={(e) => setTotalBudget(e.target.value)}
            required
            className="input-field stat-number"
            style={{ paddingLeft: '2.1rem', fontWeight: 700, fontSize: '1.05rem' }}
          />
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          เพดานรายจ่ายรวมที่ต้องการควบคุมในเดือนนี้ (กำหนดเป็น 0 หากยังไม่จำกัดงบรวม)
        </p>
      </div>

      {/* Warning when sum(categoryLimits) > totalBudget */}
      {exceedsTotalBudget && (
        <div
          role="status"
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-warning-bg)',
            border: '1px solid var(--color-warning-border)',
            color: 'var(--color-warning)',
            fontSize: '0.8125rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span>
              ผลรวมเพดานรายหมวดหมู่ (
              <strong className="stat-number">฿{categoryLimitsSum.toLocaleString('th-TH')}</strong>)
              สูงกว่างบประมาณรวมที่ตั้งไว้ (
              <strong className="stat-number">฿{safeTotalBudget.toLocaleString('th-TH')}</strong>)
              อยู่ <strong className="stat-number">฿{excessAmount.toLocaleString('th-TH')}</strong>
            </span>
          </div>
          <div>
            <button
              type="button"
              onClick={handleMatchTotalToCategories}
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '0.3rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--color-warning-border)',
                color: 'var(--color-warning)',
                cursor: 'pointer',
              }}
            >
              ปรับงบประมาณรวมเป็น ฿{categoryLimitsSum.toLocaleString('th-TH')} ให้สอดคล้องกัน
            </button>
          </div>
        </div>
      )}

      {/* Category Budget Limits Section */}
      <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.4rem',
            marginBottom: '0.75rem',
          }}
        >
          <div>
            <h4 style={{ fontSize: '0.9375rem', fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
              กำหนดเพดานงบรายหมวดหมู่ (ไม่บังคับ)
            </h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
              ปล่อยว่างหรือใส่ 0 หากไม่ต้องการกำหนดเพดานเฉพาะหมวดนั้น
            </p>
          </div>
          {categoryLimitsSum > 0 && (
            <span
              className="stat-number"
              style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              รวมรายหมวด: ฿{categoryLimitsSum.toLocaleString('th-TH')}
            </span>
          )}
        </div>

        {/* List of Defined Limits */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.875rem' }}>
          {categoryLimits.length === 0 ? (
            <p
              style={{
                fontSize: '0.8125rem',
                color: 'var(--text-muted)',
                padding: '0.5rem 0',
              }}
            >
              ยังไม่มีการจำกัดงบรายหมวดหมู่ (ระบบจะติดตามจากงบรวมทั้งหมด)
            </p>
          ) : (
            categoryLimits.map((cl) => {
              const cat = categories.find((c) => c.id === cl.categoryId);
              return (
                <div
                  key={cl.categoryId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <CategoryIcon
                      icon={cat?.icon || 'Tag'}
                      name={cat?.name || ''}
                      color={cat?.color || 'var(--text-muted)'}
                      size={20}
                    />
                    <span
                      style={{
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {cat?.name || 'หมวดหมู่'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>฿</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="ไม่จำกัด"
                      value={cl.limit}
                      onChange={(e) => handleLimitAmountChange(cl.categoryId, e.target.value)}
                      className="input-field stat-number"
                      style={{
                        width: '115px',
                        padding: '0.4rem 0.55rem',
                        fontSize: '0.875rem',
                        textAlign: 'right',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveCategoryLimit(cl.categoryId)}
                      aria-label={`ลบเพดานหมวด ${cat?.name || ''}`}
                      title="ลบเพดานหมวดหมู่นี้"
                      className="icon-btn-ghost"
                      style={{ color: 'var(--color-expense)' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add Category Limit Row */}
        {availableCategories.length > 0 && (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <select
              value={selectedCatToAdd}
              onChange={(e) => setSelectedCatToAdd(e.target.value)}
              className="input-field"
              style={{ flex: 1, fontSize: '0.875rem' }}
            >
              <option value="">-- เลือกหมวดหมู่รายจ่ายที่ต้องการคุมงบ --</option>
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryEmoji(c.icon)} {c.name}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus size={16} />}
              disabled={!selectedCatToAdd}
              onClick={handleAddCategoryLimit}
            >
              เพิ่ม
            </Button>
          </div>
        )}
      </div>

      {/* Action Buttons */}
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
          บันทึกงบประมาณ
        </Button>
      </div>
    </form>
  );
};

export const BudgetSettingModal: React.FC<BudgetSettingModalProps> = ({
  isOpen,
  onClose,
  targetMonth,
}) => {
  const { budgets, categories, setMonthlyBudget, selectedBudgetMonth, setSelectedBudgetMonth } =
    useFinance();

  const initialMonth =
    (targetMonth && isValidMonthString(targetMonth) ? targetMonth : null) ||
    (selectedBudgetMonth && isValidMonthString(selectedBudgetMonth) ? selectedBudgetMonth : null) ||
    getCurrentMonthString();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="540px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Target size={18} />
          </div>
          <span>ตั้งค่างบประมาณรายเดือน</span>
        </div>
      }
    >
      {isOpen && (
        <BudgetSettingForm
          key={`${initialMonth}-${budgets.find((b) => b.month === initialMonth)?.updatedAt ?? 'none'}`}
          initialMonth={initialMonth}
          budgets={budgets}
          categories={categories}
          onSave={setMonthlyBudget}
          onSelectMonth={setSelectedBudgetMonth}
          onClose={onClose}
        />
      )}
    </Modal>
  );
};

export default BudgetSettingModal;
