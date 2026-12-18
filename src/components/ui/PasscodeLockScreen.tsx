'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { LoginResult } from '../../services/sync/CloudSyncService';
import { Button } from './Button';
import { MochiSticker } from '../planner/MochiStickers';

export interface PasscodeLockScreenProps {
  onUnlock?: (passcode: string) => Promise<LoginResult>;
}

export const PasscodeLockScreen: React.FC<PasscodeLockScreenProps> = ({ onUnlock }) => {
  const { unlockWithPasscode, authStatus } = useFinance();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [retrySeconds, setRetrySeconds] = useState<number>(0);

  // Focus passcode input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Live 1-second rate-limit countdown when server responds 429
  useEffect(() => {
    if (retrySeconds <= 0) return;

    const timer = window.setInterval(() => {
      setRetrySeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [retrySeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || retrySeconds > 0) return;

    const trimmed = passcode.trim();
    if (!trimmed) {
      setErrorMsg('กรุณากรอกรหัสผ่านก่อนดำเนินการต่อ');
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const handler = onUnlock ?? unlockWithPasscode;
      const res = await handler(trimmed);

      if (res.ok) {
        setPasscode('');
        setRemainingAttempts(null);
        setRetrySeconds(0);
        return;
      }

      if (res.status === 429 && typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setRetrySeconds(Math.ceil(res.retryAfterSeconds));
        setErrorMsg(res.error || 'ลองรหัสผ่านผิดเกินจำนวนครั้งที่กำหนด กรุณารอสักครู่แล้วลองใหม่');
      } else {
        setErrorMsg(res.error || 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      }

      if (typeof res.remainingAttempts === 'number') {
        setRemainingAttempts(res.remainingAttempts);
      } else {
        setRemainingAttempts(null);
      }

      setPasscode('');
      inputRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLockedOut = retrySeconds > 0;

  return (
    <div
      data-testid="passcode-lock-screen"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem 1rem',
        backgroundColor: 'var(--surface-0)',
        backgroundImage: 'var(--page-ambient-glow)',
      }}
    >
      <div
        className="fintech-card animate-scale-in"
        style={{
          width: '100%',
          maxWidth: '430px',
          padding: '2.15rem 1.85rem',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Brand Emblem */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            marginBottom: '1.75rem',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '80px',
              height: '80px',
              borderRadius: '24px',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '2px solid var(--accent-primary-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-rose)',
              marginBottom: '1.05rem',
            }}
          >
            <MochiSticker id="mochi_bear" size={56} decorative />
            <span
              style={{
                position: 'absolute',
                right: '-5px',
                bottom: '-5px',
                width: '26px',
                height: '26px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--bg-card)',
                border: '1.5px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={13} aria-hidden="true" />
            </span>
          </div>

          <h1
            style={{
              fontSize: '1.375rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: '0.35rem',
            }}
          >
            CPK Finance
          </h1>
          <p
            style={{
              fontSize: '0.875rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            กรุณากรอกรหัสผ่านเพื่อเข้าถึงข้อมูลการเงินและแผนชีวิตของคุณ
          </p>
        </div>

        {/* Auth Misconfigured Alert */}
        {authStatus.authMisconfigured && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.75rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid var(--color-warning-border)',
              color: 'var(--color-warning)',
              fontSize: '0.8125rem',
              lineHeight: 1.45,
              marginBottom: '1.25rem',
            }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>
              ระบบยืนยันตัวตนบนเซิร์ฟเวอร์ยังตั้งค่าไม่สมบูรณ์ กรุณาตรวจสอบค่าตัวแปรสภาพแวดล้อม{' '}
              <code>APP_PASSCODE</code> และ <code>AUTH_SECRET</code>
            </span>
          </div>
        )}

        {/* Unlock Form */}
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label htmlFor={inputId} className="form-label">
              รหัสผ่าน (Passcode)
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <KeyRound
                size={16}
                color="var(--text-muted)"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '0.875rem',
                  pointerEvents: 'none',
                }}
              />
              <input
                ref={inputRef}
                id={inputId}
                type={showPasscode ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (errorMsg && !isLockedOut) setErrorMsg(null);
                }}
                placeholder="กรอกรหัสผ่าน..."
                autoComplete="current-password"
                disabled={isSubmitting || isLockedOut}
                className="input-field"
                data-testid="passcode-input"
                style={{
                  paddingLeft: '2.5rem',
                  paddingRight: '2.75rem',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPasscode((prev) => !prev)}
                aria-label={showPasscode ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="icon-btn-ghost"
                disabled={isSubmitting}
                style={{
                  position: 'absolute',
                  right: '0.375rem',
                }}
              >
                {showPasscode ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Error & Rate-limit Feedback */}
          {(errorMsg || isLockedOut) && (
            <div
              role="alert"
              data-testid="passcode-error"
              style={{
                padding: '0.7rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-expense-bg)',
                border: '1px solid var(--color-expense-border)',
                color: 'var(--color-expense)',
                fontSize: '0.825rem',
                lineHeight: 1.45,
                marginBottom: '1rem',
              }}
            >
              <div>{errorMsg || 'ลองรหัสผ่านผิดหลายครั้ง กรุณารอสักครู่'}</div>
              {isLockedOut && (
                <div style={{ marginTop: '0.25rem', fontWeight: 600 }} className="stat-number">
                  สามารถลองใหม่ได้ในอีก {retrySeconds} วินาที
                </div>
              )}
              {!isLockedOut && remainingAttempts !== null && remainingAttempts > 0 && (
                <div style={{ marginTop: '0.2rem', opacity: 0.9 }}>
                  เหลือโอกาสลองอีก {remainingAttempts} ครั้ง
                </div>
              )}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            disabled={isSubmitting || isLockedOut || !passcode.trim()}
            icon={<Lock size={16} />}
            data-testid="passcode-submit"
            style={{ width: '100%' }}
          >
            {isLockedOut
              ? `รอปลดล็อก (${retrySeconds} วินาที)`
              : isSubmitting
                ? 'กำลังตรวจสอบ...'
                : 'ปลดล็อกเข้าใช้งาน'}
          </Button>
        </form>

        <p
          style={{
            marginTop: '1.25rem',
            textAlign: 'center',
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
          }}
        >
          การเชื่อมต่อและเซสชันของคุณถูกป้องกันด้วยคุกกี้แบบเข้ารหัส
        </p>
      </div>
    </div>
  );
};

export default PasscodeLockScreen;
