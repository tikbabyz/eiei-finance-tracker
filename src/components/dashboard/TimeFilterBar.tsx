'use client';

import React from 'react';
import { Calendar, Filter } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TimeFilterPeriod, TransactionFilter } from '../../types/analytics';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const PERIODS: { id: TimeFilterPeriod; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'today', label: 'วันนี้' },
  { id: 'this_week', label: 'สัปดาห์นี้' },
  { id: 'this_month', label: 'เดือนนี้' },
  { id: 'this_year', label: 'ปีนี้' },
  { id: 'custom', label: 'กำหนดเอง' },
];

export interface TimeFilterBarProps {
  value?: TransactionFilter;
  onChange?: (next: Partial<TransactionFilter>) => void;
  hideTypeFilter?: boolean;
  compact?: boolean;
}

export const TimeFilterBar: React.FC<TimeFilterBarProps> = ({
  value,
  onChange,
  hideTypeFilter = false,
  compact = false,
}) => {
  const { filter: globalFilter, setFilter: setGlobalFilter } = useFinance();

  const isControlled = value !== undefined && onChange !== undefined;
  const activeFilter = isControlled ? value : globalFilter;

  const updateFilter = (patch: Partial<TransactionFilter>) => {
    if (isControlled) {
      onChange(patch);
    } else {
      setGlobalFilter((prev) => ({
        ...prev,
        ...patch,
      }));
    }
  };

  const handlePeriodChange = (period: TimeFilterPeriod) => {
    SoundSynthesizer.playClickSound();
    updateFilter({ period });
  };

  return (
    <div
      className="fintech-card"
      data-testid="time-filter-bar"
      style={{
        padding: compact ? '0.7rem 1rem' : '0.85rem 1.25rem',
        marginBottom: compact ? '1rem' : '1.35rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.8rem',
        borderRadius: 'var(--radius-lg)',
      }}
    >
      {/* Period Selection Segmented Controls */}
      <div
        role="group"
        aria-label="เลือกช่วงเวลา"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            color: 'var(--text-secondary)',
            fontSize: '0.8125rem',
            fontWeight: 600,
            marginRight: '0.25rem',
          }}
        >
          <Calendar size={15} color="var(--color-primary)" aria-hidden="true" />
          <span>ช่วงเวลา:</span>
        </div>

        {PERIODS.map((p) => {
          const isActive = activeFilter.period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => handlePeriodChange(p.id)}
              data-testid={`period-btn-${p.id}`}
              style={{
                padding: '0.4rem 0.9rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.8125rem',
                fontWeight: isActive ? 600 : 500,
                backgroundColor: isActive ? 'var(--accent-primary)' : 'var(--bg-surface-2)',
                color: isActive ? 'var(--text-on-primary)' : 'var(--text-secondary)',
                border: isActive ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                boxShadow: isActive ? 'var(--shadow-xs)' : 'none',
                transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
                cursor: 'pointer',
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Custom Date Range Picker (shown when custom is selected) */}
      {activeFilter.period === 'custom' && (
        <div
          className="animate-fade-in"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.8125rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span>ตั้งแต่</span>
            <input
              type="date"
              aria-label="วันที่เริ่มต้น"
              value={activeFilter.startDate || ''}
              onChange={(e) =>
                updateFilter({
                  startDate: e.target.value || undefined,
                })
              }
              className="input-field"
              style={{
                width: 'auto',
                padding: '0.325rem 0.65rem',
                fontSize: '0.8125rem',
                borderRadius: '10px',
              }}
            />
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.8125rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span>ถึง</span>
            <input
              type="date"
              aria-label="วันที่สิ้นสุด"
              value={activeFilter.endDate || ''}
              onChange={(e) =>
                updateFilter({
                  endDate: e.target.value || undefined,
                })
              }
              className="input-field"
              style={{
                width: 'auto',
                padding: '0.325rem 0.65rem',
                fontSize: '0.8125rem',
                borderRadius: '10px',
              }}
            />
          </label>
        </div>
      )}

      {/* Optional Type Filter Dropdown */}
      {!hideTypeFilter && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Filter size={15} color="var(--text-muted)" aria-hidden="true" />
          <select
            aria-label="กรองตามประเภทธุรกรรม"
            value={activeFilter.type || 'all'}
            onChange={(e) => {
              SoundSynthesizer.playClickSound();
              updateFilter({
                type: e.target.value as 'all' | 'income' | 'expense',
              });
            }}
            className="form-select"
            style={{
              width: 'auto',
              padding: '0.375rem 0.8rem',
              fontSize: '0.8125rem',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            <option value="all">ประเภท: ทั้งหมด</option>
            <option value="income">เฉพาะรายรับ</option>
            <option value="expense">เฉพาะรายจ่าย</option>
          </select>
        </div>
      )}
    </div>
  );
};

export default TimeFilterBar;
