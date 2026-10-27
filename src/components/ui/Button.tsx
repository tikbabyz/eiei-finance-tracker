'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'success' | 'outline' | 'ghost' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
  'data-testid'?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  children,
  className = '',
  disabled,
  'data-testid': testId,
  style,
  ...props
}) => {
  // Base button styles
  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    fontWeight: 500,
    borderRadius: 'var(--radius-md)',
    transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
    cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
    opacity: disabled || isLoading ? 0.65 : 1,
    whiteSpace: 'nowrap',
    userSelect: 'none',
    boxSizing: 'border-box',
    border: '1px solid transparent',
  };

  // Size variations
  const sizeStyles: Record<string, React.CSSProperties> = {
    sm: {
      padding: '0.375rem 0.75rem',
      fontSize: '0.8125rem',
      height: '32px',
    },
    md: {
      padding: '0.5rem 1rem',
      fontSize: '0.9375rem',
      height: '40px',
    },
    lg: {
      padding: '0.625rem 1.375rem',
      fontSize: '1rem',
      height: '48px',
    },
  };

  // Variant variations
  const variantStyles: Record<string, React.CSSProperties> = {
    primary: {
      background: 'var(--color-primary-gradient)',
      color: '#ffffff',
      boxShadow: 'var(--shadow-sm)',
    },
    danger: {
      background: 'var(--color-expense-gradient)',
      color: '#ffffff',
      boxShadow: 'var(--shadow-sm)',
    },
    success: {
      background: 'var(--color-income-gradient)',
      color: '#ffffff',
      boxShadow: 'var(--shadow-sm)',
    },
    secondary: {
      background: 'var(--bg-card)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border-card)',
    },
    outline: {
      background: 'transparent',
      color: 'var(--color-primary)',
      border: '1px solid var(--color-primary)',
    },
    ghost: {
      background: 'transparent',
      color: 'var(--text-secondary)',
      border: '1px solid transparent',
    },
  };

  const combinedStyle: React.CSSProperties = {
    ...baseStyle,
    ...sizeStyles[size],
    ...variantStyles[variant],
    ...style,
  };

  return (
    <button
      style={combinedStyle}
      disabled={disabled || isLoading}
      data-testid={testId}
      className={`btn-custom ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 size={size === 'sm' ? 14 : size === 'lg' ? 20 : 16} className="animate-spin" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
};

export default Button;
