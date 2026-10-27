'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { ToastMessage } from '../../types/storage';

export interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const { id, type, message } = toast;

  const typeConfig = {
    success: {
      icon: <CheckCircle2 size={18} color="var(--color-income)" />,
      border: 'var(--color-income-border)',
      bg: 'var(--bg-card)',
    },
    error: {
      icon: <AlertCircle size={18} color="var(--color-expense)" />,
      border: 'var(--color-expense-border)',
      bg: 'var(--bg-card)',
    },
    warning: {
      icon: <AlertTriangle size={18} color="var(--color-warning)" />,
      border: 'rgba(245, 158, 11, 0.3)',
      bg: 'var(--bg-card)',
    },
    info: {
      icon: <Info size={18} color="var(--color-primary)" />,
      border: 'rgba(99, 102, 241, 0.3)',
      bg: 'var(--bg-card)',
    },
  };

  const config = typeConfig[type] || typeConfig.info;

  return (
    <div
      role="alert"
      className="glass-card animate-slide-in"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.875rem 1.125rem',
        borderRadius: 'var(--radius-md)',
        border: `1px solid ${config.border}`,
        backgroundColor: config.bg,
        boxShadow: 'var(--shadow-lg)',
        minWidth: '280px',
        maxWidth: '420px',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ flexShrink: 0 }}>{config.icon}</div>
      <div style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
        {message}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Dismiss notification"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '24px',
          height: '24px',
          borderRadius: 'var(--radius-pill)',
          color: 'var(--text-muted)',
          flexShrink: 0,
          cursor: 'pointer',
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
};

export default Toast;
