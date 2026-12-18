// The week loop. Input: a game state (including the player's plan and sliders). Output: a new state plus
// structured log entries. Deterministic for a given state: no Date, no Math.random.
import { hashSeed, makeRng, type Rng } from './rng';
import { absWeek, driverFor, makeFx, pronouns, type Ctx, type Storylet } from './storylet';
import type { Activity, DayKind, GameState, LogEntry, Sex, SharedWith, WeekSummary } from './types';
import { loadPacks, type LoadedPacks, type SharedStorylet } from './pack';
import { SEASON_WEEKS, calendarFor } from '../content/calendar';
import { HOOKS } from '../content/hooks';
import { COACH_TEXT, TEMPTATION_META } from '../content/coach';
import BASE_PACK from '../content/packs/base.json';

/** Load the base pack plus any installed packs. The base pack must load; other packs are left out when invalid. */
export function loadStory(extra: unknown[] = []): LoadedPacks {
  const loaded = loadPacks([BASE_PACK, ...extra], HOOKS);
  if (loaded.rejected.some((r) => r.id === 'base')) throw new Error(`The base story pack is invalid:\n${loaded.rejected[0].errors.join('\n')}`);
  return loaded;
}

export const BASE_STORY = loadStory();
export const ALL_STORYLETS: Storylet[] = BASE_STORY.storylets;
export const ALL_SHARED: SharedStorylet[] = BASE_STORY.shared;

export const DEFAULT_PLAN: Activity[] = ['heavy', 'technique', 'rest', 'heavy', 'social', 'cardio', 'mealprep'];
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKLY_INCOME = 90;
const MAX_RANDOM_PER_WEEK = 5;

export function newGame(seed: number, name = 'Kevin', sex: Sex = 'male'): GameState {
  return {
    version: 1,
    seed: seed >>> 0,
    season: 1,
    week: 1,
    seasonOver: false,
    athlete: {
      name,
      sex,
      archetype: 'gymBro',
      quirks: ['skipsLegDay', 'mirrorChecker', 'proteinEvangelist'],
      sliders: { ego: 65, discipline: 45, recklessness: 55, sociability: 50 },
      stats: { strength: 30, endurance: 20, technique: 20 },
      energy: 80,
      mood: 65,
      money: 200,
      injuryDays: 0,
      benchPr: 100,
    },
    relations: { jens: 0, dennis: 0, curlguy: 0 },
    flags: {},
    seen: {},
    plan: [...DEFAULT_PLAN],
    history: [],
    weeks: [],
    results: [],
  };
}

export interface WeekResult {
  state: GameState;
  entries: LogEntry[];
  summary: WeekSummary;
}

function eligible(st: Storylet, c: Ctx): boolean {
  if (st.calendar) return false;
  if (c.day_kind === 'event') return false;
  if (st.activities && !st.activities.includes(c.day_kind as Activity)) return false;
  const last = c.s.seen[st.id];
  if (last !== undefined) {
    if (st.once && Math.floor(last / 100) === c.s.season) return false;
    if (c.abs - last < (st.cooldown ?? 3)) return false;
  }
  return st.when ? st.when(c) : true;
}

function runStorylet(st: Storylet, c: Ctx, rng: Rng, vetoed: string[] = []): LogEntry {
  const weighted = st.options.map((o) => ({ item: o, w: o.weight(c) }));
  // A veto refuses one temptation, but only when the athlete has another way out; then the entry shows the coach's hand.
  let veto = false;
  const blocked = weighted.filter((x) => vetoed.includes(`${st.id}.${x.item.id}`) && x.w > 0);
  if (blocked.length && weighted.some((x) => !blocked.includes(x) && x.w > 0)) {
    blocked.forEach((x) => (x.w = 0));
    veto = true;
  }
  const choice = rng.weighted(weighted) ?? st.options[0];
  const drivers = choice.driver ? [driverFor(choice.driver, c.a)] : [];
  if (veto) drivers.push({ kind: 'state', key: 'veto', label: COACH_TEXT.veto });
  const deltas: Record<string, number> = {};
  c.fx = makeFx(c.s, deltas);
  const out = choice.run(c);
  c.s.seen[st.id] = c.abs;
  return {
    id: `${c.s.season}-${c.week}-${c.day}-${st.id}`,
    season: c.s.season,
    week: c.week,
    day: c.day,
    storylet: st.id,
    option: choice.id,
    title: st.title,
    text: out.text,
    drivers: [...drivers, ...(out.drivers ?? [])],
    deltas,
    scene: out.scene,
    drama: out.drama ?? 2,
  };
}

