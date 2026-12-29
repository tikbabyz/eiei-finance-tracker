import { MonthlyBudget } from '../../types/budget';
import { Category } from '../../types/category';
import { DebtItem } from '../../types/debt';
import {
  AppNotificationItem,
  BudgetThresholdCrossing,
  DEFAULT_NOTIFICATION_SETTINGS,
  NotificationSettings,
  PushNotificationPayload,
} from '../../types/notification';
import { PlannerTask } from '../../types/planner';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { SavingsGoal } from '../../types/savingsGoal';
import { Locale } from '../../types/storage';
import { Transaction } from '../../types/transaction';
import { getDaysInMonth, isValidCalendarDate, parseLocalDate, stepMonth } from '../../utils/dateUtils';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface NotificationWorkspaceInput {
  transactions: Transaction[];
  categories: Category[];
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  debts: DebtItem[];
  plannerTasks: PlannerTask[];
  recurringTransactions: RecurringTransaction[];
}

export function getBangkokDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function formatBaht(amount: number, isEn: boolean): string {
  const rounded = Math.round(amount * 100) / 100;
  return `฿${rounded.toLocaleString(isEn ? 'en-US' : 'th-TH', {
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
  })}`;
}

function buildClampedDate(monthStr: string, dayOfMonth: number): string {
  const [yStr, mStr] = monthStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const maxDay = getDaysInMonth(year, month);
  const clamped = Math.max(1, Math.min(Math.floor(dayOfMonth), maxDay));
  return `${monthStr}-${String(clamped).padStart(2, '0')}`;
}

function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDate(fromDateStr);
  const to = parseLocalDate(toDateStr);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

function isDebtPaidForMonth(debt: DebtItem, monthStr: string): boolean {
  if (debt.lastPaymentDate && debt.lastPaymentDate.startsWith(monthStr)) {
    return true;
  }
  if (Array.isArray(debt.paymentHistory)) {
    if (debt.paymentHistory.some((rec) => rec.date.startsWith(monthStr) && rec.totalPaid > 0)) {
      return true;
    }
  }
  if (debt.paymentMode === 'variable' && Array.isArray(debt.monthlySchedule)) {
    const entry = debt.monthlySchedule.find((item) => item.month === monthStr);
    if (entry?.isPaid) return true;
  }
  return false;
}

function getDebtDueAmountForMonth(debt: DebtItem, monthStr: string): number {
  if (debt.paymentMode === 'variable' && Array.isArray(debt.monthlySchedule)) {
    const entry = debt.monthlySchedule.find((item) => item.month === monthStr);
    if (entry && entry.amount > 0) {
      return entry.amount;
    }
  }
  return debt.monthlyPayment > 0 ? debt.monthlyPayment : debt.remainingBalance;
}

function getCategorySpendingMap(transactions: Transaction[], monthStr: string): Map<string, number> {
  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (
      tx.type === 'expense' &&
      tx.transferKind !== 'book_transfer' &&
      tx.date.startsWith(monthStr)
    ) {
      spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) ?? 0) + tx.amount);
    }
  }
  return spentByCategory;
}

const SEVERITY_RANK: Record<AppNotificationItem['severity'], number> = {
  danger: 0,
  warning: 1,
  info: 2,
};

const KIND_RANK: Record<AppNotificationItem['kind'], number> = {
  bill_overdue: 0,
  budget_100: 1,
  bill_due: 2,
  budget_75: 3,
  planner_task: 4,
  savings_goal: 5,
  daily_log: 6,
};

