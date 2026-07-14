import { describe, it, expect } from 'vitest';
import { GeoState } from './geo';

describe('GeoState', () => {
  it('collect accumulates', () => {
    const g = new GeoState();
    g.collect(3); g.collect(2);
    expect(g.carried).toBe(5);
  });
  it('death moves carried to shade', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();
    expect(g.carried).toBe(0);
    expect(g.shadeGeo).toBe(10);
    expect(g.shadeAlive).toBe(true);
  });
  it('killing shade returns geo', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();
    expect(g.onShadeKilled()).toBe(10);
    expect(g.shadeAlive).toBe(false);
    expect(g.shadeGeo).toBe(0);
  });
  it('dying with live shade loses old geo forever', () => {
    const g = new GeoState();
    g.collect(10); g.onDeath();
    g.collect(4); g.onDeath();
    expect(g.shadeGeo).toBe(4);
  });
});
