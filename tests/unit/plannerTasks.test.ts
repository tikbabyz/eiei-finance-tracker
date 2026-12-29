import { describe, it, expect, beforeEach } from 'vitest';
import { PlannerTaskRepository } from '../../src/services/storage/PlannerTaskRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { CashflowPlannerEngine } from '../../src/services/analytics/CashflowPlannerEngine';

describe('PlannerTaskRepository', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('should create tasks and sort by date, time, and priority (high > medium > low)', () => {
    PlannerTaskRepository.create({
      title: 'งานลำดับต่ำ (ไม่มีเวลา)',
      date: '2026-10-15',
      priority: 'low',
      lifeCategory: 'personal',
    });
    PlannerTaskRepository.create({
      title: 'งานสำคัญ (ไม่มีเวลา)',
      date: '2026-10-15',
      priority: 'high',
      lifeCategory: 'work',
    });
    PlannerTaskRepository.create({
      title: 'ประชุมเช้า',
      date: '2026-10-15',
      time: '09:00',
      priority: 'medium',
      lifeCategory: 'work',
    });
    PlannerTaskRepository.create({
      title: 'นัดหมอวันก่อนหน้า',
      date: '2026-10-14',
      time: '16:30',
      priority: 'high',
      lifeCategory: 'health',
      estimatedCost: 1200.5,
    });

    const all = PlannerTaskRepository.getAll();
    expect(all.map((t) => t.title)).toEqual([
      'นัดหมอวันก่อนหน้า',
      'ประชุมเช้า',
      'งานสำคัญ (ไม่มีเวลา)',
      'งานลำดับต่ำ (ไม่มีเวลา)',
    ]);

    expect(PlannerTaskRepository.getByDate('2026-10-15')).toHaveLength(3);
    expect(PlannerTaskRepository.getByMonth('2026-10')).toHaveLength(4);
    expect(PlannerTaskRepository.getByMonth('2026-11')).toHaveLength(0);
  });

  it('should support toggleComplete, moveToDate, linkTransaction, and nullable field clearing', () => {
    const created = PlannerTaskRepository.create({
      title: 'จ่ายค่าประกันรถยนต์',
      date: '2026-10-20',
      time: '10:30',
      lifeCategory: 'finance',
      priority: 'high',
      estimatedCost: 8500,
      notes: 'โอนผ่านแอปธนาคาร',
    });

    expect(created.success).toBe(true);
    if (!created.success) return;
    const id = created.data.id;

    // Move to valid date
    const moved = PlannerTaskRepository.moveToDate(id, '2026-10-22');
    expect(moved.success).toBe(true);
    if (moved.success) expect(moved.data.date).toBe('2026-10-22');

    // Reject invalid calendar date
    expect(PlannerTaskRepository.moveToDate(id, '2026-02-29').success).toBe(false);

    // Link transaction with markCompleted = true
    const linked = PlannerTaskRepository.linkTransaction(id, 'tx-uuid-123', true);
    expect(linked.success).toBe(true);
    if (linked.success) {
      expect(linked.data.linkedTransactionId).toBe('tx-uuid-123');
      expect(linked.data.isCompleted).toBe(true);
    }

    // Toggle back to incomplete
    const toggled = PlannerTaskRepository.toggleComplete(id);
    expect(toggled.success).toBe(true);
    if (toggled.success) expect(toggled.data.isCompleted).toBe(false);

    // Clear nullable optional fields
    const cleared = PlannerTaskRepository.update(id, {
      time: null,
      estimatedCost: null,
      notes: null,
      linkedTransactionId: null,
    });
    expect(cleared.success).toBe(true);
    if (cleared.success) {
      expect(cleared.data.time).toBeUndefined();
      expect(cleared.data.estimatedCost).toBeUndefined();
      expect(cleared.data.notes).toBeUndefined();
      expect(cleared.data.linkedTransactionId).toBeUndefined();
    }
  });

  it('should reject invalid task payloads cleanly', () => {
    expect(
      PlannerTaskRepository.create({
        title: '   ',
        date: '2026-10-15',
      }).success
    ).toBe(false);

    expect(
      PlannerTaskRepository.create({
        title: 'เวลาผิดรูปแบบ',
        date: '2026-10-15',
        time: '25:00',
      }).success
    ).toBe(false);

    expect(
      PlannerTaskRepository.create({
        title: 'วันที่ไม่มีจริง',
        date: '2026-04-31',
      }).success
    ).toBe(false);

    expect(
      PlannerTaskRepository.create({
        title: 'ค่าใช้จ่ายติดลบ',
        date: '2026-10-15',
        estimatedCost: -100,
      }).success
    ).toBe(false);
  });

  it('should persist planned income tasks (flowType = income) and surface them as plannedInflow in CashflowPlannerEngine', () => {
    const incomeRes = PlannerTaskRepository.create({
      title: 'ลูกค้าโอนค่าจ้างฟรีแลนซ์',
      date: '2026-12-20',
      lifeCategory: 'work',
      priority: 'high',
      flowType: 'income',
      estimatedCost: 5500,
      linkedCategoryId: 'cat-inc-business',
    });

    expect(incomeRes.success).toBe(true);
    if (!incomeRes.success) return;
    expect(incomeRes.data.flowType).toBe('income');
    expect(incomeRes.data.estimatedCost).toBe(5500);

    const cal = CashflowPlannerEngine.buildMonthlyCashflowCalendar('2026-12', {
      transactions: [],
      recurringTransactions: [],
      debts: [],
      plannerTasks: PlannerTaskRepository.getAll(),
      todayStr: '2026-12-15',
    });

    const day20 = cal.days[19];
    expect(day20.plannedInflow).toBe(5500);
    expect(day20.plannedOutflow).toBe(0);
    const taskItem = cal.items.find((i) => i.sourceId === incomeRes.data.id);
    expect(taskItem?.direction).toBe('inflow');
    expect(cal.safeToSpend.upcomingPlannedTaskCosts).toBe(0);
    expect(cal.safeToSpend.expectedRemainingIncome).toBe(5500);
  });
});
