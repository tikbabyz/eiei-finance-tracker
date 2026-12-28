'use client';

import React, { useMemo, useRef } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck2,
  LayoutDashboard,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { TabType } from '../../types/storage';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { getTodayDateString } from '../../utils/dateUtils';

type PrimaryTabId = 'dashboard' | 'transactions' | 'planner' | 'advisor' | 'settings';

interface TabItem {
  id: PrimaryTabId;
  label: string;
  mobileLabel: string;
  icon: React.ReactNode;
  mobileIcon: React.ReactNode;
  badge?: number;
}

function normalizePrimaryTab(tab: TabType): PrimaryTabId {
  switch (tab) {
    case 'budget':
      return 'advisor';
    case 'categories':
    case 'export':
      return 'settings';
    case 'dashboard':
    case 'transactions':
    case 'planner':
    case 'advisor':
    case 'settings':
      return tab;
    default:
      return 'dashboard';
  }
}

export const TabNavigation: React.FC = () => {
  const { activeTab, setActiveTab, bookScopedTransactions, plannerTasks, debts } = useFinance();
  const { t, bi } = useTranslation();
  const desktopTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mobileTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const normalizedActiveTab = normalizePrimaryTab(activeTab);

  const pendingTodayTasksCount = useMemo(() => {
    const todayStr = getTodayDateString();
    return plannerTasks.filter((task) => task.date === todayStr && !task.isCompleted).length;
  }, [plannerTasks]);

  const activeDebtsCount = useMemo(
    () => debts.filter((debt) => debt.isActive && debt.remainingBalance > 0).length,
    [debts]
  );

  const tabs: TabItem[] = useMemo(
    () => [
      {
        id: 'dashboard',
        label: t('nav.dashboard'),
        mobileLabel: t('nav.dashboard'),
        icon: <LayoutDashboard size={17} strokeWidth={2.1} aria-hidden="true" />,
        mobileIcon: <LayoutDashboard size={19} strokeWidth={2.1} aria-hidden="true" />,
      },
      {
        id: 'transactions',
        label: bi('ธุรกรรม', 'Transactions'),
        mobileLabel: bi('ธุรกรรม', 'Activity'),
        icon: <ArrowLeftRight size={17} strokeWidth={2.1} aria-hidden="true" />,
        mobileIcon: <ArrowLeftRight size={19} strokeWidth={2.1} aria-hidden="true" />,
        badge: bookScopedTransactions.length > 0 ? bookScopedTransactions.length : undefined,
      },
      {
        id: 'planner',
        label: t('nav.planner'),
        mobileLabel: t('nav.planner'),
        icon: <CalendarCheck2 size={17} strokeWidth={2.1} aria-hidden="true" />,
        mobileIcon: <CalendarCheck2 size={19} strokeWidth={2.1} aria-hidden="true" />,
        badge: pendingTodayTasksCount > 0 ? pendingTodayTasksCount : undefined,
      },
      {
        id: 'advisor',
        label: bi('หนี้ & ที่ปรึกษา', 'Debts & Plan'),
        mobileLabel: bi('หนี้&แผน', 'Debts'),
        icon: <Sparkles size={17} strokeWidth={2.1} aria-hidden="true" />,
        mobileIcon: <Sparkles size={19} strokeWidth={2.1} aria-hidden="true" />,
        badge: activeDebtsCount > 0 ? activeDebtsCount : undefined,
      },
      {
        id: 'settings',
        label: t('nav.settings'),
        mobileLabel: t('nav.settings'),
        icon: <Settings size={17} strokeWidth={2.1} aria-hidden="true" />,
        mobileIcon: <Settings size={19} strokeWidth={2.1} aria-hidden="true" />,
      },
    ],
    [t, bi, bookScopedTransactions.length, pendingTodayTasksCount, activeDebtsCount]
  );

  const handleSelectTab = (tabId: PrimaryTabId) => {
    if (normalizedActiveTab !== tabId) {
      SoundSynthesizer.playClickSound();
      setActiveTab(tabId);
    }
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    refs: React.MutableRefObject<Array<HTMLButtonElement | null>>
  ) => {
    let nextIndex: number | null = null;

    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIndex];
      handleSelectTab(targetTab.id);
      refs.current[nextIndex]?.focus();
    }
  };

  return (
    <>
      {/* Desktop Top Segmented Pill Navigation (>= 768px) */}
      <nav className="desktop-nav-tabs" aria-label={bi('เมนูหลัก', 'Main navigation')}>
        <div className="desktop-nav-tablist no-scrollbar" role="tablist">
          {tabs.map((tab, index) => {
            const isActive = normalizedActiveTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  desktopTabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`desktop-tab-${tab.id}`}
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => handleSelectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index, desktopTabRefs)}
                data-testid={`tab-${tab.id}`}
                className={`desktop-nav-tab ${isActive ? 'active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center' }}>{tab.icon}</span>
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span className="desktop-nav-badge stat-number">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Fixed Bottom Tab Bar (< 768px) */}
      <nav
        className="mobile-bottom-nav"
        aria-label={bi('เมนูหลักบนมือถือ', 'Mobile navigation')}
        role="tablist"
      >
        {tabs.map((tab, index) => {
          const isActive = normalizedActiveTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                mobileTabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`mobile-tab-${tab.id}`}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => handleSelectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index, mobileTabRefs)}
              data-testid={`mobile-tab-${tab.id}`}
              className={`mobile-bottom-tab ${isActive ? 'active' : ''}`}
            >
              <span className="mobile-bottom-tab-icon">
                {tab.mobileIcon}
                {typeof tab.badge === 'number' && (
                  <span className="mobile-bottom-badge stat-number">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span>{tab.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export default TabNavigation;
