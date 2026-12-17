'use client';

import React from 'react';
import {
  Utensils,
  Car,
  Home,
  ShoppingBag,
  Film,
  HeartPulse,
  GraduationCap,
  CreditCard,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Wallet,
  Sparkles,
  Zap,
  Phone,
  Shield,
  Plane,
  Coffee,
  Dumbbell,
  Users,
  CheckSquare,
  Calendar,
  Tag,
  MoreHorizontal,
  Store,
  PlusCircle,
  Gamepad2,
  Tv,
  Book,
  Smartphone,
  Folder,
  DollarSign,
  Receipt,
  PiggyBank,
  Landmark,
  Heart,
  Music,
  PawPrint,
  Wrench,
  Bus,
  Fuel,
  Wifi,
  Baby,
  Pill,
  Scissors,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Car,
  Home,
  ShoppingBag,
  Film,
  HeartPulse,
  GraduationCap,
  CreditCard,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Wallet,
  Sparkles,
  Zap,
  Phone,
  Shield,
  Plane,
  Coffee,
  Dumbbell,
  Users,
  CheckSquare,
  Calendar,
  Tag,
  MoreHorizontal,
  Store,
  PlusCircle,
  Gamepad2,
  Tv,
  Book,
  Smartphone,
  Folder,
  DollarSign,
  Receipt,
  PiggyBank,
  Landmark,
  Heart,
  Music,
  PawPrint,
  Wrench,
  Bus,
  Fuel,
  Wifi,
  Baby,
  Pill,
  Scissors,
};

export const AVAILABLE_LUCIDE_ICONS = [
  'Utensils',
  'Coffee',
  'Car',
  'Bus',
  'Fuel',
  'Home',
  'Zap',
  'Wifi',
  'Phone',
  'Smartphone',
  'ShoppingBag',
  'Film',
  'Gamepad2',
  'Tv',
  'Music',
  'HeartPulse',
  'Pill',
  'Dumbbell',
  'GraduationCap',
  'Book',
  'CreditCard',
  'Landmark',
  'PiggyBank',
  'Wallet',
  'Briefcase',
  'Laptop',
  'Store',
  'TrendingUp',
  'DollarSign',
  'Receipt',
  'Gift',
  'Sparkles',
  'Shield',
  'Plane',
  'Users',
  'Heart',
  'Baby',
  'PawPrint',
  'Wrench',
  'Scissors',
  'CheckSquare',
  'Calendar',
  'PlusCircle',
  'Folder',
  'Tag',
  'MoreHorizontal',
] as const;

export type AvailableLucideIconName = (typeof AVAILABLE_LUCIDE_ICONS)[number];

const LUCIDE_TO_EMOJI: Record<string, string> = {
  Utensils: '🍽️',
  Coffee: '☕',
  Car: '🚗',
  Bus: '🚌',
  Fuel: '⛽',
  Home: '🏠',
  Zap: '⚡',
  Wifi: '📶',
  Phone: '📞',
  Smartphone: '📱',
  ShoppingBag: '🛍️',
  Film: '🎬',
  Gamepad2: '🎮',
  Tv: '📺',
  Music: '🎵',
  HeartPulse: '🏥',
  Pill: '💊',
  Dumbbell: '🏋️',
  GraduationCap: '🎓',
  Book: '📚',
  CreditCard: '💳',
  Landmark: '🏦',
  PiggyBank: '🐷',
  Wallet: '💰',
  Briefcase: '💼',
  Laptop: '💻',
  Store: '🏪',
  TrendingUp: '📈',
  DollarSign: '💵',
  Receipt: '🧾',
  Gift: '🎁',
  Sparkles: '✨',
  Shield: '🛡️',
  Plane: '✈️',
  Users: '👥',
  Heart: '❤️',
  Baby: '👶',
  PawPrint: '🐾',
  Wrench: '🔧',
  Scissors: '✂️',
  CheckSquare: '✅',
  Calendar: '📅',
  PlusCircle: '➕',
  Folder: '📁',
  Tag: '🏷️',
  MoreHorizontal: '📦',
};

/**
 * Returns a fallback emoji for native <select> options or plain-text contexts.
 */
export function getCategoryEmoji(icon: string): string {
  if (!icon) return '📁';
  if (LUCIDE_TO_EMOJI[icon]) {
    return LUCIDE_TO_EMOJI[icon];
  }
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
    return <Tag size={size} color={color} className={className} style={style} aria-hidden="true" />;
  }

  // 1. Registered Lucide icon name
  const LucideComp = ICON_MAP[icon];
  if (LucideComp) {
    return (
      <LucideComp
        size={size}
        color={color}
        className={className}
        style={style}
        aria-hidden="true"
      />
    );
  }

  // 2. Emoji fallback (non-ASCII or short symbol)
  const isEmoji = /[^\u0000-\u007F]/.test(icon) || icon.length <= 3;
  if (isEmoji) {
    return (
      <span
        aria-hidden="true"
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

  // 3. Default tag icon fallback
  return <Tag size={size} color={color} className={className} style={style} aria-hidden="true" />;
};

export default CategoryIcon;
