'use client';

import React, { useMemo, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';
import { CategoryIcon } from '../ui/CategoryIcon';
import {
  Sparkles,
  Zap,
  Save,
  RefreshCw,
  Info,
  ShieldCheck,
  Heart,
  PiggyBank,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
import { AllocationPreset, SalaryPlanSettings } from '../../types/salaryPlan';
import { CategoryBucket } from '../../types/category';
import { SalaryAdvisorEngine } from '../../services/analytics/SalaryAdvisorEngine';
import {
  getCurrentMonthString,
  isValidMonthString,
  round2,
} from '../../utils/dateUtils';
import { useTranslation } from '../../i18n/useTranslation';

interface Custom4BucketPct {
  needs: number;
  debt: number;
  wants: number;
  savings: number;
}

interface SalaryPlannerInnerProps {
  salaryPlan: SalaryPlanSettings;
}

function getBucketIcon(key: CategoryBucket) {
  switch (key) {
    case 'needs':
      return <ShieldCheck size={19} color="var(--color-info)" />;
    case 'debt':
      return <CreditCard size={19} color="var(--color-expense)" />;
    case 'wants':
      return <Heart size={19} color="var(--color-warning)" />;
    case 'savings':
      return <PiggyBank size={19} color="var(--color-income)" />;
  }
}

const SalaryPlannerInner: React.FC<SalaryPlannerInnerProps> = ({ salaryPlan }) => {
  const {
    budgets,
    transactions,
    debts,
    saveSalaryPlan,
    applySalaryAdviceToBudget,
    calculateAverageMonthlyIncome,
    selectedBudgetMonth,
    categories,
    savingsGoals,
    addToast,
  } = useFinance();
  const { bi, tCat, formatMonth, locale } = useTranslation();
  const numLocale = locale === 'en' ? 'en-US' : 'th-TH';

  const [salaryInput, setSalaryInput] = useState<string>(
    salaryPlan.baseSalary > 0 ? String(salaryPlan.baseSalary) : ''
  );
  const [selectedPreset, setSelectedPreset] = useState<AllocationPreset>(
    salaryPlan.preset || '50_30_20'
  );
  const [customPct, setCustomPct] = useState<Custom4BucketPct>({
    needs: salaryPlan.needsPercentage ?? 50,
    debt: salaryPlan.debtPercentage ?? 0,
    wants: salaryPlan.wantsPercentage ?? 30,
    savings: salaryPlan.savingsPercentage ?? 20,
  });
  const [isApplying, setIsApplying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isOverwriteConfirmOpen, setIsOverwriteConfirmOpen] = useState(false);

  const effectiveMonth =
    selectedBudgetMonth && isValidMonthString(selectedBudgetMonth)
      ? selectedBudgetMonth
      : getCurrentMonthString();

  const existingBudget = useMemo(
    () => budgets.find((b) => b.month === effectiveMonth),
    [budgets, effectiveMonth]
  );

  const activeDebts = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0),
    [debts]
  );
  const totalActiveDebtMonthly = useMemo(
    () => round2(activeDebts.reduce((sum, d) => sum + d.monthlyPayment, 0)),
    [activeDebts]
  );

  const parsedSalary = Math.max(0, Number.parseFloat(salaryInput) || 0);

  const adviceSummary = useMemo(() => {
    return SalaryAdvisorEngine.calculateAllocation(
      parsedSalary,
      selectedPreset,
      customPct,
      categories,
      {
        actualTransactions: transactions,
        debts,
        monthStr: effectiveMonth,
      }
    );
  }, [parsedSalary, selectedPreset, customPct, categories, transactions, debts, effectiveMonth]);

  const customTotal = round2(customPct.needs + customPct.debt + customPct.wants + customPct.savings);
  const isCustomValid = selectedPreset !== 'custom' || Math.abs(customTotal - 100) <= 0.01;

  const activePresetCfg = SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset];
  const effectiveDebtPct = selectedPreset === 'custom' ? customPct.debt : activePresetCfg.debt;

  // Render all active buckets cleanly (show Debt card whenever debtPercentage > 0 or user has active debts)
  const visibleBuckets = useMemo(() => {
    const showDebtCard = effectiveDebtPct > 0 || activeDebts.length > 0;
    return adviceSummary.buckets.filter(
      (bucket) => bucket.bucketKey !== 'debt' || showDebtCard
    );
  }, [adviceSummary.buckets, effectiveDebtPct, activeDebts.length]);

  const plannedCategorySuggestionsCount = useMemo(() => {
    return adviceSummary.buckets
      .filter((b) => b.bucketKey !== 'savings')
      .reduce(
        (count, b) => count + b.suggestedCategories.filter((sc) => sc.suggestedLimit > 0).length,
        0
      );
  }, [adviceSummary.buckets]);

  const handleFetchAverage = () => {
    const avg = calculateAverageMonthlyIncome();
    if (avg > 0) {
      setSalaryInput(String(avg));
    } else {
      addToast(
        bi(
          'ยังไม่มีประวัติรายรับเพียงพอ กรุณากรอกเงินเดือนของคุณ',
          'Not enough income history yet — please enter your monthly salary'
        ),
        'info'
      );
    }
  };

  const handleSelectPreset = (presetKey: AllocationPreset) => {
    setSelectedPreset(presetKey);
    const cfg = SalaryAdvisorEngine.PRESET_CONFIGS[presetKey];
    if (presetKey !== 'custom') {
      setCustomPct({
        needs: cfg.needs,
        debt: cfg.debt,
        wants: cfg.wants,
        savings: cfg.savings,
      });
    }
  };

  const handleUpdateCustomPct = (field: keyof Custom4BucketPct, rawVal: number) => {
    const clamped = Number.isFinite(rawVal) ? Math.min(100, Math.max(0, Math.round(rawVal))) : 0;
    setCustomPct((prev) => ({ ...prev, [field]: clamped }));
  };

  const handleAutoBalance = () => {
    const fixedSum = customPct.needs + customPct.debt + customPct.wants;
    if (fixedSum <= 100) {
      setCustomPct((prev) => ({ ...prev, savings: 100 - fixedSum }));
      return;
    }
    // Proportionally scale needs + debt + wants to 100 and set savings to 0
    const nextNeeds = Math.round((customPct.needs / fixedSum) * 100);
    const nextDebt = Math.round((customPct.debt / fixedSum) * 100);
    const nextWants = Math.max(0, 100 - nextNeeds - nextDebt);
    const adjustedNeeds = nextNeeds + (100 - (nextNeeds + nextDebt + nextWants));
    setCustomPct({
      needs: adjustedNeeds,
      debt: nextDebt,
      wants: nextWants,
      savings: 0,
    });
  };

  const handleSaveSettings = async () => {
    if (!isCustomValid) return;
    setIsSaving(true);
    try {
      const cfg = SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset];
      await saveSalaryPlan({
        baseSalary: parsedSalary,
        preset: selectedPreset,
        needsPercentage: selectedPreset === 'custom' ? customPct.needs : cfg.needs,
        debtPercentage: selectedPreset === 'custom' ? customPct.debt : cfg.debt,
        wantsPercentage: selectedPreset === 'custom' ? customPct.wants : cfg.wants,
        savingsPercentage: selectedPreset === 'custom' ? customPct.savings : cfg.savings,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Fires ONLY ONE toast (applySalaryAdviceToBudget handles budget persistence & toast)
  const executeApplyToBudget = async () => {
    if (!effectiveMonth || !isCustomValid || parsedSalary <= 0) return;
    setIsApplying(true);
    try {
      await applySalaryAdviceToBudget(effectiveMonth, adviceSummary);
      setIsOverwriteConfirmOpen(false);
    } finally {
      setIsApplying(false);
    }
  };

  const handleRequestApplyToBudget = () => {
    if (!effectiveMonth || !isCustomValid || parsedSalary <= 0) return;
    if (existingBudget && existingBudget.totalBudget > 0) {
      setIsOverwriteConfirmOpen(true);
      return;
    }
    void executeApplyToBudget();
  };

  const customValidationMessage = isCustomValid
    ? bi('✓ ครบ 100% พร้อมใช้งาน', '✓ Total is 100% — ready to use')
    : customTotal > 100
      ? bi(
          `เกิน 100% อยู่ +${round2(customTotal - 100)}% (กรุณาลดลงให้ครบ 100%)`,
          `Over 100% by +${round2(customTotal - 100)}% (reduce to 100%)`
        )
      : bi(
          `ขาดอีก ${round2(100 - customTotal)}% (กรุณาเพิ่มให้ครบ 100%)`,
          `${round2(100 - customTotal)}% remaining (increase to 100%)`
        );

  const bucketDisplayName = (key: CategoryBucket, fallback: string) => {
    if (locale !== 'en') return fallback;
    switch (key) {
      case 'needs':
        return 'Needs';
      case 'debt':
        return 'Debt Payoff';
      case 'wants':
        return 'Wants & Lifestyle';
      case 'savings':
        return 'Savings & Investing';
    }
  };

  return (
    <>
      <Card style={{ marginBottom: '1.5rem' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1.15rem',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
              <Sparkles size={21} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <h2
                style={{
                  fontSize: '1.06rem',
                  fontWeight: 700,
                  margin: 0,
                  color: 'var(--text-primary)',
                }}
              >
                {bi('จัดสรรเงินเดือน 4 ก้อน', '4-Bucket Salary Plan')}
              </h2>
              <InfoTip
                text={bi(
                  'แบ่งสัดส่วนรายจ่ายจำเป็น หนี้สิน เงินออม และความสุขส่วนตัว พร้อมเทียบกับยอดใช้จริง',
                  'Split income into Needs, Debt, Savings & Wants and compare with actual spending'
                )}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Save size={15} />}
              onClick={handleSaveSettings}
              isLoading={isSaving}
              disabled={!isCustomValid}
            >
              {bi('บันทึกแผนเงินเดือน', 'Save Plan')}
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<Zap size={15} />}
              onClick={handleRequestApplyToBudget}
              isLoading={isApplying}
              disabled={!isCustomValid || parsedSalary <= 0}
            >
              {bi('นำไปตั้งเป็นงบประมาณเดือนนี้', 'Apply to This Month Budget')}
            </Button>
          </div>
        </div>

        {/* Inputs Section: Salary & Presets */}
        <div
          style={{
            paddingTop: '1.25rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: '1.25rem',
            marginBottom: '1.25rem',
          }}
        >
          {/* Base Salary Input */}
          <div>
            <label
              htmlFor="salary-base-input"
              className="form-label"
              style={{ display: 'block', marginBottom: '0.4rem' }}
            >
              {bi('ฐานเงินเดือน / รายได้ต่อเดือน (บาท)', 'Monthly Salary / Income (THB)')}
            </label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <span
                  style={{
                    position: 'absolute',
                    left: '0.875rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                    pointerEvents: 'none',
                  }}
                >
                  ฿
                </span>
                <input
                  id="salary-base-input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder={bi('ระบุเงินเดือนของคุณ เช่น 25,000', 'Enter monthly salary e.g., 25,000')}
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  className="input-field stat-number"
                  style={{ paddingLeft: '2.1rem', fontSize: '1.1rem', fontWeight: 700 }}
                />
              </div>

              <Button
                variant="secondary"
                size="sm"
                icon={<RefreshCw size={14} />}
                onClick={handleFetchAverage}
                title={bi(
                  'ดึงยอดรายรับเฉลี่ยจากประวัติรายการธุรกรรมจริง',
                  'Fill with average monthly income from your transaction history'
                )}
              >
                {bi('ดึงรายรับเฉลี่ย', 'Use Avg Income')}
              </Button>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
              {bi(
                'ใช้คำนวณสัดส่วนทั้ง 4 ตะกร้าและประมาณการ Safe-to-Spend รายเดือน',
                'Used to calculate all 4 buckets and monthly Safe-to-Spend guidance'
              )}
            </p>
          </div>

          {/* Formula Presets */}
          <div>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
              {bi('เลือกสูตรการจัดสรรเงิน', 'Allocation Formula Preset')}
            </span>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {(Object.keys(SalaryAdvisorEngine.PRESET_CONFIGS) as AllocationPreset[]).map(
                (presetKey) => {
                  const isSelected = selectedPreset === presetKey;
                  const cfg = SalaryAdvisorEngine.PRESET_CONFIGS[presetKey];
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => handleSelectPreset(presetKey)}
                      style={{
                        padding: '0.45rem 0.78rem',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '0.8125rem',
                        fontWeight: isSelected ? 600 : 500,
                        border: isSelected
                          ? '1.5px solid var(--color-primary)'
                          : '1px solid var(--border-color)',
                        backgroundColor: isSelected
                          ? 'var(--color-primary-bg)'
                          : 'var(--bg-surface-2)',
                        color: isSelected ? 'var(--color-primary)' : 'var(--text-primary)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {cfg.label}
                    </button>
                  );
                }
              )}
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem' }}>
              {activePresetCfg.description}
            </p>
          </div>
        </div>

        {/* 4-Bucket Custom Sliders + Numeric Inputs */}
        {selectedPreset === 'custom' && (
          <div
            style={{
              padding: '1rem 1.1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-color)',
              marginBottom: '1.25rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                marginBottom: '0.875rem',
              }}
            >
              <span
                className="stat-number"
                style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}
              >
                {bi(
                  `ปรับสัดส่วน 4 ตะกร้า (ผลรวมปัจจุบัน: ${customTotal}%)`,
                  `Adjust 4 Buckets (Current Total: ${customTotal}%)`
                )}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: isCustomValid ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                >
                  {customValidationMessage}
                </span>
                {!isCustomValid && (
                  <button
                    type="button"
                    onClick={handleAutoBalance}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.65rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: 'var(--color-primary-bg)',
                      border: '1px solid var(--color-primary-border)',
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    {bi('ปรับให้ครบ 100% อัตโนมัติ', 'Auto-balance to 100%')}
                  </button>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.9rem',
              }}
            >
              {(
                [
                  { key: 'needs', label: bi('จำเป็น (Needs)', 'Needs'), color: 'var(--color-info)' },
                  { key: 'debt', label: bi('หนี้สิน (Debt)', 'Debt'), color: 'var(--color-expense)' },
                  { key: 'savings', label: bi('เงินออม (Savings)', 'Savings'), color: 'var(--color-income)' },
                  { key: 'wants', label: bi('ส่วนตัว (Wants)', 'Wants'), color: 'var(--color-warning)' },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                      marginBottom: '0.4rem',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', color: item.color, fontWeight: 600 }}>
                      {item.label}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={bi(`เปอร์เซ็นต์ ${item.label}`, `${item.label} percentage`)}
                        value={customPct[item.key]}
                        onChange={(e) =>
                          handleUpdateCustomPct(item.key, Number.parseFloat(e.target.value))
                        }
                        className="input-field stat-number"
                        style={{
                          width: '58px',
                          padding: '0.2rem 0.35rem',
                          fontSize: '0.8rem',
                          textAlign: 'right',
                        }}
                      />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    aria-label={bi(`สไลเดอร์ ${item.label}`, `${item.label} slider`)}
                    value={customPct[item.key]}
                    onChange={(e) => handleUpdateCustomPct(item.key, Number(e.target.value))}
                    style={{ width: '100%', accentColor: item.color }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Buckets Grid OR Friendly Empty Prompt when salary is not entered yet */}
        {parsedSalary === 0 ? (
          <div
            style={{
              padding: '2rem 1.25rem',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1.5px dashed var(--accent-primary-border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '0.6rem',
            }}
          >
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={22} aria-hidden="true" />
            </div>
            <h3
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {bi('เริ่มต้นวางแผนด้วยการกรอกรายได้ต่อเดือนของคุณ', 'Start by entering your monthly income')}
            </h3>
            <p
              style={{
                fontSize: '0.83rem',
                color: 'var(--text-secondary)',
                margin: 0,
                maxWidth: '460px',
                lineHeight: 1.55,
              }}
            >
              {bi(
                'กรอกฐานเงินเดือนหรือรายได้ต่อเดือนในช่องด้านบน (หรือกด "ดึงรายรับเฉลี่ย") เพื่อคำนวณสัดส่วนทั้ง 4 ตะกร้าและเพดานงบแนะนำเฉพาะหมวดให้อัตโนมัติ',
                'Enter your monthly salary above (or click "Use Avg Income") to automatically calculate all 4 buckets and suggested category caps.'
              )}
            </p>
          </div>
        ) : (
          <>
            {/* Buckets Grid (3 or 4 Active Buckets with Actual vs Target Comparison) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(245px, 1fr))',
                gap: '0.9rem',
                marginBottom: '1rem',
              }}
            >
          {visibleBuckets.map((b) => {
            const actualAmount = b.actualAmount ?? 0;
            const actualPct = b.actualPercentage ?? 0;
            const varianceAmount = b.varianceAmount ?? 0;
            const isSavings = b.bucketKey === 'savings';
            const fillRatio =
              b.amount > 0
                ? Math.min(100, Math.round((Math.max(0, actualAmount) / b.amount) * 100))
                : actualAmount > 0
                  ? 100
                  : 0;

            const isOutOfBounds = isSavings ? actualAmount < b.amount : actualAmount > b.amount;

            return (
              <div
                key={b.bucketKey}
                style={{
                  padding: '1.05rem',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: `1px solid color-mix(in srgb, ${b.color} 32%, var(--border-color))`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                }}
              >
                <div>
                  {/* Bucket Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      marginBottom: '0.55rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                      {getBucketIcon(b.bucketKey)}
                      <h4
                        style={{
                          fontSize: '0.9rem',
                          fontWeight: 600,
                          margin: 0,
                          color: 'var(--text-primary)',
                        }}
                      >
                        {bucketDisplayName(b.bucketKey, b.label)}
                      </h4>
                    </div>
                    <span
                      className="stat-number"
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: `color-mix(in srgb, ${b.color} 15%, transparent)`,
                        color: b.color,
                        flexShrink: 0,
                      }}
                    >
                      {b.percentage}%
                    </span>
                  </div>

                  {/* Target Amount */}
                  <div
                    className="stat-number"
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 800,
                      color: b.color,
                      marginBottom: '0.3rem',
                    }}
                  >
                    ฿{b.amount.toLocaleString(numLocale)}
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                    {b.description}
                  </p>

                  {/* Actual vs Target Comparison Bar */}
                  <div
                    style={{
                      marginTop: '0.75rem',
                      padding: '0.6rem 0.7rem',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        fontSize: '0.74rem',
                        marginBottom: '0.35rem',
                        gap: '0.4rem',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>
                        {bi('ใช้จริง', 'Actual')} ({formatMonth(effectiveMonth)})
                      </span>
                      <strong
                        className="stat-number"
                        style={{
                          color: isOutOfBounds
                            ? isSavings
                              ? 'var(--color-warning)'
                              : 'var(--color-expense)'
                            : 'var(--color-income)',
                        }}
                      >
                        ฿{actualAmount.toLocaleString(numLocale)} ({actualPct.toFixed(0)}%)
                      </strong>
                    </div>

                    <div
                      style={{
                        width: '100%',
                        height: '6px',
                        borderRadius: 'var(--radius-pill)',
                        backgroundColor: 'var(--bg-surface-2)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${fillRatio}%`,
                          height: '100%',
                          borderRadius: 'var(--radius-pill)',
                          backgroundColor: isOutOfBounds
                            ? isSavings
                              ? 'var(--color-warning)'
                              : 'var(--color-expense)'
                            : b.color,
                          transition: 'width 0.35s ease',
                        }}
                      />
                    </div>

                    <div
                      className="stat-number"
                      style={{
                        fontSize: '0.7rem',
                        marginTop: '0.3rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {isSavings
                        ? varianceAmount >= 0
                          ? bi(
                              `เกินเป้าออม +฿${varianceAmount.toLocaleString(numLocale)}`,
                              `Above savings target +฿${varianceAmount.toLocaleString(numLocale)}`
                            )
                          : bi(
                              `ต่ำกว่าเป้าออม ฿${Math.abs(varianceAmount).toLocaleString(numLocale)}`,
                              `Below savings target by ฿${Math.abs(varianceAmount).toLocaleString(numLocale)}`
                            )
                        : varianceAmount > 0
                          ? bi(
                              `เกินแผน ฿${varianceAmount.toLocaleString(numLocale)}`,
                              `Over plan by ฿${varianceAmount.toLocaleString(numLocale)}`
                            )
                          : bi(
                              `เหลือจากแผน ฿${Math.abs(varianceAmount).toLocaleString(numLocale)}`,
                              `Under plan by ฿${Math.abs(varianceAmount).toLocaleString(numLocale)}`
                            )}
                    </div>
                  </div>
                </div>

                {/* Suggested Categories OR Bucket-Specific Empty Tip (Savings tip ONLY on 'savings') */}
                <div>
                  {b.suggestedCategories.length > 0 ? (
                    <div>
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          color: 'var(--text-muted)',
                          marginBottom: '0.35rem',
                        }}
                      >
                        {bi('เพดานงบแนะนำเฉพาะหมวด:', 'Suggested category caps:')}
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {b.suggestedCategories.map((sc) => (
                          <span
                            key={sc.categoryId}
                            className="stat-number"
                            style={{
                              fontSize: '0.73rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                            }}
                          >
                            <CategoryIcon icon={sc.icon} color={sc.color} size={13} />
                            {tCat({ id: sc.categoryId, name: sc.categoryName })}: ฿
                            {sc.suggestedLimit.toLocaleString(numLocale)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : b.bucketKey === 'savings' ? (
                    <div
                      style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-income-bg)',
                        fontSize: '0.75rem',
                        color: 'var(--color-income)',
                      }}
                    >
                      {bi(
                        `แนะนำแบ่งฝากเข้าเป้าหมายการออมเงิน (${savingsGoals.length} เป้าหมายที่ตั้งไว้)`,
                        `Channel into your savings goals (${savingsGoals.length} active goals)`
                      )}
                    </div>
                  ) : b.bucketKey === 'debt' ? (
                    <div
                      style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-expense-bg)',
                        fontSize: '0.75rem',
                        color: 'var(--color-expense)',
                      }}
                    >
                      {activeDebts.length > 0
                        ? bi(
                            `ภาระค่างวดหนี้ปัจจุบัน ${activeDebts.length} รายการ รวม ฿${totalActiveDebtMonthly.toLocaleString(numLocale)}/เดือน`,
                            `Current debt payments: ${activeDebts.length} active · ฿${totalActiveDebtMonthly.toLocaleString(numLocale)}/mo`
                          )
                        : bi(
                            'ยังไม่มีรายการหนี้สินคงค้าง สามารถนำสัดส่วนนี้ไปเสริมการออมได้',
                            'No active debts — redirect this allocation into savings'
                          )}
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-card)',
                        border: '1px dashed var(--border-color)',
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {bi(
                        'ยังไม่มีหมวดหมู่รายจ่ายที่ผูกกับกลุ่มนี้ ระบบจะรวมวงเงินไว้ในงบประมาณรวม',
                        'No expense categories linked to this bucket — allocation is included in total budget'
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Footer Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-primary-bg)',
            border: '1px dashed var(--color-primary-border)',
            fontSize: '0.8125rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
            <Info size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} />
            <span>
              {bi('งบรายจ่ายรวมที่จะปรับใช้:', 'Total expense budget to apply:')}{' '}
              <strong className="stat-number" style={{ color: 'var(--text-primary)' }}>
                ฿{adviceSummary.totalExpenseBudget.toLocaleString(numLocale)}
              </strong>{' '}
              ({bi('จำเป็น', 'Needs')}
              {effectiveDebtPct > 0 ? bi(' + หนี้สิน', ' + Debt') : ''}{' '}
              {bi('+ ส่วนตัว) และเป้าเงินออม', '+ Wants) & savings target')}{' '}
              <strong className="stat-number" style={{ color: 'var(--color-income)' }}>
                ฿{adviceSummary.totalSavingsBudget.toLocaleString(numLocale)}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleRequestApplyToBudget}
            disabled={isApplying || !isCustomValid || parsedSalary <= 0}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-primary)',
              fontSize: '0.8125rem',
              fontWeight: 700,
              cursor: isApplying || !isCustomValid || parsedSalary <= 0 ? 'not-allowed' : 'pointer',
              opacity: isApplying || !isCustomValid || parsedSalary <= 0 ? 0.55 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: 0,
            }}
          >
            {bi(
              `นำไปตั้งเป็นงบเดือน ${formatMonth(effectiveMonth)} →`,
              `Apply to ${formatMonth(effectiveMonth)} Budget →`
            )}
          </button>
        </div>
          </>
        )}
      </Card>

      {/* Preview & Overwrite Confirmation Modal */}
      <Modal
        isOpen={isOverwriteConfirmOpen}
        onClose={() => setIsOverwriteConfirmOpen(false)}
        maxWidth="480px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} color="var(--color-warning)" />
            <span>
              {bi(
                `ยืนยันการเขียนทับงบประมาณเดือน ${formatMonth(effectiveMonth)}`,
                `Overwrite Budget for ${formatMonth(effectiveMonth)}?`
              )}
            </span>
          </div>
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setIsOverwriteConfirmOpen(false)}
              disabled={isApplying}
            >
              {bi('ยกเลิก', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              icon={<Zap size={15} />}
              onClick={executeApplyToBudget}
              isLoading={isApplying}
            >
              {bi('ยืนยันการปรับใช้งบใหม่', 'Apply New Budget')}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {bi('เดือน ', 'Month ')}
            <strong>{formatMonth(effectiveMonth)}</strong>{' '}
            {bi(
              'มีงบประมาณที่ตั้งไว้เดิมอยู่แล้ว ต้องการแทนที่ด้วยแผนจัดสรรเงินเดือนสูตร ',
              'already has a budget configured. Replace it with the '
            )}
            <strong>{adviceSummary.presetLabel}</strong>
            {bi(' หรือไม่?', ' salary allocation plan?')}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.75rem',
            }}
          >
            <div
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {bi('งบประมาณเดิม', 'Current Budget')}
              </div>
              <div
                className="stat-number"
                style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.2rem' }}
              >
                ฿{(existingBudget?.totalBudget ?? 0).toLocaleString(numLocale)}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                {existingBudget?.categoryLimits.length ?? 0} {bi('หมวดที่คุมวงเงิน', 'capped categories')}
              </div>
            </div>

            <div
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-bg)',
                border: '1px solid var(--color-primary-border)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>
                {bi('งบประมาณใหม่', 'New Budget')}
              </div>
              <div
                className="stat-number"
                style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-primary)', marginTop: '0.2rem' }}
              >
                ฿{adviceSummary.totalExpenseBudget.toLocaleString(numLocale)}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                {plannedCategorySuggestionsCount} {bi('หมวดตามสูตรแนะนำ', 'suggested categories')}
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
};

export const SalaryPlannerCard: React.FC = () => {
  const { salaryPlan } = useFinance();
  const planSyncKey = `${salaryPlan.baseSalary}|${salaryPlan.preset}|${salaryPlan.needsPercentage}|${salaryPlan.debtPercentage}|${salaryPlan.wantsPercentage}|${salaryPlan.savingsPercentage}|${salaryPlan.updatedAt ?? ''}`;

  return <SalaryPlannerInner key={planSyncKey} salaryPlan={salaryPlan} />;
};

export default SalaryPlannerCard;
