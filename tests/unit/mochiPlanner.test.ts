import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_PLANNER_JOURNAL_STATE,
  MOCHI_STICKER_IDS,
  PlannedCashflowItem,
  PlannerTask,
} from '../../src/types/planner';
import { PlannerJournalRepository } from '../../src/services/storage/PlannerJournalRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { IcsExportService } from '../../src/services/planner/IcsExportService';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';

describe('Mochi Planner Data Layer — PlannerJournalRepository', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('should return default state when empty or corrupted in localStorage', () => {
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);
    expect(MOCHI_STICKER_IDS).toHaveLength(24);

    // Corrupted JSON
    StorageService.setRawItem(STORAGE_KEYS.PLANNER_JOURNAL, '{not-valid-json');
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);

    // Invalid schema (e.g. > 4 stickers or unknown sticker)
    StorageService.setItem(STORAGE_KEYS.PLANNER_JOURNAL, {
      weekStartsOnMonday: 'yes',
      monthlyNotes: {},
      dayStickers: { '2026-12-18': ['unknown_sticker'] },
    });
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);
  });

  it('should support Mon/Sun week start toggle and storage usage breakdown tracking', () => {
    expect(PlannerJournalRepository.getState().weekStartsOnMonday).toBe(true);

    const sunRes = PlannerJournalRepository.setWeekStartsOnMonday(false);
    expect(sunRes.success).toBe(true);
    expect(PlannerJournalRepository.getState().weekStartsOnMonday).toBe(false);

    const monRes = PlannerJournalRepository.setWeekStartsOnMonday(true);
    expect(monRes.success).toBe(true);
    expect(PlannerJournalRepository.getState().weekStartsOnMonday).toBe(true);

    const breakdown = StorageService.getKeyUsageBreakdown();
    const journalEntry = breakdown.find((entry) => entry.key === STORAGE_KEYS.PLANNER_JOURNAL);
    expect(journalEntry).toBeDefined();
    expect(journalEntry?.bytes).toBeGreaterThan(0);
  });

  it('should support monthly note memo & quote updates with validation', () => {
    const res1 = PlannerJournalRepository.updateMonthNote('2026-12', {
      memo: 'เดือนนี้เน้นประหยัดและเคลียร์หนี้บัตร',
      quote: 'Small steps every day build big wealth.',
    });
    expect(res1.success).toBe(true);
    if (!res1.success) return;

    expect(res1.data.monthlyNotes['2026-12'].memo).toBe('เดือนนี้เน้นประหยัดและเคลียร์หนี้บัตร');
    expect(res1.data.monthlyNotes['2026-12'].quote).toBe('Small steps every day build big wealth.');

    // Partial patch keeps quote intact
    const res2 = PlannerJournalRepository.updateMonthNote('2026-12', {
      memo: 'อัปเดตบันทึกเดือนธันวาคม',
    });
    expect(res2.success).toBe(true);
    if (res2.success) {
      expect(res2.data.monthlyNotes['2026-12'].memo).toBe('อัปเดตบันทึกเดือนธันวาคม');
      expect(res2.data.monthlyNotes['2026-12'].quote).toBe('Small steps every day build big wealth.');
    }

    // Invalid month format rejected
    expect(PlannerJournalRepository.updateMonthNote('2026-13', { memo: 'bad' }).success).toBe(false);
    // Over-limit memo (>1000) and quote (>240) rejected
    expect(
      PlannerJournalRepository.updateMonthNote('2026-12', { memo: 'a'.repeat(1001) }).success
    ).toBe(false);
    expect(
      PlannerJournalRepository.updateMonthNote('2026-12', { quote: 'q'.repeat(241) }).success
    ).toBe(false);
  });

  it('should support monthly priorities CRUD (add, toggle, delete) and reject invalid inputs', () => {
    // Reject blank priority
    expect(PlannerJournalRepository.addMonthPriority('2026-12', '   ').success).toBe(false);
    expect(PlannerJournalRepository.addMonthPriority('2026-12', 'x'.repeat(121)).success).toBe(false);

    const added1 = PlannerJournalRepository.addMonthPriority('2026-12', '  ปิดยอดบัตรเครดิต  ');
    expect(added1.success).toBe(true);
    const added2 = PlannerJournalRepository.addMonthPriority('2026-12', 'ออมเงินสำรองฉุกเฉิน');
    expect(added2.success).toBe(true);
    if (!added2.success) return;

    const priorities = added2.data.monthlyNotes['2026-12'].priorities;
    expect(priorities).toHaveLength(2);
    expect(priorities[0].text).toBe('ปิดยอดบัตรเครดิต');
    expect(priorities[0].done).toBe(false);

    // Toggle first priority done -> true -> false
    const toggledOn = PlannerJournalRepository.toggleMonthPriority('2026-12', priorities[0].id);
    expect(toggledOn.success).toBe(true);
    if (toggledOn.success) {
      expect(toggledOn.data.monthlyNotes['2026-12'].priorities[0].done).toBe(true);
    }

    const toggledOff = PlannerJournalRepository.toggleMonthPriority('2026-12', priorities[0].id);
    expect(toggledOff.success).toBe(true);
    if (toggledOff.success) {
      expect(toggledOff.data.monthlyNotes['2026-12'].priorities[0].done).toBe(false);
    }

    // Missing priority ID returns NOT_FOUND
    const missingToggle = PlannerJournalRepository.toggleMonthPriority('2026-12', 'missing-id');
    expect(missingToggle.success).toBe(false);
    if (!missingToggle.success) {
      expect(missingToggle.error.code).toBe('NOT_FOUND');
    }

    // Delete first priority
    const deleted = PlannerJournalRepository.deleteMonthPriority('2026-12', priorities[0].id);
    expect(deleted.success).toBe(true);
    if (deleted.success) {
      expect(deleted.data.monthlyNotes['2026-12'].priorities).toHaveLength(1);
      expect(deleted.data.monthlyNotes['2026-12'].priorities[0].text).toBe('ออมเงินสำรองฉุกเฉิน');
    }
  });

  it('should toggle day stickers (add, remove, enforce max 4 per day), clear, and reset', () => {
    const date = '2026-12-18';
    const otherDate = '2026-12-19';

    expect(PlannerJournalRepository.toggleDaySticker(date, 'mochi_bear').success).toBe(true);
    expect(PlannerJournalRepository.toggleDaySticker(date, 'mochi_coffee').success).toBe(true);
    expect(PlannerJournalRepository.toggleDaySticker(date, 'piggy_bank').success).toBe(true);
    expect(PlannerJournalRepository.toggleDaySticker(date, 'sparkle').success).toBe(true);

    expect(PlannerJournalRepository.getState().dayStickers[date]).toEqual([
      'mochi_bear',
      'mochi_coffee',
      'piggy_bank',
      'sparkle',
    ]);

    // 5th sticker rejected cleanly without altering the 4 existing stickers
    const fifth = PlannerJournalRepository.toggleDaySticker(date, 'pink_heart');
    expect(fifth.success).toBe(false);
    expect(PlannerJournalRepository.getState().dayStickers[date]).toHaveLength(4);

    // Toggling an existing sticker removes it
    const removed = PlannerJournalRepository.toggleDaySticker(date, 'mochi_coffee');
    expect(removed.success).toBe(true);
    expect(PlannerJournalRepository.getState().dayStickers[date]).toEqual([
      'mochi_bear',
      'piggy_bank',
      'sparkle',
    ]);

    // Now a 4th sticker can be added again
    expect(PlannerJournalRepository.toggleDaySticker(date, 'pink_heart').success).toBe(true);
    expect(PlannerJournalRepository.getState().dayStickers[date]).toHaveLength(4);

    // Add sticker on another date, then clear first date only
    expect(PlannerJournalRepository.toggleDaySticker(otherDate, 'coin_star').success).toBe(true);
    const cleared = PlannerJournalRepository.clearDayStickers(date);
    expect(cleared.success).toBe(true);
    expect(PlannerJournalRepository.getState().dayStickers[date]).toBeUndefined();
    expect(PlannerJournalRepository.getState().dayStickers[otherDate]).toEqual(['coin_star']);

    // Invalid date rejected
    expect(PlannerJournalRepository.toggleDaySticker('2026-02-29', 'mochi_bear').success).toBe(false);

    // Reset restores defaults
    PlannerJournalRepository.setWeekStartsOnMonday(false);
    PlannerJournalRepository.updateMonthNote('2026-12', { memo: 'hello' });
    const resetRes = PlannerJournalRepository.reset();
    expect(resetRes.success).toBe(true);
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);
  });
});

