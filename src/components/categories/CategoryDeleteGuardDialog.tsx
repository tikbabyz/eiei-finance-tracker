'use client';

import React from 'react';
import { ShieldAlert, Info, AlertTriangle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Category } from '../../types/category';
import { CategoryIcon } from '../ui/CategoryIcon';
import { useTranslation } from '../../i18n/useTranslation';

export interface CategoryDeleteGuardDialogProps {
  isOpen: boolean;
  onClose: () => void;
  category: Category | null;
  linkedCount: number;
}

export const CategoryDeleteGuardDialog: React.FC<CategoryDeleteGuardDialogProps> = ({
  isOpen,
  onClose,
  category,
  linkedCount,
}) => {
  const { bi, tCat, locale } = useTranslation();

  if (!category) return null;

  const catLabel = tCat(category);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="480px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-warning)' }}>
          <ShieldAlert size={20} aria-hidden="true" />
          <span>{bi('ไม่สามารถลบหมวดหมู่ที่กำลังใช้งานอยู่', 'Cannot Delete Active Category')}</span>
        </div>
      }
      footer={
        <Button variant="primary" onClick={onClose}>
          {bi('รับทราบและปิด', 'Got It')}
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        <div
          style={{
            padding: '1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--color-warning-bg)',
            border: '1px solid var(--color-warning-border)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
          }}
        >
          <AlertTriangle
            size={20}
            color="var(--color-warning)"
            style={{ flexShrink: 0, marginTop: '2px' }}
            aria-hidden="true"
          />
          <div>
            <div
              style={{
                fontWeight: 600,
                color: 'var(--text-primary)',
                fontSize: '0.925rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                flexWrap: 'wrap',
              }}
            >
              <span>{bi('ไม่สามารถลบหมวดหมู่', 'Cannot delete category')}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: category.color }}>
                <CategoryIcon icon={category.icon} size={16} color={category.color} />
                <strong>&quot;{catLabel}&quot;</strong>
              </span>
              {locale === 'th' && <span>ได้</span>}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              {bi('ปัจจุบันมีรายการที่ผูกอยู่กับหมวดหมู่นี้จำนวน ', 'Currently linked to ')}
              <strong className="stat-number" style={{ color: 'var(--color-expense)' }}>
                {linkedCount.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}{' '}
                {bi('รายการ', 'items')}
              </strong>
            </div>
          </div>
        </div>

        <div
          style={{
            fontSize: '0.85rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            <Info size={16} color="var(--color-primary)" aria-hidden="true" />
            <span>{bi('แนวทางที่แนะนำ:', 'Recommended steps:')}</span>
          </div>
          <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <li>
              {bi('ไปที่แท็บ ', 'Go to the ')}
              <strong>&quot;{bi('รายการ', 'Transactions')}&quot;</strong>
              {bi(' แล้วกรองรายการตามหมวดหมู่นี้', ' tab and filter by this category')}
            </li>
            <li>
              {bi(
                'แก้ไขรายการเพื่อย้ายไปยังหมวดหมู่อื่น หรือลบรายการที่ไม่ต้องการ',
                'Reassign those items to another category or delete unwanted items'
              )}
            </li>
            <li>
              {bi(
                'เมื่อไม่มีรายการใดผูกอยู่แล้ว จึงจะสามารถลบหมวดหมู่นี้ได้อย่างปลอดภัย',
                'Once no items remain linked, you can safely delete this category'
              )}
            </li>
          </ol>
        </div>
      </div>
    </Modal>
  );
};

export default CategoryDeleteGuardDialog;
