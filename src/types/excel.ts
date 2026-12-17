import { FinancialSummary, CategoryBreakdownItem } from './analytics';
import { Transaction } from './transaction';
import { Category } from './category';
import { MonthlyBudget } from './budget';
import { SavingsGoal } from './savingsGoal';
import { DebtItem } from './debt';
import { PlannerTask } from './planner';

export interface ExcelExportItem extends Transaction {
  categoryName: string;
}

export interface ExcelFilterInfo {
  periodLabel: string;
  dateRangeLabel: string;
  generatedAt: string;
}

export interface ExcelExportPayload {
  summary: FinancialSummary;
  incomeTransactions: ExcelExportItem[];
  expenseTransactions: ExcelExportItem[];
  categoryBreakdown: CategoryBreakdownItem[];
  filterInfo: ExcelFilterInfo;
  categories?: Category[];
  budgets?: MonthlyBudget[];
  savingsGoals?: SavingsGoal[];
  debts?: DebtItem[];
  plannerTasks?: PlannerTask[];
}

export interface ExcelExportOptions {
  transactions: Transaction[];
  categories: Category[];
  filterInfo?: Partial<ExcelFilterInfo>;
  budgets?: MonthlyBudget[];
  savingsGoals?: SavingsGoal[];
  debts?: DebtItem[];
  plannerTasks?: PlannerTask[];
  filename?: string;
}
