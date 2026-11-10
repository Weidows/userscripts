// 滚动卡顿回归：起独立 profile 的 headless Edge，加载 test/heavy-feed.html（仿 GitHub feed：
// DOM 持续变动 + 懒加载插入 + 粘性顶栏），用 CDP 发真实滚轮，量「主线程被阻塞多久」和
// 「滚动过程中掉多少帧」。脚本开 / 关两组对照，阻塞时长超过阈值就退出码非 0。
//
//   node test/run-perf.mjs            # 默认 CPU 4× 降速、滚 14s
//   node test/run-perf.mjs --slow=1   # 不降速（更容易通过，适合快跑）
//
// 为什么要 CPU 降速：这类卡顿是「单帧工作量偏大」累积出来的，1× 时往往一帧就消化掉了，
// 降速能把它放大成可测量的长帧，同时又不改变「谁在占主线程」的归因。
//
// 为什么用 LoAF（long-animation-frame）而不是 longtask：LoAF 给出 blockingDuration
// 与逐脚本归因（invoker / sourceFunctionName / forcedStyleAndLayoutDuration），
// 能直接指出是哪个函数吞掉了主线程；longtask 只给一个总时长。
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..');
const SRC = readFileSync(join(REPO, 'scripts', 'scroll-unroll.user.js'), 'utf8');
const PAGE = process.env.PAGE || 'file:///' + join(HERE, 'heavy-feed.html').replace(/\\/g, '/');
const argOf = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.split('=')[1] : d;
};
const SLOW = Number(argOf('slow', 4));
const SEC = Number(argOf('sec', 14));
const PORT = Number(process.env.PORT || 9335);

// 阈值：脚本开着时，滚动期间「主线程阻塞总时长」和「>32ms 的掉帧数」不能超这些上限。
// 取的是实测值的宽裕倍数（实测阻塞 0ms、掉帧 1 次），留出 CI 抖动余量。
const MAX_BLOCK_MS = 120;
const MAX_DROP_FRAMES = 8;

const browser = [
  process.env.MSEDGE,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
].filter(Boolean).find((p) => existsSync(p));
if (!browser) {
  console.error('找不到 Edge / Chrome，可用 MSEDGE=<路径> 指定');
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 跑一组：on = 是否注入脚本。返回统计。 */
async function run(on) {
  const port = PORT + (on ? 1 : 0);
  const profile = mkdtempSync(join(tmpdir(), 'su-perf-'));
  const proc = spawn(browser, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore' });

  const version = async () => {
    for (let i = 0; i < 80; i++) {
      try {
        const j = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
        if (j.webSocketDebuggerUrl) return j;
      } catch { /* 还没起来 */ }
      await sleep(250);
    }
    throw new Error('DevTools 没起来（端口被占用？试试 PORT=9360）');
  };
  await version();

  const tgt = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tgt.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const evalJS = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  if (SLOW > 1) await send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  await send('Page.navigate', { url: PAGE });
  for (let i = 0; i < 300; i++) {
    if (await evalJS('document.readyState') === 'complete') break;
    await sleep(200);
  }
  await sleep(2500);

  // 帧间隔埋点：同时记下「这一帧是否处在滚动动画中」，
  // 因为掉帧只发生在滚动过程中才算卡顿（停稳后补画缩略图慢一点无所谓）。
  await evalJS(`
    window.__loaf = [];
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__loaf.push({
          dur: +e.duration.toFixed(1), block: +e.blockingDuration.toFixed(1),
          scripts: (e.scripts || []).map((s) => ({
            inv: s.invoker, fn: s.sourceFunctionName,
            dur: +s.duration.toFixed(1), forced: +(s.forcedStyleAndLayoutDuration || 0).toFixed(1),
          })),
        });
      }).observe({ type: 'long-animation-frame' });
    } catch (e) { window.__loafErr = String(e); }
    window.__frames = []; window.__on = true;
    (function loop(t) {
      if (!window.__on) return;
      const rolling = !!(window.__scrollUnroll && window.__scrollUnroll.state().running);
      if (window.__last) window.__frames.push({ d: +(t - window.__last).toFixed(1), rolling });
      window.__last = t;
      requestAnimationFrame(loop);
    })(0);
    1`);

  if (on) {
    await evalJS(SRC);
    await sleep(2500); // 等首次缩略图重绘（分片）画完，别把它算进滚动
  }

  // 真实滚轮：交替小幅上下，模拟用户来回浏览（一直单向滚到底会提前触发懒加载停止）
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < SEC * 1000) {
    await send('Input.dispatchMouseEvent', {
      type: 'mouseWheel', x: 700, y: 500, deltaX: 0,
      deltaY: i % 40 < 30 ? 120 : -240, pointerType: 'mouse',
    });
    i++;
    await sleep(16);
  }
  await sleep(2000);
  await evalJS('window.__on = false');

  const loaf = await evalJS('JSON.stringify(window.__loaf)').then(JSON.parse);
  const frames = await evalJS('JSON.stringify(window.__frames)').then(JSON.parse);
  const loafErr = await evalJS('window.__loafErr || null');
  const mm = on ? await evalJS('JSON.stringify(window.__scrollUnroll.minimap())').then(JSON.parse) : null;

  ws.close();
  proc.kill();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* 临时目录，清不掉也无所谓 */ }

  const rollingD = frames.filter((f) => f.rolling).map((f) => f.d);
  const blockSum = loaf.reduce((a, e) => a + e.block, 0);
  return {
    on, loafErr,
    loafN: loaf.length,
    blockSum: +blockSum.toFixed(1),
    loafMax: loaf.length ? Math.max(...loaf.map((e) => e.dur)) : 0,
    rollingN: rollingD.length,
    dropFrames: rollingD.filter((x) => x > 32).length,
    worstFrame: rollingD.length ? Math.max(...rollingD) : 0,
    loafTop: loaf.sort((a, b) => b.block - a.block).slice(0, 5),
    mm,
  };
}

