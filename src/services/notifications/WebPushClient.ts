import type { BudgetThresholdCrossing, PushDeviceSummary } from '../../types/notification';

export interface PushClientEnvironment {
  isSupported: boolean;
  isIos: boolean;
  isStandalone: boolean;
  needsHomeScreenInstall: boolean;
  permission: NotificationPermission | 'unsupported';
}

export function detectPushEnvironment(): PushClientEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isSupported: false,
      isIos: false,
      isStandalone: false,
      needsHomeScreenInstall: false,
      permission: 'unsupported',
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const navWithStandalone = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    Boolean(navWithStandalone.standalone) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);

  const hasApi =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const needsHomeScreenInstall = isIos && !isStandalone;
  const permission: NotificationPermission | 'unsupported' =
    'Notification' in window ? Notification.permission : 'unsupported';

  return {
    isSupported: hasApi && !needsHomeScreenInstall,
    isIos,
    isStandalone,
    needsHomeScreenInstall,
    permission,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getVapidStatus(): Promise<{
  configured: boolean;
  publicKey: string | null;
}> {
  try {
    const res = await fetch('/api/notifications/vapid', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return { configured: false, publicKey: null };
    const data = (await res.json()) as { configured?: boolean; publicKey?: string | null };
    return {
      configured: Boolean(data.configured && data.publicKey),
      publicKey: data.publicKey ?? null,
    };
  } catch {
    return { configured: false, publicKey: null };
  }
}

export async function getCurrentBrowserSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function listConnectedPushDevices(): Promise<PushDeviceSummary[]> {
  try {
    const res = await fetch('/api/notifications/subscriptions', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { devices?: PushDeviceSummary[] };
    return Array.isArray(data.devices) ? data.devices : [];
  } catch {
    return [];
  }
}

export async function subscribeCurrentDevice(deviceName?: string): Promise<{
  ok: boolean;
  endpoint?: string;
  error?: string;
}> {
  const env = detectPushEnvironment();
  if (env.needsHomeScreenInstall) {
    return {
      ok: false,
      error: 'กรุณากด แชร์ → เพิ่มไปยังหน้าจอโฮม ก่อน แล้วเปิดแอปจากหน้าจอโฮมเพื่อเปิดแจ้งเตือน',
    };
  }
  if (!env.isSupported) {
    return { ok: false, error: 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบ Web Push' };
  }

  const vapid = await getVapidStatus();
  if (!vapid.configured || !vapid.publicKey) {
    return { ok: false, error: 'เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า VAPID Keys' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      error:
        permission === 'denied'
          ? 'เบราว์เซอร์บล็อกสิทธิ์แจ้งเตือนไว้ กรุณาเปิดอนุญาตในการตั้งค่าเครื่อง'
          : 'ยังไม่ได้อนุญาตสิทธิ์แจ้งเตือน',
    };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
      });
    }

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, error: 'ไม่สามารถอ่านข้อมูลการเชื่อมต่อ Push จากเครื่องได้' };
    }

    const res = await fetch('/api/notifications/subscriptions', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
        ...(deviceName ? { deviceName } : {}),
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: errData?.error ?? 'บันทึกอุปกรณ์ไม่สำเร็จ' };
    }

    return { ok: true, endpoint: json.endpoint };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถเปิดรับการแจ้งเตือนได้',
    };
  }
}

export async function unsubscribeCurrentDevice(): Promise<{ ok: boolean; error?: string }> {
  try {
    const sub = await getCurrentBrowserSubscription();
    const endpoint = sub?.endpoint;
    if (sub) {
      await sub.unsubscribe().catch(() => undefined);
    }
    if (endpoint) {
      await fetch('/api/notifications/subscriptions', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ปิดการแจ้งเตือนไม่สำเร็จ',
    };
  }
}

export async function removePushDeviceById(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/notifications/subscriptions', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendTestPushNotification(options?: {
  endpoint?: string;
  hideAmountsOnLockScreen?: boolean;
  locale?: 'th' | 'en';
}): Promise<{ ok: boolean; sent?: number; totalDevices?: number; error?: string }> {
  try {
    const res = await fetch('/api/notifications/test', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options ?? {}),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      sent?: number;
      totalDevices?: number;
      error?: string;
    } | null;

    if (!res.ok) {
      return { ok: false, error: data?.error ?? 'ส่งแจ้งเตือนทดสอบไม่สำเร็จ' };
    }
    return {
      ok: true,
      sent: data?.sent ?? 0,
      totalDevices: data?.totalDevices ?? 0,
    };
  } catch {
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function notifyBudgetThresholdCrossing(
  crossing: BudgetThresholdCrossing
): Promise<void> {
  try {
    await fetch('/api/notifications/budget-alert', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(crossing),
    });
  } catch {
    // Non-blocking best-effort push
  }
}
