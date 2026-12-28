import type { ColorTheme, Locale } from '../types/storage';
import type { Category } from '../types/category';
import { DEFAULT_BOOK_ID, type AccountBook } from '../types/book';

export interface ColorThemeMeta {
  id: ColorTheme;
  labelTh: string;
  labelEn: string;
  swatchLight: string;
  swatchSoft: string;
  swatchDark: string;
}

export const COLOR_THEME_META: readonly ColorThemeMeta[] = [
  {
    id: 'rose',
    labelTh: 'ชมพูโรส',
    labelEn: 'Rose Pink',
    swatchLight: '#e8729a',
    swatchSoft: '#fdebf2',
    swatchDark: '#f08fb3',
  },
  {
    id: 'matcha',
    labelTh: 'มัทฉะเซจ',
    labelEn: 'Matcha Sage',
    swatchLight: '#5a9e7c',
    swatchSoft: '#e6f5ec',
    swatchDark: '#7ec4a0',
  },
  {
    id: 'lavender',
    labelTh: 'ลาเวนเดอร์',
    labelEn: 'Lavender',
    swatchLight: '#8e7cc3',
    swatchSoft: '#f2ecfe',
    swatchDark: '#b29fe6',
  },
  {
    id: 'sky',
    labelTh: 'ฟ้าสกาย',
    labelEn: 'Sky Blue',
    swatchLight: '#5b9bd5',
    swatchSoft: '#eaf3fc',
    swatchDark: '#82b8ec',
  },
  {
    id: 'latte',
    labelTh: 'ลาเต้อุ่น',
    labelEn: 'Warm Latte',
    swatchLight: '#c48a5a',
    swatchSoft: '#f9efe6',
    swatchDark: '#dba578',
  },
] as const;

const COLOR_THEME_SET: ReadonlySet<string> = new Set<ColorTheme>(
  COLOR_THEME_META.map((item) => item.id)
);

export function isValidColorTheme(value: unknown): value is ColorTheme {
  return typeof value === 'string' && COLOR_THEME_SET.has(value);
}

export function isValidLocale(value: unknown): value is Locale {
  return value === 'th' || value === 'en';
}

export const SYSTEM_CATEGORY_EN_NAMES: Readonly<Record<string, string>> = {
  // Income (5)
  'cat-inc-salary': 'Salary',
  'cat-inc-business': 'Business / Sales',
  'cat-inc-bonus': 'Bonus',
  'cat-inc-invest': 'Investments / Dividends',
  'cat-inc-other': 'Other Income',
  'cat-inc-transfer': 'Transfer In',
  // Expense (11)
  'cat-exp-food': 'Food & Dining',
  'cat-exp-transport': 'Transportation',
  'cat-exp-housing': 'Housing & Utilities',
  'cat-exp-shopping': 'Shopping & Supplies',
  'cat-exp-health': 'Health & Medical',
  'cat-exp-education': 'Education',
  'cat-exp-entertainment': 'Entertainment & Travel',
  'cat-exp-debt': 'Debt & Installments',
  'cat-exp-savings': 'Savings & Goals',
  'cat-exp-transfer': 'Transfer Out',
  'cat-exp-misc': 'Miscellaneous',
};

export function translateCategoryName(
  cat: Pick<Category, 'id' | 'name'> | null | undefined,
  locale: Locale
): string {
  if (!cat) {
    return locale === 'en' ? 'Uncategorized' : 'ไม่ระบุหมวดหมู่';
  }
  if (locale === 'en') {
    const mapped = SYSTEM_CATEGORY_EN_NAMES[cat.id];
    if (mapped) {
      return mapped;
    }
  }
  return cat.name;
}

export function translateBookName(
  book: (Pick<AccountBook, 'id' | 'name'> & { isDefault?: boolean }) | null | undefined,
  locale: Locale
): string {
  if (!book) {
    return locale === 'en' ? 'Main Book' : 'สมุดหลัก';
  }
  const trimmed = book.name.trim();
  if (
    locale === 'en' &&
    (trimmed === 'สมุดหลัก' || (book.id === DEFAULT_BOOK_ID && trimmed === 'สมุดหลัก'))
  ) {
    return 'Main Book';
  }
  return book.name;
}

