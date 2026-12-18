import '@fontsource/press-start-2p';
import './style.css';
import { newGame, pickHighlights } from './sim/engine';
import { TEMPTATIONS, type Activity, type GameState, type Intervention, type LogEntry, type Sex, type SliderKey, type Temptation } from './sim/types';
import { createStage } from './render/game';
import { esc, renderAthlete, renderBars, renderPlan, renderStory, renderTown } from './ui/ui';
import { clear, load, save, type OfflineSave, type OnlineSave, type Save } from './ui/save';
import { randomName } from './ui/names';
import { drawPreview } from './render/sprites';
import { OfflineSession, OnlineSession, unpackText, type Session } from './ui/session';
import { api } from './net/api';
import type { VisitResponse } from './net/protocol';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const dev = new URLSearchParams(location.search).has('dev');

let session: Session | undefined;
let freshWeek: string | undefined;
let busy = false;
let tab = 'plan';
let visiting: VisitResponse | undefined;

function notify(msg: string): void {
  const el = $('notice');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout((notify as unknown as { t?: number }).t);
  (notify as unknown as { t?: number }).t = window.setTimeout(() => (el.hidden = true), 6000);
}

// ── Links that carry an athlete: #play=<token> (online) or #copy=<save> (offline copy). ──
async function takeFragment(): Promise<void> {
  const m = location.hash.match(/^#(play|copy)=(.+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  const existing = load();
  if (existing && !confirm('This link opens another athlete. Replace the athlete in this browser with it?')) return;
  if (m[1] === 'play') {
    save({ version: 2, mode: 'online', token: m[2], seen: [] } satisfies OnlineSave);
  } else {
    try {
      const data = JSON.parse(await unpackText(m[2])) as Save;
      if (data.version === 2 && data.mode === 'offline') save(data);
    } catch {
      notify('That copy link is damaged or incomplete.');
    }
  }
}

await takeFragment();

async function openSession(): Promise<Session | undefined> {
  const saved = load();
  if (!saved) return undefined;
  if (saved.mode === 'offline') return new OfflineSession(saved);
  try {
    return await OnlineSession.resume(saved);
  } catch (e) {
    $('offline-note').hidden = false;
    $('offline-msg').textContent = (e as Error).message;
    return undefined;
  }
}

session = await openSession();
const stage = await createStage($('stage'), session?.me() ?? newGame(1));

function showTab(t: string): void {
  tab = t;
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll<HTMLElement>('.tab').forEach((x) => (x.hidden = x.id !== `tab-${t}`));
  if (t === 'town') void renderTownTab();
}

async function renderTownTab(): Promise<void> {
  if (!session) return;
  try {
    const members = await session.town();
    renderTown($('tab-town'), members, session.me().id ?? 'you', visiting);
    document.querySelectorAll<HTMLCanvasElement>('#tab-town canvas[data-preview]').forEach((c) => drawPreview(c, c.dataset.preview as Sex, 2));
  } catch (e) {
    $('tab-town').innerHTML = `<h2>Town</h2><p class="help">${esc((e as Error).message)}</p>`;
  }
}

function athleteExtra(s: Session): string {
  if (s instanceof OfflineSession) {
    const packs = s.packs.packs.map((p) => `<li><b>${esc(p.id)}</b> v${p.version}</li>`).join('');
    return `<h2>Story packs</h2>
      <p class="help">New story can be published for offline towns. Installed packs add events from the next week on; nothing already in the story changes.</p>
      <ul>${packs}</ul>
      <div id="pack-list"></div>
      <p><button id="check-packs" class="secondary">CHECK FOR NEW STORY</button></p>
      <h2>Another browser</h2>
      <p class="help">Offline towns live in this browser. A copy link starts the same town in another browser; after that the two copies go their own way.</p>
      <p><button id="share" class="secondary">COPY LINK</button></p>`;
  }
  return `<h2>Another device</h2>
    <p class="help">Your athlete lives in the online town. A private link lets you play the same athlete in another browser or on your phone, at the same time.</p>
    <p><button id="share" class="secondary">PRIVATE LINK</button> <button id="reset-link" class="secondary">RESET LINK</button></p>`;
}

function render(): void {
  const s = session;
  $('setup').hidden = !!s;
  if (!s) return;
  const me = s.me();
  const online = s instanceof OnlineSession;
  renderBars($('bars'), me);
  renderPlan($('tab-plan'), me, { mode: s.mode, live: online && s.view.status !== 'preseason' });
  renderStory($('tab-story'), me, freshWeek, s.mode);
  renderAthlete($('tab-athlete'), me, athleteExtra(s));
  if (tab === 'town') void renderTownTab();
  const b = s.button(online ? Date.parse(s.view.now) + (Date.now() - viewTime) : Date.now());
  const play = $<HTMLButtonElement>('play');
  play.textContent = b.label;
  play.disabled = busy || b.disabled;
  $('dev').hidden = !(dev && s instanceof OfflineSession);
  $('mode-tag').textContent = online ? 'Online town' : 'Offline town';
  stage.setState(me);
}

let viewTime = Date.now();

async function playEntries(entries: LogEntry[], intro?: string): Promise<void> {
  if (entries.length === 0) return;
  busy = true;
  render();
  $('skip').hidden = false;
  await stage.playHighlights(entries, intro);
  $('skip').hidden = true;
  busy = false;
}

async function onPlay(): Promise<void> {
  if (busy || !session) return;
  busy = true;
  try {
    const before = session.me().seasonOver;
    const res = await session.play();
    viewTime = Date.now();
    freshWeek = res.week;
    busy = false;
    render();
    if (before && session.mode === 'offline') {
      showTab('plan');
      return;
    }
    await playEntries(res.entries, res.intro);
    render();
    showTab('story');
    $('panel').scrollTop = 0;
  } catch (e) {
    notify((e as Error).message);
  } finally {
    busy = false;
    render();
  }
}

/** Online: play the highlights released since this browser last looked, then show the story. */
async function arrive(): Promise<void> {
  if (!(session instanceof OnlineSession)) return;
  const unseen = session.unseen();
  if (unseen.length === 0) return;
  session.markSeen(unseen.map((e) => e.id));
  await playEntries(pickHighlights(unseen, 3), 'WHILE YOU WERE AWAY');
  render();
  showTab('story');
}

async function refreshOnline(): Promise<void> {
  if (!(session instanceof OnlineSession) || busy) return;
  try {
    await session.refresh();
    viewTime = Date.now();
    render();
    await arrive();
  } catch {
    // Keep showing what we have; the next refresh tries again.
  }
}

$('play').addEventListener('click', () => void onPlay());
$('skip').addEventListener('click', () => stage.skipAll());
$('dev').addEventListener('click', () => {
  if (!(session instanceof OfflineSession)) return;
  session.simSeason();
  freshWeek = undefined;
  render();
  showTab('story');
});
document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab!)));
$('retry').addEventListener('click', () => location.reload());
$('go-offline').addEventListener('click', () => {
  if (confirm('Start a new offline athlete in this browser? The online athlete stays in the town, reachable with its private link.')) {
    clear();
    location.reload();
  }
});

