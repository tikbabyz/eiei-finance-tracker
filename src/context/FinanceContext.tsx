'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  CreateTransactionDTO,
  Transaction,
  TransactionType,
  UpdateTransactionDTO,
} from '../types/transaction';
import { Category, CreateCategoryDTO, UpdateCategoryDTO } from '../types/category';
import {
  AccountBook,
  CreateBookDTO,
  DEFAULT_BOOK_ID,
  UpdateBookDTO,
  createDefaultBook,
} from '../types/book';
import {
  CategoryBreakdownItem,
  FinancialSummary,
  TransactionFilter,
} from '../types/analytics';
import {
  CategoryBudgetLimit,
  MonthlyBudget,
  MonthlyBudgetSummary,
  SetMonthlyBudgetDTO,
} from '../types/budget';
import {
  CreateSavingsGoalDTO,
  SavingsGoal,
  UpdateSavingsGoalDTO,
} from '../types/savingsGoal';
import { CreateDebtDTO, DebtItem, UpdateDebtDTO } from '../types/debt';
import {
  CreatePlannerTaskDTO,
  MochiStickerId,
  PlacedSticker,
  PlannerJournalState,
  PlannerTask,
  UpdatePlannerTaskDTO,
} from '../types/planner';
import {
  SalaryAdviceResult,
  SalaryPlanSettings,
  SalaryPlanSettingsInput,
} from '../types/salaryPlan';
import {
  CreateRecurringTransactionDTO,
  RecurringTransaction,
  UpdateRecurringTransactionDTO,
} from '../types/recurringTransaction';
import { DEFAULT_SENSORY_SETTINGS, SensorySettings } from '../types/sensory';
import {
  AppNotificationItem,
  DEFAULT_NOTIFICATION_SETTINGS,
  NotificationSettings,
  UpdateNotificationSettingsDTO,
} from '../types/notification';
import { ColorTheme, Locale, TabType, ThemeMode, ToastMessage, ToastType } from '../types/storage';
import { isValidColorTheme, isValidLocale } from '../i18n/translations';
import { ExcelExportItem, ExcelExportPayload } from '../types/excel';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { StorageService } from '../services/storage/StorageService';
import { TransactionRepository } from '../services/storage/TransactionRepository';
import { CategoryRepository } from '../services/storage/CategoryRepository';
import { BookRepository } from '../services/storage/BookRepository';
import { BudgetRepository } from '../services/storage/BudgetRepository';
import { SavingsGoalRepository } from '../services/storage/SavingsGoalRepository';
import {
  DebtRepository,
  type RecordDebtDrawdownOptions,
  type RecordDebtPaymentOptions,
} from '../services/storage/DebtRepository';
import { PlannerTaskRepository } from '../services/storage/PlannerTaskRepository';
import { PlannerJournalRepository } from '../services/storage/PlannerJournalRepository';
import { SalaryPlanRepository } from '../services/storage/SalaryPlanRepository';
import { RecurringRepository } from '../services/storage/RecurringRepository';
import { NotificationSettingsRepository } from '../services/storage/NotificationSettingsRepository';
import {
  detectNewBudgetThresholdCrossings,
  evaluateInAppNotifications,
} from '../services/notifications/NotificationEngine';
import { notifyBudgetThresholdCrossing } from '../services/notifications/WebPushClient';
import { RecurringProcessor } from '../services/recurring/RecurringProcessor';
import { SalaryAdvisorEngine } from '../services/analytics/SalaryAdvisorEngine';
import { AnalyticsEngine } from '../services/analytics/AnalyticsEngine';
import { ExcelExportService } from '../services/excel/ExcelExportService';
import { BackupRestoreService } from '../services/backup/BackupRestoreService';
import { SoundSynthesizer } from '../services/sound/SoundSynthesizer';
import {
  CloudSyncService,
  CloudSyncStatus,
  LoginResult,
  WorkspaceSnapshot,
} from '../services/sync/CloudSyncService';
import {
  addDays,
  getCurrentMonthString,
  getTodayDateString,
  round2,
  stepMonth,
} from '../utils/dateUtils';

export interface AuthStatus {
  cloudEnabled: boolean;
  authRequired: boolean;
  authenticated: boolean;
  loading: boolean;
  authMisconfigured?: boolean;
}

export interface QuickAddPreset {
  mode?: 'expense' | 'income' | 'transfer' | 'debt';
  type?: TransactionType;
  amount?: number;
  categoryId?: string;
  date?: string;
  description?: string;
  linkedTaskId?: string;
  bookId?: string;
  toBookId?: string;
  debtId?: string;
  editTransaction?: Transaction;
}

export interface BookTransferDTO {
  fromBookId: string;
  toBookId: string;
  amount: number;
  date: string;
  description?: string;
}

export interface SavingsDepositOptions {
  deductFromBook?: boolean;
  bookId?: string;
  date?: string;
}

export interface SavingsWithdrawOptions {
  refundToBook?: boolean;
  bookId?: string;
  date?: string;
}

export interface FinanceContextType {
  // Core Data State
  transactions: Transaction[];
  categories: Category[];
  books: AccountBook[];
  activeBookId: string;
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  debts: DebtItem[];
  plannerTasks: PlannerTask[];
  plannerJournal: PlannerJournalState;
  salaryPlan: SalaryPlanSettings;
  recurringTransactions: RecurringTransaction[];
  sensorySettings: SensorySettings;
  notificationSettings: NotificationSettings;
  notifications: AppNotificationItem[];
  readNotificationIds: string[];
  unreadNotificationCount: number;

  // UI & Filter State
  selectedBudgetMonth: string;
  filter: TransactionFilter;
  activeTab: TabType;
  theme: ThemeMode;
  colorTheme: ColorTheme;
  locale: Locale;
  isPrivacyMode: boolean;
  toasts: ToastMessage[];
  isExporting: boolean;
  isMounted: boolean;

  // Quick-Add Modal State
  isQuickAddOpen: boolean;
  quickAddPreset: QuickAddPreset | null;
  openQuickAdd: (preset?: QuickAddPreset) => void;
  closeQuickAdd: () => void;

  // Dual-Mode Cloud Sync & Passcode Auth State
  authStatus: AuthStatus;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  showLocalUploadPrompt: boolean;

  // Computed Analytics & Budget Summaries
  bookScopedTransactions: Transaction[];
  filteredTransactions: Transaction[];
  summary: FinancialSummary;
  expenseBreakdown: CategoryBreakdownItem[];
  incomeBreakdown: CategoryBreakdownItem[];
  /** Backward-compatible alias for expenseBreakdown */
  categoryBreakdown: CategoryBreakdownItem[];
  budgetSummary: MonthlyBudgetSummary;
  currentMonthBudgetSummary: MonthlyBudgetSummary;

  // Navigation & Theming Actions
  setActiveTab: (tab: TabType) => void;
  setFilter: React.Dispatch<React.SetStateAction<TransactionFilter>>;
  setSelectedBudgetMonth: (month: string) => void;
  toggleTheme: () => void;
  setColorTheme: (next: ColorTheme) => void;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  togglePrivacyMode: () => void;
  addToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;

  // Account Book Actions
  setActiveBookId: (id: string) => void;
  addBook: (dto: CreateBookDTO) => Promise<boolean>;
  updateBook: (id: string, dto: UpdateBookDTO) => Promise<boolean>;
  deleteBook: (id: string) => Promise<boolean>;

  // Transaction Actions
  addTransaction: (dto: CreateTransactionDTO) => Promise<boolean>;
  updateTransaction: (id: string, dto: UpdateTransactionDTO) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;
  transferBetweenBooks: (dto: BookTransferDTO) => Promise<boolean>;

  // Category Actions
  addCategory: (dto: CreateCategoryDTO) => Promise<boolean>;
  updateCategory: (id: string, dto: UpdateCategoryDTO) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<{ success: boolean; linkedCount?: number }>;

  // Budget Actions
  setMonthlyBudget: (dto: SetMonthlyBudgetDTO) => Promise<boolean>;
  deleteMonthlyBudget: (month: string) => Promise<boolean>;
  copyBudgetFromPreviousMonth: (targetMonth: string) => Promise<boolean>;

  // Savings Goal Actions
  addSavingsGoal: (dto: CreateSavingsGoalDTO) => Promise<boolean>;
  updateSavingsGoal: (id: string, dto: UpdateSavingsGoalDTO) => Promise<boolean>;
  deleteSavingsGoal: (id: string) => Promise<boolean>;
  depositSavingsGoal: (
    id: string,
    amount: number,
    options?: SavingsDepositOptions
  ) => Promise<boolean>;
  withdrawSavingsGoal: (
    id: string,
    amount: number,
    options?: SavingsWithdrawOptions
  ) => Promise<boolean>;

  // Debt Actions
  addDebt: (dto: CreateDebtDTO) => Promise<boolean>;
  updateDebt: (id: string, dto: UpdateDebtDTO) => Promise<boolean>;
  deleteDebt: (id: string) => Promise<boolean>;
  recordDebtPayment: (
    id: string,
    amount: number,
    alsoLogExpense?: boolean,
    optionsOrTargetMonth?: string | RecordDebtPaymentOptions
  ) => Promise<boolean>;
  recordDebtDrawdown: (
    id: string,
    amount: number,
    options?: RecordDebtDrawdownOptions & { alsoLogIncome?: boolean }
  ) => Promise<boolean>;

  // Planner Task Actions
  addPlannerTask: (dto: CreatePlannerTaskDTO) => Promise<boolean>;
  updatePlannerTask: (id: string, dto: UpdatePlannerTaskDTO) => Promise<boolean>;
  deletePlannerTask: (id: string) => Promise<boolean>;
  togglePlannerTask: (id: string) => Promise<boolean>;
  movePlannerTaskToTomorrow: (id: string) => Promise<boolean>;
  logPlannerTaskExpense: (taskId: string, categoryId?: string) => Promise<boolean>;

