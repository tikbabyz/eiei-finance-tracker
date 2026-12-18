'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  formatThaiMonthAD,
  getCurrentMonthString,
  getDaysInMonth,
  getTodayDateString,
  isValidCalendarDate,
  isValidMonthString,
  parseLocalDate,
  stepMonth,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface DateInputProps {
  id?: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void; // emits YYYY-MM-DD or ''
  placeholder?: string; // default 'dd/mm/yyyy'
  ariaLabel?: string;
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
  clearable?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  compact?: boolean;
}

interface PopoverPosition {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
}

interface CalendarDayCell {
  iso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
}

const WEEKDAY_LABELS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;
const POPOVER_WIDTH = 288;
const ESTIMATED_POPOVER_HEIGHT = 336;
const VIEWPORT_MARGIN = 8;
const POPOVER_GAP = 6;

const emptySubscribe = () => () => {};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoToDisplayDate(iso: string): string {
  if (!iso || !isValidCalendarDate(iso)) return '';
  const [yyyy, mm, dd] = iso.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

export function parseDisplayDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Accept pasted ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidCalendarDate(trimmed) ? trimmed : null;
  }

  // Accept compact 8-digit ddmmyyyy
  const compactMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(trimmed);
  if (compactMatch) {
    const iso = `${compactMatch[3]}-${compactMatch[2]}-${compactMatch[1]}`;
    return isValidCalendarDate(iso) ? iso : null;
  }

  // Accept d/m/yyyy or dd/mm/yyyy (also supporting - or . separators)
  const slashMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (slashMatch) {
    const dd = slashMatch[1].padStart(2, '0');
    const mm = slashMatch[2].padStart(2, '0');
    const yyyy = slashMatch[3];
    const iso = `${yyyy}-${mm}-${dd}`;
    return isValidCalendarDate(iso) ? iso : null;
  }

  return null;
}

function isDateWithinBounds(iso: string, min?: string, max?: string): boolean {
  if (min && isValidCalendarDate(min) && iso < min) return false;
  if (max && isValidCalendarDate(max) && iso > max) return false;
  return true;
}

function buildCalendarCells(monthStr: string): CalendarDayCell[] {
  const safeMonth = isValidMonthString(monthStr) ? monthStr : getCurrentMonthString();
  const [yearPart, monthPart] = safeMonth.split('-');
  const year = Number.parseInt(yearPart, 10);
  const month = Number.parseInt(monthPart, 10);

  const firstDayWeekday = parseLocalDate(`${safeMonth}-01`).getDay(); // 0=Sun..6=Sat
  const daysInMonth = getDaysInMonth(year, month);

  const prevMonthStr = stepMonth(safeMonth, -1);
  const [prevYearPart, prevMonthPart] = prevMonthStr.split('-');
  const prevMonthDays = getDaysInMonth(
    Number.parseInt(prevYearPart, 10),
    Number.parseInt(prevMonthPart, 10)
  );

  const cells: CalendarDayCell[] = [];

  // Leading days from previous month
  for (let i = firstDayWeekday - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i;
    cells.push({
      iso: `${prevMonthStr}-${pad2(dayNum)}`,
      dayNumber: dayNum,
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: `${safeMonth}-${pad2(d)}`,
      dayNumber: d,
      isCurrentMonth: true,
    });
  }

  // Trailing days from next month to finish the final 7-day row
  const nextMonthStr = stepMonth(safeMonth, 1);
  const trailingCount = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= trailingCount; d++) {
    cells.push({
      iso: `${nextMonthStr}-${pad2(d)}`,
      dayNumber: d,
      isCurrentMonth: false,
    });
  }

  return cells;
}

