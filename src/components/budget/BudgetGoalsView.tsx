'use client';

import React, { useMemo, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { PlusCircle, Sparkles, PiggyBank, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';
import { BudgetOverviewCard } from './BudgetOverviewCard';
import { SalaryPlannerCard } from './SalaryPlannerCard';
import { SavingsGoalCard } from './SavingsGoalCard';
import { SavingsGoalModal } from './SavingsGoalModal';
import { SavingsDepositModal } from './SavingsDepositModal';
import { SavingsGoal } from '../../types/savingsGoal';
import { round2 } from '../../utils/dateUtils';

export const SavingsGoalsSection: React.FC = () => {
  const { savingsGoals, deleteSavingsGoal } = useFinance();

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<SavingsGoal | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [depositModalState, setDepositModalState] = useState<{
    isOpen: boolean;
    goal: SavingsGoal | null;
    mode: 'deposit' | 'withdraw';
  }>({
    isOpen: false,
    goal: null,
    mode: 'deposit',
  });

  // Cap per-goal progress so overfunded goals never mask underfunded goals
  const { totalSaved, totalTarget, overallSavingsPct, completedGoalsCount } = useMemo(() => {
    const saved = round2(savingsGoals.reduce((sum, g) => sum + Math.max(0, g.currentAmount), 0));
    const target = round2(savingsGoals.reduce((sum, g) => sum + Math.max(0, g.targetAmount), 0));
    const cappedSaved = round2(
      savingsGoals.reduce(
        (sum, g) => sum + Math.min(Math.max(0, g.currentAmount), Math.max(0, g.targetAmount)),
        0
      )
    );
    const pct = target > 0 ? Math.min(100, Math.round((cappedSaved / target) * 100)) : 0;
    const completed = savingsGoals.filter((g) => g.currentAmount >= g.targetAmount).length;

    return {
      totalSaved: saved,
      totalTarget: target,
      overallSavingsPct: pct,
      completedGoalsCount: completed,
    };
  }, [savingsGoals]);

  const handleCreateNewGoal = () => {
    setEditingGoal(null);
    setIsGoalModalOpen(true);
  };

  const handleEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setIsGoalModalOpen(true);
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deletingGoal) return;
    setIsDeleting(true);
    try {
      await deleteSavingsGoal(deletingGoal.id);
      setDeletingGoal(null);
    } finally {
      setIsDeleting(false);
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
    <section>
      {/* Section Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <PiggyBank size={18} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <h2
              style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                margin: 0,
                color: 'var(--text-primary)',
              }}
            >
              เป้าหมายการออม
            </h2>
            <InfoTip text="สะสมเงินออมเพื่อเป้าหมายสำคัญ พร้อมติดตามความคืบหน้าและฝาก-ถอนได้ตลอดเวลา" />
            {completedGoalsCount > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: '0.12rem 0.48rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-income-bg)',
                  color: 'var(--color-income)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                <Sparkles size={11} /> สำเร็จ {completedGoalsCount}
              </span>
            )}
          </div>
        </div>

        <Button
          variant="success"
          size="sm"
          icon={<PlusCircle size={15} />}
          onClick={handleCreateNewGoal}
        >
          เพิ่มเป้าหมาย
        </Button>
      </div>

      {/* Savings Summary Banner */}
      {savingsGoals.length > 0 && (
        <div
          className="fintech-card"
          style={{
            padding: '0.65rem 0.9rem',
            marginBottom: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem 0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              ออมสะสมรวม
            </span>
            <span
              className="stat-number"
              style={{
                fontSize: '1.08rem',
                fontWeight: 700,
                color: 'var(--color-income)',
              }}
            >
              ฿{totalSaved.toLocaleString('th-TH')}
            </span>
            <span className="stat-number" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              / ฿{totalTarget.toLocaleString('th-TH')} ({overallSavingsPct}%)
            </span>
          </div>

          <div style={{ minWidth: '140px', flex: 1, maxWidth: '240px' }}>
            <div
              style={{
                width: '100%',
                height: '7px',
                backgroundColor: 'var(--bg-surface-2)',
                borderRadius: 'var(--radius-pill)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${overallSavingsPct}%`,
                  height: '100%',
                  backgroundColor: 'var(--color-income)',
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
          className="fintech-card"
          style={{
            padding: '2.75rem 1.25rem',
            borderStyle: 'dashed',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.875rem',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PiggyBank size={28} />
          </div>
          <div>
            <h3
              style={{
                fontSize: '1.05rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                margin: '0 0 0.25rem 0',
              }}
            >
              ยังไม่มีเป้าหมายการออมเงิน
            </h3>
            <p
              style={{
                fontSize: '0.85rem',
                color: 'var(--text-muted)',
                margin: 0,
                maxWidth: '420px',
              }}
            >
              กำหนดเป้าหมายการออม เช่น กองทุนสำรองฉุกเฉิน 6 เดือน, ดาวน์คอนโด หรือทริปท่องเที่ยว เพื่อสร้างวินัยในการเก็บเงิน
            </p>
          </div>
          <Button
            variant="success"
            size="md"
            icon={<PlusCircle size={17} />}
            onClick={handleCreateNewGoal}
          >
            เริ่มต้นตั้งเป้าหมายแรก
          </Button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))',
            gap: '0.7rem',
          }}
        >
          {savingsGoals.map((goal) => (
            <SavingsGoalCard
              key={goal.id}
              goal={goal}
              onDeposit={handleOpenDeposit}
              onWithdraw={handleOpenWithdraw}
              onEdit={handleEditGoal}
              onDelete={(g) => setDeletingGoal(g)}
            />
          ))}
        </div>
      )}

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

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        maxWidth="420px"
        title="ยืนยันการลบเป้าหมายการออม"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeletingGoal(null)}
              disabled={isDeleting}
            >
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDeleteGoal}
              isLoading={isDeleting}
            >
              ลบเป้าหมาย
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          คุณต้องการลบเป้าหมายการออม{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingGoal?.name}&rdquo;
          </strong>{' '}
          ใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>
      </Modal>
    </section>
  );
};

export const BudgetGoalsView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
      <SalaryPlannerCard />
      <BudgetOverviewCard />
      <SavingsGoalsSection />
    </div>
  );
};

export default BudgetGoalsView;
