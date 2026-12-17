'use client';

import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { CategoryIcon } from '../ui/CategoryIcon';
import { formatThaiDateAD } from '../../utils/dateUtils';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  transaction: Transaction | null;
  category?: Category;
  isLoading?: boolean;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  transaction,
  category,
  isLoading = false,
}) => {
  if (!transaction) return null;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 2,
    }).format(val);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-expense)' }}>
          <AlertTriangle size={20} aria-hidden="true" />
          <span>ยืนยันการลบรายการ</span>
        </div>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            ยกเลิก
          </Button>
          <Button
            variant="danger"
            isLoading={isLoading}
            onClick={onConfirm}
            icon={<Trash2 size={16} aria-hidden="true" />}
          >
            ยืนยันการลบ
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้? การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>

        <div
          style={{
            padding: '1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            fontSize: '0.875rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>วันที่:</span>
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
              {formatThaiDateAD(transaction.date)}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>หมวดหมู่:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontWeight: 500 }}>
              <CategoryIcon icon={category?.icon || ''} size={16} color={category?.color} />
              <span>{category?.name || 'ไม่ระบุ'}</span>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>จำนวนเงิน:</span>
            <span
              className="stat-number"
              style={{
                fontWeight: 700,
                color: transaction.type === 'income' ? 'var(--color-income)' : 'var(--color-expense)',
              }}
            >
              {transaction.type === 'income' ? '+' : '-'}
              {formatCurrency(transaction.amount)}
            </span>
          </div>
          {transaction.description && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>รายละเอียด:</span>
              <span style={{ color: 'var(--text-primary)', textAlign: 'right' }}>
                {transaction.description}
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDeleteModal;
