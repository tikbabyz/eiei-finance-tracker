'use client';

import React, { useState, useEffect } from 'react';
import { PlusCircle, MinusCircle, Wallet, ArrowRight } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SavingsGoal } from '../../types/savingsGoal';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { ConfettiEffect } from '../ui/ConfettiEffect';

export interface SavingsDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal: SavingsGoal | null;
  mode: 'deposit' | 'withdraw';
}

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export const SavingsDepositModal: React.FC<SavingsDepositModalProps> = ({
  isOpen,
  onClose,
  goal,
  mode,
}) => {
  const { depositSavingsGoal, withdrawSavingsGoal } = useFinance();
  const [amount, setAmount] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const isDeposit = mode === 'deposit';

  useEffect(() => {
    setAmount('');
    setErrorMsg(null);
    setShowConfetti(false);
  }, [isOpen, goal, mode]);

  if (!goal) return null;

  const current = goal.currentAmount;
  const target = goal.targetAmount;
  const parsedAmount = parseFloat(amount) || 0;
  const projectedBalance = isDeposit ? current + parsedAmount : Math.max(0, current - parsedAmount);

  const handleQuickAdd = (value: number) => {
    SoundSynthesizer.playClickSound();
    const nextVal = (parseFloat(amount) || 0) + value;
    setAmount(String(nextVal));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      setErrorMsg('กรุณาระบุจำนวนเงินที่มากกว่า 0');
      return;
    }

    if (!isDeposit && val > current) {
      setErrorMsg(`ไม่สามารถถอนเงินเกินยอดสะสมปัจจุบัน (฿${current.toLocaleString()}) ได้`);
      return;
    }

    setIsSubmitting(true);
    try {
      let success = false;
      if (isDeposit) {
        success = await depositSavingsGoal(goal.id, val);
        if (success) {
          if (current + val >= target) {
            SoundSynthesizer.playCelebrationSound();
          } else {
            SoundSynthesizer.playCoinSound();
          }
          setShowConfetti(true);
          // Wait briefly for sound & confetti delight
          setTimeout(() => {
            onClose();
          }, 350);
        }
      } else {
        success = await withdrawSavingsGoal(goal.id, val);
        if (success) {
          SoundSynthesizer.playClickSound();
          onClose();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-sm)',
              background: isDeposit
                ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isDeposit ? <PlusCircle size={18} /> : <MinusCircle size={18} />}
          </div>
          <span style={{ fontSize: '1.125rem', fontWeight: 600 }}>
            {isDeposit ? 'ฝากเงินเข้าเป้าหมาย' : 'ถอนเงินจากเป้าหมาย'}
          </span>
        </div>
      }
      maxWidth="460px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {errorMsg && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: 'var(--color-danger)',
              fontSize: '0.875rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Goal Summary Box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.875rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
            border: '1px solid var(--border-card)',
          }}
        >
          <CategoryIcon icon={goal.icon || 'PiggyBank'} name={goal.name} color={goal.color || '#10b981'} size={34} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4
              style={{
                fontSize: '0.9375rem',
                fontWeight: 600,
                margin: 0,
                color: 'var(--text-main)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {goal.name}
            </h4>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
              ยอดสะสมปัจจุบัน: <strong style={{ color: 'var(--text-main)' }}>฿{current.toLocaleString()}</strong> /
              เป้าหมาย ฿{target.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Amount Input */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            {isDeposit ? 'จำนวนเงินที่ต้องการฝาก (บาท)' : 'จำนวนเงินที่ต้องการถอน (บาท)'}{' '}
            <span style={{ color: 'var(--color-danger)' }}>*</span>
          </label>
          <div style={{ position: 'relative' }}>
            <span
              style={{
                position: 'absolute',
                left: '0.875rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                fontWeight: 600,
              }}
            >
              ฿
            </span>
            <input
              type="number"
              min="0.01"
              step="any"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
              className="input-field"
              style={{
                width: '100%',
                padding: '0.625rem 0.875rem 0.625rem 2.25rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-input, transparent)',
                color: 'var(--text-main)',
                fontSize: '1.25rem',
                fontWeight: 700,
              }}
            />
          </div>
        </div>

        {/* Quick Amount Buttons */}
        <div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.375rem' }}>
            เพิ่มจำนวนเงินด่วน:
          </span>
          <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => handleQuickAdd(amt)}
                style={{
                  padding: '0.3rem 0.625rem',
                  borderRadius: 'var(--radius-pill)',
                  border: '1px solid var(--border-card)',
                  backgroundColor: 'var(--bg-surface-elevated, transparent)',
                  color: 'var(--text-main)',
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                +{amt.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        {/* Projected Balance Preview */}
        {parsedAmount > 0 && (
          <div
            style={{
              padding: '0.625rem 0.875rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: isDeposit ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)',
              border: `1px solid ${isDeposit ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)'}`,
              fontSize: '0.8125rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>ยอดเงินสะสมหลังทำรายการ:</span>
            <strong
              style={{
                fontSize: '0.9375rem',
                color: isDeposit ? 'var(--color-success)' : 'var(--color-warning)',
              }}
            >
              ฿{projectedBalance.toLocaleString()}
            </strong>
          </div>
        )}

        {/* Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '1rem',
          }}
        >
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            ยกเลิก
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || parsedAmount <= 0}
            style={{
              backgroundColor: isDeposit ? 'var(--color-success)' : 'var(--color-warning)',
            }}
          >
            {isSubmitting ? 'กำลังดำเนินการ...' : isDeposit ? 'ยืนยันการฝากเงิน' : 'ยืนยันการถอนเงิน'}
          </Button>
        </div>
      </form>
      <ConfettiEffect active={showConfetti} />
    </Modal>
  );
};
