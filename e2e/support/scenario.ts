import { Browser, BrowserContext, Locator, Page, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Api, HQ_DEPT_ID, login, randomSuffix, selectionId } from './api';
import { choose, field } from './ui';
import {
  Recording,
  VIDEO_ROOT,
  VideoEntry,
  caption,
  isoDate,
  loginMasked,
  startRecording,
  stopRecording,
} from './video';

/**
 * 《補充測試任務書》任務 B（泳道全流程）與任務 C（兩個 E2E 情境）共用的畫面操作與驗證。
 * - 只新增本檔，不改既有的 api.ts／ui.ts／video.ts（既有 spec 依賴它們）。
 * - 泳道與步驟表上的活動都在畫面上操作；API 只用來驗證；分部帳號使用系統內建的「分部行政人員」角色。
 * - 帳密只在記憶體；助理表單的密碼欄為 type="password"（Q-20 已修正），expectPasswordMasked 會斷言；若為明文輸入框才以 installPasswordMask 加上遮罩。
 */

/** 系統內建「分部行政人員」角色（Liquibase 20261210-0000-00-seed-branch-staff-role，含權限與前端路由規則）。 */
export const BRANCH_STAFF_ROLE = '分部行政人員';

/** 取得內建「分部行政人員」角色的 id（角色下拉選單 API）；種子資料沒有這個角色時直接失敗。 */
export async function builtInBranchRole(admin: Api): Promise<{ id: string; name: string }> {
  const id = await selectionId(admin, '/api/roles/selections', BRANCH_STAFF_ROLE);
  expect(id, '種子資料要有內建「分部行政人員」角色').toBeTruthy();
  return { id, name: BRANCH_STAFF_ROLE };
}

// ───────────────────────────── 錄影 ─────────────────────────────

export type Actor = { role: string; account: string; password: string };

/**
 * 助理表單密碼欄（placeholder「輸入密碼」）為明文輸入框時的遮罩（Q-20 修正前）：
 * 測試端在每一個畫格前（requestAnimationFrame）把一個深灰色「密碼已遮蔽」方塊蓋在密碼欄上，並把該欄文字設為透明。
 * 只影響本次錄影的瀏覽器畫面，不改產品程式；type="password" 的欄位（登入頁）不處理。
 */
