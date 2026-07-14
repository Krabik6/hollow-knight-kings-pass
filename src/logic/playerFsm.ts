export type PlayerState = 'idle' | 'run' | 'jump' | 'fall' | 'hurt' | 'dead';

export interface FsmInput {
  onGround: boolean;
  vy: number;
  moving: boolean;
  hurt: boolean;
  dead: boolean;
}

export function nextState(s: PlayerState, i: FsmInput): PlayerState {
  if (i.dead) return 'dead';
  if (s === 'dead') return 'dead';
  if (i.hurt) return 'hurt';
  if (s === 'hurt') return 'hurt'; // released externally when knockback timer ends
  if (!i.onGround) return i.vy < 0 ? 'jump' : 'fall';
  return i.moving ? 'run' : 'idle';
}
