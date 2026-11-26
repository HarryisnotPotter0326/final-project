import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { PasswordRuleResult } from '../../models/password-rule-result.model';
import { PasswordStrengthLevel, strengthLabelZh } from '../../utils/password-strength';

@Component({
  selector: 'app-password-hints',
  standalone: true,
  imports: [],
  templateUrl: './password-hints.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './password-hints.component.scss',
})
export class PasswordHintsComponent {
  @Input({ required: true }) open!: boolean;

  @Input({ required: true }) rules: PasswordRuleResult[] = [];
  @Input({ required: true }) score = 0;
  @Input({ required: true }) level: PasswordStrengthLevel = 'weak';
  @Input({ required: true }) allPassed = false;

  protected strengthLabel(): string {
    return this.allPassed ? '密碼符合規則' : strengthLabelZh(this.level);
  }
}
