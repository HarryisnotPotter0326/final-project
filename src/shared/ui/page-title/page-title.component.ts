import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule, ButtonSeverity } from 'primeng/button';

@Component({
  selector: 'app-page-title',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './page-title.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./page-title.component.scss'],
})
export class PageTitleComponent {
  @Input() title = '';
  @Input() actionLabel?: string;
  @Input() actionIcon = 'pi pi-plus';
  // Default to 'success' severity for the action button, but can be overridden by the parent component.
  @Input() actionSeverity: ButtonSeverity = 'success';
  @Input() secondaryActionLabel?: string;
  @Input() secondaryActionIcon = 'pi pi-copy';
  @Input() secondaryActionSeverity: ButtonSeverity = 'secondary';
  @Output() actionClick = new EventEmitter<void>();
  @Output() secondaryActionClick = new EventEmitter<void>();
}
