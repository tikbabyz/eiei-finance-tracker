'use client';

import React from 'react';
import { PlusCircle, Repeat, ArrowLeftRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { TransactionTable } from './TransactionTable';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const TransactionsView: React.FC = () => {
  const { openQuickAdd, setActiveTab, recurringTransactions, transactions } = useFinance();
  const activeRecurringCount = recurringTransactions.filter((r) => r.isActive).length;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Compact Transactions Action Header */}
      <div
        className="fintech-card"
        style={{
          padding: '1.1rem 1.4rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.9rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '14px',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1.5px solid var(--accent-primary-border)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ArrowLeftRight size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, margin: 0 }}>
              ประวัติรายการธุรกรรม
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              ทั้งหมด {transactions.length.toLocaleString('th-TH')} รายการในระบบ • กดปุ่ม N เพื่อบันทึกด่วนได้ทุกหน้า
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Repeat size={15} color="var(--color-primary)" aria-hidden="true" />}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setActiveTab('planner');
            }}
          >
            จัดการรายการประจำ{activeRecurringCount > 0 ? ` (${activeRecurringCount})` : ''}
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<PlusCircle size={17} aria-hidden="true" />}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              openQuickAdd();
            }}
            data-testid="transactions-quick-add-btn"
          >
            บันทึกรายการด่วน
          </Button>
        </div>
      </div>

      {/* Unified Filtered Transaction Table & List */}
      <TransactionTable />
    </div>
  );
};

export default TransactionsView;
