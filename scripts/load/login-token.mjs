#!/usr/bin/env node
// 壓測用：以環境變數 LOAD_ACCOUNT／LOAD_PASSWORD 的帳密登入本機後端，把 Access Token 輸出到 stdout，
// 只給呼叫端存進環境變數 LOAD_TEST_JWT（不寫檔、不記錄）。Access Token 15 分鐘到期，因此每一次壓測前重新登入。
// 用法：LOAD_TEST_JWT=$(LOAD_ACCOUNT=… LOAD_PASSWORD=… node scripts/load/login-token.mjs --base-url http://127.0.0.1:18080)
const i = process.argv.indexOf('--base-url');
const base = new URL(i > 0 ? process.argv[i + 1] : 'http://127.0.0.1:18080');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) {
  console.error('Only localhost is allowed.');
  process.exit(2);
}
const { LOAD_ACCOUNT: account, LOAD_PASSWORD: password } = process.env;
if (!account || !password) {
  console.error('Missing LOAD_ACCOUNT / LOAD_PASSWORD.');
  process.exit(2);
}
const res = await fetch(new URL('/api/auth/login', base), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ account, password }),
});
if (!res.ok) {
  console.error(`login failed: ${res.status}`);
  process.exit(1);
}
process.stdout.write((await res.json()).data.accessToken);
