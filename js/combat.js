'use strict';
// ============================================================
//  COMBAT
// ============================================================
function circRect(p, r, b) {
  const cx = clamp(p[0], b.x0, b.x1), cy = clamp(p[1], b.y0, b.y1);
  return (p[0] - cx) ** 2 + (p[1] - cy) ** 2 <= r * r;
}
function tryHit(att, def, a, pt, r) {
  if (def.invuln()) return false;
  if (!circRect(pt, r, def.hurtbox())) return false;
  if (def.isBlocking(a.type)) {
    def.wasCrouch = def.state === 'crouchblock' || def.state === 'crouch' || (def.state === 'blockstun' && def.wasCrouch);
    def.hp = Math.max(1, def.hp - a.dmg * (a.big ? 0.25 : 0.1));
    def.setState('blockstun'); def.stun = a.big ? 20 : 10;
    def.vx = (a.dirX || att.facing) * (a.kb * 0.7 + 2);
    def.lastHit = G.frame;
    sparks(pt, '#9fd8ff', 10, 6); sfx('block'); G.hitstop = 3;
    G.effects.push({ type: 'ring', x: pt[0], y: pt[1], r: 8, vr: 4, life: 10, max: 10, color: '#9fd8ff' });
    return true;
  }
  hitReact(att, def, a, pt);
  return true;
}
function hitReact(att, def, a, pt) {
  const dirX = a.dirX || att.facing;
  // ---- FINISH HIM: a normal finishing blow (typing the name gives a FATALITY instead) ----
  if (def.state === 'dizzy') {
    def.ko = true; def.setState('fall'); def.vy = -21; def.vx = dirX * 20; def.spin = true; def.juggles = 9;
    for (let i = 0; i < 5; i++) G.effects.push({ type: 'ring', x: pt[0], y: pt[1], r: 10, vr: 8 + i * 5, life: 30, max: 30, color: i % 2 ? '#ffcc00' : '#ff3d00' });
    sparks(pt, '#ffcc00', 50, 16); bleed(pt, 20, dirX);
    if (def.armor > 0) { def.armor = 0; breakArmor(def); }
    G.hitstop = 16; G.shake = 28; G.flash = 0.9; G.flashColor = '#fff'; G.slowmo = 120;
    sfx('blast'); sfx('heavy');
    roundOver(att.idx, def.idx, 'finish');
    return;
  }
  const counter = def.state === 'attack' && def.attack && def.attack.f <= def.attack.startup;
  const scale = Math.max(0.4, 1 - def.combo * 0.12);
  let dmg = a.dmg * scale * (att.buff > 0 ? 1.5 : 1) * (counter ? 1.25 : 1);
  if (def.armor > 0 && a.type !== 'throw' && a.type !== 'unblockable') {
    const ab = dmg * 0.4; dmg -= ab; def.armor -= ab * 2;
    if (def.armor <= 0) { def.armor = 0; breakArmor(def); }
    else { sparks(pt, '#e8eef4', 5, 6); sfx('clank'); }
  }
  def.hp = Math.max(0, def.hp - dmg);
  def.combo++; def.lastHit = G.frame;
  if (def.combo >= 2) G.combos[att.idx] = { n: def.combo, t: 90 };
  if (counter) popText(def.x, GROUND - 300, 'COUNTER', 34, 'red');
  def.attack = null; def.queue = null;
  if (def.state === 'heal') popText(def.x, GROUND - 330, 'CORBA SPILLED!', 32, 'red');
  if (def.grab) { const g = def.grab; def.grab = null; g.heldBy = null; g.setState('fall'); g.vy = -3; }
  if (a.burn) def.burn = a.burn;
  def.headSnap = (a.type === 'high' ? 0.45 : 0.2) * -1;
  if (VO[def.char.key + '_hit'] && (a.heavy || a.big)) voice(def.char.key + '_hit');

  const air = !def.grounded || def.state === 'fall' || def.state === 'held';
  if (a.knockdown || air || def.hp <= 0) {
    def.setState('fall'); def.vy = a.launch || -9; def.vx = dirX * (a.kb || 6);
    def.juggles++; if (a.spin) def.spin = true;
  } else { def.setState('hit'); def.stun = a.stun || 16; def.vx = dirX * a.kb; }
  // pushback when the defender is against a wall
  if (def.x < 100 || def.x > STAGE_W - 100 || Math.abs(def.x - att.x) > MAX_SEP - 20) att.vx = -att.facing * Math.abs(a.kb) * 0.6;

  if (a.big) {
    sparks(pt, '#ffd54a', 30, 13); bleed(pt, 10, dirX);
    for (let i = 0; i < 2; i++) G.effects.push({ type: 'ring', x: pt[0], y: pt[1], r: 8, vr: 8 + i * 5, life: 18, max: 18, color: '#fff2b0' });
    sfx('heavy'); sfx('blast'); G.hitstop = 10; G.shake = 18;
  } else {
    sparks(pt, '#ffd54a', a.heavy ? 18 : 11, a.heavy ? 9 : 7);
    if (a.heavy) bleed(pt, 5, dirX);
    if (a.type === 'high') sweat(pt, dirX);
    G.effects.push({ type: 'ring', x: pt[0], y: pt[1], r: 6, vr: 5, life: 10, max: 10, color: '#fff2b0' });
    sfx(a.heavy ? 'heavy' : 'hit');
    G.hitstop = a.heavy ? 7 : 4; G.shake = Math.max(G.shake, a.heavy ? 10 : 5);
  }

  if (def.hp <= 0 && G.phase === 'fight') {
    if (G.wins[att.idx] + 1 >= 2) {
      def.dizzyNext = true;
      G.phase = 'finish'; G.phaseT = 0; G.finishT = 600; G.finisher = att.idx; G.typed = '';
      G.cpuType = att.cpu && Math.random() < 0.8;
      G.banner = { text: 'FINISH HIM!', t: 0, big: true, style: 'red' };
      sfx('stinger'); voice('finish_him', 'Finish him!');
    } else roundOver(att.idx, def.idx, 'ko');
  }
}
function breakArmor(f) {
  sfx('shatter');
  const c = f.toWorld(f.sk.sh);
  for (let i = 0; i < 14; i++) G.effects.push({ type: 'plate', x: c[0] + rnd(-25, 25), y: c[1] + rnd(0, 60), vx: rnd(-7, 7), vy: rnd(-11, -3),
    rot: rnd(0, 6), vr: rnd(-0.4, 0.4), w: rnd(8, 18), h: rnd(6, 14), life: 70, max: 70, color: i % 4 ? '#b9c2ca' : f.colors.trim });
  popText(f.x, GROUND - 300, 'ARMOR BROKEN', 32, 'white');
}
// ---------- particles ----------
function popText(x, y, text, size = 44, style = 'gold', life = 60) { G.effects.push({ type: 'text', x, y, text, size, style, life, max: life }); }
function sparks(p, color, n, sp) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), v = rnd(sp * 0.3, sp);
    G.effects.push({ type: 'spark', x: p[0], y: p[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(12, 24) | 0, max: 24, color, size: rnd(2, 4.5) });
  }
}
function bleed(p, n, dirX) {
  for (let i = 0; i < n; i++) G.effects.push({ type: 'blood', x: p[0], y: p[1], vx: dirX * rnd(1, 7) + rnd(-2, 2), vy: rnd(-8, -1), fy: rnd(-4, 16), life: 120, max: 120, size: rnd(2.5, 5) });
}
function sweat(p, dirX) {
  for (let i = 0; i < 7; i++) G.effects.push({ type: 'sweat', x: p[0], y: p[1], vx: dirX * rnd(1, 5), vy: rnd(-5, -1), life: 26, max: 26, size: rnd(1.5, 3) });
}
function dust(x, y) { return { type: 'dust', x, y, vx: rnd(-2, 2), vy: rnd(-2.5, -0.5), life: 30, max: 30, size: rnd(6, 14) }; }
function aura(f) {
  const hb = f.hurtbox();
  return { type: 'flame', x: rnd(hb.x0, hb.x1), y: rnd(hb.y0 + 40, hb.y1), vx: rnd(-0.5, 0.5), vy: rnd(-3, -1.5), life: 26, max: 26, size: rnd(6, 12) };
}
const TOKENS = ['token', 'tok', 'claude', '</>', '{ }', 'AI', '✱', '0x1F', 'prompt', '∑', '<|>', 'ctx'];
function healBit(f) {
  const hb = f.hurtbox();
  return { type: 'plus', x: rnd(hb.x0, hb.x1), y: rnd(hb.y0 + 30, hb.y1), vx: rnd(-0.4, 0.4), vy: rnd(-2.5, -1.2), life: 36, max: 36, size: rnd(5, 9) };
}
function tokenBit(f) {
  const hb = f.hurtbox();
  return { type: 'tok', x: rnd(hb.x0, hb.x1), y: rnd(hb.y0, hb.y1), vx: rnd(-1, 1), vy: rnd(-2.2, -0.6), life: 34, max: 34,
           text: TOKENS[(Math.random() * TOKENS.length) | 0], color: Math.random() < 0.75 ? '#e8875b' : '#ffffff' };
}
function updateEffects() {
  for (const e of G.effects) {
    e.life--;
    switch (e.type) {
      case 'spark': e.x += e.vx; e.y += e.vy; e.vy += 0.35; e.vx *= 0.94; break;
      case 'dust': e.x += e.vx; e.y += e.vy; e.size += 0.4; break;
      case 'ring': e.r += e.vr; e.vr *= 0.9; break;
      case 'text': e.y -= 0.4; break;
      case 'plate': e.x += e.vx; e.y += e.vy; e.vy += 0.5; e.rot += e.vr; if (e.y > GROUND) { e.y = GROUND; e.vy *= -0.3; e.vx *= 0.7; } break;
      case 'blood':
        e.x += e.vx; e.y += e.vy; e.vy += 0.45; e.vx *= 0.98;
        if (e.y >= GROUND + e.fy && e.vy > 0) { e.life = 0; if (G.decals.length < 90) G.decals.push({ x: e.x, dy: e.fy, r: rnd(3, 9), a: 0.85 }); }
        break;
      case 'sweat': e.x += e.vx; e.y += e.vy; e.vy += 0.3; break;
      case 'ball': e.x += e.vx; e.y += e.vy; e.vy += 0.5; e.rot = (e.rot || 0) + e.vx * 0.1;
        if (e.y > GROUND - 9) { e.y = GROUND - 9; e.vy *= -0.6; e.vx *= 0.85; } break;
      case 'confetti': e.x += e.vx; e.y += e.vy; e.vy = Math.min(e.vy + 0.1, 2.4); e.vx *= 0.99; e.rot += e.vr; break;
      case 'tok': case 'flame': case 'plus': e.x += e.vx; e.y += e.vy; break;
    }
  }
  G.effects = G.effects.filter(e => e.life > 0);
  if (G.effects.length > 800) G.effects.splice(0, G.effects.length - 800);
  for (const d of G.decals) d.a -= 0.0012;
  G.decals = G.decals.filter(d => d.a > 0);
}

