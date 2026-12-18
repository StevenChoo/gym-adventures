// One interface over the two ways to play: an offline town in the browser, or the online town on the server.
import { loadStory, newGame, pickHighlights } from '../sim/engine';
import type { LoadedPacks } from '../sim/pack';
import { newTown, playTownWeek, startTownSeason, type Town } from '../sim/town';
import type { Activity, GameState, Intervention, LogEntry, Sex, Sliders } from '../sim/types';
import { api, ApiError } from '../net/api';
import { townMember, type MeView, type PackInfo, type TownMember, type VisitResponse } from '../net/protocol';
import { offlineSave, save, type OfflineSave, type OnlineSave } from './save';

export interface PlayButton {
  label: string;
  disabled: boolean;
}

export interface PlayResult {
  entries: LogEntry[];
  intro?: string;
  /** Story key of the week just played, to highlight it in the Story tab. */
  week?: string;
}

export interface Patch {
  plan?: Activity[];
  sliders?: Sliders;
  intervention?: Intervention | null;
}

export interface Session {
  readonly mode: 'offline' | 'online';
  me(): GameState;
  button(now: number): PlayButton;
  play(): Promise<PlayResult>;
  update(p: Patch): void;
  town(): Promise<TownMember[]>;
  visit(id: string): Promise<VisitResponse>;
}

const ME = 'you';
const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

// ── Offline ───────────────────────────────────────────────────────────────

export class OfflineSession implements Session {
  readonly mode = 'offline' as const;
  private story: LoadedPacks;

  constructor(public data: OfflineSave) {
    this.story = loadStory(data.packs);
  }

  static create(name: string, sex: Sex): OfflineSession {
    const player = { ...newGame(randomSeed(), name, sex), id: ME };
    const s = new OfflineSession(offlineSave(newTown(randomSeed(), player)));
    s.persist();
    return s;
  }

  get packs(): LoadedPacks {
    return this.story;
  }

  private persist(): void {
    save(this.data);
  }

  me(): GameState {
    return this.data.town.members.find((m) => m.id === ME)!;
  }

  private setTown(t: Town): void {
    this.data = { ...this.data, town: t };
    this.persist();
  }

  button(): PlayButton {
    const s = this.me();
    return { label: s.seasonOver ? `START SEASON ${s.season + 1} ▶` : `PLAY WEEK ${s.week} ▶`, disabled: false };
  }

  async play(): Promise<PlayResult> {
    const s = this.me();
    if (s.seasonOver) {
      this.setTown(startTownSeason(this.data.town));
      return { entries: [] };
    }
    const res = playTownWeek(this.data.town, { storyFor: () => this.story, shared: this.story.shared });
    this.setTown(res.town);
    const mine = res.results[ME];
    return { entries: pickHighlights(mine.entries), intro: `WEEK ${mine.summary.week}`, week: `${mine.summary.season}-${mine.summary.week}` };
  }

  /** Development: play the rest of the season without highlights. */
  simSeason(): void {
    let t = this.data.town;
    while (!t.members.find((m) => m.id === ME)!.seasonOver) t = playTownWeek(t, { storyFor: () => this.story, shared: this.story.shared }).town;
    this.setTown(t);
  }

  update(p: Patch): void {
    const members = this.data.town.members.map((m) => {
      if (m.id !== ME) return m;
      const next: GameState = { ...m, athlete: { ...m.athlete } };
      if (p.plan) next.plan = p.plan;
      if (p.sliders) next.athlete.sliders = p.sliders;
      if (p.intervention !== undefined) {
        if (p.intervention) next.intervention = p.intervention;
        else delete next.intervention;
      }
      return next;
    });
    this.setTown({ ...this.data.town, members });
  }

  async town(): Promise<TownMember[]> {
    return this.data.town.members.map((m) => townMember(m));
  }

  async visit(id: string): Promise<VisitResponse> {
    const m = this.data.town.members.find((x) => x.id === id);
    if (!m) throw new ApiError(404, 'No such athlete in this town.');
    return { member: townMember(m), weeks: m.weeks, history: m.history };
  }

  /** Story packs the server publishes, for an offline player to install. */
  async available(): Promise<PackInfo[]> {
    return (await api.packs()).packs;
  }