/** Base effect of a day's activity. Returns true when an injury happened (narrated by the 'pop' storylet). */
function applyActivity(c: Ctx, nutrition: number): boolean {
  const { a, fx, rng } = c;
  const tired = a.energy < 25 ? 0.5 : 1;
  const gain = nutrition * tired;
  switch (c.day_kind) {
    case 'heavy': {
      fx.stat('strength', 1.1 * gain);
      fx.stat('technique', 0.2 * gain);
      fx.energy(-18);
      fx.mood(2);
      const risk = 0.01 + (a.sliders.recklessness / 100) * 0.04 + (a.energy < 30 ? 0.06 : 0) - (a.stats.technique / 100) * 0.02;
      return a.injuryDays === 0 && rng.chance(Math.max(0, risk));
    }
    case 'technique':
      fx.stat('technique', 1.3 * gain);
      fx.stat('strength', 0.3 * gain);
      fx.energy(-8);
      return false;
    case 'cardio':
      fx.stat('endurance', 1.3 * gain);
      fx.energy(-12);
      fx.mood(1);
      return false;
    case 'rest':
      fx.energy(22);
      fx.mood(2);
      fx.heal(1);
      return false;
    case 'mealprep':
      fx.money(-15);
      fx.energy(-2);
      fx.mood(-1);
      return false;
    case 'social':
      fx.mood(8);
      fx.energy(-6);
      fx.money(-20);
      return false;
    default:
      return false;
  }
}

/** A shared storylet planned for one athlete this week, by the town tick. */
export interface SharedAssignment {
  day: number;
  storylet: SharedStorylet;
  role: string;
  option: string;
  with: SharedWith;
}

export interface WeekOptions {
  /** The storylets in play. Default: the base pack. */
  storylets?: Storylet[];
  shared?: SharedAssignment;
}

const TRAINING_DAYS: Activity[] = ['heavy', 'technique', 'cardio'];

function fillText(c: Ctx, text: string): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (k === 'n' ? c.n : String((c as unknown as Record<string, string>)[k])));
}

function coachEntry(c: Ctx, storylet: string, title: string, text: string, drama: number, deltas: Record<string, number>, caption?: string): LogEntry {
  return {
    id: `${c.s.season}-${c.week}-${c.day}-${storylet}`,
    season: c.s.season,
    week: c.week,
    day: c.day,
    storylet,
    option: 'coach',
    title,
    text: fillText(c, text),
    drivers: [{ kind: 'state', key: 'coach', label: 'Coach' }],
    deltas,
    ...(caption ? { scene: { kind: 'card' as const, location: 'gym' as const, pose: 'flex' as const, emote: '!' as const, caption: fillText(c, caption) } } : {}),
    drama,
  };
}

function runShared(a: SharedAssignment, c: Ctx): LogEntry {
  const st = a.storylet;
  const opt = st.options.find((o) => o.id === a.option)!;
  const side = opt.sides[a.role];
  const deltas: Record<string, number> = {};
  c.fx = makeFx(c.s, deltas);
  c.other = a.with.name;
  const out = side.run(c);
  c.other = undefined;
  c.s.seen[st.id] = c.abs;
  return {
    id: sharedEntryId(c.s, c.day, st.id),
    season: c.s.season,
    week: c.week,
    day: c.day,
    storylet: st.id,
    option: `${opt.id}.${a.role}`,
    title: st.title,
    text: out.text,
    drivers: [...(side.driver ? [driverFor(side.driver, c.a)] : []), ...(out.drivers ?? [])],
    deltas,
    scene: out.scene,
    drama: out.drama ?? 3,
    with: a.with,
  };
}

