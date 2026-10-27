'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useFinance } from '../../context/FinanceContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Sparkles, Calculator, Zap, Save, RefreshCw, CheckCircle, Info, ShieldCheck, Heart, PiggyBank } from 'lucide-react';
import { AllocationPreset } from '../../types/salaryPlan';
import { SalaryAdvisorEngine } from '../../services/analytics/SalaryAdvisorEngine';

export const SalaryPlannerCard: React.FC = () => {
  const {
    salaryPlan,
    saveSalaryPlan,
    applySalaryAdviceToBudget,
    calculateAverageMonthlyIncome,
    selectedBudgetMonth,
    categories,
    savingsGoals,
  } = useFinance();

  const [salaryInput, setSalaryInput] = useState<string>(String(salaryPlan.baseSalary || 30000));
  const [selectedPreset, setSelectedPreset] = useState<AllocationPreset>(salaryPlan.preset || '50_30_20');
  const [customPct, setCustomPct] = useState({
    needs: salaryPlan.needsPercentage || 50,
    wants: salaryPlan.wantsPercentage || 30,
    savings: salaryPlan.savingsPercentage || 20,
  });
  const [isApplying, setIsApplying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (salaryPlan) {
      setSalaryInput(String(salaryPlan.baseSalary));
      setSelectedPreset(salaryPlan.preset);
      setCustomPct({
        needs: salaryPlan.needsPercentage,
        wants: salaryPlan.wantsPercentage,
        savings: salaryPlan.savingsPercentage,
      });
    }
  }, [salaryPlan]);

  const parsedSalary = Math.max(0, parseFloat(salaryInput) || 0);

  // คำนวณผลลัพธ์การจัดสรร
  const adviceSummary = useMemo(() => {
    return SalaryAdvisorEngine.calculateAllocation(parsedSalary, selectedPreset, customPct, categories);
  }, [parsedSalary, selectedPreset, customPct, categories]);

  const customTotal = customPct.needs + customPct.wants + customPct.savings;
  const isCustomValid = selectedPreset !== 'custom' || customTotal === 100;

  // ดึงรายรับเฉลี่ยจริงจากประวัติ
  const handleFetchAverage = () => {
    const avg = calculateAverageMonthlyIncome();
    if (avg > 0) {
      setSalaryInput(String(avg));
    } else {
      setSalaryInput('30000');
    }
  };

  // บันทึกการตั้งค่าแผนเงินเดือน
  const handleSaveSettings = async () => {
    if (!isCustomValid) return;
    setIsSaving(true);
    try {
      await saveSalaryPlan({
        baseSalary: parsedSalary,
        preset: selectedPreset,
        needsPercentage: selectedPreset === 'custom' ? customPct.needs : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].needs,
        wantsPercentage: selectedPreset === 'custom' ? customPct.wants : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].wants,
        savingsPercentage: selectedPreset === 'custom' ? customPct.savings : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].savings,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // ปรับใช้งบประมาณทันทีลงในเดือนที่เลือก
  const handleApplyToBudget = async () => {
    if (!selectedBudgetMonth || !isCustomValid || parsedSalary <= 0) return;
    setIsApplying(true);
    try {
      // บันทึกการตั้งค่าด้วยพร้อมกัน
      await saveSalaryPlan({
        baseSalary: parsedSalary,
        preset: selectedPreset,
        needsPercentage: selectedPreset === 'custom' ? customPct.needs : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].needs,
        wantsPercentage: selectedPreset === 'custom' ? customPct.wants : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].wants,
        savingsPercentage: selectedPreset === 'custom' ? customPct.savings : SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].savings,
      });

      await applySalaryAdviceToBudget(selectedBudgetMonth, adviceSummary);
    } finally {
      setIsApplying(false);
    }
  };

  const getBucketIcon = (key: 'needs' | 'wants' | 'savings') => {
    switch (key) {
      case 'needs':
        return <ShieldCheck size={20} color="#3b82f6" />;
      case 'wants':
        return <Heart size={20} color="#f59e0b" />;
      case 'savings':
        return <PiggyBank size={20} color="#10b981" />;
    }
  };

  const handleSelectPreset = (presetKey: AllocationPreset) => {
    setSelectedPreset(presetKey);
    const cfg = SalaryAdvisorEngine.PRESET_CONFIGS[presetKey];
    setCustomPct({
      needs: cfg.needs,
      wants: cfg.wants,
      savings: cfg.savings,
    });
  };

  const handleAutoBalance = () => {
    const remaining = 100 - (customPct.needs + customPct.wants);
    if (remaining >= 0) {
      setCustomPct((prev) => ({ ...prev, savings: remaining }));
    } else {
      const adjustedWants = Math.max(0, 100 - customPct.needs);
      setCustomPct((prev) => ({ ...prev, wants: adjustedWants, savings: 0 }));
    }
  };

  return (
    <Card
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        marginBottom: '2rem',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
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
              background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sparkles size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              แนะนำการจัดสรรเงินเดือน (Smart Salary Allocation)
            </h2>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
              วางแผนสัดส่วนรายจ่ายจำเป็น ความสุขส่วนตัว และเงินออมตามหลักการเงินที่ได้รับการยอมรับ
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Save size={15} />}
            onClick={handleSaveSettings}
            disabled={isSaving || !isCustomValid}
          >
            {isSaving ? 'กำลังบันทึก...' : 'บันทึกฐานเงินเดือน'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={<Zap size={16} />}
            onClick={handleApplyToBudget}
            disabled={isApplying || !isCustomValid || parsedSalary <= 0}
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              fontWeight: 600,
            }}
          >
            {isApplying ? 'กำลังปรับใช้...' : `ปรับใช้งบเดือนนี้ (${selectedBudgetMonth || 'ปัจจุบัน'})`}
          </Button>
        </div>
      </div>

      {/* Inputs Section: Salary & Presets */}
      <div
        style={{
          paddingTop: '1.25rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.25rem',
          marginBottom: '1.5rem',
        }}
      >
        {/* Base Salary Input */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            ฐานเงินเดือน / รายได้ต่อเดือน (บาท)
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
                }}
              >
                ฿
              </span>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="30000"
                value={salaryInput}
                onChange={(e) => setSalaryInput(e.target.value)}
                className="input-field"
                style={{
                  width: '100%',
                  padding: '0.625rem 0.875rem 0.625rem 2.25rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-card)',
                  backgroundColor: 'var(--bg-input, transparent)',
                  color: 'var(--text-main)',
                  fontSize: '1.125rem',
                  fontWeight: 700,
                }}
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={handleFetchAverage}
              title="ดึงยอดรายรับเฉลี่ยจากรายการธุรกรรมจริงที่บันทึกไว้"
              style={{ whiteSpace: 'nowrap' }}
            >
              ดึงรายรับเฉลี่ย
            </Button>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
            ตัวเลขนี้จะถูกนำมาคำนวณสัดส่วนรายจ่ายและเงินออมที่เหมาะสม
          </p>
        </div>

        {/* Formula Presets */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: 'var(--text-main)',
              marginBottom: '0.375rem',
            }}
          >
            เลือกสูตรการจัดสรรเงิน
          </label>
          <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
            {(Object.keys(SalaryAdvisorEngine.PRESET_CONFIGS) as AllocationPreset[]).map((presetKey) => {
              const isSelected = selectedPreset === presetKey;
              const cfg = SalaryAdvisorEngine.PRESET_CONFIGS[presetKey];
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => handleSelectPreset(presetKey)}
                  style={{
                    padding: '0.45rem 0.75rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.8125rem',
                    fontWeight: isSelected ? 600 : 500,
                    border: isSelected ? '1.5px solid var(--color-primary)' : '1px solid var(--border-card)',
                    backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.12)' : 'var(--bg-surface-elevated, transparent)',
                    color: isSelected ? 'var(--color-primary)' : 'var(--text-main)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.35rem 0 0 0' }}>
            {SalaryAdvisorEngine.PRESET_CONFIGS[selectedPreset].description}
          </p>
        </div>
      </div>

      {/* Custom Percentages Sliders (if custom preset chosen) */}
      {selectedPreset === 'custom' && (
        <div
          style={{
            padding: '1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
            border: '1px solid var(--border-card)',
            marginBottom: '1.5rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.75rem',
            }}
          >
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>
              ปรับสัดส่วนเปอร์เซ็นต์ (ผลรวมปัจจุบัน: {customTotal}%)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: isCustomValid ? 'var(--color-success)' : 'var(--color-danger)',
                }}
              >
                {isCustomValid ? '✓ ครบ 100%' : `⚠ ขาดอีก ${100 - customTotal}% (ผลรวมต้องเท่ากับ 100%)`}
              </span>
              {!isCustomValid && (
                <button
                  type="button"
                  onClick={handleAutoBalance}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.2rem 0.6rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    border: '1px solid var(--color-primary)',
                    color: 'var(--color-primary)',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  ⚡ ปรับให้ครบ 100% อัตโนมัติ
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div>
              <span style={{ fontSize: '0.8125rem', color: '#3b82f6', fontWeight: 600 }}>
                จำเป็น (Needs): {customPct.needs}%
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={customPct.needs}
                onChange={(e) => setCustomPct((prev) => ({ ...prev, needs: Number(e.target.value) }))}
                style={{ width: '100%', accentColor: '#3b82f6' }}
              />
            </div>

            <div>
              <span style={{ fontSize: '0.8125rem', color: '#f59e0b', fontWeight: 600 }}>
                ส่วนตัว (Wants): {customPct.wants}%
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={customPct.wants}
                onChange={(e) => setCustomPct((prev) => ({ ...prev, wants: Number(e.target.value) }))}
                style={{ width: '100%', accentColor: '#f59e0b' }}
              />
            </div>

            <div>
              <span style={{ fontSize: '0.8125rem', color: '#10b981', fontWeight: 600 }}>
                เงินออม (Savings): {customPct.savings}%
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={customPct.savings}
                onChange={(e) => setCustomPct((prev) => ({ ...prev, savings: Number(e.target.value) }))}
                style={{ width: '100%', accentColor: '#10b981' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 3 Buckets Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        {adviceSummary.buckets.map((b) => (
          <div
            key={b.bucketKey}
            style={{
              padding: '1.125rem',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
              border: `1.5px solid ${b.color}33`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              {/* Bucket Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {getBucketIcon(b.bucketKey)}
                  <h4 style={{ fontSize: '0.9375rem', fontWeight: 600, margin: 0, color: 'var(--text-main)' }}>
                    {b.label}
                  </h4>
                </div>
                <span
                  style={{
                    fontSize: '0.8125rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: `${b.color}20`,
                    color: b.color,
                  }}
                >
                  {b.percentage}%
                </span>
              </div>

              {/* Amount */}
              <div style={{ fontSize: '1.625rem', fontWeight: 800, color: b.color, marginBottom: '0.375rem' }}>
                ฿{b.amount.toLocaleString()}
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0 0 0.875rem 0' }}>
                {b.description}
              </p>
            </div>

            {/* Suggested Categories / Tip */}
            <div>
              {b.suggestedCategories.length > 0 ? (
                <div>
                  <span
                    style={{
                      display: 'block',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginBottom: '0.375rem',
                      textTransform: 'uppercase',
                    }}
                  >
                    เพดานงบแนะนำเฉพาะหมวด:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
                    {b.suggestedCategories.map((sc) => (
                      <span
                        key={sc.categoryId}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.2rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-card)',
                          color: 'var(--text-main)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <CategoryIcon icon={sc.icon} color={sc.color} size={14} />
                        {sc.categoryName}: ฿{sc.suggestedLimit.toLocaleString()}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    padding: '0.5rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    fontSize: '0.75rem',
                    color: 'var(--color-success)',
                  }}
                >
                  💡 แนะนำแบ่งฝากเข้าเป้าหมายการออมเงิน ({savingsGoals.length} เป้าหมายที่ตั้งไว้)
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Summary Footer Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          padding: '0.875rem 1rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'rgba(99, 102, 241, 0.05)',
          border: '1px dashed rgba(99, 102, 241, 0.25)',
          fontSize: '0.8125rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
          <Info size={16} color="var(--color-primary)" />
          <span>
            ยอดงบประมาณรายจ่ายรวมที่จะปรับใช้: <strong>฿{adviceSummary.totalExpenseBudget.toLocaleString()}</strong> (จำเป็น + ส่วนตัว) และเงินออม <strong>฿{adviceSummary.totalSavingsBudget.toLocaleString()}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleApplyToBudget}
          disabled={isApplying || !isCustomValid || parsedSalary <= 0}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--color-primary)',
            fontSize: '0.8125rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.375rem',
            padding: 0,
          }}
        >
          คลิกที่นี่เพื่อนำยอดนี้ไปตั้งเป็นงบเดือน {selectedBudgetMonth || 'นี้'} ทันที →
        </button>
      </div>
    </Card>
  );
};
