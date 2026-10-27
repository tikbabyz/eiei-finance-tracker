'use client';

import React, { useState } from 'react';
import { HardDrive, RotateCcw, AlertTriangle, Sparkles, Check } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export const StorageStatusCard: React.FC = () => {
  const { transactions, categories, resetToDefaults, addTransaction } = useFinance();

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Estimate storage size in KB
  const estimatedBytes =
    typeof window !== 'undefined'
      ? (localStorage.getItem('cpk_transactions_v1')?.length || 0) +
        (localStorage.getItem('cpk_categories_v1')?.length || 0)
      : 0;
  const estimatedKb = (estimatedBytes / 1024).toFixed(2);

  const handleSeedDemoData = async () => {
    setIsSeeding(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const expenseCats = categories.filter((c) => c.type === 'expense');
      const incomeCats = categories.filter((c) => c.type === 'income');

      const sampleItems = [
        {
          type: 'income' as const,
          amount: 45000,
          date: today,
          categoryId: incomeCats[0]?.id || 'cat-income-salary',
          description: 'เงินเดือนประจำเดือน',
        },
        {
          type: 'income' as const,
          amount: 8500,
          date: today,
          categoryId: incomeCats[1]?.id || 'cat-income-freelance',
          description: 'รับจ้างเขียนโปรแกรมฟรีแลนซ์',
        },
        {
          type: 'expense' as const,
          amount: 15000,
          date: today,
          categoryId: expenseCats[1]?.id || 'cat-expense-housing',
          description: 'ค่าเช่าคอนโด',
        },
        {
          type: 'expense' as const,
          amount: 250,
          date: today,
          categoryId: expenseCats[0]?.id || 'cat-expense-food',
          description: 'มื้อกลางวันและกาแฟ',
        },
        {
          type: 'expense' as const,
          amount: 1200,
          date: today,
          categoryId: expenseCats[2]?.id || 'cat-expense-transport',
          description: 'เติมน้ำมันรถยนต์',
        },
        {
          type: 'expense' as const,
          amount: 890,
          date: today,
          categoryId: expenseCats[6]?.id || 'cat-expense-bills',
          description: 'ค่าอินเทอร์เน็ตความเร็วสูง',
        },
      ];

      for (const item of sampleItems) {
        await addTransaction(item);
      }
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.625rem',
          marginBottom: '1rem',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-balance-gradient)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
          }}
        >
          <HardDrive size={22} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
            สถานะพื้นที่จัดเก็บ & จัดการข้อมูล (Storage Health)
          </h3>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            ตรวจสอบการใช้งานพื้นที่ LocalStorage ของเบราว์เซอร์ (US-14)
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          padding: '1.25rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-app)',
          border: '1px solid var(--border-subtle)',
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ขนาดข้อมูลปัจจุบัน</span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.2rem', color: 'var(--text-primary)' }}>
            ~{estimatedKb} KB
          </div>
          <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>โควตาสูงสุดประมาณ 5-10 MB</span>
        </div>

        <div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>รายการที่จัดเก็บ</span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.2rem', color: 'var(--text-primary)' }}>
            {transactions.length} รายการ
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>หมวดหมู่ที่ใช้งาน</span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.2rem', color: 'var(--text-primary)' }}>
            {categories.length} หมวดหมู่
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Schema Version</span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.2rem', color: 'var(--color-primary)' }}>
            v1.0.0
          </div>
        </div>
      </div>

      {/* Control Buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button
          variant="secondary"
          size="sm"
          isLoading={isSeeding}
          onClick={handleSeedDemoData}
          icon={<Sparkles size={15} color="var(--color-primary)" />}
        >
          เพิ่มข้อมูลตัวอย่าง (Demo Data)
        </Button>

        <Button
          variant="danger"
          size="sm"
          onClick={() => setIsResetModalOpen(true)}
          icon={<RotateCcw size={15} />}
        >
          ล้างและรีเซ็ตระบบเป็นค่าเริ่มต้น
        </Button>
      </div>

      {/* Reset Confirmation Modal */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-expense)' }}>
            <AlertTriangle size={20} />
            <span>ยืนยันการรีเซ็ตข้อมูลทั้งหมด</span>
          </div>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsResetModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetToDefaults();
                setIsResetModalOpen(false);
              }}
              icon={<Check size={16} />}
            >
              ยืนยันการรีเซ็ต
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          การดำเนินการนี้จะลบรายการทางการเงินทั้งหมด และตั้งค่าหมวดหมู่กลับสู่ค่าเริ่มต้นมาตรฐานของระบบ (13 หมวดหมู่) ข้อมูลเดิมที่ไม่ได้สำรองไว้จะไม่สามารถกู้คืนได้
        </p>
      </Modal>
    </div>
  );
};

export default StorageStatusCard;
