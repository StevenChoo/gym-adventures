// The storylet model: small, condition-driven story events. Content lives in src/content/.
import type { Rng } from './rng';
import type {
  Activity,
  DayKind,
  Driver,
  GameState,
  Athlete,
  NpcId,
  QuirkId,
  SceneSpec,
  Sex,
  SliderKey,
  StatKey,
  Location,
} from './types';

export const SLIDER_LABEL: Record<SliderKey, string> = {
  ego: 'Ego',
  discipline: 'Discipline',
  recklessness: 'Recklessness',
  sociability: 'Sociability',
};

export const QUIRKS: Record<QuirkId, { label: string; text: string }> = {
  skipsLegDay: { label: 'Skips Leg Day', text: 'Hears "legs" and trains chest. Legs remain a rumour.' },
  mirrorChecker: { label: 'Mirror Checker', text: 'Every reflective surface is a progress check.' },
  proteinEvangelist: { label: 'Protein Evangelist', text: 'Will explain protein timing to anyone, unprompted.' },
};

/** Effects an option can apply. Every change is recorded as a delta on the log entry. */
export interface Fx {
  energy(n: number): void;
  mood(n: number): void;
  money(n: number): void;
  stat(k: StatKey, n: number): void;
  slider(k: SliderKey, n: number): void;
  injure(days: number, part: string): void;
  heal(days: number): void;
  rel(npc: NpcId, n: number): void;
  flag(k: string, v?: number): void;
  bump(k: string, n?: number): void;
}

export interface Pronouns {
  he: string;
  He: string;
  his: string;
  His: string;
  him: string;
  himself: string;
}

/** Content is written with he/his/him; these resolve to the athlete's pronouns. */
export function pronouns(sex: Sex): Pronouns {
  return sex === 'female'
    ? { he: 'she', He: 'She', his: 'her', His: 'Her', him: 'her', himself: 'herself' }
    : { he: 'he', He: 'He', his: 'his', His: 'His', him: 'him', himself: 'himself' };
}

export interface Ctx extends Pronouns {
  s: GameState;
  a: Athlete;
  n: string; // athlete name, for text
  week: number;
  day: number;
  abs: number; // absolute week index
  day_kind: DayKind;
  rng: Rng;
  fx: Fx;
  f(k: string): number; // flag value, 0 if unset
  has(q: QuirkId): boolean;
  pendingInjury: boolean;
  /** The other athlete's name, inside a shared storylet. */
  other?: string;
}

export interface Outcome {
  text: string;
  scene?: SceneSpec;
  drama?: number;
  drivers?: Driver[];
}

export interface Option {
  id: string;
  /** Relative likelihood. Sliders and quirks go in here; that is what makes the person behave like themselves. */
  weight: (c: Ctx) => number;
  /** What tipped this choice, shown to the player as a chip. */
  driver?: SliderKey | QuirkId;
  run: (c: Ctx) => Outcome;
}

export interface Storylet {
  id: string;
  title: string;
  location: Location;
  /** Only on days with one of these activities. Omit for any non-event day. */
  activities?: Activity[];
  /** Calendar events are never rolled randomly; the calendar schedules them. */
  calendar?: boolean;
  /** Priority storylets fire whenever their condition holds (one per day), before random rolls. */
  priority?: boolean;
  /** At most once per season. */
  once?: boolean;
  /** Weeks before it can fire again. Default 3. */
  cooldown?: number;
  when?: (c: Ctx) => boolean;
  weight?: (c: Ctx) => number;
  options: Option[];
}

export const absWeek = (s: GameState): number => s.season * 100 + s.week;

export function makeFx(s: GameState, deltas: Record<string, number>): Fx {
  const a = s.athlete;
  const add = (k: string, n: number) => {
    if (n === 0) return;
    deltas[k] = Math.round(((deltas[k] ?? 0) + n) * 10) / 10;
  };
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    energy(n) {
      const v = clamp(a.energy + n);
      add('energy', v - a.energy);
      a.energy = v;
    },
    mood(n) {
      const v = clamp(a.mood + n);
      add('mood', v - a.mood);
      a.mood = v;
    },
    money(n) {
      a.money += n;
      add('money', n);
    },
    stat(k, n) {
      const v = clamp(a.stats[k] + n);
      add(k, v - a.stats[k]);
      a.stats[k] = v;
    },
    slider(k, n) {
      const v = clamp(a.sliders[k] + n);
      add(k, v - a.sliders[k]);
      a.sliders[k] = v;
    },
    injure(days, part) {
      if (days > a.injuryDays) {
        add('injuryDays', days - a.injuryDays);
        a.injuryDays = days;
      }
      a.injury = part;
    },
    heal(days) {
      const v = Math.max(0, a.injuryDays - days);
      add('injuryDays', v - a.injuryDays);
      a.injuryDays = v;
      if (v === 0) a.injury = undefined;
    },
    rel(npc, n) {
      s.relations[npc] += n;
      add(npc, n);
    },
    flag(k, v = 1) {
      s.flags[k] = v;
    },
    bump(k, n = 1) {
      s.flags[k] = (s.flags[k] ?? 0) + n;
    },
  };
}

export function driverFor(key: SliderKey | QuirkId, a: Athlete): Driver {
  if (key in SLIDER_LABEL) {
    const k = key as SliderKey;
    return { kind: 'slider', key: k, label: `${SLIDER_LABEL[k]} ${Math.round(a.sliders[k])}` };
  }
  const q = key as QuirkId;
  return { kind: 'quirk', key: q, label: QUIRKS[q].label };
}

// Weight helpers used by content.
export const hi = (k: SliderKey, base = 0, mult = 1) => (c: Ctx) => base + c.a.sliders[k] * mult;
export const lo = (k: SliderKey, base = 0, mult = 1) => (c: Ctx) => base + (100 - c.a.sliders[k]) * mult;
export const round25 = (kg: number) => Math.round(kg / 2.5) * 2.5;
