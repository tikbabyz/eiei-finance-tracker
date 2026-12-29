import { Pool, type PoolClient } from 'pg';
import { DEFAULT_BOOK_ID } from '../../types/book';
import { DebtDrawdownRecordSchema, DebtPaymentRecordSchema } from '../../types/debt';
import type { DebtDrawdownRecord, DebtPaymentRecord } from '../../types/debt';
import {
  DEFAULT_SYNC_SALARY_PLAN,
  DEFAULT_SYNC_SENSORY_SETTINGS,
  DEFAULT_SYNC_THEME,
  SyncAccountBooksListSchema,
  SyncCategoryBucketSchema,
  SyncColorThemeSchema,
  SyncDebtMonthlyScheduleItemSchema,
  SyncDebtPaymentModeSchema,
  SyncDebtTypeSchema,
  SyncLifeCategorySchema,
  SyncLocaleSchema,
  SyncNotificationSettingsSchema,
  SyncPlannerJournalSchema,
  SyncRecurringFrequencySchema,
  SyncSalaryPlanSchema,
  SyncSensorySettingsSchema,
  SyncTaskPrioritySchema,
  SyncThemeSchema,
  WorkspaceSnapshotSchema,
  type SyncBudget,
  type SyncCategory,
  type SyncDebt,
  type SyncDebtMonthlyScheduleItem,
  type SyncPlannerTask,
  type SyncRecurringTransaction,
  type SyncSalaryPlan,
  type SyncSavingsGoal,
  type SyncSensorySettings,
  type SyncTheme,
  type SyncTransaction,
  type WorkspaceSnapshot,
} from './syncSchema';

export interface WorkspaceReadResult {
  revision: number;
  updatedAt: string | null;
  data: WorkspaceSnapshot | null;
}

export interface WorkspaceWriteResult {
  revision: number;
  updatedAt: string;
}

