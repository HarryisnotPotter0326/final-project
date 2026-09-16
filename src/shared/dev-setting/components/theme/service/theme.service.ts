import { Injectable, computed, signal } from '@angular/core';
import { updatePrimaryPalette, updateSurfacePalette, useTheme } from '@primeuix/themes';
import type { PaletteDesignToken } from '@primeuix/themes/types';
import { palette as primePalette } from '@primeuix/styled';

import { ThemeMode, ThemePreset } from '../model/theme-settings.model';
import {
  PRIME_NG_THEME_CHOICES,
  PRIME_NG_THEME_OPTIONS,
  PRIME_NG_THEME_PRESET,
} from '../../../../../theme/primeng-theme';

type ThemeSettings = {
  mode: ThemeMode;
  preset: ThemePreset;
  primary?: string;
  surface?: string;
};

const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'light',
  preset: 'lara',
};

const DEFAULT_PRIMARY = '#f97316';
const DEFAULT_SURFACE = '#0f172a';
const THEME_STORAGE_KEY = 'app-theme-settings';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly settings = signal<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  private primaryTimer?: ReturnType<typeof setTimeout>;
  private surfaceTimer?: ReturnType<typeof setTimeout>;
  private presetTimer?: ReturnType<typeof setTimeout>;

  readonly mode = computed(() => this.settings().mode);
  readonly preset = computed(() => this.settings().preset);
  readonly primary = computed(() => this.settings().primary ?? DEFAULT_PRIMARY);
  readonly surface = computed(() => this.settings().surface ?? DEFAULT_SURFACE);

  constructor() {
    const stored = this.loadSettings();
    if (stored) {
      this.settings.set({ ...DEFAULT_THEME_SETTINGS, ...stored });
    }

    const current = this.settings();
    this.applyMode(current.mode);
    this.applyPreset(current.preset);
    this.applyPrimary(current.primary ?? DEFAULT_PRIMARY);
    this.applySurface(current.surface ?? DEFAULT_SURFACE);
  }

  setMode(mode: ThemeMode): void {
    this.settings.update((current) => ({ ...current, mode }));
    this.applyMode(mode);
    this.persistSettings();
  }

  setPreset(preset: ThemePreset): void {
    this.settings.update((current) => ({ ...current, preset }));
    this.applyPreset(preset);
    this.persistSettings();
  }

  setPrimaryColor(color: string): void {
    this.settings.update((current) => ({ ...current, primary: color }));
    if (this.primaryTimer) {
      clearTimeout(this.primaryTimer);
    }
    this.primaryTimer = setTimeout(() => this.applyPrimary(color), 120);
    this.persistSettings();
  }

  setSurfaceColor(color: string): void {
    this.settings.update((current) => ({ ...current, surface: color }));
    if (this.surfaceTimer) {
      clearTimeout(this.surfaceTimer);
    }
    this.surfaceTimer = setTimeout(() => this.applySurface(color), 120);
    this.persistSettings();
  }

  private applyMode(mode: ThemeMode): void {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    root.dataset['theme'] = mode;
  }

  private applyPreset(preset: ThemePreset): void {
    if (typeof document === 'undefined') {
      return;
    }

    const themePreset = PRIME_NG_THEME_CHOICES[preset] ?? PRIME_NG_THEME_PRESET;
    useTheme({ preset: themePreset, options: PRIME_NG_THEME_OPTIONS });

    const current = this.settings();
    const resolvedPrimary = current.primary ?? this.getCssVar('--p-primary-color', DEFAULT_PRIMARY);
    const resolvedSurface = current.surface ?? this.getCssVar('--p-surface-0', DEFAULT_SURFACE);

    if (!current.primary || !current.surface) {
      this.settings.update((snapshot) => ({
        ...snapshot,
        primary: snapshot.primary ?? resolvedPrimary,
        surface: snapshot.surface ?? resolvedSurface,
      }));
    }

    if (this.presetTimer) {
      clearTimeout(this.presetTimer);
    }

    this.presetTimer = setTimeout(() => {
      this.applyPrimary(resolvedPrimary);
      this.applySurface(resolvedSurface);
    }, 0);
  }

  private applyPrimary(color: string): void {
    if (!color) {
      return;
    }

    const primaryScale = primePalette(color) as PaletteDesignToken;
    updatePrimaryPalette(primaryScale);
  }

  private applySurface(color: string): void {
    if (!color) {
      return;
    }

    const surfaceScale = primePalette(color) as PaletteDesignToken;
    updateSurfacePalette(surfaceScale);
  }

  private getCssVar(name: string, fallback: string): string {
    if (typeof document === 'undefined') {
      return fallback;
    }

    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  private persistSettings(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(this.settings()));
  }

  private loadSettings(): ThemeSettings | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as ThemeSettings;
      const normalized: ThemeSettings = { ...DEFAULT_THEME_SETTINGS, ...parsed };
      if (!normalized.primary || normalized.primary === '') {
        delete normalized.primary;
      }
      if (!normalized.surface || normalized.surface === '') {
        delete normalized.surface;
      }
      return normalized;
    } catch {
      return null;
    }
  }
}
