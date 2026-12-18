// Plays highlights (and replays) from structured log entries. Tap to skip the current one.
import Phaser from 'phaser';
import { drawBackground, pixelText, VH, VW } from './backgrounds';
import type { LogEntry, NpcId, Pose } from '../sim/types';
import { DAY_NAMES } from '../sim/engine';
import { heroTex } from './sprites';
import type { GameState } from '../sim/types';

export interface HighlightData {
  entries: LogEntry[];
  intro?: string;
}

const GROUND = 140;

export class HighlightScene extends Phaser.Scene {
  private skipping = false;
  private skipAll = false;
  private tweensActive: Phaser.Tweens.Tween[] = [];
  private waiters: (() => void)[] = [];
  private typer?: Phaser.Time.TimerEvent;
  private captionText?: Phaser.GameObjects.Text;
  private captionFull = '';

  constructor() {
    super('Highlight');
  }

  create(data: HighlightData): void {
    this.skipAll = false;
    this.input.on('pointerdown', () => this.skip());
    const onSkipAll = () => {
      this.skipAll = true;
      this.skip();
    };
    this.game.events.on('skip-all', onSkipAll);
    this.events.once('shutdown', () => this.game.events.off('skip-all', onSkipAll));
    void this.run(data);
  }

  private async run(data: HighlightData): Promise<void> {
    if (data.intro) await this.playIntro(data.intro);
    for (const e of data.entries) {
      if (this.skipAll) break;
      this.reset();
      if (!e.scene) continue;
      if (e.scene.kind === 'lift') await this.playLift(e);
      else if (e.scene.kind === 'competition') await this.playCompetition(e);
      else await this.playCard(e);
      await this.wait(300);
    }
    this.game.events.emit('highlights-done');
    this.scene.start('Home');
  }

  // ── Skippable timing helpers ─────────────────────────────────────────
  private skip(): void {
    this.skipping = true;
    this.typer?.remove();
    if (this.captionText) this.captionText.setText(this.captionFull);
    this.tweensActive.forEach((t) => t.isPlaying() && t.complete());
    this.waiters.splice(0).forEach((w) => w());
  }

  private reset(): void {
    this.skipping = false;
    this.tweensActive = [];
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.children.removeAll(true);
    this.cameras.main.setZoom(1).centerOn(VW / 2, VH / 2);
    this.captionText = undefined;
  }

  private wait(ms: number): Promise<void> {
    if (this.skipping) return Promise.resolve();
    return new Promise((resolve) => {
      const ev = this.time.delayedCall(ms, () => resolve());
      this.waiters.push(() => {
        ev.remove();
        resolve();
      });
    });
  }

