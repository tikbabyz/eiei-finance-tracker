'use client';

import React from 'react';
import { LayoutDashboard, ReceiptText, Tags, Target, FileSpreadsheet } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { TabType } from '../../types/storage';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

interface TabItem {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export const TabNavigation: React.FC = () => {
  const { activeTab, setActiveTab, transactions, categories, savingsGoals } = useFinance();

  const tabs: TabItem[] = [
    {
      id: 'dashboard',
      label: 'ภาพรวม & สรุป',
      icon: <LayoutDashboard size={17} />,
    },
    {
      id: 'transactions',
      label: 'บันทึกรายการ',
      icon: <ReceiptText size={17} />,
      badge: transactions.length,
    },
    {
      id: 'categories',
      label: 'หมวดหมู่',
      icon: <Tags size={17} />,
      badge: categories.length,
    },
    {
      id: 'budget',
      label: 'แผน & เป้าหมาย',
      icon: <Target size={17} />,
      badge: savingsGoals.length > 0 ? savingsGoals.length : undefined,
    },
    {
      id: 'export',
      label: 'ส่งออก & ตั้งค่า',
      icon: <FileSpreadsheet size={17} />,
    },
  ];

  const handleTabClick = (tabId: TabType) => {
    if (activeTab !== tabId) {
      SoundSynthesizer.playClickSound();
      setActiveTab(tabId);
    }
  };

  return (
    <nav className="spatial-dock-container" aria-label="Main Navigation">
      <div className="spatial-dock no-scrollbar" role="tablist">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabClick(tab.id)}
              data-testid={`tab-${tab.id}`}
              className={`spatial-dock-tab ${isActive ? 'active' : ''}`}
            >
              <span style={{ display: 'flex', alignItems: 'center' }}>{tab.icon}</span>
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 600,
                    padding: '0.1rem 0.45rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: isActive ? 'rgba(255, 255, 255, 0.28)' : 'rgba(148, 163, 184, 0.2)',
                    color: isActive ? '#ffffff' : 'var(--text-muted)',
                    marginLeft: '0.2rem',
                    lineHeight: 1.2,
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default TabNavigation;
