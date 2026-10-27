'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { Transaction, CreateTransactionDTO, UpdateTransactionDTO } from '../types/transaction';
import { Category, CreateCategoryDTO, UpdateCategoryDTO } from '../types/category';
import { FinancialSummary, CategoryBreakdownItem, TransactionFilter } from '../types/analytics';
import { MonthlyBudget, SetMonthlyBudgetDTO, MonthlyBudgetSummary } from '../types/budget';
import { SavingsGoal, CreateSavingsGoalDTO, UpdateSavingsGoalDTO } from '../types/savingsGoal';
import { SalaryPlanSettings, SalaryAdviceSummary } from '../types/salaryPlan';
import { TabType, ThemeMode, ToastMessage, ToastType } from '../types/storage';
import { TransactionRepository } from '../services/storage/TransactionRepository';
import { CategoryRepository } from '../services/storage/CategoryRepository';
import { BudgetRepository } from '../services/storage/BudgetRepository';
import { SavingsGoalRepository } from '../services/storage/SavingsGoalRepository';
import { SalaryPlanRepository } from '../services/storage/SalaryPlanRepository';
import { SalaryAdvisorEngine } from '../services/analytics/SalaryAdvisorEngine';
import { AnalyticsEngine } from '../services/analytics/AnalyticsEngine';
import { ExcelExportService } from '../services/excel/ExcelExportService';
import { BackupRestoreService } from '../services/backup/BackupRestoreService';
import { ExcelExportPayload, ExcelExportItem } from '../types/excel';
import { RecurringTransaction, CreateRecurringTransactionDTO, UpdateRecurringTransactionDTO } from '../types/recurringTransaction';
import { RecurringRepository } from '../services/storage/RecurringRepository';
import { RecurringProcessor } from '../services/recurring/RecurringProcessor';
import { SensorySettings } from '../types/sensory';
import { SoundSynthesizer } from '../services/sound/SoundSynthesizer';

export interface FinanceContextType {
  // State
  transactions: Transaction[];
  categories: Category[];
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  salaryPlan: SalaryPlanSettings;
  recurringTransactions: RecurringTransaction[];
  sensorySettings: SensorySettings;
  selectedBudgetMonth: string;
  filter: TransactionFilter;
  activeTab: TabType;
  theme: ThemeMode;
  toasts: ToastMessage[];
  isExporting: boolean;
  isMounted: boolean;

  // Computed values
  filteredTransactions: Transaction[];
  summary: FinancialSummary;
  categoryBreakdown: CategoryBreakdownItem[];
  budgetSummary: MonthlyBudgetSummary;