// ---------- projectiles ----------
function spawnProj(f, kind, o) {
  const d = PROJ[kind], F = f.facing;
  let pos;
  if (kind === 'chair' || kind === 'barbell' || kind === 'table') { const a = f.limbWorld('fHand'), b = f.limbWorld('rHand'); pos = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - (kind === 'chair' ? 5 : 40)]; }
  else if (kind === 'swarm') pos = f.toWorld(f.sk.head);
  else pos = f.limbWorld('fHand');
  const p = { kind, owner: f, x: pos[0] + F * 20, y: pos[1], vx: d.vx * F, vy: d.vy, g: d.g, rot: 0, vr: d.vr * F, r: d.r, life: 300,
              a: Object.assign({}, d, { dirX: F }) };
  if (kind === 'swarm') { const ty = GROUND - 150; p.vy = (ty - p.y) / Math.max(10, Math.abs(o.x - p.x) / d.vx); }
  G.projectiles.push(p);
}
function updateProjectiles() {
  for (const p of G.projectiles) {
    p.x += p.vx; p.y += p.vy; p.vy += p.g; p.rot += p.vr; p.life--;
    if (p.kind === 'swarm' && Math.abs(p.vy) > 0 && Math.abs(p.y - (GROUND - 150)) < 4) p.vy = 0;
    if (p.kind === 'swarm' && G.frame % 2 === 0) G.effects.push({ type: 'tok', x: p.x + rnd(-30, 30), y: p.y + rnd(-30, 30), vx: -p.vx * 0.2, vy: rnd(-1, 1), life: 22, max: 22, text: TOKENS[(Math.random() * TOKENS.length) | 0], color: '#e8875b' });
    const target = G.fighters[1 - p.owner.idx];
    if (tryHit(p.owner, target, p.a, [p.x, p.y], p.r)) { projImpact(p); p.life = 0; continue; }
    if (p.g > 0 && p.y > GROUND - p.r * 0.4) { projImpact(p); p.life = 0; }
    if (p.x < -200 || p.x > STAGE_W + 200) p.life = 0;
  }
  G.projectiles = G.projectiles.filter(p => p.life > 0);
}
function projImpact(p) {
  const pt = [p.x, Math.min(p.y, GROUND)];
  if (p.kind === 'table') {
    sfx('crash'); G.shake = Math.max(G.shake, 18);
    for (let i = 0; i < 14; i++) G.effects.push(dust(p.x + rnd(-80, 80), GROUND));
    for (let i = 0; i < 12; i++) G.effects.push({ type: 'plate', x: p.x + rnd(-60, 60), y: pt[1] - 20, vx: rnd(-8, 8), vy: rnd(-12, -4), rot: rnd(0, 3), vr: rnd(-0.4, 0.4), w: rnd(14, 40), h: rnd(5, 9), life: 80, max: 80, color: i % 3 ? '#6d4524' : '#1f8a3a' });
    for (let i = 0; i < 6; i++) G.effects.push({ type: 'ball', x: p.x + rnd(-30, 30), y: pt[1] - 30, vx: rnd(-9, 9), vy: rnd(-14, -6), life: 150, max: 150 });
  } else if (p.kind === 'chair' || p.kind === 'barbell') {
    sfx(p.kind === 'barbell' ? 'thud' : 'crash'); G.shake = Math.max(G.shake, 14);
    for (let i = 0; i < 12; i++) G.effects.push(dust(p.x + rnd(-50, 50), GROUND));
    for (let i = 0; i < 8; i++) G.effects.push({ type: 'plate', x: p.x, y: pt[1] - 10, vx: rnd(-7, 7), vy: rnd(-10, -3), rot: 0, vr: rnd(-0.4, 0.4), w: rnd(6, 18), h: rnd(5, 10), life: 60, max: 60, color: '#2b2b2b' });
  } else if (p.kind === 'book') {
    for (let i = 0; i < 10; i++) G.effects.push({ type: 'plate', x: p.x, y: p.y, vx: rnd(-6, 6), vy: rnd(-8, -2), rot: 0, vr: rnd(-0.3, 0.3), w: 14, h: 18, life: 60, max: 60, color: '#f4ecd8' });
  } else if (p.kind === 'swarm') {
    for (let i = 0; i < 20; i++) G.effects.push({ type: 'tok', x: p.x, y: p.y, vx: rnd(-6, 6), vy: rnd(-6, 3), life: 30, max: 30, text: TOKENS[(Math.random() * TOKENS.length) | 0], color: '#e8875b' });
  }
}
function separate(a, b) {
  if (a.gone || b.gone || Math.abs(a.y - b.y) > 130) return;
  if (['down', 'held', 'victim'].includes(a.state) || ['down', 'held', 'victim'].includes(b.state)) return;
  const dx = b.x - a.x, min = 72;
  if (Math.abs(dx) < min) {
    const push = (min - Math.abs(dx)) / 2, s = dx === 0 ? a.facing : Math.sign(dx);
    a.x = clamp(a.x - s * push, 60, STAGE_W - 60); b.x = clamp(b.x + s * push, 60, STAGE_W - 60);
  }
}
// keep both fighters on one screen: whoever walks away gets stopped
function limitSep(a, b) {
  if (a.gone || b.gone || a.ko || b.ko) return;
  const d = b.x - a.x, ex = Math.abs(d) - MAX_SEP;
  if (ex <= 0) return;
  const s = Math.sign(d), av = -s * a.vx, bv = s * b.vx;
  if (av > 0 && bv > 0) { a.x += s * ex / 2; b.x -= s * ex / 2; }
  else if (av >= bv) a.x += s * ex; else b.x -= s * ex;
}

