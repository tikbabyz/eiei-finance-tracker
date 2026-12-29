'use client';

import React from 'react';
import { CategoryIcon } from '../ui/CategoryIcon';
import {
  EXTRA_GOAL_ILLUSTRATION_KEYS,
  ExtraGoalIllustrationKey,
  renderExtraGoalIllustrationSvg,
} from './GoalIllustrationExtra';

const CORE_GOAL_ILLUSTRATION_KEYS = [
  'PiggyBank',
  'Shield',
  'Home',
  'Car',
  'Plane',
  'GraduationCap',
  'Laptop',
  'Smartphone',
  'Heart',
  'Gift',
  'Sparkles',
  'Wallet',
  'Landmark',
  'Briefcase',
  'TrendingUp',
  'Baby',
  'HeartPulse',
  'Calendar',
] as const;

export const GOAL_ILLUSTRATION_KEYS = [
  ...CORE_GOAL_ILLUSTRATION_KEYS,
  ...EXTRA_GOAL_ILLUSTRATION_KEYS,
] as const;

export type GoalIllustrationKey = (typeof GOAL_ILLUSTRATION_KEYS)[number];
export type GoalIllustrationGroup = 'finance' | 'travel' | 'fashion';

export interface GoalIllustrationMeta {
  key: GoalIllustrationKey;
  labelTh: string;
  labelEn: string;
  group: GoalIllustrationGroup;
}

export const GOAL_ILLUSTRATION_GROUP_TABS: ReadonlyArray<{
  key: 'all' | GoalIllustrationGroup;
  labelTh: string;
  labelEn: string;
}> = [
  { key: 'all', labelTh: 'ทั้งหมด', labelEn: 'All' },
  { key: 'finance', labelTh: 'การเงิน & บ้าน', labelEn: 'Finance & Home' },
  { key: 'travel', labelTh: 'เที่ยว & ชีวิต', labelEn: 'Travel & Life' },
  { key: 'fashion', labelTh: 'แฟชั่น & ไอที', labelEn: 'Fashion & Tech' },
];

