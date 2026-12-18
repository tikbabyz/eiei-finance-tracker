import {
  AdvisorActionItem,
  FinancialHealthReport,
  GoalFeasibilityItem,
  GoalFeasibilityReport,
  GoalFeasibilityStatus,
  HealthGrade,
  HealthPillar,
} from '../../types/advisor';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { DebtItem, getDebtPaymentForMonth } from '../../types/debt';
import { SavingsGoal } from '../../types/savingsGoal';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { MonthlyBudget } from '../../types/budget';
import { SalaryPlanSettings } from '../../types/salaryPlan';
import { BudgetRepository } from '../storage/BudgetRepository';
import { SalaryAdvisorEngine } from './SalaryAdvisorEngine';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  parseLocalDate,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

export interface FinancialHealthInput {
  transactions: Transaction[];
  categories: Category[];
  debts: DebtItem[];
  savingsGoals: SavingsGoal[];
  recurringTransactions: RecurringTransaction[];
  monthlyBudget?: MonthlyBudget;
  salaryPlan?: SalaryPlanSettings;
  month?: string; // YYYY-MM
  referenceDateStr?: string; // YYYY-MM-DD
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const AVG_DAYS_PER_MONTH = 30.4375;

const PRIORITY_RANK: Record<AdvisorActionItem['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function formatBaht(amount: number): string {
  return round2(amount).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function scoreToGrade(score: number, maxScore: number): HealthGrade {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 80) return 'excellent';
  if (pct >= 65) return 'good';
  if (pct >= 45) return 'fair';
  return 'needs_attention';
}

function overallScoreToGrade(score: number): { grade: HealthGrade; label: string } {
  if (score >= 80) return { grade: 'excellent', label: 'ดีเยี่ยม' };
  if (score >= 65) return { grade: 'good', label: 'ดี' };
  if (score >= 45) return { grade: 'fair', label: 'พอใช้' };
  return { grade: 'needs_attention', label: 'ต้องดูแลเร่งด่วน' };
}

function normalizeRecurringMonthlyAmount(rec: RecurringTransaction): number {
  switch (rec.frequency) {
    case 'daily':
      return rec.amount * 30;
    case 'weekly':
      return rec.amount * 4.33;
    case 'monthly':
      return rec.amount;
    case 'yearly':
      return rec.amount / 12;
    default:
      return rec.amount;
  }
}

export class HealthScoreEngine {
  /**
   * ประเมินสุขภาพทางการเงินแบบองค์รวม 0-100 คะแนน ครอบคลุม 5 เสาหลักภาษาไทย
   * 1. อัตราการออมจริง (25 คะแนน)
   * 2. เงินสำรองฉุกเฉิน (20 คะแนน)
   * 3. ภาระหนี้ต่อรายได้ DSR ตามเกณฑ์ ธปท. (25 คะแนน)
   * 4. ภาระรายจ่ายประจำ (15 คะแนน)
   * 5. วินัยงบประมาณ (15 คะแนน)
   */
  public static calculateFinancialHealth(input: FinancialHealthInput): FinancialHealthReport {
    const targetMonth =
      input.month && isValidMonthString(input.month) ? input.month : getCurrentMonthString();
    const referenceDateStr =
      input.referenceDateStr && isValidCalendarDate(input.referenceDateStr)
        ? input.referenceDateStr
        : getTodayDateString();

    const categoryMap = new Map<string, Category>();
    for (const cat of input.categories) {
      categoryMap.set(cat.id, cat);
    }

    const monthTxs = input.transactions.filter((tx) => tx.date.startsWith(targetMonth));
    let rawIncome = 0;
    let rawExpense = 0;
    let monthNeedsExpense = 0;

    for (const tx of monthTxs) {
      if (tx.type === 'income') {
        rawIncome += tx.amount;
      } else if (tx.type === 'expense') {
        rawExpense += tx.amount;
        const cat = categoryMap.get(tx.categoryId);
        if (cat && SalaryAdvisorEngine.resolveCategoryBucket(cat) === 'needs') {
          monthNeedsExpense += tx.amount;
        }
      }
    }

    const monthlyIncome = round2(rawIncome);
    const monthlyExpense = round2(rawExpense);
    const monthlyNet = round2(monthlyIncome - monthlyExpense);
    const fallbackSalary = Math.max(0, round2(input.salaryPlan?.baseSalary ?? 0));
    const incomeBaseForRatios = monthlyIncome > 0 ? monthlyIncome : fallbackSalary;

    const actions: AdvisorActionItem[] = [];

    // -------------------------------------------------------------------------
    // Pillar 1: อัตราการออมจริง (Savings Rate — max 25 pts)
    // -------------------------------------------------------------------------
    let savingsRatePct = 0;
    if (monthlyIncome > 0) {
      savingsRatePct = round2((monthlyNet / monthlyIncome) * 100);
    } else if (monthlyExpense > 0) {
      savingsRatePct =
        incomeBaseForRatios > 0 ? round2((monthlyNet / incomeBaseForRatios) * 100) : -100;
    }

    let savingsScore = 0;
    let savingsInsight: string;

    if (monthlyIncome === 0 && monthlyExpense === 0) {
      savingsScore = 0;
      savingsInsight = 'ยังไม่มีข้อมูลรายรับ-รายจ่ายในเดือนนี้ บันทึกรายการเพื่อเริ่มวัดอัตราการออมจริง';
    } else if (monthlyNet < 0) {
      savingsScore = 0;
      savingsInsight = `เดือนนี้รายจ่ายมากกว่ารายรับ (ติดลบ ${formatBaht(Math.abs(monthlyNet))} บาท หรือ ${savingsRatePct.toFixed(1)}%) ควรทบทวนรายจ่ายที่ไม่จำเป็นทันที`;
      actions.push({
        id: 'action-savings-deficit',
        priority: 'high',
        category: 'savings',
        title: 'หยุดภาวะรายจ่ายเกินรายรับในเดือนนี้',
        description: `ขณะนี้ยอดสุทธิติดลบ ${formatBaht(Math.abs(monthlyNet))} บาท แนะนำชะลอรายจ่ายหมวด Wants และตรวจสอบบิลประจำ`,
        impactText: `ลดรายจ่าย ${formatBaht(Math.abs(monthlyNet))} บาท เพื่อกลับสู่จุดคุ้มทุน`,
      });
    } else if (savingsRatePct >= 20) {
      savingsScore = 25;
      savingsInsight = `ยอดเยี่ยม! อัตราการออมจริงอยู่ที่ ${savingsRatePct.toFixed(1)}% สูงกว่าเกณฑ์มาตรฐาน ≥ 20%`;
    } else if (savingsRatePct >= 15) {
      savingsScore = Math.min(24, Math.round(20 + ((savingsRatePct - 15) / 5) * 5));
      savingsInsight = `อัตราการออมอยู่ที่ ${savingsRatePct.toFixed(1)}% ใกล้ถึงเป้าหมาย 20% แล้ว`;
    } else if (savingsRatePct >= 10) {
      savingsScore = Math.round(14 + ((savingsRatePct - 10) / 5) * 6);
      savingsInsight = `อัตราการออม ${savingsRatePct.toFixed(1)}% อยู่ในระดับปานกลาง ลองเพิ่มการออมให้ถึง 20%`;
      actions.push({
        id: 'action-savings-boost',
        priority: 'medium',
        category: 'savings',
        title: 'เพิ่มอัตราการออมให้ถึง 20% ของรายได้',
        description: `ปัจจุบันออมได้ ${savingsRatePct.toFixed(1)}% แนะนำโอนเงินออมอัตโนมัติทันทีในวันเงินเดือนออก`,
      });
    } else if (savingsRatePct >= 5) {
      savingsScore = Math.round(8 + ((savingsRatePct - 5) / 5) * 6);
      savingsInsight = `อัตราการออม ${savingsRatePct.toFixed(1)}% ค่อนข้างต่ำ ควรปรับลดรายจ่ายฟุ่มเฟือย`;
      actions.push({
        id: 'action-savings-low',
        priority: 'medium',
        category: 'savings',
        title: 'เพิ่มวินัยการออมรายเดือน',
        description: `อัตราการออมปัจจุบัน ${savingsRatePct.toFixed(1)}% ต่ำกว่าเกณฑ์แนะนำ 20% ควรกันเงินออมก่อนใช้จ่าย`,
      });
    } else {
      savingsScore = savingsRatePct > 0 ? Math.max(2, Math.round((savingsRatePct / 5) * 7)) : 0;
      savingsInsight = `อัตราการออม ${savingsRatePct.toFixed(1)}% ต่ำมาก แทบไม่มีเงินเหลือเก็บในเดือนนี้`;
      actions.push({
        id: 'action-savings-critical',
        priority: 'high',
        category: 'savings',
        title: 'เร่งสร้างเงินเหลือเก็บประจำเดือน',
        description: `อัตราการออมเหลือเพียง ${savingsRatePct.toFixed(1)}% ลองใช้แผน 50/30/20 หรือ 40/30/20/10 ช่วยคุมรายจ่าย`,
      });
    }

    const savingsPillar: HealthPillar = {
      key: 'savings_rate',
      label: 'อัตราการออมจริง',
      score: savingsScore,
      maxScore: 25,
      percentage: round2((savingsScore / 25) * 100),
      metricValue: savingsRatePct,
      metricDisplay: `${savingsRatePct.toFixed(1)}%`,
      benchmarkDisplay: 'เป้าหมาย ≥ 20%',
      status: scoreToGrade(savingsScore, 25),
      insight: savingsInsight,
    };

    // -------------------------------------------------------------------------
    // Pillar 2: เงินสำรองฉุกเฉิน (Emergency Fund — max 20 pts)
    // -------------------------------------------------------------------------
    const totalSaved = round2(
      input.savingsGoals.reduce((sum, goal) => sum + Math.max(0, goal.currentAmount), 0)
    );

    // ประมาณค่าใช้จ่ายจำเป็น (Needs) ต่อเดือนจากเดือนปัจจุบัน หรือ fallback อย่างเหมาะสม
    let monthlyEssentialExpense = round2(monthNeedsExpense);
    if (monthlyEssentialExpense <= 0) {
      // ลองเฉลี่ยรายจ่าย Needs ย้อนหลังจากธุรกรรมทั้งหมด
      const needsByMonth = new Map<string, number>();
      for (const tx of input.transactions) {
        if (tx.type !== 'expense' || !tx.date || tx.date.length < 7) continue;
        const cat = categoryMap.get(tx.categoryId);
        if (cat && SalaryAdvisorEngine.resolveCategoryBucket(cat) === 'needs') {
          const m = tx.date.slice(0, 7);
          needsByMonth.set(m, (needsByMonth.get(m) ?? 0) + tx.amount);
        }
      }
      if (needsByMonth.size > 0) {
        let sumNeeds = 0;
        needsByMonth.forEach((v) => {
          sumNeeds += v;
        });
        monthlyEssentialExpense = round2(sumNeeds / needsByMonth.size);
      }
    }
    if (monthlyEssentialExpense <= 0 && monthlyExpense > 0) {
      monthlyEssentialExpense = monthlyExpense;
    }
    if (monthlyEssentialExpense <= 0) {
      const recurringNeeds = input.recurringTransactions
        .filter((r) => r.isActive && r.type === 'expense')
        .reduce((sum, r) => sum + normalizeRecurringMonthlyAmount(r), 0);
      if (recurringNeeds > 0) {
        monthlyEssentialExpense = round2(recurringNeeds);
      } else if (input.salaryPlan && input.salaryPlan.baseSalary > 0) {
        monthlyEssentialExpense = round2(
          (input.salaryPlan.baseSalary * input.salaryPlan.needsPercentage) / 100
        );
      }
    }

    let emergencyFundMonths = 0;
    if (monthlyEssentialExpense > 0) {
      emergencyFundMonths = round2(totalSaved / monthlyEssentialExpense);
    } else if (totalSaved > 0) {
      emergencyFundMonths = 6;
    }

    let emergencyScore = 0;
    let emergencyInsight: string;

    if (emergencyFundMonths >= 6) {
      emergencyScore = 20;
      emergencyInsight = `แข็งแกร่ง! มีเงินสำรองครอบคลุมค่าใช้จ่ายจำเป็นประมาณ ${emergencyFundMonths.toFixed(1)} เดือน (ถึงเกณฑ์ 6 เดือน)`;
    } else if (emergencyFundMonths >= 3) {
      emergencyScore = Math.min(20, Math.round(14 + ((emergencyFundMonths - 3) / 3) * 6));
      emergencyInsight = `มีเงินสำรองครอบคลุม ${emergencyFundMonths.toFixed(1)} เดือน อยู่ในเกณฑ์ดี แนะนำสะสมต่อให้ครบ 6 เดือน`;
      actions.push({
        id: 'action-emergency-6m',
        priority: 'low',
        category: 'savings',
        title: 'เติมเงินสำรองฉุกเฉินให้ครบ 6 เดือน',
        description: `ปัจจุบันมีเงินสำรอง ${emergencyFundMonths.toFixed(1)} เดือน ควรสะสมเพิ่มอีกประมาณ ${formatBaht(Math.max(0, 6 * monthlyEssentialExpense - totalSaved))} บาท`,
      });
    } else if (emergencyFundMonths >= 1) {
      emergencyScore = Math.round(6 + ((emergencyFundMonths - 1) / 2) * 8);
      emergencyInsight = `มีเงินสำรองเพียง ${emergencyFundMonths.toFixed(1)} เดือน ควรเร่งออมให้ถึงขั้นต่ำ 3-6 เดือน`;
      actions.push({
        id: 'action-emergency-3m',
        priority: 'medium',
        category: 'savings',
        title: 'สร้างเงินสำรองฉุกเฉินให้ได้อย่างน้อย 3 เดือน',
        description: `ปัจจุบันมีเงินออมสะสม ${formatBaht(totalSaved)} บาท (${emergencyFundMonths.toFixed(1)} เดือนของรายจ่ายจำเป็น)`,
      });
    } else if (emergencyFundMonths > 0) {
      emergencyScore = Math.max(1, Math.round(emergencyFundMonths * 6));
      emergencyInsight = `เงินสำรองฉุกเฉินยังน้อยกว่า 1 เดือน (${emergencyFundMonths.toFixed(1)} เดือน) มีความเสี่ยงหากเกิดเหตุไม่คาดฝัน`;
      actions.push({
        id: 'action-emergency-critical',
        priority: 'high',
        category: 'savings',
        title: 'เริ่มสร้างกองทุนฉุกเฉินเป็นเป้าหมายแรก',
        description: 'ควรมีเงินสดสำรองอย่างน้อย 3-6 เท่าของค่าใช้จ่ายจำเป็นรายเดือนเพื่อป้องกันการก่อหนี้ฉุกเฉิน',
      });
    } else {
      emergencyScore = 0;
      emergencyInsight = 'ยังไม่มีเงินสำรองฉุกเฉินในเป้าหมายการออม แนะนำตั้งเป้าหมายกองทุนฉุกเฉินทันที';
      actions.push({
        id: 'action-emergency-zero',
        priority: 'high',
        category: 'savings',
        title: 'ตั้งเป้าหมายกองทุนฉุกเฉินทันที',
        description: 'สร้างเป้าหมายการออม "เงินสำรองฉุกเฉิน" และทยอยออมอย่างสม่ำเสมอทุกเดือน',
      });
    }

    const emergencyPillar: HealthPillar = {
      key: 'emergency_fund',
      label: 'เงินสำรองฉุกเฉิน',
      score: emergencyScore,
      maxScore: 20,
      percentage: round2((emergencyScore / 20) * 100),
      metricValue: emergencyFundMonths,
      metricDisplay: `${emergencyFundMonths.toFixed(1)} เดือน`,
      benchmarkDisplay: 'เป้าหมาย 6 เดือน',
      status: scoreToGrade(emergencyScore, 20),
      insight: emergencyInsight,
    };

    // -------------------------------------------------------------------------
    // Pillar 3: ภาระหนี้ต่อรายได้ (DSR — max 25 pts, เกณฑ์ ธปท.)
    // -------------------------------------------------------------------------
    const activeDebts = input.debts.filter((d) => d.isActive && d.remainingBalance > 0);
    const totalMonthlyDebtPayment = round2(
      activeDebts.reduce((sum, d) => {
        const payment =
          d.paymentMode === 'variable'
            ? getDebtPaymentForMonth(d, targetMonth).amount
            : Math.max(0, d.monthlyPayment);
        return sum + Math.max(0, payment);
      }, 0)
    );

    let debtServiceRatioPct = 0;
    let dsrScore = 25;
    let dsrInsight: string;

    if (totalMonthlyDebtPayment === 0) {
      debtServiceRatioPct = 0;
      dsrScore = 25;
      dsrInsight = 'ยอดเยี่ยม! ไม่มีภาระผ่อนหนี้รายเดือน (DSR 0%)';
    } else if (incomeBaseForRatios <= 0) {
      debtServiceRatioPct = 100;
      dsrScore = 0;
      dsrInsight = `มีภาระผ่อนหนี้ ${formatBaht(totalMonthlyDebtPayment)} บาท/เดือน แต่ยังไม่มีข้อมูลรายได้รองรับ`;
      actions.push({
        id: 'action-dsr-no-income',
        priority: 'high',
        category: 'debt',
        title: 'บันทึกฐานรายได้เพื่อประเมินสัดส่วนภาระหนี้',
        description: `คุณมีภาระผ่อนหนี้ ${formatBaht(totalMonthlyDebtPayment)} บาท/เดือน ควรวางแผนชำระด้วยกลยุทธ์ Avalanche`,
      });
    } else {
      debtServiceRatioPct = round2((totalMonthlyDebtPayment / incomeBaseForRatios) * 100);
      if (debtServiceRatioPct <= 15) {
        dsrScore = 25;
        dsrInsight = `ภาระหนี้อยู่ที่ ${debtServiceRatioPct.toFixed(1)}% ของรายได้ ต่ำมากและปลอดภัยสูงตามเกณฑ์ ธปท.`;
      } else if (debtServiceRatioPct <= 30) {
        dsrScore = 20;
        dsrInsight = `ภาระหนี้อยู่ที่ ${debtServiceRatioPct.toFixed(1)}% ของรายได้ ยังอยู่ในเกณฑ์เหมาะสมของ ธปท. (≤ 30%)`;
      } else if (debtServiceRatioPct <= 40) {
        dsrScore = 12;
        dsrInsight = `ภาระหนี้ ${debtServiceRatioPct.toFixed(1)}% เริ่มสูงกว่าเกณฑ์แนะนำ 30% ควรงดก่อหนี้ใหม่และเริ่มวางแผนโปะหนี้`;
        actions.push({
          id: 'action-dsr-warning',
          priority: 'high',
          category: 'debt',
          title: 'ลดสัดส่วนภาระหนี้ (DSR) ให้ต่ำกว่า 30%',
          description: `ปัจจุบันยอดผ่อนคิดเป็น ${debtServiceRatioPct.toFixed(1)}% ของรายได้ แนะนำใช้เครื่องมือจำลองปิดหนี้เพื่อลดดอกเบี้ย`,
        });
      } else {
        dsrScore = debtServiceRatioPct <= 50 ? 6 : debtServiceRatioPct <= 60 ? 3 : 0;
        dsrInsight = `ภาระหนี้อยู่ในระดับวิกฤต (${debtServiceRatioPct.toFixed(1)}% เกิน 40% ของรายได้) ควรปรับโครงสร้างหนี้หรือหยุดก่อหนี้ใหม่ทันที`;
        actions.push({
          id: 'action-dsr-danger',
          priority: 'high',
          category: 'debt',
          title: 'ภาระหนี้เกิน 40% ของรายได้ — ต้องเร่งปลดหนี้',
          description: `ยอดผ่อน ${formatBaht(totalMonthlyDebtPayment)} บาท/เดือน (${debtServiceRatioPct.toFixed(1)}%) สูงเกินเกณฑ์ปลอดภัย ธปท. แนะนำใช้แผน 40/30/20/10 และปิดหนี้ดอกเบี้ยสูงสุดก่อน`,
        });
      }
    }

    const dsrPillar: HealthPillar = {
      key: 'debt_service_ratio',
      label: 'ภาระหนี้ต่อรายได้ (DSR)',
      score: dsrScore,
      maxScore: 25,
      percentage: round2((dsrScore / 25) * 100),
      metricValue: debtServiceRatioPct,
      metricDisplay: `${debtServiceRatioPct.toFixed(1)}%`,
      benchmarkDisplay: 'เกณฑ์ ธปท. ≤ 30%',
      status: scoreToGrade(dsrScore, 25),
      insight: dsrInsight,
    };

    // -------------------------------------------------------------------------
    // Pillar 4: ภาระรายจ่ายประจำ (Fixed Recurring Burden — max 15 pts)
    // -------------------------------------------------------------------------
    const activeRecurringExpenses = input.recurringTransactions.filter(
      (r) => r.isActive && r.type === 'expense'
    );
    const monthlyRecurringExpense = round2(
      activeRecurringExpenses.reduce((sum, r) => sum + normalizeRecurringMonthlyAmount(r), 0)
    );

    let recurringBurdenPct = 0;
    let recurringScore = 15;
    let recurringInsight: string;

    if (monthlyRecurringExpense === 0) {
      recurringBurdenPct = 0;
      recurringScore = 15;
      recurringInsight = 'ไม่มีภาระรายจ่ายประจำผูกมัดสูง สภาพคล่องยืดหยุ่นดีมาก';
    } else if (incomeBaseForRatios <= 0) {
      recurringBurdenPct = 100;
      recurringScore = 2;
      recurringInsight = `มีรายจ่ายประจำเฉลี่ย ${formatBaht(monthlyRecurringExpense)} บาท/เดือน แต่ยังไม่มีรายได้รองรับ`;
    } else {
      recurringBurdenPct = round2((monthlyRecurringExpense / incomeBaseForRatios) * 100);
      if (recurringBurdenPct <= 40) {
        recurringScore = 15;
        recurringInsight = `รายจ่ายประจำคิดเป็น ${recurringBurdenPct.toFixed(1)}% ของรายได้ อยู่ในเกณฑ์คล่องตัว (≤ 40%)`;
      } else if (recurringBurdenPct <= 55) {
        recurringScore = 10;
        recurringInsight = `รายจ่ายประจำอยู่ที่ ${recurringBurdenPct.toFixed(1)}% ของรายได้ ควรทบทวนสมาชิก/บริการรายเดือนที่ไม่จำเป็น`;
      } else if (recurringBurdenPct <= 70) {
        recurringScore = 6;
        recurringInsight = `รายจ่ายประจำค่อนข้างตึง (${recurringBurdenPct.toFixed(1)}% ของรายได้) ควรตัดค่าใช้จ่ายผูกมัดบางรายการ`;
        actions.push({
          id: 'action-recurring-high',
          priority: 'medium',
          category: 'recurring',
          title: 'ทบทวนและลดภาระรายจ่ายประจำรายเดือน',
          description: `รายจ่ายประจำเฉลี่ย ${formatBaht(monthlyRecurringExpense)} บาท/เดือน (${recurringBurdenPct.toFixed(1)}% ของรายได้) สูงกว่าเกณฑ์แนะนำ 40%`,
        });
      } else {
        recurringScore = 2;
        recurringInsight = `รายจ่ายประจำสูงมากถึง ${recurringBurdenPct.toFixed(1)}% ของรายได้ แทบไม่เหลือสภาพคล่องสำหรับเรื่องฉุกเฉิน`;
        actions.push({
          id: 'action-recurring-critical',
          priority: 'high',
          category: 'recurring',
          title: 'ลดภาระรายจ่ายประจำที่สูงเกิน 70%',
          description: `รายจ่ายผูกมัด ${formatBaht(monthlyRecurringExpense)} บาท/เดือน ทำให้สภาพคล่องตึงตัวมาก ควรพิจารณายกเลิกบริการที่ไม่ได้ใช้`,
        });
      }
    }

    const recurringPillar: HealthPillar = {
      key: 'recurring_burden',
      label: 'ภาระรายจ่ายประจำ',
      score: recurringScore,
      maxScore: 15,
      percentage: round2((recurringScore / 15) * 100),
      metricValue: recurringBurdenPct,
      metricDisplay: `${recurringBurdenPct.toFixed(1)}%`,
      benchmarkDisplay: 'แนะนำ ≤ 40%',
      status: scoreToGrade(recurringScore, 15),
      insight: recurringInsight,
    };

    // -------------------------------------------------------------------------
    // Pillar 5: วินัยงบประมาณ (Budget Discipline — max 15 pts)
    // -------------------------------------------------------------------------
    let budgetScore = 10;
    let budgetMetricValue = 0;
    let budgetMetricDisplay = 'ยังไม่ตั้งงบ';
    let budgetInsight =
      'ยังไม่ได้ตั้งงบประมาณประจำเดือน แนะนำตั้งงบเพื่อช่วยคุมการใช้จ่ายและรับคะแนนเต็มด้านวินัยการเงิน';

    if (!input.monthlyBudget || input.monthlyBudget.totalBudget <= 0) {
      actions.push({
        id: 'action-budget-setup',
        priority: 'low',
        category: 'budget',
        title: 'ตั้งงบประมาณประจำเดือน',
        description: `สร้างงบประมาณสำหรับเดือน ${formatThaiMonthAD(targetMonth)} เพื่อให้ระบบช่วยเตือนเมื่อใช้จ่ายเกินกรอบ`,
      });
    } else {
      const budgetSummary = BudgetRepository.calculateSummary(
        input.monthlyBudget,
        input.transactions,
        input.categories,
        targetMonth,
        referenceDateStr
      );
      budgetMetricValue = budgetSummary.overallPercentage;
      budgetMetricDisplay = `${budgetSummary.overallPercentage}% ของงบ`;

      let overallPart = 0;
      if (budgetSummary.overallPercentage <= 80) {
        overallPart = 10;
      } else if (budgetSummary.overallPercentage <= 100) {
        overallPart = 8;
      } else if (budgetSummary.overallPercentage <= 115) {
        overallPart = 4;
      } else {
        overallPart = 0;
      }

      let categoryPart = 5;
      if (budgetSummary.categories.length > 0) {
        const withinLimit = budgetSummary.categories.filter((c) => c.percentage <= 100).length;
        categoryPart = Math.round((withinLimit / budgetSummary.categories.length) * 5);
      } else if (budgetSummary.overallPercentage > 100) {
        categoryPart = 0;
      }

      budgetScore = Math.min(15, overallPart + categoryPart);

      if (budgetSummary.overallPercentage <= 100 && categoryPart === 5) {
        budgetInsight = `คุมงบประมาณได้ดีมาก! ใช้ไป ${budgetSummary.overallPercentage}% และทุกหมวดยังอยู่ในวงเงินที่กำหนด`;
      } else if (budgetSummary.overallPercentage <= 100) {
        const overCats = budgetSummary.categories.filter((c) => c.percentage > 100).length;
        budgetInsight = `งบรวมยังอยู่ในกรอบ (${budgetSummary.overallPercentage}%) แต่มี ${overCats} หมวดที่ใช้เกินวงเงินย่อย`;
      } else {
        const overAmount = Math.abs(budgetSummary.totalRemaining);
        budgetInsight = `ใช้จ่ายเกินงบประมาณรวมไปแล้ว ${formatBaht(overAmount)} บาท (${budgetSummary.overallPercentage}%)`;
        actions.push({
          id: 'action-budget-over',
          priority: 'high',
          category: 'budget',
          title: 'ควบคุมรายจ่ายที่เกินงบประมาณเดือนนี้',
          description: `ยอดใช้จ่ายเกินงบที่ตั้งไว้ ${formatBaht(overAmount)} บาท ควรชะลอรายจ่ายไม่จำเป็นในช่วงที่เหลือของเดือน`,
        });
      }
    }

    const budgetPillar: HealthPillar = {
      key: 'budget_discipline',
      label: 'วินัยงบประมาณ',
      score: budgetScore,
      maxScore: 15,
      percentage: round2((budgetScore / 15) * 100),
      metricValue: budgetMetricValue,
      metricDisplay: budgetMetricDisplay,
      benchmarkDisplay: 'ใช้ไม่เกิน 100% ของงบ',
      status: scoreToGrade(budgetScore, 15),
      insight: budgetInsight,
    };

    const pillars: HealthPillar[] = [
      savingsPillar,
      emergencyPillar,
      dsrPillar,
      recurringPillar,
      budgetPillar,
    ];

    const overallScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(pillars.reduce((sum, pillar) => sum + pillar.score, 0))
      )
    );
    const { grade, label: gradeLabel } = overallScoreToGrade(overallScore);

