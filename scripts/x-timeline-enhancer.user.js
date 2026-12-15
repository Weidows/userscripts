// ==UserScript==
// @name         X 时间线增强
// @name:zh-CN   X 时间线增强
// @namespace    https://github.com/Weidows/userscripts
// @version      1.1.1
// @description  时间线加宽 30%；多图推文按每张图自己的比例铺开（不再横滑、不再裁成正方形）；每张图一键下载原图
// @author       Weidows
// @license      MIT
// @homepageURL  https://github.com/Weidows/userscripts
// @supportURL   https://github.com/Weidows/userscripts/issues
// @icon         https://abs.twimg.com/favicons/twitter.3.ico
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  if (window.__xtwDone) return;
  window.__xtwDone = true;

  /* ================= 配置 ================= */
  const WIDEN = 1.3;        // 时间线主列放大倍数
  const IMG_NAME = 'orig';  // 下载用的图源尺寸：orig = 原图
  const GAP = 2;            // 格子间距 px
  const TARGET_H = 320;     // 每行理想高度 px —— 决定一行放几张
  const MAX_K = 4;          // 一行最多几张

  /* ================= 样式 ================= */
  const STYLE_ID = 'xtw-style';
  const CSS = [
    /* 1) 时间线加宽：主列 + 里面那条 max-width:600px 的文章容器一起抬 */
    '[data-testid="primaryColumn"]{max-width:var(--xtw-col-w,780px)!important}',
    '[data-testid="primaryColumn"] div:has(>section){max-width:var(--xtw-col-w,780px)!important}',

    /* 2) 媒体框：原来是 padding-bottom 撑出固定高度，改成自适应 */
    '[data-xtw-box]{position:relative!important;padding-bottom:0!important;height:auto!important}',
    '[data-xtw-nav]{position:static!important;height:auto!important;width:100%!important;margin:0!important}',
    '[data-xtw-up]{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important}',

    /* 3) 多图本体：把 snap 横滑列表换成「按行铺满」的 flex —— 每格宽度由 JS 算好写进 flex-basis */
    '[data-xtw-grid]{display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;align-content:flex-start!important;' +
      'gap:' + GAP + 'px!important;margin:0!important;padding:0!important;width:100%!important;height:auto!important;' +
      'overflow:visible!important;scroll-snap-type:none!important;scroll-padding:0!important}',

    /* 4) 每格按自己的宽高比走，不再裁成正方形 */
    '[data-xtw-grid]>*{width:auto!important;height:auto!important;min-width:0!important;min-height:0!important;' +
      'flex:0 0 auto!important;aspect-ratio:var(--xtw-ar,1)!important;overflow:hidden!important;border-radius:8px!important;' +
      'scroll-snap-align:none!important;position:relative!important}',

    /* 5) 格子内部那条固定 px 的链子全部改成铺满；图片 contain，绝不裁切 */
    '[data-xtw-fill]{width:100%!important;height:100%!important;aspect-ratio:auto!important;min-width:0!important;min-height:0!important}',
    '[data-xtw-grid] [data-testid="tweetPhoto"]>img,[data-xtw-grid] [data-testid="tweetPhoto"]>div{' +
      'width:100%!important;height:100%!important;object-fit:contain!important}',

    /* 6) 横滑左右箭头 / 页码在九宫格里没意义 */
    '[data-xtw-nav] [data-testid="ScrollSnap-prevButtonWrapper"],' +
      '[data-xtw-nav] [data-testid="ScrollSnap-nextButtonWrapper"]{display:none!important}',

    /* 7) 下载按钮：一律放右上角 —— 右下角是 X 自己的视频下载键 / 全屏键，压上去会两个都点不动 */
    '[data-xtw-save]{position:absolute!important;right:6px!important;top:6px!important;z-index:6!important;' +
      'display:flex!important;align-items:center!important;justify-content:center!important;' +
      'width:30px!important;height:30px!important;min-width:0!important;min-height:0!important;padding:0!important;' +
      'border:0!important;border-radius:8px!important;cursor:pointer!important;' +
      'background:rgba(0,0,0,.62)!important;color:#fff!important;font-size:15px!important;line-height:1!important;' +
      'opacity:0!important;transition:opacity .15s,background .15s!important;backdrop-filter:blur(4px)!important}',
    '[data-testid="tweetPhoto"]:hover [data-xtw-save],[data-xtw-save]:focus-visible{opacity:1!important}',
    '[data-xtw-save]:hover{background:rgba(29,155,240,.95)!important}',
    '[data-xtw-save][data-busy]{opacity:1!important;background:rgba(29,155,240,.95)!important}',

    /* 「全部」和单张按钮同处右上角，往左让出一个按钮位，别互相盖 */
    '[data-xtw-bulk]{position:absolute!important;top:6px!important;right:44px!important;z-index:6!important;' +
      'display:flex!important;align-items:center!important;gap:4px!important;padding:5px 10px!important;' +
      'border:0!important;border-radius:999px!important;cursor:pointer!important;' +
      'background:rgba(0,0,0,.62)!important;color:#fff!important;font-size:12px!important;font-weight:600!important;' +
      'font-family:inherit!important;line-height:1!important;opacity:.72!important;' +
      'transition:opacity .15s,background .15s!important;backdrop-filter:blur(4px)!important}',
    '[data-xtw-bulk]:hover{opacity:1!important;background:rgba(29,155,240,.95)!important}',

    '[data-xtw-toast]{position:fixed!important;left:50%!important;bottom:28px!important;z-index:2147483000!important;' +
      'transform:translate(-50%,14px)!important;padding:9px 16px!important;border-radius:999px!important;' +
      'background:rgba(15,20,25,.92)!important;color:#fff!important;font-size:13px!important;font-family:inherit!important;' +
      'box-shadow:0 6px 24px rgba(0,0,0,.35)!important;pointer-events:none!important;opacity:0!important;' +
      'transition:opacity .18s,transform .18s!important}',
    '[data-xtw-toast][data-on]{opacity:1!important;transform:translate(-50%,0)!important}',
  ].join('\n');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ================= 1. 时间线加宽 ================= */
  let baseColW = 0;

  function applyWidth() {
    const pc = document.querySelector('[data-testid="primaryColumn"]');
    if (!pc) return;
    if (!baseColW) {
      const mw = parseFloat(getComputedStyle(pc).maxWidth);
      const rect = pc.getBoundingClientRect().width;
      baseColW = Number.isFinite(mw) && mw > 0 ? mw : (rect > 0 ? rect : 600);
    }
    const cap = Math.max(baseColW, window.innerWidth - 480); // 别把右栏挤没
    const target = Math.round(Math.min(baseColW * WIDEN, cap));
    document.documentElement.style.setProperty('--xtw-col-w', target + 'px');
    return target;
  }

  /* ================= 2. 多图布局：按行铺满，每张按自己的宽高比 ================= */
  const GAP_SAFE = 0.4;   // 每格额外让出的 px，防浮点误差把行挤断

  /** 一张图的宽高比：优先用图片真实尺寸；还没加载就先借用 X 给的 aspect-ratio */
  function arOf(slide) {
    const img = slide.querySelector('[data-testid="tweetPhoto"] img');
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) return img.naturalWidth / img.naturalHeight;
    const inner = slide.firstElementChild;
    if (inner) {
      const m = /^([\d.]+)\s*\/\s*([\d.]+)$/.exec(getComputedStyle(inner).aspectRatio || '');
      if (m) {
        const r = parseFloat(m[1]) / parseFloat(m[2]);
        if (r > 0.15 && r < 8) return r;
      }
    }
    return 1;
  }

  /** 把 n 张图切成若干行：每行铺满后高度尽量贴近 TARGET_H，竖图一行最多 2 张 */
  function planRows(ars, W) {
    const n = ars.length;
    const costOf = function (i, j) {
      let sum = 0;
      for (let k = i; k <= j; k++) sum += ars[k];
      const d = (W / sum - TARGET_H) / TARGET_H;   // 铺满后离理想行高多远
      return d * d;
    };
    const best = new Array(n + 1).fill(Infinity);
    const from = new Array(n + 1).fill(-1);
    best[0] = 0;
    for (let i = 0; i < n; i++) {
      if (best[i] === Infinity) continue;
      let sum = 0;
      for (let j = i; j < n && j - i < MAX_K; j++) {
        sum += ars[j];
        const k = j - i + 1;
        if (k > 2 && sum / k < 0.8) break;         // 竖图一行不超过 2 张
        const c = best[i] + costOf(i, j);
        if (c < best[j + 1]) { best[j + 1] = c; from[j + 1] = i; }
      }
      const c1 = best[i] + costOf(i, i);           // 也允许单独成行，保证一定有解
      if (c1 < best[i + 1]) { best[i + 1] = c1; from[i + 1] = i; }
    }
    const rows = [];
    let end = n;
    while (end > 0) { const s = from[end]; rows.unshift([s, end - 1]); end = s; }
    // 落单的行并回上一行：一行只要没铺满，flex 会把下一行的图拽上来，和计划错位
    for (let i = rows.length - 1; i > 0; i--) {
      if (rows[i][1] === rows[i][0]) { rows[i - 1][1] = rows[i][1]; rows.splice(i, 1); }
    }
    return rows;
  }

  /** 按当前容器宽度重排一个媒体块（尺寸没变就直接返回，不重写样式） */
  function layout(list) {
    const slides = Array.prototype.slice.call(list.children);
    if (slides.length < 2) return;
    const W = list.clientWidth;
    if (!W) return;
    const ars = slides.map(arOf);
    const sig = Math.round(W) + '|' + ars.map(function (r) { return r.toFixed(3); }).join(',');
    if (list.getAttribute('data-xtw-sig') === sig) return;
    list.setAttribute('data-xtw-sig', sig);

    planRows(ars, W).forEach(function (row) {
      const a = row[0], b = row[1], k = b - a + 1;
      let sum = 0;
      for (let i = a; i <= b; i++) sum += ars[i];
      for (let i = a; i <= b; i++) {
        const cell = slides[i];
        if (!cell) continue;
        const share = ars[i] / sum;                 // 宽度按宽高比分配 → 同一行高度相同
        const basisPct = share * 100;
        const gapPx = share * (k - 1) * GAP + GAP_SAFE;
        cell.style.setProperty('--xtw-ar', String(ars[i]));
        cell.style.setProperty('flex-basis', 'calc(' + basisPct.toFixed(3) + '% - ' + gapPx.toFixed(2) + 'px)', 'important');
      }
    });
  }

  function layoutAll() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-xtw-grid]'), layout);
  }

  function markPhotoChain(slide, photo) {
    photo.setAttribute('data-xtw-fill', '');
    let node = slide;
    let guard = 0;
    while (node && guard++ < 12) {
      const next = Array.prototype.find.call(node.children, function (c) {
        return c !== photo && c.contains(photo);
      });
      if (!next) break;
      next.setAttribute('data-xtw-fill', '');
      node = next;
    }
  }

  function enhanceList(list) {
    // 时间线顶部那条 tab 也是 data-testid="ScrollSnap-List"，但不在 article 里、没有 tweetPhoto
    if (list.closest('[role="dialog"]')) return;                  // 图片浮层里保留原生横滑
    if (!list.closest('article')) return;
    if (list.querySelectorAll('[data-testid="tweetPhoto"]').length < 2) return;
    if (list.children.length < 2) return;

    const nav = list.closest('nav');
    if (!nav) return;
    const box = nav.parentElement;                                // 带 padding-bottom:% 的媒体框
    if (!box) return;

    if (!list.hasAttribute('data-xtw-grid')) {
      list.setAttribute('data-xtw-grid', '');
      box.setAttribute('data-xtw-box', '');
      nav.setAttribute('data-xtw-nav', '');
      let up = list.parentElement;
      let guard = 0;
      while (up && up !== box && guard++ < 8) {
        up.setAttribute('data-xtw-up', '');
        up = up.parentElement;
      }
      Array.prototype.forEach.call(list.children, function (slide) {
        const p = slide.querySelector('[data-testid="tweetPhoto"]');
        if (p) markPhotoChain(slide, p);
      });
    }

    addBulkButton(box);
    layout(list);
  }

  /* ================= 3. 下载 ================= */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function origUrl(img) {
    const src = (img && (img.currentSrc || img.src)) || '';
    if (!/^https?:/.test(src)) return '';
    try {
      const u = new URL(src);
      if (!/(^|\.)twimg\.com$/.test(u.hostname)) return '';
      u.searchParams.set('name', IMG_NAME);
      return u.toString();
    } catch (e) {
      return '';
    }
  }

  function fileNameFor(photo, url) {
    const art = photo.closest('article');
    const box = photo.closest('[data-xtw-box]') || art;
    let user = '';
    let id = '';
    const own = photo.closest('a[href*="/status/"]');   // 图片自己的永久链接，最准
    if (own) {
      const m = (own.getAttribute('href') || '').match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)/);
      if (m) { user = m[1]; id = m[2]; }
    }
    if ((!user || !id) && art) {                        // 兜底：从推文里的链接猜
      const links = art.querySelectorAll('a[href^="/"]');
      for (let i = 0; i < links.length; i++) {
        const h = links[i].getAttribute('href') || '';
        if (!user && /^\/[A-Za-z0-9_]{1,20}$/.test(h)) user = h.slice(1);
        const m = h.match(/^\/[A-Za-z0-9_]+\/status\/(\d+)/);
        if (m && !id) id = m[1];
      }
    }
    let idx = 1;
    if (box) {
      const all = Array.prototype.slice.call(box.querySelectorAll('[data-testid="tweetPhoto"]'));
      idx = Math.max(all.indexOf(photo), 0) + 1;
    }
    let ext = 'jpg';
    const fm = url.match(/[?&]format=([a-z0-9]+)/i);
    if (fm) ext = fm[1];
    const mid = (url.match(/\/media\/([^?]+)/) || [])[1] || 'media';
    const base = user || id ? [user || 'x', id || 'media'].join('_') : mid;
    return base + '_' + idx + '.' + ext;
  }

  let toastEl = null;
  let toastTimer = 0;

  function toast(msg) {
    if (!toastEl || !toastEl.isConnected) {
      toastEl = document.createElement('div');
      toastEl.setAttribute('data-xtw-toast', '');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.setAttribute('data-on', '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.removeAttribute('data-on');
    }, 2400);
  }

  function saveBlob(blob, name) {
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(href); }, 30000);
  }

  async function fetchBlob(url) {
    let res = await fetch(url, { credentials: 'omit', mode: 'cors' });
    if (!res.ok && IMG_NAME === 'orig') {
      // 极少数图没有 orig 变体，退一档要最大的现成尺寸
      const alt = url.replace('name=orig', 'name=4096x4096');
      if (alt !== url) {
        const r2 = await fetch(alt, { credentials: 'omit', mode: 'cors' });
        if (r2.ok) return { res: r2, url: alt };
      }
    }
    return { res: res, url: url };
  }

  async function downloadPhoto(photo) {
    const img = photo.querySelector('img');
    const url = origUrl(img);
    if (!url) return { ok: false, reason: 'no-url' };
    const name = fileNameFor(photo, url);
    try {
      const got = await fetchBlob(url);
      if (!got.res.ok) throw new Error('HTTP ' + got.res.status);
      const blob = await got.res.blob();
      if (!blob || !blob.size) throw new Error('empty');
      const fm = got.url.match(/[?&]format=([a-z0-9]+)/i);
      saveBlob(blob, name.replace(/\.[a-z0-9]+$/i, '') + '.' + (fm ? fm[1] : 'jpg'));
      return { ok: true, name: name, bytes: blob.size, url: got.url };
    } catch (e) {
      // 兜底：直接开新标签给原图，右键另存
      window.open(url, '_blank', 'noopener');
      return { ok: false, reason: String(e), url: url, name: name };
    }
  }

  async function downloadBox(box) {
    const photos = Array.prototype.slice.call(box.querySelectorAll('[data-testid="tweetPhoto"]'));
    let done = 0;
    for (let i = 0; i < photos.length; i++) {
      toast('下载中 ' + (i + 1) + '/' + photos.length);
      const r = await downloadPhoto(photos[i]);
      if (r.ok) done++;
      await sleep(320); // 连续触发下载会被浏览器节流
    }
    toast(done === photos.length ? '已保存 ' + done + ' 张原图' : '已保存 ' + done + '/' + photos.length + ' 张');
    return done;
  }

  function makeButton(text, title, attr, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = title;
    b.setAttribute(attr, '');
    const stop = function (e) { e.preventDefault(); e.stopPropagation(); };
    b.addEventListener('pointerdown', stop, true);
    b.addEventListener('mousedown', stop, true);
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      onClick(b);
    }, true);
    return b;
  }

  function addSaveButton(photo) {
    if (photo.querySelector('[data-xtw-save]')) return;
    const img = photo.querySelector('img');
    if (!origUrl(img)) return;
    const isVideo = !!photo.querySelector('video');   // 视频推文的 tweetPhoto 里装的是 <video>，这里只能存封面
    const b = makeButton('⬇', isVideo ? '下载视频封面' : '下载这张原图', 'data-xtw-save', async function (btn) {
      btn.setAttribute('data-busy', '');
      toast('下载中…');
      const r = await downloadPhoto(photo);
      btn.removeAttribute('data-busy');
      toast(r.ok ? '已保存 ' + r.name : '下载失败，已在新标签打开原图');
    });
    photo.appendChild(b);
  }

  function addBulkButton(box) {
    if (box.querySelector(':scope > [data-xtw-bulk]')) return;
    const n = box.querySelectorAll('[data-testid="tweetPhoto"]').length;
    if (n < 2) return;
    const b = makeButton('⬇ 全部 ' + n, '下载这条推文的 ' + n + ' 张原图', 'data-xtw-bulk', async function (btn) {
      btn.setAttribute('data-busy', '');
      await downloadBox(box);
      btn.removeAttribute('data-busy');
    });
    box.appendChild(b);
  }

  /* ================= 4. 调度 ================= */
  function scan() {
    const lists = document.querySelectorAll('div[data-testid="ScrollSnap-List"]');
    for (let i = 0; i < lists.length; i++) {
      try { enhanceList(lists[i]); } catch (e) { /* 单条失败不影响其他 */ }
    }
    const photos = document.querySelectorAll('[data-testid="tweetPhoto"]');
    for (let i = 0; i < photos.length; i++) {
      try { addSaveButton(photos[i]); } catch (e) { /* ignore */ }
    }
    // 图片加载完才知道真实宽高比 → 触发一次重排
    const imgs = document.querySelectorAll('[data-xtw-grid] img');
    for (let i = 0; i < imgs.length; i++) {
      const im = imgs[i];
      if (im.hasAttribute('data-xtw-l')) continue;
      im.setAttribute('data-xtw-l', '');
      if (!im.complete) im.addEventListener('load', schedule, { once: true });
    }
  }

  let timer = 0;
  function schedule() {
    if (timer) return;              // 已排队就不再推后
    timer = setTimeout(function () {
      timer = 0;
      scan();
    }, 120);
  }

  function boot() {
    if (!applyWidth()) return false;    // 先读原生宽度，再注入样式
    injectStyle();
    scan();
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', function () {
      applyWidth();
      layoutAll();                      // 列宽变了，每格的基准宽要重算
    }, { passive: true });
    return true;
  }

  if (!boot()) {
    // 主列还没渲染出来，等 DOM 就绪再试
    const wait = setInterval(function () {
      if (boot()) clearInterval(wait);
    }, 300);
    setTimeout(function () { clearInterval(wait); }, 20000);
  }

  window.__xtw = {
    scan: scan,
    layoutAll: layoutAll,
    state: function () {
      return { baseColW: baseColW, grids: document.querySelectorAll('[data-xtw-grid]').length };
    },
    downloadPhoto: downloadPhoto,
    origUrl: origUrl,
  };
})();
