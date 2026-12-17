import { TransactionType } from './transaction';

export interface FinancialSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  transactionCount: number;
  incomeCount: number;
  expenseCount: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  categoryType: TransactionType;
  color: string;
  icon: string;
  totalAmount: number;
  percentage: number;
  transactionCount: number;
}

export interface MonthlyCashflowPoint {
  month: string; // YYYY-MM
  label: string; // e.g. ธ.ค. 2026
  income: number;
  expense: number;
  net: number;
  savingsRate: number; // % of income saved (0 when income === 0)
}

export type TimeFilterPeriod = 'all' | 'today' | 'this_week' | 'this_month' | 'this_year' | 'custom';

export interface TransactionFilter {
  period: TimeFilterPeriod;
  startDate?: string;
  endDate?: string;
  type?: 'all' | TransactionType;
  categoryId?: string;
  searchQuery?: string;
}
