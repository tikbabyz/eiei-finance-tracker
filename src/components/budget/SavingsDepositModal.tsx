'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, PlusCircle, MinusCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SavingsGoal } from '../../types/savingsGoal';
import { DEFAULT_BOOK_ID } from '../../types/book';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';
import { calculateBookCurrentBalance } from '../../services/analytics/WalletBalanceEngine';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { ConfettiEffect } from '../ui/ConfettiEffect';
import { useTranslation } from '../../i18n/useTranslation';

export interface SavingsDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal: SavingsGoal | null;
  mode: 'deposit' | 'withdraw';
  initialAmount?: number;
}

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000] as const;

interface SavingsDepositFormProps {
  goal: SavingsGoal;
  mode: 'deposit' | 'withdraw';
  initialAmount?: number;
  onClose: () => void;
  onDeposit: ReturnType<typeof useFinance>['depositSavingsGoal'];
  onWithdraw: ReturnType<typeof useFinance>['withdrawSavingsGoal'];
  onTriggerConfetti: () => void;
}

const SavingsDepositForm: React.FC<SavingsDepositFormProps> = ({
  goal,
  mode,
  initialAmount,
  onClose,
  onDeposit,
  onWithdraw,
  onTriggerConfetti,
}) => {
  const { books, activeBookId, transactions } = useFinance();
  const { bi, locale, tBook } = useTranslation();
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';
  const [amount, setAmount] = useState<string>(() =>
    initialAmount && initialAmount > 0 ? String(initialAmount) : ''
  );
  const [linkToBook, setLinkToBook] = useState<boolean>(true);
  const [selectedBookId, setSelectedBookId] = useState<string>(() => {
    if (activeBookId !== 'all' && books.some((b) => b.id === activeBookId)) {
      return activeBookId;
    }
    return books[0]?.id ?? DEFAULT_BOOK_ID;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [celebrationInfo, setCelebrationInfo] = useState<{
    depositedAmount: number;
    reachedTarget: boolean;
    newBalance: number;
  } | null>(null);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up timer safely on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const isDeposit = mode === 'deposit';
  const current = goal.currentAmount;
  const target = goal.targetAmount;
  const parsedAmount = Number.parseFloat(amount) || 0;
  const projectedBalance = isDeposit
    ? current + parsedAmount
    : Math.max(0, current - parsedAmount);

  const handleQuickAdd = (value: number) => {
    SoundSynthesizer.playClickSound();
    const nextVal = (Number.parseFloat(amount) || 0) + value;
    setAmount(String(nextVal));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const val = Number.parseFloat(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg(bi('กรุณาระบุจำนวนเงินที่มากกว่า 0', 'Please enter an amount greater than 0'));
      return;
    }

    if (!isDeposit && val > current) {
      setErrorMsg(
        bi(
          `ไม่สามารถถอนเงินเกินยอดสะสมปัจจุบัน (฿${current.toLocaleString('th-TH')}) ได้`,
          `Cannot withdraw more than current balance (฿${current.toLocaleString('en-US')})`
        )
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isDeposit) {
        const success = await onDeposit(goal.id, val, {
          deductFromBook: linkToBook,
          bookId: selectedBookId,
        });
        if (success) {
          const nextBalance = current + val;
          const reachedTarget = nextBalance >= target;
          if (reachedTarget) {
            SoundSynthesizer.playCelebrationSound();
          } else {
            SoundSynthesizer.playCoinSound();
          }
          onTriggerConfetti();
          setCelebrationInfo({
            depositedAmount: val,
            reachedTarget,
            newBalance: nextBalance,
          });
          // Keep celebration state visible cleanly so confetti never unmounts mid-burst
          closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            onClose();
          }, 1300);
        }
      } else {
        const success = await onWithdraw(goal.id, val, {
          refundToBook: linkToBook,
          bookId: selectedBookId,
        });
        if (success) {
          SoundSynthesizer.playClickSound();
          onClose();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (celebrationInfo) {
    return (
      <div
        style={{
          padding: '1.5rem 0.5rem',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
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
          {celebrationInfo.reachedTarget ? <Sparkles size={28} /> : <CheckCircle2 size={28} />}
        </div>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          {celebrationInfo.reachedTarget
            ? bi(
                `ยินดีด้วย! บรรลุเป้าหมาย "${goal.name}" แล้ว`,
                `Congratulations! Goal "${goal.name}" reached!`
              )
            : bi(
                `ฝากเงินออมสำเร็จ +฿${celebrationInfo.depositedAmount.toLocaleString('th-TH')}`,
                `Deposited +฿${celebrationInfo.depositedAmount.toLocaleString('en-US')}`
              )}
        </h3>
        <p className="stat-number" style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
          {bi('ยอดสะสมล่าสุด:', 'Updated balance:')}{' '}
          <strong>฿{celebrationInfo.newBalance.toLocaleString(numLocale)}</strong> / ฿
          {target.toLocaleString(numLocale)}
        </p>
        <Button variant="secondary" size="sm" onClick={onClose}>
          {bi('ปิดหน้าต่าง', 'Close')}
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
    >
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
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
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: `color-mix(in srgb, ${goal.color || 'var(--color-income)'} 15%, transparent)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <CategoryIcon
            icon={goal.icon || 'PiggyBank'}
            name={goal.name}
            color={goal.color || 'var(--color-income)'}
            size={20}
          />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h4
            style={{
              fontSize: '0.9375rem',
              fontWeight: 600,
              margin: 0,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {goal.name}
          </h4>
          <div className="stat-number" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {bi('ยอดสะสมปัจจุบัน:', 'Current:')}{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              ฿{current.toLocaleString(numLocale)}
            </strong>{' '}
            / {bi('เป้าหมาย', 'Target')} ฿{target.toLocaleString(numLocale)}
          </div>
        </div>
      </div>

      {/* Amount Input */}
      <div>
        <label
          htmlFor="deposit-amount"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.375rem' }}
        >
          {isDeposit
            ? bi('จำนวนเงินที่ต้องการฝาก (บาท)', 'Deposit Amount (THB)')
            : bi('จำนวนเงินที่ต้องการถอน (บาท)', 'Withdraw Amount (THB)')}{' '}
          <span style={{ color: 'var(--color-expense)' }}>*</span>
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
              pointerEvents: 'none',
            }}
          >
            ฿
          </span>
          <input
            id="deposit-amount"
            type="number"
            min="0.01"
            step="any"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            autoFocus
            className="input-field stat-number"
            style={{ paddingLeft: '2.1rem', fontSize: '1.2rem', fontWeight: 700 }}
          />
        </div>
      </div>

      {/* Quick Amount Buttons */}
      <div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>
          {bi('เพิ่มจำนวนเงินด่วน:', 'Quick add:')}
        </span>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleQuickAdd(amt)}
              className="stat-number"
              style={{
                padding: '0.35rem 0.65rem',
                borderRadius: 'var(--radius-pill)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface-2)',
                color: 'var(--text-primary)',
                fontSize: '0.8125rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              +{amt.toLocaleString(numLocale)}
            </button>
          ))}
        </div>
      </div>

      {/* Deduct / Refund Spending Book Link */}
      <div
        style={{
          padding: '0.72rem 0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            cursor: 'pointer',
            fontSize: '0.84rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
          }}
        >
          <input
            type="checkbox"
            checked={linkToBook}
            onChange={(e) => {
              SoundSynthesizer.playClickSound();
              setLinkToBook(e.target.checked);
            }}
            style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
          />
          <span>
            {isDeposit
              ? bi('หักจากสมุดบัญชีไว้ใช้ (บันทึกหมวดออมเงิน)', 'Deduct from spending book (log as Savings)')
              : bi('โอนคืนเข้าสมุดบัญชีไว้ใช้', 'Refund back to spending book')}
          </span>
        </label>

        {linkToBook && books.length > 0 && (
          <div className="no-scrollbar" style={{ display: 'flex', gap: '0.38rem', overflowX: 'auto' }}>
            {books.map((book) => {
              const isSelected = book.id === selectedBookId;
              const bookBal = calculateBookCurrentBalance(transactions, book);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setSelectedBookId(book.id);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    padding: '0.28rem 0.62rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.74rem',
                    fontWeight: isSelected ? 700 : 500,
                    backgroundColor: isSelected ? `${book.color}22` : 'var(--bg-card)',
                    border: isSelected
                      ? `1.5px solid ${book.color}`
                      : '1px solid var(--border-color)',
                    color: isSelected ? book.color : 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {book.icon === 'BookOpen' ? (
                    <BookOpen size={12} color={book.color} aria-hidden="true" />
                  ) : (
                    <CategoryIcon icon={book.icon} size={12} color={book.color} />
                  )}
                  <span>{tBook(book)}</span>
                  <span className="stat-number" style={{ opacity: 0.78, fontSize: '0.68rem' }}>
                    (฿{Math.round(bookBal).toLocaleString(numLocale)})
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Projected Balance Preview */}
      {parsedAmount > 0 && (
        <div
          style={{
            padding: '0.65rem 0.875rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: isDeposit ? 'var(--color-income-bg)' : 'var(--color-warning-bg)',
            border: `1px solid ${isDeposit ? 'var(--color-income-border)' : 'var(--color-warning-border)'}`,
            fontSize: '0.8125rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>
            {bi('ยอดเงินสะสมหลังทำรายการ:', 'Balance after transaction:')}
          </span>
          <strong
            className="stat-number"
            style={{
              fontSize: '0.95rem',
              color: isDeposit ? 'var(--color-income)' : 'var(--color-warning)',
            }}
          >
            ฿{projectedBalance.toLocaleString(numLocale)}
          </strong>
        </div>
      )}

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.9rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          {bi('ยกเลิก', 'Cancel')}
        </Button>
        <Button
          type="submit"
          variant={isDeposit ? 'success' : 'secondary'}
          isLoading={isSubmitting}
          disabled={parsedAmount <= 0}
        >
          {isDeposit ? bi('ยืนยันการฝากเงิน', 'Confirm Deposit') : bi('ยืนยันการถอนเงิน', 'Confirm Withdrawal')}
        </Button>
      </div>
    </form>
  );
};

export const SavingsDepositModal: React.FC<SavingsDepositModalProps> = ({
  isOpen,
  onClose,
  goal,
  mode,
  initialAmount,
}) => {
  const { depositSavingsGoal, withdrawSavingsGoal } = useFinance();
  const { bi } = useTranslation();
  const [showConfetti, setShowConfetti] = useState(false);

  const isDeposit = mode === 'deposit';

  return (
    <>
      <Modal
        isOpen={isOpen && Boolean(goal)}
        onClose={onClose}
        maxWidth="460px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: isDeposit ? 'var(--color-income-bg)' : 'var(--color-warning-bg)',
                color: isDeposit ? 'var(--color-income)' : 'var(--color-warning)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isDeposit ? <PlusCircle size={18} /> : <MinusCircle size={18} />}
            </div>
            <span>
              {isDeposit ? bi('ฝากเงินเข้าเป้าหมาย', 'Deposit to Goal') : bi('ถอนเงินจากเป้าหมาย', 'Withdraw from Goal')}
            </span>
          </div>
        }
      >
        {isOpen && goal && (
          <SavingsDepositForm
            key={`${goal.id}-${mode}-${goal.updatedAt}-${initialAmount ?? ''}`}
            goal={goal}
            mode={mode}
            initialAmount={initialAmount}
            onClose={onClose}
            onDeposit={depositSavingsGoal}
            onWithdraw={withdrawSavingsGoal}
            onTriggerConfetti={() => setShowConfetti(true)}
          />
        )}
      </Modal>

      {/* Rendered outside Modal so confetti burst finishes smoothly without abrupt unmounting */}
      <ConfettiEffect
        active={showConfetti}
        duration={1500}
        onComplete={() => setShowConfetti(false)}
      />
    </>
  );
};

export default SavingsDepositModal;
