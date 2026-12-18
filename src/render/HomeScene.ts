// The home screen: the athlete idles in his apartment, and the room shows how he is doing.
import Phaser from 'phaser';
import { drawHome, pixelText, VW } from './backgrounds';
import type { GameState } from '../sim/types';
import { nextEvent } from '../content/calendar';
import { heroTex } from './sprites';

const MIRROR_X = 238;
const COUCH_X = 76;
const STAND_Y = 152;

export class HomeScene extends Phaser.Scene {
  private hero!: Phaser.GameObjects.Image;
  private props!: Phaser.GameObjects.Container;
  private hud!: Phaser.GameObjects.Container;
  private emote?: Phaser.GameObjects.Image;
  private loop?: Phaser.Time.TimerEvent;
  private bob?: Phaser.Tweens.Tween;
  private ice?: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Home');
  }

  create(): void {
    drawHome(this);
    this.props = this.add.container(0, 0);
    this.hud = this.add.container(0, 0).setDepth(10);
    this.hero = this.add.image(170, STAND_Y, heroTex(this.sex, 'idle')).setOrigin(0.5, 1).setDepth(5);
    this.refresh();
    this.registry.events.on('changedata-state', this.refresh, this);
    this.events.once('shutdown', () => this.registry.events.off('changedata-state', this.refresh, this));
    // Dust in the sunbeam.
    this.add.particles(0, 0, 'dot', {
      x: { min: 30, max: 90 },
      y: { min: 30, max: 120 },
      lifespan: 4000,
      speedY: { min: -3, max: 3 },
      speedX: { min: 2, max: 6 },
      alpha: { start: 0.35, end: 0 },
      scale: 0.5,
      frequency: 500,
    });
  }

  private get sex() {
    return this.state?.athlete.sex ?? 'male';
  }

  private tex(pose: 'idle' | 'flex' | 'run' | 'slump'): string {
    return heroTex(this.sex, pose);
  }

  private get state(): GameState | undefined {
    return this.registry.get('state') as GameState | undefined;
  }

  private refresh(): void {
    const s = this.state;
    if (!s) return;
    const a = s.athlete;
    this.props.removeAll(true);
    this.hud.removeAll(true);

    // Takeaway boxes pile up next to the couch.
    const boxes = Math.min(6, s.flags.takeaway ?? 0);
    for (let i = 0; i < boxes; i++) {
      const x = 128 + (i % 3) * 9;
      const y = 150 - Math.floor(i / 3) * 8;
      this.props.add(this.add.rectangle(x, y, 9, 8, 0xf4f1ea).setStrokeStyle(1, 0x1a1423).setOrigin(0, 1));
      this.props.add(this.add.rectangle(x + 1, y - 5, 7, 2, 0xe04848).setOrigin(0, 0));
    }
    // NUCLEAR SUNRISE glows on the floor until it is binned.
    if (s.flags.dennisBought && !s.flags.nuclearBinned && !s.flags.nuclearFinished) {
      const tub = this.add.rectangle(150, 162, 12, 14, 0xf2994a).setStrokeStyle(1, 0x1a1423).setOrigin(0.5, 1);
      const glow = this.add.circle(150, 155, 14, 0xf2994a, 0.25);
      this.tweens.add({ targets: glow, alpha: 0.05, scale: 1.3, duration: 700, yoyo: true, repeat: -1 });
      this.props.add([glow, tub]);
    }
    // Unpaid bills when money is low.
    if (a.money < 60) {
      for (let i = 0; i < 4; i++) this.props.add(this.add.rectangle(96 + i * 5, 166 + (i % 2) * 2, 9, 6, 0xf4f1ea).setStrokeStyle(1, 0x1a1423).setAngle(i * 12 - 18));
    }
    // Trophies for podium finishes.
    s.results
      .filter((r) => r.place >= 1 && r.place <= 3 && r.best > 0)
      .slice(-5)
      .forEach((r, i) => {
        const color = r.place === 1 ? 0xf2c94c : r.place === 2 ? 0xc9c3d6 : 0xc9845e;
        this.props.add(this.add.rectangle(158 + i * 10, 61, 6, 8, color).setStrokeStyle(1, 0x1a1423).setOrigin(0, 1));
        this.props.add(this.add.rectangle(159 + i * 10, 61, 4, 2, 0x1a1423).setOrigin(0, 0));
      });

    // HUD: season, week, what's next.
    const next = s.seasonOver ? undefined : nextEvent(s.week);
    this.hud.add(this.add.rectangle(0, 0, VW, 14, 0x1a1423, 0.75).setOrigin(0, 0));
    this.hud.add(pixelText(this, 4, 3, s.seasonOver ? `SEASON ${s.season} · DONE` : `SEASON ${s.season} · WEEK ${s.week}`, '#f2c94c'));
    if (next) {
      const label = next.week === s.week ? `SAT: ${next.name.toUpperCase()}` : `W${next.week}: ${next.name.toUpperCase()}`;
      this.hud.add(pixelText(this, VW - 4, 3, label.slice(0, 24), '#f4f1ea').setOrigin(1, 0));
    }
    this.hud.add(pixelText(this, 168, 78, `W${s.week}`, '#f4f1ea'));

    this.startBehaviour();
  }

  update(): void {
    if (this.ice?.active) this.ice.setPosition(this.hero.x - 7, this.hero.y - 18);
  }

  private say(emote: string, ms = 1600): void {
    this.emote?.destroy();
    const e = this.add.image(this.hero.x + 8, this.hero.y - 34, `emote-${emote}`).setOrigin(0.5, 1).setDepth(8).setScale(0);
    this.emote = e;
    this.tweens.add({ targets: e, scale: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: e, y: e.y - 2, duration: 500, yoyo: true, repeat: -1 });
    this.time.delayedCall(ms, () => e.destroy());
  }

  private walkTo(x: number, then: () => void): void {
    const dist = Math.abs(this.hero.x - x);
    this.hero.setFlipX(x < this.hero.x);
    this.hero.setTexture(this.tex('idle')).setAngle(0).setScale(1);
    this.tweens.add({ targets: this.hero, x, duration: dist * 22, onComplete: then });
    this.tweens.add({ targets: this.hero, y: STAND_Y - 2, duration: 120, yoyo: true, repeat: Math.floor((dist * 22) / 240) });
  }

  private startBehaviour(): void {
    const s = this.state;
    if (!s) return;
    const a = s.athlete;
    this.loop?.remove();
    this.bob?.stop();
    this.tweens.killTweensOf(this.hero);
    this.hero.setY(STAND_Y).setAngle(0).setScale(1).clearTint();

    if (a.energy < 35) {
      // Exhausted: collapsed on the couch.
      this.hero.setPosition(COUCH_X, 132).setTexture(this.tex('slump')).setAngle(-8).setFlipX(false);
      this.bob = this.tweens.add({ targets: this.hero, scaleY: 0.96, duration: 1400, yoyo: true, repeat: -1 });
      this.say('zzz', 99999);
      return;
    }
    this.hero.setTexture(this.tex('idle'));
    if (a.injuryDays > 0) {
      this.ice = this.add.rectangle(0, 0, 6, 4, 0x9fd3e6).setStrokeStyle(1, 0x1a1423).setDepth(6);
      this.props.add(this.ice);
    } else {
      this.ice = undefined;
    }
    this.bob = this.tweens.add({ targets: this.hero, scaleY: 0.97, duration: 700, yoyo: true, repeat: -1 });
    const act = () => {
      const roll = Math.random();
      if (roll < 0.4) {
        this.walkTo(MIRROR_X, () => {
          this.hero.setFlipX(false).setTexture(a.injuryDays > 0 ? this.tex('idle') : this.tex('flex'));
          this.say(a.injuryDays > 0 ? 'sweat' : a.mood > 55 ? 'star' : '?');
          this.cameras.main.shake(80, 0.002);
          this.time.delayedCall(1400, () => this.hero.setTexture(this.tex('idle')));
        });
      } else if (roll < 0.65) {
        this.walkTo(178, () => this.say(s.week >= 7 ? '!' : '?', 1200));
      } else if (roll < 0.85) {
        this.walkTo(COUCH_X + 60, () => this.say(a.mood < 45 ? 'sweat' : a.money < 60 ? 'money' : 'music', 1200));
      } else {
        this.say(a.mood > 60 ? 'love' : 'zzz', 1200);
      }
    };
    this.time.delayedCall(600, act);
    this.loop = this.time.addEvent({ delay: 4200, loop: true, callback: act });
  }
}
