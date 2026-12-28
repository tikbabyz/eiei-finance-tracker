'use client';

import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

function formatSyncTimestamp(isoString: string | null, locale: 'th' | 'en'): string {
  if (!isoString) return locale === 'en' ? 'Never synced' : 'ยังไม่เคยซิงก์';
  try {
    const date = new Date(isoString);
    return date.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export const CloudSyncCard: React.FC = () => {
  const {
    authStatus,
    syncStatus,
    lastSyncedAt,
    syncNow,
    uploadLocalToCloud,
    lockApp,
  } = useFinance();
  const { bi, locale } = useTranslation();

  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLocking, setIsLocking] = useState(false);

  const isCloudMode = authStatus.cloudEnabled;
  const isPasscodeEnabled = authStatus.authRequired;

  const statusMeta = (() => {
    if (!isCloudMode || syncStatus === 'local') {
      return {
        label: bi('โหมดในเครื่อง (Offline)', 'Local Mode (Offline)'),
        color: 'var(--text-secondary)',
        bg: 'var(--bg-surface-2)',
        icon: <HardDrive size={15} aria-hidden="true" />,
      };
    }
    if (syncStatus === 'syncing') {
      return {
        label: bi('กำลังซิงก์ข้อมูล...', 'Syncing...'),
        color: 'var(--color-primary)',
        bg: 'var(--color-primary-bg)',
        icon: <RefreshCw size={15} className="animate-spin" aria-hidden="true" />,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: bi('ซิงก์ผิดพลาด', 'Sync Error'),
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        icon: <CloudOff size={15} aria-hidden="true" />,
      };
    }
    return {
      label: bi('ซิงก์กับ Cloud ล่าสุดแล้ว', 'Synced with Cloud'),
      color: 'var(--color-income)',
      bg: 'var(--color-income-bg)',
      icon: <CheckCircle2 size={15} aria-hidden="true" />,
    };
  })();

  const handleSyncNow = async () => {
    SoundSynthesizer.playClickSound();
    setIsManualSyncing(true);
    try {
      await syncNow();
    } finally {
      setIsManualSyncing(false);
    }
  };

  const handleUploadLocal = async () => {
    SoundSynthesizer.playClickSound();
    setIsUploading(true);
    try {
      await uploadLocalToCloud();
    } finally {
      setIsUploading(false);
    }
  };

  const handleLock = async () => {
    SoundSynthesizer.playClickSound();
    setIsLocking(true);
    try {
      await lockApp();
    } finally {
      setIsLocking(false);
    }
  };

  return (
    <div className="fintech-card" data-testid="cloud-sync-card" style={{ padding: '1.35rem' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1.1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '11px',
              backgroundColor: isCloudMode ? 'var(--color-primary-bg)' : 'var(--bg-surface-2)',
              color: isCloudMode ? 'var(--color-primary)' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {isCloudMode ? <Cloud size={20} aria-hidden="true" /> : <HardDrive size={20} aria-hidden="true" />}
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
              {bi('การซิงก์ Cloud & ความปลอดภัย', 'Cloud Sync & Security')}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              {isCloudMode
                ? bi(
                    'เชื่อมต่อ Cloud Postgres (Neon/Supabase) เพื่อซิงก์ข้อมูลข้ามอุปกรณ์อัตโนมัติ',
                    'Connected to Cloud Postgres (Neon/Supabase) for automatic cross-device sync'
                  )
                : bi(
                    'จัดเก็บข้อมูลในเบราว์เซอร์เครื่องนี้แบบส่วนตัว 100%',
                    'Stored 100% privately in this browser on your device'
                  )}
            </p>
          </div>
        </div>

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.78rem',
            fontWeight: 600,
            padding: '0.28rem 0.7rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: statusMeta.bg,
            color: statusMeta.color,
          }}
        >
          {statusMeta.icon}
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {/* Live Status Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '0.75rem',
          padding: '0.95rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
          marginBottom: '1.1rem',
        }}
      >
        <div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('โหมดจัดเก็บข้อมูล', 'Storage Mode')}
          </span>
          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
            {isCloudMode
              ? 'Cloud Postgres (Neon/Supabase)'
              : bi('โหมดในเครื่อง (Offline)', 'Local Mode (Offline)')}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('ซิงก์ล่าสุดเมื่อ', 'Last Synced')}
          </span>
          <div className="stat-number" style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
            {isCloudMode
              ? formatSyncTimestamp(lastSyncedAt, locale)
              : bi('บันทึกทันทีในเครื่อง', 'Saved locally instantly')}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {bi('สถานะล็อกรหัสผ่าน', 'Passcode Lock')}
          </span>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.92rem',
              fontWeight: 600,
              color: isPasscodeEnabled ? 'var(--color-income)' : 'var(--text-secondary)',
              marginTop: '0.2rem',
            }}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              {isPasscodeEnabled
                ? bi('เปิดใช้งาน Passcode Lock', 'Passcode Lock Enabled')
                : bi('ไม่ได้เปิดล็อกรหัสผ่าน', 'Passcode Not Enabled')}
            </span>
          </div>
        </div>
      </div>

      {/* Cloud Actions or Local Setup Checklist */}
      {isCloudMode ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Button
            variant="primary"
            size="sm"
            isLoading={isManualSyncing || syncStatus === 'syncing'}
            onClick={handleSyncNow}
            icon={<RefreshCw size={15} aria-hidden="true" />}
          >
            {bi('ซิงก์เดี๋ยวนี้', 'Sync Now')}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            isLoading={isUploading}
            onClick={handleUploadLocal}
            icon={<CloudUpload size={15} aria-hidden="true" />}
          >
            {bi('อัปโหลดข้อมูลเครื่องขึ้น Cloud', 'Upload Local Data to Cloud')}
          </Button>

          {isPasscodeEnabled && authStatus.authenticated && (
            <Button
              variant="outline"
              size="sm"
              isLoading={isLocking}
              onClick={handleLock}
              icon={<Lock size={15} aria-hidden="true" />}
            >
              {bi('ล็อกหน้าจอ', 'Lock Screen')}
            </Button>
          )}
        </div>
      ) : (
        <div
          style={{
            padding: '0.95rem 1.05rem',
            borderRadius: '12px',
            backgroundColor: 'var(--color-primary-bg)',
            border: '1px solid var(--color-primary-border)',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '0.45rem',
            }}
          >
            <BookOpen size={15} color="var(--color-primary)" aria-hidden="true" />
            <span>
              {bi(
                'ต้องการเปิดใช้งานซิงก์ข้ามอุปกรณ์ + ล็อกรหัสผ่านฟรี?',
                'Want free cross-device sync & passcode lock?'
              )}
            </span>
          </div>
          <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <li>
              {bi(
                'สร้างฐานข้อมูล PostgreSQL ฟรีบน Neon หรือ Supabase แล้วคัดลอก ',
                'Create a free PostgreSQL database on Neon or Supabase and copy '
              )}
              <code>DATABASE_URL</code>
            </li>
            <li>
              {bi('ตั้งค่าตัวแปรสภาพแวดล้อม ', 'Set environment variables ')}
              <code>DATABASE_URL</code>, <code>APP_PASSCODE</code>
              {bi(' และ ', ' and ')}
              <code>AUTH_SECRET</code>
              {bi(' ในหน้าโปรเจกต์ Vercel', ' in your Vercel project settings')}
            </li>
            <li>
              {bi('Redeploy แอปตามขั้นตอนละเอียดในคู่มือ ', 'Redeploy the app following the steps in ')}
              <strong style={{ color: 'var(--text-primary)' }}>DEPLOYMENT_GUIDE_BEGINNER.md</strong>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
};

export default CloudSyncCard;
