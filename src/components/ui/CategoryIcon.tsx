'use client';

import React from 'react';
import {
  Wallet,
  Store,
  Gift,
  TrendingUp,
  PlusCircle,
  Utensils,
  Car,
  Home,
  ShoppingBag,
  HeartPulse,
  GraduationCap,
  Gamepad2,
  MoreHorizontal,
  Coffee,
  Briefcase,
  Plane,
  Tv,
  Book,
  Smartphone,
  Tag,
  Folder,
  DollarSign,
  Receipt,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Wallet,
  Store,
  Gift,
  TrendingUp,
  PlusCircle,
  Utensils,
  Car,
  Home,
  ShoppingBag,
  HeartPulse,
  GraduationCap,
  Gamepad2,
  MoreHorizontal,
  Coffee,
  Briefcase,
  Plane,
  Tv,
  Book,
  Smartphone,
  Tag,
  Folder,
  DollarSign,
  Receipt,
};

const LUCIDE_TO_EMOJI: Record<string, string> = {
  Wallet: '💰',
  Store: '🏪',
  Gift: '🎁',
  TrendingUp: '📈',
  PlusCircle: '➕',
  Utensils: '🍽️',
  Car: '🚗',
  Home: '🏠',
  ShoppingBag: '🛍️',
  HeartPulse: '🏥',
  GraduationCap: '🎓',
  Gamepad2: '🎮',
  MoreHorizontal: '📦',
  Coffee: '☕',
  Briefcase: '💼',
  Plane: '✈️',
  Tv: '📺',
  Book: '📚',
  Smartphone: '📱',
  Tag: '🏷️',
  Folder: '📁',
  DollarSign: '💵',
  Receipt: '🧾',
};

/**
 * Returns a fallback emoji for select options or text-only contexts
 */
export function getCategoryEmoji(icon: string): string {
  if (!icon) return '📁';
  if (LUCIDE_TO_EMOJI[icon]) {
    return LUCIDE_TO_EMOJI[icon];
  }
  // If it's already an emoji (non-ASCII)
  if (/[^\u0000-\u007F]/.test(icon) || icon.length <= 3) {
    return icon;
  }
  return '📁';
}

export interface CategoryIconProps {
  icon: string;
  name?: string;
  size?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  icon,
  size = 20,
  color,
  className = '',
  style,
}) => {
  if (!icon) {
    return <Tag size={size} color={color} className={className} style={style} />;
  }

  // 1. Check if icon is a registered Lucide icon name
  const LucideComp = ICON_MAP[icon];
  if (LucideComp) {
    return <LucideComp size={size} color={color} className={className} style={style} />;
  }

  // 2. Check if icon is an emoji (typically 1-2 code points or non-ASCII)
  const isEmoji = /[^\u0000-\u007F]/.test(icon) || icon.length <= 3;
  if (isEmoji) {
    return (
      <span
        className={className}
        style={{
          fontSize: `${size}px`,
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
      >
        {icon}
      </span>
    );
  }

  // 3. Fallback
  return <Tag size={size} color={color} className={className} style={style} />;
};

export default CategoryIcon;