export async function installPasswordMask(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const SELECTOR = 'input[placeholder="輸入密碼"]';
    const ensureStyle = () => {
      if (document.getElementById('__xp_pwstyle') || !document.head) return;
      const style = document.createElement('style');
      style.id = '__xp_pwstyle';
      style.textContent =
        `${SELECTOR}:not([type="password"]){color:transparent!important;-webkit-text-fill-color:transparent!important;` +
        'caret-color:transparent!important;text-shadow:none!important}';
      document.head.appendChild(style);
    };
    const tick = () => {
      ensureStyle();
      const input = document.querySelector<HTMLInputElement>(SELECTOR);
      let mask = document.getElementById('__xp_pwmask');
      if (input && input.type !== 'password' && input.getClientRects().length > 0) {
        if (!mask && document.documentElement) {
          mask = document.createElement('div');
          mask.id = '__xp_pwmask';
          mask.setAttribute('aria-hidden', 'true');
          mask.textContent = '密碼已遮蔽';
          mask.style.cssText =
            'position:fixed;z-index:2147483646;pointer-events:none;display:flex;align-items:center;' +
            'justify-content:center;background:#333;color:#fff;font:600 13px "Microsoft JhengHei",sans-serif;' +
            'border-radius:4px;box-sizing:border-box';
          document.documentElement.appendChild(mask);
        }
        if (mask) {
          const r = input.getBoundingClientRect();
          mask.style.left = `${r.left}px`;
          mask.style.top = `${r.top}px`;
          mask.style.width = `${r.width}px`;
          mask.style.height = `${r.height}px`;
          mask.style.display = 'flex';
        }
      } else if (mask) {
        mask.style.display = 'none';
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** 填密碼前確認遮罩已蓋住密碼欄，回傳密碼欄位置（給逐格檢查用）。 */
export async function expectPasswordMasked(
  page: Page,
): Promise<{ x: number; y: number; w: number; h: number }> {
  const input = page.getByPlaceholder('輸入密碼');
  const mask = page.locator('#__xp_pwmask');
  await expect(input).toBeVisible();
  if ((await input.getAttribute('type')) === 'password') {
    // Q-20 修正後密碼欄本身即為遮蔽輸入，不需要遮罩
    const a = (await input.boundingBox())!;
    return {
      x: Math.round(a.x),
      y: Math.round(a.y),
      w: Math.round(a.width),
      h: Math.round(a.height),
    };
  }
  await expect(mask).toBeVisible();
  await expect(mask).toHaveText('密碼已遮蔽');
  const [a, b] = [await input.boundingBox(), await mask.boundingBox()];
  expect(a && b, '密碼欄與遮罩都要在畫面上').toBeTruthy();
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(a![k] - b![k]), `遮罩 ${k} 要與密碼欄一致`).toBeLessThanOrEqual(1);
  }
  return {
    x: Math.round(a!.x),
    y: Math.round(a!.y),
    w: Math.round(a!.width),
    h: Math.round(a!.height),
  };
}

export type SegmentOptions = {
  /** 影片相對於 docs/quality/test-results/videos/ 的路徑 */
  file: string;
  /** 一開始的字幕，例如「S2-06　分部 A　新增課程（UC-03）」 */
  title: string;
  /** 登入身分；不給則不登入（例如只看登入頁的步驟） */
  actor?: Actor;
  roleLabel?: string;
  permissions?: string[];
  /** 多視窗流程中要使用的視窗 key（預設為 actor.role） */
  window?: string;
};

export type SegmentNotes = Record<string, unknown>;

/** 每段影片最短長度（毫秒）：任務書要求 15～60 秒，留 0.5 秒餘裕（只用於單段錄影）。 */
const MIN_SEGMENT_MS = 15_500;

/**
 * 流程錄影：一個測試流程（一個情境或一個整合測試個案）只產生一支影片。
 * - 單一視窗（不給 windows）：同一個瀏覽器視窗從頭錄到尾，換角色時在畫面上清除登入資訊再登入。
 * - 多視窗（windows 給 2～3 個角色）：一開始就為每個角色各開一個瀏覽器視窗並各自錄影；
 *   每一段在該角色的視窗操作，其他視窗顯示「等待中」。結束時把各視窗的原始影片與時間軸寫到
 *   e2e/.artifacts/stages/<名稱>/，再以 `node scripts/video/video-tool.mjs stage <stage.json>`
 *   合成一支 2×2 格狀影片（各角色一格、操作中的視窗加框、第 4 格為步驟清單並標示目前步驟）。
 */
export type FlowWindow = { key: string; label?: string };
export type FlowOptions = {
  file: string;
  title: string;
  permissions?: string[];
  /** 多角色情境：每個角色一個視窗；key 對應 recordSegment 的 window 或 actor.role */
  windows?: FlowWindow[];
};

type FlowWin = { key: string; label: string; rec: Recording; account: string | null };
type Flow = {
  file: string;
  title: string;
  log: VideoEntry[];
  started: number;
  wins: FlowWin[];
  active: FlowWin;
  segments: Record<string, unknown>[];
  roles: string[];
  failed: boolean;
};
let activeFlow: Flow | null = null;

const STAGE_ROOT = 'e2e/.artifacts/stages';
const flowSeconds = (flow: Flow) => Math.round((Date.now() - flow.started) / 100) / 10;

/** 開始一支流程影片（若上一支還沒結束，先結束它）。 */
export async function beginFlow(
  browser: Browser,
  log: VideoEntry[],
  opts: FlowOptions,
): Promise<void> {
  await endFlow();
  const defs = opts.windows?.length ? opts.windows : [{ key: '', label: '' }];
  if (defs.length > 3) throw new Error('多視窗錄影最多 3 個角色（第 4 格為步驟清單）');
  const started = Date.now();
  const wins: FlowWin[] = [];
  for (const d of defs) {
    // 流程中可能有「複製訊息」等步驟，預設開放剪貼簿
    const rec = await startRecording(
      browser,
      opts.permissions ?? ['clipboard-read', 'clipboard-write'],
    );
    await installPasswordMask(rec.context);
    wins.push({ key: d.key, label: d.label ?? d.key, rec, account: null });
  }
  activeFlow = {
    file: opts.file,
    title: opts.title,
    log,
    started: defs.length > 1 ? started : wins[0].rec.started,
    wins,
    active: wins[0],
    segments: [],
    roles: [],
    failed: false,
  };
  for (const w of wins) {
    await w.rec.page.goto('/login');
    await caption(w.rec.page, wins.length > 1 ? `${w.label}　尚未登入` : opts.title);
  }
  await wins[0].rec.page.waitForTimeout(2500);
}

/** 結束目前的流程影片並寫入清單；沒有進行中的流程時不做事。 */
export async function endFlow(): Promise<void> {
  const flow = activeFlow;
  if (!flow) return;
  activeFlow = null;
  if (!flow.failed) {
    await flow.active.rec.page.waitForTimeout(1000).catch(() => undefined);
  }
  const result =
    flow.failed || flow.segments.some((s) => s['result'] !== '通過') ? '失敗' : '通過';
  const summary = {
    title: flow.title,
    role: flow.roles.join('、'),
    result,
    segments: flow.segments,
  };
  if (flow.wins.length === 1) {
    const saved = await stopRecording(flow.wins[0].rec, flow.file);
    flow.log.push({ ...saved, ...summary });
    return;
  }
  // 多視窗：各視窗的原始影片＋時間軸，之後以 video-tool.mjs stage 合成
  const seconds = flowSeconds(flow);
  const dir = path.posix.join(STAGE_ROOT, path.posix.basename(flow.file, '.webm'));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const windows: Record<string, unknown>[] = [];
  for (const [i, w] of flow.wins.entries()) {
    const video = w.rec.page.video();
    await w.rec.context.close();
    const raw = path.posix.join(dir, `w${i}.webm`);
    if (video) {
      await video.saveAs(raw);
      await video.delete();
    }
    windows.push({
      key: w.key,
      label: w.label,
      video: raw,
      offset: Math.round((w.rec.started - flow.started) / 100) / 10,
    });
  }
  const output = path.posix.join(VIDEO_ROOT, flow.file);
  writeFileSync(
    path.posix.join(dir, 'stage.json'),
    JSON.stringify({ output, seconds, windows, ...summary }, null, 2),
  );
  flow.log.push({
    file: output,
    seconds,
    windows: flow.wins.map((w) => w.label),
    stage: path.posix.join(dir, 'stage.json'),
    ...summary,
  });
}

/** 一個測試一支影片：body 內的 recordSegment 都錄進同一支影片。 */
export async function recordFlow(
  browser: Browser,
  log: VideoEntry[],
  opts: FlowOptions,
  body: () => Promise<void>,
): Promise<void> {
  await beginFlow(browser, log, opts);
  try {
    await body();
  } catch (e) {
    if (activeFlow) activeFlow.failed = true;
    throw e;
  } finally {
    await endFlow();
  }
}

/** 目前流程影片中操作中的視窗頁面（沒有進行中的流程時為 null），用來在段落之間更新字幕。 */
export function flowPage(): Page | null {
  return activeFlow?.active.rec.page ?? null;
}

/** 後端換了資料庫，或在畫面上登出後，下一段要重新登入（即使是同一個帳號）；不給 key 時套用所有視窗。 */
export function forgetFlowLogin(key?: string): void {
  for (const w of activeFlow?.wins ?? []) {
    if (key === undefined || w.key === key) w.account = null;
  }
}

/** 流程中換角色：清除登入資訊（保留字幕）→ 登入頁 → 以新帳號登入。 */
async function switchActor(page: Page, actor: Actor): Promise<void> {
  await page.context().clearCookies();
  await page.evaluate(() => {
    const keep = sessionStorage.getItem('__xp_caption');
    localStorage.clear();
    sessionStorage.clear();
    if (keep !== null) sessionStorage.setItem('__xp_caption', keep);
  });
  await page.goto('/login');
  await expect(page.getByLabel('帳號')).toBeVisible();
  await page.waitForTimeout(800);
  await loginMasked(page, actor.account, actor.password);
}

function pickWindow(flow: Flow, opts: SegmentOptions): FlowWin {
  if (flow.wins.length === 1) return flow.wins[0];
  const key = opts.window ?? opts.actor?.role;
  const win = flow.wins.find((w) => w.key === key);
  if (!win) throw new Error(`這一段（${opts.title}）沒有對應的視窗：${key ?? '（未指定）'}`);
  return win;
}

async function recordFlowSegment(
  flow: Flow,
  opts: SegmentOptions,
  body: (page: Page, notes: SegmentNotes, rec: Recording) => Promise<void>,
): Promise<void> {
  const win = pickWindow(flow, opts);
  const page = win.rec.page;
  const notes: SegmentNotes = {};
  const role = opts.roleLabel ?? opts.actor?.role ?? '';
  if (role && !flow.roles.includes(role)) flow.roles.push(role);
  if (win !== flow.active) {
    await caption(flow.active.rec.page, '等待中').catch(() => undefined);
    flow.active = win;
  }
  const from = flowSeconds(flow);
  let result = '失敗';
  let error = '';
  try {
    await caption(page, opts.title);
    await page.waitForTimeout(1500);
    if (opts.actor && opts.actor.account !== win.account) {
      await switchActor(page, opts.actor);
      win.account = opts.actor.account;
    }
    await body(page, notes, win.rec);
    await page.waitForTimeout(2000); // 停在結果畫面
    result = '通過';
  } catch (e) {
    flow.failed = true;
    error = String((e as Error)?.message ?? e)
      .split('\n')[0]
      .slice(0, 300);
    throw e;
  } finally {
    flow.segments.push({
      part: opts.file,
      title: opts.title,
      role,
      ...(flow.wins.length > 1 ? { window: win.key } : {}),
      from,
      to: flowSeconds(flow),
      result,
      ...(error ? { error } : {}),
      ...notes,
    });
  }
}

/**
 * 錄一段影片。在 recordFlow／beginFlow 之內時，這一段錄進目前的流程影片（opts.file 只當段落代號）；
 * 否則開新 context（一個角色）→ 登入頁先顯示字幕 → 登入（斷言密碼欄 type=password）→ 執行內容
 * → 停在結果畫面 2 秒 → 關閉並存檔。結果與 body 寫入的 notes 一起記到 log（之後寫成 manifest）。
 */
export async function recordSegment(
  browser: Browser,
  log: VideoEntry[],
  opts: SegmentOptions,
  body: (page: Page, notes: SegmentNotes, rec: Recording) => Promise<void>,
): Promise<void> {
  if (activeFlow) {
    return recordFlowSegment(activeFlow, opts, body);
  }
  const rec = await startRecording(browser, opts.permissions ?? []);
  await installPasswordMask(rec.context);
  const notes: SegmentNotes = {};
  let result = '失敗';
  let error = '';
  try {
    await rec.page.goto('/login');
    await caption(rec.page, opts.title);
    await rec.page.waitForTimeout(1200);
    if (opts.actor) {
      await loginMasked(rec.page, opts.actor.account, opts.actor.password);
    }
    await body(rec.page, notes, rec);
    // 每段結尾停在結果畫面至少 2 秒；整段不足 15 秒時延長停留，讓每段影片落在《補充測試任務書》要求的 15～60 秒
    const elapsed = Date.now() - rec.started;
    await rec.page.waitForTimeout(Math.max(2000, MIN_SEGMENT_MS - elapsed));
    result = '通過';
  } catch (e) {
    error = String((e as Error)?.message ?? e)
      .split('\n')[0]
      .slice(0, 300);
    throw e;
  } finally {
    const saved = await stopRecording(rec, opts.file);
    log.push({
      ...saved,
      title: opts.title,
      role: opts.roleLabel ?? opts.actor?.role ?? '',
      result,
      ...(error ? { error } : {}),
      ...notes,
    });
  }
}

/** 字幕＋停留。 */
export async function say(page: Page, text: string, ms = 1500): Promise<void> {
  await caption(page, text);
  await page.waitForTimeout(ms);
}

// ───────────────────────────── 共用小工具 ─────────────────────────────

export const today = (): Date => new Date();
export const todayIso = (): string => isoDate(new Date());

export function row(page: Page, text: string | RegExp): Locator {
  return page.getByRole('row').filter({ hasText: text });
}

/** 依 POST 路徑等待回應並回傳（狀態碼由呼叫端斷言）。 */
export function waitPost(page: Page, pathname: string) {
  return page.waitForResponse(
    (r) => new URL(r.url()).pathname === pathname && r.request().method() === 'POST',
  );
}

export async function saveAndExpect200(
  page: Page,
  pathname: string,
  button: Locator,
): Promise<any> {
  const saved = waitPost(page, pathname);
  await button.click();
  const response = await saved;
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json())?.data;
}

