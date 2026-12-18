import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, validatePack } from '../src/sim/pack';
import { HOOKS } from '../src/content/hooks';
import BASE_PACK from '../src/content/packs/base.json';

const tiny = (storylet: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  id: 'test',
  version: 1,
  minEngine: 1,
  storylets: [{ id: 's', title: 'S', location: 'gym', options: [{ id: 'o', weight: 1, steps: [{ tell: { text: 'Hi {n}.' } }] }], ...storylet }],
  ...extra,
});

describe('story packs', () => {
  it('accepts the base pack', () => {
    const r = validatePack(BASE_PACK, HOOKS);
    expect(r.ok ? [] : r.errors).toEqual([]);
  });

  it('accepts a minimal pack', () => {
    expect(validatePack(tiny({})).ok).toBe(true);
  });

  it('rejects a pack that needs a newer engine', () => {
    const r = validatePack({ ...tiny({}), minEngine: ENGINE_VERSION + 1 });
    expect(r.ok).toBe(false);
  });

  it('rejects unknown operations instead of running them', () => {
    const bad = tiny({ options: [{ id: 'o', weight: 1, steps: [{ eval: 'alert(1)' }, { tell: { text: 'x' } }] }] });
    expect(validatePack(bad).ok).toBe(false);
  });

  it('rejects randomness in a weight or condition', () => {
    expect(validatePack(tiny({ weight: { int: [0, 3] } })).ok).toBe(false);
    expect(validatePack(tiny({ when: { chance: 0.5 } })).ok).toBe(false);
  });

  it('rejects unknown references, placeholders and hooks', () => {
    expect(validatePack(tiny({ when: { '>': ['slider.charisma', 3] } })).ok).toBe(false);
    expect(validatePack(tiny({ options: [{ id: 'o', weight: 1, steps: [{ tell: { text: 'Hi {name}.' } }] }] })).ok).toBe(false);
    expect(validatePack(tiny({ options: [{ id: 'o', weight: 1, hook: 'nope' }] })).ok).toBe(false);
  });

  it('rejects an option that can end without text', () => {
    const bad = tiny({ options: [{ id: 'o', weight: 1, steps: [{ if: { chance: 0.5 }, then: [{ tell: { text: 'x' } }] }] }] });
    expect(validatePack(bad).ok).toBe(false);
  });
});
