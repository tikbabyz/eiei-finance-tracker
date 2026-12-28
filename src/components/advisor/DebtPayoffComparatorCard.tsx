'use client';

import React, { useMemo, useState } from 'react';
import {
  Flame,
  Snowflake,
  AlertTriangle,
  ShieldCheck,
  Award,
  CreditCard,
  ArrowRight,
  SlidersHorizontal,
  Percent,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { DebtItem } from '../../types/debt';
import { PayoffStrategyResult } from '../../types/advisor';
import { DebtPayoffEngine } from '../../services/analytics/DebtPayoffEngine';
import { round2, stepMonth } from '../../utils/dateUtils';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';

export interface DebtPayoffComparatorCardProps {
  debts: DebtItem[];
  monthlyIncome: number;
  referenceMonth: string;
}

function getSeverityMeta(severity: 'safe' | 'warning' | 'danger', isEn: boolean) {
  switch (severity) {
    case 'danger':
      return {
        label: isEn ? 'High Risk' : 'เสี่ยงสูง',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        border: 'var(--color-expense-border)',
      };
    case 'warning':
      return {
        label: isEn ? 'Watch' : 'เฝ้าระวัง',
        color: 'var(--color-warning)',
        bg: 'var(--color-warning-bg)',
        border: 'var(--color-warning-border)',
      };
    default:
      return {
        label: isEn ? 'Safe' : 'ปลอดภัย',
        color: 'var(--color-income)',
        bg: 'var(--color-income-bg)',
        border: 'var(--color-income-border)',
      };
  }
}

export const DebtPayoffComparatorCard: React.FC<DebtPayoffComparatorCardProps> = ({
  debts,
  monthlyIncome,
  referenceMonth,
}) => {
  const { setActiveTab } = useFinance();
  const { bi, formatMonth, isEn, locale } = useTranslation();
  const [extraPayment, setExtraPayment] = useState<number>(0);

  const activeDebts = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0),
    [debts]
  );

  const zeroPercentAlert = useMemo(
    () => DebtPayoffEngine.analyzeZeroPercentInstallments(debts, monthlyIncome, referenceMonth),
    [debts, monthlyIncome, referenceMonth]
  );

  const comparison = useMemo(
    () =>
      DebtPayoffEngine.comparePayoffStrategies(
        debts,
        extraPayment,
        referenceMonth,
        monthlyIncome
      ),
    [debts, extraPayment, referenceMonth, monthlyIncome]
  );

  // Baseline comparison at extra = 0 so we can show interest saved from extra monthly payment
  const baselineComparison = useMemo(
    () =>
      extraPayment > 0
        ? DebtPayoffEngine.comparePayoffStrategies(debts, 0, referenceMonth, monthlyIncome)
        : comparison,
    [debts, extraPayment, referenceMonth, monthlyIncome, comparison]
  );

  const severityMeta = getSeverityMeta(zeroPercentAlert.severity, isEn);

  const handleExtraInputChange = (raw: string) => {
    if (raw.trim() === '') {
      setExtraPayment(0);
      return;
    }
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setExtraPayment(Math.min(1000000, Math.round(parsed)));
    }
  };

  const renderStrategyCard = (
    result: PayoffStrategyResult,
    baselineResult: PayoffStrategyResult,
    isRecommended: boolean,
    variant: 'snowball' | 'avalanche'
  ) => {
    const isAvalanche = variant === 'avalanche';
    const accentColor = isAvalanche ? 'var(--color-expense)' : 'var(--color-info)';
    const title = isAvalanche
      ? bi('Avalanche (ปิดดอกเบี้ยสูงก่อน)', 'Avalanche (Highest APR First)')
      : bi('Snowball (ปิดยอดเล็กก่อน)', 'Snowball (Smallest Balance First)');
    const subtitle = isAvalanche
      ? bi('ประหยัดดอกเบี้ยสะสมได้คุ้มค่าที่สุด', 'Minimizes total interest paid over time')
      : bi('ปิดหนี้ก้อนเล็กไว สร้างกำลังใจและปลดล็อกสภาพคล่อง', 'Quick wins to build momentum and free up cashflow');

    const interestSavedVsBaseline = round2(
      Math.max(0, baselineResult.totalInterestPaid - result.totalInterestPaid)
    );
    const interestSavedVsSnowball =
      isAvalanche && comparison.interestSavedByAvalanche > 0
        ? comparison.interestSavedByAvalanche
        : 0;
    const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

    return (
      <div
        style={{
          padding: '1.1rem 1.15rem',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--bg-surface-2)',
          border: isRecommended
            ? `1.5px solid ${accentColor}`
            : '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: `color-mix(in srgb, ${accentColor} 14%, transparent)`,
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isAvalanche ? <Flame size={19} /> : <Snowflake size={19} />}
            </div>
            <div>
              <h3 style={{ fontSize: '0.975rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {title}
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                {subtitle}
              </p>
            </div>
          </div>

          {isRecommended && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '0.18rem 0.55rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: `color-mix(in srgb, ${accentColor} 14%, transparent)`,
                color: accentColor,
                fontSize: '0.72rem',
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              <Award size={12} /> {bi('แนะนำ', 'Recommended')}
            </span>
          )}
        </div>

        {/* Warning if not achievable */}
        {!result.isPayoffAchievable && result.warning && (
          <div
            style={{
              padding: '0.6rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-expense-bg)',
              border: '1px solid var(--color-expense-border)',
              color: 'var(--color-expense)',
              fontSize: '0.78rem',
            }}
          >
            {result.warning}
          </div>
        )}

        {/* Key Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
          <div
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {bi('ระยะเวลาปลอดหนี้', 'Time to Debt-Free')}
            </div>
            <div className="stat-number" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {result.isPayoffAchievable
                ? `${result.totalMonthsToDebtFree} ${bi('เดือน', 'months')}`
                : bi('> 360 เดือน', '> 360 mos')}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--color-primary)', fontWeight: 600 }}>
              {result.isPayoffAchievable
                ? `${bi('คาดปิดครบ', 'Est.')} ${formatMonth(result.projectedDebtFreeMonth)}`
                : bi('ต้องเพิ่มยอดผ่อน', 'Increase monthly payment')}
            </div>
          </div>

          <div
            style={{
              padding: '0.65rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {bi('ดอกเบี้ยจ่ายรวม', 'Total Interest Paid')}
            </div>
            <div
              className="stat-number"
              style={{
                fontSize: '1.15rem',
                fontWeight: 800,
                color: result.totalInterestPaid > 0 ? 'var(--color-expense)' : 'var(--color-income)',
              }}
            >
              ฿{result.totalInterestPaid.toLocaleString(numLocale)}
            </div>
            <div className="stat-number" style={{ fontSize: '0.72rem', color: 'var(--color-income)', fontWeight: 600 }}>
              {interestSavedVsSnowball > 0
                ? bi(
                    `ดอกเบี้ยที่ประหยัดได้: ฿${interestSavedVsSnowball.toLocaleString(numLocale)} (เทียบ Snowball)`,
                    `Saves ฿${interestSavedVsSnowball.toLocaleString(numLocale)} vs Snowball`
                  )
                : interestSavedVsBaseline > 0
                  ? bi(
                      `ดอกเบี้ยที่ประหยัดได้: ฿${interestSavedVsBaseline.toLocaleString(numLocale)} (จากเงินโปะเพิ่ม)`,
                      `Saves ฿${interestSavedVsBaseline.toLocaleString(numLocale)} with extra payment`
                    )
                  : bi('ดอกเบี้ยที่ประหยัดได้: ฿0 (เกณฑ์ฐาน)', 'Interest saved: ฿0 (baseline)')}
            </div>
          </div>
        </div>

        {/* Numbered Payoff Order List */}
        <div>
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: '0.45rem',
            }}
          >
            {bi(
              `ลำดับการปิดหนี้ (${result.payoffOrder.length} รายการ):`,
              `Payoff Sequence (${result.payoffOrder.length} debts):`
            )}
          </div>
          <ol
            style={{
              listStyle: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.4rem',
              margin: 0,
              padding: 0,
            }}
          >
            {result.payoffOrder.map((item, idx) => (
              <li
                key={item.debtId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.5rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                  <span
                    className="stat-number"
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: `color-mix(in srgb, ${accentColor} 14%, transparent)`,
                      color: accentColor,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.debtName}
                    </div>
                    <div className="stat-number" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {bi('ยอด', 'Bal')} ฿{item.startingBalance.toLocaleString(numLocale)} ·{' '}
                      {bi('ดอกเบี้ย', 'APR')}{' '}
                      {item.isZeroPercent ? '0%' : `${item.interestRateAPR}%`}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="stat-number" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {bi(`เดือนที่ ${item.payoffMonth}`, `Month ${item.payoffMonth}`)}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                    {formatMonth(item.payoffDate)}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  };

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
              backgroundColor: 'var(--color-expense-bg)',
              color: 'var(--color-expense)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CreditCard size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {bi(
                'จำลองแผนปลดหนี้ (Snowball vs Avalanche) & เตือนผ่อน 0%',
                'Debt Payoff Simulator (Snowball vs Avalanche) & 0% Tracker'
              )}
            </h2>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
              {bi(
                'เปรียบเทียบกลยุทธ์ปิดหนี้และลองปรับเงินโปะเพิ่มต่อเดือนแบบเรียลไทม์',
                'Compare payoff strategies and simulate extra monthly payments in real time'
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
          {bi('จัดการหนี้ในวางแผน', 'Manage in Planner')}
        </Button>
      </div>

      {/* 0% Installment Alert Banner */}
      {zeroPercentAlert.activeCount > 0 && (
        <div
          style={{
            padding: '1rem 1.15rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: severityMeta.bg,
            border: `1px solid ${severityMeta.border}`,
            marginBottom: '1.25rem',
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Percent size={17} color={severityMeta.color} />
              <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                {bi(
                  `สรุปภาระผ่อน 0% (${zeroPercentAlert.activeCount} รายการ · ฿${zeroPercentAlert.totalMonthlyCommitment.toLocaleString('th-TH')}/เดือน)`,
                  `0% Installments (${zeroPercentAlert.activeCount} active · ฿${zeroPercentAlert.totalMonthlyCommitment.toLocaleString('en-US')}/mo)`
                )}
              </strong>
            </div>

            <span
              className="stat-number"
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.18rem 0.6rem',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--bg-card)',
                border: `1px solid ${severityMeta.border}`,
                color: severityMeta.color,
              }}
            >
              {severityMeta.label} ({zeroPercentAlert.shareOfMonthlyIncomePct.toFixed(1)}%{' '}
              {bi('ของรายได้', 'of income')})
            </span>
          </div>

          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0 0 0.65rem 0', lineHeight: 1.5 }}>
            {zeroPercentAlert.message}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {zeroPercentAlert.items.map((item) => {
              const finishMonth =
                item.remainingMonths && item.remainingMonths > 0
                  ? formatMonth(stepMonth(referenceMonth, item.remainingMonths))
                  : null;
              return (
                <span
                  key={item.debtId}
                  className="stat-number"
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.28rem 0.6rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <strong>{item.name}</strong>: ฿{item.monthlyPayment.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}
                  {bi('/ด.', '/mo')}
                  {finishMonth ? ` · ${bi('ครบ', 'ends')} ${finishMonth}` : ''}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State when no active debts */}
      {activeDebts.length === 0 ? (
        <div
          style={{
            padding: '2.25rem 1.25rem',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: 'var(--color-income-bg)',
            border: '1px solid var(--color-income-border)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={26} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-income)', margin: '0 0 0.25rem 0' }}>
              {bi('ยอดเยี่ยม! คุณไม่มีภาระหนี้สินคงค้าง', 'Awesome! You have no active debts')}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '420px' }}>
              {bi(
                'คุณสามารถนำกระแสเงินสดส่วนเกินไปเพิ่มการออมและลงทุนเพื่อบรรลุเป้าหมายได้เร็วขึ้น หรือเพิ่มรายการผ่อนชำระในหน้าวางแผนหากต้องการติดตาม',
                'Channel your surplus cashflow into savings and investments, or add installments in the planner if you want to track them.'
              )}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveTab('planner')}
          >
            {bi('ไปที่หน้าจัดการหนี้สิน', 'Go to Debt Manager')}
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {/* Interactive Extra Monthly Payment Control */}
          <div
            style={{
              padding: '1rem 1.15rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.7rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.65rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <SlidersHorizontal size={16} color="var(--color-primary)" />
                <label
                  htmlFor="extra-debt-payment"
                  style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}
                >
                  {bi('เงินโปะเพิ่มต่อเดือน (Extra Monthly Payment)', 'Extra Monthly Payment')}
                </label>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>฿</span>
                <input
                  id="extra-debt-payment"
                  type="number"
                  min={0}
                  step={500}
                  value={extraPayment}
                  onChange={(e) => handleExtraInputChange(e.target.value)}
                  className="input-field stat-number"
                  style={{
                    width: '132px',
                    padding: '0.4rem 0.65rem',
                    fontWeight: 700,
                    textAlign: 'right',
                  }}
                />
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={20000}
              step={500}
              aria-label={bi('สไลเดอร์เงินโปะเพิ่มต่อเดือน', 'Extra monthly payment slider')}
              value={Math.min(20000, extraPayment)}
              onChange={(e) => setExtraPayment(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--color-primary)' }}
            />

            <div
              className="stat-number"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                flexWrap: 'wrap',
                gap: '0.4rem',
              }}
            >
              <span>
                {bi(
                  `฿0 (จ่ายขั้นต่ำปกติ ฿${comparison.avalanche.totalMonthlyMinimum.toLocaleString('th-TH')}/ด.)`,
                  `฿0 (base min ฿${comparison.avalanche.totalMonthlyMinimum.toLocaleString('en-US')}/mo)`
                )}
              </span>
              <span>
                {bi('ยอดจ่ายรวม:', 'Total payment:')}{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  ฿{(comparison.avalanche.totalMonthlyMinimum + extraPayment).toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}
                  {bi('/เดือน', '/mo')}
                </strong>
              </span>
              <span>฿20,000+</span>
            </div>
          </div>

          {/* Recommendation Reason Banner */}
          <div
            style={{
              padding: '0.8rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary-bg)',
              border: '1px solid var(--color-primary-border)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.55rem',
              fontSize: '0.84rem',
              color: 'var(--text-primary)',
              lineHeight: 1.5,
            }}
          >
            {comparison.avalanche.isPayoffAchievable ? (
              <Award size={17} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            ) : (
              <AlertTriangle size={17} color="var(--color-expense)" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            )}
            <span>{comparison.recommendationReason}</span>
          </div>

          {/* Side-by-Side Comparison Cards: Snowball vs Avalanche */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '1rem',
            }}
          >
            {renderStrategyCard(
              comparison.snowball,
              baselineComparison.snowball,
              comparison.recommendedStrategy === 'snowball',
              'snowball'
            )}
            {renderStrategyCard(
              comparison.avalanche,
              baselineComparison.avalanche,
              comparison.recommendedStrategy === 'avalanche',
              'avalanche'
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

export default DebtPayoffComparatorCard;
