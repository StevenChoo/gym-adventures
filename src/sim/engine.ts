// The week loop. Input: a game state (including the player's plan and sliders). Output: a new state plus
// structured log entries. Deterministic for a given state: no Date, no Math.random.
import { hashSeed, makeRng, type Rng } from './rng';
import { absWeek, driverFor, makeFx, pronouns, type Ctx, type Storylet } from './storylet';
import type { Activity, DayKind, GameState, LogEntry, Sex, WeekSummary } from './types';
import { compilePack, validatePack } from './pack';
import { SEASON_WEEKS, calendarFor } from '../content/calendar';
import { HOOKS } from '../content/hooks';
import BASE_PACK from '../content/packs/base.json';

const checked = validatePack(BASE_PACK, HOOKS);
if (!checked.ok) throw new Error(`The base story pack is invalid:\n${checked.errors.join('\n')}`);
export const ALL_STORYLETS: Storylet[] = compilePack(checked.pack, HOOKS);
const BY_ID = new Map(ALL_STORYLETS.map((s) => [s.id, s]));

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

function runStorylet(st: Storylet, c: Ctx, rng: Rng): LogEntry {
  const choice = rng.weighted(st.options.map((o) => ({ item: o, w: o.weight(c) }))) ?? st.options[0];
  const drivers = choice.driver ? [driverFor(choice.driver, c.a)] : [];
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

export function playWeek(input: GameState): WeekResult {
  const s: GameState = structuredClone(input);
  if (s.seasonOver) return { state: s, entries: [], summary: { season: s.season, week: s.week, days: [], deltas: {} } };

  const rng = makeRng(hashSeed(s.seed, s.season, s.week));
  const entries: LogEntry[] = [];
  const weekDeltas: Record<string, number> = {};
  const days: DayKind[] = [];
  const mealprep = s.plan.includes('mealprep');
  const nutrition = mealprep ? 1.15 : 0.9;
  let randomCount = 0;

  for (let day = 0; day < 7; day++) {
    const cal = calendarFor(s.week, day);
    const kind: DayKind = cal ? 'event' : s.plan[day];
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

    if (cal) {
      const st = BY_ID.get(cal.storylet);
      if (st) entries.push(runStorylet(st, ctx, rng));
    } else {
      ctx.pendingInjury = applyActivity(ctx, nutrition);
      const priority = ALL_STORYLETS.filter((st) => st.priority && eligible(st, ctx));
      if (priority.length > 0) {
        const st = rng.weighted(priority.map((p) => ({ item: p, w: p.weight ? p.weight(ctx) : 1 })))!;
        entries.push(runStorylet(st, ctx, rng));
      } else if (randomCount < MAX_RANDOM_PER_WEEK) {
        const p = randomCount === 0 && day >= 5 ? 1 : randomCount < 2 && day >= 4 ? 0.95 : randomCount >= 4 ? 0.15 : 0.55;
        if (rng.chance(p)) {
          const pool = ALL_STORYLETS.filter((st) => !st.priority && eligible(st, ctx));
          const st = rng.weighted(pool.map((p2) => ({ item: p2, w: p2.weight ? p2.weight(ctx) : 3 })));
          if (st) {
            entries.push(runStorylet(st, ctx, rng));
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