export function evaluateInAppNotifications(
  workspace: NotificationWorkspaceInput,
  todayDate: string,
  rawSettings?: Partial<NotificationSettings>,
  locale: Locale = 'th'
): AppNotificationItem[] {
  const settings: NotificationSettings = {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...rawSettings,
  };

  if (!settings.enabled || !isValidCalendarDate(todayDate)) {
    return [];
  }

  const isEn = locale === 'en';
  const currentMonth = todayDate.slice(0, 7);
  const nextMonth = stepMonth(currentMonth, 1);
  const leadDaysSet = new Set(settings.billLeadDays);
  const createdAt = `${todayDate}T08:30:00+07:00`;
  const items: AppNotificationItem[] = [];

  // 1. Bills & Debts Due / Overdue
  if (settings.billsDue) {
    for (const debt of workspace.debts) {
      if (!debt.isActive || debt.remainingBalance <= 0) continue;

      for (const targetMonth of [currentMonth, nextMonth]) {
        if (isDebtPaidForMonth(debt, targetMonth)) continue;
        const dueDate = buildClampedDate(targetMonth, debt.dueDayOfMonth);
        const diff = diffCalendarDays(todayDate, dueDate);
        const amount = getDebtDueAmountForMonth(debt, targetMonth);
        if (amount <= 0) continue;

        if (targetMonth === currentMonth && diff < 0) {
          const overdueDays = Math.abs(diff);
          items.push({
            id: `bill-overdue-debt-${debt.id}-${targetMonth}`,
            dedupeKey: `bill_overdue:debt:${debt.id}:${targetMonth}`,
            kind: 'bill_overdue',
            severity: 'danger',
            title: isEn ? `Overdue bill: ${debt.name}` : `บิลเลยกำหนด: ${debt.name}`,
            body: isEn
              ? `${formatBaht(amount, true)} was due ${overdueDays}d ago (${dueDate})`
              : `ยอด ${formatBaht(amount, false)} เลยกำหนดมาแล้ว ${overdueDays} วัน`,
            maskedBody: isEn
              ? `A scheduled bill was due ${overdueDays}d ago — tap to review`
              : `มีบิลที่เลยกำหนดชำระมาแล้ว ${overdueDays} วัน แตะเพื่อตรวจสอบ`,
            targetTab: 'advisor',
            createdAt,
          });
          break;
        }

        if (diff >= 0 && leadDaysSet.has(diff)) {
          const whenTh =
            diff === 0 ? 'ครบกำหนดวันนี้' : diff === 1 ? 'ครบกำหนดพรุ่งนี้' : `ครบกำหนดในอีก ${diff} วัน`;
          const whenEn =
            diff === 0 ? 'due today' : diff === 1 ? 'due tomorrow' : `due in ${diff} days`;

          items.push({
            id: `bill-due-debt-${debt.id}-${dueDate}`,
            dedupeKey: `bill_due:debt:${debt.id}:${dueDate}:${diff}`,
            kind: 'bill_due',
            severity: diff === 0 ? 'warning' : 'info',
            title: isEn
              ? `${diff === 0 ? 'Due today' : 'Upcoming bill'}: ${debt.name}`
              : `${diff === 0 ? 'ครบกำหนดวันนี้' : 'บิลใกล้ครบกำหนด'}: ${debt.name}`,
            body: isEn
              ? `${formatBaht(amount, true)} is ${whenEn}`
              : `ยอด ${formatBaht(amount, false)} ${whenTh}`,
            maskedBody: isEn
              ? `Scheduled bill ${whenEn} — tap to view details`
              : `มีรายการชำระ${whenTh} แตะเพื่อดูรายละเอียด`,
            targetTab: 'advisor',
            createdAt,
          });
          break;
        }
      }
    }

    for (const rec of workspace.recurringTransactions) {
      if (!rec.isActive || rec.type !== 'expense' || rec.frequency !== 'monthly') continue;
      const dayOfMonth = rec.dayOfMonth ?? 1;

      for (const targetMonth of [currentMonth, nextMonth]) {
        if (rec.lastProcessedDate && rec.lastProcessedDate.startsWith(targetMonth)) continue;
        const dueDate = buildClampedDate(targetMonth, dayOfMonth);
        if (dueDate < rec.startDate) continue;
        if (rec.endDate && dueDate > rec.endDate) continue;

        const diff = diffCalendarDays(todayDate, dueDate);

        if (targetMonth === currentMonth && diff < 0) {
          const overdueDays = Math.abs(diff);
          items.push({
            id: `bill-overdue-rec-${rec.id}-${targetMonth}`,
            dedupeKey: `bill_overdue:rec:${rec.id}:${targetMonth}`,
            kind: 'bill_overdue',
            severity: 'danger',
            title: isEn ? `Overdue recurring: ${rec.name}` : `รายจ่ายประจำเลยกำหนด: ${rec.name}`,
            body: isEn
              ? `${formatBaht(rec.amount, true)} was scheduled ${overdueDays}d ago`
              : `ยอด ${formatBaht(rec.amount, false)} เลยกำหนดมาแล้ว ${overdueDays} วัน`,
            maskedBody: isEn
              ? `Recurring expense is ${overdueDays}d overdue`
              : `มีรายจ่ายประจำเลยกำหนด ${overdueDays} วัน`,
            targetTab: 'planner',
            createdAt,
          });
          break;
        }

        if (diff >= 0 && leadDaysSet.has(diff)) {
          const whenTh =
            diff === 0 ? 'ครบกำหนดวันนี้' : diff === 1 ? 'ครบกำหนดพรุ่งนี้' : `ครบกำหนดในอีก ${diff} วัน`;
          const whenEn =
            diff === 0 ? 'due today' : diff === 1 ? 'due tomorrow' : `due in ${diff} days`;

          items.push({
            id: `bill-due-rec-${rec.id}-${dueDate}`,
            dedupeKey: `bill_due:rec:${rec.id}:${dueDate}:${diff}`,
            kind: 'bill_due',
            severity: diff === 0 ? 'warning' : 'info',
            title: isEn ? `Recurring bill: ${rec.name}` : `รายจ่ายประจำ: ${rec.name}`,
            body: isEn
              ? `${formatBaht(rec.amount, true)} is ${whenEn}`
              : `ยอด ${formatBaht(rec.amount, false)} ${whenTh}`,
            maskedBody: isEn
              ? `Recurring expense ${whenEn}`
              : `มีรายจ่ายประจำ${whenTh}`,
            targetTab: 'planner',
            createdAt,
          });
          break;
        }
      }
    }
  }

  // 2. TT Planner Tasks for Today
  if (settings.plannerTasks) {
    const todayTasks = workspace.plannerTasks.filter(
      (task) => !task.isCompleted && task.date === todayDate
    );
    for (const task of todayTasks) {
      const timePrefix = task.time ? `${task.time} · ` : '';
      const amountSuffix =
        task.estimatedCost && task.estimatedCost > 0
          ? ` (${task.flowType === 'income' ? '+' : '-'}${formatBaht(task.estimatedCost, isEn)})`
          : '';
      items.push({
        id: `planner-task-${task.id}-${todayDate}`,
        dedupeKey: `planner_task:${task.id}:${todayDate}`,
        kind: 'planner_task',
        severity: task.priority === 'high' ? 'warning' : 'info',
        title: isEn ? `Today's plan: ${task.title}` : `แผนวันนี้: ${task.title}`,
        body: isEn
          ? `${timePrefix}Scheduled in TT Planner${amountSuffix}`
          : `${timePrefix}กำหนดการใน TT Planner วันนี้${amountSuffix}`,
        maskedBody: isEn
          ? `${timePrefix}You have a scheduled item in TT Planner today`
          : `${timePrefix}คุณมีแผนงานที่กำหนดไว้ใน TT Planner วันนี้`,
        targetTab: 'planner',
        createdAt,
      });
    }
  }

  // 3. Category Budget Ceilings (75% & 100%)
  if (settings.budgetAlerts) {
    const budget = workspace.budgets.find((b) => b.month === currentMonth);
    if (budget && budget.categoryLimits.length > 0) {
      const spentByCategory = getCategorySpendingMap(workspace.transactions, currentMonth);
      const categoryById = new Map(workspace.categories.map((c) => [c.id, c]));

      for (const item of budget.categoryLimits) {
        if (item.limit <= 0) continue;
        const spent = spentByCategory.get(item.categoryId) ?? 0;
        const pct = Math.round((spent / item.limit) * 100);
        if (pct < 75) continue;

        const catName =
          categoryById.get(item.categoryId)?.name ?? (isEn ? 'Category' : 'หมวดหมู่');
        const isOver = pct >= 100;

        items.push({
          id: `budget-${isOver ? '100' : '75'}-${currentMonth}-${item.categoryId}`,
          dedupeKey: `budget:${currentMonth}:${item.categoryId}:${isOver ? '100' : '75'}`,
          kind: isOver ? 'budget_100' : 'budget_75',
          severity: isOver ? 'danger' : 'warning',
          title: isOver
            ? isEn
              ? `Budget exceeded: ${catName} (${pct}%)`
              : `เกินงบหมวด ${catName} (${pct}%)`
            : isEn
              ? `Budget near limit: ${catName} (${pct}%)`
              : `งบหมวด ${catName} ใกล้เต็ม (${pct}%)`,
          body: isEn
            ? `Spent ${formatBaht(spent, true)} of ${formatBaht(item.limit, true)} monthly limit`
            : `ใช้ไปแล้ว ${formatBaht(spent, false)} จากเพดาน ${formatBaht(item.limit, false)}`,
          maskedBody: isEn
            ? `${catName} has reached ${pct}% of your monthly budget`
            : `หมวด ${catName} ใช้ไปถึง ${pct}% ของงบเดือนนี้แล้ว`,
          targetTab: 'dashboard',
          createdAt,
        });
      }
    }
  }

  // 4. Saving Goals Deadline Alerts (within 7 days or overdue)
  if (settings.savingsGoals) {
    for (const goal of workspace.savingsGoals) {
      if (goal.currentAmount >= goal.targetAmount) continue;
      if (!goal.deadline || !isValidCalendarDate(goal.deadline)) continue;
      const diff = diffCalendarDays(todayDate, goal.deadline);
      if (diff > 7) continue;

      const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
      const whenTh =
        diff < 0
          ? `เลยกำหนดมา ${Math.abs(diff)} วัน`
          : diff === 0
            ? 'ครบกำหนดวันนี้'
            : `เหลืออีก ${diff} วัน`;
      const whenEn =
        diff < 0
          ? `${Math.abs(diff)}d past target date`
          : diff === 0
            ? 'target date is today'
            : `${diff}d remaining`;

      items.push({
        id: `savings-goal-${goal.id}-${todayDate}`,
        dedupeKey: `savings_goal:${goal.id}:${todayDate}`,
        kind: 'savings_goal',
        severity: diff <= 0 ? 'warning' : 'info',
        title: isEn ? `Saving goal: ${goal.name}` : `เป้าหมายการออม: ${goal.name}`,
        body: isEn
          ? `${whenEn} · ${formatBaht(remaining, true)} left to reach target`
          : `${whenTh} · ขาดอีก ${formatBaht(remaining, false)} จะถึงเป้าหมาย`,
        maskedBody: isEn
          ? `Your saving goal "${goal.name}" has ${whenEn}`
          : `เป้าหมาย "${goal.name}" ${whenTh} แตะเพื่อฝากออม`,
        targetTab: 'dashboard',
        createdAt,
      });
    }
  }

  // 5. Daily Log Reminder (if 0 real transactions recorded today)
  if (settings.dailyLogReminder) {
    const loggedToday = workspace.transactions.some(
      (tx) => tx.date === todayDate && tx.transferKind !== 'book_transfer'
    );
    if (!loggedToday) {
      items.push({
        id: `daily-log-${todayDate}`,
        dedupeKey: `daily_log:${todayDate}`,
        kind: 'daily_log',
        severity: 'info',
        title: isEn ? 'Daily log reminder' : 'วันนี้ยังไม่ได้จดรายรับ-รายจ่าย',
        body: isEn
          ? 'Tap here to log today’s expenses or income in seconds'
          : 'แตะเพื่อบันทึกรายการวันนี้ให้ยอดเงินอัปเดตตรงตามจริง',
        maskedBody: isEn
          ? 'Tap here to log today’s activity in TT Finance'
          : 'แตะเพื่อบันทึกรายการประจำวันใน TT Finance',
        targetTab: 'transactions',
        quickAdd: true,
        createdAt,
      });
    }
  }

  return items.sort((a, b) => {
    const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sev !== 0) return sev;
    return KIND_RANK[a.kind] - KIND_RANK[b.kind];
  });
}

