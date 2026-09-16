import { computed, signal } from '@angular/core';
import { DEFAULT_PASSWORD_POLICY, PasswordPolicy } from '../models/password-policy.model';
import { evaluatePasswordRules } from '../utils/password-rules';
import { calcStrengthLevel, calcStrengthScore, PasswordStrengthLevel } from '../utils/password-strength';

export class RegisterPasswordFacade {
    // policy 可擴充：未來可由 config/後端下發
    private readonly policy = signal<PasswordPolicy>(DEFAULT_PASSWORD_POLICY);

    // ===== state =====
    readonly password = signal('');
    readonly confirm = signal('');

    readonly isFocused = signal(false);
    readonly touched = signal(false);

    // ===== ngModel adapters (ngModel 不能直接雙向綁 signal) =====
    get passwordModel(): string {
        return this.password();
    }
    set passwordModel(v: string) {
        const next = v ?? '';
        this.password.set(next);
        if (next.length > 0) this.touched.set(true);
    }

    get confirmModel(): string {
        return this.confirm();
    }
    set confirmModel(v: string) {
        this.confirm.set(v ?? '');
    }

    // ===== computed =====
    readonly rules = computed(() => evaluatePasswordRules(this.password(), this.policy()));
    readonly allRulesPassed = computed(() => this.rules().every((r) => r.passed));

    readonly strengthScore = computed(() => calcStrengthScore(this.rules()));
    readonly strengthLevel = computed<PasswordStrengthLevel>(() => calcStrengthLevel(this.strengthScore()));

    readonly passwordsMatch = computed(() => {
        const p = this.password();
        const c = this.confirm();
        if (!c) return false; // 沒輸入 confirm 不算 match（避免過早顯示 OK）
        return p === c;
    });

    readonly registerAllPassed = computed(() => this.allRulesPassed() && this.passwordsMatch());

    // 只在 focus 或開始輸入後展開
    readonly showHints = computed(() => this.isFocused() || this.touched());

    // ===== events =====
    onFocus(): void {
        this.isFocused.set(true);
    }

    onBlur(): void {
        this.isFocused.set(false);
        if (this.password().length > 0) this.touched.set(true);
    }

    resetUIState(): void {
        // 切換模式時讓畫面乾淨（你也可選擇不清 touched）
        this.isFocused.set(false);
    }
}