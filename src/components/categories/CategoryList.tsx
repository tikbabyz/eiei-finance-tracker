'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, Lock, Tag, AlertTriangle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Category, CategoryBucket } from '../../types/category';
import { TransactionType } from '../../types/transaction';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CategoryIcon } from '../ui/CategoryIcon';
import { CategoryFormModal } from './CategoryFormModal';
import { CategoryDeleteGuardDialog } from './CategoryDeleteGuardDialog';
import { inferExpenseCategoryBucket } from '../../constants/defaultCategories';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

const BUCKET_COLORS: Record<CategoryBucket, { color: string; bg: string }> = {
  needs: {
    color: 'var(--color-info)',
    bg: 'var(--color-info-bg)',
  },
  wants: {
    color: 'var(--color-primary)',
    bg: 'var(--color-primary-bg)',
  },
  debt: {
    color: 'var(--color-expense)',
    bg: 'var(--color-expense-bg)',
  },
  savings: {
    color: 'var(--color-income)',
    bg: 'var(--color-income-bg)',
  },
};

export const CategoryList: React.FC = () => {
  const { categories, transactions, recurringTransactions, deleteCategory } = useFinance();
  const { bi, tCat } = useTranslation();

  const bucketLabels: Record<CategoryBucket, string> = {
    needs: bi('สิ่งจำเป็น', 'Needs'),
    wants: bi('ไลฟ์สไตล์', 'Wants'),
    debt: bi('หนี้สิน/ผ่อน', 'Debt'),
    savings: bi('ออม/ลงทุน', 'Savings'),
  };

  const [activeTypeTab, setActiveTypeTab] = useState<'all' | TransactionType>('all');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Confirm modal for deleting unlinked custom categories
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Guard modal when category is linked to transactions or recurring rules
  const [guardModalData, setGuardModalData] = useState<{
    category: Category;
    linkedCount: number;
  } | null>(null);

  const linkedCounts = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach((tx) => {
      counts.set(tx.categoryId, (counts.get(tx.categoryId) || 0) + 1);
    });
    recurringTransactions.forEach((rec) => {
      counts.set(rec.categoryId, (counts.get(rec.categoryId) || 0) + 1);
    });
    return counts;
  }, [transactions, recurringTransactions]);

  const filteredList = useMemo(() => {
    if (activeTypeTab === 'all') return categories;
    return categories.filter((c) => c.type === activeTypeTab);
  }, [categories, activeTypeTab]);

  const handleRequestDelete = (category: Category) => {
    SoundSynthesizer.playClickSound();
    const count = linkedCounts.get(category.id) || 0;
    if (count > 0) {
      setGuardModalData({ category, linkedCount: count });
      return;
    }
    setConfirmDeleteCategory(category);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteCategory) return;
    setIsDeleting(true);
    try {
      const target = confirmDeleteCategory;
      const res = await deleteCategory(target.id);
      setConfirmDeleteCategory(null);
      if (!res.success && res.linkedCount && res.linkedCount > 0) {
        setGuardModalData({
          category: target,
          linkedCount: res.linkedCount,
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fintech-card" style={{ padding: '1.35rem' }}>
      {/* Header and Add Button */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem',
          marginBottom: '1.1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Tag size={19} color="var(--color-primary)" aria-hidden="true" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            {bi('จัดการหมวดหมู่', 'Manage Categories')}
          </h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            ({categories.length} {bi('หมวดหมู่', 'categories')})
          </span>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setIsCreating(true);
          }}
        >
          {bi('เพิ่มหมวดหมู่ใหม่', 'Add Category')}
        </Button>
      </div>

      {/* Filter Tabs */}
      <div
        className="sub-tabs"
        role="group"
        aria-label={bi('กรองหมวดหมู่ตามประเภท', 'Filter categories by type')}
        style={{ marginBottom: '1.15rem' }}
      >
        {(
          [
            { id: 'all', label: bi('ทั้งหมด', 'All') },
            { id: 'expense', label: bi('หมวดรายจ่าย', 'Expenses') },
            { id: 'income', label: bi('หมวดรายรับ', 'Income') },
          ] as const
        ).map((tab) => {
          const isActive = activeTypeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTypeTab(tab.id);
              }}
              className={`sub-tab-btn ${isActive ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Categories Grid (flat tiles inside card — zero nested glass-card) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 275px), 1fr))',
          gap: '0.85rem',
        }}
      >
        {filteredList.map((cat) => {
          const count = linkedCounts.get(cat.id) || 0;
          const isIncome = cat.type === 'income';
          const resolvedBucket =
            cat.type === 'expense' ? (cat.bucket ?? inferExpenseCategoryBucket(cat)) : undefined;
          const bucketStyle = resolvedBucket ? BUCKET_COLORS[resolvedBucket] : null;
          const bucketLabel = resolvedBucket ? bucketLabels[resolvedBucket] : null;
          const catLabel = tCat(cat);

          return (
            <div
              key={cat.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.9rem 1rem',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-subtle)',
                gap: '0.75rem',
              }}
            >
              {/* Category Icon */}
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  minWidth: '40px',
                  borderRadius: '10px',
                  backgroundColor: `color-mix(in srgb, ${cat.color} 14%, transparent)`,
                  border: `1px solid color-mix(in srgb, ${cat.color} 28%, transparent)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <CategoryIcon icon={cat.icon} size={20} color={cat.color} />
              </div>

              {/* Category Info */}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      color: 'var(--text-primary)',
                      lineHeight: 1.3,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={catLabel}
                  >
                    {catLabel}
                  </span>

                  {cat.isSystem && (
                    <span
                      title={bi('หมวดหมู่มาตรฐานของระบบ', 'Default system category')}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '2px',
                        fontSize: '0.65rem',
                        padding: '0.1rem 0.42rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-muted)',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Lock size={9} aria-hidden="true" />
                      {bi('ระบบ', 'System')}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 600,
                      color: isIncome ? 'var(--color-income)' : 'var(--color-expense)',
                    }}
                  >
                    {isIncome ? bi('รายรับ', 'Income') : bi('รายจ่าย', 'Expense')}
                  </span>

                  {bucketStyle && bucketLabel && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '0.08rem 0.45rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: bucketStyle.bg,
                        color: bucketStyle.color,
                      }}
                    >
                      {bucketLabel}
                    </span>
                  )}

                  <span>•</span>
                  <span className="stat-number">
                    {count} {bi('รายการ', 'items')}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setEditingCategory(cat);
                  }}
                  aria-label={bi(`แก้ไขหมวดหมู่ ${catLabel}`, `Edit category ${catLabel}`)}
                  title={bi('แก้ไขหมวดหมู่', 'Edit category')}
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '9px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Edit2 size={14} aria-hidden="true" />
                </button>

                {!cat.isSystem && (
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(cat)}
                    aria-label={bi(`ลบหมวดหมู่ ${catLabel}`, `Delete category ${catLabel}`)}
                    title={bi('ลบหมวดหมู่', 'Delete category')}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '9px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'var(--color-expense-bg)',
                      border: '1px solid transparent',
                      color: 'var(--color-expense)',
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modals */}
      <CategoryFormModal
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        category={null}
      />

      <CategoryFormModal
        isOpen={Boolean(editingCategory)}
        onClose={() => setEditingCategory(null)}
        category={editingCategory}
      />

      {/* Confirmation Modal for Deleting Unlinked Custom Category */}
      <Modal
        isOpen={Boolean(confirmDeleteCategory)}
        onClose={() => setConfirmDeleteCategory(null)}
        maxWidth="440px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-expense)' }}>
            <AlertTriangle size={19} aria-hidden="true" />
            <span>{bi('ยืนยันการลบหมวดหมู่', 'Confirm Delete Category')}</span>
          </div>
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmDeleteCategory(null)}
              disabled={isDeleting}
            >
              {bi('ยกเลิก', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={handleConfirmDelete}
              icon={<Trash2 size={15} aria-hidden="true" />}
            >
              {bi('ยืนยันการลบ', 'Delete')}
            </Button>
          </>
        }
      >
        {confirmDeleteCategory && (
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {bi('คุณต้องการลบหมวดหมู่ ', 'Are you sure you want to delete category ')}
            <strong style={{ color: 'var(--text-primary)' }}>
              &quot;{tCat(confirmDeleteCategory)}&quot;
            </strong>
            {bi(' ใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้', '? This action cannot be undone.')}
          </p>
        )}
      </Modal>

      {/* Deletion Guard Dialog for Linked Categories */}
      <CategoryDeleteGuardDialog
        isOpen={Boolean(guardModalData)}
        onClose={() => setGuardModalData(null)}
        category={guardModalData?.category || null}
        linkedCount={guardModalData?.linkedCount || 0}
      />
    </div>
  );
};

export default CategoryList;
