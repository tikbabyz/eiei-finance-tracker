import {
  DEFAULT_PLANNER_JOURNAL_STATE,
  MAX_STICKERS_PER_DAY,
  MochiPriorityItemSchema,
  MochiStickerId,
  MochiStickerIdSchema,
  MonthlyJournalNote,
  PlannerJournalState,
  PlannerJournalStateSchema,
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
    return stored;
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
    const existingStickers = current.dayStickers[date] ?? [];
    const nextDayStickers = { ...current.dayStickers };

    if (existingStickers.includes(stickerValidation.data)) {
      const remaining = existingStickers.filter((id) => id !== stickerValidation.data);
      if (remaining.length === 0) {
        delete nextDayStickers[date];
      } else {
        nextDayStickers[date] = remaining;
      }
      return this.saveState({
        ...current,
        dayStickers: nextDayStickers,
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

    nextDayStickers[date] = [...existingStickers, stickerValidation.data];
    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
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
    delete nextDayStickers[date];

    return this.saveState({
      ...current,
      dayStickers: nextDayStickers,
    });
  }

  public static reset(): StorageResult<PlannerJournalState> {
    return this.saveState(cloneDefaultState());
  }
}
