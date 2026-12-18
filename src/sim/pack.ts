// Story packs: storylets as data. A pack is plain JSON; this module validates it and turns it into the
// runtime storylets the engine plays. Pure: no DOM, no Date, randomness only through the context's rng.
import { canLift } from './lifting';
import { round25, type Ctx, type Option, type Outcome, type Storylet } from './storylet';
import { ACTIVITIES, SLIDER_KEYS, type Activity, type NpcId, type QuirkId, type SceneSpec, type SliderKey, type StatKey } from './types';

/** Bumped when the pack vocabulary grows. A pack that needs a newer engine is rejected. */
export const ENGINE_VERSION = 1;

// ── Vocabulary ──────────────────────────────────────────────────────────────

/**
 * A number. A literal, a reference, or an operation. References: energy, mood, money, injuryDays, benchPr, week, day, abs,
 * stat.<k>, slider.<k>, rel.<npc>, flag.<k> (0 when unset), var.<name> (set by a let step).
 */
export type Num =
  | number
  | string
  | { '+': Num[] }
  | { '-': [Num, Num] }
  | { '/': [Num, Num] }
  | { '*': Num[] }
  | { '%': [Num, Num] }
  | { round: Num }
  | { round25: Num }
  | { hi: [SliderKey, number?, number?] }
  | { lo: [SliderKey, number?, number?] }
  | { if: Cond; then: Num; else: Num }
  | { int: [Num, Num] };

export type Cond =
  | boolean
  | { '>': [Num, Num] }
  | { '>=': [Num, Num] }
  | { '<': [Num, Num] }
  | { '<=': [Num, Num] }
  | { '==': [Num, Num] }
  | { '!=': [Num, Num] }
  | { all: Cond[] }
  | { any: Cond[] }
  | { not: Cond }
  | { quirk: QuirkId }
  | { flag: string }
  | { planHas: Activity }
  | { activity: Activity }
  | { archetype: string }
  | { pendingInjury: true }
  | { var: string }
  | { chance: Num }
  | { canLift: Num };

/**
 * Text. A literal string may hold placeholders: {n} for the name, {he} {He} {his} {His} {him} {himself} for pronouns,
 * {<var>} for a let variable, and {other} for the other athlete's name inside a shared storylet.
 */
export type Str =
  | string
  | { join: Str[] }
  | { if: Cond; then: Str; else?: Str }
  | { num: Num }
  | { var: string }
  | { injury: string }
  | { pick: string[] }
  | { snippet: string };

export interface SceneData {
  kind: 'card' | 'lift';
  location: SceneSpec['location'];
  caption: Str;
  emote?: Str;
  pose?: Str;
  cast?: NpcId[];
  lift?: { kg: Num; good: boolean };
}

export type Step =
  | { fx: 'energy' | 'mood' | 'money'; n: Num }
  | { fx: 'stat'; k: StatKey; n: Num }
  | { fx: 'slider'; k: SliderKey; n: Num }
  | { fx: 'injure'; days: Num; part: Str }
  | { fx: 'heal'; days: Num }
  | { fx: 'rel'; npc: NpcId; n: Num }
  | { fx: 'flag'; k: string; v?: Num }
  | { fx: 'bump'; k: string; n?: Num }
  | { fx: 'benchPr'; kg: Num }
  | { let: string; num: Num }
  | { let: string; str: Str }
  | { let: string; cond: Cond }
  | { if: Cond; then: Step[]; else?: Step[] }
  | { tell: { text: Str; scene?: SceneData; drama?: number } };

export interface OptionData {
  id: string;
  driver?: SliderKey | QuirkId;
  weight: Num;
  steps?: Step[];
  /** A named engine hook in code, for logic the vocabulary cannot express. */
  hook?: string;
}

export interface StoryletData {
  id: string;
  title: string;
  location: Storylet['location'];
  activities?: Activity[];
  calendar?: boolean;
  priority?: boolean;
  once?: boolean;
  cooldown?: number;
  when?: Cond;
  weight?: Num;
  options: OptionData[];
}

/** One side of a shared storylet's option: what happens to the athlete in that role. */
export interface SharedSideData {
  driver?: SliderKey | QuirkId;
  steps: Step[];
}

export interface SharedOptionData {
  id: string;
  /** One weight per role; the option's weight is their sum, so both athletes' sliders count. */
  weight: Record<string, Num>;
  sides: Record<string, SharedSideData>;
}

