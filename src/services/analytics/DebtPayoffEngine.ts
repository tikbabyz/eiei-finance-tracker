import {
  DebtPayoffComparison,
  DebtPayoffOrderItem,
  DebtPayoffStrategy,
  PayoffStrategyResult,
  ZeroPercentInstallmentAlert,
} from '../../types/advisor';
import {
  DebtItem,
  getDebtPaymentForMonth,
  getNextUnpaidScheduleItem,
} from '../../types/debt';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  isValidMonthString,
  round2,
  stepMonth,
} from '../../utils/dateUtils';

const MAX_SIMULATION_MONTHS = 360;

interface SimDebtState {
  debt: DebtItem;
  startingBalance: number;
  balance: number;
  effectiveApr: number;
  minPayment: number;
  isVariable: boolean;
  unpaidSchedule: Array<{ month: string; amount: number }>;
  lastScheduledMonth: string | null;
  interestPaid: number;
  totalPaid: number;
  payoffMonth: number | null;
}

const STRATEGY_LABELS: Record<DebtPayoffStrategy, string> = {
  avalanche: 'Avalanche (ปิดดอกเบี้ยสูงสุดก่อน)',
  snowball: 'Snowball (ปิดยอดหนี้เล็กสุดก่อน)',
};

function formatBaht(amount: number): string {
  return round2(amount).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function getEffectiveApr(debt: DebtItem): number {
  if (debt.isZeroPercent || debt.debtType === 'installment_0') {
    return 0;
  }
  return Math.max(0, round2(debt.interestRateAPR));
}

function sortPriorityTargets(states: SimDebtState[], strategy: DebtPayoffStrategy): SimDebtState[] {
  return [...states].sort((a, b) => {
    if (strategy === 'avalanche') {
      if (b.effectiveApr !== a.effectiveApr) return b.effectiveApr - a.effectiveApr;
      if (a.balance !== b.balance) return a.balance - b.balance;
    } else {
      if (a.balance !== b.balance) return a.balance - b.balance;
      if (b.effectiveApr !== a.effectiveApr) return b.effectiveApr - a.effectiveApr;
    }
    return a.debt.name.localeCompare(b.debt.name);
  });
}

export class DebtPayoffEngine {
  /**
   * จำลองแผนปิดหนี้แบบเดือนต่อเดือน (สูงสุด 360 เดือน) สำหรับกลยุทธ์ Avalanche หรือ Snowball
   * - จ่ายขั้นต่ำทุกก้อนที่ยังมียอดคงเหลือ
   * - นำเงินงวดที่ปลดล็อกจากหนี้ที่ปิดแล้ว + extraMonthlyPayment ไปโปะก้อนเป้าหมายตามกลยุทธ์
   * - ตรวจจับกรณีดอกเบี้ยสูงกว่ายอดผ่อน (Negative Amortization) เพื่อเตือนแทนการวนซ้ำไม่สิ้นสุด
   */
  public static simulateStrategy(
    debts: DebtItem[],
    strategy: DebtPayoffStrategy,
    extraMonthlyPayment = 0,
    referenceMonth: string = getCurrentMonthString()
  ): PayoffStrategyResult {
    const safeRefMonth = isValidMonthString(referenceMonth)
      ? referenceMonth
      : getCurrentMonthString();
    const safeExtra =
      Number.isFinite(extraMonthlyPayment) && extraMonthlyPayment > 0
        ? round2(extraMonthlyPayment)
        : 0;

    const activeDebts = debts.filter((d) => d.isActive && d.remainingBalance > 0);
    if (activeDebts.length === 0) {
      return {
        strategy,
        strategyLabel: STRATEGY_LABELS[strategy],
        extraMonthlyPayment: safeExtra,
        totalStartingDebt: 0,
        totalMonthlyMinimum: 0,
        totalMonthsToDebtFree: 0,
        projectedDebtFreeMonth: safeRefMonth,
        totalInterestPaid: 0,
        totalAmountPaid: 0,
        payoffOrder: [],
        isPayoffAchievable: true,
      };
    }

    const states: SimDebtState[] = activeDebts.map((debt) => {
      const isVariable =
        debt.paymentMode === 'variable' && (debt.monthlySchedule?.length ?? 0) > 0;
      const unpaidSchedule = isVariable
        ? [...debt.monthlySchedule]
            .filter((item) => !item.isPaid && item.amount > 0)
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => ({ month: item.month, amount: round2(item.amount) }))
        : [];
      const lastScheduledMonth =
        unpaidSchedule.length > 0 ? unpaidSchedule[unpaidSchedule.length - 1].month : null;

      let minPayment = Math.max(0, round2(debt.monthlyPayment));
      if (isVariable) {
        const refEntry = getDebtPaymentForMonth(debt, safeRefMonth);
        if (refEntry.scheduled && !refEntry.isPaid && refEntry.amount > 0) {
          minPayment = refEntry.amount;
        } else {
          const nextUnpaid =
            getNextUnpaidScheduleItem(debt, safeRefMonth) ?? getNextUnpaidScheduleItem(debt);
          minPayment = nextUnpaid ? round2(nextUnpaid.amount) : minPayment;
        }
      }

      return {
        debt,
        startingBalance: round2(debt.remainingBalance),
        balance: round2(debt.remainingBalance),
        effectiveApr: getEffectiveApr(debt),
        minPayment,
        isVariable,
        unpaidSchedule,
        lastScheduledMonth,
        interestPaid: 0,
        totalPaid: 0,
        payoffMonth: null,
      };
    });

    const totalStartingDebt = round2(states.reduce((sum, s) => sum + s.startingBalance, 0));
    const totalMonthlyMinimum = round2(states.reduce((sum, s) => sum + s.minPayment, 0));
    const fixedMonthlyMinimum = round2(
      states.filter((s) => !s.isVariable).reduce((sum, s) => sum + s.minPayment, 0)
    );
    const hasAnyVariableSchedule = states.some(
      (s) => s.isVariable && s.unpaidSchedule.length > 0
    );

    const resolveScheduledPaymentForSimMonth = (
      state: SimDebtState,
      simMonth: string,
      monthIndex: number
    ): number => {
      if (state.balance <= 0) return 0;
      if (!state.isVariable) return state.minPayment;

      if (monthIndex === 1) {
        const dueNow = state.unpaidSchedule
          .filter((item) => item.month <= simMonth)
          .reduce((sum, item) => sum + item.amount, 0);
        if (dueNow > 0) return round2(dueNow);
      } else {
        const exact = state.unpaidSchedule.find((item) => item.month === simMonth);
        if (exact) return exact.amount;
      }

      // If we're past the last scheduled month and balance still remains (e.g. accrued interest),
      // fall back to minPayment so the remaining balance can finish cleanly.
      if (state.lastScheduledMonth && simMonth > state.lastScheduledMonth) {
        return state.minPayment;
      }
      return 0;
    };

    let isPayoffAchievable = true;
    let warning: string | undefined;
    let monthsElapsed = 0;

    if (fixedMonthlyMinimum + safeExtra <= 0 && !hasAnyVariableSchedule) {
      isPayoffAchievable = false;
      warning =
        'ยอดผ่อนชำระรวมต่อเดือนเป็น 0 บาท ไม่สามารถปิดหนี้ได้ กรุณาระบุยอดผ่อนขั้นต่ำหรือเพิ่มยอดโปะต่อเดือน';
    } else {
      let prevTotalBalance = totalStartingDebt;
      let consecutiveNoProgressMonths = 0;

      for (let month = 1; month <= MAX_SIMULATION_MONTHS; month++) {
        monthsElapsed = month;
        const simMonth = stepMonth(safeRefMonth, month - 1);

        // 1. คิดดอกเบี้ยรายเดือนของทุกก้อนที่ยังมียอดคงเหลือ
        for (const state of states) {
          if (state.balance <= 0) continue;
          const monthlyInterest =
            state.effectiveApr > 0 ? round2((state.balance * state.effectiveApr) / 100 / 12) : 0;
          state.balance = round2(state.balance + monthlyInterest);
          state.interestPaid = round2(state.interestPaid + monthlyInterest);
        }

        // Compute scheduled variable payments due in this simMonth
        let variableScheduledThisMonth = 0;
        const scheduledByState = new Map<SimDebtState, number>();
        for (const state of states) {
          const required = resolveScheduledPaymentForSimMonth(state, simMonth, month);
          scheduledByState.set(state, required);
          if (state.isVariable) {
            variableScheduledThisMonth = round2(variableScheduledThisMonth + required);
          }
        }

        // 2. จ่ายขั้นต่ำ / ตามตารางงวดเดือนนี้ให้ทุกก้อนที่ยังไม่ปิดยอด
        let remainingPool = round2(fixedMonthlyMinimum + variableScheduledThisMonth + safeExtra);
        for (const state of states) {
          if (state.balance <= 0 || remainingPool <= 0) continue;
          const scheduledPay = scheduledByState.get(state) ?? 0;
          const payment = round2(Math.min(state.balance, scheduledPay, remainingPool));
          if (payment <= 0) continue;

          state.balance = round2(state.balance - payment);
          state.totalPaid = round2(state.totalPaid + payment);
          remainingPool = round2(remainingPool - payment);

          if (state.balance <= 0.009) {
            state.balance = 0;
            state.payoffMonth = month;
          }
        }

        // 3. นำเงินส่วนที่เหลือ (เงินโปะเพิ่ม + ยอดผ่อนที่ปลดล็อกจากหนี้ที่ปิดไปแล้ว) โปะตามกลยุทธ์
        while (remainingPool > 0) {
          const unpaid = states.filter((s) => s.balance > 0);
          if (unpaid.length === 0) break;

          const prioritized = sortPriorityTargets(unpaid, strategy);
          const target = prioritized[0];
          const extraPay = round2(Math.min(target.balance, remainingPool));
          if (extraPay <= 0) break;

          target.balance = round2(target.balance - extraPay);
          target.totalPaid = round2(target.totalPaid + extraPay);
          remainingPool = round2(remainingPool - extraPay);

          if (target.balance <= 0.009) {
            target.balance = 0;
            target.payoffMonth = month;
          }
        }

        // 4. ตรวจสอบว่าปิดหนี้ครบทุกก้อนแล้วหรือยัง
        const endTotalBalance = round2(states.reduce((sum, s) => sum + s.balance, 0));
        if (endTotalBalance <= 0) {
          break;
        }

        // 5. ตรวจจับกรณีดอกเบี้ย >= ยอดชำระต่อเดือน (หนี้ไม่ลดลงหรือเพิ่มขึ้น)
        // Skip negative-amortization warning during a gap month if a variable debt still has future scheduled bills
        const hasPendingFutureVariableBill = states.some(
          (s) =>
            s.balance > 0 &&
            s.isVariable &&
            s.lastScheduledMonth !== null &&
            simMonth < s.lastScheduledMonth
        );

        if (endTotalBalance >= prevTotalBalance && !hasPendingFutureVariableBill) {
          consecutiveNoProgressMonths += 1;
          if (consecutiveNoProgressMonths >= 3) {
            isPayoffAchievable = false;
            warning =
              'ยอดผ่อนชำระต่อเดือนไม่เพียงพอต่อดอกเบี้ยรายเดือน ทำให้ยอดหนี้ไม่ลดลง กรุณาเพิ่มยอดชำระหรือเจรจาลดดอกเบี้ย';
            break;
          }
        } else {
          consecutiveNoProgressMonths = 0;
        }

        prevTotalBalance = endTotalBalance;
      }

      if (isPayoffAchievable && states.some((s) => s.balance > 0)) {
        isPayoffAchievable = false;
        warning =
          'แผนผ่อนชำระปัจจุบันใช้เวลามากกว่า 30 ปี (360 เดือน) แนะนำให้เพิ่มยอดโปะต่อเดือนเพื่อลดดอกเบี้ยสะสม';
      }
    }

    const totalMonthsToDebtFree = isPayoffAchievable ? monthsElapsed : MAX_SIMULATION_MONTHS;
    const projectedDebtFreeMonth = stepMonth(safeRefMonth, totalMonthsToDebtFree);

    const orderedStates = [...states].sort((a, b) => {
      const monthA = a.payoffMonth ?? MAX_SIMULATION_MONTHS + 1;
      const monthB = b.payoffMonth ?? MAX_SIMULATION_MONTHS + 1;
      if (monthA !== monthB) return monthA - monthB;
      return a.startingBalance - b.startingBalance;
    });

    const payoffOrder: DebtPayoffOrderItem[] = orderedStates.map((s) => {
      const resolvedPayoffMonth = s.payoffMonth ?? MAX_SIMULATION_MONTHS;
      return {
        debtId: s.debt.id,
        debtName: s.debt.name,
        debtType: s.debt.debtType,
        startingBalance: s.startingBalance,
        interestRateAPR: s.effectiveApr,
        monthlyPayment: s.minPayment,
        payoffMonth: resolvedPayoffMonth,
        payoffDate: stepMonth(safeRefMonth, resolvedPayoffMonth),
        totalInterestPaid: round2(s.interestPaid),
        totalPaid: round2(s.totalPaid),
        isZeroPercent: s.effectiveApr === 0,
      };
    });

    const totalInterestPaid = round2(states.reduce((sum, s) => sum + s.interestPaid, 0));
    const totalAmountPaid = round2(states.reduce((sum, s) => sum + s.totalPaid, 0));

    return {
      strategy,
      strategyLabel: STRATEGY_LABELS[strategy],
      extraMonthlyPayment: safeExtra,
      totalStartingDebt,
      totalMonthlyMinimum,
      totalMonthsToDebtFree,
      projectedDebtFreeMonth,
      totalInterestPaid,
      totalAmountPaid,
      payoffOrder,
      isPayoffAchievable,
      warning,
    };
  }

  /**
   * วิเคราะห์และเตือนภาระรายการผ่อน 0% (Zero-Percent Installment Trap)
   * เกณฑ์ความเสี่ยงเทียบกับรายได้ต่อเดือน:
   * - < 15% = safe
   * - 15%..25% = warning
   * - > 25% (หรือมีภาระผ่อน 0% แต่รายได้ <= 0) = danger
   */
  public static analyzeZeroPercentInstallments(
    debts: DebtItem[],
    monthlyIncome: number,
    referenceMonth: string = getCurrentMonthString()
  ): ZeroPercentInstallmentAlert {
    const safeRefMonth = isValidMonthString(referenceMonth)
      ? referenceMonth
      : getCurrentMonthString();
    const safeIncome = Number.isFinite(monthlyIncome) ? Math.max(0, round2(monthlyIncome)) : 0;

    const zeroPercentDebts = debts.filter(
      (d) => d.isActive && d.remainingBalance > 0 && (d.isZeroPercent || d.debtType === 'installment_0')
    );

    const activeCount = zeroPercentDebts.length;
    const resolveMonthCommitment = (d: DebtItem): number =>
      d.paymentMode === 'variable'
        ? getDebtPaymentForMonth(d, safeRefMonth).amount
        : Math.max(0, round2(d.monthlyPayment));

    const totalMonthlyCommitment = round2(
      zeroPercentDebts.reduce((sum, d) => sum + resolveMonthCommitment(d), 0)
    );
    const totalRemainingBalance = round2(
      zeroPercentDebts.reduce((sum, d) => sum + Math.max(0, d.remainingBalance), 0)
    );

    const items = zeroPercentDebts.map((d) => {
      const monthPayment = resolveMonthCommitment(d);
      const remainingMonths =
        d.remainingMonths !== undefined
          ? d.remainingMonths
          : d.paymentMode === 'variable' && (d.monthlySchedule?.length ?? 0) > 0
            ? d.monthlySchedule.filter((entry) => !entry.isPaid && entry.amount > 0).length
            : monthPayment > 0
              ? Math.ceil(d.remainingBalance / monthPayment)
              : undefined;

      return {
        debtId: d.id,
        name: d.name,
        monthlyPayment: round2(monthPayment),
        remainingBalance: round2(d.remainingBalance),
        remainingMonths,
      };
    });

    if (activeCount === 0) {
      return {
        activeCount: 0,
        totalMonthlyCommitment: 0,
        totalRemainingBalance: 0,
        shareOfMonthlyIncomePct: 0,
        severity: 'safe',
        message: 'ไม่มีรายการผ่อน 0% ที่ค้างชำระอยู่ในขณะนี้ สภาพคล่องรายเดือนปลอดโปร่ง',
        items: [],
      };
    }

    const shareOfMonthlyIncomePct =
      safeIncome > 0
        ? round2((totalMonthlyCommitment / safeIncome) * 100)
        : totalMonthlyCommitment > 0
          ? 100
          : 0;

    let severity: 'safe' | 'warning' | 'danger' = 'safe';
    if (safeIncome <= 0 && totalMonthlyCommitment > 0) {
      severity = 'danger';
    } else if (shareOfMonthlyIncomePct > 25) {
      severity = 'danger';
    } else if (shareOfMonthlyIncomePct >= 15) {
      severity = 'warning';
    }

    const maxRemainingMonths = items.reduce(
      (max, item) => Math.max(max, item.remainingMonths ?? 0),
      0
    );
    const finishMonthText =
      maxRemainingMonths > 0
        ? ` คาดว่าจะผ่อนครบทั้งหมดภายใน ${formatThaiMonthAD(stepMonth(safeRefMonth, maxRemainingMonths))}`
        : '';

    let message: string;
    if (severity === 'danger') {
      message =
        safeIncome <= 0
          ? `พบรายการผ่อน 0% จำนวน ${activeCount} รายการ รวม ${formatBaht(totalMonthlyCommitment)} บาท/เดือน แต่ยังไม่มีรายรับรองรับ กรุณาระวังสภาพคล่องตึงตัวและงดเปิดรายการผ่อนใหม่${finishMonthText}`
          : `ระวังกับดักผ่อน 0%! ยอดผ่อนรวม ${formatBaht(totalMonthlyCommitment)} บาท/เดือน คิดเป็น ${shareOfMonthlyIncomePct.toFixed(1)}% ของรายได้ (เกินเกณฑ์ปลอดภัย 25%) แนะนำงดผ่อนเพิ่มจนกว่าจะปิดยอดเดิม${finishMonthText}`;
    } else if (severity === 'warning') {
      message = `ยอดผ่อน 0% จำนวน ${activeCount} รายการ รวม ${formatBaht(totalMonthlyCommitment)} บาท/เดือน คิดเป็น ${shareOfMonthlyIncomePct.toFixed(1)}% ของรายได้ ควรชะลอการผ่อนสินค้าชิ้นใหม่เพื่อรักษาสภาพคล่อง${finishMonthText}`;
    } else {
      message = `ยอดผ่อน 0% จำนวน ${activeCount} รายการ รวม ${formatBaht(totalMonthlyCommitment)} บาท/เดือน คิดเป็น ${shareOfMonthlyIncomePct.toFixed(1)}% ของรายได้ ยังอยู่ในเกณฑ์ปลอดภัย (< 15%)${finishMonthText}`;
    }

    return {
      activeCount,
      totalMonthlyCommitment,
      totalRemainingBalance,
      shareOfMonthlyIncomePct,
      severity,
      message,
      items,
    };
  }

  /**
   * เปรียบเทียบกลยุทธ์ปิดหนี้ Avalanche vs Snowball พร้อมคำแนะนำภาษาไทยและแจ้งเตือนผ่อน 0%
   */
  public static comparePayoffStrategies(
    debts: DebtItem[],
    extraMonthlyPayment = 0,
    referenceMonth: string = getCurrentMonthString(),
    monthlyIncome = 0
  ): DebtPayoffComparison {
    const safeRefMonth = isValidMonthString(referenceMonth)
      ? referenceMonth
      : getCurrentMonthString();

    const avalanche = this.simulateStrategy(debts, 'avalanche', extraMonthlyPayment, safeRefMonth);
    const snowball = this.simulateStrategy(debts, 'snowball', extraMonthlyPayment, safeRefMonth);
    const zeroPercentAlert = this.analyzeZeroPercentInstallments(debts, monthlyIncome, safeRefMonth);

    const interestSavedByAvalanche = round2(
      snowball.totalInterestPaid - avalanche.totalInterestPaid
    );
    const monthsSavedByAvalanche =
      snowball.totalMonthsToDebtFree - avalanche.totalMonthsToDebtFree;

    let recommendedStrategy: DebtPayoffStrategy = 'avalanche';
    let recommendationReason: string;

    if (avalanche.totalStartingDebt === 0) {
      recommendedStrategy = 'avalanche';
      recommendationReason = 'ยินดีด้วย! คุณไม่มีหนี้สินคงค้างในระบบ สามารถนำเงินส่วนเกินไปเพิ่มเป้าหมายการออมและการลงทุนได้เต็มที่';
    } else if (!avalanche.isPayoffAchievable && !snowball.isPayoffAchievable) {
      recommendedStrategy = 'avalanche';
      recommendationReason =
        'ยอดผ่อนชำระปัจจุบันไม่เพียงพอต่อการปิดหนี้ แนะนำให้เพิ่มยอดชำระต่อเดือนและเน้นโปะหนี้ดอกเบี้ยสูงสุดก่อน (Avalanche) เพื่อลดภาระดอกเบี้ยทบต้น';
    } else if (avalanche.isPayoffAchievable && !snowball.isPayoffAchievable) {
      recommendedStrategy = 'avalanche';
      recommendationReason =
        'แนะนำวิธี Avalanche เนื่องจากสามารถปิดหนี้ได้สำเร็จภายในกำหนดเวลาและควบคุมดอกเบี้ยได้ดีกว่าวิธี Snowball';
    } else if (interestSavedByAvalanche > 100 || monthsSavedByAvalanche > 0) {
      recommendedStrategy = 'avalanche';
      const monthPart =
        monthsSavedByAvalanche > 0 ? ` และปลดหนี้เร็วขึ้น ${monthsSavedByAvalanche} เดือน` : '';
      recommendationReason = `แนะนำวิธี Avalanche (ปิดดอกเบี้ยสูงก่อน) เพราะช่วยประหยัดดอกเบี้ยได้มากกว่าวิธี Snowball ถึง ${formatBaht(interestSavedByAvalanche)} บาท${monthPart}`;
    } else {
      recommendedStrategy = 'snowball';
      recommendationReason =
        interestSavedByAvalanche > 0
          ? `ดอกเบี้ยรวมของทั้งสองวิธีต่างกันเพียง ${formatBaht(interestSavedByAvalanche)} บาท แนะนำวิธี Snowball (ปิดยอดเล็กก่อน) เพื่อสร้างกำลังใจและปลดล็อกสภาพคล่องรายเดือนได้เร็วกว่า`
          : 'ทั้งสองวิธีเสียดอกเบี้ยรวมเท่ากัน แนะนำวิธี Snowball เพื่อปิดรายการหนี้ก้อนเล็กให้หมดไวและเพิ่มกำลังใจในการปลดหนี้';
    }

    return {
      avalanche,
      snowball,
      recommendedStrategy,
      interestSavedByAvalanche,
      monthsSavedByAvalanche,
      recommendationReason,
      zeroPercentAlert,
    };
  }
}

export const simulateDebtPayoffStrategy =
  DebtPayoffEngine.simulateStrategy.bind(DebtPayoffEngine);
export const comparePayoffStrategies =
  DebtPayoffEngine.comparePayoffStrategies.bind(DebtPayoffEngine);
export const analyzeZeroPercentInstallments =
  DebtPayoffEngine.analyzeZeroPercentInstallments.bind(DebtPayoffEngine);
