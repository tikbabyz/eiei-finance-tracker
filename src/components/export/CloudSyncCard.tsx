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

function formatThaiTimestamp(isoString: string | null): string {
  if (!isoString) return 'ยังไม่เคยซิงก์';
  try {
    const date = new Date(isoString);
    return date.toLocaleString('th-TH', {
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

  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLocking, setIsLocking] = useState(false);

  const isCloudMode = authStatus.cloudEnabled;
  const isPasscodeEnabled = authStatus.authRequired;

  const statusMeta = (() => {
    if (!isCloudMode || syncStatus === 'local') {
      return {
        label: 'โหมดในเครื่อง (Offline)',
        color: 'var(--text-secondary)',
        bg: 'var(--bg-surface-2)',
        icon: <HardDrive size={15} aria-hidden="true" />,
      };
    }
    if (syncStatus === 'syncing') {
      return {
        label: 'กำลังซิงก์ข้อมูล...',
        color: 'var(--color-primary)',
        bg: 'var(--color-primary-bg)',
        icon: <RefreshCw size={15} className="animate-spin" aria-hidden="true" />,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'ซิงก์ผิดพลาด',
        color: 'var(--color-expense)',
        bg: 'var(--color-expense-bg)',
        icon: <CloudOff size={15} aria-hidden="true" />,
      };
    }
    return {
      label: 'ซิงก์กับ Cloud ล่าสุดแล้ว',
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
              การซิงก์ Cloud &amp; ความปลอดภัย
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              {isCloudMode
                ? 'เชื่อมต่อ Cloud Postgres (Neon/Supabase) เพื่อซิงก์ข้อมูลข้ามอุปกรณ์อัตโนมัติ'
                : 'จัดเก็บข้อมูลในเบราว์เซอร์เครื่องนี้แบบส่วนตัว 100%'}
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
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>โหมดจัดเก็บข้อมูล</span>
          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
            {isCloudMode ? 'Cloud Postgres (Neon/Supabase)' : 'โหมดในเครื่อง (Offline)'}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>ซิงก์ล่าสุดเมื่อ</span>
          <div className="stat-number" style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
            {isCloudMode ? formatThaiTimestamp(lastSyncedAt) : 'บันทึกทันทีในเครื่อง'}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>สถานะล็อกรหัสผ่าน</span>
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
            <span>{isPasscodeEnabled ? 'เปิดใช้งาน Passcode Lock' : 'ไม่ได้เปิดล็อกรหัสผ่าน'}</span>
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
            ซิงก์เดี๋ยวนี้
          </Button>

          <Button
            variant="secondary"
            size="sm"
            isLoading={isUploading}
            onClick={handleUploadLocal}
            icon={<CloudUpload size={15} aria-hidden="true" />}
          >
            อัปโหลดข้อมูลเครื่องขึ้น Cloud
          </Button>

          {isPasscodeEnabled && authStatus.authenticated && (
            <Button
              variant="outline"
              size="sm"
              isLoading={isLocking}
              onClick={handleLock}
              icon={<Lock size={15} aria-hidden="true" />}
            >
              ล็อกหน้าจอ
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
            <span>ต้องการเปิดใช้งานซิงก์ข้ามอุปกรณ์ + ล็อกรหัสผ่านฟรี?</span>
          </div>
          <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <li>สร้างฐานข้อมูล PostgreSQL ฟรีบน Neon หรือ Supabase แล้วคัดลอก <code>DATABASE_URL</code></li>
            <li>
              ตั้งค่าตัวแปรสภาพแวดล้อม <code>DATABASE_URL</code>, <code>APP_PASSCODE</code> และ{' '}
              <code>AUTH_SECRET</code> ในหน้าโปรเจกต์ Vercel
            </li>
            <li>
              Redeploy แอปตามขั้นตอนละเอียดในคู่มือ{' '}
              <strong style={{ color: 'var(--text-primary)' }}>DEPLOYMENT_GUIDE_BEGINNER.md</strong>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
};

export default CloudSyncCard;
