import '@fontsource/press-start-2p';
import './style.css';
import { newGame, pickHighlights, playWeek, startNextSeason } from './sim/engine';
import type { Activity, GameState, Sex, SliderKey } from './sim/types';
import { createStage } from './render/game';
import { renderAthlete, renderBars, renderPlan, renderStory } from './ui/ui';
import { clear, load, save } from './ui/save';
import { randomName } from './ui/names';
import { drawPreview } from './render/sprites';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const dev = new URLSearchParams(location.search).has('dev');

const saved = load();
let state: GameState = saved ?? newGame(Math.floor(Math.random() * 2 ** 31));
let freshWeek: string | undefined;
let busy = false;

const stage = await createStage($('stage'), state);

function showTab(tab: string): void {
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll<HTMLElement>('.tab').forEach((t) => (t.hidden = t.id !== `tab-${tab}`));
}

function render(): void {
  renderBars($('bars'), state);
  renderPlan($('tab-plan'), state);
  renderStory($('tab-story'), state, freshWeek);
  renderAthlete($('tab-athlete'), state);
  const play = $<HTMLButtonElement>('play');
  play.textContent = state.seasonOver ? `START SEASON ${state.season + 1} ▶` : `PLAY WEEK ${state.week} ▶`;
  play.disabled = busy;
  $('dev').hidden = !dev;
  stage.setState(state);
}

function commit(next: GameState): void {
  state = next;
  save(state);
  render();
}

async function onPlay(): Promise<void> {
  if (busy) return;
  if (state.seasonOver) {
    freshWeek = undefined;
    commit(startNextSeason(state));
    showTab('plan');
    return;
  }
  const res = playWeek(state);
  freshWeek = `${res.summary.season}-${res.summary.week}`;
  busy = true;
  commit(res.state);
  $('skip').hidden = false;
  await stage.playHighlights(pickHighlights(res.entries), `WEEK ${res.summary.week}`);
  $('skip').hidden = true;
  busy = false;
  render();
  showTab('story');
  $('panel').scrollTop = 0;
}

$('play').addEventListener('click', () => void onPlay());
$('skip').addEventListener('click', () => stage.skipAll());
$('dev').addEventListener('click', () => {
  let s = state;
  while (!s.seasonOver) s = playWeek(s).state;
  freshWeek = undefined;
  commit(s);
  showTab('story');
});
document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab!)));

document.addEventListener('change', (ev) => {
  const t = ev.target as HTMLElement;
  if (t instanceof HTMLSelectElement && t.dataset.day) {
    const plan = [...state.plan];
    plan[Number(t.dataset.day)] = t.value as Activity;
    commit({ ...state, plan });
  }
  if (t instanceof HTMLInputElement && t.dataset.slider) {
    const k = t.dataset.slider as SliderKey;
    commit({ ...state, athlete: { ...state.athlete, sliders: { ...state.athlete.sliders, [k]: Number(t.value) } } });
  }
});
document.addEventListener('input', (ev) => {
  const t = ev.target as HTMLInputElement;
  if (t.dataset?.slider) $(`out-${t.dataset.slider}`).textContent = t.value;
});
document.addEventListener('click', (ev) => {
  const t = ev.target as HTMLElement;
  const id = t.dataset?.replay;
  if (id && !busy) {
    const entry = state.history.find((e) => e.id === id);
    if (entry) {
      busy = true;
      $('skip').hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void stage.playHighlights([entry]).then(() => {
        busy = false;
        $('skip').hidden = true;
        render();
      });
      render();
    }
  }
  if (t.id === 'new-game' && confirm('Start over with a new athlete? This deletes the current save.')) openCreate(true);
});

// ── Character creation: pick male or female, roll a random name. No free text, no personal data. ──
let pickSex: Sex = 'male';
let pickName = randomName('male');
const dialog = $<HTMLDialogElement>('create');
document.querySelectorAll<HTMLCanvasElement>('canvas[data-preview]').forEach((c) => drawPreview(c, c.dataset.preview as Sex));

function renderCreate(): void {
  document.querySelectorAll<HTMLButtonElement>('.sex').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.sex === pickSex)));
  $('create-name').textContent = pickName;
}

function openCreate(cancellable: boolean): void {
  pickSex = Math.random() < 0.5 ? 'male' : 'female';
  pickName = randomName(pickSex);
  $('create-cancel').hidden = !cancellable;
  renderCreate();
  dialog.showModal();
}

document.querySelectorAll<HTMLButtonElement>('.sex').forEach((b) =>
  b.addEventListener('click', () => {
    pickSex = b.dataset.sex as Sex;
    pickName = randomName(pickSex);
    renderCreate();
  }),
);
$('reroll').addEventListener('click', () => {
  pickName = randomName(pickSex, pickName);
  renderCreate();
});
$('create-cancel').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (ev) => {
  if ($('create-cancel').hidden) ev.preventDefault();
});
$('create-start').addEventListener('click', () => {
  clear();
  freshWeek = undefined;
  commit(newGame(Math.floor(Math.random() * 2 ** 31), pickName, pickSex));
  dialog.close();
  showTab('plan');
});

render();
showTab(state.weeks.length ? 'story' : 'plan');
if (!saved) openCreate(false);
