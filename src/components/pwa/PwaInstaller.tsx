'use client';

import React, { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const PwaInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();
  const { t, bi } = useTranslation();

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
      title={bi('ติดตั้ง TT Finance เป็นแอปบนอุปกรณ์ (PWA)', 'Install TT Finance as an app (PWA)')}
      aria-label={bi('ติดตั้งแอป TT Finance ลงเครื่อง', 'Install TT Finance app')}
      data-testid="pwa-install-btn"
    >
      <span className="hide-mobile">{t('pwa.installAction')}</span>
    </Button>
  );
};

export const PwaInstaller: React.FC = () => {
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();
  const { t, bi } = useTranslation();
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
      aria-label={bi('แนะนำการติดตั้ง TT Finance', 'TT Finance install prompt')}
      data-testid="pwa-install-banner"
      className="fintech-card animate-slide-in"
      style={{
        position: 'fixed',
        left: '1rem',
        right: '1rem',
        bottom: 'calc(9rem + env(safe-area-inset-bottom))',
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
          {t('pwa.installTitle')}
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
          {bi(
            'เปิดใช้งานจากหน้าจอหลักได้ทันทีและรองรับการใช้งานแบบออฟไลน์',
            'Launch right from your home screen with offline support'
          )}
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
        <Button variant="primary" size="sm" onClick={handleInstall}>
          {bi('ติดตั้ง', 'Install')}
        </Button>
        <button
          type="button"
          onClick={handleDismiss}
          className="icon-btn-ghost"
          aria-label={bi('ปิดแถบแนะนำการติดตั้ง', 'Dismiss install prompt')}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};

export default PwaInstaller;
