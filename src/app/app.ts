import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DevSettingsPanelComponent } from '../shared/dev-setting/dev-settings.component';
import { ThemeService } from '../shared/dev-setting/components/theme/service/theme.service';
import { LoadingService } from '../shared/security/loading.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, DevSettingsPanelComponent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('frontend');
  protected readonly loadingService = inject(LoadingService);

  constructor(private readonly themeService: ThemeService) {}
}
