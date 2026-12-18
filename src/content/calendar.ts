// Calendar events: fixed Saturdays in the season. Their storylets live in the base pack. The athlete handles them by personality;
// the player's only lever is tuning sliders and the week's plan before they happen.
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

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
