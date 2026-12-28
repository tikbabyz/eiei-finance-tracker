'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, ShieldCheck, Layers } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { ExcelExportService } from '../../services/excel/ExcelExportService';
import { TransactionFilter } from '../../types/analytics';
import { Button } from '../ui/Button';
import { TimeFilterBar } from '../dashboard/TimeFilterBar';
import { getTodayDateString } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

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
  const { bi, formatDate, locale } = useTranslation();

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
      const periodLabels: Record<TransactionFilter['period'], string> = {
        all: bi('ทั้งหมด', 'All Time'),
        today: bi('วันนี้', 'Today'),
        this_week: bi('สัปดาห์นี้', 'This Week'),
        this_month: bi('เดือนนี้', 'This Month'),
        this_year: bi('ปีนี้', 'This Year'),
        custom: bi('กำหนดเอง', 'Custom'),
      };

      const dateRangeLabel =
        start && end
          ? `${formatDate(start)} ${bi('ถึง', 'to')} ${formatDate(end)}`
          : bi('ข้อมูลทั้งหมด', 'All Data');

      const blob = await ExcelExportService.exportToExcel(
        localTransactions,
        categories,
        {
          periodLabel: periodLabels[localFilter.period] || localFilter.period,
          dateRangeLabel,
          generatedAt: new Date().toLocaleString(locale === 'en' ? 'en-US' : 'th-TH'),
        },
        {
          budgets,
          savingsGoals,
          debts,
          plannerTasks,
        }
      );

      const dateStr = getTodayDateString();
      ExcelExportService.downloadExcelBlob(blob, `TT_Finance_Report_${dateStr}.xlsx`);
      addToast(bi('ส่งออกรายงาน Excel ครบชุดเรียบร้อยแล้ว', 'Excel report exported successfully'), 'success');
    } catch (error) {
      console.error('[ExcelExportCard] Export failed:', error);
      addToast(bi('เกิดข้อผิดพลาดในการสร้างไฟล์ Excel', 'Failed to generate Excel file'), 'error');
    } finally {
      setIsExportingLocal(false);
    }
  };

  const sheetItems = [
    {
      num: 1,
      name: bi('สรุปภาพรวม', 'Overview Summary'),
      desc: bi(
        'KPI รายรับ-รายจ่าย สุทธิ อัตราออม และตารางสัดส่วนรายหมวดหมู่',
        'Income, expense, net balance, savings rate KPIs & category breakdown'
      ),
    },
    {
      num: 2,
      name: bi('รายการธุรกรรม', 'Transactions'),
      desc: bi(
        `รายการทั้งหมดในช่วงที่เลือก (${localTransactions.length} รายการ) พร้อมแถวสรุปยอด`,
        `All items in the selected period (${localTransactions.length} items) with totals`
      ),
    },
    {
      num: 3,
      name: bi('งบประมาณ', 'Budgets'),
      desc: bi(
        `แผนงบประมาณรายเดือนและวงเงินรายหมวด (${budgets.length} เดือน)`,
        `Monthly budgets & category limits (${budgets.length} months)`
      ),
    },
    {
      num: 4,
      name: bi('เป้าหมายออม', 'Savings Goals'),
      desc: bi(
        `ความคืบหน้าและยอดคงเหลือของเป้าหมายการออม (${savingsGoals.length} เป้าหมาย)`,
        `Progress and remaining targets for your savings goals (${savingsGoals.length} goals)`
      ),
    },
    {
      num: 5,
      name: bi('หนี้สิน/ผ่อนชำระ', 'Debts & Installments'),
      desc: bi(
        `ยอดคงเหลือ อัตราดอกเบี้ย และวันครบกำหนดผ่อนชำระ (${debts.length} รายการ)`,
        `Remaining balances, APR rates, and monthly due dates (${debts.length} debts)`
      ),
    },
    {
      num: 6,
      name: bi('แผนชีวิตประจำวัน', 'Daily Planner'),
      desc: bi(
        `กิจกรรม วันที่ เวลา ความสำคัญ และงบประมาณการ (${plannerTasks.length} กิจกรรม)`,
        `Tasks, dates, times, priorities, and estimated costs (${plannerTasks.length} tasks)`
      ),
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
            {bi('ส่งออกรายงาน Excel (.xlsx) สูงสุด 6 แผ่นงาน', 'Export Excel Report (.xlsx) — Up to 6 Sheets')}
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            {bi(
              'เลือกช่วงเวลาของรายการธุรกรรมได้อิสระโดยไม่กระทบตัวกรองบนหน้าภาพรวม',
              'Choose an independent date range without affecting your dashboard filters'
            )}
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
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('รายรับในช่วงที่เลือก', 'Selected Period Income')}
          </div>
          <div
            className="stat-number"
            style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-income)', marginTop: '0.15rem' }}
          >
            {formatThb(localSummary.totalIncome)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {localSummary.incomeCount} {bi('รายการ', 'items')}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('รายจ่ายในช่วงที่เลือก', 'Selected Period Expense')}
          </div>
          <div
            className="stat-number"
            style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-expense)', marginTop: '0.15rem' }}
          >
            {formatThb(localSummary.totalExpense)}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {localSummary.expenseCount} {bi('รายการ', 'items')}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('ยอดเงินคงเหลือสุทธิ', 'Net Balance')}
          </div>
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
            {bi(`รวม ${localSummary.transactionCount} รายการ`, `Total ${localSummary.transactionCount} items`)}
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
                {bi(`ชีท ${sheet.num}:`, `Sheet ${sheet.num}:`)} {sheet.name}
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
            {bi(
              'ป้องกัน Formula Injection อัตโนมัติสำหรับอักขระสูตร (=, +, -, @) ในทุกเซลล์ข้อความ',
              'Automatic formula-injection protection for (=, +, -, @) prefixes in all text cells'
            )}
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
            ? bi(
                `ดาวน์โหลดไฟล์ Excel (${localTransactions.length} รายการ)`,
                `Download Excel (${localTransactions.length} items)`
              )
            : bi('ยังไม่มีข้อมูลสำหรับส่งออก', 'No data available to export')}
        </Button>
      </div>
    </div>
  );
};

export default ExcelExportCard;
