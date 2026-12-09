#!/usr/bin/env node
// 影片工具（《重跑測試任務書》任務 B、C）：以專案的 Playwright chromium 播放 webm，只在 127.0.0.1 起一個暫時的檔案伺服器。
// 本機沒有 ffmpeg 時，用來量測長度、擷取畫面、加遮罩與檢查遮罩。
//
//   node scripts/video/video-tool.mjs probe <a.webm> [b.webm ...]
//        → 每支影片的長度（秒），一行一個 JSON
//   node scripts/video/video-tool.mjs frames <a.webm> <t1,t2,...> <outdir>
//        → 擷取指定秒數的畫面（PNG）
//   node scripts/video/video-tool.mjs mask <in.webm> <out.webm> <rects.json>
//        → 播放影片並在指定時間蓋上遮罩後重新錄影（rects.json：[{x,y,w,h,from,to,label}]，from／to 為原影片秒數）
//   node scripts/video/video-tool.mjs leakcheck <a.webm> <x,y,w,h> <tx,ty,tw,th> [from,to]
//        → 每 0.1 秒檢查：標題區（tx..）有文字時，欄位區（x..）是空白、遮罩或有文字（leaks＝有文字的秒數）
//          選用 from,to（秒）只檢查這段時間（例如表單開啟到儲存之間）
//   node scripts/video/video-tool.mjs grid <out.webm> <cols> <a.webm> [b.webm ...]
//        → 同時播放多支影片排成格狀畫面並錄成一支影片（沒有 ffmpeg 時代替 xstack）
//
// 需以專案根目錄為工作目錄執行（載入專案的 playwright 套件）。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(path.join(process.cwd(), 'package.json'))('playwright');
const [cmd, ...args] = process.argv.slice(2);
const W = 1440;
const H = 900;

/** 只綁 127.0.0.1；/ 回傳空白頁（讓畫布與影片同源，才能讀取像素），/v<i>.webm 回傳第 i 支影片（支援 Range）。 */
function serve(files) {
  const map = new Map(files.map((f, i) => [`/v${i}.webm`, path.resolve(f)]));
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"></body>');
    }
    const file = map.get(url);
    if (!file) {
      res.writeHead(404);
      return res.end();
    }
    const size = fs.statSync(file).size;
    const range = req.headers.range;
    if (range) {
      const [s, e] = range.replace('bytes=', '').split('-');
      const start = Number(s);
      const end = e ? Number(e) : size - 1;
      res.writeHead(206, {
        'Content-Type': 'video/webm',
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': end - start + 1,
      });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Content-Length': size });
      fs.createReadStream(file).pipe(res);
    }
  });
  return new Promise((ok) =>
    server.listen(0, '127.0.0.1', () => ok({ server, base: `http://127.0.0.1:${server.address().port}` })),
  );
}

/** 在頁面放入影片（與可選的遮罩），回傳長度（秒）。 */
async function load(page, base, i = 0, rects = []) {
  await page.goto(`${base}/`);
  return page.evaluate(
    async ({ i, rects, W, H }) => {
      document.body.innerHTML =
        `<video src="/v${i}.webm" muted preload="auto" playsinline style="position:absolute;left:0;top:0;width:${W}px;height:${H}px"></video>` +
        rects
          .map(
            (r, k) =>
              `<div id="m${k}" style="position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;background:#333;color:#fff;` +
              `font:600 13px 'Microsoft JhengHei',sans-serif;display:none;align-items:center;justify-content:center;border-radius:4px">${r.label ?? '已遮蔽'}</div>`,
          )
          .join('');
      const v = document.querySelector('video');
      const tick = () => {
        rects.forEach((r, k) => {
          const on = (r.from == null || v.currentTime >= r.from) && (r.to == null || v.currentTime <= r.to);
          document.getElementById('m' + k).style.display = on ? 'flex' : 'none';
        });
        requestAnimationFrame(tick);
      };
      tick();
      if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      let d = v.duration;
      if (!Number.isFinite(d)) {
        v.currentTime = 1e7;
        await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
        d = v.duration;
        v.currentTime = 0;
        await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      }
      return d;
    },
    { i, rects, W, H },
  );
}

