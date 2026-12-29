'use client';

import React, { useMemo, useState } from 'react';
import { HardDrive, RotateCcw, AlertTriangle, Sparkles, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { StorageService } from '../../services/storage/StorageService';
import { BackupRestoreService } from '../../services/backup/BackupRestoreService';
import { APP_METADATA } from '../../constants/storageKeys';
import { DEFAULT_CATEGORIES } from '../../constants/defaultCategories';
import { Transaction } from '../../types/transaction';
import { DebtItem } from '../../types/debt';
import { PlannerTask } from '../../types/planner';
import { SavingsGoal } from '../../types/savingsGoal';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { MonthlyBudget } from '../../types/budget';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';
import {
  addDays,
  clampDayOfMonth,
  generateId,
  getCurrentMonthString,
  getTodayDateString,
  parseLocalDate,
  stepMonth,
} from '../../utils/dateUtils';

function buildMonthDate(monthStr: string, preferredDay: number): string {
  const year = Number.parseInt(monthStr.slice(0, 4), 10);
  const monthNum = Number.parseInt(monthStr.slice(5, 7), 10);
  const clampedDay = clampDayOfMonth(year, monthNum, preferredDay);
  return `${monthStr}-${String(clampedDay).padStart(2, '0')}`;
}

export const StorageStatusCard: React.FC = () => {
  const {
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    recurringTransactions,
    salaryPlan,
    sensorySettings,
    theme,
    importBackupJson,
    resetToDefaults,
  } = useFinance();
  const { bi, locale } = useTranslation();

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [seedSummaryMessage, setSeedSummaryMessage] = useState<string | null>(null);

  const usageReport = useMemo(() => {
    void transactions.length;
    void categories.length;
    void budgets.length;
    void savingsGoals.length;
    void debts.length;
    void plannerTasks.length;
    void recurringTransactions.length;
    return StorageService.getUsageReport();
  }, [
    transactions.length,
    categories.length,
    budgets.length,
    savingsGoals.length,
    debts.length,
    plannerTasks.length,
    recurringTransactions.length,
  ]);

  const handleSeedDemoData = async () => {
    SoundSynthesizer.playClickSound();
    setIsSeeding(true);
    setSeedSummaryMessage(null);

    try {
      const nowIso = new Date().toISOString();
      const todayStr = getTodayDateString();
      const currentMonth = getCurrentMonthString();
      const prev1Month = stepMonth(currentMonth, -1);
      const prev2Month = stepMonth(currentMonth, -2);
      const prev3Month = stepMonth(currentMonth, -3);

      const effectiveCategories = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
      const resolveCatId = (preferredId: string, fallbackType: 'income' | 'expense'): string => {
        if (effectiveCategories.some((c) => c.id === preferredId)) {
          return preferredId;
        }
        return (
          effectiveCategories.find((c) => c.type === fallbackType)?.id || preferredId
        );
      };

      const catSalary = resolveCatId('cat-inc-salary', 'income');
      const catBusiness = resolveCatId('cat-inc-business', 'income');
      const catFood = resolveCatId('cat-exp-food', 'expense');
      const catHousing = resolveCatId('cat-exp-housing', 'expense');
      const catTransport = resolveCatId('cat-exp-transport', 'expense');
      const catShopping = resolveCatId('cat-exp-shopping', 'expense');
      const catEntertainment = resolveCatId('cat-exp-entertainment', 'expense');
      const catDebt = resolveCatId('cat-exp-debt', 'expense');

      // Multi-month realistic Thai transactions (4 months incl. today)
      const demoTransactions: Transaction[] = [
        // Current month
        {
          id: generateId(),
          type: 'income',
          amount: 45000,
          date: buildMonthDate(currentMonth, 1),
          categoryId: catSalary,
          description: 'เงินเดือนประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'income',
          amount: 7500,
          date: addDays(todayStr, -2),
          categoryId: catBusiness,
          description: 'งานฟรีแลนซ์ออกแบบระบบ',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 11500,
          date: buildMonthDate(currentMonth, 2),
          categoryId: catHousing,
          description: 'ค่าเช่าคอนโดและส่วนกลาง',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 185,
          date: todayStr,
          categoryId: catFood,
          description: 'ข้าวเที่ยงและกาแฟเย็น',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 950,
          date: addDays(todayStr, -1),
          categoryId: catTransport,
          description: 'เติมน้ำมันและทางด่วน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 1490,
          date: addDays(todayStr, -3),
          categoryId: catShopping,
          description: 'ของใช้เข้าบ้านและซูเปอร์มาร์เก็ต',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 3500,
          date: buildMonthDate(currentMonth, 5),
          categoryId: catDebt,
          description: 'ชำระค่างวดผ่อนชำระรายเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        // 1 month ago
        {
          id: generateId(),
          type: 'income',
          amount: 45000,
          date: buildMonthDate(prev1Month, 25),
          categoryId: catSalary,
          description: 'เงินเดือนประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 11500,
          date: buildMonthDate(prev1Month, 2),
          categoryId: catHousing,
          description: 'ค่าเช่าคอนโดและค่าน้ำไฟ',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 8200,
          date: buildMonthDate(prev1Month, 14),
          categoryId: catFood,
          description: 'ค่าอาหารประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 3200,
          date: buildMonthDate(prev1Month, 19),
          categoryId: catEntertainment,
          description: 'ทริปพักผ่อนสุดสัปดาห์',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        // 2 months ago
        {
          id: generateId(),
          type: 'income',
          amount: 43000,
          date: buildMonthDate(prev2Month, 25),
          categoryId: catSalary,
          description: 'เงินเดือนประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 27400,
          date: buildMonthDate(prev2Month, 10),
          categoryId: catHousing,
          description: 'ค่าที่พักและค่าครองชีพประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        // 3 months ago
        {
          id: generateId(),
          type: 'income',
          amount: 43000,
          date: buildMonthDate(prev3Month, 25),
          categoryId: catSalary,
          description: 'เงินเดือนประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          type: 'expense',
          amount: 29800,
          date: buildMonthDate(prev3Month, 12),
          categoryId: catFood,
          description: 'ค่าใช้จ่ายรวมประจำเดือน',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ];

      // 3 Sample Debts (Fixed Credit Card, ผ่อน 0%, and Shopee SPayLater Variable Monthly Schedule)
      const dueIn3Days = parseLocalDate(addDays(todayStr, 3)).getDate();
      const dueIn4Days = parseLocalDate(addDays(todayStr, 4)).getDate();
      const dueIn5Days = parseLocalDate(addDays(todayStr, 5)).getDate();
      const next1Month = stepMonth(currentMonth, 1);
      const next2Month = stepMonth(currentMonth, 2);

      const demoDebts: DebtItem[] = [
        {
          id: generateId(),
          name: 'Shopee SPayLater (บิลรายเดือน)',
          debtType: 'bnpl',
          provider: 'Shopee SPayLater',
          paymentMode: 'variable',
          monthlySchedule: [
            {
              month: currentMonth,
              amount: 2450,
              isPaid: false,
              note: 'หูฟังไร้สาย + เสื้อกันหนาว',
            },
            {
              month: next1Month,
              amount: 1800,
              isPaid: false,
              note: 'ของใช้ในบ้าน',
            },
            {
              month: next2Month,
              amount: 950,
              isPaid: false,
              note: 'งวดสุดท้าย',
            },
          ],
          totalAmount: 5200,
          remainingBalance: 5200,
          interestRateAPR: 0,
          monthlyPayment: 2450,
          dueDayOfMonth: dueIn4Days,
          remainingMonths: 3,
          totalMonths: 3,
          isZeroPercent: true,
          isActive: true,
          notes: 'ยอดไม่เท่ากันแต่ละเดือน ตัดบิลทุกเดือนผ่านแอป Shopee',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          name: 'บัตรเครดิต KBank Platinum',
          debtType: 'credit_card',
          provider: 'KBank',
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: 42000,
          remainingBalance: 24500,
          interestRateAPR: 16,
          monthlyPayment: 3500,
          dueDayOfMonth: dueIn3Days,
          isZeroPercent: false,
          isActive: true,
          notes: 'ตั้งเป้าโปะปิดยอดให้เร็วที่สุดเพื่อลดดอกเบี้ย',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          name: 'ผ่อน 0% MacBook Air (10 เดือน)',
          debtType: 'installment_0',
          provider: 'บัตรเครดิต',
          paymentMode: 'fixed',
          monthlySchedule: [],
          totalAmount: 36000,
          remainingBalance: 21600,
          interestRateAPR: 0,
          monthlyPayment: 3600,
          dueDayOfMonth: dueIn5Days,
          remainingMonths: 6,
          totalMonths: 10,
          isZeroPercent: true,
          isActive: true,
          notes: 'ผ่อนชำระ 0% ผ่านบัตรเครดิต เหลืออีก 6 งวด',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ];

      // 3 Sample Today Daily Planner Tasks
      const demoTasks: PlannerTask[] = [
        {
          id: generateId(),
          title: 'ตรวจบิลค่าไฟ-ค่าเน็ตประจำเดือน',
          date: todayStr,
          time: '09:30',
          lifeCategory: 'finance',
          priority: 'high',
          isCompleted: true,
          notes: 'เช็กยอดในแอปธนาคารก่อนวันตัดรอบ',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          title: 'ซื้อวัตถุดิบทำอาหารเย็นที่ตลาด',
          date: todayStr,
          time: '17:30',
          lifeCategory: 'errand',
          priority: 'medium',
          isCompleted: false,
          estimatedCost: 350,
          linkedCategoryId: catFood,
          notes: 'ตั้งงบไม่เกิน 350 บาท',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          title: 'ออกกำลังกายวิ่งสวนสาธารณะ 30 นาที',
          date: todayStr,
          time: '19:00',
          lifeCategory: 'health',
          priority: 'low',
          isCompleted: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ];

      // 1 Sample Savings Goal
      const demoGoals: SavingsGoal[] = [
        {
          id: generateId(),
          name: 'กองทุนสำรองฉุกเฉิน 6 เดือน',
          targetAmount: 150000,
          currentAmount: 55000,
          deadline: addDays(todayStr, 270),
          color: '#2d9f74',
          icon: 'Shield',
          notes: 'เก็บออมอัตโนมัติทุกวันเงินเดือนออก',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ];

      // 2 Sample Recurring Items (scheduled near today so Upcoming Bills Strip populates)
      const dueIn2Days = parseLocalDate(addDays(todayStr, 2)).getDate();
      const dueIn6Days = parseLocalDate(addDays(todayStr, 6)).getDate();

      const demoRecurring: RecurringTransaction[] = [
        {
          id: generateId(),
          name: 'ค่าอินเทอร์เน็ตไฟเบอร์บ้าน',
          type: 'expense',
          amount: 599,
          categoryId: catHousing,
          frequency: 'monthly',
          dayOfMonth: dueIn2Days,
          startDate: buildMonthDate(prev2Month, 1),
          isActive: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: generateId(),
          name: 'ค่าสมาชิกฟิตเนสรายเดือน',
          type: 'expense',
          amount: 1490,
          categoryId: resolveCatId('cat-exp-health', 'expense'),
          frequency: 'monthly',
          dayOfMonth: dueIn6Days,
          startDate: buildMonthDate(prev2Month, 1),
          isActive: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ];

      // Add a current-month budget if not yet configured
      const hasCurrentMonthBudget = budgets.some((b) => b.month === currentMonth);
      const rawLimits = [
        { categoryId: catFood, limit: 8500 },
        { categoryId: catHousing, limit: 12500 },
        { categoryId: catTransport, limit: 3500 },
        { categoryId: catShopping, limit: 4000 },
      ];
      const dedupedLimits = rawLimits.filter(
        (item, idx, arr) => arr.findIndex((other) => other.categoryId === item.categoryId) === idx
      );
      const nextBudgets: MonthlyBudget[] = hasCurrentMonthBudget
        ? budgets
        : [
            ...budgets,
            {
              id: `budget-${currentMonth}`,
              month: currentMonth,
              totalBudget: 32000,
              categoryLimits: dedupedLimits,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
          ];

      const nextSalaryPlan =
        salaryPlan.baseSalary > 0
          ? salaryPlan
          : {
              ...salaryPlan,
              baseSalary: 45000,
              updatedAt: nowIso,
            };

      const mergedBackup = BackupRestoreService.exportBackup(
        [...demoTransactions, ...transactions],
        effectiveCategories,
        nextBudgets,
        [...demoGoals, ...savingsGoals],
        {
          debts: [...demoDebts, ...debts],
          plannerTasks: [...demoTasks, ...plannerTasks],
          recurringTransactions: [...demoRecurring, ...recurringTransactions],
          salaryPlan: nextSalaryPlan,
          sensorySettings,
          theme,
        }
      );

      // Single atomic restore -> reloads all context state & fires ONE clean toast
      const ok = await importBackupJson(JSON.stringify(mergedBackup));
      if (ok) {
        SoundSynthesizer.playCelebrationSound();
        setSeedSummaryMessage(
          bi(
            `เพิ่มข้อมูลตัวอย่างสำเร็จ: ธุรกรรม ${demoTransactions.length} รายการ (4 เดือน), หนี้สิน ${demoDebts.length} รายการ (รวมผ่อน 0%), แผนวันนี้ ${demoTasks.length} กิจกรรม, เป้าหมายออม ${demoGoals.length} รายการ และบิลประจำ ${demoRecurring.length} รายการ`,
            `Demo data loaded: ${demoTransactions.length} transactions (4 months), ${demoDebts.length} debts (incl. 0% installment), ${demoTasks.length} today's tasks, ${demoGoals.length} savings goal, and ${demoRecurring.length} recurring bills`
          )
        );
      }
    } finally {
      setIsSeeding(false);
    }
  };

  const quotaPctClamped = Math.min(100, Math.max(0, usageReport.usagePercent));
  const quotaBarColor =
    quotaPctClamped >= 80
      ? 'var(--color-expense)'
      : quotaPctClamped >= 50
        ? 'var(--color-warning)'
        : 'var(--color-primary)';

  return (
    <div className="fintech-card" data-testid="storage-status-card" style={{ padding: '1rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.55rem',
          marginBottom: '0.8rem',
        }}
      >
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-info-bg)',
            color: 'var(--color-info)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <HardDrive size={18} aria-hidden="true" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 700, margin: 0 }}>
            {bi('พื้นที่จัดเก็บ & ระบบ', 'Storage & System')}
          </h3>
          <InfoTip
            text={bi(
              'ตรวจสอบขนาดข้อมูลจริงในทุกคีย์ของ LocalStorage และจัดการข้อมูลตัวอย่างหรือรีเซ็ตระบบ',
              'Inspect real LocalStorage usage across all keys and manage demo data or reset'
            )}
          />
        </div>
      </div>

      {/* Compact 2x2 Metrics Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '0.65rem',
          padding: '0.78rem',
          borderRadius: '11px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
          marginBottom: '0.75rem',
        }}
      >
        <div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {bi('ขนาดข้อมูล', 'Data Size')}
          </span>
          <div className="stat-number" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '0.1rem' }}>
            {usageReport.totalKilobytes.toFixed(2)} KB
          </div>
          <span className="stat-number" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            {usageReport.usagePercent.toFixed(2)}% {bi('ของ ~5 MB', 'of ~5 MB')}
          </span>
        </div>

        <div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {bi('ธุรกรรม', 'Transactions')}
          </span>
          <div className="stat-number" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '0.1rem' }}>
            {transactions.length.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}
          </div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            {categories.length} {bi('หมวดหมู่', 'categories')}
          </span>
        </div>

        <div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {bi('แผน & หนี้สิน', 'Plans & Debts')}
          </span>
          <div className="stat-number" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '0.1rem' }}>
            {(debts.length + plannerTasks.length + savingsGoals.length).toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}
          </div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            {bi(
              `${debts.length} หนี้ • ${plannerTasks.length} แผน • ${savingsGoals.length} เป้า`,
              `${debts.length} debts • ${plannerTasks.length} tasks • ${savingsGoals.length} goals`
            )}
          </span>
        </div>

        <div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Schema</span>
          <div
            className="stat-number"
            data-testid="schema-version-value"
            style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '0.1rem', color: 'var(--color-primary)' }}
          >
            v{APP_METADATA.SCHEMA_VERSION}
          </div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            TT Finance
          </span>
        </div>
      </div>

      {/* Quota Progress Bar */}
      <div style={{ marginBottom: '0.9rem' }}>
        <div
          style={{
            width: '100%',
            height: '6px',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: 'var(--bg-surface-2)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.max(1, quotaPctClamped)}%`,
              height: '100%',
              backgroundColor: quotaBarColor,
              borderRadius: 'var(--radius-pill)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowBreakdown((prev) => !prev)}
          style={{
            marginTop: '0.55rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--color-primary)',
          }}
        >
          {showBreakdown ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          <span>
            {showBreakdown
              ? bi('ซ่อนรายละเอียดแต่ละคีย์', 'Hide storage breakdown')
              : bi('ดูรายละเอียดการใช้งานแยกตามประเภทข้อมูล', 'View breakdown by data type')}
          </span>
        </button>

        {showBreakdown && (
          <div
            className="animate-fade-in"
            style={{
              marginTop: '0.6rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: '0.45rem',
            }}
          >
            {usageReport.breakdown.map((entry) => (
              <div
                key={entry.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-surface-2)',
                  fontSize: '0.75rem',
                }}
              >
                <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {entry.label}
                </span>
                <span className="stat-number" style={{ fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>
                  {entry.kilobytes.toFixed(2)} KB ({entry.itemCount})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Demo Seed Confirmation */}
      {seedSummaryMessage && (
        <div
          role="status"
          className="animate-fade-in"
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '10px',
            backgroundColor: 'var(--color-income-bg)',
            border: '1px solid var(--color-income-border)',
            color: 'var(--text-primary)',
            fontSize: '0.8rem',
            lineHeight: 1.5,
            marginBottom: '0.9rem',
          }}
        >
          {seedSummaryMessage}
        </div>
      )}

      {/* Control Buttons */}
      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button
          variant="secondary"
          size="sm"
          isLoading={isSeeding}
          onClick={handleSeedDemoData}
          icon={<Sparkles size={15} color="var(--color-primary)" aria-hidden="true" />}
          data-testid="seed-demo-data-btn"
        >
          {bi('เพิ่มข้อมูลตัวอย่าง (Demo Data)', 'Load Demo Data')}
        </Button>

        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setIsResetModalOpen(true);
          }}
          icon={<RotateCcw size={15} aria-hidden="true" />}
        >
          {bi('ล้างและรีเซ็ตระบบเป็นค่าเริ่มต้น', 'Reset All Data to Defaults')}
        </Button>
      </div>

      {/* Reset Confirmation Modal */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-expense)' }}>
            <AlertTriangle size={20} aria-hidden="true" />
            <span>{bi('ยืนยันการรีเซ็ตข้อมูลทั้งหมด', 'Confirm Reset All Data')}</span>
          </div>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsResetModalOpen(false)}>
              {bi('ยกเลิก', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetToDefaults();
                setSeedSummaryMessage(null);
                setIsResetModalOpen(false);
              }}
              icon={<Check size={16} aria-hidden="true" />}
            >
              {bi('ยืนยันการรีเซ็ต', 'Confirm Reset')}
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {bi(
            `การดำเนินการนี้จะลบรายการธุรกรรม งบประมาณ เป้าหมายการออม หนี้สิน แผนชีวิต รายการประจำ และรีเซ็ตหมวดหมู่กลับสู่ค่าเริ่มต้นมาตรฐาน (${DEFAULT_CATEGORIES.length} หมวดหมู่) ข้อมูลที่ไม่ได้สำรองไว้จะไม่สามารถกู้คืนได้`,
            `This will clear all transactions, budgets, savings goals, debts, planner tasks, and recurring items, and restore default categories (${DEFAULT_CATEGORIES.length} categories). Unbacked-up data cannot be recovered.`
          )}
        </p>
      </Modal>
    </div>
  );
};

export default StorageStatusCard;
