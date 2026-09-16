export interface ForgotPasswordForgotRequest {
    email: string;
}

export interface ForgotPasswordForgotResponse {
    sessionId: string;
}

export interface ForgotPasswordValidRequest {
    code: string;
}

export interface ForgotPasswordValidResponse {
    valid: boolean;
    alive: boolean;
}

export interface ForgotPasswordResetRequest {
    newPassword: string;
}

export interface ForgotPasswordResetResponse {
    success: boolean;
}