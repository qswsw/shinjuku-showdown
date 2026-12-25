// Realtime Web Audio layers. Bundled dialogue and recorded effects share the limiter.
(() => {
  'use strict';
  const supported = new Set([
    'ui', 'start', 'swing', 'dodge', 'guard', 'hit', 'heavy', 'land', 's1', 's2', 'ult',
    'purple', 'rush', 'blackflash', 'clash', 'special', 'launch', 'impact', 'ko', 'win', 'lose'
  ]);
  const menu = new Set(['ui', 'win', 'lose']);
  const active = new Set();
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const random = (a, b) => a + Math.random() * (b - a);
  let context, output, noise, room, roomGate, enabled = true, gestureSeen = false;
  let paused = false, hidden = false;
  const audible = () => enabled && !document.hidden && !hidden;

  function init() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const audio = new Context({ latencyHint: 'interactive' });
    const volume = audio.createGain();
    volume.gain.value = .75;
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 8;
    compressor.ratio.value = 8;
    compressor.attack.value = .002;
    compressor.release.value = .105;
    volume.connect(compressor);
    // A soft ceiling on simultaneous finishing hits, after bus compression.
    const ceiling = audio.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1;
      curve[i] = Math.abs(x) < .62 ? x :
        Math.sign(x) * (.62 + .29 * Math.tanh((Math.abs(x) - .62) / .29));
    }
    ceiling.curve = curve;
    compressor.connect(ceiling);
    ceiling.connect(audio.destination);
    const sample = audio.createBuffer(1, Math.ceil(audio.sampleRate * 1.5), audio.sampleRate);
    const data = sample.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // One short, dark street reflection shared by all the impact layers.
    if (audio.createConvolver) {
      const rate = audio.sampleRate;
      const ir = audio.createBuffer(1, Math.ceil(rate * .257), rate);
      const echo = ir.getChannelData(0);
      for (let i = Math.ceil(rate * .021); i < echo.length; i++) {
        echo[i] = data[i] * Math.exp(-i / (rate * .046)) * .076 * Math.sqrt(48000 / rate);
      }
      echo[Math.round(rate * .025)] += .39;
      echo[Math.round(rate * .039)] -= .25;
      echo[Math.round(rate * .067)] += .17;
      room = audio.createConvolver();
      room.normalize = false;
      room.buffer = ir;
      const high = audio.createBiquadFilter(), low = audio.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 138;
      low.frequency.value = 3080;
      roomGate = audio.createGain();
      room.connect(high);
      high.connect(low);
      low.connect(roomGate);
      roomGate.connect(volume);
    }
    active.clear();
    context = audio;
    output = volume;
    noise = sample;
  }

  function unlock() {
    gestureSeen = true;
    if (!audible()) return;
    try {
      if (!context || context.state === 'closed') init();
      if (context && context.state !== 'running') {
        const resume = context.resume();
        if (resume) resume.catch(() => {});
      }
    } catch (_) { /* A later gesture can retry, or play silently. */ }
  }

  // Fade the whole sound, including its scheduled layers, with a single gain.
  function cut(group) {
    active.delete(group);
    const now = context.currentTime;
    group.volume.gain.setTargetAtTime(0, now, .003);
    for (const node of group.nodes) {
      try { node.stop(now + .016); } catch (_) {}
    }
  }

  function sync() {
    if (!context || context.state === 'closed') return;
    const on = audible();
    if (roomGate) roomGate.gain.setTargetAtTime(on && !paused ? 1 : 0, context.currentTime, .003);
    for (const g of active) if (!on || (paused && !menu.has(g.name))) cut(g);
    if (on && gestureSeen && context.state !== 'running') unlock();
  }

  function enable(value) {
    enabled = !!value;
    if (enabled && gestureSeen && (!context || context.state === 'closed')) unlock();
    sync();
  }
  function pause(value = true) {
    paused = !!value;
    sync();
  }
  function cancelCharge(hero) {
    for (const g of active) if (g.name === 'special' && g.hero === hero) cut(g);
  }

  function play(name, hero = 0, intensity = 1, pan = 0) {
    if (name === 'attack') name = 'swing';
    if (!supported.has(name) || !audible() || (paused && !menu.has(name))) return;
    if (!context || context.state === 'closed') return;
    const level = clamp(Number(intensity) || 0, 0, 1.4) * (window.DuelVoice?.balance?.(name) ?? 1);
    if (!level) return;
    let group;
    try {
      const audio = context, now = audio.currentTime;
      // Collapse duplicate notifications but keep different players independent.
      for (const g of active) {
        if (g.name === name && g.hero === hero && now - g.time < .022) return;
        if (name === 'start' || (name === 'clash' && g.name === 'ult')) cut(g);
      }
      if (active.size >= 10) cut(active.values().next().value);
      const bus = audio.createStereoPanner ? audio.createStereoPanner() : audio.createGain();
      if (bus.pan) bus.pan.value = clamp(Number(pan) || 0, -1, 1);
      const volume = audio.createGain();
      volume.gain.value = level;
      volume.connect(bus);
      bus.connect(output);
      if (room && !menu.has(name)) {
        const send = audio.createGain();
        send.gain.value = ['ult', 'clash', 'purple', 'impact', 'ko', 'blackflash'].includes(name) ? .38 : .19;
        bus.connect(send);
        send.connect(room);
      }
      group = { name, hero, volume, time: now, nodes: new Set() };
      active.add(group);

      // Envelope times are relative to the audio clock, including the freeze
      // before a domain opens. An interrupted cue leaves no JavaScript timers.
      function layer(node, signal, time, strength, len, attack) {
        const t = now + time, env = audio.createGain();
        const peak = t + attack, end = t + len;
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(strength, peak);
        env.gain.exponentialRampToValueAtTime(strength * .19, peak + (end - peak) * .41);
        env.gain.exponentialRampToValueAtTime(.00004, end);
        signal.connect(env);
        env.connect(volume);
        node.onended = () => {
          group.nodes.delete(node);
          if (!group.nodes.size) active.delete(group);
        };
        group.nodes.add(node);
        if (node.buffer) node.start(t, random(0, noise.duration - len));
        else node.start(t);
        node.stop(end);
      }

      function pulse(t, from, to, gain, len, shape = 'sine') {
        const osc = audio.createOscillator();
        osc.type = shape;
        osc.frequency.setValueAtTime(from, now + t);
        osc.frequency.exponentialRampToValueAtTime(to, now + t + len * .32);
        layer(osc, osc, t, gain, len, .002);
      }

      function air(t, from, to, gain, len, attack = .004, q = .85) {
        const source = audio.createBufferSource(), band = audio.createBiquadFilter();
        source.buffer = noise;
        band.type = 'bandpass';
        band.Q.value = q;
        band.frequency.setValueAtTime(from, now + t);
        band.frequency.exponentialRampToValueAtTime(to, now + t + Math.max(attack, len * .51));
        source.connect(band);
        layer(source, band, t, gain, len, attack);
      }

      function pressure(t, power = 1) {
        pulse(t, 155, 43, .63 * power, .36);
        air(t, 1220, 144, .82 * power, .37);
        air(t + .026, 475, 96, .93 * power, .59, .026);
      }

      function tear(t, power = 1) {
        air(t, 680, 4100, .48 * power, .18, .056);
        air(t + .046, 3200, 460, .53 * power, .176, .017);
        pulse(t + .054, 2510, 1630, .107 * power, .076, 'triangle');
        air(t + .056, 2980, 2210, .71 * power, .205, .008, 13);
      }

      function grit(t, count, power = 1) {
        for (let i = 0; i < count; i++) {
          air(t + i * .032 + random(0, .022), random(1140, 4550), 620,
            power * random(.13, .34) * (1 - i * .12), random(.025, .061), .001);
        }
      }

      const red = hero === 1, p = (red ? .9 : 1) * random(.93, 1.07);
      switch (name) {
        case 'ui':
          pulse(0, 1090, 520, .16, .059, 'triangle');
          air(0, 3920, 1600, .1, .04);
          break;
        case 'start':
          air(0, 570, 3300, .52, .16, .044);
          pulse(.04, 220, 59, .52, .28);
          air(.043, 2800, 550, .47, .182);
          break;
        case 'swing':
          air(0, 450 * p, (red ? 2850 : 1630) * p, .34, .168, .052);
          air(.014, 1450, 310, .28, .146, .044);
          break;
        case 'dodge':
          air(0, 3700, 520, .46, .145, .025);
          air(.045, 550, 2400, .3, .2, .049);
          pulse(.029, 325, 74, .18, .139);
          break;
        case 'guard':
          // 收臂只发出短促的衣料声，挡住攻击的擦响由 block 事件触发。
          air(0, 1930 * p, 380, .24, .107, .017);
          air(.014, 610 * p, 165, .24, .086, .009);
          break;
        case 'land':
          air(0, 720, 177, .51, .155);
          pulse(0, 115, 48, .37, .17);
          break;
        case 'hit': case 'heavy': {
          const hard = name === 'heavy';
          pulse(0, (hard ? 158 : 216) * p, 47, hard ? .75 : .55, hard ? .26 : .15);
          pulse(.004, 436 * p, 101, hard ? .29 : .17, .083, 'triangle');
          air(0, (red ? 3480 : 2270) * p, 465, hard ? .78 : .64, hard ? .131 : .078);
          air(.008, 830 * p, 245, hard ? .62 : .42, .136);
          if (hard) grit(.01, 2, .97);
          break;
        }
        case 's1':
          if (red) { // A single thin cut breaks away at frame 10.
            air(0, 620, 2270, .33, .2, .114);
            tear(.104, 1.02);
            air(.18, 1600, 240, .44, .33, .012);
          } else { // Air draws in, then collapses into a moving pocket.
            air(0, 134, 2710, .5, .237, .184, 1.8);
            pulse(.185, 354, 73, .46, .181);
            air(.184, 2830, 252, .6, .44, .011, 1.6);
            air(.275, 780, 143, .78, .531, .11, 2);
            air(.28, 362, 1730, .67, .269, .129, 9.5);
            air(.41, 1690, 280, .73, .397, .038, 7.7);
          }
          break;
        case 's2':
          if (red) {
            air(0, 240, 1020, .78, .36, .093);
            tear(.049, .83);
            tear(.174, .66);
            tear(.282, .68);
            tear(.395, .93);
          } else {
            air(0, 2410, 206, .52, .205, .127);
            pulse(.135, 414, 156, .17, .089, 'triangle');
            pressure(.2);
            air(.203, 3620, 630, .54, .17);
            grit(.23, 3);
          }
          break;
        case 'rush':
          air(0, 490, 2640, .54, .185, .077);
          tear(.05, .84);
          air(.11, 1500, 190, .7, .352);
          tear(.225, .59);
          tear(.41, .96);
          break;
        case 'purple':
          air(0, 144, 2710, .55, .225, .16, 1.7);
          air(.015, 3470, 350, .58, .21, .147);
          air(.204, 4400, 430, .51, .21, .009);
          pressure(.211, .95);
          air(.243, 745, 2230, .49, .371, .092, 1.24);
          air(.246, 3100, 297, .88, .524, .03, 8);
          pulse(.349, 95, 41, .44, .44);
          grit(.303, 5);
          break;
        case 'blackflash':
          air(0, 4230, 650, .95, .071, .001);
          pulse(0, 470, 110, .42, .092, 'triangle');
          pressure(.028, 1.14);
          grit(.017, 6, 2.12);
          air(.086, 3960, 1250, .63, .058, .001, 1.35);
          break;
        case 'special':
          // Wind-up only. A hit may cancel it before the projectile exists.
          if (red) {
            air(0, 180, 840, .65, .696, .555, .66);
            air(.06, 2750, 1420, .17, .54, .284, 1.4);
            grit(.12, 3, .37);
            grit(.4, 5, .54);
          } else {
            air(0, 144, 2580, .52, .777, .633, 1.87);
            air(.043, 2680, 560, .59, .721, .584, 2.36);
            air(.134, 97, 380, .85, .604, .49, 1.15);
          }
          break;
        case 'launch':
          if (red) {
            air(0, 2730, 420, .44, .169, .012);
            air(.024, 366, 1180, .59, .49, .105);
            air(.042, 1780, 193, .63, .549, .062);
          } else {
            air(0, 3580, 663, .76, .42, .007, 2.27);
            air(.021, 1200, 153, .94, .517, .038);
            air(.031, 235, 2100, .51, .43, .126, 3.27);
          }
          break;
        case 'impact':
          // Layer the impact over the regular heavy hit, only on contact.
          if (red) {
            pressure(.018, .91);
            air(.03, 1120, 177, .99, 1.16, .131, .71);
            air(.18, 435, 120, .92, .838, .178);
            grit(.069, 6, 1.37);
            grit(.38, 5, .68);
          } else {
            pressure(.014, 1.05);
            air(.021, 3710, 163, .64, .685, .035, 2.54);
            air(.127, 760, 187, .88, .76, .116);
            pulse(.13, 85, 38, .49, .5);
          }
          break;
        case 'ult':
          pulse(0, 163, 50, .56, .32);
          air(0, 2800, 211, .55, .243, .003);
          if (red) {
            air(.082, 213, 1080, .53, .65, .508, 1.6);
            tear(.31, .47);
            tear(.49, .66);
          } else {
            air(.055, 152, 2540, .49, .681, .602, 2.2);
            air(.176, 2500, 282, .57, .56, .498, 1.65);
          }
          // A quiet beat before both variants open at the same 0.8 s mark.
          pressure(.8, 1.05);
          if (red) {
            tear(.792, 1.11);
            tear(.956, .74);
            tear(1.076, .57);
            grit(.87, 5, 1.21);
          } else {
            air(.8, 3710, 187, .56, .55, .003, 1.36);
            air(.861, 730, 108, .76, .779, .047, 1.65);
            air(.887, 2480, 419, .72, .65, .063, 10);
          }
          break;
        case 'clash':
          pressure(0, .99);
          tear(.007, .93);
          air(.099, 270, 3340, .62, .608, .485, 1.4);
          air(.176, 1940, 183, .62, .559, .438);
          pressure(.8, 1.12);
          air(.805, 3410, 520, .65, .208);
          grit(.83, 6, 1.17);
          break;
        case 'ko':
          air(0, 2470, 260, .58, .375, .084);
          pulse(.081, 134, 39, .68, .52);
          pulse(.089, 437, 112, .31, .102, 'triangle');
          air(.094, 880, 94, .87, .57);
          grit(.134, 5, 1.35);
          break;
        case 'win':
          air(0, 430, 2610, .47, .25, .136);
          pulse(.128, 215, 68, .47, .35);
          air(.13, 3540, 1490, .53, .543, .018, 1.88);
          grit(.174, 4, .66);
          break;
        case 'lose':
          air(0, 1420, 137, .62, .471, .033);
          pulse(.029, 123, 42, .52, .465);
          air(.168, 551, 112, .43, .427, .022);
          break;
      }
    } catch (_) {
      if (group) cut(group);
    }
  }

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { hidden = true; sync(); });
  window.addEventListener('pageshow', () => { hidden = false; sync(); });
  function bus() {
    if (!context || context.state === 'closed') init();
    return context ? { context, output } : null;
  }
  window.DuelSound = { unlock, enable, play, pause, bus, cancelCharge, music() {} };
})();
