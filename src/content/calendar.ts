// Calendar events: fixed Saturdays in the season. The athlete handles them by personality;
// the player's only lever is tuning sliders and the week's plan before they happen.
import { hi, round25, type Ctx, type Storylet } from '../sim/storylet';
import { runMeet } from '../sim/lifting';
import { prCallback } from './storylets';

export interface CalendarEvent {
  week: number;
  day: number;
  storylet: string;
  name: string;
  hint: string;
}

export const SEASON_WEEKS = 8;
export const SATURDAY = 5;

export const CALENDAR: CalendarEvent[] = [
  {
    week: 2,
    day: SATURDAY,
    storylet: 'cal-borrel',
    name: 'Office Borrel',
    hint: 'Sociability decides how late it gets. Discipline decides what Monday looks like.',
  },
  {
    week: 4,
    day: SATURDAY,
    storylet: 'cal-wedding',
    name: "Cousin Sanne's Wedding",
    hint: 'Ego shows up in the photos. Sociability shows up on the dance floor.',
  },
  {
    week: 6,
    day: SATURDAY,
    storylet: 'cal-5k',
    name: 'Charity 5K',
    hint: 'Ego sprints the first 400 m. Discipline paces. Endurance finishes.',
  },
  {
    week: 8,
    day: SATURDAY,
    storylet: 'cal-bench-open',
    name: 'Lowlands Bench Open',
    hint: 'Recklessness and Ego pick the attempts. Arrive rested: energy and mood count on the day.',
  },
];

export const calendarFor = (week: number, day: number) => CALENDAR.find((e) => e.week === week && e.day === day);
export const nextEvent = (week: number) => CALENDAR.find((e) => e.week >= week);

const legsCallback = (c: Ctx): string =>
  c.f('legsSkipped') >= 2 ? ` Aunt Ria asked, in front of everyone, why ${c.his} legs look "like a flamingo's."` : '';

