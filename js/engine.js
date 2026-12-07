// =====================================================================
//  ENGINE: game loop, gerak, kamera, tabrakan, dialog, menu, save
// =====================================================================
(function () {
  const TS = ART.TS, T = ART.T;
  const VW = 512, VH = 288, SR = 2; // SR = sprite karakter dibuat 2x lebih detail
  let R = 2; // resolusi canvas, disesuaikan dengan ukuran layar (lihat layout)
  const cv = document.getElementById('game'); cv.width = VW * R; cv.height = VH * R;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'birthdayquest_save_v1', END_KEY = 'birthdayquest_endings_v1';

  // ------------------------------------------------ sprites
  const SHEETS = ['yaffi', 'mama', 'papa', 'ean', 'lia', 'fathur', 'farhan', 'baba', 'jisha', 'eja', 'cela', 'pakrt', 'imas', 'barista', 'nurse', 'clerk', 'elder', 'fisher'];
  const SINGLES = ['ghost', 'dragon', 'robot', 'drone', 'imas_serve'];
  const IMG = {};
  const PORTRAITS = { 'Yaffi': 'yaffi', 'Mama': 'mama', 'Papa': 'papa', 'Ean': 'ean', 'Kak Lia': 'lia', 'Bang Fathur': 'fathur', 'Jisha': 'jisha', 'Pak RT': 'pakrt',
    'Ceu Imas': 'imas', 'Cela': 'cela', 'Barista': 'barista', 'Grandpa Tick': 'elder', 'Boo': 'ghost', 'Kronodra': 'dragon', 'Uncle Ujang': 'fisher',
    'Nurse Rini': 'nurse', 'Shopkeeper Budi': 'clerk', 'Commander Gardatron': 'robot', 'Farhan': 'farhan', 'Baba': 'baba', 'Bang Eja': 'eja', 'Drone': 'drone' };
  const SMALL_PORTRAITS = new Set(['ghost', 'drone', 'cela', 'dragon']);
  const portraitCache = {};
  function loadImages() {
    Object.values(PORTRAITS).forEach(k => { const im = new Image(); im.src = 'assets/portraits/' + k + '.png?v=9'; portraitCache[k] = im; });
    const list = SHEETS.map(n => [n, 'assets/sprites/' + n + '_sheet.png?v=9']).concat(SINGLES.map(n => [n, 'assets/sprites/' + n + '.png?v=9']));
    return Promise.all(list.map(([n, src]) => new Promise(res => { const im = new Image(); im.onload = () => { IMG[n] = im; res(); }; im.onerror = () => { console.warn('gagal memuat', src); res(); }; im.src = src; })));
  }

  // ------------------------------------------------ state
  const G = { S: null, mode: 'title', map: null, dlg: null, t: 0, glitchOn: false, shakeT: 0, flashT: 0, confetti: [], toastQ: [] };
  window.G = G;
  function freshState() { return { map: 'home', x: 20 * TS + 16, y: 21 * TS + 20, dir: 'down', flags: {}, inv: {}, chaos: 0, ret: null, party: null, time: 0 }; }

  // ------------------------------------------------ map setup
  const DIRS = { down: 0, up: 1, left: 2, right: 3 };
  function propSize(p) { const d = ART.PROPS[p.k]; if (!d) return { w: 1, h: 1 }; return d.dyn ? d.dyn(p) : { w: d.w, h: d.h }; }
  const cache = new Map();
  function propCanvas(p) {
    const d = ART.PROPS[p.k]; if (!d) return null;
    const st = STORY.propState(p);
    const o = Object.assign({}, p, st || {});
    const key = p.k + '|' + JSON.stringify([o.v, o.n, o.col, o.w, o.h, o.style, o.roof, o.icon, o.label, o.lit, o.open, o.fixed, o.pc, o.glow]);
    if (!cache.has(key)) cache.set(key, d.f(o));
    return cache.get(key);
  }
  function setupMap(id) {
    const m = MAPS[id]; G.map = m;
    m.solid = new Uint8Array(m.w * m.h);
    for (let i = 0; i < m.w * m.h; i++) m.solid[i] = ART.SOLID.has(m.tiles[i]) || m.block[i] ? 1 : 0;
    for (const p of m.props) {
      const d = ART.PROPS[p.k]; if (!d || d.flat || p.k === 'pickup' || p.k === 'portal') continue;
      const s = propSize(p);
      for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
        const tx = p.x + i, ty = p.y + j;
        if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
        if (d.door && ty === p.y + s.h - 1 && tx === p.x + Math.floor(s.w / 2)) continue; // pintu
        m.solid[ty * m.w + tx] = 1;
      }
    }
    applyDynamicSolids();
    // prerender ground
    const gc = document.createElement('canvas'); gc.width = m.w * TS; gc.height = m.h * TS; const g = gc.getContext('2d'); g.imageSmoothingEnabled = false;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) ART.drawTile(g, m.tiles[y * m.w + x], x, y, m);
    if (m.interior) { const ex = m.exit; g.fillStyle = '#c45c6a'; g.fillRect(ex.x * TS + 4, ex.y * TS + 6, 24, 18); g.fillStyle = '#f2c46d'; g.fillRect(ex.x * TS + 8, ex.y * TS + 10, 16, 2); }
    for (const p of m.props) { const d = ART.PROPS[p.k]; if (!d || !d.flat) continue; const pc = propCanvas(p); const s = propSize(p); g.drawImage(pc.c, p.x * TS + (pc.ox || 0), (p.y + s.h) * TS - pc.c.height + (d.wall ? 20 : 0)); }
    m.ground = gc;
    // NPC runtime
    const list = (m.id === 'home' && G.S.party) ? STORY.partyGuests(G.S.party) : m.npcs;
    m.live = list.map(n => ({ ...n, px: n.x * TS + 16, py: n.y * TS + 26, dir: n.dir || 'down', frame: 0, moving: false, tgt: null, wait: Math.random() * 2, anim: Math.random() * 10 }));
  }
  function applyDynamicSolids() {
    const m = G.map; if (!m) return;
    for (const p of m.props) {
      const st = STORY.propState(p); if (!st) continue;
      const s = propSize(p);
      if (p.k === 'clockgate') for (let i = 1; i <= 2; i++) m.solid[(p.y) * m.w + p.x + i] = m.solid[(p.y + 1) * m.w + p.x + i] = st.open ? 0 : 1;
      if (p.k === 'barrier') for (let i = 0; i < s.w; i++) m.solid[p.y * m.w + p.x + i] = st.open ? 0 : 1;
    }
  }
  G.refreshProps = () => applyDynamicSolids();

  // ------------------------------------------------ collision
  function solidAt(px, py) { const m = G.map; const tx = Math.floor(px / TS), ty = Math.floor(py / TS); if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true; return m.solid[ty * m.w + tx] === 1; }
  function boxFree(x, y, w, h, self) {
    if (solidAt(x - w / 2, y - h) || solidAt(x + w / 2, y - h) || solidAt(x - w / 2, y) || solidAt(x + w / 2, y) || solidAt(x, y - h) || solidAt(x, y)) return false;
    const ents = G.map.live.concat(self === 'player' ? [] : [{ px: G.S.x, py: G.S.y, me: true }]);
    for (const n of ents) {
      if (n === self || n.small) continue;
      const nw = n.big ? 40 : 16, nh = n.big ? 18 : 10;
      if (Math.abs(n.px - x) < (w + nw) / 2 && n.py - nh < y && y - h < n.py) return false;
    }
    return true;
  }

  // ------------------------------------------------ input
  const keys = {};
  const KMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  window.addEventListener('keydown', e => {
    if (KMAP[e.code]) { keys[KMAP[e.code]] = true; if (G.dlg && G.dlg.choice) moveChoice(KMAP[e.code]); e.preventDefault(); }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'KeyZ') { if (!e.repeat) action(); e.preventDefault(); }
    if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyI') { toggleMenu(); e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { if (KMAP[e.code]) keys[KMAP[e.code]] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // touch
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (isTouch) document.body.classList.add('touch');
  const dpad = $('dpad'); let dpadPointer = null;
  function dpadSet(el) { ['up', 'down', 'left', 'right'].forEach(d => keys[d] = false); document.querySelectorAll('.dp').forEach(b => b.classList.remove('active')); if (el && el.dataset && el.dataset.d) { keys[el.dataset.d] = true; el.classList.add('active'); if (G.dlg && G.dlg.choice) moveChoice(el.dataset.d); } }
  dpad.addEventListener('pointerdown', e => { dpadPointer = e.pointerId; dpad.setPointerCapture(e.pointerId); dpadSet(document.elementFromPoint(e.clientX, e.clientY)); e.preventDefault(); });
  dpad.addEventListener('pointermove', e => { if (e.pointerId !== dpadPointer) return; const el = document.elementFromPoint(e.clientX, e.clientY); if (el && el.dataset && el.dataset.d && !keys[el.dataset.d]) dpadSet(el); });
  const dpadEnd = e => { if (e.pointerId !== dpadPointer) return; dpadPointer = null; dpadSet(null); };
  dpad.addEventListener('pointerup', dpadEnd); dpad.addEventListener('pointercancel', dpadEnd);
  $('btn-a').addEventListener('pointerdown', e => { e.preventDefault(); $('btn-a').classList.add('active'); action(); });
  $('btn-a').addEventListener('pointerup', () => $('btn-a').classList.remove('active'));
  $('dialog').addEventListener('pointerdown', e => { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); action(); } });

  // ------------------------------------------------ dialog
  function say(list, done) { G.dlg = { q: list.slice(), done, cur: null, shown: 0, choice: null }; $('dialog').classList.remove('hidden'); nextLine(); }
  G.say = say;
  function nextLine() {
    const d = G.dlg; if (!d) return;
    while (d.q.length) {
      const it = d.q.shift();
      if (typeof it === 'function') { const r = it(); if (Array.isArray(r)) d.q.unshift(...r); if (!G.dlg) return; continue; }
      if (Array.isArray(it)) { showLine(it[0], it[1]); return; }
      if (it && it.q) { showLine(it.q[0], it.q[1], it.opts); return; }
      if (it && it.act) {
        const fn = ACTIONS[it.act]; if (!fn) continue;
        d.cur = null; $('dialog').classList.add('hidden'); $('portrait').classList.add('hidden'); lastPortrait = null;
        let finished = false;
        fn(it, () => { if (finished) return; finished = true; if (G.dlg !== d) return; nextLine(); });
        return;
      }
    }
    closeDialog();
  }
  function showLine(name, text, opts) {
    const d = G.dlg; d.cur = { name, text, opts }; d.shown = 0; d.choice = null;
    $('dialog').classList.remove('hidden');
    setPortrait(name);
    $('dlg-name').textContent = name || ''; $('dlg-text').textContent = ''; $('dlg-choices').innerHTML = ''; $('dlg-next').style.visibility = 'hidden';
  }
  let lastPortrait = null;
  function setPortrait(name) {
    const img = $('portrait'), dlg = $('dialog'); const key = PORTRAITS[name];
    if (!key) { img.classList.add('hidden'); dlg.classList.remove('has-portrait', 'pl'); lastPortrait = null; return; }
    const left = key === 'yaffi';
    if (lastPortrait !== key) { img.src = portraitCache[key].src; img.classList.remove('pop'); void img.offsetWidth; img.classList.add('pop'); }
    img.classList.remove('hidden', 'talk'); img.classList.toggle('left', left); img.classList.toggle('small', SMALL_PORTRAITS.has(key));
    dlg.classList.add('has-portrait'); dlg.classList.toggle('pl', left); lastPortrait = key;
  }
  function finishTyping() {
    const d = G.dlg; d.shown = d.cur.text.length; $('dlg-text').textContent = d.cur.text;
    if (d.cur.opts && !d.choice) {
      d.choice = { i: 0, opts: d.cur.opts };
      const box = $('dlg-choices');
      d.cur.opts.forEach((o, i) => { const b = document.createElement('button'); b.className = 'pbtn' + (i === 0 ? ' sel' : ''); b.textContent = o[0];
        b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pick(i); }); box.appendChild(b); });
    } else if (!d.cur.opts) $('dlg-next').style.visibility = 'visible';
  }
  function moveChoice(dir) {
    const c = G.dlg.choice; if (!c) return; const n = c.opts.length;
    if (dir === 'down' || dir === 'right') c.i = (c.i + 1) % n; else c.i = (c.i - 1 + n) % n;
    [...$('dlg-choices').children].forEach((b, i) => b.classList.toggle('sel', i === c.i)); AUDIO.sfx('blip');
  }
  function pick(i) { const d = G.dlg; if (!d || !d.choice) return; const o = d.choice.opts[i]; AUDIO.sfx('select'); d.q.unshift(...(o[1] || [])); d.choice = null; nextLine(); }
  function closeDialog() { const d = G.dlg; G.dlg = null; if (G.map) G.map.live = G.map.live.filter(n => !n.temp); G.pose = null; $('dialog').classList.add('hidden'); $('portrait').classList.add('hidden'); lastPortrait = null; updateHUD(); if (d && d.done) d.done(); }
  function dialogAdvance() {
    const d = G.dlg; if (!d || !d.cur) return;
    if (d.shown < d.cur.text.length) { finishTyping(); return; }
    if (d.choice) { pick(d.choice.i); return; }
    AUDIO.sfx('blip'); nextLine();
  }

  // ------------------------------------------------ items / toasts
  G.give = (id, n = 1) => { G.S.inv[id] = (G.S.inv[id] || 0) + n; const it = STORY.ITEMS[id]; toast('Got: ' + (it ? it.name : id) + (n > 1 ? ' x' + n : ''), id); AUDIO.sfx('item'); G.raise = { id, t: 1.1 }; save(); };
  G.take = (id, n = 1) => { G.S.inv[id] = Math.max(0, (G.S.inv[id] || 0) - n); if (!G.S.inv[id]) delete G.S.inv[id]; };
  G.sfx = n => AUDIO.sfx(n); G.music = n => AUDIO.music(n);
  G.questToast = t => { toast('★ ' + t); AUDIO.sfx('quest'); updateHUD(); save(); };
  function iconFor(id) { const it = STORY.ITEMS[id]; return ART.icon(it ? it.icon : 'star', it && it.col); }
  function toast(text, itemId) {
    const el = document.createElement('div'); el.className = 'toast';
    if (itemId) el.appendChild(iconFor(itemId));
    el.appendChild(document.createTextNode(text)); const tb = $('toasts'); tb.appendChild(el); while (tb.children.length > 3) tb.firstChild.remove();
    setTimeout(() => el.remove(), 2600);
  }
  G.glitch = on => { G.glitchOn = on; };
  G.shake = t => { G.shakeT = t; };
  G.flash = () => { G.flashT = 1; };

  // ------------------------------------------------ actions
  function findTarget() {
    const m = G.map; if (!m) return null; const px = G.S.x, py = G.S.y - 6;
    const fx = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[G.S.dir];
    let best = null, bd = 1e9;
    const consider = (obj, d) => { const sc = d - 8; if (sc < bd) { bd = sc; best = obj; } };
    for (const n of m.live) {
      const dx = n.px - px, dy = (n.py - 8) - py; const d = Math.hypot(dx, dy); const r = n.big ? 60 : 44;
      if (d < r) consider({ type: 'npc', n }, d - ((dx * fx[0] + dy * fx[1]) > 0 ? 10 : 0));
    }
    for (const p of m.props) {
      if (!p.act && p.k !== 'pickup') continue;
      if (p.k === 'pickup' && !pickupVisible(p)) continue;
      if ((p.k === 'barrier' && G.S.flags.barrier_open) || (p.k === 'clockgate' && G.S.flags.gate_open)) continue;
      const s = propSize(p); const rx = p.x * TS, ry = p.y * TS, rw = s.w * TS, rh = s.h * TS;
      const cx = Math.max(rx, Math.min(px, rx + rw)), cy = Math.max(ry, Math.min(py, ry + rh));
      const d = Math.hypot(px - cx, py - cy);
      if (d < 22) consider({ type: 'prop', p }, d + 4);
    }
    return best;
  }
  function pickupVisible(p) { const f = G.S.flags; if (f[p.flag]) return false; if (p.need && !f[p.need]) return false; return true; }
  function action() {
    AUDIO.unlock();
    if (G.mode !== 'play') return;
    if (G.dlg) { dialogAdvance(); return; }
    if (G.busy) return;
    const t = findTarget(); if (!t) return;
    if (t.type === 'npc') {
      const n = t.n; const dx = G.S.x - n.px, dy = G.S.y - n.py;
      if (!n.single || n.spr !== 'dragon') n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      G.S.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'up' : 'down');
      n.talking = true;
      const key = n.id.replace(/^p_/, '');
      let lines;
      if (n.party) lines = [[n.name, partyIdle(key)]];
      else lines = STORY.N[key] ? STORY.N[key](n) : [[n.name, '...']];
      if (n.spr === 'cela') AUDIO.sfx('meow');
      say(lines, () => { n.talking = false; save(); });
    } else {
      const p = t.p;
      if (p.k === 'pickup') {
        G.S.flags[p.flag] = true; G.give(p.item);
        const it = STORY.ITEMS[p.item];
        const extra = p.item === 'cell_hidden' ? ` (${G.S.inv.cell_hidden || 0}/3)` : p.item === 'star' ? ` (${['star_home', 'star_wild', 'star_robot'].filter(k => G.S.flags[k]).length}/3)` : '';
        say([['', 'You found ' + it.name + '!' + extra], ['', it.desc]]);
        return;
      }
      const fn = STORY.A[p.act]; if (fn) say(fn(p), () => save());
    }
  }
  function partyIdle(k) {
    const L = { mama: 'Have another slice of cake, dear.', papa: 'Papa wants a photo. Smile!', jisha: 'Do you like the party? 🥰', cela: 'Meow~', ghost: 'Hehehe. Where is my spoon?', dragon: 'I shall remember this moment for 300 years.', cmd: '...and on page 31, I wish to discuss the meaning of friendship.' };
    return L[k] || 'Happy birthday, Yaffi! 🎉';
  }

  // ------------------------------------------------ ACTIONS (animasi yang benar-benar dimainkan)
  G.fx = [];
  function who(key) {
    if (key === 'player') return { get x() { return G.S.x; }, get y() { return G.S.y - 64; }, ref: null };
    const n = G.map.live.find(n => n.id === key || n.id === 'p_' + key || n.spr === key); if (!n) return null;
    const im = IMG[n.spr]; const h = im ? (n.single ? im.height : im.height / 4) / SR : 60;
    return { get x() { return n.px; }, get y() { return n.py - h - 4; }, ref: n };
  }
  function emote(key, txt, dur = 1.4) { const w = who(key); if (w) G.fx.push({ kind: 'emote', w, txt, life: dur, max: dur }); }
  function burst(x, y, txt, n = 1, o = {}) {
    for (let i = 0; i < n; i++) G.fx.push({ kind: 'p', x: x + (Math.random() - 0.5) * (o.spread || 16), y, vx: (o.vx || 0) + (Math.random() - 0.5) * (o.jit || 20), vy: o.vy || -28, life: o.life || 1.2, max: o.life || 1.2, txt, size: o.size || 11, col: o.col });
  }
  function updateFx(dt) {
    for (const f of G.fx) { f.life -= dt; if (f.kind === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; } }
    G.fx = G.fx.filter(f => f.life > 0);
    if (G.raise) { G.raise.t -= dt; if (G.raise.t <= 0) G.raise = null; }
    if (G.pose) { ['hopT', 'spinT'].forEach(k => { if (G.pose[k] > 0) G.pose[k] -= dt; }); }
    if (G.map) for (const n of G.map.live) { if (n.hopT > 0) n.hopT -= dt; if (n.bangT > 0) n.bangT -= dt; if (n.spinT > 0) n.spinT -= dt; if (n.serveT > 0) n.serveT -= dt;
      if (G.S.party && !n.hopT && Math.random() < dt * 0.35) n.hopT = 0.55; }
    if (G.alarmT > 0) G.alarmT -= dt;
  }
  function drawFx() {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of G.fx) {
      const a = Math.min(1, f.life / Math.min(0.35, f.max)); ctx.globalAlpha = a;
      if (f.kind === 'p') { ctx.font = `${f.size}px "Pixelify Sans", sans-serif`; if (f.col) { ctx.fillStyle = f.col; } else ctx.fillStyle = '#fff'; ctx.fillText(f.txt, f.x, f.y); }
      else {
        const x = Math.round(f.w.x), y = Math.round(f.w.y - 8 - Math.min(4, (f.max - f.life) * 30));
        ctx.font = '11px "Pixelify Sans", sans-serif'; const tw = Math.max(16, ctx.measureText(f.txt).width + 8);
        ctx.fillStyle = '#2b1d3a'; ctx.fillRect(x - tw / 2 - 1, y - 9, tw + 2, 18); ctx.fillStyle = '#fff3dc'; ctx.fillRect(x - tw / 2, y - 8, tw, 16);
        ctx.fillStyle = '#2b1d3a'; ctx.fillRect(x - 2, y + 8, 4, 3); ctx.fillStyle = '#fff3dc'; ctx.fillRect(x - 1, y + 8, 2, 2);
        ctx.fillStyle = '#2b1d3a'; ctx.fillText(f.txt, x, y + 1);
      }
    }
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }
  function blackout(text, ms, mid, done) {
    const fade = $('fade'); fade.style.background = '#120c1e'; fade.textContent = text; fade.classList.add('story'); fade.style.opacity = 1;
    setTimeout(() => { mid && mid(); setTimeout(() => { fade.style.opacity = 0; setTimeout(() => { fade.textContent = ''; fade.classList.remove('story'); fade.style.background = '#fff'; done && done(); }, 380); }, ms); }, 400);
  }
  const later = (ms, fn) => setTimeout(fn, ms);
  function walkTo(x, y, done) { G.autoWalk = { x, y, done }; }
  function faceTo(key) { const w = who(key); if (!w) return; const dx = w.x - G.S.x, dy = (w.y + 60) - G.S.y; G.S.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
  const ACTIONS = {
    wait(it, done) { later(it.ms || 600, done); },
    emote(it, done) { emote(it.who, it.txt, (it.ms || 1100) / 1000); if (it.hop) { const w = who(it.who); if (w && w.ref) w.ref.hopT = 0.6; else if (it.who === 'player') G.pose = { hopT: 0.6 }; } later(it.ms || 1100, done); },
    hop(it, done) { const w = who(it.who); if (w && w.ref) w.ref.hopT = 0.7; else G.pose = { hopT: 0.7 }; later(700, done); },
    nap(it, done) {
      const m = G.map, bed = m.props.find(p => p.act === 'yaffi_bed'); if (!bed) return done();
      const sx = (bed.x + 2) * TS + 12, sy = (bed.y + 1) * TS + 20;
      walkTo(sx, sy, () => {
        G.pose = { kind: 'lie', x: bed.x * TS + 34, y: bed.y * TS + 14 }; AUDIO.sfx('blip');
        const z = setInterval(() => burst(bed.x * TS + 30, bed.y * TS + 4, Math.random() < 0.5 ? 'z' : 'Z', 1, { vy: -12, vx: 10, jit: 6, life: 1.6, size: 12, col: '#5b6ea8' }), 420);
        later(2600, () => blackout('3 hours later...', 1300, () => {
          clearInterval(z); G.pose = null; G.S.x = sx; G.S.y = sy; G.S.dir = 'right';
          m.live.push({ id: 'tmp_cela', name: 'Cela', spr: 'cela', small: true, temp: true, px: sx + 34, py: sy + 2, dir: 'left', anim: 0 });
        }, () => { emote('tmp_cela', '😑', 2.4); emote('player', '💦', 1.2); later(1300, done); }));
      });
    },
    pet(it, done) {
      const w = who('cela'); if (!w) return done(); faceTo('cela'); G.pose = { hopT: 0.35 };
      for (let i = 0; i < 5; i++) later(i * 180, () => burst(w.x, w.y + 18, '❤', 1, { vy: -26, jit: 26, life: 1.1, size: 11, col: '#ff5d8f' }));
      if (w.ref) w.ref.hopT = 0.4; emote('cela', '😻', 1.3); later(1300, done);
    },
    celaEat(it, done) {
      const w = who('cela'); if (!w) return done(); emote('cela', '🐟', 0.9);
      later(800, () => { for (let i = 0; i < 4; i++) later(i * 200, () => { burst(w.x, w.y + 22, 'nom', 1, { vy: -18, jit: 30, life: 0.9, size: 8, col: '#fff3dc' }); if (w.ref) w.ref.hopT = 0.2; }); });
      later(1900, done);
    },
    concert(it, done) {
      const w = who('eja'); if (!w) return done(); if (w.ref) w.ref.bangT = 3.2; AUDIO.sfx('riff'); G.shakeT = 30;
      const iv = setInterval(() => { burst(w.x + (Math.random() - 0.5) * 30, w.y + 20, ['♪', '♫', '🤘', '⚡'][Math.floor(Math.random() * 4)], 1, { vy: -34, jit: 40, life: 1.2, size: 12, col: '#ffd98a' }); }, 160);
      later(1500, () => { AUDIO.sfx('riff'); G.shakeT = 25; });
      later(3200, () => { clearInterval(iv); emote('player', '😵', 1.2); later(1200, done); });
    },
    drum(it, done) { const p = G.map.props.find(q => q.act === 'drums'); G.shakeT = 8; AUDIO.sfx('bump'); if (p) burst(p.x * TS + 32, p.y * TS - 10, '💥', 2, { vy: -20, jit: 30, life: 0.8, size: 12 }); const w = who('eja'); if (w && w.ref) later(300, () => { w.ref.hopT = 0.6; emote('eja', '🤘', 1); }); later(900, done); },
    heal(it, done) { AUDIO.sfx('quest'); for (let i = 0; i < 10; i++) later(i * 110, () => burst(G.S.x + (Math.random() - 0.5) * 34, G.S.y - 10 - Math.random() * 50, '✦', 1, { vy: -20, jit: 10, life: 0.8, size: 10, col: ['#ff8fa3', '#fff3a0', '#9ff0ff'][i % 3] })); G.pose = { hopT: 0.5 }; later(1300, done); },
    salute(it, done) { G.S.dir = 'up'; G.pose = { hopT: 0.5 }; emote('player', '🫡', 1.1); const w = who('cmd'); later(500, () => { if (w && w.ref) w.ref.hopT = 0.5; }); later(1200, done); },
    catpose(it, done) { G.pose = { spinT: 0.9 }; later(900, () => { G.pose = { hopT: 0.4 }; emote('player', '=^･ω･^=', 1.6); AUDIO.sfx('meow'); }); later(2100, () => { emote('cmd', '!?', 1); later(900, done); }); },
    timeskip(it, done) { emote('dragon', '⏩', 1.2); later(500, () => { G.flash(); AUDIO.sfx('portal'); G.shakeT = 10; }); later(1400, done); },
    spoon(it, done) { const w = who('ghost'); if (w && w.ref) w.ref.spinT = 1; burst(w ? w.x : G.S.x, w ? w.y + 10 : G.S.y - 60, '✨', 4, { vy: -20, jit: 40, life: 0.9 }); later(1100, done); },
    sparks(it, done) { const p = G.map.props.find(q => q.k === it.prop); const x = p ? p.x * TS + 16 : G.S.x, y = p ? p.y * TS : G.S.y - 50;
      for (let i = 0; i < 8; i++) later(i * 120, () => { burst(x, y, '⚡', 1, { vy: -26, jit: 50, life: 0.7, size: 11, col: '#ffe28a' }); G.shakeT = 4; AUDIO.sfx('bump'); });
      G.pose = { hopT: 0.4 }; later(1200, () => { G.flash(); done(); }); },
    rumble(it, done) { G.shakeT = 30; AUDIO.sfx('portal'); later(1100, () => { G.flash(); done(); }); },
    imas(it, done) { const w = who('imas'); if (w && w.ref) { w.ref.serveT = 2.2; w.ref.hopT = 0.4; } AUDIO.sfx('select'); later(400, () => emote('imas', it.txt || '🍛', 1.2)); later(1800, done); },
    chug(it, done) { for (let i = 0; i < 17; i++) later(i * 90, () => burst(G.S.x + 14, G.S.y - 64, '🥤', 1, { vy: -10, jit: 60, life: 0.8, size: 9 })); emote('imas', '😱', 1.6); later(1700, done); },
    party(it, done) { // aksi khusus pesta ending
      const k = it.k;
      if (k === 'cheer') { G.map.live.forEach(n => n.hopT = 0.8 + Math.random() * 0.3); G.pose = { hopT: 0.8 }; AUDIO.sfx('fanfare'); for (let i = 0; i < 30; i++) burst(G.S.x + (Math.random() - 0.5) * 300, G.S.y - 40 - Math.random() * 100, ['🎉', '🎈', '✨'][i % 3], 1, { vy: -15, jit: 30, life: 1.5 }); return later(1600, done); }
      if (k === 'spoon') { const w = who('ghost'); if (w && w.ref) w.ref.spinT = 1.2; later(700, () => { G.partyCake = 'spoon'; G.flash(); AUDIO.sfx('glitch'); }); return later(1500, done); }
      if (k === 'candles') { emote('dragon', '⏪', 1); later(700, () => { G.partyCake = 'candles'; G.flash(); AUDIO.sfx('portal'); }); return later(1600, done); }
      if (k === 'alarm') { const w = who('cmd'); if (w && w.ref) w.ref.hopT = 0.6; G.alarmT = 2.6; G.shakeT = 40; G.partyCake = 'cake'; const iv = setInterval(() => AUDIO.sfx('glitch'), 300); later(2600, () => { clearInterval(iv); done(); }); return; }
      if (k === 'ribbon') { emote('cela', '🎀', 1.4); const w = who('cela'); if (w && w.ref) w.ref.hopT = 0.5; return later(1400, done); }
      if (k === 'stars') { for (let i = 0; i < 3; i++) later(i * 300, () => burst(G.S.x + (i - 1) * 30, G.S.y - 60, '★', 1, { vy: -60, jit: 0, life: 2.2, size: 18, col: '#ffe28a' })); later(1200, () => G.flash()); return later(2300, done); }
      if (k === 'speech') { emote('cmd', '📜', 2); const w = who('cmd'); if (w && w.ref) w.ref.hopT = 0.6; return later(1600, done); }
      if (k === 'jisha') { const w = who('jisha'); if (w) { faceTo('jisha'); if (w.ref) w.ref.dir = 'down'; walkTo(w.x + 22, (w.ref ? w.ref.py : G.S.y) + 2, () => { G.S.dir = 'left'; emote('jisha', '💗', 1.4); later(1300, done); }); } else done(); return; }
      done();
    }
  };
  G.ACTIONS = ACTIONS;

  // ------------------------------------------------ warps
  function warp(mapId, tx, ty, dir) {
    G.busy = true; const fade = $('fade'); fade.style.background = '#fff'; fade.style.opacity = 1; AUDIO.sfx('door');
    setTimeout(() => {
      G.S.map = mapId; setupMap(mapId);
      if (tx != null) { G.S.x = tx * TS + 16; G.S.y = ty * TS + 24; }
      else { const sp = G.map.spawn; G.S.x = sp[0] * TS + 16; G.S.y = sp[1] * TS + 24; }
      if (dir) G.S.dir = dir;
      G.doorLock = true; AUDIO.music(G.S.party ? 'party' : G.map.music);
      if (mapId === 'wild' && !G.S.flags.visited_wild) { G.S.flags.visited_wild = true; setTimeout(() => G.questToast('Arrived at The Wild Dimension'), 400); }
      if (mapId === 'robot' && !G.S.flags.visited_robot) { G.S.flags.visited_robot = true; setTimeout(() => G.questToast('Arrived at Mekatron'), 400); }
      save(); updateHUD();
      setTimeout(() => { fade.style.opacity = 0; G.busy = false; }, 60);
    }, 360);
  }
  G.warp = warp;
  function checkTriggers() {
    const m = G.map; const tx = Math.floor(G.S.x / TS), ty = Math.floor((G.S.y - 2) / TS);
    let onTrig = false;
    for (const d of m.doors) if (d.x === tx && d.y === ty) {
      onTrig = true;
      if (!G.doorLock) { G.S.ret = { map: m.id, x: d.x, y: d.y + 1 }; warp(d.to, null, null, 'up'); return; }
    }
    if (m.exit && m.exit.x === tx && m.exit.y === ty) {
      onTrig = true;
      if (!G.doorLock) {
        let r = G.S.ret;
        if (!r || r.map !== m.exitTo) { const od = MAPS[m.exitTo].doors.find(d => d.to === m.id); r = { map: m.exitTo, x: od.x, y: od.y + 1 }; }
        warp(r.map, r.x, r.y, 'down'); return;
      }
    }
    for (const p of m.props) if (p.k === 'portal' && STORY.portalActive(p) && p.x === tx && p.y === ty) {
      onTrig = true;
      if (!G.doorLock) {
        AUDIO.sfx('portal');
        if (p.to === 'home') { const from = m.id; const src = MAPS.home.props.find(q => q.k === 'portal' && q.world === from); warp('home', src.x, src.y + 1, 'down'); }
        else warp(p.to, null, null, 'up');
        return;
      }
    }
    if (!onTrig) G.doorLock = false;
  }

  // ------------------------------------------------ update
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; G.t += dt;
    try { if (G.mode === 'play' || G.mode === 'ending') update(dt); render(); } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  function update(dt) {
    const S = G.S; S.time += dt;
    // typing
    if (G.dlg && G.dlg.cur && G.dlg.shown < G.dlg.cur.text.length) {
      G.dlg.shown = Math.min(G.dlg.cur.text.length, G.dlg.shown + dt * 55);
      $('dlg-text').textContent = G.dlg.cur.text.slice(0, Math.floor(G.dlg.shown));
      if (Math.floor(G.dlg.shown) % 3 === 0) AUDIO.sfx('blip');
      if (G.dlg.shown >= G.dlg.cur.text.length) finishTyping();
    }
    // player
    let vx = 0, vy = 0;
    if (G.autoWalk) {
      const w = G.autoWalk, dx = w.x - S.x, dy = w.y - S.y, d = Math.hypot(dx, dy);
      if (d < 2) { S.x = w.x; S.y = w.y; G.autoWalk = null; S.moving = false; w.done && w.done(); }
      else { const sp = Math.min(d, 70 * dt); S.x += dx / d * sp; S.y += dy / d * sp; S.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); S.anim = (S.anim || 0) + dt * 8; }
    }
    updateFx(dt);
    const canMove = G.mode === 'play' && !G.dlg && !G.busy && !G.autoWalk && $('menu').classList.contains('hidden');
    if (canMove) { if (keys.left) vx--; if (keys.right) vx++; if (keys.up) vy--; if (keys.down) vy++; }
    S.moving = !!(vx || vy) || !!G.autoWalk;
    if (vx || vy) {
      if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }
      if (Math.abs(vx) > Math.abs(vy)) S.dir = vx > 0 ? 'right' : 'left'; else if (vy) S.dir = vy > 0 ? 'down' : 'up';
      const sp = 92 * dt;
      const nx = S.x + vx * sp; if (boxFree(nx, S.y, 14, 8, 'player')) S.x = nx;
      const ny = S.y + vy * sp; if (boxFree(S.x, ny, 14, 8, 'player')) S.y = ny;
      S.anim = (S.anim || 0) + dt * 8;
      checkTriggers();
    } else if (G.mode === 'play' && !G.busy) checkTriggers();
    // NPCs
    for (const n of G.map.live) {
      n.anim += dt;
      if (!n.roam || n.talking) { n.moving = false; continue; }
      const near = Math.hypot(n.px - S.x, n.py - S.y) < (n.big ? 70 : 50);
      if (near) { n.moving = false; continue; }
      if (n.wait > 0) { n.wait -= dt; n.moving = false; continue; }
      if (!n.tgt) { const [x0, y0, x1, y1] = n.roam; n.tgt = [(x0 + Math.random() * (x1 - x0)) * TS + 16, (y0 + Math.random() * (y1 - y0)) * TS + 24]; n.stuck = 0; }
      const dx = n.tgt[0] - n.px, dy = n.tgt[1] - n.py, d = Math.hypot(dx, dy);
      if (d < 3) { n.tgt = null; n.wait = 1 + Math.random() * 3; n.moving = false; continue; }
      const sp = (n.speed || 20) * dt, mx = dx / d * sp, my = dy / d * sp;
      const w = n.big ? 36 : 12;
      let moved = false;
      if (boxFree(n.px + mx, n.py, w, 8, n)) { n.px += mx; moved = true; }
      if (boxFree(n.px, n.py + my, w, 8, n)) { n.py += my; moved = true; }
      n.moving = moved; if (!moved && (n.stuck = (n.stuck || 0) + dt) > 0.6) { n.tgt = null; n.wait = 0.5; }
      if (Math.abs(dx) > Math.abs(dy)) n.dir = dx > 0 ? 'right' : 'left'; else n.dir = dy > 0 ? 'down' : 'up';
    }
    // confetti
    if (G.S.party || G.mode === 'ending') { if (G.confetti.length < 120) G.confetti.push({ x: Math.random() * VW, y: -5, vy: 20 + Math.random() * 40, vx: -10 + Math.random() * 20, c: ['#ff8fa3', '#ffd98a', '#7cc46b', '#5aa0d6', '#c9a0ff'][Math.floor(Math.random() * 5)], r: Math.random() * 6 }); }
    G.confetti.forEach(c => { c.y += c.vy * dt; c.x += c.vx * dt + Math.sin(G.t * 3 + c.r) * 0.3; }); G.confetti = G.confetti.filter(c => c.y < VH + 5);
    if (G.shakeT > 0) G.shakeT -= dt * 30; if (G.flashT > 0) G.flashT -= dt * 2;
    G.target = (!G.dlg && G.mode === 'play') ? findTarget() : null;
    G.saveT = (G.saveT || 0) + dt; if (G.saveT > 15) { G.saveT = 0; save(); }
  }

  // ------------------------------------------------ render
  let cam = { x: 0, y: 0 };
  function drawChar(spr, x, y, dir, moving, anim, opts = {}) {
    const im = IMG[spr]; if (!im) return;
    const hop = opts.hopT > 0 ? -Math.round(Math.abs(Math.sin(opts.hopT * 11)) * 7) : 0;
    if (opts.spinT > 0) dir = ['down', 'right', 'up', 'left'][Math.floor(opts.spinT * 14) % 4];
    if (opts.single) {
      let bob = (opts.float ? Math.round(Math.sin(anim * 3) * 3) - 6 : (moving ? Math.round(Math.abs(Math.sin(anim * 6))) * -1 : 0)) + hop;
      const iw = im.width / SR, ih = im.height / SR;
      ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, iw * 0.3, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      if (opts.float && spr === 'ghost') ctx.globalAlpha = 0.9;
      if (dir === 'left' && spr !== 'dragon') { ctx.save(); ctx.translate(Math.round(x), 0); ctx.scale(-1, 1); ctx.drawImage(im, Math.round(-iw / 2), Math.round(y - ih + bob), iw, ih); ctx.restore(); }
      else ctx.drawImage(im, Math.round(x - iw / 2), Math.round(y - ih + bob), iw, ih);
      ctx.globalAlpha = 1; return;
    }
    const sw = im.width / 3, sh = im.height / 4, fw = sw / SR, fh = sh / SR;
    let fr = 0; if (moving) fr = [1, 0, 2, 0][Math.floor(anim * 1.2) % 4];
    let row = DIRS[dir] || 0;
    let bob = hop;
    if (opts.bangT > 0) { row = 0; fr = Math.floor(G.t * 10) % 2 ? 1 : 2; bob += Math.floor(G.t * 12) % 2 ? 2 : -1; }
    if (spr === 'cela') { row = dir === 'left' ? 3 : 0; fr = 0; bob += moving ? -Math.round(Math.abs(Math.sin(anim * 10))) : 0; }
    if (opts.lie) { // rebahan di kasur
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-Math.PI / 2);
      ctx.drawImage(im, 0, 0, sw, sh, Math.round(-fw / 2), Math.round(-fh / 2), fw, fh); ctx.restore(); return;
    }
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y - 1, fw * 0.38, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.drawImage(im, fr * sw, row * sh, sw, sh, Math.round(x - fw / 2), Math.round(y - fh + 2 + bob), fw, fh);
    if (spr === 'cela') { // ekor bergerak & kedip
      const tx = Math.round(x + (row === 3 ? -9 : 9)), ty = Math.round(y - 6); ctx.fillStyle = '#5a4a3e';
      const wag = Math.round(Math.sin(anim * 4) * 2); ctx.fillRect(tx, ty + wag - 6, 2, 6);
      if (Math.floor(anim * 10) % 40 === 0) { ctx.fillStyle = '#6b5a4a'; ctx.fillRect(Math.round(x - 5), Math.round(y - fh + 14), 10, 2); }
    }
  }
  function drawPortal(p, active) {
    const cx = p.x * TS + 16, cy = p.y * TS + 16;
    if (!active) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#9b7fd6'; for (let i = 0; i < 4; i++) { const a = G.t * 2 + i * 1.6; ctx.fillRect(cx + Math.cos(a) * 8 - 1, cy + Math.sin(a) * 4 - 1, 2, 2); } ctx.globalAlpha = 1; return; }
    const col = p.world === 'wild' ? ['#7cc46b', '#d9ffb0'] : p.world === 'robot' ? ['#58c8ff', '#d6f6ff'] : ['#ff8fa3', '#ffe0e8'];
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = col[0]; ctx.beginPath(); ctx.ellipse(cx, cy + 8, 16, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    for (let r = 0; r < 3; r++) { ctx.strokeStyle = r % 2 ? col[1] : col[0]; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy - 6, 12 - r * 3, 18 - r * 5, 0, G.t * (2 + r) , G.t * (2 + r) + 4.5); ctx.stroke(); }
    for (let i = 0; i < 5; i++) { const a = G.t * 3 + i * 1.25; ctx.fillStyle = col[1]; ctx.fillRect(cx + Math.cos(a) * 14, cy - 6 + Math.sin(a) * 20, 2, 2); }
  }
  function drawPickup(p) {
    const x = p.x * TS + 16, y = p.y * TS + 18;
    const tw = Math.sin(G.t * 4 + p.x) * 0.5 + 0.5;
    if (p.hidden) { if (tw < 0.55) return; ctx.globalAlpha = (tw - 0.55) * 2; }
    ctx.drawImage(iconCache(p.item), Math.round(x - 8), Math.round(y - 8 - Math.sin(G.t * 3) * 2));
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y - 12 + Math.round(Math.sin(G.t * 5) * 2), 2, 2); ctx.globalAlpha = 1;
  }
  const icC = {}; function iconCache(id) { return icC[id] || (icC[id] = iconFor(id)); }
  function drawCoreOrb(p) {
    const x = p.x * TS + 32, y = p.y * TS + 2;
    const f = G.S.flags;
    if (G.S.party) {
      if (!G.cakeImg) G.cakeImg = ART.PROPS.cake.f({}).c;
      if (G.partyCake === 'spoon') { ctx.save(); ctx.translate(x, y - 6); ctx.rotate(-0.5); ctx.fillStyle = '#2b1d3a'; ctx.fillRect(-3, -4, 6, 34); ctx.beginPath(); ctx.ellipse(0, -12, 10, 13, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d6dde8'; ctx.fillRect(-2, -4, 4, 33); ctx.beginPath(); ctx.ellipse(0, -12, 8, 11, 0, 0, 7); ctx.fill(); ctx.restore(); return; }
      ctx.drawImage(G.cakeImg, Math.round(x - 24), Math.round(y - 30));
      if (G.partyCake === 'candles') for (let i = 0; i < 40; i++) { const cx = x - 20 + (i * 7) % 40, cy = y - 26 - Math.floor(i / 6) * 4; ctx.fillStyle = ['#5aa0d6', '#ff8fa3', '#7cc46b'][i % 3]; ctx.fillRect(cx, cy, 2, 6); ctx.fillStyle = Math.floor(G.t * 8 + i) % 2 ? '#ffd98a' : '#ff8a3d'; ctx.fillRect(cx, cy - 3, 2, 3); }
      return;
    }
    if (f.core_restored || !f.intro_done) {
      const pulse = Math.sin(G.t * 3) * 2;
      ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y, 16 + pulse, 0, 7); ctx.fill(); ctx.restore();
      ART.circ(ctx, x, y, 10, ART.OUT); ART.circ(ctx, x, y, 9, '#ff8fa3'); ART.circ(ctx, x - 2, y - 2, 5, '#ffd0dc'); ART.circ(ctx, x - 3, y - 4, 2, '#fff');
    } else {
      const n = STORY.frags();
      ctx.fillStyle = '#6c6880'; ctx.fillRect(x - 6, y + 2, 12, 4);
      if (G.target && G.target.p === p && n) for (let i = 0; i < n; i++) ctx.drawImage(iconCache(['frag_home', 'frag_wild', 'frag_robot'][i]), x - 24 + i * 16, y - 22);
    }
  }
  function drawGlitch() {
    const p = MAPS.home.props.find(q => q.id === 'core'); const x = p.x * TS + 32, y = p.y * TS - 30;
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, r = Math.random() * 26; ctx.fillStyle = ['#ff3d6e', '#3dfff2', '#2b1d3a', '#fff', '#c94aff'][i % 5]; ctx.fillRect(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 0.9, 3 + Math.random() * 4, 3); }
    ctx.fillStyle = '#2b1d3a'; ctx.fillRect(x - 14, y - 8, 28, 14); ctx.fillStyle = '#ff3d6e'; ctx.fillRect(x - 10, y - 4, 6, 6); ctx.fillRect(x + 4, y - 4, 6, 6); ctx.fillStyle = '#fff'; ctx.fillRect(x - 9, y - 3, 2, 2); ctx.fillRect(x + 5, y - 3, 2, 2);
  }
  function drawBunting() {
    const f = G.S.flags; const flick = !f.core_restored && f.intro_done && Math.floor(G.t * 6) % 5 === 0;
    const lines = [[14, 16, 25, 16], [14, 22, 25, 22]];
    for (const [x0, y0, x1, y1] of lines) {
      const ax = x0 * TS + 16, ay = y0 * TS - 50, bx = x1 * TS + 16, by = y1 * TS - 50;
      ctx.strokeStyle = '#2b1d3a'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 22; i++) { const t = i / 22; const px = ax + (bx - ax) * t, py = ay + (by - ay) * t + Math.sin(t * Math.PI) * 14; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      for (let i = 1; i < 22; i++) { const t = i / 22; const px = ax + (bx - ax) * t, py = ay + (by - ay) * t + Math.sin(t * Math.PI) * 14;
        ctx.fillStyle = flick ? '#555' : ['#ff8fa3', '#ffd98a', '#7cc46b', '#5aa0d6', '#c9a0ff'][i % 5];
        ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 8); ctx.fill();
        if (!flick && i % 3 === 0) { ctx.fillStyle = Math.floor(G.t * 2 + i) % 2 ? '#fff8c4' : '#ffd98a'; ctx.fillRect(px - 1, py + 9, 2, 2); } }
    }
  }
  function render() {
    ctx.setTransform(R, 0, 0, R, 0, 0); ctx.fillStyle = '#120c1e'; ctx.fillRect(0, 0, VW, VH);
    if (!G.map) return;
    const m = G.map, S = G.S, mw = m.w * TS, mh = m.h * TS;
    let tx = S.x - VW / 2, ty = S.y - 20 - VH / 2;
    if (G.mode === 'title') { tx = 12 * TS + Math.sin(G.t * 0.15) * 90; ty = 10 * TS + Math.cos(G.t * 0.1) * 30; }
    tx = mw <= VW ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, tx));
    ty = mh <= VH ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, ty));
    cam.x = Math.round(tx); cam.y = Math.round(ty);
    let sx = 0, sy = 0; if (G.shakeT > 0) { sx = (Math.random() - 0.5) * 6; sy = (Math.random() - 0.5) * 6; }
    ctx.setTransform(R, 0, 0, R, (-cam.x + sx) * R, (-cam.y + sy) * R);
    ctx.drawImage(m.ground, 0, 0);
    // animated water sparkle
    const x0 = Math.floor(cam.x / TS), y0 = Math.floor(cam.y / TS);
    for (let y = y0; y < y0 + 11; y++) for (let x = x0; x < x0 + 18; x++) {
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue; const t = m.tiles[y * m.w + x];
      if (t === T.WATER) { const ph = (G.t * 1.5 + ART.hash(x, y, 5) * 6) % 6; if (ph < 1) { ctx.fillStyle = '#d6efff'; ctx.fillRect(x * TS + 6 + ph * 14, y * TS + 14, 6, 1); } }
    }
    // portals & pickups (flat)
    for (const p of m.props) {
      if (p.k === 'portal') { const act = STORY.portalActive(p); if (act || (m.id === 'home' && S.flags.intro_done)) drawPortal(p, act); }
      if (p.k === 'pickup' && pickupVisible(p)) drawPickup(p);
    }
    // sortable entities
    const ents = [];
    for (const p of m.props) {
      const d = ART.PROPS[p.k]; if (!d || d.flat) continue;
      const s = propSize(p); const by = (p.y + s.h) * TS;
      if (by < cam.y - 10 || by - 260 > cam.y + VH || (p.x + s.w) * TS < cam.x - 40 || p.x * TS > cam.x + VW + 40) continue;
      ents.push({ y: by - 1, f: () => { const pc = propCanvas(p); ctx.drawImage(pc.c, p.x * TS + (pc.ox || 0) + (p.px || 0), by - pc.c.height); if (p.id === 'core') drawCoreOrb(p); } });
    }
    for (const n of m.live) ents.push({ y: n.py, f: () => n.serveT > 0 ? drawChar('imas_serve', n.px, n.py, 'down', false, n.anim, { single: true, hopT: n.hopT }) : drawChar(n.spr, n.px, n.py, n.dir, n.moving, n.anim, n) });
    if (G.mode !== 'title') {
      const P = G.pose || {};
      if (P.kind === 'lie') ents.push({ y: P.y + 30, f: () => drawChar('yaffi', P.x, P.y, 'down', false, 0, { lie: true }) });
      else ents.push({ y: S.y, f: () => { drawChar('yaffi', S.x, S.y, S.dir, S.moving, S.anim || 0, { hopT: P.hopT, spinT: P.spinT });
        if (G.raise && G.raise.t > 0) { const ic = iconCache(G.raise.id); const lift = Math.min(1, (1.1 - G.raise.t) * 6); ctx.drawImage(ic, Math.round(S.x - 8), Math.round(S.y - 76 - lift * 6), 16, 16); } } });
    }
    else ents.push({ y: 19 * TS + 26, f: () => { drawChar('yaffi', 20 * TS, 19 * TS + 26, 'down', false, 0); drawChar('cela', 21 * TS + 4, 19 * TS + 26, 'down', false, G.t); } });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
    if (m.id === 'home') drawBunting();
    drawFx();
    if (m.id === 'home' && G.glitchOn) drawGlitch();
    // indicator
    if (G.target) {
      let x, y; if (G.target.type === 'npc') { const n = G.target.n; const im = IMG[n.spr]; x = n.px; y = n.py - (n.single ? im.height : im.height / 4) / SR - 6; }
      else { const p = G.target.p; const s = propSize(p); x = p.x * TS + s.w * TS / 2 + (p.px || 0); y = p.k === 'pickup' ? p.y * TS - 4 : (p.y + s.h) * TS - Math.min(ART.PROPS[p.k] ? propCanvas(p).c.height : 32, 90) - 4; }
      const b = Math.round(Math.sin(G.t * 6) * 2);
      ctx.fillStyle = '#2b1d3a'; ctx.fillRect(x - 6, y - 14 + b, 12, 13); ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - 4, y - 12 + b, 8, 9);
      ctx.fillStyle = '#2b1d3a'; ctx.fillRect(x - 1, y - 11 + b, 2, 5); ctx.fillRect(x - 1, y - 5 + b, 2, 1);
      if (G.target.type === 'npc') { const n = G.target.n; ctx.font = '9px "Pixelify Sans", monospace'; ctx.textAlign = 'center'; const w = ctx.measureText(n.name).width + 8; ctx.fillStyle = '#2b1d3acc'; ctx.fillRect(x - w / 2, y - 27 + b, w, 11); ctx.fillStyle = '#fff3dc'; ctx.fillText(n.name, x, y - 18 + b); }
    }
    ctx.setTransform(R, 0, 0, R, 0, 0);
    // darkness for Mekatron
    if (m.dark && !S.flags.grid_on && G.mode !== 'title') {
      const d = darkLayer(); const dc = d.getContext('2d');
      dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, VW, VH); dc.fillStyle = 'rgba(8,10,35,0.62)'; dc.fillRect(0, 0, VW, VH);
      dc.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => { const g = dc.createRadialGradient(x, y, 4, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dc.fillStyle = g; dc.fillRect(x - r, y - r, r * 2, r * 2); };
      hole(S.x - cam.x, S.y - 24 - cam.y, 90);
      for (const p of m.props) if (p.k === 'portal' || p.k === 'terminal') hole(p.x * TS + 16 - cam.x, p.y * TS - cam.y, 40);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(d, 0, 0); ctx.imageSmoothingEnabled = false;
      if (Math.floor(G.t * 2) % 2) { ctx.fillStyle = '#ff5d73'; ctx.font = '9px "Pixelify Sans", monospace'; ctx.textAlign = 'right'; ctx.fillText('⚠ POWER GRID OFFLINE', VW - 8, VH - 8); }
    }
    if (m.id === 'home' && !S.flags.intro_done && G.mode === 'play') { ctx.fillStyle = 'rgba(20,12,40,0.25)'; ctx.fillRect(0, 0, VW, VH); }
    if (G.glitchOn) { for (let i = 0; i < 6; i++) { const y = Math.random() * VH, h = 2 + Math.random() * 10; ctx.drawImage(cv, 0, y * R, VW * R, h * R, (Math.random() - 0.5) * 20, y, VW, h); } ctx.fillStyle = 'rgba(255,61,110,0.06)'; ctx.fillRect(0, 0, VW, VH); }
    if (G.confetti.length) G.confetti.forEach(c => { ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x), Math.round(c.y), 3, 2 + Math.round(Math.abs(Math.sin(G.t * 5 + c.r)) * 2)); });
    if (G.alarmT > 0 && Math.floor(G.t * 6) % 2) { ctx.fillStyle = 'rgba(255,40,60,0.28)'; ctx.fillRect(0, 0, VW, VH); }
    if (G.flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.max(0, G.flashT)})`; ctx.fillRect(0, 0, VW, VH); }
    if (G.mode === 'title') { ctx.fillStyle = 'rgba(27,20,48,0.55)'; ctx.fillRect(0, 0, VW, VH); }
  }
  let dl = null; function darkLayer() { if (!dl) { dl = document.createElement('canvas'); dl.width = VW; dl.height = VH; } return dl; }

  // ------------------------------------------------ HUD & menu
  function updateHUD() {
    if (!G.S || G.mode !== 'play') return;
    const L = STORY.level(); $('hud-level').textContent = `LEVEL ${L.n} · ${L.name.toUpperCase()}`;
    $('hud-obj').textContent = '➤ ' + (G.S.party ? 'Enjoy the party!' : STORY.objective());
  }
  setInterval(updateHUD, 700);
  function toggleMenu(force) {
    if (G.mode !== 'play' || G.dlg) return;
    const el = $('menu'); const open = force != null ? force : el.classList.contains('hidden');
    el.classList.toggle('hidden', !open); if (open) { renderQuests(); renderInv(); AUDIO.sfx('select'); }
  }
  function renderQuests() {
    const q = STORY.quests(); let h = '';
    q.main.slice().reverse().forEach(x => { const done = x.steps.every(s => s[1]); h += `<div class="quest ${done ? 'done' : ''}"><span class="lvl">LEVEL ${x.lvl}</span><h3>${x.title}${done ? ' ✔' : ''}</h3><ul>${x.steps.map(s => `<li class="${s[1] ? 'ok' : ''}">${s[0]}</li>`).join('')}</ul></div>`; });
    if (q.side.length) { h += '<div class="quest"><span class="lvl">SIDE QUESTS</span></div>'; q.side.forEach(x => { const done = x.steps.every(s => s[1]); h += `<div class="quest ${done ? 'done' : ''}"><h3>${x.title}${done ? ' ✔' : ''}</h3><ul>${x.steps.map(s => `<li class="${s[1] ? 'ok' : ''}">${s[0]}</li>`).join('')}</ul></div>`; }); }
    const f = G.S.flags; const stars = ['star_home', 'star_wild', 'star_robot'].filter(k => f[k]).length;
    h += `<div class="stats">Secret Stars: ${stars}/3 · Cela pets: ${f.pet_cela || 0} · Chaos level: ${G.S.chaos || 0}</div>`;
    $('tab-quest').innerHTML = h;
  }
  function renderInv() {
    const box = $('tab-inv'); box.innerHTML = ''; const ids = Object.keys(G.S.inv);
    if (!ids.length) { box.innerHTML = '<p class="hint">Your bag is empty.</p>'; return; }
    const grid = document.createElement('div'); grid.className = 'inv';
    ids.forEach(id => { const it = STORY.ITEMS[id] || { name: id, desc: '' }; const d = document.createElement('div'); d.className = 'item'; d.appendChild(iconFor(id)); const t = document.createElement('div'); t.innerHTML = `<b>${it.name}${G.S.inv[id] > 1 ? ' x' + G.S.inv[id] : ''}</b><span>${it.desc}</span>`; d.appendChild(t); grid.appendChild(d); });
    box.appendChild(grid);
  }
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
    ['quest', 'inv', 'sys'].forEach(t => $('tab-' + t).classList.toggle('hidden', t !== b.dataset.tab)); AUDIO.sfx('blip');
  }));
  $('btn-menu').addEventListener('click', () => toggleMenu());
  $('btn-close').addEventListener('click', () => toggleMenu(false));
  $('btn-save').addEventListener('click', () => { save(); toast('Game saved!'); AUDIO.sfx('select'); });
  $('btn-totitle').addEventListener('click', () => { save(); toggleMenu(false); toTitle(); });
  $('btn-music').addEventListener('click', () => { const on = AUDIO.toggle(); $('btn-music').style.opacity = on ? 1 : 0.4; });

  // ------------------------------------------------ save / load
  function save() { if (!G.S || G.mode !== 'play' || G.S.party) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); } catch (e) {} }
  G.save = save;
  function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function endings() { try { return JSON.parse(localStorage.getItem(END_KEY) || '[]'); } catch (e) { return []; } }

  // ------------------------------------------------ title / start
  function toTitle() {
    G.mode = 'title'; G.dlg = null; $('dialog').classList.add('hidden'); $('portrait').classList.add('hidden');
    ['hud', 'hud-btns', 'ending', 'menu', 'howto'].forEach(id => $(id).classList.add('hidden')); $('title').classList.remove('hidden');
    G.S = freshState(); G.S.flags.intro_done = true; G.S.flags.core_restored = true; setupMap('home');
    $('btn-continue').disabled = !loadSave();
    const e = endings(); $('title-endings').textContent = e.length ? `Endings unlocked: ${e.length}/4 (${e.map(k => STORY.ENDINGS[k].title.replace(' Ending', '')).join(', ')})` : '';
    AUDIO.music('title');
  }
  function startGame(state) {
    AUDIO.unlock();
    G.S = state; G.confetti = []; G.glitchOn = false;
    $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); $('hud-btns').classList.remove('hidden');
    G.mode = 'play'; setupMap(G.S.map); AUDIO.music(G.map.music); updateHUD();
    if (!G.S.flags.intro_done) setTimeout(() => say(STORY.intro()), 500);
  }
  $('btn-new').addEventListener('click', () => {
    if (loadSave() && !confirmNew()) return;
    startGame(freshState());
  });
  let confirmArmed = 0;
  function confirmNew() { if (Date.now() - confirmArmed < 3000) return true; confirmArmed = Date.now(); $('btn-new').textContent = 'Sure? Tap again'; setTimeout(() => $('btn-new').textContent = 'New Game', 3000); return false; }
  $('btn-continue').addEventListener('click', () => { const s = loadSave(); if (s) { s.party = null; startGame(s); } });
  $('btn-howto').addEventListener('click', () => $('howto').classList.remove('hidden'));
  $('btn-howto-close').addEventListener('click', () => $('howto').classList.add('hidden'));

  // ------------------------------------------------ ending
  G.startEnding = () => {
    const kind = STORY.endingKind();
    save();
    G.busy = true; const fade = $('fade'); fade.style.opacity = 1;
    setTimeout(() => {
      G.S.party = kind; G.partyCake = 'cake'; G.S.map = 'home'; setupMap('home'); G.S.x = 19 * TS + 16; G.S.y = 21 * TS + 4; G.S.dir = 'up';
      AUDIO.music('party'); AUDIO.sfx('fanfare'); fade.style.opacity = 0; G.busy = false; updateHUD();
      setTimeout(() => say(STORY.partyScript(kind), () => showEnding(kind)), 900);
    }, 500);
  };
  function showEnding(kind) {
    const e = endings(); if (!e.includes(kind)) { e.push(kind); try { localStorage.setItem(END_KEY, JSON.stringify(e)); } catch (x) {} }
    const E = STORY.ENDINGS[kind];
    $('end-kind').textContent = '✦ NEW ENDING UNLOCKED ✦';
    $('end-title').textContent = E.title; $('end-text').textContent = E.text;
    const hints = { birthday: 'Try finishing every side quest, picking silly answers, or finding the 3 Secret Stars to see other endings!', legendary: '', chaotic: '', secret: '' };
    $('end-count').textContent = `Endings unlocked: ${e.length}/4. ` + (e.length < 4 ? 'Choose "Continue" on the main menu to keep exploring and find the other endings.' : 'You found ALL the endings! 🏆');
    if (kind === 'birthday' && e.length < 4) $('end-count').textContent += ' ' + hints.birthday;
    $('ending').classList.remove('hidden'); G.mode = 'ending'; $('hud').classList.add('hidden');
  }
  $('btn-end').addEventListener('click', () => {
    G.S.party = null; G.S.x = 20 * TS + 16; G.S.y = 21 * TS + 4; G.mode = 'play'; save(); G.confetti = []; toTitle();
  });

  // ------------------------------------------------ layout
  function layout() {
    const W = window.innerWidth, H = window.innerHeight; const st = $('stage');
    const portrait = isTouch && H > W;
    const availH = portrait ? H * 0.58 : H;
    let s = Math.min(W / VW, availH / VH); if (!isTouch) s = Math.max(1, s);
    st.style.position = 'absolute'; st.style.transformOrigin = '0 0'; st.style.transform = `scale(${s})`;
    st.style.left = Math.round((W - VW * s) / 2) + 'px';
    st.style.top = Math.round(portrait ? Math.max(10, (availH - VH * s) / 2 + 10) : (H - VH * s) / 2) + 'px';
    document.body.classList.toggle('portrait', portrait);
    // gambar canvas sesuai jumlah piksel asli layar supaya tetap tajam
    const nr = Math.max(2, Math.min(6, Math.round(s * (window.devicePixelRatio || 1))));
    if (nr !== R) { R = nr; cv.width = VW * R; cv.height = VH * R; ctx.imageSmoothingEnabled = false; }
  }
  window.addEventListener('resize', layout); window.addEventListener('orientationchange', () => setTimeout(layout, 200)); layout();

  // ------------------------------------------------ boot
  STORY.bind(G);
  loadImages().then(() => { toTitle(); requestAnimationFrame(loop); });
  // hook untuk tes otomatis
  G._debug = { setupMap, warp, findTarget, action, keys, save, loadSave };
})();
