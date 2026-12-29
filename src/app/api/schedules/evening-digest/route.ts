import { handleSchedule } from '@vercel/schedules';
import {
  claimNotificationDeliveryInDb,
  isCloudDatabaseConfigured,
  readWorkspaceFromDb,
  releaseNotificationDeliveryInDb,
} from '@/lib/db/postgres';
import { isWebPushConfigured, sendPushToAllDevices } from '@/lib/notifications/webPushServer';
import {
  buildEveningPushDigest,
  getBangkokDateString,
} from '@/services/notifications/NotificationEngine';

export const POST = handleSchedule(async (metadata) => {
  if (!isCloudDatabaseConfigured() || !isWebPushConfigured()) {
    return;
  }

  const todayDate = getBangkokDateString(new Date());
  const dedupeKey = `schedule:evening:${todayDate}`;

  const workspace = await readWorkspaceFromDb();
  if (!workspace.data) return;

  const payload = buildEveningPushDigest(
    workspace.data,
    todayDate,
    workspace.data.notificationSettings,
    workspace.data.locale ?? 'th'
  );

  if (!payload) return;

  const claimed = await claimNotificationDeliveryInDb(dedupeKey, metadata.executionId, 'web_push');
  if (!claimed) return;

  try {
    await sendPushToAllDevices(payload);
  } catch (err) {
    await releaseNotificationDeliveryInDb(dedupeKey).catch(() => undefined);
    throw err;
  }
});
