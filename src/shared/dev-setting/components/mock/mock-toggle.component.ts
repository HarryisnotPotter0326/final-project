import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { PanelModule } from 'primeng/panel';
import { TagModule } from 'primeng/tag';

import { MockSettingsService } from './service/mock-settings.service';

@Component({
  selector: 'app-mock-toggle',
  standalone: true,
  imports: [FormsModule, PanelModule, ToggleSwitchModule, TagModule],
  templateUrl: './mock-toggle.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './mock-toggle.component.scss',
})
export class MockToggleComponent {
  private readonly mockSettings = inject(MockSettingsService);
  protected readonly enabled = this.mockSettings.enabled;

  setEnabled(value: boolean): void {
    this.mockSettings.setEnabled(Boolean(value));
  }
}
