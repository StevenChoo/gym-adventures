// Browser save. Browser storage can be missing or full, so every access is guarded.
import type { GameState } from '../sim/types';

const KEY = 'gym-adventures-save-v1';

export function load(): GameState | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== 1) return undefined;
    // Saves from before character creation have no sex: they were all male.
    s.athlete.sex ??= 'male';
    return s;
  } catch {
    return undefined;
  }
}

export function save(s: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Not fatal: the game keeps running, it just won't survive a reload.
  }
}

export function clear(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
