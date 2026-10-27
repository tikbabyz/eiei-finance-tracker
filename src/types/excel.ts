import { FinancialSummary, CategoryBreakdownItem } from './analytics';
import { Transaction } from './transaction';

export interface ExcelExportItem extends Transaction {
  categoryName: string;
}

export interface ExcelExportPayload {
  summary: FinancialSummary;
  incomeTransactions: ExcelExportItem[];
  expenseTransactions: ExcelExportItem[];
  categoryBreakdown: CategoryBreakdownItem[];
  filterInfo: {
    periodLabel: string;
    dateRangeLabel: string;
    generatedAt: string;
  };
}