export function buildMorningPushDigest(
  workspace: NotificationWorkspaceInput,
  todayDate: string,
  rawSettings?: Partial<NotificationSettings>,
  locale: Locale = 'th'
): PushNotificationPayload | null {
  const settings: NotificationSettings = {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...rawSettings,
  };
  if (!settings.enabled) return null;

  const isEn = locale === 'en';
  const hideAmounts = settings.hideAmountsOnLockScreen;
  const allItems = evaluateInAppNotifications(workspace, todayDate, settings, locale);
  const morningItems = allItems.filter(
    (item) =>
      item.kind === 'bill_overdue' ||
      item.kind === 'bill_due' ||
      item.kind === 'planner_task' ||
      item.kind === 'savings_goal'
  );

  if (morningItems.length === 0) return null;

  const top = morningItems[0];
  const targetUrl = `/?tab=${encodeURIComponent(top.targetTab)}`;

  if (morningItems.length === 1) {
    return {
      title: `TT Finance · ${top.title}`,
      body: hideAmounts ? top.maskedBody : top.body,
      url: targetUrl,
      tag: `tt-morning-${todayDate}`,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
    };
  }

  const billCount = morningItems.filter(
    (i) => i.kind === 'bill_overdue' || i.kind === 'bill_due'
  ).length;
  const taskCount = morningItems.filter((i) => i.kind === 'planner_task').length;
  const goalCount = morningItems.filter((i) => i.kind === 'savings_goal').length;

  const parts: string[] = [];
  if (billCount > 0) {
    parts.push(isEn ? `${billCount} bill(s) due` : `บิล/ค่างวด ${billCount} รายการ`);
  }
  if (taskCount > 0) {
    parts.push(isEn ? `${taskCount} plan(s) today` : `แผนวันนี้ ${taskCount} รายการ`);
  }
  if (goalCount > 0) {
    parts.push(isEn ? `${goalCount} saving goal(s)` : `เป้าหมายออม ${goalCount} รายการ`);
  }

  const leadSnippet = hideAmounts ? top.maskedBody : `${top.title} — ${top.body}`;
  return {
    title: isEn
      ? `TT Finance · Morning Summary (${morningItems.length})`
      : `TT Finance · สรุปเช้านี้ (${morningItems.length} รายการ)`,
    body: `${parts.join(' · ')} | ${leadSnippet}`,
    url: targetUrl,
    tag: `tt-morning-${todayDate}`,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  };
}

