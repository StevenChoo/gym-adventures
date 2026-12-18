// Core data types of the simulation. The sim is pure TypeScript: no DOM, no Phaser, no Date.now().

export const SLIDER_KEYS = ['ego', 'discipline', 'recklessness', 'sociability'] as const;
export type SliderKey = (typeof SLIDER_KEYS)[number];
export type Sliders = Record<SliderKey, number>; // 0..100

export type QuirkId = 'skipsLegDay' | 'mirrorChecker' | 'proteinEvangelist';

export const ACTIVITIES = ['heavy', 'technique', 'cardio', 'rest', 'mealprep', 'social'] as const;
export type Activity = (typeof ACTIVITIES)[number];
/** What a day actually was: the planned activity, or a calendar event that replaced it. */
export type DayKind = Activity | 'event';

export type StatKey = 'strength' | 'endurance' | 'technique';
export type NpcId = 'jens' | 'dennis' | 'curlguy';

export type Location = 'home' | 'gym' | 'party' | 'park' | 'stage';
export type Emote = '!' | '?' | 'love' | 'angry' | 'sweat' | 'zzz' | 'money' | 'music' | 'star' | 'skull';
export type Pose = 'idle' | 'flex' | 'slump' | 'run';

export type Sex = 'male' | 'female';

export interface Athlete {
  name: string;
  sex: Sex;
  archetype: 'gymBro';
  quirks: QuirkId[];
  sliders: Sliders;
  stats: Record<StatKey, number>; // 0..100, fractional
  energy: number; // 0..100
  mood: number; // 0..100
  money: number; // euros
  injuryDays: number;
  injury?: string;
  benchPr: number; // kg
}

/** Why an outcome happened: the slider, quirk or state that tipped it. Shown as a chip in the log. */
export interface Driver {
  kind: 'slider' | 'quirk' | 'state';
  key: string;
  label: string;
}

export interface LiftAttempt {
  kg: number;
  good: boolean;
}

/**
 * A structured description of a scene. The renderer plays it as a highlight or a replay;
 * the sim never draws anything itself.
 */
export interface SceneSpec {
  kind: 'card' | 'lift' | 'competition';
  location: Location;
  caption: string;
  emote?: Emote;
  pose?: Pose;
  cast?: NpcId[];
  lift?: LiftAttempt;
  attempts?: LiftAttempt[];
  place?: number;
  fieldSize?: number;
}

export interface LogEntry {
  id: string;
  season: number;
  week: number;
  day: number; // 0 = Monday
  storylet: string;
  option: string;
  title: string;
  text: string;
  drivers: Driver[];
  deltas: Record<string, number>;
  scene?: SceneSpec;
  drama: number;
}

export interface SeasonResult {
  season: number;
  place: number;
  fieldSize: number;
  best: number;
}

export interface GameState {
  version: 1;
  seed: number;
  season: number;
  week: number; // 1..SEASON_WEEKS
  seasonOver: boolean;
  athlete: Athlete;
  relations: Record<NpcId, number>;
  /** Season-scoped story flags. Cleared when a new season starts. */
  flags: Record<string, number>;
  /** Storylet id -> absolute week index of its last firing. */
  seen: Record<string, number>;
  plan: Activity[]; // 7 entries, Monday first
  history: LogEntry[];
  weeks: WeekSummary[];
  results: SeasonResult[];
}

export interface WeekSummary {
  season: number;
  week: number;
  days: DayKind[];
  deltas: Record<string, number>;
}
