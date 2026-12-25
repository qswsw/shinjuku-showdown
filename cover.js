// 封面只使用本地图片和标题字形。缺图时保留标题和入口，字体缺失时使用系统字。
(() => {
  'use strict';
  const images = {
    coverGojo: 'assets/coverGojo.webp',
    coverSukuna: 'assets/coverSukuna.webp',
    coverCity: 'assets/coverCity.webp'
  };
  const line = document.getElementById('loadLine');
  const loading = Object.entries(images).map(async ([id, source]) => {
    const img = document.getElementById(id);
    img.fetchPriority = 'high';
    img.src = source;
    try { await img.decode(); }
    catch { img.hidden = true; }
  });
  loading.push(document.fonts?.load('100px CoverInk', '新宿决战'));
  line.max = loading.length;
  const ready = Promise.allSettled(loading.map(p => Promise.resolve(p).finally(() => line.value++)));

  // 先画封面、启动音乐，再分批加载对战与入场。两个清单共用队列，
  // 避免首屏同时争用几十个下载；缺图的处理仍由各自的清单负责。
  const jobs = [];
  function batch(items, load) {
    return Promise.all(items.map(item => new Promise((resolve, reject) => {
      jobs.push(async () => {
        try { resolve(await load(item)); }
        catch (error) { reject(error); }
      });
    })));
  }
  function start(onProgress) {
    const total = jobs.length;
    let done = 0;
    async function worker() {
      while (jobs.length) {
        await jobs.shift()();
        onProgress(++done / total);
      }
    }
    return Promise.all(Array.from({length: Math.min(6, total)}, worker));
  }
  window.DuelCover = { ready, batch, start };
})();
