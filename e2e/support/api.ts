import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** E2E 用 API 用戶端：只允許 127.0.0.1／localhost。 */
export const API_BASE = process.env.XP_E2E_API ?? 'http://127.0.0.1:18080';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API_BASE)) {
  throw new Error(`E2E API 只允許本機：${API_BASE}`);
}

/** Liquibase 種子總部分部 ID（不是帳密）。 */
export const HQ_DEPT_ID = 'fd06e7b1-cdd9-41b7-98de-3fbab7bee6ac';

export type ApiResponse<T = any> = { status: number; body: { status: boolean; message: string; data: T; code?: number } };

export class Api {
  constructor(private readonly token: string | null) {}

  async call<T = any>(method: string, path: string, json?: unknown): Promise<ApiResponse<T>> {
    const res = await fetch(API_BASE + path, {
      method,
      headers: {
        ...(json === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : (null as never) };
  }

  get<T = any>(path: string) {
    return this.call<T>('GET', path);
  }

  post<T = any>(path: string, json: unknown) {
    return this.call<T>('POST', path, json);
  }

  put<T = any>(path: string, json: unknown) {
    return this.call<T>('PUT', path, json);
  }

  async ok<T = any>(method: string, path: string, json?: unknown): Promise<T> {
    const res = await this.call<T>(method, path, json);
    if (res.status !== 200) {
      throw new Error(`${method} ${path} → ${res.status} ${res.body?.message ?? ''}`);
    }
    return res.body.data;
  }
}

/** 以帳密呼叫 /api/auth/login 取得 Access Token。 */
export async function login(account: string, password: string): Promise<string> {
  const res = await new Api(null).post<{ accessToken: string }>('/api/auth/login', { account, password });
  if (res.status !== 200) {
    throw new Error(`login failed ${res.status}`);
  }
  return res.body.data.accessToken;
}

/**
 * 只供 global setup 建立測試帳號用：以「本次本機後端啟動時隨機產生的 JWT 密鑰」為種子管理員簽一張 10 分鐘的 Token。
 * 密鑰檔路徑由 XP_E2E_JWT_SECRET_FILE 提供，不是正式環境的密鑰。
 */
export function mintBootstrapToken(): string {
  const file = process.env.XP_E2E_JWT_SECRET_FILE;
  const userId = process.env.XP_E2E_ADMIN_ID;
  const roleId = process.env.XP_E2E_ADMIN_ROLE_ID;
  if (!file || !userId || !roleId) {
    throw new Error('需要 XP_E2E_JWT_SECRET_FILE、XP_E2E_ADMIN_ID、XP_E2E_ADMIN_ROLE_ID');
  }
  const secret = readFileSync(file, 'utf8').trim();
  const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS512' });
  const body = b64({ sub: userId, role: roleId, iat: now, exp: now + 600 });
  const signature = createHmac('sha512', Buffer.from(secret, 'utf8')).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${signature}`;
}

export function randomSuffix(): string {
  return randomBytes(3).toString('hex');
}

export function randomPassword(): string {
  return 'Xp' + randomBytes(12).toString('base64url') + '9';
}

/** 依權限碼建立「群組 → 角色 → 權限」並回傳角色 ID。 */
export async function createRole(admin: Api, codes: string[]): Promise<string> {
  const permissions = await admin.ok<{ content: { id: string; code: string }[] }>('GET', '/api/permissions?page=0&size=1000');
  const ids = permissions.content.filter((p) => codes.includes(p.code)).map((p) => p.id);
  if (ids.length !== codes.length) {
    throw new Error('部分權限碼不存在');
  }
  const group = await admin.ok<{ id: string }>('POST', '/api/groups', {
    name: `E2E-群組-${randomSuffix()}`,
    status: 'active',
  });
  const role = await admin.ok<{ id: string }>('POST', '/api/roles', {
    groupId: group.id,
    name: `E2E-角色-${randomSuffix()}`,
    status: 'active',
  });
  await admin.ok('POST', `/api/roles/${role.id}/permissions`, { permissionIds: ids });
  return role.id;
}

export async function createAccount(admin: Api, roleId: string, deptId: string, prefix: string) {
  const account = `${prefix}-${randomSuffix()}`;
  const password = randomPassword();
  await admin.ok('POST', '/api/users', {
    name: `測試-${prefix}`,
    account,
    password,
    roleId,
    deptIds: [deptId],
  });
  return { account, password };
}

export async function createDept(admin: Api, name: string): Promise<string> {
  const dept = await admin.ok<{ id: string }>('POST', '/api/depts', { parentId: HQ_DEPT_ID, name, status: 'active' });
  return dept.id;
}

type Selection = { key: string; value: string };

export async function selectionId(api: Api, path: string, label: string): Promise<string> {
  const items = await api.ok<Selection[]>('GET', path);
  const found = items.find((s) => s.value === label);
  if (!found) {
    throw new Error(`找不到選項 ${label}（${path}）`);
  }
  return found.key;
}

/** 以 API 建立學生（E2E-02 以外的旅程用來準備前置資料）。 */
export async function createStudent(api: Api, name: string, deptId?: string): Promise<string> {
  const gradeId = await selectionId(api, '/api/grades/selections', '國一');
  const schools = await api.ok<Selection[]>('GET', '/api/schools/selections');
  const student = await api.ok<{ id: string }>('POST', '/api/students', {
    name,
    birthDate: '2013-04-01',
    schoolId: schools[0].key,
    gradeId,
    ...(deptId ? { deptId } : {}),
    phoneNumber: '0912345678',
    contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
  });
  return student.id;
}

/** 以 API 建立本次執行專用的老師（避免與前次執行的課程時段衝突），回傳 { id, name }。 */
export async function createTeacher(api: Api): Promise<{ id: string; name: string }> {
  const levels = await api.ok<Selection[]>('GET', '/api/teacher-levels/selections');
  const name = `E2E老師${randomSuffix()}`;
  const digits = String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  const teacher = await api.ok<{ id: string }>('POST', '/api/teachers', {
    name,
    teacherLevelId: levels[0].key,
    nationalId: `A1${digits}`,
    phone: '0912345678',
    hireDate: '2025-01-01',
    bankCode: '700',
    bankAccount: '000123456789',
  });
  return { id: teacher.id, name };
}

/** 以 API 開立單一品項繳費單（國文、一對一、週一回、個別指導 × 1），可選擇是否確認收款。 */
export async function createBill(api: Api, studentId: string, classes: number, paid: boolean): Promise<string> {
  const subjectId = await selectionId(api, '/api/subjects/selections', '國文');
  const methodId = await selectionId(api, '/api/teaching-methods/selections', '一對一');
  const weekId = await selectionId(api, '/api/numbers-of-week/selections', '週一回');
  const levels = await api.ok<Selection[]>('GET', '/api/teacher-levels/selections');
  const bill = await api.ok<{ id: string }>('POST', '/api/bills', {
    studentId,
    proxyPayment: 0,
    depositPaid: 0,
    addtionalTakeOff: 0,
    comment: 'E2E-開單',
    billItems: [
      {
        subjectId,
        teachingMethodId: methodId,
        numbersOfWeekId: weekId,
        teacherLevel: { [levels[0].key]: 1 },
        numberOfClassesId: classes,
        tuitionFee: 1000,
        supplementFee: 200,
      },
    ],
  });
  if (paid) {
    await api.ok('PUT', `/api/bills/${bill.id}`, { status: '已繳費' });
  }
  return bill.id;
}