/** A storylet two athletes of different players share: two roles, one outcome, two points of view. */
export interface SharedData {
  id: string;
  title: string;
  location: Storylet['location'];
  /** Chance it fires when both roles can be filled on a day. Default 0.35. */
  chance?: number;
  cooldown?: number;
  once?: boolean;
  roles: Record<string, { when?: Cond }>;
  options: SharedOptionData[];
}

export interface Pack {
  id: string;
  version: number;
  minEngine: number;
  title?: string;
  description?: string;
  /** Shared text pieces, referenced with { "snippet": name }. */
  snippets?: Record<string, Str>;
  storylets: StoryletData[];
  shared?: SharedData[];
}

/** A compiled shared storylet. Roles are evaluated per athlete, before the week is played. */
export interface SharedStorylet {
  id: string;
  title: string;
  location: Storylet['location'];
  chance: number;
  cooldown: number;
  once: boolean;
  roles: [string, string];
  when: Record<string, (c: Ctx) => boolean>;
  options: {
    id: string;
    weight: Record<string, (c: Ctx) => number>;
    sides: Record<string, { driver?: SliderKey | QuirkId; run: (c: Ctx) => Outcome }>;
  }[];
}

export type Hook = (c: Ctx) => Outcome;

// ── Validation ──────────────────────────────────────────────────────────────

const STATS = ['strength', 'endurance', 'technique'];
const NPCS = ['jens', 'dennis', 'curlguy'];
const QUIRK_IDS = ['skipsLegDay', 'mirrorChecker', 'proteinEvangelist'];
const LOCATIONS = ['home', 'gym', 'party', 'park', 'stage'];
const EMOTES = ['!', '?', 'love', 'angry', 'sweat', 'zzz', 'money', 'music', 'star', 'skull'];
const POSES = ['idle', 'flex', 'slump', 'run'];
const ARCHETYPES = ['gymBro'];
const PRONOUN_KEYS = ['n', 'he', 'He', 'his', 'His', 'him', 'himself'];
const SCALAR_REFS = ['energy', 'mood', 'money', 'injuryDays', 'benchPr', 'week', 'day', 'abs'];
const CMP = ['>', '>=', '<', '<=', '==', '!='];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneKey = (v: Record<string, unknown>, k: string) => k in v;

class Checker {
  errors: string[] = [];
  vars = new Set<string>();
  snippets = new Set<string>();
  /** Inside a weight or a when: no randomness allowed. */
  pure = false;
  /** Inside a shared storylet: {other} is allowed. */
  shared = false;

  err(path: string, msg: string) {
    this.errors.push(`${path}: ${msg}`);
  }

  ref(path: string, r: string) {
    if (SCALAR_REFS.includes(r)) return;
    const [ns, key, ...rest] = r.split('.');
    if (rest.length || key === undefined) return this.err(path, `unknown reference "${r}"`);
    const ok =
      (ns === 'stat' && STATS.includes(key)) ||
      (ns === 'slider' && (SLIDER_KEYS as readonly string[]).includes(key)) ||
      (ns === 'rel' && NPCS.includes(key)) ||
      ns === 'flag' ||
      (ns === 'var' && this.vars.has(key));
    if (!ok) this.err(path, `unknown reference "${r}"`);
  }

  num(path: string, v: unknown): void {
    if (typeof v === 'number') return;
    if (typeof v === 'string') return this.ref(path, v);
    if (!isObj(v)) return this.err(path, 'expected a number expression');
    const k = Object.keys(v)[0];
    const a = v[k];
    if (k === '+' || k === '*') {
      if (!Array.isArray(a) || a.length < 2) return this.err(path, `${k} needs at least two terms`);
      a.forEach((x, i) => this.num(`${path}.${k}[${i}]`, x));
    } else if (k === '-' || k === '/' || k === '%' || k === 'int') {
      if (!Array.isArray(a) || a.length !== 2) return this.err(path, `${k} needs two terms`);
      if (k === 'int' && this.pure) this.err(path, 'randomness is not allowed here');
      a.forEach((x, i) => this.num(`${path}.${k}[${i}]`, x));
    } else if (k === 'round' || k === 'round25') {
      this.num(`${path}.${k}`, a);
    } else if (k === 'hi' || k === 'lo') {
      if (!Array.isArray(a) || !(SLIDER_KEYS as readonly string[]).includes(a[0] as string) || a.slice(1).some((x) => typeof x !== 'number'))
        this.err(path, `${k} needs [slider, base?, mult?]`);
    } else if (k === 'if') {
      this.cond(`${path}.if`, v.if);
      this.num(`${path}.then`, v.then);
      this.num(`${path}.else`, v.else);
    } else this.err(path, `unknown number operation "${k}"`);
  }

