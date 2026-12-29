import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildEveningPushDigest,
  buildMorningPushDigest,
  detectNewBudgetThresholdCrossings,
  evaluateInAppNotifications,
  getBangkokDateString,
  type NotificationWorkspaceInput,
} from '../../src/services/notifications/NotificationEngine';
import { NotificationSettingsRepository } from '../../src/services/storage/NotificationSettingsRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../src/types/notification';

function createBaseWorkspace(): NotificationWorkspaceInput {
  return {
    categories: [
      {
        id: 'cat-food',
        name: 'อาหารและเครื่องดื่ม',
        type: 'expense',
        color: '#e8729a',
        icon: 'Utensils',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'cat-shop',
        name: 'ช้อปปิ้ง',
        type: 'expense',
        color: '#9b85d4',
        icon: 'ShoppingBag',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ],
    transactions: [],
    budgets: [
      {
        id: 'bud-2026-12',
        month: '2026-12',
        totalBudget: 15000,
        categoryLimits: [
          { categoryId: 'cat-food', limit: 4000 },
          { categoryId: 'cat-shop', limit: 2000 },
        ],
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ],
    savingsGoals: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'ทริปญี่ปุ่น',
        targetAmount: 30000,
        currentAmount: 18000,
        deadline: '2027-01-02',
        color: '#2d9f74',
        icon: 'Plane',
        notes: '',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ],
    debts: [
      {
        id: 'debt-shopee',
        name: 'Shopee SPayLater',
        debtType: 'bnpl',
        provider: 'Shopee',
        paymentMode: 'variable',
        monthlySchedule: [{ month: '2027-01', amount: 3250, isPaid: false }],
        totalAmount: 12000,
        remainingBalance: 6500,
        interestRateAPR: 25,
        monthlyPayment: 2000,
        dueDayOfMonth: 1,
        isZeroPercent: false,
        isActive: true,
        paymentHistory: [],
        drawdownHistory: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'debt-tiktok',
        name: 'TikTok PayLater',
        debtType: 'bnpl',
        provider: 'TikTok',
        paymentMode: 'fixed',
        monthlySchedule: [],
        totalAmount: 5000,
        remainingBalance: 2500,
        interestRateAPR: 25,
        monthlyPayment: 1250,
        dueDayOfMonth: 25,
        isZeroPercent: false,
        isActive: true,
        paymentHistory: [],
        drawdownHistory: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    ],
    plannerTasks: [
      {
        id: 'task-1',
        title: 'โอนค่าเช่าห้อง',
        date: '2026-12-29',
        time: '10:00',
        lifeCategory: 'finance',
        priority: 'high',
        isCompleted: false,
        estimatedCost: 5500,
        createdAt: '2026-12-28T00:00:00Z',
        updatedAt: '2026-12-28T00:00:00Z',
      },
    ],
    recurringTransactions: [],
  };
}

describe('NotificationEngine & Push Settings', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('evaluates all 5 triggers including cross-month upcoming bills and excludes book transfers', () => {
    const ws = createBaseWorkspace();
    // Add expenses on previous days: cat-food = 3200 (80% -> budget_75), cat-shop = 2200 (110% -> budget_100)
    // Add an internal book_transfer today -> should NOT suppress daily_log reminder
    ws.transactions = [
      {
        id: 'tx-1',
        type: 'expense',
        amount: 3200,
        date: '2026-12-20',
        categoryId: 'cat-food',
        description: 'อาหาร',
        bookId: 'book-default',
        createdAt: '2026-12-20T10:00:00Z',
        updatedAt: '2026-12-20T10:00:00Z',
      },
      {
        id: 'tx-2',
        type: 'expense',
        amount: 2200,
        date: '2026-12-21',
        categoryId: 'cat-shop',
        description: 'เสื้อผ้า',
        bookId: 'book-default',
        createdAt: '2026-12-21T10:00:00Z',
        updatedAt: '2026-12-21T10:00:00Z',
      },
      {
        id: 'tx-xfer',
        type: 'expense',
        amount: 1000,
        date: '2026-12-29',
        categoryId: 'cat-exp-transfer',
        description: 'โอนสมุด',
        bookId: 'book-default',
        transferGroupId: 'grp-1',
        transferKind: 'book_transfer',
        createdAt: '2026-12-29T09:00:00Z',
        updatedAt: '2026-12-29T09:00:00Z',
      },
    ];
    // Mark Shopee paid for Dec so next due is Jan 1 (3 days away from Dec 29!)
    ws.debts[0].lastPaymentDate = '2026-12-01';

    const items = evaluateInAppNotifications(ws, '2026-12-29', DEFAULT_NOTIFICATION_SETTINGS, 'th');
    const kinds = items.map((i) => i.kind);

    expect(kinds).toContain('bill_overdue'); // TikTok due Dec 25
    expect(kinds).toContain('bill_due'); // Shopee due Jan 1 (3 days lead)
    expect(kinds).toContain('budget_100'); // cat-shop 110%
    expect(kinds).toContain('budget_75'); // cat-food 80%
    expect(kinds).toContain('planner_task'); // task-1 today
    expect(kinds).toContain('savings_goal'); // ทริปญี่ปุ่น deadline Jan 2 (4d left)
    expect(kinds).toContain('daily_log'); // only book_transfer today, no real expense/income

    // Variable schedule amount 3,250 should appear on Shopee due alert
    const shopeeAlert = items.find((i) => i.id.includes('debt-shopee'));
    expect(shopeeAlert?.body).toContain('3,250');
  });

  it('respects hideAmountsOnLockScreen in morning & evening Push digests', () => {
    const ws = createBaseWorkspace();
    ws.debts[0].lastPaymentDate = '2026-12-01';

    const visibleMorning = buildMorningPushDigest(
      ws,
      '2026-12-29',
      { ...DEFAULT_NOTIFICATION_SETTINGS, hideAmountsOnLockScreen: false },
      'th'
    );
    expect(visibleMorning).not.toBeNull();
    expect(visibleMorning?.body).toContain('฿');

    const maskedMorning = buildMorningPushDigest(
      ws,
      '2026-12-29',
      { ...DEFAULT_NOTIFICATION_SETTINGS, hideAmountsOnLockScreen: true },
      'th'
    );
    expect(maskedMorning).not.toBeNull();
    expect(maskedMorning?.body).not.toContain('฿');

    const evening = buildEveningPushDigest(ws, '2026-12-29', DEFAULT_NOTIFICATION_SETTINGS, 'th');
    expect(evening).not.toBeNull();
    expect(evening?.url).toBe('/?tab=transactions&quickAdd=1');
  });

  it('detects only newly crossed 75% and 100% category budget thresholds', () => {
    const ws = createBaseWorkspace();
    const prev = [
      {
        id: 't1',
        type: 'expense' as const,
        amount: 2500, // 62.5% of 4000
        date: '2026-12-10',
        categoryId: 'cat-food',
        description: '',
        bookId: 'book-default',
        createdAt: '2026-12-10T00:00:00Z',
        updatedAt: '2026-12-10T00:00:00Z',
      },
    ];
    const next75 = [
      ...prev,
      {
        id: 't2',
        type: 'expense' as const,
        amount: 700, // 3200 / 4000 = 80%
        date: '2026-12-29',
        categoryId: 'cat-food',
        description: '',
        bookId: 'book-default',
        createdAt: '2026-12-29T00:00:00Z',
        updatedAt: '2026-12-29T00:00:00Z',
      },
    ];

    const c1 = detectNewBudgetThresholdCrossings(prev, next75, ws.budgets, ws.categories, '2026-12');
    expect(c1).toHaveLength(1);
    expect(c1[0].threshold).toBe(75);

    // Adding more still under 100% should not re-trigger 75%
    const next90 = [
      ...next75,
      {
        id: 't3',
        type: 'expense' as const,
        amount: 400, // 3600 / 4000 = 90%
        date: '2026-12-29',
        categoryId: 'cat-food',
        description: '',
        bookId: 'book-default',
        createdAt: '2026-12-29T00:00:00Z',
        updatedAt: '2026-12-29T00:00:00Z',
      },
    ];
    expect(
      detectNewBudgetThresholdCrossings(next75, next90, ws.budgets, ws.categories, '2026-12')
    ).toHaveLength(0);

    // Crossing 100% triggers threshold 100
    const next105 = [
      ...next90,
      {
        id: 't4',
        type: 'expense' as const,
        amount: 600, // 4200 / 4000 = 105%
        date: '2026-12-29',
        categoryId: 'cat-food',
        description: '',
        bookId: 'book-default',
        createdAt: '2026-12-29T00:00:00Z',
        updatedAt: '2026-12-29T00:00:00Z',
      },
    ];
    const c2 = detectNewBudgetThresholdCrossings(next90, next105, ws.budgets, ws.categories, '2026-12');
    expect(c2).toHaveLength(1);
    expect(c2[0].threshold).toBe(100);
  });

  it('persists NotificationSettings and preserves backward compatibility in WorkspaceSnapshotSchema', () => {
    const saved = NotificationSettingsRepository.updateSettings({
      billLeadDays: [0, 7, 3, 3],
      hideAmountsOnLockScreen: true,
    });
    expect(saved.billLeadDays).toEqual([7, 3, 0]);
    expect(saved.hideAmountsOnLockScreen).toBe(true);
    expect(NotificationSettingsRepository.getSettings().hideAmountsOnLockScreen).toBe(true);

    const bangkokDate = getBangkokDateString(new Date('2026-12-29T18:30:00Z'));
    // 18:30 UTC + 7h = 01:30 next day (2026-12-30) in Bangkok!
    expect(bangkokDate).toBe('2026-12-30');

    const snapshotCheck = WorkspaceSnapshotSchema.safeParse({
      categories: [],
      transactions: [],
      budgets: [],
      savingsGoals: [],
      debts: [],
      plannerTasks: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 0,
        preset: '50_30_20',
        needsPercentage: 50,
        debtPercentage: 0,
        wantsPercentage: 30,
        savingsPercentage: 20,
      },
      sensorySettings: { soundEnabled: true, hapticEnabled: true, tiltEnabled: true, volume: 0.5 },
      notificationSettings: saved,
      theme: 'light',
    });
    expect(snapshotCheck.success).toBe(true);
  });
});
