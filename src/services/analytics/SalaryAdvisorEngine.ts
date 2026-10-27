import { AllocationPreset, SalaryAdviceSummary, BucketAllocation, CategorySuggestion } from '../../types/salaryPlan';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';

export class SalaryAdvisorEngine {
  public static readonly PRESET_CONFIGS: Record<
    AllocationPreset,
    { label: string; needs: number; wants: number; savings: number; description: string }
  > = {
    '50_30_20': {
      label: 'สูตรมาตรฐาน 50/30/20',
      needs: 50,
      wants: 30,
      savings: 20,
      description: 'สูตรคลาสสิก: ปัจจัยจำเป็น 50% / ความสุขส่วนตัว 30% / ออมและลงทุน 20%',
    },
    '60_20_20': {
      label: 'สูตรภาระจำเป็นสูง 60/20/20',
      needs: 60,
      wants: 20,
      savings: 20,
      description: 'เหมาะสำหรับผู้ที่มีค่าใช้จ่ายประจำ ค่าผ่อน หรือค่าเดินทางสูง',
    },
    '40_30_20_10': {
      label: 'สูตรปลดหนี้/เร่งออม 50/20/30',
      needs: 50,
      wants: 20,
      savings: 30,
      description: 'เน้นลดรายจ่ายส่วนตัวเหลือ 20% และเพิ่มสัดส่วนออม/ปลดหนี้เป็น 30%',
    },
    custom: {
      label: 'กำหนดสัดส่วนเอง (Custom)',
      needs: 50,
      wants: 30,
      savings: 20,
      description: 'ปรับเปอร์เซ็นต์ตามไลฟ์สไตล์ทางการเงินของคุณ (รวมต้องได้ 100%)',
    },
  };

  /**
   * คำนวณรายรับเฉลี่ยต่อเดือนจากประวัติรายการธุรกรรมจริง
   */
  public static calculateAverageMonthlyIncome(transactions: Transaction[]): number {
    const incomeTxs = transactions.filter((t) => t.type === 'income');
    if (incomeTxs.length === 0) return 0;

    const monthSet = new Set<string>();
    let totalIncome = 0;

    incomeTxs.forEach((t) => {
      totalIncome += t.amount;
      if (t.date && t.date.length >= 7) {
        monthSet.add(t.date.slice(0, 7));
      }
    });

    const monthCount = Math.max(1, monthSet.size);
    return Math.round(totalIncome / monthCount);
  }

  /**
   * ประเมินค่าน้ำหนักความสำคัญของหมวดหมู่ในชีวิตจริง (ไม่หารเฉลี่ยเท่ากันเป๊ะ)
   */
  public static getCategoryWeight(category: Category, isNeeds: boolean): number {
    const name = category.name.toLowerCase();
    const icon = category.icon.toLowerCase();

    if (isNeeds) {
      if (name.includes('อาหาร') || name.includes('กิน') || icon.includes('utensils')) return 40;
      if (name.includes('บ้าน') || name.includes('ห้อง') || name.includes('เช่า') || name.includes('น้ำ') || name.includes('ไฟ') || icon.includes('home')) return 30;
      if (name.includes('เดินทาง') || name.includes('รถ') || icon.includes('car')) return 18;
      if (name.includes('สุขภาพ') || name.includes('ยา') || name.includes('แพทย์') || icon.includes('heartpulse')) return 6;
      if (name.includes('ศึกษา') || name.includes('เรียน') || icon.includes('graduationcap')) return 6;
      return 15; // default fallback weight for other needs
    } else {
      if (name.includes('ช้อป') || name.includes('ซื้อ') || name.includes('ของ') || icon.includes('shoppingbag')) return 45;
      if (name.includes('บันเทิง') || name.includes('เที่ยว') || name.includes('เล่น') || icon.includes('tv') || icon.includes('plane')) return 35;
      return 20; // default for misc/other wants
    }
  }