/** The id a shared entry will get, known before the week is played so both sides can link to each other. */
export const sharedEntryId = (s: GameState, day: number, storylet: string) => `${s.season}-${s.week}-${day}-${storylet}`;

const noop = () => {};
/** Role conditions and weights never apply effects; this makes sure of it. */
const NO_FX = { energy: noop, mood: noop, money: noop, stat: noop, slider: noop, injure: noop, heal: noop, rel: noop, flag: noop, bump: noop };

/** A context for evaluating conditions before the week is played (for shared storylet roles). No effects, no randomness. */
export function planningCtx(s: GameState, day: number): Ctx {
  const cal = calendarFor(s.week, day);
  return {
    ...pronouns(s.athlete.sex ?? 'male'),
    s,
    a: s.athlete,
    n: s.athlete.name,
    week: s.week,
    day,
    abs: absWeek(s),
    day_kind: cal ? 'event' : s.plan[day],
    rng: makeRng(0),
    fx: NO_FX,
    f: (k) => s.flags[k] ?? 0,
    has: (q) => s.athlete.quirks.includes(q),
    pendingInjury: false,
  };
}

export function playWeek(input: GameState, opts: WeekOptions = {}): WeekResult {
  const s: GameState = structuredClone(input);
  const storylets = opts.storylets ?? ALL_STORYLETS;
  const byId = new Map(storylets.map((x) => [x.id, x]));
  if (s.seasonOver) return { state: s, entries: [], summary: { season: s.season, week: s.week, days: [], deltas: {} } };

  const rng = makeRng(hashSeed(s.seed, s.season, s.week));
  const entries: LogEntry[] = [];
  const weekDeltas: Record<string, number> = {};
  const days: DayKind[] = [];
  const mealprep = s.plan.includes('mealprep');
  const nutrition = mealprep ? 1.15 : 0.9;
  let randomCount = 0;
  const coach = s.intervention;
  delete s.intervention;
  const vetoed = coach?.kind === 'veto' ? TEMPTATION_META[coach.temptation].options : [];
  const plan = [...s.plan];
  let restChanged = false;
  if (coach?.kind === 'rest') {
    for (let d = 4; d < 7; d++) {
      if (TRAINING_DAYS.includes(plan[d]) && !calendarFor(s.week, d)) {
        plan[d] = 'rest';
        restChanged = true;
      }
    }
  }

  for (let day = 0; day < 7; day++) {
    const cal = calendarFor(s.week, day);
    const kind: DayKind = cal ? 'event' : plan[day];
    days.push(kind);
    const ctx: Ctx = {
      ...pronouns(s.athlete.sex ?? 'male'),
      s,
      a: s.athlete,
      n: s.athlete.name,
      week: s.week,
      day,
      abs: absWeek(s),
      day_kind: kind,
      rng,
      fx: makeFx(s, weekDeltas),
      f: (k) => s.flags[k] ?? 0,
      has: (q) => s.athlete.quirks.includes(q),
      pendingInjury: false,
    };

    if (day === 0 && coach?.kind === 'pep') {
      const before = s.athlete.mood;
      const d: Record<string, number> = {};
      makeFx(s, d).mood(10);
      if (before < 55) entries.push(coachEntry(ctx, 'coach-pep', COACH_TEXT.pep.title, COACH_TEXT.pep.text, 3, d, COACH_TEXT.pep.caption));
      else for (const [k, v] of Object.entries(d)) weekDeltas[k] = (weekDeltas[k] ?? 0) + v;
    }
    if (day === 4 && restChanged) entries.push(coachEntry(ctx, 'coach-rest', COACH_TEXT.rest.title, COACH_TEXT.rest.text, 2, {}));

    const sharedToday = opts.shared && opts.shared.day === day && !cal ? opts.shared : undefined;
    if (cal) {
      const st = byId.get(cal.storylet);
      if (st) entries.push(runStorylet(st, ctx, rng, vetoed));
    } else {
      ctx.pendingInjury = applyActivity(ctx, nutrition);
      if (sharedToday) {
        entries.push(runShared(sharedToday, ctx));
        randomCount++;
      }
      const priority = storylets.filter((st) => st.priority && eligible(st, ctx));
      if (priority.length > 0) {
        const st = rng.weighted(priority.map((p) => ({ item: p, w: p.weight ? p.weight(ctx) : 1 })))!;
        entries.push(runStorylet(st, ctx, rng, vetoed));
      } else if (!sharedToday && randomCount < MAX_RANDOM_PER_WEEK) {
        const p = randomCount === 0 && day >= 5 ? 1 : randomCount < 2 && day >= 4 ? 0.95 : randomCount >= 4 ? 0.15 : 0.55;
        if (rng.chance(p)) {
          const pool = storylets.filter((st) => !st.priority && eligible(st, ctx));
          const st = rng.weighted(pool.map((p2) => ({ item: p2, w: p2.weight ? p2.weight(ctx) : 3 })));
          if (st) {
            entries.push(runStorylet(st, ctx, rng, vetoed));
            randomCount++;
          }
        }
      }
    }

    // Overnight: some recovery, and injuries heal a little.
    const night = makeFx(s, weekDeltas);
    night.energy(6);
    if (s.athlete.injuryDays > 0) night.heal(1);
  }

  // End of week: income, food, mood drifting back to its baseline.
  const end = makeFx(s, weekDeltas);
  end.money(WEEKLY_INCOME);
  if (!mealprep) {
    end.money(-40);
    s.flags.takeaway = (s.flags.takeaway ?? 0) + 1;
  }
  end.mood(Math.round((60 - s.athlete.mood) * 0.15));

  // Merge storylet deltas into the week totals.
  for (const e of entries) for (const [k, v] of Object.entries(e.deltas)) weekDeltas[k] = Math.round(((weekDeltas[k] ?? 0) + v) * 10) / 10;

  const summary: WeekSummary = { season: s.season, week: s.week, days, deltas: weekDeltas };
  s.history.push(...entries);
  s.weeks.push(summary);

  if (s.week >= SEASON_WEEKS) {
    s.seasonOver = true;
    s.results.push({
      season: s.season,
      place: s.flags.meetPlace ?? 0,
      fieldSize: s.flags.meetField ?? 0,
      best: s.flags.meetBest ?? 0,
    });
  } else {
    s.week += 1;
  }
  return { state: s, entries, summary };
}

export function startNextSeason(input: GameState): GameState {
  const s: GameState = structuredClone(input);
  s.season += 1;
  s.week = 1;
  s.seasonOver = false;
  s.flags = {};
  const a = s.athlete;
  a.energy = 80;
  a.injuryDays = 0;
  a.injury = undefined;
  // The off-season costs a little.
  a.stats.strength = Math.max(0, a.stats.strength - 2);
  a.stats.endurance = Math.max(0, a.stats.endurance - 2);
  return s;
}

/** The entries worth animating: the most dramatic ones that have a scene. Competitions always make the cut. */
export function pickHighlights(entries: LogEntry[], max = 2): LogEntry[] {
  const withScene = entries.filter((e) => e.scene);
  const comp = withScene.filter((e) => e.scene!.kind === 'competition');
  const rest = withScene
    .filter((e) => e.scene!.kind !== 'competition')
    .sort((x, y) => y.drama - x.drama || x.day - y.day)
    .slice(0, Math.max(0, max - comp.length));
  return [...rest, ...comp].sort((x, y) => x.day - y.day);
}
