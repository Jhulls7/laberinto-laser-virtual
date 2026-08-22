import { clamp } from '../utils/math';

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private volume = 0.42;
  private enabled = true;
  private lastProximity = 0;
  private lastImpactAt = 0;

  public setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.master) this.master.gain.value = this.enabled ? this.volume * 0.22 : 0;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.master) this.master.gain.value = enabled ? this.volume * 0.22 : 0;
  }

  public async unlock(): Promise<void> {
    if (!this.enabled) return;
    if (!this.context) {
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextConstructor) return;
      this.context = new AudioContextConstructor();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume * 0.22;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') await this.context.resume();
  }

  public async startAmbient(): Promise<void> {
    await this.unlock();
    if (!this.context || !this.master || this.ambient) return;
    this.ambient = this.context.createOscillator();
    this.ambientGain = this.context.createGain();
    this.ambient.type = 'sine';
    this.ambient.frequency.value = 54;
    this.ambientGain.gain.value = 0.035;
    this.ambient.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    this.ambient.start();
  }

  public updateProximity(value: number, reducedMotion: boolean): void {
    if (!this.enabled || !this.context || !this.master) return;
    const now = performance.now();
    if (value > 0.74 && now - this.lastProximity > (reducedMotion ? 1400 : 750)) {
      this.lastProximity = now;
      this.tone(220 + value * 90, 0.08, 'square');
    }
  }

  public impact(): void {
    const now = performance.now();
    if (now - this.lastImpactAt < 300) return;
    this.lastImpactAt = now;
    this.tone(92, 0.22, 'sawtooth');
    window.setTimeout(() => this.tone(48, 0.16, 'triangle'), 80);
  }

  public checkpoint(): void {
    this.tone(580, 0.08, 'sine');
    window.setTimeout(() => this.tone(860, 0.12, 'sine'), 60);
  }

  public exit(): void {
    this.tone(420, 0.12, 'triangle');
    window.setTimeout(() => this.tone(720, 0.18, 'triangle'), 90);
  }

  public dispose(): void {
    this.ambient?.stop();
    this.ambient?.disconnect();
    this.ambientGain?.disconnect();
    this.master?.disconnect();
    void this.context?.close();
    this.ambient = null;
    this.ambientGain = null;
    this.master = null;
    this.context = null;
  }

  private tone(frequency: number, duration: number, type: OscillatorType): void {
    if (!this.enabled || !this.context || !this.master) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.34, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.04);
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
