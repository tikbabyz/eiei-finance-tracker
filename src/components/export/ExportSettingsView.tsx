'use client';

import React, { useEffect, useState } from 'react';
import { Bell, Database, Tag, Sliders, Settings } from 'lucide-react';
import { CloudSyncCard } from './CloudSyncCard';
import { ExcelExportCard } from './ExcelExportCard';
import { BackupRestoreCard } from './BackupRestoreCard';
import { SensorySettingsCard } from './SensorySettingsCard';
import { StorageStatusCard } from './StorageStatusCard';
import { NotificationSettingsCard } from './NotificationSettingsCard';
import { CategoriesView } from '../categories/CategoriesView';
import { InfoTip } from '../ui/InfoTip';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

type SettingsSubTab = 'data' | 'notifications' | 'categories' | 'system';

export const ExportSettingsView: React.FC = () => {
  const { bi } = useTranslation();
  const [subTab, setSubTab] = useState<SettingsSubTab>('data');

  useEffect(() => {
    const handleOpenSubTab = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      const target = customEvent.detail;
      if (
        target === 'data' ||
        target === 'notifications' ||
        target === 'categories' ||
        target === 'system'
      ) {
        setSubTab(target);
      }
    };
    window.addEventListener('tt:open-settings-subtab', handleOpenSubTab);
    return () => {
      window.removeEventListener('tt:open-settings-subtab', handleOpenSubTab);
    };
  }, []);

  const subTabs: Array<{ id: SettingsSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'data', label: bi('ข้อมูล & ส่งออก', 'Data & Export'), icon: <Database size={14} aria-hidden="true" /> },
    { id: 'notifications', label: bi('แจ้งเตือน', 'Alerts'), icon: <Bell size={14} aria-hidden="true" /> },
    { id: 'categories', label: bi('หมวดหมู่', 'Categories'), icon: <Tag size={14} aria-hidden="true" /> },
    { id: 'system', label: bi('หน้าตา & ระบบ', 'Display & System'), icon: <Sliders size={14} aria-hidden="true" /> },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      {/* Compact Unified Settings Hub Header + 2x2 Mobile Sub-Tabs */}
      <div
        className="fintech-card"
        style={{
          padding: '0.85rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.7rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '11px',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1.5px solid var(--accent-primary-border)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Settings size={18} aria-hidden="true" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <h2 style={{ fontSize: '1.02rem', fontWeight: 700, margin: 0 }}>
              {bi('ตั้งค่า & ข้อมูล', 'Settings & Data')}
            </h2>
            <InfoTip
              text={bi(
                'ซิงก์ Cloud ส่งออก Excel สำรองข้อมูล จัดการหมวดหมู่ แจ้งเตือน และปรับแต่งแอป TT Finance',
                'Cloud sync, Excel reports, backups, categories, alerts, and TT Finance preferences'
              )}
            />
          </div>
        </div>

        <div
          className="sub-tabs tt-settings-subtabs"
          role="tablist"
          aria-label={bi('หมวดการตั้งค่า', 'Settings sections')}
        >
          {subTabs.map((tab) => {
            const isActive = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (!isActive) {
                    SoundSynthesizer.playClickSound();
                    setSubTab(tab.id);
                  }
                }}
                data-testid={`settings-subtab-${tab.id}`}
                className={`sub-tab-btn ${isActive ? 'active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: Data, Cloud Sync, Excel & Backup */}
      {subTab === 'data' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="settings-grid-2col">
            <CloudSyncCard />
            <BackupRestoreCard />
          </div>
          <ExcelExportCard />
        </div>
      )}

      {/* Sub-Tab 2: Notifications & Push Settings */}
      {subTab === 'notifications' && <NotificationSettingsCard />}

      {/* Sub-Tab 3: Categories Management */}
      {subTab === 'categories' && <CategoriesView />}

      {/* Sub-Tab 3: Sensory, Theme & Storage Health */}
      {subTab === 'system' && (
        <div className="settings-grid-2col">
          <SensorySettingsCard />
          <StorageStatusCard />
        </div>
      )}
    </div>
  );
};

export default ExportSettingsView;
