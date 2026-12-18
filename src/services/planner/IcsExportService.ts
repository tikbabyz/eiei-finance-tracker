import {
  LifeCategory,
  PlannedCashflowItem,
  PlannedItemStatus,
  PlannerTask,
  TaskPriority,
} from '../../types/planner';
import { addDays, getTodayDateString, isValidCalendarDate } from '../../utils/dateUtils';

export interface GeneratePlannerIcsOptions {
  monthLabel?: string;
  tasks: PlannerTask[];
  calendarItems?: PlannedCashflowItem[];
}

const CRLF = '\r\n';
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const FINANCIAL_COMMITMENT_KINDS = new Set<PlannedCashflowItem['kind']>([
  'recurring_income',
  'recurring_expense',
  'debt_due',
]);

const LIFE_CATEGORY_LABELS: Record<LifeCategory, string> = {
  work: 'งาน',
  personal: 'ส่วนตัว',
  health: 'สุขภาพ',
  errand: 'ธุระ',
  finance: 'การเงิน',
  family: 'ครอบครัว',
  other: 'อื่นๆ',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'สูง',
  medium: 'กลาง',
  low: 'ต่ำ',
};

const KIND_LABELS: Record<'recurring_income' | 'recurring_expense' | 'debt_due', string> = {
  recurring_income: 'รายรับประจำ',
  recurring_expense: 'รายจ่ายประจำ',
  debt_due: 'ครบกำหนดชำระหนี้',
};

const STATUS_LABELS: Record<PlannedItemStatus, string> = {
  paid: 'ชำระแล้ว',
  upcoming: 'กำลังจะถึง',
  due_today: 'ครบกำหนดวันนี้',
  overdue: 'เกินกำหนด',
  completed: 'เสร็จแล้ว',
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toCompactDate(dateStr: string): string {
  return dateStr.replace(/-/g, '');
}

function formatUtcTimestamp(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

function sanitizeUidPart(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9._-]/g, '-');
  return cleaned || 'event';
}

function formatBahtAmount(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Escape TEXT values strictly according to RFC 5545 Section 3.3.11:
 * backslash (`\`), semicolon (`;`), comma (`,`), and newlines (`\r\n`, `\r`, `\n`).
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function buildTimedWindow(dateStr: string, timeStr: string): { dtStart: string; dtEnd: string } | null {
  const match = TIME_REGEX.exec(timeStr);
  if (!match) return null;

  const startHour = Number.parseInt(match[1], 10);
  const startMinute = Number.parseInt(match[2], 10);
  const startCompact = toCompactDate(dateStr);

  const endTotalMinutes = startHour * 60 + startMinute + 60;
  const crossesMidnight = endTotalMinutes >= 24 * 60;
  const endDateStr = crossesMidnight ? addDays(dateStr, 1) : dateStr;
  const normalizedEndMinutes = crossesMidnight ? endTotalMinutes - 24 * 60 : endTotalMinutes;
  const endHour = Math.floor(normalizedEndMinutes / 60);
  const endMinute = normalizedEndMinutes % 60;

  return {
    dtStart: `${startCompact}T${pad2(startHour)}${pad2(startMinute)}00`,
    dtEnd: `${toCompactDate(endDateStr)}T${pad2(endHour)}${pad2(endMinute)}00`,
  };
}

function buildTaskEventLines(task: PlannerTask, dtStamp: string): string[] {
  if (!isValidCalendarDate(task.date)) {
    return [];
  }

  const lines: string[] = [
    'BEGIN:VEVENT',
    `UID:cpk-task-${sanitizeUidPart(task.id)}@cpk.finance`,
    `DTSTAMP:${dtStamp}`,
  ];

  const timedWindow = task.time ? buildTimedWindow(task.date, task.time) : null;
  if (timedWindow) {
    lines.push(`DTSTART:${timedWindow.dtStart}`);
    lines.push(`DTEND:${timedWindow.dtEnd}`);
  } else {
    const startCompact = toCompactDate(task.date);
    const endCompact = toCompactDate(addDays(task.date, 1));
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endCompact}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(task.title)}`);

  const descriptionParts: string[] = [
    `หมวดหมู่: ${LIFE_CATEGORY_LABELS[task.lifeCategory] ?? task.lifeCategory} | ความสำคัญ: ${PRIORITY_LABELS[task.priority] ?? task.priority}`,
    `สถานะ: ${task.isCompleted ? 'เสร็จแล้ว' : 'รอดำเนินการ'}`,
  ];

  if (task.estimatedCost !== undefined && task.estimatedCost > 0) {
    descriptionParts.push(`ค่าใช้จ่ายประมาณการ: ฿${formatBahtAmount(task.estimatedCost)}`);
  }

  if (task.notes && task.notes.trim().length > 0) {
    descriptionParts.push(`บันทึก: ${task.notes.trim()}`);
  }

  lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
  lines.push(`CATEGORIES:CPK Finance,${escapeIcsText(task.lifeCategory)}`);
  lines.push('STATUS:CONFIRMED');
  lines.push('END:VEVENT');

  return lines;
}

