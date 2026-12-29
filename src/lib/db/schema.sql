-- ============================================================================
-- CPK Finance — PostgreSQL Schema (Neon / Supabase compatible)
-- ============================================================================
-- ไฟล์นี้อ้างอิงโครงสร้างตารางที่ src/lib/db/postgres.ts (ensureSchema)
-- สร้างให้อัตโนมัติเมื่อแอปเชื่อมต่อฐานข้อมูลครั้งแรก (Idempotent DDL)
-- ไม่จำเป็นต้องรันเอง เว้นแต่ต้องการสร้างตารางล่วงหน้าใน SQL Editor
-- ============================================================================

CREATE TABLE IF NOT EXISTS cpk_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  bucket TEXT CHECK (bucket IS NULL OR bucket IN ('needs', 'wants', 'savings', 'debt')),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cpk_transactions (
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
);

ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS book_id TEXT NOT NULL DEFAULT 'book-default';
ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS transfer_group_id TEXT;
ALTER TABLE cpk_transactions ADD COLUMN IF NOT EXISTS transfer_kind TEXT;

CREATE INDEX IF NOT EXISTS idx_cpk_transactions_date
  ON cpk_transactions (date DESC);

CREATE INDEX IF NOT EXISTS idx_cpk_transactions_category
  ON cpk_transactions (category_id);

CREATE INDEX IF NOT EXISTS idx_cpk_transactions_book
  ON cpk_transactions (book_id);

CREATE TABLE IF NOT EXISTS cpk_budgets (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL UNIQUE,
  total_budget NUMERIC(14, 2) NOT NULL DEFAULT 0,
  category_limits JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cpk_savings_goals (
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
);

CREATE TABLE IF NOT EXISTS cpk_debts (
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
);

ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS provider TEXT;
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS payment_mode TEXT NOT NULL DEFAULT 'fixed';
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS monthly_schedule JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(14, 2);
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS statement_day INT;
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS min_payment_pct NUMERIC(5, 2);
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS min_payment_floor NUMERIC(14, 2);
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS last_payment_date TEXT;
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS payment_history JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE cpk_debts ADD COLUMN IF NOT EXISTS drawdown_history JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS cpk_planner_tasks (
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
);

ALTER TABLE cpk_planner_tasks ADD COLUMN IF NOT EXISTS flow_type TEXT;

CREATE INDEX IF NOT EXISTS idx_cpk_planner_tasks_date
  ON cpk_planner_tasks (date);

CREATE TABLE IF NOT EXISTS cpk_recurring_transactions (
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
);

CREATE TABLE IF NOT EXISTS cpk_app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cpk_sync_meta (
  id INT PRIMARY KEY CHECK (id = 1),
  revision INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO cpk_sync_meta (id, revision, updated_at)
VALUES (1, 0, NOW())
ON CONFLICT (id) DO NOTHING;