export const GOAL_ILLUSTRATION_META: Record<GoalIllustrationKey, GoalIllustrationMeta> = {
  PiggyBank: { key: 'PiggyBank', labelTh: 'กระปุกออมสิน', labelEn: 'Piggy Bank', group: 'finance' },
  Shield: { key: 'Shield', labelTh: 'กองทุนฉุกเฉิน', labelEn: 'Emergency Fund', group: 'finance' },
  Home: { key: 'Home', labelTh: 'บ้าน / ที่อยู่อาศัย', labelEn: 'Home', group: 'finance' },
  Sofa: { key: 'Sofa', labelTh: 'แต่งห้อง / เฟอร์นิเจอร์', labelEn: 'Home Decor', group: 'finance' },
  GoldBar: { key: 'GoldBar', labelTh: 'ทองคำแท่ง', labelEn: 'Gold Bar', group: 'finance' },
  CoinJar: { key: 'CoinJar', labelTh: 'กองทุน / เงินปันผล', labelEn: 'Investment Jar', group: 'finance' },
  Wallet: { key: 'Wallet', labelTh: 'เงินสดสำรอง', labelEn: 'Cash Reserve', group: 'finance' },
  Landmark: { key: 'Landmark', labelTh: 'เงินฝากธนาคาร', labelEn: 'Bank Savings', group: 'finance' },
  TrendingUp: { key: 'TrendingUp', labelTh: 'พอร์ตลงทุน', labelEn: 'Portfolio', group: 'finance' },
  Briefcase: { key: 'Briefcase', labelTh: 'ทุนธุรกิจ', labelEn: 'Business', group: 'finance' },
  Car: { key: 'Car', labelTh: 'รถยนต์', labelEn: 'Car', group: 'travel' },
  Motorcycle: { key: 'Motorcycle', labelTh: 'มอเตอร์ไซค์', labelEn: 'Scooter', group: 'travel' },
  Plane: { key: 'Plane', labelTh: 'ตั๋วเครื่องบิน', labelEn: 'Flight', group: 'travel' },
  Suitcase: { key: 'Suitcase', labelTh: 'กระเป๋าเดินทาง', labelEn: 'Suitcase', group: 'travel' },
  Beach: { key: 'Beach', labelTh: 'ทริปทะเล', labelEn: 'Beach Trip', group: 'travel' },
  Ticket: { key: 'Ticket', labelTh: 'คอนเสิร์ต / อีเวนต์', labelEn: 'Concert Ticket', group: 'travel' },
  GraduationCap: { key: 'GraduationCap', labelTh: 'การศึกษา', labelEn: 'Education', group: 'travel' },
  Pet: { key: 'Pet', labelTh: 'สัตว์เลี้ยง', labelEn: 'Pet Care', group: 'travel' },
  Bike: { key: 'Bike', labelTh: 'จักรยาน / ฟิตเนส', labelEn: 'Fitness & Bike', group: 'travel' },
  Coffee: { key: 'Coffee', labelTh: 'คาเฟ่ / ของอร่อย', labelEn: 'Cafe & Dining', group: 'travel' },
  Baby: { key: 'Baby', labelTh: 'เพื่อลูกน้อย', labelEn: 'Baby & Family', group: 'travel' },
  HeartPulse: { key: 'HeartPulse', labelTh: 'สุขภาพ / ประกัน', labelEn: 'Health', group: 'travel' },
  Calendar: { key: 'Calendar', labelTh: 'เป้าหมายรายปี', labelEn: 'Annual Plan', group: 'travel' },
  Heart: { key: 'Heart', labelTh: 'ความรัก / ครอบครัว', labelEn: 'Love & Family', group: 'travel' },
  Handbag: { key: 'Handbag', labelTh: 'กระเป๋าแบรนด์เนม', labelEn: 'Designer Bag', group: 'fashion' },
  Camera: { key: 'Camera', labelTh: 'กล้องถ่ายรูป', labelEn: 'Camera', group: 'fashion' },
  Watch: { key: 'Watch', labelTh: 'นาฬิกา', labelEn: 'Watch', group: 'fashion' },
  Gamepad: { key: 'Gamepad', labelTh: 'เกมคอนโซล', labelEn: 'Gaming', group: 'fashion' },
  Beauty: { key: 'Beauty', labelTh: 'เครื่องสำอาง / สกินแคร์', labelEn: 'Beauty & Skincare', group: 'fashion' },
  Ring: { key: 'Ring', labelTh: 'แหวน / งานแต่ง', labelEn: 'Wedding Ring', group: 'fashion' },
  Diamond: { key: 'Diamond', labelTh: 'เพชร / ของสะสม', labelEn: 'Jewelry', group: 'fashion' },
  Laptop: { key: 'Laptop', labelTh: 'คอมพิวเตอร์ / โน้ตบุ๊ก', labelEn: 'Laptop', group: 'fashion' },
  Smartphone: { key: 'Smartphone', labelTh: 'สมาร์ทโฟน / แท็บเล็ต', labelEn: 'Smartphone', group: 'fashion' },
  Headphones: { key: 'Headphones', labelTh: 'หูฟัง / เครื่องเสียง', labelEn: 'Headphones', group: 'fashion' },
  Gift: { key: 'Gift', labelTh: 'ของขวัญ', labelEn: 'Gift', group: 'fashion' },
  Sparkles: { key: 'Sparkles', labelTh: 'ความฝันพิเศษ', labelEn: 'Dream Wish', group: 'fashion' },
};

const EXTRA_KEY_SET: ReadonlySet<string> = new Set<string>(EXTRA_GOAL_ILLUSTRATION_KEYS);

export function hasGoalIllustration(icon?: string): icon is GoalIllustrationKey {
  if (!icon) return false;
  return (GOAL_ILLUSTRATION_KEYS as readonly string[]).includes(icon);
}

export interface GoalIllustrationProps {
  icon?: string;
  size?: number;
  accentColor?: string;
  showHalo?: boolean;
  className?: string;
}

const STROKE = '#6e5868';

