'use client';

import React, { useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Target, Settings, AlertTriangle, CheckCircle, AlertOctagon, TrendingDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CategoryIcon } from '../ui/CategoryIcon';
import { BudgetSettingModal } from './BudgetSettingModal';

export const BudgetOverviewCard: React.FC = () => {
  const { budgetSummary, selectedBudgetMonth, setSelectedBudgetMonth } = useFinance();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { totalBudget, totalSpent, totalRemaining, overallPercentage, overallStatus, categories } =
    budgetSummary;

  // Change month handlers
  const handlePrevMonth = () => {
    if (!selectedBudgetMonth) return;
    const [year, month] = selectedBudgetMonth.split('-').map(Number);
    const date = new Date(year, month - 2, 1);
    setSelectedBudgetMonth(date.toISOString().slice(0, 7));
  };

  const handleNextMonth = () => {
    if (!selectedBudgetMonth) return;
    const [year, month] = selectedBudgetMonth.split('-').map(Number);
    const date = new Date(year, month, 1);
    setSelectedBudgetMonth(date.toISOString().slice(0, 7));
  };

  const getStatusColor = (status: 'safe' | 'warning' | 'danger') => {
    switch (status) {
      case 'danger':
        return 'var(--color-danger, #ef4444)';
      case 'warning':
        return 'var(--color-warning, #f59e0b)';
      default:
        return 'var(--color-success, #10b981)';
    }
  };

  const getStatusBadge = (status: 'safe' | 'warning' | 'danger', pct: number) => {
    switch (status) {
      case 'danger':
        return {
          icon: <AlertOctagon size={14} />,
          text: `เกินงบ (${pct}%)`,
          bg: 'rgba(239, 68, 68, 0.12)',
          color: '#ef4444',
        };
      case 'warning':
        return {
          icon: <AlertTriangle size={14} />,
          text: `ใกล้แตะงบ (${pct}%)`,
          bg: 'rgba(245, 158, 11, 0.12)',
          color: '#f59e0b',
        };
      default:
        return {
          icon: <CheckCircle size={14} />,
          text: `ปกติ (${pct}%)`,
          bg: 'rgba(16, 185, 129, 0.12)',
          color: '#10b981',
        };
    }
  };

  const overallBadge = getStatusBadge(overallStatus, overallPercentage);
  const overallColor = getStatusColor(overallStatus);

  return (
    <>
      <Card
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-card)',
          marginBottom: '2rem',
        }}
      >
        {/* Header Bar: Month Selector & Setting Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1.25rem',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Target size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                แผนงบประมาณรายจ่าย
              </h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                ควบคุมและติดตามการใช้จ่ายไม่ให้เกินเป้าหมายในแต่ละเดือน
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Month Navigator */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: 'var(--radius-pill)',
                border: '1px solid var(--border-card)',
                backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                padding: '0.2rem 0.35rem',
              }}
            >
              <button
                type="button"
                onClick={handlePrevMonth}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  color: 'var(--text-muted)',
                }}
                title="เดือนก่อนหน้า"
              >
                <ChevronLeft size={16} />
              </button>

              <input
                type="month"
                value={selectedBudgetMonth}
                onChange={(e) => setSelectedBudgetMonth(e.target.value)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'var(--text-main)',
                  padding: '0.1rem 0.5rem',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              />

              <button
                type="button"
                onClick={handleNextMonth}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  color: 'var(--text-muted)',
                }}
                title="เดือนถัดไป"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={<Settings size={16} />}
              onClick={() => setIsModalOpen(true)}
            >
              ตั้งค่างบประมาณ
            </Button>
          </div>
        </div>

        {/* Content Body */}
        {totalBudget > 0 ? (
          <div style={{ paddingTop: '1.25rem' }}>
            {/* Top Metrics Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              {/* Total Budget Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-elevated, rgba(99, 102, 241, 0.04))',
                  border: '1px solid var(--border-card)',
                }}
              >
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>งบประมาณรวมที่ตั้งไว้</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.25rem' }}>
                  ฿{totalBudget.toLocaleString()}
                </div>
              </div>

              {/* Total Spent Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                  border: '1px solid var(--border-card)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>ใช้จ่ายไปแล้วในเดือนนี้</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.15rem 0.5rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: overallBadge.bg,
                      color: overallBadge.color,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  >
                    {overallBadge.icon}
                    {overallBadge.text}
                  </span>
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: overallColor, marginTop: '0.25rem' }}>
                  ฿{totalSpent.toLocaleString()}
                </div>
              </div>

              {/* Remaining Card */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                  border: '1px solid var(--border-card)',
                }}
              >
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                  {totalRemaining >= 0 ? 'งบประมาณคงเหลือ' : 'ยอดที่ใช้เกินงบ'}
                </span>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    color: totalRemaining >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
                    marginTop: '0.25rem',
                  }}
                >
                  {totalRemaining < 0 && '-'}฿{Math.abs(totalRemaining).toLocaleString()}
                </div>
              </div>
            </div>

            {/* Overall Progress Gauge */}
            <div style={{ marginBottom: '2rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: '0.5rem',
                }}
              >
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  ความคืบหน้างบประมาณรวม
                </span>
                <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: overallColor }}>
                  {overallPercentage}%
                </span>
              </div>

              <div
                style={{
                  width: '100%',
                  height: '14px',
                  backgroundColor: 'var(--bg-input, rgba(0,0,0,0.06))',
                  borderRadius: 'var(--radius-pill)',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, overallPercentage)}%`,
                    height: '100%',
                    backgroundColor: overallColor,
                    borderRadius: 'var(--radius-pill)',
                    transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
              </div>
            </div>

            {/* Category Limits Breakdown */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1rem',
                }}
              >
                <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: 'var(--text-main)' }}>
                  เพดานงบรายหมวดหมู่ ({categories.length} หมวด)
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  แจ้งเตือนเมื่อใช้แตะ 75% และ 100%
                </span>
              </div>

              {categories.length === 0 ? (
                <div
                  style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                    border: '1px dashed var(--border-card)',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.875rem',
                  }}
                >
                  ยังไม่ได้กำหนดเพดานงบแยกรายหมวดหมู่ (คลิกปุ่ม &quot;ตั้งค่างบประมาณ&quot; ด้านบนเพื่อกำหนดเฉพาะหมวด)
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                  {categories.map((cat) => {
                    const catBadge = getStatusBadge(cat.status, cat.percentage);
                    const catColor = getStatusColor(cat.status);

                    return (
                      <div
                        key={cat.categoryId}
                        style={{
                          padding: '0.875rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                          border: '1px solid var(--border-card)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                            marginBottom: '0.5rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                            <CategoryIcon icon={cat.icon} name={cat.categoryName} color={cat.color} size={32} />
                            <div>
                              <span style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-main)' }}>
                                {cat.categoryName}
                              </span>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                ใช้ไป ฿{cat.spent.toLocaleString()} / เพดาน ฿{cat.limit.toLocaleString()}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {cat.remaining >= 0 ? 'คงเหลือ: ' : 'เกินงบ: '}
                              </span>
                              <strong
                                style={{
                                  fontSize: '0.875rem',
                                  color: cat.remaining >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
                                }}
                              >
                                ฿{Math.abs(cat.remaining).toLocaleString()}
                              </strong>
                            </div>

                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.2rem 0.5rem',
                                borderRadius: 'var(--radius-pill)',
                                backgroundColor: catBadge.bg,
                                color: catBadge.color,
                                fontSize: '0.75rem',
                                fontWeight: 600,
                              }}
                            >
                              {catBadge.icon}
                              {cat.percentage}%
                            </span>
                          </div>
                        </div>

                        {/* Category Progress Bar */}
                        <div
                          style={{
                            width: '100%',
                            height: '8px',
                            backgroundColor: 'var(--bg-input, rgba(0,0,0,0.06))',
                            borderRadius: 'var(--radius-pill)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.min(100, cat.percentage)}%`,
                              height: '100%',
                              backgroundColor: catColor,
                              borderRadius: 'var(--radius-pill)',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Empty Budget State */
          <div
            style={{
              padding: '2.5rem 1rem',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Target size={32} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>
                ยังไม่ได้กำหนดงบประมาณประจำเดือน {selectedBudgetMonth}
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0, maxWidth: '420px' }}>
                การกำหนดงบประมาณจะช่วยให้คุณวางแผน ควบคุมรายจ่าย และไม่ใช้เงินเกินตัวในแต่ละเดือน
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              icon={<Settings size={18} />}
              onClick={() => setIsModalOpen(true)}
            >
              กำหนดงบประมาณเดือนนี้ทันที
            </Button>
          </div>
        )}
      </Card>

      {/* Budget Setting Modal */}
      <BudgetSettingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        targetMonth={selectedBudgetMonth}
      />
    </>
  );
};