  /**
   * คำนวณการจัดสรรเงินเดือนออกเป็น 3 ตะกร้า พร้อมกระจายยอดแนะนำรายหมวดหมู่อย่างสมเหตุสมผล
   */
  public static calculateAllocation(
    salary: number,
    preset: AllocationPreset,
    customPct: { needs: number; wants: number; savings: number },
    categories: Category[]
  ): SalaryAdviceSummary {
    const safeSalary = Math.max(0, salary);
    const config = this.PRESET_CONFIGS[preset];

    const needsPct = preset === 'custom' ? customPct.needs : config.needs;
    const wantsPct = preset === 'custom' ? customPct.wants : config.wants;
    const savingsPct = preset === 'custom' ? customPct.savings : config.savings;

    const needsAmount = Math.round((safeSalary * needsPct) / 100);
    const wantsAmount = Math.round((safeSalary * wantsPct) / 100);
    const savingsAmount = Math.round((safeSalary * savingsPct) / 100);

    // จำแนกหมวดหมู่รายจ่ายออกเป็น Needs vs Wants ตามคีย์เวิร์ด
    const expenseCategories = categories.filter((c) => c.type === 'expense');

    const isNeedsCategory = (cat: Category): boolean => {
      const name = cat.name.toLowerCase();
      const icon = cat.icon.toLowerCase();
      return (
        name.includes('อาหาร') ||
        name.includes('เดินทาง') ||
        name.includes('รถ') ||
        name.includes('บ้าน') ||
        name.includes('ห้อง') ||
        name.includes('เช่า') ||
        name.includes('น้ำ') ||
        name.includes('ไฟ') ||
        name.includes('แพทย์') ||
        name.includes('ยา') ||
        name.includes('ประกัน') ||
        name.includes('การศึกษา') ||
        name.includes('เรียน') ||
        icon.includes('utensils') ||
        icon.includes('car') ||
        icon.includes('home') ||
        icon.includes('heartpulse') ||
        icon.includes('graduationcap')
      );
    };

    const needsCategories = expenseCategories.filter((c) => isNeedsCategory(c));
    const wantsCategories = expenseCategories.filter((c) => !isNeedsCategory(c));

    // แนะนำยอดจัดสรรลงหมวดหมู่อย่างสมดุลตามน้ำหนักพฤติกรรมจริง
    const buildCategorySuggestions = (cats: Category[], totalBucketAmount: number, isNeeds: boolean): CategorySuggestion[] => {
      if (cats.length === 0 || totalBucketAmount <= 0) return [];

      const weights = cats.map((c) => this.getCategoryWeight(c, isNeeds));
      const totalWeight = weights.reduce((sum, w) => sum + w, 0);

      let allocatedSum = 0;
      const suggestions: CategorySuggestion[] = cats.map((c, idx) => {
        const weight = weights[idx];
        const share = Math.round((totalBucketAmount * weight) / (totalWeight || 1));
        allocatedSum += share;
        return {
          categoryId: c.id,
          categoryName: c.name,
          icon: c.icon,
          color: c.color,
          suggestedLimit: share,
        };
      });

      // ปรับเศษเพื่อให้ผลรวมเท่ากับยอดงบประมาณเป๊ะ 100%
      const diff = totalBucketAmount - allocatedSum;
      if (diff !== 0 && suggestions.length > 0) {
        suggestions[0].suggestedLimit += diff;
      }

      return suggestions;
    };

    const buckets: BucketAllocation[] = [
      {
        bucketKey: 'needs',
        label: 'ค่าใช้จ่ายจำเป็น (Needs)',
        percentage: needsPct,
        amount: needsAmount,
        color: '#3b82f6', // Blue
        description: 'ปัจจัย 4: ค่าอาหาร, ค่าที่พัก, ค่าน้ำค่าไฟ, ค่าเดินทาง, สุขภาพ',
        suggestedCategories: buildCategorySuggestions(needsCategories, needsAmount, true),
      },
      {
        bucketKey: 'wants',
        label: 'ความสุขส่วนตัว (Wants)',
        percentage: wantsPct,
        amount: wantsAmount,
        color: '#f59e0b', // Amber/Orange
        description: 'การให้รางวัลตัวเอง: ช้อปปิ้ง, ท่องเที่ยว, บันเทิง, สังสรรค์',
        suggestedCategories: buildCategorySuggestions(wantsCategories, wantsAmount, false),
      },
      {
        bucketKey: 'savings',
        label: 'เงินออมและลงทุน (Savings)',
        percentage: savingsPct,
        amount: savingsAmount,
        color: '#10b981', // Emerald
        description: 'สร้างความมั่นคง: กองทุนฉุกเฉิน, เป้าหมายการออม, ลงทุนเพื่ออนาคต',
        suggestedCategories: [],
      },
    ];

    return {
      baseSalary: safeSalary,
      preset,
      presetLabel: config.label,
      totalExpenseBudget: needsAmount + wantsAmount,
      totalSavingsBudget: savingsAmount,
      buckets,
    };
  }
}
