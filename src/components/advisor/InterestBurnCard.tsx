'use client';

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Flame,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { DebtItem } from '../../types/debt';
import { DebtInterestEngine } from '../../services/analytics/DebtInterestEngine';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';

export interface InterestBurnCardProps {
  debts: DebtItem[];
  currentMonth: string;
}

function formatMoney2(value: number): string {
  return value.toLocaleString('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export const InterestBurnCard: React.FC<InterestBurnCardProps> = ({
  debts,
  currentMonth,
}) => {
  const { setActiveTab } = useFinance();
  const { bi, locale } = useTranslation();

  const summary = useMemo(
    () => DebtInterestEngine.calculatePortfolioInterestSummary(debts, currentMonth),
    [debts, currentMonth]
  );

  const interestBearingRanked = useMemo(
    () => summary.rankedByApr.filter((item) => item.apr > 0),
    [summary.rankedByApr]
  );

  const hasInterestBearingDebt = interestBearingRanked.length > 0;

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
          marginBottom: '1.1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: hasInterestBearingDebt
                ? 'var(--color-expense-bg)'
                : 'var(--color-income-bg)',
              color: hasInterestBearingDebt
                ? 'var(--color-expense)'
                : 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {hasInterestBearingDebt ? <Flame size={20} /> : <ShieldCheck size={20} />}
          </div>
          <div>
            <h2
              style={{
                fontSize: '1.15rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {bi('เรดาร์ดอกเบี้ยวิ่งรายวัน & ลำดับหนี้ควรรีบโปะ', 'Daily Interest Radar & Payoff Priority')}
            </h2>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
              {bi(
                'คำนวณแบบลดต้นลดดอกรายวันตามเกณฑ์ ธปท. เพื่อเห็นต้นทุนดอกเบี้ยจริงของทุกบัตรและสินเชื่อ',
                'Daily reducing-balance calculation (BoT standard) revealing true interest cost across cards and loans'
              )}
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowRight size={14} />}
          onClick={() => setActiveTab('planner')}
        >
          {bi('ไปจัดการหนี้สิน →', 'Manage Debts →')}
        </Button>
      </div>

      {/* 4 Warm Pastel Summary Tiles */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1.15rem',
        }}
      >
        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: hasInterestBearingDebt
              ? 'var(--color-expense-bg)'
              : 'var(--surface-2)',
            border: `1px solid ${
              hasInterestBearingDebt ? 'var(--color-expense-border)' : 'var(--border-subtle)'
            }`,
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {bi('ดอกเบี้ยวิ่งต่อวัน', 'Daily Interest Burn')}
          </div>
          <div
            className="stat-number"
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              color: hasInterestBearingDebt ? 'var(--color-expense)' : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ฿{formatMoney2(summary.totalDailyInterest)}
            <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{bi('/วัน', '/day')}</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.12rem' }}>
            {hasInterestBearingDebt
              ? bi(
                  `จากหนี้คิดดอกเบี้ย ${interestBearingRanked.length} รายการ`,
                  `Across ${interestBearingRanked.length} interest-bearing debts`
                )
              : bi('ไม่มีดอกเบี้ยเดินรายวัน', 'No daily interest accruing')}
          </div>
        </div>

        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {bi('ประมาณการต่อเดือน (~30 วัน)', 'Estimated Monthly (~30d)')}
          </div>
          <div
            className="stat-number"
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              color:
                summary.totalMonthlyInterest > 0 ? 'var(--color-warning)' : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ~฿{formatMoney2(summary.totalMonthlyInterest)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.12rem' }}>
            {bi('ดอกเบี้ยสะสมเฉลี่ยรอบบิล 30 วัน', 'Avg accrued interest per 30-day cycle')}
          </div>
        </div>

        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {bi('ประมาณการต่อปี', 'Estimated Yearly')}
          </div>
          <div
            className="stat-number"
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              color:
                summary.totalYearlyInterest > 0 ? 'var(--text-primary)' : 'var(--color-income)',
              marginTop: '0.2rem',
            }}
          >
            ~฿{formatMoney2(summary.totalYearlyInterest)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.12rem' }}>
            {bi('หากยอดเงินต้นคงที่ตลอด 365 วัน', 'If principal stays unchanged for 365 days')}
          </div>
        </div>

        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--accent-primary-soft)',
            border: '1px solid var(--accent-primary-border)',
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {bi('ดอกเบี้ยที่จ่ายจริงไปแล้ว', 'Actual Interest Paid')}
          </div>
          <div
            className="stat-number"
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              color: 'var(--accent-primary)',
              marginTop: '0.2rem',
            }}
          >
            ฿{formatMoney2(summary.interestPaidThisMonth)}
            <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>{bi(' เดือนนี้', ' this mo')}</span>
          </div>
          <div className="stat-number" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.12rem' }}>
            {bi('สะสมทั้งหมด', 'All-time total')} ฿{formatMoney2(summary.interestPaidAllTime)}
          </div>
        </div>
      </div>

      {/* Empty Positive State vs Ranked APR Payoff Priority List */}
      {!hasInterestBearingDebt ? (
        <div
          style={{
            padding: '1.5rem 1.15rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-income-bg)',
            border: '1px solid var(--color-income-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flex: '1 1 260px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--surface-1)',
                color: 'var(--color-income)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3
                style={{
                  fontSize: '0.96rem',
                  fontWeight: 700,
                  color: 'var(--color-income)',
                  margin: '0 0 0.15rem 0',
                }}
              >
                {bi('ยอดเยี่ยม! คุณไม่มีภาระหนี้ที่คิดดอกเบี้ยอยู่ในขณะนี้', 'Great! You currently have zero interest-bearing debt')}
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0 }}>
                {summary.rankedByApr.length > 0
                  ? bi(
                      `รายการผ่อนที่เหลืออยู่ ${summary.rankedByApr.length} รายการเป็นดอกเบี้ย 0% ทั้งหมด — ผ่อนตามกำหนดให้ตรงวันเพื่อรักษาประวัติเครดิต`,
                      `All ${summary.rankedByApr.length} remaining installment(s) are 0% APR — pay on time to maintain great credit.`
                    )
                  : bi(
                      'เงินสดของคุณไม่ถูกกัดกินด้วยดอกเบี้ยรายวัน สามารถนำไปออมและลงทุนต่อยอดได้เต็มที่',
                      'Your cashflow is free from daily interest drain — redirect surplus toward savings and investments.'
                    )}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveTab('planner')}
          >
            {bi('ไปจัดการหนี้สิน →', 'Manage Debts →')}
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <TrendingDown size={16} color="var(--accent-primary)" />
              <h3
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                }}
              >
                {bi('ลำดับหนี้ที่ควรรีบโปะก่อน (เรียงตาม APR สูงสุด)', 'Payoff Priority Ranking (Highest APR First)')}
              </h3>
            </div>

            {summary.minimumTrapCount > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  padding: '0.18rem 0.6rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-warning-bg)',
                  border: '1px solid var(--color-warning-border)',
                  color: 'var(--color-warning)',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                }}
              >
                <AlertTriangle size={12} />
                {bi(
                  `พบกับดักจ่ายขั้นต่ำ ${summary.minimumTrapCount} รายการ`,
                  `${summary.minimumTrapCount} minimum-payment trap(s)`
                )}
              </span>
            )}
          </div>

          <ol
            style={{
              listStyle: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
              margin: 0,
              padding: 0,
            }}
          >
            {interestBearingRanked.map((item, idx) => (
              <li
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.65rem',
                  padding: '0.75rem 0.9rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--surface-2)',
                  border:
                    idx === 0
                      ? '1.5px solid var(--color-expense-border)'
                      : '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', flex: '1 1 250px', minWidth: 0 }}>
                  <span
                    className="stat-number"
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor:
                        idx === 0 ? 'var(--color-expense-bg)' : 'var(--accent-primary-soft)',
                      color: idx === 0 ? 'var(--color-expense)' : 'var(--accent-primary)',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '0.05rem',
                    }}
                  >
                    #{idx + 1}
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.4rem',
                      }}
                    >
                      <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                        {item.name}
                      </strong>
                      <span
                        className="stat-number"
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.12rem 0.5rem',
                          borderRadius: 'var(--radius-pill)',
                          backgroundColor: 'var(--color-expense-bg)',
                          color: 'var(--color-expense)',
                        }}
                      >
                        {item.apr}{bi('%/ปี', '% APR')}
                      </span>
                      {item.isMinimumTrap && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '0.12rem 0.5rem',
                            borderRadius: 'var(--radius-pill)',
                            backgroundColor: 'var(--color-warning-bg)',
                            border: '1px solid var(--color-warning-border)',
                            color: 'var(--color-warning)',
                          }}
                        >
                          <AlertTriangle size={11} />
                          {bi('กับดักจ่ายขั้นต่ำ', 'Minimum Trap')}
                        </span>
                      )}
                    </div>

                    <div
                      className="stat-number"
                      style={{
                        fontSize: '0.76rem',
                        color: 'var(--text-secondary)',
                        marginTop: '0.2rem',
                      }}
                    >
                      {bi('ยอดคงเหลือ', 'Balance')} ฿
                      {item.remainingBalance.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')} ·{' '}
                      <span style={{ color: 'var(--text-muted)' }}>{item.recommendedAction}</span>
                    </div>
                  </div>
                </div>

                <div className="stat-number" style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--color-expense)' }}>
                    {bi('ดอกเบี้ยวิ่งวันละ', 'Daily burn')} ฿{formatMoney2(item.dailyInterest)}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    ~฿{formatMoney2(item.monthlyInterest)}{bi('/เดือน', '/mo')}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
};

export default InterestBurnCard;
