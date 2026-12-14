import * as FileSystem from 'expo-file-system/legacy';

const AVATAR_DIR = `${FileSystem.documentDirectory}avatars/`;

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(AVATAR_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(AVATAR_DIR, { intermediates: true });
  }
}

export async function persistAvatar(userId: string, sourceUri: string): Promise<string> {
  await ensureDir();
  await deleteAvatar(userId);
  const rawExt = (sourceUri.split('.').pop() ?? 'jpg').split('?')[0].toLowerCase();
  const ext = ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(rawExt) ? rawExt : 'jpg';
  const dest = `${AVATAR_DIR}avatar-${userId}-${Date.now()}.${ext}`;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

export async function deleteAvatar(userId: string): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(AVATAR_DIR);
    if (!info.exists) return;
    const files = await FileSystem.readDirectoryAsync(AVATAR_DIR);
    const mine = files.filter((f) => f.startsWith(`avatar-${userId}-`));
    await Promise.all(
      mine.map((f) => FileSystem.deleteAsync(`${AVATAR_DIR}${f}`, { idempotent: true }))
    );
  } catch {
    // silencioso
  }
}