function renderIllustrationSvg(icon: GoalIllustrationKey, accent: string): React.ReactNode {
  if (EXTRA_KEY_SET.has(icon)) {
    return renderExtraGoalIllustrationSvg(icon as ExtraGoalIllustrationKey, accent);
  }

  switch (icon) {
    case 'Car':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Side mirrors */}
          <rect x="8" y="25" width="7" height="5" rx="2.5" fill="#e9b5c9" stroke={STROKE} strokeWidth="2.1" />
          <rect x="49" y="25" width="7" height="5" rx="2.5" fill="#e9b5c9" stroke={STROKE} strokeWidth="2.1" />
          {/* Cabin */}
          <path
            d="M17 28L21 15C22 12.8 24 11.5 26.5 11.5H37.5C40 11.5 42 12.8 43 15L47 28H17Z"
            fill="#d9eefc"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Windshield shine */}
          <path d="M23 16L27 16M22 20L29 20" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
          {/* Car body */}
          <rect x="11" y="26" width="42" height="19" rx="7" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Headlights */}
          <rect x="15" y="31" width="8" height="5" rx="2.5" fill="#fff3c4" stroke={STROKE} strokeWidth="1.8" />
          <rect x="41" y="31" width="8" height="5" rx="2.5" fill="#fff3c4" stroke={STROKE} strokeWidth="1.8" />
          {/* Grille */}
          <line x1="27" y1="34" x2="37" y2="34" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeDasharray="2 3.5" />
          <rect x="25" y="39" width="14" height="3.5" rx="1.75" fill="#fdebf2" stroke={STROKE} strokeWidth="1.5" />
          {/* Wheels */}
          <rect x="15" y="45" width="8" height="7" rx="2.5" fill="#8b7a8c" stroke={STROKE} strokeWidth="2" />
          <rect x="41" y="45" width="8" height="7" rx="2.5" fill="#8b7a8c" stroke={STROKE} strokeWidth="2" />
          {/* Ground line */}
          <line x1="9" y1="53" x2="55" y2="53" stroke={STROKE} strokeWidth="1.9" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case 'Laptop':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Outer monitor */}
          <rect x="10" y="12" width="44" height="32" rx="6" fill="#d9d5eb" stroke={STROKE} strokeWidth="2.2" />
          {/* Inner pastel blue screen */}
          <rect x="14" y="16" width="36" height="21" rx="3" fill="#dfeefc" stroke={STROKE} strokeWidth="1.8" />
          {/* Cute sparkle + emblem on screen */}
          <circle cx="32" cy="26.5" r="4.2" fill="#ffffff" stroke={STROKE} strokeWidth="1.6" />
          <path d="M32 21.2L33.2 22.8" stroke={STROKE} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="20" cy="26.5" r="1.4" fill={STROKE} opacity="0.55" />
          <circle cx="24" cy="26.5" r="1.4" fill={STROKE} opacity="0.55" />
          <circle cx="40" cy="26.5" r="1.4" fill={STROKE} opacity="0.55" />
          <circle cx="44" cy="26.5" r="1.4" fill={STROKE} opacity="0.55" />
          {/* Chin dot */}
          <circle cx="32" cy="40.5" r="1.3" fill={STROKE} opacity="0.7" />
          {/* Stand */}
          <path d="M27 44L25 52H39L37 44H27Z" fill="#c7c2de" stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
          <line x1="18" y1="52.5" x2="46" y2="52.5" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'GraduationCap':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Base cap */}
          <path
            d="M19 29V42C19 45.5 25 48.5 32 48.5C39 48.5 45 45.5 45 42V29"
            fill="#b6adc4"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Top diamond mortarboard */}
          <path
            d="M32 11L56 23L32 35L8 23L32 11Z"
            fill="#9b92ab"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Highlight dots */}
          <circle cx="26" cy="21" r="1.5" fill="#ffffff" opacity="0.85" />
          <circle cx="37" cy="24" r="1.5" fill="#ffffff" opacity="0.85" />
          {/* Tassel */}
          <path d="M32 23L49 28V41" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="46.2" y="40" width="5.6" height="9" rx="2.8" fill={accent} stroke={STROKE} strokeWidth="1.8" />
        </svg>
      );

    case 'Home':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* House body */}
          <rect x="16" y="29" width="32" height="23" rx="4" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          {/* Roof */}
          <path
            d="M10 31L32 13L54 31H10Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Chimney */}
          <rect x="42" y="16" width="6" height="9" rx="2" fill="#f7d7e4" stroke={STROKE} strokeWidth="1.9" />
          {/* Door */}
          <path
            d="M27 52V40C27 37.8 28.8 36 31 36H33C35.2 36 37 37.8 37 40V52"
            fill="#f4d4b6"
            stroke={STROKE}
            strokeWidth="2"
          />
          <circle cx="34.5" cy="44.5" r="1.2" fill={STROKE} />
          {/* Window */}
          <circle cx="32" cy="25" r="3.4" fill="#dfeefc" stroke={STROKE} strokeWidth="1.7" />
        </svg>
      );

    case 'Plane':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Pastel clouds */}
          <ellipse cx="18" cy="46" rx="9" ry="4.5" fill="#dfeefc" stroke={STROKE} strokeWidth="1.7" />
          <ellipse cx="47" cy="48" rx="8" ry="4" fill="#dfeefc" stroke={STROKE} strokeWidth="1.7" />
          {/* Suitcase / Travel badge */}
          <path
            d="M14 35L50 18L42 44L33 35L24 41L25 32L14 35Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25 32L50 18" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" opacity="0.8" />
          <circle cx="17" cy="20" r="2.2" fill="#fff3c4" stroke={STROKE} strokeWidth="1.5" />
        </svg>
      );

    case 'PiggyBank':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Coin dropping */}
          <circle cx="33" cy="14" r="5" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          <path d="M33 11.8V16.2" stroke={STROKE} strokeWidth="1.5" strokeLinecap="round" />
          {/* Ears */}
          <path d="M22 25L18 19L27 22" fill={accent} stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
          {/* Body */}
          <ellipse cx="33" cy="37" rx="18" ry="13.5" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Snout */}
          <ellipse cx="15.5" cy="37" rx="4.5" ry="5.5" fill="#f9d5e5" stroke={STROKE} strokeWidth="2" />
          <circle cx="14.5" cy="36" r="1" fill={STROKE} />
          <circle cx="16.8" cy="36" r="1" fill={STROKE} />
          {/* Eye & blush */}
          <circle cx="24" cy="33" r="1.7" fill={STROKE} />
          <ellipse cx="26.5" cy="37.5" rx="2.6" ry="1.4" fill="#ffffff" opacity="0.55" />
          {/* Slot */}
          <line x1="29" y1="27" x2="37" y2="27" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" />
          {/* Feet */}
          <rect x="22" y="48" width="5.5" height="5.5" rx="2" fill="#f7c6da" stroke={STROKE} strokeWidth="1.9" />
          <rect x="38" y="48" width="5.5" height="5.5" rx="2" fill="#f7c6da" stroke={STROKE} strokeWidth="1.9" />
        </svg>
      );

    case 'Shield':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M32 10L50 17V31C50 42.5 42.2 50.2 32 54C21.8 50.2 14 42.5 14 31V17L32 10Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M32 16L44 20.8V30.8C44 38.8 38.6 44.5 32 47.4C25.4 44.5 20 38.8 20 30.8V20.8L32 16Z"
            fill="#ffffff"
            opacity="0.32"
          />
          <path d="M25 32.5L30 37.5L40 26.5" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'Smartphone':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="19" y="10" width="26" height="44" rx="6" fill="#d9d5eb" stroke={STROKE} strokeWidth="2.2" />
          <rect x="22.5" y="15" width="19" height="31" rx="3" fill="#dfeefc" stroke={STROKE} strokeWidth="1.7" />
          <path d="M28 29L31.5 32.5L37 26" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="28.5" y1="49.5" x2="35.5" y2="49.5" stroke={STROKE} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'Gift':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="15" y="27" width="34" height="24" rx="4" fill="#fdebf2" stroke={STROKE} strokeWidth="2.2" />
          <rect x="12" y="21" width="40" height="8" rx="3" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          <rect x="29" y="21" width="6" height="30" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          <path d="M32 21C26 21 21 17 22 13C23 10 28 11 32 18C36 11 41 10 42 13C43 17 38 21 32 21Z" fill="#fde68a" stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    case 'Heart':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M32 51C32 51 12 39 12 24.5C12 17.6 17.4 13 23.5 13C27.4 13 30.4 15 32 18C33.6 15 36.6 13 40.5 13C46.6 13 52 17.6 52 24.5C52 39 32 51 32 51Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M19 22.5C19.6 19.6 21.8 18 24.5 18" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
        </svg>
      );

    case 'Sparkles':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M32 10L36.8 25.2L52 30L36.8 34.8L32 50L27.2 34.8L12 30L27.2 25.2L32 10Z"
            fill="#fde68a"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M48 12L49.6 16.4L54 18L49.6 19.6L48 24L46.4 19.6L42 18L46.4 16.4L48 12Z" fill={accent} stroke={STROKE} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );

    case 'Wallet':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="11" y="19" width="42" height="30" rx="7" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          <path d="M16 19V15.5C16 13.6 17.6 12 19.5 12H44.5C46.4 12 48 13.6 48 15.5V19" fill="#fdebf2" stroke={STROKE} strokeWidth="2" />
          <rect x="38" y="29" width="16" height="10" rx="5" fill="#fff7ee" stroke={STROKE} strokeWidth="2" />
          <circle cx="44" cy="34" r="2.2" fill={STROKE} />
        </svg>
      );

    case 'Landmark':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M11 24L32 12L53 24H11Z" fill={accent} stroke={STROKE} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="16" y="24" width="6" height="21" rx="1.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2" />
          <rect x="29" y="24" width="6" height="21" rx="1.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2" />
          <rect x="42" y="24" width="6" height="21" rx="1.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2" />
          <rect x="10" y="45" width="44" height="6" rx="3" fill="#d9d5eb" stroke={STROKE} strokeWidth="2.2" />
        </svg>
      );

    case 'Briefcase':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M24 21V16.5C24 14.6 25.6 13 27.5 13H36.5C38.4 13 40 14.6 40 16.5V21" stroke={STROKE} strokeWidth="2.2" />
          <rect x="11" y="21" width="42" height="29" rx="6" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          <path d="M11 33H53" stroke={STROKE} strokeWidth="2" />
          <rect x="28" y="30" width="8" height="6" rx="2" fill="#fde68a" stroke={STROKE} strokeWidth="1.8" />
        </svg>
      );

    case 'TrendingUp':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="11" y="13" width="42" height="38" rx="7" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          <rect x="18" y="35" width="6" height="10" rx="2" fill="#d9eefc" stroke={STROKE} strokeWidth="1.8" />
          <rect x="29" y="29" width="6" height="16" rx="2" fill="#d1f2dc" stroke={STROKE} strokeWidth="1.8" />
          <rect x="40" y="21" width="6" height="24" rx="2" fill={accent} stroke={STROKE} strokeWidth="1.8" />
          <path d="M18 28L28 22L36 25L46 16" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'Baby':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="34" r="16" fill="#ffe9d6" stroke={STROKE} strokeWidth="2.2" />
          <path d="M30 18C30 14 34 13 36 16C34 17 32 18 32 19" stroke={STROKE} strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="26.5" cy="33" r="1.8" fill={STROKE} />
          <circle cx="37.5" cy="33" r="1.8" fill={STROKE} />
          <ellipse cx="22.5" cy="37" rx="2.8" ry="1.6" fill={accent} opacity="0.65" />
          <ellipse cx="41.5" cy="37" rx="2.8" ry="1.6" fill={accent} opacity="0.65" />
          <circle cx="32" cy="40.5" r="3.2" fill={accent} stroke={STROKE} strokeWidth="1.8" />
        </svg>
      );

    case 'HeartPulse':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M32 51C32 51 12 39 12 24.5C12 17.6 17.4 13 23.5 13C27.4 13 30.4 15 32 18C33.6 15 36.6 13 40.5 13C46.6 13 52 17.6 52 24.5C52 39 32 51 32 51Z"
            fill="#d1f2dc"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 31H25L28.5 23L33.5 38L37 31H46" stroke={accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'Calendar':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="12" y="17" width="40" height="34" rx="6" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          <path d="M12 23C12 19.7 14.7 17 18 17H46C49.3 17 52 19.7 52 23V27H12V23Z" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          <line x1="23" y1="12" x2="23" y2="20" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="41" y1="12" x2="41" y2="20" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="24" cy="35" r="2.2" fill={accent} />
          <circle cx="32" cy="35" r="2.2" fill="#d9d5eb" />
          <circle cx="40" cy="35" r="2.2" fill="#d9d5eb" />
          <circle cx="24" cy="43" r="2.2" fill="#d9d5eb" />
          <circle cx="32" cy="43" r="2.2" fill="#fde68a" />
        </svg>
      );

    default:
      return null;
  }
}

export const GoalIllustration: React.FC<GoalIllustrationProps> = ({
  icon = 'PiggyBank',
  size = 52,
  accentColor,
  showHalo = true,
  className = '',
}) => {
  const accent = accentColor || 'var(--accent-primary)';
  const iconSize = Math.round(size * 0.88);

  const content = hasGoalIllustration(icon) ? (
    <span
      style={{
        width: `${iconSize}px`,
        height: `${iconSize}px`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {renderIllustrationSvg(icon, accent)}
    </span>
  ) : (
    <CategoryIcon icon={icon} size={Math.round(size * 0.52)} color={accent} />
  );

  if (!showHalo) {
    return (
      <span
        className={className}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {content}
      </span>
    );
  }

  return (
    <span
      className={`tt-goal-pebble-halo ${className}`.trim()}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: accentColor
          ? `color-mix(in srgb, ${accentColor} 16%, transparent)`
          : 'var(--accent-primary-soft)',
      }}
    >
      {content}
    </span>
  );
};

export default GoalIllustration;