setInterval(() => {
  if (!(session instanceof OnlineSession)) return;
  const now = Date.parse(session.view.now) + (Date.now() - viewTime);
  if (now > Date.parse(session.view.nextTick) + 60_000) void refreshOnline();
  else if (!busy) render();
}, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void refreshOnline();
});

document.addEventListener('change', (ev) => {
  if (!session) return;
  const t = ev.target as HTMLElement;
  const me = session.me();
  if (t instanceof HTMLSelectElement && t.dataset.day) {
    const plan = [...me.plan];
    plan[Number(t.dataset.day)] = t.value as Activity;
    session.update({ plan });
    render();
  }
  if (t instanceof HTMLSelectElement && t.dataset.temptation !== undefined) {
    session.update({ intervention: { kind: 'veto', temptation: t.value as Temptation } });
    render();
  }
  if (t instanceof HTMLInputElement && t.dataset.slider) {
    const k = t.dataset.slider as SliderKey;
    session.update({ sliders: { ...me.athlete.sliders, [k]: Number(t.value) } });
    render();
  }
});
document.addEventListener('input', (ev) => {
  const t = ev.target as HTMLInputElement;
  if (t.dataset?.slider) $(`out-${t.dataset.slider}`).textContent = t.value;
});

async function openVisit(id: string, entry?: string): Promise<void> {
  if (!session) return;
  try {
    visiting = id === (session.me().id ?? 'you') ? undefined : await session.visit(id);
  } catch (e) {
    notify((e as Error).message);
    return;
  }
  showTab('town');
  await renderTownTab();
  if (entry) document.getElementById(`v-${entry}`)?.scrollIntoView({ block: 'center' });
  else $('panel').scrollTop = 0;
}

