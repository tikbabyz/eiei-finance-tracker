'use client';

import React from 'react';
import { Sun, Moon, Wallet, HardDrive, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { PwaInstallButton } from '../pwa/PwaInstaller';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const AppHeader: React.FC = () => {
  const { theme, toggleTheme, transactions, sensorySettings, updateSensorySettings } = useFinance();

  return (
    <header
      className="glass-surface"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        borderBottom: '1px solid var(--border-subtle)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      }}
    >
      <div
        className="app-header-container"
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Brand / Logo with Specular Aura */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              minWidth: '42px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-primary-gradient)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 4px 16px rgba(99, 102, 241, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.4)',
              flexShrink: 0,
              position: 'relative',
            }}
          >
            <Wallet size={22} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h1
                className="app-title"
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.025em',
                }}
              >
                EIEI รายรับ-รายจ่าย
              </h1>
              <span
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  background: 'var(--color-primary-gradient)',
                  color: '#ffffff',
                  padding: '0.15rem 0.55rem',
                  borderRadius: 'var(--radius-pill)',
                  boxShadow: '0 2px 8px rgba(99, 102, 241, 0.35)',
                  letterSpacing: '0.02em',
                }}
              >
                SPATIAL PRO
              </span>
            </div>
            <p className="hide-mobile" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              ระบบบันทึกการเงินความสมจริงสูง &bull; สรุปผลวิเคราะห์ และส่งออก Excel 2 ชีท
            </p>
          </div>
        </div>

        {/* Right Actions: Storage indicator & Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {/* Storage Status Badge */}
          <div
            className="hide-mobile"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.35rem 0.85rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-card)',
              fontSize: '0.75rem',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              boxShadow: 'var(--shadow-sm)',
            }}
            title="ข้อมูลถูกบันทึกใน LocalStorage ของเบราว์เซอร์อย่างปลอดภัยและเป็นส่วนตัว 100%"
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-income)',
                boxShadow: '0 0 8px var(--color-income)',
                animation: 'pulseGlow 2s infinite ease-in-out',
              }}
            />
            <HardDrive size={13} color="var(--text-muted)" />
            <span>จัดเก็บในเครื่อง ({transactions.length} รายการ)</span>
          </div>

          {/* PWA Install Button */}
          <PwaInstallButton />

          {/* Sound Effect Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextVal = !sensorySettings.soundEnabled;
              updateSensorySettings({ soundEnabled: nextVal });
              if (nextVal) SoundSynthesizer.playCoinSound();
            }}
            aria-label="Toggle sound effects"
            title={sensorySettings.soundEnabled ? 'เปิดระบบเสียงสังเคราะห์ (คลิกเพื่อปิด)' : 'ปิดระบบเสียงสังเคราะห์ (คลิกเพื่อเปิด)'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-card)',
              color: sensorySettings.soundEnabled ? 'var(--color-primary)' : 'var(--text-muted)',
              transition: 'all 0.2s ease',
              boxShadow: 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-focus)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-card)';
              e.currentTarget.style.transform = 'none';
            }}
          >
            {sensorySettings.soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              toggleTheme();
            }}
            aria-label="Toggle dark/light mode"
            title={theme === 'dark' ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด (Cyber-Spatial)'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-card)',
              color: 'var(--text-primary)',
              transition: 'all 0.2s ease',
              boxShadow: 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-focus)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-card)';
              e.currentTarget.style.transform = 'none';
            }}
          >
            {theme === 'dark' ? <Sun size={19} color="#f59e0b" /> : <Moon size={19} />}
          </button>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
