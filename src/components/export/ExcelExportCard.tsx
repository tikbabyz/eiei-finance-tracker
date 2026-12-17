'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, ShieldCheck, Layers } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { ExcelExportService } from '../../services/excel/ExcelExportService';
import { TransactionFilter } from '../../types/analytics';
import { Button } from '../ui/Button';
import { TimeFilterBar } from '../dashboard/TimeFilterBar';
import { formatThaiDateAD, getTodayDateString } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const PERIOD_LABEL_MAP: Record<TransactionFilter['period'], string> = {
  all: 'ทั้งหมด',
  today: 'วันนี้',
  this_week: 'สัปดาห์นี้',
  this_month: 'เดือนนี้',
  this_year: 'ปีนี้',
  custom: 'กำหนดเอง',
};

function formatThb(val: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export const ExcelExportCard: React.FC = () => {
  const {
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    addToast,
  } = useFinance();

  // Independent local filter so Excel export NEVER mutates Dashboard's global filter
  const [localFilter, setLocalFilter] = useState<TransactionFilter>({
    period: 'this_month',
    type: 'all',
  });
  const [isExportingLocal, setIsExportingLocal] = useState(false);

  const localTransactions = useMemo(
    () => AnalyticsEngine.filterTransactions(transactions, localFilter, categories),
    [transactions, localFilter, categories]
  );

  const localSummary = useMemo(
    () => AnalyticsEngine.calculateSummary(localTransactions),
    [localTransactions]
  );

  const handleLocalFilterChange = (patch: Partial<TransactionFilter>) => {
    setLocalFilter((prev) => ({ ...prev, ...patch }));
  };

  const handleExportExcel = async () => {
    SoundSynthesizer.playClickSound();
    setIsExportingLocal(true);
    try {
      const { start, end } = AnalyticsEngine.getDateRangeForPeriod(
        localFilter.period,
        localFilter.startDate,
        localFilter.endDate
      );
      const dateRangeLabel =
        start && end
          ? `${formatThaiDateAD(start)} ถึง ${formatThaiDateAD(end)}`
          : 'ข้อมูลทั้งหมด';

      const blob = await ExcelExportService.exportToExcel(
        localTransactions,
        categories,
        {
          periodLabel: PERIOD_LABEL_MAP[localFilter.period] || localFilter.period,
          dateRangeLabel,
          generatedAt: new Date().toLocaleString('th-TH'),
        },
        {
          budgets,
          savingsGoals,
          debts,
          plannerTasks,
        }
      );

      const dateStr = getTodayDateString();
      ExcelExportService.downloadExcelBlob(blob, `CPK_Finance_Report_${dateStr}.xlsx`);
      addToast('ส่งออกรายงาน Excel ครบชุดเรียบร้อยแล้ว', 'success');
    } catch (error) {
      console.error('[ExcelExportCard] Export failed:', error);
      addToast('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel', 'error');
    } finally {
      setIsExportingLocal(false);
    }
  };

  const sheetItems = [
    {
      num: 1,
      name: 'สรุปภาพรวม',
      desc: 'KPI รายรับ-รายจ่าย สุทธิ อัตราออม และตารางสัดส่วนรายหมวดหมู่',
    },
    {
      num: 2,
      name: 'รายการธุรกรรม',
      desc: `รายการทั้งหมดในช่วงที่เลือก (${localTransactions.length} รายการ) พร้อมแถวสรุปยอด`,
    },
    {
      num: 3,
      name: 'งบประมาณ',
      desc: `แผนงบประมาณรายเดือนและวงเงินรายหมวด (${budgets.length} เดือน)`,
    },
    {
      num: 4,
      name: 'เป้าหมายออม',
      desc: `ความคืบหน้าและยอดคงเหลือของเป้าหมายการออม (${savingsGoals.length} เป้าหมาย)`,
    },
    {
      num: 5,
      name: 'หนี้สิน/ผ่อนชำระ',
      desc: `ยอดคงเหลือ อัตราดอกเบี้ย และวันครบกำหนดผ่อนชำระ (${debts.length} รายการ)`,
    },
    {
      num: 6,
      name: 'แผนชีวิตประจำวัน',
      desc: `กิจกรรม วันที่ เวลา ความสำคัญ และงบประมาณการ (${plannerTasks.length} กิจกรรม)`,
    },
  ];

  const canExport =
    localTransactions.length > 0 ||
    budgets.length > 0 ||
    savingsGoals.length > 0 ||
    debts.length > 0 ||
    plannerTasks.length > 0;

  return (
    <div className="fintech-card" data-testid="excel-export-card" style={{ padding: '1.35rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.7rem',
          marginBottom: '1rem',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '11px',
            backgroundColor: 'var(--color-income-bg)',
            color: 'var(--color-income)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <FileSpreadsheet size={20} aria-hidden="true" />
        </div>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            ส่งออกรายงาน Excel (.xlsx) สูงสุด 6 แผ่นงาน
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            เลือกช่วงเวลาของรายการธุรกรรมได้อิสระโดยไม่กระทบตัวกรองบนหน้าภาพรวม
          </p>
        </div>
      </div>

      {/* Controlled Local Period Filter */}
      <TimeFilterBar
        value={localFilter}
        onChange={handleLocalFilterChange}
        hideTypeFilter
        compact
      />

      {/* Export Preview Statistics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '0.85rem',
          marginBottom: '1.1rem',
          padding: '0.95rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>รายรับในช่วงที่เลือก</div>
          <div
            className="stat-number"
            style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-income)', marginTop: '0.15rem' }}
          >
            {formatThb(localSummary.totalIncome)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {localSummary.incomeCount} รายการ
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>รายจ่ายในช่วงที่เลือก</div>
          <div
            className="stat-number"
            style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-expense)', marginTop: '0.15rem' }}
          >
            {formatThb(localSummary.totalExpense)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {localSummary.expenseCount} รายการ
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>ยอดเงินคงเหลือสุทธิ</div>
          <div
            className="stat-number"
            style={{
              fontSize: '1.05rem',
              fontWeight: 700,
              color: localSummary.netBalance >= 0 ? 'var(--color-primary)' : 'var(--color-expense)',
              marginTop: '0.15rem',
            }}
          >
            {formatThb(localSummary.netBalance)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            รวม {localSummary.transactionCount} รายการ
          </div>
        </div>
      </div>

      {/* 6 Sheets Checklist */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: '0.55rem',
          marginBottom: '1rem',
        }}
      >
        {sheetItems.map((sheet) => (
          <div
            key={sheet.num}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              padding: '0.6rem 0.75rem',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.78rem',
            }}
          >
            <Layers size={14} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                ชีท {sheet.num}: {sheet.name}
              </div>
              <div style={{ color: 'var(--text-muted)', marginTop: '0.1rem', lineHeight: 1.35 }}>
                {sheet.desc}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Security Note + Export Action */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
          paddingTop: '0.85rem',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.78rem',
            color: 'var(--text-secondary)',
            flex: '1 1 240px',
          }}
        >
          <ShieldCheck size={16} color="var(--color-income)" style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>
            ป้องกัน Formula Injection อัตโนมัติสำหรับอักขระสูตร (=, +, -, @) ในทุกเซลล์ข้อความ
          </span>
        </div>

        <Button
          variant="success"
          size="md"
          isLoading={isExportingLocal}
          onClick={handleExportExcel}
          disabled={!canExport}
          icon={<Download size={17} aria-hidden="true" />}
        >
          {canExport
            ? `ดาวน์โหลดไฟล์ Excel (${localTransactions.length} รายการ)`
            : 'ยังไม่มีข้อมูลสำหรับส่งออก'}
        </Button>
      </div>
    </div>
  );
};

export default ExcelExportCard;
