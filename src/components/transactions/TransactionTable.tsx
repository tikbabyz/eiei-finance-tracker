'use client';

import React, { useState, useMemo } from 'react';
import { Search, Edit2, Trash2, ArrowUpDown, Filter, AlertCircle } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { Badge } from '../ui/Badge';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { EditTransactionModal } from './EditTransactionModal';


export const TransactionTable: React.FC = () => {
  const { filteredTransactions, categories, deleteTransaction } = useFinance();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Modal states
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Map of categories by ID for quick lookup
  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [categories]);

  // Filtered and searched transactions
  const displayedTransactions = useMemo(() => {
    let result = [...filteredTransactions];

    if (selectedCategoryId !== 'all') {
      result = result.filter((tx) => tx.categoryId === selectedCategoryId);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      result = result.filter((tx) => {
        const cat = categoryMap.get(tx.categoryId);
        const catName = cat?.name.toLowerCase() || '';
        const desc = (tx.description || '').toLowerCase();
        return catName.includes(q) || desc.includes(q);
      });
    }

    // Sort by date
    result.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    return result;
  }, [filteredTransactions, selectedCategoryId, searchTerm, sortOrder, categoryMap]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 2,
    }).format(val);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem' }}>
      {/* Search and Filters Header */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '240px' }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '320px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="ค้นหารายการ, หมายเหตุ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input"
              style={{ paddingLeft: '2.25rem', fontSize: '0.875rem' }}
            />
          </div>

          {/* Filter by Category */}
          <div style={{ position: 'relative', minWidth: '160px' }}>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="form-select"
              style={{ fontSize: '0.875rem' }}
            >
              <option value="all">หมวดหมู่ทั้งหมด</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryEmoji(c.icon)} {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sort Order Toggle */}
        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.375rem',
            padding: '0.4rem 0.75rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-card)',
            fontSize: '0.8125rem',
            color: 'var(--text-secondary)',
          }}
        >
          <ArrowUpDown size={14} />
          <span>เรียงวันที่: {sortOrder === 'desc' ? 'ล่าสุดก่อน' : 'เก่าสุดก่อน'}</span>
        </button>
      </div>

      {/* Transactions List */}
      {displayedTransactions.length === 0 ? (
        <div
          style={{
            minHeight: '180px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            color: 'var(--text-muted)',
            padding: '2rem 1rem',
          }}
        >
          <AlertCircle size={32} strokeWidth={1.5} />
          <p style={{ fontSize: '0.9375rem' }}>ไม่พบรายการที่ตรงกับเงื่อนไข</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.875rem',
              textAlign: 'left',
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: '2px solid var(--border-subtle)',
                  color: 'var(--text-muted)',
                  fontSize: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>วันที่</th>
                <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>หมวดหมู่</th>
                <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>รายละเอียด</th>
                <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600, textAlign: 'right' }}>
                  จำนวนเงิน
                </th>
                <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600, textAlign: 'center', width: '90px' }}>
                  จัดการ
                </th>
              </tr>
            </thead>
            <tbody>
              {displayedTransactions.map((tx) => {
                const cat = categoryMap.get(tx.categoryId);
                const isIncome = tx.type === 'income';

                return (
                  <tr
                    key={tx.id}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--color-primary-bg)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    {/* Date */}
                    <td style={{ padding: '0.875rem 0.5rem', whiteSpace: 'nowrap', fontWeight: 500 }}>
                      {tx.date}
                    </td>

                    {/* Category Badge */}
                    <td style={{ padding: '0.875rem 0.5rem' }}>
                      <Badge
                        label={cat?.name || 'ไม่ระบุ'}
                        icon={cat?.icon || '📁'}
                        color={cat?.color || '#94a3b8'}
                        size="sm"
                      />
                    </td>

                    {/* Description */}
                    <td
                      style={{
                        padding: '0.875rem 0.5rem',
                        color: tx.description ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {tx.description || '-'}
                    </td>

                    {/* Amount */}
                    <td
                      style={{
                        padding: '0.875rem 0.5rem',
                        textAlign: 'right',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        color: isIncome ? 'var(--color-income)' : 'var(--color-expense)',
                      }}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>

                    {/* Action buttons */}
                    <td style={{ padding: '0.875rem 0.5rem', textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <button
                          type="button"
                          onClick={() => setEditingTx(tx)}
                          aria-label="Edit transaction"
                          style={{
                            padding: '0.35rem',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-secondary)',
                            transition: 'color 0.15s ease',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary)')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          aria-label="Delete transaction"
                          style={{
                            padding: '0.35rem',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-secondary)',
                            transition: 'color 0.15s ease',
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-expense)')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteConfirm}
        transaction={deletingTx}
        category={deletingTx ? categoryMap.get(deletingTx.categoryId) : undefined}
        isLoading={isDeleting}
      />

      {/* Edit Transaction Modal */}
      <EditTransactionModal
        isOpen={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        transaction={editingTx}
      />
    </div>
  );
};

export default TransactionTable;