  // Mochi Planner Journal & Sticker Actions
  setWeekStartsOnMonday: (value: boolean) => boolean;
  updateMonthJournal: (month: string, patch: { memo?: string; quote?: string }) => boolean;
  addMonthPriority: (month: string, text: string) => boolean;
  toggleMonthPriority: (month: string, priorityId: string) => boolean;
  deleteMonthPriority: (month: string, priorityId: string) => boolean;
  toggleDaySticker: (date: string, stickerId: MochiStickerId) => boolean;
  clearDayStickers: (date: string) => boolean;
  addPlacedSticker: (
    date: string,
    stickerId: MochiStickerId,
    initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => boolean;
  updatePlacedSticker: (
    date: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => boolean;
  removePlacedSticker: (date: string, instanceId: string) => boolean;
  movePlacedStickerToDate: (
    fromDate: string,
    toDate: string,
    instanceId: string,
    nextPos?: { x: number; y: number }
  ) => boolean;
  addMonthSticker: (
    month: string,
    stickerId: MochiStickerId,
    initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => boolean;
  updateMonthSticker: (
    month: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => boolean;
  removeMonthSticker: (month: string, instanceId: string) => boolean;
  clearMonthStickers: (month: string) => boolean;

  // Salary Plan Actions
  saveSalaryPlan: (settings: SalaryPlanSettingsInput) => Promise<boolean>;
  applySalaryAdviceToBudget: (
    month: string,
    advice: SalaryAdviceResult,
    overrides?: { totalBudget?: number; categoryLimits?: CategoryBudgetLimit[] }
  ) => Promise<boolean>;
  calculateAverageMonthlyIncome: () => number;

  // Recurring Transaction Actions
  addRecurringTransaction: (dto: CreateRecurringTransactionDTO) => Promise<boolean>;
  updateRecurringTransaction: (
    id: string,
    dto: UpdateRecurringTransactionDTO
  ) => Promise<boolean>;
  deleteRecurringTransaction: (id: string) => Promise<boolean>;
  toggleRecurringActive: (id: string) => Promise<boolean>;
  processRecurringTransactions: () => Promise<number>;

  // Sensory Settings Actions
  updateSensorySettings: (settings: Partial<SensorySettings>) => void;

  // Notification Actions
  updateNotificationSettings: (settings: UpdateNotificationSettingsDTO) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Excel, Backup & Reset Actions
  exportExcel: () => Promise<void>;
  exportBackupJson: () => void;
  importBackupJson: (jsonString: string) => Promise<boolean>;
  /** Backward-compatible alias for importBackupJson */
  restoreBackupJson: (jsonString: string) => Promise<boolean>;
  resetToDefaults: () => void;

  // Cloud Sync & Passcode Auth Actions
  unlockWithPasscode: (passcode: string) => Promise<LoginResult>;
  lockApp: () => Promise<void>;
  syncNow: () => Promise<boolean>;
  uploadLocalToCloud: () => Promise<boolean>;
  dismissLocalUploadPrompt: () => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

const emptySubscribe = () => () => {};
const CLOUD_SYNC_DEBOUNCE_MS = 700;

const privacyListeners = new Set<() => void>();

function subscribePrivacyMode(listener: () => void): () => void {
  privacyListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.PRIVACY_MODE || event.key === null) {
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    privacyListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getPrivacyModeSnapshot(): boolean {
  return StorageService.getRawItem(STORAGE_KEYS.PRIVACY_MODE) === 'true';
}

function getPrivacyModeServerSnapshot(): boolean {
  return false;
}

function emitPrivacyModeChange(): void {
  privacyListeners.forEach((listener) => listener());
}

const colorThemeListeners = new Set<() => void>();

function subscribeColorTheme(listener: () => void): () => void {
  colorThemeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.COLOR_THEME || event.key === null) {
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    colorThemeListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getColorThemeSnapshot(): ColorTheme {
  const raw = StorageService.getRawItem(STORAGE_KEYS.COLOR_THEME);
  const normalized = raw ? raw.replace(/^"|"$/g, '').trim() : '';
  return isValidColorTheme(normalized) ? normalized : 'rose';
}

function getColorThemeServerSnapshot(): ColorTheme {
  return 'rose';
}

function emitColorThemeChange(): void {
  colorThemeListeners.forEach((listener) => listener());
}

const localeListeners = new Set<() => void>();

function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEYS.LOCALE || event.key === null) {
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    localeListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getLocaleSnapshot(): Locale {
  const raw = StorageService.getRawItem(STORAGE_KEYS.LOCALE);
  const normalized = raw ? raw.replace(/^"|"$/g, '').trim() : '';
  return isValidLocale(normalized) ? normalized : 'th';
}

function getLocaleServerSnapshot(): Locale {
  return 'th';
}

function emitLocaleChange(): void {
  localeListeners.forEach((listener) => listener());
}

function applyDocumentColorTheme(nextColorTheme: ColorTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-color-theme', nextColorTheme);
}

function applyDocumentLocale(nextLocale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('lang', nextLocale);
}

function normalizeActiveTab(tab: TabType): TabType {
  if (tab === 'budget') return 'planner';
  if (tab === 'categories' || tab === 'export') return 'settings';
  return tab;
}

function createEmptyBudgetSummary(month: string): MonthlyBudgetSummary {
  return {
    month,
    totalBudget: 0,
    totalSpent: 0,
    totalRemaining: 0,
    overallPercentage: 0,
    overallStatus: 'safe',
    unbudgetedSpent: 0,
    elapsedMonthPct: 0,
    pacingStatus: 'on_track',
    categories: [],
  };
}

function applyDocumentTheme(nextTheme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', nextTheme);
  if (nextTheme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

function detectInitialTheme(): ThemeMode {
  const rawTheme = StorageService.getRawItem(STORAGE_KEYS.THEME);
  if (rawTheme) {
    return StorageService.getTheme();
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function buildWorkspaceSnapshot(): WorkspaceSnapshot {
  return {
    categories: CategoryRepository.getAll(),
    books: BookRepository.getAll(),
    transactions: TransactionRepository.getAll(),
    budgets: BudgetRepository.getAll(),
    savingsGoals: SavingsGoalRepository.getAll(),
    debts: DebtRepository.getAll().map((d) => ({
      ...d,
      paymentHistory: d.paymentHistory ?? [],
      drawdownHistory: d.drawdownHistory ?? [],
    })),
    plannerTasks: PlannerTaskRepository.getAll(),
    plannerJournal: PlannerJournalRepository.getState(),
    recurringTransactions: RecurringRepository.getAll(),
    salaryPlan: SalaryPlanRepository.getSettings(),
    sensorySettings: SoundSynthesizer.getSettings(),
    notificationSettings: NotificationSettingsRepository.getSettings(),
    theme: StorageService.getTheme(),
    colorTheme: getColorThemeSnapshot(),
    locale: getLocaleSnapshot(),
  };
}

function hasLocalUserData(): boolean {
  if (TransactionRepository.getAll().length > 0) return true;
  if (BudgetRepository.getAll().length > 0) return true;
  if (SavingsGoalRepository.getAll().length > 0) return true;
  if (DebtRepository.getAll().length > 0) return true;
  if (PlannerTaskRepository.getAll().length > 0) return true;
  const journal = PlannerJournalRepository.getState();
  if (
    Object.keys(journal.monthlyNotes).length > 0 ||
    Object.keys(journal.dayStickers).length > 0 ||
    Object.keys(journal.placedStickers).length > 0 ||
    Object.keys(journal.monthStickers ?? {}).length > 0
  ) {
    return true;
  }
  if (RecurringRepository.getAll().length > 0) return true;
  if (CategoryRepository.getAll().some((cat) => !cat.isSystem)) return true;
  if (BookRepository.getAll().some((book) => !book.isDefault)) return true;
  return false;
}

function hydrateLocalRepositoriesFromSnapshot(snapshot: WorkspaceSnapshot): void {
  if (snapshot.categories.length > 0) {
    CategoryRepository.bulkSet(snapshot.categories);
  } else {
    CategoryRepository.resetToDefaults();
  }
  if (snapshot.books !== undefined) {
    BookRepository.bulkSet(snapshot.books);
  } else {
    BookRepository.resetToDefaults();
  }
  TransactionRepository.bulkSet(snapshot.transactions);
  BudgetRepository.saveAll(snapshot.budgets);
  SavingsGoalRepository.saveAll(snapshot.savingsGoals);
  DebtRepository.bulkSet(snapshot.debts);
  PlannerTaskRepository.bulkSet(snapshot.plannerTasks);
  if (snapshot.plannerJournal !== undefined) {
    PlannerJournalRepository.saveState(snapshot.plannerJournal);
  }
  RecurringRepository.bulkSet(snapshot.recurringTransactions);
  SalaryPlanRepository.saveSettings(snapshot.salaryPlan);
  SoundSynthesizer.updateSettings(snapshot.sensorySettings);
  if (snapshot.notificationSettings !== undefined) {
    NotificationSettingsRepository.saveSettings(snapshot.notificationSettings);
  }
  StorageService.setTheme(snapshot.theme);
  if (snapshot.colorTheme && isValidColorTheme(snapshot.colorTheme)) {
    StorageService.setRawItem(STORAGE_KEYS.COLOR_THEME, snapshot.colorTheme);
    applyDocumentColorTheme(snapshot.colorTheme);
    emitColorThemeChange();
  }
  if (snapshot.locale && isValidLocale(snapshot.locale)) {
    StorageService.setRawItem(STORAGE_KEYS.LOCALE, snapshot.locale);
    applyDocumentLocale(snapshot.locale);
    emitLocaleChange();
  }
}

/**
 * Safely processes due recurring rules using local calendar date.
 * Checks TransactionRepository.create() for EVERY generated occurrence before advancing
 * that rule's lastProcessedDate (never advances past a failed creation).
 */
function runSafeRecurringProcessing(): { createdCount: number; errorMessage?: string } {
  const currentList = RecurringRepository.getAll();
  const todayStr = getTodayDateString();
  let createdCount = 0;
  let firstError: string | undefined;

  for (const rec of currentList) {
    const dueDates = RecurringProcessor.getDueDates(rec, todayStr);
    if (dueDates.length === 0) continue;

    let lastSucceededDate: string | null = null;
    for (const txDate of dueDates) {
      const createRes = TransactionRepository.create({
        type: rec.type,
        amount: round2(rec.amount),
        categoryId: rec.categoryId,
        date: txDate,
        description: `${rec.name} [รายการประจำ]`,
      });

      if (createRes.success) {
        lastSucceededDate = txDate;
        createdCount += 1;
      } else {
        if (!firstError) {
          firstError = createRes.error.message;
        }
        break;
      }
    }

    if (lastSucceededDate) {
      RecurringRepository.update(rec.id, {
        lastProcessedDate: lastSucceededDate,
      });
    }
  }

  return { createdCount, errorMessage: firstError };
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isPrivacyMode = useSyncExternalStore(
    subscribePrivacyMode,
    getPrivacyModeSnapshot,
    getPrivacyModeServerSnapshot
  );

  const colorTheme = useSyncExternalStore(
    subscribeColorTheme,
    getColorThemeSnapshot,
    getColorThemeServerSnapshot
  );

  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getLocaleServerSnapshot
  );

  useEffect(() => {
    applyDocumentColorTheme(colorTheme);
  }, [colorTheme]);

  useEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  // Core Data State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [books, setBooks] = useState<AccountBook[]>(() => [
    createDefaultBook('2026-01-01T00:00:00.000Z'),
  ]);
  const [activeBookId, setActiveBookId] = useState<string>(DEFAULT_BOOK_ID);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [plannerTasks, setPlannerTasks] = useState<PlannerTask[]>([]);
  const [plannerJournal, setPlannerJournal] = useState<PlannerJournalState>(() =>
    PlannerJournalRepository.getDefaultState()
  );
  const [salaryPlan, setSalaryPlan] = useState<SalaryPlanSettings>(() =>
    SalaryPlanRepository.getDefaultSettings()
  );
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([]);
  const [sensorySettings, setSensorySettings] = useState<SensorySettings>(() => ({
    ...DEFAULT_SENSORY_SETTINGS,
  }));
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => ({
    ...DEFAULT_NOTIFICATION_SETTINGS,
  }));
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  // UI & Filter State
  const [selectedBudgetMonth, setSelectedBudgetMonth] = useState<string>('');
  const [filter, setFilter] = useState<TransactionFilter>({ period: 'this_month' });
  const [activeTab, setActiveTabState] = useState<TabType>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  // Quick-Add Modal State
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddPreset, setQuickAddPreset] = useState<QuickAddPreset | null>(null);

  // Cloud Sync & Auth State
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    cloudEnabled: false,
    authRequired: false,
    authenticated: true,
    loading: true,
  });
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showLocalUploadPrompt, setShowLocalUploadPrompt] = useState(false);

  // Mutable refs for timers & latest async state
  const authStatusRef = useRef<AuthStatus>(authStatus);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingPushRef = useRef(false);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    authStatusRef.current = authStatus;
  }, [authStatus]);

  // 1. Toast Notification Dispatcher
  const removeToast = useCallback((id: string) => {
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info', duration = 3500) => {
      const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const newToast: ToastMessage = {
        id,
        message,
        type,
        createdAt: Date.now(),
        duration,
      };
      setToasts((prev) => [...prev.slice(-3), newToast]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          toastTimersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
        toastTimersRef.current.set(id, timer);
      }
    },
    []
  );

  // Cleanup timers on unmount
  useEffect(() => {
    const toastTimers = toastTimersRef.current;
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      toastTimers.forEach((timer) => clearTimeout(timer));
      toastTimers.clear();
    };
  }, []);

