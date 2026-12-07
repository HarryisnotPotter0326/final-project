import {
  Api,
  HQ_DEPT_ID,
  createAccount,
  createDept,
  createRole,
  createStudent,
  login,
  mintBootstrapToken,
  randomSuffix,
} from './support/api';
import { BRANCH_PERMISSIONS } from './support/permissions';


/**
 * 全域前置（只在本機執行）：
 * 1. 取得總部管理員身分：預設以本次本機後端的一次性 JWT 密鑰為種子管理員簽 Token（使用者同意的作法）；
 *    若未提供，改用環境變數 E2E_HQ_USER／E2E_HQ_PASSWORD 登入（任務書原設計）。
 * 2. 建立 E2E 專用總部帳號、分部、分部助理帳號、鎖定測試用拋棄式帳號、另一分部與其學生。
 *    密碼都是隨機值，只放在本次執行的 process.env（worker 會繼承），不寫入檔案。
 */
export default async function globalSetup(): Promise<void> {
  const minted = Boolean(process.env.XP_E2E_JWT_SECRET_FILE);
  const adminToken = minted
    ? mintBootstrapToken()
    : await login(required('E2E_HQ_USER'), required('E2E_HQ_PASSWORD'));
  const admin = new Api(adminToken);
  const adminRoleId = minted ? required('XP_E2E_ADMIN_ROLE_ID') : roleClaim(adminToken);

  const hq = await createAccount(admin, adminRoleId, HQ_DEPT_ID, 'e2e-hq');
  const branchDept = await createDept(admin, `E2E-分部-${randomSuffix()}`);
  const branchRole = await createRole(admin, BRANCH_PERMISSIONS);
  const branch = await createAccount(admin, branchRole, branchDept, 'e2e-branch');
  const lockout = await createAccount(admin, branchRole, branchDept, 'e2e-lockout');
  const otherDept = await createDept(admin, `E2E-他分部-${randomSuffix()}`);
  const otherStudent = await createStudent(admin, `E2E-他分部學生-${randomSuffix()}`, otherDept);

  // DEF-02：全新資料庫沒有家長通知範本；由總部管理員先建立（上線前設定步驟），讓 UC-15 旅程可以進行
  const templates = await admin.ok<{ content: { name: string }[] }>('GET', '/api/master-data?page=0&size=200');
  if (!templates.content.some((t) => t.name === 'PARENT_PAYMENT_MESSAGE')) {
    await admin.ok('POST', '/api/master-data', {
      name: 'PARENT_PAYMENT_MESSAGE',
      value: '家長您好：本期共 {{countOfClasses}} 堂，學費 {{fee}} 元，請於 {{date}} 前繳費。',
      description: 'E2E 前置建立',
    });
  }

  Object.assign(process.env, {
    XP_E2E_HQ_ACCOUNT: hq.account,
    XP_E2E_HQ_PASSWORD: hq.password,
    XP_E2E_BRANCH_ACCOUNT: branch.account,
    XP_E2E_BRANCH_PASSWORD: branch.password,
    XP_E2E_BRANCH_DEPT_ID: branchDept,
    XP_E2E_LOCKOUT_ACCOUNT: lockout.account,
    XP_E2E_LOCKOUT_PASSWORD: lockout.password,
    XP_E2E_OTHER_STUDENT_ID: otherStudent,
  });
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`缺少環境變數 ${name}`);
  }
  return value;
}

/** 登入取得的 Access Token 內含目前角色（JWT claim「role」）。 */
function roleClaim(token: string): string {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  return String(payload.role);
}
