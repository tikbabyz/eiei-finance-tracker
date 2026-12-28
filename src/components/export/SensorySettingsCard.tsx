'use client';

import React, { useId } from 'react';
import {
  Sliders,
  Sun,
  Moon,
  Volume2,
  Smartphone,
  Sparkles,
  Languages,
  Palette,
  Check,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { COLOR_THEME_META } from '../../i18n/translations';
import { useTranslation } from '../../i18n/useTranslation';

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
  const {
    theme,
    toggleTheme,
    colorTheme,
    setColorTheme,
    sensorySettings,
    updateSensorySettings,
  } = useFinance();
  const { locale, setLocale, bi, isEn } = useTranslation();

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
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            {bi('ภาษา ธีมสี เสียง และการตอบสนอง', 'Language, Theme, Sound & Motion')}
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            {bi(
              'ปรับแต่งภาษา โทนสีพาสเทล โหมดสว่าง/มืด เสียงเอฟเฟกต์ และแรงสั่นให้เหมาะกับคุณ',
              'Customize display language, pastel palette, light/dark mode, sound effects, and haptics'
            )}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Language Selector (TH / EN) */}
        <div
          data-testid="language-selector-row"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '9px',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Languages size={17} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {bi('ภาษา (Language)', 'Language (ภาษา)')}
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                {bi('สลับภาษาไทยหรืออังกฤษได้ทันทีทั้งแอป', 'Switch between Thai and English across the app')}
              </p>
            </div>
          </div>

          <div className="sub-tabs" role="group" aria-label={bi('เลือกภาษา', 'Select language')}>
            <button
              type="button"
              aria-pressed={locale === 'th'}
              data-testid="settings-lang-th"
              onClick={() => {
                if (locale !== 'th') {
                  SoundSynthesizer.playClickSound();
                  setLocale('th');
                }
              }}
              className={`sub-tab-btn ${locale === 'th' ? 'active' : ''}`}
            >
              <span>ไทย (TH)</span>
            </button>
            <button
              type="button"
              aria-pressed={locale === 'en'}
              data-testid="settings-lang-en"
              onClick={() => {
                if (locale !== 'en') {
                  SoundSynthesizer.playClickSound();
                  setLocale('en');
                }
              }}
              className={`sub-tab-btn ${locale === 'en' ? 'active' : ''}`}
            >
              <span>English (EN)</span>
            </button>
          </div>
        </div>

        {/* Light / Dark Mode Selector */}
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
              {bi('โหมดการแสดงผล (Appearance)', 'Appearance Mode')}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              {bi('เลือกโหมดสว่างหรือโหมดมืดถนอมสายตา', 'Choose between bright light mode or eye-friendly dark mode')}
            </p>
          </div>

          <div className="sub-tabs" role="group" aria-label={bi('เลือกโหมดการแสดงผล', 'Select appearance mode')}>
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => handleSelectTheme('light')}
              className={`sub-tab-btn ${theme === 'light' ? 'active' : ''}`}
            >
              <Sun size={14} aria-hidden="true" />
              <span>{bi('สว่าง', 'Light')}</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => handleSelectTheme('dark')}
              className={`sub-tab-btn ${theme === 'dark' ? 'active' : ''}`}
            >
              <Moon size={14} aria-hidden="true" />
              <span>{bi('มืด', 'Dark')}</span>
            </button>
          </div>
        </div>

        {/* 5-Color Pastel Theme Picker */}
        <div
          data-testid="color-theme-picker"
          style={{
            padding: '0.95rem 1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '9px',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Palette size={17} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {bi('ธีมสีพาสเทล (Color Theme)', 'Pastel Color Theme')}
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                {bi(
                  'เลือกโทนสีหลักของแอปได้ 5 สไตล์ รองรับทั้งโหมดสว่างและโหมดมืด',
                  'Choose from 5 pastel accent palettes crafted for both Light & Dark modes'
                )}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label={bi('เลือกธีมสีพาสเทล', 'Select pastel color theme')}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
              gap: '0.55rem',
            }}
          >
            {COLOR_THEME_META.map((item) => {
              const isSelected = colorTheme === item.id;
              const swatchMain = theme === 'dark' ? item.swatchDark : item.swatchLight;
              const label = isEn ? item.labelEn : item.labelTh;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  data-testid={`settings-theme-${item.id}`}
                  onClick={() => {
                    if (colorTheme !== item.id) {
                      SoundSynthesizer.playClickSound();
                      setColorTheme(item.id);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    padding: '0.55rem 0.7rem',
                    borderRadius: '11px',
                    backgroundColor: isSelected
                      ? `color-mix(in srgb, ${swatchMain} 14%, var(--bg-card))`
                      : 'var(--bg-card)',
                    border: isSelected
                      ? `2px solid ${swatchMain}`
                      : '1px solid var(--border-subtle)',
                    boxShadow: isSelected
                      ? `0 0 0 2px color-mix(in srgb, ${swatchMain} 22%, transparent)`
                      : 'none',
                    color: 'var(--text-primary)',
                    textAlign: 'left',
                    transition: 'border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: `linear-gradient(135deg, ${swatchMain} 0%, ${item.swatchSoft} 100%)`,
                      border: `2px solid ${swatchMain}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: '#ffffff',
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: isSelected ? 700 : 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sound Toggle */}
        <ToggleRow
          id={soundSwitchId}
          icon={<Volume2 size={17} aria-hidden="true" />}
          title={bi('เสียงเอฟเฟกต์ (Sound Effects)', 'Sound Effects')}
          description={bi(
            'เปิดเสียงนุ่มนวลเมื่อบันทึกรายการ ติ๊กแผนงาน หรือปิดยอดเป้าหมาย',
            'Play gentle feedback tones when saving transactions, checking tasks, or reaching goals'
          )}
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
              {bi('ระดับความดังเสียง:', 'Volume:')} <span className="stat-number">{volumePercent}%</span>
            </label>
            <Button
              variant="secondary"
              size="sm"
              disabled={!sensorySettings.soundEnabled}
              onClick={() => SoundSynthesizer.playCoinSound()}
            >
              {bi('ทดสอบเสียง', 'Test Sound')}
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
          title={bi('การสั่นตอบสนอง (Haptic Feedback)', 'Haptic Feedback')}
          description={bi(
            'สั่นเบาๆ เมื่อกดปุ่มหรือบันทึกรายการบนอุปกรณ์มือถือที่รองรับ',
            'Subtle vibration on supported mobile devices when tapping actions'
          )}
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
          title={bi('เอฟเฟกต์การ์ดแบบเคลื่อนไหว (Card Motion)', 'Card Motion Effect')}
          description={bi(
            'เปิดการขยับการ์ดอย่างนุ่มนวลเมื่อชี้เมาส์ (ปิดได้หากต้องการความนิ่งสูงสุด)',
            'Enable gentle 3D tilt hover motion on cards (disable for reduced motion)'
          )}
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
