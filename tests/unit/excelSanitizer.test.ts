import { describe, it, expect } from 'vitest';
import { sanitizeForExcel } from '../../src/services/excel/excelSanitizer';

describe('excelSanitizer (US-13 Formula Injection Protection)', () => {
  it('should prefix single quote for formulas starting with "="', () => {
    expect(sanitizeForExcel('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(sanitizeForExcel('=cmd|/c calc')).toBe("'=cmd|/c calc");
  });

  it('should prefix single quote for formulas starting with "+"', () => {
    expect(sanitizeForExcel('+12345')).toBe("'+12345");
  });

  it('should prefix single quote for formulas starting with "-"', () => {
    expect(sanitizeForExcel('-100')).toBe("'-100");
  });

  it('should prefix single quote for formulas starting with "@"', () => {
    expect(sanitizeForExcel('@SUM(B1:B5)')).toBe("'@SUM(B1:B5)");
  });

  it('should prefix single quote for whitespace control characters', () => {
    expect(sanitizeForExcel('\tTabbedString')).toBe("'\tTabbedString");
  });

  it('should leave normal safe text untouched', () => {
    expect(sanitizeForExcel('เงินเดือนประจำเดือน')).toBe('เงินเดือนประจำเดือน');
    expect(sanitizeForExcel('ค่าอาหารกลางวัน')).toBe('ค่าอาหารกลางวัน');
    expect(sanitizeForExcel('Shopping 100 items')).toBe('Shopping 100 items');
  });

  it('should handle null, undefined and empty strings', () => {
    expect(sanitizeForExcel(null)).toBe('');
    expect(sanitizeForExcel(undefined)).toBe('');
    expect(sanitizeForExcel('')).toBe('');
    expect(sanitizeForExcel('   ')).toBe('');
  });

  it('should be idempotent and not double escape when already prefixed', () => {
    const once = sanitizeForExcel('=SUM(A1:A10)');
    expect(once).toBe("'=SUM(A1:A10)");
    expect(sanitizeForExcel(once)).toBe("'=SUM(A1:A10)");
  });
});