// ============================================================
//  FATALITY  (type the opponent's name during FINISH HIM)
// ============================================================
function matchProgress(typed, target) {
  for (let k = target.length; k > 0; k--) if (typed.endsWith(target.slice(0, k))) return k;
  return 0;
}
function startFatality(wi) {
  const w = G.fighters[wi], l = G.fighters[1 - wi];
  const kind = w.sig === 'chair' ? 'chair' : w.sig === 'foosball' ? 'foosball' : 'launch';
  G.phase = 'fatality'; G.phaseT = 0;
  G.fat = { t: 0, wi, w, l, kind, obj: null, hit: false };
  w.setState('fat'); w.vx = 0; w.attack = null; w.queue = null;
  l.setState('victim'); l.vx = 0; l.dizzyNext = false; l.attack = null;
  G.projectiles = []; G.banner = null; G.darkT = 0.72;
  sfx('fatal');
}
function updateFatality() {
  const F = G.fat, t = ++F.t, w = F.w, l = F.l, dir = l.x > w.x ? 1 : -1;
  w.facing = dir;
  if (F.kind === 'chair') {
    if (t === 10) { voice(w.char.key + '_special', 'Herman Miller!', 0.9, 0.5); popText(w.x, GROUND - 380, 'TAKE A SEAT...', 46, 'gold', 80); }
    if (t === 40) { F.obj = { x: l.x, y: -520, vy: 4, rot: 0.35, s: 4.2 }; sfx('bigwhoosh'); }
    const o = F.obj;
    if (o && !F.hit) {
      o.vy += 1.5; o.y += o.vy; o.rot *= 0.96;
      if (o.y + 52 * o.s >= GROUND + 8) {
        o.y = GROUND + 8 - 52 * o.s; o.rot = 0; F.hit = true; o.bounce = 10;
        l.squashT = 0.16; l.ko = true;
        G.shake = 34; G.flash = 0.6; G.flashColor = '#fff'; G.hitstop = 8;
        sfx('crash'); sfx('squish'); sfx('heavy');
        for (let i = 0; i < 30; i++) G.effects.push(dust(l.x + rnd(-150, 150), GROUND));
        bleed([l.x, GROUND - 20], 30, 1); bleed([l.x, GROUND - 20], 30, -1);
        if (l.armor > 0) { l.armor = 0; breakArmor(l); }
      }
    }
    if (o && F.hit && o.bounce > 0) { o.bounce--; o.y -= Math.sin(o.bounce / 10 * Math.PI) * 3; }
  } else if (F.kind === 'foosball') {
    if (t >= 10 && t < 36) { F.obj = F.obj || { x: 0, y: 0, r: 10, vx: 0, rot: 0 }; F.obj.r = 10 + (t - 10) * 2; F.obj.x = w.x + dir * (60 + F.obj.r); F.obj.y = GROUND - F.obj.r; F.obj.rot += 0.1; }
    if (t === 12) voice(w.char.key + '_special', 'Foosball!', 0.9, 0.5);
    if (t === 38) { F.obj.vx = dir * 30; sfx('kickball'); sfx('bigwhoosh'); }
    const o = F.obj;
    if (o && t > 38) {
      o.x += o.vx; o.rot += o.vx * 0.02;
      if (!F.hit && Math.abs(o.x - l.x) < o.r + 25) {
        F.hit = true; o.vx *= 0.5;
        l.setState('fall'); l.vy = -44; l.vx = dir * 6; l.spin = true; l.ko = true; l.juggles = 9;
        G.shake = 30; G.flash = 0.7; G.hitstop = 10; sfx('blast'); sfx('goal');
        bleed([l.x, GROUND - 120], 25, dir); sparks([l.x, GROUND - 120], '#ffffff', 40, 15);
        popText(l.x, GROUND - 320, 'GOOOAL!!!', 80, 'gold', 110);
        const cols = ['#ff1744', '#ffea00', '#00e676', '#2979ff', '#ffffff', '#ff9100'];
        for (let i = 0; i < 120; i++) G.effects.push({ type: 'confetti', x: l.x + rnd(-200, 200), y: GROUND - rnd(200, 500), vx: rnd(-6, 6), vy: rnd(-9, -2), rot: rnd(0, 6), vr: rnd(-0.3, 0.3), life: 220, max: 220, color: cols[i % cols.length] });
      }
    }
  } else {
    if (t === 30) {
      l.setState('fall'); l.vy = -44; l.vx = dir * 4; l.spin = true; l.ko = true; l.juggles = 9;
      const p = [l.x, GROUND - 160];
      G.shake = 30; G.flash = 0.8; G.hitstop = 10; sfx('blast'); sfx('heavy'); sparks(p, '#ffcc00', 60, 18); bleed(p, 25, dir);
    }
  }
  if (t === 150) { G.banner = { text: 'FATALITY', t: 0, big: true, style: 'blood', stay: true }; voice('fatality', 'Fatality', 0.6, 0.1); sfx('stinger'); }
  if (t === 330) roundOver(F.wi, 1 - F.wi, 'fatality');
}

