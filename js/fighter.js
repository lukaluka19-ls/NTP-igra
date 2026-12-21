'use strict';
// ============================================================
//  FIGHTER
// ============================================================
const MAX_ARMOR = 30;
const GROUND_FREE = ['idle', 'walk', 'crouch', 'block', 'crouchblock'];
class Fighter {
  constructor(char, idx, cpu) {
    this.char = char; this.idx = idx; this.cpu = cpu;
    this.colors = { skin: char.skin, shorts: char.shorts, trim: char.trim, gloves: char.gloves };
    this.healUsed = false;                       // CORBA: once per match
    this.ai = { t: 0, hold: {}, taps: [], gap: 0, tapGap: 5 };
    this.reset();
  }
  reset() {
    this.x = STAGE_W / 2 + (this.idx === 0 ? -230 : 230); this.y = GROUND; this.floorY = GROUND;
    this.vx = 0; this.vy = 0; this.facing = this.idx === 0 ? 1 : -1;
    this.hp = MAX_HP; this.dispHp = MAX_HP; this.lastHit = -999; this.armor = MAX_ARMOR;
    this.state = 'idle'; this.t = 0; this.stun = 0; this.attack = null;
    this.rot = 0; this.lift = 0; this.spin = false; this.ko = false; this.juggles = 0; this.combo = 0;
    this.pose = Object.assign({ bob: 0 }, POSES.idle); this.pv = {}; for (const k of PKEYS) this.pv[k] = 0;
    this.walkPhase = 0; this.input = BLANK; this.dirs = []; this.clicks = []; this.queue = null; this.healReq = 0;
    this.wasCrouch = false; this.guard = null; this.airAttacked = false;
    this.sigCd = 0; this.sigHit = false; this.buff = 0; this.scale = 1; this.burn = 0;
    this.grab = null; this.heldBy = null; this.dizzyNext = false;
    this.squash = 1; this.squashT = 1; this.headSnap = 0; this.trail = []; this.gone = false;
    this.computeSkeleton();
  }
  get grounded() { return this.y >= GROUND - 0.01; }
  get sig() { return this.char.signature; }
  setState(s) { this.state = s; this.t = 0; }
  faceOpp(o) { if (Math.abs(o.x - this.x) > 4) this.facing = o.x > this.x ? 1 : -1; }
  invuln() { return this.ko || this.gone || ['down', 'getup', 'held', 'victim', 'fat'].includes(this.state) || (this.state === 'fall' && this.juggles >= 3); }

  // ---------- input history ----------
  recordDirs(I) {
    const rel = left => ((left ? -1 : 1) === this.facing ? 'F' : 'B');
    const push = k => this.dirs.push({ k, f: G.frame });
    if (I.tLeft) push(rel(true));
    if (I.tRight) push(rel(false));
    if (I.tDown) push('D');
    while (this.dirs.length > 8) this.dirs.shift();
  }
  seqDir(str, span) {
    const h = this.dirs;
    if (h.length < str.length) return false;
    const tail = h.slice(-str.length);
    for (let i = 0; i < str.length; i++) if (tail[i].k !== str[i]) return false;
    const last = tail[tail.length - 1].f;
    return G.frame - last <= 2 && last - tail[0].f <= span;
  }
  // the mouse clicks that belong to the current string (gaps of at most 26 frames)
  clickStr() {
    const c = this.clicks; let s = '', prev = G.frame;
    for (let i = c.length - 1; i >= 0; i--) {
      if (prev - c[i].f > 26 || G.frame - c[i].f > 90) break;
      s = c[i].k + s; prev = c[i].f;
    }
    return s;
  }
  onClick(k) {
    this.clicks.push({ k, f: G.frame });
    while (this.clicks.length > 6) this.clicks.shift();
    this.queue = { k, s: this.clickStr(), f: G.frame };
  }
  // run the buffered click if the fighter is able to act
  tryAct(o, mode) {
    const q = this.queue;
    if (!q) return false;
    if (G.frame - q.f > 30) { this.queue = null; return false; }
    if (q.s.endsWith('LRRL') && this.sigCd === 0 && this.grounded && mode !== 'air') {
      this.queue = null; this.clicks.length = 0; this.startSig(o); return true;
    }
    if (mode === 'cancel' && !this.attack.hit) return false;      // a whiffed move must recover fully
    this.queue = null;
    if (mode === 'air') {
      if (this.airAttacked) return false;
      this.airAttacked = true; this.startAttack(q.k === 'L' ? 'jpunch' : 'jkick'); return true;
    }
    const I = this.input, fwd = (I.right ? 1 : 0) - (I.left ? 1 : 0), toward = fwd === this.facing;
    let m;
    if (I.down) m = q.k === 'L' ? 'uppercut' : 'sweep';
    else if (q.k === 'R' && toward && mode !== 'cancel' && Math.abs(o.x - this.x) < 120 && o.grounded && !o.invuln() && o.state !== 'held') { this.startThrow(o); return true; }
    else if (q.s.endsWith('LLR')) m = 'roundhouse';
    else if (q.s.endsWith('LRL')) m = 'hook';
    else if (q.s.endsWith('RR')) m = 'bodykick';
    else m = q.k === 'L' ? 'jab' : 'cross';
    this.startAttack(m);
    if (mode === 'run') this.vx = this.facing * 6;
    return true;
  }