export interface DbHealthResult {
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

type GlobalWithPg = typeof globalThis & {
  __cpkPgPool?: Pool;
  __cpkPgPoolUrl?: string;
  __cpkPgSchemaPromise?: Promise<void>;
  __cpkPgSchemaUrl?: string;
};

const globalForPg = globalThis as GlobalWithPg;

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS cpk_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    color TEXT NOT NULL,
    icon TEXT NOT NULL,
    bucket TEXT CHECK (bucket IS NULL OR bucket IN ('needs', 'wants', 'savings', 'debt')),
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_transactions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount NUMERIC(14, 2) NOT NULL,
    date TEXT NOT NULL,
    category_id TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    book_id TEXT NOT NULL DEFAULT 'book-default',
    transfer_group_id TEXT,
    transfer_kind TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS book_id TEXT NOT NULL DEFAULT 'book-default'`,
  `ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS transfer_group_id TEXT`,
  `ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS transfer_kind TEXT`,
  `CREATE INDEX IF NOT EXISTS idx_cpk_transactions_date
    ON cpk_transactions (date DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_cpk_transactions_category
    ON cpk_transactions (category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_cpk_transactions_book
    ON cpk_transactions (book_id)`,
  `CREATE TABLE IF NOT EXISTS cpk_budgets (
    id TEXT PRIMARY KEY,
    month TEXT NOT NULL UNIQUE,
    total_budget NUMERIC(14, 2) NOT NULL DEFAULT 0,
    category_limits JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_savings_goals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    target_amount NUMERIC(14, 2) NOT NULL,
    current_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    deadline TEXT,
    color TEXT NOT NULL,
    icon TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_debts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    debt_type TEXT NOT NULL,
    provider TEXT,
    payment_mode TEXT NOT NULL DEFAULT 'fixed',
    monthly_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_amount NUMERIC(14, 2) NOT NULL,
    remaining_balance NUMERIC(14, 2) NOT NULL,
    interest_rate_apr NUMERIC(6, 3) NOT NULL DEFAULT 0,
    monthly_payment NUMERIC(14, 2) NOT NULL DEFAULT 0,
    due_day_of_month INT NOT NULL,
    remaining_months INT,
    total_months INT,
    is_zero_percent BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    credit_limit NUMERIC(14, 2),
    statement_day INT,
    min_payment_pct NUMERIC(5, 2),
    min_payment_floor NUMERIC(14, 2),
    last_payment_date TEXT,
    payment_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    drawdown_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS provider TEXT`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS payment_mode TEXT NOT NULL DEFAULT 'fixed'`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS monthly_schedule JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(14, 2)`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS statement_day INT`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS min_payment_pct NUMERIC(5, 2)`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS min_payment_floor NUMERIC(14, 2)`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS last_payment_date TEXT`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS payment_history JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS drawdown_history JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `CREATE TABLE IF NOT EXISTS cpk_planner_tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT,
    life_category TEXT NOT NULL,
    priority TEXT NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    flow_type TEXT,
    estimated_cost NUMERIC(14, 2),
    linked_category_id TEXT,
    linked_transaction_id TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `ALTER TABLE cpk_planner_tasks ADD COLUMN IF NOT EXISTS flow_type TEXT`,
  `CREATE INDEX IF NOT EXISTS idx_cpk_planner_tasks_date
    ON cpk_planner_tasks (date)`,
  `CREATE TABLE IF NOT EXISTS cpk_recurring_transactions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount NUMERIC(14, 2) NOT NULL,
    category_id TEXT NOT NULL,
    frequency TEXT NOT NULL,
    day_of_month INT,
    day_of_week INT,
    month_of_year INT,
    start_date TEXT NOT NULL,
    end_date TEXT,
    last_processed_date TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_app_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_sync_meta (
    id INT PRIMARY KEY CHECK (id = 1),
    revision INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `INSERT INTO cpk_sync_meta (id, revision, updated_at)
    VALUES (1, 0, NOW())
    ON CONFLICT (id) DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS cpk_push_subscriptions (
    id TEXT PRIMARY KEY,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    device_name TEXT NOT NULL DEFAULT 'My Device',
    user_agent TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS cpk_notification_deliveries (
    dedupe_key TEXT PRIMARY KEY,
    execution_id TEXT,
    channel TEXT NOT NULL DEFAULT 'web_push',
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
];

/**
 * Returns the configured Postgres connection URL.
 * Supports both DATABASE_URL and Vercel's 1-click Neon POSTGRES_URL automatically.
 */
export function getDatabaseUrl(): string {
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
}

export function isCloudDatabaseConfigured(): boolean {
  return getDatabaseUrl().length > 0;
}

function isLocalhostUrl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return /localhost|127\.0\.0\.1/i.test(connectionString);
  }
}

export function shouldUseSsl(connectionString: string): boolean {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) {
    return false;
  }
  if (
    lower.includes('neon.tech') ||
    lower.includes('supabase') ||
    lower.includes('sslmode=require') ||
    lower.includes('sslmode=verify-full') ||
    lower.includes('sslmode=verify-ca')
  ) {
    return true;
  }
  return process.env.NODE_ENV === 'production' && !isLocalhostUrl(connectionString);
}

export function getPool(): Pool {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('Cloud database is not configured (missing DATABASE_URL or POSTGRES_URL).');
  }

  if (globalForPg.__cpkPgPool && globalForPg.__cpkPgPoolUrl === url) {
    return globalForPg.__cpkPgPool;
  }

  if (globalForPg.__cpkPgPool && globalForPg.__cpkPgPoolUrl !== url) {
    void globalForPg.__cpkPgPool.end().catch(() => undefined);
    globalForPg.__cpkPgPool = undefined;
    globalForPg.__cpkPgSchemaPromise = undefined;
  }

  const pool = new Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: shouldUseSsl(url) ? { rejectUnauthorized: false } : undefined,
  });

  pool.on('error', (err) => {
    console.error('[CPK Postgres] Idle client error:', sanitizeDbError(err));
  });

  globalForPg.__cpkPgPool = pool;
  globalForPg.__cpkPgPoolUrl = url;
  return pool;
}

function sanitizeDbError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unknown database error';
  return raw.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[redacted]');
}

/**
 * Ensures all CPK Finance relational tables and seed metadata exist.
 * Runs idempotently once per process (retries automatically if a previous attempt failed).
 */
export async function ensureSchema(): Promise<void> {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('Cloud database is not configured.');
  }

  if (globalForPg.__cpkPgSchemaPromise && globalForPg.__cpkPgSchemaUrl === url) {
    return globalForPg.__cpkPgSchemaPromise;
  }

  const initPromise = (async () => {
    const client = await getPool().connect();
    try {
      for (const sql of SCHEMA_STATEMENTS) {
        await client.query(sql);
      }
    } finally {
      client.release();
    }
  })();

  globalForPg.__cpkPgSchemaPromise = initPromise;
  globalForPg.__cpkPgSchemaUrl = url;

  try {
    await initPromise;
  } catch (err) {
    if (globalForPg.__cpkPgSchemaPromise === initPromise) {
      globalForPg.__cpkPgSchemaPromise = undefined;
    }
    throw err;
  }
}

interface RawCategoryRow {
  id: string;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
  bucket: string | null;
  is_system: boolean;
  created_at: string;
}

interface RawTransactionRow {
  id: string;
  type: 'income' | 'expense';
  amount: string | number;
  date: string;
  category_id: string;
  description: string;
  book_id: string | null;
  transfer_group_id: string | null;
  transfer_kind: string | null;
  created_at: string;
  updated_at: string;
}