const TH_TRANSLATIONS = {
  // App & Brand
  'app.name': 'TT Finance',
  'app.tagline': 'รายรับ-รายจ่าย & วางแผนชีวิตการเงิน',
  'app.description':
    'เว็บแอปพลิเคชันบริหารการเงินส่วนบุคคล รายรับ-รายจ่าย งบประมาณ หนี้สิน แผนชีวิตประจำวัน และส่งออกรายงาน Excel',

  // Navigation
  'nav.dashboard': 'ภาพรวม',
  'nav.transactions': 'รายการ',
  'nav.planner': 'แพลนเนอร์',
  'nav.advisor': 'หนี้ & แผนเงิน',
  'nav.settings': 'ตั้งค่า',
  'nav.quickAdd': 'บันทึกรายการ',

  // Header & Top Bar
  'header.hideBalances': 'ซ่อนยอดเงิน',
  'header.showBalances': 'แสดงยอดเงิน',
  'header.switchToLight': 'สลับเป็นโหมดสว่าง',
  'header.switchToDark': 'สลับเป็นโหมดมืด',
  'header.themeSettings': 'ปรับแต่งธีมสี',
  'header.language': 'ภาษา',
  'header.allBooks': 'ทุกสมุดบัญชี',
  'header.selectBook': 'เลือกสมุดบัญชี',
  'header.manageBooks': 'จัดการสมุดบัญชี',
  'header.syncLocal': 'เก็บในเครื่อง',
  'header.syncSynced': 'ซิงก์แล้ว',
  'header.syncSyncing': 'กำลังซิงก์...',
  'header.syncError': 'ซิงก์ไม่สำเร็จ',
  'header.syncIdle': 'พร้อมซิงก์',
  'header.syncNow': 'ซิงก์ตอนนี้',
  'header.lockApp': 'ล็อกแอป',

  // Theme Popover & Swatches
  'theme.title': 'ธีมและโหมดสี',
  'theme.appearance': 'โหมดแสดงผล',
  'theme.light': 'สว่าง',
  'theme.dark': 'มืด',
  'theme.palette': 'โทนสีพาสเทล',
  'theme.rose': 'ชมพูโรส',
  'theme.matcha': 'มัทฉะเซจ',
  'theme.lavender': 'ลาเวนเดอร์',
  'theme.sky': 'ฟ้าสกาย',
  'theme.latte': 'ลาเต้อุ่น',

  // Dashboard & Bento Layout
  'dashboard.title': 'ภาพรวมการเงิน',
  'dashboard.netBalance': 'ยอดคงเหลือสุทธิ',
  'dashboard.totalIncome': 'รายรับทั้งหมด',
  'dashboard.totalExpense': 'รายจ่ายทั้งหมด',
  'dashboard.savingsRate': 'อัตราการออม',
  'dashboard.monthlySummary': 'สรุปประจำเดือน',
  'dashboard.safeToSpend': 'ใช้จ่ายได้ปลอดภัย',
  'dashboard.dailySafe': 'ใช้ได้ต่อวัน',
  'dashboard.actionHub': 'ศูนย์จัดการด่วน',
  'dashboard.quickExpense': 'บันทึกรายจ่าย',
  'dashboard.quickIncome': 'บันทึกรายรับ',
  'dashboard.quickDebt': 'ชำระหนี้สิน',
  'dashboard.monthlyBudget': 'งบประมาณประจำเดือน',
  'dashboard.budgetUsed': 'ใช้ไปแล้ว {percent}%',
  'dashboard.budgetRemaining': 'คงเหลือ',
  'dashboard.budgetOver': 'เกินงบประมาณ',
  'dashboard.setBudget': 'ตั้งงบประมาณ',
  'dashboard.savingsGoals': 'เป้าหมายการออม',
  'dashboard.addGoal': 'เพิ่มเป้าหมาย',
  'dashboard.recentTransactions': 'รายการล่าสุด',
  'dashboard.viewAll': 'ดูทั้งหมด',
  'dashboard.analytics': 'วิเคราะห์การเงิน',
  'dashboard.cashflowChart': 'กระแสเงินสด 6 เดือน',
  'dashboard.spendingChart': 'สัดส่วนรายจ่าย',
  'dashboard.upcomingBills': 'บิลและหนี้ใกล้ครบกำหนด',
  'dashboard.noTransactions': 'ยังไม่มีรายการในเดือนนี้',

  // Wallet Bank-Card Deck
  'wallet.title': 'กระเป๋า & สมุดบัญชี',
  'wallet.allBooks': 'รวมทุกสมุดบัญชี',
  'wallet.mainBook': 'สมุดหลัก',
  'wallet.balance': 'ยอดคงเหลือ',
  'wallet.income': 'รายรับ',
  'wallet.expense': 'รายจ่าย',
  'wallet.txCount': '{count} รายการ',
  'wallet.addBook': 'สร้างสมุดใหม่',
  'wallet.editBook': 'แก้ไขสมุด',
  'wallet.deleteBook': 'ลบสมุด',
  'wallet.manageBooks': 'จัดการสมุด',
  'wallet.bookName': 'ชื่อสมุดบัญชี',
  'wallet.bookColor': 'สีสมุด',
  'wallet.bookIcon': 'ไอคอน',
  'wallet.tapToSwitch': 'แตะเพื่อสลับสมุดบัญชี',

  // Calculator Entry Sheet
  'calculator.newTitle': 'บันทึกรายการใหม่',
  'calculator.editTitle': 'แก้ไขรายการ',
  'calculator.expense': 'รายจ่าย',
  'calculator.income': 'รายรับ',
  'calculator.debt': 'ชำระหนี้',
  'calculator.amount': 'จำนวนเงิน',
  'calculator.category': 'หมวดหมู่',
  'calculator.accountBook': 'สมุดบัญชี',
  'calculator.date': 'วันที่',
  'calculator.note': 'หมายเหตุ',
  'calculator.notePlaceholder': 'เพิ่มรายละเอียด (ไม่บังคับ)...',
  'calculator.save': 'บันทึกรายการ',
  'calculator.update': 'อัปเดตรายการ',
  'calculator.clear': 'ล้าง',
  'calculator.invalidAmount': 'กรุณาระบุจำนวนเงินมากกว่า 0',
  'calculator.selectCategory': 'กรุณาเลือกหมวดหมู่',

  // Transactions
  'transactions.title': 'รายการธุรกรรม',
  'transactions.searchPlaceholder': 'ค้นหารายละเอียดหรือหมวดหมู่...',
  'transactions.periodAll': 'ทั้งหมด',
  'transactions.periodToday': 'วันนี้',
  'transactions.periodWeek': 'สัปดาห์นี้',
  'transactions.periodMonth': 'เดือนนี้',
  'transactions.periodYear': 'ปีนี้',
  'transactions.periodCustom': 'กำหนดเอง',
  'transactions.typeAll': 'ทุกประเภท',
  'transactions.typeIncome': 'รายรับ',
  'transactions.typeExpense': 'รายจ่าย',
  'transactions.categoryAll': 'ทุกหมวดหมู่',
  'transactions.emptyTitle': 'ไม่พบรายการธุรกรรม',
  'transactions.emptySubtitle': 'ลองเปลี่ยนตัวกรอง หรือเริ่มบันทึกรายการแรกของคุณ',
  'transactions.addFirst': 'เพิ่มรายการแรก',
  'transactions.confirmDelete': 'ต้องการลบรายการนี้ใช่หรือไม่?',
  'transactions.exportExcel': 'ส่งออก Excel',
  'transactions.countSummary': 'แสดง {count} รายการ',

  // Planner & Budget
  'planner.title': 'แพลนเนอร์ชีวิต & การเงิน',
  'planner.calendar': 'ปฏิทินเดือน',
  'planner.daily': 'รายวัน',
  'planner.weekly': 'รายสัปดาห์',
  'planner.budget': 'งบประมาณ',
  'planner.goals': 'เป้าหมายออม',
  'planner.recurring': 'รายการประจำ',
  'planner.addTask': 'เพิ่มแผนงาน',
  'planner.editTask': 'แก้ไขแผนงาน',
  'planner.taskTitle': 'ชื่อแผนงาน',
  'planner.taskDate': 'วันที่',
  'planner.taskTime': 'เวลา',
  'planner.priority': 'ความสำคัญ',
  'planner.priorityHigh': 'สูง',
  'planner.priorityMedium': 'กลาง',
  'planner.priorityLow': 'ต่ำ',
  'planner.estimatedCost': 'ค่าใช้จ่ายประมาณการ',
  'planner.notes': 'บันทึกเพิ่มเติม',
  'planner.completed': 'เสร็จแล้ว',
  'planner.pending': 'รอดำเนินการ',
  'planner.moveToTomorrow': 'เลื่อนไปพรุ่งนี้',
  'planner.logExpense': 'บันทึกรายจ่าย',
  'planner.exportIcs': 'ส่งออกปฏิทิน (.ics)',
  'planner.stickers': 'สติกเกอร์',
  'planner.memo': 'บันทึกประจำเดือน',
  'planner.quote': 'คำคมประจำเดือน',
  'planner.priorities': 'เป้าหมายสำคัญ',
  'planner.weekStartMonday': 'เริ่มสัปดาห์วันจันทร์',
  'planner.weekStartSunday': 'เริ่มสัปดาห์วันอาทิตย์',

  // Debts & Financial Advisor
  'advisor.title': 'หนี้สิน & แผนจัดสรรเงิน',
  'advisor.subtitle': 'วางแผนปิดหนี้ จัดสรรเงินเดือน และวิเคราะห์สุขภาพการเงิน',
  'advisor.tabDebts': 'จัดการหนี้สิน',
  'advisor.tabSalary': 'แผนจัดสรรเงินเดือน',
  'advisor.tabInsights': 'วิเคราะห์ & คำแนะนำ',
  'advisor.totalDebt': 'หนี้คงเหลือรวม',
  'advisor.activeDebts': 'รายการหนี้ที่ผ่อนอยู่',
  'advisor.monthlyPayment': 'ยอดผ่อนต่อเดือน',
  'advisor.paidOff': 'ปิดยอดแล้ว',
  'advisor.addDebt': 'เพิ่มรายการหนี้',
  'advisor.editDebt': 'แก้ไขหนี้สิน',
  'advisor.recordPayment': 'บันทึกการชำระ',
  'advisor.drawdown': 'เบิกใช้วงเงิน',
  'advisor.interestRate': 'ดอกเบี้ย (%/ปี)',
  'advisor.zeroPercent': 'ผ่อน 0%',
  'advisor.dueDay': 'ครบกำหนดวันที่ {day}',
  'advisor.snowball': 'วิธี Snowball (ยอดน้อยก่อน)',
  'advisor.avalanche': 'วิธี Avalanche (ดอกเบี้ยสูงก่อน)',
  'advisor.salaryPlan': 'แผนจัดสรรเงินเดือน',
  'advisor.baseSalary': 'รายได้ต่อเดือน',
  'advisor.needs': 'ค่าใช้จ่ายจำเป็น',
  'advisor.wants': 'ไลฟ์สไตล์',
  'advisor.savings': 'เงินออม / ลงทุน',
  'advisor.debtBucket': 'ชำระหนี้สิน',
  'advisor.applyToBudget': 'นำไปใช้กับงบประมาณเดือนนี้',

  // Settings
  'settings.title': 'ตั้งค่า & จัดการข้อมูล',
  'settings.appearance': 'ธีมและภาษา',
  'settings.language': 'ภาษาที่แสดงผล',
  'settings.themeMode': 'โหมดสว่าง / มืด',
  'settings.colorTheme': 'โทนสีแอป',
  'settings.categories': 'จัดการหมวดหมู่',
  'settings.accountBooks': 'สมุดบัญชี',
  'settings.backupRestore': 'สำรองและกู้คืนข้อมูล',
  'settings.exportJson': 'สำรองข้อมูล (JSON)',
  'settings.importJson': 'กู้คืนข้อมูล (JSON)',
  'settings.exportExcel': 'ส่งออกรายงาน Excel',
  'settings.cloudSync': 'ซิงก์ข้อมูลคลาวด์',
  'settings.uploadToCloud': 'อัปโหลดข้อมูลขึ้น Cloud',
  'settings.sensory': 'เสียงและการสั่น',
  'settings.soundEnabled': 'เอฟเฟกต์เสียง',
  'settings.hapticEnabled': 'การสั่นตอบสนอง',
  'settings.tiltEnabled': 'เอฟเฟกต์การ์ด 3 มิติ',
  'settings.volume': 'ระดับเสียง',
  'settings.storageUsage': 'พื้นที่จัดเก็บในเครื่อง',
  'settings.dangerZone': 'โซนอันตราย',
  'settings.resetAll': 'รีเซ็ตข้อมูลทั้งหมด',
  'settings.resetConfirm': 'ข้อมูลทั้งหมดจะถูกล้างและกลับสู่ค่าเริ่มต้น ยืนยันหรือไม่?',

  // Categories
  'categories.title': 'หมวดหมู่รายรับ-รายจ่าย',
  'categories.income': 'หมวดหมู่รายรับ',
  'categories.expense': 'หมวดหมู่รายจ่าย',
  'categories.add': 'เพิ่มหมวดหมู่',
  'categories.edit': 'แก้ไขหมวดหมู่',
  'categories.delete': 'ลบหมวดหมู่',
  'categories.name': 'ชื่อหมวดหมู่',
  'categories.type': 'ประเภท',
  'categories.color': 'สี',
  'categories.icon': 'ไอคอน',
  'categories.bucket': 'กลุ่มงบประมาณ',
  'categories.system': 'หมวดหมู่ระบบ',
  'categories.inUse': 'ไม่สามารถลบได้ เนื่องจากมี {count} รายการใช้งานอยู่',

  // Auth / Passcode Lock
  'auth.lockTitle': 'ปลดล็อก TT Finance',
  'auth.lockSubtitle': 'กรอกรหัสผ่านเพื่อเข้าถึงข้อมูลการเงินของคุณ',
  'auth.passcodePlaceholder': 'กรอกรหัสผ่าน',
  'auth.unlock': 'ปลดล็อก',
  'auth.unlocking': 'กำลังตรวจสอบ...',
  'auth.invalidPasscode': 'รหัสผ่านไม่ถูกต้อง',
  'auth.tooManyAttempts': 'ลองผิดหลายครั้งเกินไป กรุณารอสักครู่',
  'auth.misconfiguredTitle': 'การตั้งค่ารหัสผ่านยังไม่สมบูรณ์',
  'auth.misconfiguredBody': 'กรุณาตรวจสอบตัวแปรแวดล้อมสำหรับการยืนยันตัวตนบนเซิร์ฟเวอร์',

  // PWA
  'pwa.installTitle': 'ติดตั้ง TT Finance',
  'pwa.installSubtitle': 'เพิ่มลงหน้าจอหลักเพื่อเข้าใช้งานได้รวดเร็วเหมือนแอป',
  'pwa.installAction': 'ติดตั้งแอป',
  'pwa.dismiss': 'ไว้ทีหลัง',
  'pwa.offlineReady': 'พร้อมใช้งานแบบออฟไลน์',

  // Common Labels
  'common.save': 'บันทึก',
  'common.cancel': 'ยกเลิก',
  'common.delete': 'ลบ',
  'common.edit': 'แก้ไข',
  'common.add': 'เพิ่ม',
  'common.close': 'ปิด',
  'common.confirm': 'ยืนยัน',
  'common.back': 'ย้อนกลับ',
  'common.next': 'ถัดไป',
  'common.prev': 'ก่อนหน้า',
  'common.loading': 'กำลังโหลด...',
  'common.search': 'ค้นหา',
  'common.reset': 'รีเซ็ต',
  'common.all': 'ทั้งหมด',
  'common.none': 'ไม่มี',
  'common.baht': 'บาท',
  'common.items': 'รายการ',
  'common.days': 'วัน',
  'common.months': 'เดือน',
  'common.yes': 'ใช่',
  'common.no': 'ไม่',
  'common.today': 'วันนี้',
  'common.yesterday': 'เมื่อวาน',
  'common.tomorrow': 'พรุ่งนี้',
  'common.optional': 'ไม่บังคับ',
  'common.required': 'จำเป็น',
  'common.success': 'สำเร็จ',
  'common.error': 'เกิดข้อผิดพลาด',
  'common.warning': 'คำเตือน',
  'common.info': 'แจ้งเตือน',
} as const;

