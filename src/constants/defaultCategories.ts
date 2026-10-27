import { Category } from '../types/category';

export const DEFAULT_CATEGORIES: Category[] = [
  // หมวดหมู่รายรับ (Income)
  {
    id: 'cat-inc-salary',
    name: 'เงินเดือน',
    type: 'income',
    color: '#10B981', // Emerald green
    icon: 'Wallet',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-inc-business',
    name: 'ธุรกิจ/ค้าขาย',
    type: 'income',
    color: '#06B6D4', // Cyan
    icon: 'Store',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-inc-bonus',
    name: 'โบนัส',
    type: 'income',
    color: '#F59E0B', // Amber
    icon: 'Gift',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-inc-invest',
    name: 'การลงทุน/ปันผล',
    type: 'income',
    color: '#6366F1', // Indigo
    icon: 'TrendingUp',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-inc-other',
    name: 'รายได้อื่นๆ',
    type: 'income',
    color: '#8B5CF6', // Purple
    icon: 'PlusCircle',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },

  // หมวดหมู่รายจ่าย (Expense)
  {
    id: 'cat-exp-food',
    name: 'อาหารและเครื่องดื่ม',
    type: 'expense',
    color: '#EF4444', // Red
    icon: 'Utensils',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-transport',
    name: 'การเดินทาง/คมนาคม',
    type: 'expense',
    color: '#F97316', // Orange
    icon: 'Car',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-housing',
    name: 'ที่อยู่อาศัย/ค่าน้ำค่าไฟ',
    type: 'expense',
    color: '#3B82F6', // Blue
    icon: 'Home',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-shopping',
    name: 'ช้อปปิ้ง/ของใช้',
    type: 'expense',
    color: '#EC4899', // Pink
    icon: 'ShoppingBag',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-health',
    name: 'สุขภาพ/ยา',
    type: 'expense',
    color: '#14B8A6', // Teal
    icon: 'HeartPulse',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-education',
    name: 'การศึกษา',
    type: 'expense',
    color: '#84CC16', // Lime
    icon: 'GraduationCap',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-entertainment',
    name: 'ความบันเทิง/ท่องเที่ยว',
    type: 'expense',
    color: '#A855F7', // Violet
    icon: 'Gamepad2',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-misc',
    name: 'เบ็ดเตล็ด',
    type: 'expense',
    color: '#6B7280', // Gray
    icon: 'MoreHorizontal',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];
