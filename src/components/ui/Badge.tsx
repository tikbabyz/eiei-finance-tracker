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
  color = '#6366f1',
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
    gap: '0.375rem',
    borderRadius: 'var(--radius-pill)',
    fontWeight: 500,
    fontSize: isSm ? '0.75rem' : '0.8125rem',
    padding: isSm ? '0.2rem 0.55rem' : '0.3rem 0.75rem',
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
    transition: 'all 0.15s ease',
    ...style,
  };

  let dynamicStyle: React.CSSProperties = {};

  if (variant === 'filled') {
    dynamicStyle = {
      backgroundColor: color,
      color: '#ffffff',
    };
  } else if (variant === 'outline') {
    dynamicStyle = {
      backgroundColor: 'transparent',
      borderColor: color,
      borderWidth: '1px',
      borderStyle: 'solid',
      color: color,
    };
  } else {
    // Subtle / default: soft tint background, strong text
    dynamicStyle = {
      backgroundColor: `${color}18`, // ~10% opacity in hex
      color: color,
      border: `1px solid ${color}35`,
    };
  }

  return (
    <span
      data-testid={testId}
      className={`badge-pill ${className}`}
      style={{ ...baseStyle, ...dynamicStyle }}
    >
      {icon && <CategoryIcon icon={icon} size={isSm ? 13 : 15} color={color} />}
      <span>{label}</span>
    </span>
  );
};


export default Badge;
