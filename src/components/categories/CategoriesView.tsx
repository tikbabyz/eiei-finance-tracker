'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CategoryList } from './CategoryList';

export const CategoriesView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <CategoryList />

      <div
        className="fintech-card"
        style={{
          padding: '0.95rem 1.15rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          fontSize: '0.82rem',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--color-primary-bg)',
          borderColor: 'var(--color-primary-border)',
          lineHeight: 1.5,
        }}
      >
        <ShieldCheck size={19} color="var(--color-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
        <span>
          <strong style={{ color: 'var(--text-primary)' }}>ระบบปกป้องความถูกต้องของข้อมูล:</strong>{' '}
          หมวดหมู่ที่มีรายการธุรกรรมหรือรายการประจำผูกอยู่จะไม่สามารถลบได้ทันที เพื่อป้องกันข้อมูลการเงินคลาดเคลื่อน และคุณสามารถกำหนดกลุ่มจัดสรร (Needs / Wants / Debt / Savings) ของหมวดรายจ่ายเพื่อให้ที่ปรึกษาการเงินวิเคราะห์ได้แม่นยำขึ้น
        </span>
      </div>
    </div>
  );
};

export default CategoriesView;
