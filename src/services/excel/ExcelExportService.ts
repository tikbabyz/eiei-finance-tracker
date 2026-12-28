import ExcelJS from 'exceljs';
import {
  ExcelExportItem,
  ExcelExportPayload,
  ExcelFilterInfo,
} from '../../types/excel';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { AccountBook, DEFAULT_BOOK_ID } from '../../types/book';
import { MonthlyBudget } from '../../types/budget';
import { SavingsGoal } from '../../types/savingsGoal';
import { DebtItem, DebtType } from '../../types/debt';
import { LifeCategory, PlannerTask, TaskPriority } from '../../types/planner';
import { CategoryBreakdownItem, FinancialSummary } from '../../types/analytics';
import { APP_METADATA } from '../../constants/storageKeys';
import { getTodayDateString, round2 } from '../../utils/dateUtils';
import {
  calculateAccruedInterest,
  calculateDailyInterest,
} from '../analytics/DebtInterestEngine';
import { sanitizeForExcel } from './excelSanitizer';

const BORDER_STYLE: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  cash_card: 'บัตรกดเงินสด',
  bnpl: 'Shopee / TikTok PayLater',
  installment_0: 'ผ่อน 0%',
  credit_card: 'บัตรเครดิต',
  personal_loan: 'สินเชื่อส่วนบุคคล',
  auto_loan: 'สินเชื่อรถยนต์',
  mortgage: 'สินเชื่อบ้าน',
  student_loan: 'กยศ. / การศึกษา',
  other: 'หนี้สินอื่นๆ',
};

const LIFE_CATEGORY_LABELS: Record<LifeCategory, string> = {
  work: 'งาน',
  personal: 'ส่วนตัว',
  health: 'สุขภาพ',
  errand: 'ธุระ',
  finance: 'การเงิน',
  family: 'ครอบครัว',
  other: 'อื่นๆ',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'สูง',
  medium: 'กลาง',
  low: 'ต่ำ',
};

export interface ExcelExportExtraData {
  budgets?: MonthlyBudget[];
  savingsGoals?: SavingsGoal[];
  debts?: DebtItem[];
  plannerTasks?: PlannerTask[];
  books?: AccountBook[];
}

export type ExcelExportPayloadWithBooks = ExcelExportPayload & {
  books?: AccountBook[];
};

export class ExcelExportService {
  private static styleBanner(
    sheet: ExcelJS.Worksheet,
    mergeRange: string,
    title: string,
    bgArgb: string
  ): void {
    sheet.mergeCells(mergeRange);
    const titleCell = sheet.getCell('A1');
    titleCell.value = sanitizeForExcel(title);
    titleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 36;
  }

