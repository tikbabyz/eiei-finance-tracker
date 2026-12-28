import { Category, CategoryBucket } from '../types/category';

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
  {
    id: 'cat-inc-transfer',
    name: 'รับโอนระหว่างสมุด',
    type: 'income',
    color: '#6c8cc4', // Soft Slate Blue
    icon: 'ArrowLeftRight',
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
    bucket: 'needs',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-transport',
    name: 'การเดินทาง/คมนาคม',
    type: 'expense',
    color: '#F97316', // Orange
    icon: 'Car',
    bucket: 'needs',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-housing',
    name: 'ที่อยู่อาศัย/ค่าน้ำค่าไฟ',
    type: 'expense',
    color: '#3B82F6', // Blue
    icon: 'Home',
    bucket: 'needs',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-shopping',
    name: 'ช้อปปิ้ง/ของใช้',
    type: 'expense',
    color: '#EC4899', // Pink
    icon: 'ShoppingBag',
    bucket: 'wants',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-health',
    name: 'สุขภาพ/ยา',
    type: 'expense',
    color: '#14B8A6', // Teal
    icon: 'HeartPulse',
    bucket: 'needs',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-education',
    name: 'การศึกษา',
    type: 'expense',
    color: '#84CC16', // Lime
    icon: 'GraduationCap',
    bucket: 'needs',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-entertainment',
    name: 'ความบันเทิง/ท่องเที่ยว',
    type: 'expense',
    color: '#A855F7', // Violet
    icon: 'Gamepad2',
    bucket: 'wants',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-debt',
    name: 'ผ่อนชำระ / หนี้สิน',
    type: 'expense',
    color: '#e11d48', // Rose 600
    icon: 'CreditCard',
    bucket: 'debt',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-savings',
    name: 'ออมเงิน / เป้าหมาย',
    type: 'expense',
    color: '#10B981', // Emerald 500
    icon: 'PiggyBank',
    bucket: 'savings',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-transfer',
    name: 'โอนออกระหว่างสมุด',
    type: 'expense',
    color: '#6c8cc4', // Soft Slate Blue
    icon: 'ArrowLeftRight',
    bucket: 'wants',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-exp-misc',
    name: 'เบ็ดเตล็ด',
    type: 'expense',
    color: '#6B7280', // Gray
    icon: 'MoreHorizontal',
    bucket: 'wants',
    isSystem: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const INTERNAL_TRANSFER_CATEGORY_IDS: ReadonlySet<string> = new Set([
  'cat-exp-transfer',
  'cat-inc-transfer',
]);

export const DEFAULT_EXPENSE_CATEGORY_BUCKETS: Record<string, CategoryBucket> = {
  'cat-exp-food': 'needs',
  'cat-exp-transport': 'needs',
  'cat-exp-housing': 'needs',
  'cat-exp-shopping': 'wants',
  'cat-exp-health': 'needs',
  'cat-exp-education': 'needs',
  'cat-exp-entertainment': 'wants',
  'cat-exp-debt': 'debt',
  'cat-exp-savings': 'savings',
  'cat-exp-transfer': 'wants',
  'cat-exp-misc': 'wants',
};

/**
 * Infer a sensible default bucket for an expense category when bucket is missing (e.g. v1 migration).
 */
export function inferExpenseCategoryBucket(
  category: Pick<Category, 'id' | 'name' | 'type' | 'icon' | 'bucket'>
): CategoryBucket | undefined {
  if (category.type !== 'expense') {
    return undefined;
  }
  if (category.bucket) {
    return category.bucket;
  }
  const mapped = DEFAULT_EXPENSE_CATEGORY_BUCKETS[category.id];
  if (mapped) {
    return mapped;
  }

  const name = category.name.toLowerCase();
  const icon = category.icon.toLowerCase();

  if (
    name.includes('หนี้') ||
    name.includes('ผ่อน') ||
    name.includes('บัตรเครดิต') ||
    name.includes('สินเชื่อ') ||
    name.includes('กู้') ||
    icon.includes('creditcard')
  ) {
    return 'debt';
  }

  if (
    name.includes('ออม') ||
    name.includes('ลงทุน') ||
    name.includes('กองทุน') ||
    icon.includes('piggybank')
  ) {
    return 'savings';
  }

  if (
    name.includes('อาหาร') ||
    name.includes('กิน') ||
    name.includes('เดินทาง') ||
    name.includes('รถ') ||
    name.includes('บ้าน') ||
    name.includes('ห้อง') ||
    name.includes('เช่า') ||
    name.includes('น้ำ') ||
    name.includes('ไฟ') ||
    name.includes('สุขภาพ') ||
    name.includes('แพทย์') ||
    name.includes('ยา') ||
    name.includes('ประกัน') ||
    name.includes('ศึกษา') ||
    name.includes('เรียน') ||
    icon.includes('utensils') ||
    icon.includes('car') ||
    icon.includes('home') ||
    icon.includes('heartpulse') ||
    icon.includes('graduationcap')
  ) {
    return 'needs';
  }

  return 'wants';
}