function replay(entry: LogEntry, look?: GameState): void {
  if (!session) return;
  const me = session.me();
  if (look) stage.setState(look);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  void playEntries([entry]).then(() => {
    stage.setState(me);
    render();
  });
}

document.addEventListener('click', (ev) => {
  const t = (ev.target as HTMLElement).closest<HTMLElement>('button, a');
  if (!t || !session) return;
  const me = session.me();
  if (t.dataset.replay && !busy) {
    const owner = t.dataset.owner;
    if (owner && visiting) {
      const e = visiting.history.find((x) => x.id === t.dataset.replay);
      // The other athlete's scenes play with that athlete's sprite.
      if (e) replay(e, { ...me, athlete: { ...me.athlete, sex: visiting.member.sex, name: visiting.member.name } });
    } else {
      const e = me.history.find((x) => x.id === t.dataset.replay);
      if (e) replay(e);
    }
  }
  if (t.dataset.visit) void openVisit(t.dataset.visit, t.dataset.entry);
  if (t.dataset.visitClose !== undefined) {
    visiting = undefined;
    void renderTownTab();
  }
  if (t.dataset.coach) {
    const kind = t.dataset.coach;
    const cur = me.intervention;
    const next: Intervention | null =
      kind === 'none' ? null : kind === 'veto' ? { kind: 'veto', temptation: cur?.kind === 'veto' ? cur.temptation : TEMPTATIONS[0] } : { kind: kind as 'pep' | 'rest' };
    session.update({ intervention: next });
    render();
  }
  if (t.id === 'new-game' && confirm('Start over with a new athlete? This deletes the athlete in this browser.')) openCreate(true);
  if (t.id === 'share') void openShare();
  if (t.id === 'reset-link' && session instanceof OnlineSession) {
    if (confirm('Reset the private link? Every other browser that uses the old link loses this athlete.')) {
      session.resetLink().then(
        () => notify('Done. Only this browser has the athlete now. Make a new link to add another device.'),
        (e: Error) => notify(e.message),
      );
    }
  }
  if (t.id === 'check-packs' && session instanceof OfflineSession) void listPacks(session);
  if (t.dataset.install && session instanceof OfflineSession) void installPack(session, t.dataset.install);
});

// ── Story packs (offline) ──
let available: Awaited<ReturnType<OfflineSession['available']>> = [];
async function listPacks(s: OfflineSession): Promise<void> {
  const el = $('pack-list');
  el.innerHTML = '<p class="help">Checking…</p>';
  try {
    available = await s.available();
    const installed = new Map(s.packs.packs.map((p) => [p.id, p.version]));
    const rows = available
      .filter((p) => p.id !== 'base')
      .map((p) => {
        const have = installed.get(p.id);
        const action = have === p.version ? '<span class="chip">installed</span>' : `<button class="secondary small" data-install="${esc(p.id)}">${have ? 'UPDATE' : 'INSTALL'}</button>`;
        return `<li><b>${esc(p.title)}</b> v${p.version} ${action}<div class="hint">${esc(p.description)}</div></li>`;
      })
      .join('');
    el.innerHTML = rows ? `<ul class="packs">${rows}</ul>` : '<p class="help">No new story has been published yet.</p>';
  } catch (e) {
    el.innerHTML = `<p class="help">${esc((e as Error).message)} The game keeps working with the packs it has.</p>`;
  }
}

async function installPack(s: OfflineSession, id: string): Promise<void> {
  const info = available.find((p) => p.id === id);
  if (!info) return;
  try {
    const errors = await s.install(info);
    if (errors.length) notify(`This pack could not be installed: ${errors[0]}`);
    else notify(`Installed "${info.title}". It joins the story from the next week.`);
  } catch (e) {
    notify((e as Error).message);
  }
  render();
  await listPacks(s);
}

