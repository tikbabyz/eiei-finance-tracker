'use client';

import React from 'react';
import {
  Cloud,
  CloudOff,
  HardDrive,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { PwaInstallButton } from '../pwa/PwaInstaller';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

function formatSyncTime(isoString: string | null): string {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AppHeader: React.FC = () => {
  const {
    isMounted,
    theme,
    toggleTheme,
    sensorySettings,
    updateSensorySettings,
    authStatus,
    syncStatus,
    lastSyncedAt,
    syncNow,
    lockApp,
    setActiveTab,
  } = useFinance();

  const effectiveTheme = isMounted ? theme : 'light';
  const effectiveSound = isMounted ? sensorySettings.soundEnabled : true;
  const canSyncCloud =
    isMounted && authStatus.cloudEnabled && (!authStatus.authRequired || authStatus.authenticated);
  const showLockButton = isMounted && authStatus.authRequired && authStatus.authenticated;

  const getSyncPresentation = () => {
    if (!isMounted || !authStatus.cloudEnabled || syncStatus === 'local') {
      return {
        label: 'โหมดในเครื่อง',
        icon: <HardDrive size={14} color="var(--text-muted)" aria-hidden="true" />,
        dotColor: 'var(--color-income)',
        title: 'จัดเก็บข้อมูลในเบราว์เซอร์เครื่องนี้แบบส่วนตัว',
        clickable: false,
      };
    }

    if (syncStatus === 'syncing') {
      return {
        label: 'กำลังซิงก์...',
        icon: <RefreshCw size={14} className="animate-spin" color="var(--color-primary)" aria-hidden="true" />,
        dotColor: 'var(--color-primary)',
        title: 'กำลังซิงก์ข้อมูลกับ Cloud Postgres',
        clickable: false,
      };
    }

    if (syncStatus === 'error') {
      return {
        label: 'ซิงก์ผิดพลาด',
        icon: <CloudOff size={14} color="var(--color-expense)" aria-hidden="true" />,
        dotColor: 'var(--color-expense)',
        title: 'ไม่สามารถซิงก์กับ Cloud ได้ คลิกเพื่อลองซิงก์ใหม่',
        clickable: true,
      };
    }

    const syncedTime = formatSyncTime(lastSyncedAt);
    return {
      label: 'ซิงก์แล้ว',
      icon: <Cloud size={14} color="var(--color-income)" aria-hidden="true" />,
      dotColor: 'var(--color-income)',
      title: syncedTime
        ? `ซิงก์ข้อมูลล่าสุดเวลา ${syncedTime} น. (คลิกเพื่อซิงก์ทันที)`
        : 'เชื่อมต่อ Cloud Postgres แล้ว (คลิกเพื่อซิงก์ทันที)',
      clickable: canSyncCloud,
    };
  };

  const syncUi = getSyncPresentation();

  const handleSyncClick = () => {
    if (!syncUi.clickable) return;
    SoundSynthesizer.playClickSound();
    void syncNow();
  };

  const handleLockClick = () => {
    SoundSynthesizer.playClickSound();
    void lockApp();
  };

  return (
    <header
      className="glass-surface"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        className="app-header-container"
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0.75rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setActiveTab('dashboard');
          }}
          aria-label="กลับหน้าหลัก CPK Finance"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            textAlign: 'left',
            borderRadius: 'var(--radius-md)',
            padding: '0.15rem 0.25rem 0.15rem 0',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              minWidth: '38px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-primary-gradient)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: 'var(--shadow-sm)',
              flexShrink: 0,
            }}
          >
            <Wallet size={20} aria-hidden="true" />
          </div>

          <div style={{ minWidth: 0 }}>
            <h1
              className="app-title"
              style={{
                fontSize: '1.125rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                letterSpacing: '-0.02em',
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              CPK Finance
            </h1>
            <p
              className="hide-mobile"
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                marginTop: '0.1rem',
                lineHeight: 1.2,
              }}
            >
              รายรับ-รายจ่าย &amp; วางแผนชีวิต
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* Cloud / Local Sync Status Chip */}
          <button
            type="button"
            className="sync-status-chip"
            onClick={handleSyncClick}
            disabled={!syncUi.clickable}
            title={syncUi.title}
            aria-label={`สถานะการซิงก์: ${syncUi.label}`}
            data-testid="sync-status-chip"
          >
            <span
              aria-hidden="true"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: syncUi.dotColor,
                flexShrink: 0,
              }}
            />
            {syncUi.icon}
            <span className="hide-mobile">{syncUi.label}</span>
          </button>

          {/* PWA Install Button */}
          <PwaInstallButton />

          {/* Passcode Lock Button (only when passcode auth is active & unlocked) */}
          {showLockButton && (
            <button
              type="button"
              onClick={handleLockClick}
              className="icon-btn"
              aria-label="ล็อกแอปพลิเคชัน"
              title="ล็อกหน้าจอด้วยรหัสผ่าน"
              data-testid="header-lock-btn"
            >
              <Lock size={17} aria-hidden="true" />
            </button>
          )}

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextVal = !effectiveSound;
              updateSensorySettings({ soundEnabled: nextVal });
              if (nextVal) SoundSynthesizer.playCoinSound();
            }}
            className="icon-btn"
            aria-label={effectiveSound ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
            title={effectiveSound ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
            style={{
              color: effectiveSound ? 'var(--color-primary)' : 'var(--text-muted)',
            }}
          >
            {effectiveSound ? (
              <Volume2 size={18} aria-hidden="true" />
            ) : (
              <VolumeX size={18} aria-hidden="true" />
            )}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              toggleTheme();
            }}
            className="icon-btn"
            aria-label={effectiveTheme === 'dark' ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด'}
            title={effectiveTheme === 'dark' ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด'}
            data-testid="theme-toggle-btn"
          >
            {effectiveTheme === 'dark' ? (
              <Sun size={18} color="var(--color-warning)" aria-hidden="true" />
            ) : (
              <Moon size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
