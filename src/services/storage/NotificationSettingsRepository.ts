import { z } from 'zod';
import { STORAGE_KEYS } from '../../constants/storageKeys';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NotificationSettings,
  NotificationSettingsSchema,
  UpdateNotificationSettingsDTO,
} from '../../types/notification';
import { StorageService } from './StorageService';

const ReadIdsSchema = z.array(z.string());

function normalizeLeadDays(days: number[]): number[] {
  return Array.from(
    new Set(
      days
        .filter((d) => Number.isFinite(d))
        .map((d) => Math.max(0, Math.min(14, Math.floor(d))))
    )
  ).sort((a, b) => b - a);
}

export class NotificationSettingsRepository {
  static getSettings(): NotificationSettings {
    const stored = StorageService.getItem(
      STORAGE_KEYS.NOTIFICATION_SETTINGS,
      NotificationSettingsSchema
    );
    if (!stored) {
      return { ...DEFAULT_NOTIFICATION_SETTINGS };
    }
    return {
      ...stored,
      billLeadDays: normalizeLeadDays(stored.billLeadDays),
    };
  }

  static saveSettings(next: NotificationSettings): NotificationSettings {
    const normalized: NotificationSettings = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...next,
      billLeadDays: normalizeLeadDays(
        next.billLeadDays ?? DEFAULT_NOTIFICATION_SETTINGS.billLeadDays
      ),
      updatedAt: new Date().toISOString(),
    };
    StorageService.setItem(STORAGE_KEYS.NOTIFICATION_SETTINGS, normalized);
    return normalized;
  }

  static updateSettings(patch: UpdateNotificationSettingsDTO): NotificationSettings {
    const current = this.getSettings();
    return this.saveSettings({
      ...current,
      ...patch,
      billLeadDays: patch.billLeadDays ?? current.billLeadDays,
    });
  }

  static getReadIds(): string[] {
    const stored = StorageService.getItem(STORAGE_KEYS.NOTIFICATION_READ_IDS, ReadIdsSchema);
    if (!stored) return [];
    return stored.slice(-300);
  }

  static saveReadIds(ids: string[]): string[] {
    const unique = Array.from(new Set(ids)).slice(-300);
    StorageService.setItem(STORAGE_KEYS.NOTIFICATION_READ_IDS, unique);
    return unique;
  }
}
