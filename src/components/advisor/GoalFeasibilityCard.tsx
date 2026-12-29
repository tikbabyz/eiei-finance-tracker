'use client';

import React from 'react';
import {
  Target,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { InfoTip } from '../ui/InfoTip';
import { GoalFeasibilityReport, GoalFeasibilityStatus } from '../../types/advisor';
import { round2 } from '../../utils/dateUtils';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';

export interface GoalFeasibilityCardProps {
  report: GoalFeasibilityReport;
  capacityBasisLabel?: string;
}

function getGoalStatusMeta(status: GoalFeasibilityStatus, isEn: boolean) {
  switch (status) {
    case 'completed':
      return {
        label: isEn ? 'Completed' : 'บรรลุแล้ว',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        icon: <Sparkles size={12} />,
      };
    case 'on_track':
      return {
        label: isEn ? 'On Track' : 'ตามแผน',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        icon: <CheckCircle2 size={12} />,
      };
    case 'stretch':
      return {
        label: isEn ? 'Tight' : 'ตึงตัว',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
        icon: <AlertTriangle size={12} />,
      };
    case 'at_risk':
      return {
        label: isEn ? 'At Risk' : 'เสี่ยงไม่ทัน',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        icon: <AlertOctagon size={12} />,
      };
    case 'overdue':
      return {
        label: isEn ? 'Overdue' : 'เลยกำหนด',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        icon: <AlertOctagon size={12} />,
      };
    default:
      return {
        label: isEn ? 'No Deadline' : 'ไม่มีกำหนดวัน',
        color: 'var(--text-muted)',
        bg: 'var(--bg-card)',
        icon: <Clock size={12} />,
      };
  }
}

export const GoalFeasibilityCard: React.FC<GoalFeasibilityCardProps> = ({
  report,
  capacityBasisLabel,
}) => {
  const { setActiveTab } = useFinance();
  const { bi, formatDate, formatMonth, isEn, locale } = useTranslation();
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const capacityUsagePct =
    report.availableMonthlySavingsBudget > 0
      ? Math.min(
          100,
          Math.round(
            (report.totalRequiredMonthlySaving / report.availableMonthlySavingsBudget) * 100
          )
        )
      : report.totalRequiredMonthlySaving > 0
        ? 100
        : 0;

  const isShortfall = report.monthlySurplusOrGap < 0;

  return (
    <Card padding="lg">
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: '1.15rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Target size={20} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '1.06rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {bi('วิเคราะห์เป้าหมายการออม', 'Goal Feasibility')}
            </h2>
            <InfoTip
              text={bi(
                'เทียบยอดออมที่ต้องใช้ทุกเป้าหมายรวมกันกับกำลังการออมต่อเดือนของคุณ',
                'Compare total monthly savings needed across all goals against your monthly capacity'
              )}
            />
          </div>
        </div>
      </div>

      {/* Cross-Goal Capacity Bar */}
      <div
        style={{
          padding: '1rem 1.15rem',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: isShortfall ? 'var(--color-expense-bg)' : 'var(--bg-surface-2)',
          border: `1px solid ${isShortfall ? 'var(--color-expense-border)' : 'var(--border-color)'}`,
          marginBottom: '1.15rem',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.75rem',
            marginBottom: '0.85rem',
          }}
        >
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {bi('ยอดออมที่ต้องใช้รวมต่อเดือน', 'Total Monthly Savings Needed')}
            </span>
            <div
              className="stat-number"
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: isShortfall ? 'var(--color-expense)' : 'var(--text-primary)',
              }}
            >
              ฿{report.totalRequiredMonthlySaving.toLocaleString(numLocale)}{bi('/เดือน', '/mo')}
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {bi('กำลังออมต่อเดือนปัจจุบัน', 'Current Monthly Capacity')}
              {capacityBasisLabel ? ` (${capacityBasisLabel})` : ''}
            </span>
            <div
              className="stat-number"
              style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-income)' }}
            >
              ฿{report.availableMonthlySavingsBudget.toLocaleString(numLocale)}{bi('/เดือน', '/mo')}
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {isShortfall
                ? bi('ยังขาดกำลังออมต่อเดือน', 'Monthly Shortfall')
                : bi('กำลังออมเหลือเผื่อต่อเดือน', 'Monthly Buffer')}
            </span>
            <div
              className="stat-number"
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: isShortfall ? 'var(--color-expense)' : 'var(--color-income)',
              }}
            >
              {isShortfall ? '-' : '+'}฿
              {Math.abs(report.monthlySurplusOrGap).toLocaleString(numLocale)}{bi('/เดือน', '/mo')}
            </div>
          </div>
        </div>

        {/* Capacity Progress Bar */}
        <div
          style={{
            width: '100%',
            height: '9px',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: 'var(--bg-card)',
            overflow: 'hidden',
            marginBottom: '0.6rem',
          }}
        >
          <div
            style={{
              width: `${capacityUsagePct}%`,
              height: '100%',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: isShortfall
                ? 'var(--color-expense)'
                : capacityUsagePct > 85
                  ? 'var(--color-warning)'
                  : 'var(--color-income)',
              transition: 'width 0.4s ease',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.25rem',
              padding: '0.18rem 0.6rem',
              borderRadius: 'var(--radius-pill)',
              fontSize: '0.74rem',
              fontWeight: 700,
              backgroundColor: isShortfall ? 'var(--color-expense-bg)' : 'var(--color-income-bg)',
              color: isShortfall ? 'var(--color-expense)' : 'var(--color-income)',
            }}
          >
            {isShortfall ? bi('กำลังออมยังไม่พอ', 'Shortfall') : bi('กำลังออมเพียงพอ', 'On Track')} ({capacityUsagePct}%)
          </span>
          {report.summaryAdvice && <InfoTip text={report.summaryAdvice} />}
        </div>
      </div>

      {/* Per-Goal Breakdown Cards */}
      {report.goals.length === 0 ? (
        <div
          style={{
            padding: '2rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px dashed var(--border-color)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.65rem',
          }}
        >
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
            {bi(
              'ยังไม่มีเป้าหมายการออมในระบบ ตั้งเป้าหมายแรกเพื่อให้ระบบคำนวณแผนออมรายเดือนและรายวัน',
              'No savings goals yet. Set your first goal to calculate monthly and daily savings plans.'
            )}
          </p>
          <Button variant="success" size="sm" onClick={() => setActiveTab('planner')}>
            {bi('ตั้งเป้าหมายการออมในหน้าวางแผน', 'Set Savings Goal in Planner')}
          </Button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {report.goals.map((item) => {
            const meta = getGoalStatusMeta(item.status, isEn);
            const dailySaving = round2(item.requiredMonthlySaving / 30);

            return (
              <div
                key={item.goalId}
                style={{
                  padding: '0.95rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                      marginBottom: '0.45rem',
                    }}
                  >
                    <h3
                      style={{
                        fontSize: '0.9375rem',
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={item.goalName}
                    >
                      {item.goalName}
                    </h3>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.14rem 0.52rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: meta.bg,
                        color: meta.color,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {meta.icon}
                      {meta.label}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div
                    className="stat-number"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      color: 'var(--text-secondary)',
                      marginBottom: '0.3rem',
                    }}
                  >
                    <span>
                      {bi('ขาดอีก', 'Remaining')}{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        ฿{item.remainingAmount.toLocaleString(numLocale)}
                      </strong>
                    </span>
                    <span style={{ fontWeight: 700 }}>{item.progressPct}%</span>
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: '6px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--bg-card)',
                      overflow: 'hidden',
                      marginBottom: '0.6rem',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, item.progressPct)}%`,
                        height: '100%',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: meta.color,
                      }}
                    />
                  </div>

                  {/* Required Monthly & Daily Savings + Projected Completion */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.45rem',
                      marginBottom: '0.55rem',
                    }}
                  >
                    <div
                      style={{
                        padding: '0.45rem 0.6rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {bi('ต้องออมต่อเดือน / วัน', 'Required / mo & day')}
                      </div>
                      <div
                        className="stat-number"
                        style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}
                      >
                        {item.requiredMonthlySaving > 0
                          ? `฿${item.requiredMonthlySaving.toLocaleString(numLocale)}${bi('/ด.', '/mo')}`
                          : item.status === 'completed'
                            ? bi('ครบแล้ว', 'Done')
                            : bi('ยืดหยุ่น', 'Flexible')}
                      </div>
                      {item.requiredMonthlySaving > 0 && (
                        <div className="stat-number" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          ≈ ฿{dailySaving.toLocaleString(numLocale)}{bi('/วัน', '/day')}
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        padding: '0.45rem 0.6rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {bi('คาดว่าจะสำเร็จ', 'Est. Completion')}
                      </div>
                      <div
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: item.projectedCompletionMonth ? 'var(--color-primary)' : 'var(--text-muted)',
                        }}
                      >
                        {item.projectedCompletionMonth
                          ? formatMonth(item.projectedCompletionMonth)
                          : bi('รอเพิ่มกำลังออม', 'Needs more savings')}
                      </div>
                      {item.deadline && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {bi('เป้า:', 'Target:')} {formatDate(item.deadline)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.45,
                    margin: 0,
                  }}
                >
                  {item.advice}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default GoalFeasibilityCard;
