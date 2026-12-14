import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const QUEUE_KEY = '@origin_sync_queue';

export interface SyncAction {
  id: string;
  type: 'insert' | 'update' | 'delete';
  table: string;
  payload: any;
  match?: any;
}

export async function enqueueAction(action: Omit<SyncAction, 'id'>) {
  try {
    const current = await getQueue();
    const newAction: SyncAction = { ...action, id: `sync-${Date.now()}` };
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([...current, newAction]));
  } catch (e) {
    // silencioso
  }
}

export async function getQueue(): Promise<SyncAction[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function flushQueue(): Promise<void> {
  const queue = await getQueue();
  if (queue.length === 0) return;

  const failed: SyncAction[] = [];

  for (const action of queue) {
    try {
      let query = supabase.from(action.table);
      
      if (action.type === 'insert') {
        const { error } = await query.insert(action.payload);
        if (error) throw error;
      } else if (action.type === 'update') {
        const { error } = await query.update(action.payload).match(action.match);
        if (error) throw error;
      } else if (action.type === 'delete') {
        const { error } = await query.delete().match(action.match);
        if (error) throw error;
      }
    } catch (error) {
      failed.push(action);
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(failed));
}
