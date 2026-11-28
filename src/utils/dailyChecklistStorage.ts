import { DailyChecklistData, createDefaultDailyChecklist } from '../types/checklist';
import { supabase } from '../lib/supabase';
import { toValidUuid } from '../lib/supabaseDataService';

const CHECKLIST_STORAGE_PREFIX = 'tradex_daily_checklists_';

export const getFormattedTodayDate = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getChecklistStorageKey = (userId?: string): string => {
  return `${CHECKLIST_STORAGE_PREFIX}${userId || 'default'}`;
};

export const getStoredChecklistsMap = (userId?: string): Record<string, DailyChecklistData> => {
  try {
    const key = getChecklistStorageKey(userId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Error reading checklists map from localStorage:', err);
  }
  return {};
};

export const saveStoredChecklistsMap = (
  map: Record<string, DailyChecklistData>,
  userId?: string
): void => {
  try {
    const key = getChecklistStorageKey(userId);
    localStorage.setItem(key, JSON.stringify(map));
  } catch (err) {
    console.warn('Error saving checklists map to localStorage:', err);
  }
};

/**
 * Get daily checklist for a specific date (YYYY-MM-DD).
 * If none exists, creates and returns a clean default template.
 */
export const getDailyChecklist = (date: string, userId?: string): DailyChecklistData => {
  const map = getStoredChecklistsMap(userId);
  if (map[date]) {
    return map[date];
  }
  return createDefaultDailyChecklist(date, userId);
};

/**
 * Save daily checklist progress for a date with instant local caching and cloud sync.
 */
export const saveDailyChecklist = (
  checklist: DailyChecklistData,
  userId?: string
): DailyChecklistData => {
  const updatedChecklist: DailyChecklistData = {
    ...checklist,
    userId,
    updatedAt: new Date().toISOString(),
  };

  // 1. Instant local persistence
  const map = getStoredChecklistsMap(userId);
  map[updatedChecklist.date] = updatedChecklist;
  saveStoredChecklistsMap(map, userId);

  // 2. Cloud persistence if authenticated
  if (supabase && userId && userId !== 'demo_user' && !userId.startsWith('demo')) {
    const noteId = toValidUuid(`tradex_checklist_${userId}_${updatedChecklist.date}`);
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.id === userId) {
        supabase
          .from('trading_notes')
          .upsert(
            {
              id: noteId,
              user_id: userId,
              title: `__tradex_checklist_${updatedChecklist.date}__`,
              category: 'general',
              content: JSON.stringify(updatedChecklist),
              tags: ['__system__', '__checklist__', updatedChecklist.date],
              is_pinned: false,
              date: updatedChecklist.date,
              created_at: updatedChecklist.createdAt || new Date().toISOString(),
              updated_at: updatedChecklist.updatedAt,
            },
            { onConflict: 'id' }
          )
          .then(({ error }) => {
            if (error) {
              console.warn('Cloud checklist sync warning:', error);
            }
          })
          .catch((e) => {
            console.warn('Cloud checklist sync network error:', e);
          });
      }
    });
  }

  return updatedChecklist;
};

/**
 * Reset checklist for a given date back to initial default state.
 */
export const resetDailyChecklist = (date: string, userId?: string): DailyChecklistData => {
  const fresh = createDefaultDailyChecklist(date, userId);
  return saveDailyChecklist(fresh, userId);
};

/**
 * Returns all dates for which a checklist has been recorded.
 */
export const getAllChecklistDates = (userId?: string): string[] => {
  const map = getStoredChecklistsMap(userId);
  return Object.keys(map).sort((a, b) => b.localeCompare(a));
};

/**
 * Pull and merge all checklist records from Supabase cloud on initial session load.
 */
export const syncDailyChecklistsWithCloud = async (
  userId: string
): Promise<Record<string, DailyChecklistData>> => {
  const localMap = getStoredChecklistsMap(userId);
  if (!supabase || !userId || userId.startsWith('demo')) {
    return localMap;
  }

  try {
    const { data, error } = await supabase
      .from('trading_notes')
      .select('content, updated_at')
      .eq('user_id', userId)
      .eq('category', 'general')
      .contains('tags', ['__checklist__']);

    if (!error && Array.isArray(data)) {
      const mergedMap: Record<string, DailyChecklistData> = { ...localMap };
      let hasNewCloudData = false;

      for (const row of data) {
        if (!row.content) continue;
        try {
          const cloudChecklist: DailyChecklistData = JSON.parse(row.content);
          if (cloudChecklist && cloudChecklist.date) {
            const localChecklist = localMap[cloudChecklist.date];
            if (!localChecklist) {
              mergedMap[cloudChecklist.date] = cloudChecklist;
              hasNewCloudData = true;
            } else {
              const cloudTime = new Date(cloudChecklist.updatedAt || 0).getTime();
              const localTime = new Date(localChecklist.updatedAt || 0).getTime();
              if (cloudTime > localTime) {
                mergedMap[cloudChecklist.date] = cloudChecklist;
                hasNewCloudData = true;
              }
            }
          }
        } catch {}
      }

      if (hasNewCloudData) {
        saveStoredChecklistsMap(mergedMap, userId);
      }
      return mergedMap;
    }
  } catch (err) {
    console.warn('Checklists cloud sync fallback to local:', err);
  }

  return localMap;
};
