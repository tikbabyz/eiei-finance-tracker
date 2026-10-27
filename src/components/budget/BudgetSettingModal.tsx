'use client';

import React, { useState, useEffect } from 'react';
import { Target, Plus, Trash2, Save, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon, getCategoryEmoji } from '../ui/CategoryIcon';
import { CategoryBudgetLimit } from '../../types/budget';

export interface BudgetSettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetMonth?: string;
}

export const BudgetSettingModal: React.FC<BudgetSettingModalProps> = ({
  isOpen,
  onClose,
  targetMonth,
}) => {
  const { budgets, categories, setMonthlyBudget, selectedBudgetMonth, setSelectedBudgetMonth } = useFinance();

  const [month, setMonth] = useState<string>(targetMonth || selectedBudgetMonth || '');
  const [totalBudget, setTotalBudget] = useState<string>('');
  const [categoryLimits, setCategoryLimits] = useState<{ categoryId: string; limit: string }[]>([]);
  const [selectedCatToAdd, setSelectedCatToAdd] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Expense categories only for budget limits
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  // Categories that are not yet added to category limits
  const availableCategories = expenseCategories.filter(
    (c) => !categoryLimits.some((cl) => cl.categoryId === c.id)
  );

  // Load existing budget data when modal opens or month changes
  useEffect(() => {
    if (!isOpen) return;

    const initialMonth = targetMonth || selectedBudgetMonth || new Date().toISOString().slice(0, 7);
    setMonth(initialMonth);
    loadBudgetForMonth(initialMonth);
  }, [isOpen, targetMonth, selectedBudgetMonth, budgets]);

  const loadBudgetForMonth = (m: string) => {
    const existing = budgets.find((b) => b.month === m);
    if (existing) {
      setTotalBudget(existing.totalBudget > 0 ? String(existing.totalBudget) : '');
      setCategoryLimits(
        existing.categoryLimits.map((cl) => ({
          categoryId: cl.categoryId,
          limit: String(cl.limit),
        }))
      );
    } else {
      setTotalBudget('');
      setCategoryLimits([]);
    }
    setErrorMsg(null);
  };

  const handleMonthChange = (newMonth: string) => {
    setMonth(newMonth);
    loadBudgetForMonth(newMonth);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedTotal = parseFloat(totalBudget);
    if (isNaN(parsedTotal) || parsedTotal < 0) {
      setErrorMsg('กรุณาระบุงบประมาณรวมประจำเดือนเป็นตัวเลขมากกว่าหรือเท่ากับ 0');
      return;
    }

    const formattedLimits: CategoryBudgetLimit[] = [];
    for (const cl of categoryLimits) {
      const parsedLimit = parseFloat(cl.limit);
      if (isNaN(parsedLimit) || parsedLimit < 0) {
        const catObj = categories.find((c) => c.id === cl.categoryId);
        setErrorMsg(`กรุณาระบุงบประมาณของหมวดหมู่ "${catObj?.name || 'หมวดหมู่'}" ให้ถูกต้อง`);
        return;
      }
      formattedLimits.push({
        categoryId: cl.categoryId,
        limit: parsedLimit,
      });
    }

    setIsSubmitting(true);
    try {
      const success = await setMonthlyBudget({
        month,
        totalBudget: parsedTotal,
        categoryLimits: formattedLimits,
      });

      if (success) {
        setSelectedBudgetMonth(month);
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Target size={18} />
          </div>
          <span style={{ fontSize: '1.125rem', fontWeight: 600 }}>ตั้งค่างบประมาณรายเดือน</span>
        </div>
      }
      maxWidth="540px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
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

        {/* Month Selector */}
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
            ประจำเดือน <span style={{ color: 'var(--color-danger)' }}>*</span>
          </label>
          <input
            type="month"
            value={month}
            onChange={(e) => handleMonthChange(e.target.value)}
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
            }}
          />
        </div>

        {/* Total Monthly Budget */}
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
            งบประมาณรายจ่ายรวมทั้งหมด (บาท) <span style={{ color: 'var(--color-danger)' }}>*</span>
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
              }}
            >
              ฿
            </span>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="0.00"
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              required
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem 0.625rem 2.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '1rem',
                fontWeight: 600,
              }}
            />
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            เพดานเงินรวมที่จะใช้จ่ายไม่เกินในเดือนนี้
          </p>
        </div>

        {/* Category Budget Limits Section */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.75rem',
            }}
          >
            <div>
              <h4 style={{ fontSize: '0.9375rem', fontWeight: 600, margin: 0, color: 'var(--text-main)' }}>
                กำหนดเพดานงบรายหมวดหมู่ (ไม่บังคับ)
              </h4>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                ควบคุมรายจ่ายเฉพาะแต่ละหมวดหมู่ เช่น ค่าอาหาร, ค่าเดินทาง
              </p>
            </div>
          </div>

          {/* List of Defined Limits */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', marginBottom: '0.875rem' }}>
            {categoryLimits.length === 0 ? (
              <p
                style={{
                  fontSize: '0.8125rem',
                  color: 'var(--text-muted)',
                  fontStyle: 'italic',
                  padding: '0.5rem 0',
                }}
              >
                ยังไม่มีการจำกัดงบรายหมวดหมู่ (ระบบจะคำนวณจากงบรวมทั้งหมด)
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
                      backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                      border: '1px solid var(--border-card)',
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
                        icon={cat?.icon || '📁'}
                        name={cat?.name || ''}
                        color={cat?.color || '#94a3b8'}
                        size={28}
                      />
                      <span
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: 500,
                          color: 'var(--text-main)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {cat?.name || 'หมวดหมู่'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>฿</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="งบจำกัด"
                        value={cl.limit}
                        onChange={(e) => handleLimitAmountChange(cl.categoryId, e.target.value)}
                        required
                        className="input-field"
                        style={{
                          width: '110px',
                          padding: '0.375rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-card)',
                          fontSize: '0.875rem',
                          textAlign: 'right',
                          backgroundColor: 'var(--bg-card, #ffffff)',
                          color: 'var(--text-main)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveCategoryLimit(cl.categoryId)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '0.25rem',
                          borderRadius: 'var(--radius-sm)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="ลบเพดานหมวดหมู่นี้"
                      >
                        <Trash2 size={16} color="var(--color-danger)" />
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
                style={{
                  flex: 1,
                  padding: '0.5rem 0.75rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-card)',
                  backgroundColor: 'var(--bg-input, transparent)',
                  color: 'var(--text-main)',
                  fontSize: '0.875rem',
                }}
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
            gap: '0.75rem',
            marginTop: '0.5rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '1rem',
          }}
        >
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            ยกเลิก
          </Button>
          <Button type="submit" variant="primary" icon={<Save size={16} />} disabled={isSubmitting}>
            {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกงบประมาณ'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
