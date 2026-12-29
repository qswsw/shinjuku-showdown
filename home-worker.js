// 只由 tools/build-web.cjs 在网站包中填入当前版本的静态标记和完整首页 SHA-256。
'use strict';
const home = {"markup":["<!doctype html>\n<html lang=zh-CN style=\"background:#080a10\">\n<meta charset=utf-8>\n<meta name=viewport content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=theme-color content=\"#0b101b\">\n<title>新宿决战 · 五条悟 VS 两面宿傩</title>\n<link rel=icon href=\"data:,\">\n<style data-home>","</style>\n<body>\n  <div id=startupHint role=status style=\"color:white;text-align:center;margin-top:40vh;animation:wait 1.5s\">\n    <a id=startupRetry href=\"\" style=\"color:white;display:inline-block;padding:14px;animation:wait 15s\">重试</a>\n    <div>加载中<svg width=54 height=24 aria-hidden=true><path fill=\"#fc8\" d=\"M6 17l4-4 4 4-4 4zM22 17l4-4 4 4-4 4zM38 17l4-4 4 4-4 4z\"/></svg></div>\n  </div>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <style data-home>","</style>\n  <style data-home>","</style>\n  <section id=\"cover\" aria-labelledby=\"coverTitle\" aria-busy=\"true\">\n    <div class=\"coverArt\" aria-hidden=\"true\">\n      <img id=\"coverCity\" alt=\"\" draggable=\"false\">\n      <img id=\"coverGojo\" alt=\"\" draggable=\"false\">\n      <img id=\"coverSukuna\" alt=\"\" draggable=\"false\">\n      <div class=\"cinders\"></div>\n    </div>\n    <div class=\"coverMark\">\n      <img class=\"ink\" alt=\"\" draggable=\"false\" src=\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201000%20250%22%20preserveAspectRatio%3D%22none%22%20aria-hidden%3D%22true%22%3E%3Cpath%20fill%3D%22%2308040a%22%20d%3D%22M6%2095%20285%2035l-114%209%20297-29-76%2013L952%206l-107%2018%20138-6-115%2028%2084-6-18%2026%2066-3-94%2030%2035%206-37%2030%2021-4-60%2044%20103-1-177%2025%2062%205-490%2020%20120-15-453%2042%20225-45-215%2022%2076-39-111%2012%2068-25-51%206%2072-36-30-13%20190-34-211%2025%2064-28Z%22%2F%3E%3Cpath%20fill%3D%22%23b31017%22%20d%3D%22M0%20127%20311%2063%2079%20119l86-10-123%2030%2034-13Zm68%20112%20217-41-84%2022%20410-42-362%2046%2051-10Zm528-27%20114-27%20232-33-91%2021%20149-18-351%2054%2064-15Z%22%2F%3E%3Cpath%20fill%3D%22%23ff3c25%22%20d%3D%22m113%20240%20455-62-252%2039-67%203Zm562-39%20249-39-114%2023ZM760%2037%20976%207%20829%2034Z%22%2F%3E%3C%2Fsvg%3E\">\n      <h1 id=\"coverTitle\"><span>新</span><span>宿</span><span>决</span><span>战</span></h1>\n      <div class=\"roman\" aria-hidden=\"true\">SHINJUKU SHOWDOWN</div>\n    </div>\n    <button id=\"enterGame\" hidden><span id=\"enterText\">进入游戏</span><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m5 5 7 7-7 7m8-14 7 7-7 7\"/></svg></button>\n    <button id=\"retryCover\" hidden title=\"放弃当前进度，重新下载首页\">重新下载</button>\n    <button id=\"coverMusic\" hidden aria-pressed=\"false\" aria-label=\"播放封面音乐\" title=\"播放封面音乐 · V\">\n      <small aria-hidden=\"true\">点按播放音乐</small>\n      <span aria-hidden=\"true\"><i></i><i></i><i></i><i></i><i></i></span>\n    </button>\n  </section>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <main id=\"screen\" hidden inert data-phase=\"cover\" aria-label=\"新宿决战 · 五条悟对战两面宿傩\">\n    <script data-home>","</script><script data-home>","</script>\n\n    <canvas id=\"arena\" width=\"1600\" height=\"900\" aria-label=\"对战画面\"></canvas>\n    <div id=\"introBar\" hidden>\n      <button id=\"retryIntro\" hidden title=\"放弃当前进度，重新下载首页\">重新下载</button>\n      <button id=\"pauseIntro\" title=\"暂停入场 · Esc\" aria-label=\"暂停入场\" data-icon=\"pause\"></button>\n      <button id=\"skipIntro\" title=\"跳过入场 · 空格 / Enter\"><span id=\"skipText\">跳过</span><span data-icon=\"chevrons\"></span></button>\n    </div>\n    <div id=\"tools\">\n      <button id=\"backCover\" title=\"返回封面\" aria-label=\"返回封面\" data-icon=\"back\"></button>\n      <button id=\"materials\" title=\"载入素材\" aria-label=\"载入素材\" data-icon=\"image\"></button>\n      <button id=\"music\" title=\"配乐、语音与音效 · V 切换配乐\" aria-label=\"配乐、语音与音效\" data-icon=\"note\"></button>\n      <button id=\"sound\" title=\"关闭音效 · M\" aria-label=\"关闭音效\" data-icon=\"sound\"></button>\n      <button id=\"full\" title=\"全屏 · F\" aria-label=\"全屏\" data-icon=\"expand\"></button>\n      <button id=\"pause\" title=\"暂停 · Esc\" aria-label=\"暂停\" data-icon=\"pause\" hidden></button>\n    </div>\n    <div id=\"pad\">\n      <div id=\"stick\" aria-label=\"拖动摇杆走位\">\n        <div class=\"track\">\n          <span class=\"dir up\">W</span><span class=\"dir left\">A</span>\n          <span class=\"dir down\">S</span><span class=\"dir right\">D</span>\n          <div id=\"thumb\"></div>\n        </div>\n      </div>\n      <div id=\"skills\" aria-label=\"玩家一招式按键\"></div>\n    </div>\n    <div id=\"lobby\">\n      <div id=\"versusLabel\"></div>\n      <button id=\"go\" class=\"gold\">\n        <span id=\"goText\">开始对战</span><span data-icon=\"chevrons\"></span>\n      </button>\n      <div id=\"lobbyTools\">\n        <button id=\"setup\"><span data-icon=\"settings\"></span>对战设置</button>\n        <button id=\"manual\"><span data-icon=\"book\"></span>招式表</button>\n      </div>\n    </div>\n    <div id=\"callout\" hidden></div>\n    <div id=\"chain\" hidden></div>\n    <div id=\"dialogue\" role=\"status\" hidden></div>\n    <div id=\"notice\" role=\"status\" hidden></div>\n    <div id=\"practice\" hidden>\n      <button id=\"resetPractice\" title=\"重置位置 · R\" data-icon=\"reset\">重置</button>\n      <button id=\"guardPractice\" title=\"格挡对练 · G\">格挡对练</button>\n      <button id=\"clashPractice\" title=\"领域对练 · T\">领域对练</button>\n      <button id=\"showGuide\" data-icon=\"book\">招式</button>\n    </div>\n  </main>\n  <dialog id=\"panel\" aria-labelledby=\"panelTitle\">\n    <header><h1 id=\"panelTitle\"></h1><button id=\"close\" data-icon=\"close\" aria-label=\"关闭\"></button></header>\n    <section id=\"panelBody\"></section>\n  </dialog>\n  <noscript>请启用浏览器的 JavaScript 即可开始。</noscript>\n  <script data-home>","</script>\n  <script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n  <style data-home>","</style>\n  <!-- web:cover-ready -->\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <script data-home>","</script>\n  <!-- web:intro-ready -->\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<!-- web:battle-ready -->\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<script data-home>","</script>\n<style data-home>","</style>\n<script data-home>","</script>\n</body>\n</html>\n"],"size":1201318,"hash":"787b494fd12e08736c5f8df98dc58aef6292571b998315bebff12763bd23aeaa"};
const scope = self.registration.scope;
const cacheName = 'shinjuku-home:' + scope;
const freshFor = 24 * 60 * 60 * 1000;
const isHome = url => url.startsWith(scope) &&
  ['', '?lite=1', 'index.html', 'index.html?lite=1'].includes(url.slice(scope.length));

