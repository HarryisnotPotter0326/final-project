// 《補充測試任務書》任務 D（6.3 第 3 點）：讀取後端管理埠的 Actuator 指標，印成一行給 stats 檔。
// 只連本機；JWT 從環境變數 ACTUATOR_JWT 讀取，不寫入輸出。
// 本後端沒有 tomcat.threads.* 指標（未開啟 Tomcat MBean registry，且不得改後端設定），
// 以 http.server.requests.active（處理中的請求數，上限即 Tomcat 執行緒數）代替忙碌執行緒數。
//
// 用法：ACTUATOR_JWT=… node scripts/load/sample-actuator.mjs [--base-url http://127.0.0.1:18081]
const i = process.argv.indexOf('--base-url');
const base = new URL(i > 0 ? process.argv[i + 1] : 'http://127.0.0.1:18081');
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) {
  console.error('Only localhost is allowed.');
  process.exit(2);
}
const token = process.env.ACTUATOR_JWT;
if (!token) {
  console.error('Missing ACTUATOR_JWT');
  process.exit(2);
}

const METRICS = {
  requestsActive: ['http.server.requests.active', 'ACTIVE_TASKS'],
  hikariActive: ['hikaricp.connections.active', 'VALUE'],
  hikariPending: ['hikaricp.connections.pending', 'VALUE'],
  hikariMax: ['hikaricp.connections.max', 'VALUE'],
  hikariTimeouts: ['hikaricp.connections.timeout', 'COUNT'],
  threadsLive: ['jvm.threads.live', 'VALUE'],
  heapUsedMB: ['jvm.memory.used?tag=area:heap', 'VALUE', 1 / 1048576],
  heapMaxMB: ['jvm.memory.max?tag=area:heap', 'VALUE', 1 / 1048576],
  processCpu: ['process.cpu.usage', 'VALUE'],
};

const signal = AbortSignal.timeout(10_000);
const results = await Promise.all(
  Object.entries(METRICS).map(async ([key, [name, stat, scale = 1]]) => {
    try {
      const res = await fetch(`${base.origin}/actuator/metrics/${name}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (!res.ok) return `${key}=http${res.status}`;
      const body = await res.json();
      const value = body.measurements?.find((m) => m.statistic === stat)?.value;
      return `${key}=${value === undefined ? 'NA' : Number((value * scale).toFixed(3))}`;
    } catch (error) {
      return `${key}=${error?.name === 'TimeoutError' ? 'timeout' : 'error'}`;
    }
  }),
);
console.log(`actuator ${results.join(' ')}`);
