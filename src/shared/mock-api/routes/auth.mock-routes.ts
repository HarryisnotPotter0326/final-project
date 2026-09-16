import { HttpRequest, HttpResponse } from '@angular/common/http';
import { MockRoute } from '../mock-api.router';

type LoginResponse = {
  accessToken: string;
  refreshToken: string;
};

type ForgotPasswordForgotResponse = {
  sessionId: string;
};

type ForgotPasswordValidResponse = {
  valid: boolean;
  alive: boolean;
};

type ForgotPasswordResetResponse = {
  success: boolean;
};

const createMockToken = (expiresInSeconds: number): string => {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    }),
  );
  const signature = btoa('mock-signature');
  return `${header}.${payload}.${signature}`;
};

const respondWithTokens = (_request: HttpRequest<unknown>): HttpResponse<LoginResponse> => {
  return new HttpResponse({
    status: 200,
    body: {
      accessToken: createMockToken(60 * 60),
      refreshToken: createMockToken(60 * 60 * 24 * 7),
    },
  });
};

/** ===== Forgot Password mock store ===== */
type ForgotSession = {
  email: string;
  code: string; // 6碼
  expiresAt: number; // ms
  verified: boolean;
};

const FORGOT_TTL_MS = 10 * 60 * 1000; // 10分鐘（你可改）

const forgotSessionStore = new Map<string, ForgotSession>();

const randomId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const randomOtp6 = (): string => Math.floor(100000 + Math.random() * 900000).toString();

const isAlive = (s?: ForgotSession): boolean => !!s && Date.now() <= s.expiresAt;

const extractSessionId = (path: string): string | null => {
  // /auth/password/{sessionId}/valid or /reset
  const m = path.match(/^\/auth\/password\/([^/]+)\/(valid|reset)$/);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
};

const handleForgotPassword = (request: HttpRequest<any>): HttpResponse<ForgotPasswordForgotResponse> => {
  const email = (request.body?.email ?? '').toString().trim();
  if (!email) return new HttpResponse({ status: 400, body: { sessionId: '' } });

  const sessionId = randomId();
  const code = randomOtp6();

  forgotSessionStore.set(sessionId, {
    email,
    code,
    expiresAt: Date.now() + FORGOT_TTL_MS,
    verified: false,
  });

  // mock 才印：讓你開發時能直接拿到 code
  // eslint-disable-next-line no-console
  console.log(`[MOCK] forgot-password code => email=${email}, code=${code}, sessionId=${sessionId}`);

  return new HttpResponse({
    status: 200,
    body: { sessionId },
  });
};

const handleValidateOtp = (request: HttpRequest<any>): HttpResponse<ForgotPasswordValidResponse> => {
  const path = new URL(request.url, window.location.origin).pathname;
  const sessionId = extractSessionId(path) ?? '';
  const code = (request.body?.code ?? '').toString().trim();

  const session = forgotSessionStore.get(sessionId);
  const alive = isAlive(session);
  if (!alive) return new HttpResponse({ status: 200, body: { valid: false, alive: false } });

  const valid = session!.code === code;
  if (valid) {
    session!.verified = true;
    forgotSessionStore.set(sessionId, session!);
  }

  return new HttpResponse({
    status: 200,
    body: { valid, alive: true },
  });
};

const handleResetPassword = (request: HttpRequest<any>): HttpResponse<ForgotPasswordResetResponse> => {
  const path = new URL(request.url, window.location.origin).pathname;
  const sessionId = extractSessionId(path) ?? '';
  const newPassword = (request.body?.newPassword ?? '').toString();

  const session = forgotSessionStore.get(sessionId);
  const alive = isAlive(session);
  if (!alive || !session?.verified) return new HttpResponse({ status: 200, body: { success: false } });

  // mock 基本檢查（你之後可改成共用 password policy）
  if (!newPassword || newPassword.length < 8) return new HttpResponse({ status: 200, body: { success: false } });

  // 視為更新成功：清掉 session
  forgotSessionStore.delete(sessionId);

  return new HttpResponse({
    status: 200,
    body: { success: true },
  });
};


export const authMockRoutes: MockRoute[] = [
  {
    method: 'POST',
    path: '/login',
    handler: respondWithTokens,
  },
  {
    method: 'POST',
    path: '/api/auth/refresh',
    handler: respondWithTokens,
  },
  /** ===== Forgot Password: 依你的說明書 ===== */
  {
    method: 'POST',
    path: '/auth/password/forgot',
    handler: handleForgotPassword,
  },
  {
    method: 'POST',
    path: /^\/auth\/password\/[^/]+\/valid$/,
    handler: handleValidateOtp,
  },
  {
    method: 'POST',
    path: /^\/auth\/password\/[^/]+\/reset$/,
    handler: handleResetPassword,
  },
];
