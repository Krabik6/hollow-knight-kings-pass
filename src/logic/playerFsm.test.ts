import { describe, it, expect } from 'vitest';
import { nextState, type FsmInput } from './playerFsm';

const base: FsmInput = { onGround: true, vy: 0, moving: false, hurt: false, dead: false };

describe('player FSM', () => {
  it('idle -> run when moving', () => expect(nextState('idle', { ...base, moving: true })).toBe('run'));
  it('run -> idle when stopped', () => expect(nextState('run', base)).toBe('idle'));
  it('grounded -> fall when airborne and falling', () =>
    expect(nextState('run', { ...base, onGround: false, vy: 100 })).toBe('fall'));
  it('airborne rising = jump', () =>
    expect(nextState('idle', { ...base, onGround: false, vy: -300 })).toBe('jump'));
  it('jump -> fall at apex', () =>
    expect(nextState('jump', { ...base, onGround: false, vy: 10 })).toBe('fall'));
  it('fall -> idle on landing', () => expect(nextState('fall', base)).toBe('idle'));
  it('hurt overrides everything except dead', () =>
    expect(nextState('run', { ...base, hurt: true })).toBe('hurt'));
  it('dead is terminal', () => expect(nextState('hurt', { ...base, dead: true })).toBe('dead'));
});
