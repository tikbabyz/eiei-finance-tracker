'use client';

import React from 'react';
import { SavingsGoal } from '../../types/savingsGoal';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { PlusCircle, MinusCircle, Edit2, Trash2, Calendar, Sparkles } from 'lucide-react';
import { GoalIllustration } from './GoalIllustration';
import { calculateGoalPercent, GoalPercentPillBar } from './GoalPercentPillBar';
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

  const percentage = calculateGoalPercent(goal.currentAmount, goal.targetAmount);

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
      deadlineText = '';
      isOverdue = false;
    } else if (diffDays < 0) {
      deadlineText = bi(`เลย ${Math.abs(diffDays)} วัน`, `${Math.abs(diffDays)}d late`);
      isOverdue = true;
    } else if (diffDays === 0) {
      deadlineText = bi('วันนี้', 'Today');
    } else {
      deadlineText = bi(`เหลือ ${diffDays} วัน`, `${diffDays}d left`);
    }
  }

  const goalColor = goal.color || 'var(--color-income)';

  return (
    <TiltCard style={{ height: '100%' }}>
      <Card
        padding="none"
        className="tt-goal-pebble-card-lg"
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          height: '100%',
          overflow: 'hidden',
          padding: '0.72rem 0.85rem',
        }}
      >
        {/* Compact Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.45rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              flex: 1,
              minWidth: 0,
            }}
          >
            <GoalIllustration
              icon={goal.icon || 'PiggyBank'}
              size={38}
              accentColor={goalColor}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                <h3
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    margin: 0,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    lineHeight: 1.25,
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
                      gap: '0.18rem',
                      padding: '0.08rem 0.42rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--color-income-bg)',
                      color: 'var(--color-income)',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                    }}
                  >
                    <Sparkles size={10} /> {bi('สำเร็จ', 'Done')}
                  </span>
                )}
              </div>

              {(goal.deadline || goal.notes) && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    fontSize: '0.7rem',
                    color:
                      isOverdue && !isCompleted ? 'var(--color-expense)' : 'var(--text-muted)',
                    marginTop: '0.1rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {goal.deadline && (
                    <>
                      <Calendar size={11} style={{ flexShrink: 0 }} />
                      <span>
                        {formatDate(goal.deadline)}
                        {deadlineText ? ` · ${deadlineText}` : ''}
                      </span>
                    </>
                  )}
                  {goal.notes && (
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={goal.notes}
                    >
                      {goal.deadline ? `· ${goal.notes}` : goal.notes}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Compact Safe Edit/Delete Actions */}
          <div className="tt-action-pair" style={{ gap: '0.45rem' }}>
            <button
              type="button"
              onClick={() => onEdit(goal)}
              aria-label={bi(`แก้ไขเป้าหมาย ${goal.name}`, `Edit goal ${goal.name}`)}
              title={bi('แก้ไขเป้าหมาย', 'Edit goal')}
              className="icon-btn-ghost"
              style={{ width: '34px', height: '34px', minWidth: '34px', minHeight: '34px' }}
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(goal)}
              aria-label={bi(`ลบเป้าหมาย ${goal.name}`, `Delete goal ${goal.name}`)}
              title={bi('ลบเป้าหมาย', 'Delete goal')}
              className="icon-btn-ghost"
              style={{
                width: '34px',
                height: '34px',
                minWidth: '34px',
                minHeight: '34px',
                color: 'var(--color-expense)',
                backgroundColor: 'var(--color-expense-bg)',
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Compact Progress Row (DRY: % shown once inside pill bar) */}
        <div style={{ margin: '0.15rem 0 0.5rem 0' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: '0.3rem',
              gap: '0.4rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <span
                className="stat-number"
                style={{ fontSize: '1.02rem', fontWeight: 700, color: goalColor }}
              >
                ฿{goal.currentAmount.toLocaleString(numLocale)}
              </span>
              <span
                className="stat-number"
                style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}
              >
                {' '}
                / ฿{goal.targetAmount.toLocaleString(numLocale)}
              </span>
            </div>
            {!isCompleted && (
              <span
                className="stat-number"
                style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}
              >
                {bi('ขาด', 'Left')} ฿{remainingAmount.toLocaleString(numLocale)}
              </span>
            )}
          </div>

          <GoalPercentPillBar
            percentage={percentage}
            color={isCompleted ? undefined : goalColor}
            height={18}
            ariaLabel={`${goal.name} ${percentage}%`}
          />
        </div>

        {/* Compact Action Buttons: Withdraw & Deposit */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.45rem',
          }}
        >
          <Button
            variant="secondary"
            size="sm"
            icon={<MinusCircle size={14} />}
            onClick={() => onWithdraw(goal)}
            disabled={goal.currentAmount <= 0}
            style={{ minHeight: '34px', padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
          >
            {bi('ถอนเงิน', 'Withdraw')}
          </Button>

          <Button
            variant="success"
            size="sm"
            icon={<PlusCircle size={14} />}
            onClick={() => onDeposit(goal)}
            style={{
              backgroundColor: goalColor,
              minHeight: '34px',
              padding: '0.3rem 0.6rem',
              fontSize: '0.78rem',
            }}
          >
            {bi('ฝากเงินออม', 'Deposit')}
          </Button>
        </div>
      </Card>
    </TiltCard>
  );
};

export default SavingsGoalCard;
