import { Browser, BrowserContext, Page, expect } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * 錄影輔助（《重跑測試任務書》任務 B）：每個 context 各錄一支影片，結束後存到 docs/quality/test-results/videos/。
 * 只在本機執行；影片不含密碼（登入時檢查密碼欄位是 type=password）。
 */
export const VIEWPORT = { width: 1440, height: 900 };
export const VIDEO_ROOT = 'docs/quality/test-results/videos';
const TMP = 'e2e/.artifacts/video-tmp';

export type Recording = { context: BrowserContext; page: Page; started: number };
export type VideoEntry = { file: string; seconds: number; [key: string]: unknown };

export async function startRecording(browser: Browser, permissions: string[] = []): Promise<Recording> {
  const context = await browser.newContext({ viewport: VIEWPORT, recordVideo: { dir: TMP, size: VIEWPORT } });
  if (permissions.length) {
    await context.grantPermissions(permissions);
  }
  await installCaption(context);
  const page = await context.newPage();
  return { context, page, started: Date.now() };
}

/**
 * 字幕：測試端在畫面上方加一條說明（不攔截滑鼠、不改產品程式）；文字存在 sessionStorage，換頁後仍顯示。
 * 影片與截圖共用；以 caption() 更新文字。
 */
export async function installCaption(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const draw = () => {
      if (!document.documentElement) return;
      let el = document.getElementById('__xp_caption');
      if (!el) {
        el = document.createElement('div');
        el.id = '__xp_caption';
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText =
          'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
          'background:rgba(17,24,39,.86);color:#fff;font:600 15px "Microsoft JhengHei",sans-serif;padding:7px 16px;' +
          'border-radius:8px;max-width:760px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.25)';
        document.documentElement.appendChild(el);
      }
      let text = '';
      try {
        text = sessionStorage.getItem('__xp_caption') ?? '';
      } catch {
        text = '';
      }
      el.textContent = text;
      el.style.display = text ? 'block' : 'none';
    };
    setInterval(draw, 200);
  });
}

/** 更新字幕（需已開啟本系統的頁面）。 */
export async function caption(page: Page, text: string): Promise<void> {
  await page.evaluate((t) => sessionStorage.setItem('__xp_caption', t), text);
}

/** 字幕＋停留：讓觀看者知道下一步要做什麼。 */
export async function step(page: Page, text: string, ms = 1500): Promise<void> {
  await caption(page, text);
  await page.waitForTimeout(ms);
}

/** 關閉 context（影片在此時寫完）並另存為指定檔名；seconds 為 context 建立到關閉的時間（約等於影片長度）。 */
export async function stopRecording(rec: Recording, file: string): Promise<VideoEntry> {
  const video = rec.page.video();
  await rec.context.close();
  const seconds = Math.round((Date.now() - rec.started) / 100) / 10;
  const target = path.posix.join(VIDEO_ROOT, file);
  mkdirSync(path.dirname(target), { recursive: true });
  if (video) {
    await video.saveAs(target);
    await video.delete();
  }
  return { file: target, seconds };
}

/** 影片中停留一下，讓觀看者看清楚結果畫面。只用於錄影，不作為等待畫面更新的同步手段。 */
export async function hold(page: Page, ms = 1500): Promise<void> {
  await page.waitForTimeout(ms);
}

/** 從登入畫面登入；送出前確認密碼欄位是遮蔽的（type=password），避免影片露出密碼。 */
export async function loginMasked(page: Page, account: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('帳號').fill(account);
  const secret = page.getByLabel('密碼');
  await expect(secret).toHaveAttribute('type', 'password');
  await secret.fill(password);
  await expect(secret).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: '登入' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** 依 file 合併寫入影片清單（JSON），重跑同一段時覆蓋舊紀錄。 */
export function writeManifest(file: string, entries: VideoEntry[]): void {
  const existing: VideoEntry[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  const merged = new Map(existing.map((e) => [e.file, e]));
  for (const e of entries) {
    merged.set(e.file, e);
  }
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify([...merged.values()].sort((a, b) => a.file.localeCompare(b.file)), null, 2));
}

export function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
