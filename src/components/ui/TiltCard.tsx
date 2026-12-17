'use client';

import React from 'react';

export interface TiltCardProps {
  children: React.ReactNode;
  /** Retained for backward compatibility; calm fintech mode avoids aggressive 3D distortion */
  maxTilt?: number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  /** Retained for backward compatibility; calm fintech mode avoids harsh specular glare bleed */
  glare?: boolean;
}

export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = '',
  style,
  onClick,
}) => {
  const isInteractive = typeof onClick === 'function';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className={`fintech-card-tilt ${isInteractive ? 'fintech-card-interactive' : ''} ${className}`.trim()}
      onClick={onClick}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      style={style}
    >
      {children}
    </div>
  );
};

export default TiltCard;
