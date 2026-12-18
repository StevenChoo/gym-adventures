// The contract between the browser and the online town's server. Both sides import these types.
import type { Activity, GameState, Intervention, LogEntry, Sex, Sliders, WeekSummary } from '../sim/types';

export const API_VERSION = 1;

export type AthleteStatus = 'preseason' | 'active' | 'retired';

/** The player's own athlete. `state.history` holds only released entries. */
export interface MeView {
  id: string;
  status: AthleteStatus;
  /** Pre-season weeks left to play at button speed. */
  preseasonLeft: number;
  state: GameState;
  /** ISO time of the next weekly tick, and the server's "now" (which can be shifted in development). */
  nextTick: string;
  now: string;
}

export interface CreateRequest {
  sex: Sex;
}

export interface CreateResponse {
  token: string;
  me: MeView;
}

export interface PlanRequest {
  plan: Activity[];
  sliders: Sliders;
  intervention: Intervention | null;
}

export interface PreseasonResponse {
  entries: LogEntry[];
  me: MeView;
}

export interface TokenResponse {
  token: string;
}

/** What anyone in the town may see about an athlete: the rolled name and archetype, nothing about the player. */
export interface TownMember {
  id: string;
  name: string;
  sex: Sex;
  archetype: 'gymBro';
  /** Best good lift this season in kg, or null. */
  best: number | null;
  retired?: boolean;
}

export interface TownResponse {
  members: TownMember[];
}

/** Another athlete's released story. */
export interface VisitResponse {
  member: TownMember;
  weeks: WeekSummary[];
  history: LogEntry[];
}

export interface PackInfo {
  id: string;
  version: number;
  minEngine: number;
  title: string;
  description: string;
}

export interface PacksResponse {
  packs: PackInfo[];
}

export interface ErrorResponse {
  error: string;
}

/** Best good lift of the current season: PR attempts and the meet. */
export function seasonBest(s: GameState): number | null {
  let best: number | null = null;
  for (const e of s.history) {
    if (e.season !== s.season || !e.scene) continue;
    const lifts = [...(e.scene.lift ? [e.scene.lift] : []), ...(e.scene.attempts ?? [])];
    for (const l of lifts) if (l.good && (best === null || l.kg > best)) best = l.kg;
  }
  return best;
}

export function townMember(s: GameState, retired = false): TownMember {
  return { id: s.id!, name: s.athlete.name, sex: s.athlete.sex, archetype: s.athlete.archetype, best: seasonBest(s), ...(retired ? { retired } : {}) };
}
