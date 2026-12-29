import { sendNotification, setVapidDetails } from 'web-push';
import type { PushNotificationPayload } from '../../types/notification';
import {
  deletePushSubscriptionFromDb,
  listPushSubscriptionsFromDb,
  touchPushSubscriptionInDb,
} from '../db/postgres';

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export function getVapidConfig(): VapidConfig | null {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:tt-finance@example.com').trim();

  if (!publicKey || !privateKey) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function isWebPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

export interface PushBroadcastResult {
  configured: boolean;
  totalDevices: number;
  sent: number;
  removedExpired: number;
  failed: number;
}

export async function sendPushToAllDevices(
  payload: PushNotificationPayload,
  targetEndpoint?: string
): Promise<PushBroadcastResult> {
  const config = getVapidConfig();
  if (!config) {
    return {
      configured: false,
      totalDevices: 0,
      sent: 0,
      removedExpired: 0,
      failed: 0,
    };
  }

  setVapidDetails(config.subject, config.publicKey, config.privateKey);

  const allSubs = await listPushSubscriptionsFromDb();
  const targets = targetEndpoint
    ? allSubs.filter((s) => s.endpoint === targetEndpoint)
    : allSubs;

  if (targets.length === 0) {
    return {
      configured: true,
      totalDevices: 0,
      sent: 0,
      removedExpired: 0,
      failed: 0,
    };
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    tag: payload.tag || 'tt-finance',
    icon: payload.icon || '/icons/icon-192.png',
    badge: payload.badge || '/icons/icon-192.png',
  });

  let sent = 0;
  let removedExpired = 0;
  let failed = 0;

  await Promise.allSettled(
    targets.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized,
          { TTL: 60 * 60 * 12 }
        );
        sent += 1;
        await touchPushSubscriptionInDb(sub.endpoint).catch(() => undefined);
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          removedExpired += 1;
          await deletePushSubscriptionFromDb({ endpoint: sub.endpoint }).catch(() => undefined);
        } else {
          failed += 1;
        }
      }
    })
  );

  return {
    configured: true,
    totalDevices: targets.length,
    sent,
    removedExpired,
    failed,
  };
}
