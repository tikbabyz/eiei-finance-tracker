'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CreditCard,
  Download,
  Target,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CashflowPlannerEngine } from '../../services/analytics/CashflowPlannerEngine';
import { downloadPlannerIcs, generatePlannerIcs } from '../../services/planner/IcsExportService';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MochiSticker } from './MochiStickers';
import { CashflowCalendarPanel } from './CashflowCalendarPanel';
import { WeeklyMochiSpread } from './WeeklyMochiSpread';
import { DailyLifePlannerPanel } from './DailyLifePlannerPanel';
import { DebtManagerPanel } from './DebtManagerPanel';
import { RecurringListPanel } from './RecurringListPanel';
import { SalaryPlannerCard } from '../budget/SalaryPlannerCard';
import { BudgetOverviewCard } from '../budget/BudgetOverviewCard';
import { SavingsGoalsSection } from '../budget/BudgetGoalsView';
import { getCurrentMonthString, getTodayDateString } from '../../utils/dateUtils';
import './mochi-planner.css';

type PlannerSubTab = 'monthly' | 'weekly' | 'daily' | 'debts' | 'budget' | 'goals';

export function PlannerView() {
  const {
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    addToast,
  } = useFinance();

  const todayStr = getTodayDateString();
  const currentMonthStr = getCurrentMonthString();

  const [activeSubTab, setActiveSubTab] = useState<PlannerSubTab>('monthly');
  const [calendarMonth, setCalendarMonth] = useState<string>(currentMonthStr);

  // Current month calendar for live Daily Safe-to-Spend context
  const todayCalendar = useMemo(() => {
    const currentBudget = budgets.find((b) => b.month === currentMonthStr);
    return CashflowPlannerEngine.buildMonthlyCashflowCalendar(currentMonthStr, {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      monthlyBudget: currentBudget,
      savingsGoals,
      todayStr,
    });
  }, [
    currentMonthStr,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    todayStr,
  ]);

  // Selected month calendar for Monthly Notebook Spread & ICS export
  const currentCalendar = useMemo(() => {
    if (calendarMonth === currentMonthStr) {
      return todayCalendar;
    }
    const targetBudget = budgets.find((b) => b.month === calendarMonth);
    return CashflowPlannerEngine.buildMonthlyCashflowCalendar(calendarMonth, {
      transactions,
      recurringTransactions,
      debts,
      plannerTasks,
      categories,
      salaryPlan,
      monthlyBudget: targetBudget,
      savingsGoals,
      todayStr,
    });
  }, [
    calendarMonth,
    currentMonthStr,
    todayCalendar,
    transactions,
    recurringTransactions,
    debts,
    plannerTasks,
    categories,
    salaryPlan,
    budgets,
    savingsGoals,
    todayStr,
  ]);

  const pendingTodayCount = useMemo(
    () => plannerTasks.filter((t) => t.date === todayStr && !t.isCompleted).length,
    [plannerTasks, todayStr]
  );

  const activeDebtsCount = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0).length,
    [debts]
  );

  const overdueCommitmentsCount = todayCalendar.overdueItems.length;

  const safeStatusClass =
    todayCalendar.safeToSpend.status === 'deficit'
      ? 'is-tight'
      : todayCalendar.safeToSpend.status === 'tight'
        ? 'is-caution'
        : 'is-healthy';

  const handleExportIcs = () => {
    SoundSynthesizer.playClickSound();
    const icsContent = generatePlannerIcs({
      monthLabel: currentCalendar.label,
      tasks: plannerTasks,
      calendarItems: currentCalendar.items,
    });
    downloadPlannerIcs(icsContent, `CPK_Mochi_Planner_${calendarMonth}.ics`);
    addToast(
      `ส่งออกปฏิทิน .ics (${currentCalendar.label}) เรียบร้อย นำเข้า Apple / Google Calendar ได้ทันที`,
      'success'
    );
  };

  const tabs: Array<{
    key: PlannerSubTab;
    label: string;
    icon: React.ReactNode;
    group: 'notebook' | 'finance';
    badge?: number;
    badgeDanger?: boolean;
  }> = [
    {
      key: 'monthly',
      label: 'รายเดือน (Monthly)',
      icon: <CalendarDays size={15} />,
      group: 'notebook',
      badge: overdueCommitmentsCount > 0 ? overdueCommitmentsCount : undefined,
      badgeDanger: overdueCommitmentsCount > 0,
    },
    {
      key: 'weekly',
      label: 'รายสัปดาห์ (Weekly)',
      icon: <CalendarRange size={15} />,
      group: 'notebook',
    },
    {
      key: 'daily',
      label: 'รายวัน (Daily)',
      icon: <CalendarCheck2 size={15} />,
      group: 'notebook',
      badge: pendingTodayCount > 0 ? pendingTodayCount : undefined,
    },
    {
      key: 'debts',
      label: 'หนี้สิน & ผ่อน',
      icon: <CreditCard size={15} />,
      group: 'finance',
      badge: activeDebtsCount > 0 ? activeDebtsCount : undefined,
    },
    {
      key: 'budget',
      label: 'งบ & เงินเดือน',
      icon: <Wallet size={15} />,
      group: 'finance',
    },
    {
      key: 'goals',
      label: 'เป้าออม & ประจำ',
      icon: <Target size={15} />,
      group: 'finance',
    },
  ];

  return (
    <div
      className="mochi-planner-scope animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      {/* Cute Mochi Stationery Header & Toolbar */}
      <header className="mochi-planner-toolbar" style={{ marginBottom: 0 }}>
        <div className="mochi-toolbar-group" style={{ gap: '0.7rem' }}>
          <MochiSticker id="mochi_bear" size={38} decorative />
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontSize: '1.32rem',
                fontWeight: 800,
                margin: 0,
                lineHeight: 1.2,
                letterSpacing: '-0.015em',
              }}
            >
              Mochi Planner
            </h1>
            <p
              style={{
                fontSize: '0.8rem',
                color: 'var(--mochi-ink-soft)',
                margin: '0.12rem 0 0 0',
              }}
            >
              สมุดวางแผนชีวิต &amp; การเงิน
            </p>
          </div>
        </div>

        <div className="mochi-toolbar-group">
          {/* Live Safe-to-Spend per Day Cute Pastel Pill */}
          <div className={`mochi-safe-pill ${safeStatusClass}`}>
            <MochiSticker id="coin_star" size={18} decorative />
            <span className="mochi-safe-pill-label">ใช้ได้ปลอดภัย/วัน</span>
            <strong className="stat-number">
              {todayCalendar.safeToSpend.safeToSpendPerDay < 0 ? '-' : ''}฿
              {Math.abs(todayCalendar.safeToSpend.safeToSpendPerDay).toLocaleString('th-TH')}
            </strong>
          </div>

          {/* Apple / Google Calendar .ics Export Button */}
          <button
            type="button"
            className="mochi-btn mochi-btn-blue"
            onClick={handleExportIcs}
            title="นำเข้า Apple Calendar / Reminders / Google Calendar"
          >
            <Download size={14} />
            <span>ส่งออกปฏิทิน .ics</span>
          </button>
        </div>
      </header>

      {/* 6 Crisp Mochi View Switcher Tabs (3 Notebook Spreads + 3 Financial Planning Tools) */}
      <div style={{ display: 'flex', overflowX: 'auto' }} className="no-scrollbar">
        <div
          className="mochi-view-switcher"
          role="tablist"
          aria-label="มุมมองสมุดวางแผน Mochi Planner"
        >
          {tabs.map((tab, idx) => {
            const isActive = activeSubTab === tab.key;
            const prevGroup = idx > 0 ? tabs[idx - 1].group : tab.group;
            const showGroupDivider = idx > 0 && prevGroup !== tab.group;

            return (
              <React.Fragment key={tab.key}>
                {showGroupDivider && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: '1.5px',
                      height: '18px',
                      backgroundColor: 'var(--mochi-border-strong)',
                      margin: '0 0.2rem',
                      flexShrink: 0,
                      borderRadius: '999px',
                    }}
                  />
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setActiveSubTab(tab.key);
                  }}
                  className={`mochi-view-tab ${isActive ? 'is-active' : ''}`.trim()}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className="stat-number"
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        padding: '0.06rem 0.4rem',
                        borderRadius: '999px',
                        backgroundColor: tab.badgeDanger
                          ? 'var(--mochi-expense-bg)'
                          : isActive
                            ? 'var(--mochi-paper)'
                            : 'var(--mochi-pink-soft)',
                        color: tab.badgeDanger
                          ? 'var(--mochi-expense)'
                          : 'var(--mochi-pink-deep)',
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Active Spread / Financial Tool Content */}
      <div role="tabpanel">
        {activeSubTab === 'monthly' && (
          <CashflowCalendarPanel
            selectedMonth={calendarMonth}
            onChangeMonth={setCalendarMonth}
            calendar={currentCalendar}
            todayStr={todayStr}
          />
        )}

        {activeSubTab === 'weekly' && <WeeklyMochiSpread todayStr={todayStr} />}

        {activeSubTab === 'daily' && (
          <DailyLifePlannerPanel
            safeToSpend={todayCalendar.safeToSpend}
            todayStr={todayStr}
          />
        )}

        {activeSubTab === 'debts' && (
          <div className="mochi-notebook" style={{ padding: '1rem 1.15rem' }}>
            <div className="mochi-page-header" style={{ marginBottom: '1rem' }}>
              <div className="mochi-page-title-wrap">
                <MochiSticker id="book" size={30} decorative />
                <div>
                  <h2 className="mochi-page-title" style={{ margin: 0, fontSize: '1.08rem' }}>
                    จัดการหนี้สิน &amp; ค่างวดผ่อนชำระ
                  </h2>
                  <p style={{ margin: '0.12rem 0 0 0', fontSize: '0.76rem', color: 'var(--mochi-ink-soft)' }}>
                    ติดตามยอดคงเหลือและวันครบกำหนดงวดผ่อนที่จะแสดงอัตโนมัติบนปฏิทิน Mochi
                  </p>
                </div>
              </div>
            </div>
            <DebtManagerPanel />
          </div>
        )}

        {activeSubTab === 'budget' && (
          <div className="mochi-notebook" style={{ padding: '1rem 1.15rem' }}>
            <div className="mochi-page-header" style={{ marginBottom: '1rem' }}>
              <div className="mochi-page-title-wrap">
                <MochiSticker id="piggy_bank" size={30} decorative />
                <div>
                  <h2 className="mochi-page-title" style={{ margin: 0, fontSize: '1.08rem' }}>
                    วางแผนงบประมาณ &amp; จัดสรรเงินเดือน
                  </h2>
                  <p style={{ margin: '0.12rem 0 0 0', fontSize: '0.76rem', color: 'var(--mochi-ink-soft)' }}>
                    กำหนดเป้ารายได้ งบรายเดือน และสัดส่วนการออมเพื่อคำนวณ Safe-to-Spend รายวัน
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <SalaryPlannerCard />
              <BudgetOverviewCard />
            </div>
          </div>
        )}

        {activeSubTab === 'goals' && (
          <div className="mochi-notebook" style={{ padding: '1rem 1.15rem' }}>
            <div className="mochi-page-header" style={{ marginBottom: '1rem' }}>
              <div className="mochi-page-title-wrap">
                <MochiSticker id="gift" size={30} decorative />
                <div>
                  <h2 className="mochi-page-title" style={{ margin: 0, fontSize: '1.08rem' }}>
                    เป้าหมายการออม &amp; รายการประจำ
                  </h2>
                  <p style={{ margin: '0.12rem 0 0 0', fontSize: '0.76rem', color: 'var(--mochi-ink-soft)' }}>
                    ตั้งเป้าเก็บเงินในฝันและบิลประจำเดือนที่จะปรากฏเตือนบนสมุดวางแผน
                  </p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <SavingsGoalsSection />
              <RecurringListPanel />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PlannerView;
