import { STORAGE_KEYS } from '../../constants/storageKeys';
import { StorageService } from '../storage/StorageService';
import {
  DEFAULT_SENSORY_SETTINGS,
  SensorySettings,
  SensorySettingsSchema,
} from '../../types/sensory';

export class SoundSynthesizer {
  private static audioCtx: AudioContext | null = null;

  private static getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.audioCtx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        try {
          this.audioCtx = new AudioCtxClass();
        } catch {
          return null;
        }
      }
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    return this.audioCtx;
  }

  /**
   * โหลดการตั้งค่าประสาทสัมผัสพร้อมตรวจสอบด้วย SensorySettingsSchema (SSR-safe)
   */
  public static getSettings(): SensorySettings {
    if (typeof window === 'undefined') {
      return { ...DEFAULT_SENSORY_SETTINGS };
    }

    const validated = StorageService.getItem(
      STORAGE_KEYS.SENSORY_SETTINGS,
      SensorySettingsSchema
    );
    if (!validated) {
      return { ...DEFAULT_SENSORY_SETTINGS };
    }

    return { ...validated };
  }

  /**
   * อัปเดตและบันทึกการตั้งค่าประสาทสัมผัสพร้อมตรวจสอบด้วย Zod Schema (SSR-safe)
   */
  public static updateSettings(newSettings: Partial<SensorySettings>): SensorySettings {
    const current = this.getSettings();
    const candidate = { ...current, ...newSettings };
    const validation = SensorySettingsSchema.safeParse(candidate);

    if (!validation.success) {
      console.warn('[SoundSynthesizer] Invalid sensory settings ignored:', validation.error.issues);
      return current;
    }

    const updated = { ...validation.data };
    if (typeof window !== 'undefined') {
      StorageService.setItem(STORAGE_KEYS.SENSORY_SETTINGS, updated);
    }
    return updated;
  }

  /**
   * รีเซ็ตการตั้งค่าเสียงและสัมผัสกลับเป็นค่าเริ่มต้น (SSR-safe)
   */
  public static resetSettings(): SensorySettings {
    const defaults = { ...DEFAULT_SENSORY_SETTINGS };
    if (typeof window !== 'undefined') {
      StorageService.setItem(STORAGE_KEYS.SENSORY_SETTINGS, defaults);
    }
    return defaults;
  }

  /**
   * เสียงเหรียญตกลงกระปุก (Coin Drop Chime)
   * สั่นตอบสนองแยกอิสระจาก soundEnabled ผ่าน playHaptic()
   */
  public static playCoinSound(): void {
    const settings = this.getSettings();

    // Haptic ทำงานอิสระตาม hapticEnabled แม้ปิดเสียงไว้
    this.playHaptic([20, 40, 20]);

    if (!settings.soundEnabled) return;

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

      gain1.gain.setValueAtTime(Math.max(0.001, 0.3 * vol), now);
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

      gain2.gain.setValueAtTime(Math.max(0.001, 0.15 * vol), now + 0.02);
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
   * สั่นตอบสนองแยกอิสระจาก soundEnabled ผ่าน playHaptic()
   */
  public static playCelebrationSound(): void {
    const settings = this.getSettings();

    // Haptic ทำงานอิสระตาม hapticEnabled แม้ปิดเสียงไว้
    this.playHaptic([40, 60, 40, 60, 80]);

    if (!settings.soundEnabled) return;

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

        gain.gain.setValueAtTime(Math.max(0.001, 0.25 * vol), startTime);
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

      gain.gain.setValueAtTime(Math.max(0.001, 0.08 * settings.volume), now);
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
   * ตรวจสอบเฉพาะ hapticEnabled อิสระจาก soundEnabled (SSR-safe)
   */
  public static playHaptic(pattern: number[] = [15]): void {
    if (typeof window === 'undefined') return;

    const settings = this.getSettings();
    if (!settings.hapticEnabled) return;

    const nav =
      (typeof window.navigator !== 'undefined' ? window.navigator : undefined) ||
      (typeof navigator !== 'undefined' ? navigator : undefined);

    if (nav && typeof nav.vibrate === 'function') {
      try {
        nav.vibrate(pattern);
      } catch {
        // Fallback
      }
    }
  }
}
