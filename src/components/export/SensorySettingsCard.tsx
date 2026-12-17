'use client';

import React, { useId } from 'react';
import { Sliders, Sun, Moon, Volume2, Smartphone, Sparkles } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

interface ToggleRowProps {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  id,
  icon,
  title,
  description,
  checked,
  onChange,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        padding: '0.85rem 1rem',
        borderRadius: '12px',
        backgroundColor: 'var(--bg-surface-2)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '9px',
            backgroundColor: checked ? 'var(--color-primary-bg)' : 'var(--bg-card)',
            color: checked ? 'var(--color-primary)' : 'var(--text-muted)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
        <div style={{ minWidth: 0 }}>
          <label
            htmlFor={id}
            style={{
              display: 'block',
              fontSize: '0.9rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            {title}
          </label>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            {description}
          </p>
        </div>
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        style={{
          width: '46px',
          height: '26px',
          borderRadius: 'var(--radius-pill)',
          backgroundColor: checked ? 'var(--color-primary)' : 'var(--border-hover)',
          padding: '3px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: checked ? 'flex-end' : 'flex-start',
          transition: 'background-color 0.16s ease',
          flexShrink: 0,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            boxShadow: 'var(--shadow-xs)',
          }}
        />
      </button>
    </div>
  );
};

export const SensorySettingsCard: React.FC = () => {
  const { theme, toggleTheme, sensorySettings, updateSensorySettings } = useFinance();

  const soundSwitchId = useId();
  const hapticSwitchId = useId();
  const tiltSwitchId = useId();
  const volumeSliderId = useId();

  const volumePercent = Math.round(Math.min(1, Math.max(0, sensorySettings.volume)) * 100);

  const handleSelectTheme = (targetTheme: 'light' | 'dark') => {
    if (theme !== targetTheme) {
      SoundSynthesizer.playClickSound();
      toggleTheme();
    }
  };

  return (
    <div className="fintech-card" data-testid="sensory-settings-card" style={{ padding: '1.35rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '1.15rem' }}>
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '11px',
            backgroundColor: 'var(--color-primary-bg)',
            color: 'var(--color-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Sliders size={19} aria-hidden="true" />
        </div>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>การแสดงผล เสียง และการตอบสนอง</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            ปรับแต่งธีมสี เสียงเอฟเฟกต์ แรงสั่น และเอฟเฟกต์ภาพให้เหมาะกับการใช้งานของคุณ
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Theme Selector */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            padding: '0.85rem 1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              ธีมการแสดงผล (Appearance)
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              เลือกโหมดสว่างหรือโหมดมืดถนอมสายตา
            </p>
          </div>

          <div className="sub-tabs" role="group" aria-label="เลือกธีมการแสดงผล">
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => handleSelectTheme('light')}
              className={`sub-tab-btn ${theme === 'light' ? 'active' : ''}`}
            >
              <Sun size={14} aria-hidden="true" />
              <span>สว่าง</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => handleSelectTheme('dark')}
              className={`sub-tab-btn ${theme === 'dark' ? 'active' : ''}`}
            >
              <Moon size={14} aria-hidden="true" />
              <span>มืด</span>
            </button>
          </div>
        </div>

        {/* Sound Toggle */}
        <ToggleRow
          id={soundSwitchId}
          icon={<Volume2 size={17} aria-hidden="true" />}
          title="เสียงเอฟเฟกต์ (Sound Effects)"
          description="เปิดเสียงนุ่มนวลเมื่อบันทึกรายการ ติ๊กแผนงาน หรือปิดยอดเป้าหมาย"
          checked={sensorySettings.soundEnabled}
          onChange={(next) => {
            updateSensorySettings({ soundEnabled: next });
            if (next) {
              SoundSynthesizer.playCoinSound();
            }
          }}
        />

        {/* Volume Slider */}
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            opacity: sensorySettings.soundEnabled ? 1 : 0.55,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <label
              htmlFor={volumeSliderId}
              style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              ระดับความดังเสียง: <span className="stat-number">{volumePercent}%</span>
            </label>
            <Button
              variant="secondary"
              size="sm"
              disabled={!sensorySettings.soundEnabled}
              onClick={() => SoundSynthesizer.playCoinSound()}
            >
              ทดสอบเสียง
            </Button>
          </div>
          <input
            id={volumeSliderId}
            type="range"
            min={0}
            max={100}
            step={5}
            value={volumePercent}
            disabled={!sensorySettings.soundEnabled}
            onChange={(e) => {
              const nextPct = Number.parseInt(e.target.value, 10);
              updateSensorySettings({ volume: Math.min(1, Math.max(0, nextPct / 100)) });
            }}
            style={{ width: '100%', accentColor: 'var(--color-primary)', cursor: 'pointer' }}
          />
        </div>

        {/* Haptic Feedback Toggle */}
        <ToggleRow
          id={hapticSwitchId}
          icon={<Smartphone size={17} aria-hidden="true" />}
          title="การสั่นตอบสนอง (Haptic Feedback)"
          description="สั่นเบาๆ เมื่อกดปุ่มหรือบันทึกรายการบนอุปกรณ์มือถือที่รองรับ"
          checked={sensorySettings.hapticEnabled}
          onChange={(next) => {
            updateSensorySettings({ hapticEnabled: next });
            if (next) {
              SoundSynthesizer.playClickSound();
            }
          }}
        />

        {/* Tilt Card Effect Toggle */}
        <ToggleRow
          id={tiltSwitchId}
          icon={<Sparkles size={17} aria-hidden="true" />}
          title="เอฟเฟกต์การ์ดแบบเคลื่อนไหว (Card Motion)"
          description="เปิดการขยับการ์ดอย่างนุ่มนวลเมื่อชี้เมาส์ (ปิดได้หากต้องการความนิ่งสูงสุด)"
          checked={sensorySettings.tiltEnabled}
          onChange={(next) => {
            SoundSynthesizer.playClickSound();
            updateSensorySettings({ tiltEnabled: next });
          }}
        />
      </div>
    </div>
  );
};

export default SensorySettingsCard;
