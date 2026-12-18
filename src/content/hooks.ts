// Engine hooks: story logic that the pack vocabulary cannot express. A pack names a hook; it never carries code.
import { round25, type Ctx, type Outcome } from '../sim/storylet';
import { runMeet } from '../sim/lifting';
import type { Hook } from '../sim/pack';
import { ordinal } from './calendar';

/** The Lowlands Bench Open: three attempts against a fixed field, and Jens if he entered. */
function benchOpen(c: Ctx): Outcome {
  const rivalryBonus = c.f('rivalry') >= 3 ? 0.02 : 0;
  const nuclear = c.f('nuclearFinished') ? -0.03 : 0;
  const jensBest = c.f('jensEntered') ? round25(117.5 - c.s.relations.jens * 1.5 + c.rng.int(0, 3) * 2.5) : null;
  const meet = runMeet(c.a, c.rng, rivalryBonus + nuclear, jensBest);
  const good = meet.attempts.filter((a) => a.good).length;
  if (meet.best > c.a.benchPr) c.a.benchPr = meet.best;
  c.fx.mood(meet.place <= 3 ? 15 : good === 0 ? -15 : 0);
  c.fx.flag('meetPlace', meet.place);
  c.fx.flag('meetBest', meet.best);
  c.fx.flag('meetField', meet.field.length + 1);
  const attempts = meet.attempts.map((a) => `${a.kg}${a.good ? ' ✓' : ' ✗'}`).join(', ');
  const jensBeat =
    jensBest !== null
      ? jensBest > meet.best
        ? ` Jens beat ${c.him}. Jens did a burpee after every attempt.`
        : ` Jens benched ${jensBest} kg and did a burpee after every attempt.`
      : '';
  const result =
    meet.best === 0
      ? `${c.n} bombed out: no good lifts.`
      : meet.place === 1
        ? `${c.n} WON with ${meet.best} kg.`
        : `${c.n} finished ${ordinal(meet.place)} of ${meet.field.length + 1} with ${meet.best} kg.`;
  return {
    text: `Lowlands Bench Open. Attempts: ${attempts}. ${result}${jensBeat}`,
    drama: 10,
    scene: {
      kind: 'competition',
      location: 'stage',
      caption: meet.best === 0 ? 'Bombed out. Three red lights. Three times.' : `${ordinal(meet.place).toUpperCase()} PLACE · ${meet.best} KG`,
      attempts: meet.attempts,
      place: meet.place,
      fieldSize: meet.field.length + 1,
      cast: jensBest !== null ? ['jens'] : undefined,
    },
    drivers: [{ kind: 'slider', key: 'ego', label: `Ego ${Math.round(c.a.sliders.ego)}` }],
  };
}

export const HOOKS: Record<string, Hook> = { 'bench-open': benchOpen };
