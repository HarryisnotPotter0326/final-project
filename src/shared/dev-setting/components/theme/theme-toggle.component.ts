import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ColorPickerModule } from 'primeng/colorpicker';
import { PanelModule } from 'primeng/panel';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TagModule } from 'primeng/tag';

import { ThemeService } from './service/theme.service';
import { ThemeMode, ThemePreset } from './model/theme-settings.model';

@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  imports: [FormsModule, PanelModule, SelectButtonModule, ColorPickerModule, TagModule],
  templateUrl: './theme-toggle.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './theme-toggle.component.scss',
})
export class ThemeToggleComponent {
  private readonly themeService = inject(ThemeService);

  protected readonly mode = this.themeService.mode;
  protected readonly preset = this.themeService.preset;
  protected readonly primary = this.themeService.primary;
  protected readonly surface = this.themeService.surface;

  protected readonly modeOptions = [
    { label: 'Day', value: 'light' as ThemeMode },
    { label: 'Night', value: 'dark' as ThemeMode },
  ];

  protected readonly themeOptions = [
    { label: 'Aura', value: 'aura' as ThemePreset },
    { label: 'Lara', value: 'lara' as ThemePreset },
    { label: 'Material', value: 'material' as ThemePreset },
    { label: 'Nora', value: 'nora' as ThemePreset },
  ];

  protected readonly primarySwatches = ['#3b82f6', '#22c55e', '#f97316', '#a855f7'];
  protected readonly surfaceSwatches = ['#ffffff', '#f3f4f6', '#0f172a', '#111827'];

  setMode(mode: ThemeMode): void {
    this.themeService.setMode(mode);
  }

  setThemePreset(preset: ThemePreset): void {
    this.themeService.setPreset(preset);
  }

  setPrimaryColor(value: string | null | undefined): void {
    if (!value) return;
    const normalized = value.startsWith('#') ? value : `#${value}`;
    this.themeService.setPrimaryColor(normalized);
  }

  setSurfaceColor(value: string | null | undefined): void {
    if (!value) return;
    const normalized = value.startsWith('#') ? value : `#${value}`;
    this.themeService.setSurfaceColor(normalized);
  }

  protected isPrimaryActive(color: string): boolean {
    return this.primary().toLowerCase() === color.toLowerCase();
  }

  protected isSurfaceActive(color: string): boolean {
    return this.surface().toLowerCase() === color.toLowerCase();
  }
}
