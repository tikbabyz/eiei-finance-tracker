'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, Lock, Tag } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Category } from '../../types/category';
import { TransactionType } from '../../types/transaction';
import { Button } from '../ui/Button';
import { CategoryIcon } from '../ui/CategoryIcon';
import { CategoryFormModal } from './CategoryFormModal';
import { CategoryDeleteGuardDialog } from './CategoryDeleteGuardDialog';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const CategoryList: React.FC = () => {
  const { categories, transactions, deleteCategory } = useFinance();

  const [activeTypeTab, setActiveTypeTab] = useState<'all' | TransactionType>('all');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Deletion guard modal state (US-09)
  const [guardModalData, setGuardModalData] = useState<{
    category: Category;
    linkedCount: number;
  } | null>(null);

  // Calculate transaction count linked to each category
  const linkedCounts = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach((tx) => {
      counts.set(tx.categoryId, (counts.get(tx.categoryId) || 0) + 1);
    });
    return counts;
  }, [transactions]);

  // Filtered categories
  const filteredList = useMemo(() => {
    if (activeTypeTab === 'all') return categories;
    return categories.filter((c) => c.type === activeTypeTab);
  }, [categories, activeTypeTab]);

  const handleDeleteClick = async (category: Category) => {
    const res = await deleteCategory(category.id);
    if (!res.success && res.linkedCount && res.linkedCount > 0) {
      setGuardModalData({
        category,
        linkedCount: res.linkedCount,
      });
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem' }}>
      {/* Header and Add Button */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Tag size={20} color="var(--color-primary)" />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>จัดการหมวดหมู่</h3>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            ({categories.length} หมวดหมู่)
          </span>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={<Plus size={16} />}
          onClick={() => setIsCreating(true)}
        >
          เพิ่มหมวดหมู่ใหม่
        </Button>
      </div>

      {/* Filter Tabs: ทั้งหมด / รายจ่าย / รายรับ */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {[
          { id: 'all', label: 'ทั้งหมด' },
          { id: 'expense', label: 'หมวดหมู่รายจ่าย' },
          { id: 'income', label: 'หมวดหมู่รายรับ' },
        ].map((tab) => {
          const isActive = activeTypeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTypeTab(tab.id as 'all' | TransactionType);
              }}
              style={{
                padding: '0.35rem 0.95rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.8125rem',
                fontWeight: isActive ? 600 : 500,
                backgroundColor: isActive ? 'var(--color-primary-gradient)' : 'rgba(148, 163, 184, 0.12)',
                background: isActive ? 'var(--color-primary-gradient)' : 'rgba(148, 163, 184, 0.12)',
                color: isActive ? '#ffffff' : 'var(--text-secondary)',
                border: isActive
                  ? '1px solid transparent'
                  : '1px solid var(--border-subtle)',
                boxShadow: isActive ? '0 2px 10px rgba(99, 102, 241, 0.35)' : 'none',
                transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Categories Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
          gap: '1.25rem',
        }}
      >
        {filteredList.map((cat) => {
          const count = linkedCounts.get(cat.id) || 0;
          const isIncome = cat.type === 'income';

          return (
            <div
              key={cat.id}
              className="glass-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1.15rem 1.25rem',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--glass-specular)',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                gap: '0.875rem',
              }}
            >
              {/* Category Icon */}
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  minWidth: '42px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: `${cat.color}15`,
                  color: cat.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  border: `1px solid ${cat.color}30`,
                }}
              >
                <CategoryIcon icon={cat.icon} size={22} color={cat.color} />
              </div>

              {/* Category Info */}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: '0.95rem',
                      color: 'var(--text-primary)',
                      lineHeight: 1.3,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={cat.name}
                  >
                    {cat.name}
                  </span>
                  {cat.isSystem && (
                    <span
                      title="หมวดหมู่มาตรฐานของระบบ"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '2px',
                        fontSize: '0.625rem',
                        padding: '0.1rem 0.4rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Lock size={10} />
                      ระบบ
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 500,
                      color: isIncome ? 'var(--color-income)' : 'var(--color-expense)',
                    }}
                  >
                    {isIncome ? 'รายรับ' : 'รายจ่าย'}
                  </span>
                  <span>•</span>
                  <span>{count} รายการที่ผูกอยู่</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => setEditingCategory(cat)}
                  aria-label="Edit category"
                  style={{
                    padding: '0.4rem',
                    borderRadius: 'var(--radius-sm)',
                    color: 'var(--text-secondary)',
                    transition: 'color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                >
                  <Edit2 size={15} />
                </button>

                {!cat.isSystem && (
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(cat)}
                    aria-label="Delete category"
                    style={{
                      padding: '0.4rem',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--text-secondary)',
                      transition: 'color 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-expense)')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Create Category */}
      <CategoryFormModal
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        category={null}
      />

      {/* Modal: Edit Category */}
      <CategoryFormModal
        isOpen={Boolean(editingCategory)}
        onClose={() => setEditingCategory(null)}
        category={editingCategory}
      />

      {/* US-09 Category Deletion Guard Dialog */}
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
