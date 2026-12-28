'use client';

import React, { useState } from 'react';
import { getCurrentMonthString } from '../../utils/dateUtils';
import { DashboardHeroCard } from './DashboardHeroCard';
import { CollapsibleBudgetStrip } from './CollapsibleBudgetStrip';
import { SavingsGoalsCarousel } from './SavingsGoalsCarousel';
import { UnifiedChartsCard } from './UnifiedChartsCard';
import { TodayPlanWidget } from './TodayPlanWidget';
import { UpcomingBillsStrip } from './UpcomingBillsStrip';

export const DashboardView: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthString());

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
    >
      {/* 1. Rosy Pastel Book Switcher + Hero Monthly Summary & Sparkline Card */}
      <DashboardHeroCard selectedMonth={selectedMonth} onChangeMonth={setSelectedMonth} />

      {/* 2. Collapsible Monthly Budget Strip */}
      <CollapsibleBudgetStrip selectedMonth={selectedMonth} />

      {/* 3. Horizontal Savings Goals Carousel */}
      <SavingsGoalsCarousel />

      {/* 4. Unified Analytics Card (Expense / Income Icon-Ring Donut + 6M Cashflow) */}
      <UnifiedChartsCard selectedMonth={selectedMonth} />

      {/* 5. Compact 2-Column Action Row: Today Plan + Upcoming Bills & Daily Interest Burn */}
      <div className="grid-charts" style={{ marginTop: 0, marginBottom: '0.5rem' }}>
        <TodayPlanWidget />
        <UpcomingBillsStrip />
      </div>
    </div>
  );
};

export default DashboardView;
