import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { ExcelExportService } from '../../src/services/excel/ExcelExportService';
import { ExcelExportPayload } from '../../src/types/excel';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';

async function loadWorkbookFromBlob(blob: Blob): Promise<ExcelJS.Workbook> {
  const arrayBuffer = await blob.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  return workbook;
}

describe('ExcelExportService (US-10 Multi-Sheet 6-Sheet Export & Styling)', () => {
  const basePayload: ExcelExportPayload = {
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

  it('generateExcelBlob should produce a valid 2-sheet Excel Blob and sanitize formula injection', async () => {
    const blob = await ExcelExportService.generateExcelBlob(basePayload);

    expect(blob).toBeDefined();
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(blob.size).toBeGreaterThan(0);

    const wb = await loadWorkbookFromBlob(blob);
    expect(wb.worksheets.map((ws) => ws.name)).toEqual(['สรุปภาพรวม', 'รายการธุรกรรม']);

    // Verify formula injection attempt in description is sanitized with leading apostrophe
    const txSheet = wb.getWorksheet('รายการธุรกรรม')!;
    const expenseDescCell = txSheet.getRow(4).getCell(5).value;
    expect(typeof expenseDescCell).toBe('string');
    expect(String(expenseDescCell).startsWith("'=")).toBe(true);
  });

  it('generateExcelBlob should generate all 6 Thai sheets when budgets, goals, debts, and plannerTasks are provided', async () => {
    const fullPayload: ExcelExportPayload = {
      ...basePayload,
      categories: DEFAULT_CATEGORIES,
      budgets: [
        {
          id: 'budget-2026-10',
          month: '2026-10',
          totalBudget: 25000,
          categoryLimits: [{ categoryId: 'cat-exp-housing', limit: 15000 }],
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
        },
      ],
      savingsGoals: [
        {
          id: '550e8400-e29b-41d4-a716-446655440001',
          name: 'กองทุนฉุกเฉิน',
          targetAmount: 100000,
          currentAmount: 40000,
          deadline: '2027-06-30',
          color: '#10b981',
          icon: 'PiggyBank',
          notes: 'ออมทุกเดือน',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
        },
      ],
      debts: [
        {
          id: 'debt-1',
          name: 'บัตรเครดิตธนาคาร A',
          debtType: 'credit_card',
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: 50000,
          remainingBalance: 25000,
          interestRateAPR: 16,
          monthlyPayment: 5000,
          dueDayOfMonth: 25,
          isZeroPercent: false,
          isActive: true,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
        },
        {
          id: 'debt-bnpl',
          name: 'SPayLater ปลายปี',
          debtType: 'bnpl',
          provider: 'Shopee SPayLater',
          paymentMode: 'variable',
          monthlySchedule: [
            { month: '2026-12', amount: 3450, isPaid: false },
            { month: '2027-01', amount: 1850, isPaid: false },
          ],
          totalAmount: 5300,
          remainingBalance: 5300,
          interestRateAPR: 0,
          monthlyPayment: 3450,
          dueDayOfMonth: 10,
          isZeroPercent: true,
          isActive: true,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
        },
      ],
      plannerTasks: [
        {
          id: 'task-1',
          title: 'จ่ายค่าเช่าห้อง',
          date: '2026-10-05',
          time: '10:00',
          lifeCategory: 'finance',
          priority: 'high',
          isCompleted: false,
          estimatedCost: 8500,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
        },
      ],
    };

    const blob = await ExcelExportService.generateExcelBlob(fullPayload);
    const wb = await loadWorkbookFromBlob(blob);

    expect(wb.worksheets.map((ws) => ws.name)).toEqual([
      'สรุปภาพรวม',
      'รายการธุรกรรม',
      'งบประมาณรายเดือน',
      'เป้าหมายออมเงิน',
      'หนี้สินและผ่อนชำระ',
      'แผนชีวิตประจำวัน',
    ]);

    const debtSheet = wb.getWorksheet('หนี้สินและผ่อนชำระ')!;
    expect(debtSheet.getRow(5).getCell(3).value).toBe('Shopee / TikTok PayLater');
    expect(String(debtSheet.getRow(5).getCell(10).value)).toContain('Shopee SPayLater');
    expect(String(debtSheet.getRow(5).getCell(10).value)).toContain('2026-12');
  });

  it('should style negative netBalance in red on both Summary and Transactions sheets', async () => {
    const deficitPayload: ExcelExportPayload = {
      ...basePayload,
      summary: {
        totalIncome: 10000,
        totalExpense: 20000,
        netBalance: -10000,
        transactionCount: 2,
        incomeCount: 1,
        expenseCount: 1,
      },
      incomeTransactions: [{ ...basePayload.incomeTransactions[0], amount: 10000 }],
      expenseTransactions: [{ ...basePayload.expenseTransactions[0], amount: 20000 }],
    };

    const blob = await ExcelExportService.generateExcelBlob(deficitPayload);
    const wb = await loadWorkbookFromBlob(blob);

    const summarySheet = wb.getWorksheet('สรุปภาพรวม')!;
    const summaryNetCell = summarySheet.getCell('D7');
    expect(summaryNetCell.value).toBe(-10000);
    expect(summaryNetCell.font?.color?.argb).toBe('FFDC2626');
    const summaryFill = summaryNetCell.fill as ExcelJS.FillPattern;
    expect(summaryFill.fgColor?.argb).toBe('FFFEE2E2');

    // Transactions sheet: rows 4 & 5 are the 2 transactions; rows 6, 7, 8 are total income, total expense, ledger net
    const txSheet = wb.getWorksheet('รายการธุรกรรม')!;
    const ledgerNetCell = txSheet.getRow(8).getCell(6);
    expect(ledgerNetCell.value).toBe(-10000);
    expect(ledgerNetCell.font?.color?.argb).toBe('FFDC2626');
  });
});
