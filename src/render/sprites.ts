// Character and prop sprites, built from rectangles. One builder, many people: change the look here.
import Phaser from 'phaser';
import { addTexture, grid, outline, pattern, rect, px, type Grid } from './pixels';
import type { Emote, NpcId, Pose, Sex } from '../sim/types';

interface Look {
  skin: string;
  skinShade: string;
  hair: string;
  top: string;
  topShade: string;
  tank: boolean; // shoulders and arms bare
  sleeves?: string; // sleeve colour when not a tank
  bottoms: string;
  shoes: string;
  socks?: string;
  band?: string;
  cap?: string;
  chain?: string;
  shades?: boolean;
  ponytail?: boolean;
  arms: 'big' | 'normal' | 'huge';
  legs: 'chicken' | 'normal';
}

export const HERO_LOOKS: Record<Sex, Look> = {
  // The Gym Bro: big arms, tiny legs (skips leg day), red sweatband.
  male: {
    skin: '#f0b48c', skinShade: '#c9845e', hair: '#3b2418', top: '#f4f1ea', topShade: '#c9c3d6', tank: true,
    bottoms: '#3657c9', shoes: '#f4f1ea', band: '#e04848', arms: 'big', legs: 'chicken',
  },
  // The Gym Girl: the same athlete and the same quirks, with a ponytail.
  female: {
    skin: '#f0b48c', skinShade: '#c9845e', hair: '#7a4a2a', top: '#f4f1ea', topShade: '#c9c3d6', tank: true,
    bottoms: '#3657c9', shoes: '#f4f1ea', band: '#e04848', ponytail: true, arms: 'big', legs: 'chicken',
  },
};

export const heroTex = (sex: Sex, pose: Pose) => `hero-${sex}-${pose}`;

export const LOOKS: Record<NpcId, Look> = {
  // Jens the CrossFitter: lime compression shirt, long socks, teal headband, legs for days.
  jens: {
    skin: '#f5c9a5', skinShade: '#d39a76', hair: '#e8c35a', top: '#8bd450', topShade: '#5fa83a', tank: false, sleeves: '#8bd450',
    bottoms: '#22262e', shoes: '#f2994a', socks: '#f4f1ea', band: '#2bb5a8', arms: 'normal', legs: 'normal',
  },
  // Dennis: purple hoodie, black cap, gold chain, sunglasses indoors.
  dennis: {
    skin: '#b87a52', skinShade: '#8f5a3a', hair: '#1a1423', top: '#6b3fa0', topShade: '#4e2c78', tank: false, sleeves: '#6b3fa0',
    bottoms: '#3a3a4a', shoes: '#22262e', cap: '#22262e', chain: '#f2c94c', shades: true, arms: 'normal', legs: 'normal',
  },
  // Curl Guy: yellow stringer, enormous arms, backwards red cap.
  curlguy: {
    skin: '#e8a87c', skinShade: '#bf7c52', hair: '#5a3a24', top: '#f2d94c', topShade: '#c9b032', tank: true,
    bottoms: '#2a2a3a', shoes: '#22262e', cap: '#e04848', arms: 'huge', legs: 'chicken',
  },
};

const W = 24;
const H = 32;

