'use client';

import React from 'react';
import { TrendingUp, TrendingDown, Wallet, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TiltCard } from '../ui/TiltCard';

export const SummaryCards: React.FC = () => {
  const { summary } = useFinance();

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const isNetPositive = summary.netBalance >= 0;

  return (
    <div className="grid-cards" style={{ marginBottom: '1.5rem' }}>
      {/* 1. รายรับรวม (Total Income) */}
      <TiltCard>
        <div
          className="glass-card"
          style={{
            padding: '1.25rem 1.5rem',
            position: 'relative',
            overflow: 'hidden',
            height: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              รายรับรวม
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-income-bg)',
                color: 'var(--color-income)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TrendingUp size={18} />
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <div
              data-testid="summary-total-income"
              className="stat-number"
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                color: 'var(--color-income)',
                letterSpacing: '-0.02em',
              }}
            >
              {formatCurrency(summary.totalIncome)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: 'var(--text-muted)',
                marginTop: '0.375rem',
              }}
            >
              <ArrowUpRight size={14} color="var(--color-income)" />
              <span>{summary.incomeCount} รายการรับ</span>
            </div>
          </div>
        </div>
      </TiltCard>

      {/* 2. รายจ่ายรวม (Total Expense) */}
      <TiltCard>
        <div
          className="glass-card"
          style={{
            padding: '1.25rem 1.5rem',
            position: 'relative',
            overflow: 'hidden',
            height: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              รายจ่ายรวม
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--color-expense-bg)',
                color: 'var(--color-expense)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TrendingDown size={18} />
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <div
              data-testid="summary-total-expense"
              className="stat-number"
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                color: 'var(--color-expense)',
                letterSpacing: '-0.02em',
              }}
            >
              {formatCurrency(summary.totalExpense)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: 'var(--text-muted)',
                marginTop: '0.375rem',
              }}
            >
              <ArrowDownRight size={14} color="var(--color-expense)" />
              <span>{summary.expenseCount} รายการจ่าย</span>
            </div>
          </div>
        </div>
      </TiltCard>

      {/* 3. ยอดคงเหลือสุทธิ (Net Balance) */}
      <TiltCard>
        <div
          className="glass-card"
          style={{
            padding: '1.25rem 1.5rem',
            position: 'relative',
            overflow: 'hidden',
            height: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              ยอดคงเหลือสุทธิ
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: isNetPositive ? 'var(--color-balance-bg)' : 'var(--color-expense-bg)',
                color: isNetPositive ? 'var(--color-balance)' : 'var(--color-expense)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Wallet size={18} />
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <div
              data-testid="summary-net-balance"
              className="stat-number"
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                color: isNetPositive ? 'var(--color-balance)' : 'var(--color-expense)',
                letterSpacing: '-0.02em',
              }}
            >
              {formatCurrency(summary.netBalance)}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                color: 'var(--text-muted)',
                marginTop: '0.375rem',
              }}
            >
              <span>{summary.transactionCount} รายการทั้งหมด</span>
            </div>
          </div>
        </div>
      </TiltCard>
    </div>
  );
};

export default SummaryCards;