export function buildEveningPushDigest(
  workspace: NotificationWorkspaceInput,
  todayDate: string,
  rawSettings?: Partial<NotificationSettings>,
  locale: Locale = 'th'
): PushNotificationPayload | null {
  const settings: NotificationSettings = {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...rawSettings,
  };
  if (!settings.enabled) return null;

  const isEn = locale === 'en';
  const hideAmounts = settings.hideAmountsOnLockScreen;
  const allItems = evaluateInAppNotifications(workspace, todayDate, settings, locale);

  const dailyLog = allItems.find((i) => i.kind === 'daily_log');
  const openTasks = allItems.filter((i) => i.kind === 'planner_task');
  const overBudgets = allItems.filter((i) => i.kind === 'budget_100');

  if (!dailyLog && openTasks.length === 0 && overBudgets.length === 0) {
    return null;
  }

  if (dailyLog && openTasks.length === 0 && overBudgets.length === 0) {
    return {
      title: isEn ? 'TT Finance · Evening Check-in' : 'TT Finance · เตือนจดรายรับ-รายจ่าย',
      body: hideAmounts ? dailyLog.maskedBody : dailyLog.body,
      url: '/?tab=transactions&quickAdd=1',
      tag: `tt-evening-${todayDate}`,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
    };
  }

  const parts: string[] = [];
  if (dailyLog) {
    parts.push(isEn ? 'No transactions logged today' : 'วันนี้ยังไม่ได้บันทึกรายรับ-รายจ่าย');
  }
  if (openTasks.length > 0) {
    parts.push(
      isEn
        ? `${openTasks.length} unfinished plan(s)`
        : `มีแผนวันนี้ค้างอยู่ ${openTasks.length} รายการ`
    );
  }
  if (overBudgets.length > 0) {
    parts.push(
      isEn
        ? `${overBudgets.length} category over budget`
        : `${overBudgets.length} หมวดเกินงบแล้ว`
    );
  }

  return {
    title: isEn ? 'TT Finance · Evening Check-in' : 'TT Finance · สรุปก่อนนอน',
    body: parts.join(' · '),
    url: dailyLog ? '/?tab=transactions&quickAdd=1' : '/?tab=planner',
    tag: `tt-evening-${todayDate}`,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  };
}

