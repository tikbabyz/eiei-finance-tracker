import { z } from 'zod';
import { StorageResult } from '../../types/storage';

export class StorageService {
  private static isQuotaExceeded(error: unknown): boolean {
    if (error instanceof DOMException) {
      // Chrome/Edge/Safari code: 22, Firefox code: 1014
      return (
        error.code === 22 ||
        error.code === 1014 ||
        error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      );
    }
    return false;
  }

  public static isAvailable(): boolean {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    try {
      const testKey = '__storage_test__';
      window.localStorage.setItem(testKey, testKey);
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  public static getItem<T>(key: string, schema?: z.ZodType<T>): T | null {
    if (typeof window === 'undefined') {
      return null;
    }

    try {
      const item = window.localStorage.getItem(key);
      if (item === null) {
        return null;
      }

      const parsed = JSON.parse(item);
      if (schema) {
        const validation = schema.safeParse(parsed);
        if (!validation.success) {
          console.warn(`[StorageService] Schema validation failed for key "${key}":`, validation.error);
          return null;
        }
        return validation.data;
      }

      return parsed as T;
    } catch (error) {
      console.error(`[StorageService] Failed to read key "${key}":`, error);
      return null;
    }
  }

  public static setItem<T>(key: string, value: T): StorageResult<boolean> {
    if (typeof window === 'undefined') {
      return {
        success: false,
        error: {
          code: 'STORAGE_UNAVAILABLE',
          message: 'พื้นที่จัดเก็บข้อมูลเบราว์เซอร์ไม่พร้อมใช้งานบนเซิร์ฟเวอร์',
        },
      };
    }

    try {
      const serialized = JSON.stringify(value);
      window.localStorage.setItem(key, serialized);
      return { success: true, data: true };
    } catch (error) {
      if (this.isQuotaExceeded(error)) {
        return {
          success: false,
          error: {
            code: 'QUOTA_EXCEEDED',
            message: 'พื้นที่จัดเก็บข้อมูลบนเบราว์เซอร์เต็ม (Storage Quota Exceeded) กรุณาสำรองข้อมูลและลบรายการเก่าออก',
            details: error,
          },
        };
      }

      return {
        success: false,
        error: {
          code: 'UNKNOWN_ERROR',
          message: 'เกิดข้อผิดพลาดในการบันทึกข้อมูลลงเบราว์เซอร์',
          details: error,
        },
      };
    }
  }

  public static removeItem(key: string): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  }

  public static clear(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.clear();
    }
  }
}
