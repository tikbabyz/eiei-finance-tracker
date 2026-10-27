import ExcelJS from 'exceljs';
import { ExcelExportPayload } from '../../types/excel';
import { sanitizeForExcel } from './excelSanitizer';

export class ExcelExportService {
  /**
   * สร้างไฟล์ Excel (.xlsx) แบบ 2 ชีท พร้อมจัดสไตล์ สีหัวตาราง เส้นขอบ และฟอร์แมตตัวเลขสกุลเงิน
   */
  public static async generateExcelBlob(payload: ExcelExportPayload): Promise<Blob> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CPK Income & Expense Tracker';
    workbook.created = new Date();

    const BORDER_STYLE: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    };

    // ==========================================
    // SHEET 1: ภาพรวมและรายรับ (Overview & Income)
    // ==========================================
    const incomeSheet = workbook.addWorksheet('ภาพรวมและรายรับ', {
      views: [{ showGridLines: true }],
    });

    // กำหนดความกว้างคอลัมน์
    incomeSheet.columns = [
      { key: 'colA', width: 10 }, // ลำดับ
      { key: 'colB', width: 16 }, // วันที่
      { key: 'colC', width: 24 }, // หมวดหมู่
      { key: 'colD', width: 36 }, // รายละเอียด
      { key: 'colE', width: 20 }, // จำนวนเงิน (บาท)
    ];

    // 1.1 หัวเรื่องรายงาน
    incomeSheet.mergeCells('A1:E1');
    const titleCell = incomeSheet.getCell('A1');
    titleCell.value = 'รายงานสรุปภาพรวมทางการเงินและรายรับ (CPK Expense Tracker)';
    titleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }, // Slate 800
    };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    incomeSheet.getRow(1).height = 36;

    // 1.2 ข้อมูลช่วงเวลาและวันที่ออกรายงาน
    incomeSheet.getCell('A3').value = 'ช่วงเวลาที่เลือก:';
    incomeSheet.getCell('A3').font = { bold: true };
    incomeSheet.getCell('B3').value = payload.filterInfo.periodLabel + ' (' + payload.filterInfo.dateRangeLabel + ')';

    incomeSheet.getCell('D3').value = 'วันที่ออกรายงาน:';
    incomeSheet.getCell('D3').font = { bold: true };
    incomeSheet.getCell('E3').value = payload.filterInfo.generatedAt;

    // 1.3 การ์ดสรุปยอดเงิน 3 ช่อง
    const summaryRows = [
      { label: 'ยอดรวมรายรับทั้งหมด', val: payload.summary.totalIncome, color: 'FF10B981' },
      { label: 'ยอดรวมรายจ่ายทั้งหมด', val: payload.summary.totalExpense, color: 'FFEF4444' },
      { label: 'ยอดเงินคงเหลือสุทธิ', val: payload.summary.netBalance, color: payload.summary.netBalance >= 0 ? 'FF0284C7' : 'FFDC2626' },
    ];

    incomeSheet.mergeCells('A5:C5');
    incomeSheet.getCell('A5').value = summaryRows[0].label;
    incomeSheet.getCell('A5').font = { bold: true, color: { argb: 'FF065F46' } };
    incomeSheet.getCell('A5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    incomeSheet.getCell('D5').value = summaryRows[0].val;
    incomeSheet.getCell('D5').numFmt = '#,##0.00';
    incomeSheet.getCell('D5').font = { bold: true, size: 12, color: { argb: 'FF065F46' } };
    incomeSheet.getCell('D5').alignment = { horizontal: 'right' };
    incomeSheet.getCell('D5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
    incomeSheet.getCell('E5').value = 'บาท';
    incomeSheet.getCell('E5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };

    incomeSheet.mergeCells('A6:C6');
    incomeSheet.getCell('A6').value = summaryRows[1].label;
    incomeSheet.getCell('A6').font = { bold: true, color: { argb: 'FF991B1B' } };
    incomeSheet.getCell('A6').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    incomeSheet.getCell('D6').value = summaryRows[1].val;
    incomeSheet.getCell('D6').numFmt = '#,##0.00';
    incomeSheet.getCell('D6').font = { bold: true, size: 12, color: { argb: 'FF991B1B' } };
    incomeSheet.getCell('D6').alignment = { horizontal: 'right' };
    incomeSheet.getCell('D6').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    incomeSheet.getCell('E6').value = 'บาท';
    incomeSheet.getCell('E6').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };

    incomeSheet.mergeCells('A7:C7');
    incomeSheet.getCell('A7').value = summaryRows[2].label;
    incomeSheet.getCell('A7').font = { bold: true, color: { argb: 'FF0369A1' } };
    incomeSheet.getCell('A7').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
    incomeSheet.getCell('D7').value = summaryRows[2].val;
    incomeSheet.getCell('D7').numFmt = '#,##0.00';
    incomeSheet.getCell('D7').font = { bold: true, size: 13, color: { argb: 'FF0369A1' } };
    incomeSheet.getCell('D7').alignment = { horizontal: 'right' };
    incomeSheet.getCell('D7').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
    incomeSheet.getCell('E7').value = 'บาท';
    incomeSheet.getCell('E7').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };

    // 1.4 ตารางรายการรายรับ
    const incomeTableHeaderRowIndex = 9;
    const incomeTableHeaders = ['ลำดับ', 'วันที่', 'หมวดหมู่', 'รายละเอียด', 'จำนวนเงิน (บาท)'];
    const incomeHeaderRow = incomeSheet.getRow(incomeTableHeaderRowIndex);
    incomeHeaderRow.values = incomeTableHeaders;
    incomeHeaderRow.height = 26;
    incomeHeaderRow.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } }; // Emerald 600
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = BORDER_STYLE;
    });

    let currentIncomeRowIndex = incomeTableHeaderRowIndex + 1;
    let incomeSum = 0;

    for (let i = 0; i < payload.incomeTransactions.length; i++) {
      const item = payload.incomeTransactions[i];
      incomeSum += item.amount;
      const row = incomeSheet.getRow(currentIncomeRowIndex);
      row.values = [
        i + 1,
        item.date,
        sanitizeForExcel(item.categoryName),
        sanitizeForExcel(item.description || '-'),
        item.amount,
      ];
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(5).numFmt = '#,##0.00';
      row.getCell(5).alignment = { horizontal: 'right' };

      // สลับสีแถวอ่อนๆ
      if (i % 2 === 1) {
        row.eachCell((cell) => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
        });
      }
      row.eachCell((cell) => {
        cell.border = BORDER_STYLE;
      });

      currentIncomeRowIndex++;
    }

    // แถวสรุปผลรวมรายรับ
    const incomeTotalRow = incomeSheet.getRow(currentIncomeRowIndex);
    incomeSheet.mergeCells(`A${currentIncomeRowIndex}:D${currentIncomeRowIndex}`);
    incomeTotalRow.getCell(1).value = 'รวมยอดรายรับทั้งหมด';
    incomeTotalRow.getCell(1).font = { bold: true, color: { argb: 'FF065F46' } };
    incomeTotalRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
    incomeTotalRow.getCell(5).value = incomeSum;
    incomeTotalRow.getCell(5).numFmt = '#,##0.00';
    incomeTotalRow.getCell(5).font = { bold: true, size: 12, color: { argb: 'FF065F46' } };
    incomeTotalRow.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };
    incomeTotalRow.height = 26;
    incomeTotalRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      cell.border = BORDER_STYLE;
    });


    // ==========================================
    // SHEET 2: รายการรายจ่าย (Expenses)
    // ==========================================
    const expenseSheet = workbook.addWorksheet('รายการรายจ่าย', {
      views: [{ showGridLines: true }],
    });

    expenseSheet.columns = [
      { key: 'colA', width: 10 }, // ลำดับ
      { key: 'colB', width: 16 }, // วันที่
      { key: 'colC', width: 24 }, // หมวดหมู่
      { key: 'colD', width: 36 }, // รายละเอียด
      { key: 'colE', width: 20 }, // จำนวนเงิน (บาท)
    ];

    // 2.1 หัวเรื่องชีทรายจ่าย
    expenseSheet.mergeCells('A1:E1');
    const expTitleCell = expenseSheet.getCell('A1');
    expTitleCell.value = 'รายงานสรุปรายการรายจ่ายแยกตามหมวดหมู่ (Expenses)';
    expTitleCell.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    expTitleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF991B1B' }, // Red 800
    };
    expTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    expenseSheet.getRow(1).height = 36;

    // 2.2 ตารางสรุปยอดตามหมวดหมู่รายจ่าย (Category Summary Table)
    const breakdownHeaderRow = expenseSheet.getRow(3);
    breakdownHeaderRow.values = ['ลำดับ', 'หมวดหมู่รายจ่าย', 'จำนวนรายการ', 'ยอดรวม (บาท)', 'สัดส่วน (%)'];
    breakdownHeaderRow.height = 24;
    breakdownHeaderRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB91C1C' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = BORDER_STYLE;
    });

    let currentExpRowIndex = 4;
    for (let i = 0; i < payload.categoryBreakdown.length; i++) {
      const b = payload.categoryBreakdown[i];
      const row = expenseSheet.getRow(currentExpRowIndex);
      row.values = [
        i + 1,
        sanitizeForExcel(b.categoryName),
        b.transactionCount,
        b.totalAmount,
        b.percentage / 100, // สำหรับ Number Format ร้อยละ
      ];
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'center' };
      row.getCell(4).numFmt = '#,##0.00';
      row.getCell(4).alignment = { horizontal: 'right' };
      row.getCell(5).numFmt = '0.00%';
      row.getCell(5).alignment = { horizontal: 'right' };

      row.eachCell((cell) => {
        cell.border = BORDER_STYLE;
      });
      currentExpRowIndex++;
    }

    // เว้นวรรค 1 บรรทัด
    currentExpRowIndex += 1;

    // 2.3 ตารางรายการรายจ่ายทั้งหมด
    const expDetailHeaderRow = expenseSheet.getRow(currentExpRowIndex);
    expDetailHeaderRow.values = ['ลำดับ', 'วันที่', 'หมวดหมู่', 'รายละเอียด', 'จำนวนเงิน (บาท)'];
    expDetailHeaderRow.height = 26;
    expDetailHeaderRow.eachCell((cell) => {
      cell.font = { name: 'Segoe UI', bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDC2626' } }; // Red 600
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = BORDER_STYLE;
    });
    currentExpRowIndex++;

    let expenseSum = 0;
    for (let i = 0; i < payload.expenseTransactions.length; i++) {
      const item = payload.expenseTransactions[i];
      expenseSum += item.amount;
      const row = expenseSheet.getRow(currentExpRowIndex);
      row.values = [
        i + 1,
        item.date,
        sanitizeForExcel(item.categoryName),
        sanitizeForExcel(item.description || '-'),
        item.amount,
      ];
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(5).numFmt = '#,##0.00';
      row.getCell(5).alignment = { horizontal: 'right' };

      if (i % 2 === 1) {
        row.eachCell((cell) => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
        });
      }
      row.eachCell((cell) => {
        cell.border = BORDER_STYLE;
      });
      currentExpRowIndex++;
    }

    // แถวสรุปผลรวมรายจ่าย
    const expTotalRow = expenseSheet.getRow(currentExpRowIndex);
    expenseSheet.mergeCells(`A${currentExpRowIndex}:D${currentExpRowIndex}`);
    expTotalRow.getCell(1).value = 'รวมยอดรายจ่ายทั้งหมด';
    expTotalRow.getCell(1).font = { bold: true, color: { argb: 'FF991B1B' } };
    expTotalRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
    expTotalRow.getCell(5).value = expenseSum;
    expTotalRow.getCell(5).numFmt = '#,##0.00';
    expTotalRow.getCell(5).font = { bold: true, size: 12, color: { argb: 'FF991B1B' } };
    expTotalRow.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };
    expTotalRow.height = 26;
    expTotalRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      cell.border = BORDER_STYLE;
    });

    // เขียนออกเป็น ArrayBuffer แล้วแปลงเป็น Blob
    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  /**
   * สั่งให้เบราว์เซอร์ดาวน์โหลดไฟล์ Blob อัตโนมัติ
   */
  public static downloadExcelBlob(blob: Blob, filename = 'CPK_Income_Expense_Report.xlsx'): void {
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
