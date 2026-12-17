import {
  AllocationPreset,
  SalaryAdviceResult,
  BucketAllocation,
  CategorySuggestion,
} from '../../types/salaryPlan';
import { Transaction } from '../../types/transaction';
import { Category, CategoryBucket } from '../../types/category';
import { DebtItem } from '../../types/debt';
import {
  DEFAULT_EXPENSE_CATEGORY_BUCKETS,
  inferExpenseCategoryBucket,
} from '../../constants/defaultCategories';
import {
  getCurrentMonthString,
  isValidMonthString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

export interface SalaryPresetConfig {
  label: string;
  needs: number;
  debt: number;
  wants: number;
  savings: number;
  description: string;
}

export interface CustomAllocationPercentages {
  needs: number;
  debt?: number;
  wants: number;
  savings: number;
}

export interface SalaryAllocationContext {
  actualTransactions?: Transaction[];
  debts?: DebtItem[];
  monthStr?: string;
}

export interface AverageIncomeOptions {
  lookbackMonths?: number;
  referenceMonth?: string;
  ignoreEmptyMonths?: boolean;
}

/**
 * แบ่งยอดเงินตามน้ำหนักด้วย Largest Remainder Method (Hamilton Apportionment)
 * รับประกันผลลัพธ์ทุกช่อง >= 0 และผลรวมเท่ากับ total เป๊ะ 100%
 */
function apportionByWeights(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const safeTotal = Math.max(0, round2(total));
  if (safeTotal === 0) {
    return weights.map(() => 0);
  }

  const useIntegerUnits = Number.isInteger(safeTotal);
  const scale = useIntegerUnits ? 1 : 100;
  const totalUnits = Math.round(safeTotal * scale);

  const sanitizedWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  let totalWeight = sanitizedWeights.reduce((sum, w) => sum + w, 0);

  const effectiveWeights =
    totalWeight > 0 ? sanitizedWeights : sanitizedWeights.map(() => 1);
  if (totalWeight <= 0) {
    totalWeight = effectiveWeights.length;
  }

  const entries = effectiveWeights.map((weight, index) => {
    const exact = (totalUnits * weight) / totalWeight;
    const floored = Math.floor(exact);
    return {
      index,
      weight,
      units: floored,
      remainder: exact - floored,
    };
  });

  const allocatedUnits = entries.reduce((sum, entry) => sum + entry.units, 0);
  let remainingUnits = totalUnits - allocatedUnits;

  const sortedByRemainder = [...entries].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.index - b.index;
  });

  let cursor = 0;
  while (remainingUnits > 0 && sortedByRemainder.length > 0) {
    sortedByRemainder[cursor % sortedByRemainder.length].units += 1;
    remainingUnits -= 1;
    cursor += 1;
  }

  return entries.map((entry) => (useIntegerUnits ? entry.units : round2(entry.units / scale)));
}

export class SalaryAdvisorEngine {
  public static readonly PRESET_CONFIGS: Record<AllocationPreset, SalaryPresetConfig> = {
    '50_30_20': {
      label: 'สูตรมาตรฐาน 50/30/20',
      needs: 50,
      debt: 0,
      wants: 30,
      savings: 20,
      description: 'สูตรคลาสสิก: ปัจจัยจำเป็น 50% / ความสุขส่วนตัว 30% / ออมและลงทุน 20%',
    },
    '60_20_20': {
      label: 'สูตรภาระจำเป็นสูง 60/20/20',
      needs: 60,
      debt: 0,
      wants: 20,
      savings: 20,
      description: 'เหมาะสำหรับผู้ที่มีค่าใช้จ่ายประจำ ค่าที่พัก หรือค่าเดินทางสูง',
    },
    '40_30_20_10': {
      label: 'สูตรจัดการหนี้ 40/30/20/10',
      needs: 40,
      debt: 30,
      wants: 10,
      savings: 20,
      description: 'สูตร 4 ตะกร้าปลดหนี้: ปัจจัยจำเป็น 40% / ผ่อนหนี้สิน 30% / ออมและลงทุน 20% / ส่วนตัว 10%',
    },
    custom: {
      label: 'กำหนดสัดส่วนเอง (Custom)',
      needs: 50,
      debt: 0,
      wants: 30,
      savings: 20,
      description: 'ปรับเปอร์เซ็นต์ทั้ง 4 ตะกร้าตามไลฟ์สไตล์ทางการเงินของคุณ (รวมต้องได้ 100%)',
    },
  };

  /**
   * ระบุตะกร้าของหมวดหมู่รายจ่าย โดยยึดค่า explicit `category.bucket` เป็นอันดับแรก
   * จากนั้นจึง fallback ไปยังค่า default, คีย์เวิร์ดไทย+อังกฤษ และ inferExpenseCategoryBucket
   */
  public static resolveCategoryBucket(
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
      name.includes('debt') ||
      name.includes('loan') ||
      name.includes('installment') ||
      name.includes('mortgage') ||
      name.includes('credit card') ||
      icon.includes('creditcard')
    ) {
      return 'debt';
    }

