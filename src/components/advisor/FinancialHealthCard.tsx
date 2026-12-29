'use client';

import React from 'react';
import {
  Activity,
  PiggyBank,
  ShieldCheck,
  CreditCard,
  Repeat,
  Target,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { InfoTip } from '../ui/InfoTip';
import {
  FinancialHealthReport,
  HealthGrade,
  HealthPillar,
  HealthPillarKey,
} from '../../types/advisor';
import { useTranslation } from '../../i18n/useTranslation';

export interface FinancialHealthCardProps {
  report: FinancialHealthReport;
}

function getGradeMeta(
  grade: HealthGrade,
  isEn: boolean
): {
  label: string;
  color: string;
  bg: string;
  border: string;
} {
  switch (grade) {
    case 'excellent':
      return {
        label: isEn ? 'Excellent' : 'ดีเยี่ยม',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
    case 'good':
      return {
        label: isEn ? 'Good' : 'ดี',
        color: 'var(--color-info)',
        bg: 'var(--color-info-bg)',
        border: 'var(--color-info-border)',
      };
    case 'fair':
      return {
        label: isEn ? 'Fair' : 'ปานกลาง',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
        border: 'var(--color-warning-border)',
      };
    default:
      return {
        label: isEn ? 'Needs Attention' : 'ควรปรับปรุง',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
  }
}

function getPillarLabel(pillar: HealthPillar, isEn: boolean): string {
  if (!isEn) return pillar.label;
  switch (pillar.key) {
    case 'savings_rate':
      return 'Savings Rate';
    case 'emergency_fund':
      return 'Emergency Fund';
    case 'debt_service_ratio':
      return 'Debt Service Ratio (DSR)';
    case 'recurring_burden':
      return 'Recurring Burden';
    case 'budget_discipline':
      return 'Budget Discipline';
  }
}

function getPillarIcon(key: HealthPillarKey) {
  switch (key) {
    case 'savings_rate':
      return <PiggyBank size={17} />;
    case 'emergency_fund':
      return <ShieldCheck size={17} />;
    case 'debt_service_ratio':
      return <CreditCard size={17} />;
    case 'recurring_burden':
      return <Repeat size={17} />;
    case 'budget_discipline':
      return <Target size={17} />;
  }
}

function getPillarBenchmark(pillar: HealthPillar, isEn: boolean): string {
  if (pillar.key === 'debt_service_ratio') {
    return isEn ? 'BoT target ≤ 30% (warn > 40%)' : 'เกณฑ์ ธปท. ≤ 30% (เตือน > 40%)';
  }
  return pillar.benchmarkDisplay;
}

export const FinancialHealthCard: React.FC<FinancialHealthCardProps> = ({ report }) => {
  const { bi, formatMonth, isEn, locale } = useTranslation();
  const gradeMeta = getGradeMeta(report.grade, isEn);
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

  // SVG Circular Progress Gauge geometry
  const size = 136;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, report.overallScore));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const hasMonthlyDeficit = report.monthlyNet < 0;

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
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Activity size={21} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '1.06rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {bi('สุขภาพทางการเงิน', 'Financial Health')}
            </h2>
            <InfoTip
              text={bi(
                `ประเมินรอบเดือน ${formatMonth(report.month)} จาก 5 เสาหลักการเงินส่วนบุคคล`,
                `Assessment for ${formatMonth(report.month)} across 5 personal finance pillars`
              )}
            />
          </div>
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.3rem 0.8rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: gradeMeta.bg,
            border: `1px solid ${gradeMeta.border}`,
            color: gradeMeta.color,
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          {report.grade === 'excellent' || report.grade === 'good' ? (
            <Sparkles size={14} />
          ) : (
            <AlertTriangle size={14} />
          )}
          {bi('ระดับ:', 'Grade:')} {gradeMeta.label}
        </span>
      </div>

      {/* Hero Gauge + Overview Summary */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.5rem',
          padding: '1.1rem 1.25rem',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
          marginBottom: '1.25rem',
        }}
      >
        {/* SVG Circular Progress Gauge */}
        <div
          style={{
            position: 'relative',
            width: `${size}px`,
            height: `${size}px`,
            flexShrink: 0,
            marginInline: 'auto',
          }}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={bi(
              `คะแนนสุขภาพการเงิน ${clampedScore} จาก 100 คะแนน ระดับ ${gradeMeta.label}`,
              `Financial health score ${clampedScore} out of 100, grade ${gradeMeta.label}`
            )}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border-color)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={gradeMeta.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span
              className="stat-number"
              style={{
                fontSize: '2.1rem',
                fontWeight: 800,
                lineHeight: 1,
                color: gradeMeta.color,
              }}
            >
              {clampedScore}
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.18rem' }}>
              {bi('/ 100 คะแนน', '/ 100 pts')}
            </span>
          </div>
        </div>

        {/* Summary Narrative & Monthly Cashflow Snapshot */}
        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
          <p
            style={{
              fontSize: '0.95rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              lineHeight: 1.5,
              marginBottom: '0.85rem',
            }}
          >
            {report.summaryMessage}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
              gap: '0.6rem',
            }}
          >
            <div
              style={{
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {bi('รายรับเดือนนี้', 'Monthly Income')}
              </div>
              <div
                className="stat-number"
                style={{ fontSize: '0.975rem', fontWeight: 700, color: 'var(--color-income)' }}
              >
                ฿{report.monthlyIncome.toLocaleString(numLocale)}
              </div>
            </div>

            <div
              style={{
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {bi('รายจ่ายเดือนนี้', 'Monthly Expense')}
              </div>
              <div
                className="stat-number"
                style={{ fontSize: '0.975rem', fontWeight: 700, color: 'var(--color-expense)' }}
              >
                ฿{report.monthlyExpense.toLocaleString(numLocale)}
              </div>
            </div>

            <div
              style={{
                padding: '0.6rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: hasMonthlyDeficit ? 'var(--color-expense-bg)' : 'var(--bg-card)',
                border: `1px solid ${hasMonthlyDeficit ? 'var(--color-expense-border)' : 'var(--border-subtle)'}`,
              }}
            >
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {hasMonthlyDeficit
                  ? bi('ขาดดุลรายเดือน (ติดลบ)', 'Monthly Deficit')
                  : bi('เงินคงเหลือสุทธิ', 'Net Surplus')}
              </div>
              <div
                className="stat-number"
                style={{
                  fontSize: '0.975rem',
                  fontWeight: 700,
                  color: hasMonthlyDeficit ? 'var(--color-expense)' : 'var(--color-income)',
                }}
              >
                {report.monthlyNet < 0 ? '-' : '+'}฿
                {Math.abs(report.monthlyNet).toLocaleString(numLocale)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Pillar Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: '0.85rem',
        }}
      >
        {report.pillars.map((pillar) => {
          const pMeta = getGradeMeta(pillar.status, isEn);
          const isNegativeSavings =
            pillar.key === 'savings_rate' && (pillar.metricValue < 0 || hasMonthlyDeficit);
          const metricColor = isNegativeSavings ? 'var(--color-expense)' : pMeta.color;

          return (
            <div
              key={pillar.key}
              style={{
                padding: '0.95rem 1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-2)',
                border: `1px solid ${isNegativeSavings ? 'var(--color-expense-border)' : 'var(--border-color)'}`,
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
                    gap: '0.4rem',
                    marginBottom: '0.45rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      color: pMeta.color,
                      minWidth: 0,
                    }}
                  >
                    {getPillarIcon(pillar.key)}
                    <span
                      style={{
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {getPillarLabel(pillar, isEn)}
                    </span>
                  </div>
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '0.12rem 0.48rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: pMeta.bg,
                      color: pMeta.color,
                      flexShrink: 0,
                    }}
                  >
                    {pillar.score}/{pillar.maxScore}
                  </span>
                </div>

                {/* Metric Display & Benchmark */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: '0.4rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.45rem',
                  }}
                >
                  <span
                    className="stat-number"
                    style={{
                      fontSize: '1.15rem',
                      fontWeight: 800,
                      color: metricColor,
                    }}
                  >
                    {pillar.metricDisplay}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {getPillarBenchmark(pillar, isEn)}
                  </span>
                </div>

                {/* Explicit Deficit Tag on Savings Rate */}
                {isNegativeSavings && (
                  <div
                    className="stat-number"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color: 'var(--color-expense)',
                      backgroundColor: 'var(--color-expense-bg)',
                      padding: '0.2rem 0.5rem',
                      borderRadius: 'var(--radius-sm)',
                      marginBottom: '0.45rem',
                    }}
                  >
                    {bi(
                      `ขาดดุล -฿${Math.abs(report.monthlyNet).toLocaleString(numLocale)} ในเดือนนี้`,
                      `Deficit -฿${Math.abs(report.monthlyNet).toLocaleString(numLocale)} this month`
                    )}
                  </div>
                )}

                {/* Colored Progress Bar */}
                <div
                  style={{
                    width: '100%',
                    height: '6px',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: 'var(--radius-pill)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, pillar.percentage))}%`,
                      height: '100%',
                      backgroundColor: pMeta.color,
                      borderRadius: 'var(--radius-pill)',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
              </div>

              <p
                style={{
                  fontSize: '0.76rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.45,
                  margin: 0,
                }}
              >
                {pillar.insight}
              </p>
            </div>
          );
        })}
      </div>

      {/* Priority Action Recommendations */}
      {report.actions.length > 0 && (
        <div
          style={{
            marginTop: '1.15rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div
            style={{
              fontSize: '0.85rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: '0.6rem',
            }}
          >
            {bi(
              `คำแนะนำเร่งด่วนที่ควรทำต่อไป (${Math.min(3, report.actions.length)})`,
              `Priority Next Actions (${Math.min(3, report.actions.length)})`
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {report.actions.slice(0, 3).map((action) => {
              const isHigh = action.priority === 'high';
              return (
                <div
                  key={action.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.6rem',
                    padding: '0.65rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: isHigh ? 'var(--color-expense-bg)' : 'var(--bg-surface-2)',
                    border: `1px solid ${isHigh ? 'var(--color-expense-border)' : 'var(--border-color)'}`,
                  }}
                >
                  {isHigh ? (
                    <AlertTriangle
                      size={16}
                      color="var(--color-expense)"
                      style={{ flexShrink: 0, marginTop: '0.1rem' }}
                    />
                  ) : (
                    <CheckCircle2
                      size={16}
                      color="var(--color-primary)"
                      style={{ flexShrink: 0, marginTop: '0.1rem' }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {action.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {action.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
};

export default FinancialHealthCard;