async function matches(bytes) {
  if (bytes.byteLength !== home.size) return false;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === home.hash;
}

function page(bytes, stamp) {
  return new Response(bytes, {headers:{
    'Content-Type':'text/html; charset=utf-8', 'X-Home-Saved':String(stamp),
    'X-Home-Version':home.hash, 'Server-Timing':'duel-home'
  }});
}

// Windows WebKit 的持久配置里，Cache.put 可成功返回但读不到刚写入的正文。
// 每个站点目录只保留一份首页，按版本取用。换版时在同一事务内替换，旧脚本只可清理自己的版本。
function record(mode, use) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(cacheName, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('home');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('home', mode);
        const request = use(tx.objectStore('home'));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}

// 慢传可能跨越 worker 的整个生命周期。只保留最近一次导航的回存资格，
// 同一事务内核对资格再改正文，避免旧标签或更早的后台响应把已失效的版本写回。
const owner = 'navigation';
function update(change) {
  return record('readwrite', store => {
    const state = store.get(owner);
    state.onsuccess = () => change(store, state.result);
    return state;
  });
}

function begin(id) {
  const upgrade = id === null && !!self.registration.active;
  return update((store, last) => {
    if (last?.hash !== home.hash) {
      if (last && id !== null) return; // 新脚本已接管，旧脚本不能重新占用它的存储。
      store.clear();
    }
    // 换脚本不等同首次安装。仅交接已获准回填的同一导航，拒存、故障和副本都不授予新资格。
    if (upgrade) {
      if (last?.hash === home.hash) return;
      const allowed = last?.fromPage && typeof last.id === 'string';
      store.put(allowed ? {...last, hash:home.hash} : {hash:home.hash}, owner);
      return;
    }
    store.put({hash:home.hash, id, fromPage:id === null}, owner);
  });
}

