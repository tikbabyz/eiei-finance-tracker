export type StorageErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'INVALID_DATA'
  | 'STORAGE_UNAVAILABLE'
  | 'NOT_FOUND'
  | 'CATEGORY_IN_USE'
  | 'SYSTEM_CATEGORY_IMMUTABLE'
  | 'UNKNOWN_ERROR';

export interface StorageError {
  code: StorageErrorCode;
  message: string;
  details?: unknown;
}

export type StorageResult<T> =
  | { success: true; data: T }
  | { success: false; error: StorageError };

export interface StorageKeyUsage {
  key: string;
  label: string;
  bytes: number;
  kilobytes: number;
  itemCount: number;
}

export interface StorageUsageReport {
  totalBytes: number;
  totalKilobytes: number;
  estimatedQuotaBytes: number;
  usagePercent: number;
  breakdown: StorageKeyUsage[];
}

export type TabType =
  | 'dashboard'
  | 'transactions'
  | 'budget'
  | 'planner'
  | 'advisor'
  | 'categories'
  | 'export'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export type ColorTheme = 'rose' | 'matcha' | 'lavender' | 'sky' | 'latte';

export type Locale = 'th' | 'en';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
  createdAt?: number;
}
