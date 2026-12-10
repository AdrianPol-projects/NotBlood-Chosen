// Blood Map Studio: the walk, made a little game. Wraps the 3D view (../../mapeditor/view3d.js):
// monsters wake up, chase and fight (they can be turned off), Caleb shoots, gets hurt, picks up health,
// dies and starts again. Without the game's tiles everything is drawn as coloured stand-ins the size of
// the real thing. Killing a monster sends its link, like in the game ("when the boss dies, open the gate").
(function (root) {
  'use strict';
  const Z = 16;
  const V3 = () => root.View3D, GEO = () => root.MapGeo, TI = () => root.MSTileInfo, BP = () => root.MSBlood.PLAYER;

  // Caleb as measured in the game (lib/blood.js); the walker's jump is tuned so he gets onto a 1440 ledge
  function tunePlayer() {
    const P = V3().PLAYER, M = BP();
    Object.assign(P, { radius: M.radius, height: M.height, eye: M.eye, step: M.stepMax });
    // feet reach (jumpMax - stepMax) at the top of the jump; apex = (j*16)^2 / (2 * gravity * 16)
    P.jump = Math.sqrt((M.jumpMax - M.stepMax) * 2 * P.gravity / 16);
  }

  // monsters: health (as in Blood's DUDEINFO, rounded), speed (units per 1/60 s), how they fight
  const DUDES = {
    201: { hp: 40, speed: 12, ranged: 1, dmg: 6 }, 202: { hp: 40, speed: 12, ranged: 1, dmg: 9 }, 247: { hp: 40, speed: 12, ranged: 1, dmg: 8 }, 248: { hp: 40, speed: 12, ranged: 1, dmg: 12 },
    249: { hp: 40, speed: 12, ranged: 1, dmg: 9 }, 230: { hp: 40, speed: 0, ranged: 1, dmg: 6 }, 246: { hp: 40, speed: 0, ranged: 1, dmg: 9 },
    203: { hp: 60, speed: 9, dmg: 12 }, 205: { hp: 60, speed: 9, dmg: 12 }, 244: { hp: 60, speed: 9, dmg: 12, ambush: 1 }, 204: { hp: 160, speed: 7, ranged: 1, dmg: 10, range: 3500 },
    206: { hp: 110, speed: 16, dmg: 14 }, 207: { hp: 200, speed: 14, dmg: 18 }, 208: { hp: 100, speed: 0, dmg: 0 }, 209: { hp: 200, speed: 0, dmg: 0 },
    210: { hp: 100, speed: 15, dmg: 14 }, 211: { hp: 80, speed: 22, dmg: 12 }, 212: { hp: 10, speed: 14, dmg: 4 }, 213: { hp: 10, speed: 18, dmg: 4 }, 214: { hp: 20, speed: 18, dmg: 6 },
    215: { hp: 60, speed: 18, dmg: 10 }, 216: { hp: 300, speed: 10, dmg: 20 }, 217: { hp: 120, speed: 12, dmg: 14 }, 218: { hp: 30, speed: 14, dmg: 6 }, 219: { hp: 10, speed: 20, dmg: 3 },
    220: { hp: 10, speed: 16, dmg: 3 }, 221: { hp: 60, speed: 0, ranged: 1, dmg: 6 }, 222: { hp: 60, speed: 0, dmg: 10 }, 223: { hp: 60, speed: 0, ranged: 1, dmg: 10 }, 224: { hp: 60, speed: 0, dmg: 14 },
    227: { hp: 600, speed: 14, ranged: 1, dmg: 20 }, 228: { hp: 300, speed: 14, ranged: 1, dmg: 15 }, 229: { hp: 1600, speed: 8, ranged: 1, dmg: 25 }, 245: { hp: 20, speed: 8, dmg: 0 },
    250: { hp: 10, speed: 14, dmg: 3 }, 251: { hp: 200, speed: 16, dmg: 18 },
  };
  const isDude = (sp) => sp.type >= 200 && sp.type < 255 && sp.statnum !== 10;

  // coloured stand-ins without the game's tiles: [r, g, b, width, height]
  function marker(sp) {
    const t = sp.type, ti = TI() && TI().info(sp.picnum);
    let w = ti ? ti.w * sp.xrepeat / 4 : 256, h = ti ? ti.h * sp.yrepeat / 4 : 256;
    if (!(w > 8)) w = 256; if (!(h > 8)) h = 256;
    w = Math.min(w, 2048); h = Math.min(h, 4096);
    if (isDude(sp)) return [0.85, 0.16, 0.12, Math.max(w, 280), Math.max(h, 700)];
    if (t >= 40 && t <= 50) return [1, 0.55, 0.1, Math.max(w, 200), Math.max(h, 120)];   // weapons
    if (t >= 60 && t <= 81) return [0.95, 0.85, 0.2, Math.max(w, 140), Math.max(h, 100)]; // ammo
    if (t >= 100 && t <= 106) return [1, 0.82, 0.2, 140, 160];                           // keys
    if (t >= 107 && t <= 111) return [0.25, 0.9, 0.35, 180, 160];                        // health
    if (t >= 139 && t <= 144) return [0.3, 0.55, 1, 220, 200];                           // armor
    if (t >= 112 && t <= 136) return [0.75, 0.4, 1, 160, 160];                           // power-ups
    if (t >= 20 && t <= 23) return [0.7, 0.7, 0.7, 120, 120];                            // switches
    if (t >= 400 && t < 460) return [1, 0.35, 0.2, w, h];                                // hazards, traps
    if (t === 0 && h > 1200) return [0.2, 0.45, 0.2, Math.min(w, h * 0.45), h];          // trees and tall things
    if (t === 0 || t === 30 || t === 32) return [0.55, 0.42, 0.3, w, h];                 // decorations, torches
    return null;
  }

  function open(map, overlay, opts) {
    opts = opts || {};
    tunePlayer();
    const hidden = new Set();
    const hasSky = map.sectors.some((s) => s.ceilingstat & 1);
    const dudes = [];
    map.sprites.forEach((sp, i) => {
      if (!isDude(sp)) return;
      const d = DUDES[sp.type] || { hp: 60, speed: 12, dmg: 8 };
      const fl = sp.sectnum >= 0 ? GEO().slopeZ(map, sp.sectnum, sp.x, sp.y, false) : sp.z;
      dudes.push({ i, sp, info: d, hp: (sp.ext && sp.ext.health) || d.hp, awake: false, cool: 0, dz: sp.z - fl, ambush: !!(d.ambush || (sp.ext && sp.ext.dudeAmbush)), deaf: !!(sp.ext && sp.ext.dudeDeaf), walker: null, seenAt: 0 });
    });
    let monsters = opts.monsters !== false;
    const applyMonsters = () => { for (const d of dudes) { if (!monsters || d.dead) hidden.add(d.i); else hidden.delete(d.i); } };
    applyMonsters();
    const game = { hp: 100, kills: 0, fireCool: 0, dead: false, start: null, healthSeen: new Set() };

    const api = V3().open(map, overlay, {
      walk: opts.walk, at: opts.at, hidden, markers: marker, pointerLock: true, dollhouse: opts.dollhouse || 'back',
      clear: (m) => (m === 'walk' ? (hasSky ? [0.13, 0.15, 0.22] : [0.05, 0.03, 0.035]) : [0.1, 0.07, 0.08]),
      help: (m, textured) => (m === 'walk'
        ? 'WASD move · mouse: click, then look (Esc frees it) · click or Ctrl: shoot · E use · Space jump · Shift run · M monsters' + (opts.onEdit ? ' · look at a floor, ceiling or wall: PgUp/PgDn raise or lower, [ ] texture, T what it is' : '')
        : 'Drag to turn, scroll or pinch to zoom. Walls facing you are left out so you see in; Walk shows everything.') + (textured ? '' : ' · Game files (top right) give the real textures.'),
      spriteFilter: (sp) => sp.statnum !== 10 || isDude(sp),
      onFire: () => fire(),
      onKey: (e, a) => {
        if (e.code === 'KeyM') { setMonsters(!monsters); return true; }
        if ((e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyF') && a.mode === 'walk') { fire(); return true; }
        if (e.code === 'Escape' && document.pointerLockElement !== a.canvas) { a.close(); return true; }
        if (game.dead && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) { respawn(); return true; }
        // editing in 3D (the page decides what it changes): the surface looked at in the room Caleb stands in
        const act = { PageUp: 'up', PageDown: 'down', BracketLeft: 'prevtex', BracketRight: 'nexttex', KeyT: 'tell' }[e.code];
        if (act && opts.onEdit && a.mode === 'walk') {
          const st = a.walker.st;
          const surface = st.pitch < -0.35 ? 'floor' : st.pitch > 0.35 ? 'ceiling' : 'wall';
          const r = opts.onEdit({ action: act, surface, sector: st.sector, fine: e.shiftKey, at: { x: st.x, y: st.y, z: st.z, ang: st.ang, sector: st.sector, pitch: st.pitch } }, a);
          if (typeof r === 'string') a.message(r);
          return true;
        }
        return false;
      },
      onFrame: (a, dt) => frame(a, dt),
      onClose: opts.onClose,
    });
    // the game's own bits on top of the view
    const top = overlay.querySelector('.v3d-top');
    const mb = document.createElement('button');
    const setLabel = () => { mb.textContent = 'Monsters: ' + (monsters ? 'on' : 'off'); mb.classList.toggle('on', monsters); };
    mb.onclick = () => setMonsters(!monsters);
    top.insertBefore(mb, top.querySelector('[data-m=close]'));
    setLabel();
    const add = (cls, html) => { const el = document.createElement('div'); el.className = cls; if (html) el.innerHTML = html; overlay.appendChild(el); return el; };
    const hud = add('hud', '<span class="hp"></span><span class="kills"></span>');
    add('cross');
    const hurt = add('hurt'), flash = add('flash');
    const fireBtn = document.createElement('button');
    fireBtn.className = 'v3d-run'; fireBtn.style.right = '272px'; fireBtn.textContent = 'Fire';
    fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); });
    overlay.appendChild(fireBtn);
    const hpEl = hud.querySelector('.hp'), killEl = hud.querySelector('.kills');
    function setMonsters(on) { monsters = on; applyMonsters(); setLabel(); api.message('Monsters ' + (on ? 'on' : 'off')); if (opts.onMonsters) opts.onMonsters(on); }
    const W = api.walker;
    game.start = { x: W.st.x, y: W.st.y, z: W.st.z, ang: W.st.ang, sector: W.st.sector };

    // can a see b? steps along the line, every point must be in a sector, between its floor and ceiling
    function sees(ax, ay, az, sa, bx, by, bz) {
      const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 256));
      let s = sa;
      for (let k = 1; k < n; k++) {
        const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
        s = GEO().sectorAt(map, x, y, s);
        if (s < 0) return false;
        const f = -GEO().slopeZ(map, s, x, y, false) / Z, c = -GEO().slopeZ(map, s, x, y, true) / Z;
        if (z < f || (z > c && !(map.sectors[s].ceilingstat & 1))) return false;
      }
      return true;
    }
    function hurtMe(n) {
      if (game.dead || n <= 0) return;
      game.hp -= n;
      hurt.classList.add('on'); setTimeout(() => hurt.classList.remove('on'), 120);
      if (game.hp <= 0) { game.hp = 0; game.dead = true; api.message('You died. Press E to try again.'); }
    }
    function respawn() {
      Object.assign(W.st, { x: game.start.x, y: game.start.y, z: game.start.z, ang: game.start.ang, sector: game.start.sector, vz: 0, pitch: 0 });
      game.hp = 100; game.dead = false;
      for (const d of dudes) if (!d.dead) d.awake = false;
    }
    function kill(d) {
      d.dead = true; hidden.add(d.i); game.kills++;
      // the game sends a dying monster's link (the compiler makes deaths send on "off")
      const x = d.sp.ext;
      if (x) { if (!x.state) x.state = 1; api.triggers.operate({ kind: 'sprite', i: d.i }, 0); }
    }
    function fire() {
      if (api.mode !== 'walk' || game.dead || game.fireCool > 0) return;
      game.fireCool = 450;
      flash.classList.add('on'); setTimeout(() => flash.classList.remove('on'), 60);
      if (!monsters) return;
      const st = W.st, eye = W.eye();
      // the noise wakes monsters that aren't deaf: near ones always, farther ones if they can see Caleb
      for (const d of dudes) {
        if (d.dead || d.awake || d.deaf) continue;
        const dist = Math.hypot(d.sp.x - st.x, d.sp.y - st.y);
        if (dist < 5000 || (dist < 16000 && sees(d.sp.x, d.sp.y, -d.sp.z / Z + 500, d.sp.sectnum, eye[0], eye[2], eye[1]))) d.awake = true;
      }
      let best = null, bd = 16000;
      for (const d of dudes) {
        if (d.dead) continue;
        const dx = d.sp.x - st.x, dy = d.sp.y - st.y, dist = Math.hypot(dx, dy);
        if (dist > bd) continue;
        const off = Math.abs(((Math.atan2(dy, dx) - st.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (off > Math.atan2(260, dist) + 0.02) continue;
        const mz = -d.sp.z / Z + 400;
        const aim = eye[1] + Math.tan(st.pitch) * dist;
        if (Math.abs(aim - mz) > 700 + dist * 0.05) continue;
        if (!sees(eye[0], eye[2], eye[1], st.sector, d.sp.x, d.sp.y, mz)) continue;
        best = d; bd = dist;
      }
      if (!best) return;
      best.awake = true;
      best.hp -= bd < 1500 ? 60 : bd < 4000 ? 40 : 25;
      if (best.hp <= 0) { kill(best); api.message(best.sp.ext && best.sp.ext.txID ? 'Killed (and that set something off)' : 'Killed'); }
    }
    function frame(a, dt) {
      game.fireCool = Math.max(0, game.fireCool - dt);
      const st = W.st;
      // health pickups heal (the view hides picked-up things)
      for (const i of hidden) {
        if (game.healthSeen.has(i)) continue;
        const sp = map.sprites[i];
        if (sp.type >= 107 && sp.type <= 111) { game.healthSeen.add(i); game.hp = Math.min(sp.type === 107 ? 200 : 100, game.hp + ({ 107: 100, 108: 20, 109: 25, 110: 100, 111: 30 }[sp.type] || 20)); }
        else if (sp.type < 200) game.healthSeen.add(i);
      }
      // damage floors
      const sec = map.sectors[st.sector];
      if (sec && sec.ext && sec.ext.damageType !== undefined && sec.type === 618 && st.z <= W.floorAt(st.sector, st.x, st.y) + 8) { game.burn = (game.burn || 0) + dt; if (game.burn > 500) { game.burn = 0; hurtMe(Math.max(2, (sec.ext.data || 10) >> 1)); } }
      hpEl.textContent = '♥ ' + Math.max(0, Math.round(game.hp));
      const alive = dudes.filter((d) => !d.dead).length;
      killEl.textContent = monsters && dudes.length ? 'kills ' + game.kills + '/' + dudes.length : '';
      if (!monsters || game.dead) return;
      const eye = W.eye();
      for (const d of dudes) {
        if (d.dead) continue;
        const sp = d.sp, dx = st.x - sp.x, dy = st.y - sp.y, dist = Math.hypot(dx, dy);
        const mz = -sp.z / Z + 500;
        d.cool = Math.max(0, d.cool - dt);
        // waking: sees Caleb (ambushers only up close)
        if (!d.awake && dist < (d.ambush ? 2500 : 14000) && (now() - d.seenAt > 250)) { d.seenAt = now(); if (sees(sp.x, sp.y, mz, sp.sectnum, eye[0], eye[2], eye[1])) d.awake = true; }
        if (!d.awake) continue;
        const info = d.info;
        const range = info.ranged ? (info.range || 7000) : 700;
        const ang = Math.atan2(dy, dx);
        sp.ang = Math.round(((ang / (Math.PI * 2)) * 2048 + 2048) & 2047);
        // move: walkers that keep to Blood's steps and walls
        const want = info.ranged ? (dist > range * 0.6 ? 1 : 0) : (dist > 520 ? 1 : 0);
        if (info.speed && want) {
          if (!d.walker) {
            const s = sp.sectnum;
            d.walker = V3().Walker(map, { at: { x: sp.x, y: sp.y, z: -GEO().slopeZ(map, s, sp.x, sp.y, false) / Z, ang, sector: s } });
          }
          const w = d.walker;
          w.st.ang = ang;
          const save = V3().PLAYER.speed;
          V3().PLAYER.speed = info.speed;
          w.step(1, 0, false, false, dt / (1000 / 60));
          V3().PLAYER.speed = save;
          if (w.st.sector >= 0) {
            sp.x = Math.round(w.st.x); sp.y = Math.round(w.st.y); sp.sectnum = w.st.sector;
            sp.z = Math.round(GEO().slopeZ(map, w.st.sector, sp.x, sp.y, false) + d.dz);
          }
        }
        // attack
        if (d.cool <= 0 && info.dmg && dist < range && Math.abs(st.z - (-sp.z / Z)) < 1400) {
          d.cool = info.ranged ? 1400 + Math.random() * 800 : 900;
          if (!info.ranged || (sees(sp.x, sp.y, mz, sp.sectnum, eye[0], eye[2], eye[1]) && Math.random() < 0.65)) hurtMe(info.dmg);
        }
      }
      void alive;
    }
    const now = () => performance.now();
    root.Play.current = api; // for tests and pages driving it
    return Object.assign(api, { setMonsters, game, dudes });
  }

  root.Play = { open, marker, DUDES, tunePlayer };
})(typeof window !== 'undefined' ? window : this);
