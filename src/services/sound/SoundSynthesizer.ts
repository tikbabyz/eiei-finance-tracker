import { STORAGE_KEYS } from '../../constants/storageKeys';
import { StorageService } from '../storage/StorageService';
import { SensorySettings } from '../../types/sensory';

export class SoundSynthesizer {
  private static audioCtx: AudioContext | null = null;

  private static getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        this.audioCtx = new AudioCtxClass();
      }
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    return this.audioCtx;
  }

  public static getSettings(): SensorySettings {
    const data = StorageService.getItem<SensorySettings>(STORAGE_KEYS.SENSORY_SETTINGS);
    return {
      soundEnabled: data?.soundEnabled ?? true,
      hapticEnabled: data?.hapticEnabled ?? true,
      tiltEnabled: data?.tiltEnabled ?? true,
      volume: data?.volume ?? 0.5,
    };
  }

  public static updateSettings(newSettings: Partial<SensorySettings>): SensorySettings {
    const current = this.getSettings();
    const updated = { ...current, ...newSettings };
    StorageService.setItem(STORAGE_KEYS.SENSORY_SETTINGS, updated);
    return updated;
  }

  /**
   * เสียงเหรียญตกลงกระปุก (Coin Drop Chime)
   * สังเคราะห์คลื่นเสียง Sine 2 ระดับความถี่ที่ประสานกัน (B5: 987Hz และ E6: 1318Hz)
   */
  public static playCoinSound(): void {
    const settings = this.getSettings();
    if (!settings.soundEnabled) return;

    this.playHaptic([20, 40, 20]);

    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const vol = settings.volume;

      // Tone 1: High clink (B5 -> 987.77 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(987.77, now);
      osc1.frequency.exponentialRampToValueAtTime(1318.51, now + 0.08); // E6

      gain1.gain.setValueAtTime(0.3 * vol, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.36);

      // Tone 2: Resonance sparkle (B6 -> 1975.5 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1975.53, now + 0.02);

      gain2.gain.setValueAtTime(0.15 * vol, now + 0.02);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.02);
      osc2.stop(now + 0.46);
    } catch {
      // AudioContext failure gracefully ignored
    }
  }

  /**
   * เสียงเฉลิมฉลองเมื่อบรรลุเป้าหมาย (Celebration Fanfare Chord)
   * สังเคราะห์คอร์ด Major (C5 - E5 - G5 - C6)
   */
  public static playCelebrationSound(): void {
    const settings = this.getSettings();
    if (!settings.soundEnabled) return;

    this.playHaptic([40, 60, 40, 60, 80]);

    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const vol = settings.volume;
      const frequencies = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

      frequencies.forEach((freq, idx) => {
        const startTime = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.25 * vol, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.65);
      });
    } catch {
      // Graceful fallback
    }
  }

  /**
   * เสียงคลิกนุ่มนวลตอบสนองการกดปุ่ม (Tactile Click)
   */
  public static playClickSound(): void {
    const settings = this.getSettings();
    if (!settings.soundEnabled) return;

    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.03);

      gain.gain.setValueAtTime(0.08 * settings.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.035);
    } catch {
      // Graceful fallback
    }
  }

  /**
   * สั่นตอบสนองบนอุปกรณ์พกพา (Haptic Vibration)
   */
  public static playHaptic(pattern: number[] = [15]): void {
    const settings = this.getSettings();
    if (!settings.hapticEnabled) return;

    if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Fallback
      }
    }
  }
}
