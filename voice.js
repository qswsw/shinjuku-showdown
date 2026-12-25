// Only local recordings. Keys match both the supplied manifest and the game MP3s.
(() => {
  'use strict';
  const files = {
    GV02: 'assets/voice/GV02.mp3',
    GA1: 'assets/voice/GA1.mp3',
    GA2: 'assets/voice/GA2.mp3',
    SA1: 'assets/voice/SA1.mp3',
    SA2: 'assets/voice/SA2.mp3',
    SV04: 'assets/voice/SV04.mp3',
    SV05: 'assets/voice/SV05.mp3',
    GD1: 'assets/voice/GD1.mp3',
    GD2: 'assets/voice/GD2.mp3',
    SV01: 'assets/voice/SV01.mp3',
    SV02: 'assets/voice/SV02.mp3',
    SV03: 'assets/voice/SV03.mp3',
    GB2: 'assets/voice/GB2.mp3',
    GB1: 'assets/voice/GB1.mp3',
    GF01: 'assets/voice/GF01.mp3',
    GF02: 'assets/voice/GF02.mp3',
    GF03: 'assets/voice/GF03.mp3',
    SD1: 'assets/voice/SD1.mp3',
    SF01: 'assets/voice/SF01.mp3',
    SF02: 'assets/voice/SF02.mp3',
    SF03: 'assets/voice/SF03.mp3',
    SF04: 'assets/voice/SF04.mp3',
    SF06: 'assets/voice/SF06.mp3',
    XF01: 'assets/voice/XF01.mp3',
    FX01: 'assets/voice/FX01.mp3',
    FX02: 'assets/voice/FX02.mp3',
    FX03: 'assets/voice/FX03.mp3',
    FX04: 'assets/voice/FX04.mp3',
    FX05: 'assets/voice/FX05.mp3',
    FX06: 'assets/voice/FX06.mp3',
    FX07: 'assets/voice/FX07.mp3',
    FX08: 'assets/voice/FX08.mp3',
    FX09: 'assets/voice/FX09.mp3'
  };
  const text = {
    GV02: '哟，好久不见。', GA1: '放心，我可是最强的。', GA2: '今天也加油！',
    SA1: '太棒了，赶尽杀绝吧！', SA2: '尽力而为吧。', SV04: '加油，加油。',
    SV05: '认清自己的位置。', GD1: '领域展开。', GD2: '无量空处。',
    SV01: '领域展开。', SV02: '解。', SV03: '开！', GB2: '苍！'
  };
  const bundled = files.GA1.startsWith('data:');
  const live = new Set(), buffers = new Map(), idle = new Map(), charging = new Set();
  let context, output, warmed = false, unlocked = false;
  let speech = null, line = null, level = .9, generation = 0;
  let enabled = true, effectsOn = true, paused = false, pageHidden = false;
  let entering = false, pausedLine = null;
  const auditions = [0, 0];
  const clamp = n => Math.min(1, Math.max(0, n));
  const available = menu => unlocked && !pageHidden && !document.hidden && (!paused || menu);

  function decode(id) {
    if (buffers.has(id)) return buffers.get(id);
    const promise = new Promise((resolve, reject) => {
      const encoded = files[id].split(',')[1];
      const raw = atob(encoded), data = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
      // Safari may only call the callbacks. Chromium also rejects a promise.
      context.decodeAudioData(data.buffer, resolve, reject)?.catch(reject);
    }).catch(() => null);
    buffers.set(id, promise);
    return promise;
  }

  function unlock() {
    unlocked = true;
    if (!bundled || !available(true) || (!enabled && !effectsOn)) return;
    try {
      if (!context || context.state === 'closed') {
        const shared = window.DuelSound?.bus?.();
        context = shared?.context || new (window.AudioContext || window.webkitAudioContext)();
        output = shared?.output || context.destination;
        const primer = context.createBufferSource();
        primer.buffer = context.createBuffer(1, 1, context.sampleRate);
        primer.connect(output);
        primer.start();
      }
      if (context.state !== 'running') context.resume()?.catch(() => {});
      // Small mono clips only. Decode sequentially; in-play requests take priority.
      if (!warmed) {
        warmed = true;
        setTimeout(async () => {
          for (const id of Object.keys(files)) await decode(id);
        }, 60);
      }
    } catch (_) { /* Use native media on browsers without Web Audio. */ }
  }

  function notify(clip, seconds) {
    if (!clip.spoken || !line) return;
    const { id, hero } = clip;
    try { line({ id, hero, seconds, text: seconds ? text[id] : '' }); }
    catch (_) { /* A caption failure must not break input or playback. */ }
  }

  function end(clip, natural = false) {
    if (!live.delete(clip)) return;
    clearTimeout(clip.timer);
    if (clip.node) {
      clip.node.onended = null;
      if (!natural) {
        const now = context.currentTime;
        clip.gain.gain.cancelScheduledValues(now);
        clip.gain.gain.setTargetAtTime(0, now, .003);
        try { clip.node.stop(context.state === 'running' ? now + .015 : now); } catch (_) {}
      }
    }
    if (clip.audio) {
      const a = clip.audio;
      a.onplaying = a.onended = a.onerror = null;
      a.pause();
      if (!a.error && a.readyState) {
        a.currentTime = 0;
        if (idle.size >= 10) idle.delete(idle.keys().next().value);
        idle.set(clip.id, a);
      }
    }
    if (clip === speech) {
      speech = null;
      if (!natural && clip.started) {
        if (entering) window.DuelMusic?.duck?.(0);
        notify(clip, 0);
      }
      if (natural) clip.next?.();
    }
  }

  function clear(filter) {
    for (const clip of live) if (filter(clip)) end(clip);
  }

  function silence() {
    generation++;
    for (const hero of charging) stopCharge(hero);
    clear(() => true);
  }

  function stop() {
    silence();
    entering = false;
    pausedLine = null;
  }

  // Save only spoken dialogue from the opening. A paused combat impact or
  // incidental effect should never fire belatedly over a changed picture.
  function suspend() {
    if (entering && speech?.priority === 3 && (speech.id === 'GA1' || speech.id === 'SA2')) {
      const { id, hero, audio, node, offset, begin } = speech;
      const at = audio ? audio.currentTime :
        node ? offset + Math.max(0, context.currentTime - begin) : offset;
      const duration = audio?.duration || node?.buffer.duration;
      pausedLine = duration && duration - at < .08 ? null : { id, hero, at };
    }
    silence();
  }

  function resumeLine() {
    if (!pausedLine || !available(false)) return;
    const { id, hero, at } = pausedLine;
    pausedLine = null;
    speak(id, hero, 3, .018, undefined, at);
  }

  function volume(value) {
    if (!Number.isFinite(value)) return level;
    level = clamp(value);
    if (!level) pausedLine = null;
    if (speech) {
      if (!level) end(speech);
      else if (speech.gain) speech.gain.gain.setTargetAtTime(level, context.currentTime, .018);
      else if (speech.audio) speech.audio.volume = level;
    }
    return level;
  }

  function announce(clip, duration) {
    if (!live.has(clip) || clip.started) return;
    clip.started = true;
    notify(clip, Number.isFinite(duration) && duration > 0 ? duration : 1);
  }

  // Directory mode uses local audio elements directly to avoid file:// CORS.
  function native(clip) {
    if (!live.has(clip)) return;
    const run = () => {
      if (!live.has(clip)) return;
      try {
        const a = clip.audio = idle.get(clip.id) || new Audio(files[clip.id]);
        idle.delete(clip.id);
        a.volume = clip.spoken ? level : clip.power;
        if (clip.offset) a.currentTime = clip.offset;
        a.onplaying = () => announce(clip, a.duration - (clip.offset || 0));
        a.onended = () => end(clip, true);
        a.onerror = () => end(clip);
        a.play()?.catch(() => end(clip));
      } catch (_) { end(clip); }
    };
    const left = clip.due - performance.now();
    if (left > 1) clip.timer = setTimeout(run, left);
    else run();
  }

  async function buffered(clip) {
    try {
      const data = await decode(clip.id);
      if (!live.has(clip)) return;
      if (!data) return native(clip);
      if (context.state !== 'running') await context.resume();
      if (!live.has(clip)) return;
      const delay = (clip.due - performance.now()) / 1000;
      if (delay < (clip.spoken ? -.8 : -.18)) return end(clip);
      const node = clip.node = context.createBufferSource();
      const gain = clip.gain = context.createGain();
      node.buffer = data;
      node.connect(gain);
      gain.gain.value = clip.spoken ? level : clip.power;
      if (clip.pan && context.createStereoPanner) {
        const place = context.createStereoPanner();
        place.pan.value = clip.pan;
        gain.connect(place);
        place.connect(output);
      } else gain.connect(output);
      node.onended = () => end(clip, true);
      clip.begin = context.currentTime + Math.max(0, delay);
      if (clip.offset) {
        gain.gain.setValueAtTime(0, clip.begin);
        gain.gain.linearRampToValueAtTime(level, clip.begin + .007);
      }
      node.start(clip.begin, clip.offset || 0);
      if (clip.spoken) {
        const remaining = data.duration - clip.offset;
        if (delay > 0) clip.timer = setTimeout(() => announce(clip, remaining), delay * 1000);
        else announce(clip, remaining);
      }
    } catch (_) { end(clip); }
  }

  function schedule(clip, delay) {
    clip.due = performance.now() + delay * 1000;
    live.add(clip);
    if (context && context.state !== 'closed') buffered(clip);
    else native(clip);
  }

  function speak(id, hero, priority, delay = 0, next, offset = 0) {
    if (!enabled || !level || !available(priority === 4)) return false;
    if (speech) {
      // A new solo domain may cut off the previous title even if the native
      // player's ended event trails the last sample. A counter never gets here.
      if (priority < speech.priority || (priority < 3 && priority === speech.priority)) return false;
      end(speech);
      delay = Math.max(delay, .017);
    }
    speech = { id, hero, priority, spoken: true, next, offset };
    schedule(speech, delay);
    return true;
  }

  function fx(id, power, delay = 0, pan = 0, group = '') {
    if (!effectsOn || !available(false)) return;
    // Avoid piling up identical impacts on the same frame.
    const due = performance.now() + delay * 1000;
    for (const v of live) if (v.id === id && Math.abs(v.due - due) < 36) return;
    if (live.size >= 13) {
      for (const v of live) if (!v.spoken && !v.group) { end(v); break; }
    }
    schedule({ id, power, pan, group }, delay);
  }

  function domain(hero, pan) {
    const token = ++generation;
    clear(v => !v.spoken);
    if (hero) {
      speak('SV01', hero, 3);
      fx('SD1', .14, .77, pan, 'domain');
      fx('SF02', .39, .955, pan, 'domain');
    } else {
      speak('GD1', hero, 3, 0, () => {
        if (generation === token) speak('GD2', hero, 3);
      });
    }
    fx('FX09', .34, .76, 0, 'domain');
  }

  function stopCharge(hero, interrupted = true) {
    if (!charging.delete(hero)) return;
    window.DuelSound?.cancelCharge?.(hero);
    clear(v => v.group === 'charge' + hero ||
      (interrupted && v.hero === hero && v.id === 'SV03'));
  }

  function special(type, hero, pan) {
    if (type === 'cast') {
      charging.add(hero);
      if (hero) speak('SV03', hero, 3);
      else {
        fx('FX04', .36, 0, pan, 'charge0');
        fx('FX09', .26, .055, pan, 'charge0');
      }
    } else if (type === 'launch') {
      // Only the engine can release a shot. No timeout after a failed cast.
      stopCharge(hero, false);
      if (effectsOn) window.DuelSound?.play('launch', hero, 1, pan);
      fx(hero ? 'FX06' : 'FX03', hero ? .53 : .58, 0, pan);
    } else if (type === 'hit') {
      if (effectsOn) window.DuelSound?.play('impact', hero, .74, pan);
      if (hero) fx('FX08', .52, .154, pan);
      else fx('GF03', .65, 0, pan);
      fx('FX02', hero ? .68 : .47, .027, pan);
    }
  }

  function event(e, game) {
    if (!available(false)) return;
    const { type, hero, move, variant } = e;
    const pan = Number.isFinite(e.x) ? (clamp(e.x / 1600) - .5) * .95 : 0;
    if (type === 'block') {
      // 同一人的连续格挡共用一次擦响，完美格挡叠加短电弧。不会打断人声。
      const group = 'guard' + hero;
      for (const clip of live) if (clip.group === group) return;
      fx('FX07', e.perfect ? .66 : .41, 0, pan, group);
      if (e.perfect) fx('FX03', .33, .014, pan, group);
      return;
    }
    if (type === 'hit') stopCharge(game?.fighters?.[e.target]?.hero ?? 1 - hero);
    if (type === 'ko') for (const h of charging) stopCharge(h);
    if (move === 'special') return special(type, hero, pan);
    if (type === 'cast') {
      if (move === 'ult' && !e.clash) domain(hero, pan);
      if (move === 'dodge') fx('FX06', .37, 0, pan);
      if (move === 's1') {
        speak(hero ? 'SV02' : 'GB2', hero, 2);
        if (hero) fx('SF03', .42, .11, pan);
        else fx('FX04', .34, .04, pan, 'pull');
      }
      if (move === 's2') {
        if (hero) {
          fx('SF01', .71, .052, pan);
          if (variant === 'pursuit') fx('SF06', .31, .01, pan);
        } else if (variant === 'purple') {
          clear(v => v.group === 'pull');
          fx('FX03', .45, .033, pan);
          fx('GF03', .57, .17, pan);
        } else {
          fx('GF01', .29, 0, pan);
          fx('GF02', .59, .122, pan);
        }
      }
    } else if (type === 'empower') {
      if (hero) {
        fx('SF03', .53, 0, pan);
        fx('SF03', .47, 7 / 60, pan);
      } else fx('FX05', .37, 0, pan, 'pull');
    } else if (type === 'hit') {
      if (variant === 'black') {
        fx('XF01', .69, 0, pan);
        fx('FX03', .58, .045, pan);
      } else if (move === 'attack') {
        fx('FX01', e.heavy ? .93 : .55 + .058 * (e.stage || 1), 0, pan);
      } else if (move === 's1') {
        if (hero) fx('SF04', e.volley ? .39 : .58, 0, pan);
        else if (e.stage === 1) fx('GB1', .40, 0, pan, 'pull');
      } else if (move === 's2' && hero) {
        if (e.heavy) fx('SF04', .53, 0, pan);
        else if (e.stage === 1) fx('FX07', .51, 0, pan);
      } else if (move === 'ult' && e.heavy) {
        fx(hero ? 'SF04' : 'FX02', .56, 0, pan);
      }
    } else if (type === 'clash') {
      // The first incantation can finish, but the solo domain never opens.
      generation++;
      clear(v => v.group === 'domain' || v.id === 'GD2');
      fx('FX03', .63);
      fx('FX07', .49, .048);
    } else if (type === 'clashEnd') {
      fx('FX02', .63);
      fx('FX08', .61, .14);
    } else if (type === 'land') fx('FX08', .64, 0, pan);
  }

  // Cues follow the director's timeline. No parallel timer can keep running
  // after the player skips, pauses or leaves the opening.
  function entrance(cue) {
    if (!available(false)) return;
    if (cue === 'street') stop();
    entering = true;
    switch (cue) {
      case 'street':
        fx('FX09', .32);
        fx('FX08', .13, .53, -.32);
        break;
      case 'sendoff':
        fx('FX06', .17, 0, -.19);
        fx('FX01', .28, .046, -.07);
        speak('GA1', 0, 3, .034);
        break;
      case 'gojo':
        fx('FX03', .16, 0, -.25);
        fx('FX05', .16, .024, -.18);
        break;
      case 'sukuna':
        fx('FX07', .24, 0, .27);
        fx('FX09', .16, .052, .15);
        speak('SA2', 1, 3, .035);
        break;
      case 'versus':
        fx('FX04', .41, 0, -.32);
        fx('FX05', .25, .51, .24);
        fx('FX09', .37, 1.08);
        fx('FX03', .38, 1.79, -.17);
        break;
      case 'rush':
        fx('GF03', .53);
        fx('FX02', .56, .025);
        break;
      case 'impact':
        fx('FX06', .42, 0, .12);
        fx('FX08', .64, .084);
        break;
    }
  }

  function start(hero, mode) {
    stop();
    if (mode === 'drill') return false;
    const training = mode === 'training';
    const id = hero ? (training ? 'SV04' : 'SA2') : (training ? 'GA2' : 'GV02');
    return speak(id, hero, 1, .105);
  }

  function finish(hero) {
    stop();
    return hero === 0 || hero === 1 ? speak(hero ? 'SV05' : 'GA1', hero, 4, .09) : false;
  }
  function preview(hero) {
    const alternate = auditions[hero] % 2;
    const id = hero ? (alternate ? 'SA1' : 'SA2') : (alternate ? 'GV02' : 'GA1');
    if (!speak(id, hero, 4)) return false;
    auditions[hero]++;
    return true;
  }
  function enable(value) {
    enabled = !!value;
    if (!enabled) {
      pausedLine = null;
      if (speech) end(speech);
    }
  }
  function effects(value) { effectsOn = !!value; if (!effectsOn) clear(v => !v.spoken); }
  function pause(value = true) {
    if (value) {
      suspend();
      paused = true;
    } else if (paused) {
      silence();
      paused = false;
      resumeLine();
    }
  }
  function onLine(callback) { line = typeof callback === 'function' ? callback : null; }

  // Keep the old tactile low end, attenuating synthetic layers under recordings.
  const trim = { dodge: .53, hit: .70, heavy: .71, land: .54, s1: .48, s2: .40,
    purple: .43, rush: .42, blackflash: .54, ult: .55, clash: .66 };
  function balance(name) {
    return (speech ? .78 : 1) * (effectsOn && available(false) ? trim[name] ?? 1 : 1);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resumeLine(); });
  window.addEventListener('pagehide', () => { pageHidden = true; suspend(); });
  window.addEventListener('pageshow', () => { pageHidden = false; resumeLine(); });
  window.DuelVoice = { unlock, enable, effects, volume, pause, stop, event, start, entrance,
    finish, onLine, preview, balance };
})();
