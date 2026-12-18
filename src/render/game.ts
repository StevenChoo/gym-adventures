// Phaser setup and the small bridge the DOM UI uses to talk to it.
import Phaser from 'phaser';
import { createTextures } from './sprites';
import { HomeScene } from './HomeScene';
import { HighlightScene, type HighlightData } from './HighlightScene';
import { VH, VW } from './backgrounds';
import type { GameState, LogEntry } from '../sim/types';

class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    createTextures(this);
    this.scene.start('Home');
  }
}

export interface Stage {
  setState(s: GameState): void;
  playHighlights(entries: LogEntry[], intro?: string): Promise<void>;
  skipAll(): void;
}

export async function createStage(parent: HTMLElement, initial: GameState): Promise<Stage> {
  // Text is drawn into canvases, so the pixel font has to be loaded before the first frame.
  try {
    await document.fonts.load('8px "Press Start 2P"');
  } catch {
    // Fall back to monospace.
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: VW,
    height: VH,
    backgroundColor: '#14101c',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
    scene: [BootScene, HomeScene, HighlightScene],
    banner: false,
  });
  game.registry.set('state', initial);
  (window as unknown as { __game?: Phaser.Game }).__game = game;

  return {
    setState(s) {
      game.registry.set('state', structuredClone(s));
    },
    playHighlights(entries, intro) {
      return new Promise((resolve) => {
        if (entries.length === 0) return resolve();
        game.events.once('highlights-done', () => resolve());
        const data: HighlightData = { entries, intro };
        game.scene.getScenes(true).forEach((sc) => sc.scene.key !== 'Highlight' && game.scene.stop(sc.scene.key));
        game.scene.start('Highlight', data);
      });
    },
    skipAll() {
      game.events.emit('skip-all');
    },
  };
}
