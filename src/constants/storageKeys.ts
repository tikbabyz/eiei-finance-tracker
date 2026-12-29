export const STORAGE_KEYS = {
  TRANSACTIONS: 'cpk_transactions_v1',
  CATEGORIES: 'cpk_categories_v1',
  BOOKS: 'cpk_books_v1',
  BUDGETS: 'cpk_budgets_v1',
  SAVINGS_GOALS: 'cpk_savings_goals_v1',
  DEBTS: 'cpk_debts_v1',
  PLANNER_TASKS: 'cpk_planner_tasks_v1',
  PLANNER_JOURNAL: 'cpk_planner_journal_v1',
  SALARY_SETTINGS: 'cpk_salary_settings_v1',
  RECURRING: 'cpk_recurring_v1',
  SENSORY_SETTINGS: 'cpk_sensory_settings_v1',
  NOTIFICATION_SETTINGS: 'cpk_notification_settings_v1',
  NOTIFICATION_READ_IDS: 'cpk_notification_read_ids_v1',
  PRIVACY_MODE: 'cpk_privacy_mode',
  THEME: 'cpk_theme',
  COLOR_THEME: 'cpk_color_theme',
  LOCALE: 'cpk_locale',
  SCHEMA_VERSION: 'cpk_schema_version',
} as const;

export type StorageKeyName = keyof typeof STORAGE_KEYS;
export type StorageKeyValue = (typeof STORAGE_KEYS)[StorageKeyName];

export const APP_METADATA = {
  APP_NAME: 'TT Finance',
  SCHEMA_VERSION: '2.0.0',
  BACKUP_VERSION: '2.0',
  CURRENT_VERSION: 2,
} as const;
