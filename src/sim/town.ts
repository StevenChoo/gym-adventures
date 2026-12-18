// A town: several athletes who live their weeks side by side and meet in shared storylets. The same code resolves an offline
// town of bots in the browser and an online town on the server. Pure and deterministic for a given town state.
import { hashSeed, makeRng, type Rng } from './rng';
import { absWeek, type Ctx } from './storylet';
import { BASE_STORY, DEFAULT_PLAN, newGame, planningCtx, playWeek, sharedEntryId, startNextSeason, type SharedAssignment, type WeekResult } from './engine';
import type { LoadedPacks, SharedStorylet } from './pack';
import { ACTIVITIES, type Activity, type GameState, type Sex, type Sliders } from './types';
import { NAMES } from '../content/names';

export const OFFLINE_BOTS = 7;

export interface Town {
  version: 1;
  seed: number;
  /** Number of weeks the town has played together. */
  tick: number;
  members: GameState[];
}

export interface TownWeek {
  town: Town;
  results: Record<string, WeekResult>;
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A plan that fits a personality: the bold train heavy, the social go out, the disciplined prep meals. */
export function botPlan(sliders: Sliders, rng: Rng): Activity[] {
  let plan: Activity[];
  if (sliders.recklessness > 60 && sliders.discipline < 50) plan = ['heavy', 'heavy', 'technique', 'heavy', 'social', 'heavy', 'rest'];
  else if (sliders.discipline >= 60) plan = ['heavy', 'technique', 'rest', 'heavy', 'cardio', 'mealprep', 'rest'];
  else if (sliders.sociability >= 65) plan = ['technique', 'social', 'heavy', 'rest', 'social', 'cardio', 'social'];
  else plan = [...DEFAULT_PLAN];
  // One small personal touch, so two bots of the same kind are not identical.
  const day = rng.int(0, 6);
  if (rng.chance(0.5)) plan[day] = ACTIVITIES[rng.int(0, ACTIVITIES.length - 1)];
  return plan;
}

/** A simulated athlete, fully determined by the town seed and its number. */
export function makeBot(townSeed: number, index: number, taken: Set<string>): GameState {
  const rng = makeRng(hashSeed(townSeed, 0xb07, index));
  const sex: Sex = rng.chance(0.5) ? 'female' : 'male';
  const free = NAMES[sex].filter((n) => !taken.has(n));
  const name = free.length ? rng.pick(free) : rng.pick(NAMES[sex]);
  taken.add(name);
  const s = newGame(hashSeed(townSeed, index, 7), name, sex);
  s.id = `bot-${index}`;
  s.bot = true;
  s.athlete.sliders = { ego: rng.int(10, 90), discipline: rng.int(10, 90), recklessness: rng.int(10, 90), sociability: rng.int(10, 90) };
  s.plan = botPlan(s.athlete.sliders, rng);
  return s;
}

/** An offline town: the player's athlete and a handful of bots. */
export function newTown(seed: number, player: GameState, bots = OFFLINE_BOTS): Town {
  const you = structuredClone(player);
  you.id ??= 'you';
  const taken = new Set([you.athlete.name]);
  const members = [you];
  for (let i = 1; i <= bots; i++) {
    const bot = makeBot(seed, i, taken);
    // Bots start where the player is, so the whole town shares a season calendar.
    bot.season = you.season;
    bot.week = you.week;
    bot.seasonOver = you.seasonOver;
    members.push(bot);
  }
  return { version: 1, seed: seed >>> 0, tick: 0, members };
}

function sharedAllowed(st: SharedStorylet, m: GameState): boolean {
  const last = m.seen[st.id];
  if (last === undefined) return true;
  if (st.once && Math.floor(last / 100) === m.season) return false;
  return absWeek(m) - last >= st.cooldown;
}

/**
 * Decide this week's shared storylets: at most one per athlete, each with two different athletes whose plans and
 * personalities fit the roles on the same day. The option is chosen once, weighted by both athletes.
 */
export function planShared(members: GameState[], shared: SharedStorylet[], seed: number, tick: number): Map<string, SharedAssignment> {
  const rng = makeRng(hashSeed(seed, tick, 0x5a5e));
  const out = new Map<string, SharedAssignment>();
  const active = members.filter((m) => !m.seasonOver && m.id);
  const slots = shuffle(
    rng,
    shared.flatMap((st) => [0, 1, 2, 3, 4, 5, 6].map((day) => ({ st, day }))),
  );
  for (const { st, day } of slots) {
    const [r1, r2] = st.roles;
    const fits = (m: GameState, role: string): Ctx | undefined => {
      if (out.has(m.id!) || !sharedAllowed(st, m)) return undefined;
      const c = planningCtx(m, day);
      return c.day_kind !== 'event' && st.when[role](c) ? c : undefined;
    };
    const first = active.filter((m) => fits(m, r1));
    const second = active.filter((m) => fits(m, r2));
    if (first.length === 0 || second.length === 0) continue;
    if (!rng.chance(st.chance)) continue;
    const a = rng.pick(first);
    const others = second.filter((m) => m.id !== a.id);
    if (others.length === 0) continue;
    const b = rng.pick(others);
    const ca = planningCtx(a, day);
    const cb = planningCtx(b, day);
    const option = rng.weighted(st.options.map((o) => ({ item: o, w: o.weight[r1](ca) + o.weight[r2](cb) }))) ?? st.options[0];
    out.set(a.id!, { day, storylet: st, role: r1, option: option.id, with: { id: b.id!, name: b.athlete.name, entry: sharedEntryId(b, day, st.id) } });
    out.set(b.id!, { day, storylet: st, role: r2, option: option.id, with: { id: a.id!, name: a.athlete.name, entry: sharedEntryId(a, day, st.id) } });
  }
  return out;
}

export interface TownWeekOptions {
  /** The story each athlete plays. Default: the base pack for everyone. */
  storyFor?: (m: GameState) => LoadedPacks;
  /** Shared storylets in play. Default: those of the base pack. */
  shared?: SharedStorylet[];
  /** Athletes to play this week. Default: everyone whose season is not over. */
  include?: (m: GameState) => boolean;
  /** Start a new season first for athletes whose season is over (the online town). */
  autoSeason?: boolean;
}

/** Play one week for the whole town. Athletes that are left out keep their state. */
export function playTownWeek(input: Town, opts: TownWeekOptions = {}): TownWeek {
  const town: Town = structuredClone(input);
  if (opts.autoSeason) town.members = town.members.map((m) => (m.seasonOver ? startNextSeason(m) : m));
  const include = opts.include ?? (() => true);
  const playing = town.members.filter((m) => !m.seasonOver && include(m));
  const shared = planShared(playing, opts.shared ?? BASE_STORY.shared, town.seed, town.tick);
  const results: Record<string, WeekResult> = {};
  town.members = town.members.map((m) => {
    if (!playing.includes(m)) return m;
    const story = opts.storyFor ? opts.storyFor(m) : BASE_STORY;
    const res = playWeek(m, { storylets: story.storylets, shared: shared.get(m.id!) });
    results[m.id!] = res;
    return res.state;
  });
  town.tick += 1;
  return { town, results };
}

/** Offline: everyone starts the next season together. */
export function startTownSeason(input: Town): Town {
  return { ...input, members: input.members.map((m) => (m.seasonOver ? startNextSeason(m) : m)) };
}