const owns = (last, id) => last?.hash === home.hash && last.id === id;
function save(bytes, id, fromPage) {
  return update((store, last) => {
    if (!owns(last, id) || last.fromPage !== fromPage) return;
    store.put({bytes, stamp:Date.now()}, home.hash);
    store.put({hash:home.hash}, owner);
  });
}

function invalidate(id, canFill) {
  return update((store, last) => {
    if (!owns(last, id)) return;
    store.delete(home.hash);
    store.put(canFill ? {...last, fromPage:true} : {hash:home.hash}, owner);
  });
}

async function readHome() {
  const hit = await record('readonly', store => store.get(home.hash));
  if (!hit || !(hit.bytes instanceof ArrayBuffer)) return;
  const {bytes, stamp} = hit;
  const age = Date.now() - stamp;
  if (!(age >= 0 && age < freshFor)) return;
  if (await matches(bytes)) return page(bytes, stamp);
}

// 仅在网络响应头刚交付、写入资格的事务尚未完成时，消息才需要等待。
const writing = new Map();
let installing;
self.addEventListener('install', event => {
  installing = begin(null).catch(() => {});
  event.waitUntil(Promise.all([self.skipWaiting(), installing]));
});
// Chromium 重启后直接 fetch 的导航可能随副本交付而取消。WebKit 恰好会取消预加载，保留原路径。
const preload = navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium') &&
  self.registration.navigationPreload;
