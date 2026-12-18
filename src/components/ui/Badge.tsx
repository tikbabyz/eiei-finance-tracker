'use client';

import React from 'react';
import { CategoryIcon } from './CategoryIcon';

export interface BadgeProps {
  label: string;
  color?: string;
  icon?: string;
  size?: 'sm' | 'md';
  variant?: 'filled' | 'subtle' | 'outline';
  className?: string;
  style?: React.CSSProperties;
  'data-testid'?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  color = 'var(--color-primary)',
  icon,
  size = 'md',
  variant = 'subtle',
  className = '',
  style,
  'data-testid': testId,
}) => {
  const isSm = size === 'sm';

  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    borderRadius: 'var(--radius-pill)',
    fontWeight: 600,
    fontSize: isSm ? '0.75rem' : '0.8125rem',
    padding: isSm ? '0.22rem 0.6rem' : '0.3rem 0.78rem',
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
  };

  let dynamicStyle: React.CSSProperties;
  let iconColor: string;
  const isPrimaryToken =
    color === 'var(--color-primary)' || color === 'var(--accent-primary)';

  if (variant === 'filled') {
    const filledTextColor = isPrimaryToken ? 'var(--text-on-primary)' : '#ffffff';
    dynamicStyle = {
      backgroundColor: color,
      color: filledTextColor,
      border: '1px solid transparent',
    };
    iconColor = filledTextColor;
  } else if (variant === 'outline') {
    dynamicStyle = {
      backgroundColor: 'transparent',
      borderColor: color,
      borderWidth: '1.25px',
      borderStyle: 'solid',
      color,
    };
    iconColor = color;
  } else {
    dynamicStyle = {
      backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
      color,
      border: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
    };
    iconColor = color;
  }

  return (
    <span
      data-testid={testId}
      className={`badge-pill ${className}`.trim()}
      style={{ ...baseStyle, ...dynamicStyle, ...style }}
    >
      {icon && <CategoryIcon icon={icon} size={isSm ? 13 : 15} color={iconColor} />}
      <span>{label}</span>
    </span>
  );
};

export default Badge;
