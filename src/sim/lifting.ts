// Bench press model: what the athlete can lift today, and how a meet plays out.
import type { Rng } from './rng';
import type { Athlete, LiftAttempt } from './types';
import { round25 } from './storylet';

/** True one-rep max on a perfect day. */
export function trueMax(a: Athlete): number {
  return 70 + a.stats.strength * 1.0 + a.stats.technique * 0.25 + a.stats.endurance * 0.05;
}

/** How good today is, roughly 0.85..1.05. */
export function dayForm(a: Athlete, rng: Rng, bonus = 0): number {
  const energy = a.energy < 25 ? -0.08 : a.energy < 45 ? -0.03 : 0.01;
  const mood = (a.mood - 55) / 1000;
  const injury = a.injuryDays > 0 ? -0.1 : 0;
  const noise = (rng.next() - 0.5) * 0.04;
  return 1 + energy + mood + injury + noise + bonus;
}

export function canLift(a: Athlete, kg: number, rng: Rng, bonus = 0): boolean {
  return kg <= trueMax(a) * dayForm(a, rng, bonus);
}

export interface MeetResult {
  attempts: LiftAttempt[];
  best: number;
  place: number;
  field: { name: string; best: number }[];
}

export const BASE_FIELD = [
  { name: 'Big Henk', best: 147.5 },
  { name: 'Tiny Theo', best: 137.5 },
  { name: 'Fatima', best: 132.5 },
  { name: 'Silent Bas', best: 127.5 },
  { name: 'Mo', best: 122.5 },
  { name: 'Ruud (age 61)', best: 115 },
];

/** Openers are picked by personality: Recklessness and Ego aim high. */
export function planAttempts(a: Athlete): number[] {
  const est = trueMax(a);
  const opener = round25(est * (0.85 + a.sliders.recklessness * 0.0006 + a.sliders.ego * 0.0003));
  const second = opener + (a.sliders.ego > 60 ? 7.5 : 5);
  const third = second + (a.sliders.recklessness > 60 ? 7.5 : 2.5);
  return [opener, second, third];
}

export function runMeet(a: Athlete, rng: Rng, bonus: number, jensBest: number | null): MeetResult {
  const planned = planAttempts(a);
  const attempts: LiftAttempt[] = [];
  let best = 0;
  for (let i = 0; i < 3; i++) {
    // A missed attempt is usually repeated, not raised.
    const kg = i > 0 && !attempts[i - 1].good ? attempts[i - 1].kg : Math.max(planned[i], best + 2.5);
    const good = canLift(a, kg, rng, bonus);
    attempts.push({ kg, good });
    if (good) best = Math.max(best, kg);
  }
  const field = [...BASE_FIELD];
  if (jensBest !== null) field.push({ name: 'Jens (CrossFit)', best: jensBest });
  const place = 1 + field.filter((f) => f.best > best).length;
  return { attempts, best, place, field };
}
