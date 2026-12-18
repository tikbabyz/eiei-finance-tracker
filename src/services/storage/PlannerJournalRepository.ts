import {
  DEFAULT_PLANNER_JOURNAL_STATE,
  MAX_MONTH_STICKERS,
  MAX_PLACED_STICKERS_PER_DAY,
  MAX_STICKERS_PER_DAY,
  MochiPriorityItemSchema,
  MochiStickerId,
  MochiStickerIdSchema,
  MonthlyJournalNote,
  PLACED_STICKER_BOUNDS,
  PlacedSticker,
  PlannerJournalState,
  PlannerJournalStateSchema,
  getDefaultStickerSlot,
} from '../../types/planner';
import { StorageResult } from '../../types/storage';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, isValidCalendarDate, isValidMonthString } from '../../utils/dateUtils';
import { StorageService } from './StorageService';

function cloneDefaultState(): PlannerJournalState {
  return {
    weekStartsOnMonday: DEFAULT_PLANNER_JOURNAL_STATE.weekStartsOnMonday,
    monthlyNotes: {},
    dayStickers: {},
    placedStickers: {},
    monthStickers: {},
  };
}

function clampPlacedNumber(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const raw = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const clamped = Math.min(max, Math.max(min, raw));
  return Math.round(clamped * 100) / 100;
}

function deriveLegacyDayStickers(placed: PlacedSticker[]): MochiStickerId[] {
  const unique: MochiStickerId[] = [];
  for (const item of placed) {
    if (!unique.includes(item.stickerId)) {
      unique.push(item.stickerId);
      if (unique.length >= MAX_STICKERS_PER_DAY) {
        break;
      }
    }
  }
  return unique;
}

function hydratePlacedStickers(state: PlannerJournalState): PlannerJournalState {
  let hydrated: Record<string, PlacedSticker[]> | null = null;

  for (const [date, legacyIds] of Object.entries(state.dayStickers)) {
    if (!legacyIds || legacyIds.length === 0) continue;
    const existingPlaced = state.placedStickers[date];
    if (existingPlaced && existingPlaced.length > 0) continue;

    if (!hydrated) {
      hydrated = { ...state.placedStickers };
    }
    hydrated[date] = legacyIds.slice(0, MAX_PLACED_STICKERS_PER_DAY).map((stickerId, idx) => ({
      instanceId: `legacy-${date}-${idx}-${stickerId}`,
      stickerId,
      ...getDefaultStickerSlot(idx),
    }));
  }

  if (!hydrated) {
    return state;
  }

  return {
    ...state,
    placedStickers: hydrated,
  };
}

function createEmptyMonthNote(month: string, now: string): MonthlyJournalNote {
  return {
    month,
    priorities: [],
    memo: '',
    quote: '',
    updatedAt: now,
  };
}

export class PlannerJournalRepository {
  public static getDefaultState(): PlannerJournalState {
    return cloneDefaultState();
  }

  public static getState(): PlannerJournalState {
    const stored = StorageService.getItem(
      STORAGE_KEYS.PLANNER_JOURNAL,
      PlannerJournalStateSchema
    );
    if (!stored) {
      return cloneDefaultState();
    }
    return hydratePlacedStickers(stored);
  }

