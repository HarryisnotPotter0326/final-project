import { Component, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';

import { AuthApiService } from '../security/auth-api.service';
import { APP_BRAND } from '../config/brand.config';

// 已依需求先註解：註冊/修改密碼 UI 不使用
// import { RouterLink } from '@angular/router';
// import { RegisterPasswordFacade } from './services/register-password.facade';
// import { PasswordHintsComponent } from './components/password-hints/password-hints.component';
// import { ConfirmHintComponent } from './components/confirm-hint/confirm-hint.component';

// 原本有 login / register，現在只保留 login
type AuthMode = 'login';
// type AuthMode = 'login' | 'register';

@Component({
  selector: 'app-login-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonModule,
    CardModule,
    CheckboxModule,
    InputTextModule,
    PasswordModule,

    // 已依需求先註解：註冊/修改密碼 UI 不使用
    // RouterLink,
    // PasswordHintsComponent,
    // ConfirmHintComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginPageComponent {
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  protected mode: AuthMode = 'login';
  protected readonly brandName = APP_BRAND.name;
  protected readonly brandSubtitle = APP_BRAND.subtitle;

  // Login
  protected account = '';
  protected password = '';
  protected rememberMe = true;

  // 已依需求先註解：註冊欄位不使用
  // protected registerName = '';
  // protected registerEmail = '';

  protected isSubmitting = false;
  protected errorMessage = '';

  // 已依需求先註解：註冊密碼 facade 不使用
  // protected readonly registerPwd = new RegisterPasswordFacade();

  // 已依需求先註解：登入/註冊切換不再使用
  /*
  setMode(next: AuthMode): void {
    if (this.isSubmitting || this.mode === next) return;

    this.errorMessage = '';
    this.mode = next;

    if (next !== 'register') {
      this.registerPwd.resetUIState();
    }

    this.cdr.markForCheck();
  }
  */

  submit(): void {
    this.onSubmit();
  }

  onSubmit(): void {
    if (this.isSubmitting) return;

    this.errorMessage = '';

    if (!this.account || !this.password) {
      this.errorMessage = '請輸入帳號與密碼';
      this.cdr.markForCheck();
      return;
    }

    this.isSubmitting = true;
    this.cdr.markForCheck();

    this.authApi
      .login(this.account, this.password, this.rememberMe)
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe((success) => {
        if (success) {
          void this.router.navigateByUrl('/');
        } else {
          this.errorMessage = '登入失敗，請確認帳號或密碼是否正確';
          this.cdr.markForCheck();
        }
      });
  }

  // 已依需求先註解：註冊流程不再使用
  /*
  onRegister(): void {
    if (this.isSubmitting) return;

    if (!this.registerEmail || !this.registerPwd.password() || !this.registerPwd.confirm()) {
      this.errorMessage = '請完整填寫註冊資訊';
      this.cdr.markForCheck();
      return;
    }

    if (!this.registerPwd.allRulesPassed()) {
      this.errorMessage = '密碼未符合規則，請依照提示調整';
      this.cdr.markForCheck();
      return;
    }

    if (!this.registerPwd.passwordsMatch()) {
      this.errorMessage = '兩次輸入的密碼不一致';
      this.cdr.markForCheck();
      return;
    }

    this.errorMessage = '註冊功能尚未串接 API（TODO）';
    this.cdr.markForCheck();
  }
  */
}