  private static styleHeaderRow(row: ExcelJS.Row, bgArgb: string): void {
    row.height = 26;
    row.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = BORDER_STYLE;
    });
  }

  private static applyZebraAndBorders(row: ExcelJS.Row, rowIndexZeroBased: number): void {
    if (rowIndexZeroBased % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
      });
    }
    row.eachCell((cell) => {
      cell.border = BORDER_STYLE;
    });
  }

  private static buildSummaryFromTransactions(transactions: Transaction[]): FinancialSummary {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        incomeCount++;
      } else {
        totalExpense += tx.amount;
        expenseCount++;
      }
    }

    const roundedIncome = round2(totalIncome);
    const roundedExpense = round2(totalExpense);
    return {
      totalIncome: roundedIncome,
      totalExpense: roundedExpense,
      netBalance: round2(roundedIncome - roundedExpense),
      transactionCount: transactions.length,
      incomeCount,
      expenseCount,
    };
  }

  private static buildExpenseBreakdown(
    transactions: Transaction[],
    categories: Category[]
  ): CategoryBreakdownItem[] {
    const catMap = new Map<string, Category>();
    categories.forEach((c) => catMap.set(c.id, c));

    const stats = new Map<string, { total: number; count: number }>();
    let overall = 0;

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      overall += tx.amount;
      const cur = stats.get(tx.categoryId) || { total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      stats.set(tx.categoryId, cur);
    }

    overall = round2(overall);
    const items: CategoryBreakdownItem[] = [];
    stats.forEach((stat, catId) => {
      const cat = catMap.get(catId);
      const totalAmount = round2(stat.total);
      items.push({
        categoryId: catId,
        categoryName: cat?.name || 'หมวดหมู่อื่นๆ',
        categoryType: 'expense',
        color: cat?.color || '#9CA3AF',
        icon: cat?.icon || 'MoreHorizontal',
        totalAmount,
        percentage: overall > 0 ? round2((totalAmount / overall) * 100) : 0,
        transactionCount: stat.count,
      });
    });

    return items.sort((a, b) => b.totalAmount - a.totalAmount);
  }

  /**
   * ฟังก์ชันหลักสำหรับส่งออกรายงาน Excel สูงสุด 6 ชีทภาษาไทย
   * รองรับการเรียกใช้งานเดิมด้วย (transactions, categories, filterInfo)
   * และรองรับข้อมูลเพิ่มเติม (budgets, savingsGoals, debts, plannerTasks)
   */
  public static async exportToExcel(
    transactions: Transaction[],
    categories: Category[],
    filterInfo?: Partial<ExcelFilterInfo>,
    extra?: ExcelExportExtraData
  ): Promise<Blob> {
    const catMap = new Map<string, string>();
    categories.forEach((c) => catMap.set(c.id, c.name));

    const incomeTransactions: ExcelExportItem[] = [];
    const expenseTransactions: ExcelExportItem[] = [];

    for (const tx of transactions) {
      const item: ExcelExportItem = {
        ...tx,
        categoryName: catMap.get(tx.categoryId) || 'ไม่ระบุหมวดหมู่',
      };
      if (tx.type === 'income') {
        incomeTransactions.push(item);
      } else {
        expenseTransactions.push(item);
      }
    }

    const payload: ExcelExportPayloadWithBooks = {
      summary: this.buildSummaryFromTransactions(transactions),
      incomeTransactions,
      expenseTransactions,
      categoryBreakdown: this.buildExpenseBreakdown(transactions, categories),
      filterInfo: {
        periodLabel: filterInfo?.periodLabel || 'ทั้งหมด',
        dateRangeLabel: filterInfo?.dateRangeLabel || 'ข้อมูลทั้งหมด',
        generatedAt: filterInfo?.generatedAt || getTodayDateString(),
      },
      categories,
      budgets: extra?.budgets,
      savingsGoals: extra?.savingsGoals,
      debts: extra?.debts,
      plannerTasks: extra?.plannerTasks,
      books: extra?.books,
    };

    return this.generateExcelBlob(payload, extra?.books);
  }

  /**
   * สร้างไฟล์ Excel (.xlsx) สูงสุด 6 ชีทภาษาไทย:
   * 1. สรุปภาพรวม (always)
   * 2. รายการธุรกรรม (always)
   * 3. งบประมาณรายเดือน (when budgets provided & non-empty)
   * 4. เป้าหมายออมเงิน (when savingsGoals provided & non-empty)
   * 5. หนี้สินและผ่อนชำระ (when debts provided & non-empty)
   * 6. แผนชีวิตประจำวัน (when plannerTasks provided & non-empty)
   */
  public static async generateExcelBlob(
    payload: ExcelExportPayloadWithBooks,
    books?: AccountBook[]
  ): Promise<Blob> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = APP_METADATA.APP_NAME;
    workbook.created = new Date();

    const resolvedBooks = books ?? payload.books;
    const bookNameMap = new Map<string, string>();
    bookNameMap.set(DEFAULT_BOOK_ID, 'สมุดหลัก');
    resolvedBooks?.forEach((b) => bookNameMap.set(b.id, b.name));

    const categoryNameMap = new Map<string, string>();
    payload.categories?.forEach((c) => categoryNameMap.set(c.id, c.name));
    payload.categoryBreakdown.forEach((b) => categoryNameMap.set(b.categoryId, b.categoryName));
    payload.incomeTransactions.forEach((tx) => categoryNameMap.set(tx.categoryId, tx.categoryName));
    payload.expenseTransactions.forEach((tx) => categoryNameMap.set(tx.categoryId, tx.categoryName));

    // ==========================================
    // SHEET 1: สรุปภาพรวม
    // ==========================================
    const summarySheet = workbook.addWorksheet('สรุปภาพรวม', {
      views: [{ showGridLines: true }],
    });

    summarySheet.columns = [
      { key: 'colA', width: 12 },
      { key: 'colB', width: 28 },
      { key: 'colC', width: 18 },
      { key: 'colD', width: 22 },
      { key: 'colE', width: 18 },
    ];

    this.styleBanner(
      summarySheet,
      'A1:E1',
      `รายงานสรุปภาพรวมทางการเงิน (${APP_METADATA.APP_NAME})`,
      'FF1E293B'
    );

    // Filter metadata (sanitized against formula injection)
    const safePeriodLabel = sanitizeForExcel(payload.filterInfo.periodLabel);
    const safeDateRangeLabel = sanitizeForExcel(payload.filterInfo.dateRangeLabel);
    const safeGeneratedAt = sanitizeForExcel(payload.filterInfo.generatedAt);

    summarySheet.getCell('A3').value = 'ช่วงเวลา:';
    summarySheet.getCell('A3').font = { bold: true };
    summarySheet.mergeCells('B3:C3');
    summarySheet.getCell('B3').value = sanitizeForExcel(
      `${safePeriodLabel} (${safeDateRangeLabel})`
    );

    summarySheet.getCell('D3').value = 'วันที่ออกรายงาน:';
    summarySheet.getCell('D3').font = { bold: true };
    summarySheet.getCell('D3').alignment = { horizontal: 'right' };
    summarySheet.getCell('E3').value = safeGeneratedAt;

    // KPI Summary Cards
    const netColor = payload.summary.netBalance >= 0 ? 'FF0369A1' : 'FFDC2626';
    const netFill = payload.summary.netBalance >= 0 ? 'FFE0F2FE' : 'FFFEE2E2';
    const savingsRate =
      payload.summary.totalIncome > 0
        ? round2((payload.summary.netBalance / payload.summary.totalIncome) * 100)
        : 0;

    const kpiRows: Array<{
      rowNum: number;
      label: string;
      val: number;
      unit: string;
      numFmt: string;
      fontColor: string;
      fillColor: string;
      fontSize: number;
    }> = [
      {
        rowNum: 5,
        label: 'ยอดรวมรายรับทั้งหมด',
        val: round2(payload.summary.totalIncome),
        unit: 'บาท',
        numFmt: '#,##0.00',
        fontColor: 'FF065F46',
        fillColor: 'FFD1FAE5',
        fontSize: 12,
      },
      {
        rowNum: 6,
        label: 'ยอดรวมรายจ่ายทั้งหมด',
        val: round2(payload.summary.totalExpense),
        unit: 'บาท',
        numFmt: '#,##0.00',
        fontColor: 'FF991B1B',
        fillColor: 'FFFEE2E2',
        fontSize: 12,
      },
      {
        rowNum: 7,
        label: 'ยอดเงินคงเหลือสุทธิ',
        val: round2(payload.summary.netBalance),
        unit: 'บาท',
        numFmt: '#,##0.00',
        fontColor: netColor,
        fillColor: netFill,
        fontSize: 13,
      },
      {
        rowNum: 8,
        label: 'อัตราการออมสุทธิ',
        val: savingsRate / 100,
        unit: `${payload.summary.transactionCount} รายการ`,
        numFmt: '0.00%',
        fontColor: savingsRate >= 0 ? 'FF3730A3' : 'FFDC2626',
        fillColor: 'FFEEF2FF',
        fontSize: 11,
      },
    ];

    for (const kpi of kpiRows) {
      summarySheet.mergeCells(`A${kpi.rowNum}:C${kpi.rowNum}`);
      const labelCell = summarySheet.getCell(`A${kpi.rowNum}`);
      labelCell.value = kpi.label;
      labelCell.font = { bold: true, color: { argb: kpi.fontColor } };
      labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: kpi.fillColor } };
      labelCell.border = BORDER_STYLE;

      const valCell = summarySheet.getCell(`D${kpi.rowNum}`);
      valCell.value = kpi.val;
      valCell.numFmt = kpi.numFmt;
      valCell.font = { bold: true, size: kpi.fontSize, color: { argb: kpi.fontColor } };
      valCell.alignment = { horizontal: 'right' };
      valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: kpi.fillColor } };
      valCell.border = BORDER_STYLE;

      const unitCell = summarySheet.getCell(`E${kpi.rowNum}`);
      unitCell.value = kpi.unit;
      unitCell.font = { color: { argb: kpi.fontColor } };
      unitCell.alignment = { horizontal: 'center' };
      unitCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: kpi.fillColor } };
      unitCell.border = BORDER_STYLE;
      summarySheet.getRow(kpi.rowNum).height = 24;
    }

    // Category Breakdown Table on Summary Sheet
    const breakdownHeaderRow = summarySheet.getRow(10);
    breakdownHeaderRow.values = [
      'ลำดับ',
      'หมวดหมู่รายจ่าย',
      'จำนวนรายการ',
      'ยอดรวม (บาท)',
      'สัดส่วน (%)',
    ];
    this.styleHeaderRow(breakdownHeaderRow, 'FF4F46E5');

    let summaryRowIdx = 11;
    for (let i = 0; i < payload.categoryBreakdown.length; i++) {
      const b = payload.categoryBreakdown[i];
      const row = summarySheet.getRow(summaryRowIdx);
      row.values = [
        i + 1,
        sanitizeForExcel(b.categoryName),
        b.transactionCount,
        round2(b.totalAmount),
        b.percentage / 100,
      ];
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'center' };
      row.getCell(4).numFmt = '#,##0.00';
      row.getCell(4).alignment = { horizontal: 'right' };
      row.getCell(5).numFmt = '0.00%';
      row.getCell(5).alignment = { horizontal: 'right' };
      this.applyZebraAndBorders(row, i);
      summaryRowIdx++;
    }

    // ==========================================
    // SHEET 2: รายการธุรกรรม
    // ==========================================
    const txSheet = workbook.addWorksheet('รายการธุรกรรม', {
      views: [{ showGridLines: true }],
    });

    txSheet.columns = [
      { key: 'colA', width: 10 }, // ลำดับ
      { key: 'colB', width: 16 }, // วันที่
      { key: 'colC', width: 14 }, // ประเภท
      { key: 'colD', width: 24 }, // หมวดหมู่
      { key: 'colE', width: 38 }, // รายละเอียด
      { key: 'colF', width: 20 }, // จำนวนเงิน (บาท)
      { key: 'colG', width: 20 }, // สมุดบัญชี
    ];

    this.styleBanner(
      txSheet,
      'A1:G1',
      `รายละเอียดรายการธุรกรรมทั้งหมด (${APP_METADATA.APP_NAME})`,
      'FF0F766E'
    );

    const txHeaderRow = txSheet.getRow(3);
    txHeaderRow.values = [
      'ลำดับ',
      'วันที่',
      'ประเภท',
      'หมวดหมู่',
      'รายละเอียด',
      'จำนวนเงิน (บาท)',
      'สมุดบัญชี',
    ];
    this.styleHeaderRow(txHeaderRow, 'FF0D9488');

    const allTransactions = [...payload.incomeTransactions, ...payload.expenseTransactions].sort(
      (a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.createdAt.localeCompare(a.createdAt);
      }
    );

    let txRowIdx = 4;
    let totalInc = 0;
    let totalExp = 0;

    for (let i = 0; i < allTransactions.length; i++) {
      const item = allTransactions[i];
      const isIncome = item.type === 'income';
      if (isIncome) {
        totalInc += item.amount;
      } else {
        totalExp += item.amount;
      }

      const bookName = bookNameMap.get(item.bookId ?? DEFAULT_BOOK_ID) || 'สมุดหลัก';
      const row = txSheet.getRow(txRowIdx);
      row.values = [
        i + 1,
        sanitizeForExcel(item.date),
        isIncome ? 'รายรับ' : 'รายจ่าย',
        sanitizeForExcel(item.categoryName),
        sanitizeForExcel(item.description || '-'),
        round2(item.amount),
        sanitizeForExcel(bookName),
      ];

      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'center' };
      row.getCell(3).font = {
        bold: true,
        color: { argb: isIncome ? 'FF059669' : 'FFDC2626' },
      };
      row.getCell(6).numFmt = '#,##0.00';
      row.getCell(6).alignment = { horizontal: 'right' };
      row.getCell(6).font = {
        color: { argb: isIncome ? 'FF065F46' : 'FF991B1B' },
      };
      row.getCell(7).alignment = { horizontal: 'center' };

      this.applyZebraAndBorders(row, i);
      txRowIdx++;
    }

    totalInc = round2(totalInc);
    totalExp = round2(totalExp);
    const ledgerNet = round2(totalInc - totalExp);

    const txTotals: Array<{ label: string; value: number; fontColor: string; fillColor: string }> = [
      { label: 'รวมรายรับทั้งหมด', value: totalInc, fontColor: 'FF065F46', fillColor: 'FFD1FAE5' },
      { label: 'รวมรายจ่ายทั้งหมด', value: totalExp, fontColor: 'FF991B1B', fillColor: 'FFFEE2E2' },
      {
        label: 'คงเหลือสุทธิ',
        value: ledgerNet,
        fontColor: ledgerNet >= 0 ? 'FF0369A1' : 'FFDC2626',
        fillColor: ledgerNet >= 0 ? 'FFE0F2FE' : 'FFFEE2E2',
      },
    ];

    for (const total of txTotals) {
      const row = txSheet.getRow(txRowIdx);
      txSheet.mergeCells(`A${txRowIdx}:E${txRowIdx}`);
      row.getCell(1).value = total.label;
      row.getCell(1).font = { bold: true, color: { argb: total.fontColor } };
      row.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(6).value = total.value;
      row.getCell(6).numFmt = '#,##0.00';
      row.getCell(6).font = { bold: true, size: 12, color: { argb: total.fontColor } };
      row.getCell(6).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(7).value = '';
      row.height = 24;
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: total.fillColor } };
        cell.border = BORDER_STYLE;
      });
      txRowIdx++;
    }

    // ==========================================
    // SHEET 3: งบประมาณรายเดือน (Optional)
    // ==========================================
    if (payload.budgets && payload.budgets.length > 0) {
      const budgetSheet = workbook.addWorksheet('งบประมาณรายเดือน', {
        views: [{ showGridLines: true }],
      });

      budgetSheet.columns = [
        { key: 'colA', width: 10 },
        { key: 'colB', width: 16 },
        { key: 'colC', width: 22 },
        { key: 'colD', width: 18 },
        { key: 'colE', width: 48 },
      ];

      this.styleBanner(
        budgetSheet,
        'A1:E1',
        `แผนงบประมาณรายเดือน (${APP_METADATA.APP_NAME})`,
        'FF4338CA'
      );

      const bHeader = budgetSheet.getRow(3);
      bHeader.values = [
        'ลำดับ',
        'เดือน',
        'งบประมาณรวม (บาท)',
        'จำนวนหมวดที่ตั้งงบ',
        'รายละเอียดงบรายหมวด',
      ];
      this.styleHeaderRow(bHeader, 'FF4F46E5');

      const sortedBudgets = [...payload.budgets].sort((a, b) => b.month.localeCompare(a.month));
      sortedBudgets.forEach((budget, idx) => {
        const detailText =
          budget.categoryLimits.length > 0
            ? budget.categoryLimits
                .map((cl) => {
                  const name = categoryNameMap.get(cl.categoryId) || cl.categoryId;
                  return `${name}: ${round2(cl.limit).toLocaleString('th-TH')} บาท`;
                })
                .join(', ')
            : '-';

        const row = budgetSheet.getRow(4 + idx);
        row.values = [
          idx + 1,
          sanitizeForExcel(budget.month),
          round2(budget.totalBudget),
          budget.categoryLimits.length,
          sanitizeForExcel(detailText),
        ];
        row.getCell(1).alignment = { horizontal: 'center' };
        row.getCell(2).alignment = { horizontal: 'center' };
        row.getCell(3).numFmt = '#,##0.00';
        row.getCell(3).alignment = { horizontal: 'right' };
        row.getCell(4).alignment = { horizontal: 'center' };
        this.applyZebraAndBorders(row, idx);
      });
    }

    // ==========================================
    // SHEET 4: เป้าหมายออมเงิน (Optional)
    // ==========================================
    if (payload.savingsGoals && payload.savingsGoals.length > 0) {
      const goalSheet = workbook.addWorksheet('เป้าหมายออมเงิน', {
        views: [{ showGridLines: true }],
      });

      goalSheet.columns = [
        { key: 'colA', width: 10 },
        { key: 'colB', width: 28 },
        { key: 'colC', width: 20 },
        { key: 'colD', width: 20 },
        { key: 'colE', width: 20 },
        { key: 'colF', width: 16 },
        { key: 'colG', width: 16 },
        { key: 'colH', width: 32 },
      ];

      this.styleBanner(
        goalSheet,
        'A1:H1',
        `เป้าหมายการออมเงิน (${APP_METADATA.APP_NAME})`,
        'FF047857'
      );

      const gHeader = goalSheet.getRow(3);
      gHeader.values = [
        'ลำดับ',
        'ชื่อเป้าหมาย',
        'ยอดเป้าหมาย (บาท)',
        'ยอดออมปัจจุบัน (บาท)',
        'คงเหลือที่ต้องออม (บาท)',
        'ความคืบหน้า (%)',
        'กำหนดเวลา',
        'หมายเหตุ',
      ];
      this.styleHeaderRow(gHeader, 'FF059669');

      payload.savingsGoals.forEach((goal, idx) => {
        const remaining = Math.max(0, round2(goal.targetAmount - goal.currentAmount));
        const progressRatio = goal.targetAmount > 0 ? goal.currentAmount / goal.targetAmount : 0;

        const row = goalSheet.getRow(4 + idx);
        row.values = [
          idx + 1,
          sanitizeForExcel(goal.name),
          round2(goal.targetAmount),
          round2(goal.currentAmount),
          remaining,
          progressRatio,
          sanitizeForExcel(goal.deadline || '-'),
          sanitizeForExcel(goal.notes || '-'),
        ];

        row.getCell(1).alignment = { horizontal: 'center' };
        row.getCell(3).numFmt = '#,##0.00';
        row.getCell(3).alignment = { horizontal: 'right' };
        row.getCell(4).numFmt = '#,##0.00';
        row.getCell(4).alignment = { horizontal: 'right' };
        row.getCell(5).numFmt = '#,##0.00';
        row.getCell(5).alignment = { horizontal: 'right' };
        row.getCell(6).numFmt = '0.0%';
        row.getCell(6).alignment = { horizontal: 'right' };
        row.getCell(7).alignment = { horizontal: 'center' };
        this.applyZebraAndBorders(row, idx);
      });
    }

    // ==========================================
    // SHEET 5: หนี้สินและผ่อนชำระ (Optional)
    // ==========================================
    if (payload.debts && payload.debts.length > 0) {
      const debtSheet = workbook.addWorksheet('หนี้สินและผ่อนชำระ', {
        views: [{ showGridLines: true }],
      });

      debtSheet.columns = [
        { key: 'colA', width: 10 },
        { key: 'colB', width: 26 },
        { key: 'colC', width: 18 },
        { key: 'colD', width: 20 },
        { key: 'colE', width: 20 },
        { key: 'colF', width: 16 },
        { key: 'colG', width: 20 },
        { key: 'colH', width: 14 },
        { key: 'colI', width: 16 },
        { key: 'colJ', width: 28 },
        { key: 'colK', width: 18 },
        { key: 'colL', width: 20 },
        { key: 'colM', width: 22 },
      ];

      this.styleBanner(
        debtSheet,
        'A1:M1',
        `รายการหนี้สินและผ่อนชำระ (${APP_METADATA.APP_NAME})`,
        'FFBE123C'
      );

      const dHeader = debtSheet.getRow(3);
      dHeader.values = [
        'ลำดับ',
        'ชื่อหนี้สิน',
        'ประเภทหนี้',
        'ยอดหนี้รวม (บาท)',
        'ยอดคงเหลือ (บาท)',
        'ดอกเบี้ย (%/ปี)',
        'ผ่อนต่อเดือน (บาท)',
        'วันครบกำหนด',
        'สถานะ',
        'หมายเหตุ',
        'ดอกเบี้ย/วัน (บาท)',
        'ดอกเบี้ย/เดือน (บาท)',
        'ดอกเบี้ยที่จ่ายสะสม (บาท)',
      ];
      this.styleHeaderRow(dHeader, 'FFE11D48');

      payload.debts.forEach((debt, idx) => {
        const row = debtSheet.getRow(4 + idx);
        const scheduleSummary =
          debt.paymentMode === 'variable' && (debt.monthlySchedule?.length ?? 0) > 0
            ? `ตารางรายเดือน: ${debt.monthlySchedule
                .map(
                  (entry) =>
                    `${entry.month}: ${round2(entry.amount).toLocaleString('th-TH')}฿ (${entry.isPaid ? 'จ่ายแล้ว' : 'รอจ่าย'})`
                )
                .join(', ')}`
            : '';
        const providerPart = debt.provider ? `[${debt.provider}]` : '';
        const combinedNotes = [providerPart, debt.notes?.trim() || '', scheduleSummary]
          .filter(Boolean)
          .join(' | ');

        const effectiveApr = debt.isZeroPercent ? 0 : debt.interestRateAPR;
        const dailyInterest =
          debt.isActive && debt.remainingBalance > 0
            ? calculateDailyInterest(debt.remainingBalance, effectiveApr)
            : 0;
        const monthlyInterest =
          debt.isActive && debt.remainingBalance > 0
            ? calculateAccruedInterest(debt.remainingBalance, effectiveApr, 30)
            : 0;
        const totalInterestPaid = round2(
          (debt.paymentHistory ?? []).reduce((sum, rec) => sum + rec.interestPaid, 0)
        );

        row.values = [
          idx + 1,
          sanitizeForExcel(debt.name),
          DEBT_TYPE_LABELS[debt.debtType] || debt.debtType,
          round2(debt.totalAmount),
          round2(debt.remainingBalance),
          debt.isZeroPercent ? 0 : round2(debt.interestRateAPR) / 100,
          round2(debt.monthlyPayment),
          `ทุกวันที่ ${debt.dueDayOfMonth}`,
          debt.isActive ? 'กำลังผ่อนชำระ' : 'ปิดยอดแล้ว',
          sanitizeForExcel(combinedNotes || '-'),
          dailyInterest,
          monthlyInterest,
          totalInterestPaid,
        ];

        row.getCell(1).alignment = { horizontal: 'center' };
        row.getCell(3).alignment = { horizontal: 'center' };
        row.getCell(4).numFmt = '#,##0.00';
        row.getCell(4).alignment = { horizontal: 'right' };
        row.getCell(5).numFmt = '#,##0.00';
        row.getCell(5).alignment = { horizontal: 'right' };
        row.getCell(6).numFmt = '0.00%';
        row.getCell(6).alignment = { horizontal: 'right' };
        row.getCell(7).numFmt = '#,##0.00';
        row.getCell(7).alignment = { horizontal: 'right' };
        row.getCell(8).alignment = { horizontal: 'center' };
        row.getCell(9).alignment = { horizontal: 'center' };
        row.getCell(11).numFmt = '#,##0.00';
        row.getCell(11).alignment = { horizontal: 'right' };
        row.getCell(12).numFmt = '#,##0.00';
        row.getCell(12).alignment = { horizontal: 'right' };
        row.getCell(13).numFmt = '#,##0.00';
        row.getCell(13).alignment = { horizontal: 'right' };
        this.applyZebraAndBorders(row, idx);
      });
    }

    // ==========================================
    // SHEET 6: แผนชีวิตประจำวัน (Optional)
    // ==========================================
    if (payload.plannerTasks && payload.plannerTasks.length > 0) {
      const plannerSheet = workbook.addWorksheet('แผนชีวิตประจำวัน', {
        views: [{ showGridLines: true }],
      });

      plannerSheet.columns = [
        { key: 'colA', width: 10 },
        { key: 'colB', width: 14 },
        { key: 'colC', width: 12 },
        { key: 'colD', width: 32 },
        { key: 'colE', width: 16 },
        { key: 'colF', width: 14 },
        { key: 'colG', width: 22 },
        { key: 'colH', width: 16 },
        { key: 'colI', width: 30 },
      ];

      this.styleBanner(
        plannerSheet,
        'A1:I1',
        `แผนชีวิตและกิจกรรมประจำวัน (${APP_METADATA.APP_NAME})`,
        'FF6D28D9'
      );

      const pHeader = plannerSheet.getRow(3);
      pHeader.values = [
        'ลำดับ',
        'วันที่',
        'เวลา',
        'รายการแผนงาน',
        'หมวดชีวิต',
        'ความสำคัญ',
        'ค่าใช้จ่ายประมาณการ (บาท)',
        'สถานะ',
        'หมายเหตุ',
      ];
      this.styleHeaderRow(pHeader, 'FF7C3AED');

      payload.plannerTasks.forEach((task, idx) => {
        const row = plannerSheet.getRow(4 + idx);
        row.values = [
          idx + 1,
          sanitizeForExcel(task.date),
          sanitizeForExcel(task.time || '-'),
          sanitizeForExcel(task.title),
          LIFE_CATEGORY_LABELS[task.lifeCategory] || task.lifeCategory,
          PRIORITY_LABELS[task.priority] || task.priority,
          task.estimatedCost !== undefined ? round2(task.estimatedCost) : 0,
          task.isCompleted ? 'เสร็จสิ้น' : 'รอดำเนินการ',
          sanitizeForExcel(task.notes || '-'),
        ];

        row.getCell(1).alignment = { horizontal: 'center' };
        row.getCell(2).alignment = { horizontal: 'center' };
        row.getCell(3).alignment = { horizontal: 'center' };
        row.getCell(5).alignment = { horizontal: 'center' };
        row.getCell(6).alignment = { horizontal: 'center' };
        row.getCell(7).numFmt = '#,##0.00';
        row.getCell(7).alignment = { horizontal: 'right' };
        row.getCell(8).alignment = { horizontal: 'center' };
        this.applyZebraAndBorders(row, idx);
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  /**
   * สั่งให้เบราว์เซอร์ดาวน์โหลดไฟล์ Blob อัตโนมัติ
   */
  public static downloadExcelBlob(
    blob: Blob,
    filename = `CPK_Finance_Report_${getTodayDateString()}.xlsx`
  ): void {
    if (typeof window === 'undefined') return;

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}