  // 2. Reload all React states from local repositories
  const reloadAllFromLocal = useCallback((applyThemeFromStorage = false) => {
    setCategories(CategoryRepository.getAll());
    const loadedBooks = BookRepository.getAll();
    setBooks(loadedBooks);
    setActiveBookId((prev) =>
      prev === 'all' || loadedBooks.some((b) => b.id === prev) ? prev : DEFAULT_BOOK_ID
    );
    setTransactions(TransactionRepository.getAll());
    setBudgets(BudgetRepository.getAll());
    setSavingsGoals(SavingsGoalRepository.getAll());
    setDebts(DebtRepository.getAll());
    setPlannerTasks(PlannerTaskRepository.getAll());
    setPlannerJournal(PlannerJournalRepository.getState());
    setRecurringTransactions(RecurringRepository.getAll());
    setSalaryPlan(SalaryPlanRepository.getSettings());
    setSensorySettings(SoundSynthesizer.getSettings());
    setNotificationSettings(NotificationSettingsRepository.getSettings());
    setReadNotificationIds(NotificationSettingsRepository.getReadIds());

    if (applyThemeFromStorage) {
      const storedTheme = StorageService.getTheme();
      setTheme(storedTheme);
      applyDocumentTheme(storedTheme);
    }
  }, []);

  // 3. Cloud Push Helper (Immediate & Debounced)
  const pushLocalSnapshotToCloud = useCallback(async (): Promise<boolean> => {
    const currentAuth = authStatusRef.current;
    if (!currentAuth.cloudEnabled || (currentAuth.authRequired && !currentAuth.authenticated)) {
      return false;
    }

    hasPendingPushRef.current = false;
    setSyncStatus('syncing');

    const res = await CloudSyncService.pushWorkspace(buildWorkspaceSnapshot());
    if (res.ok) {
      setSyncStatus('synced');
      setLastSyncedAt(res.updatedAt || new Date().toISOString());
      setShowLocalUploadPrompt(false);
      return true;
    }

    if (res.status === 401) {
      setAuthStatus((prev) => ({
        ...prev,
        authRequired: true,
        authenticated: false,
        loading: false,
      }));
      setSyncStatus('idle');
      return false;
    }

    setSyncStatus('error');
    return false;
  }, []);