const round = (s) => Math.round(s * 10) / 10;
const browser = await chromium.launch();
try {
  if (cmd === 'probe') {
    const { server, base } = await serve(args);
    const page = await browser.newPage();
    for (let i = 0; i < args.length; i++) {
      console.log(JSON.stringify({ file: args[i], seconds: round(await load(page, base, i)) }));
    }
    server.close();
  } else if (cmd === 'frames') {
    const [file, times, outdir] = args;
    fs.mkdirSync(outdir, { recursive: true });
    const { server, base } = await serve([file]);
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await load(page, base);
    for (const t of times.split(',').map(Number)) {
      await page.evaluate(async (t) => {
        const v = document.querySelector('video');
        v.currentTime = t;
        await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
      }, t);
      const out = path.join(outdir, `${path.basename(file, '.webm')}-t${String(t).replace('.', '_')}.png`);
      await page.screenshot({ path: out });
      console.log(out);
    }
    server.close();
  } else if (cmd === 'mask') {
    const [input, output, rectsFile] = args;
    const rects = JSON.parse(fs.readFileSync(rectsFile, 'utf8'));
    const { server, base } = await serve([input]);
    const tmp = path.join(path.dirname(path.resolve(output)), '.mask-tmp');
    const context = await browser.newContext({
      viewport: { width: W, height: H },
      recordVideo: { dir: tmp, size: { width: W, height: H } },
    });
    const page = await context.newPage();
    const d = await load(page, base, 0, rects);
    await page.evaluate(async () => {
      const v = document.querySelector('video');
      if (v.readyState < 4) await new Promise((r) => v.addEventListener('canplaythrough', r, { once: true }));
      await v.play();
      await new Promise((r) => v.addEventListener('ended', r, { once: true }));
    });
    const video = page.video();
    await context.close();
    await video.saveAs(output);
    await video.delete();
    fs.rmSync(tmp, { recursive: true, force: true });
    server.close();
    console.log(JSON.stringify({ input, output, sourceSeconds: round(d) }));
  } else if (cmd === 'leakcheck') {
    const [file, field, title, windowArg] = args;
    const [x, y, w, h] = field.split(',').map(Number);
    const [tx, ty, tw, th] = title.split(',').map(Number);
    // 選用的第 4 個參數「from,to」（秒）：只把這段時間內的畫格當成表單畫格（列表頁與表單頁標題位置相同時使用）
    const [from, to] = windowArg ? windowArg.split(',').map(Number) : [0, Infinity];
    const { server, base } = await serve([file]);
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const d = await load(page, base);
    const frames = await page.evaluate(
      async ({ d, x, y, w, h, tx, ty, tw, th, W, H }) => {
        const v = document.querySelector('video');
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const g = c.getContext('2d');
        const out = [];
        for (let t = 0; t <= d; t += 0.1) {
          v.currentTime = t;
          await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
          g.drawImage(v, 0, 0, W, H);
          const f = g.getImageData(x, y, w, h).data;
          let mask = 0;
          let dark = 0;
          for (let k = 0; k < f.length; k += 4) {
            if (Math.abs(f[k] - 51) < 18 && Math.abs(f[k + 1] - 51) < 18 && Math.abs(f[k + 2] - 51) < 18) mask++;
            if (f[k] < 110 && f[k + 1] < 110 && f[k + 2] < 110) dark++;
          }
          const tt = g.getImageData(tx, ty, tw, th).data;
          let td = 0;
          for (let k = 0; k < tt.length; k += 4) if (tt[k] < 90) td++;
          const state = mask / (f.length / 4) > 0.6 ? 'mask' : dark === 0 ? 'empty' : 'TEXT';
          out.push({ t: Math.round(t * 10) / 10, form: td > 50, state });
        }
        return out;
      },
      { d, x, y, w, h, tx, ty, tw, th, W, H },
    );
    server.close();
    const inForm = frames.filter((f) => f.form && f.t >= from && f.t <= to);
    console.log(
      JSON.stringify({
        file,
        seconds: round(d),
        formFrames: inForm.length,
        masked: inForm.filter((f) => f.state === 'mask').length,
        leaks: inForm.filter((f) => f.state === 'TEXT').map((f) => f.t),
      }),
    );
  } else if (cmd === 'grid') {
    const [output, colsArg, ...inputs] = args;
    const cols = Number(colsArg);
    const rows = Math.ceil(inputs.length / cols);
    const cw = Math.floor(W / cols);
    const ch = Math.floor(cw * (H / W));
    const GH = ch * rows + 28;
    const { server, base } = await serve(inputs);
    const tmp = path.join(path.dirname(path.resolve(output)), '.grid-tmp');
    const context = await browser.newContext({
      viewport: { width: W, height: GH },
      recordVideo: { dir: tmp, size: { width: W, height: GH } },
    });
    const page = await context.newPage();
    await page.goto(`${base}/`);
    const seconds = await page.evaluate(
      async ({ n, cols, cw, ch }) => {
        document.body.style.cssText = 'margin:0;background:#111;color:#eee;font:600 13px "Microsoft JhengHei",sans-serif';
        let html = '';
        for (let i = 0; i < n; i++) {
          const left = (i % cols) * cw;
          const top = Math.floor(i / cols) * ch;
          html +=
            `<video src="/v${i}.webm" muted preload="auto" playsinline style="position:absolute;left:${left}px;top:${top}px;width:${cw}px;height:${ch}px;object-fit:contain"></video>` +
            `<div style="position:absolute;left:${left + 6}px;top:${top + 6}px;background:rgba(0,0,0,.6);padding:2px 8px;border-radius:4px">使用者 ${i + 1}</div>`;
        }
        document.body.innerHTML = html;
        const vids = [...document.querySelectorAll('video')];
        await Promise.all(vids.map((v) => (v.readyState >= 4 ? null : new Promise((r) => v.addEventListener('canplaythrough', r, { once: true })))));
        await Promise.all(vids.map((v) => v.play()));
        await Promise.all(vids.map((v) => new Promise((r) => v.addEventListener('ended', r, { once: true }))));
        return Math.max(...vids.map((v) => (Number.isFinite(v.duration) ? v.duration : 0)));
      },
      { n: inputs.length, cols, cw, ch },
    );
    const video = page.video();
    await context.close();
    await video.saveAs(output);
    await video.delete();
    fs.rmSync(tmp, { recursive: true, force: true });
    server.close();
    console.log(JSON.stringify({ output, inputs: inputs.length, cols, longestSourceSeconds: round(seconds) }));
  } else {
    throw new Error(`未知的指令：${cmd}`);
  }
} finally {
  await browser.close();
}
