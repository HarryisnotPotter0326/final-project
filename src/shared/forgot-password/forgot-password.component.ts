import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';

import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';

import { ForgotPasswordFacade } from './services/forgot-password.facade';
import { EmailStepComponent } from './components/email-step/email-step.component';
import { OtpStepComponent } from './components/otp-step/otp-step.component';
import { ResetStepComponent } from './components/reset-step/reset-step.component';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CardModule, ButtonModule, EmailStepComponent, OtpStepComponent, ResetStepComponent],
  providers: [ForgotPasswordFacade],
  templateUrl: './forgot-password.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private readonly router = inject(Router);
  readonly facade = inject(ForgotPasswordFacade);

  backToLogin(): void {
    this.facade.backToLoginResetState();
    void this.router.navigateByUrl('/login');
  }
}
