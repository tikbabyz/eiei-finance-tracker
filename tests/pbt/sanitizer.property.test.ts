import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { sanitizeForExcel } from '../../src/services/excel/excelSanitizer';

describe('excelSanitizer Property-Based Testing (PBT)', () => {
  const dangerousPrefixArbitrary = fc.constantFrom('=', '+', '-', '@', '\t', '\r', '\n');

  it('Property 1: Any string starting with dangerous formula character MUST be neutralized with single quote prefix', () => {
    fc.assert(
      fc.property(
        dangerousPrefixArbitrary,
        fc.string({ maxLength: 100 }),
        (prefix, rest) => {
          const input = prefix + rest;
          const sanitized = sanitizeForExcel(input);

          if (input.trim().length === 0) {
            expect(sanitized).toBe('');
          } else {
            expect(sanitized.startsWith("'")).toBe(true);
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 2: Sanitization must be idempotent (sanitize(sanitize(x)) === sanitize(x))', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 100 }), (rawString) => {
        const sanitizedOnce = sanitizeForExcel(rawString);
        const sanitizedTwice = sanitizeForExcel(sanitizedOnce);

        expect(sanitizedTwice).toBe(sanitizedOnce);
      }),
      { numRuns: 200 }
    );
  });
});