  update(o) {
    if (this.gone) return;
    const I = this.input;
    this.recordDirs(I);
    if (I.lp) this.onClick('L');
    if (I.rp) this.onClick('R');
    if (I.heal) this.healReq = 10; else if (this.healReq > 0) this.healReq--;
    this.t++;
    if (this.sigCd > 0) this.sigCd--;
    if (this.buff > 0) { this.buff--; if (G.frame % 3 === 0) G.effects.push(aura(this)); }
    this.scale += ((this.buff > 0 ? 1.25 : 1) - this.scale) * 0.06;
    this.squash += (this.squashT - this.squash) * 0.35;
    this.headSnap *= 0.82;
    if (this.burn > 0) {
      this.burn--;
      if (this.hp > 1 && !this.ko) { this.hp = Math.max(1, this.hp - 0.07); this.lastHit = G.frame; }
      if (G.frame % 2 === 0) G.effects.push(tokenBit(this));
    }
    if (!GROUND_FREE.includes(this.state) && this.state !== 'blockstun') this.guard = null;
    const wasAir = !this.grounded;

    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': case 'block': case 'crouchblock':
        this.groundControl(o); break;
      case 'land': this.vx *= 0.6; if (this.t >= 5) { this.setState('idle'); this.groundControl(o); } break;
      case 'jump': this.tryAct(o, 'air'); break;
      case 'attack': {
        const a = this.attack; a.f++;
        if (this.grounded && !a.air) this.vx *= 0.8;
        if (!a.air && a.f > a.startup + a.active && this.tryAct(o, 'cancel')) break;
        if (a.f >= a.startup + a.active + a.recover) { this.attack = null; this.setState(this.grounded ? (I.down ? 'crouch' : 'idle') : 'jump'); }
        break;
      }
      case 'run':
        this.vx = this.facing * 10.5;
        if (G.frame % 3 === 0) G.effects.push(dust(this.x - this.facing * 20, GROUND));
        if (this.tryAct(o, 'run')) break;
        if (this.t > 16) this.setState('idle');
        break;
      case 'backdash': break;
      case 'hit': if (--this.stun <= 0) this.endStun(); this.vx *= 0.85; break;
      case 'blockstun': if (--this.stun <= 0) this.setState(this.wasCrouch ? 'crouchblock' : 'block'); this.vx *= 0.8; break;
      case 'fall': if (this.spin) this.rot += -this.facing * 0.45; break;
      case 'down': this.vx *= 0.8; if (!this.ko && this.t > (this.dizzyNext ? 30 : 50)) this.setState('getup'); break;
      case 'getup': if (this.t > 22) { this.juggles = 0; this.endStun(); } break;
      case 'held': break;
      case 'dizzy': case 'victim': case 'fat': this.vx *= 0.8; break;
      case 'throw': this.updateThrow(); break;
      case 'heal':
        this.vx = 0;
        if (this.hp > 0 && !this.ko) {
          const before = this.hp;
          this.hp = Math.min(MAX_HP, this.hp + CORBA_HEAL / CORBA_TIME);
          this.dispHp = Math.max(this.dispHp, this.hp);
          this.healed += this.hp - before;
        }
        if (this.t % 4 === 0) G.effects.push(healBit(this));
        if (this.t % 20 === 0) sfx('slurp');
        if (this.t >= CORBA_TIME) {
          sfx('heal');
          popText(this.x, GROUND - 330, '+' + Math.round(this.healed) + ' HP', 40, 'green');
          this.setState('idle');
        }
        break;
      case 'sig': if (this.updateSig(o)) this.setState(this.grounded ? 'idle' : 'jump'); break;
      case 'win': this.vx = 0; break;
    }
    if (this.state === 'held' && (!this.heldBy || this.heldBy.state !== 'throw')) { this.heldBy = null; this.setState('fall'); this.vy = -3; }

