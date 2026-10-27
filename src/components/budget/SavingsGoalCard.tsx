'use client';

import React from 'react';
import { SavingsGoal } from '../../types/savingsGoal';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { PlusCircle, MinusCircle, Edit2, Trash2, Calendar, CheckCircle2, Sparkles } from 'lucide-react';
import { CategoryIcon } from '../ui/CategoryIcon';
import { TiltCard } from '../ui/TiltCard';

export interface SavingsGoalCardProps {
  goal: SavingsGoal;
  onDeposit: (goal: SavingsGoal) => void;
  onWithdraw: (goal: SavingsGoal) => void;
  onEdit: (goal: SavingsGoal) => void;
  onDelete: (goal: SavingsGoal) => void;
}

export const SavingsGoalCard: React.FC<SavingsGoalCardProps> = ({
  goal,
  onDeposit,
  onWithdraw,
  onEdit,
  onDelete,
}) => {
  const percentage =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;

  const isCompleted = goal.currentAmount >= goal.targetAmount;
  const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);

  // Calculate days remaining until deadline
  let deadlineText = '';
  let isOverdue = false;
  if (goal.deadline) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadlineDate = new Date(goal.deadline);
    deadlineDate.setHours(0, 0, 0, 0);
    const diffTime = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      deadlineText = `เลยกำหนด ${Math.abs(diffDays)} วัน`;
      isOverdue = true;
    } else if (diffDays === 0) {
      deadlineText = 'ครบกำหนดวันนี้!';
    } else {
      deadlineText = `เหลืออีก ${diffDays} วัน`;
    }
  }

  return (
    <TiltCard style={{ height: '100%' }}>
      <Card
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          height: '100%',
        overflow: 'hidden',
        border: '1px solid var(--border-card)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      {/* Header Info */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
            marginBottom: '0.875rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flex: 1, minWidth: 0 }}>
            <CategoryIcon
              icon={goal.icon || 'PiggyBank'}
              name={goal.name}
              color={goal.color || '#10b981'}
              size={36}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', flexWrap: 'wrap' }}>
                <h3
                  style={{
                    fontSize: '1.0625rem',
                    fontWeight: 600,
                    margin: 0,
                    color: 'var(--text-main)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={goal.name}
                >
                  {goal.name}
                </h3>
                {isCompleted && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                      padding: '0.15rem 0.45rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'rgba(16, 185, 129, 0.15)',
                      color: 'var(--color-success)',
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                    }}
                  >
                    <Sparkles size={11} /> สำเร็จแล้ว!
                  </span>
                )}
              </div>

              {goal.deadline && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.75rem',
                    color: isOverdue ? 'var(--color-danger)' : 'var(--text-muted)',
                    marginTop: '0.125rem',
                  }}
                >
                  <Calendar size={12} />
                  <span>
                    {goal.deadline} ({deadlineText})
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Edit/Delete Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <button
              type="button"
              onClick={() => onEdit(goal)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '0.3rem',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="แก้ไขเป้าหมาย"
            >
              <Edit2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(goal)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '0.3rem',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="ลบเป้าหมาย"
            >
              <Trash2 size={15} color="var(--color-danger)" />
            </button>
          </div>
        </div>

        {/* Progress & Numbers */}
        <div style={{ margin: '1rem 0' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: '0.375rem',
            }}
          >
            <div>
              <span style={{ fontSize: '1.25rem', fontWeight: 700, color: goal.color || 'var(--color-primary)' }}>
                ฿{goal.currentAmount.toLocaleString()}
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {' '}
                / ฿{goal.targetAmount.toLocaleString()}
              </span>
            </div>
            <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {percentage}%
            </span>
          </div>

          {/* Progress Bar */}
          <div
            style={{
              width: '100%',
              height: '10px',
              backgroundColor: 'var(--bg-input, rgba(0,0,0,0.06))',
              borderRadius: 'var(--radius-pill)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${percentage}%`,
                height: '100%',
                backgroundColor: goal.color || 'var(--color-primary)',
                borderRadius: 'var(--radius-pill)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '0.375rem',
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>
              {isCompleted ? (
                <strong style={{ color: 'var(--color-success)' }}>บรรลุเป้าหมายครบถ้วน</strong>
              ) : (
                <>ขาดอีก ฿{remainingAmount.toLocaleString()}</>
              )}
            </span>
            {goal.notes && (
              <span
                style={{
                  maxWidth: '160px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontStyle: 'italic',
                }}
                title={goal.notes}
              >
                📝 {goal.notes}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action Buttons: Deposit & Withdraw */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.625rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.875rem',
          marginTop: '0.5rem',
        }}
      >
        <Button
          variant="secondary"
          size="sm"
          icon={<MinusCircle size={15} />}
          onClick={() => onWithdraw(goal)}
          disabled={goal.currentAmount <= 0}
          style={{ justifyContent: 'center' }}
        >
          ถอนเงิน
        </Button>

        <Button
          variant="primary"
          size="sm"
          icon={<PlusCircle size={15} />}
          onClick={() => onDeposit(goal)}
          style={{
            justifyContent: 'center',
            backgroundColor: goal.color || 'var(--color-primary)',
          }}
        >
          ฝากเงินออม
        </Button>
      </div>
    </Card>
  </TiltCard>
);
};
