'use client';

import React from 'react';
import { TimeFilterBar } from './TimeFilterBar';
import { SummaryCards } from './SummaryCards';
import { SixMonthCashflowChart } from './SixMonthCashflowChart';
import { SpendingDonutChart } from './SpendingDonutChart';
import { TodayPlanWidget } from './TodayPlanWidget';
import { UpcomingBillsStrip } from './UpcomingBillsStrip';
import { BudgetMiniWidget } from '../budget/BudgetMiniWidget';

export const DashboardView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
      {/* 1. Time Period Filter Bar */}
      <TimeFilterBar />

      {/* 2. Hero KPI Cards + Safe-to-Spend & Health Score */}
      <SummaryCards />

      {/* 3. Analytics Charts Row: 6M Cashflow + Category Donut */}
      <div className="grid-charts" style={{ marginTop: 0 }}>
        <SixMonthCashflowChart />
        <SpendingDonutChart />
      </div>

      {/* 4. Action Row: Today Plan + Upcoming Bills */}
      <div className="grid-charts" style={{ marginBottom: '1.35rem' }}>
        <TodayPlanWidget />
        <UpcomingBillsStrip />
      </div>

      {/* 5. Monthly Budget Mini Widget */}
      <BudgetMiniWidget />
    </div>
  );
};

export default DashboardView;
