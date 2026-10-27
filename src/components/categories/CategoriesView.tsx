'use client';

import React from 'react';
import { CategoryList } from './CategoryList';
import { ShieldCheck } from 'lucide-react';

export const CategoriesView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Category Management List */}
      <CategoryList />

      {/* Info card regarding US-09 safety */}
      <div
        className="glass-card"
        style={{
          padding: '1rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          fontSize: '0.8125rem',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--color-primary-bg)',
          borderColor: 'rgba(99, 102, 241, 0.2)',
        }}
      >
        <ShieldCheck size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
        <span>
          <strong>ระบบความปลอดภัย (US-09):</strong> หมวดหมู่ที่มีรายการทางการเงินผูกอยู่จะไม่สามารถลบได้ เพื่อป้องกันข้อมูลการเงินเสียหาย คุณสามารถเปลี่ยนหมวดหมู่ของรายการเหล่านั้นก่อนดำเนินการลบ
        </span>
      </div>
    </div>
  );
};

export default CategoriesView;
