// DOM panels around the game canvas: the plan, the story log, the athlete sheet.
import { ACTIVITIES, SLIDER_KEYS, type Activity, type GameState, type LogEntry, type SliderKey } from '../sim/types';
import { DAY_NAMES } from '../sim/engine';
import { QUIRKS, SLIDER_LABEL } from '../sim/storylet';
import { CALENDAR, SATURDAY, calendarFor, nextEvent, ordinal } from '../content/calendar';

export const ACTIVITY_META: Record<Activity, { icon: string; label: string; hint: string }> = {
  heavy: { icon: '🏋️', label: 'Heavy', hint: 'Big strength gains. Costs energy. Injury risk grows with Recklessness and fatigue.' },
  technique: { icon: '🎯', label: 'Technique', hint: 'Technique and a little strength. Light on energy.' },
  cardio: { icon: '🏃', label: 'Cardio', hint: 'Endurance. He will complain.' },
  rest: { icon: '😴', label: 'Rest', hint: 'Restores energy and heals injuries.' },
  mealprep: { icon: '🥗', label: 'Meal prep', hint: 'One day of prep makes the whole week\'s training 15% better and avoids takeaway costs.' },
  social: { icon: '🎉', label: 'Social', hint: 'Mood up, energy and money down. Where stories happen.' },
};

const SLIDER_ENDS: Record<SliderKey, [string, string]> = {
  ego: ['Humble', 'Main character'],
  discipline: ['Chaos', 'Spreadsheet'],
  recklessness: ['Careful', 'Send it'],
  sociability: ['Hermit', 'Life of the party'],
};