function buildCommitmentEventLines(item: PlannedCashflowItem, dtStamp: string): string[] {
  if (!FINANCIAL_COMMITMENT_KINDS.has(item.kind)) {
    return [];
  }
  if (!isValidCalendarDate(item.date)) {
    return [];
  }

  const kindKey = item.kind as 'recurring_income' | 'recurring_expense' | 'debt_due';
  const kindLabel = KIND_LABELS[kindKey];
  const statusLabel = STATUS_LABELS[item.status] ?? item.status;
  const sign = item.direction === 'inflow' ? '+' : item.direction === 'outflow' ? '-' : '';
  const amountFormatted = `฿${formatBahtAmount(item.amount)}`;

  const startCompact = toCompactDate(item.date);
  const endCompact = toCompactDate(addDays(item.date, 1));

  const summaryText = `[${kindLabel}] ${item.title} (${sign}${amountFormatted}) - ${statusLabel}`;

  const descriptionParts: string[] = [
    `ประเภท: ${kindLabel}`,
    `จำนวนเงิน: ${sign}${amountFormatted}`,
    `สถานะ: ${statusLabel}`,
  ];

  if (item.categoryName) {
    descriptionParts.push(`หมวดหมู่: ${item.categoryName}`);
  }
  if (item.notes && item.notes.trim().length > 0) {
    descriptionParts.push(`บันทึก: ${item.notes.trim()}`);
  }

  return [
    'BEGIN:VEVENT',
    `UID:cpk-${item.kind}-${sanitizeUidPart(item.id)}@cpk.finance`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${startCompact}`,
    `DTEND;VALUE=DATE:${endCompact}`,
    `SUMMARY:${escapeIcsText(summaryText)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    `CATEGORIES:CPK Finance,${item.kind}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
  ];
}

/**
 * Pure RFC-5545 iCalendar (.ics) generator compatible with Apple Calendar,
 * Apple Reminders, and Google Calendar.
 */
export function generatePlannerIcs(options: GeneratePlannerIcsOptions): string {
  const dtStamp = formatUtcTimestamp();
  const baseCalName = 'CPK Finance Mochi Planner';
  const trimmedMonthLabel = options.monthLabel?.trim();
  const calName = trimmedMonthLabel ? `${baseCalName} - ${trimmedMonthLabel}` : baseCalName;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CPK Finance//Mochi Planner//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];

  for (const task of options.tasks) {
    lines.push(...buildTaskEventLines(task, dtStamp));
  }

  if (options.calendarItems && options.calendarItems.length > 0) {
    for (const item of options.calendarItems) {
      lines.push(...buildCommitmentEventLines(item, dtStamp));
    }
  }

  lines.push('END:VCALENDAR');

  return `${lines.join(CRLF)}${CRLF}`;
}

/**
 * Trigger a browser download of an RFC-5545 `.ics` file.
 */
export function downloadPlannerIcs(icsContent: string, filename?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const dateStr = getTodayDateString();
  const resolvedFilename = filename?.trim() || `CPK_Mochi_Planner_${dateStr}.ics`;
  const finalFilename = resolvedFilename.toLowerCase().endsWith('.ics')
    ? resolvedFilename
    : `${resolvedFilename}.ics`;

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = finalFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

export class IcsExportService {
  public static escapeIcsText = escapeIcsText;
  public static generatePlannerIcs = generatePlannerIcs;
  public static downloadPlannerIcs = downloadPlannerIcs;
}
