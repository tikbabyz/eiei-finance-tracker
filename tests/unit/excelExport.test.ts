import { describe, it, expect } from 'vitest';
import { ExcelExportService } from '../../src/services/excel/ExcelExportService';
import { ExcelExportPayload } from '../../src/types/excel';

describe('ExcelExportService (US-10 Multi-Sheet Export)', () => {
  const payload: ExcelExportPayload = {
    summary: {
      totalIncome: 50000,
      totalExpense: 20000,
      netBalance: 30000,
      transactionCount: 2,
      incomeCount: 1,
      expenseCount: 1,
    },
    incomeTransactions: [
      {
        id: '1',
        type: 'income',
        amount: 50000,
        date: '2026-10-01',
        categoryId: 'cat-inc-salary',
        categoryName: 'เงินเดือน',
        description: 'เงินเดือนประจำเดือน',
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
    ],
    expenseTransactions: [
      {
        id: '2',
        type: 'expense',
        amount: 20000,
        date: '2026-10-02',
        categoryId: 'cat-exp-housing',
        categoryName: 'ที่อยู่อาศัย/ค่าน้ำค่าไฟ',
        description: '=SUM(1+1) Injection Attempt',
        createdAt: '2026-10-02T00:00:00Z',
        updatedAt: '2026-10-02T00:00:00Z',
      },
    ],
    categoryBreakdown: [
      {
        categoryId: 'cat-exp-housing',
        categoryName: 'ที่อยู่อาศัย/ค่าน้ำค่าไฟ',
        categoryType: 'expense',
        color: '#3B82F6',
        icon: 'Home',
        totalAmount: 20000,
        percentage: 100,
        transactionCount: 1,
      },
    ],
    filterInfo: {
      periodLabel: 'เดือนนี้',
      dateRangeLabel: '2026-10-01 ถึง 2026-10-31',
      generatedAt: '2026-10-27 09:30',
    },
  };

  it('generateExcelBlob should produce a valid Excel Blob with spreadsheet MIME type', async () => {
    const blob = await ExcelExportService.generateExcelBlob(payload);

    expect(blob).toBeDefined();
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(blob.size).toBeGreaterThan(0);
  });
});
