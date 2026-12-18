// Locations, drawn with rectangles. 320×180 internal resolution; everything snaps to whole pixels.
import Phaser from 'phaser';
import type { Location } from '../sim/types';

export const VW = 320;
export const VH = 180;
export const FONT = '"Press Start 2P", monospace';
export const FLOOR_Y = 150;

export function pixelText(scene: Phaser.Scene, x: number, y: number, text: string, color = '#ffffff', size = 8) {
  return scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color }).setResolution(1);
}

const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;

function fill(g: Phaser.GameObjects.Graphics, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle(hex(c), 1);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawHome(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  fill(g, '#3d3552', 0, 0, VW, 132);
  for (let x = 8; x < VW; x += 16) fill(g, '#443b5c', x, 0, 4, 128);
  fill(g, '#2a2238', 0, 126, VW, 6);
  fill(g, '#6b4a3a', 0, 132, VW, 48);
  for (let y = 140; y < VH; y += 10) fill(g, '#5c3f31', 0, y, VW, 1);
  for (let x = 0; x < VW; x += 40) fill(g, '#5c3f31', x + ((x / 40) % 2) * 20, 132, 1, 48);
  // window
  fill(g, '#e8dcc8', 22, 22, 64, 60);
  fill(g, '#7ec8e3', 26, 26, 56, 52);
  fill(g, '#a8dcef', 26, 26, 56, 20);
  fill(g, '#ffffff', 36, 34, 14, 4);
  fill(g, '#ffffff', 40, 31, 8, 3);
  fill(g, '#e8dcc8', 53, 26, 2, 52);
  fill(g, '#e8dcc8', 26, 51, 56, 2);
  fill(g, '#c94f5f', 18, 18, 8, 70);
  fill(g, '#c94f5f', 82, 18, 8, 70);
  // couch
  fill(g, '#1a1423', 27, 99, 96, 35);
  fill(g, '#9b3a4c', 28, 100, 94, 14);
  fill(g, '#b5485a', 28, 113, 94, 14);
  fill(g, '#9b3a4c', 28, 108, 10, 24);
  fill(g, '#9b3a4c', 112, 108, 10, 24);
  fill(g, '#c75c6c', 40, 112, 34, 4);
  fill(g, '#c75c6c', 76, 112, 34, 4);
  fill(g, '#2a2238', 32, 132, 4, 4);
  fill(g, '#2a2238', 114, 132, 4, 4);
  // shelf
  fill(g, '#1a1423', 149, 61, 82, 5);
  fill(g, '#7a5236', 150, 62, 80, 3);
  // protein tub on shelf
  fill(g, '#1a1423', 205, 43, 16, 19);
  fill(g, '#f4f1ea', 206, 44, 14, 17);
  fill(g, '#e04848', 206, 50, 14, 5);
  fill(g, '#22262e', 206, 44, 14, 3);
  // calendar
  fill(g, '#1a1423', 159, 75, 38, 34);
  fill(g, '#f4f1ea', 160, 76, 36, 32);
  fill(g, '#e04848', 160, 76, 36, 8);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) fill(g, '#c9c3d6', 163 + c * 6, 88 + r * 6, 4, 4);
  // mirror
  fill(g, '#1a1423', 249, 39, 30, 88);
  fill(g, '#c9a24a', 250, 40, 28, 86);
  fill(g, '#9fd3e6', 253, 43, 22, 80);
  fill(g, '#c9eaf5', 256, 50, 2, 10);
  fill(g, '#c9eaf5', 259, 46, 2, 6);
  // plant
  fill(g, '#1a1423', 293, 113, 16, 20);
  fill(g, '#c9845e', 294, 114, 14, 18);
  fill(g, '#3a9a4a', 291, 92, 20, 22);
  fill(g, '#5db05d', 295, 86, 12, 14);
  // dumbbell
  fill(g, '#1a1423', 222, 155, 24, 7);
  fill(g, '#4a5260', 223, 156, 6, 5);
  fill(g, '#4a5260', 239, 156, 6, 5);
  fill(g, '#9aa3b2', 229, 158, 10, 2);
  return g;
}

function drawGym(scene: Phaser.Scene) {
  const g = scene.add.graphics();
  fill(g, '#2f3b4c', 0, 0, VW, 140);
  fill(g, '#26303e', 0, 0, VW, 14);
  for (let x = 30; x < VW; x += 90) fill(g, '#e8f4ff', x, 16, 40, 3);
  // wall mirror strip
  fill(g, '#1a1423', 0, 40, VW, 62);
  fill(g, '#6f8fa8', 0, 41, VW, 60);
  for (let x = 20; x < VW; x += 70) fill(g, '#93b2c9', x, 44, 3, 54);
  // plate pegs
  for (let i = 0; i < 4; i++) {
    fill(g, '#1a1423', 250 + i * 16, 20, 14, 14);
    fill(g, i % 2 ? '#3a3a4a' : '#a02c2c', 251 + i * 16, 21, 12, 12);
    fill(g, '#c9c3d6', 256 + i * 16, 26, 2, 2);
  }
  // poster
  fill(g, '#1a1423', 18, 20, 66, 18);
  fill(g, '#f2c94c', 19, 21, 64, 16);
  pixelText(scene, 23, 25, 'NO PAIN', '#1a1423', 8);
  // floor
  fill(g, '#22262e', 0, 140, VW, 40);
  for (let x = 0; x < VW; x += 32) fill(g, '#1b1e25', x, 140, 1, 40);
  fill(g, '#3a3f4a', 0, 140, VW, 2);
  // dumbbell rack
  fill(g, '#1a1423', 230, 112, 80, 30);
  fill(g, '#4a5260', 231, 113, 78, 4);
  for (let i = 0; i < 6; i++) fill(g, '#7a8494', 234 + i * 12, 119, 9, 6);
  for (let i = 0; i < 6; i++) fill(g, '#7a8494', 234 + i * 12, 129, 9, 6);
}

