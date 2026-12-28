'use client';

import React, { useState } from 'react';
import { CloudUpload, Loader2, X } from 'lucide-react';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { useTranslation } from '../i18n/useTranslation';
import { AppHeader } from '../components/layout/AppHeader';
import { TabNavigation } from '../components/layout/TabNavigation';
import { ToastContainer } from '../components/ui/ToastContainer';
import { PasscodeLockScreen } from '../components/ui/PasscodeLockScreen';
import { QuickAddFab } from '../components/ui/QuickAddFab';
import { Button } from '../components/ui/Button';
import { DashboardView } from '../components/dashboard/DashboardView';
import { TransactionsView } from '../components/transactions/TransactionsView';
import { QuickTransactionModal } from '../components/transactions/QuickTransactionModal';
import { PlannerView } from '../components/planner/PlannerView';
import { AdvisorView } from '../components/advisor/AdvisorView';
import { ExportSettingsView } from '../components/export/ExportSettingsView';
import { PwaInstaller } from '../components/pwa/PwaInstaller';
import { SoundSynthesizer } from '../services/sound/SoundSynthesizer';

function AppShell() {
  const {
    activeTab,
    isMounted,
    authStatus,
    showLocalUploadPrompt,
    uploadLocalToCloud,
    dismissLocalUploadPrompt,
    openQuickAdd,
  } = useFinance();

  const { t, bi } = useTranslation();
  const [isUploadingLocal, setIsUploadingLocal] = useState(false);

  // Avoid jarring flash of private financial data while checking auth / mounting client
  if (!isMounted || authStatus.loading) {
    return (
      <div
        className="app-wrapper"
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 1rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.85rem',
            color: 'var(--text-muted)',
          }}
        >
          <Loader2 size={32} className="animate-spin" color="var(--color-primary)" aria-hidden="true" />
          <p style={{ fontSize: '0.925rem', fontWeight: 500 }}>
            {bi('กำลังเตรียมข้อมูล TT Finance...', 'Preparing TT Finance...')}
          </p>
        </div>
        <ToastContainer />
      </div>
    );
  }

  // Gate entire app behind PasscodeLockScreen when passcode protection is enabled & locked
  if (authStatus.authRequired && !authStatus.authenticated) {
    return (
      <>
        <PasscodeLockScreen />
        <ToastContainer />
      </>
    );
  }

  const handleUploadLocal = async () => {
    SoundSynthesizer.playClickSound();
    setIsUploadingLocal(true);
    try {
      await uploadLocalToCloud();
    } finally {
      setIsUploadingLocal(false);
    }
  };

  const handleDismissPrompt = () => {
    SoundSynthesizer.playClickSound();
    dismissLocalUploadPrompt();
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'transactions':
        return <TransactionsView />;
      case 'planner':
      case 'budget':
        return <PlannerView />;
      case 'advisor':
        return <AdvisorView />;
      case 'settings':
      case 'categories':
      case 'export':
        return <ExportSettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="app-wrapper">
      <AppHeader />

      <main className="main-container">
        <TabNavigation />

        {/* Cloud Upload Migration Banner when local data exists on a fresh Cloud workspace */}
        {showLocalUploadPrompt && (
          <div
            role="status"
            data-testid="local-upload-prompt-banner"
            className="fintech-card animate-fade-in"
            style={{
              padding: '0.875rem 1.125rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              backgroundColor: 'var(--color-primary-bg)',
              borderColor: 'var(--color-primary-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: '1 1 280px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-primary)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <CloudUpload size={18} aria-hidden="true" />
              </div>
              <p
                style={{
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  color: 'var(--text-primary)',
                  lineHeight: 1.45,
                }}
              >
                {bi(
                  'ตรวจพบข้อมูลในเครื่อง — ต้องการอัปโหลดขึ้น Cloud Postgres เพื่อซิงก์ข้ามอุปกรณ์หรือไม่?',
                  'Local data detected — would you like to upload it to Cloud Postgres to sync across devices?'
                )}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              <Button
                variant="primary"
                size="sm"
                isLoading={isUploadingLocal}
                icon={<CloudUpload size={15} aria-hidden="true" />}
                onClick={handleUploadLocal}
                data-testid="upload-local-to-cloud-btn"
              >
                {bi('อัปโหลดขึ้น Cloud', 'Upload to Cloud')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isUploadingLocal}
                onClick={handleDismissPrompt}
                data-testid="dismiss-local-upload-btn"
              >
                {bi('ภายหลัง', 'Later')}
              </Button>
              <button
                type="button"
                onClick={handleDismissPrompt}
                disabled={isUploadingLocal}
                className="icon-btn-ghost"
                aria-label={bi('ปิดแถบแจ้งเตือนการอัปโหลด', 'Dismiss upload banner')}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div style={{ minHeight: '500px' }}>{renderActiveView()}</div>
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          padding: '1.25rem 1rem',
          textAlign: 'center',
          fontSize: '0.8125rem',
          color: 'var(--text-muted)',
          marginTop: 'auto',
        }}
      >
        TT Finance &bull; {t('app.tagline')}
      </footer>

      <QuickAddFab onClick={() => openQuickAdd()} />
      <QuickTransactionModal />
      <PwaInstaller />
      <ToastContainer />
    </div>
  );
}

export default function Home() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}
