#!/usr/bin/env node
// T-17 壓測前置資料：以 API 建立「測試-壓測」學生與繳費單（一半已繳費），只允許本機。
// 用法：LOAD_TEST_JWT=… node scripts/load/seed-load-data.mjs --base-url http://127.0.0.1:18080 --students 1000
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, cur, i, all) => {
  if (cur.startsWith('--')) acc.push([cur.slice(2), all[i + 1]]);
  return acc;
}, []));
const base = new URL(args['base-url'] ?? 'http://127.0.0.1:18080');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) {
  console.error('Only localhost is allowed.');
  process.exit(2);
}
const token = process.env.LOAD_TEST_JWT;
if (!token) {
  console.error('Missing LOAD_TEST_JWT.');
  process.exit(2);
}
const count = Number(args.students ?? 1000);
const concurrency = Number(args.concurrency ?? 8);

async function call(method, path, body) {
  const res = await fetch(new URL(path, base), {
    method,
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text).data;
}

const pick = (items, label) => items.find((x) => x.value === label).key;
const grades = await call('GET', '/api/grades/selections');
const schools = await call('GET', '/api/schools/selections');
const subjects = await call('GET', '/api/subjects/selections');
const methods = await call('GET', '/api/teaching-methods/selections');
const weeks = await call('GET', '/api/numbers-of-week/selections');
const levels = await call('GET', '/api/teacher-levels/selections');
const gradeIds = grades.slice(0, 9).map((g) => g.key);

let next = 0;
let created = 0;
const started = Date.now();
async function worker() {
  while (next < count) {
    const i = next++;
    const student = await call('POST', '/api/students', {
      name: `測試-壓測學生${String(i).padStart(5, '0')}`,
      birthDate: '2013-04-01',
      schoolId: schools[0].key,
      gradeId: gradeIds[i % gradeIds.length],
      phoneNumber: '0912345678',
      contactPersonInfos: [{ name: '測試家長', relationship: '母', phoneNumber: '0912000000' }],
    });
    const bill = await call('POST', '/api/bills', {
      studentId: student.id, proxyPayment: 0, depositPaid: 0, addtionalTakeOff: 0, comment: '測試-壓測開單',
      billItems: [{ subjectId: subjects[i % subjects.length].key, teachingMethodId: pick(methods, '一對一'),
        numbersOfWeekId: pick(weeks, '週一回'), teacherLevel: { [levels[0].key]: 1 }, numberOfClassesId: 8,
        tuitionFee: 1000, supplementFee: 200 }],
    });
    if (i % 2 === 0) await call('PUT', `/api/bills/${bill.id}`, { status: '已繳費' });
    created++;
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
console.log(JSON.stringify({ students: created, bills: created, paidBills: Math.ceil(created / 2),
  seconds: Math.round((Date.now() - started) / 1000) }));
