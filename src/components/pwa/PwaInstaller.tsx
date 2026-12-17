'use client';

import React, { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const PwaInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();

  if (isInstalled || !isInstallable) return null;

  const handleInstall = async () => {
    SoundSynthesizer.playClickSound();
    await promptInstall();
  };

  return (
    <Button
      variant="outline"
      size="sm"
      icon={<Smartphone size={15} aria-hidden="true" />}
      onClick={handleInstall}
      title="ติดตั้ง CPK Finance เป็นแอปบนอุปกรณ์ (PWA)"
      aria-label="ติดตั้งแอป CPK Finance ลงเครื่อง"
      data-testid="pwa-install-btn"
    >
      <span className="hide-mobile">ติดตั้งแอป</span>
    </Button>
  );
};

export const PwaInstaller: React.FC = () => {
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || !isInstallable || dismissed) return null;

  const handleInstall = async () => {
    SoundSynthesizer.playClickSound();
    const accepted = await promptInstall();
    if (accepted) {
      setDismissed(true);
    }
  };

  const handleDismiss = () => {
    SoundSynthesizer.playClickSound();
    setDismissed(true);
  };

  return (
    <aside
      role="region"
      aria-label="แนะนำการติดตั้ง CPK Finance"
      data-testid="pwa-install-banner"
      className="fintech-card animate-slide-in"
      style={{
        position: 'fixed',
        left: '1rem',
        bottom: 'calc(5rem + env(safe-area-inset-bottom))',
        zIndex: 44,
        maxWidth: '340px',
        padding: '0.85rem 1rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        boxShadow: 'var(--shadow-lg)',
        borderColor: 'var(--color-primary-border)',
      }}
    >
      <div
        style={{
          width: '36px',
          height: '36px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--color-primary-bg)',
          color: 'var(--color-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Smartphone size={18} aria-hidden="true" />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
          ติดตั้ง CPK Finance
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
          เปิดใช้งานจากหน้าจอหลักได้ทันทีและรองรับการใช้งานแบบออฟไลน์
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
        <Button variant="primary" size="sm" onClick={handleInstall}>
          ติดตั้ง
        </Button>
        <button
          type="button"
          onClick={handleDismiss}
          className="icon-btn-ghost"
          aria-label="ปิดแถบแนะนำการติดตั้ง"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};

export default PwaInstaller;
