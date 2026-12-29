'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CalendarClock,
  CheckCheck,
  CreditCard,
  PenLine,
  Settings,
  Target,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { AppNotificationItem } from '../../types/notification';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

function getItemIcon(item: AppNotificationItem): React.ReactNode {
  switch (item.kind) {
    case 'bill_overdue':
    case 'bill_due':
      return <CreditCard size={15} aria-hidden="true" />;
    case 'budget_100':
    case 'budget_75':
      return <AlertTriangle size={15} aria-hidden="true" />;
    case 'planner_task':
      return <CalendarClock size={15} aria-hidden="true" />;
    case 'savings_goal':
      return <Target size={15} aria-hidden="true" />;
    case 'daily_log':
      return <PenLine size={15} aria-hidden="true" />;
  }
}

function getSeverityColors(severity: AppNotificationItem['severity']) {
  if (severity === 'danger') {
    return {
      fg: 'var(--color-expense)',
      bg: 'var(--color-expense-bg)',
      border: 'var(--color-expense-border)',
    };
  }
  if (severity === 'warning') {
    return {
      fg: 'var(--color-warning)',
      bg: 'rgba(212, 138, 40, 0.12)',
      border: 'rgba(212, 138, 40, 0.35)',
    };
  }
  return {
    fg: 'var(--accent-primary)',
    bg: 'var(--accent-primary-soft)',
    border: 'var(--accent-primary-border)',
  };
}

export const NotificationBell: React.FC = () => {
  const {
    isMounted,
    notifications,
    unreadNotificationCount,
    readNotificationIds,
    notificationSettings,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveTab,
    openQuickAdd,
  } = useFinance();
  const { bi } = useTranslation();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const readSet = new Set(readNotificationIds);
  const badgeCount = isMounted ? unreadNotificationCount : 0;

  const handleNotificationClick = (item: AppNotificationItem) => {
    SoundSynthesizer.playClickSound();
    markNotificationRead(item.id);
    setActiveTab(item.targetTab);
    if (item.quickAdd) {
      openQuickAdd();
    }
    setIsOpen(false);
  };

  const handleOpenSettings = () => {
    SoundSynthesizer.playClickSound();
    setActiveTab('settings');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tt:open-settings-subtab', { detail: 'notifications' }));
    }
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => {
          SoundSynthesizer.playClickSound();
          setIsOpen((prev) => !prev);
        }}
        className="icon-btn"
        aria-label={bi('ศูนย์การแจ้งเตือน', 'Notification Center')}
        aria-expanded={isOpen}
        title={bi('การแจ้งเตือน', 'Notifications')}
        data-testid="header-notification-bell"
        style={{ position: 'relative' }}
      >
        {notificationSettings.enabled ? (
          <Bell size={18} aria-hidden="true" />
        ) : (
          <BellOff size={18} color="var(--text-muted)" aria-hidden="true" />
        )}
        {badgeCount > 0 && (
          <span
            aria-label={bi(`ยังไม่อ่าน ${badgeCount} รายการ`, `${badgeCount} unread notifications`)}
            data-testid="notification-unread-badge"
            style={{
              position: 'absolute',
              top: '3px',
              right: '3px',
              minWidth: '17px',
              height: '17px',
              padding: '0 4px',
              borderRadius: '999px',
              backgroundColor: 'var(--color-expense)',
              color: '#ffffff',
              fontSize: '0.66rem',
              fontWeight: 700,
              lineHeight: '17px',
              textAlign: 'center',
              boxShadow: '0 0 0 2px var(--bg-card)',
            }}
          >
            {badgeCount > 9 ? '9+' : badgeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={bi('รายการแจ้งเตือน', 'Notifications list')}
          data-testid="notification-popover"
          className="fintech-card animate-fade-in"
          style={{
            position: 'absolute',
            top: 'calc(100% + 0.55rem)',
            right: 0,
            width: 'min(360px, calc(100vw - 1.5rem))',
            maxHeight: '72vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 80,
            boxShadow: 'var(--shadow-lg)',
            padding: 0,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.85rem 1rem',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Bell size={16} color="var(--accent-primary)" aria-hidden="true" />
              <span style={{ fontSize: '0.92rem', fontWeight: 700 }}>
                {bi('การแจ้งเตือน', 'Notifications')}
              </span>
              {badgeCount > 0 && (
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.45rem',
                    borderRadius: '999px',
                    backgroundColor: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {badgeCount}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              {badgeCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    markAllNotificationsRead();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: 'var(--accent-primary)',
                    padding: '0.25rem 0.45rem',
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                  }}
                >
                  <CheckCheck size={14} aria-hidden="true" />
                  <span>{bi('อ่านทั้งหมด', 'Mark all read')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenSettings}
                className="icon-btn-ghost"
                aria-label={bi('ตั้งค่าการแจ้งเตือน', 'Notification settings')}
                title={bi('ตั้งค่าการแจ้งเตือน', 'Notification settings')}
              >
                <Settings size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div
            style={{
              overflowY: 'auto',
              padding: '0.55rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            {!notificationSettings.enabled ? (
              <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <BellOff size={26} style={{ margin: '0 auto 0.5rem', opacity: 0.6 }} aria-hidden="true" />
                <p style={{ fontSize: '0.84rem', margin: 0 }}>
                  {bi('คุณปิดการแจ้งเตือนไว้ชั่วคราว', 'Notifications are currently paused')}
                </p>
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: '1.6rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Bell size={26} style={{ margin: '0 auto 0.5rem', opacity: 0.45 }} aria-hidden="true" />
                <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 0.2rem' }}>
                  {bi('เรียบร้อยดี ไม่มีรายการแจ้งเตือนค้าง', 'All caught up!')}
                </p>
                <p style={{ fontSize: '0.76rem', margin: 0 }}>
                  {bi(
                    'บิล หนี้สิน แผนวันนี้ และเพดานงบของคุณอยู่ในเกณฑ์ปกติ',
                    'Your bills, plans, and budget ceilings are on track.'
                  )}
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = readSet.has(item.id);
                const colors = getSeverityColors(item.severity);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.65rem',
                      textAlign: 'left',
                      width: '100%',
                      padding: '0.68rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: `1px solid ${isRead ? 'var(--border-subtle)' : colors.border}`,
                      backgroundColor: isRead ? 'transparent' : colors.bg,
                      opacity: isRead ? 0.72 : 1,
                      cursor: 'pointer',
                      transition: 'transform 0.12s ease, background-color 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-card)',
                        color: colors.fg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '1px',
                        border: `1px solid ${colors.border}`,
                      }}
                    >
                      {getItemIcon(item)}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.4rem',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: isRead ? 600 : 700,
                            color: 'var(--text-primary)',
                            lineHeight: 1.3,
                          }}
                        >
                          {item.title}
                        </span>
                        {!isRead && (
                          <span
                            aria-hidden="true"
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              backgroundColor: colors.fg,
                              flexShrink: 0,
                            }}
                          />
                        )}
                      </div>
                      <p
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-muted)',
                          margin: '0.18rem 0 0',
                          lineHeight: 1.38,
                        }}
                      >
                        {item.body}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer link to Push Settings */}
          <div
            style={{
              padding: '0.65rem 1rem',
              borderTop: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface-2)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {bi('รอบเช้า 08:30 · รอบเย็น 20:30 น.', 'Daily 08:30 & 20:30 (GMT+7)')}
            </span>
            <button
              type="button"
              onClick={handleOpenSettings}
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--accent-primary)',
                cursor: 'pointer',
              }}
            >
              {bi('ตั้งค่าแจ้งเตือนมือถือ →', 'Push Settings →')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
