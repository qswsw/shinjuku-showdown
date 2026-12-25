// Local edits of the eight tracks supplied with the game. No network requests.
(() => {
  'use strict';
  const tracks = [
    ['T01', 'Fuhuiyolo', 'James Gargette（cinameng）', '五条悟 · 准备'],
    ['T02', 'Cinematic Percussion Loop', 'Marwan Antonios', '战前鼓点'],
    ['T03', 'Determined Pursuit', 'Emma_MA', '追击'],
    ['T04', 'Heavy Boss Battle 2', 'MintoDog', '重压'],
    ['T05', 'Heavy Boss Battle 1', 'MintoDog', '决战封面'],
    ['T06', 'QaziJamJam', 'Emma_MA', '决战入场'],
    ['T07', 'The Fire Dragon v2', 'Umplix', '宿傩 · 准备'],
    ['T08', 'The Promise', 'Indieteur', '收束']
  ].map(([id, title, author, scene]) => ({ id, title, author, scene }));
  const files = {
    T01: 'assets/audio/T01.mp3',
    T02: 'assets/audio/T02.mp3',
    T03: 'assets/audio/T03.mp3',
    T04: 'assets/audio/T04.mp3',
    T05: 'assets/audio/T05.mp3',
    T06: 'assets/audio/T06.mp3',
    T07: 'assets/audio/T07.mp3',
    T08: 'assets/audio/T08.mp3'
  };

  const bundled = files.T01.startsWith('data:');
  const Context = window.AudioContext || window.webkitAudioContext;
  const nativeOnly = new Set();
  let context, current, previous, upcoming, selected, failedId, decoding = false;
  let singlePlayer = false, fixedVolume = false;
  let unlocked = false, enabled = true, paused = false, pageHidden = false;
  let level = .45, fadeStart = 0, duckEnd = 0, frame = 0;
  const clamp = n => Math.max(0, Math.min(1, n));
  const wantsPlayback = () => enabled && level > 0;
  const audible = () => unlocked && selected && wantsPlayback() && !paused &&
    !pageHidden && !document.hidden;

  // 浏览器可能拒绝自动播放，切曲时旧曲也可能仍在淡出。只报告所选曲的实际状态。
  function isPlaying() {
    if (!audible() || current?.id !== selected) return false;
    if (current.source) {
      return context.state === 'running' && context.currentTime > current.start && current.gain.gain.value > 0;
    }
    const a = current.audio;
    return !!a && !current.waiting && !current.buffering && !a.paused && !a.ended && !a.muted && !a.error &&
      a.readyState >= 2 && a.currentTime > 0 && a.volume > 0;
  }

  function status() {
    if (!audible()) return 'off';
    if (isPlaying()) return 'playing';
    if (failedId === selected) return 'failed';
    if (current?.id === selected && current.audio) {
      if (!current.pending && current.audio.paused) return 'blocked';
    } else if (!nativeOnly.has(selected) && context?.state === 'suspended') return 'blocked';
    return 'pending';
  }

  function wake() {
    if (!bundled || !Context) return;
    try {
      if (!context || context.state === 'closed') {
        context = new Context();
        // Prime Web Audio on the gesture itself, before asynchronous MP3 decoding.
        const primer = context.createBufferSource();
        primer.buffer = context.createBuffer(1, 1, context.sampleRate);
        primer.connect(context.destination);
        primer.start();
      }
      if (context.state !== 'running') context.resume()?.catch(() => {});
    } catch (_) { /* Native audio remains available without Web Audio. */ }
  }

  function silence(deck, release) {
    if (!deck) return;
    if (deck.source) {
      const now = context.currentTime;
      deck.offset = Math.max(0, now - deck.start) % deck.buffer.duration;
      deck.gain.gain.setTargetAtTime(0, now, .003);
      deck.source.stop(context.state === 'running' ? now + .016 : now);
      deck.source = deck.gain = null;
    }
    if (deck.audio) {
      deck.pending = null;
      deck.audio.pause();
      if (release) {
        deck.audio.onplaying = deck.audio.onwaiting = deck.audio.onerror = null;
        deck.audio.removeAttribute('src');
        deck.audio.load();
      }
    }
    if (release) deck.buffer = null;
  }

  function failed(deck, error) {
    // 切歌失败不能让上一首无限循环。丢弃损坏的媒体，下次交互时重试。
    // 旧曲迟到的错误与主动暂停引发的 AbortError 不影响新曲。
    if (deck !== current || error?.name === 'AbortError') return;
    if (error?.name === 'NotAllowedError' && previous?.audio && !previous.audio.paused) {
      // 有些浏览器按元素授权。已在播放的列表改用同一播放器换源，仍由 play() 决定能否继续。
      singlePlayer = true;
      silence(deck, true);
      current = previous;
      previous = null;
      switchTo(deck.id);
      return;
    }
    silence(previous, true);
    previous = null;
    if (error?.name === 'NotAllowedError') return;
    failedId = deck.id;
    current = null;
    silence(deck, true);
  }

  function start(deck) {
    if (deck.buffer) {
      if (deck.source) return;
      const node = context.createBufferSource(), gain = context.createGain();
      node.buffer = deck.buffer;
      node.loop = true;
      gain.gain.value = 0;
      node.connect(gain);
      gain.connect(context.destination);
      node.onended = () => { node.disconnect(); gain.disconnect(); };
      deck.start = context.currentTime - deck.offset;
      node.start(context.currentTime, deck.offset);
      deck.source = node;
      deck.gain = gain;
    } else {
      // A native media element can play a sibling file under file://. Routing it
      // through MediaElementSource would instead trigger cross-origin silence.
      const a = deck.audio;
      if (!a.paused || deck.pending) return;
      // 暂停、换源或首次手势重试后，前一个 play() 的迟到结果应作废。
      const attempt = deck.pending = {};
      const done = error => {
        if (deck.pending !== attempt) return;
        deck.pending = null;
        if (error) failed(deck, error);
      };
      try { Promise.resolve(a.play()).then(() => done(), done); }
      catch (error) { done(error); }
    }
  }

  function nativeVolume(a, value) {
    if (fixedVolume) return;
    try {
      a.volume = value;
      fixedVolume = Math.abs(a.volume - value) > .001;
    } catch (_) { fixedVolume = true; }
  }

  // 仅网络目录版预取一首。设置 src 即可开始准备，切曲时不重复 load()。
  function preload(id = null) {
    if (bundled || !/^https?:$/.test(location.protocol) || singlePlayer || fixedVolume ||
        !wantsPlayback() || id === selected || !Object.prototype.hasOwnProperty.call(files, id)) id = null;
    if (upcoming?.id === id) return;
    silence(upcoming, true);
    upcoming = null;
    if (!id) return;
    const audio = new Audio();
    upcoming = { id, audio };
    audio.preload = 'auto';
    audio.onerror = () => { if (upcoming?.audio === audio) preload(); };
    audio.src = files[id];
  }

  function mix(deck, weight, volume) {
    if (!deck) return;
    deck.weight = weight;
    const target = clamp(weight * volume);
    if (deck.gain) deck.gain.gain.setTargetAtTime(target, context.currentTime, .012);
    else if (deck.audio) nativeVolume(deck.audio, target);
  }

  function update() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!current || !audible()) return;
    const now = performance.now();
    const transition = !previous ? 1 : current.waiting ? 0 : clamp((now - fadeStart) / 380);
    const recovery = duckEnd ? clamp((now - duckEnd) / 330) : 1;
    const gain = level * (.24 + .76 * recovery);
    mix(current, Math.sin(transition * Math.PI / 2), gain);
    if (previous) {
      mix(previous, previous.initial * Math.cos(transition * Math.PI / 2), gain);
      if (transition === 1) { silence(previous, true); previous = null; }
    }
    if ((!current.waiting && transition < 1) || recovery < 1) frame = requestAnimationFrame(update);
  }

  function switchTo(id, buffer = null) {
    failedId = null;
    // During rapid changes retain only the louder outgoing piece.
    if (previous && previous.weight > current.weight) silence(current, true);
    else {
      silence(previous, true);
      previous = current;
    }
    const next = { id, buffer, offset: 0, weight: 0 };
    if (!buffer) {
      // 首次手势就进场时，封面还没响，沿用这次手势启动的播放器。
      // 系统接管媒体音量的设备无法做双轨淡化，也只保留一个播放器。
      if (previous?.audio && (singlePlayer || fixedVolume || (previous.waiting && !previous.audio.paused))) {
        next.audio = previous.audio;
        silence(previous, false);
        previous = null;
      } else if (upcoming?.id === id && !upcoming.audio.error) {
        next.audio = upcoming.audio;
        upcoming = null;
      } else next.audio = new Audio();
      if (upcoming) preload();
      const a = next.audio;
      a.loop = true;
      a.preload = 'auto';
      a.setAttribute('playsinline', '');
      nativeVolume(a, level);
      // Keep the old track audible until the native decoder actually starts.
      next.waiting = true;
      a.onwaiting = () => { next.buffering = true; };
      a.onplaying = () => {
        next.buffering = false;
        if (next !== current || !next.waiting || !audible()) return;
        next.waiting = false;
        fadeStart = performance.now();
        update();
      };
      a.onerror = () => { if (a.error) failed(next, a.error); };
      if (a.getAttribute('src') !== files[id]) a.src = files[id];
    }
    if (previous) previous.initial = previous.weight;
    current = next;
    start(next);
    fadeStart = performance.now();
    update();
  }

  function decode(uri) {
    const data = uri.slice(uri.indexOf(',') + 1);
    let bytes;
    if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(data);
    else {
      const binary = atob(data);
      bytes = new Uint8Array(binary.length);
      for (let n = 0; n < binary.length; n++) bytes[n] = binary.charCodeAt(n);
    }
    return new Promise((resolve, reject) => {
      context.decodeAudioData(bytes.buffer, resolve, reject)?.catch(reject);
    });
  }

  // Serialize decoding. A late result cannot replace a newer selection or
  // restart the music after pause. Only active/fading decks retain PCM.
  async function prepare(id) {
    decoding = true;
    try {
      const buffer = await decode(files[id]);
      if (id === selected && audible()) switchTo(id, buffer);
    } catch (_) {
      nativeOnly.add(id);
    } finally {
      decoding = false;
      if (audible() && current?.id !== selected) sync();
    }
  }

  function sync() {
    if (!audible()) {
      if (upcoming && !wantsPlayback()) preload();
      if (frame) cancelAnimationFrame(frame);
      frame = duckEnd = 0;
      silence(previous, true);
      previous = null;
      silence(current, current?.id !== selected);
      if (current?.id !== selected) current = null;
      return;
    }
    wake();
    if (current?.id === selected) {
      start(current);
      update();
    } else if (!context || nativeOnly.has(selected)) {
      switchTo(selected);
    } else if (!decoding) prepare(selected);
  }

  function unlock() {
    unlocked = true;
    if (enabled && !selected) wake();
    // 浏览器可能尚未返回上一次拒绝。媒体仍暂停时不能把首个用户手势吞掉。
    if (current?.audio?.paused) current.pending = null;
    sync();
  }
  function set(id, restart = false) {
    if (id != null && !Object.prototype.hasOwnProperty.call(files, id)) return;
    if (id !== selected || restart) duckEnd = 0;
    // Rewind on an explicit entrance replay, reusing the decoded track.
    if (restart && current && current.id === id) {
      silence(previous, true);
      previous = null;
      if (current.audio) {
        if (current.audio.readyState) current.audio.currentTime = 0;
      } else {
        silence(current, false);
        current.offset = 0;
      }
      fadeStart = performance.now();
    }
    selected = id;
    sync();
  }
  function enable(value) { enabled = !!value; sync(); }
  function pause(value = true) { paused = !!value; sync(); }
  function volume(value) {
    if (Number.isFinite(value)) { level = clamp(value); sync(); }
    return level;
  }
  function duck(seconds = 1.6) {
    if (seconds === 0) { duckEnd = 0; update(); return; }
    if (!audible() || !(seconds > 0)) return;
    duckEnd = Math.max(duckEnd, performance.now() + Math.min(seconds, 10) * 1000);
    update();
  }

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { pageHidden = true; sync(); });
  window.addEventListener('pageshow', () => { pageHidden = false; sync(); });
  window.DuelMusic = { unlock, enable, pause, set, preload, volume, duck, wantsPlayback, isPlaying, status, tracks };
})();