export type TranslationKey = keyof typeof TH_TRANSLATIONS;

const EN_TRANSLATIONS: Record<TranslationKey, string> = {
  // App & Brand
  'app.name': 'TT Finance',
  'app.tagline': 'Personal Finance & Life Planner',
  'app.description':
    'Personal finance web application for income & expense tracking, budgeting, debt payoff, daily life planning, and Excel reports',

  // Navigation
  'nav.dashboard': 'Overview',
  'nav.transactions': 'Transactions',
  'nav.planner': 'Planner',
  'nav.advisor': 'Debts & Plan',
  'nav.settings': 'Settings',
  'nav.quickAdd': 'Quick Add',

  // Header & Top Bar
  'header.hideBalances': 'Hide balances',
  'header.showBalances': 'Show balances',
  'header.switchToLight': 'Switch to light mode',
  'header.switchToDark': 'Switch to dark mode',
  'header.themeSettings': 'Customize theme',
  'header.language': 'Language',
  'header.allBooks': 'All Books',
  'header.selectBook': 'Select book',
  'header.manageBooks': 'Manage books',
  'header.syncLocal': 'Local Only',
  'header.syncSynced': 'Synced',
  'header.syncSyncing': 'Syncing...',
  'header.syncError': 'Sync failed',
  'header.syncIdle': 'Ready to sync',
  'header.syncNow': 'Sync now',
  'header.lockApp': 'Lock app',

  // Theme Popover & Swatches
  'theme.title': 'Theme & Colors',
  'theme.appearance': 'Appearance',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'theme.palette': 'Pastel Palette',
  'theme.rose': 'Rose Pink',
  'theme.matcha': 'Matcha Sage',
  'theme.lavender': 'Lavender',
  'theme.sky': 'Sky Blue',
  'theme.latte': 'Warm Latte',

  // Dashboard & Bento Layout
  'dashboard.title': 'Financial Overview',
  'dashboard.netBalance': 'Net Balance',
  'dashboard.totalIncome': 'Total Income',
  'dashboard.totalExpense': 'Total Expense',
  'dashboard.savingsRate': 'Savings Rate',
  'dashboard.monthlySummary': 'Monthly Summary',
  'dashboard.safeToSpend': 'Safe to Spend',
  'dashboard.dailySafe': 'Daily Allowance',
  'dashboard.actionHub': 'Quick Action Hub',
  'dashboard.quickExpense': 'Log Expense',
  'dashboard.quickIncome': 'Log Income',
  'dashboard.quickDebt': 'Pay Debt',
  'dashboard.monthlyBudget': 'Monthly Budget',
  'dashboard.budgetUsed': '{percent}% used',
  'dashboard.budgetRemaining': 'Remaining',
  'dashboard.budgetOver': 'Over Budget',
  'dashboard.setBudget': 'Set Budget',
  'dashboard.savingsGoals': 'Savings Goals',
  'dashboard.addGoal': 'Add Goal',
  'dashboard.recentTransactions': 'Recent Transactions',
  'dashboard.viewAll': 'View All',
  'dashboard.analytics': 'Financial Analytics',
  'dashboard.cashflowChart': '6-Month Cashflow',
  'dashboard.spendingChart': 'Spending Breakdown',
  'dashboard.upcomingBills': 'Upcoming Bills & Debts',
  'dashboard.noTransactions': 'No transactions this month',

  // Wallet Bank-Card Deck
  'wallet.title': 'Wallets & Books',
  'wallet.allBooks': 'All Account Books',
  'wallet.mainBook': 'Main Book',
  'wallet.balance': 'Balance',
  'wallet.income': 'Income',
  'wallet.expense': 'Expense',
  'wallet.txCount': '{count} items',
  'wallet.addBook': 'New Book',
  'wallet.editBook': 'Edit Book',
  'wallet.deleteBook': 'Delete Book',
  'wallet.manageBooks': 'Manage Books',
  'wallet.bookName': 'Book Name',
  'wallet.bookColor': 'Card Color',
  'wallet.bookIcon': 'Icon',
  'wallet.tapToSwitch': 'Tap to switch account book',

  // Calculator Entry Sheet
  'calculator.newTitle': 'New Transaction',
  'calculator.editTitle': 'Edit Transaction',
  'calculator.expense': 'Expense',
  'calculator.income': 'Income',
  'calculator.debt': 'Debt Payment',
  'calculator.amount': 'Amount',
  'calculator.category': 'Category',
  'calculator.accountBook': 'Account Book',
  'calculator.date': 'Date',
  'calculator.note': 'Note',
  'calculator.notePlaceholder': 'Add a note (optional)...',
  'calculator.save': 'Save Transaction',
  'calculator.update': 'Update Transaction',
  'calculator.clear': 'Clear',
  'calculator.invalidAmount': 'Please enter an amount greater than 0',
  'calculator.selectCategory': 'Please select a category',

  // Transactions
  'transactions.title': 'Transactions',
  'transactions.searchPlaceholder': 'Search notes or categories...',
  'transactions.periodAll': 'All Time',
  'transactions.periodToday': 'Today',
  'transactions.periodWeek': 'This Week',
  'transactions.periodMonth': 'This Month',
  'transactions.periodYear': 'This Year',
  'transactions.periodCustom': 'Custom',
  'transactions.typeAll': 'All Types',
  'transactions.typeIncome': 'Income',
  'transactions.typeExpense': 'Expense',
  'transactions.categoryAll': 'All Categories',
  'transactions.emptyTitle': 'No transactions found',
  'transactions.emptySubtitle': 'Try adjusting your filters or record your first transaction',
  'transactions.addFirst': 'Add First Transaction',
  'transactions.confirmDelete': 'Are you sure you want to delete this transaction?',
  'transactions.exportExcel': 'Export Excel',
  'transactions.countSummary': 'Showing {count} items',

  // Planner & Budget
  'planner.title': 'Life & Finance Planner',
  'planner.calendar': 'Monthly Calendar',
  'planner.daily': 'Daily',
  'planner.weekly': 'Weekly',
  'planner.budget': 'Budget',
  'planner.goals': 'Savings Goals',
  'planner.recurring': 'Recurring',
  'planner.addTask': 'Add Task',
  'planner.editTask': 'Edit Task',
  'planner.taskTitle': 'Task Title',
  'planner.taskDate': 'Date',
  'planner.taskTime': 'Time',
  'planner.priority': 'Priority',
  'planner.priorityHigh': 'High',
  'planner.priorityMedium': 'Medium',
  'planner.priorityLow': 'Low',
  'planner.estimatedCost': 'Estimated Cost',
  'planner.notes': 'Notes',
  'planner.completed': 'Completed',
  'planner.pending': 'Pending',
  'planner.moveToTomorrow': 'Move to Tomorrow',
  'planner.logExpense': 'Log Expense',
  'planner.exportIcs': 'Export Calendar (.ics)',
  'planner.stickers': 'Stickers',
  'planner.memo': 'Monthly Memo',
  'planner.quote': 'Monthly Quote',
  'planner.priorities': 'Top Priorities',
  'planner.weekStartMonday': 'Week starts Monday',
  'planner.weekStartSunday': 'Week starts Sunday',

  // Debts & Financial Advisor
  'advisor.title': 'Debts & Money Plan',
  'advisor.subtitle': 'Plan debt payoff, allocate salary, and review financial health',
  'advisor.tabDebts': 'Debt Tracker',
  'advisor.tabSalary': 'Salary Planner',
  'advisor.tabInsights': 'Insights & Advice',
  'advisor.totalDebt': 'Total Remaining Debt',
  'advisor.activeDebts': 'Active Debts',
  'advisor.monthlyPayment': 'Monthly Payment',
  'advisor.paidOff': 'Paid Off',
  'advisor.addDebt': 'Add Debt',
  'advisor.editDebt': 'Edit Debt',
  'advisor.recordPayment': 'Record Payment',
  'advisor.drawdown': 'Record Drawdown',
  'advisor.interestRate': 'Interest Rate (% APR)',
  'advisor.zeroPercent': '0% Installment',
  'advisor.dueDay': 'Due day {day}',
  'advisor.snowball': 'Snowball (Smallest Balance First)',
  'advisor.avalanche': 'Avalanche (Highest APR First)',
  'advisor.salaryPlan': 'Salary Allocation Plan',
  'advisor.baseSalary': 'Monthly Income',
  'advisor.needs': 'Needs',
  'advisor.wants': 'Wants',
  'advisor.savings': 'Savings / Investing',
  'advisor.debtBucket': 'Debt Payoff',
  'advisor.applyToBudget': 'Apply to This Month Budget',

  // Settings
  'settings.title': 'Settings & Data',
  'settings.appearance': 'Theme & Language',
  'settings.language': 'Display Language',
  'settings.themeMode': 'Light / Dark Mode',
  'settings.colorTheme': 'App Color Theme',
  'settings.categories': 'Manage Categories',
  'settings.accountBooks': 'Account Books',
  'settings.backupRestore': 'Backup & Restore',
  'settings.exportJson': 'Export Backup (JSON)',
  'settings.importJson': 'Restore Backup (JSON)',
  'settings.exportExcel': 'Export Excel Report',
  'settings.cloudSync': 'Cloud Sync',
  'settings.uploadToCloud': 'Upload Local Data to Cloud',
  'settings.sensory': 'Sound & Haptics',
  'settings.soundEnabled': 'Sound Effects',
  'settings.hapticEnabled': 'Haptic Feedback',
  'settings.tiltEnabled': '3D Card Tilt',
  'settings.volume': 'Volume',
  'settings.storageUsage': 'Local Storage Usage',
  'settings.dangerZone': 'Danger Zone',
  'settings.resetAll': 'Reset All Data',
  'settings.resetConfirm': 'This will clear all data and restore defaults. Continue?',

  // Categories
  'categories.title': 'Income & Expense Categories',
  'categories.income': 'Income Categories',
  'categories.expense': 'Expense Categories',
  'categories.add': 'Add Category',
  'categories.edit': 'Edit Category',
  'categories.delete': 'Delete Category',
  'categories.name': 'Category Name',
  'categories.type': 'Type',
  'categories.color': 'Color',
  'categories.icon': 'Icon',
  'categories.bucket': 'Budget Bucket',
  'categories.system': 'System',
  'categories.inUse': 'Cannot delete because {count} transactions use this category',

  // Auth / Passcode Lock
  'auth.lockTitle': 'Unlock TT Finance',
  'auth.lockSubtitle': 'Enter your passcode to access your financial workspace',
  'auth.passcodePlaceholder': 'Enter passcode',
  'auth.unlock': 'Unlock',
  'auth.unlocking': 'Verifying...',
  'auth.invalidPasscode': 'Incorrect passcode',
  'auth.tooManyAttempts': 'Too many failed attempts. Please wait a moment.',
  'auth.misconfiguredTitle': 'Authentication Misconfigured',
  'auth.misconfiguredBody': 'Please verify the server authentication environment variables.',

  // PWA
  'pwa.installTitle': 'Install TT Finance',
  'pwa.installSubtitle': 'Add to your home screen for a fast app-like experience',
  'pwa.installAction': 'Install App',
  'pwa.dismiss': 'Not now',
  'pwa.offlineReady': 'Ready for offline use',

  // Common Labels
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.add': 'Add',
  'common.close': 'Close',
  'common.confirm': 'Confirm',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.prev': 'Previous',
  'common.loading': 'Loading...',
  'common.search': 'Search',
  'common.reset': 'Reset',
  'common.all': 'All',
  'common.none': 'None',
  'common.baht': 'THB',
  'common.items': 'items',
  'common.days': 'days',
  'common.months': 'months',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.today': 'Today',
  'common.yesterday': 'Yesterday',
  'common.tomorrow': 'Tomorrow',
  'common.optional': 'Optional',
  'common.required': 'Required',
  'common.success': 'Success',
  'common.error': 'Error',
  'common.warning': 'Warning',
  'common.info': 'Info',
};

export const TRANSLATIONS: Record<Locale, Record<TranslationKey, string>> = {
  th: TH_TRANSLATIONS,
  en: EN_TRANSLATIONS,
};

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[locale] ?? TRANSLATIONS.th;
  let result = dict[key] ?? TRANSLATIONS.th[key] ?? key;

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      result = result.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue));
    }
  }

  return result;
}

export function pickLang(locale: Locale, th: string, en: string): string {
  return locale === 'en' ? en : th;
}