self.addEventListener('activate', event => {
  if (preload) event.waitUntil(preload.enable().catch(() => {}));
});
self.addEventListener('message', event => {
  if (!isHome(event.source?.url || '')) return;
  const id = event.source.id;
  if (event.data === 'save-home?') {
    event.waitUntil(Promise.resolve(writing.get(id))
      .then(() => record('readonly', store => store.get(owner)))
      .then(last => owns(last, id) && last.fromPage && 'page')
      .catch(() => false)
      .then(ok => event.ports[0]?.postMessage(ok)));
    return;
  }
  const blocks = event.data?.blocks;
  if (!Array.isArray(blocks) || !blocks.every(t => typeof t === 'string')) return;
  event.waitUntil(Promise.resolve(installing).then(async () => {
    if (blocks.length + 1 === home.markup.length) {
      const text = home.markup.map((before, i) => before + (blocks[i] || '')).join('');
      const bytes = new TextEncoder().encode(text).buffer;
      if (await matches(bytes)) return save(bytes, event.data.controlled ? id : null, true);
    }
    // 受控导航交回的页面已经换版，尽快让新脚本接手。旧标签页不能触发更新。
    if (event.data.controlled && owns(await record('readonly', store => store.get(owner)), id))
      await self.registration.update();
  }).catch(() => {}));
});

const canSave = response => response.status === 200 && !response.redirected &&
  !response.headers.has('Content-Disposition') &&
  /^text\/html\b/i.test(response.headers.get('Content-Type')) &&
  !/no-store|private/i.test(response.headers.get('Cache-Control'));

async function refresh(id, response, cached, body) {
  if (response.status >= 500) return;
  const html = canSave(response);
  if (html && (cached || body)) {
    // 已经开始读的正文只取一次。若已换版则丢弃旧副本。
    const bytes = await (body || response.arrayBuffer());
    if (await matches(bytes)) return save(bytes, id, false);
  }
  // 直接交付的网络页面可自行回填，换版时由新脚本按新摘要校验。显示副本不能续期。
  await invalidate(id, html && !cached);
  if (cached || body) await self.registration.update();
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const eligible = request.destination === 'document' && isHome(request.url) && !request.headers.has('Range');
  if (!eligible && !preload) return;
  const network = preload ? event.preloadResponse.then(response => response || fetch(request)) : fetch(request);
  // 预加载会覆盖同一作用域的其他导航。原样交付，避免浏览器再发一次同样的请求。
  if (!eligible) return event.respondWith(network);

  // 显式重新下载不走副本。WebKit 的 location.reload() 有同址来源，但未必带有 isReload。
  const reload = request.cache !== 'default' || event.isReload || request.referrer === request.url ||
    request.headers.has('Cache-Control');
  let timer, reading, copy, body;
  const fallback = () => reading ??= readHome().then(hit => copy = hit).catch(() => null);
  // 响应头与正文共用 600 毫秒。一旦交付原流，即使后续变慢也不替换。
  const deadline = reload ? null : new Promise(resolve => { timer = setTimeout(resolve, 600); });
  async function received(response) {
    if (!response.redirected && [500, 502, 503, 504].includes(response.status)) return fallback();
    if (!canSave(response)) return response;
    // 很短的首包就会交付响应头，探读或克隆后又可能滞留 WebKit 的片头和首战图。
    // 无有效副本时不碰原流。有副本才允许等完整正文，超时交付副本，同一请求继续校验。
    if (!await Promise.race([deadline, fallback()])) return response;
    body = response.arrayBuffer();
    const bytes = await Promise.race([deadline, body]).catch(() => null);
    if (!bytes) return fallback();
    // arrayBuffer 已解压。保留原站的其余响应头，包括缓存策略。
    const headers = new Headers(response.headers);
    headers.delete('Content-Encoding');
    headers.set('Content-Length', String(bytes.byteLength));
    return new Response(bytes, {headers});
  }
  const choice = reload ? network : Promise.race([network.then(received, fallback), deadline.then(fallback)])
    .finally(() => clearTimeout(timer));
  event.respondWith(choice.then(response => response || network));
  // 请求发起时登记先后顺序。存储和正文传输互不等待，只有回填需要核对导航。
  const id = event.resultingClientId || 'unknown:' + performance.now() + ':' + Math.random();
  const issued = begin(id).catch(() => {});
  event.waitUntil(Promise.all([network, choice]).then(([response, used]) => {
    const cached = !!used && used === copy;
    const done = issued.then(() => refresh(id, response, cached, body));
    if (cached) return done;
    writing.set(id, done);
    return done.finally(() => writing.delete(id));
  }).catch(() => {}));
});
