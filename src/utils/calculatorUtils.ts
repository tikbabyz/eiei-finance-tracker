import { Transaction } from '../types/transaction';
import { Category } from '../types/category';
import { getDaysInMonth, isValidMonthString, round2 } from './dateUtils';

export interface CalculatorEvalResult {
  value: number | null;
  isExpression: boolean;
  error?: string;
}

export interface DailySparklinePoint {
  day: number;
  date: string;
  net: number;
  expense: number;
  income: number;
}

type Token =
  | { type: 'NUMBER'; value: number }
  | { type: 'OP'; value: '+' | '-' | '*' | '/' }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' };

class CalculatorParseError extends Error {
  public readonly userMessage: string;

  constructor(userMessage: string) {
    super(userMessage);
    this.userMessage = userMessage;
  }
}

function normalizeOperators(raw: string): string {
  return raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
}

function hasArithmeticOperator(normalizedTrimmed: string): boolean {
  for (let i = 0; i < normalizedTrimmed.length; i++) {
    const ch = normalizedTrimmed[i];
    if (ch === '+' || ch === '*' || ch === '/') return true;
    if (ch === '-' && i > 0) return true;
  }
  return false;
}

function tokenizeExpression(normalized: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = normalized.length;

  while (i < len) {
    const ch = normalized[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;

      while (i < len && ((normalized[i] >= '0' && normalized[i] <= '9') || normalized[i] === '.')) {
        if (normalized[i] === '.') {
          dotCount++;
          if (dotCount > 1) {
            throw new CalculatorParseError('รูปแบบตัวเลขไม่ถูกต้อง');
          }
        }
        numStr += normalized[i];
        i++;
      }

      if (numStr === '.') {
        throw new CalculatorParseError('รูปแบบตัวเลขไม่ถูกต้อง');
      }

      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new CalculatorParseError('รูปแบบตัวเลขไม่ถูกต้อง');
      }

      tokens.push({ type: 'NUMBER', value: parsed });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }

    throw new CalculatorParseError('มีอักขระที่ไม่รองรับในนิพจน์');
  }

  return tokens;
}

class RecursiveDescentParser {
  private readonly tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token | undefined {
    const tok = this.tokens[this.pos];
    this.pos++;
    return tok;
  }

  public parse(): number {
    const result = this.parseExpression();
    if (this.pos < this.tokens.length) {
      const leftover = this.tokens[this.pos];
      if (leftover.type === 'RPAREN') {
        throw new CalculatorParseError('วงเล็บไม่ครบคู่');
      }
      throw new CalculatorParseError('รูปแบบนิพจน์ไม่ถูกต้อง');
    }
    return result;
  }