function person(l: Look, pose: Pose): Grid {
  const g = grid(W, H);
  const armSkin = l.tank ? l.skin : (l.sleeves ?? l.top);
  // Legs and shoes
  if (pose === 'run') {
    rect(g, 7, 24, 3, 4, l.skin);
    rect(g, 5, 27, 3, 2, l.socks ?? l.skin);
    rect(g, 3, 29, 5, 2, l.shoes);
    rect(g, 14, 24, 3, 3, l.skin);
    rect(g, 16, 26, 3, 2, l.socks ?? l.skin);
    rect(g, 17, 28, 4, 2, l.shoes);
  } else {
    const lw = l.legs === 'chicken' ? 2 : 3;
    rect(g, 8, 24, lw, 5, l.skin);
    rect(g, 16 - lw, 24, lw, 5, l.skin);
    if (l.socks) {
      rect(g, 8, 26, lw, 3, l.socks);
      rect(g, 16 - lw, 26, lw, 3, l.socks);
    }
    rect(g, 7, 29, 4, 2, l.shoes);
    rect(g, 13, 29, 4, 2, l.shoes);
  }
  // Shorts
  rect(g, 7, 20, 10, 4, l.bottoms);
  rect(g, 11, 23, 2, 1, null);
  // Torso
  if (l.tank) {
    rect(g, 6, 12, 12, 8, l.skin);
    rect(g, 8, 13, 8, 7, l.top);
    px(g, 8, 12, l.top);
    px(g, 15, 12, l.top);
  } else {
    rect(g, 6, 12, 12, 8, l.top);
  }
  rect(g, 7, 18, 10, 2, l.topShade);
  if (l.chain) {
    rect(g, 9, 13, 6, 1, l.chain);
    px(g, 11, 14, l.chain);
    px(g, 12, 14, l.chain);
  }
  // Arms
  const aw = l.arms === 'huge' ? 5 : l.arms === 'big' ? 4 : 2;
  if (pose === 'flex') {
    rect(g, 6 - aw - 1, 12, aw + 1, 3, armSkin);
    rect(g, 6 - aw - 1, 6, 3, 6, armSkin);
    rect(g, 6 - aw - 1, 4, 3, 2, l.skin);
    rect(g, 18, 12, aw + 1, 3, armSkin);
    rect(g, 18 + aw - 2, 6, 3, 6, armSkin);
    rect(g, 18 + aw - 2, 4, 3, 2, l.skin);
    if (aw >= 4) {
      rect(g, 6 - aw, 10, 2, 2, armSkin);
      rect(g, 18 + aw - 3, 10, 2, 2, armSkin);
    }
  } else if (pose === 'run') {
    rect(g, 6 - aw, 13, aw, 5, armSkin);
    rect(g, 6 - aw + 1, 18, 3, 2, l.skin);
    rect(g, 18, 13, aw, 4, armSkin);
    rect(g, 18 + Math.max(0, aw - 3), 17, 3, 2, l.skin);
  } else {
    rect(g, 6 - aw, 13, aw, 7, armSkin);
    rect(g, 18, 13, aw, 7, armSkin);
    if (aw >= 4) {
      rect(g, 6 - aw - 1, 14, 1, 3, armSkin);
      rect(g, 18 + aw, 14, 1, 3, armSkin);
    }
    rect(g, 6 - aw, 20, Math.min(aw, 3), 2, l.skin);
    rect(g, 18 + Math.max(0, aw - 3), 20, Math.min(aw, 3), 2, l.skin);
  }
  // Neck and head
  rect(g, 10, 11, 4, 1, l.skinShade);
  rect(g, 8, 2, 8, 9, l.skin);
  px(g, 8, 10, null);
  px(g, 15, 10, null);
  if (l.cap) {
    rect(g, 7, 1, 10, 3, l.cap);
    rect(g, 15, 3, 4, 1, l.cap);
  } else {
    rect(g, 8, 1, 8, 3, l.hair);
    px(g, 9, 0, l.hair);
    px(g, 12, 0, l.hair);
    px(g, 14, 0, l.hair);
    rect(g, 8, 4, 1, 3, l.hair);
    rect(g, 15, 4, 1, 3, l.hair);
  }
  if (l.ponytail) {
    rect(g, 8, 4, 1, 5, l.hair);
    rect(g, 15, 4, 1, 5, l.hair);
    rect(g, 16, 2, 2, 2, l.hair);
    rect(g, 17, 4, 2, 5, l.hair);
    px(g, 18, 9, l.hair);
  }
  if (l.band) rect(g, 8, 4, 8, 1, l.band);
  if (l.shades) {
    rect(g, 9, 6, 6, 1, '#111111');
    px(g, 10, 7, '#111111');
    px(g, 13, 7, '#111111');
  } else {
    px(g, 10, 6, '#1a1423');
    px(g, 13, 6, '#1a1423');
  }
  if (pose === 'slump') {
    rect(g, 11, 9, 2, 1, '#8c3b3b');
  } else {
    rect(g, 11, 8, 2, 1, '#8c3b3b');
    if (pose === 'flex') rect(g, 10, 8, 4, 1, '#8c3b3b');
  }
  return outline(g);
}

/** The athlete lying on a bench, side view. The arm and bar are separate sprites so they can move. */
function benchBody(l: Look): Grid {
  const g = grid(38, 18);
  rect(g, 4, 12, 28, 3, '#3a3a4a'); // pad
  rect(g, 6, 15, 2, 3, '#22262e');
  rect(g, 28, 15, 2, 3, '#22262e');
  // head (left), lying face up
  rect(g, 2, 5, 8, 7, l.skin);
  rect(g, 1, 5, 2, 6, l.hair);
  if (l.ponytail) rect(g, 0, 10, 3, 4, l.hair);
  if (l.band) rect(g, 3, 5, 1, 6, l.band);
  px(g, 7, 6, '#1a1423');
  rect(g, 8, 9, 1, 2, '#8c3b3b');
  // torso
  rect(g, 10, 7, 12, 5, l.tank ? l.top : l.top);
  rect(g, 10, 7, 3, 2, l.skin);
  // shorts and bent legs
  rect(g, 22, 8, 5, 4, l.bottoms);
  rect(g, 27, 8, 4, 3, l.skin);
  rect(g, 30, 11, 2, 4, l.skin);
  rect(g, 29, 15, 5, 2, l.shoes);
  return outline(g);
}

