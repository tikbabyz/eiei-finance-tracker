'use client';

import React from 'react';
import { ShieldAlert, Info, AlertTriangle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Category } from '../../types/category';
import { CategoryIcon } from '../ui/CategoryIcon';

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
  if (!category) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="480px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-warning)' }}>
          <ShieldAlert size={22} color="#f59e0b" />
          <span>ระบบป้องกันการลบหมวดหมู่ (US-09)</span>
        </div>
      }
      footer={
        <Button variant="primary" onClick={onClose}>
          รับทราบและปิด
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div
          style={{
            padding: '1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-warning-bg)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
          }}
        >
          <AlertTriangle size={20} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.375rem', flexWrap: 'wrap' }}>
              <span>ไม่สามารถลบหมวดหมู่</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: category.color }}>
                <CategoryIcon icon={category.icon} size={17} color={category.color} />
                <strong>&quot;{category.name}&quot;</strong>
              </span>
              <span>ได้</span>
            </div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              ปัจจุบันมีรายการรายรับ-รายจ่ายที่ผูกอยู่กับหมวดหมู่นี้จำนวน{' '}
              <strong style={{ color: 'var(--color-expense)' }}>{linkedCount} รายการ</strong>
            </div>
          </div>
        </div>


        <div
          style={{
            fontSize: '0.875rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}>
            <Info size={16} color="var(--color-primary)" />
            <span>แนวทางปฏิบัติที่แนะนำ:</span>
          </div>
          <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <li>ไปที่แท็บ <strong>&quot;บันทึกรายการ&quot;</strong> แล้วกรองรายการตามหมวดหมู่นี้</li>
            <li>แก้ไขรายการเพื่อเปลี่ยนหมวดหมู่ไปยังหมวดหมู่อื่น หรือลบรายการที่ไม่ต้องการออก</li>
            <li>เมื่อไม่มีรายการใดผูกกับหมวดหมู่นี้แล้ว จึงจะสามารถลบหมวดหมู่นี้ได้ตามปกติ</li>
          </ol>
        </div>
      </div>
    </Modal>
  );
};

export default CategoryDeleteGuardDialog;