  cond(path: string, v: unknown): void {
    if (typeof v === 'boolean') return;
    if (!isObj(v)) return this.err(path, 'expected a condition');
    const k = Object.keys(v)[0];
    const a = v[k];
    if (CMP.includes(k)) {
      if (!Array.isArray(a) || a.length !== 2) return this.err(path, `${k} needs two terms`);
      a.forEach((x, i) => this.num(`${path}.${k}[${i}]`, x));
    } else if (k === 'all' || k === 'any') {
      if (!Array.isArray(a)) return this.err(path, `${k} needs a list`);
      a.forEach((x, i) => this.cond(`${path}.${k}[${i}]`, x));
    } else if (k === 'not') this.cond(`${path}.not`, a);
    else if (k === 'quirk') {
      if (!QUIRK_IDS.includes(a as string)) this.err(path, `unknown quirk "${String(a)}"`);
    } else if (k === 'flag') {
      if (typeof a !== 'string') this.err(path, 'flag needs a name');
    } else if (k === 'planHas' || k === 'activity') {
      if (!(ACTIVITIES as readonly string[]).includes(a as string)) this.err(path, `unknown activity "${String(a)}"`);
    } else if (k === 'archetype') {
      if (!ARCHETYPES.includes(a as string)) this.err(path, `unknown archetype "${String(a)}"`);
    } else if (k === 'pendingInjury') {
      if (a !== true) this.err(path, 'pendingInjury must be true');
    } else if (k === 'var') {
      if (!this.vars.has(a as string)) this.err(path, `unknown variable "${String(a)}"`);
    } else if (k === 'chance' || k === 'canLift') {
      if (this.pure) this.err(path, 'randomness is not allowed here');
      this.num(`${path}.${k}`, a);
    } else this.err(path, `unknown condition "${k}"`);
  }

