import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { OtpInputComponent } from '../otp-input/otp-input.component';

@Component({
  selector: 'app-forgot-otp-step',
  standalone: true,
  imports: [ButtonModule, OtpInputComponent],
  templateUrl: './otp-step.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './otp-step.component.scss',
})
export class OtpStepComponent {
  @Input() email = '';
  @Input() otp = '';
  @Input() disabled = false;

  @Output() otpChange = new EventEmitter<string>();
  @Output() resend = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();
}
