// Skylark Run — all sound is synthesized with WebAudio; no audio files.
// A low engine drone follows the throttle, wind rises with speed, and short
// blips mark rings, landings and crashes.
export class SkylarkSounds {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    // Engine: two detuned saws through a low-pass filter.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const second = this.ctx.createOscillator();
    second.type = 'sawtooth';
    second.frequency.value = 93;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    second.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    second.start();
    this.engineSecond = second;
    // Wind: looped filtered noise.
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 800;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.ctx.destination);
    noise.start();
  }

  /** Called every frame while flying: drone pitch follows throttle, wind speed. */
  update(throttle, speed) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
    this.engineSecond.frequency.setTargetAtTime(78 + throttle * 102, t, 0.1);
    this.engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.15);
    this.windGain.gain.setTargetAtTime(Math.max(0, (speed - 50) / 170) * 0.05, t, 0.2);
  }

  idle() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.2);
    this.windGain.gain.setTargetAtTime(0, t, 0.2);
  }

  blip(freq, when, duration, type = 'sine', volume = 0.16) {
    if (!this.ctx || !this.enabled) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  ring(centre) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.blip(880, t, 0.18);
    this.blip(1318, t + 0.09, 0.26);
    if (centre) this.blip(1760, t + 0.18, 0.3);
  }

  thud() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.blip(70, t, 0.5, 'triangle', 0.4);
    this.blip(48, t + 0.05, 0.6, 'sine', 0.35);
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((freq, i) => this.blip(freq, t + i * 0.12, 0.4));
  }

  click() {
    if (!this.ctx) return;
    this.blip(1200, this.ctx.currentTime, 0.06, 'square', 0.06);
  }
}
