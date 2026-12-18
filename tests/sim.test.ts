import { describe, expect, it } from 'vitest';
import { ALL_STORYLETS, newGame, playWeek, pickHighlights, startNextSeason } from '../src/sim/engine';
import type { GameState, Sliders } from '../src/sim/types';

function playSeason(s: GameState): GameState {
  let state = s;
  while (!state.seasonOver) state = playWeek(state).state;
  return state;
}

function withSliders(seed: number, sliders: Partial<Sliders>): GameState {
  const s = newGame(seed);
  Object.assign(s.athlete.sliders, sliders);
  return s;
}

describe('simulation', () => {
  it('is deterministic for the same state', () => {
    const a = playSeason(newGame(42));
    const b = playSeason(newGame(42));
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('does not mutate its input', () => {
    const s = newGame(7);
    const before = JSON.stringify(s);
    playWeek(s);
    expect(JSON.stringify(s)).toEqual(before);
  });

  it('runs an 8-week season that ends in the Bench Open', () => {
    const s = playSeason(newGame(1));
    expect(s.seasonOver).toBe(true);
    expect(s.weeks).toHaveLength(8);
    const meet = s.history.find((e) => e.storylet === 'cal-bench-open');
    expect(meet?.scene?.attempts).toHaveLength(3);
    expect(s.results).toHaveLength(1);
  });

  it('produces at least one and at most eight entries every week', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = playSeason(newGame(seed));
      for (const w of s.weeks) {
        const n = s.history.filter((e) => e.week === w.week).length;
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(8);
      }
    }
  });

  it('lets sliders change what happens: same seeds, different personality, different stories', () => {
    let differentOptions = 0;
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const humble = playSeason(withSliders(seed, { ego: 10, discipline: 90, recklessness: 10, sociability: 20 }));
      const wild = playSeason(withSliders(seed, { ego: 90, discipline: 10, recklessness: 90, sociability: 90 }));
      const pick = (s: GameState) => s.history.map((e) => `${e.storylet}:${e.option}`);
      const h = new Set(pick(humble));
      for (const x of pick(wild)) {
        total++;
        if (!h.has(x)) differentOptions++;
      }
    }
    expect(differentOptions / total).toBeGreaterThan(0.4);
  });

  it('explains choices: almost every entry with options carries a driver', () => {
    const s = playSeason(newGame(3));
    const multi = s.history.filter((e) => (ALL_STORYLETS.find((st) => st.id === e.storylet)?.options.length ?? 0) > 1);
    expect(multi.every((e) => e.drivers.length > 0)).toBe(true);
  });

  it('fires most storylets across many seasons', () => {
    const fired = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      const r = (n: number) => ((seed * n) % 100);
      const s = playSeason(withSliders(seed, { ego: r(37), discipline: r(53), recklessness: r(71), sociability: r(89) }));
      s.history.forEach((e) => fired.add(e.storylet));
    }
    const missing = ALL_STORYLETS.map((s) => s.id).filter((id) => !fired.has(id));
    expect(missing.length / ALL_STORYLETS.length).toBeLessThan(0.15);
  });

  it('starts a next season with flags cleared and history kept', () => {
    const s = startNextSeason(playSeason(newGame(5)));
    expect(s.season).toBe(2);
    expect(s.week).toBe(1);
    expect(s.flags).toEqual({});
    expect(s.history.length).toBeGreaterThan(0);
    expect(playSeason(s).results).toHaveLength(2);
  });

  it('picks at most two highlights per week, always including the meet', () => {
    const s = playSeason(newGame(9));
    const last = s.history.filter((e) => e.week === 8);
    const hl = pickHighlights(last);
    expect(hl.length).toBeLessThanOrEqual(2);
    expect(hl.some((e) => e.scene?.kind === 'competition')).toBe(true);
  });
});

describe('pronouns', () => {
  const texts = (sex: 'male' | 'female') => {
    const out: string[] = [];
    for (let seed = 1; seed <= 60; seed++) {
      let s = newGame(seed, 'Alex', sex);
      const r = (n: number) => (seed * n) % 100;
      Object.assign(s.athlete.sliders, { ego: r(37), discipline: r(53), recklessness: r(71), sociability: r(89) });
      while (!s.seasonOver) s = playWeek(s).state;
      for (const e of s.history) out.push(e.text, e.scene?.caption ?? '');
    }
    return out.join('\n');
  };

  it('uses only she/her for a female athlete', () => {
    expect(texts('female')).not.toMatch(/\b(he|his|him|himself)\b/i);
  });

  it('uses only he/his for a male athlete', () => {
    expect(texts('male')).not.toMatch(/\b(she|her|hers|herself)\b/i);
  });
});
