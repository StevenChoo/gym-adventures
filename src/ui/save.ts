// Browser save. Browser storage can be missing or full, so every access is guarded.
import type { GameState } from '../sim/types';
import { newTown, type Town } from '../sim/town';

const KEY_V1 = 'gym-adventures-save-v1';
const KEY = 'gym-adventures-save-v2';

/** Offline: the whole town lives in the browser, with any story packs the player installed. */
export interface OfflineSave {
  version: 2;
  mode: 'offline';
  town: Town;
  packs: unknown[];
}

/** Online: the server holds the athlete; the browser keeps only the token and what it has already shown. */
export interface OnlineSave {
  version: 2;
  mode: 'online';
  token: string;
  /** Entry ids whose highlights this browser has played. */
  seen: string[];
}

export type Save = OfflineSave | OnlineSave;

export const offlineSave = (town: Town, packs: unknown[] = []): OfflineSave => ({ version: 2, mode: 'offline', town, packs });

/** Saves from before towns: the athlete becomes the player of a new offline town. */
export function migrateV1(s: GameState): OfflineSave {
  s.athlete.sex ??= 'male';
  return offlineSave(newTown(s.seed, { ...s, id: 'you' }));
}

export function load(): Save | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Save;
      return s.version === 2 ? s : undefined;
    }
    const old = localStorage.getItem(KEY_V1);
    if (!old) return undefined;
    const s1 = JSON.parse(old) as GameState;
    if (s1.version !== 1) return undefined;
    const migrated = migrateV1(s1);
    save(migrated);
    return migrated;
  } catch {
    return undefined;
  }
}

export function save(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Not fatal: the game keeps running, it just won't survive a reload.
  }
}

export function clear(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY_V1);
  } catch {
    // ignore
  }
}