function drawParty(scene: Phaser.Scene) {
  const g = scene.add.graphics();
  fill(g, '#2a1838', 0, 0, VW, 140);
  fill(g, '#22122e', 0, 140, VW, 40);
  for (let x = 0; x < VW; x += 24) fill(g, '#301c40', x, 0, 12, 140);
  // bar counter
  fill(g, '#1a1423', 200, 96, 120, 46);
  fill(g, '#7a4a2a', 201, 97, 119, 10);
  fill(g, '#5c3820', 201, 107, 119, 34);
  for (let i = 0; i < 5; i++) {
    fill(g, '#1a1423', 212 + i * 20, 80, 6, 17);
    fill(g, ['#e04848', '#f2c94c', '#3a9a4a', '#4aa3e0', '#f2994a'][i], 213 + i * 20, 81, 4, 15);
  }
  // string lights (twinkle)
  const colors = [0xf2c94c, 0xe04878, 0x4aa3e0, 0x8bd450, 0xf2994a];
  for (let i = 0; i < 20; i++) {
    const x = 8 + i * 16;
    const y = 12 + Math.round(Math.sin(i * 0.8) * 5) + (i % 2) * 2;
    const light = scene.add.rectangle(x, y, 3, 3, colors[i % colors.length]);
    scene.tweens.add({ targets: light, alpha: 0.35, duration: 400 + (i % 4) * 150, yoyo: true, repeat: -1, delay: i * 70 });
  }
  g.lineStyle(1, 0x1a1423, 1);
  g.beginPath();
  for (let i = 0; i < 20; i++) g.lineTo(8 + i * 16, 12 + Math.round(Math.sin(i * 0.8) * 5) + (i % 2) * 2);
  g.strokePath();
}

function drawPark(scene: Phaser.Scene) {
  const g = scene.add.graphics();
  fill(g, '#8fd3f4', 0, 0, VW, 120);
  fill(g, '#b5e3f7', 0, 0, VW, 40);
  fill(g, '#ffffff', 40, 20, 30, 6);
  fill(g, '#ffffff', 46, 16, 16, 5);
  fill(g, '#ffffff', 220, 30, 36, 6);
  fill(g, '#f2e05a', 280, 14, 16, 16);
  // trees
  for (const [x, s] of [[20, 1], [90, 0.8], [250, 1.1], [300, 0.9]] as const) {
    fill(g, '#1a1423', x - 3, 120 - 30 * s, 6, 30 * s + 2);
    fill(g, '#7a5236', x - 2, 120 - 30 * s, 4, 30 * s);
    fill(g, '#2f7a3a', x - 18 * s, 120 - 60 * s, 36 * s, 36 * s);
    fill(g, '#3a9a4a', x - 14 * s, 120 - 56 * s, 28 * s, 26 * s);
  }
  fill(g, '#5db05d', 0, 118, VW, 62);
  fill(g, '#4c9a4c', 0, 118, VW, 3);
  fill(g, '#d8c59a', 0, 144, VW, 14);
  fill(g, '#c9b486', 0, 156, VW, 2);
}

function drawStage(scene: Phaser.Scene) {
  const g = scene.add.graphics();
  fill(g, '#14101c', 0, 0, VW, VH);
  fill(g, '#5a1f2a', 0, 0, 24, 150);
  fill(g, '#5a1f2a', VW - 24, 0, 24, 150);
  fill(g, '#1a1423', 60, 20, 200, 20);
  fill(g, '#e04848', 61, 21, 198, 18);
  pixelText(scene, 84, 26, 'LOWLANDS BENCH OPEN', '#f4f1ea', 8);
  const cone = scene.add.triangle(160, 0, 0, 0, -70, 150, 70, 150, 0xfff3c4, 0.08).setOrigin(0, 0);
  scene.tweens.add({ targets: cone, alpha: 0.6, duration: 1200, yoyo: true, repeat: -1 });
  // platform
  fill(g, '#1a1423', 70, 140, 180, 12);
  fill(g, '#6b4a3a', 71, 141, 178, 10);
  fill(g, '#2a2238', 0, 152, VW, 28);
}

export function drawBackground(scene: Phaser.Scene, loc: Location): void {
  if (loc === 'home') drawHome(scene);
  else if (loc === 'gym') drawGym(scene);
  else if (loc === 'party') drawParty(scene);
  else if (loc === 'park') drawPark(scene);
  else drawStage(scene);
}
