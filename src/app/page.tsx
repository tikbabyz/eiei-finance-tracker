'use client';

import React from 'react';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { AppHeader } from '../components/layout/AppHeader';
import { TabNavigation } from '../components/layout/TabNavigation';
import { ToastContainer } from '../components/ui/ToastContainer';
import { DashboardView } from '../components/dashboard/DashboardView';
import { TransactionsView } from '../components/transactions/TransactionsView';
import { CategoriesView } from '../components/categories/CategoriesView';
import { BudgetGoalsView } from '../components/budget/BudgetGoalsView';
import { ExportSettingsView } from '../components/export/ExportSettingsView';
import { Loader2 } from 'lucide-react';

function MainAppContent() {
  const { activeTab, isMounted } = useFinance();

  if (!isMounted) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
          gap: '1rem',
          color: 'var(--text-muted)',
        }}
      >
        <Loader2 size={36} className="animate-spin" color="var(--color-primary)" />
        <p style={{ fontSize: '0.95rem', fontWeight: 500 }}>กำลังโหลดข้อมูลการเงิน...</p>
      </div>
    );
  }

  return (
    <>
      <TabNavigation />
      <div style={{ minHeight: '500px' }}>
        {activeTab === 'dashboard' && <DashboardView />}
        {activeTab === 'transactions' && <TransactionsView />}
        {activeTab === 'categories' && <CategoriesView />}
        {activeTab === 'budget' && <BudgetGoalsView />}
        {activeTab === 'export' && <ExportSettingsView />}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <FinanceProvider>
      <div className="app-wrapper">
        <AppHeader />
        <main className="main-container">
          <MainAppContent />
        </main>
        <footer
          style={{
            borderTop: '1px solid var(--border-subtle)',
            padding: '1.5rem',
            textAlign: 'center',
            fontSize: '0.8125rem',
            color: 'var(--text-muted)',
            marginTop: 'auto',
          }}
        >
          บัญชีรายรับ-รายจ่าย &bull; eiei &bull; by tuktik
        </footer>
        <ToastContainer />
      </div>
    </FinanceProvider>
  );
}