  str(path: string, v: unknown): void {
    if (typeof v === 'string') {
      for (const m of v.matchAll(/\{([^}]*)\}/g)) {
        if (!PRONOUN_KEYS.includes(m[1]) && !this.vars.has(m[1]) && !(this.shared && m[1] === 'other')) this.err(path, `unknown placeholder {${m[1]}}`);
      }
      return;
    }
    if (!isObj(v)) return this.err(path, 'expected text');
    const k = Object.keys(v)[0];
    const a = v[k];
    if (k === 'join') {
      if (!Array.isArray(a)) return this.err(path, 'join needs a list');
      a.forEach((x, i) => this.str(`${path}.join[${i}]`, x));
    } else if (k === 'if') {
      this.cond(`${path}.if`, v.if);
      this.str(`${path}.then`, v.then);
      if ('else' in v) this.str(`${path}.else`, v.else);
    } else if (k === 'num') this.num(`${path}.num`, a);
    else if (k === 'var') {
      if (!this.vars.has(a as string)) this.err(path, `unknown variable "${String(a)}"`);
    } else if (k === 'injury') {
      if (typeof a !== 'string') this.err(path, 'injury needs a fallback text');
    } else if (k === 'pick') {
      if (this.pure) this.err(path, 'randomness is not allowed here');
      if (!Array.isArray(a) || a.length === 0 || a.some((x) => typeof x !== 'string')) this.err(path, 'pick needs a list of texts');
    } else if (k === 'snippet') {
      if (!this.snippets.has(a as string)) this.err(path, `unknown snippet "${String(a)}"`);
    } else this.err(path, `unknown text operation "${k}"`);
  }

  scene(path: string, v: unknown) {
    if (!isObj(v)) return this.err(path, 'expected a scene');
    if (v.kind !== 'card' && v.kind !== 'lift') this.err(path, 'scene kind must be card or lift');
    if (!LOCATIONS.includes(v.location as string)) this.err(path, `unknown location "${String(v.location)}"`);
    this.str(`${path}.caption`, v.caption);
    if ('emote' in v) {
      if (typeof v.emote === 'string' && !EMOTES.includes(v.emote)) this.err(path, `unknown emote "${v.emote}"`);
      else this.str(`${path}.emote`, v.emote);
    }
    if ('pose' in v && typeof v.pose === 'string' && !POSES.includes(v.pose)) this.err(path, `unknown pose "${v.pose}"`);
    if ('cast' in v && (!Array.isArray(v.cast) || v.cast.some((c) => !NPCS.includes(c as string)))) this.err(path, 'unknown cast');
    if ('lift' in v) {
      if (!isObj(v.lift) || typeof v.lift.good !== 'boolean') this.err(path, 'lift needs kg and good');
      else this.num(`${path}.lift.kg`, v.lift.kg);
    }
  }

  steps(path: string, list: unknown): boolean {
    if (!Array.isArray(list)) {
      this.err(path, 'expected a list of steps');
      return false;
    }
    let told = false;
    list.forEach((s, i) => {
      const p = `${path}[${i}]`;
      if (!isObj(s)) return this.err(p, 'expected a step');
      if (oneKey(s, 'fx')) this.fx(p, s);
      else if (oneKey(s, 'let')) {
        if (typeof s.let !== 'string') return this.err(p, 'let needs a name');
        if ('num' in s) this.num(`${p}.num`, s.num);
        else if ('str' in s) this.str(`${p}.str`, s.str);
        else if ('cond' in s) this.cond(`${p}.cond`, s.cond);
        else this.err(p, 'let needs num, str or cond');
        this.vars.add(s.let);
      } else if (oneKey(s, 'if')) {
        this.cond(`${p}.if`, s.if);
        const a = this.steps(`${p}.then`, s.then);
        const b = 'else' in s ? this.steps(`${p}.else`, s.else) : false;
        if (a && b) told = true;
      } else if (oneKey(s, 'tell')) {
        const t = s.tell;
        if (!isObj(t)) return this.err(p, 'tell needs text');
        this.str(`${p}.tell.text`, t.text);
        if ('scene' in t) this.scene(`${p}.tell.scene`, t.scene);
        if ('drama' in t && typeof t.drama !== 'number') this.err(p, 'drama must be a number');
        told = true;
      } else this.err(p, `unknown step "${Object.keys(s)[0]}"`);
    });
    return told;
  }

  fx(path: string, s: Record<string, unknown>) {
    switch (s.fx) {
      case 'energy':
      case 'mood':
      case 'money':
        return this.num(`${path}.n`, s.n);
      case 'stat':
        if (!STATS.includes(s.k as string)) this.err(path, `unknown stat "${String(s.k)}"`);
        return this.num(`${path}.n`, s.n);
      case 'slider':
        if (!(SLIDER_KEYS as readonly string[]).includes(s.k as string)) this.err(path, `unknown slider "${String(s.k)}"`);
        return this.num(`${path}.n`, s.n);
      case 'injure':
        this.num(`${path}.days`, s.days);
        return this.str(`${path}.part`, s.part);
      case 'heal':
        return this.num(`${path}.days`, s.days);
      case 'rel':
        if (!NPCS.includes(s.npc as string)) this.err(path, `unknown character "${String(s.npc)}"`);
        return this.num(`${path}.n`, s.n);
      case 'flag':
      case 'bump':
        if (typeof s.k !== 'string') this.err(path, `${s.fx} needs a name`);
        if (s.fx === 'flag' && 'v' in s) this.num(`${path}.v`, s.v);
        if (s.fx === 'bump' && 'n' in s) this.num(`${path}.n`, s.n);
        return;
      case 'benchPr':
        return this.num(`${path}.kg`, s.kg);
      default:
        this.err(path, `unknown effect "${String(s.fx)}"`);
    }
  }
}

export type PackCheck = { ok: true; pack: Pack } | { ok: false; errors: string[] };