// ============================================================
//  CPU OPPONENT  (makes the same INPUT object a player would)
// ============================================================
function aiThink(f, o) {
  const ai = f.ai, I = Object.assign({}, BLANK, ai.hold);
  if (ai.taps.length) {
    if (--ai.gap <= 0) { I[ai.taps.shift()] = true; ai.gap = ai.tapGap; }
    return I;
  }
  if (ai.t > 0) { ai.t--; return I; }
  const d = Math.abs(o.x - f.x), tw = o.x > f.x ? 'right' : 'left', aw = tw === 'right' ? 'left' : 'right';
  const r = Math.random();
  const set = (hold, t, taps, first = 1, gap = 5) => { ai.hold = hold; ai.t = t; ai.taps = taps || []; ai.gap = first; ai.tapGap = gap; };
  const oAtk = o.state === 'attack' && o.attack;
  const ranged = ['chair', 'book', 'barbell', 'foosball', 'tokens'].includes(f.sig);
  const sigGood = f.sigCd === 0 && ((ranged && d > 280) || (f.sig === 'probaj' && d > 200 && d < 520) || (f.sig === 'beer' && f.buff === 0 && d > 330));
  if (G.phase === 'finish') { if (G.cpuType) set({}, 10); else if (d > 140) set({ [tw]: true }, 8); else set({}, 10, ['lp']); }
  else if (o.invuln()) set({ [aw]: r < 0.3 }, 12);
  else if (o.state === 'heal' && d < 520) set({ [tw]: true }, 10, d < 170 ? ['lp', 'rp'] : [], 1, 6);
  else if (G.projectiles.some(p => p.owner === o && Math.abs(p.x - f.x) < 340) && r < 0.6) set(r < 0.3 ? { up: true, [tw]: true } : { [aw]: true }, 18);
  else if (oAtk && d < 240 && r < 0.45) set({ [aw]: true, down: o.attack.type === 'low' }, 16);
  else if (o.y < GROUND - 60 && d < 200 && r < 0.35) set({ down: true }, 8, ['lp']);
  else if (sigGood && r < 0.05) set({}, 4, ['lp', 'rp', 'rp', 'lp'], 1, 4);
  else if (!f.healUsed && f.hp < 45 && d > 300 && r < 0.06) set({}, 10, ['heal']);
  else if (d > 190) {
    if (r < 0.04) set({ up: true, [tw]: true }, 4, ['rp'], 14);
    else if (r < 0.14) set({}, 8 + (Math.random() * 10 | 0));
    else set({ [tw]: true }, 8 + (Math.random() * 14 | 0));
  } else {
    const c = Math.random();
    if (c < 0.1) set({}, 6 + (Math.random() * 10 | 0));
    else if (c < 0.3) set({}, 6, ['lp']);
    else if (c < 0.44) set({}, 8, ['lp', 'rp'], 1, 7);
    else if (c < 0.54) set({}, 10, ['lp', 'lp', 'rp'], 1, 7);
    else if (c < 0.62) set({}, 10, ['rp', 'rp'], 1, 8);
    else if (c < 0.69) set({ down: true }, 14, ['rp']);
    else if (c < 0.75) set({ down: true }, 14, ['lp']);
    else if (c < 0.81) set({ [tw]: true }, 6, ['rp'], 2);
    else if (c < 0.9) set({ [aw]: true }, 12);
    else set({ [aw]: true }, 18);
  }
  return I;
}