  async install(info: PackInfo): Promise<string[]> {
    const pack = await api.pack(info);
    const others = this.data.packs.filter((p) => (p as { id?: string }).id !== info.id);
    const trial = loadStory([...others, pack]);
    const rejected = trial.rejected.find((r) => r.id === info.id);
    if (rejected) return rejected.errors;
    this.data = { ...this.data, packs: [...others, pack] };
    this.story = trial;
    this.persist();
    return [];
  }

  /** A copy of the whole offline save, for the private link. */
  async exportCopy(): Promise<string> {
    return packText(JSON.stringify(this.data));
  }
}

// ── Online ────────────────────────────────────────────────────────────────

export class OnlineSession implements Session {
  readonly mode = 'online' as const;
  private pending: Patch = {};
  private timer: ReturnType<typeof setTimeout> | undefined;
  onChange: () => void = () => {};
  onError: (msg: string) => void = () => {};

  constructor(
    public data: OnlineSave,
    public view: MeView,
  ) {}

  static async create(sex: Sex): Promise<OnlineSession> {
    const res = await api.create(sex);
    const data: OnlineSave = { version: 2, mode: 'online', token: res.token, seen: res.me.state.history.map((e) => e.id) };
    save(data);
    return new OnlineSession(data, res.me);
  }

  static async resume(data: OnlineSave): Promise<OnlineSession> {
    return new OnlineSession(data, await api.me(data.token));
  }

  me(): GameState {
    return this.view.state;
  }

  async refresh(): Promise<void> {
    this.view = await api.me(this.data.token);
  }

  button(now: number): PlayButton {
    if (this.view.status === 'preseason') return { label: `PRE-SEASON WEEK ${this.view.state.week} ▶`, disabled: false };
    return { label: `NEXT WEEK IN ${countdown(Date.parse(this.view.nextTick) - now)}`, disabled: true };
  }

  async play(): Promise<PlayResult> {
    await this.flush();
    const res = await api.preseason(this.data.token);
    this.view = res.me;
    this.markSeen(res.entries.map((e) => e.id));
    const w = res.entries[0];
    return { entries: pickHighlights(res.entries), intro: w ? `PRE-SEASON WEEK ${w.week}` : undefined, week: w ? `${w.season}-${w.week}` : undefined };
  }

  /** Highlights released since this browser last looked. */
  unseen(): LogEntry[] {
    const seen = new Set(this.data.seen);
    return this.view.state.history.filter((e) => !seen.has(e.id));
  }

  markSeen(ids: string[]): void {
    const all = new Set([...this.data.seen, ...ids]);
    // Keep the list bounded: only ids still in the athlete's history matter.
    const live = new Set(this.view.state.history.map((e) => e.id));
    this.data = { ...this.data, seen: [...all].filter((id) => live.has(id)) };
    save(this.data);
  }

  update(p: Patch): void {
    // Show the change at once; send it after a short pause, so dragging a slider is one request.
    const s = this.view.state;
    if (p.plan) s.plan = p.plan;
    if (p.sliders) s.athlete.sliders = p.sliders;
    if (p.intervention !== undefined) {
      if (p.intervention) s.intervention = p.intervention;
      else delete s.intervention;
    }
    this.pending = { ...this.pending, ...p };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), 700);
  }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (Object.keys(this.pending).length === 0) return;
    this.pending = {};
    const s = this.view.state;
    try {
      this.view = await api.plan(this.data.token, { plan: s.plan, sliders: s.athlete.sliders, intervention: s.intervention ?? null });
      this.onChange();
    } catch (e) {
      this.onError((e as Error).message);
    }
  }

  async town(): Promise<TownMember[]> {
    return (await api.town(this.data.token)).members;
  }

  async visit(id: string): Promise<VisitResponse> {
    return api.visit(this.data.token, id);
  }

  shareLink(): string {
    return `${location.origin}${location.pathname}#play=${this.data.token}`;
  }

  async resetLink(): Promise<void> {
    const res = await api.resetToken(this.data.token);
    this.data = { ...this.data, token: res.token };
    save(this.data);
  }
}

export function countdown(ms: number): string {
  if (ms <= 0) return 'A MOMENT';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}D ${h}H`;
  if (h > 0) return `${h}H ${m % 60}M`;
  return `${Math.max(1, m)}M`;
}

// ── Copy links for offline saves: deflate + base64url, so a town fits in a link. ──

export async function packText(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function unpackText(b64: string): Promise<string> {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}