// ── Share dialog ──
const share = $<HTMLDialogElement>('share-dialog');
async function openShare(): Promise<void> {
  if (!session) return;
  let link: string;
  if (session instanceof OnlineSession) {
    link = session.shareLink();
    $('share-text').textContent =
      'Open this link in another browser or on your phone to play the same athlete there. Anyone who has the link can play your athlete, so keep it private. Reset the link if it got out.';
  } else {
    link = `${location.origin}${location.pathname}#copy=${await (session as OfflineSession).exportCopy()}`;
    $('share-text').textContent = 'Open this link in another browser to start a copy of this offline town there. The copy and this browser go their own way from then on.';
  }
  $<HTMLInputElement>('share-link').value = link;
  share.showModal();
}
$('share-copy').addEventListener('click', () => {
  const input = $<HTMLInputElement>('share-link');
  input.select();
  void navigator.clipboard?.writeText(input.value).then(
    () => notify('Link copied.'),
    () => notify('Select the link and copy it by hand.'),
  );
});
$('share-close').addEventListener('click', () => share.close());

// ── Character creation: online or offline, male or female, a random name. No free text, no personal data. ──
let pickSex: Sex = 'male';
let pickName = randomName('male');
let pickMode: 'online' | 'offline' = 'offline';
let onlineOpen = false;
const dialog = $<HTMLDialogElement>('create');
document.querySelectorAll<HTMLCanvasElement>('canvas[data-preview]').forEach((c) => drawPreview(c, c.dataset.preview as Sex));

function renderCreate(): void {
  document.querySelectorAll<HTMLButtonElement>('.sex').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.sex === pickSex)));
  document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.mode === pickMode));
    if (b.dataset.mode === 'online') b.disabled = !onlineOpen;
  });
  $('mode-help').textContent =
    pickMode === 'online'
      ? 'Online: your athlete joins a shared town. Plan once a week; the week is played for everyone on Sunday evening and released one day at a time. The town picks the name.'
      : onlineOpen
        ? 'Offline: a town of simulated athletes in this browser. Play weeks at your own speed. This choice is final for this athlete.'
        : 'Offline: a town of simulated athletes in this browser, at your own speed. (The online town cannot be reached right now.)';
  $('name-row').hidden = pickMode === 'online';
  $('create-name').textContent = pickName;
}

function openCreate(cancellable: boolean): void {
  pickSex = Math.random() < 0.5 ? 'male' : 'female';
  pickName = randomName(pickSex);
  $('create-cancel').hidden = !cancellable;
  renderCreate();
  dialog.showModal();
  api.health().then(
    () => {
      onlineOpen = true;
      renderCreate();
    },
    () => {
      onlineOpen = false;
      pickMode = 'offline';
      renderCreate();
    },
  );
}

document.querySelectorAll<HTMLButtonElement>('.sex').forEach((b) =>
  b.addEventListener('click', () => {
    pickSex = b.dataset.sex as Sex;
    pickName = randomName(pickSex);
    renderCreate();
  }),
);
document.querySelectorAll<HTMLButtonElement>('.mode').forEach((b) =>
  b.addEventListener('click', () => {
    pickMode = b.dataset.mode as 'online' | 'offline';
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
  const start = $<HTMLButtonElement>('create-start');
  start.disabled = true;
  const make = pickMode === 'online' ? OnlineSession.create(pickSex) : Promise.resolve(OfflineSession.create(pickName, pickSex));
  make.then(
    (s) => {
      clear();
      if (s instanceof OnlineSession) save(s.data);
      else save((s as OfflineSession).data as OfflineSave);
      session = s;
      if (s instanceof OnlineSession) wireOnline(s);
      freshWeek = undefined;
      visiting = undefined;
      dialog.close();
      viewTime = Date.now();
      render();
      showTab('plan');
      start.disabled = false;
    },
    (e: Error) => {
      notify(e.message);
      start.disabled = false;
    },
  );
});

function wireOnline(s: OnlineSession): void {
  s.onChange = () => {
    viewTime = Date.now();
    if (!busy) render();
  };
  s.onError = notify;
}

if (session instanceof OnlineSession) wireOnline(session);
render();
showTab(session && session.me().weeks.length ? 'story' : 'plan');
if (!session && $('offline-note').hidden) openCreate(false);
void arrive();
