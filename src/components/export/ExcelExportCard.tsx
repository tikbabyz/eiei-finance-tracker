'use client';

import React from 'react';
import { FileSpreadsheet, Download, ShieldCheck, CheckCircle2, Layers } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { TimeFilterBar } from '../dashboard/TimeFilterBar';

export const ExcelExportCard: React.FC = () => {
  const { exportExcel, isExporting, summary, filteredTransactions } = useFinance();

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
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
            background: 'var(--color-income-gradient)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
          }}
        >
          <FileSpreadsheet size={22} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
            ส่งออกไฟล์ Excel (.xlsx) แบบ 2 ชีท
          </h3>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            สร้างสมุดงาน Excel พร้อมการจัดรูปแบบเซลล์ สูตรคำนวณอัตโนมัติ และแยก 2 แผ่นงาน
          </p>
        </div>
      </div>

      {/* Filter range for export */}
      <TimeFilterBar />

      {/* Export Preview Statistics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          marginBottom: '1.25rem',
          padding: '1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--bg-app)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ชีท 1: ภาพรวม & รายรับ</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-income)', marginTop: '0.2rem' }}>
            {summary.incomeCount} รายการ ({formatCurrency(summary.totalIncome)})
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ชีท 2: รายการรายจ่าย</div>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-expense)', marginTop: '0.2rem' }}>
            {summary.expenseCount} รายการ ({formatCurrency(summary.totalExpense)})
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ยอดเงินคงเหลือสุทธิ</div>
          <div
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              color: summary.netBalance >= 0 ? 'var(--color-balance)' : 'var(--color-expense)',
              marginTop: '0.2rem',
            }}
          >
            {formatCurrency(summary.netBalance)}
          </div>
        </div>
      </div>

      {/* Specifications Checklist */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          fontSize: '0.8125rem',
          color: 'var(--text-secondary)',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={15} color="var(--color-primary)" />
          <span>แผ่นงานที่ 1: ตารางสรุปภาพรวมทางการเงิน + ตารางบันทึกรายรับ พร้อมแถวผลรวมสูตร Excel</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={15} color="var(--color-primary)" />
          <span>แผ่นงานที่ 2: สรุปค่าใช้จ่ายแยกตามหมวดหมู่ + ตารางบันทึกรายจ่าย พร้อมแถวผลรวมสูตร Excel</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={15} color="var(--color-income)" />
          <span>
            <strong>ความปลอดภัย (US-13):</strong> ป้องกัน Formula Injection (ตรวจสอบและใส่เครื่องหมาย Single Quote นำหน้าอักขระ =, +, -, @)
          </span>
        </div>
      </div>

      {/* Export Action Button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="success"
          size="lg"
          isLoading={isExporting}
          onClick={exportExcel}
          disabled={filteredTransactions.length === 0}
          icon={<Download size={18} />}
        >
          {filteredTransactions.length === 0
            ? 'ไม่มีข้อมูลสำหรับส่งออก'
            : `ดาวน์โหลดไฟล์ Excel (${filteredTransactions.length} รายการ)`}
        </Button>
      </div>
    </div>
  );
};

export default ExcelExportCard;
