import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { MockToggleComponent } from './components/mock/mock-toggle.component';
import { ThemeToggleComponent } from './components/theme/theme-toggle.component';

@Component({
  selector: 'app-dev-settings-panel',
  standalone: true,
  imports: [ThemeToggleComponent, MockToggleComponent, ButtonModule, DialogModule],
  templateUrl: './dev-setting.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './dev-settings.component.scss',
})
export class DevSettingsPanelComponent {
  protected readonly isOpen = signal(false);

  open(): void {
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