    if (this.state !== 'held') {
      this.vy += GRAV; this.x += this.vx; this.y += this.vy;
      if (this.y >= GROUND) { this.y = GROUND; if (wasAir && this.vy > 0) this.land(o); this.vy = 0; }
      if (!(this.ko && this.y < GROUND - 200)) this.x = clamp(this.x, 60, STAGE_W - 60);
    }
    if (this.ko && this.y < -300) this.gone = true;
    if (!['hit', 'fall', 'blockstun', 'held'].includes(this.state)) this.combo = 0;

    this.updatePose();
    this.computeSkeleton();
    // after-images for fast / special moves
    const fast = ['run', 'sig', 'fat', 'backdash'].includes(this.state) || (this.state === 'attack' && this.attack.heavy) || (this.state === 'fall' && this.spin);
    if (fast && G.frame % 2 === 0) this.trail.push({ x: this.x, y: this.y, lift: this.lift, rot: this.rot, facing: this.facing, scale: this.scale, squash: this.squash, sk: this.sk });
    else if (!fast && this.trail.length && G.frame % 2 === 0) this.trail.shift();
    while (this.trail.length > 5) this.trail.shift();
    if (this.state === 'attack') this.checkAttack(o);
  }
  endStun() {
    if (this.dizzyNext) { this.dizzyNext = false; this.setState('dizzy'); this.vx = 0; }
    else this.setState(this.grounded ? 'idle' : 'jump');
  }
  land() {
    if (this.state === 'jump' || this.state === 'backdash' || (this.state === 'attack' && this.attack && this.attack.air)) {
      this.attack = null; this.setState('land'); this.vx *= 0.3; sfx('step');
      for (let i = 0; i < 4; i++) G.effects.push(dust(this.x + rnd(-30, 30), GROUND));
    } else if (this.state === 'fall') {
      this.setState('down'); this.vx *= 0.3; this.rot = -this.facing * Math.PI / 2; this.spin = false;
      sfx('thud'); G.shake = Math.max(G.shake, 7);
      for (let i = 0; i < 12; i++) G.effects.push(dust(this.x + rnd(-60, 60), GROUND));
    } else if (this.state === 'hit') this.vx *= 0.5;
    else if (this.state === 'sig' && this.sig === 'probaj') this.vx = 0;
  }

  // ---------- ground movement (smooth acceleration, hold BACK to block) ----------
  groundControl(o) {
    this.faceOpp(o);
    if (this.tryAct(o, 'ground')) return;
    const I = this.input;
    if (this.healReq && !this.healUsed && G.phase === 'fight') { this.healReq = 0; this.startCorba(); return; }
    if (this.seqDir('FF', 14)) { this.setState('run'); sfx('step'); return; }
    if (this.seqDir('BB', 14)) { this.setState('backdash'); this.vy = -6; this.vx = -this.facing * 9; sfx('jump'); return; }
    const fwd = (I.right ? 1 : 0) - (I.left ? 1 : 0), back = fwd !== 0 && fwd !== this.facing;
    this.guard = back ? (I.down ? 'low' : 'high') : null;
    const threat = (o.state === 'attack' && Math.abs(o.x - this.x) < 330) || o.state === 'throw' ||
                   G.projectiles.some(p => p.owner === o && Math.abs(p.x - this.x) < 380);
    if (I.up && !I.down) {
      this.setState('jump'); this.vy = JUMPV; this.vx = fwd * 5.2; this.airAttacked = false; this.guard = null; sfx('jump');
      for (let i = 0; i < 4; i++) G.effects.push(dust(this.x + rnd(-20, 20), GROUND));
      return;
    }
    if (I.down) { this.state = this.guard && threat ? 'crouchblock' : 'crouch'; this.vx *= 0.6; return; }
    if (this.guard && threat) { this.state = 'block'; this.vx *= 0.6; return; }
    if (fwd) {
      this.state = 'walk';
      const target = fwd * (back ? 3.3 : 4.4) * (this.buff > 0 ? 1.15 : 1);
      this.vx += (target - this.vx) * 0.3;
      const ph = this.walkPhase;
      this.walkPhase += this.vx * this.facing * 0.045;
      if (Math.floor(ph / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) sfx('step');
    } else { this.state = 'idle'; this.vx *= 0.7; if (Math.abs(this.vx) < 0.1) this.vx = 0; }
  }
  startAttack(name) {
    this.attack = Object.assign({ name, f: 0, hit: false }, ATTACKS[name]);
    this.setState('attack');
    if (!this.attack.air) this.vx = this.vx * 0.3 + this.facing * (this.attack.heavy ? 1.5 : 0.8);
    sfx('whoosh');
  }
  startThrow(o) {
    this.setState('throw'); this.vx = 0; this.grab = o;
    o.setState('held'); o.heldBy = this; o.vx = 0; o.vy = 0; o.attack = null;
    sfx('whoosh');
  }
  updateThrow() {
    const g = this.grab;
    if (!g) { if (this.t > 20) this.setState('idle'); return; }
    if (this.t <= 18) {
      const k = this.t / 18;
      g.x = this.x + this.facing * (70 - 50 * k);
      g.y = GROUND - 90 * Math.sin(k * Math.PI * 0.85);
      g.rot = -this.facing * k * 1.6;
    }
    if (this.t === 18) {
      g.heldBy = null; g.x = clamp(this.x - this.facing * 40, 60, STAGE_W - 60);
      this.grab = null;
      g.setState('fall');
      hitReact(this, g, THROW, [g.x, g.y - 60]);
    }
    if (this.t >= 34) this.setState('idle');
  }
  startCorba() {
    this.healUsed = true;
    this.setState('heal'); this.vx = 0; this.healed = 0; this.attack = null;
    sfx('slurp'); voice(this.char.key + '_heal', 'Chorba!', 0.9, 0.5);
    popText(this.x, GROUND - 360, 'CORBA!', 52, 'green');
  }
  // ---------- signature abilities (L R R L) ----------
  startSig(o) {
    this.setState('sig'); this.sigCd = SIG_CD; this.sigHit = false; this.vx = 0; this.attack = null;
    const S = sigOf(this.char);
    popText(this.x, GROUND - 360, S.shout, 54, this.sig === 'tokens' ? 'red' : 'gold');
    voice(this.char.key + '_special', S.voice, this.sig === 'probaj' ? 0.6 : 0.95, this.sig === 'probaj' ? 0.2 : 0.6);
    sfx('bigwhoosh');
  }
  updateSig(o) {
    const t = this.t, F = this.facing;
    switch (this.sig) {
      case 'chair':
        if (t < 22 && t % 7 === 0) G.shake = Math.max(G.shake, 2);
        if (t === 22) { spawnProj(this, 'chair', o); sfx('bigwhoosh'); }
        return t >= 40;
      case 'foosball':
        if (t < 30 && t % 6 === 0) { G.shake = Math.max(G.shake, 3); sfx('step'); }
        if (t === 30) { spawnProj(this, 'table', o); sfx('bigwhoosh'); }
        return t >= 50;
      case 'book': if (t === 14) spawnProj(this, 'book', o); return t >= 30;
      case 'barbell':
        if (t < 30 && t % 6 === 0) G.shake = Math.max(G.shake, 2);
        if (t === 30) spawnProj(this, 'barbell', o);
        return t >= 50;
      case 'tokens':
        if (t === 28) { spawnProj(this, 'swarm', o); sfx('swarm'); }
        return t >= 46;
      case 'beer':
        if (t < 75 && t % 14 === 0) sfx('glug');
        if (t === 75) {
          this.buff = 600; sfx('burp'); G.shake = 8;
          popText(this.x, GROUND - 380, 'BURP! POWER UP!', 44, 'gold');
          for (let i = 0; i < 30; i++) G.effects.push(aura(this));
        }
        return t >= 92;
      case 'probaj': {
        if (t === 1) { this.pj = 0; this.pjT = 0; }
        this.pjT++;
        if (this.pj === 0) { this.vx = this.pjT < 14 ? -F * 1.6 : 0; if (this.pjT >= 26) { this.pj = 1; this.pjT = 0; } }
        else if (this.pj === 1) {
          this.faceOpp(o); this.vx = this.facing * 10;
          if (this.pjT % 3 === 0) G.effects.push(dust(this.x - this.facing * 20, GROUND));
          if (Math.abs(o.x - this.x) < 150 || this.pjT > 55) { this.pj = 2; this.pjT = 0; }
        } else if (this.pj === 2) {
          this.vx *= 0.85;
          if (this.pjT >= 2 && this.pjT <= 10 && !this.sigHit && tryHit(this, o, PROBAJ, this.limbWorld('fToe'), 30)) { this.sigHit = true; sfx('kickball'); }
          if (this.pjT >= 16) { this.pj = 3; this.pjT = 0; }
        } else {
          if (!this.sigHit) return this.pjT >= 10;
          if (this.pjT === 4) { this.vy = -12; popText(this.x, GROUND - 360, 'SIUUUU!', 54, 'white'); say('Siuuuuuu!', 0.6, 0.9); }
          return this.pjT >= 40;
        }
        return false;
      }
    }
    return true;
  }
  limbWorld(name) { return this.toWorld(this.sk[name]); }
  checkAttack(o) {
    const a = this.attack;
    if (a.hit || a.f <= a.startup || a.f > a.startup + a.active) return;
    if (tryHit(this, o, a, this.limbWorld(a.limb), 17)) a.hit = true;
  }

  // ---------- animation (springs for smooth, weighty motion) ----------
  sigPose() {
    const P = POSES, t = this.t;
    switch (this.sig) {
      case 'chair': return t < 22 ? Object.assign({}, P.liftUp, { tA: -6 + Math.sin(t * 1.1) * 2 }) : P.throwOver;
      case 'foosball': return t < 30 ? Object.assign({}, P.liftUp, { tA: -8 + Math.sin(t * 1.3) * 3, fKn: -40, rKn: -30 }) : P.throwOver;
      case 'barbell': return t < 30 ? Object.assign({}, P.liftUp, { tA: -6 + Math.sin(t * 1.3) * 3 }) : P.throwOver;
      case 'book': return t < 14 ? P.windBack : P.throwFwd;
      case 'tokens': return P.cast;
      case 'beer': return t < 75 ? P.drink : P.flex;
      case 'probaj':
        if (!this.pj) return P.cr7;
        if (this.pj === 1) { const s = Math.sin(t * 0.9); return Object.assign({}, P.dashR, { fSh: 40 - s * 50, rSh: -20 + s * 50, fEl: 60, rEl: 60, tA: 20, fTh: 40 + s * 40, rTh: -30 - s * 40 }); }
        if (this.pj === 2) return P.bigKick;
        return this.sigHit ? P.siu : P.idle;
    }
    return P.idle;
  }
  fatPose() {
    const F = G.fat, P = POSES;
    if (!F) return P.win;
    const t = F.t;
    if (F.kind === 'chair') return t < 70 || !F.hit ? P.point : Object.assign({}, P.win, { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
    if (F.kind === 'foosball') return t < 34 ? P.foos : t < 50 ? P.bigKick : P.siu;
    return t < 26 ? P.crouch : t < 60 ? P.uppercut : P.win;
  }
  updatePose() {
    let target, a = 0.28, rotT = 0;
    const P = POSES, br = Math.sin(G.frame * 0.08 + this.idx * 2);
    switch (this.state) {
      case 'idle': target = Object.assign({}, P.idle, { tA: 8 + br * 2, fSh: 55 + br * 4, rSh: 40 - br * 3, bob: br * 2.5 }); a = 0.2; break;
      case 'walk': {
        const s = Math.sin(this.walkPhase);
        target = Object.assign({}, P.idle, { fTh: 22 + s * 20, rTh: -18 - s * 20, fKn: -28 - Math.max(0, -s) * 25, rKn: -12 - Math.max(0, s) * 25,
          fSh: 55 + s * 6, rSh: 40 - s * 6, bob: Math.abs(Math.cos(this.walkPhase)) * -4 });
        a = 0.35; break;
      }
      case 'run': { const s = Math.sin(this.t * 0.9); target = Object.assign({}, P.dashR, { fSh: 55, fEl: 110, rSh: 40, rEl: 120, tA: 25, fTh: 40 + s * 40, rTh: -30 - s * 40 }); a = 0.5; break; }
      case 'backdash': target = P.jump; a = 0.3; break;
      case 'land': target = P.land; a = 0.5; break;
      case 'crouch': target = P.crouch; a = 0.35; break;
      case 'crouchblock': target = P.cblock; a = 0.45; break;
      case 'block': target = P.block; a = 0.45; break;
      case 'blockstun': target = this.wasCrouch ? P.cblock : P.block; a = 0.45; break;
      case 'jump': target = P.jump; a = 0.22; break;
      case 'attack': {
        const at = this.attack;
        if (at.f <= at.startup + at.active) { target = P[at.pose]; a = at.f > at.startup ? 1 : 0.55; }
        else { target = at.air ? P.jump : (at.name === 'uppercut' || at.name === 'sweep' ? P.crouch : P.idle); a = 0.18; }
        break;
      }
      case 'hit': case 'held': target = P.hit; a = 0.55; break;
      case 'fall': target = P.fall; a = 0.3; rotT = -this.facing * 1.0; break;
      case 'down': target = P.down; a = 0.3; rotT = -this.facing * Math.PI / 2; break;
      case 'getup': target = P.crouch; a = 0.22; break;
      case 'dizzy': case 'victim': target = Object.assign({}, P.dizzy, { tA: 10 + Math.sin(G.frame * 0.09) * 14 }); a = 0.2; break;
      case 'throw': target = this.t < 10 ? P.grab : P.liftUp; a = 0.4; break;
      case 'heal': target = Object.assign({}, P.sip, { tA: -14 - Math.sin(this.t * 0.15) * 6 }); a = 0.3; break;
      case 'sig': target = this.sigPose(); a = 0.35; break;
      case 'fat': target = this.fatPose(); a = 0.35; break;
      case 'win': target = Object.assign({}, P.win, { fEl: Math.sin(G.frame * 0.25) * 20, bob: -Math.abs(Math.sin(G.frame * 0.12)) * 10 }); a = 0.3; break;
      default: target = P.idle;
    }
    for (const k of PKEYS) {
      if (a >= 0.95) { this.pose[k] = target[k]; this.pv[k] = 0; }
      else { this.pv[k] = this.pv[k] * 0.35 + (target[k] - this.pose[k]) * a; this.pose[k] += this.pv[k]; }
    }
    this.pose.bob += ((target.bob || 0) - this.pose.bob) * 0.3;
    if (this.state === 'held' || (this.state === 'sig' && this.sig === 'probaj' && this.pj === 3)) { }
    else if (this.state === 'fall' && this.spin) { }
    else if (this.state === 'down') this.rot = rotT;
    else this.rot += (rotT - this.rot) * (this.state === 'fall' ? 0.12 : 0.2);
    this.lift = 24 * Math.abs(Math.sin(this.rot));
  }
  computeSkeleton() { this.sk = skeleton(this.pose); }
  toWorld(p) {
    const s = this.scale, x = p[0] * this.facing * s, y = p[1] * s;
    const c = Math.cos(this.rot), sn = Math.sin(this.rot);
    return [this.x + x * c - y * sn, this.y - this.lift + x * sn + y * c];
  }
  hurtbox() {
    const sk = this.sk;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const pts = [sk.hip, sk.sh, sk.fElb, sk.rElb, sk.fKnee, sk.rKnee, sk.fAnk, sk.rAnk,
                 [sk.head[0], sk.head[1] - L.HRY], [sk.head[0] + L.HRX * 0.8, sk.head[1]], [sk.head[0] - L.HRX * 0.8, sk.head[1]]];
    for (const p of pts) {
      const w = this.toWorld(p);
      x0 = Math.min(x0, w[0]); x1 = Math.max(x1, w[0]); y0 = Math.min(y0, w[1]); y1 = Math.max(y1, w[1]);
    }
    return { x0: x0 - 12, y0: y0 - 6, x1: x1 + 12, y1: y1 + 6 };
  }
  isBlocking(type) {
    if (type === 'unblockable' || type === 'throw') return false;
    const g = this.state === 'blockstun' ? (this.wasCrouch ? 'low' : 'high') : (GROUND_FREE.includes(this.state) ? this.guard : null);
    return (g === 'high' && type !== 'low') || (g === 'low' && type !== 'overhead');
  }
}
