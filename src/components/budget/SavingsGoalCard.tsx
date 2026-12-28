'use client';

import React from 'react';
import { SavingsGoal } from '../../types/savingsGoal';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { PlusCircle, MinusCircle, Edit2, Trash2, Calendar, Sparkles } from 'lucide-react';
import { CategoryIcon } from '../ui/CategoryIcon';
import { TiltCard } from '../ui/TiltCard';
import {
  getTodayDateString,
  isValidCalendarDate,
  parseLocalDate,
} from '../../utils/dateUtils';
import { useTranslation } from '../../i18n/useTranslation';

export interface SavingsGoalCardProps {
  goal: SavingsGoal;
  onDeposit: (goal: SavingsGoal) => void;
  onWithdraw: (goal: SavingsGoal) => void;
  onEdit: (goal: SavingsGoal) => void;
  onDelete: (goal: SavingsGoal) => void;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const SavingsGoalCard: React.FC<SavingsGoalCardProps> = ({
  goal,
  onDeposit,
  onWithdraw,
  onEdit,
  onDelete,
}) => {
  const { bi, formatDate, locale } = useTranslation();
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const percentage =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;

  const isCompleted = goal.currentAmount >= goal.targetAmount;
  const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);

  // Local calendar date diff using parseLocalDate (no UTC shift)
  let deadlineText = '';
  let isOverdue = false;
  if (goal.deadline && isValidCalendarDate(goal.deadline)) {
    const todayDate = parseLocalDate(getTodayDateString());
    const deadlineDate = parseLocalDate(goal.deadline);
    const diffDays = Math.round((deadlineDate.getTime() - todayDate.getTime()) / MS_PER_DAY);

    if (isCompleted) {
      deadlineText = bi('บรรลุเป้าหมายแล้ว', 'Goal Reached');
      isOverdue = false;
    } else if (diffDays < 0) {
      deadlineText = bi(`เลยกำหนด ${Math.abs(diffDays)} วัน`, `${Math.abs(diffDays)}d overdue`);
      isOverdue = true;
    } else if (diffDays === 0) {
      deadlineText = bi('ครบกำหนดวันนี้', 'Due today');
    } else {
      deadlineText = bi(`เหลืออีก ${diffDays} วัน`, `${diffDays}d left`);
    }
  }

  const goalColor = goal.color || 'var(--color-income)';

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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.625rem',
                flex: 1,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: `color-mix(in srgb, ${goalColor} 14%, transparent)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <CategoryIcon
                  icon={goal.icon || 'PiggyBank'}
                  name={goal.name}
                  color={goalColor}
                  size={22}
                />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <h3
                    style={{
                      fontSize: '1rem',
                      fontWeight: 600,
                      margin: 0,
                      color: 'var(--text-primary)',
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
                        padding: '0.12rem 0.48rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: 'var(--color-income-bg)',
                        color: 'var(--color-income)',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                      }}
                    >
                      <Sparkles size={11} /> {bi('สำเร็จแล้ว', 'Completed')}
                    </span>
                  )}
                </div>

                {goal.deadline && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.75rem',
                      color:
                        isOverdue && !isCompleted ? 'var(--color-expense)' : 'var(--text-muted)',
                      marginTop: '0.18rem',
                    }}
                  >
                    <Calendar size={12} />
                    <span>
                      {formatDate(goal.deadline)}
                      {deadlineText ? ` (${deadlineText})` : ''}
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
                aria-label={bi(`แก้ไขเป้าหมาย ${goal.name}`, `Edit goal ${goal.name}`)}
                title={bi('แก้ไขเป้าหมาย', 'Edit goal')}
                className="icon-btn-ghost"
              >
                <Edit2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(goal)}
                aria-label={bi(`ลบเป้าหมาย ${goal.name}`, `Delete goal ${goal.name}`)}
                title={bi('ลบเป้าหมาย', 'Delete goal')}
                className="icon-btn-ghost"
                style={{ color: 'var(--color-expense)' }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          {/* Progress & Numbers */}
          <div style={{ margin: '0.9rem 0' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                marginBottom: '0.4rem',
                gap: '0.5rem',
              }}
            >
              <div>
                <span
                  className="stat-number"
                  style={{ fontSize: '1.25rem', fontWeight: 700, color: goalColor }}
                >
                  ฿{goal.currentAmount.toLocaleString(numLocale)}
                </span>
                <span
                  className="stat-number"
                  style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}
                >
                  {' '}
                  / ฿{goal.targetAmount.toLocaleString(numLocale)}
                </span>
              </div>
              <span
                className="stat-number"
                style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)' }}
              >
                {percentage}%
              </span>
            </div>

            {/* Progress Bar */}
            <div
              style={{
                width: '100%',
                height: '9px',
                backgroundColor: 'var(--bg-surface-2)',
                borderRadius: 'var(--radius-pill)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${percentage}%`,
                  height: '100%',
                  backgroundColor: goalColor,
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
                marginTop: '0.45rem',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                gap: '0.5rem',
              }}
            >
              <span>
                {isCompleted ? (
                  <strong style={{ color: 'var(--color-income)' }}>
                    {bi('บรรลุเป้าหมายครบถ้วน', 'Target Achieved!')}
                  </strong>
                ) : (
                  <span className="stat-number">
                    {bi('ขาดอีก', 'Remaining')} ฿{remainingAmount.toLocaleString(numLocale)}
                  </span>
                )}
              </span>
              {goal.notes && (
                <span
                  style={{
                    maxWidth: '170px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={goal.notes}
                >
                  {goal.notes}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons: Withdraw & Deposit */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.625rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '0.85rem',
            marginTop: '0.45rem',
          }}
        >
          <Button
            variant="secondary"
            size="sm"
            icon={<MinusCircle size={15} />}
            onClick={() => onWithdraw(goal)}
            disabled={goal.currentAmount <= 0}
          >
            {bi('ถอนเงิน', 'Withdraw')}
          </Button>

          <Button
            variant="success"
            size="sm"
            icon={<PlusCircle size={15} />}
            onClick={() => onDeposit(goal)}
            style={{ backgroundColor: goalColor }}
          >
            {bi('ฝากเงินออม', 'Deposit')}
          </Button>
        </div>
      </Card>
    </TiltCard>
  );
};

export default SavingsGoalCard;
