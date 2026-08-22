import type { AppSettings } from './types';

export const CONFIG_STORAGE_KEY = 'laberinto-laser-virtual.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  sensitivity: 0.012,
  mirror: true,
  resolution: 'balanced',
  minConfidence: 0.48,
  smoothing: 0.68,
  volume: 0.42,
  reducedMotion: false,
  diagnostics: false,
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function loadSettings(): AppSettings {
  try {
    const stored = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_SETTINGS };
    const parsed: unknown = JSON.parse(stored);
    if (!isObject(parsed)) return { ...DEFAULT_SETTINGS };
    return {
      ...DEFAULT_SETTINGS,
      sensitivity: typeof parsed.sensitivity === 'number' ? Math.min(0.05, Math.max(0.004, parsed.sensitivity)) : DEFAULT_SETTINGS.sensitivity,
      mirror: typeof parsed.mirror === 'boolean' ? parsed.mirror : DEFAULT_SETTINGS.mirror,
      resolution: parsed.resolution === 'performance' ? 'performance' : 'balanced',
      minConfidence: typeof parsed.minConfidence === 'number' ? Math.min(0.9, Math.max(0.2, parsed.minConfidence)) : DEFAULT_SETTINGS.minConfidence,
      smoothing: typeof parsed.smoothing === 'number' ? Math.min(0.92, Math.max(0.35, parsed.smoothing)) : DEFAULT_SETTINGS.smoothing,
      volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT_SETTINGS.volume,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
      diagnostics: typeof parsed.diagnostics === 'boolean' ? parsed.diagnostics : DEFAULT_SETTINGS.diagnostics,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be disabled in private browsing; the current session still works.
  }
}
