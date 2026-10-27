'use client';

import React from 'react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { Download, Smartphone } from 'lucide-react';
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
      variant="secondary"
      size="sm"
      icon={<Smartphone size={15} color="var(--color-primary)" />}
      onClick={handleInstall}
      title="ติดตั้งแอปพลิเคชันลงบนหน้าจอโฮม (PWA)"
      style={{
        borderColor: 'var(--color-primary)',
        backgroundColor: 'rgba(99, 102, 241, 0.08)',
        color: 'var(--color-primary)',
        fontWeight: 600,
        fontSize: '0.8125rem',
      }}
    >
      ติดตั้งแอปลงเครื่อง
    </Button>
  );
};
