// 封面只使用本地图片和标题字形。缺图时保留标题和入口，字体缺失时使用系统字。
(() => {
  'use strict';
  const images = {
    coverGojo: 'assets/coverGojo.webp',
    coverSukuna: 'assets/coverSukuna.webp',
    coverCity: 'assets/coverCity.webp'
  };
  const line = document.getElementById('loadLine');
  // 公网偶尔会在一张图快下完时断开。只补取这一张，不重启队列或丢失首次点按。
  function loadImage(source, img = new Image()) {
    let retry = /^https?:$/.test(location.protocol) && !source.startsWith('data:');
    return new Promise((resolve, reject) => {
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (!retry) return reject(new Error(source.startsWith('data:') ? '内嵌图片加载失败' : '图片加载失败 ' + source));
        retry = false;
        setTimeout(() => { img.src = source; }, 300);
      };
      img.src = source;
    }).finally(() => { img.onload = img.onerror = null; });
  }

  const loading = Object.entries(images).map(async ([id, source]) => {
    const img = document.getElementById(id);
    img.fetchPriority = 'high';
    try {
      await loadImage(source, img);
      await img.decode();
    } catch { img.hidden = true; }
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
  window.DuelCover = { ready, loadImage, batch, start };
})();
