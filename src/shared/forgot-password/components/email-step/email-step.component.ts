import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-forgot-email-step',
  standalone: true,
  imports: [FormsModule, InputTextModule, ButtonModule],
  templateUrl: './email-step.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './email-step.component.scss',
})
export class EmailStepComponent {
  @Input() email = '';
  @Input() disabled = false;

  @Output() emailChange = new EventEmitter<string>();
  @Output() submit = new EventEmitter<void>();
}
