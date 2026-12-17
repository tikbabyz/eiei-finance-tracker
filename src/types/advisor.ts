import { DebtType } from './debt';

export type HealthGrade = 'excellent' | 'good' | 'fair' | 'needs_attention';

export type HealthPillarKey =
  | 'savings_rate'
  | 'emergency_fund'
  | 'debt_service_ratio'
  | 'budget_discipline'
  | 'recurring_burden';

export interface HealthPillar {
  key: HealthPillarKey;
  label: string;
  score: number;
  maxScore: number;
  percentage: number;
  metricValue: number;
  metricDisplay: string;
  benchmarkDisplay: string;
  status: HealthGrade;
  insight: string;
}

export interface AdvisorActionItem {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: 'savings' | 'debt' | 'budget' | 'recurring' | 'goal' | 'spending';
  title: string;
  description: string;
  impactText?: string;
}

export interface FinancialHealthReport {
  month: string; // YYYY-MM
  overallScore: number; // 0..100
  grade: HealthGrade;
  gradeLabel: string;
  summaryMessage: string;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  savingsRatePct: number;
  debtServiceRatioPct: number;
  emergencyFundMonths: number;
  recurringBurdenPct: number;
  pillars: HealthPillar[];
  actions: AdvisorActionItem[];
}

export type DebtPayoffStrategy = 'avalanche' | 'snowball';

export interface DebtPayoffOrderItem {
  debtId: string;
  debtName: string;
  debtType: DebtType;
  startingBalance: number;
  interestRateAPR: number;
  monthlyPayment: number;
  payoffMonth: number;
  payoffDate: string; // YYYY-MM
  totalInterestPaid: number;
  totalPaid: number;
  isZeroPercent: boolean;
}

export interface PayoffStrategyResult {
  strategy: DebtPayoffStrategy;
  strategyLabel: string;
  extraMonthlyPayment: number;
  totalStartingDebt: number;
  totalMonthlyMinimum: number;
  totalMonthsToDebtFree: number;
  projectedDebtFreeMonth: string; // YYYY-MM
  totalInterestPaid: number;
  totalAmountPaid: number;
  payoffOrder: DebtPayoffOrderItem[];
  isPayoffAchievable: boolean;
  warning?: string;
}

export interface ZeroPercentInstallmentAlert {
  activeCount: number;
  totalMonthlyCommitment: number;
  totalRemainingBalance: number;
  shareOfMonthlyIncomePct: number;
  severity: 'safe' | 'warning' | 'danger';
  message: string;
  items: Array<{
    debtId: string;
    name: string;
    monthlyPayment: number;
    remainingBalance: number;
    remainingMonths?: number;
  }>;
}

export interface DebtPayoffComparison {
  avalanche: PayoffStrategyResult;
  snowball: PayoffStrategyResult;
  recommendedStrategy: DebtPayoffStrategy;
  interestSavedByAvalanche: number;
  monthsSavedByAvalanche: number;
  recommendationReason: string;
  zeroPercentAlert: ZeroPercentInstallmentAlert;
}

export type GoalFeasibilityStatus =
  | 'completed'
  | 'on_track'
  | 'stretch'
  | 'at_risk'
  | 'overdue'
  | 'no_deadline';

export interface GoalFeasibilityItem {
  goalId: string;
  goalName: string;
  targetAmount: number;
  currentAmount: number;
  remainingAmount: number;
  progressPct: number;
  deadline?: string;
  monthsRemaining: number | null;
  requiredMonthlySaving: number;
  allocatedMonthlySaving: number;
  projectedCompletionMonth: string | null; // YYYY-MM
  status: GoalFeasibilityStatus;
  shortfallPerMonth: number;
  advice: string;
}

export interface GoalFeasibilityReport {
  totalTargetAmount: number;
  totalSavedAmount: number;
  totalRemainingAmount: number;
  availableMonthlySavingsBudget: number;
  totalRequiredMonthlySaving: number;
  monthlySurplusOrGap: number;
  isFullyFeasible: boolean;
  goals: GoalFeasibilityItem[];
  summaryAdvice: string;
}
