'use client';

import React from 'react';
import { BarChart3, ArrowUpRight, ArrowDownRight, Percent } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';

export const IncomeExpenseBarChart: React.FC = () => {
  const { summary } = useFinance();

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const total = summary.totalIncome + summary.totalExpense;
  const incomePct = total > 0 ? Math.round((summary.totalIncome / total) * 100) : 50;
  const expensePct = total > 0 ? 100 - incomePct : 50;

  // Savings rate
  const savingsRate =
    summary.totalIncome > 0
      ? Math.max(0, Math.round((summary.netBalance / summary.totalIncome) * 100))
      : 0;

  return (
    <div
      className="glass-card"
      style={{
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={18} color="var(--color-primary)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>เปรียบเทียบ รายรับ vs รายจ่าย</h3>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.25rem',
            fontSize: '0.75rem',
            color: 'var(--color-primary)',
            backgroundColor: 'var(--color-primary-bg)',
            padding: '0.2rem 0.5rem',
            borderRadius: 'var(--radius-pill)',
          }}
        >
          <Percent size={12} />
          <span>อัตราการออม: {savingsRate}%</span>
        </div>
      </div>

      {total === 0 ? (
        <div
          style={{
            minHeight: '220px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            textAlign: 'center',
          }}
        >
          <p style={{ fontSize: '0.875rem' }}>ยังไม่มีข้อมูลการเงินในช่วงเวลานี้</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1, justifyContent: 'center' }}>
          {/* Comparative Ratio Bar */}
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.8125rem',
                marginBottom: '0.5rem',
                fontWeight: 500,
              }}
            >
              <span style={{ color: 'var(--color-income)' }}>รายรับ ({incomePct}%)</span>
              <span style={{ color: 'var(--color-expense)' }}>รายจ่าย ({expensePct}%)</span>
            </div>
            <div
              style={{
                height: '24px',
                width: '100%',
                borderRadius: 'var(--radius-pill)',
                overflow: 'hidden',
                display: 'flex',
                backgroundColor: 'var(--border-subtle)',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.1)',
              }}
            >
              <div
                style={{
                  width: `${incomePct}%`,
                  background: 'var(--color-income-gradient)',
                  transition: 'width 0.4s ease',
                }}
                title={`รายรับ: ${formatCurrency(summary.totalIncome)}`}
              />
              <div
                style={{
                  width: `${expensePct}%`,
                  background: 'var(--color-expense-gradient)',
                  transition: 'width 0.4s ease',
                }}
                title={`รายจ่าย: ${formatCurrency(summary.totalExpense)}`}
              />
            </div>
          </div>

          {/* Detailed Metric Comparison */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
              gap: '1rem',
              marginTop: '0.5rem',
            }}
          >
            {/* Income Side */}
            <div
              style={{
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-income-bg)',
                border: '1px solid var(--color-income-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', marginBottom: '0.25rem' }}>
                <ArrowUpRight size={16} color="var(--color-income)" />
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-income)', fontWeight: 600 }}>
                  ยอดรายรับ
                </span>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-income)' }}>
                {formatCurrency(summary.totalIncome)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                {summary.incomeCount} รายการ
              </div>
            </div>

            {/* Expense Side */}
            <div
              style={{
                padding: '1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-expense-bg)',
                border: '1px solid var(--color-expense-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', marginBottom: '0.25rem' }}>
                <ArrowDownRight size={16} color="var(--color-expense)" />
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-expense)', fontWeight: 600 }}>
                  ยอดรายจ่าย
                </span>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-expense)' }}>
                {formatCurrency(summary.totalExpense)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                {summary.expenseCount} รายการ
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IncomeExpenseBarChart;
