import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_PLANNER_JOURNAL_STATE,
  MAX_MONTH_STICKERS,
  MAX_PLACED_STICKERS_PER_DAY,
  MOCHI_STICKER_IDS,
  MochiStickerIdSchema,
  PLACED_STICKER_BOUNDS,
  PlannedCashflowItem,
  PlannerTask,
  getDefaultStickerSlot,
} from '../../src/types/planner';
import { PlannerJournalRepository } from '../../src/services/storage/PlannerJournalRepository';
import { StorageService } from '../../src/services/storage/StorageService';
import { IcsExportService } from '../../src/services/planner/IcsExportService';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { STORAGE_KEYS } from '../../src/constants/storageKeys';
import { MOCHI_STICKER_LIST, MOCHI_STICKER_META } from '../../src/components/planner/MochiStickers';

describe('Mochi Planner Data Layer — PlannerJournalRepository', () => {
  beforeEach(() => {
    StorageService.clear();
  });

  it('should return default state when empty or corrupted in localStorage', () => {
    expect(PlannerJournalRepository.getState()).toEqual(DEFAULT_PLANNER_JOURNAL_STATE);
    expect(MOCHI_STICKER_IDS).toHaveLength(64);
    expect(MOCHI_STICKER_LIST).toHaveLength(64);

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

  it('should provide non-overlapping default sticker slots within valid bounds', () => {
    const slots = Array.from({ length: MAX_PLACED_STICKERS_PER_DAY }, (_, i) =>
      getDefaultStickerSlot(i)
    );
    const coordKeys = new Set<string>();

    for (const slot of slots) {
      expect(slot.x).toBeGreaterThanOrEqual(PLACED_STICKER_BOUNDS.MIN_X);
      expect(slot.x).toBeLessThanOrEqual(PLACED_STICKER_BOUNDS.MAX_X);
      expect(slot.y).toBeGreaterThanOrEqual(PLACED_STICKER_BOUNDS.MIN_Y);
      expect(slot.y).toBeLessThanOrEqual(PLACED_STICKER_BOUNDS.MAX_Y);
      expect(slot.scale).toBeGreaterThanOrEqual(PLACED_STICKER_BOUNDS.MIN_SCALE);
      expect(slot.scale).toBeLessThanOrEqual(PLACED_STICKER_BOUNDS.MAX_SCALE);
      expect(slot.rotation).toBeGreaterThanOrEqual(PLACED_STICKER_BOUNDS.MIN_ROTATION);
      expect(slot.rotation).toBeLessThanOrEqual(PLACED_STICKER_BOUNDS.MAX_ROTATION);
      coordKeys.add(`${slot.x},${slot.y}`);
    }

    // All 8 slots occupy distinct positions and wrap safely
    expect(coordKeys.size).toBe(MAX_PLACED_STICKERS_PER_DAY);
    expect(getDefaultStickerSlot(8)).toEqual(slots[0]);
    expect(getDefaultStickerSlot(-3)).toEqual(slots[0]);

    // Mutating returned object must not affect subsequent calls
    slots[0].x = 1;
    expect(getDefaultStickerSlot(0).x).not.toBe(1);
  });

  it('should add placed stickers with defaults, clamping, duplicate support, max 8 cap, and legacy dayStickers sync', () => {
    const date = '2026-12-18';

    // Default slot placement
    const res1 = PlannerJournalRepository.addPlacedSticker(date, 'mochi_bear');
    expect(res1.success).toBe(true);
    if (!res1.success) return;
    const first = res1.data.placedStickers[date][0];
    expect(first.instanceId).toBeTruthy();
    expect(first.stickerId).toBe('mochi_bear');
    expect({ x: first.x, y: first.y, scale: first.scale, rotation: first.rotation }).toEqual(
      getDefaultStickerSlot(0)
    );
    expect(res1.data.dayStickers[date]).toEqual(['mochi_bear']);

    // Custom initial values clamped safely + duplicate stickerId allowed
    const res2 = PlannerJournalRepository.addPlacedSticker(date, 'mochi_bear', {
      x: -20,
      y: 145,
      scale: 9.9,
      rotation: -270,
    });
    expect(res2.success).toBe(true);
    if (!res2.success) return;
    const second = res2.data.placedStickers[date][1];
    expect(second.instanceId).not.toBe(first.instanceId);
    expect(second.x).toBe(-5);
    expect(second.y).toBe(105);
    expect(second.scale).toBe(5);
    expect(second.rotation).toBe(-180);
    // Legacy dayStickers stays unique
    expect(res2.data.dayStickers[date]).toEqual(['mochi_bear']);

    // Add 6 more unique stickers to hit MAX_PLACED_STICKERS_PER_DAY = 8
    const extraIds = ['sparkle', 'pink_heart', 'cake', 'cherry', 'coffee_invalid', 'gift', 'paw', 'cloud'] as const;
    // Reject invalid stickerId cleanly
    expect(
      PlannerJournalRepository.addPlacedSticker(date, extraIds[4] as never).success
    ).toBe(false);
    // Reject invalid date cleanly
    expect(PlannerJournalRepository.addPlacedSticker('2026-02-30', 'sparkle').success).toBe(false);

    expect(PlannerJournalRepository.addPlacedSticker(date, 'sparkle').success).toBe(true);
    expect(PlannerJournalRepository.addPlacedSticker(date, 'pink_heart').success).toBe(true);
    expect(PlannerJournalRepository.addPlacedSticker(date, 'cake').success).toBe(true);
    expect(PlannerJournalRepository.addPlacedSticker(date, 'cherry').success).toBe(true);
    expect(PlannerJournalRepository.addPlacedSticker(date, 'gift').success).toBe(true);
    expect(PlannerJournalRepository.addPlacedSticker(date, 'paw').success).toBe(true);

    const stateAtMax = PlannerJournalRepository.getState();
    expect(stateAtMax.placedStickers[date]).toHaveLength(MAX_PLACED_STICKERS_PER_DAY);
    // Legacy dayStickers stays capped at 4 unique IDs
    expect(stateAtMax.dayStickers[date]).toEqual(['mochi_bear', 'sparkle', 'pink_heart', 'cake']);

    // 9th sticker rejected cleanly
    const ninth = PlannerJournalRepository.addPlacedSticker(date, 'cloud');
    expect(ninth.success).toBe(false);
    expect(PlannerJournalRepository.getState().placedStickers[date]).toHaveLength(
      MAX_PLACED_STICKERS_PER_DAY
    );

    // clearDayStickers wipes both placedStickers and dayStickers for that date
    const cleared = PlannerJournalRepository.clearDayStickers(date);
    expect(cleared.success).toBe(true);
    expect(PlannerJournalRepository.getState().placedStickers[date]).toBeUndefined();
    expect(PlannerJournalRepository.getState().dayStickers[date]).toBeUndefined();
  });

  it('should update placed sticker transform with x/y/scale/rotation clamping and preserve untouched fields', () => {
    const date = '2026-12-20';
    const addRes = PlannerJournalRepository.addPlacedSticker(date, 'ribbon_bow', {
      x: 50,
      y: 50,
      scale: 1.2,
      rotation: 15,
    });
    expect(addRes.success).toBe(true);
    if (!addRes.success) return;
    const id = addRes.data.placedStickers[date][0].instanceId;

    // Partial update preserves scale and rotation
    const moveRes = PlannerJournalRepository.updatePlacedSticker(date, id, { x: 25.556, y: 80.123 });
    expect(moveRes.success).toBe(true);
    if (!moveRes.success) return;
    expect(moveRes.data.placedStickers[date][0]).toEqual({
      instanceId: id,
      stickerId: 'ribbon_bow',
      x: 25.56,
      y: 80.12,
      scale: 1.2,
      rotation: 15,
    });

    // Clamp below minimums
    const minRes = PlannerJournalRepository.updatePlacedSticker(date, id, {
      x: -50,
      y: -10,
      scale: 0.1,
      rotation: -360,
    });
    expect(minRes.success).toBe(true);
    if (minRes.success) {
      expect(minRes.data.placedStickers[date][0]).toMatchObject({
        x: -5,
        y: -5,
        scale: 0.35,
        rotation: -180,
      });
    }

    // Clamp above maximums
    const maxRes = PlannerJournalRepository.updatePlacedSticker(date, id, {
      x: 250,
      y: 999,
      scale: 8.5,
      rotation: 540,
    });
    expect(maxRes.success).toBe(true);
    if (maxRes.success) {
      expect(maxRes.data.placedStickers[date][0]).toMatchObject({
        x: 105,
        y: 105,
        scale: 5,
        rotation: 180,
      });
    }

    // Non-finite patch falls back safely to previous value
    const nanRes = PlannerJournalRepository.updatePlacedSticker(date, id, {
      x: Number.NaN,
      scale: Number.POSITIVE_INFINITY,
    });
    expect(nanRes.success).toBe(true);
    if (nanRes.success) {
      expect(nanRes.data.placedStickers[date][0]).toMatchObject({
        x: 105,
        scale: 5,
      });
    }

    // Missing instanceId returns NOT_FOUND
    const missing = PlannerJournalRepository.updatePlacedSticker(date, 'no-such-id', { x: 10 });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.code).toBe('NOT_FOUND');
    }
  });

  it('should remove a single placed sticker instance and clean up empty dates', () => {
    const date = '2026-12-21';
    const r1 = PlannerJournalRepository.addPlacedSticker(date, 'pink_heart', { x: 20, y: 20 });
    const r2 = PlannerJournalRepository.addPlacedSticker(date, 'pink_heart', { x: 80, y: 80 });
    const r3 = PlannerJournalRepository.addPlacedSticker(date, 'sparkle', { x: 50, y: 50 });
    expect(r1.success && r2.success && r3.success).toBe(true);
    if (!r3.success) return;

    const [first, second, third] = r3.data.placedStickers[date];

    // Remove first pink_heart: second pink_heart and sparkle remain, dayStickers still has both IDs
    const del1 = PlannerJournalRepository.removePlacedSticker(date, first.instanceId);
    expect(del1.success).toBe(true);
    if (del1.success) {
      expect(del1.data.placedStickers[date].map((s) => s.instanceId)).toEqual([
        second.instanceId,
        third.instanceId,
      ]);
      expect(del1.data.dayStickers[date]).toEqual(['pink_heart', 'sparkle']);
    }

    // Remove second pink_heart: only sparkle remains
    const del2 = PlannerJournalRepository.removePlacedSticker(date, second.instanceId);
    expect(del2.success).toBe(true);
    if (del2.success) {
      expect(del2.data.dayStickers[date]).toEqual(['sparkle']);
    }

    // Remove last sticker: both placedStickers[date] and dayStickers[date] removed cleanly
    const del3 = PlannerJournalRepository.removePlacedSticker(date, third.instanceId);
    expect(del3.success).toBe(true);
    if (del3.success) {
      expect(del3.data.placedStickers[date]).toBeUndefined();
      expect(del3.data.dayStickers[date]).toBeUndefined();
    }

    // Removing missing ID returns NOT_FOUND
    const missing = PlannerJournalRepository.removePlacedSticker(date, 'missing-sticker');
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.code).toBe('NOT_FOUND');
    }
  });

  it('should move placed stickers between dates, clamp nextPos, enforce destination cap, and sync dayStickers', () => {
    const fromDate = '2026-12-22';
    const toDate = '2026-12-23';

    const added = PlannerJournalRepository.addPlacedSticker(fromDate, 'mochi_coffee', {
      x: 35,
      y: 45,
      scale: 1.65,
      rotation: -28,
    });
    expect(added.success).toBe(true);
    if (!added.success) return;
    const stickerId = added.data.placedStickers[fromDate][0].instanceId;

    // Move to another date with nextPos (clamped)
    const moved = PlannerJournalRepository.movePlacedStickerToDate(fromDate, toDate, stickerId, {
      x: 120,
      y: -15,
    });
    expect(moved.success).toBe(true);
    if (!moved.success) return;

    expect(moved.data.placedStickers[fromDate]).toBeUndefined();
    expect(moved.data.dayStickers[fromDate]).toBeUndefined();
    expect(moved.data.placedStickers[toDate]).toEqual([
      {
        instanceId: stickerId,
        stickerId: 'mochi_coffee',
        x: 105,
        y: -5,
        scale: 1.65,
        rotation: -28,
      },
    ]);
    expect(moved.data.dayStickers[toDate]).toEqual(['mochi_coffee']);

    // Same-date move updates position without duplicating
    const repositioned = PlannerJournalRepository.movePlacedStickerToDate(
      toDate,
      toDate,
      stickerId,
      { x: 64, y: 36 }
    );
    expect(repositioned.success).toBe(true);
    if (repositioned.success) {
      expect(repositioned.data.placedStickers[toDate]).toHaveLength(1);
      expect(repositioned.data.placedStickers[toDate][0]).toMatchObject({ x: 64, y: 36 });
    }

    // Fill destination date to max 8 and verify moving into full date is rejected
    const fullDate = '2026-12-24';
    for (let i = 0; i < MAX_PLACED_STICKERS_PER_DAY; i++) {
      expect(PlannerJournalRepository.addPlacedSticker(fullDate, 'sparkle').success).toBe(true);
    }
    const blocked = PlannerJournalRepository.movePlacedStickerToDate(toDate, fullDate, stickerId);
    expect(blocked.success).toBe(false);
    // Original sticker remains untouched on toDate
    expect(PlannerJournalRepository.getState().placedStickers[toDate]).toHaveLength(1);
    expect(PlannerJournalRepository.getState().placedStickers[fullDate]).toHaveLength(
      MAX_PLACED_STICKERS_PER_DAY
    );

    // Missing source sticker returns NOT_FOUND
    const missing = PlannerJournalRepository.movePlacedStickerToDate(
      toDate,
      fromDate,
      'missing-instance'
    );
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.code).toBe('NOT_FOUND');
    }
  });

  it('should auto-migrate legacy dayStickers into placedStickers on getState() and support edits/deletes without resurrection', () => {
    const legacyDate = '2026-12-18';
    StorageService.setItem(STORAGE_KEYS.PLANNER_JOURNAL, {
      weekStartsOnMonday: true,
      monthlyNotes: {},
      dayStickers: {
        [legacyDate]: ['mochi_bear', 'piggy_bank'],
      },
    });

    const firstRead = PlannerJournalRepository.getState();
    const secondRead = PlannerJournalRepository.getState();

    // Deterministic migration across repeated reads
    expect(firstRead.placedStickers[legacyDate]).toHaveLength(2);
    expect(secondRead.placedStickers[legacyDate]).toEqual(firstRead.placedStickers[legacyDate]);
    expect(firstRead.placedStickers[legacyDate][0]).toMatchObject({
      stickerId: 'mochi_bear',
      ...getDefaultStickerSlot(0),
    });
    expect(firstRead.placedStickers[legacyDate][1]).toMatchObject({
      stickerId: 'piggy_bank',
      ...getDefaultStickerSlot(1),
    });

    // Migrated sticker can be dragged/resized/rotated immediately
    const migratedId0 = firstRead.placedStickers[legacyDate][0].instanceId;
    const migratedId1 = firstRead.placedStickers[legacyDate][1].instanceId;
    const updated = PlannerJournalRepository.updatePlacedSticker(legacyDate, migratedId0, {
      x: 42,
      y: 58,
      scale: 1.5,
      rotation: 22,
    });
    expect(updated.success).toBe(true);
    if (updated.success) {
      expect(updated.data.placedStickers[legacyDate][0]).toMatchObject({
        instanceId: migratedId0,
        x: 42,
        y: 58,
        scale: 1.5,
        rotation: 22,
      });
    }

    // Deleting all migrated stickers does NOT resurrect them on next getState()
    expect(PlannerJournalRepository.removePlacedSticker(legacyDate, migratedId0).success).toBe(true);
    expect(PlannerJournalRepository.removePlacedSticker(legacyDate, migratedId1).success).toBe(true);
    expect(PlannerJournalRepository.getState().placedStickers[legacyDate]).toBeUndefined();
    expect(PlannerJournalRepository.getState().dayStickers[legacyDate]).toBeUndefined();
  });

  it('should accept all 10 Christmas sticker IDs and support page-wide monthStickers CRUD (scale 5.0, -5..105 bounds, max 24)', () => {
    const christmasIds = [
      'xmas_tree',
      'xmas_santa',
      'xmas_snowman',
      'xmas_reindeer',
      'xmas_stocking',
      'xmas_gingerbread',
      'xmas_wreath',
      'xmas_snowflake',
      'xmas_candy_cane',
      'xmas_ornament',
    ] as const;

    for (const id of christmasIds) {
      expect(MochiStickerIdSchema.safeParse(id).success).toBe(true);
    }

    const month = '2026-12';
    // Add a giant page-wide Christmas tree with scale 5.0 and negative edge bleed (-5..105)
    const addRes = PlannerJournalRepository.addMonthSticker(month, 'xmas_tree', {
      x: -5,
      y: 105,
      scale: 5.0,
      rotation: -12,
    });
    expect(addRes.success).toBe(true);
    if (!addRes.success) return;
    const tree = addRes.data.monthStickers[month][0];
    expect(tree).toMatchObject({
      stickerId: 'xmas_tree',
      x: -5,
      y: 105,
      scale: 5,
      rotation: -12,
    });

    // Update scale/pos with clamping
    const updateRes = PlannerJournalRepository.updateMonthSticker(month, tree.instanceId, {
      x: 50,
      y: 50,
      scale: 9.9,
      rotation: 200,
    });
    expect(updateRes.success).toBe(true);
    if (updateRes.success) {
      expect(updateRes.data.monthStickers[month][0]).toMatchObject({
        x: 50,
        y: 50,
        scale: 5,
        rotation: 180,
      });
    }

    // Invalid month rejected
    expect(PlannerJournalRepository.addMonthSticker('2026-13', 'xmas_santa').success).toBe(false);
    expect(
      PlannerJournalRepository.updateMonthSticker(month, 'missing-id', { scale: 2 }).success
    ).toBe(false);

    // Fill up to MAX_MONTH_STICKERS = 24
    for (let i = 1; i < MAX_MONTH_STICKERS; i++) {
      const id = christmasIds[i % christmasIds.length];
      expect(PlannerJournalRepository.addMonthSticker(month, id).success).toBe(true);
    }
    expect(PlannerJournalRepository.getState().monthStickers[month]).toHaveLength(
      MAX_MONTH_STICKERS
    );

    // 25th rejected cleanly
    expect(PlannerJournalRepository.addMonthSticker(month, 'xmas_ornament').success).toBe(false);

    // Remove single month sticker
    const removeRes = PlannerJournalRepository.removeMonthSticker(month, tree.instanceId);
    expect(removeRes.success).toBe(true);
    expect(PlannerJournalRepository.getState().monthStickers[month]).toHaveLength(
      MAX_MONTH_STICKERS - 1
    );

    // Clear month stickers
    const clearRes = PlannerJournalRepository.clearMonthStickers(month);
    expect(clearRes.success).toBe(true);
    expect(PlannerJournalRepository.getState().monthStickers[month]).toBeUndefined();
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
    expect(ics).toContain('PRODID:-//TT Finance//Planner//TH\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
    expect(ics).toContain('X-WR-CALNAME:TT Finance Planner - ธันวาคม 2026\r\n');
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
    expect(ics).toContain('X-WR-CALNAME:TT Finance Planner\r\n');
    expect(ics).not.toContain('Mochi');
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
    PlannerJournalRepository.addPlacedSticker('2026-12-25', 'gift', {
      x: 68.5,
      y: 42.25,
      scale: 1.75,
      rotation: -24.5,
    });
    PlannerJournalRepository.addMonthSticker('2026-12', 'xmas_santa', {
      x: 88,
      y: 12,
      scale: 3.5,
      rotation: 8,
    });

    const expectedJournal = PlannerJournalRepository.getState();
    expect(expectedJournal.placedStickers['2026-12-25']).toHaveLength(1);
    expect(expectedJournal.placedStickers['2026-12-25'][0]).toMatchObject({
      stickerId: 'gift',
      x: 68.5,
      y: 42.25,
      scale: 1.75,
      rotation: -24.5,
    });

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
          placedStickers: {},
          monthStickers: {},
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

    // With legacy plannerJournal (no placedStickers -> defaults to {})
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
    if (withJournal.success) {
      expect(withJournal.data.plannerJournal?.placedStickers).toEqual({});
      expect(withJournal.data.plannerJournal?.monthStickers).toEqual({});
    }

    // With placedStickers and page-wide monthStickers preserving exact x/y/scale/rotation
    const withPlaced = WorkspaceSnapshotSchema.safeParse({
      ...baseSnapshot,
      plannerJournal: {
        weekStartsOnMonday: true,
        monthlyNotes: {},
        dayStickers: { '2026-12-18': ['mochi_bear'] },
        placedStickers: {
          '2026-12-18': [
            {
              instanceId: 'stk-1',
              stickerId: 'mochi_bear',
              x: 72.5,
              y: 33.25,
              scale: 1.85,
              rotation: -14.5,
            },
          ],
        },
        monthStickers: {
          '2026-12': [
            {
              instanceId: 'mstk-1',
              stickerId: 'xmas_wreath',
              x: -5,
              y: 105,
              scale: 5,
              rotation: 15,
            },
          ],
        },
      },
    });
    expect(withPlaced.success).toBe(true);
    if (withPlaced.success) {
      expect(withPlaced.data.plannerJournal?.placedStickers['2026-12-18'][0]).toEqual({
        instanceId: 'stk-1',
        stickerId: 'mochi_bear',
        x: 72.5,
        y: 33.25,
        scale: 1.85,
        rotation: -14.5,
      });
      expect(withPlaced.data.plannerJournal?.monthStickers['2026-12'][0]).toEqual({
        instanceId: 'mstk-1',
        stickerId: 'xmas_wreath',
        x: -5,
        y: 105,
        scale: 5,
        rotation: 15,
      });
    }

    // Out-of-bounds placedSticker values rejected by WorkspaceSnapshotSchema
    const withInvalidPlaced = WorkspaceSnapshotSchema.safeParse({
      ...baseSnapshot,
      plannerJournal: {
        weekStartsOnMonday: true,
        monthlyNotes: {},
        dayStickers: {},
        placedStickers: {
          '2026-12-18': [
            {
              instanceId: 'stk-bad',
              stickerId: 'mochi_bear',
              x: 150,
              y: 50,
              scale: 6.5,
              rotation: 360,
            },
          ],
        },
      },
    });
    expect(withInvalidPlaced.success).toBe(false);
  });

  it('should validate metadata and support placing stickers from all 5 new themed packs', () => {
    for (const id of MOCHI_STICKER_IDS) {
      expect(MochiStickerIdSchema.safeParse(id).success).toBe(true);
      const meta = MOCHI_STICKER_META[id];
      expect(meta).toBeDefined();
      expect(meta.label.trim().length).toBeGreaterThan(0);
      expect(meta.labelEn.trim().length).toBeGreaterThan(0);
    }

    const newPackSamples = [
      'pet_cat',
      'cafe_matcha',
      'fin_payday',
      'plan_washi_pink',
      'fest_sakura',
    ] as const;

    for (const stickerId of newPackSamples) {
      const res = PlannerJournalRepository.addPlacedSticker('2026-12-29', stickerId, {
        x: 50,
        y: 50,
        scale: 1,
        rotation: 0,
      });
      expect(res.success).toBe(true);
    }

    const placed = PlannerJournalRepository.getState().placedStickers['2026-12-29'] ?? [];
    expect(placed.map((s) => s.stickerId)).toEqual([...newPackSamples]);
  });
});