/** 列表頁的查詢條件：展開 → 輸入 → 搜尋。 */
export async function filterList(page: Page, placeholder: string, text: string): Promise<void> {
  const expand = page.getByRole('button', { name: '展開', exact: true });
  const input = page.getByPlaceholder(placeholder).first();
  // 等查詢區塊出現後再判斷是否需要展開（頁面剛載入時兩者都還沒顯示）
  await expect(expand.or(input).first()).toBeVisible();
  if (!(await input.isVisible())) {
    await expand.click();
  }
  await input.fill(text);
  await page.getByRole('button', { name: '搜尋' }).click();
}

/** 依欄位標題取某一列的儲存格。 */
export async function cellByHeader(page: Page, rowText: string, header: string): Promise<Locator> {
  const headers = (await page.getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
  const index = headers.indexOf(header);
  expect(index, `列表要有「${header}」欄`).toBeGreaterThanOrEqual(0);
  return row(page, rowText).first().getByRole('cell').nth(index);
}

/** 學生列表改為新→舊，取該生「剩餘課堂」儲存格（姓名搜尋只過濾當頁，見 DEF-06）。 */
export async function remainingCell(page: Page, name: string): Promise<Locator> {
  await page.goto('/students');
  const listed = page.waitForResponse(
    (r) => r.url().includes('/api/students?') && r.url().includes('direction=DESC'),
  );
  await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
  await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
  await listed;
  await expect(row(page, name)).toHaveCount(1);
  return cellByHeader(page, name, '剩餘課堂');
}

export async function remainingHours(api: Api, studentId: string): Promise<number> {
  const student = await api.ok<{ remainingClasses: number | null }>(
    'GET',
    `/api/students/${studentId}`,
  );
  return Number(student.remainingClasses ?? 0);
}

/** 數字欄位可能顯示 2850、2,850 或 2850.00：產生寬鬆的比對字串（同 E2E-02）。 */
export function fmt(value: number): string {
  const [int, dec] = value.toFixed(2).split('.');
  const grouped = Number(int).toLocaleString('en-US').replace(/,/g, ',?');
  return dec === '00' ? `${grouped}(\\.0+)?` : `${grouped}\\.${dec.replace(/0$/, '')}0?`;
}

/**
 * BR-01 學費試算（單一品項、師資別 × 1）：
 * 月數 = round2(round2(堂數 ÷ 週回數) ÷ 4)；折扣：月數 ≥ 6 → 0.9、≥ 3 → 0.95、其他 1；
 * 學費 = (單價 × 1 − 100 × (1 − 1)) × 月數 × 折扣；教材補充費 = 月數 × 200。
 */
export function br01(unit: number, classes: number, perWeek = 1) {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const months = r2(r2(classes / perWeek) / 4);
  const rate = months >= 6 ? 0.9 : months >= 3 ? 0.95 : 1;
  return { months, rate, tuition: r2(unit * months * rate), supplement: r2(months * 200) };
}

/** 測試用身分證字號：格式正確（字母＋1/2＋8 碼）但檢查碼刻意錯誤，不可能是真實個資。 */
export function fakeNationalId(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVXYWZIO';
  const valid = (id: string) => {
    const code = letters.indexOf(id[0]) + 10;
    const digits = [Math.floor(code / 10), code % 10, ...id.slice(1).split('').map(Number)];
    const weights = [1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
    return digits.reduce((sum, d, i) => sum + d * weights[i], 0) % 10 === 0;
  };
  let id = `A1${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  if (valid(id)) {
    id = id.slice(0, 9) + String((Number(id[9]) + 1) % 10);
  }
  return id;
}

/** 唯讀的 PrimeNG 日期選擇器：開啟後切換到目標月份並點選日期（同 E2E-04）。 */
export async function pickDate(page: Page, placeholder: string, date: Date): Promise<void> {
  const months = [
    '一月',
    '二月',
    '三月',
    '四月',
    '五月',
    '六月',
    '七月',
    '八月',
    '九月',
    '十月',
    '十一月',
    '十二月',
  ];
  const month = months[date.getMonth()];
  await page.getByRole('combobox', { name: placeholder }).click();
  const picker = page.getByRole('dialog', { name: '選擇日期' }).last();
  await expect(picker.getByRole('button', { name: String(date.getFullYear()) })).toBeVisible();
  const cell = picker.getByRole('gridcell', {
    name: new RegExp(`, ${month} ${date.getDate()}, ${date.getFullYear()}$`),
  });
  for (
    let i = 0;
    i < 2 && (await picker.getByRole('button', { name: month, exact: true }).count()) === 0;
    i++
  ) {
    await picker.getByRole('button', { name: '下一個月' }).click();
  }
  await cell.click();
}

// ───────────────────────────── 系統設定（總部） ─────────────────────────────

/**
 * 驗證用的資料庫查詢（唯讀）：只連 xp-test-postgres 容器，資料庫名稱由 XP_E2E_DB 指定（例如 app_sup_ch2）。
 * 用於 API 沒有回傳、但任務書要求驗證的欄位（例如分部的上層分部）。
 */
export function dbQuery(sql: string): string {
  const db = process.env.XP_E2E_DB;
  if (!db || !/^app_sup_\w+$/.test(db)) {
    throw new Error('需要 XP_E2E_DB（app_sup_ 開頭的本機測試資料庫）');
  }
  if (!/^\s*select\b/i.test(sql)) {
    throw new Error('只允許 select');
  }
  return execFileSync(
    'docker',
    ['exec', 'xp-test-postgres', 'psql', '-U', 'xp_test', '-d', db, '-Atc', sql],
    {
      encoding: 'utf8',
      env: { ...process.env, MSYS_NO_PATHCONV: '1' },
    },
  ).trim();
}

/** 分部的直屬上層（dept_closure depth = 1 的 ancestor）。 */
export function parentDeptId(deptId: string): string {
  if (!/^[0-9a-f-]{36}$/.test(deptId)) throw new Error('不合法的分部 ID');
  return dbQuery(
    `select ancestor_id from dept_closure where descendant_id = '${deptId}' and depth = 1`,
  );
}

/** UC-09 新增分部（上層＝總部），回傳分部 ID 與畫面送出的 parentId。 */
export async function createDeptViaUi(page: Page, api: Api, name: string): Promise<string> {
  await page.goto('/departments');
  await page.getByRole('button', { name: /新增/ }).first().click();
  await expect(page).toHaveURL(/\/departments\/new/);
  await page.getByPlaceholder('輸入分部名稱').fill(name);
  await choose(page, page.getByRole('combobox', { name: '請選擇可管理的上層分部' }), '總部');
  const request = page.waitForRequest(
    (r) => new URL(r.url()).pathname === '/api/depts' && r.method() === 'POST',
  );
  await saveAndExpect200(page, '/api/depts', page.getByRole('button', { name: '儲存' }).last());
  expect((await request).postDataJSON().parentId, '畫面送出的上層分部＝總部').toBe(HQ_DEPT_ID);
  await expect(page).toHaveURL(/\/departments(\?|$)/);
  const depts = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/depts?page=0&size=500',
  );
  const found = depts.content.find((d) => d.name === name);
  expect(found, '畫面新增的分部要存在於後端').toBeTruthy();
  expect(parentDeptId(found!.id), '資料庫 dept_closure：直屬上層＝總部').toBe(HQ_DEPT_ID);
  return found!.id;
}

/** UC-09 新增學費版本（生效日＝今天），回傳版本 ID。 */
export async function createTuitionVersionViaUi(
  page: Page,
  api: Api,
  name: string,
): Promise<string> {
  await page.goto('/tuition-drafts');
  await page.getByRole('button', { name: /新增/ }).first().click();
  await expect(page).toHaveURL(/\/tuition-drafts\/new/);
  await page.getByPlaceholder('例如：預設計費版本、2027 學年度版本').fill(name);
  await field(page, '生效日期').fill(todayIso());
  await saveAndExpect200(
    page,
    '/api/tuition-fee-versions',
    page.getByRole('button', { name: '儲存' }).last(),
  );
  const versions = await api.ok<{ content: { id: string; name: string; effectiveDate: string }[] }>(
    'GET',
    '/api/tuition-fee-versions?page=0&size=500',
  );
  const found = versions.content.find((v) => v.name === name);
  expect(found, '畫面新增的學費版本要存在於後端').toBeTruthy();
  expect(found!.effectiveDate).toBe(todayIso());
  return found!.id;
}

/**
 * UC-09 設定單價：學費版本列表 →「查看工作底稿」→ 國中 → PS1（一對一）國一「個別指導」週一回 → 修改 → 儲存。
 * 回傳後端查得的單價（一對一、個別指導、國一）。
 */
export async function setUnitPriceViaUi(
  page: Page,
  api: Api,
  versionName: string,
  versionId: string,
  fee: number,
): Promise<number> {
  await page.goto('/tuition-drafts');
  await filterList(page, '請輸入版本名稱', versionName);
  await row(page, versionName).first().getByRole('button', { name: '查看工作底稿' }).click();
  await expect(page).toHaveURL(new RegExp(`/tuition-drafts/${versionId}/content`));
  await page.getByRole('button', { name: '國中', exact: true }).click();
  await page.getByRole('button', { name: '修改 PS1 國一個別指導週一回價錢' }).click();
  const dialog = page.getByRole('dialog', { name: '修改週一回初始價錢' });
  await expect(dialog).toBeVisible();
  const input = dialog.getByLabel('個別指導', { exact: true });
  await expect(input).toBeEnabled();
  await input.fill(String(fee));
  const saved = page.waitForResponse(
    (r) =>
      /\/api\/tuition-fees\/[0-9a-f-]{36}$/.test(new URL(r.url()).pathname) &&
      r.request().method() === 'PUT',
  );
  await dialog.getByRole('button', { name: '儲存' }).click();
  expect((await saved).status()).toBe(200);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: '修改 PS1 國一個別指導週一回價錢' })).toContainText(
    new RegExp(fmt(fee)),
  );
  return unitPrice(api, versionId, '國一');
}

/** 後端查單價：版本 × 年級 × 一對一 × 個別指導。 */
export async function unitPrice(api: Api, versionId: string, grade: string): Promise<number> {
  return (await feeRow(api, versionId, grade)).fee;
}

/**
 * 學費版本中「年級 × 一對一 × 個別指導」那一格的單價與師資別 ID。
 * 觀察：種子資料有兩個同名的「個別指導」師資別（只有較早建立的那個有學費資料），
 * 所以師資別 ID 一律取自學費表本身，不用名稱反查。
 */
export async function feeRow(
  api: Api,
  versionId: string,
  grade: string,
): Promise<{ fee: number; levelId: string }> {
  const gradeId = await selectionId(api, '/api/grades/selections', grade);
  const methodId = await selectionId(api, '/api/teaching-methods/selections', '一對一');
  const fees = await api.ok<{
    content: { fee: number; teacherLevelId: string; teacherLevelName: string }[];
  }>(
    'GET',
    `/api/tuition-fees?versionId=${versionId}&gradeId=${gradeId}&teachingMethodId=${methodId}&size=50`,
  );
  const rows = fees.content.filter((f) => f.teacherLevelName === '個別指導');
  expect(rows, `學費版本的 ${grade}／一對一／個別指導 只能有一格`).toHaveLength(1);
  return { fee: Number(rows[0].fee), levelId: rows[0].teacherLevelId };
}

export type MaskRecord = {
  field: { x: number; y: number; w: number; h: number };
  title: { x: number; y: number; w: number; h: number };
  /** 表單出現到離開的時間（相對於影片開始，秒；逐格檢查的範圍） */
  from: number;
  to: number;
};

/** UC-07 新增助理帳號（密碼欄為 type=password），回傳密碼欄位置與表單出現的時間（逐格檢查用）。 */
export async function createAssistantViaUi(
  page: Page,
  input: { name: string; account: string; password: string; dept: string; role: string },
  videoStarted = Date.now(),
): Promise<MaskRecord> {
  const at = () => Math.round((Date.now() - videoStarted) / 100) / 10;
  await page.goto('/assistants');
  await page.getByRole('button', { name: /新增/ }).first().click();
  const from = Math.max(0, at() - 1);
  await expect(page).toHaveURL(/\/assistants\/new/);
  await page.getByPlaceholder('輸入姓名').fill(input.name);
  await page.getByPlaceholder('輸入帳號').fill(input.account);
  await choose(page, field(page, '分部選擇'), input.dept);
  // Q-20 修正後助理表單的密碼欄是遮蔽輸入（type=password），錄影不會露出明碼
  await expect(page.getByPlaceholder('輸入密碼')).toHaveAttribute('type', 'password');
  const rect = await expectPasswordMasked(page);
  const titleBox = (await page.locator('.page-head .title').first().boundingBox())!;
  await page.getByPlaceholder('輸入密碼').fill(input.password);
  await expectPasswordMasked(page);
  await choose(page, field(page, '角色'), input.role);
  await expectPasswordMasked(page);
  await saveAndExpect200(page, '/api/users', page.getByRole('button', { name: '儲存' }).last());
  await expect(page).toHaveURL(/\/assistants(\?|$)/);
  const to = at() + 1;
  // 帳號多於一頁時新帳號不一定在第 1 頁：改為建立時間新→舊（帳號查詢只過濾目前這一頁，同 DEF-06）
  if ((await row(page, input.account).count()) === 0) {
    const listed = page.waitForResponse(
      (r) => r.url().includes('/api/users?') && r.url().includes('direction=DESC'),
    );
    await page.getByRole('combobox', { name: '建立時間（舊→新）' }).click();
    await page.getByRole('option', { name: '建立時間（新→舊）' }).click();
    await listed;
  }
  await expect(row(page, input.account)).toHaveCount(1);
  return {
    field: rect,
    title: {
      x: Math.round(titleBox.x),
      y: Math.round(titleBox.y),
      w: Math.round(titleBox.width),
      h: Math.round(titleBox.height),
    },
    from,
    to,
  };
}

/** 後端確認助理帳號：分部、角色正確，且可用設定的密碼登入（BCrypt 雜湊，E2E-08 UC07）。 */
export async function verifyAssistant(
  api: Api,
  account: string,
  password: string,
  deptId: string,
  roleId: string,
): Promise<{ deptName: string; roleName: string; status: string }> {
  // 只取需要的欄位，不印出回應（使用者明細含密碼雜湊欄位）
  const users = await api.ok<{ content: { account: string; status: string }[] }>(
    'GET',
    `/api/users?page=0&size=200&sortBy=createdAt&direction=DESC`,
  );
  const user = users.content.find((u) => u.account === account);
  expect(user, '畫面新增的帳號要存在於後端').toBeTruthy();
  const token = await login(account, password);
  expect(token).toBeTruthy();
  const access = await new Api(token).ok<{
    context: { deptId: string; deptName: string; roleId: string; roleName: string };
  }>('GET', '/api/frontend-route-access');
  expect(access.context.deptId).toBe(deptId);
  expect(access.context.roleId).toBe(roleId);
  return {
    deptName: access.context.deptName,
    roleName: access.context.roleName,
    status: String(user!.status),
  };
}

/** UC-11 新增加薪規則（老師可為「不限」）。 */
export async function createRaiseRuleViaUi(
  page: Page,
  input: { teacher?: string; subject: string; amount: number },
): Promise<void> {
  await page.goto('/raise-rules/new');
  if (input.teacher) {
    await choose(page, field(page, '老師'), input.teacher);
  }
  await choose(page, field(page, '科目'), input.subject);
  await page.getByRole('spinbutton', { name: '輸入加薪金額' }).fill(String(input.amount));
  await saveAndExpect200(
    page,
    '/api/raise-rules',
    page.getByRole('button', { name: '儲存' }).last(),
  );
}

// ───────────────────────────── 主檔（學校、科目、年級、老師） ─────────────────────────────

export async function createSchoolViaUi(page: Page, name: string): Promise<void> {
  await page.goto('/schools/new');
  await page.getByPlaceholder('輸入學校名稱').fill(name);
  await page.getByPlaceholder('請輸入地址').fill('測試市測試路 1 號');
  await saveAndExpect200(page, '/api/schools', page.getByRole('button', { name: '儲存' }).last());
  await expect(page).toHaveURL(/\/schools(\?|$)/);
}

export async function createSubjectViaUi(page: Page, name: string): Promise<void> {
  await page.goto('/subjects/new');
  await page.getByPlaceholder('輸入科目名稱').fill(name);
  await saveAndExpect200(page, '/api/subjects', page.getByRole('button', { name: '儲存' }).last());
  await expect(page).toHaveURL(/\/subjects(\?|$)/);
}

export async function createGradeViaUi(page: Page, name: string, order: number): Promise<void> {
  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(name);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  await saveAndExpect200(page, '/api/grades', page.getByRole('button', { name: '儲存' }).last());
  await expect(page).toHaveURL(/\/grades(\?|$)/);
}

/** UC-08 例外 5b：升級排序重複 → 400「升級排序 n 已被其他年級使用」。 */
export async function duplicateGradeRejected(page: Page, order: number): Promise<number> {
  await page.goto('/grades/new');
  await page.getByPlaceholder('輸入年級名稱').fill(`E2E年級${randomSuffix()}`);
  await page.getByRole('spinbutton', { name: '升級排序' }).fill(String(order));
  const duplicate = waitPost(page, '/api/grades');
  await page.getByRole('button', { name: '儲存' }).last().click();
  const status = (await duplicate).status();
  expect(status).toBe(400);
  await expect(page.getByText(new RegExp(`升級排序 ${order} 已被其他年級使用`))).toBeVisible();
  return status;
}

/** 列表查詢後看得到新資料。 */
export async function expectListed(
  page: Page,
  url: string,
  placeholder: string,
  name: string,
): Promise<void> {
  await page.goto(url);
  await filterList(page, placeholder, name);
  await expect(row(page, name)).toHaveCount(1);
}

/** UC-10 新增老師（到職日＝今天；身分證字號為檢查碼錯誤的測試值），回傳老師 ID。 */
export async function createTeacherViaUi(page: Page, api: Api, name: string): Promise<string> {
  await page.goto('/teachers');
  await page.getByRole('button', { name: /新增/ }).first().click();
  await expect(page).toHaveURL(/\/teachers\/new/);
  await page.getByPlaceholder('輸入姓名').fill(name);
  await field(page, '老師級別').click();
  await page.getByRole('option').first().click();
  await page.getByPlaceholder('輸入身分證字號').fill(fakeNationalId());
  await page.getByPlaceholder('例如：0912345678').fill('0912345678');
  await field(page, '到職日').fill(todayIso());
  // 銀行帳號為必填（前端與後端 @ValidBankAccount 皆檢查），須為 10～14 碼純數字
  await page.getByPlaceholder('例如：822').fill('700');
  await page.getByPlaceholder('輸入銀行帳號').fill('000123456789');
  await saveAndExpect200(page, '/api/teachers', page.getByRole('button', { name: '儲存' }).last());
  await expect(page).toHaveURL(/\/teachers(\?|$)/);
  const teachers = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/teachers?page=0&size=200&sortBy=createdAt&direction=DESC',
  );
  const found = teachers.content.find((t) => t.name === name);
  expect(found, '畫面新增的老師要存在於後端').toBeTruthy();
  return found!.id;
}

// ───────────────────────────── 學生、繳費單 ─────────────────────────────

/** UC-12 新增學生（學費版本留「使用系統預設」，由系統帶入生效中的最新版本），回傳學生 ID。 */
export async function createStudentViaUi(
  page: Page,
  api: Api,
  input: { name: string; grade: string; school: string },
): Promise<string> {
  await page.goto('/students');
  await page.getByRole('button', { name: '新增學生' }).click();
  await page.getByPlaceholder('輸入姓名').fill(input.name);
  await field(page, '生日').fill('2013-04-01');
  await choose(page, field(page, '年級'), input.grade);
  await choose(page, field(page, '學校'), input.school);
  await page.getByPlaceholder('例如：0912345678').fill('0912345678');
  await page.getByPlaceholder('聯絡人姓名').fill('測試家長');
  await page.getByPlaceholder('電話', { exact: true }).fill('0912000000');
  await saveAndExpect200(page, '/api/students', page.getByRole('button', { name: '儲存' }).first());
  await expect(page).toHaveURL(/\/students(\?|$)/);
  const students = await api.ok<{ content: { id: string; name: string }[] }>(
    'GET',
    '/api/students?page=0&size=200&sortBy=createdAt&direction=DESC',
  );
  const found = students.content.find((s) => s.name === input.name);
  expect(found, 'UI 新增的學生要存在於後端').toBeTruthy();
  return found!.id;
}

/**
 * UC-01 開立繳費單：國文、一對一、週一回、個別指導 × 1、classes 堂 → 系統試算 → 儲存為未繳費。
 * 回傳畫面試算的學費與補充費（字串）與試算請求。
 */
export async function createBillViaUi(
  page: Page,
  studentId: string,
  classes: number,
  levelId: string,
) {
  await page.goto(`/students/${studentId}/bills`);
  await page.getByRole('button', { name: '新增繳費單' }).click();
  await choose(page, page.getByRole('combobox', { name: '請選擇科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  const selections = page.waitForResponse((r) =>
    r.url().includes('/api/teacher-levels/number_of_weeks/'),
  );
  await choose(page, page.getByRole('combobox', { name: '請選擇周回數' }), '週一回');
  // 師資別選項的文字只列出次數 > 0 的級別，可能有兩個都顯示「個別指導 x 1」；
  // 依後端回傳的選項找出「只有個別指導 × 1」的那一個（選項順序與回傳順序相同）
  const items = ((await (await selections).json()).data ?? []) as {
    key: string;
    value: Record<string, number>;
  }[];
  const index = items.findIndex((item) => sameLevels(item.value, { [levelId]: 1 }));
  expect(index, '週一回要有「個別指導 × 1」的師資別選項').toBeGreaterThanOrEqual(0);
  await page.getByRole('combobox', { name: '請選擇師資別' }).click();
  const option = page.getByRole('option').nth(index);
  await expect(option).toHaveText(items[index].key);
  await option.click();
  const calcRequest = page.waitForRequest(
    (r) => r.url().endsWith('/api/bills/fee/tuition') && r.method() === 'POST',
  );
  const calcResponse = page.waitForResponse((r) => r.url().endsWith('/api/bills/fee/tuition'));
  await page.getByPlaceholder('輸入堂數').fill(String(classes));
  await page.getByPlaceholder('輸入堂數').blur();
  const request = (await calcRequest).postDataJSON() as { teacherLevel: Record<string, number> };
  expect((await calcResponse).status()).toBe(200);
  return { request };
}

/** 師資別次數表是否相同（只比較次數 > 0 的級別；後端的組合會把其他級別列為 0）。 */
export function sameLevels(a: Record<string, number>, b: Record<string, number>): boolean {
  const positive = (m: Record<string, number>) =>
    JSON.stringify(
      Object.entries(m)
        .filter(([, n]) => Number(n) > 0)
        .map(([k, n]) => [k, Number(n)])
        .sort(),
    );
  return positive(a) === positive(b);
}

/** 儲存繳費單並確認列表出現一張未繳費單，回傳新單 ID（由儲存回應取得）。 */
export async function saveBill(page: Page, studentId: string): Promise<string> {
  const data = await saveAndExpect200(
    page,
    '/api/bills',
    page.getByRole('button', { name: '儲存' }).last(),
  );
  await expect(page).toHaveURL(new RegExp(`/students/${studentId}/bills(\\?|$)`));
  return String(data?.id ?? '');
}

/** 繳費儀表板：以學生姓名查詢（後端篩選），回傳該生的列。 */
export async function searchDashboard(page: Page, student: string, expected = 1): Promise<void> {
  await page.goto('/payment-dashboard');
  await page.getByRole('button', { name: '展開', exact: true }).click();
  await page.getByPlaceholder('輸入學生姓名').fill(student);
  await page.getByRole('button', { name: '搜尋' }).click();
  await expect(row(page, student)).toHaveCount(expected);
}

// ───────────────────────────── 排課與點名 ─────────────────────────────

export async function createCourseViaUi(
  page: Page,
  input: { student: string; teacher: string; date: string; start: string; end: string },
): Promise<void> {
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await page.getByRole('option', { name: input.student, exact: true }).click();
  await page.keyboard.press('Escape');
  await field(page, '日期').fill(input.date);
  await field(page, '開始時間').fill(input.start);
  await field(page, '結束時間').fill(input.end);
  await choose(page, page.getByRole('combobox', { name: '請選擇老師' }), input.teacher);
  await page.getByRole('button', { name: '儲存' }).click();
}

/** 額度用完：新增課程的學生選單不再列出此學生（UC-03 步驟 4）。 */
export async function expectStudentNotSchedulable(page: Page, student: string): Promise<void> {
  await page.goto('/courses/new');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學科目' }), '國文');
  await choose(page, page.getByRole('combobox', { name: '請選擇教學方式' }), '一對一');
  await page.getByRole('combobox', { name: '請選擇學生' }).click();
  await expect(page.getByRole('option', { name: student, exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
}

/** 課程查詢行事曆：點選「含此學生與時段儲存格」的課程格 → 點名 → 全部出席、時數 hours → 儲存。 */
export async function attendViaCalendar(
  page: Page,
  student: string,
  period: string,
  hours: string,
): Promise<void> {
  await page.goto('/courses');
  await page
    .getByRole('button')
    .filter({ has: page.getByRole('cell', { name: student, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: period }) })
    .click();
  await page.getByRole('button', { name: '點名' }).click();
  for (const status of await page.getByLabel('出席狀況').all()) {
    await status.selectOption('出席');
  }
  for (const h of await page.getByLabel('時數').all()) {
    await h.fill(hours);
  }
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/course/attendance'));
  await page.getByRole('button', { name: '儲存' }).last().click();
  expect((await saved).status()).toBe(200);
}

/** UC-14 建立課表模板（名稱、期間＝今天～今天＋6 天）。 */
export async function createTemplateViaUi(
  page: Page,
  name: string,
  start: Date,
  end: Date,
): Promise<void> {
  await page.goto('/course-templates/new');
  await page.getByPlaceholder('請輸入模板名稱').fill(name);
  await pickDate(page, '請選擇開始日期', start);
  await pickDate(page, '請選擇結束日期', end);
  const saved = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/template' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '儲存' }).click();
  expect((await saved).status()).toBe(200);
  await expect(page).toHaveURL(/\/course-templates(\?|$)/);
  await expect(row(page, name)).toHaveCount(1);
}

/** 模板週次：星期一＝1 … 星期日＝7（同後端 week）。 */
export function templateWeek(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

/**
 * UC-14 模板課程（格線編輯器）：模板列表「查看課表」→ 該星期的課表 → 在時段列點空白格 → 選科目、教學方式、老師、學生 → 新增。
 * periodStart 例如 '15:10'（平日時段 15:10～16:40、17:00～18:30、18:30～20:00、20:10～21:40）。
 */
export async function addTemplateCourseViaUi(
  page: Page,
  input: { template: string; week: number; periodStart: string; teacher: string; student: string },
): Promise<void> {
  if (!/\/course-templates\/[0-9a-f-]{36}\/schedule/.test(page.url())) {
    await page.goto('/course-templates');
    await row(page, input.template).getByRole('button', { name: '查看課表' }).click();
    await expect(page).toHaveURL(/\/course-templates\/[0-9a-f-]{36}\/schedule/);
  }
  const table = page.getByRole('table', { name: '模板 Excel 課表' }).nth(input.week - 1);
  await table.scrollIntoViewIfNeeded();
  // 時段列標題是「開始 ~ 結束」，前一個時段的結束時間可能等於這個時段的開始時間（17:00 ~ 18:30），所以要從開頭比對
  const periodRow = table
    .locator('tr')
    .filter({ has: page.locator('th', { hasText: new RegExp('^\\s*' + input.periodStart) }) })
    .first();
  await periodRow.getByRole('button', { name: '新增模板課程' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: '教學科目' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('教學科目').selectOption({ label: '國文' });
  await dialog.getByLabel('教學方式').selectOption({ label: '一對一' });
  await dialog.getByLabel('老師').selectOption({ label: input.teacher });
  await dialog.locator('select').nth(3).selectOption({ label: input.student });
  await expect(dialog.locator('.student-tag__name', { hasText: input.student })).toBeVisible();
  const saved = waitPost(page, '/api/template/curriculum');
  await dialog.getByRole('button', { name: '新增', exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(dialog).toBeHidden();
  await expect(table.getByRole('cell', { name: input.student, exact: true }).first()).toBeVisible();
}

/** UC-14 由模板建立課程：勾選第 1 週（預計建立 n 堂）→ 建立。 */
export async function generateFromTemplateViaUi(
  page: Page,
  template: string,
  expected: number,
): Promise<number> {
  await page.goto('/course-templates');
  await row(page, template).getByRole('button', { name: '建立課程' }).click();
  const weeks = page.getByRole('list', { name: '可建立課程的週次' });
  await weeks
    .getByRole('button')
    .filter({ hasText: `預計建立 ${expected} 堂` })
    .first()
    .click();
  const generated = page.waitForResponse((r) =>
    /\/api\/template\/[0-9a-f-]{36}\/generate$/.test(r.url()),
  );
  await page.getByRole('button', { name: /建立選取的 1 週/ }).click();
  const response = await generated;
  expect(response.status()).toBe(200);
  return response.status();
}

/**
 * 模板產生課程成功時，產品沒有提示訊息，只關閉對話框。
 * 重新開啟「建立課程」：畫面第 1 週顯示「已建立 N 堂」且不可再選，後端 generation-preview 為 COMPLETED／N 堂。
 */
export async function expectWeekGenerated(page: Page, template: string, count: number) {
  const weeks = page.getByRole('list', { name: '可建立課程的週次' });
  await expect(weeks).toBeHidden();
  const preview = page.waitForResponse((r) =>
    /\/api\/template\/[0-9a-f-]{36}\/generation-preview$/.test(r.url()),
  );
  await row(page, template).getByRole('button', { name: '建立課程' }).click();
  const week1 = (
    ((await (await preview).json()).data ?? []) as {
      weekNumber: number;
      status: string;
      generatedCourseCount: number;
    }[]
  ).find((w) => w.weekNumber === 1);
  expect(week1?.status).toBe('COMPLETED');
  expect(week1?.generatedCourseCount).toBe(count);
  const done = weeks.getByRole('button').filter({ hasText: '第 1 週' });
  await expect(done).toContainText(`已建立 ${count} 堂`);
  await expect(done).toBeDisabled();
  return { status: week1!.status, generated: week1!.generatedCourseCount };
}

/**
 * UC-13 學生課表（列表檢視）中，某天某老師、開始～結束時間完全相同的課（每堂 1.5 小時）。
 * 開始與結束時間是不同欄位；兩個都要完全相符，避免 17:00～18:30 被誤認成 18:30 開始的課。
 */
export function scheduleRow(page: Page, date: string, teacher: string, start: string): Locator {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: date, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: teacher, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: start, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: plusMinutes(start, 90), exact: true }) });
}

/** "HH:mm" 加上分鐘數。 */
export function plusMinutes(hm: string, minutes: number): string {
  const [h, m] = hm.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// ───────────────────────────── 繳費通知 ─────────────────────────────

/** 該生某狀態（未繳費）的繳費單列。 */
export function billRow(page: Page, student: string, status: string): Locator {
  return page.getByRole('row').filter({ hasText: student }).filter({ hasText: status });
}

// ───────────────────────────── 學年轉換 ─────────────────────────────

/** 學生目前年級名稱（後端）。 */
export async function gradeName(api: Api, studentId: string): Promise<string> {
  const student = await api.ok<{ gradeId: string }>('GET', `/api/students/${studentId}`);
  const grades = await api.ok<{ key: string; value: string }[]>('GET', '/api/grades/selections');
  return grades.find((g) => g.key === student.gradeId)?.value ?? student.gradeId;
}

/** 以 sessionStorage／localStorage 的 Token 是否存在，確認登出已清除 Token（只回傳布林，不讀出值）。 */
/**
 * 後端：學生某一天的課（GET /api/course/schedule，學生課表頁用的同一支 API），回傳排序後的「開始-結束」清單。
 */
export async function studentCourseTimes(
  api: Api,
  studentId: string,
  student: string,
  date: string,
): Promise<string[]> {
  const schedule = await api.ok<{
    courses: {
      date: string;
      course: Record<
        string,
        Record<
          string,
          { student_name: string; start_time: string; end_time: string; subject_name: string }[]
        >
      >;
    }[];
  }>('GET', `/api/course/schedule?start_date=${date}&end_date=${date}&student_id=${studentId}`);
  return schedule.courses
    .filter((day) => day.date === date)
    .flatMap((day) =>
      Object.values(day.course ?? {}).flatMap((byColumn) => Object.values(byColumn).flat()),
    )
    .filter((item) => item.student_name === student && item.subject_name === '國文')
    .map((item) => `${item.start_time.slice(0, 5)}-${item.end_time.slice(0, 5)}`)
    .sort();
}

/**
 * UC-06 登出（畫面）＋後端驗證：POST /api/auth/logout 回 200；登出前的 refresh_token（httpOnly cookie）
 * 在登出後送到 POST /api/auth/refresh 會被拒（後端已刪除）。cookie 值只放在本函式的變數裡，不輸出。
 */
export async function logoutAndVerify(
  page: Page,
): Promise<{ logoutStatus: number; refreshAfterLogoutStatus: number }> {
  const refresh = (await page.context().cookies()).find((c) => c.name === 'refresh_token');
  expect(refresh, '登入後瀏覽器要有 refresh_token cookie').toBeTruthy();
  const loggedOut = page.waitForResponse((r) => r.url().endsWith('/api/auth/logout'));
  await page.getByRole('button', { name: '使用者選單' }).click();
  await page.getByRole('menuitem', { name: '登出' }).click();
  const logoutStatus = (await loggedOut).status();
  expect(logoutStatus).toBe(200);
  await expect(page).toHaveURL(/\/login/);
  const reused = await page.request.post('/api/auth/refresh', {
    headers: { Cookie: `refresh_token=${refresh!.value}` },
    failOnStatusCode: false,
  });
  expect(reused.status(), '登出後，舊的 refresh token 不能再換發 Token').toBe(401);
  return { logoutStatus, refreshAfterLogoutStatus: reused.status() };
}

export async function hasStoredToken(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    ['access-token', 'refresh-token'].some((k) =>
      Boolean(localStorage.getItem(k) || sessionStorage.getItem(k)),
    ),
  );
}

export { isoDate };

// ───────────────────────────── 分部首頁與側邊選單（UC-18、Q-25、DEF-10） ─────────────────────────────

/** 內建「分部行政人員」角色的路由規則應開放與關閉的選單（Liquibase 種子資料）。 */
export const BRANCH_MENU = {
  shown: [
    '學校查詢',
    '科目查詢',
    '年級查詢',
    '老師查詢',
    '學生查詢',
    '課表模板查詢',
    '課程查詢',
    '繳費狀況查詢',
    '分部繳費通知',
  ],
  hidden: ['助理查詢', '分部查詢', '學費工作底稿查詢', '加薪規則查詢', '學年轉換設定'],
};

/**
 * 分部首頁：「分部待辦統計」三張卡片＝/api/statistic（DEF-10 修正後為實際計數）；沒有總部版「本月統計」。
 * 側邊選單：展開各群組，分部業務頁面都在，總部專屬頁面與「系統設定」都不在（Q-25 修正後）。
 * 後端：/api/frontend-route-access 的分部、角色與路由規則。
 */
export async function expectBranchHome(
  page: Page,
  api: Api,
  deptId: string,
): Promise<{
  todo: { notify: number; attendance: number; overdue: number };
  roleName: string;
  ruleId: string | null;
  menus: Record<string, boolean>;
}> {
  const todo = page.getByRole('region', { name: '分部待辦統計' });
  await expect(todo).toBeVisible();
  await expect(page.getByRole('region', { name: '常用功能' })).toBeVisible();
  await expect(page.getByRole('region', { name: '本月統計' })).toHaveCount(0);
  const { summary } = await api.ok<{
    summary: {
      monthlyUnpaidBillCount: number;
      pendingAttendanceCount: number;
      overdueUnpaidBillCount: number;
    };
  }>('GET', '/api/statistic');
  const count = (n: number) => Math.round(Number(n ?? 0)).toLocaleString('zh-TW');
  const card = (label: string) => todo.getByRole('article').filter({ hasText: label });
  await expect(card('待通知家長繳費')).toContainText(count(summary.monthlyUnpaidBillCount));
  await expect(card('堂課等待點名')).toContainText(count(summary.pendingAttendanceCount));
  await expect(card('個繳費單過期尚未繳')).toContainText(count(summary.overdueUnpaidBillCount));
  await say(
    page,
    `分部待辦統計＝/api/statistic：待通知家長繳費 ${count(summary.monthlyUnpaidBillCount)}、堂課等待點名 ${count(summary.pendingAttendanceCount)}、繳費單過期尚未繳 ${count(summary.overdueUnpaidBillCount)}`,
    2500,
  );

  // 右上角使用者選單顯示實際角色（不是寫死的「管理員」）
  await expect(page.locator('.user-trigger__role')).toHaveText(BRANCH_STAFF_ROLE);
  const menu = page.locator('aside.side-menu');
  // 選單項目的名稱前面有圖示字元（例如「 主檔維護」），以「前面只有非文字字元」比對完整名稱
  const named = (label: string) => new RegExp(`^\\W*${label}$`);
  await expect(menu.getByRole('button', { name: named('系統設定') })).toHaveCount(0);
  // 各群組的一個子項目：子項目沒有出現代表群組收合（只有「主檔維護」預設展開），點群組名稱展開
  const firstChild: Record<string, string> = {
    主檔維護: '學校查詢',
    老師管理: '老師查詢',
    學生管理: '學生查詢',
    課程管理: '課表模板查詢',
    通知與警訊: '繳費狀況查詢',
  };
  for (const [group, child] of Object.entries(firstChild)) {
    const toggle = menu.getByRole('button', { name: named(group) });
    await expect(toggle).toBeVisible();
    if ((await menu.getByRole('link', { name: named(child) }).count()) === 0) {
      await toggle.click();
    }
  }
  for (const label of BRANCH_MENU.shown) {
    await expect(menu.getByRole('link', { name: named(label) })).toBeVisible();
  }
  for (const label of BRANCH_MENU.hidden) {
    await expect(menu.getByText(label, { exact: true })).toHaveCount(0);
    await expect(menu.getByRole('link', { name: named(label) })).toHaveCount(0);
  }
  const access = await api.ok<{
    ruleId: string | null;
    context: { deptId: string; roleName: string };
    config: { menus: Record<string, boolean> };
  }>('GET', '/api/frontend-route-access');
  expect(access.context.deptId).toBe(deptId);
  expect(access.context.roleName).toBe(BRANCH_STAFF_ROLE);
  expect(access.ruleId, '內建角色有前端路由規則').toBeTruthy();
  expect(access.config.menus['students']).toBe(true);
  expect(access.config.menus['semesterTransfer']).toBe(false);
  expect(access.config.menus['assistants']).toBe(false);
  await say(
    page,
    '右上角角色＝分部行政人員；側邊選單：分部業務頁面都在；助理、分部、學費工作底稿、加薪規則與學年轉換等總部功能不顯示',
    2500,
  );
  return {
    todo: {
      notify: Number(summary.monthlyUnpaidBillCount ?? 0),
      attendance: Number(summary.pendingAttendanceCount ?? 0),
      overdue: Number(summary.overdueUnpaidBillCount ?? 0),
    },
    roleName: access.context.roleName,
    ruleId: access.ruleId,
    menus: access.config.menus,
  };
}
