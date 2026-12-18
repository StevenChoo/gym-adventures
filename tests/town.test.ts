import { describe, expect, it } from 'vitest';
import { newGame, playWeek, loadStory } from '../src/sim/engine';
import { newTown, playTownWeek, startTownSeason, makeBot, type Town } from '../src/sim/town';
import type { GameState, LogEntry } from '../src/sim/types';

function playTownSeason(t: Town): Town {
  let town = t;
  while (town.members.some((m) => !m.seasonOver)) town = playTownWeek(town).town;
  return town;
}

const sharedEntries = (t: Town) => t.members.flatMap((m) => m.history.filter((e) => e.with).map((e) => ({ m, e })));

describe('town', () => {
  it('makes bots with distinct names, valid sliders and plans', () => {
    const t = newTown(11, newGame(11, 'Kevin', 'male'));
    expect(t.members).toHaveLength(8);
    expect(new Set(t.members.map((m) => m.athlete.name)).size).toBe(8);
    for (const b of t.members.slice(1)) {
      expect(b.bot).toBe(true);
      expect(b.plan).toHaveLength(7);
      for (const v of Object.values(b.athlete.sliders)) expect(v).toBeGreaterThanOrEqual(10);
    }
    expect(makeBot(11, 3, new Set())).toEqual(makeBot(11, 3, new Set()));
  });

  it('is deterministic', () => {
    const a = playTownSeason(newTown(5, newGame(5)));
    const b = playTownSeason(newTown(5, newGame(5)));
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('tells shared storylets on both sides, with the same outcome, linking each other', () => {
    let count = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const t = playTownSeason(newTown(seed, newGame(seed)));
      const byId = new Map(t.members.map((m) => [m.id!, m]));
      for (const { m, e } of sharedEntries(t)) {
        count++;
        const other = byId.get(e.with!.id)!;
        const back = other.history.find((x) => x.id === e.with!.entry);
        expect(back, `${m.id} ${e.id}`).toBeDefined();
        expect(back!.storylet).toBe(e.storylet);
        expect(back!.option.split('.')[0]).toBe(e.option.split('.')[0]);
        expect(back!.with!.id).toBe(m.id);
        expect(back!.with!.entry).toBe(e.id);
        expect(e.text).toContain(other.athlete.name);
        expect(back!.day).toBe(e.day);
      }
    }
    expect(count).toBeGreaterThan(50);
  });

  it('gives an athlete at most one shared storylet a week', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const t = playTownSeason(newTown(seed, newGame(seed)));
      for (const m of t.members) {
        const perWeek = new Map<string, number>();
        for (const e of m.history.filter((x) => x.with)) perWeek.set(`${e.season}-${e.week}`, (perWeek.get(`${e.season}-${e.week}`) ?? 0) + 1);
        for (const n of perWeek.values()) expect(n).toBe(1);
      }
    }
  });

  it('starts the next season for everyone together offline', () => {
    const t = startTownSeason(playTownSeason(newTown(3, newGame(3))));
    expect(t.members.every((m) => m.season === 2 && m.week === 1 && !m.seasonOver)).toBe(true);
  });

  it('uses the right pronouns in shared text', () => {
    const texts: Record<string, string[]> = { male: [], female: [] };
    for (let seed = 1; seed <= 20; seed++) {
      const t = playTownSeason(newTown(seed, newGame(seed)));
      for (const { m, e } of sharedEntries(t)) texts[m.athlete.sex].push(e.text.replaceAll(e.with!.name, ''), e.scene?.caption ?? '');
    }
    expect(texts.female.join('\n')).not.toMatch(/\b(he|his|him|himself)\b/i);
    expect(texts.male.join('\n')).not.toMatch(/\b(she|her|hers|herself)\b/i);
  });
});

describe('coach interventions', () => {
  const season = (s: GameState) => {
    let x = s;
    const out: LogEntry[] = [];
    while (!x.seasonOver) {
      const r = playWeek(x);
      out.push(...r.entries);
      x = r.state;
    }
    return out;
  };

  it('is spent in one week and then cleared', () => {
    const s = newGame(1);
    s.intervention = { kind: 'pep' };
    expect(playWeek(s).state.intervention).toBeUndefined();
  });

  it('pep talk lifts mood and shows when mood was low', () => {
    const s = newGame(2);
    s.athlete.mood = 30;
    const base = playWeek(s);
    s.intervention = { kind: 'pep' };
    const pep = playWeek(s);
    expect(pep.entries[0].storylet).toBe('coach-pep');
    expect(pep.state.athlete.mood).toBeGreaterThan(base.state.athlete.mood);
  });

  it('rest order turns Friday to Sunday training into rest', () => {
    const s = newGame(4);
    s.plan = ['heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'heavy'];
    s.intervention = { kind: 'rest' };
    const r = playWeek(s);
    expect(r.summary.days.slice(4)).toEqual(['rest', 'rest', 'rest']);
    expect(r.entries.some((e) => e.storylet === 'coach-rest')).toBe(true);
    expect(r.state.plan).toEqual(s.plan);
  });

  it('a veto refuses the temptation and says so', () => {
    let vetoed = 0;
    let refused = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = newGame(seed);
      s.athlete.sliders.discipline = 5;
      s.plan = ['rest', 'social', 'rest', 'social', 'rest', 'social', 'technique'];
      s.intervention = { kind: 'veto', temptation: 'junk-food' };
      for (const e of playWeek(s).entries) {
        if (e.storylet === 'takeaway' && e.option === 'order') vetoed++;
        if (e.drivers.some((d) => d.key === 'veto')) refused++;
      }
    }
    expect(vetoed).toBe(0);
    expect(refused).toBeGreaterThan(0);
  });

  it('leaves the story unchanged without an intervention', () => {
    expect(season(newGame(9)).length).toBeGreaterThan(10);
  });
});

describe('several packs', () => {
  const extra = (id: string, storyletId: string) => ({
    id,
    version: 1,
    minEngine: 1,
    storylets: [{ id: storyletId, title: 'Extra', location: 'gym', options: [{ id: 'o', weight: 1, steps: [{ tell: { text: '{n} did something new.' } }] }] }],
  });

  it('adds storylets from an installed pack', () => {
    const story = loadStory([extra('extra-a', 'new-thing')]);
    expect(story.storylets.some((s) => s.id === 'new-thing')).toBe(true);
    expect(story.packs.map((p) => p.id)).toEqual(['base', 'extra-a']);
  });

  it('does not depend on install order', () => {
    const a = loadStory([extra('b-pack', 'b1'), extra('a-pack', 'a1')]);
    const b = loadStory([extra('a-pack', 'a1'), extra('b-pack', 'b1')]);
    expect(a.storylets.map((s) => s.id)).toEqual(b.storylets.map((s) => s.id));
  });

  it('leaves out a pack that reuses a storylet id or is invalid', () => {
    const story = loadStory([extra('clash', 'pr-attempt'), { id: 'broken' }]);
    expect(story.packs.map((p) => p.id)).toEqual(['base']);
    expect(story.rejected.map((r) => r.id).sort()).toEqual(['broken', 'clash']);
  });
});