    if (
      name.includes('ออม') ||
      name.includes('ลงทุน') ||
      name.includes('กองทุน') ||
      name.includes('saving') ||
      name.includes('invest') ||
      name.includes('fund') ||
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
      name.includes('food') ||
      name.includes('grocery') ||
      name.includes('groceries') ||
      name.includes('rent') ||
      name.includes('housing') ||
      name.includes('utility') ||
      name.includes('utilities') ||
      name.includes('transport') ||
      name.includes('commute') ||
      name.includes('health') ||
      name.includes('medical') ||
      name.includes('insurance') ||
      name.includes('education') ||
      icon.includes('utensils') ||
      icon.includes('car') ||
      icon.includes('home') ||
      icon.includes('heartpulse') ||
      icon.includes('graduationcap')
    ) {
      return 'needs';
    }

    return inferExpenseCategoryBucket(category) ?? 'wants';
  }

  /**
   * คำนวณรายรับเฉลี่ยต่อเดือนจากประวัติรายการธุรกรรมจริง
   * รองรับการคำนวณย้อนหลังแบบระบุจำนวนเดือนและข้ามเดือนว่างโดยอัตโนมัติ
   */
  public static calculateAverageMonthlyIncome(
    transactions: Transaction[],
    options?: AverageIncomeOptions
  ): number {
    const incomeTxs = transactions.filter((t) => t.type === 'income' && t.amount > 0);
    if (incomeTxs.length === 0) return 0;

    const ignoreEmptyMonths = options?.ignoreEmptyMonths ?? true;
    let allowedMonths: Set<string> | null = null;

    if (options?.lookbackMonths && options.lookbackMonths > 0) {
      const count = Math.trunc(options.lookbackMonths);
      const refMonth =
        options.referenceMonth && isValidMonthString(options.referenceMonth)
          ? options.referenceMonth
          : getCurrentMonthString();
      allowedMonths = new Set<string>();
      for (let offset = -(count - 1); offset <= 0; offset++) {
        allowedMonths.add(stepMonth(refMonth, offset));
      }
    }

    const monthlyTotals = new Map<string, number>();

    for (const tx of incomeTxs) {
      if (!tx.date || tx.date.length < 7) continue;
      const monthKey = tx.date.slice(0, 7);
      if (!isValidMonthString(monthKey)) continue;
      if (allowedMonths && !allowedMonths.has(monthKey)) continue;

      monthlyTotals.set(monthKey, (monthlyTotals.get(monthKey) ?? 0) + tx.amount);
    }

    if (monthlyTotals.size === 0) return 0;

    let totalIncome = 0;
    let activeMonths = 0;

    monthlyTotals.forEach((amount) => {
      if (amount > 0) {
        totalIncome += amount;
        activeMonths += 1;
      }
    });

    if (totalIncome <= 0) return 0;

    const divisor =
      !ignoreEmptyMonths && allowedMonths ? Math.max(1, allowedMonths.size) : Math.max(1, activeMonths);
    return Math.round(totalIncome / divisor);
  }

  /**
   * ประเมินค่าน้ำหนักความสำคัญของหมวดหมู่ในชีวิตจริง (รองรับทั้ง boolean และ CategoryBucket)
   */
  public static getCategoryWeight(
    category: Category,
    bucketOrIsNeeds: boolean | CategoryBucket
  ): number {
    const bucket: CategoryBucket =
      typeof bucketOrIsNeeds === 'boolean'
        ? bucketOrIsNeeds
          ? 'needs'
          : 'wants'
        : bucketOrIsNeeds;

    const name = category.name.toLowerCase();
    const icon = category.icon.toLowerCase();

    if (bucket === 'needs') {
      if (name.includes('อาหาร') || name.includes('กิน') || name.includes('food') || icon.includes('utensils')) {
        return 40;
      }
      if (
        name.includes('บ้าน') ||
        name.includes('ห้อง') ||
        name.includes('เช่า') ||
        name.includes('น้ำ') ||
        name.includes('ไฟ') ||
        name.includes('rent') ||
        name.includes('housing') ||
        icon.includes('home')
      ) {
        return 30;
      }
      if (name.includes('เดินทาง') || name.includes('รถ') || name.includes('transport') || icon.includes('car')) {
        return 18;
      }
      if (
        name.includes('สุขภาพ') ||
        name.includes('ยา') ||
        name.includes('แพทย์') ||
        name.includes('health') ||
        icon.includes('heartpulse')
      ) {
        return 6;
      }
      if (name.includes('ศึกษา') || name.includes('เรียน') || name.includes('education') || icon.includes('graduationcap')) {
        return 6;
      }
      return 15;
    }

    if (bucket === 'debt') {
      if (name.includes('บ้าน') || name.includes('mortgage')) return 40;
      if (name.includes('รถ') || name.includes('auto')) return 30;
      if (name.includes('บัตรเครดิต') || name.includes('ผ่อน') || icon.includes('creditcard')) return 25;
      return 20;
    }

    if (bucket === 'savings') {
      return 25;
    }

    // wants
    if (
      name.includes('ช้อป') ||
      name.includes('ซื้อ') ||
      name.includes('ของ') ||
      name.includes('shop') ||
      icon.includes('shoppingbag')
    ) {
      return 45;
    }
    if (
      name.includes('บันเทิง') ||
      name.includes('เที่ยว') ||
      name.includes('เล่น') ||
      name.includes('entertain') ||
      name.includes('travel') ||
      icon.includes('tv') ||
      icon.includes('gamepad') ||
      icon.includes('plane')
    ) {
      return 35;
    }
    return 20;
  }

  /**
   * คำนวณการจัดสรรเงินเดือนออกเป็น 4 ตะกร้า (Needs / Debt / Wants / Savings)
   * พร้อมกระจายยอดแนะนำรายหมวดหมู่ที่ไม่ติดลบและ reconcile ยอดรวมเป๊ะ 100%
   * และรองรับการเปรียบเทียบกับรายจ่ายจริง/ภาระหนี้จริงผ่าน context
   */
  public static calculateAllocation(
    salary: number,
    preset: AllocationPreset,
    customPct: CustomAllocationPercentages,
    categories: Category[],
    context?: SalaryAllocationContext
  ): SalaryAdviceResult {
    const safeSalary = Number.isFinite(salary) ? Math.max(0, round2(salary)) : 0;
    const config = this.PRESET_CONFIGS[preset] ?? this.PRESET_CONFIGS['50_30_20'];

    const needsPct = preset === 'custom' ? Math.max(0, customPct.needs) : config.needs;
    const debtPct = preset === 'custom' ? Math.max(0, customPct.debt ?? 0) : config.debt;
    const wantsPct = preset === 'custom' ? Math.max(0, customPct.wants) : config.wants;
    const savingsPct = preset === 'custom' ? Math.max(0, customPct.savings) : config.savings;

    const totalPct = round2(needsPct + debtPct + wantsPct + savingsPct);
    const allocatableTotal =
      totalPct <= 0
        ? 0
        : Math.abs(totalPct - 100) <= 0.01
          ? safeSalary
          : round2((safeSalary * Math.min(100, totalPct)) / 100);

    const [needsAmount, debtAmount, wantsAmount, savingsAmount] = apportionByWeights(
      allocatableTotal,
      [needsPct, debtPct, wantsPct, savingsPct]
    );
    const allocatedTotal = round2(needsAmount + debtAmount + wantsAmount + savingsAmount);
    const unallocatedAmount = round2(Math.max(0, safeSalary - allocatedTotal));

    // จัดกลุ่มหมวดหมู่รายจ่ายตาม explicit bucket ก่อน แล้วค่อย fallback
    const expenseCategories = categories.filter((c) => c.type === 'expense');
    const needsCategories: Category[] = [];
    const debtCategories: Category[] = [];
    const wantsCategories: Category[] = [];
    const savingsCategories: Category[] = [];

    for (const cat of expenseCategories) {
      const bucket = this.resolveCategoryBucket(cat);
      if (bucket === 'needs') needsCategories.push(cat);
      else if (bucket === 'debt') debtCategories.push(cat);
      else if (bucket === 'savings') savingsCategories.push(cat);
      else wantsCategories.push(cat);
    }

    const buildCategorySuggestions = (
      cats: Category[],
      totalBucketAmount: number,
      bucket: CategoryBucket
    ): CategorySuggestion[] => {
      if (cats.length === 0 || totalBucketAmount <= 0) return [];

      const weights = cats.map((c) => this.getCategoryWeight(c, bucket));
      const shares = apportionByWeights(totalBucketAmount, weights);

      return cats.map((c, idx) => ({
        categoryId: c.id,
        categoryName: c.name,
        icon: c.icon,
        color: c.color,
        suggestedLimit: shares[idx],
      }));
    };

    const buckets: BucketAllocation[] = [
      {
        bucketKey: 'needs',
        label: 'ค่าใช้จ่ายจำเป็น (Needs)',
        percentage: needsPct,
        amount: needsAmount,
        color: '#3b82f6',
        description: 'ปัจจัย 4: ค่าอาหาร, ค่าที่พัก, ค่าน้ำค่าไฟ, ค่าเดินทาง, สุขภาพ',
        suggestedCategories: buildCategorySuggestions(needsCategories, needsAmount, 'needs'),
      },
      {
        bucketKey: 'debt',
        label: 'ผ่อนชำระหนี้สิน (Debt)',
        percentage: debtPct,
        amount: debtAmount,
        color: '#e11d48',
        description: 'ภาระผ่อนชำระ: บัตรเครดิต, ผ่อน 0%, สินเชื่อรถ/บ้าน และปิดหนี้',
        suggestedCategories: buildCategorySuggestions(debtCategories, debtAmount, 'debt'),
      },
      {
        bucketKey: 'wants',
        label: 'ความสุขส่วนตัว (Wants)',
        percentage: wantsPct,
        amount: wantsAmount,
        color: '#f59e0b',
        description: 'การให้รางวัลตัวเอง: ช้อปปิ้ง, ท่องเที่ยว, บันเทิง, สังสรรค์',
        suggestedCategories: buildCategorySuggestions(wantsCategories, wantsAmount, 'wants'),
      },
      {
        bucketKey: 'savings',
        label: 'เงินออมและลงทุน (Savings)',
        percentage: savingsPct,
        amount: savingsAmount,
        color: '#10b981',
        description: 'สร้างความมั่นคง: กองทุนฉุกเฉิน, เป้าหมายการออม, ลงทุนเพื่ออนาคต',
        suggestedCategories: buildCategorySuggestions(savingsCategories, savingsAmount, 'savings'),
      },
    ];

    const result: SalaryAdviceResult = {
      baseSalary: safeSalary,
      preset,
      presetLabel: config.label,
      totalExpenseBudget: round2(needsAmount + debtAmount + wantsAmount),
      totalDebtBudget: debtAmount,
      totalSavingsBudget: savingsAmount,
      buckets,
      unallocatedAmount,
    };

    // เติมข้อมูลเปรียบเทียบรายจ่ายจริงและภาระหนี้จริงหากมี context
    if (context && (context.actualTransactions !== undefined || context.debts !== undefined)) {
      const rawTxs = context.actualTransactions ?? [];
      const monthStr =
        context.monthStr && isValidMonthString(context.monthStr) ? context.monthStr : undefined;
      const scopedTxs = monthStr
        ? rawTxs.filter((tx) => tx.date.startsWith(monthStr))
        : rawTxs;

      const catMap = new Map<string, Category>();
      for (const cat of categories) {
        catMap.set(cat.id, cat);
      }

      let actualIncome = 0;
      let actualNeeds = 0;
      let actualDebtTx = 0;
      let actualWants = 0;
      let actualSavingsTx = 0;

      for (const tx of scopedTxs) {
        if (tx.type === 'income') {
          actualIncome += tx.amount;
        } else if (tx.type === 'expense') {
          const cat = catMap.get(tx.categoryId);
          const bucket = cat ? this.resolveCategoryBucket(cat) : 'wants';
          if (bucket === 'needs') actualNeeds += tx.amount;
          else if (bucket === 'debt') actualDebtTx += tx.amount;
          else if (bucket === 'savings') actualSavingsTx += tx.amount;
          else actualWants += tx.amount;
        }
      }

      const scheduledDebtObligation = (context.debts ?? [])
        .filter((d) => d.isActive && d.remainingBalance > 0)
        .reduce((sum, d) => sum + d.monthlyPayment, 0);

      const actualDebt = Math.max(actualDebtTx, scheduledDebtObligation);
      const actualTotalExpense = round2(actualNeeds + actualDebtTx + actualWants + actualSavingsTx);
      const comparisonBase = actualIncome > 0 ? round2(actualIncome) : safeSalary;
      const actualSavings = round2(comparisonBase - actualTotalExpense + actualSavingsTx);
      const actualSavingsRate =
        comparisonBase > 0 ? round2((actualSavings / comparisonBase) * 100) : 0;

      const actualByBucket: Record<CategoryBucket, number> = {
        needs: round2(actualNeeds),
        debt: round2(actualDebt),
        wants: round2(actualWants),
        savings: actualSavings,
      };

      for (const bucket of buckets) {
        const actualAmount = actualByBucket[bucket.bucketKey];
        const actualPercentage =
          comparisonBase > 0 ? round2((actualAmount / comparisonBase) * 100) : 0;
        bucket.actualAmount = actualAmount;
        bucket.actualPercentage = actualPercentage;
        bucket.varianceAmount = round2(actualAmount - bucket.amount);
        bucket.variancePercentage = round2(actualPercentage - bucket.percentage);
      }

      result.actualTotalExpense = actualTotalExpense;
      result.actualSavings = actualSavings;
      result.actualSavingsRate = actualSavingsRate;
    }

    return result;
  }
}