/** Check a pack before it is used. Data only: anything unknown is an error, never executed. */
export function validatePack(input: unknown, hooks: Record<string, Hook> = {}): PackCheck {
  const ch = new Checker();
  if (!isObj(input)) return { ok: false, errors: ['pack: expected an object'] };
  if (typeof input.id !== 'string' || !input.id) ch.err('pack.id', 'missing');
  if (typeof input.version !== 'number') ch.err('pack.version', 'missing');
  if (typeof input.minEngine !== 'number') ch.err('pack.minEngine', 'missing');
  else if (input.minEngine > ENGINE_VERSION) ch.err('pack.minEngine', `needs engine ${input.minEngine}, this is ${ENGINE_VERSION}`);
  if ('snippets' in input) {
    if (!isObj(input.snippets)) ch.err('pack.snippets', 'expected an object');
    else
      for (const [k, v] of Object.entries(input.snippets)) {
        ch.str(`snippets.${k}`, v);
        ch.snippets.add(k);
      }
  }
  if (!Array.isArray(input.storylets)) return { ok: false, errors: [...ch.errors, 'pack.storylets: expected a list'] };
  const ids = new Set<string>();
  input.storylets.forEach((st, i) => {
    const p = isObj(st) && typeof st.id === 'string' ? st.id : `storylets[${i}]`;
    if (!isObj(st)) return ch.err(p, 'expected a storylet');
    if (typeof st.id !== 'string' || !st.id) ch.err(p, 'missing id');
    else if (ids.has(st.id)) ch.err(p, 'duplicate id');
    ids.add(st.id as string);
    if (typeof st.title !== 'string') ch.err(p, 'missing title');
    if (!LOCATIONS.includes(st.location as string)) ch.err(p, `unknown location "${String(st.location)}"`);
    if ('activities' in st && (!Array.isArray(st.activities) || st.activities.some((a) => !(ACTIVITIES as readonly string[]).includes(a as string))))
      ch.err(p, 'unknown activity');
    for (const b of ['calendar', 'priority', 'once'] as const) if (b in st && typeof st[b] !== 'boolean') ch.err(p, `${b} must be true or false`);
    if ('cooldown' in st && typeof st.cooldown !== 'number') ch.err(p, 'cooldown must be a number');
    ch.pure = true;
    ch.vars = new Set();
    if ('when' in st) ch.cond(`${p}.when`, st.when);
    if ('weight' in st) ch.num(`${p}.weight`, st.weight);
    if (!Array.isArray(st.options) || st.options.length === 0) return ch.err(p, 'needs at least one option');
    const optIds = new Set<string>();
    st.options.forEach((o, j) => {
      const op = `${p}.${isObj(o) && typeof o.id === 'string' ? o.id : `options[${j}]`}`;
      if (!isObj(o)) return ch.err(op, 'expected an option');
      if (typeof o.id !== 'string' || optIds.has(o.id)) ch.err(op, 'missing or duplicate id');
      optIds.add(o.id as string);
      if ('driver' in o && ![...SLIDER_KEYS, ...QUIRK_IDS].includes(o.driver as string)) ch.err(op, `unknown driver "${String(o.driver)}"`);
      ch.pure = true;
      ch.vars = new Set();
      ch.num(`${op}.weight`, o.weight);
      ch.pure = false;
      if ('hook' in o) {
        if (typeof o.hook !== 'string' || !hooks[o.hook]) ch.err(op, `unknown hook "${String(o.hook)}"`);
        if ('steps' in o) ch.err(op, 'an option has steps or a hook, not both');
      } else if (!ch.steps(`${op}.steps`, o.steps)) ch.err(op, 'every path must end in a tell');
    });
  });
  if ('shared' in input) {
    if (!Array.isArray(input.shared)) ch.err('pack.shared', 'expected a list');
    else input.shared.forEach((sh, i) => checkShared(ch, sh, i, ids));
  }
  return ch.errors.length ? { ok: false, errors: ch.errors } : { ok: true, pack: input as unknown as Pack };
}

function checkShared(ch: Checker, sh: unknown, i: number, ids: Set<string>) {
  const p = isObj(sh) && typeof sh.id === 'string' ? sh.id : `shared[${i}]`;
  if (!isObj(sh)) return ch.err(p, 'expected a shared storylet');
  if (typeof sh.id !== 'string' || !sh.id) ch.err(p, 'missing id');
  else if (ids.has(sh.id)) ch.err(p, 'duplicate id');
  ids.add(sh.id as string);
  if (typeof sh.title !== 'string') ch.err(p, 'missing title');
  if (!LOCATIONS.includes(sh.location as string)) ch.err(p, `unknown location "${String(sh.location)}"`);
  if ('chance' in sh && (typeof sh.chance !== 'number' || sh.chance < 0 || sh.chance > 1)) ch.err(p, 'chance must be between 0 and 1');
  if ('cooldown' in sh && typeof sh.cooldown !== 'number') ch.err(p, 'cooldown must be a number');
  if ('once' in sh && typeof sh.once !== 'boolean') ch.err(p, 'once must be true or false');
  if (!isObj(sh.roles) || Object.keys(sh.roles).length !== 2) return ch.err(p, 'needs exactly two roles');
  const roles = Object.keys(sh.roles);
  ch.shared = true;
  for (const r of roles) {
    const role = sh.roles[r];
    if (!isObj(role)) {
      ch.err(`${p}.roles.${r}`, 'expected a role');
      continue;
    }
    ch.pure = true;
    ch.vars = new Set();
    if ('when' in role) ch.cond(`${p}.roles.${r}.when`, role.when);
  }
  if (!Array.isArray(sh.options) || sh.options.length === 0) {
    ch.shared = false;
    return ch.err(p, 'needs at least one option');
  }
  const optIds = new Set<string>();
  sh.options.forEach((o, j) => {
    const op = `${p}.${isObj(o) && typeof o.id === 'string' ? o.id : `options[${j}]`}`;
    if (!isObj(o)) return ch.err(op, 'expected an option');
    if (typeof o.id !== 'string' || optIds.has(o.id)) ch.err(op, 'missing or duplicate id');
    optIds.add(o.id as string);
    if (!isObj(o.weight) || !isObj(o.sides)) return ch.err(op, 'needs a weight and a side for each role');
    for (const r of roles) {
      ch.pure = true;
      ch.vars = new Set();
      if (!(r in o.weight)) ch.err(op, `no weight for role ${r}`);
      else ch.num(`${op}.weight.${r}`, o.weight[r]);
      ch.pure = false;
      const side = o.sides[r];
      if (!isObj(side)) {
        ch.err(op, `no side for role ${r}`);
        continue;
      }
      if ('driver' in side && ![...SLIDER_KEYS, ...QUIRK_IDS].includes(side.driver as string)) ch.err(op, `unknown driver "${String(side.driver)}"`);
      if (!ch.steps(`${op}.sides.${r}.steps`, side.steps)) ch.err(`${op}.sides.${r}`, 'every path must end in a tell');
    }
  });
  ch.shared = false;
}