console.log(`浏览器: ${browser}`);
console.log(`CPU ${SLOW}× · 滚动 ${SEC}s · ${PAGE}\n`);

const off = await run(false);
const on = await run(true);

const line = (r) => `  ${r.on ? '脚本开' : '脚本关'}  LoAF ${String(r.loafN).padStart(3)} 次  阻塞 ${String(r.blockSum).padStart(6)}ms  最长 ${String(Math.round(r.loafMax)).padStart(5)}ms` +
  `  |  滚动中帧 ${String(r.rollingN).padStart(4)}  掉帧(>32ms) ${String(r.dropFrames).padStart(3)}  最差 ${String(Math.round(r.worstFrame)).padStart(4)}ms`;
console.log(line(off));
console.log(line(on));
if (on.loafErr) console.log('  注意：LoAF 观察器装不上（' + on.loafErr + '），阻塞时长不可信');

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass });
  console.log((pass ? '✅' : '❌') + ' ' + name + (detail ? '  ' + detail : ''));
};

check('缩略图确实在画（不是被关掉蒙过去的）', !!on.mm && on.mm.painted > 100, JSON.stringify(on.mm && { painted: on.mm.painted, display: on.mm.display }));
check(`滚动中主线程阻塞 ≤ ${MAX_BLOCK_MS}ms`, on.blockSum <= MAX_BLOCK_MS, `实测 ${on.blockSum}ms（脚本关 ${off.blockSum}ms）`);
check(`滚动中掉帧 ≤ ${MAX_DROP_FRAMES} 次`, on.dropFrames <= MAX_DROP_FRAMES, `实测 ${on.dropFrames} 次（脚本关 ${off.dropFrames} 次）`);

if (on.blockSum > MAX_BLOCK_MS) {
  console.log('\n  阻塞最长的 LoAF（看 scripts 里的函数名定位）：');
  for (const e of on.loafTop) {
    console.log(`    ${String(e.block).padStart(6)}ms 阻塞 / ${String(e.dur).padStart(6)}ms 总长  ` +
      JSON.stringify(e.scripts.map((s) => `${s.inv}/${s.fn}/${s.dur}ms${s.forced ? ' forced=' + s.forced : ''}`)));
  }
}

const failed = results.filter((r) => !r.pass);
console.log('\n' + (failed.length ? `❌ ${failed.length}/${results.length} 项失败` : `✅ 全部 ${results.length} 项通过`));
process.exit(failed.length ? 1 : 0);
