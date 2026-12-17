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
      icon: <CheckCircle2 size={18} color="var(--color-income)" aria-hidden="true" />,
      border: 'var(--color-income-border)',
    },
    error: {
      icon: <AlertCircle size={18} color="var(--color-expense)" aria-hidden="true" />,
      border: 'var(--color-expense-border)',
    },
    warning: {
      icon: <AlertTriangle size={18} color="var(--color-warning)" aria-hidden="true" />,
      border: 'var(--color-warning-border)',
    },
    info: {
      icon: <Info size={18} color="var(--color-info)" aria-hidden="true" />,
      border: 'var(--color-info-border)',
    },
  };

  const config = typeConfig[type] || typeConfig.info;

  return (
    <div
      role="status"
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      className="toast-item animate-slide-in"
      style={{
        borderColor: config.border,
      }}
    >
      <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{config.icon}</div>
      <div
        style={{
          flex: 1,
          fontSize: '0.875rem',
          color: 'var(--text-primary)',
          lineHeight: 1.4,
          wordBreak: 'break-word',
        }}
      >
        {message}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="ปิดการแจ้งเตือน"
        className="icon-btn-ghost"
        style={{ width: '26px', height: '26px' }}
      >
        <X size={15} />
      </button>
    </div>
  );
};

export default Toast;
