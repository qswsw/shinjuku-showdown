// 固定 60 Hz 的双人格斗逻辑。所有公开时间值以秒计，动作表以帧计。
(function (root) {
  'use strict';

  const FPS = 60;
  const roundSeconds = 300, maxHP = 6000;
  const guardFrames = 36, parryFrames = 9, guardRecovery = 6;
  const chargeFrames = 27, chargedCancel = 36;
  const spacing = 148, palm = 115;
  const bounds = { left: 82, right: 1518, top: 525, bottom: 720 };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const clampX = x => clamp(x, bounds.left, bounds.right);
  const clampY = y => clamp(y, bounds.top, bounds.bottom);
  const tickDown = seconds => seconds > 1 / FPS + 1e-8 ? seconds - 1 / FPS : 0;
  const keys = ['attack', 's1', 's2', 'ult', 'dodge', 'special', 'guard'];
  const cooldowns = { s1: 7, s2: 9, ult: 8, dodge: 12, guard: 4 };
  const practiceCooldowns = { s1: 1.2, s2: 1.5, ult: 2.5, dodge: 1, guard: 1.2 };
  // 长局中「苍」能创造多次近身机会。宿傩用飞斩和贴身突进的爆发补偿。
  // 每段独立取值，追斩接在「解」之后时仍须按累计伤害衰减。
  const slashDamage = [130, 35, 35];
  const cleaveDamage = [28, 28, 28, 84], pursuitDamage = [36, 36, 36, 112];
  const sumDamage = list => list.reduce((total, damage) => total + damage, 0);
  // 领域与扩展招式读取、扣除同一个冷却，只在 _advance 中递减一次。
  const withSpecial = cd => ({ ...cd, get special() { return this.ult; }, set special(t) { this.ult = t; } });
  const variants = {
    purple: { name: '茈', fullName: '虚式「茈」', move: 's2', damage: 212,
      description: '在「苍」消散前发动「赫」，两种术式在目标处融合引爆。' },
    pursuit: { name: '追斩', fullName: '捌 · 追斩', move: 's2', damage: sumDamage(pursuitDamage),
      description: '「解」命中后 0.75 秒内发动「捌」，高速追近并强化四次斩击。' },
    black: { name: '黑闪', fullName: '黑闪', move: 'attack', damage: 120,
      description: '第四击起手后，命中前松开再按普攻，精准打出黑闪。' }
  };
  const basicMoves = {
    attack: { name: '普攻', fullName: '普攻', damage: 192, description: '长按连续四击。第四击起手后松开再按，可打出黑闪。' },
    dodge: { name: '替身', fullName: '替身', damage: 0, description: '受击时瞬移至对手身后。平时按移动方向闪避，两者共用冷却。' },
    guard: { name: '格挡', fullName: '格挡', damage: 0,
      description: '点按防守正面 0.6 秒，只受四分之一伤害且不硬直。前 0.15 秒完美格挡，无伤并可立即反击。背袭、领域和四格大招不可挡。' }
  };
  const heroes = [
    {
      name: '五条悟', form: '', cd: withSpecial(cooldowns),
      moves: {
        ...basicMoves,
        s1: { name: '苍', fullName: '术式顺转「苍」', damage: 115, poweredDamage: 180,
          description: '牵引对手。长按 0.45 秒发动「输出最大 · 苍」，扩大范围，强化坍缩。' },
        s2: { name: '赫', fullName: '术式反转「赫」', damage: 153, description: '以斥力轰飞近处对手。「苍」尚在时发动，合成虚式「茈」。' },
        special: { name: '200% 茈', fullName: '200% 虚式「茈」', damage: 390, release: 48, frames: 84,
          kind: 'hollow', speed: 36, rx: 125, ry: 68, z: 160, life: 44,
          description: '蓄力 0.8 秒后向前贯穿，命中一次。蓄力可被打断，消耗四格，与领域共用冷却。' },
        ult: { name: '无量空处', fullName: '领域展开「无量空处」', damage: 322, description: '领域内定身六段，随后引爆。对手开领域时可反开对撞。' }
      }
    },
    {
      name: '两面宿傩', form: '伏黑形态', cd: withSpecial(cooldowns),
      moves: {
        ...basicMoves,
        s1: { name: '解', fullName: '解', damage: slashDamage[0], poweredDamage: sumDamage(slashDamage),
          description: '向前发射飞斩，长按 0.45 秒追加两道错开纵深的斩击。' },
        s2: { name: '捌', fullName: '捌', damage: sumDamage(cleaveDamage), description: '突进贴身后切割。「解」命中后 0.75 秒内发动可强化追斩。' },
        special: { name: '开', fullName: '「开」', damage: 368, release: 42, frames: 78,
          kind: 'arrow', speed: 54, rx: 70, ry: 42, z: 152, life: 30,
          description: '拉弓 0.7 秒后射出火焰箭，命中引爆。拉弓可被打断，消耗四格，与领域共用冷却。' },
        ult: { name: '伏魔御厨子', fullName: '领域展开「伏魔御厨子」', damage: 316, description: '大范围内连续九斩，以重击收尾。对手开领域时可反开对撞。' }
      }
    }
  ];

  const punches = [
    { frames: 19, active: 6, next: 13, reach: 183, depth: 62, drive: 38, damage: 32, push: 128, stun: 20 },
    { frames: 20, active: 7, next: 14, reach: 205, depth: 66, drive: 42, damage: 39, push: 160, stun: 22 },
    { frames: 23, active: 9, next: 15, reach: 232, depth: 72, drive: 54, damage: 48, push: 170, lift: 408 },
    { frames: 34, active: 12, reach: 268, depth: 78, drive: 66, damage: 73, push: 630, lift: 712, heavy: true }
  ];
  const gravity = 2160;
  const isFree = f => f.state === 'idle' || f.state === 'run';
  const guarding = (v, face) => v.state === 'guard' && v._frame < guardFrames && v.face === -face;
  const isHurt = f => f.state === 'hit' || f.state === 'air' || f.state === 'down';
  // 左右镜像累积的浮点尾差不同。容差用场地单位，椭圆在归一化前处理，避免误差随半径放大。
  const edgeEpsilon = 1e-8;
  const direction = (a, b) => Math.abs(b.x - a.x) > edgeEpsilon ? Math.sign(b.x - a.x) : a.face;
  const inEllipse = (fx, dx, dy) =>
    (dx / (fx.rx + edgeEpsilon)) ** 2 + (dy / (fx.ry + edgeEpsilon)) ** 2 <= 1;
  const enterState = (f, kind, frames = 0, stage = 0) => {
    f.state = kind;
    f.stage = stage;
    f.t = f._frame = 0;
    f.duration = frames / FPS;
    f._length = frames;
    f._connected = f._blocked = false;
    f.contact = false;
    f.parry = false;
    f.variant = '';
    f.charge = 0;
    f.powered = f._charging = false;
    f._focus = null;
    f._recoil = false;
  };
  const makeFighter = (id, hero, practice) => ({
    id, hero, x: id === 0 ? 440 : 1160, y: 607, z: 0, face: id === 0 ? 1 : -1,
    vx: 0, vy: 0, vz: 0, hp: maxHP, energy: practice ? 100 : 25,
    state: 'idle', t: 0, duration: 0, stage: 0, inv: 0, flash: 0, combo: 0, comboTime: 0,
    variant: '', link: '', linkTime: 0, _pursuit: 0, _focus: null, _recoil: false,
    charge: 0, powered: false, contact: false, parry: false, _charging: false,
    cd: withSpecial({ s1: 0, s2: 0, ult: 0, dodge: 0, guard: 0 }),
    _frame: 0, _length: 0, _connected: false, _blocked: false, _knockdown: false, _comboDamage: 0,
    _serial: 0, _hurtTime: 0, _input: { x: 0, y: 0, held: {}, queue: {} }, _brain: null
  });

  // 方向实时读取，按下动作保留数帧，顿帧和领域定格不会吞掉轻点。
  function sample(f, input) {
    const intent = f._input;
    let x = Number(input?.x) || 0, y = Number(input?.y) || 0;
    x = clamp(x, -1, 1);
    y = clamp(y, -1, 1);
    const norm = Math.max(1, Math.hypot(x, y));
    intent.x = x / norm;
    intent.y = y / norm;
    // 浏览器另传本次采样前的新按下，轻点在采样时可能已经松开。仅传按住状态的调用仍可用。
    const pressed = input?.pressed;
    for (const key of keys) {
      const held = !!input?.[key];
      if (pressed?.[key] || (held && !intent.held[key])) intent.queue[key] = key === 'attack' ? 15 : 11;
      intent.held[key] = held;
    }
    // 再次按下意味着中途松过手，即使在顿帧内也不能续上已有蓄力。
    if (!intent.held.s1 || pressed?.s1) {
      f._charging = false;
      f.charge = 0;
    }
  }

  const bots = {
    easy:   { wait: 86, think: 25, escape: .20, reaction: 26, chain: 2, pause: .37, evade: .08, guard: .12, cancel: .04, link: .14, clash: .18, hold: .22 },
    normal: { wait: 53, think: 15, escape: .58, reaction: 17, chain: 3, pause: .18, evade: .29, guard: .40, cancel: .20, link: .48, clash: .60, hold: .36 },
    hard:   { wait: 34, think: 8,  escape: .92, reaction: 9,  chain: 4, pause: .05, evade: .63, guard: .64, cancel: .53, link: .80, clash: .94, hold: .46 }
  };

  class Duel {
    constructor(options = {}) {
      this.mode = ['cpu', 'local', 'training'].includes(options.mode) ? options.mode : 'cpu';
      this.difficulty = Object.prototype.hasOwnProperty.call(bots, options.difficulty) ? options.difficulty : 'normal';
      this.extras = options.extras === undefined || options.extras === true;
      this.cooldowns = withSpecial(this.mode === 'training' ? practiceCooldowns : cooldowns);
      const hero = options.hero === 1 ? 1 : 0;
      this.fighters = [makeFighter(0, hero, this.mode === 'training'), makeFighter(1, 1 - hero, false)];
      this.drillFrames = this.mode === 'training' && options.domainDrill ? FPS : 0;
      this.jabFrames = this.mode === 'training' && !this.drillFrames && options.guardDrill ? FPS : 0;
      if (this.jabFrames) {
        this.fighters[0].x = 715;
        this.fighters[1].x = 885;
      }
      if (this.drillFrames) this.fighters[1].energy = 100;
      this.effects = [];
      this.freeze = 0;
      this.cinematic = null;
      this.time = roundSeconds;
      this.winner = null;
      this.reason = null;
      this._rng = Number.isFinite(options.seed) ? options.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
      this._elapsed = this._accumulator = this._stop = 0;
      this._side = 1;
      this._events = [];
    }

    _rand() {
      this._rng = (Math.imul(this._rng, 1664525) + 1013904223) >>> 0;
      return this._rng / 4294967296;
    }

    step(dt, input1, input2) {
      this._events = [];
      if (this.winner !== null || !Number.isFinite(dt) || dt < 0) return this._events;
      sample(this.fighters[0], input1);
      if (this.mode === 'local') sample(this.fighters[1], input2);
      this._accumulator += Math.min(dt, roundSeconds) * FPS;
      while (this._accumulator >= 1 - 1e-8 && this.winner === null) {
        this._accumulator -= 1;
        this._tick();
      }
      return this._events;
    }

    _emit(type, f, extra) {
      this._events.push({ type, id: f.id, hero: f.hero, face: f.face, x: f.x, y: f.y, z: f.z,
        variant: f.variant, powered: f.powered, ...extra });
    }

    _tick() {
      if (this.cinematic) return this._cutscene();
      if (this._stop > 0) {
        this.freeze = --this._stop / FPS;
        return;
      }
      const [a, b] = this.fighters;
      // 领域对练仅安排对方的首次展开。玩家仍用正常 48 帧窗口反开。
      if (this.drillFrames) {
        a._input.queue = {};
        if (--this.drillFrames === 0) this._cast(b, a, 'ult');
        return;
      }
      // 格挡对练保留走位和起防时机。木桩只轻点一次普攻，仍走正常命中判定。
      if (this.jabFrames && --this.jabFrames === 0) sample(b, { pressed: { attack: true } });
      if (this.mode === 'cpu') sample(b, this._decide(b, a));
      if (this.mode !== 'training') this.time = Math.max(0, roundSeconds - (++this._elapsed / FPS));
      for (const f of this.fighters) this._advance(f);
      for (const fx of this.effects) fx.t = ++fx._frame / FPS;

      // 先根据同一时刻的对手位置选动作，避免交换左右站位改变闪避结果。
      const beforeActions = this._events.length;
      const pose = this.fighters.map(f => ({ x: f.x, y: f.y, face: f.face }));
      this._control(a, pose[1]);
      this._control(b, pose[0]);
      this._separate(a, b);
      // 脱身、落地和恢复行动都结束当前连段，旧连击数仍短暂留在界面。
      for (const v of this.fighters) {
        if (v.state !== 'hit' && v.state !== 'air') this.fighters[1 - v.id]._comboDamage = 0;
      }

      // 双方命中先收集后结算。牵引位移也推迟到判定后，以免同帧突进受遍历顺序影响。
      const hits = [], pulls = [];
      for (const f of this.fighters) this._strikes(f, this.fighters[1 - f.id], hits);
      this.effects = this.effects.filter(fx => this._effect(fx, hits, pulls));
      for (const { v, dx, dy } of pulls) {
        v.x = clampX(v.x + dx);
        v.y = clampY(v.y + dy);
      }
      for (const hit of hits) this._apply(hit);
      this.freeze = this._stop / FPS;
      for (const f of this.fighters) this._linkWindow(f);

      if (this.mode === 'training') {
        a.energy = 100;
        if (b._hurtTime === 0 && isFree(b)) b.hp = maxHP;
      } else if (a.hp === 0 || b.hp === 0 || this.time === 0) {
        this.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
        this.reason = a.hp && b.hp ? 'time' : 'ko';
        // 先前发出的术式可能在开域同帧击倒对手。结算优先，撤下尚未播放的演出与口令。
        if (this.cinematic) {
          this.cinematic = null;
          this.effects = this.effects.filter(fx => fx._frame || (fx.kind !== 'storm' && fx.kind !== 'nova'));
          this._events = this._events.filter((e, i) => i < beforeActions ||
            (e.type !== 'ult' && e.type !== 'clash' && !(e.type === 'cast' && e.move === 'ult')));
        }
        for (const f of this.fighters) if (!f.hp) enterState(f, 'ko');
        this._emit('ko', this.winner === 0 ? b : a, { winner: this.winner, reason: this.reason });
      }
    }

    // 提示只预告练习木桩的第一拳，按当前距离和剩余踏步判断能否触及。
    get guardCue() {
      if (this.mode !== 'training' || this.jabFrames > 11 || this.cinematic) return false;
      const [v, f] = this.fighters, jab = punches[0];
      if (!isFree(v) || v.inv || v.cd.guard || Math.abs(f.y - v.y) > jab.depth + edgeEpsilon) return false;
      if (this.jabFrames) return isFree(f) && Math.abs(f.x - v.x) <= jab.reach + jab.drive + edgeEpsilon;
      if (f.state !== 'attack' || f._connected || f._blocked || f._frame >= jab.active + 2) return false;
      const ahead = (v.x - f.x) * f.face;
      const drive = jab.drive * Math.max(0, 1 - f._frame / jab.active);
      return ahead > 0 && ahead <= jab.reach + drive + edgeEpsilon;
    }

    canCounter(id) {
      const f = this.fighters[id], c = this.cinematic;
      return !!(c && !c.clash && c.other === id && f.hp > 0 && f.energy >= 100 && !f.cd.ult &&
        this.winner === null && !(this.mode === 'training' && id === 1));
    }

    // 定格的 48 帧也读取反开领域的输入。其余动作、计时和冷却都暂停。
    _cutscene() {
      const c = this.cinematic;
      const other = this.fighters[c.other];
      // 格挡和扩展招式不能反开领域，定格期间的误按不留到解冻后消耗冷却或能量。
      other._input.queue.guard = 0;
      if (this.extras) other._input.queue.special = 0;
      if (this.canCounter(c.other) && (other._input.queue.ult > 0 || c._frame === c._counterAt)) {
        this._cast(other, this.fighters[c.id], 'ult');
        return;
      }
      c.t = ++c._frame / FPS;
      if (c.t < c.duration) return;
      this.cinematic = null;
      if (!c.clash) return;
      for (const f of this.fighters) {
        f.face = (f.id === 0 ? 1 : -1) * this._side;
        f.vx = -f.face * 655;
        f.z = f.vy = 0;
        f.vz = 390;
        f.inv = 32 / FPS;
        f._knockdown = false;
        f._input.queue = {};
        enterState(f, 'air', 22);
        f._recoil = true;
      }
      this._emit('clashEnd', this.fighters[c.id], { other: c.other, x: c.x, y: c.y, z: c.z });
    }

    _clash() {
      const [a, b] = this.fighters;
      const { id, hero, other } = this.cinematic;
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: 145 };
      this.effects.length = 0;
      this._stop = this.freeze = 0;
      for (const f of this.fighters) {
        f.energy = f.flash = f.comboTime = f.combo = f._comboDamage = f._pursuit = 0;
        f.cd.ult = this.cooldowns.ult;
        f.link = '';
        f.linkTime = 0;
        f._input.queue = {};
        f.inv = 55 / FPS;
        enterState(f, 'ult', 68);
      }
      this.cinematic = { id, hero, other, ...center, clash: true, t: 0, duration: .8, _frame: 0 };
      this._emit('clash', this.fighters[id], { other, ...center, duration: .8 });
    }

    _well(f) {
      // 训练冷却较短，新旧两颗苍能短暂共存。新招只蓄力或合成自己的球。
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const fx = this.effects[i];
        if (fx.id === f.id && fx.kind === 'well' && (f.state !== 's1' || fx._serial === f._serial)) return fx;
      }
    }

    // 窗口供下一次输入使用。第四拳只接受新按下的普攻，不把长按当成黑闪。
    _linkWindow(f) {
      f.link = '';
      f.linkTime = 0;
      if (this.cinematic || !f.hp) return;
      if (f.state === 'attack' && f.stage === 4 && !f.variant && f._frame >= 1 && f._frame < 11) {
        f.link = 'black';
        f.linkTime = (11 - f._frame) / FPS;
        return;
      }
      if (f.cd.s2 || !(isFree(f) || f.parry || f.state === 's1' || (f.state === 'attack' && f._connected))) return;
      const well = this._well(f);
      if (well || f._pursuit) {
        f.link = well ? 'purple' : 'pursuit';
        f.linkTime = well ? well.duration - well.t : f._pursuit / FPS;
      }
    }

    _advance(f) {
      f.inv = tickDown(f.inv);
      f.flash = tickDown(f.flash);
      f.comboTime = tickDown(f.comboTime);
      if (!f.comboTime) f.combo = f._comboDamage = 0;
      f._hurtTime = tickDown(f._hurtTime);
      for (const key of ['s1', 's2', 'dodge', 'ult', 'guard']) f.cd[key] = tickDown(f.cd[key]);
      f.energy = Math.min(100, f.energy + 1.2 / FPS);
      f.t = ++f._frame / FPS;
      if (f.state === 'air' || f.state === 'hit') {
        f.x = clampX(f.x + f.vx / FPS);
        f.vx *= f.state === 'air' ? .96 : .81;
      }
      if (f.state === 'air' || (f.state === 'hit' && f.z > 0)) {
        f.z += (f.vz - gravity / (2 * FPS)) / FPS;
        f.vz -= gravity / FPS;
      }
      if (f.state === 'air') {
        if (f.z <= 0) {
          f.z = f.vx = f.vz = 0;
          if (f._knockdown) {
            this._emit('land', f);
            enterState(f, 'down', 20);
            f.inv = 49 / FPS;
          } else {
            enterState(f, 'idle');
          }
        }
      } else if (f._length > 0 && f._frame >= f._length) {
        f.z = f.vx = f.vy = f.vz = 0;
        if (f.state === 'down') enterState(f, 'rise', 15);
        else enterState(f, 'idle');
      }
      f.z = Math.max(0, f.z);
    }

    _control(f, other) {
      const { x, y, held, queue } = f._input;
      const free = isFree(f);
      const attack = f.state === 'attack';
      const punch = attack && punches[f.stage - 1];
      const cancel = f.parry || (attack && f._connected && f._frame >= punch.active + 2);
      const linked = queue.s2 > 0 && !f.cd.s2 && (!f.powered || f._frame >= chargedCancel) &&
        (f._pursuit > 0 || this._well(f));
      if (attack && f.stage === 4 && f._frame >= 2 && f._frame <= 11 && queue.attack === 15) {
        f.variant = 'black';
        queue.attack = 0;
      }
      const wantsAttack = queue.attack > 0 || held.attack;
      if (free) f.face = direction(f, other);
      if (queue.dodge > 0 && !f._recoil && f.cd.dodge === 0 && (free || isHurt(f) || attack)) {
        this._dodge(f, other);
      } else if (free && queue.guard > 0 && !f.cd.guard) {
        this._cast(f, other, 'guard');
      } else if (this.time > 0 && (free || cancel) && queue.ult > 0 && f.cd.ult === 0 && f.energy >= 100) {
        this._cast(f, other, 'ult');
      } else if (this.time > 0 && this.extras && (free || cancel) && queue.special > 0 && !f.cd.ult && f.energy >= 100) {
        this._cast(f, other, 'special');
      } else if ((free || cancel || (f.state === 's1' && linked)) && queue.s2 > 0 && f.cd.s2 === 0) {
        this._cast(f, other, 's2');
      } else if ((free || cancel) && queue.s1 > 0 && f.cd.s1 === 0) {
        this._cast(f, other, 's1');
      } else if (wantsAttack && (free || f.parry || (attack && f.stage < 4 && f._frame >= punch.next))) {
        this._cast(f, other, 'attack', attack ? f.stage + 1 : 1);
      } else if (free) {
        const moving = Math.abs(x) + Math.abs(y) > .001;
        if ((f.state === 'run') !== moving) enterState(f, moving ? 'run' : 'idle');
        f.vx = x * 438;
        f.vy = y * 232;
        f.x = clampX(f.x + f.vx / FPS);
        f.y = clampY(f.y + f.vy / FPS);
      } else if (attack && f._frame <= punch.active) {
        const delta = (other.x - f.x) * f.face;
        f.x = clampX(f.x + f.face * clamp(delta - spacing, 0, punch.drive / punch.active));
      } else if (f.hero === 1 && f.state === 's2' && f._frame > 7 && f._frame <= 27) {
        const pursuit = f.variant === 'pursuit';
        let move = pursuit ? (f._frame <= 17 ? 126 : 8) : 625 / 20;
        const ahead = (other.x - f.x) * f.face;
        if (ahead > edgeEpsilon && Math.abs(other.y - f.y) < (pursuit ? 145 : 90)) move = clamp(ahead - spacing, 0, move);
        f.x = clampX(f.x + move * f.face);
        const track = pursuit ? 8 : 2.5;
        f.y = clampY(f.y + clamp(other.y - f.y, -track, track));
      }
      if (f._charging) this._charge(f);
      if (f._pursuit) f._pursuit--;
      for (const key of keys) if (queue[key] > 0) queue[key]--;
    }

    _separate(a, b) {
      // 两人同时挤到墙边且横坐标完全重合时，沿用上一帧的左右关系。
      if (Math.abs(b.x - a.x) > edgeEpsilon) this._side = Math.sign(b.x - a.x);
      if (a.z > 40 || b.z > 40 || a.state === 'dodge' || b.state === 'dodge') return;
      // 同一条线上给伸拳留出间距。错开纵深后逐渐缩小阻挡，仍可绕到背后。
      const depth = Math.max(0, Math.abs(b.y - a.y) - 18) / 44;
      if (depth >= 1 || Math.abs(b.x - a.x) >= spacing) return;
      const half = spacing / 2 * Math.sqrt(1 - depth ** 2);
      if (Math.abs(b.x - a.x) >= half * 2) return;
      const sign = this._side;
      const mid = clamp((a.x + b.x) / 2, bounds.left + half, bounds.right - half);
      a.x = clampX(mid - half * sign);
      b.x = clampX(mid + half * sign);
    }

    _dodge(f, other) {
      const escape = isHurt(f);
      const from = { fromX: f.x, fromY: f.y, fromZ: f.z, escape };
      const input = f._input;
      if (escape) {
        let dest = other.x - other.face * 138;
        if (Math.abs(clampX(dest) - other.x) < 94 - edgeEpsilon) dest = other.x + other.face * 138;
        f.x = clampX(dest);
        f.y = other.y;
      } else {
        const norm = Math.hypot(input.x, input.y);
        const dx = norm > .05 ? input.x / norm : f.face;
        const dy = norm > .05 ? input.y / norm : 0;
        f.x = clampX(f.x + dx * 295);
        f.y = clampY(f.y + dy * 156);
      }
      f.z = f.vx = f.vy = f.vz = 0;
      f.face = direction(f, other);
      f.inv = (escape ? 40 : 25) / FPS;
      f.cd.dodge = this.cooldowns.dodge;
      input.queue = {};
      enterState(f, 'dodge', 12);
      this._emit('cast', f, { move: 'dodge', stage: 0 });
      this._emit('teleport', f, from);
    }

    _cast(f, other, move, stage = 0) {
      f.face = direction(f, other);
      f._serial++;
      f._input.queue[move] = 0;
      f.vx = f.vy = 0;
      if (move !== 'attack') f.cd[move] = this.cooldowns[move];
      const frames = move === 'guard' ? guardFrames + guardRecovery :
        move === 'special' ? heroes[f.hero].moves.special.frames : move === 'attack' ? punches[stage - 1].frames :
        move === 's1' ? (f.hero ? 30 : 32) : move === 's2' ? (f.hero ? 40 : 35) : 68;
      enterState(f, move, frames, stage);
      if (move === 's1') f._charging = f._input.held.s1;
      if (move === 's2') {
        const well = this._well(f);
        if (well) {
          f.variant = well.variant = 'purple';
          f._focus = { x: well.tx, y: well.ty };
        } else if (f._pursuit > 0) {
          f.variant = 'pursuit';
          f._pursuit = 0;
        }
      }
      const clash = move === 'ult' && !!this.cinematic;
      this._emit('cast', f, { move, stage, clash });
      if (move === 'special') f.energy = 0;
      if (move === 'ult') {
        f.energy = 0;
        f.inv = 55 / FPS;
        this._emit('ult', f, { clash });
        if (clash) return this._clash();
        const cut = { id: f.id, hero: f.hero, other: 1 - f.id, clash: false, t: 0, duration: .8, _frame: 0 };
        this.cinematic = cut;
        if (this.mode === 'cpu' && this.canCounter(1)) {
          const cfg = bots[this.difficulty];
          if (this._rand() < cfg.clash) cut._counterAt = cfg.reaction + Math.floor(this._rand() * 9);
        }
        if (f.hero) this._spawn(f, 'storm', f.x + f.face * 305, f.y, 148, 655, 176, 66);
        else this._spawn(f, 'nova', f.x + clamp(other.x - f.x, -650, 650), other.y, 148, 416, 155, 66);
      }
    }

    _charge(f) {
      f.charge = Math.min(1, f._frame / chargeFrames);
      if (f._frame !== chargeFrames) return;
      f.powered = true;
      f._length = f.hero ? 50 : 48;
      f.duration = f._length / FPS;
      for (const fx of this.effects) {
        if (fx.id !== f.id || fx._serial !== f._serial) continue;
        fx.powered = true;
        if (fx.kind === 'well') {
          fx.rx = 264;
          fx.ry = 118;
          fx.duration = (fx._travel + 60) / FPS;
        }
      }
      this._emit('empower', f, { move: 's1' });
    }

    _spawn(f, kind, x, y, z, rx, ry, frames) {
      const fx = { kind, id: f.id, hero: f.hero, face: f.face, x, y, z, rx, ry, variant: f.variant,
        powered: f.powered, t: 0, duration: frames / FPS, _frame: 0, _serial: f._serial, _hits: 0 };
      this.effects.push(fx);
      return fx;
    }

    _strikes(f, v, hits) {
      const n = f._frame;
      if (f.state === 'attack') {
        const p = punches[f.stage - 1];
        const dx = (v.x - f.x) * f.face;
        if (n >= p.active && n <= p.active + 2 && !f._connected && !f._blocked &&
            v.inv === 0 && dx >= -20 - edgeEpsilon && dx <= p.reach + edgeEpsilon &&
            Math.abs(v.y - f.y) <= p.depth + edgeEpsilon && v.z < 202) {
          // 格挡消耗这一拳的判定，但不给进攻方命中取消或再次命中的机会。
          f._blocked = guarding(v, f.face);
          f._connected = !f._blocked;
          const data = f.variant === 'black' ? { ...p, damage: variants.black.damage, push: 825, lift: 790 } : p;
          hits.push({ f, v, move: 'attack', stage: f.stage, face: f.face, variant: f.variant, data });
        }
      } else if (f.state === 's1' && f.hero === 0 && n === 12) {
        const x = clampX(f.x + f.face * 114);
        const dst = clampX(f.x + f.face * clamp((v.x - f.x) * f.face, 210, 615));
        const travel = Math.max(1, Math.ceil((Math.abs(dst - x) - edgeEpsilon) / 20));
        const fx = this._spawn(f, 'well', x, f.y, 138, 203, 92, travel + 42);
        Object.assign(fx, { sx: x, sy: f.y, tx: dst, ty: f.y + clamp(v.y - f.y, -48, 48),
          travel: travel / FPS, _travel: travel });
      } else if (f.state === 's1' && f.hero === 1) {
        if (n === 10 || (f.powered && (n === chargeFrames || n === 34))) {
          const volley = n === 10 ? 0 : n === chargeFrames ? 1 : 2;
          const y = f.y + [0, -42, 42][volley];
          this._spawn(f, 'slash', f.x + f.face * 130, y, 140, 100, 65, 48).volley = volley;
        }
      } else if (f.state === 's2' && f.hero === 0 && n === 12) {
        if (f.variant === 'purple') {
          this.effects = this.effects.filter(fx => fx.kind !== 'well' || fx.id !== f.id || fx.variant !== 'purple');
          const fx = this._spawn(f, 'burst', f._focus.x, f._focus.y, 142, 396, 134, 22);
          fx.sx = f.x;
          fx.sy = f.y;
        } else {
          this._spawn(f, 'burst', f.x + f.face * 100, f.y, 142, 334, 112, 22);
        }
      } else if (f.state === 's2' && f.hero === 1 && n === 7) {
        this._spawn(f, 'rush', f.x + f.face * palm, f.y, 140, 55, 58, 29);
      } else if (f.state === 'special') {
        const spec = heroes[f.hero].moves.special;
        if (n !== spec.release) return;
        const x = f.x + f.face * 136;
        const fx = this._spawn(f, spec.kind, x, f.y, spec.z, spec.rx, spec.ry, spec.life);
        Object.assign(fx, { sx: x, sy: f.y, vx: f.face * spec.speed * FPS, spent: false });
        this._emit('launch', f, { move: 'special', kind: spec.kind, x, z: spec.z });
      }
    }

    // 逐帧检测弹道扫过的整段距离，纵深擦边时也不能让高速箭跳过目标。
    _projectile(fx, f, v, hits) {
      const travel = fx._frame ? Math.abs(fx.vx) / FPS : 0;
      const ahead = (v.x - fx.x) * fx.face;
      const dx = ahead - clamp(ahead, 0, travel);
      fx.x += fx.face * travel;
      if (!fx.spent && !v.inv && v.z <= 216 && inEllipse(fx, dx, v.y - fx.y)) {
        fx.spent = true;
        const data = { damage: heroes[fx.hero].moves.special.damage, push: 1120, lift: 875, heavy: true };
        hits.push({ f, v, move: 'special', stage: ++fx._hits, face: fx.face, variant: '', data });
        if (fx.kind === 'arrow') return false;
      }
      return fx.x >= -fx.rx && fx.x <= 1600 + fx.rx;
    }

    _effect(fx, hits, pulls) {
      const f = this.fighters[fx.id], v = this.fighters[1 - fx.id];
      const n = fx._frame;
      if (fx.t >= fx.duration) return false;
      if (fx.kind === 'hollow' || fx.kind === 'arrow') return this._projectile(fx, f, v, hits);
      if (fx.kind === 'well') {
        if (f.variant !== 'purple') fx.variant = '';
        const u = Math.min(1, n / fx._travel);
        fx.x = fx.sx + (fx.tx - fx.sx) * u;
        fx.y = fx.sy + (fx.ty - fx.sy) * u;
      } else if (fx.kind === 'slash') {
        if (n > 0) fx.x += fx.face * 25;
        if (fx.x < -100 || fx.x > 1700) return false;
      } else if (fx.kind === 'rush') {
        if (f.state !== 's2' || fx._serial !== f._serial) return false;
        fx.x = f.x + fx.face * palm;
        fx.y = f.y;
      }
      const dx = v.x - fx.x, dy = v.y - fx.y;
      const overlap = !v.inv && v.z <= 216 && inEllipse(fx, dx, dy);
      if (fx.kind === 'rush') {
        // 捌随手掌移动。只有手能触到对手时才出刀，包括最后一击。
        f.contact = fx.contact = n <= 21 && overlap && v.z <= fx.z;
        if (!fx.contact) return true;
      } else if (!overlap) return true;
      let data, move, face = fx.face;
      if (fx.kind === 'well') {
        const pulse = n - fx._travel;
        const collapse = fx.powered ? 50 : 34;
        move = 's1';
        if (pulse >= 0 && pulse <= collapse) {
          if (!guarding(v, face)) pulls.push({ v, dx: -dx * (fx.powered ? .20 : .14), dy: -dy * (fx.powered ? .22 : .16) });
          if (pulse % 8 === 0 && pulse <= (fx.powered ? 40 : 24)) data = { damage: 20, stun: 12, push: 0 };
          if (pulse === collapse) data = { damage: fx.powered ? 60 : 35, lift: 390, push: 70 };
        }
      } else if (fx.kind === 'burst') {
        move = 's2';
        // 判定中心稍向前移，但贴身命中仍将对手推离施法者。
        face = direction(f, v);
        if (n >= 3 && n <= 9 && !fx._hits) {
          data = fx.variant === 'purple' ? { damage: variants.purple.damage, push: 1120, lift: 850, heavy: true } :
            { damage: 153, push: 970, lift: 770, heavy: true };
        }
      } else if (fx.kind === 'slash') {
        move = 's1';
        if (!fx._hits) data = { damage: slashDamage[fx.volley], push: fx.volley ? 90 : 190, stun: fx.volley ? 16 : 25 };
      } else if (fx.kind === 'rush') {
        move = 's2';
        const cuts = fx.variant === 'pursuit' ? pursuitDamage : cleaveDamage;
        if (n < 21 && fx._hits < 3 && (fx._hits === 0 || n - fx._last >= 5)) {
          data = { damage: cuts[fx._hits], push: 92, stun: 14 };
        }
        if (n === 21) data = { damage: cuts[3], lift: 655, push: 635, heavy: true };
      } else if (fx.kind === 'nova') {
        move = 'ult';
        if (n >= 14 && n <= 50 && (n - 14) % 6 === 0) {
          data = n < 50 ? { damage: 24, push: 0, stun: 12 } :
            { damage: 178, lift: 865, push: 1005, heavy: true };
        }
      } else if (fx.kind === 'storm') {
        move = 'ult';
        if (n >= 14 && n <= 46 && (n - 14) % 4 === 0) data = { damage: 19, push: 0, stun: 10 };
        if (n === 52) data = { damage: 145, lift: 825, push: 1100, heavy: true };
      }
      if (data) {
        fx._last = n;
        fx._hits++;
        const variant = fx.kind === 'well' ? '' : fx.variant;
        const stage = fx.kind === 'slash' ? fx.volley + 1 : fx._hits;
        hits.push({ f, v, move, stage, face, variant, powered: fx.powered, volley: fx.volley, data });
      }
      return true;
    }

    _apply({ f, v, move, stage, face, data, variant, powered = false, volley }) {
      if (v.hp <= 0) return;
      const heavy = !!data.heavy, fullCost = move === 'ult' || move === 'special';
      // 格挡固定朝向。挡下的攻击不算命中，不触发连击、追斩、受创语音或回能。
      if (!fullCost && guarding(v, face)) {
        const perfect = v._frame < parryFrames;
        const damage = perfect ? 0 : Math.round(data.damage / 4);
        if (perfect) v.parry = true;
        if (damage) {
          v.hp = Math.max(this.mode === 'training' ? 1 : 0, v.hp - damage);
          v._hurtTime = 2;
        }
        this._emit('block', v, { target: f.id, move, stage, damage, perfect, z: v.z + 140 });
        this._stop = Math.max(this._stop, perfect ? 5 : 2);
        return;
      }
      // 消耗四格的招式独立计算伤害，命中不返还施术者能量。
      const scale = fullCost ? 1 : clamp(1 - (f._comboDamage - 220) / 520, .48, 1);
      const damage = Math.round(data.damage * scale);
      if (!f._comboDamage) f.combo = 0;
      f.combo++;
      f.comboTime = 1.15;
      f._comboDamage += damage;
      if (move === 's1' && f.hero === 1) f._pursuit = 45;
      if (!fullCost) f.energy = Math.min(100, f.energy + damage * .0685);
      v.energy = Math.min(100, v.energy + damage * .0525);
      v.hp = Math.max(this.mode === 'training' ? 1 : 0, v.hp - damage);
      v.flash = 5 / FPS;
      v._hurtTime = 2;
      v.face = -face;
      v.vx = data.push * face;
      v.vy = 0;
      this._emit('hit', f, { target: v.id, x: v.x, y: v.y, z: v.z + 140, face,
        damage, move, stage, combo: f.combo, heavy, variant, powered, volley });
      if (data.lift) {
        v.vz = data.lift;
        v._knockdown = heavy;
        const airTime = (v.vz + Math.sqrt(v.vz ** 2 + 2 * gravity * v.z)) / gravity;
        enterState(v, 'air', Math.ceil(airTime * FPS));
        // 墙角仍可追击一次，长连段重击及奥义收尾后强制落地保护。
        if (heavy && (fullCost || f._comboDamage >= 320)) v.inv = v.duration + 1 / FPS;
      } else {
        // 空中被轻击追打时沿抛物线落下，避免一帧内从半空跳回地面。
        const time = data.stun / FPS;
        v.vz = v.z > 0 ? gravity * time / 2 - v.z / time : 0;
        enterState(v, 'hit', data.stun);
      }
      const impact = variant === 'purple' || variant === 'black' ? 8 :
        heavy ? (fullCost ? 9 : 6) : move === 'attack' ? 3 : data.damage > 60 ? 4 : 1;
      this._stop = Math.max(this._stop, impact);
    }

    // AI 只读取已经发生的动作和可见弹道，以同样的按键、冷却和前后摇行动。
    _decide(f, other) {
      const cfg = bots[this.difficulty];
      const ai = f._brain || (f._brain = {
        delay: cfg.wait, walk: {}, escape: -1, chain: 0, cancel: false
      });
      const rand = () => this._rand();
      const dx = other.x - f.x, dy = other.y - f.y;
      const dist = Math.abs(dx), depth = Math.abs(dy);
      const forward = direction(f, other);
      if (f._recoil) return {};
      if (isHurt(f)) {
        if (ai.escape === -1) ai.escape = rand() < cfg.escape ? cfg.reaction + Math.floor(rand() * 7) : -2;
        if (ai.escape > 0) ai.escape--;
        if (ai.escape === 0 && !f.cd.dodge) return { dodge: true };
        ai.walk = {};
        ai.delay = Math.floor(cfg.think * .4);
        return {};
      }
      ai.escape = -1;
      if (f.parry && dist <= 210 && depth <= 62 && !other.inv) {
        ai.chain = cfg.chain;
        ai.cancel = false;
        return { attack: true };
      }
      // 起手时只决定一次是否蓄力，后续和玩家一样需要连续按住。
      if (f.state === 's1' && f._frame < chargeFrames) {
        if (f._frame === 0) ai.hold = dist > 225 && rand() < cfg.hold;
        if (ai.hold) return { s1: true };
      }
      // 每个衔接窗口只判断一次，电脑同样要等可见前招或命中确认。
      const delay = Math.floor(cfg.reaction / 2);
      if (f.link === 'pursuit' && f._pursuit === 45 - delay && !other.inv && rand() < cfg.link) return { s2: true };
      if (f.link === 'purple') {
        const well = this._well(f);
        if (well._frame === 12 + delay && Math.abs(other.x - well.tx) < 355 && other.inv < .2 && rand() < cfg.link) {
          return { s2: true };
        }
      }
      if (f.state === 'attack') {
        if (f.link === 'black' && f._frame === 5 && rand() < cfg.link * .75) return { attack: true };
        if (ai.cancel && f.stage >= 2 && f._connected && f._frame >= punches[f.stage - 1].active + 2) {
          ai.cancel = false;
          if (f.energy >= 100 && !f.cd.ult) return { ult: true };
          if (!f.cd.s2 && dist < 310) return { s2: true };
          if (!f.cd.s1 && dist < 520) return { s1: true };
        }
        return { attack: f.stage < ai.chain };
      }
      if (!isFree(f)) {
        if (f.state === 'dodge') ai.delay = Math.floor(cfg.think * .25);
        return {};
      }
      // 重击后可趁对手倒地拉开距离。每次只选择一次，等保护接近结束再放箭或茈。
      const spec = heroes[f.hero].moves.special;
      if (this.extras && f.energy >= 100 && !f.cd.ult && depth < spec.ry * .75 &&
          (other.state === 'down' || (other.state === 'air' && other._knockdown && other.vz < 0))) {
        if (ai.prepare === undefined) ai.prepare = rand() < .42;
        if (ai.prepare) {
          if (other.state === 'down' && other.inv * FPS <= spec.release - 3) return { special: true };
          return { x: dist < 340 ? -forward * .85 : 0 };
        }
      } else ai.prepare = undefined;
      if (ai.delay-- > 0) return ai.walk;
      ai.delay = Math.floor(cfg.think * (.78 + .46 * rand()));
      ai.walk = {};
      // 只在正常决策时机响应已可见的攻击。身后的飞斩和四格招式不能格挡。
      if (!f.cd.guard && !f.inv) {
        const melee = other.state === 'attack' && !other._connected && other._frame < punches[other.stage - 1].active &&
          dist <= 268 && depth <= 78 && (f.x - other.x) * other.face > 0;
        const skill = other.state === 's2' && other._frame < 12 && depth < 90 && dist < (other.hero ? 570 : 408);
        const incoming = this.effects.some(fx => fx.id !== f.id && fx.face === -forward && (
          fx.kind === 'slash' && !fx._hits && (f.x - fx.x) * fx.face > 0 && Math.abs(fx.x - f.x) < 450 && Math.abs(fx.y - f.y) < 65 ||
          fx.kind === 'well' && Math.abs(fx.tx - f.x) < fx.rx && Math.abs(fx.ty - f.y) < fx.ry
        ));
        if ((melee || skill || incoming) && rand() < cfg.guard) return { guard: true };
      }
      const winding = this.extras && other.state === 'special' && other._frame >= cfg.reaction &&
        other._frame < heroes[other.hero].moves.special.release && depth < heroes[other.hero].moves.special.ry &&
        (f.x - other.x) * other.face > 0;
      const threat = winding || this.effects.some(fx => fx.id !== f.id && (
        (fx.kind === 'arrow' || fx.kind === 'hollow') && !fx.spent && (f.x - fx.x) * fx.face > 0 && Math.abs(fx.y - f.y) <= fx.ry ||
        fx.kind === 'slash' && (f.x - fx.x) * fx.face > 0 && Math.abs(fx.x - f.x) < 520 && Math.abs(fx.y - f.y) < 75 ||
        (fx.kind === 'well' || fx.kind === 'nova' || fx.kind === 'storm') && Math.abs(fx.x - f.x) < fx.rx + 64
      ));
      if (threat && rand() < cfg.evade) {
        const y = f.y > 622 ? -1 : 1;
        if (!f.cd.dodge && rand() < .52) return { y, x: forward * .5, dodge: true };
        return ai.walk = { y };
      }
      if (rand() < cfg.pause) {
        if (dist < 250 && rand() < .6) ai.walk = { x: -forward * .62, y: rand() * 2 - 1 };
        return ai.walk;
      }
      const exposed = other.inv < .18;
      if (this.extras && f.energy >= 100 && !f.cd.ult && exposed && dist > 460 &&
          depth < spec.ry * .75 && rand() < (dist > 800 ? .8 : .4)) return { special: true };
      if (f.energy >= 100 && !f.cd.ult && exposed && dist < 800 && depth < 110 && rand() < .79) {
        return { ult: true };
      }
      if (exposed && depth <= 61 && dist < 211 && rand() < .83) {
        ai.chain = Math.max(1, Math.min(4, cfg.chain + (rand() < .67 ? 1 : -1)));
        ai.cancel = rand() < cfg.cancel;
        return { attack: true };
      }
      if (exposed && !f.cd.s2 && dist < (f.hero ? 706 : 384) && depth < 83 && rand() < .74) return { s2: true };
      if (exposed && !f.cd.s1 && dist < (f.hero ? 1170 : 790) && depth < (f.hero ? 66 : 104) && rand() < .73) return { s1: true };
      if (!exposed && dist < 190) return ai.walk = { x: -forward * .6 };
      const x = dist > 133 ? forward : 0;
      const y = depth > 29 ? Math.sign(dy) * Math.min(1, depth * FPS / (232 * ai.delay)) : 0;
      return ai.walk = { x, y };
    }
  }

  Duel.HEROES = heroes;
  Duel.VARIANTS = variants;
  Duel.BOUNDS = bounds;
  Duel.FPS = FPS;
  Duel.ROUND_SECONDS = roundSeconds;
  Duel.MAX_HP = maxHP;
  Duel.GUARD_FRAMES = guardFrames;
  Duel.PARRY_FRAMES = parryFrames;
  Duel.CHARGE_FRAMES = chargeFrames;
  root.Duel = Duel;
  if (typeof module !== 'undefined' && module.exports) module.exports = Duel;
})(globalThis);
