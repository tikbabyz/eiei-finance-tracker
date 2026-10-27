'use client';

import React, { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Target, PlusCircle, Sparkles, PiggyBank } from 'lucide-react';
import { Button } from '../ui/Button';
import { BudgetOverviewCard } from './BudgetOverviewCard';
import { SalaryPlannerCard } from './SalaryPlannerCard';
import { SavingsGoalCard } from './SavingsGoalCard';
import { SavingsGoalModal } from './SavingsGoalModal';
import { SavingsDepositModal } from './SavingsDepositModal';
import { SavingsGoal } from '../../types/savingsGoal';

export const BudgetGoalsView: React.FC = () => {
  const { savingsGoals, deleteSavingsGoal } = useFinance();

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);

  const [depositModalState, setDepositModalState] = useState<{
    isOpen: boolean;
    goal: SavingsGoal | null;
    mode: 'deposit' | 'withdraw';
  }>({
    isOpen: false,
    goal: null,
    mode: 'deposit',
  });

  const totalSaved = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0);
  const overallSavingsPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
  const completedGoalsCount = savingsGoals.filter((g) => g.currentAmount >= g.targetAmount).length;

  const handleCreateNewGoal = () => {
    setEditingGoal(null);
    setIsGoalModalOpen(true);
  };

  const handleEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setIsGoalModalOpen(true);
  };

  const handleDeleteGoal = async (goal: SavingsGoal) => {
    const confirmed = window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบเป้าหมายการออม "${goal.name}"?`);
    if (confirmed) {
      await deleteSavingsGoal(goal.id);
    }
  };

  const handleOpenDeposit = (goal: SavingsGoal) => {
    setDepositModalState({
      isOpen: true,
      goal,
      mode: 'deposit',
    });
  };

  const handleOpenWithdraw = (goal: SavingsGoal) => {
    setDepositModalState({
      isOpen: true,
      goal,
      mode: 'withdraw',
    });
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* 1. Smart Salary Allocation Planner */}
      <SalaryPlannerCard />

      {/* 2. Monthly Budget Plan Section */}
      <BudgetOverviewCard />

      {/* 2. Financial Savings Goals Section */}
      <section style={{ marginTop: '0.5rem' }}>
        {/* Section Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PiggyBank size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  เป้าหมายการออมเงิน
                </h2>
                {completedGoalsCount > 0 && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      color: 'var(--color-success)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  >
                    <Sparkles size={12} /> สำเร็จแล้ว {completedGoalsCount} เป้าหมาย
                  </span>
                )}
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                สะสมเงินออมเพื่อเป้าหมายในฝัน พร้อมระบบฝาก-ถอนที่สะดวกและยืดหยุ่น
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            icon={<PlusCircle size={18} />}
            onClick={handleCreateNewGoal}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            }}
          >
            เพิ่มเป้าหมายใหม่
          </Button>
        </div>

        {/* Savings Summary Banner (when goals exist) */}
        {savingsGoals.length > 0 && (
          <div
            style={{
              padding: '1rem 1.25rem',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-surface-elevated, rgba(16, 185, 129, 0.05))',
              border: '1px solid var(--border-card)',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>ยอดเงินออมสะสมรวมทุกเป้าหมาย</span>
              <div style={{ fontSize: '1.375rem', fontWeight: 700, color: 'var(--color-success)', marginTop: '0.125rem' }}>
                ฿{totalSaved.toLocaleString()}{' '}
                <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  / ฿{totalTarget.toLocaleString()} ({overallSavingsPct}%)
                </span>
              </div>
            </div>

            <div style={{ minWidth: '180px', flex: 1, maxWidth: '280px' }}>
              <div
                style={{
                  width: '100%',
                  height: '8px',
                  backgroundColor: 'var(--bg-input, rgba(0,0,0,0.06))',
                  borderRadius: 'var(--radius-pill)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${overallSavingsPct}%`,
                    height: '100%',
                    backgroundColor: 'var(--color-success)',
                    borderRadius: 'var(--radius-pill)',
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Goals Grid */}
        {savingsGoals.length === 0 ? (
          <div
            style={{
              padding: '3.5rem 1.5rem',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-card)',
              border: '1px dashed var(--border-card)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                color: 'var(--color-success)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PiggyBank size={32} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>
                ยังไม่มีเป้าหมายการออมเงิน
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0, maxWidth: '420px' }}>
                กำหนดเป้าหมายการออม เช่น ซื้อคอนโด, เที่ยวต่างประเทศ, หรือกองทุนฉุกเฉิน เพื่อสร้างแรงบันดาลใจในการเก็บเงิน
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              icon={<PlusCircle size={18} />}
              onClick={handleCreateNewGoal}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              }}
            >
              เริ่มต้นตั้งเป้าหมายแรก
            </Button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
              gap: '1.25rem',
            }}
          >
            {savingsGoals.map((goal) => (
              <SavingsGoalCard
                key={goal.id}
                goal={goal}
                onDeposit={handleOpenDeposit}
                onWithdraw={handleOpenWithdraw}
                onEdit={handleEditGoal}
                onDelete={handleDeleteGoal}
              />
            ))}
          </div>
        )}
      </section>

      {/* Goal Create/Edit Modal */}
      <SavingsGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        goal={editingGoal}
      />

      {/* Goal Deposit/Withdraw Modal */}
      <SavingsDepositModal
        isOpen={depositModalState.isOpen}
        onClose={() => setDepositModalState((prev) => ({ ...prev, isOpen: false, goal: null }))}
        goal={depositModalState.goal}
        mode={depositModalState.mode}
      />
    </div>
  );
};