  public static saveState(state: PlannerJournalState): StorageResult<PlannerJournalState> {
    const validation = PlannerJournalStateSchema.safeParse(state);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลสมุดบันทึกแพลนเนอร์ไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const saveRes = StorageService.setItem(STORAGE_KEYS.PLANNER_JOURNAL, validation.data);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: validation.data };
  }

  public static setWeekStartsOnMonday(
    weekStartsOnMonday: boolean
  ): StorageResult<PlannerJournalState> {
    const current = this.getState();
    return this.saveState({
      ...current,
      weekStartsOnMonday: Boolean(weekStartsOnMonday),
    });
  }

  public static updateMonthNote(
    month: string,
    patch: { memo?: string; quote?: string }
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const current = this.getState();
    const now = new Date().toISOString();
    const existing = current.monthlyNotes[month] ?? createEmptyMonthNote(month, now);

    const updatedNote: MonthlyJournalNote = {
      ...existing,
      month,
      memo: patch.memo !== undefined ? patch.memo : existing.memo,
      quote: patch.quote !== undefined ? patch.quote : existing.quote,
      updatedAt: now,
    };

    return this.saveState({
      ...current,
      monthlyNotes: {
        ...current.monthlyNotes,
        [month]: updatedNote,
      },
    });
  }

  public static addMonthPriority(
    month: string,
    text: string
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const itemValidation = MochiPriorityItemSchema.safeParse({
      id: generateId(),
      text,
      done: false,
    });
    if (!itemValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'กรุณาระบุข้อความเป้าหมายสำคัญ (1-120 ตัวอักษร)',
          details: itemValidation.error.issues,
        },
      };
    }

    const current = this.getState();
    const now = new Date().toISOString();
    const existing = current.monthlyNotes[month] ?? createEmptyMonthNote(month, now);

    const updatedNote: MonthlyJournalNote = {
      ...existing,
      month,
      priorities: [...existing.priorities, itemValidation.data],
      updatedAt: now,
    };

    return this.saveState({
      ...current,
      monthlyNotes: {
        ...current.monthlyNotes,
        [month]: updatedNote,
      },
    });
  }

  public static toggleMonthPriority(
    month: string,
    priorityId: string
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const current = this.getState();
    const existing = current.monthlyNotes[month];
    if (!existing) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบเป้าหมายสำคัญที่ต้องการเปลี่ยนสถานะ',
        },
      };
    }

    const index = existing.priorities.findIndex((item) => item.id === priorityId);
    if (index === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบเป้าหมายสำคัญที่ต้องการเปลี่ยนสถานะ',
        },
      };
    }

    const updatedPriorities = existing.priorities.map((item) =>
      item.id === priorityId ? { ...item, done: !item.done } : item
    );

    const updatedNote: MonthlyJournalNote = {
      ...existing,
      priorities: updatedPriorities,
      updatedAt: new Date().toISOString(),
    };

    return this.saveState({
      ...current,
      monthlyNotes: {
        ...current.monthlyNotes,
        [month]: updatedNote,
      },
    });
  }

  public static deleteMonthPriority(
    month: string,
    priorityId: string
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const current = this.getState();
    const existing = current.monthlyNotes[month];
    if (!existing) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบเป้าหมายสำคัญที่ต้องการลบ',
        },
      };
    }

    const filtered = existing.priorities.filter((item) => item.id !== priorityId);
    if (filtered.length === existing.priorities.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบเป้าหมายสำคัญที่ต้องการลบ',
        },
      };
    }

    const updatedNote: MonthlyJournalNote = {
      ...existing,
      priorities: filtered,
      updatedAt: new Date().toISOString(),
    };

    return this.saveState({
      ...current,
      monthlyNotes: {
        ...current.monthlyNotes,
        [month]: updatedNote,
      },
    });
  }

  public static toggleDaySticker(
    date: string,
    stickerId: MochiStickerId
  ): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    const stickerValidation = MochiStickerIdSchema.safeParse(stickerId);
    if (!stickerValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ไม่พบรหัสสติกเกอร์ที่ระบุ',
          details: stickerValidation.error.issues,
        },
      };
    }

    const current = this.getState();
    const validStickerId = stickerValidation.data;
    const existingStickers = current.dayStickers[date] ?? [];
    const existingPlaced = current.placedStickers[date] ?? [];
    const nextDayStickers = { ...current.dayStickers };
    const nextPlacedStickers = { ...current.placedStickers };

    if (
      existingStickers.includes(validStickerId) ||
      existingPlaced.some((item) => item.stickerId === validStickerId)
    ) {
      const remainingPlaced = existingPlaced.filter((item) => item.stickerId !== validStickerId);
      const remainingLegacy = deriveLegacyDayStickers(remainingPlaced);

      if (remainingPlaced.length === 0) {
        delete nextPlacedStickers[date];
      } else {
        nextPlacedStickers[date] = remainingPlaced;
      }

      if (remainingLegacy.length === 0) {
        delete nextDayStickers[date];
      } else {
        nextDayStickers[date] = remainingLegacy;
      }

      return this.saveState({
        ...current,
        dayStickers: nextDayStickers,
        placedStickers: nextPlacedStickers,
      });
    }

    if (existingStickers.length >= MAX_STICKERS_PER_DAY) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `ติดสติกเกอร์ได้สูงสุด ${MAX_STICKERS_PER_DAY} ชิ้นต่อวัน`,
        },
      };
    }

    if (existingPlaced.length >= MAX_PLACED_STICKERS_PER_DAY) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `ติดสติกเกอร์ได้สูงสุด ${MAX_PLACED_STICKERS_PER_DAY} ชิ้นต่อวัน`,
        },
      };
    }

    const slot = getDefaultStickerSlot(existingPlaced.length);
    const nextPlacedForDay: PlacedSticker[] = [
      ...existingPlaced,
      {
        instanceId: generateId(),
        stickerId: validStickerId,
        ...slot,
      },
    ];

    nextPlacedStickers[date] = nextPlacedForDay;
    nextDayStickers[date] = deriveLegacyDayStickers(nextPlacedForDay);

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static addPlacedSticker(
    date: string,
    stickerId: MochiStickerId,
    initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    const stickerValidation = MochiStickerIdSchema.safeParse(stickerId);
    if (!stickerValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ไม่พบรหัสสติกเกอร์ที่ระบุ',
          details: stickerValidation.error.issues,
        },
      };
    }

    const current = this.getState();
    const existingPlaced = current.placedStickers[date] ?? [];
    if (existingPlaced.length >= MAX_PLACED_STICKERS_PER_DAY) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `ติดสติกเกอร์ได้สูงสุด ${MAX_PLACED_STICKERS_PER_DAY} ชิ้นต่อวัน`,
        },
      };
    }

    const slot = getDefaultStickerSlot(existingPlaced.length);
    const created: PlacedSticker = {
      instanceId: generateId(),
      stickerId: stickerValidation.data,
      x: clampPlacedNumber(
        initial?.x,
        slot.x,
        PLACED_STICKER_BOUNDS.MIN_X,
        PLACED_STICKER_BOUNDS.MAX_X
      ),
      y: clampPlacedNumber(
        initial?.y,
        slot.y,
        PLACED_STICKER_BOUNDS.MIN_Y,
        PLACED_STICKER_BOUNDS.MAX_Y
      ),
      scale: clampPlacedNumber(
        initial?.scale,
        slot.scale,
        PLACED_STICKER_BOUNDS.MIN_SCALE,
        PLACED_STICKER_BOUNDS.MAX_SCALE
      ),
      rotation: clampPlacedNumber(
        initial?.rotation,
        slot.rotation,
        PLACED_STICKER_BOUNDS.MIN_ROTATION,
        PLACED_STICKER_BOUNDS.MAX_ROTATION
      ),
    };

    const nextPlacedForDay = [...existingPlaced, created];
    const nextPlacedStickers = {
      ...current.placedStickers,
      [date]: nextPlacedForDay,
    };
    const nextDayStickers = {
      ...current.dayStickers,
      [date]: deriveLegacyDayStickers(nextPlacedForDay),
    };

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static updatePlacedSticker(
    date: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    if (!instanceId || !instanceId.trim()) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ไม่พบรหัสสติกเกอร์ที่ต้องการแก้ไข',
        },
      };
    }

    const current = this.getState();
    const existingPlaced = current.placedStickers[date] ?? [];
    const targetIndex = existingPlaced.findIndex((item) => item.instanceId === instanceId);
    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสติกเกอร์ที่ต้องการแก้ไข',
        },
      };
    }

    const target = existingPlaced[targetIndex];
    const updated: PlacedSticker = {
      ...target,
      x: clampPlacedNumber(
        patch.x,
        target.x,
        PLACED_STICKER_BOUNDS.MIN_X,
        PLACED_STICKER_BOUNDS.MAX_X
      ),
      y: clampPlacedNumber(
        patch.y,
        target.y,
        PLACED_STICKER_BOUNDS.MIN_Y,
        PLACED_STICKER_BOUNDS.MAX_Y
      ),
      scale: clampPlacedNumber(
        patch.scale,
        target.scale,
        PLACED_STICKER_BOUNDS.MIN_SCALE,
        PLACED_STICKER_BOUNDS.MAX_SCALE
      ),
      rotation: clampPlacedNumber(
        patch.rotation,
        target.rotation,
        PLACED_STICKER_BOUNDS.MIN_ROTATION,
        PLACED_STICKER_BOUNDS.MAX_ROTATION
      ),
    };

    const nextPlacedForDay = existingPlaced.map((item, idx) =>
      idx === targetIndex ? updated : item
    );
    const nextPlacedStickers = {
      ...current.placedStickers,
      [date]: nextPlacedForDay,
    };
    const nextDayStickers = {
      ...current.dayStickers,
      [date]: deriveLegacyDayStickers(nextPlacedForDay),
    };

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static removePlacedSticker(
    date: string,
    instanceId: string
  ): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    const current = this.getState();
    const existingPlaced = current.placedStickers[date] ?? [];
    const remainingPlaced = existingPlaced.filter((item) => item.instanceId !== instanceId);

    if (remainingPlaced.length === existingPlaced.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสติกเกอร์ที่ต้องการลบ',
        },
      };
    }

    const nextPlacedStickers = { ...current.placedStickers };
    const nextDayStickers = { ...current.dayStickers };

    if (remainingPlaced.length === 0) {
      delete nextPlacedStickers[date];
      delete nextDayStickers[date];
    } else {
      nextPlacedStickers[date] = remainingPlaced;
      nextDayStickers[date] = deriveLegacyDayStickers(remainingPlaced);
    }

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static movePlacedStickerToDate(
    fromDate: string,
    toDate: string,
    instanceId: string,
    nextPos?: { x: number; y: number }
  ): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(fromDate) || !isValidCalendarDate(toDate)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    const current = this.getState();
    const sourceList = current.placedStickers[fromDate] ?? [];
    const targetSticker = sourceList.find((item) => item.instanceId === instanceId);
    if (!targetSticker) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสติกเกอร์ที่ต้องการย้ายวัน',
        },
      };
    }

    const movedSticker: PlacedSticker = {
      ...targetSticker,
      x: clampPlacedNumber(
        nextPos?.x,
        targetSticker.x,
        PLACED_STICKER_BOUNDS.MIN_X,
        PLACED_STICKER_BOUNDS.MAX_X
      ),
      y: clampPlacedNumber(
        nextPos?.y,
        targetSticker.y,
        PLACED_STICKER_BOUNDS.MIN_Y,
        PLACED_STICKER_BOUNDS.MAX_Y
      ),
    };

    const nextPlacedStickers = { ...current.placedStickers };
    const nextDayStickers = { ...current.dayStickers };

    if (fromDate === toDate) {
      const updatedList = sourceList.map((item) =>
        item.instanceId === instanceId ? movedSticker : item
      );
      nextPlacedStickers[fromDate] = updatedList;
      nextDayStickers[fromDate] = deriveLegacyDayStickers(updatedList);
      return this.saveState({
        ...current,
        dayStickers: nextDayStickers,
        placedStickers: nextPlacedStickers,
      });
    }

    const destList = current.placedStickers[toDate] ?? [];
    if (destList.length >= MAX_PLACED_STICKERS_PER_DAY) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `วันที่ปลายทางมีสติกเกอร์ครบสูงสุด ${MAX_PLACED_STICKERS_PER_DAY} ชิ้นแล้ว`,
        },
      };
    }

    const remainingSource = sourceList.filter((item) => item.instanceId !== instanceId);
    if (remainingSource.length === 0) {
      delete nextPlacedStickers[fromDate];
      delete nextDayStickers[fromDate];
    } else {
      nextPlacedStickers[fromDate] = remainingSource;
      nextDayStickers[fromDate] = deriveLegacyDayStickers(remainingSource);
    }

    const nextDestList = [...destList, movedSticker];
    nextPlacedStickers[toDate] = nextDestList;
    nextDayStickers[toDate] = deriveLegacyDayStickers(nextDestList);

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static clearDayStickers(date: string): StorageResult<PlannerJournalState> {
    if (!isValidCalendarDate(date)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    const current = this.getState();
    const nextDayStickers = { ...current.dayStickers };
    const nextPlacedStickers = { ...current.placedStickers };
    delete nextDayStickers[date];
    delete nextPlacedStickers[date];

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
      placedStickers: nextPlacedStickers,
    });
  }

  public static addMonthSticker(
    month: string,
    stickerId: MochiStickerId,
    initial?: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const stickerValidation = MochiStickerIdSchema.safeParse(stickerId);
    if (!stickerValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ไม่พบรหัสสติกเกอร์ที่ระบุ',
          details: stickerValidation.error.issues,
        },
      };
    }

    const current = this.getState();
    const existing = current.monthStickers[month] ?? [];
    if (existing.length >= MAX_MONTH_STICKERS) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: `ติดสติกเกอร์บนหน้าปฏิทินได้สูงสุด ${MAX_MONTH_STICKERS} ชิ้นต่อเดือน`,
        },
      };
    }

    const slot = getDefaultStickerSlot(existing.length);
    const created: PlacedSticker = {
      instanceId: generateId(),
      stickerId: stickerValidation.data,
      x: clampPlacedNumber(
        initial?.x,
        slot.x,
        PLACED_STICKER_BOUNDS.MIN_X,
        PLACED_STICKER_BOUNDS.MAX_X
      ),
      y: clampPlacedNumber(
        initial?.y,
        slot.y,
        PLACED_STICKER_BOUNDS.MIN_Y,
        PLACED_STICKER_BOUNDS.MAX_Y
      ),
      scale: clampPlacedNumber(
        initial?.scale,
        slot.scale,
        PLACED_STICKER_BOUNDS.MIN_SCALE,
        PLACED_STICKER_BOUNDS.MAX_SCALE
      ),
      rotation: clampPlacedNumber(
        initial?.rotation,
        slot.rotation,
        PLACED_STICKER_BOUNDS.MIN_ROTATION,
        PLACED_STICKER_BOUNDS.MAX_ROTATION
      ),
    };

    return this.saveState({
      ...current,
      monthStickers: {
        ...current.monthStickers,
        [month]: [...existing, created],
      },
    });
  }

  public static updateMonthSticker(
    month: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    if (!instanceId || !instanceId.trim()) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ไม่พบรหัสสติกเกอร์ที่ต้องการแก้ไข',
        },
      };
    }

    const current = this.getState();
    const existing = current.monthStickers[month] ?? [];
    const targetIndex = existing.findIndex((item) => item.instanceId === instanceId);
    if (targetIndex === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสติกเกอร์ที่ต้องการแก้ไข',
        },
      };
    }

    const target = existing[targetIndex];
    const updated: PlacedSticker = {
      ...target,
      x: clampPlacedNumber(
        patch.x,
        target.x,
        PLACED_STICKER_BOUNDS.MIN_X,
        PLACED_STICKER_BOUNDS.MAX_X
      ),
      y: clampPlacedNumber(
        patch.y,
        target.y,
        PLACED_STICKER_BOUNDS.MIN_Y,
        PLACED_STICKER_BOUNDS.MAX_Y
      ),
      scale: clampPlacedNumber(
        patch.scale,
        target.scale,
        PLACED_STICKER_BOUNDS.MIN_SCALE,
        PLACED_STICKER_BOUNDS.MAX_SCALE
      ),
      rotation: clampPlacedNumber(
        patch.rotation,
        target.rotation,
        PLACED_STICKER_BOUNDS.MIN_ROTATION,
        PLACED_STICKER_BOUNDS.MAX_ROTATION
      ),
    };

    const nextForMonth = existing.map((item, idx) => (idx === targetIndex ? updated : item));
    return this.saveState({
      ...current,
      monthStickers: {
        ...current.monthStickers,
        [month]: nextForMonth,
      },
    });
  }

  public static removeMonthSticker(
    month: string,
    instanceId: string
  ): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const current = this.getState();
    const existing = current.monthStickers[month] ?? [];
    const remaining = existing.filter((item) => item.instanceId !== instanceId);

    if (remaining.length === existing.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบสติกเกอร์ที่ต้องการลบ',
        },
      };
    }

    const nextMonthStickers = { ...current.monthStickers };
    if (remaining.length === 0) {
      delete nextMonthStickers[month];
    } else {
      nextMonthStickers[month] = remaining;
    }

    return this.saveState({
      ...current,
      monthStickers: nextMonthStickers,
    });
  }

  public static clearMonthStickers(month: string): StorageResult<PlannerJournalState> {
    if (!isValidMonthString(month)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)',
        },
      };
    }

    const current = this.getState();
    const nextMonthStickers = { ...current.monthStickers };
    delete nextMonthStickers[month];

    return this.saveState({
      ...current,
      monthStickers: nextMonthStickers,
    });
  }

  public static reset(): StorageResult<PlannerJournalState> {
    return this.saveState(cloneDefaultState());
  }
}
