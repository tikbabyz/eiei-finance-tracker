export const STORAGE_KEYS = {
  TRANSACTIONS: 'cpk_transactions_v1',
  CATEGORIES: 'cpk_categories_v1',
  BUDGETS: 'cpk_budgets_v1',
  SAVINGS_GOALS: 'cpk_savings_goals_v1',
  SALARY_SETTINGS: 'cpk_salary_settings_v1',
  RECURRING: 'cpk_recurring_v1',
  SENSORY_SETTINGS: 'cpk_sensory_settings_v1',
  SCHEMA_VERSION: 'cpk_schema_version',
} as const;


export const APP_METADATA = {
  APP_NAME: 'Income & Expense Tracker',
  CURRENT_VERSION: 1,
} as const;
