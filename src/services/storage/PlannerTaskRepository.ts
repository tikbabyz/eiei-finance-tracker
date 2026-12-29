import { z } from 'zod';
import {
  PlannerTask,
  PlannerTaskSchema,
  CreatePlannerTaskDTO,
  CreatePlannerTaskDTOSchema,
  UpdatePlannerTaskDTO,
  UpdatePlannerTaskDTOSchema,
  TaskPriority,
} from '../../types/planner';
import { StorageResult } from '../../types/storage';
import { StorageService } from './StorageService';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import { generateId, isValidCalendarDate, round2 } from '../../utils/dateUtils';

const PlannerTaskListSchema = z.array(PlannerTaskSchema);

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export class PlannerTaskRepository {
  public static getAll(): PlannerTask[] {
    const list = StorageService.getCollectionSafe(STORAGE_KEYS.PLANNER_TASKS, PlannerTaskSchema);
    return [...list].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;

      const timeA = a.time ?? '99:99';
      const timeB = b.time ?? '99:99';
      const timeCmp = timeA.localeCompare(timeB);
      if (timeCmp !== 0) return timeCmp;

      const priorityCmp = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (priorityCmp !== 0) return priorityCmp;

      return a.createdAt.localeCompare(b.createdAt);
    });
  }

  public static getById(id: string): PlannerTask | undefined {
    return this.getAll().find((t) => t.id === id);
  }

  public static getByDate(date: string): PlannerTask[] {
    return this.getAll().filter((t) => t.date === date);
  }

  public static getByMonth(month: string): PlannerTask[] {
    return this.getAll().filter((t) => t.date.startsWith(month));
  }

  public static create(dto: CreatePlannerTaskDTO): StorageResult<PlannerTask> {
    const validation = CreatePlannerTaskDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแผนงานประจำวันไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const data = validation.data;
    const now = new Date().toISOString();
    const newTask: PlannerTask = {
      id: generateId(),
      title: data.title.trim(),
      date: data.date,
      time: data.time,
      lifeCategory: data.lifeCategory,
      priority: data.priority,
      isCompleted: data.isCompleted,
      ...(data.flowType ? { flowType: data.flowType } : {}),
      estimatedCost: data.estimatedCost !== undefined ? round2(data.estimatedCost) : undefined,
      linkedCategoryId: data.linkedCategoryId,
      linkedTransactionId: data.linkedTransactionId,
      notes: data.notes !== undefined ? data.notes.trim() : undefined,
      createdAt: now,
      updatedAt: now,
    };

    const fullValidation = PlannerTaskSchema.safeParse(newTask);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแผนงานไม่ผ่านการตรวจสอบ',
          details: fullValidation.error.issues,
        },
      };
    }

    const list = this.getAll();
    const updatedList = [...list, fullValidation.data];
    const saveRes = StorageService.setItem(STORAGE_KEYS.PLANNER_TASKS, updatedList);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
  }

  public static update(id: string, dto: UpdatePlannerTaskDTO): StorageResult<PlannerTask> {
    const validation = UpdatePlannerTaskDTOSchema.safeParse(dto);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแก้ไขแผนงานไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const list = this.getAll();
    const index = list.findIndex((t) => t.id === id);
    if (index === -1) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบแผนงานที่ต้องการแก้ไข',
        },
      };
    }

    const current = list[index];
    const data = validation.data;

    const updated: PlannerTask = {
      ...current,
      title: data.title !== undefined ? data.title.trim() : current.title,
      date: data.date !== undefined ? data.date : current.date,
      time:
        data.time === null
          ? undefined
          : data.time !== undefined
            ? data.time
            : current.time,
      lifeCategory: data.lifeCategory !== undefined ? data.lifeCategory : current.lifeCategory,
      priority: data.priority !== undefined ? data.priority : current.priority,
      isCompleted: data.isCompleted !== undefined ? data.isCompleted : current.isCompleted,
      flowType:
        data.flowType === null
          ? undefined
          : data.flowType !== undefined
            ? data.flowType
            : current.flowType,
      estimatedCost:
        data.estimatedCost === null
          ? undefined
          : data.estimatedCost !== undefined
            ? round2(data.estimatedCost)
            : current.estimatedCost,
      linkedCategoryId:
        data.linkedCategoryId === null
          ? undefined
          : data.linkedCategoryId !== undefined
            ? data.linkedCategoryId
            : current.linkedCategoryId,
      linkedTransactionId:
        data.linkedTransactionId === null
          ? undefined
          : data.linkedTransactionId !== undefined
            ? data.linkedTransactionId
            : current.linkedTransactionId,
      notes:
        data.notes === null
          ? undefined
          : data.notes !== undefined
            ? data.notes.trim()
            : current.notes,
      updatedAt: new Date().toISOString(),
    };

    const fullValidation = PlannerTaskSchema.safeParse(updated);
    if (!fullValidation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ข้อมูลแผนงานที่แก้ไขไม่ถูกต้อง',
          details: fullValidation.error.issues,
        },
      };
    }

    list[index] = fullValidation.data;
    const saveRes = StorageService.setItem(STORAGE_KEYS.PLANNER_TASKS, list);
    if (!saveRes.success) {
      return saveRes;
    }

    return { success: true, data: fullValidation.data };
  }

  public static toggleComplete(id: string): StorageResult<PlannerTask> {
    const task = this.getById(id);
    if (!task) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบแผนงานที่ต้องการเปลี่ยนสถานะ',
        },
      };
    }

    return this.update(id, { isCompleted: !task.isCompleted });
  }

  public static moveToDate(id: string, targetDate: string): StorageResult<PlannerTask> {
    if (!isValidCalendarDate(targetDate)) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'วันที่ปลายทางไม่อยู่ในปฏิทินจริง (ต้องเป็น YYYY-MM-DD)',
        },
      };
    }

    return this.update(id, { date: targetDate });
  }

  public static linkTransaction(
    id: string,
    transactionId: string | null,
    markCompleted = false
  ): StorageResult<PlannerTask> {
    const updatePayload: UpdatePlannerTaskDTO = {
      linkedTransactionId: transactionId,
    };
    if (markCompleted && transactionId) {
      updatePayload.isCompleted = true;
    }
    return this.update(id, updatePayload);
  }

  public static delete(id: string): StorageResult<boolean> {
    const list = this.getAll();
    const filtered = list.filter((t) => t.id !== id);
    if (filtered.length === list.length) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'ไม่พบแผนงานที่ต้องการลบ',
        },
      };
    }

    return StorageService.setItem(STORAGE_KEYS.PLANNER_TASKS, filtered);
  }

  public static bulkSet(tasks: PlannerTask[]): StorageResult<boolean> {
    const validation = PlannerTaskListSchema.safeParse(tasks);
    if (!validation.success) {
      return {
        success: false,
        error: {
          code: 'INVALID_DATA',
          message: 'ชุดข้อมูลแผนงานไม่ถูกต้อง',
          details: validation.error.issues,
        },
      };
    }

    const normalized = validation.data.map((t) => ({
      ...t,
      estimatedCost: t.estimatedCost !== undefined ? round2(t.estimatedCost) : undefined,
    }));

    return StorageService.setItem(STORAGE_KEYS.PLANNER_TASKS, normalized);
  }
}
