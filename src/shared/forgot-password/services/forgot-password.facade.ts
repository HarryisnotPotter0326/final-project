// src/app/forgot-password/services/forgot-password.facade.ts
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AuthApiService } from '../../security/auth-api.service';
import { ForgotPasswordState } from '../models/forgot-password-state.model';
import { ForgotPasswordStep } from '../models/forgot-password-step.model';
import { isValidEmail } from '../utils/email.util';
import { sanitizeOtp, isOtpComplete } from '../utils/otp.util';
import { DEFAULT_PASSWORD_POLICY } from '../../login/models/password-policy.model';
import { evaluatePasswordRules } from '../../login/utils/password-rules';
import {
  calcStrengthLevel,
  calcStrengthScore,
  strengthLabelZh,
} from '../../login/utils/password-strength';

@Injectable()
export class ForgotPasswordFacade {
  private readonly api = inject(AuthApiService);

  private readonly state = signal<ForgotPasswordState>({
    step: 'email',
    email: '',
    otp: '',
    newPassword: '',
    confirmPassword: '',
    isSubmitting: false,
    errorMessage: '',
  });

  // ========== selectors ==========
  readonly step = computed(() => this.state().step);
  readonly email = computed(() => this.state().email);
  readonly otp = computed(() => this.state().otp);
  readonly isSubmitting = computed(() => this.state().isSubmitting);
  readonly errorMessage = computed(() => this.state().errorMessage);

  readonly emailValid = computed(() => isValidEmail(this.email()));
  readonly otpComplete = computed(() => isOtpComplete(this.otp()));

  // password state
  readonly newPassword = computed(() => this.state().newPassword);
  readonly confirmPassword = computed(() => this.state().confirmPassword);

  readonly passwordRules = computed(() =>
    evaluatePasswordRules(this.newPassword(), DEFAULT_PASSWORD_POLICY),
  );
  readonly allRulesPassed = computed(() => this.passwordRules().every((r) => r.passed));

  readonly passwordStrengthScore = computed(() => calcStrengthScore(this.passwordRules()));
  readonly passwordStrengthLevel = computed(() => calcStrengthLevel(this.passwordStrengthScore()));
  readonly passwordStrengthLabel = computed(() =>
    this.allRulesPassed() ? '密碼符合規則' : strengthLabelZh(this.passwordStrengthLevel()),
  );

  readonly passwordsMatch = computed(() => {
    const p = this.newPassword();
    const c = this.confirmPassword();
    if (!p || !c) return false;
    return p === c;
  });

  readonly canSubmitEmail = computed(() => this.emailValid() && !this.isSubmitting());
  readonly canVerifyOtp = computed(() => this.otpComplete() && !this.isSubmitting());
  readonly canSubmitReset = computed(
    () => this.allRulesPassed() && this.passwordsMatch() && !this.isSubmitting(),
  );

  // 避免 OTP auto-advance 連續觸發
  private readonly lastAutoAdvancedOtp = signal<string>('');

  constructor() {
    // OTP 6 碼後自動進入 reset
    effect(() => {
      if (this.step() !== 'otp') return;

      const otp = sanitizeOtp(this.otp());
      if (otp.length !== 6) return;

      if (this.lastAutoAdvancedOtp() === otp) return;
      this.lastAutoAdvancedOtp.set(otp);

      this.verifyOtp();
    });
  }

  // ========== reducers ==========
  private patch(p: Partial<ForgotPasswordState>) {
    this.state.update((s) => ({ ...s, ...p }));
  }

  setEmail(email: string) {
    this.patch({ email: (email ?? '').trim(), errorMessage: '' });
  }

  setOtp(otp: string) {
    this.patch({ otp: sanitizeOtp(otp), errorMessage: '' });
  }

  setNewPassword(p: string) {
    this.patch({ newPassword: p ?? '', errorMessage: '' });
  }

  setConfirmPassword(p: string) {
    this.patch({ confirmPassword: p ?? '', errorMessage: '' });
  }

  // ========== actions ==========
  goTo(step: ForgotPasswordStep) {
    this.patch({ step, errorMessage: '' });
  }

  backToLoginResetState() {
    this.state.set({
      step: 'email',
      email: '',
      otp: '',
      newPassword: '',
      confirmPassword: '',
      isSubmitting: false,
      errorMessage: '',
    });
    this.lastAutoAdvancedOtp.set('');
  }

  /** Step1：寄送驗證碼 */
  sendCode() {
    if (!this.canSubmitEmail()) {
      this.patch({ errorMessage: '請輸入有效的 Email' });
      return;
    }

    this.patch({ isSubmitting: true, errorMessage: '' });

    this.api
      .requestPasswordChangeCode(this.email())
      .pipe(finalize(() => this.patch({ isSubmitting: false })))
      .subscribe((res) => {
        if (!res.ok) {
          this.patch({ errorMessage: res.message || '寄送驗證碼失敗，請稍後再試' });
          return;
        }

        // 進入 OTP step
        this.patch({ step: 'otp', otp: '' });
        this.lastAutoAdvancedOtp.set('');
      });
  }

  resendCode() {
    this.sendCode();
  }

  /** Step2：OTP 驗證 */
  verifyOtp() {
    if (!this.canVerifyOtp()) return;

    // 直接進 reset
    this.patch({ step: 'reset', errorMessage: '' });
  }

  /** Step3：用 code + password 修改 */
  resetPassword() {
    if (!this.canSubmitReset()) {
      if (!this.allRulesPassed()) {
        this.patch({ errorMessage: '密碼未符合規則，請依照提示調整' });
        return;
      }
      if (!this.passwordsMatch()) {
        this.patch({ errorMessage: '兩次輸入的密碼不一致' });
        return;
      }
      return;
    }

    if (!this.otpComplete()) {
      this.patch({ errorMessage: '請輸入 6 位驗證碼' });
      this.goTo('otp');
      return;
    }

    this.patch({ isSubmitting: true, errorMessage: '' });

    this.api
      .changePasswordByCode(this.otp(), this.newPassword())
      .pipe(finalize(() => this.patch({ isSubmitting: false })))
      .subscribe((res) => {
        if (!res.ok) {
          // Invalid or expired code
          this.patch({ errorMessage: res.message || '修改失敗，請稍後再試' });
          return;
        }

        this.patch({ step: 'done' });
      });
  }
}
