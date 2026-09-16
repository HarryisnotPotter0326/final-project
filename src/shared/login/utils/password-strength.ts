import { PasswordRuleResult } from '../models/password-rule-result.model';

export type PasswordStrengthLevel = 'weak' | 'mid' | 'strong';

/**
 * 依「通過規則數」轉換為 0~100 分
 * - 這樣可以維持你的 UI tokens（只用 primary + filter/opacity），不會有商業化配色。
 */
export const calcStrengthScore = (rules: PasswordRuleResult[]): number => {
    const total = Math.max(1, rules.length);
    const passed = rules.filter((r) => r.passed).length;
    return Math.min(100, Math.round((passed / total) * 100));
};

export const calcStrengthLevel = (score: number): PasswordStrengthLevel => {
    if (score >= 100) return 'strong';
    if (score >= 60) return 'mid';
    return 'weak';
};

export const strengthLabelZh = (level: PasswordStrengthLevel): string => {
    if (level === 'strong') return '強度：強';
    if (level === 'mid') return '強度：中';
    return '強度：弱';
};