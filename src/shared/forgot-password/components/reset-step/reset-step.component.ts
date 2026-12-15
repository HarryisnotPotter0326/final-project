import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';

import { PasswordRuleResult } from '../../../login/models/password-rule-result.model';

@Component({
  selector: 'app-forgot-reset-step',
  standalone: true,
  imports: [FormsModule, PasswordModule, ButtonModule],
  templateUrl: './reset-step.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./reset-step.component.scss'],
})
export class ResetStepComponent {
  @Input() disabled = false;
  @Input() newPassword = '';
  @Output() newPasswordChange = new EventEmitter<string>();
  @Input() confirmPassword = '';
  @Output() confirmPasswordChange = new EventEmitter<string>();
  @Input() rules: PasswordRuleResult[] = [];
  @Input() strengthScore = 0;
  @Input() strengthLevel: 'weak' | 'mid' | 'strong' = 'weak';
  @Input() allRulesPassed = false;
  @Input() passwordsMatch = false;
  @Output() submit = new EventEmitter<void>();

  protected showHints = false;

  protected onFocus() {
    this.showHints = true;
  }
  protected onBlur() {
    this.showHints = (this.newPassword ?? '').length > 0;
  }
}