export function detectNewBudgetThresholdCrossings(
  prevTransactions: Transaction[],
  nextTransactions: Transaction[],
  budgets: MonthlyBudget[],
  categories: Category[],
  month: string
): BudgetThresholdCrossing[] {
  const budget = budgets.find((b) => b.month === month);
  if (!budget || budget.categoryLimits.length === 0) return [];

  const prevMap = getCategorySpendingMap(prevTransactions, month);
  const nextMap = getCategorySpendingMap(nextTransactions, month);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const crossings: BudgetThresholdCrossing[] = [];

  for (const item of budget.categoryLimits) {
    if (item.limit <= 0) continue;
    const prevSpent = prevMap.get(item.categoryId) ?? 0;
    const nextSpent = nextMap.get(item.categoryId) ?? 0;
    if (nextSpent <= prevSpent) continue;

    const prevPct = (prevSpent / item.limit) * 100;
    const nextPct = (nextSpent / item.limit) * 100;
    const catName = catMap.get(item.categoryId)?.name ?? 'หมวดหมู่';

    if (prevPct < 100 && nextPct >= 100) {
      crossings.push({
        categoryId: item.categoryId,
        categoryName: catName,
        month,
        threshold: 100,
        spent: nextSpent,
        limit: item.limit,
        percentage: Math.round(nextPct),
        dedupeKey: `budget:${month}:${item.categoryId}:100`,
      });
    } else if (prevPct < 75 && nextPct >= 75) {
      crossings.push({
        categoryId: item.categoryId,
        categoryName: catName,
        month,
        threshold: 75,
        spent: nextSpent,
        limit: item.limit,
        percentage: Math.round(nextPct),
        dedupeKey: `budget:${month}:${item.categoryId}:75`,
      });
    }
  }

  return crossings;
}