// ── Interpretation ──────────────────────────────────────────────────────────

type Vars = Map<string, number | string | boolean>;

interface Run {
  c: Ctx;
  vars: Vars;
  snippets: Record<string, Str>;
  outcome?: Outcome;
}

function refValue(r: Run, ref: string): number {
  const { c } = r;
  switch (ref) {
    case 'energy':
      return c.a.energy;
    case 'mood':
      return c.a.mood;
    case 'money':
      return c.a.money;
    case 'injuryDays':
      return c.a.injuryDays;
    case 'benchPr':
      return c.a.benchPr;
    case 'week':
      return c.week;
    case 'day':
      return c.day;
    case 'abs':
      return c.abs;
  }
  const dot = ref.indexOf('.');
  const ns = ref.slice(0, dot);
  const key = ref.slice(dot + 1);
  if (ns === 'stat') return c.a.stats[key as StatKey];
  if (ns === 'slider') return c.a.sliders[key as SliderKey];
  if (ns === 'rel') return c.s.relations[key as NpcId];
  if (ns === 'flag') return c.f(key);
  if (ns === 'var') return r.vars.get(key) as number;
  throw new Error(`unknown reference ${ref}`);
}

export function num(r: Run, v: Num): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return refValue(r, v);
  if ('+' in v) return v['+'].map((x) => num(r, x)).reduce((x, y) => x + y);
  if ('*' in v) return v['*'].map((x) => num(r, x)).reduce((x, y) => x * y);
  if ('-' in v) return num(r, v['-'][0]) - num(r, v['-'][1]);
  if ('/' in v) return num(r, v['/'][0]) / num(r, v['/'][1]);
  if ('%' in v) return num(r, v['%'][0]) % num(r, v['%'][1]);
  if ('round' in v) return Math.round(num(r, v.round));
  if ('round25' in v) return round25(num(r, v.round25));
  if ('hi' in v) {
    const [k, base = 0, mult = 1] = v.hi;
    return base + r.c.a.sliders[k] * mult;
  }
  if ('lo' in v) {
    const [k, base = 0, mult = 1] = v.lo;
    return base + (100 - r.c.a.sliders[k]) * mult;
  }
  if ('if' in v) return cond(r, v.if) ? num(r, v.then) : num(r, v.else);
  if ('int' in v) {
    const lo = num(r, v.int[0]);
    return r.c.rng.int(lo, num(r, v.int[1]));
  }
  throw new Error('unknown number expression');
}