function arm(l: Look): Grid {
  const g = grid(6, 16);
  rect(g, 1, 0, 4, 3, l.skin); // fist
  rect(g, 1, 3, 4, 13, l.tank ? l.skin : (l.sleeves ?? l.top));
  return outline(g);
}

function plate(): Grid {
  const g = grid(18, 18);
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < 18; x++) {
      const d = Math.hypot(x - 8.5, y - 8.5);
      if (d < 8) g[y][x] = d < 2 ? '#c9c3d6' : d < 3 ? '#22262e' : d < 6.8 ? '#e04848' : '#a02c2c';
    }
  return outline(g);
}

function rack(): Grid {
  const g = grid(8, 40);
  rect(g, 2, 0, 3, 40, '#7a8494');
  rect(g, 0, 10, 6, 2, '#7a8494');
  rect(g, 0, 38, 8, 2, '#4a5260');
  return outline(g);
}

const EMOTES: Record<Emote, { rows: string[]; color: string }> = {
  '!': { rows: ['...x...', '...x...', '...x...', '...x...', '.......', '...x...'], color: '#e04848' },
  '?': { rows: ['..xxx..', '.x...x.', '....x..', '...x...', '.......', '...x...'], color: '#3657c9' },
  love: { rows: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], color: '#e04878' },
  angry: { rows: ['.xx.xx.', 'x.....x', '.......', 'x.....x', '.xx.xx.', '.......'], color: '#e04848' },
  sweat: { rows: ['...x...', '..xxx..', '.xxxxx.', '.xxxxx.', '..xxx..', '.......'], color: '#4aa3e0' },
  zzz: { rows: ['xxxx...', '..x....', '.x.....', 'xxxx...', '....xxx', '.....x.', '....xxx'], color: '#3657c9' },
  money: { rows: ['...x...', '.xxxxx.', 'x..x...', '.xxxxx.', '...x..x', '.xxxxx.', '...x...'], color: '#3a9a4a' },
  music: { rows: ['...xxxx', '...x..x', '...x..x', '.xxx.xx', '.xxx.xx', '.......'], color: '#8a4ad0' },
  star: { rows: ['...x...', '..xxx..', 'xxxxxxx', '.xxxxx.', '.xx.xx.', 'x.....x'], color: '#f2b632' },
  skull: { rows: ['.xxxxx.', 'xxxxxxx', 'xoxxxox', 'xxxxxxx', '.xx.xx.', '.x.x.x.'], color: '#f4f1ea' },
};

function bubble(e: Emote): Grid {
  const g = grid(13, 14);
  rect(g, 1, 1, 11, 10, '#ffffff');
  px(g, 1, 1, null);
  px(g, 11, 1, null);
  px(g, 1, 10, null);
  px(g, 11, 10, null);
  rect(g, 5, 11, 3, 1, '#ffffff');
  px(g, 6, 12, '#ffffff');
  const icon = pattern(EMOTES[e].rows, EMOTES[e].color, '#1a1423');
  icon.forEach((row, y) => row.forEach((c, x) => c && px(g, 3 + x, 3 + y - (icon.length > 6 ? 1 : 0), c)));
  return outline(g);
}

export const POSES: Pose[] = ['idle', 'flex', 'run', 'slump'];

/** Draw an athlete onto a plain canvas, for the character-creation preview. */
export function drawPreview(canvas: HTMLCanvasElement, sex: Sex, scale = 4): void {
  const g = person(HERO_LOOKS[sex], 'flex');
  canvas.width = g[0].length * scale;
  canvas.height = g.length * scale;
  const ctx = canvas.getContext('2d')!;
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
}

export function createTextures(scene: Phaser.Scene): void {
  for (const [who, look] of Object.entries(LOOKS)) {
    for (const pose of POSES) addTexture(scene, `${who}-${pose}`, person(look, pose));
  }
  for (const sex of ['male', 'female'] as Sex[]) {
    for (const pose of POSES) addTexture(scene, heroTex(sex, pose), person(HERO_LOOKS[sex], pose));
    addTexture(scene, `bench-body-${sex}`, benchBody(HERO_LOOKS[sex]));
    addTexture(scene, `arm-${sex}`, arm(HERO_LOOKS[sex]));
  }
  addTexture(scene, 'plate', plate());
  addTexture(scene, 'rack', rack());
  for (const e of Object.keys(EMOTES) as Emote[]) addTexture(scene, `emote-${e}`, bubble(e));
  const dot = grid(2, 2);
  rect(dot, 0, 0, 2, 2, '#ffffff');
  addTexture(scene, 'dot', dot);
  const drop = grid(2, 3);
  rect(drop, 0, 1, 2, 2, '#7cc4f0');
  px(drop, 0, 0, '#7cc4f0');
  addTexture(scene, 'drop', drop);
}
