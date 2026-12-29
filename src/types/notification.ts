import { z } from 'zod';
import { TabType } from './storage';

export const ALLOWED_BILL_LEAD_DAYS = [7, 3, 1, 0] as const;

export const NotificationSettingsFieldsBaseSchema = z.object({
  enabled: z.boolean(),
  billsDue: z.boolean(),
  billLeadDays: z.array(z.number().int().min(0).max(14)).max(6),
  plannerTasks: z.boolean(),
  budgetAlerts: z.boolean(),
  dailyLogReminder: z.boolean(),
  savingsGoals: z.boolean(),
  hideAmountsOnLockScreen: z.boolean(),
  updatedAt: z.string().optional(),
});

export const NotificationSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  billsDue: z.boolean().default(true),
  billLeadDays: z.array(z.number().int().min(0).max(14)).max(6).default([3, 1, 0]),
  plannerTasks: z.boolean().default(true),
  budgetAlerts: z.boolean().default(true),
  dailyLogReminder: z.boolean().default(true),
  savingsGoals: z.boolean().default(true),
  hideAmountsOnLockScreen: z.boolean().default(false),
  updatedAt: z.string().optional(),
});

export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;

export const UpdateNotificationSettingsSchema = NotificationSettingsFieldsBaseSchema.partial();
export type UpdateNotificationSettingsDTO = z.input<typeof UpdateNotificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  billsDue: true,
  billLeadDays: [3, 1, 0],
  plannerTasks: true,
  budgetAlerts: true,
  dailyLogReminder: true,
  savingsGoals: true,
  hideAmountsOnLockScreen: false,
};

export type AppNotificationKind =
  | 'bill_overdue'
  | 'bill_due'
  | 'planner_task'
  | 'budget_75'
  | 'budget_100'
  | 'daily_log'
  | 'savings_goal';

export type AppNotificationSeverity = 'danger' | 'warning' | 'info';

export interface AppNotificationItem {
  id: string;
  dedupeKey: string;
  kind: AppNotificationKind;
  severity: AppNotificationSeverity;
  title: string;
  body: string;
  maskedBody: string;
  targetTab: TabType;
  quickAdd?: boolean;
  createdAt: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  icon?: string;
  badge?: string;
}

export const PushSubscriptionInputSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(16).max(512),
    auth: z.string().min(8).max(256),
  }),
  deviceName: z.string().trim().min(1).max(100).optional(),
});

export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInputSchema>;

export interface PushDeviceSummary {
  id: string;
  endpoint: string;
  deviceName: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string;
}

export interface BudgetThresholdCrossing {
  categoryId: string;
  categoryName: string;
  month: string;
  threshold: 75 | 100;
  spent: number;
  limit: number;
  percentage: number;
  dedupeKey: string;
}
