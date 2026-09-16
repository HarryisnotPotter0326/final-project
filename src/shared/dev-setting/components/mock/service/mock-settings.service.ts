import { Injectable, computed, signal } from '@angular/core';

import { MockSettings } from '../model/mock-settings.model';

const DEFAULT_MOCK_SETTINGS: MockSettings = {
  enabled: false,
};

const STORAGE_KEY = 'mock-settings';

@Injectable({ providedIn: 'root' })
export class MockSettingsService {
  private readonly settings = signal<MockSettings>(this.loadSettings());

  readonly enabled = computed(() => this.settings().enabled);

  setEnabled(enabled: boolean): void {
    const next = { ...this.settings(), enabled };
    this.settings.set(next);
    this.persistSettings(next);
  }

  toggle(): void {
    this.setEnabled(!this.settings().enabled);
  }

  private loadSettings(): MockSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return DEFAULT_MOCK_SETTINGS;
      }

      const parsed = JSON.parse(raw) as Partial<MockSettings>;
      return {
        ...DEFAULT_MOCK_SETTINGS,
        ...parsed,
      };
    } catch {
      return DEFAULT_MOCK_SETTINGS;
    }
  }

  private persistSettings(settings: MockSettings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }
}