  // Navigation & Theming
  setActiveTab: (tab: TabType) => void;
  setFilter: React.Dispatch<React.SetStateAction<TransactionFilter>>;
  setSelectedBudgetMonth: (month: string) => void;
  toggleTheme: () => void;
  addToast: (message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;

  // Transaction Actions
  addTransaction: (dto: CreateTransactionDTO) => Promise<boolean>;
  updateTransaction: (id: string, dto: UpdateTransactionDTO) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<boolean>;

  // Category Actions
  addCategory: (dto: CreateCategoryDTO) => Promise<boolean>;
  updateCategory: (id: string, dto: UpdateCategoryDTO) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<{ success: boolean; linkedCount?: number }>;

  // Budget Actions
  setMonthlyBudget: (dto: SetMonthlyBudgetDTO) => Promise<boolean>;
  deleteMonthlyBudget: (month: string) => Promise<boolean>;

  // Savings Goal Actions
  addSavingsGoal: (dto: CreateSavingsGoalDTO) => Promise<boolean>;
  updateSavingsGoal: (id: string, dto: UpdateSavingsGoalDTO) => Promise<boolean>;
  deleteSavingsGoal: (id: string) => Promise<boolean>;
  depositSavingsGoal: (id: string, amount: number) => Promise<boolean>;
  withdrawSavingsGoal: (id: string, amount: number) => Promise<boolean>;

  // Salary Plan Actions
  saveSalaryPlan: (settings: SalaryPlanSettings) => Promise<boolean>;
  applySalaryAdviceToBudget: (month: string, advice: SalaryAdviceSummary) => Promise<boolean>;
  calculateAverageMonthlyIncome: () => number;

  // Recurring Transaction Actions
  addRecurringTransaction: (dto: CreateRecurringTransactionDTO) => Promise<boolean>;
  updateRecurringTransaction: (id: string, dto: UpdateRecurringTransactionDTO) => Promise<boolean>;
  deleteRecurringTransaction: (id: string) => Promise<boolean>;
  toggleRecurringActive: (id: string) => Promise<boolean>;
  processRecurringTransactions: () => Promise<number>;

  // Sensory Settings Actions
  updateSensorySettings: (settings: Partial<SensorySettings>) => void;

  // Excel & Backup Actions
  exportExcel: () => Promise<void>;
  exportBackupJson: () => void;
  restoreBackupJson: (jsonString: string) => Promise<boolean>;
  resetToDefaults: () => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [isMounted, setIsMounted] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [salaryPlan, setSalaryPlan] = useState<SalaryPlanSettings>(SalaryPlanRepository.DEFAULT_SETTINGS);
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([]);
  const [sensorySettings, setSensorySettings] = useState<SensorySettings>(SoundSynthesizer.getSettings());
  const [selectedBudgetMonth, setSelectedBudgetMonth] = useState<string>('');
  const [filter, setFilter] = useState<TransactionFilter>({ period: 'this_month' });
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  // 1. Toast Notification Dispatcher
  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message: string, type: ToastType = 'info', duration = 3500) => {
    const id = 'toast-' + Math.random().toString(36).substring(2, 9);
    const newToast: ToastMessage = { id, message, type, createdAt: Date.now(), duration };
    setToasts((prev) => [...prev.slice(-3), newToast]); // เก็บมากสุด 4 ข้อความพร้อมกัน

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  // 2. Client Hydration & Storage Initialization
  useEffect(() => {
    setIsMounted(true);

    // Default current month for budget (client-side only to prevent SSR mismatch)
    const currentMonthStr = new Date().toISOString().slice(0, 7);
    setSelectedBudgetMonth(currentMonthStr);

    // โหลดธีมที่บันทึกไว้
    const savedTheme = (localStorage.getItem('cpk_theme') as ThemeMode) || 'light';
    setTheme(savedTheme);
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }

    // เริ่มต้นหมวดหมู่และโหลดข้อมูลรายการ, งบประมาณ, เป้าหมายการออม, แผนเงินเดือน, รายการประจำ
    CategoryRepository.initializeDefaults();
    setCategories(CategoryRepository.getAll());
    setTransactions(TransactionRepository.getAll());
    setBudgets(BudgetRepository.getAll());
    setSavingsGoals(SavingsGoalRepository.getAll());
    setSalaryPlan(SalaryPlanRepository.getSettings());

    const initialRecurring = RecurringRepository.getAll();
    setRecurringTransactions(initialRecurring);

    // ประมวลผลรายการประจำอัตโนมัติเมื่อเปิดแอป (Idempotent)
    const currentDayStr = new Date().toISOString().slice(0, 10);
    const processResult = RecurringProcessor.processDueRecurring(initialRecurring, currentDayStr);
    if (processResult.generatedTransactions.length > 0) {
      for (const genTx of processResult.generatedTransactions) {
        TransactionRepository.create(genTx);
      }
      for (const updatedRec of processResult.updatedRecurringList) {
        RecurringRepository.update(updatedRec.id, updatedRec);
      }
      setTransactions(TransactionRepository.getAll());
      setRecurringTransactions(RecurringRepository.getAll());
      addToast(`สร้างรายการประจำ ${processResult.generatedTransactions.length} รายการให้อัตโนมัติแล้ว`, 'success', 5000);
    }
  }, [addToast]);

  // 3. Theme Toggle Action
  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('cpk_theme', nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [theme]);

  // 4. Computed State (Pure & Memoized, deferred until client hydration)
  const filteredTransactions = useMemo(() => {
    if (!isMounted) return [];
    return AnalyticsEngine.filterTransactions(transactions, filter, categories);
  }, [transactions, filter, categories, isMounted]);

