/* 按原片时间寻址的入场图。由 tools/prepare-entrance.py 更新下方清单。 */
(function (root) {
  'use strict';
  // 入场清单开始
  const sources = {
    "JD01": {"source":"de73e61e38bc40ab401edd3ede69252a09b243fb1479b0ffb5463b50553ce447","cell":[448,254],"columns":3,"rate":30,"frames":[0,2,4,6,9,10,12,15,17,20,22,25,27,30,32,35,37,40],"width":1356,"height":1548,"webp":"989396d405f8a6b35fd70535db6d6f3ca124e0b7aa898c6264c7b937f4f743f0"},
    "JD02": {"source":"a5f7b6ebaa31c34ade7f7d87dd08bc0d7adf5911c6eef864e3435a38e9dd213d","cell":[424,240],"columns":4,"rate":30,"frames":[0,4,8,12,15,19,23,27,31,35,39,41,44,46,48,50,53,55,58,60,63,65,68,71,74,76,79,81],"width":1712,"height":1708,"webp":"6dde3bc98dffb9a4a7c89b8236d329ce663b5ee881b3378737cd7a753d209cb3"},
    "JD07": {"source":"3cd229765fe321f049a5fc4d1541abae0d66ce198041a2e418c6b859daf396fc","cell":[384,218],"columns":2,"rate":30,"frames":[260,263,264,267,269,272,275,277,279,282],"width":776,"height":1110,"webp":"c501d8aa189a7fb64e70b89db97e837f9a7628bec899c4e049caec6621c1f13e"},
    "JD08": {"source":"d2b15aa3eede9f72944efd16a1d66069b00d1392cc20ac10769eac3d6468bcf7","cell":[376,212],"columns":4,"rate":20,"frames":[20,21,23,24,25,27,29,30,32,34,36,38,40,41,43,45,47,49,51,52,53,54,55,57,59,136,138,140,142,144,146,148,150,152,154,155],"width":1520,"height":1944,"webp":"3be2040987803d87057807b79e2ef73019b6c840c129a6ff23a129efde7662ad"},
    "JM03": {"source":"e11b74b11bc1cb9047f2a52cdbb517acf4b8fe1e0a09158d927ed37f36cfdc27","width":1056,"height":1250,"webp":"4252be91a3f8ea8ee059a773f0bffb93bb6a9c7a12b932e282cd453e3c896c34"},
    "JM04": {"source":"b6e3f86909dfed68ab8538dd12689e84151ed27215026a06792687f5db6ff6ed","width":1260,"height":1176,"webp":"1f2cab355f1d1ff792bd0e261fe44590f36cef4abe0f93e7b47dfcbf988dec03"},
    "JL01": {"source":"84f3336fb9fb74d5c512c0f5ed13413c88100d857873347585806bb763ed3dc1","width":1284,"height":856,"webp":"fcb964db6faa5dd2fb55bfc47cee2fabf59cbb00614ab6622d161b635d44b3a5"},
    "JL02": {"source":"626de9baf1e7c382dbe96fd345c0ebf1e9dbadd809801d634d6abcd3ebc3de24","width":1240,"height":930,"webp":"f4deeffaa09325566973160cd2dd9afee17c36f516481fa23a5afa7c774a09b6"},
    "JL03": {"source":"b35c36dc026c606d6c41f9c41b0241cd923836a60c419fe5d58d7162b5e4bb9f","width":1104,"height":828,"webp":"0a2f131630edacc87a7748a820636fc4181a3a636291eb398a3bda14232e8c28"},
    "JB01": {"source":"1183e666cb9fc7014370ae386a2d162c044f6b457826bdfaa2ca3418795868f9","width":1600,"height":900,"webp":"33ae1e2902e1ed2e504954093d89adc7945aa0cd7264db3a353f00fa90b5b4db"}
  };
  const files = {
    JD01: 'assets/intro/JD01.webp',
    JD02: 'assets/intro/JD02.webp',
    JD07: 'assets/intro/JD07.webp',
    JD08: 'assets/intro/JD08.webp',
    JM03: 'assets/intro/JM03.webp',
    JM04: 'assets/intro/JM04.webp',
    JL01: 'assets/intro/JL01.webp',
    JL02: 'assets/intro/JL02.webp',
    JL03: 'assets/intro/JL03.webp',
    JB01: 'assets/intro/JB01.webp'
  };
  // 入场清单结束

  const images = new Map(), failed = [];
  const ready = root.DuelCover.batch(Object.keys(files), async id => {
    try {
      const image = new Image();
      image.decoding = 'async';
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = files[id];
      });
      if (image.decode) await image.decode();
      const { width, height } = sources[id];
      if (image.naturalWidth !== width || image.naturalHeight !== height) return id;
      images.set(id, image);
      return null;
    } catch {
      return id;
    }
  }).then(result => {
    failed.push(...result.filter(Boolean));
    return failed;
  });

  function get(id) {
    return images.get(id) || null;
  }

  // 用源帧号找该时刻最近已出现的一帧。各段不拼接时间轴，反向、跳播与停帧结果一致。
  function frame(id, seconds) {
    const img = get(id), meta = sources[id];
    if (!img || !meta.frames || !Number.isFinite(seconds)) return null;
    const { frames, columns, rate, cell } = meta;
    const target = Math.floor(seconds * rate + 1e-7);
    let lo = 0, hi = frames.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (frames[mid] <= target) lo = mid;
      else hi = mid;
    }
    // 每格四周各留 2px 复制边缘，放大缩小时不混入旁边格子的内容。
    const [w, h] = cell;
    return [img, lo % columns * (w + 4) + 2, Math.floor(lo / columns) * (h + 4) + 2, w, h];
  }

  root.EntryArt = { get, frame, ready, failed };
})(globalThis);