    let summaryMessage: string;
    if (grade === 'excellent') {
      summaryMessage = `สุขภาพการเงินของคุณอยู่ในระดับดีเยี่ยม (${overallScore}/100 คะแนน) รักษาวินัยการออมและต่อยอดการลงทุนต่อไป`;
    } else if (grade === 'good') {
      summaryMessage = `สุขภาพการเงินอยู่ในเกณฑ์ดี (${overallScore}/100 คะแนน) ปรับปรุงเพิ่มเติมอีกเล็กน้อยจะถึงระดับดีเยี่ยม`;
    } else if (grade === 'fair') {
      summaryMessage = `สุขภาพการเงินอยู่ในระดับพอใช้ (${overallScore}/100 คะแนน) ควรโฟกัสจุดอ่อนตามคำแนะนำด้านล่างเพื่อเสริมความมั่นคง`;
    } else {
      summaryMessage = `สุขภาพการเงินต้องได้รับการดูแลเร่งด่วน (${overallScore}/100 คะแนน) แนะนำลดภาระหนี้หรือรายจ่ายเกินตัวก่อนเป็นอันดับแรก`;
    }

    actions.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

    return {
      month: targetMonth,
      overallScore,
      grade,
      gradeLabel,
      summaryMessage,
      monthlyIncome,
      monthlyExpense,
      monthlyNet,
      savingsRatePct,
      debtServiceRatioPct,
      emergencyFundMonths,
      recurringBurdenPct,
      pillars,
      actions,
    };
  }

  /**
   * วิเคราะห์ความเป็นไปได้ของเป้าหมายการออมทั้งหมดเทียบกับกำลังการออมต่อเดือน
   */
  public static analyzeGoalFeasibility(
    goals: SavingsGoal[],
    monthlySavingsCapacity: number,
    todayStr: string = getTodayDateString()
  ): GoalFeasibilityReport {
    const safeToday = isValidCalendarDate(todayStr) ? todayStr : getTodayDateString();
    const todayDate = parseLocalDate(safeToday);
    const todayMonth = safeToday.slice(0, 7);
    const availableMonthlySavingsBudget = Number.isFinite(monthlySavingsCapacity)
      ? Math.max(0, round2(monthlySavingsCapacity))
      : 0;

    const totalTargetAmount = round2(goals.reduce((s, g) => s + Math.max(0, g.targetAmount), 0));
    const totalSavedAmount = round2(goals.reduce((s, g) => s + Math.max(0, g.currentAmount), 0));
    const totalRemainingAmount = round2(
      goals.reduce((s, g) => s + Math.max(0, g.targetAmount - g.currentAmount), 0)
    );

    if (goals.length === 0) {
      return {
        totalTargetAmount: 0,
        totalSavedAmount: 0,
        totalRemainingAmount: 0,
        availableMonthlySavingsBudget,
        totalRequiredMonthlySaving: 0,
        monthlySurplusOrGap: availableMonthlySavingsBudget,
        isFullyFeasible: true,
        goals: [],
        summaryAdvice:
          'ยังไม่มีเป้าหมายการออมในระบบ แนะนำเริ่มตั้งเป้าหมายแรก เช่น กองทุนฉุกเฉิน 3-6 เดือน',
      };
    }

    // ขั้นที่ 1: ประเมินความต้องการออมรายเดือนของแต่ละเป้าหมาย
    interface DraftGoal {
      goal: SavingsGoal;
      remainingAmount: number;
      progressPct: number;
      monthsRemaining: number | null;
      requiredMonthlySaving: number;
      isCompleted: boolean;
      isOverdue: boolean;
      hasDeadline: boolean;
    }

    const drafts: DraftGoal[] = goals.map((goal) => {
      const remainingAmount = Math.max(0, round2(goal.targetAmount - goal.currentAmount));
      const progressPct =
        goal.targetAmount > 0
          ? Math.min(100, round2((goal.currentAmount / goal.targetAmount) * 100))
          : 100;
      const isCompleted = remainingAmount === 0;

      if (isCompleted) {
        return {
          goal,
          remainingAmount: 0,
          progressPct: 100,
          monthsRemaining: 0,
          requiredMonthlySaving: 0,
          isCompleted: true,
          isOverdue: false,
          hasDeadline: Boolean(goal.deadline),
        };
      }

      if (goal.deadline && isValidCalendarDate(goal.deadline)) {
        if (goal.deadline < safeToday) {
          return {
            goal,
            remainingAmount,
            progressPct,
            monthsRemaining: 0,
            requiredMonthlySaving: remainingAmount,
            isCompleted: false,
            isOverdue: true,
            hasDeadline: true,
          };
        }

        const deadlineDate = parseLocalDate(goal.deadline);
        const daysDiff = Math.max(
          0,
          Math.round((deadlineDate.getTime() - todayDate.getTime()) / MS_PER_DAY)
        );
        const monthsRemaining = Math.max(1, Math.round(daysDiff / AVG_DAYS_PER_MONTH));
        const requiredMonthlySaving = round2(remainingAmount / monthsRemaining);

        return {
          goal,
          remainingAmount,
          progressPct,
          monthsRemaining,
          requiredMonthlySaving,
          isCompleted: false,
          isOverdue: false,
          hasDeadline: true,
        };
      }

      return {
        goal,
        remainingAmount,
        progressPct,
        monthsRemaining: null,
        requiredMonthlySaving: 0,
        isCompleted: false,
        isOverdue: false,
        hasDeadline: false,
      };
    });

    const deadlineDrafts = drafts.filter((d) => !d.isCompleted && d.hasDeadline);
    const noDeadlineDrafts = drafts.filter((d) => !d.isCompleted && !d.hasDeadline);

    const totalRequiredMonthlySaving = round2(
      deadlineDrafts.reduce((sum, d) => sum + d.requiredMonthlySaving, 0)
    );
    const monthlySurplusOrGap = round2(
      availableMonthlySavingsBudget - totalRequiredMonthlySaving
    );

    const surplusForNoDeadline =
      monthlySurplusOrGap > 0 && noDeadlineDrafts.length > 0
        ? round2(monthlySurplusOrGap / noDeadlineDrafts.length)
        : 0;

    // ขั้นที่ 2: จัดสรรกำลังการออมและระบุสถานะความเป็นไปได้ของแต่ละเป้าหมาย
    const goalItems: GoalFeasibilityItem[] = drafts.map((draft) => {
      if (draft.isCompleted) {
        return {
          goalId: draft.goal.id,
          goalName: draft.goal.name,
          targetAmount: round2(draft.goal.targetAmount),
          currentAmount: round2(draft.goal.currentAmount),
          remainingAmount: 0,
          progressPct: 100,
          deadline: draft.goal.deadline,
          monthsRemaining: 0,
          requiredMonthlySaving: 0,
          allocatedMonthlySaving: 0,
          projectedCompletionMonth: todayMonth,
          status: 'completed',
          shortfallPerMonth: 0,
          advice: 'ยินดีด้วย! เป้าหมายนี้บรรลุยอดที่ตั้งไว้ครบถ้วนแล้ว',
        };
      }

      let allocatedMonthlySaving = 0;
      if (draft.hasDeadline) {
        if (totalRequiredMonthlySaving <= 0) {
          allocatedMonthlySaving = 0;
        } else if (availableMonthlySavingsBudget >= totalRequiredMonthlySaving) {
          allocatedMonthlySaving = draft.requiredMonthlySaving;
        } else {
          allocatedMonthlySaving = round2(
            (availableMonthlySavingsBudget * draft.requiredMonthlySaving) /
              totalRequiredMonthlySaving
          );
        }
      } else {
        allocatedMonthlySaving = surplusForNoDeadline;
      }

      const shortfallPerMonth = draft.hasDeadline
        ? round2(Math.max(0, draft.requiredMonthlySaving - allocatedMonthlySaving))
        : 0;

      const projectedCompletionMonth =
        allocatedMonthlySaving > 0
          ? stepMonth(
              todayMonth,
              Math.min(600, Math.max(1, Math.ceil(draft.remainingAmount / allocatedMonthlySaving)))
            )
          : null;

      let status: GoalFeasibilityStatus;
      let advice: string;
      const dailyRequired = round2(draft.requiredMonthlySaving / 30);

      if (!draft.hasDeadline) {
        status = 'no_deadline';
        advice =
          allocatedMonthlySaving > 0 && projectedCompletionMonth
            ? `ยังไม่ได้กำหนดวันสิ้นสุด หากออมเดือนละ ${formatBaht(allocatedMonthlySaving)} บาท คาดว่าจะสำเร็จภายใน ${formatThaiMonthAD(projectedCompletionMonth)}`
            : 'ยังไม่ได้กำหนดวันสิ้นสุด แนะนำกำหนดเป้าหมายเวลาเพื่อคำนวณแผนออมที่ชัดเจน';
      } else if (draft.isOverdue) {
        status = 'overdue';
        advice = `เลยกำหนดเป้าหมายแล้ว ยังขาดอีก ${formatBaht(draft.remainingAmount)} บาท แนะนำขยายวันกำหนดเวลาใหม่ให้สอดคล้องกับกำลังการออม`;
      } else if (shortfallPerMonth <= 0) {
        status = 'on_track';
        advice = `ตามแผน! ออมเดือนละ ${formatBaht(draft.requiredMonthlySaving)} บาท (วันละประมาณ ${formatBaht(dailyRequired)} บาท) จะถึงเป้าทันกำหนด`;
      } else if (allocatedMonthlySaving >= draft.requiredMonthlySaving * 0.7) {
        status = 'stretch';
        advice = `ค่อนข้างตึงตัว ต้องออมเดือนละ ${formatBaht(draft.requiredMonthlySaving)} บาท (ขาดอีก ${formatBaht(shortfallPerMonth)} บาท/เดือน) ลองลดรายจ่ายย่อยหรือยืดเวลาเล็กน้อย`;
      } else {
        status = 'at_risk';
        advice = `เสี่ยงไม่ทันกำหนด ต้องออมเดือนละ ${formatBaht(draft.requiredMonthlySaving)} บาท (วันละ ${formatBaht(dailyRequired)} บาท) แต่จัดสรรได้เพียง ${formatBaht(allocatedMonthlySaving)} บาท/เดือน`;
      }

      return {
        goalId: draft.goal.id,
        goalName: draft.goal.name,
        targetAmount: round2(draft.goal.targetAmount),
        currentAmount: round2(draft.goal.currentAmount),
        remainingAmount: draft.remainingAmount,
        progressPct: draft.progressPct,
        deadline: draft.goal.deadline,
        monthsRemaining: draft.monthsRemaining,
        requiredMonthlySaving: draft.requiredMonthlySaving,
        allocatedMonthlySaving,
        projectedCompletionMonth,
        status,
        shortfallPerMonth,
        advice,
      };
    });

    const hasOverdue = goalItems.some((item) => item.status === 'overdue');
    const isFullyFeasible = monthlySurplusOrGap >= 0 && !hasOverdue;

    let summaryAdvice: string;
    if (totalRemainingAmount === 0) {
      summaryAdvice = 'ยอดเยี่ยมมาก! คุณบรรลุเป้าหมายการออมทุกเป้าหมายครบ 100% แล้ว';
    } else if (isFullyFeasible) {
      summaryAdvice =
        totalRequiredMonthlySaving > 0
          ? `แผนการออมมีความเป็นไปได้สูง! ต้องออมรวม ${formatBaht(totalRequiredMonthlySaving)} บาท/เดือน และยังมีกำลังออมเหลือเผื่ออีก ${formatBaht(monthlySurplusOrGap)} บาท/เดือน`
          : `กำลังการออม ${formatBaht(availableMonthlySavingsBudget)} บาท/เดือน พร้อมจัดสรรให้เป้าหมายระยะยาวของคุณ`;
    } else if (hasOverdue) {
      summaryAdvice =
        'มีเป้าหมายที่เลยกำหนดเวลาแล้ว แนะนำอัปเดตวันเป้าหมายใหม่และจัดลำดับความสำคัญเป้าหมายหลักก่อน';
    } else {
      summaryAdvice = `เป้าหมายที่มีกำหนดเวลาต้องใช้เงินออมรวม ${formatBaht(totalRequiredMonthlySaving)} บาท/เดือน ซึ่งเกินกำลังออมปัจจุบันอยู่ ${formatBaht(Math.abs(monthlySurplusOrGap))} บาท/เดือน แนะนำยืดระยะเวลาบางเป้าหมายหรือเพิ่มอัตราการออม`;
    }

    return {
      totalTargetAmount,
      totalSavedAmount,
      totalRemainingAmount,
      availableMonthlySavingsBudget,
      totalRequiredMonthlySaving,
      monthlySurplusOrGap,
      isFullyFeasible,
      goals: goalItems,
      summaryAdvice,
    };
  }
}

export const calculateFinancialHealth =
  HealthScoreEngine.calculateFinancialHealth.bind(HealthScoreEngine);
export const analyzeGoalFeasibility =
  HealthScoreEngine.analyzeGoalFeasibility.bind(HealthScoreEngine);