export const DateInput: React.FC<DateInputProps> = ({
  id,
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  ariaLabel,
  min,
  max,
  clearable = false,
  required = false,
  disabled = false,
  className,
  style,
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const [viewMonth, setViewMonth] = useState<string>(() =>
    isValidCalendarDate(value) ? value.slice(0, 7) : getCurrentMonthString()
  );
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const todayStr = getTodayDateString();
  const formattedValue = formatIsoToDisplayDate(value);
  const displayValue = isEditing ? draftText : formattedValue;

  const isInvalidDraft = useMemo(() => {
    if (!isEditing) return false;
    const trimmed = draftText.trim();
    if (!trimmed) return false;
    const parts = trimmed.split(/[/.-]/);
    const looksComplete =
      trimmed.length >= 10 || (parts.length === 3 && parts[2].length === 4);
    if (!looksComplete) return false;
    const parsed = parseDisplayDateToIso(trimmed);
    return !parsed || !isDateWithinBounds(parsed, min, max);
  }, [isEditing, draftText, min, max]);

  const calendarCells = useMemo(() => buildCalendarCells(viewMonth), [viewMonth]);

  const computePosition = useCallback((): PopoverPosition | null => {
    const anchor = containerRef.current;
    if (!anchor || typeof window === 'undefined') return null;

    const rect = anchor.getBoundingClientRect();
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const left = Math.min(Math.max(VIEWPORT_MARGIN, rect.left), maxLeft);

    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - VIEWPORT_MARGIN;

    if (spaceBelow >= ESTIMATED_POPOVER_HEIGHT || spaceBelow >= spaceAbove) {
      return { left, top: rect.bottom + POPOVER_GAP, width };
    }
    return { left, bottom: window.innerHeight - rect.top + POPOVER_GAP, width };
  }, []);

  const openPopover = useCallback(() => {
    if (disabled) return;
    const targetMonth = isValidCalendarDate(value)
      ? value.slice(0, 7)
      : min && isValidCalendarDate(min) && min > todayStr
        ? min.slice(0, 7)
        : getCurrentMonthString();
    setViewMonth(targetMonth);
    setPopoverPos(computePosition());
    setIsOpen(true);
  }, [disabled, value, min, todayStr, computePosition]);

  const closePopover = useCallback(() => {
    setIsOpen(false);
    setHoveredIso(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      setPopoverPos(computePosition());
    };

    const handleOutsideMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closePopover();
    };

    // Capture phase so Escape closes the date popover before any parent Modal receives it
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closePopover();
        inputRef.current?.focus();
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleOutsideMouseDown);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, computePosition, closePopover]);

  const commitDraft = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        if (!required) {
          if (value !== '') onChange('');
        }
        return;
      }

      const parsed = parseDisplayDateToIso(trimmed);
      if (parsed && isDateWithinBounds(parsed, min, max)) {
        if (parsed !== value) {
          onChange(parsed);
        }
        setViewMonth(parsed.slice(0, 7));
      }
    },
    [required, value, onChange, min, max]
  );

  const handleInputFocus = () => {
    if (disabled) return;
    setDraftText(formattedValue);
    setIsEditing(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const prev = isEditing ? draftText : formattedValue;
    const raw = e.target.value;

    // Handle pasted ISO YYYY-MM-DD directly
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) && isValidCalendarDate(raw.trim())) {
      const iso = raw.trim();
      const formatted = formatIsoToDisplayDate(iso);
      setIsEditing(true);
      setDraftText(formatted);
      if (isDateWithinBounds(iso, min, max)) {
        if (iso !== value) onChange(iso);
        setViewMonth(iso.slice(0, 7));
      }
      return;
    }

    // Handle pasted 8-digit ddmmyyyy
    const digitsOnly = raw.replace(/\D/g, '');
    if (raw.length - prev.length >= 4 && digitsOnly.length === 8) {
      const formatted = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
      setIsEditing(true);
      setDraftText(formatted);
      const parsed = parseDisplayDateToIso(formatted);
      if (parsed && isDateWithinBounds(parsed, min, max)) {
        if (parsed !== value) onChange(parsed);
        setViewMonth(parsed.slice(0, 7));
      }
      return;
    }

    // Normalize separators to '/' and keep only valid date characters
    let sanitized = raw.replace(/[-.]/g, '/').replace(/[^\d/]/g, '').slice(0, 10);

    // Auto-insert '/' smoothly when typing forward
    const isAdding = sanitized.length > prev.length;
    if (isAdding) {
      if (/^\d{2}$/.test(sanitized)) {
        sanitized = `${sanitized}/`;
      } else if (/^\d{2}\/\d{2}$/.test(sanitized)) {
        sanitized = `${sanitized}/`;
      }
    }

    setIsEditing(true);
    setDraftText(sanitized);

    // Emit immediately once a complete valid dd/mm/yyyy is entered
    if (sanitized.length === 10) {
      const parsed = parseDisplayDateToIso(sanitized);
      if (parsed && isDateWithinBounds(parsed, min, max)) {
        if (parsed !== value) onChange(parsed);
        setViewMonth(parsed.slice(0, 7));
      }
    }
  };

  const handleInputBlur = () => {
    commitDraft(draftText);
    setIsEditing(false);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (isOpen) {
        e.preventDefault();
      }
      commitDraft(draftText);
      setIsEditing(false);
      closePopover();
    } else if (e.key === 'ArrowDown' && !isOpen) {
      e.preventDefault();
      openPopover();
    }
  };

  const handleSelectIso = (iso: string) => {
    if (disabled || !isDateWithinBounds(iso, min, max)) return;
    SoundSynthesizer.playClickSound();
    onChange(iso);
    setIsEditing(false);
    setDraftText(formatIsoToDisplayDate(iso));
    setViewMonth(iso.slice(0, 7));
    closePopover();
  };

  const handleClear = () => {
    if (disabled) return;
    SoundSynthesizer.playClickSound();
    onChange('');
    setIsEditing(false);
    setDraftText('');
    closePopover();
  };

  const showInlineClear = clearable && Boolean(value) && !disabled;
  const isTodayAllowed = isDateWithinBounds(todayStr, min, max);

  const popoverNode =
    isOpen && isClient && popoverPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={ariaLabel ? `ปฏิทิน ${ariaLabel}` : 'ปฏิทินเลือกวันที่'}
            onMouseDown={(e) => {
              // Prevent blurring the text input before calendar button clicks fire
              e.preventDefault();
            }}
            className="animate-scale-in"
            style={{
              position: 'fixed',
              left: `${popoverPos.left}px`,
              ...(popoverPos.top !== undefined ? { top: `${popoverPos.top}px` } : {}),
              ...(popoverPos.bottom !== undefined ? { bottom: `${popoverPos.bottom}px` } : {}),
              width: `${popoverPos.width}px`,
              zIndex: 1500,
              backgroundColor: 'var(--surface-1)',
              border: '1.5px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-xl)',
              padding: '0.85rem',
              color: 'var(--text-primary)',
            }}
          >
            {/* Month Navigation Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '0.65rem',
              }}
            >
              <button
                type="button"
                aria-label="เดือนก่อนหน้า"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setViewMonth((m) => stepMonth(m, -1));
                }}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'background-color 0.14s ease, color 0.14s ease',
                }}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>

              <span
                style={{
                  fontFamily: 'var(--font-family-heading)',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  textAlign: 'center',
                  userSelect: 'none',
                }}
              >
                {formatThaiMonthAD(viewMonth)}
              </span>

              <button
                type="button"
                aria-label="เดือนถัดไป"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setViewMonth((m) => stepMonth(m, 1));
                }}
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'background-color 0.14s ease, color 0.14s ease',
                }}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            {/* 7-Column Weekday Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: '0.18rem',
                marginBottom: '0.35rem',
                textAlign: 'center',
              }}
            >
              {WEEKDAY_LABELS.map((label, idx) => (
                <span
                  key={label}
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '0.18rem 0',
                    color: idx === 0 ? 'var(--color-expense)' : 'var(--text-muted)',
                    userSelect: 'none',
                  }}
                >
                  {label}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div
              role="grid"
              aria-label={formatThaiMonthAD(viewMonth)}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: '0.18rem',
              }}
            >
              {calendarCells.map((cell) => {
                const isSelected = Boolean(value) && cell.iso === value;
                const isToday = cell.iso === todayStr;
                const isCellDisabled = !isDateWithinBounds(cell.iso, min, max);
                const isHovered = hoveredIso === cell.iso && !isCellDisabled && !isSelected;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isCellDisabled}
                    aria-label={formatIsoToDisplayDate(cell.iso)}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    onClick={() => handleSelectIso(cell.iso)}
                    onMouseEnter={() => setHoveredIso(cell.iso)}
                    onMouseLeave={() => setHoveredIso(null)}
                    className="stat-number"
                    style={{
                      height: '34px',
                      borderRadius: '10px',
                      fontSize: '0.82rem',
                      fontWeight: isSelected || isToday ? 700 : 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: isCellDisabled ? 'not-allowed' : 'pointer',
                      border: isToday && !isSelected
                        ? '1.5px solid var(--accent-primary)'
                        : '1.5px solid transparent',
                      background: isSelected
                        ? 'var(--color-primary-gradient)'
                        : isToday
                          ? 'var(--accent-primary-soft)'
                          : isHovered
                            ? 'var(--accent-primary-soft)'
                            : 'transparent',
                      color: isSelected
                        ? 'var(--text-on-primary)'
                        : isToday
                          ? 'var(--accent-primary)'
                          : cell.isCurrentMonth
                            ? 'var(--text-primary)'
                            : 'var(--text-muted)',
                      opacity: isCellDisabled ? 0.28 : cell.isCurrentMonth || isSelected ? 1 : 0.48,
                      boxShadow: isSelected ? 'var(--shadow-xs)' : 'none',
                      transition: 'background-color 0.12s ease, border-color 0.12s ease, transform 0.1s ease',
                    }}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            {/* Footer: Today + Optional Clear */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginTop: '0.7rem',
                paddingTop: '0.6rem',
                borderTop: '1px dashed var(--border-subtle)',
              }}
            >
              <button
                type="button"
                disabled={!isTodayAllowed}
                onClick={() => handleSelectIso(todayStr)}
                style={{
                  padding: '0.3rem 0.8rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--accent-primary-soft)',
                  border: '1px solid var(--accent-primary-border)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: isTodayAllowed ? 'pointer' : 'not-allowed',
                  opacity: isTodayAllowed ? 1 : 0.45,
                }}
              >
                วันนี้
              </button>

              {clearable && (
                <button
                  type="button"
                  disabled={!value}
                  onClick={handleClear}
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-muted)',
                    fontSize: '0.78rem',
                    fontWeight: 500,
                    cursor: value ? 'pointer' : 'not-allowed',
                    opacity: value ? 1 : 0.45,
                  }}
                >
                  ล้างวันที่
                </button>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        display: compact ? 'inline-flex' : 'flex',
        alignItems: 'center',
        width: compact ? (clearable ? '166px' : '152px') : '100%',
        ...style,
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={isInvalidDraft || undefined}
        required={required}
        disabled={disabled}
        value={displayValue}
        onFocus={handleInputFocus}
        onClick={() => {
          if (!isOpen && !disabled) openPopover();
        }}
        onChange={handleInputChange}
        onBlur={handleInputBlur}
        onKeyDown={handleInputKeyDown}
        className={`input-field stat-number ${className ?? ''}`.trim()}
        style={{
          width: '100%',
          ...(compact
            ? {
                padding: '0.325rem 0.65rem',
                paddingRight: showInlineClear ? '3.35rem' : '2.1rem',
                fontSize: '0.8125rem',
                borderRadius: '10px',
              }
            : {
                paddingRight: showInlineClear ? '4.1rem' : '2.55rem',
              }),
          ...(isInvalidDraft
            ? {
                borderColor: 'var(--color-expense)',
              }
            : {}),
        }}
      />

      <div
        style={{
          position: 'absolute',
          right: compact ? '0.28rem' : '0.45rem',
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.1rem',
        }}
      >
        {showInlineClear && (
          <button
            type="button"
            aria-label="ล้างวันที่"
            title="ล้างวันที่"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            style={{
              width: compact ? '22px' : '26px',
              height: compact ? '22px' : '26px',
              borderRadius: 'var(--radius-pill)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
              cursor: 'pointer',
            }}
          >
            <X size={compact ? 12 : 14} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          aria-label="เปิดปฏิทินเลือกวันที่"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          title="เลือกวันที่จากปฏิทิน"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (isOpen) {
              closePopover();
            } else {
              SoundSynthesizer.playClickSound();
              openPopover();
            }
          }}
          style={{
            width: compact ? '26px' : '30px',
            height: compact ? '26px' : '30px',
            borderRadius: 'var(--radius-sm)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isOpen ? 'var(--accent-primary)' : 'var(--text-secondary)',
            backgroundColor: isOpen ? 'var(--accent-primary-soft)' : 'transparent',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.14s ease, color 0.14s ease',
          }}
        >
          <Calendar size={compact ? 14 : 16} aria-hidden="true" />
        </button>
      </div>

      {popoverNode}
    </div>
  );
};

export default DateInput;