  // Expr := Term (('+' | '-') Term)*
  private parseExpression(): number {
    let left = this.parseTerm();

    while (true) {
      const next = this.peek();
      if (next && next.type === 'OP' && (next.value === '+' || next.value === '-')) {
        this.consume();
        const right = this.parseTerm();
        left = next.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }

    return left;
  }

  // Term := Unary (('*' | '/') Unary)*
  private parseTerm(): number {
    let left = this.parseUnary();

    while (true) {
      const next = this.peek();
      if (next && next.type === 'OP' && (next.value === '*' || next.value === '/')) {
        this.consume();
        const right = this.parseUnary();
        if (next.value === '/') {
          if (right === 0) {
            throw new CalculatorParseError('หารด้วยศูนย์ไม่ได้');
          }
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }

    return left;
  }

  // Unary := '-' Unary | Primary
  private parseUnary(): number {
    const next = this.peek();
    if (next && next.type === 'OP' && next.value === '-') {
      this.consume();
      return -this.parseUnary();
    }
    return this.parsePrimary();
  }

  // Primary := NUMBER | '(' Expr ')'
  private parsePrimary(): number {
    const tok = this.peek();
    if (!tok) {
      throw new CalculatorParseError('รูปแบบนิพจน์ไม่ถูกต้อง');
    }

    if (tok.type === 'NUMBER') {
      this.consume();
      return tok.value;
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      const val = this.parseExpression();
      const closing = this.peek();
      if (!closing || closing.type !== 'RPAREN') {
        throw new CalculatorParseError('วงเล็บไม่ครบคู่');
      }
      this.consume();
      return val;
    }

    throw new CalculatorParseError('รูปแบบนิพจน์ไม่ถูกต้อง');
  }
}

/**
 * Pure, zero-eval() recursive-descent arithmetic evaluator for calculator keypad input.
 * Supports +, -, *, ×, /, ÷, parentheses, decimals, unary minus, and standard precedence.
 * Handles a single trailing binary operator gracefully for live typing preview (e.g. '120+' -> 120).
 */
export function evaluateCalculatorExpression(rawExpr: string): CalculatorEvalResult {
  const trimmed = rawExpr.trim();
  if (!trimmed) {
    return { value: null, isExpression: false };
  }

  const normalized = normalizeOperators(trimmed);
  const isExpression = hasArithmeticOperator(normalized);

  // Allow bare '.' or bare '-' while typing without throwing a distracting error
  if (normalized === '.' || normalized === '-') {
    return { value: null, isExpression: false };
  }

  try {
    const tokens = tokenizeExpression(normalized);
    if (tokens.length === 0) {
      return { value: null, isExpression };
    }

    // Gracefully strip a single trailing binary operator while user is mid-expression (e.g. '120+', '(10+20)*')
    const workingTokens = [...tokens];
    const lastToken = workingTokens[workingTokens.length - 1];
    if (lastToken.type === 'OP') {
      if (workingTokens.length === 1) {
        return {
          value: null,
          isExpression,
          error: 'รูปแบบนิพจน์ไม่ถูกต้อง',
        };
      }
      const prevToken = workingTokens[workingTokens.length - 2];
      if (prevToken.type === 'NUMBER' || prevToken.type === 'RPAREN') {
        workingTokens.pop();
      }
    }

    const parser = new RecursiveDescentParser(workingTokens);
    const rawValue = parser.parse();

    if (!Number.isFinite(rawValue)) {
      return {
        value: null,
        isExpression,
        error: 'ผลลัพธ์ไม่ถูกต้อง',
      };
    }

    return {
      value: round2(rawValue),
      isExpression,
    };
  } catch (err) {
    if (err instanceof CalculatorParseError) {
      return {
        value: null,
        isExpression,
        error: err.userMessage,
      };
    }
    return {
      value: null,
      isExpression,
      error: 'รูปแบบนิพจน์ไม่ถูกต้อง',
    };
  }
}

/**
 * Formats an arithmetic expression for display by replacing `*` -> `×`, `/` -> `÷`,
 * and normalizing spaces around binary operators while keeping unary minus attached.
 */
export function formatCalculatorDisplay(rawExpr: string): string {
  const trimmed = rawExpr.trim();
  if (!trimmed) return '';

  const compact = trimmed
    .replace(/\*/g, '×')
    .replace(/\//g, '÷')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  let out = '';
  for (let i = 0; i < compact.length; i++) {
    const ch = compact[i];
    const prev = i > 0 ? compact[i - 1] : '';

    if (ch === '+' || ch === '×' || ch === '÷') {
      out += ` ${ch} `;
    } else if (ch === '-') {
      const isUnary = i === 0 || prev === '(' || prev === '+' || prev === '-' || prev === '×' || prev === '÷';
      if (isUnary) {
        out += '-';
      } else {
        out += ' - ';
      }
    } else {
      out += ch;
    }
  }

  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Ranks categories of the requested type by usage frequency in transaction history
 * (tie-breaking by most recent transaction date, then createdAt).
 * Returns only categories that have been used; falls back to the first `limit`
 * categories of that type when none have been used yet.
 */
export function getFrequentCategories(
  transactions: Transaction[],
  categories: Category[],
  type: 'income' | 'expense',
  limit = 8
): Category[] {
  if (limit <= 0) return [];

  const typedCategories = categories.filter((c) => c.type === type);
  if (typedCategories.length === 0) return [];

  const categoryMap = new Map<string, Category>();
  for (const cat of typedCategories) {
    categoryMap.set(cat.id, cat);
  }

  const stats = new Map<
    string,
    { count: number; latestDate: string; latestCreatedAt: string }
  >();

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (!categoryMap.has(tx.categoryId)) continue;

    const existing = stats.get(tx.categoryId);
    if (!existing) {
      stats.set(tx.categoryId, {
        count: 1,
        latestDate: tx.date,
        latestCreatedAt: tx.createdAt,
      });
    } else {
      existing.count += 1;
      const dateCmp = tx.date.localeCompare(existing.latestDate);
      if (
        dateCmp > 0 ||
        (dateCmp === 0 && tx.createdAt.localeCompare(existing.latestCreatedAt) > 0)
      ) {
        existing.latestDate = tx.date;
        existing.latestCreatedAt = tx.createdAt;
      }
    }
  }

  if (stats.size === 0) {
    return typedCategories.slice(0, limit);
  }

  return Array.from(stats.entries())
    .sort((a, b) => {
      if (b[1].count !== a[1].count) {
        return b[1].count - a[1].count;
      }
      const dateCmp = b[1].latestDate.localeCompare(a[1].latestDate);
      if (dateCmp !== 0) {
        return dateCmp;
      }
      return b[1].latestCreatedAt.localeCompare(a[1].latestCreatedAt);
    })
    .slice(0, limit)
    .map(([categoryId]) => categoryMap.get(categoryId)!)
    .filter(Boolean);
}

/**
 * Computes daily cumulative income, expense, and net points for every calendar day of `monthStr` (YYYY-MM).
 */
export function calculateDailyCumulativeSparkline(
  transactions: Transaction[],
  monthStr: string
): DailySparklinePoint[] {
  if (!isValidMonthString(monthStr)) {
    return [];
  }

  const [yearPart, monthPart] = monthStr.split('-');
  const year = Number.parseInt(yearPart, 10);
  const month = Number.parseInt(monthPart, 10);
  const daysInMonth = getDaysInMonth(year, month);
  if (daysInMonth <= 0) {
    return [];
  }

  const dailyIncome = new Array<number>(daysInMonth + 1).fill(0);
  const dailyExpense = new Array<number>(daysInMonth + 1).fill(0);
  const prefix = `${monthStr}-`;

  for (const tx of transactions) {
    if (!tx.date.startsWith(prefix)) continue;
    const day = Number.parseInt(tx.date.slice(8, 10), 10);
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth) continue;

    if (tx.type === 'income') {
      dailyIncome[day] += tx.amount;
    } else {
      dailyExpense[day] += tx.amount;
    }
  }

  const points: DailySparklinePoint[] = [];
  let cumulativeIncome = 0;
  let cumulativeExpense = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    cumulativeIncome = round2(cumulativeIncome + dailyIncome[day]);
    cumulativeExpense = round2(cumulativeExpense + dailyExpense[day]);
    points.push({
      day,
      date: `${monthStr}-${String(day).padStart(2, '0')}`,
      net: round2(cumulativeIncome - cumulativeExpense),
      expense: cumulativeExpense,
      income: cumulativeIncome,
    });
  }

  return points;
}

/**
 * Masks a formatted currency string when privacy mode is active.
 */
export function maskCurrency(formatted: string, isPrivacyMode: boolean): string {
  return isPrivacyMode ? '฿••••' : formatted;
}