  const scheduleCloudPush = useCallback(() => {
    const currentAuth = authStatusRef.current;
    if (!currentAuth.cloudEnabled || (currentAuth.authRequired && !currentAuth.authenticated)) {
      return;
    }

    hasPendingPushRef.current = true;
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      void pushLocalSnapshotToCloud();
    }, CLOUD_SYNC_DEBOUNCE_MS);
  }, [pushLocalSnapshotToCloud]);

  // 4. Cloud Pull & Reconcile Helper
  const pullAndReconcileCloudWorkspace = useCallback(
    async (showSuccessToast = false): Promise<boolean> => {
      setSyncStatus('syncing');
      const pullRes = await CloudSyncService.pullWorkspace();

      if (!pullRes.ok) {
        if (pullRes.status === 401) {
          setAuthStatus((prev) => ({
            ...prev,
            authRequired: true,
            authenticated: false,
            loading: false,
          }));
          setSyncStatus('idle');
          return false;
        }
        setSyncStatus('error');
        if (showSuccessToast) {
          addToast(pullRes.error || 'ไม่สามารถซิงก์ข้อมูลจาก Cloud ได้', 'error', 5000);
        }
        return false;
      }

      if (pullRes.revision === 0) {
        if (hasLocalUserData()) {
          setShowLocalUploadPrompt(true);
          setSyncStatus('idle');
        } else {
          setShowLocalUploadPrompt(false);
          setSyncStatus('synced');
        }
        setLastSyncedAt(pullRes.updatedAt);
        if (showSuccessToast) {
          addToast('เชื่อมต่อ Cloud แล้ว (ยังไม่มีข้อมูลบนคลาวด์)', 'info');
        }
        return true;
      }

      if (pullRes.data) {
        hydrateLocalRepositoriesFromSnapshot(pullRes.data);
        const recurringRes = runSafeRecurringProcessing();
        reloadAllFromLocal(true);
        setShowLocalUploadPrompt(false);
        setLastSyncedAt(pullRes.updatedAt || new Date().toISOString());
        setSyncStatus('synced');

        if (recurringRes.createdCount > 0) {
          addToast(
            `สร้างรายการประจำ ${recurringRes.createdCount} รายการให้อัตโนมัติแล้ว`,
            'success',
            5000
          );
          scheduleCloudPush();
        } else if (showSuccessToast) {
          addToast('ซิงก์ข้อมูลล่าสุดจาก Cloud เรียบร้อยแล้ว', 'success');
        }
        return true;
      }

      setSyncStatus('synced');
      setLastSyncedAt(pullRes.updatedAt);
      return true;
    },
    [addToast, reloadAllFromLocal, scheduleCloudPush]
  );

  // 5. Async Client Bootstrap (Schema Migration, Local Load, Recurring, Auth & Cloud Pull)
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      // Yield one microtask so state hydration executes cleanly in async lifecycle
      await Promise.resolve();
      if (cancelled) return;

      // 1) Schema migration (v1 -> v2) and default categories
      StorageService.migrateIfNeeded();
      CategoryRepository.initializeDefaults();

      // 2) Local theme & current local budget month
      const initialTheme = detectInitialTheme();
      setTheme(initialTheme);
      applyDocumentTheme(initialTheme);
      setSelectedBudgetMonth(getCurrentMonthString());

      // 3) Process due recurring rules safely (local date, verify every create)
      const recurringRes = runSafeRecurringProcessing();
      if (recurringRes.createdCount > 0) {
        addToast(
          `สร้างรายการประจำ ${recurringRes.createdCount} รายการให้อัตโนมัติแล้ว`,
          'success',
          5000
        );
      }
      if (recurringRes.errorMessage) {
        addToast(recurringRes.errorMessage, 'warning', 5000);
      }

      // 4) Hydrate React state from local storage immediately
      reloadAllFromLocal(false);

      // 5) Probe dual-mode Cloud & Passcode Auth status
      const remoteAuth = await CloudSyncService.getAuthStatus();
      if (cancelled) return;

      const resolvedAuth: AuthStatus = {
        cloudEnabled: remoteAuth.cloudEnabled,
        authRequired: remoteAuth.authRequired,
        authenticated: remoteAuth.authenticated,
        loading: false,
        ...(remoteAuth.authMisconfigured ? { authMisconfigured: true } : {}),
      };
      authStatusRef.current = resolvedAuth;
      setAuthStatus(resolvedAuth);

      if (!resolvedAuth.cloudEnabled) {
        setSyncStatus('local');
        return;
      }

      if (resolvedAuth.authRequired && !resolvedAuth.authenticated) {
        setSyncStatus('idle');
        return;
      }

      await pullAndReconcileCloudWorkspace(false);
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [addToast, reloadAllFromLocal, pullAndReconcileCloudWorkspace]);

  // 6. Navigation, Quick-Add & Theme Actions
  const setActiveTab = useCallback((tab: TabType) => {
    setActiveTabState(normalizeActiveTab(tab));
  }, []);

  const openQuickAdd = useCallback((preset?: QuickAddPreset) => {
    setQuickAddPreset(preset ?? null);
    setIsQuickAddOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => {
    setIsQuickAddOpen(false);
    setQuickAddPreset(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => {
      const nextTheme: ThemeMode = prevTheme === 'light' ? 'dark' : 'light';
      StorageService.setTheme(nextTheme);
      applyDocumentTheme(nextTheme);
      return nextTheme;
    });
    scheduleCloudPush();
  }, [scheduleCloudPush]);

  const setColorTheme = useCallback(
    (next: ColorTheme) => {
      if (!isValidColorTheme(next)) return;
      StorageService.setRawItem(STORAGE_KEYS.COLOR_THEME, next);
      applyDocumentColorTheme(next);
      emitColorThemeChange();
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  const setLocale = useCallback(
    (next: Locale) => {
      if (!isValidLocale(next)) return;
      StorageService.setRawItem(STORAGE_KEYS.LOCALE, next);
      applyDocumentLocale(next);
      emitLocaleChange();
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  const toggleLocale = useCallback(() => {
    const next: Locale = getLocaleSnapshot() === 'en' ? 'th' : 'en';
    StorageService.setRawItem(STORAGE_KEYS.LOCALE, next);
    applyDocumentLocale(next);
    emitLocaleChange();
    scheduleCloudPush();
  }, [scheduleCloudPush]);

  const togglePrivacyMode = useCallback(() => {
    const next = !getPrivacyModeSnapshot();
    StorageService.setRawItem(STORAGE_KEYS.PRIVACY_MODE, next ? 'true' : 'false');
    emitPrivacyModeChange();
  }, []);

  // 7. Computed State (Memoized & Deferred until Client Mount)
  const bookScopedTransactions = useMemo(() => {
    if (!isMounted) return [];
    if (activeBookId === 'all') return transactions;
    return transactions.filter((tx) => (tx.bookId ?? DEFAULT_BOOK_ID) === activeBookId);
  }, [transactions, activeBookId, isMounted]);

  const filteredTransactions = useMemo(() => {
    if (!isMounted) return [];
    return AnalyticsEngine.filterTransactions(bookScopedTransactions, filter, categories);
  }, [bookScopedTransactions, filter, categories, isMounted]);

  const summary = useMemo<FinancialSummary>(() => {
    if (!isMounted) {
      return {
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        transactionCount: 0,
        incomeCount: 0,
        expenseCount: 0,
      };
    }
    return AnalyticsEngine.calculateSummary(filteredTransactions);
  }, [filteredTransactions, isMounted]);

  const expenseBreakdown = useMemo<CategoryBreakdownItem[]>(() => {
    if (!isMounted) return [];
    return AnalyticsEngine.calculateCategoryBreakdown(filteredTransactions, categories, 'expense');
  }, [filteredTransactions, categories, isMounted]);

  const incomeBreakdown = useMemo<CategoryBreakdownItem[]>(() => {
    if (!isMounted) return [];
    return AnalyticsEngine.calculateCategoryBreakdown(filteredTransactions, categories, 'income');
  }, [filteredTransactions, categories, isMounted]);

  const budgetSummary = useMemo<MonthlyBudgetSummary>(() => {
    if (!isMounted || !selectedBudgetMonth) {
      return createEmptyBudgetSummary(selectedBudgetMonth || '');
    }
    const targetBudget = budgets.find((b) => b.month === selectedBudgetMonth);
    return BudgetRepository.calculateSummary(
      targetBudget,
      transactions,
      categories,
      selectedBudgetMonth
    );
  }, [budgets, transactions, categories, selectedBudgetMonth, isMounted]);

  const currentMonthBudgetSummary = useMemo<MonthlyBudgetSummary>(() => {
    if (!isMounted) {
      return createEmptyBudgetSummary('');
    }
    const currentMonth = getCurrentMonthString();
    const currentBudget = budgets.find((b) => b.month === currentMonth);
    return BudgetRepository.calculateSummary(currentBudget, transactions, categories, currentMonth);
  }, [budgets, transactions, categories, isMounted]);

  // 7b. Computed In-App Notifications & Unread Count
  const notifications = useMemo<AppNotificationItem[]>(() => {
    if (!isMounted) return [];
    const todayStr = getTodayDateString();
    return evaluateInAppNotifications(
      {
        transactions,
        categories,
        budgets,
        savingsGoals,
        debts,
        plannerTasks,
        recurringTransactions,
      },
      todayStr,
      notificationSettings,
      locale
    );
  }, [
    isMounted,
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    recurringTransactions,
    notificationSettings,
    locale,
  ]);

  const unreadNotificationCount = useMemo(() => {
    if (notifications.length === 0) return 0;
    const readSet = new Set(readNotificationIds);
    return notifications.filter((item) => !readSet.has(item.id)).length;
  }, [notifications, readNotificationIds]);

  // 7c. Deep-link handler for Push Notification taps (/?tab=planner&quickAdd=1)
  useEffect(() => {
    if (!isMounted || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const quickAddParam = params.get('quickAdd');
    const validTabs: readonly TabType[] = [
      'dashboard',
      'transactions',
      'planner',
      'budget',
      'advisor',
      'settings',
      'categories',
      'export',
    ];

    const matchedTab =
      tabParam && (validTabs as readonly string[]).includes(tabParam)
        ? (tabParam as TabType)
        : null;
    const shouldQuickAdd = quickAddParam === '1' || quickAddParam === 'true';

    if (!matchedTab && !shouldQuickAdd) return;

    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);

    const timer = window.setTimeout(() => {
      if (matchedTab) {
        setActiveTabState(matchedTab);
      }
      if (shouldQuickAdd) {
        setQuickAddPreset(null);
        setIsQuickAddOpen(true);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isMounted]);

  // 8. Transaction Actions
  const addTransaction = useCallback(
    async (dto: CreateTransactionDTO): Promise<boolean> => {
      const prevTransactions = TransactionRepository.getAll();
      const resolvedBookId =
        dto.bookId?.trim() || (activeBookId !== 'all' ? activeBookId : DEFAULT_BOOK_ID);
      const result = TransactionRepository.create({
        ...dto,
        bookId: resolvedBookId,
      });
      if (result.success) {
        const nextTransactions = TransactionRepository.getAll();
        setTransactions(nextTransactions);
        addToast('บันทึกรายการสำเร็จแล้ว', 'success');

        // Instant category budget ceiling alert (75% / 100%)
        if (
          dto.type === 'expense' &&
          notificationSettings.enabled &&
          notificationSettings.budgetAlerts
        ) {
          const txMonth = dto.date.slice(0, 7);
          const crossings = detectNewBudgetThresholdCrossings(
            prevTransactions,
            nextTransactions,
            BudgetRepository.getAll(),
            CategoryRepository.getAll(),
            txMonth
          );
          for (const crossing of crossings) {
            const msg =
              crossing.threshold === 100
                ? `เกินเพดานงบหมวด "${crossing.categoryName}" แล้ว (${crossing.percentage}%)`
                : `งบหมวด "${crossing.categoryName}" แตะ ${crossing.percentage}% แล้ว`;
            addToast(msg, crossing.threshold === 100 ? 'error' : 'warning', 5200);
            if (authStatusRef.current.cloudEnabled) {
              void notifyBudgetThresholdCrossing(crossing);
            }
          }
        }

        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [
      activeBookId,
      addToast,
      notificationSettings.budgetAlerts,
      notificationSettings.enabled,
      scheduleCloudPush,
    ]
  );

  // 8b. Account Book Actions
  const addBook = useCallback(
    async (dto: CreateBookDTO): Promise<boolean> => {
      const result = BookRepository.create(dto);
      if (result.success) {
        setBooks(BookRepository.getAll());
        addToast(`สร้างสมุดบัญชี "${result.data.name}" สำเร็จ`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateBook = useCallback(
    async (id: string, dto: UpdateBookDTO): Promise<boolean> => {
      const result = BookRepository.update(id, dto);
      if (result.success) {
        setBooks(BookRepository.getAll());
        addToast('แก้ไขสมุดบัญชีสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteBook = useCallback(
    async (id: string): Promise<boolean> => {
      const result = BookRepository.delete(id);
      if (result.success) {
        setBooks(BookRepository.getAll());
        setTransactions(TransactionRepository.getAll());
        setActiveBookId((prev) => (prev === id ? DEFAULT_BOOK_ID : prev));
        const movedMsg =
          result.data.reassignedCount > 0
            ? ` (ย้าย ${result.data.reassignedCount} รายการกลับสมุดหลักแล้ว)`
            : '';
        addToast(`ลบสมุดบัญชีเรียบร้อยแล้ว${movedMsg}`, 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateTransaction = useCallback(
    async (id: string, dto: UpdateTransactionDTO): Promise<boolean> => {
      const result = TransactionRepository.update(id, dto);
      if (result.success) {
        setTransactions(TransactionRepository.getAll());
        addToast('แก้ไขข้อมูลรายการสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const transferBetweenBooks = useCallback(
    async (dto: BookTransferDTO): Promise<boolean> => {
      const fromBook = books.find((b) => b.id === dto.fromBookId);
      const toBook = books.find((b) => b.id === dto.toBookId);
      const fromLabel = fromBook?.name ?? 'สมุดต้นทาง';
      const toLabel = toBook?.name ?? 'สมุดปลายทาง';
      const noteSuffix = dto.description?.trim() ? ` (${dto.description.trim()})` : '';

      const result = TransactionRepository.createTransferPair({
        fromBookId: dto.fromBookId,
        toBookId: dto.toBookId,
        amount: dto.amount,
        date: dto.date,
        fromDescription: `โอนไป ${toLabel}${noteSuffix}`,
        toDescription: `รับโอนจาก ${fromLabel}${noteSuffix}`,
      });

      if (result.success) {
        setTransactions(TransactionRepository.getAll());
        addToast(
          `โอนเงิน ฿${round2(dto.amount).toLocaleString()} จาก "${fromLabel}" → "${toLabel}" สำเร็จ`,
          'success'
        );
        scheduleCloudPush();
        return true;
      }

      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [books, addToast, scheduleCloudPush]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<boolean> => {
      const existing = TransactionRepository.getById(id);
      const isTransferPair =
        existing?.transferKind === 'book_transfer' && Boolean(existing.transferGroupId);
      const result = TransactionRepository.delete(id);
      if (result.success) {
        setTransactions(TransactionRepository.getAll());
        addToast(
          isTransferPair
            ? 'ลบรายการโอนระหว่างสมุดครบทั้ง 2 ฝั่งเรียบร้อยแล้ว'
            : 'ลบรายการเรียบร้อยแล้ว',
          'info'
        );
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  // 9. Category Actions
  const addCategory = useCallback(
    async (dto: CreateCategoryDTO): Promise<boolean> => {
      const result = CategoryRepository.create(dto);
      if (result.success) {
        setCategories(CategoryRepository.getAll());
        addToast(`สร้างหมวดหมู่ "${result.data.name}" เรียบร้อยแล้ว`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateCategory = useCallback(
    async (id: string, dto: UpdateCategoryDTO): Promise<boolean> => {
      const result = CategoryRepository.update(id, dto);
      if (result.success) {
        setCategories(CategoryRepository.getAll());
        addToast('แก้ไขหมวดหมู่เรียบร้อยแล้ว', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteCategory = useCallback(
    async (id: string): Promise<{ success: boolean; linkedCount?: number }> => {
      const result = CategoryRepository.delete(id);
      if (result.success) {
        setCategories(CategoryRepository.getAll());
        addToast('ลบหมวดหมู่เรียบร้อยแล้ว', 'info');
        scheduleCloudPush();
        return { success: true };
      }

      if (result.error.code === 'CATEGORY_IN_USE') {
        const details = result.error.details as { linkedCount?: number } | undefined;
        return { success: false, linkedCount: details?.linkedCount || 1 };
      }
      addToast(result.error.message, 'error', 5000);
      return { success: false };
    },
    [addToast, scheduleCloudPush]
  );

  // 10. Budget Actions
  const setMonthlyBudget = useCallback(
    async (dto: SetMonthlyBudgetDTO): Promise<boolean> => {
      const result = BudgetRepository.setBudget(dto);
      if (result.success) {
        setBudgets(BudgetRepository.getAll());
        addToast(`บันทึกงบประมาณประจำเดือน ${dto.month} สำเร็จ`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteMonthlyBudget = useCallback(
    async (month: string): Promise<boolean> => {
      const result = BudgetRepository.delete(month);
      if (result.success) {
        setBudgets(BudgetRepository.getAll());
        addToast(`ลบงบประมาณเดือน ${month} เรียบร้อยแล้ว`, 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const copyBudgetFromPreviousMonth = useCallback(
    async (targetMonth: string): Promise<boolean> => {
      try {
        const prevMonth = stepMonth(targetMonth, -1);
        const result = BudgetRepository.copyFromMonth(prevMonth, targetMonth);
        if (result.success) {
          setBudgets(BudgetRepository.getAll());
          addToast(`คัดลอกงบประมาณจากเดือน ${prevMonth} มาใช้กับเดือน ${targetMonth} สำเร็จ`, 'success');
          scheduleCloudPush();
          return true;
        }
        addToast(result.error.message, 'warning', 4500);
        return false;
      } catch {
        addToast('รูปแบบเดือนไม่ถูกต้อง', 'error');
        return false;
      }
    },
    [addToast, scheduleCloudPush]
  );

  // 11. Savings Goal Actions
  const addSavingsGoal = useCallback(
    async (dto: CreateSavingsGoalDTO): Promise<boolean> => {
      const result = SavingsGoalRepository.create(dto);
      if (result.success) {
        setSavingsGoals(SavingsGoalRepository.getAll());
        addToast(`สร้างเป้าหมายการออม "${result.data.name}" สำเร็จ`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateSavingsGoal = useCallback(
    async (id: string, dto: UpdateSavingsGoalDTO): Promise<boolean> => {
      const result = SavingsGoalRepository.update(id, dto);
      if (result.success) {
        setSavingsGoals(SavingsGoalRepository.getAll());
        addToast('แก้ไขเป้าหมายการออมสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteSavingsGoal = useCallback(
    async (id: string): Promise<boolean> => {
      const result = SavingsGoalRepository.delete(id);
      if (result.success) {
        setSavingsGoals(SavingsGoalRepository.getAll());
        addToast('ลบเป้าหมายการออมเรียบร้อยแล้ว', 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const depositSavingsGoal = useCallback(
    async (
      id: string,
      amount: number,
      options?: SavingsDepositOptions
    ): Promise<boolean> => {
      const result = SavingsGoalRepository.deposit(id, amount);
      if (result.success) {
        setSavingsGoals(SavingsGoalRepository.getAll());

        let deductedBookLabel = '';
        if (options?.deductFromBook) {
          const targetBookId =
            options.bookId && books.some((b) => b.id === options.bookId)
              ? options.bookId
              : activeBookId !== 'all'
                ? activeBookId
                : DEFAULT_BOOK_ID;
          const targetBook = books.find((b) => b.id === targetBookId);
          const txRes = TransactionRepository.create({
            type: 'expense',
            amount: round2(amount),
            date: options.date || getTodayDateString(),
            categoryId: 'cat-exp-savings',
            description: `ฝากออม: ${result.data.name}`,
            bookId: targetBookId,
            transferKind: 'savings_deposit',
          });
          if (txRes.success) {
            setTransactions(TransactionRepository.getAll());
            deductedBookLabel = targetBook ? ` (หักจาก ${targetBook.name})` : '';
          }
        }

        addToast(
          `ฝากเงินเข้าเป้าหมายสำเร็จ +${round2(amount).toLocaleString()} ฿${deductedBookLabel}`,
          'success'
        );
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [activeBookId, books, addToast, scheduleCloudPush]
  );

  const withdrawSavingsGoal = useCallback(
    async (
      id: string,
      amount: number,
      options?: SavingsWithdrawOptions
    ): Promise<boolean> => {
      const result = SavingsGoalRepository.withdraw(id, amount);
      if (result.success) {
        setSavingsGoals(SavingsGoalRepository.getAll());

        let refundedBookLabel = '';
        if (options?.refundToBook) {
          const targetBookId =
            options.bookId && books.some((b) => b.id === options.bookId)
              ? options.bookId
              : activeBookId !== 'all'
                ? activeBookId
                : DEFAULT_BOOK_ID;
          const targetBook = books.find((b) => b.id === targetBookId);
          const txRes = TransactionRepository.create({
            type: 'income',
            amount: round2(amount),
            date: options.date || getTodayDateString(),
            categoryId: 'cat-inc-other',
            description: `ถอนออม: ${result.data.name}`,
            bookId: targetBookId,
            transferKind: 'savings_withdraw',
          });
          if (txRes.success) {
            setTransactions(TransactionRepository.getAll());
            refundedBookLabel = targetBook ? ` (คืนเข้า ${targetBook.name})` : '';
          }
        }

        addToast(
          `ถอนเงินจากเป้าหมายสำเร็จ -${round2(amount).toLocaleString()} ฿${refundedBookLabel}`,
          'info'
        );
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [activeBookId, books, addToast, scheduleCloudPush]
  );

  // 12. Debt Actions
  const addDebt = useCallback(
    async (dto: CreateDebtDTO): Promise<boolean> => {
      const result = DebtRepository.create(dto);
      if (result.success) {
        setDebts(DebtRepository.getAll());
        addToast(`เพิ่มรายการหนี้สิน "${result.data.name}" สำเร็จ`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateDebt = useCallback(
    async (id: string, dto: UpdateDebtDTO): Promise<boolean> => {
      const result = DebtRepository.update(id, dto);
      if (result.success) {
        setDebts(DebtRepository.getAll());
        addToast('แก้ไขข้อมูลหนี้สินสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteDebt = useCallback(
    async (id: string): Promise<boolean> => {
      const result = DebtRepository.delete(id);
      if (result.success) {
        setDebts(DebtRepository.getAll());
        addToast('ลบรายการหนี้สินเรียบร้อยแล้ว', 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const recordDebtPayment = useCallback(
    async (
      id: string,
      amount: number,
      alsoLogExpense = true,
      optionsOrTargetMonth?: string | RecordDebtPaymentOptions
    ): Promise<boolean> => {
      const existingDebt = DebtRepository.getById(id);
      const result = DebtRepository.recordPayment(id, amount, optionsOrTargetMonth);
      if (!result.success) {
        addToast(result.error.message, 'error', 5000);
        return false;
      }

      setDebts(DebtRepository.getAll());

      const opts =
        typeof optionsOrTargetMonth === 'string' ? undefined : optionsOrTargetMonth;
      const usedSplit =
        opts?.useInterestSplit === true ||
        opts?.interestPaid !== undefined ||
        opts?.feePaid !== undefined;
      const latestRecord =
        result.data.paymentHistory?.[result.data.paymentHistory.length - 1];

      if (alsoLogExpense) {
        const allCategories = CategoryRepository.getAll();
        const debtCategory =
          allCategories.find((c) => c.id === 'cat-exp-debt') ||
          allCategories.find((c) => c.type === 'expense' && c.bucket === 'debt') ||
          allCategories.find((c) => c.id === 'cat-exp-misc') ||
          allCategories.find((c) => c.type === 'expense');

        if (debtCategory) {
          const debtName = existingDebt?.name ?? result.data.name;
          const description =
            usedSplit && latestRecord
              ? `ชำระหนี้: ${debtName} (เงินต้น ฿${latestRecord.principalPaid.toLocaleString()} / ดอกเบี้ย ฿${latestRecord.interestPaid.toLocaleString()}${latestRecord.feePaid > 0 ? ` / ค่าธรรมเนียม ฿${latestRecord.feePaid.toLocaleString()}` : ''})`.slice(
                  0,
                  255
                )
              : `ชำระหนี้: ${debtName}`;
          const txRes = TransactionRepository.create({
            type: 'expense',
            amount: round2(amount),
            date: opts?.paymentDate ?? getTodayDateString(),
            categoryId: debtCategory.id,
            description,
          });
          if (txRes.success) {
            setTransactions(TransactionRepository.getAll());
          } else {
            addToast(
              `ตัดยอดหนี้แล้ว แต่บันทึกรายจ่ายไม่สำเร็จ: ${txRes.error.message}`,
              'warning',
              5000
            );
          }
        }
      }

      if (result.data.remainingBalance === 0) {
        SoundSynthesizer.playCelebrationSound();
        addToast(`ปิดยอดหนี้ "${result.data.name}" ครบสมบูรณ์แล้ว!`, 'success', 5000);
      } else if (usedSplit && latestRecord) {
        addToast(
          `ชำระหนี้ "${result.data.name}" ฿${amount.toLocaleString()} (ตัดต้น ฿${latestRecord.principalPaid.toLocaleString()} / ดอกเบี้ย ฿${latestRecord.interestPaid.toLocaleString()})`,
          'success',
          4500
        );
      } else {
        addToast(
          `ชำระหนี้ "${result.data.name}" จำนวน ฿${amount.toLocaleString()} สำเร็จ`,
          'success'
        );
      }

      scheduleCloudPush();
      return true;
    },
    [addToast, scheduleCloudPush]
  );

  const recordDebtDrawdown = useCallback(
    async (
      id: string,
      amount: number,
      options?: RecordDebtDrawdownOptions & { alsoLogIncome?: boolean }
    ): Promise<boolean> => {
      const result = DebtRepository.recordDrawdown(id, amount, {
        date: options?.date,
        note: options?.note,
      });
      if (!result.success) {
        addToast(result.error.message, 'error', 5000);
        return false;
      }

      setDebts(DebtRepository.getAll());

      if (options?.alsoLogIncome) {
        const allCategories = CategoryRepository.getAll();
        const incomeCategory =
          allCategories.find((c) => c.id === 'cat-inc-other') ||
          allCategories.find((c) => c.type === 'income');

        if (incomeCategory) {
          const txRes = TransactionRepository.create({
            type: 'income',
            amount: round2(amount),
            date: options.date ?? getTodayDateString(),
            categoryId: incomeCategory.id,
            description: `เบิกใช้วงเงิน: ${result.data.name}${options.note ? ` (${options.note})` : ''}`.slice(
              0,
              255
            ),
          });
          if (txRes.success) {
            setTransactions(TransactionRepository.getAll());
          } else {
            addToast(
              `บันทึกยอดใช้วงเงินแล้ว แต่บันทึกรายรับไม่สำเร็จ: ${txRes.error.message}`,
              'warning',
              5000
            );
          }
        }
      }

      addToast(
        `บันทึกการใช้วงเงิน "${result.data.name}" เพิ่ม ฿${amount.toLocaleString()} สำเร็จ`,
        'success'
      );
      scheduleCloudPush();
      return true;
    },
    [addToast, scheduleCloudPush]
  );

  // 13. Planner Task Actions
  const addPlannerTask = useCallback(
    async (dto: CreatePlannerTaskDTO): Promise<boolean> => {
      const result = PlannerTaskRepository.create(dto);
      if (result.success) {
        setPlannerTasks(PlannerTaskRepository.getAll());
        addToast(`เพิ่มแผนงาน "${result.data.title}" สำเร็จ`, 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updatePlannerTask = useCallback(
    async (id: string, dto: UpdatePlannerTaskDTO): Promise<boolean> => {
      const result = PlannerTaskRepository.update(id, dto);
      if (result.success) {
        setPlannerTasks(PlannerTaskRepository.getAll());
        addToast('แก้ไขแผนงานสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deletePlannerTask = useCallback(
    async (id: string): Promise<boolean> => {
      const result = PlannerTaskRepository.delete(id);
      if (result.success) {
        setPlannerTasks(PlannerTaskRepository.getAll());
        addToast('ลบแผนงานเรียบร้อยแล้ว', 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const togglePlannerTask = useCallback(
    async (id: string): Promise<boolean> => {
      const result = PlannerTaskRepository.toggleComplete(id);
      if (result.success) {
        setPlannerTasks(PlannerTaskRepository.getAll());
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const movePlannerTaskToTomorrow = useCallback(
    async (id: string): Promise<boolean> => {
      const task = PlannerTaskRepository.getById(id);
      if (!task) {
        addToast('ไม่พบแผนงานที่ต้องการเลื่อนวัน', 'error');
        return false;
      }

      const todayStr = getTodayDateString();
      const targetDate = task.date <= todayStr ? addDays(todayStr, 1) : addDays(task.date, 1);

      const result = PlannerTaskRepository.moveToDate(id, targetDate);
      if (result.success) {
        setPlannerTasks(PlannerTaskRepository.getAll());
        addToast(`เลื่อนแผนงาน "${task.title}" ไปยังวันที่ ${targetDate} แล้ว`, 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const logPlannerTaskExpense = useCallback(
    async (taskId: string, categoryId?: string): Promise<boolean> => {
      const task = PlannerTaskRepository.getById(taskId);
      if (!task) {
        addToast('ไม่พบแผนงานที่ต้องการบันทึกธุรกรรม', 'error');
        return false;
      }

      const isIncomeTask = task.flowType === 'income';
      const flowLabel = isIncomeTask ? 'รายรับ' : 'รายจ่าย';

      if (task.linkedTransactionId) {
        addToast(`แผนงานนี้บันทึก${flowLabel}เรียบร้อยแล้ว`, 'info');
        return false;
      }

      if (!task.estimatedCost || task.estimatedCost <= 0) {
        addToast(`กรุณาระบุจำนวนเงิน${flowLabel}มากกว่า 0 บาทก่อนบันทึก`, 'warning', 4500);
        return false;
      }

      const allCategories = CategoryRepository.getAll();
      const resolvedCategoryId = isIncomeTask
        ? categoryId ||
          task.linkedCategoryId ||
          allCategories.find((c) => c.id === 'cat-inc-other')?.id ||
          allCategories.find((c) => c.type === 'income')?.id
        : categoryId ||
          task.linkedCategoryId ||
          allCategories.find((c) => c.id === 'cat-exp-misc')?.id ||
          allCategories.find((c) => c.type === 'expense')?.id;

      if (!resolvedCategoryId) {
        addToast(`ไม่พบหมวดหมู่${flowLabel}สำหรับบันทึกธุรกรรม`, 'error');
        return false;
      }

      const txResult = TransactionRepository.create({
        type: isIncomeTask ? 'income' : 'expense',
        amount: round2(task.estimatedCost),
        date: task.date || getTodayDateString(),
        categoryId: resolvedCategoryId,
        description: task.title,
        bookId: activeBookId !== 'all' ? activeBookId : DEFAULT_BOOK_ID,
      });

      if (!txResult.success) {
        addToast(txResult.error.message, 'error', 5000);
        return false;
      }

      PlannerTaskRepository.linkTransaction(taskId, txResult.data.id, true);
      setTransactions(TransactionRepository.getAll());
      setPlannerTasks(PlannerTaskRepository.getAll());
      addToast(
        `บันทึก${flowLabel} "${task.title}" ${isIncomeTask ? '+' : '-'}฿${task.estimatedCost.toLocaleString()} และทำเครื่องหมายเสร็จแล้ว`,
        'success'
      );
      scheduleCloudPush();
      return true;
    },
    [activeBookId, addToast, scheduleCloudPush]
  );

  // 13b. Mochi Planner Journal & Sticker Actions
  const setWeekStartsOnMonday = useCallback(
    (value: boolean): boolean => {
      const result = PlannerJournalRepository.setWeekStartsOnMonday(value);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateMonthJournal = useCallback(
    (month: string, patch: { memo?: string; quote?: string }): boolean => {
      const result = PlannerJournalRepository.updateMonthNote(month, patch);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const addMonthPriority = useCallback(
    (month: string, text: string): boolean => {
      const result = PlannerJournalRepository.addMonthPriority(month, text);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const toggleMonthPriority = useCallback(
    (month: string, priorityId: string): boolean => {
      const result = PlannerJournalRepository.toggleMonthPriority(month, priorityId);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteMonthPriority = useCallback(
    (month: string, priorityId: string): boolean => {
      const result = PlannerJournalRepository.deleteMonthPriority(month, priorityId);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const toggleDaySticker = useCallback(
    (date: string, stickerId: MochiStickerId): boolean => {
      const result = PlannerJournalRepository.toggleDaySticker(date, stickerId);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'warning', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const clearDayStickers = useCallback(
    (date: string): boolean => {
      const result = PlannerJournalRepository.clearDayStickers(date);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const addPlacedSticker = useCallback(
    (
      date: string,
      stickerId: MochiStickerId,
      initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
    ): boolean => {
      const result = PlannerJournalRepository.addPlacedSticker(date, stickerId, initial);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'warning', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updatePlacedSticker = useCallback(
    (
      date: string,
      instanceId: string,
      patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
    ): boolean => {
      const result = PlannerJournalRepository.updatePlacedSticker(date, instanceId, patch);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const removePlacedSticker = useCallback(
    (date: string, instanceId: string): boolean => {
      const result = PlannerJournalRepository.removePlacedSticker(date, instanceId);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const movePlacedStickerToDate = useCallback(
    (
      fromDate: string,
      toDate: string,
      instanceId: string,
      nextPos?: { x: number; y: number }
    ): boolean => {
      const result = PlannerJournalRepository.movePlacedStickerToDate(
        fromDate,
        toDate,
        instanceId,
        nextPos
      );
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'warning', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const addMonthSticker = useCallback(
    (
      month: string,
      stickerId: MochiStickerId,
      initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
    ): boolean => {
      const result = PlannerJournalRepository.addMonthSticker(month, stickerId, initial);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'warning', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateMonthSticker = useCallback(
    (
      month: string,
      instanceId: string,
      patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
    ): boolean => {
      const result = PlannerJournalRepository.updateMonthSticker(month, instanceId, patch);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const removeMonthSticker = useCallback(
    (month: string, instanceId: string): boolean => {
      const result = PlannerJournalRepository.removeMonthSticker(month, instanceId);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const clearMonthStickers = useCallback(
    (month: string): boolean => {
      const result = PlannerJournalRepository.clearMonthStickers(month);
      if (result.success) {
        setPlannerJournal(result.data);
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 4000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  // 14. Salary Plan & Advice Actions
  const saveSalaryPlan = useCallback(
    async (settings: SalaryPlanSettingsInput): Promise<boolean> => {
      const result = SalaryPlanRepository.saveSettings(settings);
      if (result.success) {
        setSalaryPlan(result.data);
        addToast('บันทึกการตั้งค่าแผนเงินเดือนสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const applySalaryAdviceToBudget = useCallback(
    async (
      month: string,
      advice: SalaryAdviceResult,
      overrides?: { totalBudget?: number; categoryLimits?: CategoryBudgetLimit[] }
    ): Promise<boolean> => {
      // Collect category limits across all 4-bucket expense buckets (needs, debt, wants — excluding savings)
      let categoryLimits: CategoryBudgetLimit[];
      if (overrides?.categoryLimits) {
        categoryLimits = overrides.categoryLimits
          .filter((cl) => Number.isFinite(cl.limit) && cl.limit > 0)
          .map((cl) => ({ categoryId: cl.categoryId, limit: round2(cl.limit) }));
      } else {
        const limitMap = new Map<string, number>();
        for (const bucket of advice.buckets) {
          if (bucket.bucketKey === 'savings') continue;
          for (const suggestion of bucket.suggestedCategories) {
            if (suggestion.suggestedLimit > 0) {
              limitMap.set(
                suggestion.categoryId,
                round2((limitMap.get(suggestion.categoryId) || 0) + suggestion.suggestedLimit)
              );
            }
          }
        }
        categoryLimits = Array.from(limitMap.entries()).map(([categoryId, limit]) => ({
          categoryId,
          limit,
        }));
      }

      const expenseBucketSum = round2(
        advice.buckets
          .filter((b) => b.bucketKey !== 'savings')
          .reduce((sum, b) => sum + b.amount, 0)
      );

      const resolvedTotalBudget =
        overrides?.totalBudget !== undefined
          ? round2(Math.max(0, overrides.totalBudget))
          : advice.totalExpenseBudget > 0
            ? round2(advice.totalExpenseBudget)
            : expenseBucketSum;

      const result = BudgetRepository.setBudget({
        month,
        totalBudget: resolvedTotalBudget,
        categoryLimits,
      });

      if (result.success) {
        setBudgets(BudgetRepository.getAll());
        addToast(
          `ปรับใช้งบประมาณเดือน ${month} วงเงิน ฿${resolvedTotalBudget.toLocaleString()} (${advice.presetLabel}) สำเร็จแล้ว`,
          'success'
        );
        scheduleCloudPush();
        return true;
      }

      addToast(result.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const calculateAverageMonthlyIncome = useCallback((): number => {
    return SalaryAdvisorEngine.calculateAverageMonthlyIncome(transactions);
  }, [transactions]);

  // 15. Recurring Transaction Actions
  const addRecurringTransaction = useCallback(
    async (dto: CreateRecurringTransactionDTO): Promise<boolean> => {
      const res = RecurringRepository.create(dto);
      if (res.success) {
        setRecurringTransactions(RecurringRepository.getAll());
        addToast('เพิ่มรายการประจำสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(res.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const updateRecurringTransaction = useCallback(
    async (id: string, dto: UpdateRecurringTransactionDTO): Promise<boolean> => {
      const res = RecurringRepository.update(id, dto);
      if (res.success) {
        setRecurringTransactions(RecurringRepository.getAll());
        addToast('แก้ไขรายการประจำสำเร็จ', 'success');
        scheduleCloudPush();
        return true;
      }
      addToast(res.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const deleteRecurringTransaction = useCallback(
    async (id: string): Promise<boolean> => {
      const res = RecurringRepository.delete(id);
      if (res.success) {
        setRecurringTransactions(RecurringRepository.getAll());
        addToast('ลบรายการประจำเรียบร้อยแล้ว', 'info');
        scheduleCloudPush();
        return true;
      }
      addToast(res.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const toggleRecurringActive = useCallback(
    async (id: string): Promise<boolean> => {
      const res = RecurringRepository.toggleActive(id);
      if (res.success) {
        setRecurringTransactions(RecurringRepository.getAll());
        addToast(
          res.data.isActive ? 'เปิดใช้งานรายการประจำแล้ว' : 'พักการใช้งานรายการประจำแล้ว',
          'info'
        );
        scheduleCloudPush();
        return true;
      }
      addToast(res.error.message, 'error', 5000);
      return false;
    },
    [addToast, scheduleCloudPush]
  );

  const processRecurringTransactions = useCallback(async (): Promise<number> => {
    const res = runSafeRecurringProcessing();
    if (res.createdCount > 0) {
      setTransactions(TransactionRepository.getAll());
      setRecurringTransactions(RecurringRepository.getAll());
      addToast(`สร้างรายการประจำ ${res.createdCount} รายการให้อัตโนมัติแล้ว`, 'success', 5000);
      scheduleCloudPush();
    } else if (!res.errorMessage) {
      addToast('ไม่มีรายการประจำที่ถึงกำหนดในวันนี้', 'info');
    }

    if (res.errorMessage) {
      addToast(res.errorMessage, 'error', 5000);
    }

    return res.createdCount;
  }, [addToast, scheduleCloudPush]);

  // 16. Sensory Settings Actions
  const updateSensorySettings = useCallback(
    (newSettings: Partial<SensorySettings>) => {
      const updated = SoundSynthesizer.updateSettings(newSettings);
      setSensorySettings(updated);
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  // 16b. Notification Settings & Read-State Actions
  const updateNotificationSettings = useCallback(
    (patch: UpdateNotificationSettingsDTO) => {
      const updated = NotificationSettingsRepository.updateSettings(patch);
      setNotificationSettings(updated);
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  const markNotificationRead = useCallback((id: string) => {
    setReadNotificationIds((prev) => {
      if (prev.includes(id)) return prev;
      return NotificationSettingsRepository.saveReadIds([...prev, id]);
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length === 0) return;
    setReadNotificationIds((prev) => NotificationSettingsRepository.saveReadIds([...prev, ...allIds]));
  }, [notifications]);

  // 17. Excel Export, Backup v2 & Reset Actions
  const exportExcel = useCallback(async () => {
    try {
      setIsExporting(true);

      const catMap = new Map<string, string>();
      categories.forEach((c) => catMap.set(c.id, c.name));

      const incomeList: ExcelExportItem[] = [];
      const expenseList: ExcelExportItem[] = [];

      filteredTransactions.forEach((t) => {
        const item: ExcelExportItem = {
          ...t,
          categoryName: catMap.get(t.categoryId) || 'ไม่ระบุหมวดหมู่',
        };
        if (t.type === 'income') {
          incomeList.push(item);
        } else {
          expenseList.push(item);
        }
      });

      const { start, end } = AnalyticsEngine.getDateRangeForPeriod(
        filter.period,
        filter.startDate,
        filter.endDate
      );
      const periodLabelMap: Record<string, string> = {
        all: 'ทั้งหมด',
        today: 'วันนี้',
        this_week: 'สัปดาห์นี้',
        this_month: 'เดือนนี้',
        this_year: 'ปีนี้',
        custom: 'กำหนดเอง',
      };

      const payload: ExcelExportPayload = {
        summary,
        incomeTransactions: incomeList,
        expenseTransactions: expenseList,
        categoryBreakdown: expenseBreakdown,
        filterInfo: {
          periodLabel: periodLabelMap[filter.period] || filter.period,
          dateRangeLabel: start && end ? `${start} ถึง ${end}` : 'ข้อมูลทั้งหมด',
          generatedAt: new Date().toLocaleString('th-TH'),
        },
      };

      const blob = await ExcelExportService.generateExcelBlob({ ...payload, books });
      const dateStr = getTodayDateString();
      ExcelExportService.downloadExcelBlob(blob, `รายงานรายรับรายจ่าย_TT_${dateStr}.xlsx`);
      addToast('ส่งออกไฟล์ Excel เรียบร้อยแล้ว', 'success');
    } catch (error) {
      console.error('[FinanceContext] Excel export failed:', error);
      addToast('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [filteredTransactions, categories, books, filter, summary, expenseBreakdown, addToast]);

  const exportBackupJson = useCallback(() => {
    const backup = BackupRestoreService.exportBackup(
      transactions,
      categories,
      budgets,
      savingsGoals,
      {
        books,
        debts,
        plannerTasks,
        plannerJournal,
        recurringTransactions,
        salaryPlan,
        sensorySettings,
        theme,
        colorTheme,
        locale,
      }
    );
    BackupRestoreService.downloadBackupJson(backup);
    addToast('ดาวน์โหลดไฟล์สำรองข้อมูล (JSON v2) สำเร็จ', 'success');
  }, [
    transactions,
    categories,
    books,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    plannerJournal,
    recurringTransactions,
    salaryPlan,
    sensorySettings,
    theme,
    colorTheme,
    locale,
    addToast,
  ]);

  const importBackupJson = useCallback(
    async (jsonString: string): Promise<boolean> => {
      const parseResult = BackupRestoreService.validateAndParseBackup(jsonString);
      if (!parseResult.success) {
        addToast(parseResult.error, 'error', 6000);
        return false;
      }

      const restoreResult = BackupRestoreService.restoreBackup(parseResult.data);
      if (!restoreResult.success) {
        addToast(restoreResult.error.message, 'error', 6000);
        return false;
      }

      reloadAllFromLocal(restoreResult.data.hasTheme);
      if (restoreResult.data.hasColorTheme) {
        const nextColorTheme = getColorThemeSnapshot();
        applyDocumentColorTheme(nextColorTheme);
        emitColorThemeChange();
      }
      if (restoreResult.data.hasLocale) {
        const nextLocale = getLocaleSnapshot();
        applyDocumentLocale(nextLocale);
        emitLocaleChange();
      }
      addToast('กู้คืนข้อมูลครบทุกส่วนสำเร็จเรียบร้อยแล้ว', 'success');
      scheduleCloudPush();
      return true;
    },
    [addToast, reloadAllFromLocal, scheduleCloudPush]
  );

  const resetToDefaults = useCallback(() => {
    CategoryRepository.resetToDefaults();
    BookRepository.resetToDefaults();
    setActiveBookId(DEFAULT_BOOK_ID);
    TransactionRepository.bulkSet([]);
    BudgetRepository.saveAll([]);
    SavingsGoalRepository.saveAll([]);
    DebtRepository.bulkSet([]);
    PlannerTaskRepository.bulkSet([]);
    PlannerJournalRepository.reset();
    RecurringRepository.bulkSet([]);
    SalaryPlanRepository.resetToDefault();
    SoundSynthesizer.resetSettings();

    reloadAllFromLocal(false);
    addToast('รีเซ็ตข้อมูลทั้งหมดและหมวดหมู่กลับสู่ค่าเริ่มต้นแล้ว', 'info');
    scheduleCloudPush();
  }, [addToast, reloadAllFromLocal, scheduleCloudPush]);

  // 18. Cloud Sync & Passcode Auth Actions
  const unlockWithPasscode = useCallback(
    async (passcode: string): Promise<LoginResult> => {
      const res = await CloudSyncService.loginWithPasscode(passcode);
      if (res.ok) {
        const nextAuth: AuthStatus = {
          ...authStatusRef.current,
          authRequired: true,
          authenticated: true,
          loading: false,
        };
        authStatusRef.current = nextAuth;
        setAuthStatus(nextAuth);
        addToast('ปลดล็อกเข้าสู่ระบบเรียบร้อยแล้ว', 'success');

        if (nextAuth.cloudEnabled) {
          await pullAndReconcileCloudWorkspace(false);
        }
      }
      return res;
    },
    [addToast, pullAndReconcileCloudWorkspace]
  );

  const lockApp = useCallback(async (): Promise<void> => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    // Flush pending edits to cloud before logging out
    if (hasPendingPushRef.current && authStatusRef.current.cloudEnabled) {
      await pushLocalSnapshotToCloud();
    }

    await CloudSyncService.logout();
    const nextAuth: AuthStatus = {
      ...authStatusRef.current,
      authenticated: false,
      loading: false,
    };
    authStatusRef.current = nextAuth;
    setAuthStatus(nextAuth);
    setSyncStatus('idle');
    setIsQuickAddOpen(false);
    addToast('ล็อกแอปพลิเคชันเรียบร้อยแล้ว', 'info');
  }, [addToast, pushLocalSnapshotToCloud]);

  const syncNow = useCallback(async (): Promise<boolean> => {
    const currentAuth = authStatusRef.current;
    if (!currentAuth.cloudEnabled) {
      addToast('กำลังใช้งานในโหมดจัดเก็บในเครื่อง (ไม่ได้เชื่อมต่อ Cloud)', 'info');
      return false;
    }
    if (currentAuth.authRequired && !currentAuth.authenticated) {
      return false;
    }

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    if (hasPendingPushRef.current) {
      const pushed = await pushLocalSnapshotToCloud();
      if (pushed) {
        addToast('ซิงก์ข้อมูลขึ้น Cloud สำเร็จแล้ว', 'success');
      } else {
        addToast('ไม่สามารถซิงก์ข้อมูลขึ้น Cloud ได้', 'error', 5000);
      }
      return pushed;
    }

    return pullAndReconcileCloudWorkspace(true);
  }, [addToast, pushLocalSnapshotToCloud, pullAndReconcileCloudWorkspace]);

  const uploadLocalToCloud = useCallback(async (): Promise<boolean> => {
    const pushed = await pushLocalSnapshotToCloud();
    if (pushed) {
      addToast('อัปโหลดข้อมูลจากเครื่องขึ้น Cloud เรียบร้อยแล้ว', 'success');
    } else {
      addToast('ไม่สามารถอัปโหลดข้อมูลขึ้น Cloud ได้ กรุณาลองใหม่', 'error', 5000);
    }
    return pushed;
  }, [addToast, pushLocalSnapshotToCloud]);

  const dismissLocalUploadPrompt = useCallback(() => {
    setShowLocalUploadPrompt(false);
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        categories,
        books,
        activeBookId,
        budgets,
        savingsGoals,
        debts,
        plannerTasks,
        plannerJournal,
        salaryPlan,
        recurringTransactions,
        sensorySettings,
        notificationSettings,
        notifications,
        readNotificationIds,
        unreadNotificationCount,
        selectedBudgetMonth,
        filter,
        activeTab,
        theme,
        colorTheme,
        locale,
        isPrivacyMode,
        toasts,
        isExporting,
        isMounted,
        isQuickAddOpen,
        quickAddPreset,
        openQuickAdd,
        closeQuickAdd,
        authStatus,
        syncStatus,
        lastSyncedAt,
        showLocalUploadPrompt,
        bookScopedTransactions,
        filteredTransactions,
        summary,
        expenseBreakdown,
        incomeBreakdown,
        categoryBreakdown: expenseBreakdown,
        budgetSummary,
        currentMonthBudgetSummary,
        setActiveTab,
        setFilter,
        setSelectedBudgetMonth,
        toggleTheme,
        setColorTheme,
        setLocale,
        toggleLocale,
        togglePrivacyMode,
        addToast,
        removeToast,
        setActiveBookId,
        addBook,
        updateBook,
        deleteBook,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        transferBetweenBooks,
        addCategory,
        updateCategory,
        deleteCategory,
        setMonthlyBudget,
        deleteMonthlyBudget,
        copyBudgetFromPreviousMonth,
        addSavingsGoal,
        updateSavingsGoal,
        deleteSavingsGoal,
        depositSavingsGoal,
        withdrawSavingsGoal,
        addDebt,
        updateDebt,
        deleteDebt,
        recordDebtPayment,
        recordDebtDrawdown,
        addPlannerTask,
        updatePlannerTask,
        deletePlannerTask,
        togglePlannerTask,
        movePlannerTaskToTomorrow,
        logPlannerTaskExpense,
        setWeekStartsOnMonday,
        updateMonthJournal,
        addMonthPriority,
        toggleMonthPriority,
        deleteMonthPriority,
        toggleDaySticker,
        clearDayStickers,
        addPlacedSticker,
        updatePlacedSticker,
        removePlacedSticker,
        movePlacedStickerToDate,
        addMonthSticker,
        updateMonthSticker,
        removeMonthSticker,
        clearMonthStickers,
        saveSalaryPlan,
        applySalaryAdviceToBudget,
        calculateAverageMonthlyIncome,
        addRecurringTransaction,
        updateRecurringTransaction,
        deleteRecurringTransaction,
        toggleRecurringActive,
        processRecurringTransactions,
        updateSensorySettings,
        updateNotificationSettings,
        markNotificationRead,
        markAllNotificationsRead,
        exportExcel,
        exportBackupJson,
        importBackupJson,
        restoreBackupJson: importBackupJson,
        resetToDefaults,
        unlockWithPasscode,
        lockApp,
        syncNow,
        uploadLocalToCloud,
        dismissLocalUploadPrompt,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}