export function cond(r: Run, v: Cond): boolean {
  if (typeof v === 'boolean') return v;
  if ('>' in v) return num(r, v['>'][0]) > num(r, v['>'][1]);
  if ('>=' in v) return num(r, v['>='][0]) >= num(r, v['>='][1]);
  if ('<' in v) return num(r, v['<'][0]) < num(r, v['<'][1]);
  if ('<=' in v) return num(r, v['<='][0]) <= num(r, v['<='][1]);
  if ('==' in v) return num(r, v['=='][0]) === num(r, v['=='][1]);
  if ('!=' in v) return num(r, v['!='][0]) !== num(r, v['!='][1]);
  if ('all' in v) return v.all.every((x) => cond(r, x));
  if ('any' in v) return v.any.some((x) => cond(r, x));
  if ('not' in v) return !cond(r, v.not);
  if ('quirk' in v) return r.c.has(v.quirk);
  if ('flag' in v) return r.c.f(v.flag) !== 0;
  if ('planHas' in v) return r.c.s.plan.includes(v.planHas);
  if ('activity' in v) return r.c.day_kind === v.activity;
  if ('archetype' in v) return r.c.a.archetype === v.archetype;
  if ('pendingInjury' in v) return r.c.pendingInjury;
  if ('var' in v) return Boolean(r.vars.get(v.var));
  if ('chance' in v) return r.c.rng.chance(num(r, v.chance));
  if ('canLift' in v) return canLift(r.c.a, num(r, v.canLift), r.c.rng);
  throw new Error('unknown condition');
}

function fill(r: Run, text: string): string {
  return text.replace(/\{([^}]*)\}/g, (_, k: string) => {
    if (k === 'n') return r.c.n;
    if (k === 'other' && r.c.other !== undefined) return r.c.other;
    if (k in PRONOUN_SET) return r.c[k as keyof typeof PRONOUN_SET];
    return String(r.vars.get(k));
  });
}
const PRONOUN_SET = { he: 1, He: 1, his: 1, His: 1, him: 1, himself: 1 };

export function str(r: Run, v: Str): string {
  if (typeof v === 'string') return fill(r, v);
  if ('join' in v) return v.join.map((x) => str(r, x)).join('');
  if ('if' in v) return cond(r, v.if) ? str(r, v.then) : v.else === undefined ? '' : str(r, v.else);
  if ('num' in v) return String(num(r, v.num));
  if ('var' in v) return String(r.vars.get(v.var));
  if ('injury' in v) return r.c.a.injury ?? v.injury;
  if ('pick' in v) return r.c.rng.pick(v.pick);
  if ('snippet' in v) return str(r, r.snippets[v.snippet]);
  throw new Error('unknown text expression');
}

function scene(r: Run, d: SceneData): SceneSpec {
  const out: SceneSpec = { kind: d.kind, location: d.location, caption: '' };
  if (d.pose !== undefined) out.pose = str(r, d.pose) as SceneSpec['pose'];
  if (d.emote !== undefined) out.emote = str(r, d.emote) as SceneSpec['emote'];
  if (d.cast) out.cast = [...d.cast];
  if (d.lift) out.lift = { kg: num(r, d.lift.kg), good: d.lift.good };
  out.caption = str(r, d.caption);
  return out;
}

function exec(r: Run, steps: Step[]): void {
  const { fx } = r.c;
  for (const s of steps) {
    if ('fx' in s) {
      switch (s.fx) {
        case 'energy':
        case 'mood':
        case 'money':
          fx[s.fx](num(r, s.n));
          break;
        case 'stat':
          fx.stat(s.k, num(r, s.n));
          break;
        case 'slider':
          fx.slider(s.k, num(r, s.n));
          break;
        case 'injure': {
          const days = num(r, s.days);
          fx.injure(days, str(r, s.part));
          break;
        }
        case 'heal':
          fx.heal(num(r, s.days));
          break;
        case 'rel':
          fx.rel(s.npc, num(r, s.n));
          break;
        case 'flag':
          fx.flag(s.k, s.v === undefined ? undefined : num(r, s.v));
          break;
        case 'bump':
          fx.bump(s.k, s.n === undefined ? undefined : num(r, s.n));
          break;
        case 'benchPr':
          r.c.a.benchPr = num(r, s.kg);
          break;
      }
    } else if ('let' in s) {
      if ('num' in s) r.vars.set(s.let, num(r, s.num));
      else if ('str' in s) r.vars.set(s.let, str(r, s.str));
      else r.vars.set(s.let, cond(r, s.cond));
    } else if ('if' in s) {
      exec(r, cond(r, s.if) ? s.then : (s.else ?? []));
    } else if ('tell' in s) {
      const t = s.tell;
      const out: Outcome = { text: str(r, t.text) };
      if (t.drama !== undefined) out.drama = t.drama;
      if (t.scene) out.scene = scene(r, t.scene);
      r.outcome = out;
    }
    if (r.outcome) return;
  }
}

function runner(id: string, steps: Step[], snippets: Record<string, Str>) {
  return (c: Ctx): Outcome => {
    const r: Run = { c, vars: new Map(), snippets };
    exec(r, steps);
    if (!r.outcome) throw new Error(`${id} ended without a tell`);
    return r.outcome;
  };
}

