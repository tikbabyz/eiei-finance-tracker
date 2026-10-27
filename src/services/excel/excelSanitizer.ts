/**
 * ป้องกัน CSV / Excel Formula Injection (US-13)
 * เมื่อผู้ใช้เปิดไฟล์ Excel โปรแกรมสเปรดชีต (เช่น Microsoft Excel, LibreOffice, Google Sheets)
 * อาจประมวลผลข้อความที่ขึ้นต้นด้วย =, +, -, @ ให้เป็นคำสั่งสูตรคำนวณหรือ DDE Macro
 * ฟังก์ชันนี้จะเติมเครื่องหมาย ' (Single Quote) นำหน้า เพื่อบังคับให้สเปรดชีตแสดงผลเป็นข้อความธรรมดา (Text Literal)
 */

const LEADING_DANGEROUS_REGEX = /^\s*[=+\-@\t\r\n]/;

export function sanitizeForExcel(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  // หากเป็นตัวเลขหรือบูลีน ให้แปลงเป็นสตริงธรรมดา
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  const rawStr = String(value);
  if (rawStr.length === 0 || rawStr.trim().length === 0) {
    return '';
  }

  // หากมีเครื่องหมาย Single Quote นำหน้าอยู่แล้ว (Idempotency check)
  if (rawStr.startsWith("'")) {
    return rawStr;
  }

  // ตรวจสอบว่าขึ้นต้นด้วยอักขระสั่งการสูตรหรือ Control Character หรือไม่ (รวมกรณีมีช่องว่างนำหน้า)
  if (LEADING_DANGEROUS_REGEX.test(rawStr)) {
    return `'${rawStr}`;
  }

  return rawStr;
}
