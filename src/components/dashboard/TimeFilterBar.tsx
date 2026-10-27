'use client';

import React from 'react';
import { Calendar, Filter } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TimeFilterPeriod } from '../../types/analytics';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const PERIODS: { id: TimeFilterPeriod; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'today', label: 'วันนี้' },
  { id: 'this_week', label: 'สัปดาห์นี้' },
  { id: 'this_month', label: 'เดือนนี้' },
  { id: 'this_year', label: 'ปีนี้' },
  { id: 'custom', label: 'กำหนดเอง' },
];

export const TimeFilterBar: React.FC = () => {
  const { filter, setFilter } = useFinance();

  const handlePeriodChange = (period: TimeFilterPeriod) => {
    SoundSynthesizer.playClickSound();
    setFilter((prev) => ({
      ...prev,
      period,
    }));
  };

  return (
    <div
      className="glass-card"
      style={{
        padding: '0.75rem 1.25rem',
        marginBottom: '1.5rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.85rem',
        borderRadius: 'var(--radius-pill)',
      }}
    >
      {/* Period Selection Segmented Pills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.375rem',
            color: 'var(--text-secondary)',
            fontSize: '0.8125rem',
            fontWeight: 600,
            marginRight: '0.35rem',
          }}
        >
          <Calendar size={15} color="var(--color-primary)" />
          <span>ช่วงเวลา:</span>
        </div>
        {PERIODS.map((p) => {
          const isActive = filter.period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePeriodChange(p.id)}
              style={{
                padding: '0.35rem 0.85rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.8125rem',
                fontWeight: isActive ? 600 : 500,
                backgroundColor: isActive ? 'var(--color-primary-gradient)' : 'rgba(148, 163, 184, 0.12)',
                background: isActive ? 'var(--color-primary-gradient)' : 'rgba(148, 163, 184, 0.12)',
                color: isActive ? '#ffffff' : 'var(--text-secondary)',
                border: isActive
                  ? '1px solid transparent'
                  : '1px solid var(--border-subtle)',
                boxShadow: isActive ? '0 2px 10px rgba(99, 102, 241, 0.4)' : 'none',
                transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                cursor: 'pointer',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.color = 'var(--text-primary)';
                  e.currentTarget.style.backgroundColor = 'rgba(99, 102, 241, 0.15)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.backgroundColor = 'rgba(148, 163, 184, 0.12)';
                }
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Custom Date Range Picker (shown when custom is selected) */}
      {filter.period === 'custom' && (
        <div
          className="animate-fade-in"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>ตั้งแต่:</span>
          <input
            type="date"
            value={filter.startDate || ''}
            onChange={(e) =>
              setFilter((prev) => ({
                ...prev,
                startDate: e.target.value || undefined,
              }))
            }
            className="form-input"
            style={{ width: 'auto', padding: '0.3rem 0.6rem', fontSize: '0.8125rem', borderRadius: 'var(--radius-pill)' }}
          />
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>ถึง:</span>
          <input
            type="date"
            value={filter.endDate || ''}
            onChange={(e) =>
              setFilter((prev) => ({
                ...prev,
                endDate: e.target.value || undefined,
              }))
            }
            className="form-input"
            style={{ width: 'auto', padding: '0.3rem 0.6rem', fontSize: '0.8125rem', borderRadius: 'var(--radius-pill)' }}
          />
        </div>
      )}

      {/* Type Filter Dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Filter size={15} color="var(--text-muted)" />
        <select
          value={filter.type || 'all'}
          onChange={(e) => {
            SoundSynthesizer.playClickSound();
            setFilter((prev) => ({
              ...prev,
              type: e.target.value as 'all' | 'income' | 'expense',
            }));
          }}
          className="form-select"
          style={{
            width: 'auto',
            padding: '0.35rem 0.85rem',
            fontSize: '0.8125rem',
            borderRadius: 'var(--radius-pill)',
            border: '1px solid var(--border-card)',
            cursor: 'pointer',
          }}
        >
          <option value="all">ประเภท: ทั้งหมด</option>
          <option value="income">เฉพาะรายรับ</option>
          <option value="expense">เฉพาะรายจ่าย</option>
        </select>
      </div>
    </div>
  );
};

export default TimeFilterBar;
