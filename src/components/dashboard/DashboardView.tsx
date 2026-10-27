'use client';

import React from 'react';
import { SummaryCards } from './SummaryCards';
import { TimeFilterBar } from './TimeFilterBar';
import { SpendingDonutChart } from './SpendingDonutChart';
import { IncomeExpenseBarChart } from './IncomeExpenseBarChart';
import { BudgetMiniWidget } from '../budget/BudgetMiniWidget';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { PlusCircle, FileSpreadsheet } from 'lucide-react';

export const DashboardView: React.FC = () => {
  const { setActiveTab } = useFinance();

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Time Period Filter Bar */}
      <TimeFilterBar />

      {/* Top Metric Cards */}
      <SummaryCards />

      {/* Monthly Budget Mini Widget */}
      <BudgetMiniWidget />

      {/* Charts Grid */}
      <div className="grid-charts">
        <SpendingDonutChart />
        <IncomeExpenseBarChart />
      </div>

      {/* Quick Action Footer */}
      <div
        style={{
          marginTop: '2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <Button
          variant="primary"
          size="md"
          icon={<PlusCircle size={18} />}
          onClick={() => setActiveTab('transactions')}
        >
          บันทึกรายการใหม่
        </Button>
        <Button
          variant="secondary"
          size="md"
          icon={<FileSpreadsheet size={18} />}
          onClick={() => setActiveTab('export')}
        >
          ส่งออกไฟล์ Excel (.xlsx)
        </Button>
      </div>
    </div>
  );
};

export default DashboardView;
