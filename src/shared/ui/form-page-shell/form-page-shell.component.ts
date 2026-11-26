import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-form-page-shell',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './form-page-shell.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './form-page-shell.component.scss',
})
export class FormPageShellComponent {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() errorMessage = '';
}
