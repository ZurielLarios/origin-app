import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'origin-promos';

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Promos y Alertas ORIGIN',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FFD700',
    });
  } catch {
    // silencioso
  }
}

export async function schedulePromoNotification(
  title: string,
  message: string,
  code: string,
  promoId: string
): Promise<string | null> {
  try {
    await ensureChannel();
    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: `${message} · Código: ${code}`,
        data: { promoId, code },
        sound: 'default',
      },
      trigger: null,
    });
  } catch {
    return null;
  }
}

export async function dismissNotificationByIdentifier(identifier: string): Promise<boolean> {
  try {
    await Notifications.dismissNotificationAsync(identifier);
    return true;
  } catch {
    return false;
  }
}

export async function dismissAllNotifications(): Promise<boolean> {
  try {
    await Notifications.dismissAllNotificationsAsync();
    return true;
  } catch {
    return false;
  }
}