const DELTA_LABEL: Record<string, string> = {
  energy: 'Energy',
  mood: 'Mood',
  money: '€',
  strength: 'STR',
  endurance: 'END',
  technique: 'TEC',
  injuryDays: 'Injury days',
  ego: 'Ego',
  discipline: 'Discipline',
  recklessness: 'Recklessness',
  sociability: 'Sociability',
  jens: 'Jens',
  dennis: 'Dennis',
  curlguy: 'Curl Guy',
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function deltaChips(d: Record<string, number>, keys?: string[]): string {
  return Object.entries(d)
    .filter(([k, v]) => v !== 0 && DELTA_LABEL[k] && (!keys || keys.includes(k)))
    .map(([k, v]) => {
      const val = Math.abs(v) < 1 && k !== 'money' ? v.toFixed(1) : Math.round(v).toString();
      const sign = v > 0 ? '+' : '';
      const good = k === 'injuryDays' ? v < 0 : v > 0;
      return `<span class="chip ${good ? 'up' : 'down'}">${DELTA_LABEL[k]} ${sign}${val}</span>`;
    })
    .join('');
}

function bar(label: string, value: number, max: number, cls: string, text?: string): string {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="bar ${cls}"><span class="bar-label">${label}</span><span class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></span><span class="bar-value">${text ?? Math.round(value)}</span></div>`;
}

export function renderBars(el: HTMLElement, s: GameState): void {
  const a = s.athlete;
  el.innerHTML = [
    bar('Energy', a.energy, 100, 'energy'),
    bar('Mood', a.mood, 100, 'mood'),
    bar('Money', Math.max(0, a.money), 400, 'money', `€${Math.round(a.money)}`),
    a.injuryDays > 0 ? `<div class="injury">🩹 Injured ${esc(a.injury ?? '')}: ${a.injuryDays} days</div>` : '',
  ].join('');
}

export function renderPlan(el: HTMLElement, s: GameState): void {
  const days = s.plan
    .map((act, i) => {
      const cal = calendarFor(s.week, i);
      if (cal && !s.seasonOver) {
        return `<div class="day event"><span class="day-name">${DAY_NAMES[i]}</span><span class="day-icon">🎟️</span><span class="day-label">${esc(cal.name)}</span></div>`;
      }
      const opts = ACTIVITIES.map((x) => `<option value="${x}" ${x === act ? 'selected' : ''}>${ACTIVITY_META[x].icon} ${ACTIVITY_META[x].label}</option>`).join('');
      return `<label class="day"><span class="day-name">${DAY_NAMES[i]}</span><span class="day-icon">${ACTIVITY_META[act].icon}</span><span class="day-label">${ACTIVITY_META[act].label}</span><select data-day="${i}" aria-label="${DAY_NAMES[i]}">${opts}</select></label>`;
    })
    .join('');
  const prep = s.plan.some((d, i) => d === 'mealprep' && !(calendarFor(s.week, i) && i === SATURDAY));
  const sliders = SLIDER_KEYS.map(
    (k) => `<div class="slider">
      <div class="slider-head"><span>${SLIDER_LABEL[k]}</span><output id="out-${k}">${Math.round(s.athlete.sliders[k])}</output></div>
      <input type="range" min="0" max="100" value="${Math.round(s.athlete.sliders[k])}" data-slider="${k}" aria-label="${SLIDER_LABEL[k]}">
      <div class="slider-ends"><span>${SLIDER_ENDS[k][0]}</span><span>${SLIDER_ENDS[k][1]}</span></div>
    </div>`,
  ).join('');
  const next = nextEvent(s.week);
  const upcoming = CALENDAR.map(
    (e) =>
      `<li class="${e.week < s.week || s.seasonOver ? 'past' : e === next ? 'next' : ''}"><b>W${e.week}</b> ${esc(e.name)}${e === next && !s.seasonOver ? `<div class="hint">${esc(e.hint)}</div>` : ''}</li>`,
  ).join('');
  el.innerHTML = `
    <h2>Week ${s.week} plan</h2>
    <p class="help">Tap a day to change it, then press <b>Play week</b>. ${esc(s.athlete.name)} decides the rest.</p>
    <div class="days">${days}</div>
    <p class="note ${prep ? '' : 'warn'}">${prep ? '🥗 Meal prep planned: training counts 15% more this week.' : '🍔 No meal prep: takeaway all week (−€40, slower gains).'}</p>
    <h2>Personality</h2>
    <p class="help">You coach; ${esc(s.athlete.name)} behaves. Sliders tip every choice, and some events nudge them on their own.</p>
    <div class="sliders">${sliders}</div>
    <h2>Season calendar</h2>
    <ul class="calendar">${upcoming}</ul>`;
}

function entryHtml(e: LogEntry): string {
  const drivers = e.drivers.map((d) => `<span class="chip driver">${esc(d.label)}</span>`).join('');
  const replay = e.scene ? `<button class="replay" data-replay="${esc(e.id)}" title="Replay this scene">▶ Replay</button>` : '';
  return `<article class="entry">
    <header><span class="when">${DAY_NAMES[e.day]}</span><h3>${esc(e.title)}</h3>${replay}</header>
    <p>${esc(e.text)}</p>
    <div class="chips">${drivers}${deltaChips(e.deltas)}</div>
  </article>`;
}

export function renderStory(el: HTMLElement, s: GameState, highlightWeek?: string): void {
  if (s.weeks.length === 0) {
    el.innerHTML = `<h2>Story</h2><p class="help">Nothing has happened yet. Plan the week and press <b>Play week</b>.</p>`;
    return;
  }
  const result = s.seasonOver ? s.results[s.results.length - 1] : undefined;
  const seasonBanner = result
    ? `<div class="season-banner">🏁 Season ${result.season} complete. ${result.best > 0 ? `${ordinal(result.place)} of ${result.fieldSize} at the Bench Open with ${result.best} kg.` : 'Bombed out at the Bench Open.'} Press <b>Start season ${s.season + 1}</b> to go again.</div>`
    : '';
  const weeks = [...s.weeks]
    .reverse()
    .map((w) => {
      const entries = s.history.filter((e) => e.season === w.season && e.week === w.week);
      const strip = w.days.map((d, i) => `<span title="${DAY_NAMES[i]}">${d === 'event' ? '🎟️' : ACTIVITY_META[d].icon}</span>`).join('');
      const key = `${w.season}-${w.week}`;
      return `<section class="week ${key === highlightWeek ? 'fresh' : ''}">
        <header class="week-head"><h2>Season ${w.season} · Week ${w.week}</h2><div class="strip">${strip}</div></header>
        <div class="chips summary">${deltaChips(w.deltas, ['energy', 'mood', 'money', 'strength', 'endurance', 'technique'])}</div>
        ${entries.map(entryHtml).join('')}
      </section>`;
    })
    .join('');
  el.innerHTML = seasonBanner + weeks;
}

export function renderAthlete(el: HTMLElement, s: GameState): void {
  const a = s.athlete;
  const quirks = a.quirks.map((q) => `<li><b>${QUIRKS[q].label}</b> ${esc(QUIRKS[q].text)}</li>`).join('');
  const rel = (n: number) => (n >= 3 ? 'Friends' : n >= 1 ? 'Friendly' : n <= -3 ? 'Nemesis' : n <= -1 ? 'Rival' : 'Neutral');
  const results = s.results.length
    ? s.results.map((r) => `<li>Season ${r.season}: ${r.best > 0 ? `${ordinal(r.place)} of ${r.fieldSize}, ${r.best} kg` : 'bombed out'}</li>`).join('')
    : '<li>No meets yet.</li>';
  el.innerHTML = `
    <h2>Athlete</h2>
    <p class="name-display">${esc(a.name)}</p>
    <p class="archetype">${a.sex === 'female' ? 'Gym Girl' : 'Gym Bro'} · Bench PR <b>${a.benchPr} kg</b></p>
    ${bar('Strength', a.stats.strength, 100, 'stat')}
    ${bar('Endurance', a.stats.endurance, 100, 'stat')}
    ${bar('Technique', a.stats.technique, 100, 'stat')}
    <h2>Quirks</h2><ul class="quirks">${quirks}</ul>
    <h2>People</h2>
    <ul class="people">
      <li><b>Jens</b> (CrossFit, across the street): ${rel(s.relations.jens)}</li>
      <li><b>Dennis</b> (sells "supplements"): ${rel(s.relations.dennis)}</li>
      <li><b>Curl Guy</b> (lives in the squat rack): ${rel(s.relations.curlguy)}</li>
    </ul>
    <h2>Results</h2><ul>${results}</ul>
    <p><button id="new-game" class="secondary">New game</button></p>`;
}
