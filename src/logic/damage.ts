import { CONFIG } from '../config';

export function nailDamage(hasFury: boolean): number {
  const base = CONFIG.NAIL_DAMAGE;
  return hasFury ? Math.ceil(base * CONFIG.FURY_MULT) : base;
}