/** Turn a validated pack's shared storylets into their runtime form. */
export function compileShared(pack: Pack): SharedStorylet[] {
  const snippets = pack.snippets ?? {};
  const pure = (c: Ctx): Run => ({ c, vars: new Map(), snippets });
  return (pack.shared ?? []).map((d) => {
    const roles = Object.keys(d.roles) as [string, string];
    const when: Record<string, (c: Ctx) => boolean> = {};
    for (const r of roles) {
      const w = d.roles[r].when;
      when[r] = w === undefined ? () => true : (c) => cond(pure(c), w);
    }
    return {
      id: d.id,
      title: d.title,
      location: d.location,
      chance: d.chance ?? 0.35,
      cooldown: d.cooldown ?? 3,
      once: d.once ?? false,
      roles,
      when,
      options: d.options.map((o) => ({
        id: o.id,
        weight: Object.fromEntries(roles.map((r) => [r, (c: Ctx) => num(pure(c), o.weight[r])])),
        sides: Object.fromEntries(
          roles.map((r) => {
            const side = o.sides[r];
            return [r, { ...(side.driver ? { driver: side.driver } : {}), run: runner(`${d.id}.${o.id}.${r}`, side.steps, snippets) }];
          }),
        ),
      })),
    };
  });
}

export interface LoadedPacks {
  storylets: Storylet[];
  shared: SharedStorylet[];
  /** The packs in play, in order: base first, then by id. */
  packs: { id: string; version: number }[];
  /** Packs that were left out, and why. */
  rejected: { id: string; errors: string[] }[];
}

/**
 * Load several packs together. The first pack is the base; the others follow in id order, so the result does not depend on
 * install order. A pack that fails validation, repeats a pack id, or reuses a storylet id is left out whole.
 */
export function loadPacks(packs: unknown[], hooks: Record<string, Hook> = {}): LoadedPacks {
  const out: LoadedPacks = { storylets: [], shared: [], packs: [], rejected: [] };
  const [base, ...rest] = packs;
  const ordered = [base, ...rest.sort((a, b) => String(isObj(a) ? a.id : '').localeCompare(String(isObj(b) ? b.id : '')))];
  const seenIds = new Set<string>();
  for (const raw of ordered) {
    const id = isObj(raw) && typeof raw.id === 'string' ? raw.id : '?';
    const check = validatePack(raw, hooks);
    if (!check.ok) {
      out.rejected.push({ id, errors: check.errors });
      continue;
    }
    if (out.packs.some((p) => p.id === id)) {
      out.rejected.push({ id, errors: ['a pack with this id is already loaded'] });
      continue;
    }
    const pack = check.pack;
    const ids = [...pack.storylets.map((s) => s.id), ...(pack.shared ?? []).map((s) => s.id)];
    const clash = ids.filter((x) => seenIds.has(x));
    if (clash.length) {
      out.rejected.push({ id, errors: clash.map((x) => `storylet id "${x}" is already used by another pack`) });
      continue;
    }
    ids.forEach((x) => seenIds.add(x));
    out.storylets.push(...compilePack(pack, hooks));
    out.shared.push(...compileShared(pack));
    out.packs.push({ id: pack.id, version: pack.version });
  }
  return out;
}

/** Turn a validated pack into the storylets the engine plays. */
export function compilePack(pack: Pack, hooks: Record<string, Hook> = {}): Storylet[] {
  const snippets = pack.snippets ?? {};
  const pure = (c: Ctx): Run => ({ c, vars: new Map(), snippets });
  return pack.storylets.map((d) => {
    const st: Storylet = {
      id: d.id,
      title: d.title,
      location: d.location,
      options: d.options.map((o): Option => {
        const opt: Option = {
          id: o.id,
          weight: (c) => num(pure(c), o.weight),
          run: o.hook ? hooks[o.hook] : runner(`${d.id}.${o.id}`, o.steps ?? [], snippets),
        };
        if (o.driver) opt.driver = o.driver;
        return opt;
      }),
    };
    if (d.activities) st.activities = [...d.activities];
    if (d.calendar) st.calendar = true;
    if (d.priority) st.priority = true;
    if (d.once) st.once = true;
    if (d.cooldown !== undefined) st.cooldown = d.cooldown;
    if (d.when !== undefined) {
      const w = d.when;
      st.when = (c) => cond(pure(c), w);
    }
    if (d.weight !== undefined) {
      const w = d.weight;
      st.weight = (c) => num(pure(c), w);
    }
    return st;
  });
}
