import { z } from 'zod';

export const SensorySettingsSchema = z.object({
  soundEnabled: z.boolean().default(true),
  hapticEnabled: z.boolean().default(true),
  tiltEnabled: z.boolean().default(true),
  volume: z.number().min(0).max(1).default(0.5),
});

export type SensorySettings = z.infer<typeof SensorySettingsSchema>;
