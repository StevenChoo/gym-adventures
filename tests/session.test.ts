import { describe, expect, it } from 'vitest';
import { OfflineSession, countdown, packText, unpackText } from '../src/ui/session';
import { migrateV1 } from '../src/ui/save';
import { newGame } from '../src/sim/engine';

describe('offline session', () => {
  it('creates a town, applies the plan and the coach, and plays weeks for everyone', async () => {
    const s = OfflineSession.create('Fleur', 'female');
    expect((await s.town()).length).toBe(8);
    s.update({ intervention: { kind: 'rest' }, plan: ['heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'heavy', 'heavy'] });
    expect(s.me().intervention).toEqual({ kind: 'rest' });
    const res = await s.play();
    expect(res.week).toBe('1-1');
    expect(s.me().intervention).toBeUndefined();
    expect(s.me().weeks[0].days.slice(4)).toEqual(['rest', 'rest', 'rest']);
    expect(s.data.town.members.every((m) => m.weeks.length === 1)).toBe(true);
    const bot = s.data.town.members[1];
    const v = await s.visit(bot.id!);
    expect(v.member.name).toBe(bot.athlete.name);
  });

  it('starts the next season for the whole town', async () => {
    const s = OfflineSession.create('Bram', 'male');
    s.simSeason();
    expect(s.button().label).toContain('START SEASON 2');
    await s.play();
    expect(s.data.town.members.every((m) => m.season === 2 && !m.seasonOver)).toBe(true);
  });

  it('round-trips a copy link', async () => {
    const s = OfflineSession.create('Noor', 'female');
    await s.play();
    const text = await unpackText(await s.exportCopy());
    expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(s.data)));
  });

  it('migrates a save from before towns', () => {
    const old = newGame(3, 'Kevin', 'male');
    const m = migrateV1(old);
    expect(m.town.members[0].id).toBe('you');
    expect(m.town.members[0].athlete.name).toBe('Kevin');
    expect(m.town.members).toHaveLength(8);
  });

  it('compresses text for links', async () => {
    const big = JSON.stringify({ x: 'chicken and rice '.repeat(500) });
    const packed = await packText(big);
    expect(packed.length).toBeLessThan(big.length / 10);
    expect(packed).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('formats the countdown', () => {
    expect(countdown(3 * 86400000 + 4 * 3600000)).toBe('3D 4H');
    expect(countdown(5 * 60000)).toBe('5M');
    expect(countdown(-1)).toBe('A MOMENT');
  });
});
