// Tiny pixel-art toolkit: draw rectangles into a grid, auto-outline it, turn it into a Phaser texture.
// All art in Phase 1 is code-drawn, so it is ours, license-free, and easy for agents to change.
import Phaser from 'phaser';

export type Grid = (string | null)[][];

export const OUTLINE = '#1a1423';

export function grid(w: number, h: number): Grid {
  return Array.from({ length: h }, () => Array<string | null>(w).fill(null));
}

export function rect(g: Grid, x: number, y: number, w: number, h: number, c: string | null): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (yy >= 0 && yy < g.length && xx >= 0 && xx < g[0].length) g[yy][xx] = c;
    }
  }
}

export const px = (g: Grid, x: number, y: number, c: string | null) => rect(g, x, y, 1, 1, c);

/** Every empty pixel next to a filled one becomes outline. */
export function outline(g: Grid, c = OUTLINE): Grid {
  const out = g.map((row) => [...row]);
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[0].length; x++) {
      if (g[y][x]) continue;
      const n = [g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]];
      if (n.some((v) => v && v !== c)) out[y][x] = c;
    }
  }
  return out;
}

/** A small icon from text rows: 'x' = main colour, 'o' = second colour, anything else transparent. */
export function pattern(rows: string[], main: string, second = OUTLINE): Grid {
  return rows.map((r) => [...r].map((ch) => (ch === 'x' ? main : ch === 'o' ? second : null)));
}

export function addTexture(scene: Phaser.Scene, key: string, g: Grid): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const canvas = document.createElement('canvas');
  canvas.width = g[0].length;
  canvas.height = g.length;
  const ctx = canvas.getContext('2d')!;
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  scene.textures.addCanvas(key, canvas);
}
