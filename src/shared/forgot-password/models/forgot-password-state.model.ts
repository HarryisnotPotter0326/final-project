import { ForgotPasswordStep } from './forgot-password-step.model';

export interface ForgotPasswordState {
  step: ForgotPasswordStep;

  email: string;
  otp: string;

  newPassword: string;
  confirmPassword: string;

  isSubmitting: boolean;
  errorMessage: string;
}