describe('Mochi Planner — IcsExportService (RFC-5545)', () => {
  const timedTask: PlannerTask = {
    id: 'task-timed-1',
    title: 'ประชุมวางแผนภาษี, สรุปงบ; ไตรมาส 4\\2026',
    date: '2026-12-18',
    time: '09:30',
    lifeCategory: 'finance',
    priority: 'high',
    isCompleted: false,
    estimatedCost: 1850.5,
    notes: 'เตรียมเอกสารใบเสร็จ\nตรวจสอบค่าลดหย่อน; ส่งฝ่ายบัญชี, ด่วน\\สำคัญ',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const midnightTask: PlannerTask = {
    id: 'task-late-2',
    title: 'สรุปยอดปิดวัน',
    date: '2026-12-31',
    time: '23:30',
    lifeCategory: 'personal',
    priority: 'low',
    isCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const allDayTask: PlannerTask = {
    id: 'task-allday-3',
    title: 'ตรวจสุขภาพประจำปี',
    date: '2026-12-20',
    lifeCategory: 'health',
    priority: 'medium',
    isCompleted: false,
    estimatedCost: 2500,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const calendarItems: PlannedCashflowItem[] = [
    {
      id: 'rec-inc-1',
      sourceId: 'rec-1',
      kind: 'recurring_income',
      title: 'เงินเดือนประจำ',
      date: '2026-12-25',
      amount: 45000,
      direction: 'inflow',
      status: 'upcoming',
      categoryName: 'เงินเดือน',
    },
    {
      id: 'rec-exp-1',
      sourceId: 'rec-2',
      kind: 'recurring_expense',
      title: 'ค่าเน็ตบ้าน',
      date: '2026-12-10',
      amount: 599,
      direction: 'outflow',
      status: 'paid',
      categoryName: 'ค่าสาธารณูปโภค',
    },
    {
      id: 'debt-due-1',
      sourceId: 'debt-1',
      kind: 'debt_due',
      title: 'ผ่อนมือถือ 0%',
      date: '2026-12-15',
      amount: 3000,
      direction: 'outflow',
      status: 'due_today',
      notes: 'งวดที่ 5/10',
    },
    {
      id: 'daily-task-skip',
      sourceId: 'task-timed-1',
      kind: 'daily_task',
      title: 'ไม่ควรถูกสร้างซ้ำจาก calendarItems',
      date: '2026-12-18',
      amount: 1850.5,
      direction: 'outflow',
      status: 'upcoming',
    },
    {
      id: 'actual-tx-skip',
      sourceId: 'tx-1',
      kind: 'actual_transaction',
      title: 'กาแฟเช้า',
      date: '2026-12-18',
      amount: 85,
      direction: 'outflow',
      status: 'paid',
    },
  ];

  it('should generate valid RFC-5545 VCALENDAR with CRLF endings, timed/all-day tasks, commitments, and escaping', () => {
    const ics = IcsExportService.generatePlannerIcs({
      monthLabel: 'ธันวาคม 2026',
      tasks: [timedTask, midnightTask, allDayTask],
      calendarItems,
    });

    // Strict CRLF endings (no bare LF)
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
    expect(ics.replace(/\r\n/g, '')).not.toContain('\r');

    // Valid VCALENDAR headers
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//CPK Finance//Mochi Planner//TH\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
    expect(ics).toContain('X-WR-CALNAME:CPK Finance Mochi Planner - ธันวาคม 2026\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');

    // Exactly 3 tasks + 3 financial commitments = 6 VEVENTs (daily_task & actual_transaction skipped)
    const eventStarts = ics.match(/BEGIN:VEVENT\r\n/g) ?? [];
    const eventEnds = ics.match(/END:VEVENT\r\n/g) ?? [];
    expect(eventStarts).toHaveLength(6);
    expect(eventEnds).toHaveLength(6);
    expect(ics).not.toContain('ไม่ควรถูกสร้างซ้ำจาก calendarItems');
    expect(ics).not.toContain('กาแฟเช้า');

    // Timed task: 1-hour default duration
    expect(ics).toContain('DTSTART:20261218T093000\r\n');
    expect(ics).toContain('DTEND:20261218T103000\r\n');

    // Midnight rollover across year boundary (2026-12-31 23:30 -> 2027-01-01 00:30)
    expect(ics).toContain('DTSTART:20261231T233000\r\n');
    expect(ics).toContain('DTEND:20270101T003000\r\n');

    // All-day task
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261221\r\n');

    // RFC-5545 escaping for comma, semicolon, backslash, and newline
    expect(ics).toContain('SUMMARY:ประชุมวางแผนภาษี\\, สรุปงบ\\; ไตรมาส 4\\\\2026\r\n');
    expect(ics).toContain('ค่าใช้จ่ายประมาณการ: ฿1\\,850.50');
    expect(ics).toContain('บันทึก: เตรียมเอกสารใบเสร็จ\\nตรวจสอบค่าลดหย่อน\\; ส่งฝ่ายบัญชี\\, ด่วน\\\\สำคัญ');

    // Recurring income, recurring expense, and debt due all-day commitments
    expect(ics).toContain('DTSTART;VALUE=DATE:20261225\r\n');
    expect(ics).toContain('เงินเดือนประจำ (+฿45\\,000)');
    expect(ics).toContain('ค่าเน็ตบ้าน (-฿599)');
    expect(ics).toContain('ผ่อนมือถือ 0% (-฿3\\,000)');
    expect(ics).toContain('ครบกำหนดวันนี้');
  });

  it('should emit exact default calendar name when monthLabel is omitted', () => {
    const ics = IcsExportService.generatePlannerIcs({ tasks: [] });
    expect(ics).toContain('X-WR-CALNAME:CPK Finance Mochi Planner\r\n');
    expect(ics).not.toContain('BEGIN:VEVENT');
  });
});

describe('Mochi Planner — Backup v2 Round-Trip, Rollback & Cloud Sync Schema', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  it('should preserve plannerJournal through BackupRestoreService export -> JSON -> restore round-trip', () => {
    PlannerJournalRepository.setWeekStartsOnMonday(false);
    PlannerJournalRepository.updateMonthNote('2026-12', {
      memo: 'วางแผนโบนัสปลายปี',
      quote: 'Stay cozy, stay debt-free.',
    });
    PlannerJournalRepository.addMonthPriority('2026-12', 'ซื้อกองทุน SSF/RMF');
    const stateBefore = PlannerJournalRepository.addMonthPriority('2026-12', 'ออมทริปญี่ปุ่น');
    expect(stateBefore.success).toBe(true);
    if (stateBefore.success) {
      const firstId = stateBefore.data.monthlyNotes['2026-12'].priorities[0].id;
      PlannerJournalRepository.toggleMonthPriority('2026-12', firstId);
    }
    PlannerJournalRepository.toggleDaySticker('2026-12-18', 'mochi_bear');
    PlannerJournalRepository.toggleDaySticker('2026-12-18', 'piggy_bank');
    PlannerJournalRepository.toggleDaySticker('2026-12-25', 'gift');

    const expectedJournal = PlannerJournalRepository.getState();

    const backup = BackupRestoreService.exportBackup();
    expect(backup.plannerJournal).toEqual(expectedJournal);

    const serialized = JSON.stringify(backup);
    const parsed = BackupRestoreService.validateAndParseBackup(serialized);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    // Wipe storage and restore
    StorageService.clear();
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);

    const restoreRes = BackupRestoreService.restoreBackup(parsed.data);
    expect(restoreRes.success).toBe(true);
    if (restoreRes.success) {
      expect(restoreRes.data.hasPlannerJournal).toBe(true);
    }

    expect(PlannerJournalRepository.getState()).toEqual(expectedJournal);
  });

  it('should rollback plannerJournal atomically if backup restore fails midway', () => {
    PlannerJournalRepository.toggleDaySticker('2026-12-01', 'mochi_tea');
    TransactionRepository.create({
      type: 'expense',
      amount: 120,
      date: '2026-12-01',
      categoryId: 'cat-exp-food',
      description: 'มัทฉะลาเต้',
    });

    const incomingBackup = BackupRestoreService.exportBackup(
      [],
      CategoryRepository.getAll(),
      [],
      [],
      {
        plannerJournal: {
          weekStartsOnMonday: false,
          monthlyNotes: {},
          dayStickers: { '2026-12-25': ['cake'] },
        },
      }
    );

    const originalSetItem = StorageService.setItem.bind(StorageService);
    const spy = vi.spyOn(StorageService, 'setItem').mockImplementation((key, value) => {
      if (key === STORAGE_KEYS.PLANNER_JOURNAL) {
        return {
          success: false,
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'Simulated storage quota exceeded on journal',
          },
        };
      }
      return originalSetItem(key, value);
    });

    const restoreRes = BackupRestoreService.restoreBackup(incomingBackup);
    spy.mockRestore();

    expect(restoreRes.success).toBe(false);
    expect(TransactionRepository.getAll()).toHaveLength(1);
    expect(PlannerJournalRepository.getState().dayStickers['2026-12-01']).toEqual(['mochi_tea']);
    expect(PlannerJournalRepository.getState().dayStickers['2026-12-25']).toBeUndefined();
  });

  it('should accept WorkspaceSnapshot with or without optional plannerJournal', () => {
    const baseSnapshot = {
      categories: CategoryRepository.getAll(),
      transactions: [],
      budgets: [],
      savingsGoals: [],
      debts: [],
      plannerTasks: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 35000,
        preset: '50_30_20' as const,
        needsPercentage: 50,
        debtPercentage: 0,
        wantsPercentage: 30,
        savingsPercentage: 20,
      },
      sensorySettings: {
        soundEnabled: true,
        hapticEnabled: true,
        tiltEnabled: true,
        volume: 0.5,
      },
      theme: 'light' as const,
    };

    // Backward-compatible without plannerJournal
    const withoutJournal = WorkspaceSnapshotSchema.safeParse(baseSnapshot);
    expect(withoutJournal.success).toBe(true);

    // With plannerJournal
    const withJournal = WorkspaceSnapshotSchema.safeParse({
      ...baseSnapshot,
      plannerJournal: {
        weekStartsOnMonday: true,
        monthlyNotes: {
          '2026-12': {
            month: '2026-12',
            priorities: [{ id: 'p-1', text: 'เก็บเงิน 10,000', done: false }],
            memo: 'สู้ๆ',
            quote: 'Mochi power',
            updatedAt: '2026-12-18T00:00:00.000Z',
          },
        },
        dayStickers: {
          '2026-12-18': ['mochi_happy', 'sparkle'],
        },
      },
    });
    expect(withJournal.success).toBe(true);
  });
});
