// T-17／T-18 混合負載（k6）：80% 查詢（學生列表、繳費單列表、課表）、20% 寫入（對測試學生開立繳費單）。
// 只允許本機。用法（每一級一次）：
//   LOAD_TEST_JWT=… k6 run -e BASE=http://127.0.0.1:18080 -e VUS=10 -e DURATION=3m -e OUT=out.json scripts/load/k6-mixed.js
// 每位虛擬使用者每次動作後思考 1 秒（使用者模型）；JWT 只從環境變數讀取，不寫入輸出。
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

// 錯誤類型分類（T-18）：HTTP 狀態類別與 k6 網路錯誤碼（1050 逾時、1210～1212 連線失敗、1220 連線被重設）
const OUTCOMES = {
  ok: new Counter('outcome_2xx'),
  c4xx: new Counter('outcome_4xx'),
  c5xx: new Counter('outcome_5xx'),
  timeout: new Counter('outcome_timeout_1050'),
  dial: new Counter('outcome_dial_121x'),
  reset: new Counter('outcome_reset_1220'),
  otherNet: new Counter('outcome_other_network'),
};
const OUTCOME_METRICS = [
  'outcome_2xx',
  'outcome_4xx',
  'outcome_5xx',
  'outcome_timeout_1050',
  'outcome_dial_121x',
  'outcome_reset_1220',
  'outcome_other_network',
];
function classify(res) {
  if (res.status >= 200 && res.status < 300) return OUTCOMES.ok.add(1);
  if (res.status >= 400 && res.status < 500) return OUTCOMES.c4xx.add(1);
  if (res.status >= 500) return OUTCOMES.c5xx.add(1);
  if (res.error_code === 1050) return OUTCOMES.timeout.add(1);
  if (res.error_code >= 1210 && res.error_code <= 1212) return OUTCOMES.dial.add(1);
  if (res.error_code === 1220) return OUTCOMES.reset.add(1);
  return OUTCOMES.otherNet.add(1);
}

const BASE = __ENV.BASE || 'http://127.0.0.1:18080';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) {
  throw new Error('Only localhost is allowed: ' + BASE);
}
const TOKEN = __ENV.LOAD_TEST_JWT;
if (!TOKEN) {
  throw new Error('Missing LOAD_TEST_JWT');
}
const HEADERS = {
  headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
};
const NAMES = ['students', 'bills', 'schedule', 'create_bill'];

const thresholds = {};
for (const name of NAMES) {
  // 只為了在摘要中產生各端點的子指標，不設失敗門檻
  thresholds[`http_req_duration{name:${name}}`] = ['p(95)>=0'];
  thresholds[`http_req_failed{name:${name}}`] = ['rate>=0'];
  thresholds[`http_reqs{name:${name}}`] = ['count>=0'];
}

export const options = {
  scenarios: {
    mixed: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 10),
      duration: __ENV.DURATION || '3m',
    },
  },
  thresholds,
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
  noConnectionReuse: false,
};

export function setup() {
  const res = http.get(
    `${BASE}/api/students?page=0&size=200&sortBy=createdAt&direction=DESC`,
    HEADERS,
  );
  const students = res.json('data.content').map((s) => s.id);
  const pick = (path, label) =>
    http
      .get(`${BASE}${path}`, HEADERS)
      .json('data')
      .find((x) => x.value === label).key;
  return {
    students,
    subject: pick('/api/subjects/selections', '國文'),
    method: pick('/api/teaching-methods/selections', '一對一'),
    week: pick('/api/numbers-of-week/selections', '週一回'),
    level: http.get(`${BASE}/api/teacher-levels/selections`, HEADERS).json('data')[0].key,
  };
}

function today(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export default function (data) {
  const r = Math.random();
  let res;
  if (r < 0.3) {
    res = http.get(`${BASE}/api/students?page=0&size=10`, {
      ...HEADERS,
      tags: { name: 'students' },
    });
  } else if (r < 0.6) {
    res = http.get(`${BASE}/api/bills?page=0&size=10`, { ...HEADERS, tags: { name: 'bills' } });
  } else if (r < 0.8) {
    res = http.get(`${BASE}/api/course/schedule?start_date=${today(-3)}&end_date=${today(3)}`, {
      ...HEADERS,
      tags: { name: 'schedule' },
    });
  } else {
    const studentId = data.students[Math.floor(Math.random() * data.students.length)];
    res = http.post(
      `${BASE}/api/bills`,
      JSON.stringify({
        studentId,
        proxyPayment: 0,
        depositPaid: 0,
        addtionalTakeOff: 0,
        comment: '測試-壓測寫入',
        billItems: [
          {
            subjectId: data.subject,
            teachingMethodId: data.method,
            numbersOfWeekId: data.week,
            teacherLevel: { [data.level]: 1 },
            numberOfClassesId: 4,
            tuitionFee: 1000,
            supplementFee: 200,
          },
        ],
      }),
      { ...HEADERS, tags: { name: 'create_bill' } },
    );
  }
  check(res, { 'status 200': (x) => x.status === 200 });
  classify(res);
  if (res.status !== 200 && __ITER < 3) {
    console.warn(
      `request failed: status=${res.status} error_code=${res.error_code} error=${res.error}`,
    );
  }
  sleep(1);
}

export function handleSummary(data) {
  const m = data.metrics;
  const pick = (name) => ({
    requests: m[`http_reqs{name:${name}}`] ? m[`http_reqs{name:${name}}`].values.count : 0,
    rps: m[`http_reqs{name:${name}}`]
      ? Number(m[`http_reqs{name:${name}}`].values.rate.toFixed(2))
      : 0,
    errorRate: m[`http_req_failed{name:${name}}`]
      ? Number(m[`http_req_failed{name:${name}}`].values.rate.toFixed(4))
      : 0,
    p50: Number((m[`http_req_duration{name:${name}}`]?.values['p(50)'] ?? 0).toFixed(1)),
    p95: Number((m[`http_req_duration{name:${name}}`]?.values['p(95)'] ?? 0).toFixed(1)),
    p99: Number((m[`http_req_duration{name:${name}}`]?.values['p(99)'] ?? 0).toFixed(1)),
  });
  const summary = {
    vus: Number(__ENV.VUS || 10),
    duration: __ENV.DURATION || '3m',
    total: {
      requests: m.http_reqs.values.count,
      rps: Number(m.http_reqs.values.rate.toFixed(2)),
      errorRate: Number(m.http_req_failed.values.rate.toFixed(4)),
      p50: Number(m.http_req_duration.values['p(50)'].toFixed(1)),
      p95: Number(m.http_req_duration.values['p(95)'].toFixed(1)),
      p99: Number(m.http_req_duration.values['p(99)'].toFixed(1)),
    },
    endpoints: Object.fromEntries(NAMES.map((n) => [n, pick(n)])),
    outcomes: Object.fromEntries(OUTCOME_METRICS.map((n) => [n, m[n] ? m[n].values.count : 0])),
  };
  return {
    [__ENV.OUT || 'k6-summary.json']: JSON.stringify(summary, null, 2),
    stdout: JSON.stringify(summary.total) + '\n',
  };
}