interface RawBudgetRow {
  id: string;
  month: string;
  total_budget: string | number;
  category_limits: unknown;
  created_at: string;
  updated_at: string;
}

interface RawSavingsGoalRow {
  id: string;
  name: string;
  target_amount: string | number;
  current_amount: string | number;
  deadline: string | null;
  color: string;
  icon: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface RawDebtRow {
  id: string;
  name: string;
  debt_type: string;
  provider: string | null;
  payment_mode: string | null;
  monthly_schedule: unknown;
  total_amount: string | number;
  remaining_balance: string | number;
  interest_rate_apr: string | number;
  monthly_payment: string | number;
  due_day_of_month: number;
  remaining_months: number | null;
  total_months: number | null;
  is_zero_percent: boolean;
  is_active: boolean;
  notes: string | null;
  credit_limit: string | number | null;
  statement_day: number | null;
  min_payment_pct: string | number | null;
  min_payment_floor: string | number | null;
  last_payment_date: string | null;
  payment_history: unknown;
  drawdown_history: unknown;
  created_at: string;
  updated_at: string;
}

interface RawPlannerTaskRow {
  id: string;
  title: string;
  date: string;
  time: string | null;
  life_category: string;
  priority: string;
  is_completed: boolean;
  flow_type: string | null;
  estimated_cost: string | number | null;
  linked_category_id: string | null;
  linked_transaction_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface RawRecurringRow {
  id: string;
  name: string;
  type: 'income' | 'expense';
  amount: string | number;
  category_id: string;
  frequency: string;
  day_of_month: number | null;
  day_of_week: number | null;
  month_of_year: number | null;
  start_date: string;
  end_date: string | null;
  last_processed_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RawSettingRow {
  key: string;
  value: unknown;
}

interface RawMetaRow {
  revision: number | string;
  updated_at: Date | string;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function parseCategoryLimits(raw: unknown): Array<{ categoryId: string; limit: number }> {
  const parsedValue = typeof raw === 'string' ? safeJsonParse(raw) : raw;
  if (!Array.isArray(parsedValue)) return [];
  const limits: Array<{ categoryId: string; limit: number }> = [];
  for (const item of parsedValue) {
    if (
      item &&
      typeof item === 'object' &&
      'categoryId' in item &&
      'limit' in item &&
      typeof (item as { categoryId: unknown }).categoryId === 'string'
    ) {
      const limitNum = Number((item as { limit: unknown }).limit);
      if (Number.isFinite(limitNum) && limitNum > 0) {
        limits.push({
          categoryId: (item as { categoryId: string }).categoryId,
          limit: limitNum,
        });
      }
    }
  }
  return limits;
}

function safeJsonParse(input: string): unknown {
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
}

function parseMonthlySchedule(raw: unknown): SyncDebtMonthlyScheduleItem[] {
  const parsedValue = typeof raw === 'string' ? safeJsonParse(raw) : raw;
  if (!Array.isArray(parsedValue)) return [];
  const items: SyncDebtMonthlyScheduleItem[] = [];
  for (const item of parsedValue) {
    const validated = SyncDebtMonthlyScheduleItemSchema.safeParse(item);
    if (validated.success) {
      items.push(validated.data);
    }
  }
  return items;
}

function parseJsonArray<T>(
  raw: unknown,
  validate: (item: unknown) => { success: true; data: T } | { success: false }
): T[] {
  const parsedValue = typeof raw === 'string' ? safeJsonParse(raw) : raw;
  if (!Array.isArray(parsedValue)) return [];
  const items: T[] = [];
  for (const item of parsedValue) {
    const validated = validate(item);
    if (validated.success) {
      items.push(validated.data);
    }
  }
  return items;
}

function parsePaymentHistory(raw: unknown): DebtPaymentRecord[] {
  return parseJsonArray(raw, (item) => DebtPaymentRecordSchema.safeParse(item));
}

function parseDrawdownHistory(raw: unknown): DebtDrawdownRecord[] {
  return parseJsonArray(raw, (item) => DebtDrawdownRecordSchema.safeParse(item));
}

/**
 * Reads the complete workspace snapshot from PostgreSQL.
 * Returns `data: null` when `revision === 0` (brand-new database) so the client
 * can offer a 1-click upload from local storage.
 */
export async function readWorkspaceFromDb(): Promise<WorkspaceReadResult> {
  await ensureSchema();

  const client = await getPool().connect();
  try {
    await client.query('BEGIN TRANSACTION READ ONLY');

    const metaRes = await client.query<RawMetaRow>(
      'SELECT revision, updated_at FROM cpk_sync_meta WHERE id = 1'
    );
    const metaRow = metaRes.rows[0];
    const revision = metaRow ? Number(metaRow.revision) : 0;

    if (!metaRow || revision === 0) {
      await client.query('COMMIT');
      return {
        revision: 0,
        updatedAt: null,
        data: null,
      };
    }

    const [
      catRes,
      txRes,
      budgetRes,
      goalRes,
      debtRes,
      taskRes,
      recurringRes,
      settingsRes,
    ] = await Promise.all([
      client.query<RawCategoryRow>(
        'SELECT id, name, type, color, icon, bucket, is_system, created_at FROM cpk_categories ORDER BY is_system DESC, created_at ASC, id ASC'
      ),
      client.query<RawTransactionRow>(
        'SELECT id, type, amount, date, category_id, description, book_id, transfer_group_id, transfer_kind, created_at, updated_at FROM cpk_transactions ORDER BY date DESC, created_at DESC, id ASC'
      ),
      client.query<RawBudgetRow>(
        'SELECT id, month, total_budget, category_limits, created_at, updated_at FROM cpk_budgets ORDER BY month DESC'
      ),
      client.query<RawSavingsGoalRow>(
        'SELECT id, name, target_amount, current_amount, deadline, color, icon, notes, created_at, updated_at FROM cpk_savings_goals ORDER BY created_at ASC, id ASC'
      ),
      client.query<RawDebtRow>(
        'SELECT id, name, debt_type, provider, payment_mode, monthly_schedule, total_amount, remaining_balance, interest_rate_apr, monthly_payment, due_day_of_month, remaining_months, total_months, is_zero_percent, is_active, notes, credit_limit, statement_day, min_payment_pct, min_payment_floor, last_payment_date, payment_history, drawdown_history, created_at, updated_at FROM cpk_debts ORDER BY is_active DESC, created_at ASC, id ASC'
      ),
      client.query<RawPlannerTaskRow>(
        'SELECT id, title, date, time, life_category, priority, is_completed, flow_type, estimated_cost, linked_category_id, linked_transaction_id, notes, created_at, updated_at FROM cpk_planner_tasks ORDER BY date ASC, time ASC NULLS LAST, created_at ASC, id ASC'
      ),
      client.query<RawRecurringRow>(
        'SELECT id, name, type, amount, category_id, frequency, day_of_month, day_of_week, month_of_year, start_date, end_date, last_processed_date, is_active, created_at, updated_at FROM cpk_recurring_transactions ORDER BY created_at ASC, id ASC'
      ),
      client.query<RawSettingRow>('SELECT key, value FROM cpk_app_settings'),
    ]);

    await client.query('COMMIT');

    const categories: SyncCategory[] = catRes.rows.map((row) => {
      const parsedBucket = row.bucket ? SyncCategoryBucketSchema.safeParse(row.bucket) : null;
      return {
        id: row.id,
        name: row.name,
        type: row.type,
        color: row.color,
        icon: row.icon,
        ...(parsedBucket?.success ? { bucket: parsedBucket.data } : {}),
        isSystem: Boolean(row.is_system),
        createdAt: row.created_at,
      };
    });

    const transactions: SyncTransaction[] = txRes.rows.map((row) => ({
      id: row.id,
      type: row.type,
      amount: Number(row.amount),
      date: row.date,
      categoryId: row.category_id,
      description: row.description ?? '',
      bookId: row.book_id || DEFAULT_BOOK_ID,
      ...(row.transfer_group_id ? { transferGroupId: row.transfer_group_id } : {}),
      ...(row.transfer_kind === 'book_transfer' ||
      row.transfer_kind === 'savings_deposit' ||
      row.transfer_kind === 'savings_withdraw'
        ? { transferKind: row.transfer_kind }
        : {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const budgets: SyncBudget[] = budgetRes.rows.map((row) => ({
      id: row.id,
      month: row.month,
      totalBudget: Number(row.total_budget),
      categoryLimits: parseCategoryLimits(row.category_limits),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const savingsGoals: SyncSavingsGoal[] = goalRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      targetAmount: Number(row.target_amount),
      currentAmount: Number(row.current_amount),
      ...(row.deadline ? { deadline: row.deadline } : {}),
      color: row.color,
      icon: row.icon,
      notes: row.notes ?? '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const debts: SyncDebt[] = debtRes.rows.map((row) => {
      const parsedType = SyncDebtTypeSchema.safeParse(row.debt_type);
      const parsedMode = SyncDebtPaymentModeSchema.safeParse(row.payment_mode);
      return {
        id: row.id,
        name: row.name,
        debtType: parsedType.success ? parsedType.data : 'other',
        ...(row.provider ? { provider: row.provider } : {}),
        paymentMode: parsedMode.success ? parsedMode.data : 'fixed',
        monthlySchedule: parseMonthlySchedule(row.monthly_schedule),
        totalAmount: Number(row.total_amount),
        remainingBalance: Number(row.remaining_balance),
        interestRateAPR: Number(row.interest_rate_apr),
        monthlyPayment: Number(row.monthly_payment),
        dueDayOfMonth: Number(row.due_day_of_month),
        ...(row.remaining_months !== null ? { remainingMonths: Number(row.remaining_months) } : {}),
        ...(row.total_months !== null ? { totalMonths: Number(row.total_months) } : {}),
        isZeroPercent: Boolean(row.is_zero_percent),
        isActive: Boolean(row.is_active),
        ...(row.notes !== null ? { notes: row.notes } : {}),
        ...(row.credit_limit !== null && row.credit_limit !== undefined
          ? { creditLimit: Number(row.credit_limit) }
          : {}),
        ...(row.statement_day !== null && row.statement_day !== undefined
          ? { statementDay: Number(row.statement_day) }
          : {}),
        ...(row.min_payment_pct !== null && row.min_payment_pct !== undefined
          ? { minPaymentPct: Number(row.min_payment_pct) }
          : {}),
        ...(row.min_payment_floor !== null && row.min_payment_floor !== undefined
          ? { minPaymentFloor: Number(row.min_payment_floor) }
          : {}),
        ...(row.last_payment_date ? { lastPaymentDate: row.last_payment_date } : {}),
        paymentHistory: parsePaymentHistory(row.payment_history),
        drawdownHistory: parseDrawdownHistory(row.drawdown_history),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    const plannerTasks: SyncPlannerTask[] = taskRes.rows.map((row) => {
      const parsedLife = SyncLifeCategorySchema.safeParse(row.life_category);
      const parsedPriority = SyncTaskPrioritySchema.safeParse(row.priority);
      return {
        id: row.id,
        title: row.title,
        date: row.date,
        ...(row.time ? { time: row.time } : {}),
        lifeCategory: parsedLife.success ? parsedLife.data : 'other',
        priority: parsedPriority.success ? parsedPriority.data : 'medium',
        isCompleted: Boolean(row.is_completed),
        ...(row.flow_type === 'income' || row.flow_type === 'expense'
          ? { flowType: row.flow_type }
          : {}),
        ...(row.estimated_cost !== null ? { estimatedCost: Number(row.estimated_cost) } : {}),
        ...(row.linked_category_id ? { linkedCategoryId: row.linked_category_id } : {}),
        ...(row.linked_transaction_id ? { linkedTransactionId: row.linked_transaction_id } : {}),
        ...(row.notes !== null ? { notes: row.notes } : {}),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    const recurringTransactions: SyncRecurringTransaction[] = recurringRes.rows.map((row) => {
      const parsedFreq = SyncRecurringFrequencySchema.safeParse(row.frequency);
      return {
        id: row.id,
        name: row.name,
        type: row.type,
        amount: Number(row.amount),
        categoryId: row.category_id,
        frequency: parsedFreq.success ? parsedFreq.data : 'monthly',
        ...(row.day_of_month !== null ? { dayOfMonth: Number(row.day_of_month) } : {}),
        ...(row.day_of_week !== null ? { dayOfWeek: Number(row.day_of_week) } : {}),
        ...(row.month_of_year !== null ? { monthOfYear: Number(row.month_of_year) } : {}),
        startDate: row.start_date,
        ...(row.end_date ? { endDate: row.end_date } : {}),
        ...(row.last_processed_date ? { lastProcessedDate: row.last_processed_date } : {}),
        isActive: Boolean(row.is_active),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });

    const settingsMap = new Map<string, unknown>();
    for (const row of settingsRes.rows) {
      settingsMap.set(row.key, row.value);
    }

    const parsedSalary = SyncSalaryPlanSchema.safeParse(settingsMap.get('salaryPlan'));
    const salaryPlan: SyncSalaryPlan = parsedSalary.success
      ? parsedSalary.data
      : DEFAULT_SYNC_SALARY_PLAN;

    const parsedSensory = SyncSensorySettingsSchema.safeParse(settingsMap.get('sensorySettings'));
    const sensorySettings: SyncSensorySettings = parsedSensory.success
      ? parsedSensory.data
      : DEFAULT_SYNC_SENSORY_SETTINGS;

    const parsedTheme = SyncThemeSchema.safeParse(settingsMap.get('theme'));
    const theme: SyncTheme = parsedTheme.success ? parsedTheme.data : DEFAULT_SYNC_THEME;

    const rawColorTheme = settingsMap.get('colorTheme');
    const parsedColorTheme =
      rawColorTheme !== undefined ? SyncColorThemeSchema.safeParse(rawColorTheme) : null;

    const rawLocale = settingsMap.get('locale');
    const parsedLocale = rawLocale !== undefined ? SyncLocaleSchema.safeParse(rawLocale) : null;

    const rawPlannerJournal = settingsMap.get('plannerJournal');
    const parsedPlannerJournal =
      rawPlannerJournal !== undefined
        ? SyncPlannerJournalSchema.safeParse(rawPlannerJournal)
        : null;

    const rawBooks = settingsMap.get('books');
    const parsedBooks =
      rawBooks !== undefined ? SyncAccountBooksListSchema.safeParse(rawBooks) : null;

    const rawNotificationSettings = settingsMap.get('notificationSettings');
    const parsedNotificationSettings =
      rawNotificationSettings !== undefined
        ? SyncNotificationSettingsSchema.safeParse(rawNotificationSettings)
        : null;

    return {
      revision,
      updatedAt: toIsoString(metaRow.updated_at),
      data: {
        categories,
        ...(parsedBooks?.success ? { books: parsedBooks.data } : {}),
        transactions,
        budgets,
        savingsGoals,
        debts,
        plannerTasks,
        ...(parsedPlannerJournal?.success ? { plannerJournal: parsedPlannerJournal.data } : {}),
        recurringTransactions,
        salaryPlan,
        sensorySettings,
        ...(parsedNotificationSettings?.success
          ? { notificationSettings: parsedNotificationSettings.data }
          : {}),
        theme,
        ...(parsedColorTheme?.success ? { colorTheme: parsedColorTheme.data } : {}),
        ...(parsedLocale?.success ? { locale: parsedLocale.data } : {}),
      },
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

async function batchInsert(
  client: PoolClient,
  table: string,
  columns: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>,
  jsonbColumnIndexes: ReadonlySet<number> = new Set(),
  batchSize = 200
): Promise<void> {
  if (rows.length === 0) return;

  const colList = columns.join(', ');
  const colCount = columns.length;

  for (let start = 0; start < rows.length; start += batchSize) {
    const chunk = rows.slice(start, start + batchSize);
    const values: unknown[] = [];
    const valueTuples: string[] = [];

    for (let r = 0; r < chunk.length; r++) {
      const row = chunk[r];
      const placeholders: string[] = [];
      for (let c = 0; c < colCount; c++) {
        values.push(row[c]);
        const paramIdx = values.length;
        placeholders.push(jsonbColumnIndexes.has(c) ? `$${paramIdx}::jsonb` : `$${paramIdx}`);
      }
      valueTuples.push(`(${placeholders.join(', ')})`);
    }

    const sql = `INSERT INTO ${table} (${colList}) VALUES ${valueTuples.join(', ')}`;
    await client.query(sql, values);
  }
}

/**
 * Replaces the workspace snapshot atomically inside a single PostgreSQL transaction
 * and increments `cpk_sync_meta.revision`.
 */
export async function writeWorkspaceToDb(data: WorkspaceSnapshot): Promise<WorkspaceWriteResult> {
  const parsed = WorkspaceSnapshotSchema.parse(data);
  await ensureSchema();

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');

    await client.query('DELETE FROM cpk_transactions');
    await client.query('DELETE FROM cpk_budgets');
    await client.query('DELETE FROM cpk_savings_goals');
    await client.query('DELETE FROM cpk_debts');
    await client.query('DELETE FROM cpk_planner_tasks');
    await client.query('DELETE FROM cpk_recurring_transactions');
    await client.query('DELETE FROM cpk_categories');

    await batchInsert(
      client,
      'cpk_categories',
      ['id', 'name', 'type', 'color', 'icon', 'bucket', 'is_system', 'created_at'],
      parsed.categories.map((c) => [
        c.id,
        c.name,
        c.type,
        c.color,
        c.icon,
        c.bucket ?? null,
        c.isSystem,
        c.createdAt,
      ])
    );

    await batchInsert(
      client,
      'cpk_transactions',
      [
        'id',
        'type',
        'amount',
        'date',
        'category_id',
        'description',
        'book_id',
        'transfer_group_id',
        'transfer_kind',
        'created_at',
        'updated_at',
      ],
      parsed.transactions.map((t) => [
        t.id,
        t.type,
        t.amount,
        t.date,
        t.categoryId,
        t.description,
        t.bookId ?? DEFAULT_BOOK_ID,
        t.transferGroupId ?? null,
        t.transferKind ?? null,
        t.createdAt,
        t.updatedAt,
      ])
    );

    await batchInsert(
      client,
      'cpk_budgets',
      ['id', 'month', 'total_budget', 'category_limits', 'created_at', 'updated_at'],
      parsed.budgets.map((b) => [
        b.id,
        b.month,
        b.totalBudget,
        JSON.stringify(b.categoryLimits),
        b.createdAt,
        b.updatedAt,
      ]),
      new Set([3])
    );

    await batchInsert(
      client,
      'cpk_savings_goals',
      [
        'id',
        'name',
        'target_amount',
        'current_amount',
        'deadline',
        'color',
        'icon',
        'notes',
        'created_at',
        'updated_at',
      ],
      parsed.savingsGoals.map((g) => [
        g.id,
        g.name,
        g.targetAmount,
        g.currentAmount,
        g.deadline ?? null,
        g.color,
        g.icon,
        g.notes,
        g.createdAt,
        g.updatedAt,
      ])
    );

    await batchInsert(
      client,
      'cpk_debts',
      [
        'id',
        'name',
        'debt_type',
        'provider',
        'payment_mode',
        'monthly_schedule',
        'total_amount',
        'remaining_balance',
        'interest_rate_apr',
        'monthly_payment',
        'due_day_of_month',
        'remaining_months',
        'total_months',
        'is_zero_percent',
        'is_active',
        'notes',
        'credit_limit',
        'statement_day',
        'min_payment_pct',
        'min_payment_floor',
        'last_payment_date',
        'payment_history',
        'drawdown_history',
        'created_at',
        'updated_at',
      ],
      parsed.debts.map((d) => [
        d.id,
        d.name,
        d.debtType,
        d.provider ?? null,
        d.paymentMode,
        JSON.stringify(d.monthlySchedule),
        d.totalAmount,
        d.remainingBalance,
        d.interestRateAPR,
        d.monthlyPayment,
        d.dueDayOfMonth,
        d.remainingMonths ?? null,
        d.totalMonths ?? null,
        d.isZeroPercent,
        d.isActive,
        d.notes ?? null,
        d.creditLimit ?? null,
        d.statementDay ?? null,
        d.minPaymentPct ?? null,
        d.minPaymentFloor ?? null,
        d.lastPaymentDate ?? null,
        JSON.stringify(d.paymentHistory),
        JSON.stringify(d.drawdownHistory),
        d.createdAt,
        d.updatedAt,
      ]),
      new Set([5, 21, 22])
    );

    await batchInsert(
      client,
      'cpk_planner_tasks',
      [
        'id',
        'title',
        'date',
        'time',
        'life_category',
        'priority',
        'is_completed',
        'flow_type',
        'estimated_cost',
        'linked_category_id',
        'linked_transaction_id',
        'notes',
        'created_at',
        'updated_at',
      ],
      parsed.plannerTasks.map((p) => [
        p.id,
        p.title,
        p.date,
        p.time ?? null,
        p.lifeCategory,
        p.priority,
        p.isCompleted,
        p.flowType ?? null,
        p.estimatedCost ?? null,
        p.linkedCategoryId ?? null,
        p.linkedTransactionId ?? null,
        p.notes ?? null,
        p.createdAt,
        p.updatedAt,
      ])
    );

    await batchInsert(
      client,
      'cpk_recurring_transactions',
      [
        'id',
        'name',
        'type',
        'amount',
        'category_id',
        'frequency',
        'day_of_month',
        'day_of_week',
        'month_of_year',
        'start_date',
        'end_date',
        'last_processed_date',
        'is_active',
        'created_at',
        'updated_at',
      ],
      parsed.recurringTransactions.map((r) => [
        r.id,
        r.name,
        r.type,
        r.amount,
        r.categoryId,
        r.frequency,
        r.dayOfMonth ?? null,
        r.dayOfWeek ?? null,
        r.monthOfYear ?? null,
        r.startDate,
        r.endDate ?? null,
        r.lastProcessedDate ?? null,
        r.isActive,
        r.createdAt,
        r.updatedAt,
      ])
    );

    const settingsEntries: Array<[string, unknown]> = [
      ['salaryPlan', parsed.salaryPlan],
      ['sensorySettings', parsed.sensorySettings],
      ['theme', parsed.theme],
    ];

    if (parsed.colorTheme !== undefined) {
      settingsEntries.push(['colorTheme', parsed.colorTheme]);
    }

    if (parsed.locale !== undefined) {
      settingsEntries.push(['locale', parsed.locale]);
    }

    if (parsed.plannerJournal !== undefined) {
      settingsEntries.push(['plannerJournal', parsed.plannerJournal]);
    }

    if (parsed.books !== undefined) {
      settingsEntries.push(['books', parsed.books]);
    }

    if (parsed.notificationSettings !== undefined) {
      settingsEntries.push(['notificationSettings', parsed.notificationSettings]);
    }

    for (const [key, value] of settingsEntries) {
      await client.query(
        `INSERT INTO cpk_app_settings (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value,
               updated_at = NOW()`,
        [key, JSON.stringify(value)]
      );
    }

    const metaRes = await client.query<RawMetaRow>(
      `INSERT INTO cpk_sync_meta (id, revision, updated_at)
       VALUES (1, 1, NOW())
       ON CONFLICT (id) DO UPDATE
         SET revision = cpk_sync_meta.revision + 1,
             updated_at = NOW()
       RETURNING revision, updated_at`
    );

    await client.query('COMMIT');

    const updatedMeta = metaRes.rows[0];
    return {
      revision: Number(updatedMeta.revision),
      updatedAt: toIsoString(updatedMeta.updated_at),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDbHealth(): Promise<DbHealthResult> {
  if (!isCloudDatabaseConfigured()) {
    return { ok: false, error: 'Database not configured' };
  }

  const startedAt = Date.now();
  try {
    await getPool().query('SELECT 1');
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeDbError(err),
    };
  }
}

export interface StoredPushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string;
}

interface RawPushSubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_name: string;
  user_agent: string;
  created_at: Date | string;
  last_used_at: Date | string;
}

export async function listPushSubscriptionsFromDb(): Promise<StoredPushSubscriptionRow[]> {
  await ensureSchema();
  const res = await getPool().query<RawPushSubRow>(
    `SELECT id, endpoint, p256dh, auth, device_name, user_agent, created_at, last_used_at
     FROM cpk_push_subscriptions
     ORDER BY last_used_at DESC`
  );
  return res.rows.map((row) => ({
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    deviceName: row.device_name,
    userAgent: row.user_agent,
    createdAt: toIsoString(row.created_at),
    lastUsedAt: toIsoString(row.last_used_at),
  }));
}

export async function upsertPushSubscriptionInDb(input: {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName: string;
  userAgent: string;
}): Promise<StoredPushSubscriptionRow> {
  await ensureSchema();
  const res = await getPool().query<RawPushSubRow>(
    `INSERT INTO cpk_push_subscriptions (id, endpoint, p256dh, auth, device_name, user_agent, created_at, last_used_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
     ON CONFLICT (endpoint) DO UPDATE
       SET p256dh = EXCLUDED.p256dh,
           auth = EXCLUDED.auth,
           device_name = EXCLUDED.device_name,
           user_agent = EXCLUDED.user_agent,
           last_used_at = NOW()
     RETURNING id, endpoint, p256dh, auth, device_name, user_agent, created_at, last_used_at`,
    [input.id, input.endpoint, input.p256dh, input.auth, input.deviceName, input.userAgent]
  );
  const row = res.rows[0];
  return {
    id: row.id,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    deviceName: row.device_name,
    userAgent: row.user_agent,
    createdAt: toIsoString(row.created_at),
    lastUsedAt: toIsoString(row.last_used_at),
  };
}

export async function deletePushSubscriptionFromDb(params: {
  id?: string;
  endpoint?: string;
}): Promise<number> {
  await ensureSchema();
  if (params.id) {
    const res = await getPool().query(`DELETE FROM cpk_push_subscriptions WHERE id = $1`, [
      params.id,
    ]);
    return res.rowCount ?? 0;
  }
  if (params.endpoint) {
    const res = await getPool().query(`DELETE FROM cpk_push_subscriptions WHERE endpoint = $1`, [
      params.endpoint,
    ]);
    return res.rowCount ?? 0;
  }
  return 0;
}

export async function touchPushSubscriptionInDb(endpoint: string): Promise<void> {
  await ensureSchema();
  await getPool().query(
    `UPDATE cpk_push_subscriptions SET last_used_at = NOW() WHERE endpoint = $1`,
    [endpoint]
  );
}

/**
 * Atomically records a delivery dedupeKey. Returns true if this is a brand-new delivery,
 * or false if it was already sent previously (idempotency guard).
 */
export async function claimNotificationDeliveryInDb(
  dedupeKey: string,
  executionId?: string,
  channel: string = 'web_push'
): Promise<boolean> {
  await ensureSchema();
  const res = await getPool().query(
    `INSERT INTO cpk_notification_deliveries (dedupe_key, execution_id, channel, sent_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (dedupe_key) DO NOTHING
     RETURNING dedupe_key`,
    [dedupeKey, executionId ?? null, channel]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function releaseNotificationDeliveryInDb(dedupeKey: string): Promise<void> {
  await ensureSchema();
  await getPool().query(`DELETE FROM cpk_notification_deliveries WHERE dedupe_key = $1`, [
    dedupeKey,
  ]);
}
