import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories';
import { APP_METADATA, STORAGE_KEYS } from '../../src/constants/storageKeys';
import {
  COLOR_THEME_META,
  SYSTEM_CATEGORY_EN_NAMES,
  TRANSLATIONS,
  isValidColorTheme,
  isValidLocale,
  pickLang,
  translate,
  translateBookName,
  translateCategoryName,
  type TranslationKey,
} from '../../src/i18n/translations';
import {
  formatLocalizedDate,
  formatLocalizedMonth,
  formatLocalizedRelativeDate,
  formatLocalizedShortMonth,
} from '../../src/utils/dateUtils';
import { BackupRestoreService } from '../../src/services/backup/BackupRestoreService';
import { StorageService } from '../../src/services/storage/StorageService';
import { CategoryRepository } from '../../src/services/storage/CategoryRepository';
import { TransactionRepository } from '../../src/services/storage/TransactionRepository';
import { WorkspaceSnapshotSchema } from '../../src/lib/db/syncSchema';
import { createDefaultBook } from '../../src/types/book';
import type { ColorTheme } from '../../src/types/storage';

describe('i18n Dictionaries & Translation Helpers', () => {
  it('should maintain strict 1-to-1 key parity between Thai and English dictionaries', () => {
    const thKeys = Object.keys(TRANSLATIONS.th).sort();
    const enKeys = Object.keys(TRANSLATIONS.en).sort();

    expect(thKeys.length).toBeGreaterThan(100);
    expect(enKeys).toEqual(thKeys);

    for (const key of thKeys as TranslationKey[]) {
      expect(TRANSLATIONS.th[key].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('should interpolate parameters and resolve bilingual strings via translate() and pickLang()', () => {
    expect(translate('th', 'dashboard.budgetUsed', { percent: 75 })).toBe('ใช้ไปแล้ว 75%');
    expect(translate('en', 'dashboard.budgetUsed', { percent: 75 })).toBe('75% used');
    expect(translate('th', 'wallet.txCount', { count: 12 })).toBe('12 รายการ');
    expect(translate('en', 'wallet.txCount', { count: 12 })).toBe('12 items');
    expect(translate('en', 'app.name')).toBe('TT Finance');
    expect(translate('th', 'app.name')).toBe('TT Finance');

    expect(pickLang('th', 'สวัสดี', 'Hello')).toBe('สวัสดี');
    expect(pickLang('en', 'สวัสดี', 'Hello')).toBe('Hello');
  });

  it('should provide English translations for all 17 system categories and preserve custom categories', () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(17);
    expect(Object.keys(SYSTEM_CATEGORY_EN_NAMES)).toHaveLength(17);

    for (const cat of DEFAULT_CATEGORIES) {
      expect(SYSTEM_CATEGORY_EN_NAMES[cat.id]).toBeTruthy();
      expect(translateCategoryName(cat, 'th')).toBe(cat.name);
      expect(translateCategoryName(cat, 'en')).toBe(SYSTEM_CATEGORY_EN_NAMES[cat.id]);
    }

    const customCat = { id: 'cat-custom-coffee', name: 'กาแฟพิเศษ' };
    expect(translateCategoryName(customCat, 'th')).toBe('กาแฟพิเศษ');
    expect(translateCategoryName(customCat, 'en')).toBe('กาแฟพิเศษ');

    expect(translateCategoryName(null, 'th')).toBe('ไม่ระบุหมวดหมู่');
    expect(translateCategoryName(undefined, 'en')).toBe('Uncategorized');
  });

  it('should translate default Main Book in EN while keeping custom book names untouched', () => {
    const defaultBook = createDefaultBook();
    expect(translateBookName(defaultBook, 'th')).toBe('สมุดหลัก');
    expect(translateBookName(defaultBook, 'en')).toBe('Main Book');

    const customBook = { id: 'book-japan', name: 'ทริปญี่ปุ่น', isDefault: false };
    expect(translateBookName(customBook, 'th')).toBe('ทริปญี่ปุ่น');
    expect(translateBookName(customBook, 'en')).toBe('ทริปญี่ปุ่น');

    expect(translateBookName(null, 'th')).toBe('สมุดหลัก');
    expect(translateBookName(undefined, 'en')).toBe('Main Book');
  });
});

describe('Localized Date Utilities (TH & EN)', () => {
  it('should format dates, full months, and short months accurately in both locales', () => {
    expect(formatLocalizedDate('2026-12-28', 'th')).toBe('28 ธ.ค. 2026');
    expect(formatLocalizedDate('2026-12-28', 'en')).toBe('28 Dec 2026');
    expect(formatLocalizedDate('2026-01-05', 'en')).toBe('5 Jan 2026');

    expect(formatLocalizedMonth('2026-12', 'th')).toBe('ธันวาคม 2026');
    expect(formatLocalizedMonth('2026-12', 'en')).toBe('December 2026');
    expect(formatLocalizedMonth('2026-02', 'en')).toBe('February 2026');

    expect(formatLocalizedShortMonth('2026-12', 'th')).toBe('ธ.ค. 2026');
    expect(formatLocalizedShortMonth('2026-12', 'en')).toBe('Dec 2026');

    // Invalid inputs pass through unchanged
    expect(formatLocalizedDate('2026-02-30', 'en')).toBe('2026-02-30');
    expect(formatLocalizedMonth('2026-13', 'en')).toBe('2026-13');
    expect(formatLocalizedShortMonth('invalid', 'th')).toBe('invalid');
  });

  it('should format relative dates in Thai and English', () => {
    const today = '2026-12-28';
    expect(formatLocalizedRelativeDate('2026-12-28', 'th', today)).toBe('วันนี้');
    expect(formatLocalizedRelativeDate('2026-12-27', 'th', today)).toBe('เมื่อวาน');
    expect(formatLocalizedRelativeDate('2026-12-29', 'th', today)).toBe('พรุ่งนี้');
    expect(formatLocalizedRelativeDate('2026-12-20', 'th', today)).toBe('20 ธ.ค. 2026');

    expect(formatLocalizedRelativeDate('2026-12-28', 'en', today)).toBe('Today');
    expect(formatLocalizedRelativeDate('2026-12-27', 'en', today)).toBe('Yesterday');
    expect(formatLocalizedRelativeDate('2026-12-29', 'en', today)).toBe('Tomorrow');
    expect(formatLocalizedRelativeDate('2026-12-20', 'en', today)).toBe('20 Dec 2026');
  });
});

describe('5 Pastel Color Themes & Storage Key Preservation', () => {
  it('should define all 5 pastel color themes with valid metadata and type guards', () => {
    const expectedIds: ColorTheme[] = ['rose', 'matcha', 'lavender', 'sky', 'latte'];
    expect(COLOR_THEME_META.map((m) => m.id)).toEqual(expectedIds);

    for (const meta of COLOR_THEME_META) {
      expect(isValidColorTheme(meta.id)).toBe(true);
      expect(meta.labelTh.trim().length).toBeGreaterThan(0);
      expect(meta.labelEn.trim().length).toBeGreaterThan(0);
      expect(meta.swatchLight).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(meta.swatchSoft).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(meta.swatchDark).toMatch(/^#[0-9a-fA-F]{6}$/);
    }

    expect(isValidColorTheme('neon')).toBe(false);
    expect(isValidColorTheme(null)).toBe(false);
    expect(isValidLocale('th')).toBe(true);
    expect(isValidLocale('en')).toBe(true);
    expect(isValidLocale('jp')).toBe(false);
  });

  it('should preserve all internal cpk_* storage keys while updating APP_NAME to TT Finance', () => {
    expect(APP_METADATA.APP_NAME).toBe('TT Finance');
    expect(STORAGE_KEYS.TRANSACTIONS).toBe('cpk_transactions_v1');
    expect(STORAGE_KEYS.CATEGORIES).toBe('cpk_categories_v1');
    expect(STORAGE_KEYS.BOOKS).toBe('cpk_books_v1');
    expect(STORAGE_KEYS.THEME).toBe('cpk_theme');
    expect(STORAGE_KEYS.PRIVACY_MODE).toBe('cpk_privacy_mode');
    expect(STORAGE_KEYS.COLOR_THEME).toBe('cpk_color_theme');
    expect(STORAGE_KEYS.LOCALE).toBe('cpk_locale');
  });
});

describe('Backup Round-Trip & Legacy CPK Finance Restore Compatibility', () => {
  beforeEach(() => {
    StorageService.clear();
    CategoryRepository.initializeDefaults();
  });

  it('should round-trip colorTheme and locale through BackupRestoreService export -> JSON -> restore', () => {
    StorageService.setRawItem(STORAGE_KEYS.COLOR_THEME, 'matcha');
    StorageService.setRawItem(STORAGE_KEYS.LOCALE, 'en');
    StorageService.setTheme('dark');

    const backup = BackupRestoreService.exportBackup();
    expect(backup.appName).toBe('TT Finance');
    expect(backup.metadata.appName).toBe('TT Finance');
    expect(backup.colorTheme).toBe('matcha');
    expect(backup.locale).toBe('en');
    expect(backup.theme).toBe('dark');

    const serialized = JSON.stringify(backup);
    StorageService.clear();

    const parsed = BackupRestoreService.validateAndParseBackup(serialized);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const restored = BackupRestoreService.restoreBackup(parsed.data);
    expect(restored.success).toBe(true);
    if (!restored.success) return;

    expect(restored.data.hasColorTheme).toBe(true);
    expect(restored.data.hasLocale).toBe(true);
    expect(StorageService.getRawItem(STORAGE_KEYS.COLOR_THEME)).toBe('matcha');
    expect(StorageService.getRawItem(STORAGE_KEYS.LOCALE)).toBe('en');
    expect(StorageService.getTheme()).toBe('dark');
  });

  it('should restore legacy CPK Finance v2 backups cleanly without colorTheme/locale', () => {
    StorageService.setRawItem(STORAGE_KEYS.COLOR_THEME, 'lavender');
    StorageService.setRawItem(STORAGE_KEYS.LOCALE, 'en');

    const legacyCpkBackup = JSON.stringify({
      version: '2.0',
      appName: 'CPK Finance',
      exportedAt: '2026-06-15T10:00:00.000Z',
      metadata: {
        appName: 'CPK Finance',
        version: '2.0',
        schemaVersion: '2.0.0',
        exportedAt: '2026-06-15T10:00:00.000Z',
      },
      categories: DEFAULT_CATEGORIES,
      transactions: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          type: 'expense',
          amount: 185,
          date: '2026-06-15',
          categoryId: 'cat-exp-food',
          description: 'ก๋วยเตี๋ยวเรือ',
          createdAt: '2026-06-15T05:00:00.000Z',
          updatedAt: '2026-06-15T05:00:00.000Z',
        },
      ],
      budgets: [],
      savingsGoals: [],
      debts: [],
      plannerTasks: [],
      recurringTransactions: [],
      theme: 'light',
    });

    const parsed = BackupRestoreService.validateAndParseBackup(legacyCpkBackup);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const restored = BackupRestoreService.restoreBackup(parsed.data);
    expect(restored.success).toBe(true);
    if (!restored.success) return;

    expect(restored.data.transactions).toBe(1);
    expect(restored.data.hasColorTheme).toBe(false);
    expect(restored.data.hasLocale).toBe(false);
    expect(TransactionRepository.getAll()).toHaveLength(1);
    // Existing preferences preserved when legacy backup omits them
    expect(StorageService.getRawItem(STORAGE_KEYS.COLOR_THEME)).toBe('lavender');
    expect(StorageService.getRawItem(STORAGE_KEYS.LOCALE)).toBe('en');
  });

  it('should validate WorkspaceSnapshotSchema with optional colorTheme and locale', () => {
    const baseSnapshot = {
      categories: DEFAULT_CATEGORIES,
      transactions: [],
      budgets: [],
      savingsGoals: [],
      debts: [],
      plannerTasks: [],
      recurringTransactions: [],
      salaryPlan: {
        baseSalary: 45000,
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
      colorTheme: 'sky' as const,
      locale: 'en' as const,
    };

    const withPrefs = WorkspaceSnapshotSchema.safeParse(baseSnapshot);
    expect(withPrefs.success).toBe(true);
    if (withPrefs.success) {
      expect(withPrefs.data.colorTheme).toBe('sky');
      expect(withPrefs.data.locale).toBe('en');
    }

    const { colorTheme: _ct, locale: _loc, ...legacySnapshot } = baseSnapshot;
    expect(_ct).toBe('sky');
    expect(_loc).toBe('en');
    const withoutPrefs = WorkspaceSnapshotSchema.safeParse(legacySnapshot);
    expect(withoutPrefs.success).toBe(true);
  });
});