export const CALENDAR_STORYLETS: Storylet[] = [
  {
    id: 'cal-borrel',
    title: 'Office Borrel',
    location: 'party',
    calendar: true,
    options: [
      {
        id: 'legend',
        driver: 'sociability',
        weight: hi('sociability', 5),
        run: (c) => {
          c.fx.mood(10);
          c.fx.energy(-15);
          c.fx.money(-15);
          return {
            text: `At the office borrel, ${c.n} arm-wrestled the CFO, won, and became instantly less popular with the CFO. Everyone else loves ${c.him}.`,
            drama: 5,
            scene: { kind: 'card', location: 'party', pose: 'flex', emote: 'music', caption: 'Arm-wrestled the CFO. Won. Career: unclear.' },
          };
        },
      },
      {
        id: 'flex',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          c.fx.mood(5);
          c.fx.slider('ego', 2);
          return {
            text: `At the office borrel, someone asked if ${c.n} "works out." ${c.He} said "a bit" and took off ${c.his} hoodie. HR has been informed, gently.`,
            drama: 5,
            scene: { kind: 'card', location: 'party', pose: 'flex', emote: 'star', caption: '"Do you work out?" "A bit." *removes hoodie*' },
          };
        },
      },
      {
        id: 'early',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.mood(-2);
          c.fx.energy(5);
          return {
            text: `${c.n} went to the office borrel, drank sparkling water, and left at 19:30 to "meal prep." ${c.He} has been nicknamed "Tupperware."`,
            drama: 3,
            scene: { kind: 'card', location: 'party', emote: 'sweat', caption: 'Sparkling water. Left at 19:30. New nickname: "Tupperware."' },
          };
        },
      },
    ],
  },
  {
    id: 'cal-wedding',
    title: "Cousin Sanne's Wedding",
    location: 'party',
    calendar: true,
    options: [
      {
        id: 'dance',
        driver: 'sociability',
        weight: hi('sociability', 5),
        run: (c) => {
          c.fx.mood(12);
          c.fx.energy(-10);
          return {
            text: `At Cousin Sanne's wedding, ${c.n} owned the dance floor and lifted the groom over ${c.his} head during "Seven Nation Army." The groom did not consent.${legsCallback(c)}${prCallback(c)}`,
            drama: 6,
            scene: { kind: 'card', location: 'party', pose: 'flex', emote: 'music', caption: `${c.He} lifted the groom over ${c.his} head. The groom did not consent.` },
          };
        },
      },
      {
        id: 'photos',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          c.fx.mood(c.f('legsSkipped') >= 2 ? -6 : 4);
          return {
            text: `${c.n} flexed in every wedding photo, including the one with Grandma. The photographer has asked for "one normal one."${legsCallback(c)}${prCallback(c)}`,
            drama: 6,
            scene: { kind: 'card', location: 'party', pose: 'flex', emote: 'star', caption: 'Flexed in every photo. Including the one with Grandma.' },
          };
        },
      },
      {
        id: 'tupperware',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          c.fx.mood(-3);
          return {
            text: `${c.n} brought ${c.his} own Tupperware to the wedding buffet. Chicken and rice. At a wedding. The bride saw.${legsCallback(c)}${prCallback(c)}`,
            drama: 5,
            scene: { kind: 'card', location: 'party', emote: 'sweat', caption: `Brought ${c.his} own Tupperware to the wedding buffet. The bride saw.` },
          };
        },
      },
    ],
  },
  {
    id: 'cal-5k',
    title: 'Charity 5K',
    location: 'park',
    calendar: true,
    options: [
      {
        id: 'sprint',
        driver: 'ego',
        weight: hi('ego', 5),
        run: (c) => {
          const minutes = Math.round(38 - c.a.stats.endurance * 0.15 + c.rng.int(0, 4));
          c.fx.mood(-2);
          c.fx.energy(-15);
          const date = c.f('dating') ? ` ${c.His} date finished nine minutes ahead of ${c.him} and waited with a banana.` : '';
          return {
            text: `${c.n} sprinted the first 400 m to lead the charity 5K. ${c.He} then walked the remaining 4.6 km behind a man pushing a pram. Finished in ${minutes}:00.${date}`,
            drama: 6,
            scene: { kind: 'card', location: 'park', pose: 'run', emote: 'skull', caption: `Led for 400 m. Lost to a pram. ${minutes} minutes.` },
          };
        },
      },
      {
        id: 'pace',
        driver: 'discipline',
        weight: hi('discipline', 5),
        run: (c) => {
          const minutes = Math.round(33 - c.a.stats.endurance * 0.2 + c.rng.int(0, 3));
          c.fx.mood(10);
          c.fx.energy(-10);
          c.fx.stat('endurance', 1);
          const date = c.f('dating') ? ` ${c.His} date ran next to ${c.him} the whole way. Disgusting. Adorable.` : '';
          return {
            text: `${c.n} paced the charity 5K, finished in ${minutes} minutes, and raised €80 for the animal shelter. A dog licked ${c.him}. Best day of the season.${date}`,
            drama: 4,
            scene: { kind: 'card', location: 'park', pose: 'run', emote: 'love', caption: `${minutes} minutes. €80 for the shelter. A dog licked ${c.him}.` },
          };
        },
      },
      {
        id: 'social-run',
        driver: 'sociability',
        weight: hi('sociability', 0, 0.8),
        run: (c) => {
          c.fx.mood(8);
          c.fx.energy(-8);
          return {
            text: `${c.n} ran the charity 5K talking the entire way and now has four new friends and a running club invitation ${c.he} will never accept.`,
            drama: 3,
          };
        },
      },
    ],
  },
  {
    id: 'cal-bench-open',
    title: 'Lowlands Bench Open',
    location: 'stage',
    calendar: true,
    options: [
      {
        id: 'compete',
        driver: 'recklessness',
        weight: () => 1,
        run: (c) => {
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
          const jensBeat = jensBest !== null ? (jensBest > meet.best ? ` Jens beat ${c.him}. Jens did a burpee after every attempt.` : ` Jens benched ${jensBest} kg and did a burpee after every attempt.`) : '';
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
        },
      },
    ],
  },
];

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
