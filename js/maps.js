// =====================================================================
//  MAPS: Hometown, The Wild Dimension, Mekatron, dan semua interior
// =====================================================================
(function () {
  const T = ART.T;
  function newMap(id, name, w, h, fill, o = {}) {
    const m = Object.assign({ id, name, w, h, tiles: new Uint8Array(w * h).fill(fill), block: new Uint8Array(w * h), props: [], npcs: [], doors: [], music: 'home' }, o);
    return m;
  }
  const fill = (m, x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < m.w && j < m.h) m.tiles[j * m.w + i] = t; };
  const blk = (m, x, y, w = 1, h = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.block[j * m.w + i] = 1; };
  const prop = (m, k, x, y, o = {}) => { const p = Object.assign({ k, x, y }, o); m.props.push(p); return p; };
  const npc = (m, o) => { m.npcs.push(o); return o; };
  const door = (m, x, y, to, tx, ty, dir = 'up') => m.doors.push({ x, y, to, tx, ty, dir });
  function border(m, kind = 'tree', thick = 2, skipTop = false) {
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const edge = x < thick || y >= m.h - thick || x >= m.w - thick || (!skipTop && y < thick);
      if (!edge) continue;
      blk(m, x, y);
      if ((x + y) % 1 === 0) prop(m, kind === 'mix' ? (ART.hash(x, y, 7) > 0.5 ? 'pine' : 'tree') : kind, x, y, { v: ART.hash(x, y, 3) > 0.7 ? 1 : 0, deco: true });
    }
  }
  const MAPS = {};

  // ------------------------------------------------- HOMETOWN
  (function () {
    const m = newMap('home', 'Hometown', 40, 32, T.GRASS, { music: 'home', spawn: [20, 21] });
    border(m, 'mix');
    fill(m, 2, 13, 36, 2, T.PATH);            // jalan utama
    fill(m, 19, 2, 2, 28, T.PATH);            // jalan tengah
    fill(m, 15, 16, 10, 7, T.PLAZA);          // alun-alun festival
    fill(m, 4, 27, 33, 2, T.PATH);            // jalan bawah
    // rumah-rumah atas
    prop(m, 'house', 3, 7, { w: 6, h: 4, style: { wall: '#fff3dc', roof: '#5b6ea8', timber: '#c8925a', flowers: true, chimney: true, label: 'YAFFI & CELA' }, door: { to: 'yaffi_home' } });
    prop(m, 'house', 11, 7, { w: 7, h: 4, style: { wall: '#f6e2c0', roof: '#c45c6a', flowers: true, chimney: true, label: 'FAMILY' }, door: { to: 'family_home' } });
    prop(m, 'house', 22, 7, { w: 6, h: 4, style: { wall: '#fff3dc', roof: '#8a5a32', awning: '#c8925a', icon: 'cup', glassDoor: true, label: 'SENJA CAFE' }, door: { to: 'cafe' } });
    prop(m, 'house', 31, 7, { w: 6, h: 4, style: { wall: '#eaf3e1', roof: '#3e955b', timber: '#a8703f', flowers: true, label: 'LIA & FATHUR' }, door: { to: 'lia_home' } });
    [[6, 11], [14, 11], [25, 11], [34, 11]].forEach(([x, y]) => fill(m, x, y, 1, 2, T.PATH));
    fill(m, 3, 11, 2, 1, T.FLOWERS); fill(m, 7, 11, 2, 1, T.FLOWERS); fill(m, 11, 11, 2, 1, T.FLOWERS); fill(m, 31, 11, 2, 1, T.FLOWERS); fill(m, 36, 11, 1, 1, T.FLOWERS);
    prop(m, 'terrace', 22, 11); prop(m, 'bike', 9, 10); prop(m, 'mailbox', 10, 10); prop(m, 'mailbox', 30, 10);
    prop(m, 'notice', 16, 11, { act: 'notice_home' });
    // alun-alun
    prop(m, 'pedestal', 19, 18, { px: 16, act: 'core', id: 'core' });
    prop(m, 'bench', 15, 23); prop(m, 'bench', 22, 23);
    [[10, 12], [18, 12], [23, 12], [30, 12], [14, 16], [25, 16], [14, 22], [25, 22]].forEach(([x, y]) => prop(m, 'lamp', x, y));
    prop(m, 'portal', 16, 19, { id: 'portal_wild', to: 'wild', world: 'wild' });
    prop(m, 'portal', 23, 19, { id: 'portal_robot', to: 'robot', world: 'robot' });
    // warung sunda
    fill(m, 3, 15, 7, 4, T.PATH);
    prop(m, 'stall', 4, 16, { act: 'stall' });
    prop(m, 'crate', 3, 17); prop(m, 'sign', 9, 15, { act: 'sign_warung' });
    // taman & gazebo
    fill(m, 8, 19, 8, 7, T.FLOWERS); fill(m, 10, 23, 4, 2, T.PATH); fill(m, 11, 25, 2, 2, T.PATH);
    prop(m, 'gazebo', 10, 21, { act: 'gazebo' });
    prop(m, 'bush', 8, 19); prop(m, 'bush', 15, 19); prop(m, 'bush', 8, 25); prop(m, 'tree', 15, 25, { v: 2 });
    prop(m, 'fenceH', 3, 24, { n: 4 }); prop(m, 'bench', 4, 21);
    // kolam & kebun bunga
    fill(m, 25, 24, 6, 3, T.WATER); fill(m, 25, 23, 7, 1, T.FLOWERS); fill(m, 31, 24, 1, 3, T.FLOWERS);
    prop(m, 'tree', 24, 25, { v: 2 }); prop(m, 'bush', 32, 25);
    // rumah jisha
    prop(m, 'house', 31, 18, { w: 6, h: 4, style: { wall: '#fdeef2', roof: '#b38bd6', flowers: true, label: "JISHA'S HOUSE" }, door: { to: 'jisha_home' } });
    fill(m, 34, 22, 1, 5, T.PATH); fill(m, 31, 22, 3, 1, T.FLOWERS); fill(m, 35, 22, 2, 1, T.FLOWERS);
    prop(m, 'mailbox', 30, 21);
    // dekorasi atas
    [[4, 3], [8, 4], [13, 3], [24, 4], [28, 3], [33, 4], [16, 5]].forEach(([x, y], i) => prop(m, i % 2 ? 'tree' : 'pine', x, y, { v: i % 3 === 0 ? 2 : 0 }));
    fill(m, 6, 2, 5, 3, T.FLOWERS); fill(m, 26, 2, 4, 2, T.FLOWERS); fill(m, 34, 2, 3, 4, T.TGRASS);
    // item tersembunyi
    prop(m, 'pickup', 13, 25, { item: 'remote', flag: 'got_remote', hidden: true, need: 'sq_remote_start' });
    prop(m, 'pickup', 29, 23, { item: 'flower', flag: 'got_flower' });
    prop(m, 'pickup', 36, 3, { item: 'star', flag: 'star_home', hidden: true });
    // NPC
    npc(m, { id: 'pakrt', name: 'Pak RT', spr: 'pakrt', x: 21, y: 17, dir: 'down' });
    npc(m, { id: 'imas', name: 'Ceu Imas', spr: 'imas', x: 8, y: 17, dir: 'left' });
    npc(m, { id: 'cela', name: 'Cela', spr: 'cela', x: 6, y: 12, roam: [2, 11, 10, 15], speed: 18, small: true });
    // pintu
    m.doors.push({ x: 6, y: 10, to: 'yaffi_home' }, { x: 14, y: 10, to: 'family_home' }, { x: 25, y: 10, to: 'cafe' }, { x: 34, y: 10, to: 'lia_home' }, { x: 34, y: 21, to: 'jisha_home' });
    MAPS.home = m;
  })();

  // ------------------------------------------------- WILD DIMENSION
  (function () {
    const m = newMap('wild', 'The Wild Dimension', 40, 30, T.GRASS, { music: 'wild', spawn: [20, 25] });
    border(m, 'pine');
    // area tersembunyi di balik gerbang
    fill(m, 2, 2, 36, 6, T.MYST);
    fill(m, 2, 7, 36, 2, T.CLIFF); fill(m, 19, 7, 2, 2, T.STONE);
    prop(m, 'clockgate', 18, 7, { id: 'clockgate', act: 'clockgate' });
    prop(m, 'pedestal', 19, 4, { px: 16, id: 'frag_wild_ped', act: 'frag_wild' });
    fill(m, 17, 3, 6, 3, T.STONE);
    [[6, 3], [10, 5], [28, 3], [33, 5], [14, 3], [25, 5]].forEach(([x, y]) => prop(m, 'pine', x, y));
    prop(m, 'pickup', 3, 3, { item: 'star', flag: 'star_wild', hidden: true });
    // kota
    fill(m, 19, 9, 2, 19, T.PATH); fill(m, 3, 15, 27, 2, T.PATH); fill(m, 10, 13, 20, 6, T.PATH);
    prop(m, 'heal', 11, 9, { door: { to: 'heal' } }); fill(m, 14, 13, 1, 1, T.PATH);
    prop(m, 'shop', 23, 9, { door: { to: 'shop' } });
    prop(m, 'house', 3, 9, { w: 5, h: 4, style: { wall: '#f6e2c0', roof: '#4a4f6e', timber: '#8a5a32', chimney: true, label: 'GRANDPA TICK' }, door: { to: 'elder_home' } });
    fill(m, 5, 13, 1, 2, T.PATH);
    m.doors.push({ x: 14, y: 12, to: 'heal' }, { x: 25, y: 12, to: 'shop' }, { x: 5, y: 12, to: 'elder_home' });
    prop(m, 'sign', 21, 9, { act: 'gatesign' });
    [[17, 13], [22, 13], [17, 18], [22, 18]].forEach(([x, y]) => prop(m, 'lamp', x, y));
    prop(m, 'notice', 27, 13, { act: 'notice_wild' });
    // danau & dermaga
    fill(m, 31, 10, 7, 16, T.WATER); fill(m, 30, 17, 5, 1, T.BRIDGE);
    prop(m, 'dockpost', 34, 18, { deco: true }); prop(m, 'dockpost', 34, 16, { deco: true });
    fill(m, 3, 19, 6, 4, T.WATER);
    fill(m, 10, 19, 5, 3, T.FLOWERS); fill(m, 23, 20, 5, 3, T.FLOWERS); 
    fill(m, 3, 24, 14, 4, T.TGRASS); fill(m, 24, 24, 6, 4, T.TGRASS);
    prop(m, 'fenceH', 3, 18, { n: 6 }); prop(m, 'bench', 12, 22);
    [[9, 24], [16, 21], [27, 18], [29, 23], [23, 25]].forEach(([x, y]) => prop(m, 'tree', x, y));
    prop(m, 'rock', 15, 26); prop(m, 'rock', 28, 26); prop(m, 'bush', 9, 19); prop(m, 'bush', 29, 20);
    prop(m, 'portal', 19, 26, { id: 'portal_home_w', to: 'home', world: 'home', always: true });
    prop(m, 'pickup', 26, 26, { item: 'hat', flag: 'got_hat', hidden: true, need: 'sq_hat_start' });
    // NPC
    npc(m, { id: 'ghost', name: 'Boo', spr: 'ghost', single: true, x: 25, y: 21, roam: [21, 18, 29, 26], speed: 26, float: true });
    npc(m, { id: 'dragon', name: 'Kronodra', spr: 'dragon', single: true, x: 8, y: 25, roam: [4, 23, 15, 27], speed: 10, big: true });
    npc(m, { id: 'fisher', name: 'Uncle Ujang', spr: 'fisher', x: 32, y: 17, dir: 'right' });
    MAPS.wild = m;
  })();

  // ------------------------------------------------- MEKATRON
  (function () {
    const m = newMap('robot', 'Mekatron: The Lost Spark', 40, 30, T.METAL, { music: 'robot', spawn: [20, 25], skyH: 4, dark: true });
    fill(m, 0, 0, 40, 4, T.SKY);
    for (let y = 4; y < 30; y++) for (let x = 0; x < 40; x++) if (x < 2 || x >= 38 || y >= 28) { blk(m, x, y); prop(m, 'pine', x, y, { deco: true }); }
    fill(m, 2, 4, 36, 2, T.GRASS); fill(m, 2, 26, 36, 2, T.GRASS); fill(m, 2, 6, 1, 20, T.GRASS); fill(m, 37, 6, 1, 20, T.GRASS);
    // markas & ruang inti
    prop(m, 'hq', 16, 4, { id: 'hq' });
    fill(m, 17, 9, 6, 1, T.HEX); fill(m, 16, 9, 1, 2, T.MWALL); fill(m, 23, 9, 1, 2, T.MWALL); fill(m, 17, 10, 1, 1, T.MWALL); fill(m, 22, 10, 1, 1, T.MWALL);
    prop(m, 'pedestal', 19, 9, { px: 16, id: 'frag_robot_ped', act: 'frag_robot' });
    prop(m, 'barrier', 18, 10, { id: 'barrier', act: 'barrier' });
    // jalan
    fill(m, 19, 11, 2, 15, T.ROADV); fill(m, 3, 15, 34, 2, T.ROADH); fill(m, 17, 11, 6, 2, T.ROAD);
    fill(m, 19, 15, 2, 2, T.HEX);
    prop(m, 'hangar', 3, 6, { act: 'hangar' }); fill(m, 5, 9, 1, 6, T.ROAD);
    prop(m, 'dish', 34, 5); prop(m, 'holo', 9, 11, { id: 'holo1', act: 'holo' }); prop(m, 'holo', 27, 11, { id: 'holo2', act: 'holo' });
    prop(m, 'terminal', 24, 12, { id: 'terminal', act: 'terminal' });
    [[15, 12], [25, 14], [14, 18], [25, 18]].forEach(([x, y], i) => prop(m, 'pylon', x, y, { id: 'pylon' + i }));
    prop(m, 'car', 8, 13); prop(m, 'cone', 11, 13); prop(m, 'cone', 12, 14); prop(m, 'crate', 3, 13); prop(m, 'crate', 3, 12);
    fill(m, 29, 7, 6, 3, T.HEX); prop(m, 'jet', 30, 8, { act: 'jet' });
    // air
    fill(m, 31, 20, 7, 6, T.WATER);
    // tempat Baba, Farhan, Bang Eja
    prop(m, 'mhouse', 3, 18, { w: 5, h: 4, roof: '#c94a4a', icon: 'wrench', label: "BABA'S GARAGE", door: { to: 'baba_shop' } });
    prop(m, 'mhouse', 24, 19, { w: 5, h: 4, roof: '#3f5aa8', icon: 'flask', label: "FARHAN'S LAB", door: { to: 'farhan_lab' } });
    prop(m, 'mhouse', 10, 21, { w: 5, h: 4, roof: '#7a4fb0', icon: 'note', label: "EJA'S STUDIO", door: { to: 'eja_studio' } });
    fill(m, 5, 17, 1, 1, T.ROAD); fill(m, 26, 17, 1, 2, T.ROAD); fill(m, 12, 17, 1, 4, T.ROAD);
    m.doors.push({ x: 5, y: 21, to: 'baba_shop' }, { x: 26, y: 22, to: 'farhan_lab' }, { x: 12, y: 24, to: 'eja_studio' });
    prop(m, 'portal', 21, 26, { id: 'portal_home_r', to: 'home', world: 'home', always: true });
    // sel energi tersembunyi + bintang
    prop(m, 'pickup', 9, 7, { item: 'cell_hidden', flag: 'cellA', hidden: true });
    prop(m, 'pickup', 36, 8, { item: 'cell_hidden', flag: 'cellB', hidden: true });
    prop(m, 'pickup', 30, 26, { item: 'cell_hidden', flag: 'cellC', hidden: true });
    prop(m, 'pickup', 3, 26, { item: 'star', flag: 'star_robot', hidden: true });
    // NPC
    npc(m, { id: 'cmd', name: 'Commander Gardatron', spr: 'robot', single: true, x: 21, y: 14, roam: [13, 13, 27, 17], speed: 14, big: true });
    npc(m, { id: 'drone1', name: 'Drone B-07', spr: 'drone', single: true, x: 10, y: 16, roam: [4, 14, 16, 17], speed: 30, float: true });
    npc(m, { id: 'drone2', name: 'Drone K-99', spr: 'drone', single: true, x: 30, y: 15, roam: [24, 14, 35, 17], speed: 34, float: true });
    MAPS.robot = m;
  })();

  // ------------------------------------------------- INTERIORS
  function room(id, name, o) {
    const W = o.w || 12, H = o.h || 9;
    const m = newMap(id, name, W, H, o.floor || T.WOOD, { music: o.music || 'home', interior: true, wallCol: o.wallCol, wallTrim: o.wallTrim, exitTo: o.exitTo });
    if (o.metal) { fill(m, 0, 0, W, 2, T.MWALL); fill(m, 0, 0, 1, H, T.MWALL); fill(m, W - 1, 0, 1, H, T.MWALL); fill(m, 0, H - 1, W, 1, T.MWALL); }
    else { fill(m, 0, 0, W, 2, T.WALL); fill(m, 0, 0, 1, H, T.WALL); fill(m, W - 1, 0, 1, H, T.WALL); fill(m, 0, H - 1, W, 1, T.WALL); }
    const dx = Math.floor(W / 2); fill(m, dx, H - 1, 1, 1, o.floor || T.WOOD);
    m.exit = { x: dx, y: H - 1 }; m.spawn = [dx, H - 2];
    if (o.carpet) fill(m, o.carpet[0], o.carpet[1], o.carpet[2], o.carpet[3], T.CARPET);
    (o.props || []).forEach(p => prop(m, p[0], p[1], p[2], p[3] || {}));
    (o.npcs || []).forEach(n => npc(m, n));
    MAPS[id] = m;
  }
  room('yaffi_home', "Yaffi & Cela's House", { exitTo: 'home', carpet: [3, 4, 5, 3], props: [
    ['bed', 1, 2, { col: '#7aa6e0', act: 'yaffi_bed' }], ['desk', 4, 2, { pc: '#58c8ff', act: 'yaffi_pc' }], ['shelf', 7, 1, {}], ['plant', 10, 2], ['tv', 8, 6, { act: 'yaffi_tv' }],
    ['sofa', 3, 6, { col: '#7cc46b' }], ['catbed', 1, 6, { act: 'catbed' }], ['windowW', 3, 0], ['frame', 6, 0, { col: '#ffd0dc' }], ['wallclock', 9, 0], ['windowW', 10, 0]] });
  room('family_home', 'Family House', { exitTo: 'home', w: 14, carpet: [6, 4, 4, 2], props: [
    ['fridge', 1, 2], ['stove', 2, 2], ['counter', 3, 2, { n: 2 }], ['table', 2, 5, {}], ['sofa', 7, 6, { col: '#c45c6a' }], ['tv', 7, 2, { act: 'family_tv' }], ['desk', 11, 2, { pc: '#7dff9a' }], ['plant', 12, 6], ['plant', 5, 2],
    ['windowW', 5, 0], ['frame', 2, 0, { col: '#ffe28a' }], ['frame', 9, 0, { col: '#cfe9ff' }], ['wallclock', 12, 0]],
    npcs: [{ id: 'mama', name: 'Mama', spr: 'mama', x: 3, y: 4, dir: 'down' }, { id: 'papa', name: 'Papa', spr: 'papa', x: 8, y: 5, dir: 'down' }, { id: 'ean', name: 'Ean', spr: 'ean', x: 11, y: 4, dir: 'down' }] });
  room('lia_home', "Lia & Fathur's House", { exitTo: 'home', wallCol: '#e7f2df', carpet: [3, 4, 6, 3], props: [
    ['sofa', 4, 6, { col: '#e0a84d' }], ['table', 4, 3, {}], ['shelf', 8, 1], ['plant', 1, 2], ['plant', 10, 6], ['bed', 9, 4, { col: '#f2c46d' }], ['windowW', 2, 0], ['frame', 5, 0], ['poster', 7, 0]],
    npcs: [{ id: 'lia', name: 'Kak Lia', spr: 'lia', x: 3, y: 4, dir: 'right' }, { id: 'fathur', name: 'Bang Fathur', spr: 'fathur', x: 7, y: 4, dir: 'left' }] });
  room('jisha_home', "Jisha's House", { exitTo: 'home', wallCol: '#fdeef2', wallTrim: '#c47a9a', carpet: [2, 4, 8, 3], props: [
    ['bed', 1, 2, { col: '#d6a0e6' }], ['desk', 8, 2, { pc: '#ffd0dc', act: 'jisha_desk' }], ['shelf', 4, 1], ['plant', 10, 6], ['plant', 1, 6], ['cushion', 6, 5], ['windowW', 2, 0], ['frame', 6, 0, { col: '#ffd0dc' }], ['frame', 9, 0, { col: '#c9a0ff' }], ['windowW', 10, 0]],
    npcs: [{ id: 'jisha', name: 'Jisha', spr: 'jisha', x: 5, y: 4, dir: 'down' }] });
  room('cafe', 'Senja Cafe', { exitTo: 'home', floor: T.TILE, wallCol: '#f3e1c8', props: [
    ['counter', 2, 3, { n: 4 }], ['coffee', 6, 2, { act: 'coffee_machine' }], ['shelf', 2, 1], ['table', 2, 6, {}], ['table', 7, 6, {}], ['plant', 10, 2], ['plant', 1, 6], ['banner', 7, 0], ['frame', 5, 0]],
    npcs: [{ id: 'barista', name: 'Barista Dimas', spr: 'barista', x: 4, y: 2, dir: 'down' }] });
  room('heal', 'Heal Center', { exitTo: 'wild', music: 'wild', floor: T.TILE, wallCol: '#fdeef2', wallTrim: '#e0647c', props: [
    ['counter', 4, 3, { n: 4 }], ['plant', 1, 2], ['plant', 10, 2], ['sofa', 1, 6, { col: '#ff8fa3' }], ['sofa', 9, 6, { col: '#ff8fa3' }], ['poster', 3, 0], ['wallclock', 8, 0]],
    npcs: [{ id: 'nurse', name: 'Nurse Rini', spr: 'nurse', x: 6, y: 2, dir: 'down' }] });
  room('shop', 'Item Shop', { exitTo: 'wild', music: 'wild', floor: T.TILE, wallCol: '#e3eefc', wallTrim: '#3f7fb5', props: [
    ['counter', 2, 3, { n: 3 }], ['shelf', 6, 1], ['shelf', 8, 1], ['crate', 10, 5], ['crate', 10, 6], ['plant', 1, 6], ['poster', 3, 0]],
    npcs: [{ id: 'clerk', name: 'Shopkeeper Budi', spr: 'clerk', x: 3, y: 2, dir: 'down' }] });
  room('elder_home', "Grandpa Tick's House", { exitTo: 'wild', music: 'wild', carpet: [3, 4, 6, 2], props: [
    ['shelf', 1, 1], ['table', 5, 3, {}], ['sofa', 7, 6, { col: '#8a5a32' }], ['plant', 10, 2], ['wallclock', 4, 0], ['wallclock', 6, 0], ['wallclock', 8, 0], ['wallclock', 10, 0], ['frame', 3, 0]],
    npcs: [{ id: 'elder', name: 'Grandpa Tick', spr: 'elder', x: 4, y: 5, dir: 'down' }] });
  room('baba_shop', "Baba's Garage", { exitTo: 'robot', music: 'robot', metal: true, floor: T.METAL, props: [
    ['workbench', 1, 2, { act: 'workbench' }], ['workbench', 4, 2], ['crate', 9, 2], ['crate', 10, 2], ['crate', 10, 3], ['car', 7, 5]],
    npcs: [{ id: 'baba', name: 'Baba', spr: 'baba', x: 3, y: 4, dir: 'down' }] });
  room('farhan_lab', "Farhan's Lab", { exitTo: 'robot', music: 'robot', metal: true, floor: T.HEX, props: [
    ['server', 1, 2], ['server', 2, 2], ['server', 3, 2], ['desk', 6, 2, { pc: '#58c8ff', act: 'farhan_pc' }], ['holo', 8, 6, { lit: true }], ['plant', 10, 2]],
    npcs: [{ id: 'farhan', name: 'Farhan', spr: 'farhan', x: 5, y: 4, dir: 'down' }] });
  room('eja_studio', "Eja's Studio", { exitTo: 'robot', music: 'robot', metal: true, floor: T.CARPET, props: [
    ['drums', 4, 2, { act: 'drums' }], ['amp', 1, 2, { act: 'amp' }], ['amp', 2, 2], ['amp', 9, 2], ['guitar', 7, 1], ['sofa', 7, 6, { col: '#3a3a48' }], ['poster', 3, 0], ['poster', 9, 0]],
    npcs: [{ id: 'eja', name: 'Bang Eja', spr: 'eja', x: 6, y: 4, dir: 'down' }] });

  // set default door targets for interiors
  window.MAPS = MAPS;
  window.MAPUTIL = { fill, blk, prop, npc };
})();