  const summary = useMemo(() => {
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

  const categoryBreakdown = useMemo(() => {
    if (!isMounted) return [];
    return AnalyticsEngine.calculateCategoryBreakdown(filteredTransactions, categories, 'expense');
  }, [filteredTransactions, categories, isMounted]);

  const budgetSummary = useMemo<MonthlyBudgetSummary>(() => {
    if (!isMounted || !selectedBudgetMonth) {
      return {
        month: selectedBudgetMonth || '',
        totalBudget: 0,
        totalSpent: 0,
        totalRemaining: 0,
        overallPercentage: 0,
        overallStatus: 'safe',
        categories: [],
      };
    }
    const currentBudget = budgets.find((b) => b.month === selectedBudgetMonth);
    return BudgetRepository.calculateSummary(currentBudget, transactions, categories, selectedBudgetMonth);
  }, [budgets, transactions, categories, selectedBudgetMonth, isMounted]);


  // 5. Transaction Actions
  const addTransaction = useCallback(async (dto: CreateTransactionDTO): Promise<boolean> => {
    const result = TransactionRepository.create(dto);
    if (result.success) {
      setTransactions(TransactionRepository.getAll());
      addToast('บันทึกรายการสำเร็จแล้ว', 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const updateTransaction = useCallback(async (id: string, dto: UpdateTransactionDTO): Promise<boolean> => {
    const result = TransactionRepository.update(id, dto);
    if (result.success) {
      setTransactions(TransactionRepository.getAll());
      addToast('แก้ไขข้อมูลรายการสำเร็จ', 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const deleteTransaction = useCallback(async (id: string): Promise<boolean> => {
    const result = TransactionRepository.delete(id);
    if (result.success) {
      setTransactions(TransactionRepository.getAll());
      addToast('ลบรายการเรียบร้อยแล้ว', 'info');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  // 6. Category Actions with Guard (US-09)
  const addCategory = useCallback(async (dto: CreateCategoryDTO): Promise<boolean> => {
    const result = CategoryRepository.create(dto);
    if (result.success) {
      setCategories(CategoryRepository.getAll());
      addToast(`สร้างหมวดหมู่ "${result.data.name}" เรียบร้อยแล้ว`, 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const updateCategory = useCallback(async (id: string, dto: UpdateCategoryDTO): Promise<boolean> => {
    const result = CategoryRepository.update(id, dto);
    if (result.success) {
      setCategories(CategoryRepository.getAll());
      addToast('แก้ไขหมวดหมู่เรียบร้อยแล้ว', 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const deleteCategory = useCallback(async (id: string): Promise<{ success: boolean; linkedCount?: number }> => {
    const result = CategoryRepository.delete(id);
    if (result.success) {
      setCategories(CategoryRepository.getAll());
      addToast('ลบหมวดหมู่เรียบร้อยแล้ว', 'info');
      return { success: true };
    } else {
      if (result.error.code === 'CATEGORY_IN_USE') {
        const details = result.error.details as { linkedCount?: number } | undefined;
        return { success: false, linkedCount: details?.linkedCount || 1 };
      }
      addToast(result.error.message, 'error', 5000);
      return { success: false };
    }
  }, [addToast]);

  // 7. Budget Actions
  const setMonthlyBudget = useCallback(async (dto: SetMonthlyBudgetDTO): Promise<boolean> => {
    const result = BudgetRepository.setBudget(dto);
    if (result.success) {
      setBudgets(BudgetRepository.getAll());
      addToast(`บันทึกงบประมาณประจำเดือน ${dto.month} สำเร็จ`, 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const deleteMonthlyBudget = useCallback(async (month: string): Promise<boolean> => {
    const result = BudgetRepository.delete(month);
    if (result.success) {
      setBudgets(BudgetRepository.getAll());
      addToast(`ลบงบประมาณเดือน ${month} เรียบร้อยแล้ว`, 'info');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  // 8. Savings Goals Actions
  const addSavingsGoal = useCallback(async (dto: CreateSavingsGoalDTO): Promise<boolean> => {
    const result = SavingsGoalRepository.create(dto);
    if (result.success) {
      setSavingsGoals(SavingsGoalRepository.getAll());
      addToast(`สร้างเป้าหมายการออม "${result.data.name}" สำเร็จ`, 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const updateSavingsGoal = useCallback(async (id: string, dto: UpdateSavingsGoalDTO): Promise<boolean> => {
    const result = SavingsGoalRepository.update(id, dto);
    if (result.success) {
      setSavingsGoals(SavingsGoalRepository.getAll());
      addToast('แก้ไขเป้าหมายการออมสำเร็จ', 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const deleteSavingsGoal = useCallback(async (id: string): Promise<boolean> => {
    const result = SavingsGoalRepository.delete(id);
    if (result.success) {
      setSavingsGoals(SavingsGoalRepository.getAll());
      addToast('ลบเป้าหมายการออมเรียบร้อยแล้ว', 'info');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const depositSavingsGoal = useCallback(async (id: string, amount: number): Promise<boolean> => {
    const result = SavingsGoalRepository.deposit(id, amount);
    if (result.success) {
      setSavingsGoals(SavingsGoalRepository.getAll());
      addToast(`ฝากเงินเข้าเป้าหมายสำเร็จ +${amount.toLocaleString()} ฿`, 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const withdrawSavingsGoal = useCallback(async (id: string, amount: number): Promise<boolean> => {
    const result = SavingsGoalRepository.withdraw(id, amount);
    if (result.success) {
      setSavingsGoals(SavingsGoalRepository.getAll());
      addToast(`ถอนเงินจากเป้าหมายสำเร็จ -${amount.toLocaleString()} ฿`, 'info');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  // 9. Salary Planning & Advice Actions
  const saveSalaryPlan = useCallback(async (settings: SalaryPlanSettings): Promise<boolean> => {
    const result = SalaryPlanRepository.saveSettings(settings);
    if (result.success) {
      setSalaryPlan(result.data);
      addToast('บันทึกการตั้งค่าแผนเงินเดือนสำเร็จ', 'success');
      return true;
    } else {
      addToast(result.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const applySalaryAdviceToBudget = useCallback(
    async (month: string, advice: SalaryAdviceSummary): Promise<boolean> => {
      const categoryLimits: { categoryId: string; limit: number }[] = [];
      advice.buckets.forEach((b) => {
        b.suggestedCategories.forEach((sc) => {
          if (sc.suggestedLimit > 0) {
            categoryLimits.push({
              categoryId: sc.categoryId,
              limit: sc.suggestedLimit,
            });
          }
        });
      });

      const result = BudgetRepository.setBudget({
        month,
        totalBudget: advice.totalExpenseBudget,
        categoryLimits,
      });

      if (result.success) {
        setBudgets(BudgetRepository.getAll());
        addToast(
          `ปรับใช้งบประมาณเดือน ${month} ตามเงินเดือน ฿${advice.baseSalary.toLocaleString()} (${advice.presetLabel}) สำเร็จแล้ว!`,
          'success'
        );
        return true;
      } else {
        addToast(result.error.message, 'error', 5000);
        return false;
      }
    },
    [addToast]
  );

  const calculateAverageMonthlyIncome = useCallback((): number => {
    return SalaryAdvisorEngine.calculateAverageMonthlyIncome(transactions);
  }, [transactions]);

  // 10. Recurring Transactions Actions
  const addRecurringTransaction = useCallback(async (dto: CreateRecurringTransactionDTO): Promise<boolean> => {
    const res = RecurringRepository.create(dto);
    if (res.success) {
      setRecurringTransactions(RecurringRepository.getAll());
      addToast('เพิ่มรายการประจำสำเร็จ', 'success');
      return true;
    } else {
      addToast(res.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const updateRecurringTransaction = useCallback(async (id: string, dto: UpdateRecurringTransactionDTO): Promise<boolean> => {
    const res = RecurringRepository.update(id, dto);
    if (res.success) {
      setRecurringTransactions(RecurringRepository.getAll());
      addToast('แก้ไขรายการประจำสำเร็จ', 'success');
      return true;
    } else {
      addToast(res.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const deleteRecurringTransaction = useCallback(async (id: string): Promise<boolean> => {
    const res = RecurringRepository.delete(id);
    if (res.success) {
      setRecurringTransactions(RecurringRepository.getAll());
      addToast('ลบรายการประจำเรียบร้อยแล้ว', 'info');
      return true;
    } else {
      addToast(res.error.message, 'error', 5000);
      return false;
    }
  }, [addToast]);

  const toggleRecurringActive = useCallback(async (id: string): Promise<boolean> => {
    const res = RecurringRepository.toggleActive(id);
    if (res.success) {
      setRecurringTransactions(RecurringRepository.getAll());
      addToast(res.data.isActive ? 'เปิดใช้งานรายการประจำแล้ว' : 'พักการใช้งานรายการประจำแล้ว', 'info');
      return true;
    }
    return false;
  }, [addToast]);

  const processRecurringTransactions = useCallback(async (): Promise<number> => {
    const currentList = RecurringRepository.getAll();
    const currentDayStr = new Date().toISOString().slice(0, 10);
    const result = RecurringProcessor.processDueRecurring(currentList, currentDayStr);

    if (result.generatedTransactions.length > 0) {
      for (const genTx of result.generatedTransactions) {
        TransactionRepository.create(genTx);
      }
      for (const updatedRec of result.updatedRecurringList) {
        RecurringRepository.update(updatedRec.id, updatedRec);
      }
      setTransactions(TransactionRepository.getAll());
      setRecurringTransactions(RecurringRepository.getAll());
      addToast(`สร้างรายการประจำ ${result.generatedTransactions.length} รายการให้อัตโนมัติแล้ว`, 'success', 5000);
      return result.generatedTransactions.length;
    } else {
      addToast('ไม่มีรายการประจำที่ถึงกำหนดในวันนี้', 'info');
      return 0;
    }
  }, [addToast]);

  // 11. Sensory Settings Actions
  const updateSensorySettings = useCallback((newSettings: Partial<SensorySettings>) => {
    const updated = SoundSynthesizer.updateSettings(newSettings);
    setSensorySettings(updated);
  }, []);

  // 12. Excel & Backup Actions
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

      const { start, end } = AnalyticsEngine.getDateRangeForPeriod(filter.period, filter.startDate, filter.endDate);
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
        categoryBreakdown,
        filterInfo: {
          periodLabel: periodLabelMap[filter.period] || filter.period,
          dateRangeLabel: start && end ? `${start} ถึง ${end}` : 'ข้อมูลทั้งหมด',
          generatedAt: new Date().toLocaleString('th-TH'),
        },
      };

      const blob = await ExcelExportService.generateExcelBlob(payload);
      const dateStr = new Date().toISOString().split('T')[0];
      ExcelExportService.downloadExcelBlob(blob, `รายงานรายรับรายจ่าย_CPK_${dateStr}.xlsx`);
      addToast('ส่งออกไฟล์ Excel 2 ชีทเรียบร้อยแล้ว', 'success');
    } catch (error) {
      console.error('[FinanceContext] Excel export failed:', error);
      addToast('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [filteredTransactions, categories, filter, summary, categoryBreakdown, addToast]);

  const exportBackupJson = useCallback(() => {
    const backup = BackupRestoreService.exportBackup(transactions, categories, budgets, savingsGoals);
    BackupRestoreService.downloadBackupJson(backup);
    addToast('ดาวน์โหลดไฟล์สำรองข้อมูล (JSON) สำเร็จ', 'success');
  }, [transactions, categories, budgets, savingsGoals, addToast]);

  const restoreBackupJson = useCallback(async (jsonString: string): Promise<boolean> => {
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

    setTransactions(TransactionRepository.getAll());
    setCategories(CategoryRepository.getAll());
    setBudgets(BudgetRepository.getAll());
    setSavingsGoals(SavingsGoalRepository.getAll());
    setSalaryPlan(SalaryPlanRepository.getSettings());
    addToast('กู้คืนข้อมูลสำเร็จเรียบร้อยแล้ว', 'success');
    return true;
  }, [addToast]);

  const resetToDefaults = useCallback(() => {
    CategoryRepository.initializeDefaults();
    setCategories(CategoryRepository.getAll());
    setTransactions([]);
    TransactionRepository.bulkSet([]);
    setBudgets([]);
    BudgetRepository.saveAll([]);
    setSavingsGoals([]);
    SavingsGoalRepository.saveAll([]);
    setSalaryPlan(SalaryPlanRepository.DEFAULT_SETTINGS);
    SalaryPlanRepository.saveSettings(SalaryPlanRepository.DEFAULT_SETTINGS);
    addToast('รีเซ็ตข้อมูลและหมวดหมู่กลับสู่ค่าเริ่มต้นแล้ว', 'info');
  }, [addToast]);

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        categories,
        budgets,
        savingsGoals,
        salaryPlan,
        recurringTransactions,
        sensorySettings,
        selectedBudgetMonth,
        filter,
        activeTab,
        theme,
        toasts,
        isExporting,
        isMounted,
        filteredTransactions,
        summary,
        categoryBreakdown,
        budgetSummary,
        setActiveTab,
        setFilter,
        setSelectedBudgetMonth,
        toggleTheme,
        addToast,
        removeToast,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addCategory,
        updateCategory,
        deleteCategory,
        setMonthlyBudget,
        deleteMonthlyBudget,
        addSavingsGoal,
        updateSavingsGoal,
        deleteSavingsGoal,
        depositSavingsGoal,
        withdrawSavingsGoal,
        saveSalaryPlan,
        applySalaryAdviceToBudget,
        calculateAverageMonthlyIncome,
        addRecurringTransaction,
        updateRecurringTransaction,
        deleteRecurringTransaction,
        toggleRecurringActive,
        processRecurringTransactions,
        updateSensorySettings,
        exportExcel,
        exportBackupJson,
        restoreBackupJson,
        resetToDefaults,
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
