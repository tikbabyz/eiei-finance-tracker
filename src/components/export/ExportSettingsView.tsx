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
    { id: 'data', label: bi('ข้อมูล & ส่งออก', 'Data & Export'), icon: <Database size={15} aria-hidden="true" /> },
    { id: 'notifications', label: bi('การแจ้งเตือน', 'Notifications'), icon: <Bell size={15} aria-hidden="true" /> },
    { id: 'categories', label: bi('หมวดหมู่', 'Categories'), icon: <Tag size={15} aria-hidden="true" /> },
    { id: 'system', label: bi('การแสดงผล & ระบบ', 'Appearance & System'), icon: <Sliders size={15} aria-hidden="true" /> },
  ];

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Unified Settings Hub Header + Sub-Tabs */}
      <div
        className="fintech-card"
        style={{
          padding: '1.1rem 1.4rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.9rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '14px',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1.5px solid var(--accent-primary-border)',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Settings size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.08rem', fontWeight: 700, margin: 0 }}>
              {bi('ตั้งค่า & จัดการข้อมูล', 'Settings & Data Management')}
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
              {bi(
                'ซิงก์ Cloud ส่งออก Excel สำรองข้อมูล จัดการหมวดหมู่ และปรับแต่งแอป TT Finance',
                'Cloud sync, Excel reports, backups, categories, and TT Finance preferences'
              )}
            </p>
          </div>
        </div>

        <div className="sub-tabs" role="tablist" aria-label={bi('หมวดการตั้งค่า', 'Settings sections')}>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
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
