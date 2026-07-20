import * as Tone from 'tone';

class AudioEngine {
  private ready = false;
  muted = false;

  toggleMute(): boolean {
    this.muted = !this.muted;
    Tone.getDestination().mute = this.muted;
    return this.muted;
  }

  async init() {
    if (this.ready) return;
    await Tone.start();
    this.ready = true;
    this.startMusic();
  }

  private startMusic() {
    const reverb = new Tone.Reverb({ decay: 8, wet: 0.5 }).toDestination();
    // slow melancholy piano, D minor
    const piano = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 1.5, sustain: 0.1, release: 2 },
      volume: -14,
    }).connect(reverb);
    const melody = ['D4', null, 'F4', null, 'A4', null, 'E4', null,
                    'D4', null, 'C4', null, 'D4', null, null, null];
    new Tone.Sequence((time, n) => { if (n) piano.triggerAttackRelease(n, '2n', time); },
      melody, '2n').start(0);
    // low pad drone
    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' }, volume: -22,
      envelope: { attack: 4, release: 6, sustain: 0.8 },
    } as Tone.SynthOptions).connect(reverb);
    new Tone.Loop(time => pad.triggerAttackRelease(['D2', 'A2'], '2m', time), '2m').start(0);
    // sparse water drips
    const drip = new Tone.MetalSynth({ volume: -26,
      envelope: { attack: 0.001, decay: 0.3, release: 0.1 } }).connect(reverb);
    new Tone.Loop(time => {
      if (Math.random() < 0.4) drip.triggerAttackRelease('C6', '32n', time);
    }, '1n').start('4n');
    Tone.getTransport().bpm.value = 60;
    Tone.getTransport().start();
  }

  setPaused(paused: boolean) {
    if (!this.ready) return;
    if (paused) Tone.getTransport().pause();
    else Tone.getTransport().start();
  }

  private blip(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = -18) {
    if (!this.ready) return;
    const s = new Tone.Synth({ oscillator: { type }, volume: vol,
      envelope: { attack: 0.001, decay: dur, sustain: 0, release: 0.02 } }).toDestination();
    s.triggerAttackRelease(freq, dur);
    setTimeout(() => s.dispose(), (dur + 0.3) * 1000);
  }

  private noise(dur = 0.1, vol = -16) {
    if (!this.ready) return;
    const n = new Tone.NoiseSynth({ volume: vol,
      envelope: { attack: 0.001, decay: dur, sustain: 0 } }).toDestination();
    n.triggerAttackRelease(dur);
    setTimeout(() => n.dispose(), (dur + 0.3) * 1000);
  }

  swing() { this.noise(0.06, -20); }
  hitEnemy() { this.blip(220, 0.06, 'square', -14); this.noise(0.05, -18); }
  jump() { this.blip(330, 0.05, 'sine', -22); }
  land() { this.noise(0.05, -22); }
  hurt() { this.blip(110, 0.2, 'sawtooth', -12); }
  enemyDie() { this.blip(160, 0.15, 'square', -14); this.noise(0.12, -14); }
  geoPickup() { this.blip(880, 0.05, 'sine', -20); this.blip(1320, 0.05, 'sine', -22); }
  wallBreak() { this.noise(0.3, -10); }
  playerDie() { this.blip(90, 0.6, 'sawtooth', -10); }
  shadeBurst() { this.blip(440, 0.3, 'sine', -14); }
  charmPickup() { this.blip(660, 0.1, 'sine', -14); this.blip(990, 0.15, 'sine', -14); }
  focusHeal() { this.blip(523, 0.12, 'sine', -16); this.blip(784, 0.18, 'sine', -16); }
  lifebloodPop() { this.blip(300, 0.12, 'sine', -14); this.noise(0.12, -16); }
  lifebloodGain() { this.blip(660, 0.08, 'sine', -18); this.blip(880, 0.12, 'sine', -18); }
  step() { this.noise(0.025, -34); }        // soft scuff of a footfall
  spikeHurt() { this.blip(90, 0.28, 'sawtooth', -10); this.noise(0.18, -14); }
}

export const audio = new AudioEngine();
