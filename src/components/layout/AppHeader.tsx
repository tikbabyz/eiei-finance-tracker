'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  HardDrive,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { COLOR_THEME_META } from '../../i18n/translations';
import { PwaInstallButton } from '../pwa/PwaInstaller';
import { NotificationBell } from '../notifications/NotificationBell';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MochiSticker } from '../planner/MochiStickers';

function formatSyncTime(isoString: string | null, isEn: boolean): string {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString(isEn ? 'en-US' : 'th-TH', {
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
    colorTheme,
    setColorTheme,
    sensorySettings,
    updateSensorySettings,
    authStatus,
    syncStatus,
    lastSyncedAt,
    syncNow,
    lockApp,
    setActiveTab,
  } = useFinance();

  const { isEn, t, bi, toggleLocale } = useTranslation();

  const [isThemePopoverOpen, setIsThemePopoverOpen] = useState(false);
  const themePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isThemePopoverOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        themePopoverRef.current &&
        !themePopoverRef.current.contains(e.target as Node)
      ) {
        setIsThemePopoverOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsThemePopoverOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemePopoverOpen]);

  const effectiveTheme = isMounted ? theme : 'light';
  const effectiveColorTheme = isMounted ? colorTheme : 'rose';
  const effectiveSound = isMounted ? sensorySettings.soundEnabled : true;
  const canSyncCloud =
    isMounted && authStatus.cloudEnabled && (!authStatus.authRequired || authStatus.authenticated);
  const showLockButton = isMounted && authStatus.authRequired && authStatus.authenticated;

  const activeColorMeta =
    COLOR_THEME_META.find((item) => item.id === effectiveColorTheme) ?? COLOR_THEME_META[0];
  const activeSwatchColor =
    effectiveTheme === 'dark' ? activeColorMeta.swatchDark : activeColorMeta.swatchLight;

  const getSyncPresentation = () => {
    if (!isMounted || !authStatus.cloudEnabled || syncStatus === 'local') {
      return {
        label: bi('โหมดในเครื่อง', 'Local Only'),
        icon: <HardDrive size={14} color="var(--text-muted)" aria-hidden="true" />,
        dotColor: 'var(--color-income)',
        title: bi(
          'จัดเก็บข้อมูลในเบราว์เซอร์เครื่องนี้แบบส่วนตัว',
          'Data is stored privately in this browser'
        ),
        clickable: false,
      };
    }

    if (syncStatus === 'syncing') {
      return {
        label: t('header.syncSyncing'),
        icon: <RefreshCw size={14} className="animate-spin" color="var(--color-primary)" aria-hidden="true" />,
        dotColor: 'var(--color-primary)',
        title: bi('กำลังซิงก์ข้อมูลกับ Cloud Postgres', 'Syncing workspace with Cloud Postgres'),
        clickable: false,
      };
    }

    if (syncStatus === 'error') {
      return {
        label: t('header.syncError'),
        icon: <CloudOff size={14} color="var(--color-expense)" aria-hidden="true" />,
        dotColor: 'var(--color-expense)',
        title: bi(
          'ไม่สามารถซิงก์กับ Cloud ได้ คลิกเพื่อลองซิงก์ใหม่',
          'Unable to sync with Cloud. Click to retry'
        ),
        clickable: true,
      };
    }

    const syncedTime = formatSyncTime(lastSyncedAt, isEn);
    return {
      label: t('header.syncSynced'),
      icon: <Cloud size={14} color="var(--color-income)" aria-hidden="true" />,
      dotColor: 'var(--color-income)',
      title: syncedTime
        ? bi(
            `ซิงก์ข้อมูลล่าสุดเวลา ${syncedTime} น. (คลิกเพื่อซิงก์ทันที)`,
            `Last synced at ${syncedTime} (click to sync now)`
          )
        : bi(
            'เชื่อมต่อ Cloud Postgres แล้ว (คลิกเพื่อซิงก์ทันที)',
            'Connected to Cloud Postgres (click to sync now)'
          ),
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

  const handleLocaleToggle = () => {
    SoundSynthesizer.playClickSound();
    toggleLocale();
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
      <div className="app-header-container">
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => {
            SoundSynthesizer.playClickSound();
            setActiveTab('dashboard');
          }}
          aria-label={bi('กลับหน้าหลัก TT Finance', 'Return to TT Finance overview')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            textAlign: 'left',
            borderRadius: 'var(--radius-md)',
            padding: '0.15rem 0.35rem 0.15rem 0',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              minWidth: '42px',
              borderRadius: '15px',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1.5px solid var(--accent-primary-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--accent-shadow)',
              flexShrink: 0,
            }}
          >
            <MochiSticker id="mochi_bear" size={30} decorative />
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
              TT Finance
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
              {bi('รายรับ-รายจ่าย & วางแผนชีวิต', 'Personal Finance & Life Planner')}
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          {/* Cloud / Local Sync Status Chip */}
          <button
            type="button"
            className="sync-status-chip"
            onClick={handleSyncClick}
            disabled={!syncUi.clickable}
            title={syncUi.title}
            aria-label={bi(`สถานะการซิงก์: ${syncUi.label}`, `Sync status: ${syncUi.label}`)}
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

          {/* Language Toggle Pill (TH / EN) */}
          <button
            type="button"
            className="tt-lang-pill"
            onClick={handleLocaleToggle}
            aria-label={bi('สลับภาษาเป็นภาษาอังกฤษ', 'Switch language to Thai')}
            title={bi('สลับภาษา (ไทย / อังกฤษ)', 'Switch language (TH / EN)')}
            data-testid="locale-toggle-btn"
          >
            <span
              style={{
                color: !isEn ? 'var(--accent-primary)' : 'var(--text-muted)',
                fontWeight: !isEn ? 700 : 500,
              }}
            >
              TH
            </span>
            <span aria-hidden="true" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>
              /
            </span>
            <span
              style={{
                color: isEn ? 'var(--accent-primary)' : 'var(--text-muted)',
                fontWeight: isEn ? 700 : 500,
              }}
            >
              EN
            </span>
          </button>

          {/* 5-Color Pastel Theme Palette Picker */}
          <div ref={themePopoverRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setIsThemePopoverOpen((prev) => !prev);
              }}
              className="icon-btn"
              aria-label={t('header.themeSettings')}
              aria-expanded={isThemePopoverOpen}
              aria-haspopup="dialog"
              title={t('header.themeSettings')}
              data-testid="color-theme-btn"
              style={{
                position: 'relative',
                borderColor: isThemePopoverOpen ? 'var(--accent-primary)' : undefined,
                color: isThemePopoverOpen ? 'var(--accent-primary)' : undefined,
              }}
            >
              <Palette size={17} aria-hidden="true" />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: '5px',
                  bottom: '5px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: activeSwatchColor,
                  border: '1.5px solid var(--bg-card)',
                }}
              />
            </button>

            {isThemePopoverOpen && (
              <div
                role="dialog"
                aria-label={t('theme.palette')}
                className="tt-theme-popover animate-scale-in"
                data-testid="color-theme-popover"
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {t('theme.palette')}
                  </span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {isEn ? activeColorMeta.labelEn : activeColorMeta.labelTh}
                  </span>
                </div>

                <div
                  className="tt-swatch-grid"
                  role="group"
                  aria-label={t('theme.palette')}
                >
                  {COLOR_THEME_META.map((item) => {
                    const isActive = effectiveColorTheme === item.id;
                    const dotColor =
                      effectiveTheme === 'dark' ? item.swatchDark : item.swatchLight;
                    const label = isEn ? item.labelEn : item.labelTh;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`tt-swatch-btn ${isActive ? 'is-active' : ''}`.trim()}
                        aria-pressed={isActive}
                        aria-label={label}
                        title={label}
                        data-testid={`color-theme-swatch-${item.id}`}
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          setColorTheme(item.id);
                          setIsThemePopoverOpen(false);
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: dotColor,
                            border: '2px solid var(--bg-card)',
                            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.14)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#ffffff',
                          }}
                        >
                          {isActive && <Check size={12} strokeWidth={3} />}
                        </span>
                        <span
                          style={{
                            fontSize: '0.64rem',
                            lineHeight: 1.15,
                            textAlign: 'center',
                            maxWidth: '100%',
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
            )}
          </div>

          {/* Notification Center Bell */}
          <NotificationBell />

          {/* Passcode Lock Button (only when passcode auth is active & unlocked) */}
          {showLockButton && (
            <button
              type="button"
              onClick={handleLockClick}
              className="icon-btn"
              aria-label={t('header.lockApp')}
              title={bi('ล็อกหน้าจอด้วยรหัสผ่าน', 'Lock screen with passcode')}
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
            aria-label={
              effectiveSound
                ? bi('ปิดเสียงเอฟเฟกต์', 'Mute sound effects')
                : bi('เปิดเสียงเอฟเฟกต์', 'Enable sound effects')
            }
            title={
              effectiveSound
                ? bi('ปิดเสียงเอฟเฟกต์', 'Mute sound effects')
                : bi('เปิดเสียงเอฟเฟกต์', 'Enable sound effects')
            }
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
            aria-label={
              effectiveTheme === 'dark' ? t('header.switchToLight') : t('header.switchToDark')
            }
            title={
              effectiveTheme === 'dark' ? t('header.switchToLight') : t('header.switchToDark')
            }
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
