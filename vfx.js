/* 场内特效由模拟时间驱动。绘制过程不改变随机序列，也不推进判定。 */
(function (root) {
  'use strict';

  const { PI, sin, cos, atan2, hypot, min, max, floor } = Math;
  const TAU = PI * 2;
  const sat = v => max(0, min(1, v));
  const out = v => 1 - (1 - sat(v)) ** 3;
  const frac = v => v - floor(v);
  const ramp = (t, a, b) => sat((t - a) / (b - a));
  const colors = [
    { ink: '#050c2b', dark: '#0422ac', base: '#087aff', hot: '#08defe', light: '#bdffff', edge: '#4643ff' },
    { ink: '#150510', dark: '#63001b', base: '#e51026', hot: '#ff493c', light: '#ffe6db', edge: '#ff2447' }
  ];
  const crimson = { ink: '#310219', dark: '#880222', base: '#fa003b', hot: '#ff3676', light: '#ffe2ed', edge: '#ff90b8' };
  const violet = { ink: '#080522', dark: '#4c02aa', base: '#913cff', hot: '#e85dff', light: '#ffedff', edge: '#5d34ff' };
  const fire = { ink: '#26070a', dark: '#8c1402', base: '#ff4405', hot: '#ff9d05', light: '#fff8bc', edge: '#ffcc12' };
  const silver = { ink: '#070911', dark: '#0e1220', base: '#6e7f94', hot: '#c6ecff', light: '#ffffff', edge: '#8cabd5' };
  const gold = { dark: '#613214', base: '#f58b05', hot: '#ffd047', light: '#fff9cb' };
  const voidBlue = { ink: '#020723', dark: '#003586', base: '#0483cd', hot: '#62efff', light: '#e3ffff', edge: '#639eff' };
  const black = '#04020b';
  const white = '#ffffff';

  function paletteFor(f, move) {
    if (f.variant === 'purple') return violet;
    if (f.variant === 'black') return colors[1];
    if (move === 'special' || move === 'hollow' || move === 'arrow') return f.hero ? fire : violet;
    if (move === 's1' || move === 'slash') return f.hero ? silver : colors[0];
    if (move === 's2' || move === 'burst') return f.hero ? colors[1] : crimson;
    if (move === 'ult' || move === 'nova') return f.hero ? colors[1] : voidBlue;
    return colors[f.hero];
  }

  // Deterministic texture noise. Hit effects use an event index, continuous effects a phase.
  const noise = new Float32Array(1024);
  let seed = 1847;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed / 4294967296;
  }
  const n = i => noise[i & 1023];
  const signed = i => 2 * n(i) - 1;

  // Small reusable soft light textures avoid expensive canvas shadow blur.
  function surface(width, height) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
    const img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    return img;
  }

  const lamps = new Map();
  function light(c, x, y, rx, ry, color, strength = 1) {
    if (rx <= 0 || ry <= 0 || strength <= 0) return;
    let img = lamps.get(color);
    if (!img) {
      img = surface(128, 128);
      const g = img.getContext('2d');
      const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [stop, alpha] of [[0, 'ff'], [.17, 'c8'], [.43, '69'], [.7, '24'], [1, '00']]) {
        gradient.addColorStop(stop, color + alpha);
      }
      g.fillStyle = gradient;
      g.fillRect(0, 0, 128, 128);
      lamps.set(color, img);
    }
    const a = c.globalAlpha;
    const smooth = c.imageSmoothingEnabled;
    if (rx >= 85 && ry >= 85) c.imageSmoothingEnabled = false;
    c.globalAlpha = a * sat(strength);
    c.drawImage(img, x - rx, y - ry, 2 * rx, 2 * ry);
    c.globalAlpha = a;
    c.imageSmoothingEnabled = smooth;
  }

  function paint(c, color, opacity = 1, weight = 0) {
    if (opacity <= 0) return;
    const a = c.globalAlpha;
    if (opacity < 1) c.globalAlpha = a * opacity;
    if (weight > 0) {
      c.lineWidth = weight;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
    if (opacity < 1) c.globalAlpha = a;
  }

  function oval(c, x, y, rx, ry, color, opacity, weight, angle = 0, start = 0, end = TAU) {
    if (rx <= 0 || ry <= 0) return;
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, start, end);
    paint(c, color, opacity, weight);
  }

  function line(c, x1, y1, x2, y2, color, opacity, width = 1) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    paint(c, color, opacity, width);
  }

  // A four-sided, tapered speed mark, specified by its tail and head.
  function shard(c, x, y, ex, ey, width, color, opacity = 1) {
    if (opacity <= 0 || width <= 0) return;
    const dx = ex - x, dy = ey - y;
    const norm = width / (Math.sqrt(dx * dx + dy * dy) || 1);
    const mx = x + dx * .67, my = y + dy * .67;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(mx + dy * norm, my - dx * norm);
    c.lineTo(ex, ey);
    c.lineTo(mx - dy * norm, my + dx * norm);
    c.closePath();
    paint(c, color, opacity);
  }

  function glint(c, x, y, size, p, angle = 0, aspect = .65) {
    if (size <= 0) return;
    light(c, x, y, size * 1.12, size * 1.12, p.hot, .72);
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const h = size * aspect, r = size * .064;
    c.beginPath();
    c.moveTo(-size, 0);
    c.lineTo(-r, -r); c.lineTo(0, -h);
    c.lineTo(r, -r); c.lineTo(size, 0);
    c.lineTo(r, r); c.lineTo(0, h);
    c.lineTo(-r, r);
    c.closePath();
    paint(c, white);
    c.restore();
  }

  // Curved strokes share a sharp silhouette but vary the chromatic edge and hairlines.
  function brush(c, length, bow, width, color, alpha, offset = 0) {
    const half = length * .5;
    c.beginPath();
    c.moveTo(-half, offset - bow);
    c.quadraticCurveTo(0, offset + bow + width, half, offset - bow);
    c.quadraticCurveTo(0, offset + bow - width, -half, offset - bow);
    paint(c, color, alpha);
  }

  function cut(c, x, y, angle, length, bow, width, p, alpha = 1) {
    if (width <= 0 || alpha <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha *= sat(alpha);
    brush(c, length * .98, bow, width * 2.9, p.dark, .38);
    brush(c, length, bow, width * 1.9, p.base, .88);
    brush(c, length * .97, bow, width * 1.1, p.hot, 1);
    brush(c, length * .91, bow, width * .57, p.light, 1, -width * .09);
    brush(c, length * .85, bow, width * .27, white, 1, -width * .12);
    if (width > 6) {
      brush(c, length * .84, bow * .8, 1.7, p.light, .85, -width * 1.23);
      brush(c, length * 1.07, bow * 1.08, 1.7, p.hot, .8, width * 1.1);
    }
    c.restore();
  }

  // 解 and 捌 have different edges, but share a dry, tapered ink stroke.
  function incision(c, x, y, angle, length, bow, width, bright, alpha = 1) {
    if (width <= 0 || alpha <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha *= sat(alpha);
    const color = bright ? '#bde3ff' : '#f3092b';
    brush(c, length * 1.06, bow, width * 3, color, .33);
    brush(c, length, bow, width * 1.88, bright ? black : '#ff263e', .99);
    brush(c, length * .95, bow, width * 1.05, bright ? white : black, 1, -width * .06);
    brush(c, length * .98, bow, max(1.5, width * .23), white, .98, -width * .53);
    brush(c, length * .82, bow * .83, 2.6, black, .9, width * 1.08);
    brush(c, length * .74, bow * .68, 1.3, white, .94, width * 1.2);
    c.restore();
  }

  // G02 的青白细流和星屑。把细密的流光烘到一张小画布，循环使用。
  let blueMist;
  function mist() {
    if (blueMist) return blueMist;
    blueMist = surface(288, 288);
    const c = blueMist.getContext('2d');
    c.translate(144, 144);
    light(c, 0, 0, 144, 144, '#0252f9', .92);
    light(c, 0, 0, 107, 107, '#001033');
    for (let i = 0; i < 37; i++) {
      const j = i * 7;
      const a = n(j) * TAU, r = 36 + 75 * n(j + 1);
      const x = r * cos(a), y = r * sin(a);
      light(c, x, y, 15 + 23 * n(j + 2), 26, i % 2 ? '#004dff' : '#00dfe9', .62);
      c.beginPath();
      for (let k = 0; k < 16; k++) {
        const u = k / 15, t = a + u * (1.54 - n(j + 4));
        const d = r * (1 - .45 * u) + signed(j * 5 + k) * 5;
        c.lineTo(cos(t) * d, sin(t) * d);
      }
      paint(c, '#12bcff', .36, 5);
      paint(c, '#c4ffff', .78, i % 3 === 1 ? 1.5 : .72);
    }
    for (let i = 0; i < 340; i++) {
      const j = i * 13, a = n(j) * TAU, d = n(j + 1) * 89 + 39;
      const x = cos(a) * d, y = sin(a) * d, s = .75 + 3.15 * n(j + 2) ** 5;
      c.fillStyle = i % 4 ? '#9bffffe6' : '#11cad9ca';
      c.fillRect(x, y, s, s);
      if (i % 14 === 3) glint(c, x, y, s * 4, colors[0], a);
    }
    return blueMist;
  }

  function blueCore(c, r, turn) {
    if (r < .5) return;
    c.save();
    c.rotate(turn);
    const a = 2.32 * r;
    c.drawImage(mist(), -a, -a, 2 * a, 2 * a);
    const g = c.createRadialGradient(-.08 * r, .34 * r, 0, 0, 0, r);
    g.addColorStop(0, '#010825');
    g.addColorStop(.44, '#022462');
    g.addColorStop(.71, '#0055de');
    g.addColorStop(.9, '#05ceff');
    g.addColorStop(.955, '#e7ffff');
    g.addColorStop(1, '#006eff44');
    oval(c, 0, 0, r, r, g, 1);
    for (let i = 0; i < 3; i++) {
      c.rotate(2.18 + .08 * sin(turn * 2 + i));
      c.beginPath();
      c.moveTo(-r * .83, -r * .52);
      c.bezierCurveTo(-r * .17, -r * 1.17, r * .82, -r * .47, r * .12, r * .32);
      c.quadraticCurveTo(r * .39, -r * .83, -r * .83, -r * .52);
      paint(c, i % 2 ? '#1bcdff' : '#b0f4ff', .33);
    }
    glint(c, .72 * r, -.58 * r, .93 * r, colors[0], .34, .33);
    c.restore();
  }

  // G04 的五股回转红光。末端向内折返，反转时边缘被拉长、吹散。
  function redStreams(c, radius, phase, strength) {
    if (radius < 1 || strength <= 0) return;
    c.save();
    c.globalAlpha *= sat(strength);
    c.rotate(phase);
    for (let i = 0; i < 5; i++) {
      c.rotate(TAU / 5);
      const r = radius * (.95 + .09 * sin(phase + i * 3));
      const bend = .43 + .13 * sin(phase * 2 + i);
      const g = c.createLinearGradient(0, 0, r, 0);
      g.addColorStop(0, '#ff355ab3');
      g.addColorStop(.59, '#ffadb8dc');
      g.addColorStop(.87, '#fff0f3e6');
      g.addColorStop(1, '#ff627599');
      c.beginPath();
      c.moveTo(r * .08, 0);
      c.bezierCurveTo(r * .37, -.05 * r, r * .63, bend * r, .65 * r, .11 * r);
      c.bezierCurveTo(.67 * r, -.08 * r, .82 * r, -.32 * r, r, -.38 * r);
      c.bezierCurveTo(.73 * r, -.18 * r, .93 * r, .09 * r, .72 * r, .25 * r);
      c.bezierCurveTo(.55 * r, bend * r, .35 * r, .03 * r, r * .08, .05 * r);
      paint(c, '#ff0028', .44, max(2, r * .068));
      paint(c, g, .98);
      paint(c, '#fff1e5', .66, 1.4);
    }
    c.restore();
  }

  function redCore(c, r, phase, trails = true) {
    if (r < .5) return;
    light(c, 0, 0, r * 4, r * 4, '#ed002e', .92);
    if (trails) redStreams(c, 4.7 * r, phase, .96);
    light(c, 0, 0, r * 1.97, r * 1.97, '#ffe1dc', .86);
    const g = c.createRadialGradient(-.12 * r, .48 * r, 0, 0, 0, r);
    g.addColorStop(0, '#ff3647');
    g.addColorStop(.56, '#e50020');
    g.addColorStop(.84, '#820018');
    g.addColorStop(1, '#35000f');
    oval(c, 0, 0, r, r, g, 1);
    oval(c, 0, 0, r * 1.12, r * 1.12, '#fffcfc', .96, max(1.2, r * .065), 0, phase, phase + 2.37);
    glint(c, r * .79, -.63 * r, r * .91, crimson, -.23, .41);
  }

  // 对冲后仍可辨认冷、暖两侧的断续电光。
  function violetCore(c, r, phase) {
    if (r < .5) return;
    c.save();
    c.rotate(phase);
    light(c, 0, 0, r * 3.2, r * 3.2, '#8100ff');
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(.42, '#fbe5ff');
    g.addColorStop(.67, '#c16afa');
    g.addColorStop(.92, '#6727ed');
    g.addColorStop(1, '#3110b3');
    oval(c, 0, 0, r, r, g, .98);
    for (const p of [colors[0], crimson]) {
      c.rotate(PI);
      c.beginPath();
      c.moveTo(-r * 1.64, .32 * r);
      c.bezierCurveTo(-1.1 * r, -1.39 * r, .61 * r, -1.47 * r, r, -.34 * r);
      c.bezierCurveTo(.45 * r, -.94 * r, -.92 * r, -1.15 * r, -1.64 * r, .32 * r);
      paint(c, p.hot);
      paint(c, p.light, .88, 2);
    }
    glint(c, 0, 0, 1.5 * r, violet, -.32, .36);
    c.restore();
  }

  // A black core, red outline and angular branches, following the M11 impact.
  function blackArc(c, angle, length, width, j) {
    if (length < 1 || width < .2) return;
    c.save();
    c.rotate(angle);
    const a = length * .29, b = length * .6;
    const y1 = signed(j) * length * .15, y2 = y1 + signed(j + 1) * length * .16;
    const kink = (n(j + 2) > .5 ? 1 : -1) * width;
    c.beginPath();
    c.moveTo(0, -width * .73);
    c.lineTo(a, y1 - width * .42);
    c.lineTo(a * .84, y1 + kink * 1.12);
    c.lineTo(b, y2 - width * .6);
    c.lineTo(b * 1.07, y2 + kink * .66);
    c.lineTo(length, 0);
    c.lineTo(b, y2 + width * 1.04);
    c.lineTo(b * 1.05, y2 + width * .05);
    c.lineTo(a * .84, y1 + width * .96);
    c.lineTo(a * .88, y1 + width * .32);
    c.lineTo(0, width);
    c.closePath();
    paint(c, '#ff1224', .35, width * .7);
    paint(c, '#ff0a23', .98, width * .34 + 1.7);
    paint(c, black);
    line(c, a * .84, y1 + width * .98, b, y2 + width * .11, '#fff6f6', .67, 1.3);
    const dy = y2 + (y2 < 0 ? -1 : 1) * length * .22;
    shard(c, b, y2, length * .91, dy, width * .43, '#f31023');
    shard(c, b, y2, length * .9, dy, width * .29, black);
    c.restore();
  }

  // Broken lightning uses a broad colored under-stroke and a bright thin core.
  function bolt(c, x, y, ex, ey, j, p, amplitude, thickness = 1.5) {
    const dx = ex - x, dy = ey - y, m = amplitude / (hypot(dx, dy) || 1);
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 1; i < 10; i++) {
      const f = i / 10 + signed(j + i * 7) * .066;
      const v = signed(j + i * 11) * m * sin(f * PI);
      c.lineTo(x + dx * f + dy * v, y + dy * f - dx * v);
    }
    c.lineTo(ex, ey);
    paint(c, p.base, .55, thickness * 3.5);
    paint(c, p.light, .96, thickness);
  }

  function airHalo(c, x, y, rx, ry, angle, t, p, width) {
    oval(c, x, y, rx, ry, p.base, .65, width * 2.6, angle);
    oval(c, x, y, rx, ry, p.hot, .95, width, angle, t, t + 4.8);
    oval(c, x, y, rx, ry, white, .97, width * .5, angle, t + 1.4, t + 4.4);
    oval(c, x, y, rx + width * 1.5, ry + width * 1.5, p.light, .72, 1.5, angle, -t, -t + 2);
  }

  // 判定边缘用掀起的路面与碎光提示，保留纵深和半径，避免整圈符文。
  function footprint(c, x, y, rx, ry, p, amount, seed = 0) {
    if (rx < 2 || ry < 1 || amount <= 0) return;
    c.save();
    c.translate(x, y);
    c.globalAlpha *= sat(amount);
    light(c, 0, 0, rx * 1.08, ry, p.base, .62);
    for (let i = 0; i < 13; i++) {
      const j = seed + i * 7;
      const a = i * TAU / 13 + .14 * signed(j + 1);
      const dx = rx * cos(a), dy = ry * sin(a);
      const r = .55 + n(j + 2) * .22;
      const x = dx * r + 13 * signed(j + 3), y = dy * r + 9 * signed(j + 4);
      c.beginPath();
      c.moveTo(dx, dy);
      c.lineTo(.82 * dx + 12 * signed(j), .82 * dy + 9 * signed(j + 6));
      c.lineTo(x, y);
      c.lineTo(dx * .36, dy * .36);
      paint(c, '#120f1f', .82, 5.1);
      paint(c, i % 3 ? p.hot : p.light, .66, 1.55);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2;
      oval(c, 0, 0, rx, ry, p.hot, .65, 3, 0, a - .34, a + .21);
      oval(c, 0, 0, rx, ry, p.light, .86, 1.55, 0, a - .11, a + .27);
    }
    c.restore();
  }

  // 一块碎沥青有顶面、断面和朝向术式的反光边。
  function chunk(c, x, y, size, angle, p, alpha = 1) {
    if (size < 1 || alpha <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    c.globalAlpha *= sat(alpha);
    c.beginPath();
    c.moveTo(-1, -.18); c.lineTo(-.39, -.83); c.lineTo(.9, -.61);
    c.lineTo(.73, .48); c.lineTo(.15, .78); c.lineTo(-.97, .33);
    c.closePath();
    paint(c, '#10131f');
    paint(c, black, .92, 1.7 / size);
    c.beginPath();
    c.moveTo(-1, -.18); c.lineTo(-.39, -.83); c.lineTo(.9, -.61);
    c.lineTo(.11, .03);
    paint(c, '#616371');
    line(c, -.39, -.83, .9, -.61, p.light, 1, 2 / size);
    if (size > 7) {
      line(c, .11, .03, .73, .48, p.hot, .78, 1.2 / size);
      line(c, -.86, -.16, .19, .06, '#c3c4cc', .6, .95 / size);
    }
    c.restore();
  }

  // 蓝球把路面碎块抬起再加速吸入。远侧走背层，近侧穿过球缘，阴影留在地面。
  function pull(c, f, age, rx, ry, powered, back) {
    const count = powered ? 35 : 23;
    const carrier = 22 + (powered ? 3 : 0);
    const p = colors[0];
    for (let i = 0; i < count; i++) {
      const j = i * 13 + 246;
      const a = TAU * (i / count + signed(j) * .032);
      if ((sin(a) > .42) === back) continue;
      const life = carrier * (.7 + n(j + 1) * .48);
      const t = frac(age / life + n(j + 2));
      const d = 1 - t ** 2.7;
      const s = (4.5 + n(j + 3) ** 2 * (powered ? 24 : 19)) * sin(PI * t) ** .57;
      const h = .6 + n(j + 4) * .42;
      const spin = a + t ** 2 * 1.9;
      const x = rx * h * cos(spin) * d;
      const y0 = ry * h * sin(spin) * d;
      const y = y0 - f.z * t ** 1.4 - sin(PI * t) * (57 + n(j + 5) * (powered ? 183 : 128));
      const alpha = sat(t * 7) * ramp(t, 1, .87);
      oval(c, x, y0, s * 1.32, s * .34, black, .68 * (1 - t));
      if (t > .34) {
        const dt = t - .11;
        const tail = rx * h * cos(a + dt * dt * 1.9) * (1 - dt ** 2.7);
        shard(c, tail, y + 33 - 68 * t, x, y, 2.6, p.hot, .85 * alpha);
      }
      chunk(c, x, y, s, a + t * (3 + 7 * n(j + 6)), p, alpha);
    }
  }

  function trail(c, count, width, height, t, p, direction = 1) {
    for (let i = 0; i < count; i++) {
      const v = frac(n(4 * i + 22) + t);
      const x = width * (1 - v), y = signed(4 * i + 23) * height;
      const dy = signed(4 * i + 24) * 6;
      shard(c, -x * direction, y, -(x + width * (.06 + n(4 * i + 25) * .55)) * direction,
        y + dy, 1 + 3 * n(4 * i + 26), i % 3 === 0 ? p.light : p.base, .72 * v);
    }
  }

  function spokes(c, count, rx, ry, phase, p, inward, breadth = 1, offset = 0) {
    const tones = [p.light, p.hot, p.base];
    for (let i = 0; i < count; i++) {
      const j = i * 5 + offset;
      const t = frac(n(j + 2) + phase);
      const a = TAU * n(j) + phase * .24;
      const rad = .12 + (inward ? 1 - t : t) * (.6 + n(j + 1) * .45);
      const tail = rad + (.02 + n(j + 3) * .16) * (inward ? 1 : -1);
      const x = rx * cos(a), y = ry * sin(a);
      shard(c, x * tail, y * tail, x * rad, y * rad, (.8 + 3 * n(j + 4)) * breadth,
        tones[i % 3], sin(PI * t));
    }
  }

  // Attack stages peak on the simulation's hit frames. Wind-up reads at fist height.
  const hitFrames = [0, 6, 7, 9, 12];
  const reach = [0, 165, 165, 125, 195];
  const height = [0, 193, 193, 234, 208];
  function joint(f, index, x, y) {
    const pt = root.DuelMedia && root.ShukuArt?.joint?.(f);
    if (Number.isFinite(pt?.[0]) && Number.isFinite(pt?.[1])) return pt;
    if (!root.DuelMedia?.frame?.(f, f.t)) {
      const pose = root.DuelMotion?.pose?.(f, f.t);
      if (pose) {
        const i = index || (pose[4] >= pose[6] ? 4 : 6);
        return [pose[i], pose[i + 1]];
      }
    }
    return [x, y];
  }

  // A projectile keeps the point of release even if its caster is hit during
  // travel. Its full-strength frame is always at the simulation's center.
  function release(f, state) {
    const at = state === 's1' && f.hero ? [10, 27, 34][f.volley || 0] : 12;
    const start = { id: f.id, hero: f.hero, face: f.face, state, stage: 0,
      variant: f.variant, powered: !!f.volley, t: at / 60, duration: (state === 's1' ? 32 : 35) / 60 };
    const [x, y] = joint(start, 0, 128, -194);
    const scale = 1 + ((f.sy ?? f.y) - 607) * .00065;
    return [x * scale, y * scale];
  }
  function strike(c, f, p, frame) {
    const stage = f.stage;
    const age = frame - hitFrames[stage];
    const span = stage === 4 ? 12 : 8;
    const dark = f.variant === 'black';
    if (age < (dark ? -10 : -5) || age > span) return;
    const progress = out((age + 4) / 5);
    const strength = ramp(age, -5, -1) * ramp(age, span, 1);
    const index = stage === 2 ? 6 : stage === 4 ? 8 : 4;
    const [x, y] = joint(f, index, 56 + (reach[stage] - 56) * progress, -138 - (height[stage] - 138) * progress);
    c.translate(x, y);
    if (dark && age < 0) {
      light(c, 0, 0, 91, 91, '#d60034', .89);
      for (let i = 0; i < 4; i++) blackArc(c, i * PI * .5 + frame * .18,
        47 + progress * 35, 6, i * 17 + floor(frame / 3));
      oval(c, 0, 0, 13, 13, black);
    }
    c.globalAlpha *= strength * (dark && age >= 0 ? .22 : 1);
    light(c, -35, 0, 108, 58, p.base, .45);
    const angle = [0, -.14, .41, -1.12, -.46][stage];
    const length = [0, 158, 200, 245, 312][stage];
    const bow = [0, 12, 33, 58, 70][stage];
    cut(c, stage === 3 ? 21 : -length * .21, stage === 3 ? 52 : 0,
      angle, length, bow, 8 + stage * 2.7, p);
    if (f.hero || stage === 4) {
      cut(c, -length * .34, 22, angle + .06, length * .9, bow * .82,
        4 + stage, p, .9);
      cut(c, -length * .25, -20, angle - .07, length * .74, bow * .8,
        3 + stage * .48, p, .76);
    }
    glint(c, 0, 0, (24 + 5 * stage) * ramp(age, 6, -1), p, angle);
  }

  function lane(c, first, hero, u, p) {
    const span = !hero ? 620 : first ? 1260 : 780;
    const half = hero && first ? 65 : 80;
    for (const side of [-1, 1]) {
      const y = side * half;
      shard(c, 65, y, span, y, 3.2, p.base, .6);
      line(c, 65, y, span, y, p.light, .61, 1.3);
    }
    for (let i = 0; i < 12; i++) {
      const progress = frac(u * .6 + n(i) * .96);
      const x = 68 + progress * (span - 68);
      const y = signed(i + 58) * half;
      shard(c, x - 34 - 88 * n(i + 40), y, x, y, 1.9, p.light, .74);
    }
    light(c, 55, 0, 200, 42, p.base, .7);
  }

  // G02 的星屑沿指节卷起，C07 的白色拳路随腕部移动。仅采样最近四个动作帧。
  function traceFist(trace, game) {
    const f = game.fighters.find(a => !a.hero && a.state === 'attack' && a.stage < 4 && a.variant !== 'black');
    const other = f && game.fighters[1 - f.id];
    if (!other || Math.abs(other.x - f.x) > 291 || Math.abs(other.y - f.y) > 109 ||
        !game.effects.some(e => e.kind === 'well' && e.id === f.id)) {
      trace.length = 0;
      return;
    }
    const last = trace[trace.length - 1];
    if (last && (last.stage !== f.stage || last.face !== f.face || f.t < last.t)) trace.length = 0;
    else if (last && f.t === last.t) return;
    const scale = 1 + (f.y - 607) * .00065;
    const [x, y] = joint(f, f.stage === 2 ? 6 : 4, reach[f.stage], -height[f.stage]);
    trace.push({ x: f.x + x * f.face * scale, y: f.y - f.z + y * scale,
      t: f.t, stage: f.stage, face: f.face, scale });
    if (trace.length > 4) trace.shift();
  }

  function fistStream(c, trace, back) {
    const hand = trace[trace.length - 1], tail = trace[0];
    const frame = hand.t * 60, age = frame - hitFrames[hand.stage];
    const strength = ramp(frame, 0, 3) * ramp(age, 7, 1.2);
    if (strength <= 0) return;
    c.save();
    c.globalAlpha *= strength;
    c.translate(hand.x, hand.y);
    c.scale(hand.scale * hand.face, hand.scale);
    const dx = (tail.x - hand.x) * hand.face / hand.scale;
    const dy = (tail.y - hand.y) / hand.scale;
    const length = hypot(dx, dy);
    const phase = .49 * frame;
    if (back) {
      c.rotate(phase);
      const d = 52 + 13 * ramp(age, -4, 1);
      c.drawImage(mist(), -d, -d, d * 2, d * 2);
      c.restore();
      return;
    }
    if (length > 7) {
      const k = min(1, 94 / length);
      const x = dx * k, y = dy * k;
      filament(c, x, y, 0, 0, 11, phase, 9, colors[0], .9);
      filament(c, x, y - 3, 0, 0, 15, phase + PI, 4, voidBlue, .88);
    }
    c.rotate(phase);
    c.globalAlpha *= .52 + .43 * ramp(age, -2, 0);
    light(c, 0, 0, 29, 25, '#9af8ff', .51);
    for (let i = 0; i < 2; i++) {
      c.rotate(PI);
      c.beginPath();
      c.moveTo(-31, 11);
      c.bezierCurveTo(-39, -18, 7, -41, 31, -15);
      c.bezierCurveTo(9, -31, -35, -11, -31, 11);
      paint(c, '#40e9ff', .94);
      paint(c, '#deffff', .88, 1.45);
    }
    glint(c, 21, -12, 16, colors[0], .23);
    c.restore();
  }

  // 红蓝两股流线的起终点都收成细丝。交错时一明一暗，中央留一条暖白主光。
  function filament(c, x, y, tx, ty, bend, phase, width, p, alpha) {
    const dx = tx - x, dy = ty - y;
    if (alpha <= 0 || width <= 0 || dx * dx + dy * dy < 4) return;
    c.save();
    c.translate(x, y);
    c.rotate(atan2(dy, dx));
    c.globalAlpha *= sat(alpha);
    const len = hypot(dx, dy), amp = min(len * .19, bend);
    const steps = len > 230 ? 58 : 24;
    c.beginPath();
    c.moveTo(0, 0);
    for (let side = 1; side >= -1; side -= 2) {
      for (let i = 1; i <= steps; i++) {
        const u = side > 0 ? i / steps : 1 - i / steps;
        const envelope = sin(PI * u);
        const turn = TAU * u * 1.46 + phase;
        const shift = amp * sin(turn) * envelope;
        const thickness = width * (.49 + .28 * cos(turn)) * envelope;
        c.lineTo(len * u, shift + side * thickness);
      }
    }
    c.closePath();
    paint(c, p.base, .32, width * 1.29);
    paint(c, p.base, .87, width * .45);
    paint(c, p.hot, .99);
    paint(c, p.light, .94, 1.43);
    c.restore();
  }

  // 苍保留在场，赫从手上出发。两颗球朝同一交汇点运动，只有相接后才变紫。
  function joining(c, f, game, back, frame) {
    if (frame >= 12) return;
    const well = game.effects.find(e => e.id === f.id && e.kind === 'well' && e.variant === 'purple');
    const tx = ((well?.tx ?? f._focus?.x ?? f.x + 430 * f.face) - f.x) * f.face;
    const ty = (well?.ty ?? f._focus?.y ?? f.y) - f.y - 142;
    const [hx, hy] = release({ ...f, sy: f.y }, 's2');
    const depth = 1 + (f.y - 607) * .00065;
    const [ax, ay] = joint(f, 0, hx / depth, hy / depth);
    const hand = ax * depth, handY = ay * depth;
    const x = .55 * hx + .45 * tx, y = (ty + hy) * .5 - 28;
    const u = sat(frame / 12), a = ramp(u, .12, .94);
    const mix = a * a * (3 - 2 * a);
    const curl = sin(a * PI);
    const blue = ((well?.x ?? f.x + tx * f.face) - f.x) * f.face;
    const blueY = (well?.y ?? f.y) - f.y - (well?.z || 138);
    const redX = hand + (x - hand) * mix + 32 * curl;
    const redY = handY + (y - handY) * mix + 59 * curl;
    const blueX = blue + (x - blue) * mix - 37 * curl;
    const by = blueY + (y - blueY) * mix - 69 * curl;
    if (back) {
      footprint(c, tx, ty + 142, 396, 134, violet, .32 + .48 * u, 98);
      light(c, x, y, 353, 188, violet.base, .54 * u);
      if (curl > .05) {
        filament(c, hand, handY, redX, redY, 17, 2 * u, 7.6 * curl, crimson, curl);
        filament(c, blue, blueY, blueX, by, 14, .6 - 2 * u, 8.4 * curl, colors[0], curl);
      }
      return;
    }
    const strength = ramp(frame, 11.5, 8.3);
    if (strength > 0) {
      c.save();
      c.translate(blueX, by);
      blueCore(c, (well?.powered ? 57 : 41) * strength, 1.5 + u * 6);
      c.restore();
      c.save();
      c.translate(redX, redY);
      redCore(c, (8 + 25 * out(u * 1.8)) * strength, .8 - 3.3 * u);
      c.restore();
      if (u > .23) {
        bolt(c, blueX, by, redX, redY, floor(frame) * 37, violet, 34 * curl, 2.4);
      }
    }
    c.translate(x, y);
    violetCore(c, 55 * ramp(u, .63, .98), u * 4.8);
  }

  function windup(c, f, p, frame, back) {
    const first = f.state === 's1';
    const start = f.hero ? (first ? 10 : 7) : 12;
    const charge = first && (f.charge > 0 || f.powered);
    if (frame > start + 3 && !charge) return;
    const u = sat(frame / start);
    const t = first && charge ? sat(f.charge || 1) : 0;
    const powered = f.powered;
    const fade = powered ? ramp(frame, 44, 34) : charge ? 1 : ramp(frame, start + 3, start);
    c.globalAlpha *= min(ramp(frame, 0, 3), fade);
    if (back) {
      if (frame < start) {
        if (!f.hero && !first) footprint(c, 100, 0, 334, 112, p, u);
        else lane(c, first, f.hero, u, p);
      } else if (charge) {
        light(c, 39, 0, 178 + 86 * t, 46, p.hot, .58);
      }
      return;
    }
    c.translate(...joint(f, 0, 56 + (f.hero ? 112 : 74) * u, -138 - 62 * u));
    if (f.hero) {
      light(c, 0, 0, 78, 72, p.hot, .64);
      if (first) {
        incision(c, 11, 2, -.98, 27 + 128 * u, 5, 2 + 1.7 * u, true, .95);
        if (charge && frame > start) {
          incision(c, 4, -14, 1.04, 141 * t, 4, 3.4, true, .92);
          for (let i = 0; i < 8; i++) {
            const x = 79 * frac(n(i) + frame / 12), y = 22 * signed(5 * i);
            shard(c, x, y, x + 48 * t, y - 4, 1.5, black, .93);
          }
        }
      } else {
        for (let i = -1; i < 2; i++) {
          incision(c, 9 * i, 12 * i, -.69, 86 * u + 12, 4, 2.3 + u, false);
        }
        if (f.variant === 'pursuit') incision(c, 0, 0, .61, 96 * u, 4, 2.8, false);
      }
      glint(c, 0, 0, 12 + 34 * u ** 2, p, -u * .5);
    } else if (first) {
      if (frame < start) blueCore(c, 7 + 28 * u, frame * .25);
      else {
        light(c, 0, 0, 61, 55, p.base, .91);
        glint(c, 0, 0, 19 + 21 * t, p, -.21);
      }
      if (charge && frame > start) spokes(c, 16, 144 * t, 121 * t, frame * .055, p, true);
    } else {
      const r = 5 + 19 * u;
      if (frame < start) redCore(c, r, -.19 * frame);
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + frame * .04;
        bolt(c, 0, 0, cos(a) * 113 * u, sin(a) * 80 * u, floor(frame) * 17 + i, p, 19);
      }
    }
  }

  // 正面护臂弧线随手移动，收招时立即消失。金色表示完美窗口或已拿到反击机会。
  function guard(c, f, p) {
    if (f._frame >= Duel.GUARD_FRAMES) return;
    const [x, y] = joint(f, 0, 94, -215);
    const ready = f._frame < Duel.PARRY_FRAMES || f.parry;
    const edge = ready ? gold : p;
    light(c, x, y + 33, 41, 115, edge.base, .39);
    cut(c, x + 7, y + 33, -PI / 2, 213, 39, ready ? 5 : 3.6, edge, .94);
    cut(c, x - 3, y + 33, -PI / 2, 157, 25, 1.3, silver, .9);
  }

  // 只在真实挡住攻击时从接触点向来拳方向溅出火星，不使用受创的斩网或黑闪。
  function block(c, b, u) {
    const p = b.perfect ? gold : silver;
    const size = b.perfect ? 112 : 68;
    const r = size * out(u), fade = 1 - u;
    glint(c, 0, 0, size * .75 * fade ** 2, p, -.23);
    cut(c, r * .24, 0, -PI / 2, size + r, 28, 6 * fade, p, fade);
    for (let i = 0; i < (b.perfect ? 15 : 7); i++) {
      const j = b.index + i * 3, a = signed(j) * 1.42;
      const d = r * (.54 + .92 * n(j + 1)), x = cos(a) * d, y = sin(a) * d;
      shard(c, x * .51, y * .51, x, y, 1.4 + 2.2 * n(j + 2), i % 2 ? p.hot : white, fade);
    }
  }

  function telegraph(c, f, back, game, bursts) {
    if (!['attack', 's1', 's2', 'ult', 'special', 'guard'].includes(f.state)) return;
    if (back && (f.state === 'attack' || f.state === 'guard')) return;
    c.save();
    c.translate(f.x, f.y - f.z);
    const scale = (back && f.state !== 'special') || f.variant === 'purple' ? 1 : 1 + (f.y - 607) * .00065;
    c.scale(f.face * scale, scale);
    const p = paletteFor(f, f.state), frame = f.t * 60;
    if (f.state === 'guard') {
      if (game.winner === null) guard(c, f, p);
    } else if (f.state === 'special') {
      specialCast(c, f, p, frame, back, game);
    } else if (f.variant === 'purple' && f.state === 's2') {
      joining(c, f, game, back, frame);
    } else if (f.state === 'ult') {
      if (frame < 24 && !back) {
        c.translate(...joint(f, 6, -20, -355));
        c.globalAlpha *= ramp(frame, 24, 13);
        light(c, 0, 0, 92, 91, p.base, .51);
        spokes(c, 22, 156, 140, frame / 14, p, true);
        glint(c, 0, 0, 16 + 31 * out(frame / 14), p, -.1, .4);
      }
    } else if (f.state === 'attack') {
      // 近身时拳路可能越过对方肩线。只在格挡已判定后，把这一拳的光痕截在护臂处。
      const stop = bursts.find(b => b.type === 'block' && b.target === f.id &&
        b.move === 'attack' && b.stage === f.stage);
      if (stop) {
        const x = (stop.x - f.x) * f.face / scale;
        c.beginPath();
        c.rect(-400, -560, 400 + x, 640);
        c.clip();
      }
      if (!f.hero && f.stage < 4 && game.effects.some(e => e.id === f.id && e.kind === 'well')) {
        c.globalAlpha *= .34;
      }
      strike(c, f, p, frame);
    } else {
      windup(c, f, p, frame, back);
    }
    c.restore();
  }

  // Impact accents are short-lived and separate from the actor animations.
  function impact(c, b, p, u) {
    const big = b.heavy;
    const count = big ? 25 : 14;
    const scale = b.variant === 'purple' ? .53 : b.move === 'ult' ? (big ? .81 : .53) :
      b.move === 's1' ? .6 : b.move === 'attack' ? (big ? .79 : .54) : 1.06;
    if (b.variant === 'purple') c.globalAlpha *= .71;
    const a = out(u * 1.28);
    c.scale(scale, scale);
    c.rotate(signed(b.index) * .56);
    if (u < .42) {
      const k = 1 - u / .42;
      light(c, 0, 0, 162, 130, p.base, .75 * k);
      c.beginPath();
      for (let i = 0; i < 26; i++) {
        const angle = TAU * i / 26;
        const r = (.25 + k * .75) * (i % 2 ? 21 : 44 + 62 * n(i + b.index));
        c.lineTo(cos(angle) * r, sin(angle) * r);
      }
      c.closePath();
      paint(c, p.hot, k);
      paint(c, p.base, k, 3);
      glint(c, 0, 0, k * 130, p, -.13, .73);
      light(c, 0, 0, k * 70, k * 65, white, k);
    }
    if (big && b.move === 'attack') {
      const r = 36 + a * 126;
      oval(c, 0, 0, r, r, p.light, .82 * (1 - u) ** 3, 7 - 6 * u, 0, .2, 5.53);
      cut(c, 36, -12, -.32, 405 * (.64 + a * .36), 18, 23 * (1 - u), p, (1 - u) ** 2);
    }
    for (let i = 0; i < count; i++) {
      const j = b.index + i * 6;
      const t = sat(u * (1 + n(j + 3) * .65));
      if (t === 1) continue;
      const angle = TAU * n(j);
      const d = (64 + n(j + 1) * 158) * (.26 + .74 * out(t));
      const l = d * (1 - (.35 + .57 * n(j + 2)) * (1 - t));
      const dx = cos(angle) + .24, dy = sin(angle), fall = t * t * 85;
      const w = (.9 + 4.8 * n(j + 4)) * (1 - t);
      shard(c, l * dx, l * dy + fall * .8, d * dx, d * dy + fall, w * 1.9, p.base, .76);
      shard(c, l * dx, l * dy + fall * .8, d * dx, d * dy + fall, w, i % 2 ? p.light : white);
    }
  }

  // M11 中黑线沿前臂、锁骨和肩口分叉。保留大片粗墨和少量猩红亮边。
  function inkBranch(c, angle, length, width, j, surge) {
    c.save();
    c.rotate(angle);
    const dy = length * (.028 + .037 * surge);
    const a = .16 * length, b = .43 * length, d = .71 * length;
    const ya = dy * signed(j), yb = dy * 2.5 * signed(j + 1), yd = dy * 2 * signed(j + 2);
    const w = width;
    c.beginPath();
    c.moveTo(0, -w * .54);
    c.lineTo(a, ya - w * .32);
    c.lineTo(.85 * a, ya - w * .67);
    c.lineTo(b, yb - w * .49);
    c.lineTo(.94 * b, yb - w * .91);
    c.lineTo(d, yd - w * .28);
    c.lineTo(.92 * d, yd - w * .65);
    c.lineTo(length, dy * .6);
    c.lineTo(d, yd + w * .39);
    c.lineTo(d * 1.04, yd + w * .1);
    c.lineTo(b * .87, yb + w * .52);
    c.lineTo(b, yb + w * .23);
    c.lineTo(a, ya + w * .68);
    c.lineTo(a * 1.18, ya + w * .27);
    c.lineTo(0, w * .36);
    c.closePath();
    paint(c, '#ff001e', .58, w * .66);
    paint(c, '#fa141f', .99, w * .24 + 2.4);
    paint(c, '#020103');
    line(c, a * 1.22, ya - w * .23, b * .83, yb - w * .21, '#ff4d40', .88, 1.22);
    const x = .76 * length, y = yd - .21 * length;
    c.beginPath();
    c.moveTo(b * .93, yb);
    c.lineTo(x - .17 * length, y - 3);
    c.lineTo(x - .21 * length, y + w * .24);
    c.lineTo(x + w, y - dy);
    c.lineTo(x - .13 * length, y + w * .33);
    c.lineTo(b + w * .45, yb + w * .29);
    paint(c, '#ff2633', .84, 3.3);
    paint(c, black);
    for (let i = 0; i < 7; i++) {
      const d = length * (.16 + n(j + i * 7) * .77);
      const h = (i % 2 ? -1 : 1) * (w * .42 + signed(j + i) * dy * 1.81);
      const size = .9 + w * .12 * n(j + i * 3);
      oval(c, d, h, size * 1.54, size, black, .95, 0, signed(i + 11));
    }
    c.restore();
  }

  function blackFlash(c, b, u, back = false) {
    const expand = out(u * 3.3), fade = ramp(u, .94, .19);
    const phase = b.index + floor(u * 8) * 13;
    c.globalAlpha *= fade;
    if (back) {
      light(c, 0, 0, 309, 247, '#170413', .97);
      light(c, 0, 0, 181, 163, '#ff0017', .98);
    }
    // 枝干向击打方向延伸，不在接触点周围等角度轮转。
    for (const [angle, size, w, j] of blackBranches) {
      if ((angle < 0 || angle > 2.5) !== back) continue;
      const len = size * (.79 + .24 * expand);
      inkBranch(c, angle + signed(phase + j) * .073 * expand, len,
        w * (1 - u * .88), j + b.index, expand);
    }
    if (back) return;
    for (let i = 0; i < 24; i++) {
      const j = b.index + i * 6;
      const dx = .31 + cos(TAU * n(j)), dy = sin(TAU * n(j)) * .96;
      const d = (46 + 191 * n(j + 2)) * (.76 + out(u) * .59);
      const span = d - 6 - 63 * n(j + 1);
      shard(c, dx * span, dy * span, dx * d, dy * d, (1 + 4 * n(j + 3)) * fade,
        i % 5 ? black : '#ff1b2b');
    }
    const k = ramp(u, .52, .04);
    if (k > 0) {
      c.beginPath();
      for (let i = 0; i < 48; i++) {
        const a = TAU * i / 48, r = k * (i % 2 ? 16 : 22 + n(phase + i) * 31);
        c.lineTo(cos(a) * r, sin(a) * r * .64);
      }
      c.closePath();
      paint(c, '#ff1228', .84, 2.8);
      paint(c, '#010104');
      brush(c, 163 * k, 3, 5 * k, '#ff1026', 1);
      glint(c, 0, 0, 18 * k, crimson, -.29);
    }
  }
  const blackBranches = [
    [-.48, 335, 21, 84], [.08, 228, 11, 22], [.93, 273, 19, 198],
    [1.84, 135, 8, 72], [2.57, 258, 19, 120], [-2.83, 147, 12, 164]
  ];

  // Only play the collision after the illustrated freeze; both fighters are
  // visible through the gaps in the broken barrier.
  function collision(c, b, u) {
    const spread = out(u), fade = (1 - u) ** 1.3;
    c.save();
    c.translate(0, -b.z);
    c.globalAlpha *= fade;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      const p = side === b.blueSide ? voidBlue : colors[1];
      const r = 73 + 477 * spread;
      light(c, 142 * spread, 0, 286, 290, p.base, .63);
      oval(c, 0, 0, r, r * .55, p.hot, .87, 9 * fade, -.07, -1.48, 1.48);
      oval(c, 0, 0, r + 14, r * .55 + 7, p.light, .93, 1.9, -.07, -1.48, 1.48);
      for (let i = 0; i < 26; i++) {
        const j = i * 5 + (side > 0 ? 42 : 107);
        const a = signed(j) * 1.46, dx = cos(a), dy = sin(a);
        const d = (87 + n(j + 3) * 462) * (.19 + spread * .87);
        const x = dx * d, y = dy * d * .69;
        shard(c, x * .5, y * .5, x * 1.31, y * 1.31, 2 + 6 * n(j + 1), p.hot);
        const angle = j + u * 8;
        const size = 6 + 22 * n(j + 2);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + size * sin(angle), y + size * cos(angle));
        c.lineTo(x + size * cos(angle) * .56, y - size * sin(angle) * .56);
        c.closePath();
        paint(c, i % 2 ? p.ink : p.light, .95);
        paint(c, p.light, .9, 1.4);
      }
      c.restore();
    }
    // M09 的乌黑薄片，沿碎开的边缘翻转飞落。
    for (let i = 0; i < 24; i++) {
      const j = 186 + 9 * i, side = i % 2 ? 1 : -1;
      const dir = signed(j + 1);
      const dx = side * (.21 + n(j)) * (122 + 537 * spread);
      const dy = dir * (55 + 328 * spread) + u * u * 264;
      const w = 4 + 24 * n(j + 4);
      c.save();
      c.translate(dx, dy);
      c.rotate(u * (4 + 6 * n(j + 2)) + j);
      c.beginPath();
      c.moveTo(-w * 1.5, 0); c.lineTo(.38 * w, -.66 * w);
      c.lineTo(w * 1.46, -.23 * w); c.lineTo(-w * .23, .61 * w); c.closePath();
      paint(c, '#04020b', .99);
      paint(c, '#fff5fa', .93, 1.85);
      c.restore();
    }
    const phase = floor(u * 9);
    bolt(c, -37, -358, 28, 271, phase + 7, violet, 58, 6);
    glint(c, 0, 0, 271 * fade, violet, -.06, 1.45);
    c.restore();
  }

  function teleport(c, b, p, u) {
    const dx = b.fromX - b.x, dy = b.fromY - b.y - (b.fromZ || 0);
    const distance = hypot(dx, dy);
    const falloff = (1 - u) ** 2;
    c.save();
    c.translate(0, -140);
    c.rotate(atan2(-dy, -dx));
    if (distance > 40) {
      c.globalAlpha *= falloff;
      light(c, -distance * .5, 0, distance * .72, 112, p.base, .59);
      trail(c, 26, distance * .92, 100, u * 1.3, p);
      cut(c, -distance * .5, 0, 0, distance, 12, 15, p, .96);
    }
    c.restore();
    c.globalAlpha *= 1 - u;
    for (const dir of [0, 1]) {
      const x = dx * dir, y = dy * dir;
      const r = 15 + 70 * (dir ? out(u) : 1 - out(u));
      const col = dir ? p.base : p.light;
      oval(c, x, y, r * 1.8, r * .34, col, .64, 4 * (1 - u));
      light(c, x, y - 128, 75, 215, p.hot, falloff * .75);
      for (let i = 0; i < 12; i++) {
        const j = i * 3 + b.index, sx = x + signed(j) * r;
        const sy = y - 220 * frac(n(j + 1) + u);
        shard(c, sx, sy + 16, sx + 21, sy - 64 - 116 * n(j + 2), 4 * (1 - u), col, .76);
      }
      glint(c, x, y - 140, 76 * falloff, p, -.18);
    }
  }

  function rubble(c, index, u, width, height, count, p) {
    for (let i = 0; i < count; i++) {
      const j = index + i * 6;
      const t = sat(u * (1 + .4 * n(j + 2)));
      const x = signed(j) * width * (.1 + .9 * out(t));
      const y = -4 * height * t * (1 - t) * (.18 + .82 * n(j + 1)) + signed(j + 3) * 22;
      const s = (1 - t ** 2) * (3 + n(j + 4) * 8);
      if (s < .5) continue;
      c.beginPath();
      c.moveTo(x - s, y);
      c.lineTo(x + s * signed(j + 5), y - s);
      c.lineTo(x + s, y - s * .24);
      c.lineTo(x + s * .23, y + s * .78);
      c.closePath();
      paint(c, '#1c1b28', .97);
      paint(c, p.hot, .78, 1.15);
    }
  }

  function landing(c, b, p, u) {
    const r = out(u) * 175;
    c.globalAlpha *= 1 - u;
    oval(c, 0, 0, r, r * .19, '#ffe9c9', .6, 6 * (1 - u));
    for (let i = 0; i < 8; i++) {
      const j = b.index + i * 3;
      const x = signed(j) * r;
      light(c, x, -26 * out(u) * n(j + 1), 63, 25 + 21 * n(j + 2), '#c8bdad', .52);
    }
    rubble(c, b.index, u, 205, 93, 14, p);
  }

  // 吸引球抵达前先牵起目标脚下尘土。连续按住的强化发生在飞行中或落地后。
  function well(c, f, p, frame, back) {
    if (f.variant === 'purple') return;
    const time = frame - 60 * f.travel;
    const powered = !!f.powered, last = powered ? 50 : 34;
    const life = (f.duration - f.travel) * 60;
    const fade = ramp(time, life, last + 1);
    const flying = time < 0;
    const k = out(time / 6);
    const beat = time >= last ? time - last : time % 8;
    const pulse = flying ? 0 : (1 - sat(beat / 8)) ** 3;
    const radius = (35 + (powered ? 24 : 0) + 24 * k + 9 * pulse) * fade;
    const turn = f.t * (powered ? 9.4 : 6.9);
    const tx = Number.isFinite(f.tx) ? (f.tx - f.x) * f.face : 0;
    const ty = Number.isFinite(f.ty) ? f.ty - f.y : 0;
    c.globalAlpha *= fade;
    if (back) {
      footprint(c, tx, ty, f.rx, f.ry, p, flying ? .24 + .6 * sat(f.t / f.travel) : 1, 5);
      light(c, 0, 0, f.rx * .92, f.ry * .77, p.hot, .56);
    }
    if (time > -6) {
      c.save();
      c.translate(tx, ty);
      c.globalAlpha *= ramp(time, -6, 1);
      pull(c, f, time + 6, f.rx, f.ry, powered, back);
      c.restore();
    }
    if (flying && frame < 6) {
      const [x, y] = release(f, 's1');
      const k = 1 - out(frame / min(6, 60 * f.travel));
      c.translate((x - 114) * k, (y + f.z) * k);
    }
    c.translate(0, -f.z);
    if (back) {
      if (flying) {
        const tail = min(225, hypot(f.x - f.sx, f.y - f.sy) + 6);
        light(c, -tail * .33, 0, tail, radius * 2.18, p.base, .92);
        for (let i = 0; i < 7; i++) {
          const sy = (i / 3 - 1) * radius * .89;
          cut(c, -tail * .54, sy, -.15, tail * (1 + .35 * n(i)),
            15 * sin(turn * 2 + i), 2 + 6 * n(i * 7), p, .68);
        }
      }
      light(c, 0, 0, 3.4 * radius, 3.3 * radius, p.base, .81);
      blueCore(c, radius, turn);
      return;
    }
    if (!flying) {
      // 前景只有切线和短弧，不把受击者包进不透明的球内。
      const outer = f.rx * (.85 + .12 * pulse);
      for (let i = 0; i < (powered ? 8 : 5); i++) {
        const a = turn * .87 + i * 2.398;
        const r = outer * (.59 + .42 * n(i + 6));
        const sourceX = cos(a) * r, sourceY = sin(a) * .86 * r;
        const x = cos(a + 1.82) * radius * .55, y = sin(a + 1.82) * radius * .52;
        c.beginPath();
        c.moveTo(sourceX, sourceY);
        c.quadraticCurveTo(.47 * sourceX - .71 * sourceY, .61 * sourceX + .39 * sourceY, x, y);
        c.quadraticCurveTo(.58 * sourceX - .61 * sourceY, .49 * sourceX + .5 * sourceY, sourceX, sourceY);
        paint(c, i % 2 ? '#22f8ff' : '#208fff', .51 + .29 * n(i * 13));
        paint(c, '#cbffff', .76, 1.5);
        if (i % 2 === 0) {
          bolt(c, sourceX * .85, sourceY * .85, x, y, floor(frame / 2) * 13 + i * 20,
            p, 9 + pulse * 14, powered ? 2.25 : 1.48);
        }
      }
      if (time >= last - 1) glint(c, 0, 0, 171 * out((time - last + 1) / 4), p, -.12, .37);
    }
    for (let i = 0; i < 21; i++) {
      const a = n(4 * i + 41) * TAU + turn, d = (1.07 + .73 * n(i)) * radius;
      const x = d * cos(a), y = d * sin(a);
      shard(c, x + 13 * sin(a), y - 13 * cos(a), x, y, 1.2 + n(i + 91) * 2.41, i % 3 ? p.hot : white);
    }
  }

  function burst(c, f, p, frame, back) {
    if (f.variant === 'purple') return purple(c, f, p, frame, back);
    const t = sat(frame / 22), blast = out((frame - .6) / 6);
    const r = f.rx * (.1 + .9 * blast) * (1 + .12 * ramp(frame, 10, 22));
    c.globalAlpha *= ramp(t, 1, .42);
    if (back) {
      footprint(c, 0, 0, r, r * f.ry / f.rx, p, .91, 71);
      rubble(c, 231, t, 355, 154, 26, p);
    }
    const [hx, hy] = release(f, 's2');
    const coreX = hx - 100, coreY = hy + f.z;
    // 指尖红核在出掌动作结束时才消散，压力锋逐步扩到整片判定区。
    const move = out(frame / 6);
    c.translate(coreX * (1 - move), coreY * (1 - move) - f.z);
    const phase = -2.28 - frame * .18;
    if (back) {
      light(c, 0, 0, r * 1.31, r * .82, '#ec0028', .93);
      light(c, 0, 0, r * .97, r * .39, '#fff2d4', .72);
      c.save();
      c.translate(coreX * move, coreY * move);
      redStreams(c, 110 + (r - 107) * blast, phase, 1 - t * .72);
      c.restore();
      for (let i = 0; i < 33; i++) {
        const a = n(i * 5 + 27) * TAU;
        const d = r * (.79 + .41 * n(i * 5 + 26));
        const x = d * cos(a), y = d * sin(a) * .68;
        const k = n(i * 5 + 24) * .32 + .17 + .27 * t;
        shard(c, x * k, y * k, x, y, 3 + 14 * n(19 + i * 2), '#f8163e', .8 * blast);
        shard(c, x * k, y * k, x, y, 2 + 5 * n(19 + i * 2), '#fff9e9', .92 * blast);
      }
      return;
    }
    if (frame > 1) {
      // 推力先冲向正前方，再从两侧撕开赤白的压力锋。
      for (const dir of [-1, 1]) {
        c.save();
        c.scale(dir, 1);
        const y = dir * -.065 * r;
        const w = (dir < 0 ? 8 : 13) * (1 - t);
        cut(c, r * 1.05, y, -1.42, r * 1.23, r * .19, w, p);
        cut(c, r * .95, y + 44, -1.53, r * .85, r * .11, w * .31, p);
        for (let i = 0; i < 2; i++) {
          const d = i ? .38 : -.44;
          bolt(c, r * .15, d * r * .4, r * (.88 + .11 * dir), d * r,
            211 * dir + floor(frame / 2) * 13 + i, p, 39, 1.9);
        }
        c.restore();
      }
      spokes(c, 21, r * 1.16, r * .76, t * 1.34, p, false, 1.08, 86);
    }
    const core = (23 + 14 * blast) * ramp(frame, 10, 4);
    c.translate(coreX * move, coreY * move);
    redCore(c, core, phase, false);
    if (core > 0) light(c, 0, core * .15, core * .72, core * .55, '#ff4105', .82);
  }

  // M12 的白炽冲击面，边缘被深色排线切断。排线和碎光只烘一次。
  let shock;
  function shockFace() {
    if (shock) return shock;
    shock = surface(720, 720);
    const g = shock.getContext('2d');
    g.translate(360, 360);
    const flash = g.createRadialGradient(0, 0, 5, 0, 0, 337);
    flash.addColorStop(0, '#ffffff');
    flash.addColorStop(.3, '#fff6ff');
    flash.addColorStop(.66, '#f5d4ffec');
    flash.addColorStop(.79, '#bf65ffdf');
    flash.addColorStop(.855, '#6713fbc0');
    flash.addColorStop(1, '#9326fc00');
    oval(g, 0, 0, 338, 338, flash);
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16;
      oval(g, 0, 0, 253, 253, '#220732', .88, 12 + signed(i + 42) * 3, 0, a, a + .4);
      oval(g, 0, 0, 263, 263, '#ffffff', .95, 3, 0, a + .02, a + .38);
    }
    for (let i = 0; i < 696; i++) {
      const j = i * 11;
      const a = n(j) * TAU;
      const dx = cos(a), dy = sin(a);
      const d = 194 + n(j + 1) * 65, h = 259 + 93 * n(j + 2);
      const w = .35 + 2.98 * (n(j + 3) ** 4);
      shard(g, dx * d, dy * d, dx * h, dy * h, w, i % 4 ? white : '#30062c', .9);
      if (i % 3 === 0) {
        const r = d * (.19 + .69 * n(j + 4));
        shard(g, dx * r, dy * r, dx * d, dy * d, w * .76, i % 2 ? '#7c21cb' : '#fffcff', .69);
      }
    }
    return shock;
  }

  function purple(c, f, p, frame, back) {
    const advance = sat(frame / 3), t = ramp(frame, 3, 22);
    const [hx, hy] = release(f, 's2');
    const from = ((f.sx ?? f.x) - f.x) * f.face + hx;
    const sy = (f.sy ?? f.y) - f.y + hy + f.z;
    const x = .55 * from * (1 - advance), y = (.5 * sy - 28) * (1 - advance);
    const glow = ramp(frame, 12, 4);
    c.globalAlpha *= ramp(t, 1, .53);
    if (back) {
      footprint(c, 0, 0, f.rx, f.ry, p, .9, 98);
      if (frame >= 3) rubble(c, 47, t, f.rx * 1.15, 229, 37, p);
    }
    c.translate(0, -f.z);
    if (frame >= 2 && back) {
      const radius = 138 + (f.rx - 132) * out((frame - 2) / 9);
      const a = radius * 1.355;
      light(c, 0, 0, a * 1.24, a, p.dark, .92);
      c.save();
      c.globalAlpha *= ramp(frame, 22, 9);
      c.drawImage(shockFace(), -a, -a * .84, a * 2, a * 1.55);
      c.restore();
      for (let i = 0; i < 19; i++) {
        const j = i * 13;
        const angle = TAU * n(j + 3);
        const d = (.83 + n(j + 4) * .51) * radius;
        const dx = cos(angle) * d, dy = sin(angle) * d * .76;
        shard(c, dx * .43, dy * .43, dx * 1.12, dy * 1.12, 8 * n(j + 2), p.light, .91);
        chunk(c, dx, dy + t * t * 166, 4 + 11 * n(j + 5), angle - t * 7, p);
      }
    }
    if (glow > 0) {
      c.save();
      c.translate(from, sy);
      c.rotate(atan2(y - sy, x - from));
      const len = hypot(x - from, y - sy);
      const phase = .26 * frame;
      const strength = .48 + advance * .52;
      const h = min(41, len * .096) * strength * glow;
      if (back) {
        light(c, len * .5, 0, len * .74, 39 + h * 1.45, p.base, .66 * glow);
        filament(c, 0, 0, len, 0, h * .19, phase, 16 * glow, p, .86);
        for (let i = 0; i < 2; i++) {
          const color = i ? crimson : colors[0];
          const a = phase + PI * i;
          filament(c, 0, 0, len, 0, h, a, 8.3 * glow, color, .96);
          filament(c, 0, 0, len, 0, h * 1.33, a + .27, 2.7 * glow, color, .76);
        }
      } else {
        filament(c, 0, 0, len, 0, h * .17, phase, 3.1 * glow, p, .97);
        light(c, 0, 0, 46, 38, violet.hot, .74 * glow);
        glint(c, 0, 0, 28 * glow, violet, -.04, .63);
      }
      c.restore();
    }
    if (!back) {
      if (frame < 3) {
        c.translate(x, y);
        violetCore(c, 55 + 35 * advance, frame * .53 + 4.8);
      } else {
        const a = ramp(frame, 16, 3);
        light(c, 0, 0, 534, 18, p.hot, .86 * a);
        cut(c, 68, 1, -.037, 983, 2, 4.6 * a, p, a * .9);
        spokes(c, 21, f.rx * 1.15, 312, t, p, false, 1.38);
        glint(c, 0, 0, 154 * glow, p, -.05, .49);
      }
    }
  }

  // 解：几乎平直的薄刃。冷白切边和透明切面随长度变化，飞行中不增加爪痕。
  function slash(c, f, p, frame, back) {
    const volley = f.volley || 0;
    const angle = [-1.13, 1.01, -.82][volley] + .021 * sin(f.t * 16);
    const len = volley ? 292 : 347;
    c.globalAlpha *= min(ramp(frame, -2, 1), ramp(frame, 48, 43));
    if (back) {
      light(c, -44, 0, 187, 38, p.hot, .45);
      shard(c, -239, 10, 31, -4, 3, black);
      shard(c, -236, 8, 29, -5, 1.2, white);
      for (let i = 0; i < 9; i++) {
        const u = frac(n(i * 7) + f.t * 4), x = 16 - u * 232;
        const y = -4 * u * (1 - u) * (14 + n(i * 7 + 4) * 62);
        chunk(c, x, y, 2 + 4.5 * n(i + 1), u * 8, p, 1 - u);
      }
    }
    c.translate(0, -f.z);
    if (frame < 4) {
      const [x, y] = release(f, 's1');
      const k = 1 - out(frame / 4);
      c.translate((x - 130) * k, (y + f.z + [0, 42, -42][volley]) * k);
    }
    if (back) {
      light(c, 0, -4, 117, 195, p.light, .43);
      c.beginPath();
      const half = len * .48, dx = cos(angle) * half, dy = sin(angle) * half;
      c.moveTo(-dx, -dy);c.lineTo(dx, dy);
      c.lineTo(dx - 173, dy * .64);c.lineTo(-dx - 159, -dy * .7);
      const g = c.createLinearGradient(-153, 0, 28, 0);
      g.addColorStop(0, '#efffff00');
      g.addColorStop(.78, '#d0e9ff44');
      g.addColorStop(.96, '#fffefa93');
      g.addColorStop(1, '#fffefa1b');
      paint(c, g);
      for (let i = 0; i < 13; i++) {
        const u = frac(n(i * 5) + f.t * 4);
        const pos = signed(77 + i * 5) * half, x = pos * cos(angle) - u * 104, y = pos * sin(angle);
        shard(c, x - 184 * n(i + 11), y + 2, x, y, 1.1 + n(i * 3), i % 3 ? p.light : black, 1 - u);
      }
      return;
    }
    incision(c, 7, 0, angle, len, 12, volley ? 4.2 : 6.6, true);
    c.rotate(angle);
    const tip = signed(91 + volley) * 91 + sin(f.t * 12) * 43;
    glint(c, tip, 0, 49, p, .04, .44);
    for (let i = 0; i < 6; i++) {
      const at = signed(i * 11) * len * .47;
      shard(c, at - 59, -12 + i * 6, at + 35, -16 + i * 6, 1.19, i % 2 ? black : white, .92);
    }
  }

  // 捌：突进时只给手掌一道细刃，斩击矩阵由真正的 hit 事件在接触点生成。
  function rush(c, f, p, frame, back, game) {
    const t = sat(frame / 29);
    const pursuit = f.variant === 'pursuit';
    c.globalAlpha *= ramp(frame, 29, 22);
    if (back) {
      light(c, -55, 0, 258, 68, p.base, .54);
      if (!f.contact) rubble(c, 498, t, 164, 73, 12, p);
      c.translate(0, -f.z);
      light(c, 0, 0, 140, 133, p.base, .66);
      if (frame < 20) {
        const len = pursuit ? 474 : 276;
        trail(c, 21, len, 94, 4.8 * f.t, p);
        for (let i = -2; i <= 2; i++) {
          const y = 39 * i - 31;
          shard(c, -len - i * 32, y, 6, y * .64, 2 + n(i) * 3.4, i % 2 ? p.hot : black, .82);
        }
      }
      return;
    }
    const caster = game.fighters[f.id];
    const [x, y] = joint(caster, 0, 115, -181);
    const depth = 1 + (caster.y - 607) * .00065;
    c.translate((caster.x - f.x) * f.face + x * depth, y * depth - caster.z);
    if (f.contact) {
      light(c, 0, 0, 101, 116, '#f40720', .39);
    } else if (frame < 23) {
      const a = -.47 + .32 * sin(frame * .56);
      incision(c, 8, -4, a, 141, 6, 4, false);
      if (pursuit) incision(c, -19, 10, a, 126, 4, 2.5, true);
      glint(c, 2, -4, 37, p, a);
    }
  }

  function sliced(c, b, u) {
    const w = (1 - u) ** 1.4;
    const angle = [-.77, .68, -.52][b.volley || 0];
    const len = 211 + 233 * out(u * 2.1);
    c.globalAlpha *= w;
    c.rotate(angle);
    light(c, 0, 0, 159, 78, silver.hot, .54);
    brush(c, len, 5, 14, black, .9);
    brush(c, len * 1.08, 4, 7.5, white, 1, -2);
    brush(c, len * .86, 4, 1.8, white, .96, 11);
    glint(c, len * (out(u * 2.4) - .43), 0, 74 * w, silver, 0, .52);
    for (let i = 0; i < 22; i++) {
      const x = signed(b.index + i) * len * .42;
      const y = signed(b.index + 4 * i) * (21 + 76 * out(u));
      shard(c, x, y * .8, x + 29 * n(i), y, 1.9, i % 3 ? black : white);
    }
  }

  function cleave(c, b, u) {
    const heavy = b.heavy, pursuit = b.variant === 'pursuit';
    const strength = ramp(u, 1, .36);
    const turn = pursuit ? -.43 : -.24;
    const size = heavy ? 42 : pursuit ? 31 : 38;
    const cols = pursuit ? 3 : 2;
    const span = size * cols * (heavy ? 1.67 : 1.12);
    const reach = .76 + .24 * out(u * 3);
    c.globalAlpha *= strength;
    c.rotate(turn);
    light(c, 0, 0, span * 1.26, span * 1.22, '#f60016', .39);
    // 每一击在上一击的切口上加深。末击才把交线向外震开。
    for (let axis = 0; axis < 2; axis++) {
      c.rotate(PI * .5);
      const amount = sat((b.stage - 1 + .7 * axis + out(u * 4)) * .92 + .27);
      const width = (heavy ? 5.2 : 3.1) * (1 - .45 * u);
      for (let i = -cols; i <= cols; i++) {
        const y = i * size * (heavy ? 1 + u : 1);
        const x = span * reach * (1.43 - .5 * (i / cols) ** 2);
        const tilt = signed(i + axis * 7) * 2;
        const h = width * (1 - .36 * Math.abs(i / cols));
        brush(c, x * 2, tilt, h * 2.72, '#ff0b27', amount, y);
        brush(c, x * 2.16, tilt, h * 1.62, black, amount, y);
        brush(c, x * 2.24, tilt, max(1.4, h * .6), '#fffadf', amount, y - h * .64);
      }
    }
    if (heavy) {
      incision(c, 0, 0, -.44, 471 * reach, 3, 10 * strength, true);
      spokes(c, 23, 254, 226, u, colors[1], false, 1.2, b.index);
      glint(c, 0, 0, 88 * strength, colors[1], -.2);
    } else {
      glint(c, -size * (b.stage % 3 - 1), size * .9, 46 * strength, colors[1], .1);
    }
  }

  // 领域背景只准备一次，场地取自 C01 的御厨子一侧。
  const fields = new Map();
  function makeField(hero, shrine) {
    const img = surface(896, 524);
    const g = img.getContext('2d');
    g.fillStyle = hero ? '#230311' : '#02091c';
    g.fillRect(0, 0, 896, 524);
    if (hero) {
      light(g, 470, 221, 559, 270, '#de0416', .94);
      light(g, 435, 348, 542, 128, '#ff1f38', .64);
      for (let i = 0; i < 84; i++) {
        const j = i * 7;
        const x = 448 + 488 * signed(j), y = 218 + 224 * signed(j + 1);
        light(g, x, y, 41 + 83 * n(j + 2), 30 + 47 * n(j + 3), i % 3 ? '#90041a' : '#ff3548', .2);
      }
      // C01 右侧完整保留龛门、牙齿和两侧角饰。仅羽化边缘，原图的高光不盖红色蒙层。
      if (shrine?.width && shrine?.height) {
        const icon = surface(448, 398), h = icon.getContext('2d');
        h.drawImage(shrine, shrine.width * .446, 0, shrine.width * .554, shrine.height, 0, 0, 448, 398);
        h.globalCompositeOperation = 'destination-in';
        for (const [x, y] of [[448, 0], [0, 398]]) {
          const fade = h.createLinearGradient(0, 0, x, y);
          fade.addColorStop(0, '#0000'); fade.addColorStop(.1, '#000');
          fade.addColorStop(.86, '#000'); fade.addColorStop(1, '#0000');
          h.fillStyle = fade; h.fillRect(0, 0, 448, 398);
        }
        g.drawImage(icon, 208, 77);
      }
      // M06 的黑色压线从边缘指向屋脊，避开正中的龛门。
      for (let i = 0; i < 105; i++) {
        const x = (i % 2 ? -1 : 1) * (240 + 267 * n(i + 181));
        const y = signed(i + 67) * 243 + 129;
        const reach = n(i + 217) * .36 + .06;
        const target = 448 + x * (1 - reach);
        const depth = y + (222 - y) * reach;
        shard(g, 448 + x, y, target, depth, 1 + n(i + 33) ** 2 * 14, black, .87);
        line(g, 448 + x, y + 9, target - 21 * Math.sign(x), depth + 9, black, .67, 1.2);
      }
      light(g, 450, 391, 453, 37, '#ff3026', .85);
    } else {
      light(g, 322, 130, 458, 218, '#043c82', .72);
      light(g, 577, 344, 491, 168, '#09648f', .72);
      light(g, 419, 397, 531, 43, '#019acb', .63);
      // C01 左侧的冷色星云，主要密度来自固定噪声团，避免逐帧绘制大量圆点。
      for (let i = 0; i < 260; i++) {
        const j = i * 13;
        const x = 896 * n(j), y = 233 - x * .25 + sin(x * .009) * 35 + signed(j + 1) * 58;
        const s = 6 + 28 * n(j + 2);
        light(g, x, y, s * 1.34, s, i % 4 ? '#118eff' : '#ddffff', .25 + .45 * n(j + 3));
        for (let h = 0; h < 10; h++) {
          const size = .53 + 1.72 * n(h + j) ** 4;
          const px = x + signed(j + h * 11) * s, py = y + signed(j + h * 3) * s;
          oval(g, px, py, size, size * .91, h % 3 ? '#e3fdffaf' : '#69ccffff', .86);
        }
      }
      for (let i = 0; i < 780; i++) {
        const j = i * 11;
        const x = n(j) * 896;
        const y = i % 3 === 1 ? 107 + .21 * x + 59 * signed(j + 4) : n(j + 1) * 524;
        const s = .42 + 1.56 * n(j + 2) ** 3;
        g.globalAlpha = .28 + .71 * n(j + 3);
        g.fillStyle = i % 4 ? white : '#46dbff';
        g.fillRect(x, y, s, s);
        if (i % 19 === 0) light(g, x, y, 19, 17, '#65bcff', .64);
      }
      g.globalAlpha = 1;
    }
    const fade = g.createLinearGradient(0, 0, 0, 524);
    fade.addColorStop(0, '#0000'); fade.addColorStop(.14, '#000');
    fade.addColorStop(.72, '#000'); fade.addColorStop(1, '#0000');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade; g.fillRect(0, 0, 896, 524);
    return img;
  }

  function atmosphere(c, f) {
    const source = f.hero ? root.ShukuArt?.get?.('C01') : null;
    const shrine = source?.width && source?.height ? source : null;
    let slot = fields.get(f.hero);
    if (!slot || slot.shrine !== shrine) {
      slot = { shrine, img: makeField(f.hero, shrine) };
      fields.set(f.hero, slot);
    }
    c.save();
    const t = f.t * 60;
    c.imageSmoothingEnabled = false;
    c.globalAlpha *= ramp(t, 66, 54) * (.64 + .34 * out(t / 9));
    const size = f.hero ? .97 + .06 * out(t / 39) : 1 + .05 * sat(t / 56);
    c.translate(800, 448 + (f.hero ? 122 * (1 - out(t / 14)) : 0));
    c.scale(size, size);
    c.drawImage(slot.img, -896, -524, 1792, 1048);
    c.restore();
  }

  // A fourteen-frame warning precedes the first domain tick.
  function ultimate(c, f, p, frame, back) {
    const blue = f.hero === 0, charge = out(frame / 14);
    const last = blue ? 50 : 52;
    c.globalAlpha *= ramp(frame, 66, last + 3);
    if (back) {
      if (blue) footprint(c, 0, 0, f.rx, f.ry, p, ramp(frame, 22, 8) * .87, 83);
      else shrineFloor(c, f, p, frame);
    }
    if (frame < 14) {
      c.translate(0, -f.z);
      if (!back) {
        spokes(c, 34, f.rx, f.ry * 2, f.t * 2.7, p, true);
        glint(c, 0, -16, 8 + charge * 45, p, -.3, .96);
        if (blue) {
          const radius = 55 + 190 * (1 - charge);
          airHalo(c, 0, -16, radius, radius, 0, frame / 3, p, 3);
        } else {
          for (const dir of [-1, 1]) {
            incision(c, dir * (1 - charge) * 224, -16, dir * .54, 390, 5, 5, false, .88);
          }
        }
      }
      return;
    }
    const impact = ramp(frame, last, 66);
    if (blue) nova(c, f, p, frame, back, impact);
    else storm(c, f, p, frame, back, impact);
  }

  // White streams bend around the dark center, then accelerate outward.
  function nova(c, f, p, frame, back, end) {
    const t = frame / 60, pulse = (1 - frac((frame - 14) / 6)) ** 3;
    const r = 126 + 13 * pulse, z = f.z + 95;
    if (back && frame >= 50) rubble(c, 294, end, f.rx * 1.19, 231, 39, p);
    c.translate(0, -z);
    if (frame < 50) {
      if (back) {
        const tilt = -.088 + .089 * sin(t * 4.4);
        c.save();
        c.rotate(tilt);
        light(c, 0, 0, 410, 286, '#009bdf', .88);
        light(c, 0, 0, 841, 83, '#e6fcff', .8);
        for (const d of [-1, 1]) {
          c.save(); c.scale(d, 1);
          for (let j = 0; j < 9; j++) {
            const y = 81 * signed(j + 71) + 15 * sin(j * 5 + 6 * t);
            const w = n(j + 43) * 31 + 2;
            c.beginPath(); c.moveTo(0, -46);
            c.bezierCurveTo(247, y * .57, 352, y * .61, 959, y * 2.39);
            c.bezierCurveTo(352, y * .61 + w, 247, y * .57 + w, 0, -21);
            paint(c, j % 3 ? p.light : white, .34 + .44 * n(j + 32));
          }
          c.restore();
        }
        oval(c, 0, 0, r, r, '#010410', 1);
        light(c, 0, r * .52, r * .84, r * .52, '#050e36', .93);
        oval(c, 0, 0, r, r, '#aef8ff', .83, 5.4, 0, -.33, 5.01);
        oval(c, 0, 0, r, r, white, .99, 2.5);
        for (let i = 0; i < 14; i++) {
          const a = n(i) * TAU + t * .16;
          const d = r * (1.01 + .121 * n(i + 57));
          oval(c, 0, 0, d, d, i % 2 ? p.light : p.hot, .83, 2.45 * n(i + 83) + .6, 0, a, a + .12 + n(i + 13));
        }
        for (let i = 0; i < 4; i++) {
          const a = i * PI / 2 + 2.9 * t;
          const x = r * cos(a), y = r * sin(a);
          glint(c, x, y, 25 + 27 * n(i), p, .08);
        }
        c.restore();
        spokes(c, 76, 861, 449, t * 1.69, p, true, 1.03);
      } else {
        spokes(c, 34, 462, 338, t * 2.35, p, true, 1.08, 72);
        for (let i = 0; i < 3; i++) {
          const q = frac(i / 3 + t * 1.6);
          const dy = 125 + sin(q * PI) * 53;
          oval(c, 0, dy, 239 + 66 * q, 43 + 16 * q, p.light, .68 * sin(PI * q), 2, -.13, .38, 2.89);
        }
      }
    } else if (back) {
      const wave = 192 + 493 * out(end);
      light(c, 0, 0, wave * 1.36, wave * .72, p.hot, .9);
      light(c, 0, 0, wave * 1.11, 84, white, .89);
      const core = 120 * (1 - out(end * 1.51));
      oval(c, 0, 0, core, core, '#010617', 1);
      for (let i = 0; i < 42; i++) {
        const j = 27 + i * 11;
        const a = n(j) * TAU;
        const x = cos(a) * wave, y = sin(a) * wave * .59;
        const k = .72 + n(j + 1) * .76;
        const width = (1 + 18 * n(j + 2)) * (1 - end);
        const d = (.17 + .31 * n(j + 3)) * (1 + end);
        shard(c, x * d, y * d, x * k, y * k, width, p.base);
        shard(c, x * d, y * d, x * k, y * k, width * .74, p.light);
      }
      for (let i = 0; i < 7; i++) {
        const dir = i % 2 ? -1 : 1;
        const y = dir * wave * (.048 + .12 * n(i + 6));
        cut(c, 0, y, signed(6 * i) * .086, 2.5 * wave, y * .97, 1 + 6 * n(8 * i), p, .79);
      }
    } else {
      glint(c, 0, 0, 355 * (1 - end) ** 2, p, -.07, .46);
      spokes(c, 54, 876, 458, end * 1.1, p, false, 1.83, 52);
    }
  }

  // M07 俯瞰的碎片沿垂直方向被抬离地面。刀网贴着透视地坪，给神龛让出轮廓。
  function shrineFloor(c, f, p, frame) {
    const rx = f.rx, ry = f.ry, t = frame / 60;
    const open = out(frame / 14);
    c.save();
    c.globalAlpha *= .18 + .82 * open;
    light(c, 0, 0, rx * 1.35, ry, '#930517', .77);
    c.beginPath();
    for (let j = -8; j <= 8; j++) {
      const dx = j * rx / 8;
      const far = .66 - .18 * (j / 8) ** 2;
      c.moveTo(dx * .68 - 32, -ry * far);
      c.lineTo(dx * 1.21 + 42, ry * far * 1.42);
    }
    for (let i = 0; i < 7; i++) {
      const u = (i + frac(t * 1.28)) / 7;
      const y = -ry * .67 + ry * 1.56 * u ** 1.22;
      const span = rx * (.68 + .51 * u);
      c.moveTo(-span, y); c.lineTo(span, y - 12);
    }
    paint(c, '#12000e', .93, 6.2);
    paint(c, p.hot, .83, 2.38);
    paint(c, '#fff1df', .72, 1.08);
    for (let i = 0; i < 24; i++) {
      const j = 73 + i * 9;
      const side = i % 2 ? -1 : 1;
      const v = frac(t * (1.08 + .31 * n(j + 1)) + n(j + 3));
      const x = side * rx * (.57 + .59 * n(j) + v * .085);
      const y = 21 - v * (369 + 234 * n(j + 4));
      const s = 4 + 12 * n(j + 2);
      shard(c, x - 7 * side, y + 105 + 165 * n(j + 5), x, y, 1 + s * .18, '#180416', .93);
      line(c, x + 5, y + 87, x + 2, y, p.light, .77, 1.1);
      chunk(c, x, y, s * sin(PI * v), j + t * 4.55, p);
    }
    c.restore();
  }

  function storm(c, f, p, frame, back, end) {
    const width = f.rx, beat = min(8, floor((frame - 14) / 4));
    const t = (frame - 14) / 60;
    if (back && frame >= 52) rubble(c, 219, end, width, 226, 41, p);
    c.translate(0, -f.z);
    if (frame < 52) {
      for (let i = max(0, beat - 2); i <= beat; i++) {
        const u = sat((frame - 14 - i * 4) / 12);
        if (u === 1) continue;
        const dir = i % 2 ? 1 : -1;
        const angle = dir * (.25 + n(90 + i) * .49);
        const x = signed(117 + i * 3) * 129, y = signed(i * 5) * 107;
        const a = 1 - u;
        if (back) {
          incision(c, x, y, angle, 1410, 8, 8.6 * a, i % 3 === 2, a);
          const dx = cos(angle) * 697, dy = sin(angle) * 697;
          for (const k of [-1, 1]) {
            const tx = x + k * 41, ty = y + k * 41;
            shard(c, tx - dx, ty - dy, tx + dx, ty + dy, 3.5, black, a);
            shard(c, tx - dx, ty - dy, tx + dx, ty + dy, 1.55, p.light, a);
          }
        } else {
          incision(c, x, y, angle, 1036, 8, 5.6 * a, i % 3 === 2, a * a);
          const path = (out(u * 1.9) - .5) * 1036;
          glint(c, x + path * cos(angle), y + path * sin(angle), 111 * a * a, p, angle);
        }
      }
    } else if (back) {
      for (const sign of [-1, 1]) {
        for (let i = -2; i <= 2; i++) {
          const w = i ? 5.4 : 21;
          incision(c, 0, -24 + 62 * i, sign * .32, width * 2.44, 8, w * (1 - end), i !== 0);
        }
      }
      spokes(c, 49, 721, 343, end, p, false, 2.8);
    } else {
      incision(c, 0, -25, -.19, width * 2.5, 12, 16 * (1 - end), true);
      glint(c, 0, -25, 269 * (1 - end) ** 2, p, -.2, .47);
    }
    if (!back) {
      for (let i = 0; i < 32; i++) {
        const j = i * 11;
        const u = frac(n(j) + t * 1.03);
        const y = f.z - u * 419, x = signed(j + 1) * width + u * 98;
        shard(c, x, y, x + 4, y - 6 - n(j + 2) * 19, 1 + n(j + 3) * 3.2,
          i % 2 ? p.light : p.hot, 1 - u * .75);
      }
    }
  }

  // 跨场次招式。起手只读动作采样，被打断就不留蓄力场。离手后沿用释放帧的手位。
  function specialHands(f) {
    const pts = root.DuelMedia && root.ShukuArt?.hands?.(f);
    if (pts?.length === 2 && pts.every(pt => Number.isFinite(pt?.[0]) && Number.isFinite(pt?.[1]))) return pts;
    const t = f.t * 60;
    const u = ramp(t, 7, 28);
    return f.hero ? [[78 + 62 * u, -170 - 31 * u], [9 - 31 * u, -166 - 44 * u]]
      : [[56 + 72 * ramp(t, 22, 46), -189], [3 + 59 * u, -173]];
  }

  function launchHand(f) {
    const move = root.Duel?.HEROES?.[f.hero]?.moves?.special;
    const release = move?.release ?? (f.hero ? 42 : 48);
    const [hand] = specialHands({ id: f.id, hero: f.hero, state: 'special', face: f.face,
      t: release / 60, duration: (move?.frames ?? release + 36) / 60, _frame: release });
    const scale = 1 + ((f.sy ?? f.y) - 607) * .00065;
    return [hand[0] * scale - 136, hand[1] * scale];
  }

  // S02 的两手短焰与 A08 的金色火舌共享侧边轮廓。缓存小帧，避免每根焰都生成渐变。
  const flameCells = [];
  function wick(index, red) {
    const key = index + (red ? 16 : 0);
    if (flameCells[key]) return flameCells[key];
    const cell = flameCells[key] = surface(112, 168);
    const c = cell.getContext('2d');
    const a = index * TAU / 16;
    const high = 17 * sin(a), low = 10 * cos(a), tip = 18 * cos(a * 2);
    const tones = red ? ['#390412', '#77131b', '#c23332', '#ff8863'] :
      ['#b0160a', '#fb4807', '#ff980f', '#fff897'];
    c.translate(56, 145);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(3 * i, 3 - i * 2);
      c.scale((1 - i * .236) * (i === 2 ? -1 : 1), 1 - i * .188);
      c.beginPath();
      c.moveTo(-10, 12);
      c.bezierCurveTo(-40, 6, -45, -18, -36 + low, -47);
      c.quadraticCurveTo(-26, -29, -25, -39);
      c.bezierCurveTo(-37 + high, -79, -1 + low, -75, -4 + high, -119);
      c.quadraticCurveTo(8 + high, -103, 3 + low, -88);
      c.bezierCurveTo(10 - low, -88, 6 + tip, -119, 11 + high, -142 + 7 * sin(a));
      c.bezierCurveTo(38 + low, -103, -3 - high, -87, 21 + low, -60);
      c.quadraticCurveTo(32 + low, -48, 33, -70);
      c.bezierCurveTo(48, -38, 36 + low, -43, 38, -23);
      c.quadraticCurveTo(42, 11, -10, 12);
      paint(c, tones[i]);
      c.restore();
    }
    if (!red) {
      // 大火柱中的每一簇火都向下融入亮部，免去硬边的水滴形根部。
      const mask = c.createLinearGradient(0, -65, 0, 13);
      mask.addColorStop(0, '#000000');
      mask.addColorStop(.66, '#0000009d');
      mask.addColorStop(1, '#00000000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = mask;
      c.fillRect(-56, -145, 112, 168);
    }
    return cell;
  }

  function flame(c, x, y, w, h, angle, frame, red = false) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(w / 84, h / 142);
    c.drawImage(wick(floor(frame) & 15, red), -56, -145);
    c.restore();
  }

  function embers(c, x, y, width, height, drift, frame, count, p) {
    for (let i = 0; i < count; i++) {
      const j = 11 * i + 149;
      const u = frac(n(j) + frame * (.025 + n(j + 1) * .025));
      const px = x + width * signed(j + 2) + drift * u + 11 * sin(7 * u + j);
      const py = y - u * height * (.55 + .62 * n(j + 3));
      const size = (1 + n(j + 4) * 2.5) * sin(u * PI);
      const color = i % 3 ? p.hot : p.light;
      shard(c, px - drift * .055, py + size * 4, px, py - size, size, color);
      if (i % 5 === 0) light(c, px, py, size * 6, size * 6, p.hot, .75);
    }
  }

  function firePalm(c, x, y, size, t, red) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    light(c, 0, -10, 79, 95, red ? '#ef0116' : fire.base, .84);
    for (let i = -1; i <= 1; i++) {
      const v = t + i * 5;
      flame(c, 14 * i, 8, i ? i * 30 : 47, (i ? 47 : 70) + 10 * sin(v * .36), i * .43, v, red);
    }
    light(c, 0, -3, 31, 38, red ? '#ff6b49' : fire.light, .92);
    embers(c, 0, -7, 35, 111, 5, t, 8, red ? colors[1] : fire);
    c.restore();
  }

  // A08 的弓臂从箭尖向上下分开。外沿高亮，内部几股橙红火流交替卷向弓梢。
  function bowLimb(c, t, side) {
    c.save();
    c.scale(1, side);
    const sway = 8 * sin(t * .39);
    light(c, 24, -58, 104, 112, fire.base, .52);
    c.beginPath();
    c.moveTo(99, 0);
    c.bezierCurveTo(45, -7, 54, -44, 5, -66);
    c.bezierCurveTo(-22, -80, -22 + sway, -117, -77, -172);
    c.bezierCurveTo(-63 + sway, -132, -84, -112, -36, -67);
    c.quadraticCurveTo(-65, -76, -67 + sway, -100);
    c.bezierCurveTo(-62, -49, -33, -48, -13, -28);
    c.quadraticCurveTo(37, -30, 45, 0);
    paint(c, '#df3307');
    paint(c, '#860e00', .83, 2);
    for (let i = 0; i < 5; i++) {
      const phase = t * .31 + i * 1.7, w = 4 + 2 * cos(phase);
      const x = 36 - 10 * i, y = -25 - i * 9;
      const dx = -39 - i * 9 + sway, dy = -114 - i * 12;
      c.beginPath();
      c.moveTo(x + 28, y + 18);
      c.bezierCurveTo(x - 13, y + 17 * sin(phase), dx + 48, dy + 57, dx, dy);
      c.bezierCurveTo(dx + 17, dy + 52, x - w, y + 26, x + 28, y + 18);
      paint(c, i % 2 ? '#ffab10' : '#ff6705', .95);
      paint(c, '#a52608', .4, 1);
    }
    for (let i = 0; i < 5; i++) {
      const u = frac(i / 5 + t * .053), r = sin(PI * u);
      const x = 58 - 122 * u, y = -7 - (135 + 9 * cos(6 * u)) * u;
      flame(c, x, y, 11 + 17 * r, 28 + 43 * r, -.76 + .44 * sin(9 * u), t + i * 5);
      if (i % 2) flame(c, x - 29, y + 18, 9 + 11 * r, 24 + 32 * r, -1.1 + .47 * sin(12 * u), t + 3 * i);
    }
    // 时断时续的白金脉络，最外侧一笔收成锋尖。
    c.beginPath(); c.moveTo(99, 0);
    c.bezierCurveTo(43, -9, 58, -39, 3, -66);
    c.quadraticCurveTo(-16, -74, -26 + sway, -105);
    c.bezierCurveTo(-16, -52, 15, -68, 52, -16);
    c.lineTo(29, -24); c.quadraticCurveTo(52, -3, 99, 0);
    paint(c, '#fff579');
    paint(c, '#fffeb7', .93, 1.9);
    for (let i = 0; i < 7; i++) {
      const v = frac(i / 7 + t * .042), m = 16 * sin(t * .24 + i * 7);
      const x = 46 - 108 * v + m, y = -3 - 140 * v;
      c.beginPath(); c.moveTo(x, y);
      c.bezierCurveTo(x - 4, y - 13, x - 9, y - 6, x - 16, y - 24);
      c.quadraticCurveTo(x - 16, y - 9, x, y);
      paint(c, i % 2 ? '#fff976' : '#ffb223', .9 * sin(v * PI));
    }
    c.restore();
  }

  function fireBow(c, hands, t, dt, back, close) {
    const [[x, y], [bx, by]] = hands;
    const draw = out(ramp(t, 13, 34)), fade = ramp(dt, 7, 0);
    if (back) {
      light(c, x, y, 242, 255, '#ff3103', .69 * draw * fade);
      light(c, bx, by, 104, 115, '#ff5301', .81 * fade);
      if (!close) return;
    }
    c.globalAlpha *= fade;
    const red = t < 13;
    const scale = .27 + .78 * out(t / 10);
    if (!back) firePalm(c, bx, by, scale * (1 - .56 * draw), t + 6, red);
    if (draw > 0 && !back && dt < 0) {
      c.beginPath(); c.moveTo(bx, by);
      c.quadraticCurveTo(.5 * (x + bx), .5 * (y + by) + draw * 11 + 2 * sin(t * .6), x + (close ? 0 : 67 * draw), y);
      paint(c, '#960e00', .77, 8);
      paint(c, '#ff5405', 1, 4);
      paint(c, '#ffdb69', .96, 1.4);
    }
    if (draw > 0 && back === close) {
      c.save();
      c.translate(x, y);
      c.scale(draw + .36 * (1 - fade), draw * (.33 + .67 * fade));
      for (const side of [-1, 1]) bowLimb(c, t + 5 * side, side);
      light(c, 19, 0, 113, 82, fire.hot, .89);
      glint(c, 94, 0, 18 + 19 * ramp(dt, -12, -1), fire, 0, .4);
      embers(c, 16, 122, 69, 327, -58, t, 28, fire);
      c.restore();
    }
    if (!back) firePalm(c, x, y, scale * (1 - (close ? .55 : .35) * draw), t, red);
  }

  // 握弓与弹道中心有高度差，平滑地把离手特效接回命中坐标，避免起始帧突然下坠。
  function flightBlend(t) {
    const a = ramp(t, 7, 0);
    return a * a * (3 - 2 * a);
  }

  function arrow(c, f, p, t, back) {
    const [dx, y] = launchHand(f), blend = flightBlend(t);
    const travelled = Math.abs(f.x - (f.sx ?? f.x));
    const length = min(439, 78 + travelled);
    const px = (dx + 26) * blend, py = -f.z + (y + f.z) * blend;
    c.translate(px, py);
    if (back) {
      light(c, -length * .42, 0, length * .98, 118, '#ff2500', .94);
      light(c, 0, f.z, 231, 48, '#ff5b00', .79);
      return;
    }
    c.rotate(atan2(py - y, travelled + px - dx) * ramp(t, 12, 6));
    if (t < 4) c.scale(.68 + .08 * t, .68 + .08 * t);
    light(c, 0, 0, 178, 93, '#ff5607', .94);
    for (let i = 0; i < 16; i++) {
      const j = 77 + i * 13;
      const v = frac(n(j) + t * .13);
      const size = (1 - v) * 37;
      const h = (54 + 102 * n(j + 2)) * (1 - v * .45);
      const py = sin(v * 6 + j) * (17 + v * 42);
      flame(c, 24 - (length - 30) * v, py, size + 5, h, -1.58 + signed(j + 1) * .43, t * 2 + j);
    }
    for (const side of [-1, 1]) {
      c.save(); c.scale(1, side);
      c.beginPath(); c.moveTo(62, 0);
      c.bezierCurveTo(4, -16, 3, -36, -121, -55);
      c.quadraticCurveTo(-75, -42, -74, -27);
      c.bezierCurveTo(-147, -52, -172, -3, -length, -26);
      c.quadraticCurveTo(-173, 2, 62, 0);
      paint(c, '#fb4204', .94);
      paint(c, '#ffac10', .86, 2.1);
      const wave = 10 * sin(t * .53 + side);
      c.beginPath(); c.moveTo(62, 0);
      c.bezierCurveTo(-5, -24, -17, -34, -92, -48 + wave);
      c.quadraticCurveTo(-28, -31, -21, -13);
      c.bezierCurveTo(-57, -25, -131, -13 + wave, -length * .87, -9);
      c.quadraticCurveTo(-132, 0, 62, 0);
      paint(c, '#ffe042');
      c.restore();
    }
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? -1 : 1;
      const v = frac(n(i + 13) + t * .093), h = side * (8 + 19 * sin(v * PI));
      const x = 23 - v * (length * .72);
      c.beginPath(); c.moveTo(x, h * .39);
      c.bezierCurveTo(x - 40, h * 1.45, x - 69, h * .58, x - 129, h * 1.03);
      c.quadraticCurveTo(x - 86, h * .17, x, h * .39);
      paint(c, i % 3 ? '#fff680' : '#e73503', .94 * sin(v * PI));
    }
    shard(c, -length, 1, 66, 0, 6, '#fffdc0');
    glint(c, 39, 0, 64, p, 0, .39);
    embers(c, 13, 40, 45, 89, -length, t * 4, 24, p);
  }

  // G08 取前手的发力点。M12 的高亮穹顶留到命中，蓄力和飞行保持单个炽白球心。
  function hollowSphere(c, radius, phase) {
    c.save();
    c.scale(radius / 100, radius / 100);
    const p = violet;
    light(c, 0, 0, 182, 182, '#7400ff', .94);
    oval(c, 0, 0, 103, 103, '#40119d');
    const burn = c.createRadialGradient(-11, -4, 32, 0, 0, 103);
    burn.addColorStop(0, white);
    burn.addColorStop(.63, '#fff5ff');
    burn.addColorStop(.8, '#ecb2ff');
    burn.addColorStop(.95, '#b02cff');
    burn.addColorStop(1, '#6419de');
    oval(c, 0, 0, 102, 102, burn);
    for (let i = 0; i < 21; i++) {
      const j = 83 * i;
      const a = i * TAU / 21 + .074 * phase + .105 * signed(j + 7);
      const k = .94 + .061 * sin(phase * .54 + j);
      const x = cos(a), y = sin(a), turn = .09 + .4 * n(j + 1) + .083 * sin(j + phase * .35);
      const dx = cos(a + turn), dy = sin(a + turn);
      const r = 99 * k, l = 2 + 22 * n(j + 2);
      c.beginPath(); c.moveTo(79 * x, 79 * y);
      c.quadraticCurveTo(r * x - 10 * y, r * y + 10 * x, dx * (r + l), dy * (r + l));
      c.quadraticCurveTo(dx * r, dy * r, x * 79, y * 79);
      paint(c, i % 2 ? '#c444ff' : '#f3acff', .89);
      paint(c, white, .83, 1.4);
      if (i % 4 === 0) {
        const d = 130 + 23 * sin(.49 * phase + i);
        bolt(c, x * 73, y * 73, d * dx, d * dy, j + floor(phase / 3), p, 12, 2);
      }
    }
    light(c, 0, 0, 128, 108, white, .85);
    oval(c, 0, 0, 73, 73, white, .95);
    c.restore();
  }

  function concentration(c, hands, t, dt, back, close) {
    const [[x, y], [bx, by]] = hands;
    const p = violet, fade = ramp(dt, 11, 0);
    const grow = ramp(t, 6, 44);
    const radius = 7 + grow ** 1.8 * 73 + sin(.62 * t) * 1.7;
    const px = x + 7 + radius, py = y - 4;
    c.globalAlpha *= fade;
    if (back) {
      light(c, px, py, 100 + grow * 251, 103 + grow * 221, p.dark, .94);
      light(c, px, 0, 260 * grow, 62, p.base, .77);
      for (let i = 0; i < 18; i++) {
        const j = 33 + 7 * i, u = frac(n(j) + .02 * t);
        const dx = px + signed(j + 2) * (103 + 154 * n(j + 4));
        const dy = 8 - grow * u * (76 + 142 * n(j + 3));
        const size = (3 + n(j + 1) * 8) * grow * sin(u * PI);
        if (size > .7) chunk(c, dx, dy, size, i + t * .14, p);
      }
      if (!close || dt >= 0) return;
    }
    if (dt < 0) {
      if (!back && hypot(x - bx, y - by) > 23 && t < 32) {
        const s = ramp(t, 32, 21);
        glint(c, bx, by, 42 * s, p, 0, .54);
        if (t < 18) {
          c.save();
          c.translate(bx, by);
          spokes(c, 13, 111, 85, t * .047, p, true);
          c.restore();
        } else if (s > .1) bolt(c, bx, by, px, py, floor(t / 3) * 47, p, 3 + 6 * s);
      }
      c.translate(px, py);
      if (!back) spokes(c, 27, radius + 147, radius + 123, t * .05, p, true);
      if (back === close) {
        shard(c, -radius * 1.2, 0, radius * 2.33, -3, radius * .065, p.light, .87);
        hollowSphere(c, radius, t);
      } else if (!back) {
        light(c, 0, 0, radius * 1.62, radius * 1.46, p.base, .4);
        glint(c, -radius * .82, 0, radius * .59, p, -.11, .47);
      }
    } else {
      glint(c, x, y, fade * 92, p, -.09, .4);
      cut(c, x + 14, y, PI * .5, 273 + dt * 18, 63, 11 * fade, p);
    }
  }

  function specialCast(c, f, p, frame, back, game) {
    const move = root.Duel?.HEROES?.[f.hero]?.moves?.special;
    const dt = frame - (move?.release ?? (f.hero ? 42 : 48));
    if (dt >= 11) return;
    // 纵深的两条火线/光痕预告高速弹道。对手可以沿纵向闪避或在离手前抢攻。
    if (back && dt < 0) {
      const gain = ramp(dt, -31, -5);
      const depth = move?.ry ?? (f.hero ? 42 : 68);
      const aim = (f.face > 0 ? 1640 - f.x : f.x + 40) / (1 + (f.y - 607) * .00065);
      for (const side of [-1, 1]) {
        const y = side * depth;
        shard(c, 86, y, aim, y, 3, p.base, .59 * gain);
        line(c, 103, y, aim, y, p.light, .59 * gain, 1.45);
        for (let j = 0; j < 4; j++) {
          const u = frac(j * .25 + frame * .038);
          const x = 82 + u * (aim - 82);
          shard(c, x - 80, y, x, y, 3.5, p.hot, sin(PI * u) * gain);
        }
      }
    }
    const hands = specialHands(f);
    // 敌人贴身时把大块亮面放到两人身后，手部与少量溢光仍在前景。
    const rival = game.fighters[1 - f.id];
    const close = !!rival && Math.abs((rival.x - f.x) * f.face - hands[0][0] - 42) < 172;
    if (f.hero) fireBow(c, hands, frame, dt, back, close);
    else concentration(c, hands, frame, dt, back, close);
  }

  // 推进流是一组被球面压弯的宽窄气流，近处掀起碎石，远处沿弹道消散。
  function hollow(c, f, p, t, back) {
    const [dx, y] = launchHand(f), blend = flightBlend(t);
    const px = (dx + 74) * blend, py = -f.z + (y + f.z - 4) * blend;
    const r = f.spent ? 84 : 82 + 32 * out(t / 5);
    const length = min(715, 76 + Math.abs(f.x - (f.sx ?? f.x)));
    c.translate(px, 0);
    if (f.spent) c.globalAlpha *= back ? .59 : .08;
    if (back) {
      light(c, -length * .32, 0, length, 72, p.base, .77);
      for (let i = 0; i < 28; i++) {
        const j = 31 + 7 * i;
        const u = frac(n(j) + t * .062);
        const x = 73 - u * length;
        const y = 14 + signed(j + 2) * 31 - (47 + 70 * n(j + 1)) * 4 * u * (1 - u);
        const s = (4 + n(j + 3) * 11) * sin(u * PI);
        shard(c, x - 91, y, x, y, s * .24, p.light, .83);
        chunk(c, x, y, s, i + t * .3, p);
      }
      c.translate(0, py);
      light(c, -length * .31, 0, length + 272, 228, '#7919fe', .88);
      for (let i = 0; i < 26; i++) {
        const j = 29 * i, side = i % 2 ? 1 : -1, v = frac(t * .094 + n(j));
        const w = (i < 10 ? 57 : 9) * sin(v * PI);
        const h = side * (n(j + 1) * 1.1 + .43) * r;
        const tail = -length * (.57 + .47 * v);
        c.beginPath(); c.moveTo(r * .71, 0);
        c.bezierCurveTo(12, h, tail * .21, h * .4, tail, h * (.8 + v * .49));
        c.bezierCurveTo(tail * .4, h * .45 + w, 8, h + w, r * .71, 0);
        paint(c, i < 10 ? (i % 3 ? p.hot : p.base) : p.light, .92);
      }
      return;
    }
    c.translate(0, py);
    for (let i = 0; i < 17; i++) {
      const j = i * 13, v = frac(n(j) + t * .092);
      const x = 26 - v * length;
      const y = signed(j + 1) * r * 1.22;
      shard(c, x - length * .37, y * 1.1, x, y, 1 + 4 * n(j + 2), i % 2 ? p.light : p.hot, sin(v * PI));
    }
    hollowSphere(c, r, 48 + t);
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(r * 1.17, 0);
      c.bezierCurveTo(r * 1.16, r * side * .91, -46, r * side * 1.48, -191, r * side * 1.33);
      c.bezierCurveTo(-44, r * side * 1.31, r * 1.02, r * side * .88, r * 1.17, 0);
      paint(c, p.light, .92);
      paint(c, p.hot, .82, 1.75);
    }
  }

  function inferno(c, b, u, back) {
    const t = b.age * 60, p = fire, fade = ramp(u, 1, .53);
    const h = (321 + 356 * out(u * 3.6)) * (.55 + fade * .45);
    const w = 83 + 109 * out(u * 2.8);
    c.globalAlpha *= fade;
    if (back) {
      light(c, 0, b.z - h * .45, w * 2.45, h * .88, '#ff1600', .98);
      light(c, 0, b.z, w * 2.71, 109, '#fc5700', 1);
      c.translate(0, b.z);
      // 主焰连续地从地面向上翻卷；叠加的细焰沿其两侧上升。
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        for (let i = 0; i < 4; i++) {
          const dx = w * (1 - i * .17), dy = -h * (1 - .074 * i);
          const a = t * .33 + i + side * 2;
          const sway = dx * .19 * sin(a);
          c.beginPath(); c.moveTo(-12, 11);
          c.bezierCurveTo(.51 * dx, 9, dx * 1.1, -12, dx, dy * .42 + sway);
          c.quadraticCurveTo(dx * .9, dy * .23, dx * .65, dy * .26);
          c.bezierCurveTo(.89 * dx + sway, .56 * dy, .32 * dx, .44 * dy, .93 * dx + sway, .83 * dy);
          c.bezierCurveTo(.81 * dx, .67 * dy, .52 * dx, .63 * dy, .45 * dx, .44 * dy);
          c.bezierCurveTo(.65 * dx + sway, .68 * dy, .1 * dx, .64 * dy, .21 * dx + sway, dy);
          c.quadraticCurveTo(-.16 * dx, .57 * dy, -12, 11);
          paint(c, [p.base,'#ff6c00','#ffab12','#fff891'][i], .87);
        }
        c.restore();
      }
      for (let i = 0; i < 14; i++) {
        const j = 47 + i * 19;
        const side = signed(j + 1);
        const u = frac(n(j + 2) + .036 * t);
        const x = side * w * (.83 + .2 * u) + 12 * sin(.26 * t + i);
        const rise = h * (1 - side * side * .41) * (.46 + n(j) * .43);
        const width = w * (.28 + .29 * n(j + 5));
        flame(c, x, -u * h * .23, width, rise, side * .12, t + j);
      }
      for (let i = 0; i < 8; i++) {
        const x = signed(i + 21) * w * .57;
        const py = sin(.28 * t + i) * h * .12 - .82 * h;
        shard(c, 0, 18, x, py, 5 + n(i) * 14, '#ffeb47', .73);
      }
      light(c, 0, -h * .35, w, h * .61, p.light, .9);
      light(c, 0, -19, 1.78 * w, .21 * h, p.hot, .92);
      light(c, 0, 0, w * 1.27, 76, '#fff79b', .89);
      rubble(c, b.index, u, w * 2.4, 352, 37, p);
      return;
    }
    const impact = 1 - out(u * 1.91);
    glint(c, -18, 10, 149 * impact, p, -.35, .67);
    spokes(c, 30, 448, 375, u * .93, p, false, 1.7, b.index);
    c.translate(0, b.z);
    for (const side of [-1, 1]) {
      // 前层只掠过柱脚两侧，打飞时仍可辨认人物的轮廓。
      for (let i = 0; i < 4; i++) {
        const j = i * 7 + side;
        const v = frac(n(j) + t * .043);
        const x = side * (w * (.64 + .48 * n(j + 3)) + v * 68);
        const y = -v * h * .51;
        flame(c, x, y, (1 - v) * 39, (1 - v) * h * .36, .44 * side * cos(5 * v), t + j);
      }
      embers(c, side * w * .53, 0, w * .71, h * 1.22, side * 118, t, 35, p);
      shard(c, 0, 4, side * w * 2.2, -6, 13 * (1 - u), p.hot);
      shard(c, 0, 4, side * w * 1.6, -4, 6 * (1 - u), p.light);
    }
  }

  function hollowImpact(c, b, u, back) {
    const p = violet, r = 125 + 242 * out(u * 2.34);
    const flash = 1 - out(u * 1.74);
    c.globalAlpha *= ramp(u, 1, .38);
    if (back) {
      const y = b.z * (.32 + .68 * out(u * 3));
      c.save();
      c.translate(0, y);
      light(c, 0, -69, r * 1.94, r * 1.61, '#8314fc', .98);
      // M12 中穹顶下方为建筑和地面。用街面透视截住下半球，不覆盖脚下控制区。
      c.beginPath(); c.rect(-820, -730, 1640, 740 + b.z - y); c.clip();
      c.drawImage(shockFace(), -r * 1.36, -r * 1.36, r * 2.72, r * 2.72);
      for (let i = 0; i < 12; i++) {
        const j = b.index + i * 37;
        const a = PI * (1 + n(j));
        const x = cos(a), dy = sin(a), length = 1.44 + .47 * n(j + 1);
        bolt(c, x * r * .76, dy * r * .76, x * r * length, dy * r * length,
          j + floor(u * 15), p, 28, 2.25);
      }
      c.restore();
      c.translate(0, b.z);
      light(c, 0, 0, r * 1.95, 75, p.hot, .86);
      light(c, 0, 0, r * 1.59, 29, white, .95);
      rubble(c, b.index, u, r * 1.84, 245, 44, p);
      return;
    }
    glint(c, -42, 9, 165 * flash, p, -.056, .53);
    spokes(c, 36, 539, 317, u, p, false, 2.14, b.index);
    for (const side of [-1, 1]) {
      const x = side * r * 1.61;
      shard(c, 0, b.z, x, b.z - 46, 26 * (1 - u), p.base);
      shard(c, 0, b.z, x, b.z - 46, 14 * (1 - u), p.light);
      cut(c, x * .57, b.z - 17, side * -.06, r * 1.66, 35, 12 * (1 - u), p, .81);
    }
  }

  const render = { well, burst, slash, rush, hollow, arrow, nova: ultimate, storm: ultimate };

  function active(c, game, back, bursts) {
    if (game.cinematic) return;
    c.save();
    c.lineJoin = 'round';
    if (back) {
      for (const f of game.effects) if (render[f.kind] === ultimate) atmosphere(c, f);
    }
    for (const f of game.fighters) telegraph(c, f, back, game, bursts);
    for (const f of game.effects) {
      const draw = render[f.kind];
      if (!draw) continue;
      c.save();
      c.translate(f.x, f.y);
      c.scale(f.face, 1);
      draw(c, f, paletteFor(f, f.kind), f.t * 60, back, game);
      c.restore();
    }
    c.restore();
  }

  class DuelFX {
    constructor() {
      this.bursts = [];
      this.fist = [];
      this.count = 0;
    }

    event(e, game) {
      let life, blueSide;
      switch (e.type) {
        case 'hit':
          if (e.hero === 1 && e.move === 's2') {
            // 连续轻斩共用一块格网，避免每帧把同一名受击者重复覆盖。
            this.bursts = this.bursts.filter(b => !(b.type === 'hit' && b.id === e.id && b.move === 's2' && b.target === e.target));
          }
          life = e.move === 'special' ? (e.hero ? .72 : .57) : e.variant === 'black' ? .42 : e.heavy ? .34 : .21;
          break;
        case 'block':
          this.bursts = this.bursts.filter(b => b.type !== 'block' || b.id !== e.id);
          life = e.perfect ? .21 : .14;
          break;
        case 'teleport': life = e.escape ? .33 : .25; break;
        case 'land': life = .39; break;
        case 'clash': this.bursts.length = this.fist.length = 0; return;
        case 'clashEnd':
          life = .52;
          blueSide = (game?.fighters.find(f => f.hero === 0)?.x ?? 0) < e.x ? -1 : 1;
          break;
        default: return;
      }
      const burst = { ...e, life, blueSide, age: 0, index: ++this.count * 79 };
      // 实际火花跟随图集的着力点，战斗判定中心与伤害数字仍由引擎提供。
      if (e.type === 'block' && game?.fighters?.[e.id]) {
        const f = game.fighters[e.id], scale = 1 + (f.y - 607) * .00065;
        const [x, y] = joint(f, 0, 94, -215);
        burst.face = f.face;
        burst.x = f.x + f.face * x * scale;
        burst.y = f.y;
        burst.z = f.z - y * scale;
      } else if (e.type === 'hit' && e.move === 'attack' && game?.fighters?.[e.id]) {
        const f = game.fighters[e.id];
        const dark = e.variant === 'black';
        const index = dark ? 4 : e.stage === 2 ? 6 : e.stage === 4 ? 8 : 4;
        const [x, y] = joint(f, index, reach[e.stage] || 181, -(height[e.stage] || 181));
        const scale = 1 + (f.y - 607) * .00065;
        const near = f.x + f.face * x * scale;
        burst.x += max(-58, min(58, near - e.x));
        const dz = e.y - f.y + (f.z || 0) - y * scale - e.z;
        burst.z += max(-84, min(dark ? 71 : 152, dz));
      }
      this.bursts.push(burst);
    }

    step(dt, game) {
      if (game.cinematic) return;
      traceFist(this.fist, game);
      const elapsed = dt * (game.freeze > 0 ? .22 : 1);
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        // 黑闪的主体与引擎八帧顿停同步，解冻后才向外撕开。
        if (b.variant === 'black' && game.freeze > 0) continue;
        b.age += elapsed;
        if (b.age >= b.life) this.bursts.splice(i, 1);
      }
    }

    back(c, game) {
      active(c, game, true, this.bursts);
      if (this.fist.length && !game.cinematic) fistStream(c, this.fist, true);
      for (const b of this.bursts) {
        if (b.type !== 'hit' || (b.variant !== 'black' && b.move !== 'special')) continue;
        c.save();
        c.translate(b.x, b.y - b.z);
        c.scale(b.face, 1);
        const draw = b.variant === 'black' ? blackFlash : b.hero ? inferno : hollowImpact;
        draw(c, b, b.age / b.life, true);
        c.restore();
      }
    }

    front(c, game) {
      active(c, game, false, this.bursts);
      if (this.fist.length && !game.cinematic) fistStream(c, this.fist, false);
      for (const b of this.bursts) {
        const p = paletteFor(b, b.move), u = b.age / b.life;
        c.save();
        c.translate(b.x, b.y);
        if (b.type === 'teleport') {
          teleport(c, b, p, u);
        } else if (b.type === 'land') {
          landing(c, b, p, u);
        } else if (b.type === 'clashEnd') {
          collision(c, b, u);
        } else {
          c.scale(b.face, 1);
          c.translate(0, -b.z);
          if (b.type === 'block') block(c, b, u);
          else if (b.move === 'special') (b.hero ? inferno : hollowImpact)(c, b, u, false);
          else if (b.variant === 'black') blackFlash(c, b, u);
          else if (b.hero === 1 && b.move === 's1') sliced(c, b, u);
          else if (b.hero === 1 && b.move === 's2') cleave(c, b, u);
          else impact(c, b, p, u);
        }
        c.restore();
      }
    }
  }

  root.DuelFX = DuelFX;
})(globalThis);
