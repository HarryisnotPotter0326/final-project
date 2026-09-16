import { PasswordPolicy } from '../models/password-policy.model';
import { PasswordRuleResult } from '../models/password-rule-result.model';

const SYMBOL_REGEX = /[^A-Za-z0-9]/;
const LOWER_REGEX = /[a-z]/;
const UPPER_REGEX = /[A-Z]/;
const NUMBER_REGEX = /[0-9]/;

export const evaluatePasswordRules = (password: string, policy: PasswordPolicy): PasswordRuleResult[] => {
    const pwd = password ?? '';

    return [
        { id: 'len', label: `至少 ${policy.minLength} 個字元`, passed: pwd.length >= policy.minLength },
        {
            id: 'lower',
            label: '包含小寫英文 (a-z)',
            passed: policy.requireLowercase ? LOWER_REGEX.test(pwd) : true,
        },
        {
            id: 'upper',
            label: '包含大寫英文 (A-Z)',
            passed: policy.requireUppercase ? UPPER_REGEX.test(pwd) : true,
        },
        {
            id: 'num',
            label: '包含數字 (0-9)',
            passed: policy.requireNumber ? NUMBER_REGEX.test(pwd) : true,
        },
        {
            id: 'sym',
            label: '包含特殊符號（例如 !@#$）',
            passed: policy.requireSymbol ? SYMBOL_REGEX.test(pwd) : true,
        },
    ];
};