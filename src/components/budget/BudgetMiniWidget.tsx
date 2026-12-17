'use client';

import React from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Target, ArrowRight, AlertTriangle, CheckCircle, AlertOctagon, Gauge } from 'lucide-react';
import { formatThaiMonthAD, getCurrentMonthString } from '../../utils/dateUtils';
import { BudgetPacingStatus } from '../../types/budget';

function getPacingBadgeMeta(pacingStatus: BudgetPacingStatus) {
  switch (pacingStatus) {
    case 'over':
      return {
        text: 'เกินงบ',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
      };
    case 'fast':
      return {
        text: 'ใช้เร็วกว่ากำหนด',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
      };
    default:
      return {
        text: 'ตามแผน',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
      };
  }
}

export function BudgetMiniWidget() {
  const { currentMonthBudgetSummary, setActiveTab } = useFinance();

  const {
    month,
    totalBudget,
    totalSpent,
    totalRemaining,
    overallPercentage,
    overallStatus,
    elapsedMonthPct,
    pacingStatus,
  } = currentMonthBudgetSummary;

  const displayMonth = formatThaiMonthAD(month || getCurrentMonthString());

  const statusColor =
    overallStatus === 'danger'
      ? 'var(--color-expense)'
      : overallStatus === 'warning'
        ? 'var(--color-warning)'
        : 'var(--color-income)';

  const statusBadge =
    overallStatus === 'danger'
      ? {
          icon: <AlertOctagon size={13} />,
          text: 'เกินงบประมาณแล้ว',
          bg: 'var(--color-expense-bg)',
          color: 'var(--color-expense)',
        }
      : overallStatus === 'warning'
        ? {
            icon: <AlertTriangle size={13} />,
            text: 'ใกล้แตะเพดานงบ (≥75%)',
            bg: 'var(--color-warning-bg)',
            color: 'var(--color-warning)',
          }
        : {
            icon: <CheckCircle size={13} />,
            text: 'อยู่ในเกณฑ์ปกติ',
            bg: 'var(--color-income-bg)',
            color: 'var(--color-income)',
          };

  const pacingMeta = getPacingBadgeMeta(pacingStatus);

  return (
    <div
      className="fintech-card"
      style={{
        padding: '1.25rem 1.35rem',
        marginBottom: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.875rem',
          flexWrap: 'wrap',
          gap: '0.625rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Target size={18} color="var(--color-primary)" />
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            งบประมาณประจำเดือน
          </h3>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            ({displayMonth})
          </span>
        </div>

        {totalBudget > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 600,
                color: pacingMeta.color,
                backgroundColor: pacingMeta.bg,
                padding: '0.2rem 0.55rem',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              <Gauge size={12} />
              <span>{pacingMeta.text}</span>
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 600,
                color: statusBadge.color,
                backgroundColor: statusBadge.bg,
                padding: '0.2rem 0.55rem',
                borderRadius: 'var(--radius-pill)',
              }}
            >
              {statusBadge.icon}
              <span>{statusBadge.text}</span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab('planner')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'var(--color-primary)',
              cursor: 'pointer',
            }}
          >
            ตั้งค่างบประมาณ <ArrowRight size={14} />
          </button>
        )}
      </div>

      {totalBudget > 0 ? (
        <div>
          {/* Numbers Row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.625rem',
            }}
          >
            <div>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>ใช้จ่ายไปแล้ว: </span>
              <span className="stat-number" style={{ fontSize: '1.15rem', fontWeight: 700, color: statusColor }}>
                ฿{totalSpent.toLocaleString('th-TH')}
              </span>
              <span className="stat-number" style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {' '}
                / ฿{totalBudget.toLocaleString('th-TH')} ({overallPercentage}%)
              </span>
            </div>
            <div style={{ fontSize: '0.875rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                {totalRemaining >= 0 ? 'งบคงเหลือ: ' : 'เกินงบไป: '}
              </span>
              <strong
                className="stat-number"
                style={{
                  color: totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  fontSize: '1.05rem',
                }}
              >
                ฿{Math.abs(totalRemaining).toLocaleString('th-TH')}
              </strong>
            </div>
          </div>

          {/* Slim Clean Progress Bar with Elapsed-Month Marker */}
          <div
            style={{
              width: '100%',
              height: '8px',
              backgroundColor: 'var(--bg-surface-2)',
              borderRadius: 'var(--radius-pill)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.min(100, overallPercentage)}%`,
                height: '100%',
                backgroundColor: statusColor,
                borderRadius: 'var(--radius-pill)',
                transition: 'width 0.4s ease',
              }}
            />
            {elapsedMonthPct > 0 && elapsedMonthPct < 100 && (
              <div
                title={`เวลาของเดือนผ่านไปแล้ว ${elapsedMonthPct}%`}
                style={{
                  position: 'absolute',
                  left: `${elapsedMonthPct}%`,
                  top: 0,
                  bottom: 0,
                  width: '2px',
                  backgroundColor: 'var(--text-primary)',
                  opacity: 0.55,
                }}
              />
            )}
          </div>

          <div
            style={{
              marginTop: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              เวลาของเดือนผ่านไป <strong className="stat-number">{elapsedMonthPct}%</strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('planner')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--color-primary)',
                cursor: 'pointer',
              }}
            >
              จัดการงบประมาณและแผนการเงิน <ArrowRight size={14} />
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px dashed var(--border-color)',
          }}
        >
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            ยังไม่ได้กำหนดงบประมาณสำหรับ {displayMonth} เริ่มวางแผนรายจ่ายเพื่อคุมจังหวะการใช้เงิน
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('planner')}
            className="btn-custom btn-primary btn-sm"
          >
            กำหนดงบประมาณตอนนี้
          </button>
        </div>
      )}
    </div>
  );
}

export default BudgetMiniWidget;
