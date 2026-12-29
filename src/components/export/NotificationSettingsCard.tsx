'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  EyeOff,
  Send,
  Share,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ALLOWED_BILL_LEAD_DAYS, PushDeviceSummary } from '../../types/notification';
import {
  detectPushEnvironment,
  getCurrentBrowserSubscription,
  getVapidStatus,
  listConnectedPushDevices,
  PushClientEnvironment,
  removePushDeviceById,
  sendTestPushNotification,
  subscribeCurrentDevice,
  unsubscribeCurrentDevice,
} from '../../services/notifications/WebPushClient';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export const NotificationSettingsCard: React.FC = () => {
  const {
    notificationSettings,
    updateNotificationSettings,
    authStatus,
    locale,
    addToast,
  } = useFinance();
  const { bi } = useTranslation();

  const [env, setEnv] = useState<PushClientEnvironment>(() => detectPushEnvironment());
  const [vapidReady, setVapidReady] = useState<boolean>(false);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [devices, setDevices] = useState<PushDeviceSummary[]>([]);
  const [isLoadingPush, setIsLoadingPush] = useState<boolean>(true);
  const [isTogglingPush, setIsTogglingPush] = useState<boolean>(false);
  const [isTestingPush, setIsTestingPush] = useState<boolean>(false);

  const loadPushSnapshot = useCallback(async () => {
    const detectedEnv = detectPushEnvironment();
    const [vapid, sub] = await Promise.all([
      getVapidStatus(),
      getCurrentBrowserSubscription(),
    ]);
    const list =
      authStatus.cloudEnabled && (!authStatus.authRequired || authStatus.authenticated)
        ? await listConnectedPushDevices()
        : [];
    return {
      detectedEnv,
      vapidReady: vapid.configured,
      currentEndpoint: sub?.endpoint ?? null,
      devices: list,
    };
  }, [authStatus.authRequired, authStatus.authenticated, authStatus.cloudEnabled]);

  const refreshPushState = useCallback(async () => {
    setIsLoadingPush(true);
    try {
      const snap = await loadPushSnapshot();
      setEnv(snap.detectedEnv);
      setVapidReady(snap.vapidReady);
      setCurrentEndpoint(snap.currentEndpoint);
      setDevices(snap.devices);
    } finally {
      setIsLoadingPush(false);
    }
  }, [loadPushSnapshot]);

  useEffect(() => {
    let cancelled = false;
    void loadPushSnapshot().then((snap) => {
      if (cancelled) return;
      setEnv(snap.detectedEnv);
      setVapidReady(snap.vapidReady);
      setCurrentEndpoint(snap.currentEndpoint);
      setDevices(snap.devices);
      setIsLoadingPush(false);
    });
    return () => {
      cancelled = true;
    };
  }, [loadPushSnapshot]);

  const isCurrentDeviceSubscribed = Boolean(
    currentEndpoint && devices.some((d) => d.endpoint === currentEndpoint)
  );

  const handleToggleDevicePush = async () => {
    SoundSynthesizer.playClickSound();
    setIsTogglingPush(true);
    try {
      if (isCurrentDeviceSubscribed) {
        const res = await unsubscribeCurrentDevice();
        if (res.ok) {
          addToast(bi('ปิดแจ้งเตือนบนเครื่องนี้แล้ว', 'Disabled push notifications on this device'), 'info');
          await refreshPushState();
        } else {
          addToast(res.error || bi('ปิดแจ้งเตือนไม่สำเร็จ', 'Failed to disable push'), 'error');
        }
      } else {
        const res = await subscribeCurrentDevice();
        if (res.ok) {
          addToast(
            bi('เปิดรับการแจ้งเตือนบนเครื่องนี้เรียบร้อยแล้ว!', 'Push notifications enabled on this device!'),
            'success'
          );
          await refreshPushState();
        } else {
          addToast(res.error || bi('เปิดแจ้งเตือนไม่สำเร็จ', 'Failed to enable push'), 'error', 5500);
        }
      }
    } finally {
      setIsTogglingPush(false);
    }
  };

  const handleTestPush = async () => {
    SoundSynthesizer.playClickSound();
    setIsTestingPush(true);
    try {
      const res = await sendTestPushNotification({
        hideAmountsOnLockScreen: notificationSettings.hideAmountsOnLockScreen,
        locale,
      });
      if (res.ok && (res.sent ?? 0) > 0) {
        addToast(
          bi(
            `ส่งแจ้งเตือนทดสอบไปยัง ${res.sent} อุปกรณ์แล้ว ลองดูบนหน้าจอได้เลย!`,
            `Test notification sent to ${res.sent} device(s)!`
          ),
          'success'
        );
      } else if (res.ok && (res.totalDevices ?? 0) === 0) {
        addToast(
          bi('ยังไม่มีอุปกรณ์ที่เปิดรับแจ้งเตือน กรุณากดเปิดบนเครื่องนี้ก่อน', 'Enable push on this device first'),
          'warning'
        );
      } else {
        addToast(res.error || bi('ส่งแจ้งเตือนทดสอบไม่สำเร็จ', 'Failed to send test push'), 'error');
      }
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleRemoveDevice = async (device: PushDeviceSummary) => {
    SoundSynthesizer.playClickSound();
    const ok = await removePushDeviceById(device.id);
    if (ok) {
      if (device.endpoint === currentEndpoint) {
        await unsubscribeCurrentDevice();
      }
      addToast(bi(`ถอดอุปกรณ์ "${device.deviceName}" ออกแล้ว`, `Removed "${device.deviceName}"`), 'info');
      await refreshPushState();
    } else {
      addToast(bi('ไม่สามารถถอดอุปกรณ์ออกได้', 'Could not remove device'), 'error');
    }
  };

  const handleToggleLeadDay = (day: number) => {
    SoundSynthesizer.playClickSound();
    const current = new Set(notificationSettings.billLeadDays);
    if (current.has(day)) {
      if (current.size <= 1) return; // keep at least 1 selected
      current.delete(day);
    } else {
      current.add(day);
    }
    updateNotificationSettings({ billLeadDays: Array.from(current) });
  };

  const triggerRows: Array<{
    key: 'billsDue' | 'plannerTasks' | 'budgetAlerts' | 'dailyLogReminder' | 'savingsGoals';
    title: string;
    desc: string;
  }> = [
    {
      key: 'billsDue',
      title: bi('บิล & ค่างวดหนี้สิน (Shopee, TikTok, บัตร ฯลฯ)', 'Bills & Debt Installments'),
      desc: bi('เตือนล่วงหน้าตามวันที่เลือก วันครบกำหนด และบิลเลยกำหนด', 'Upcoming due dates, due today, and overdue alerts'),
    },
    {
      key: 'plannerTasks',
      title: bi('แผนงาน & กิจกรรมใน TT Planner', 'TT Planner Tasks & Events'),
      desc: bi('สรุปกิจกรรมและแผนการเงินของวันนี้ในรอบเช้า 08:30 น.', 'Morning summary of your scheduled tasks today at 08:30'),
    },
    {
      key: 'budgetAlerts',
      title: bi('เพดานงบประมาณรายหมวด (75% และ 100%)', 'Category Budget Ceilings (75% & 100%)'),
      desc: bi('แจ้งเตือนทันทีเมื่อบันทึกรายจ่ายแล้วแตะ 75% หรือเกิน 100% ของงบ', 'Instant alert when a category crosses 75% or 100%'),
    },
    {
      key: 'dailyLogReminder',
      title: bi('เตือนจดรายรับ-รายจ่ายประจำวัน (20:30 น.)', 'Evening Daily Log Reminder (20:30)'),
      desc: bi('เตือนเบาๆ ช่วงเย็นเฉพาะวันที่ยังไม่ได้บันทึกรายการเลย', 'Gentle evening reminder only on days with no entries yet'),
    },
    {
      key: 'savingsGoals',
      title: bi('เป้าหมายการออม (Saving Goals)', 'Saving Goals Deadlines'),
      desc: bi('แจ้งเตือนเมื่อเป้าหมายใกล้ถึงวันครบกำหนดภายใน 7 วัน', 'Reminds you within 7 days of a goal target date'),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Card 1: Mobile / iPad Web Push Setup */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                backgroundColor: isCurrentDeviceSubscribed
                  ? 'var(--color-income-bg)'
                  : 'var(--accent-primary-soft)',
                color: isCurrentDeviceSubscribed
                  ? 'var(--color-income)'
                  : 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BellRing size={20} aria-hidden="true" />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                {bi('แจ้งเตือนบนมือถือ / iPad / คอม (Web Push)', 'Phone / iPad / Desktop Push Notifications')}
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.15rem 0 0' }}>
                {bi(
                  'เด้งขึ้นหน้าจอล็อกพร้อมเสียงเหมือนแอปทั่วไป ฟรี 100% — รอบเช้า 08:30 น. และรอบเย็น 20:30 น.',
                  'Native Lock Screen alerts with sound, 100% free — Morning 08:30 & Evening 20:30 (GMT+7)'
                )}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {!env.needsHomeScreenInstall && authStatus.cloudEnabled && vapidReady && (
              <>
                <Button
                  variant={isCurrentDeviceSubscribed ? 'secondary' : 'primary'}
                  size="sm"
                  icon={<Bell size={15} aria-hidden="true" />}
                  isLoading={isTogglingPush || isLoadingPush}
                  onClick={handleToggleDevicePush}
                  data-testid="toggle-device-push-btn"
                >
                  {isCurrentDeviceSubscribed
                    ? bi('ปิดแจ้งเตือนเครื่องนี้', 'Disable on this device')
                    : bi('เปิดรับแจ้งเตือนบนเครื่องนี้', 'Enable on this device')}
                </Button>

                {devices.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Send size={14} aria-hidden="true" />}
                    isLoading={isTestingPush}
                    onClick={handleTestPush}
                    data-testid="test-push-btn"
                  >
                    {bi('ส่งแจ้งเตือนทดสอบ', 'Send Test Push')}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {/* iPhone / iPad Safari Home Screen Guide */}
        {env.needsHomeScreenInstall && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.9rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--accent-primary-soft)',
              border: '1px solid var(--accent-primary-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
              <Share size={15} color="var(--accent-primary)" aria-hidden="true" />
              <span>
                {bi(
                  'ขั้นตอนเปิดแจ้งเตือนบน iPhone / iPad (ทำครั้งเดียว)',
                  'How to enable Push Notifications on iPhone / iPad (1-time setup)'
                )}
              </span>
            </div>
            <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <li>
                {bi(
                  'แตะปุ่ม "แชร์" (Share ⬆️) ด้านล่างหรือมุมบนของ Safari',
                  'Tap the Share button in Safari'
                )}
              </li>
              <li>
                {bi(
                  'เลือก "เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen) แล้วกด เพิ่ม',
                  'Select "Add to Home Screen" and tap Add'
                )}
              </li>
              <li>
                {bi(
                  'เปิดแอป TT Finance จากไอคอนบนหน้าจอโฮม แล้วกลับมาแตะปุ่ม "เปิดรับแจ้งเตือนบนเครื่องนี้"',
                  'Open TT Finance from your Home Screen icon, then tap "Enable on this device"'
                )}
              </li>
            </ol>
          </div>
        )}

        {/* Status notice if Cloud or VAPID not configured */}
        {!isLoadingPush && (!authStatus.cloudEnabled || !vapidReady) && (
          <div
            style={{
              marginTop: '0.9rem',
              padding: '0.75rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-color)',
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
            }}
          >
            {!authStatus.cloudEnabled
              ? bi(
                  'โหมดในเครื่อง: กระดิ่งแจ้งเตือนในแอปใช้งานได้ทันที ส่วน Web Push ข้ามอุปกรณ์ต้องใช้งานผ่านเว็บที่เชื่อมต่อ Cloud Postgres',
                  'Local mode: In-app Notification Bell works immediately. Cross-device Web Push requires Cloud Postgres.'
                )
              : bi(
                  'เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า VAPID Keys — กระดิ่งแจ้งเตือนในแอปยังทำงานได้ตามปกติ',
                  'VAPID Keys are not configured on this server yet. In-app Notification Bell still works normally.'
                )}
          </div>
        )}

        {/* Connected Devices List */}
        {devices.length > 0 && (
          <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.55rem', color: 'var(--text-primary)' }}>
              {bi(`อุปกรณ์ที่เปิดรับแจ้งเตือนอยู่ (${devices.length})`, `Connected Devices (${devices.length})`)}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {devices.map((device) => {
                const isThisDevice = device.endpoint === currentEndpoint;
                return (
                  <div
                    key={device.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.55rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-surface-2)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                      <Smartphone size={16} color={isThisDevice ? 'var(--color-income)' : 'var(--text-muted)'} aria-hidden="true" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', fontWeight: 600 }}>
                          <span>{device.deviceName}</span>
                          {isThisDevice && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '0.08rem 0.42rem',
                                borderRadius: '999px',
                                backgroundColor: 'var(--color-income-bg)',
                                color: 'var(--color-income)',
                              }}
                            >
                              <CheckCircle2 size={10} aria-hidden="true" />
                              {bi('เครื่องนี้', 'This device')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDevice(device)}
                      className="icon-btn-ghost"
                      style={{ color: 'var(--color-expense)' }}
                      aria-label={bi(`ลบอุปกรณ์ ${device.deviceName}`, `Remove ${device.deviceName}`)}
                      title={bi('ถอดอุปกรณ์ออก', 'Remove device')}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Card 2: Per-Topic Notification Preferences & Lock Screen Privacy */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
              {bi('หัวข้อการแจ้งเตือน & ความเป็นส่วนตัว', 'Notification Topics & Privacy')}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.15rem 0 0' }}>
              {bi('เลือกเปิด-ปิดแยกแต่ละเรื่องได้ การตั้งค่าจะซิงก์ข้ามทุกอุปกรณ์อัตโนมัติ', 'Toggle each topic individually — synced across all devices')}
            </p>
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={notificationSettings.enabled}
              onChange={(e) => {
                SoundSynthesizer.playClickSound();
                updateNotificationSettings({ enabled: e.target.checked });
              }}
              style={{ width: '17px', height: '17px', accentColor: 'var(--accent-primary)' }}
            />
            <span>{notificationSettings.enabled ? bi('เปิดใช้งาน', 'Enabled') : bi('ปิดชั่วคราว', 'Paused')}</span>
          </label>
        </div>

        {/* 5 Trigger Switches */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
            opacity: notificationSettings.enabled ? 1 : 0.55,
            pointerEvents: notificationSettings.enabled ? 'auto' : 'none',
          }}
        >
          {triggerRows.map((row) => (
            <label
              key={row.key}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '0.85rem',
                padding: '0.72rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {row.title}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.14rem' }}>
                  {row.desc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={notificationSettings[row.key]}
                onChange={(e) => {
                  SoundSynthesizer.playClickSound();
                  updateNotificationSettings({ [row.key]: e.target.checked });
                }}
                style={{ width: '17px', height: '17px', marginTop: '2px', flexShrink: 0, accentColor: 'var(--accent-primary)' }}
              />
            </label>
          ))}

          {/* Customizable Bill Lead Days */}
          {notificationSettings.billsDue && (
            <div
              style={{
                padding: '0.78rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px dashed var(--border-color)',
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                {bi('เตือนบิล / หนี้สินล่วงหน้ากี่วัน', 'Remind before bill due date')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {ALLOWED_BILL_LEAD_DAYS.map((day) => {
                  const selected = notificationSettings.billLeadDays.includes(day);
                  const label =
                    day === 0
                      ? bi('วันครบกำหนด', 'Due day')
                      : bi(`ล่วงหน้า ${day} วัน`, `${day}d before`);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleToggleLeadDay(day)}
                      aria-pressed={selected}
                      style={{
                        padding: '0.32rem 0.72rem',
                        borderRadius: '999px',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: selected
                          ? '1.5px solid var(--accent-primary)'
                          : '1px solid var(--border-color)',
                        backgroundColor: selected
                          ? 'var(--accent-primary-soft)'
                          : 'var(--bg-card)',
                        color: selected ? 'var(--accent-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lock Screen Privacy Mode */}
          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '0.85rem',
              padding: '0.78rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-color)',
              cursor: 'pointer',
              marginTop: '0.2rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem' }}>
              <EyeOff size={16} color="var(--accent-primary)" style={{ marginTop: '2px', flexShrink: 0 }} aria-hidden="true" />
              <div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {bi('ซ่อนยอดเงินบนหน้าจอล็อก (Lock Screen Privacy)', 'Hide amounts on Lock Screen')}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.14rem' }}>
                  {bi(
                    'เมื่อเปิด ข้อความ Push บนหน้าจอล็อกจะซ่อนตัวเลข ฿ (เช่น "มีบิลใกล้ครบกำหนด แตะเพื่อดู")',
                    'When enabled, Lock Screen push alerts hide exact ฿ figures'
                  )}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={notificationSettings.hideAmountsOnLockScreen}
              onChange={(e) => {
                SoundSynthesizer.playClickSound();
                updateNotificationSettings({ hideAmountsOnLockScreen: e.target.checked });
              }}
              style={{ width: '17px', height: '17px', marginTop: '2px', flexShrink: 0, accentColor: 'var(--accent-primary)' }}
            />
          </label>
        </div>
      </Card>
    </div>
  );
};

export default NotificationSettingsCard;