  private tw(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    if (this.skipping) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const t = this.tweens.add({ ...config, onComplete: () => resolve() });
      this.tweensActive.push(t);
    });
  }

  // ── Shared pieces ────────────────────────────────────────────────────
  private caption(e: LogEntry, text: string): void {
    const tag = `W${e.week} · ${DAY_NAMES[e.day].toUpperCase()} · ${e.title.toUpperCase()}`;
    this.add.rectangle(0, 0, VW, 14, 0x1a1423, 0.8).setOrigin(0, 0).setDepth(20);
    pixelText(this, 4, 3, tag.slice(0, 39), '#f2c94c').setDepth(21);
    this.add.rectangle(0, VH - 36, VW, 36, 0x1a1423, 0.92).setOrigin(0, 0).setDepth(20);
    this.add.rectangle(0, VH - 36, VW, 1, 0xf2c94c).setOrigin(0, 0).setDepth(20);
    const t = pixelText(this, 8, VH - 30, text, '#f4f1ea').setDepth(21).setLineSpacing(3);
    t.setWordWrapWidth(304);
    this.captionFull = t.getWrappedText(text).join('\n');
    t.setWordWrapWidth(null as unknown as number);
    t.setText('');
    this.captionText = t;
    let i = 0;
    this.typer = this.time.addEvent({
      delay: 24,
      repeat: this.captionFull.length - 1,
      callback: () => {
        i++;
        t.setText(this.captionFull.slice(0, i));
      },
    });
  }

  private emote(target: Phaser.GameObjects.Image, emote: string): Phaser.GameObjects.Image {
    const e = this.add.image(target.x + 8, target.y - target.displayHeight - 2, `emote-${emote}`).setOrigin(0.5, 1).setDepth(15).setScale(0);
    this.tweens.add({ targets: e, scale: 1, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: e, y: e.y - 3, duration: 450, yoyo: true, repeat: -1, delay: 260 });
    return e;
  }

  private burst(x: number, y: number, key: string, count: number, tints: number[], gravity = 200): void {
    const p = this.add.particles(x, y, key, {
      speed: { min: 40, max: 120 },
      angle: { min: 200, max: 340 },
      gravityY: gravity,
      lifespan: 1100,
      tint: tints,
      emitting: false,
    });
    p.setDepth(14);
    p.explode(count);
  }

  private flash(color: number): void {
    const r = this.add.rectangle(0, 0, VW, VH, color, 0.7).setOrigin(0, 0).setDepth(30);
    this.tweens.add({ targets: r, alpha: 0, duration: 350, onComplete: () => r.destroy() });
  }

  private get sex() {
    return (this.registry.get('state') as GameState | undefined)?.athlete.sex ?? 'male';
  }

  private person(who: 'hero' | NpcId, pose: Pose, x: number, y: number, flip = false): Phaser.GameObjects.Image {
    return this.add.image(x, y, who === 'hero' ? heroTex(this.sex, pose) : `${who}-${pose}`).setOrigin(0.5, 1).setFlipX(flip).setDepth(5);
  }

  // ── Intro ────────────────────────────────────────────────────────────
  private async playIntro(label: string): Promise<void> {
    this.reset();
    this.add.rectangle(0, 0, VW, VH, 0x14101c).setOrigin(0, 0);
    const t = pixelText(this, VW / 2, VH / 2 - 8, label, '#f2c94c', 16).setOrigin(0.5);
    const sub = pixelText(this, VW / 2, VH / 2 + 14, 'HIGHLIGHTS', '#f4f1ea').setOrigin(0.5);
    t.setScale(0);
    await this.tw({ targets: t, scale: 1, duration: 300, ease: 'Back.out' });
    this.tweens.add({ targets: sub, alpha: 0.2, duration: 120, yoyo: true, repeat: 3 });
    await this.wait(900);
  }

  // ── Card: a location, the cast, an emote, a caption ──────────────────
  private async playCard(e: LogEntry): Promise<void> {
    const sc = e.scene!;
    drawBackground(this, sc.location);
    const ground = sc.location === 'home' ? 150 : GROUND;
    const pose = sc.pose ?? 'idle';
    const npc = sc.cast?.[0];
    const heroX = npc ? 128 : 160;
    const hero = this.person('hero', pose, heroX - 50, ground);
    hero.setAlpha(0);
    let other: Phaser.GameObjects.Image | undefined;
    if (npc) {
      other = this.person(npc, 'idle', 260, ground, true).setAlpha(0);
      void this.tw({ targets: other, x: 204, alpha: 1, duration: 450, ease: 'Sine.out' });
    }
    this.caption(e, sc.caption);
    await this.tw({ targets: hero, x: heroX, alpha: 1, duration: 450, ease: 'Sine.out' });
    if (pose === 'slump') {
      hero.setAngle(-8).setScale(1, 0.92).setTint(0xb8b0c8);
    }
    if (pose === 'flex') {
      this.burst(hero.x, hero.y - 26, 'dot', 14, [0xf2c94c, 0xffffff], 60);
      this.tweens.add({ targets: hero, scaleY: 1.06, scaleX: 0.96, duration: 160, yoyo: true, repeat: 3 });
    }
    if (pose === 'run') {
      hero.setFlipX(false);
      this.tweens.add({ targets: hero, x: heroX + 26, duration: 380, yoyo: true, repeat: 3, flipX: true, ease: 'Sine.inOut' });
      this.tweens.add({ targets: hero, y: ground - 3, duration: 95, yoyo: true, repeat: 15 });
      this.add.particles(0, 0, 'dot', {
        x: { min: heroX - 20, max: heroX + 40 },
        y: ground - 1,
        speedX: { min: -20, max: -5 },
        speedY: { min: -10, max: -2 },
        lifespan: 400,
        tint: 0xc9b486,
        frequency: 60,
        alpha: { start: 0.8, end: 0 },
      });
    }
    await this.wait(350);
    if (sc.emote) {
      this.emote(sc.emote === 'angry' && other ? hero : hero, sc.emote);
      if (sc.emote === 'skull') {
        this.cameras.main.shake(260, 0.012);
        this.flash(0xe04848);
      }
      if (sc.emote === 'love') this.burst(hero.x, hero.y - 30, 'dot', 12, [0xe04878, 0xffb3c8], 40);
      if (sc.emote === 'star') this.burst(hero.x, hero.y - 30, 'dot', 16, [0xf2c94c], 80);
      if (sc.emote === 'sweat') this.burst(hero.x, hero.y - 28, 'drop', 8, [0xffffff], 300);
      if (sc.emote === 'money') this.burst(hero.x, hero.y - 20, 'dot', 10, [0xf2c94c, 0x3a9a4a], 250);
      if (sc.emote === 'music') this.tweens.add({ targets: hero, y: ground - 4, duration: 180, yoyo: true, repeat: 6 });
      if (sc.emote === 'angry' && other) {
        this.emote(other, 'music');
        this.tweens.add({ targets: hero, x: hero.x + 2, duration: 50, yoyo: true, repeat: 8 });
      }
    }
    if (other && sc.emote !== 'angry') this.tweens.add({ targets: other, y: ground - 2, duration: 300, yoyo: true, repeat: 3 });
    await this.wait(1800 + sc.caption.length * 28);
  }

  // ── Bench press: shared by the gym lift and the meet ─────────────────
  private bench(cx: number, ground: number) {
    // Drawn at 2x: the bench is the hero shot, it has to read from across the room.
    const S = 2;
    this.add.image(cx - 14 * S, ground, 'rack').setOrigin(0.5, 1).setDepth(3).setScale(S);
    const body = this.add.image(cx, ground, `bench-body-${this.sex}`).setOrigin(0.5, 1).setDepth(4).setScale(S);
    const shoulderX = cx - 5 * S;
    const shoulderY = ground - 10 * S;
    const arm = this.add.image(shoulderX, shoulderY, `arm-${this.sex}`).setOrigin(0.5, 1).setDepth(5).setScale(S);
    const plate = this.add.image(shoulderX, shoulderY - 16 * S, 'plate').setDepth(6).setScale(S);
    const pos = { t: 1 };
    const apply = () => {
      arm.setScale(S, S * pos.t);
      plate.setY(Math.round(shoulderY - 15 * S * pos.t - S));
    };
    apply();
    return { body, arm, plate, pos, apply, shoulderX, shoulderY };
  }

  private async press(b: ReturnType<HighlightScene['bench']>, good: boolean, fast: boolean, rescue?: Phaser.GameObjects.Image): Promise<void> {
    const speed = fast ? 0.7 : 1;
    await this.tw({ targets: b.pos, t: 0.3, duration: 900 * speed, ease: 'Sine.inOut', onUpdate: b.apply });
    await this.wait(250 * speed);
    if (good) {
      await this.tw({
        targets: b.pos,
        t: 1,
        duration: 1300 * speed,
        ease: 'Quad.in',
        onUpdate: () => {
          b.apply();
          b.plate.x = b.shoulderX + (Math.random() < 0.3 ? 1 : 0);
        },
      });
      b.plate.x = b.shoulderX;
      this.flash(0xffffff);
      this.burst(b.plate.x, b.plate.y, 'dot', 26, [0xf2c94c, 0xe04848, 0x4aa3e0, 0x8bd450], 260);
      return;
    }
    await this.tw({
      targets: b.pos,
      t: 0.6,
      duration: 1300 * speed,
      ease: 'Sine.out',
      onUpdate: () => {
        b.apply();
        b.plate.x = b.shoulderX + (Math.random() < 0.5 ? 2 : -2);
      },
    });
    this.cameras.main.shake(600 * speed, 0.004);
    await this.wait(650 * speed);
    await this.tw({ targets: b.pos, t: 0.25, duration: 110, ease: 'Quad.in', onUpdate: b.apply });
    b.plate.x = b.shoulderX;
    this.cameras.main.shake(320, 0.02);
    this.flash(0xe04848);
    this.burst(b.shoulderX - 10, b.shoulderY - 6, 'drop', 14, [0xffffff], 320);
    if (rescue) {
      await this.tw({ targets: rescue, x: b.shoulderX + 46, alpha: 1, duration: 600, ease: 'Sine.out' });
      this.emote(rescue, '!');
      await this.wait(400);
      rescue.setTexture('curlguy-flex');
      await this.tw({ targets: b.pos, t: 1, duration: 500, ease: 'Back.out', onUpdate: b.apply });
    }
  }

  private async playLift(e: LogEntry): Promise<void> {
    const sc = e.scene!;
    drawBackground(this, 'gym');
    this.caption(e, sc.caption);
    const b = this.bench(150, GROUND);
    const kg = pixelText(this, VW / 2, 22, `${sc.lift?.kg ?? ''} KG`, '#f4f1ea', 16).setOrigin(0.5, 0).setDepth(12);
    kg.setScale(0);
    await this.tw({ targets: kg, scale: 1, duration: 300, ease: 'Back.out' });
    const rescue = sc.cast?.includes('curlguy') ? this.person('curlguy', 'idle', 300, GROUND, true).setAlpha(0) : undefined;
    await this.press(b, !!sc.lift?.good, false, rescue);
    if (sc.lift?.good) {
      const pr = pixelText(this, VW / 2, 60, 'NEW PR!', '#f2c94c', 16).setOrigin(0.5).setDepth(12).setScale(0);
      await this.tw({ targets: pr, scale: 1.2, duration: 260, ease: 'Back.out' });
      this.tweens.add({ targets: pr, angle: 3, duration: 160, yoyo: true, repeat: 5 });
    } else {
      const fail = this.add.image(b.shoulderX - 28, b.shoulderY - 22, 'emote-skull').setDepth(15).setScale(0);
      await this.tw({ targets: fail, scale: 2, duration: 260, ease: 'Back.out' });
    }
    await this.wait(1600 + sc.caption.length * 20);
  }

  // ── The meet ─────────────────────────────────────────────────────────
  private async playCompetition(e: LogEntry): Promise<void> {
    const sc = e.scene!;
    drawBackground(this, 'stage');
    this.caption(e, 'Lowlands Bench Open. Three attempts. Three judges. No excuses.');
    const b = this.bench(150, GROUND);
    const crowd: Phaser.GameObjects.Arc[] = [];
    for (let i = 0; i < 22; i++) {
      const head = this.add.circle(8 + i * 14.5, 150 + (i % 2) * 3, 6, 0x0e0a14).setDepth(16);
      crowd.push(head);
      this.tweens.add({ targets: head, y: head.y - 1, duration: 600 + (i % 5) * 90, yoyo: true, repeat: -1 });
    }
    const jens = sc.cast?.includes('jens') ? this.person('jens', 'idle', 272, GROUND) : undefined;
    const lights = [0, 1, 2].map((i) => this.add.circle(248 + i * 16, 54, 5, 0x3a3a4a).setStrokeStyle(1, 0x000000).setDepth(10));
    let shown = 0;
    for (const [i, a] of (sc.attempts ?? []).entries()) {
      if (this.skipAll) return;
      lights.forEach((l) => l.setFillStyle(0x3a3a4a).setScale(1));
      const label = pixelText(this, 26, 50, `ATTEMPT ${i + 1}: ${a.kg} KG`, '#f2c94c').setDepth(12);
      await this.press(b, a.good, true);
      for (const l of lights) {
        l.setFillStyle(a.good ? 0xffffff : 0xe04848);
        await this.tw({ targets: l, scale: 1.4, duration: 90, yoyo: true });
      }
      crowd.forEach((h, j) => this.tweens.add({ targets: h, y: h.y + (a.good ? -6 : 3), duration: 140, yoyo: true, delay: j * 12 }));
      if (jens) {
        // Jens does a burpee after every attempt. Nobody asked.
        await this.tw({ targets: jens, scaleY: 0.45, duration: 160, yoyo: true });
        this.tweens.add({ targets: jens, y: GROUND - 8, duration: 140, yoyo: true });
      }
      await this.wait(600);
      label.destroy();
      if (!a.good) b.pos.t = 1;
      b.apply();
      shown++;
    }
    if (shown === 0) return;
    const podium = (sc.place ?? 99) <= 3 && sc.attempts?.some((a) => a.good);
    const panel = this.add.rectangle(VW / 2, 74, 236, 40, 0x1a1423, 0.95).setStrokeStyle(1, 0xf2c94c).setDepth(25);
    const medalColor = sc.place === 1 ? 0xf2c94c : sc.place === 2 ? 0xc9c3d6 : 0xc9845e;
    const medal = podium ? this.add.circle(VW / 2 - 98, 74, 9, medalColor).setStrokeStyle(2, 0x1a1423).setDepth(26) : undefined;
    const res = pixelText(this, VW / 2 + (podium ? 10 : 0), 74, sc.caption, '#f4f1ea').setOrigin(0.5).setDepth(26);
    for (const o of [panel, res, medal].filter(Boolean)) (o as Phaser.GameObjects.Components.Transform).setScale(0);
    await this.tw({ targets: [panel, res, medal].filter(Boolean), scale: 1, duration: 300, ease: 'Back.out' });
    if (podium) {
      this.burst(VW / 2, 60, 'dot', 40, [0xf2c94c, 0xe04848, 0x4aa3e0, 0x8bd450], 220);
      this.time.addEvent({ delay: 500, repeat: 3, callback: () => this.burst(Math.random() * VW, 30, 'dot', 20, [0xf2c94c, 0xe04878], 200) });
    }
    await this.wait(2600);
  }
}
