import { describe, it, expect } from 'vitest';
import { nailDamage } from './damage';

describe('nailDamage', () => {
  it('base damage is 1 without fury', () => expect(nailDamage(false)).toBe(1));
  it('fury multiplies by 1.75 and ceils: 2', () => expect(nailDamage(true)).toBe(2));
});
