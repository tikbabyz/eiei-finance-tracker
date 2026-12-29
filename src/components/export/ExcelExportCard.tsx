'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, ShieldCheck, Layers } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { ExcelExportService } from '../../services/excel/ExcelExportService';
import { TransactionFilter } from '../../types/analytics';
import { Button } from '../ui/Button';
import { InfoTip } from '../ui/InfoTip';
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
    <div className="fintech-card" data-testid="excel-export-card" style={{ padding: '1rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          marginBottom: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-income-bg)',
              color: 'var(--color-income)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <FileSpreadsheet size={18} aria-hidden="true" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 700, margin: 0 }}>
              {bi('ส่งออกรายงาน Excel (.xlsx)', 'Export Excel Report (.xlsx)')}
            </h3>
            <InfoTip
              text={bi(
                'เลือกช่วงเวลาได้อิสระโดยไม่กระทบหน้าภาพรวม ครอบคลุมสูงสุด 6 ชีท พร้อมป้องกัน Formula Injection อัตโนมัติ',
                'Independent date filter with up to 6 sheets and automatic formula-injection protection'
              )}
            />
          </div>
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.28rem',
            fontSize: '0.72rem',
            fontWeight: 600,
            padding: '0.18rem 0.55rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: 'var(--color-income-bg)',
            color: 'var(--color-income)',
          }}
        >
          <ShieldCheck size={12} aria-hidden="true" />
          {bi('6 แผ่นงาน · ปลอดภัย', '6 Sheets · Safe')}
        </span>
      </div>

      {/* Controlled Local Period Filter */}
      <TimeFilterBar
        value={localFilter}
        onChange={handleLocalFilterChange}
        hideTypeFilter
        compact
      />

      {/* Compact 3-Column Export Preview Statistics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '0.5rem',
          marginBottom: '0.75rem',
          padding: '0.7rem 0.75rem',
          borderRadius: '11px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            {bi('รายรับ', 'Income')} ({localSummary.incomeCount})
          </div>
          <div
            className="stat-number"
            style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-income)', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {formatThb(localSummary.totalIncome)}
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            {bi('รายจ่าย', 'Expense')} ({localSummary.expenseCount})
          </div>
          <div
            className="stat-number"
            style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-expense)', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {formatThb(localSummary.totalExpense)}
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            {bi('สุทธิ', 'Net')} ({localSummary.transactionCount})
          </div>
          <div
            className="stat-number"
            style={{
              fontSize: '0.88rem',
              fontWeight: 700,
              color: localSummary.netBalance >= 0 ? 'var(--color-primary)' : 'var(--color-expense)',
              marginTop: '0.1rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {formatThb(localSummary.netBalance)}
          </div>
        </div>
      </div>

      {/* Compact 6 Sheets Pills (reduces vertical scrolling on mobile) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.35rem',
          marginBottom: '0.8rem',
        }}
      >
        {sheetItems.map((sheet) => (
          <span
            key={sheet.num}
            title={sheet.desc}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.22rem 0.58rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.72rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <Layers size={11} color="var(--color-primary)" aria-hidden="true" />
            <span>
              {sheet.num}. {sheet.name}
            </span>
          </span>
        ))}
      </div>

      {/* Export Action */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="success"
          size="md"
          isLoading={isExportingLocal}
          onClick={handleExportExcel}
          disabled={!canExport}
          icon={<Download size={16} aria-hidden="true" />}
        >
          {canExport
            ? bi(
                `ดาวน์โหลด Excel (${localTransactions.length} รายการ)`,
                `Download Excel (${localTransactions.length} items)`
              )
            : bi('ยังไม่มีข้อมูลสำหรับส่งออก', 'No data available to export')}
        </Button>
      </div>
    </div>
  );
};

export default ExcelExportCard;
