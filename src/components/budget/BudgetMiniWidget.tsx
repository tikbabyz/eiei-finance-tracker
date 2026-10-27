'use client';

import React from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Target, ArrowRight, AlertTriangle, CheckCircle, AlertOctagon } from 'lucide-react';

export const BudgetMiniWidget: React.FC = () => {
  const { budgetSummary, setActiveTab } = useFinance();

  const { totalBudget, totalSpent, totalRemaining, overallPercentage, overallStatus } = budgetSummary;

  const getStatusColor = () => {
    switch (overallStatus) {
      case 'danger':
        return 'var(--color-expense)';
      case 'warning':
        return 'var(--color-warning)';
      default:
        return 'var(--color-income)';
    }
  };

  const getStatusBadge = () => {
    switch (overallStatus) {
      case 'danger':
        return {
          icon: <AlertOctagon size={13} />,
          text: 'เกินงบประมาณแล้ว',
          bg: 'var(--color-expense-bg)',
          color: 'var(--color-expense)',
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={13} />,
          text: 'ใกล้แตะเพดานงบ (≥75%)',
          bg: 'var(--color-warning-bg)',
          color: 'var(--color-warning)',
        };
      default:
        return {
          icon: <CheckCircle size={13} />,
          text: 'อยู่ในเกณฑ์ปกติ',
          bg: 'var(--color-income-bg)',
          color: 'var(--color-income)',
        };
    }
  };

  const statusBadge = getStatusBadge();
  const statusColor = getStatusColor();

  return (
    <div
      className="glass-card"
      style={{
        padding: '1.5rem',
        marginBottom: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Target size={18} color="var(--color-primary)" />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            งบประมาณการใช้จ่ายประจำเดือน
          </h3>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            ({budgetSummary.month || 'เดือนปัจจุบัน'})
          </span>
        </div>

        {totalBudget > 0 ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: statusBadge.color,
              backgroundColor: statusBadge.bg,
              padding: '0.2rem 0.6rem',
              borderRadius: 'var(--radius-pill)',
            }}
          >
            {statusBadge.icon}
            <span>{statusBadge.text}</span>
          </div>
        ) : (
          <button
            onClick={() => setActiveTab('budget')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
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
                ฿{totalSpent.toLocaleString()}
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {' '}
                / ฿{totalBudget.toLocaleString()} ({overallPercentage}%)
              </span>
            </div>
            <div style={{ fontSize: '0.875rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>
                {totalRemaining >= 0 ? 'งบคงเหลือ: ' : 'เกินงบไป: '}
              </span>
              <strong className="stat-number" style={{ color: totalRemaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)', fontSize: '1.05rem' }}>
                ฿{Math.abs(totalRemaining).toLocaleString()}
              </strong>
            </div>
          </div>

          {/* Slim Clean Progress Bar */}
          <div
            style={{
              width: '100%',
              height: '7px',
              backgroundColor: 'rgba(148, 163, 184, 0.18)',
              borderRadius: 'var(--radius-pill)',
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
          </div>

          <div
            style={{
              marginTop: '0.75rem',
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            <button
              onClick={() => setActiveTab('budget')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.375rem',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--color-primary)',
                cursor: 'pointer',
              }}
            >
              ดูรายละเอียดหมวดหมู่และเป้าหมายการออม <ArrowRight size={14} />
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
            gap: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border-card)',
          }}
        >
          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            ยังไม่ได้กำหนดงบประมาณสำหรับเดือนนี้ เริ่มต้นวางแผนรายจ่ายเพื่อวินัยทางการเงินที่ดีขึ้น
          </span>
          <button
            onClick={() => setActiveTab('budget')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
              background: 'var(--color-primary-gradient)',
              color: '#ffffff',
              padding: '0.4rem 0.875rem',
              borderRadius: 'var(--radius-pill)',
              fontWeight: 600,
              fontSize: '0.8125rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            กำหนดงบประมาณตอนนี้
          </button>
        </div>
      )}
    </div>
  );
};

export default BudgetMiniWidget;
