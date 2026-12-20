/* ==========================================================================
   Minecraft 3D — 无限种子化体素世界
   Three.js r160（本地依赖，MIT，见 three.LICENSE.txt）
   区块：16×16，世界高度 48；只生成暴露方块，按区块合并几何。
   ========================================================================== */
(function () {
  'use strict';

  const CHUNK = 16;
  const HEIGHT = 48;
  const SEA = 12;
  const REACH = 6;
  const TYPES = {
    1: { name: '草方块', side: 14, top: 1, bottom: 2, color: 0x65a844 },
    2: { name: '泥土', side: 2, top: 2, bottom: 2, color: 0x865a3b },
    3: { name: '石头', side: 3, top: 3, bottom: 3, color: 0x7d838b },
    4: { name: '原木', side: 4, top: 5, bottom: 5, color: 0x6b4a2b },
    5: { name: '树叶', side: 6, top: 6, bottom: 6, color: 0x367b3c },
    6: { name: '砖块', side: 7, top: 7, bottom: 7, color: 0xa95343 },
    7: { name: '玻璃', side: 8, top: 8, bottom: 8, color: 0xa8dce8 },
    8: { name: '沙子', side: 9, top: 9, bottom: 9, color: 0xd8c58b },
    9: { name: '基岩', side: 10, top: 10, bottom: 10, color: 0x303236 },
    10: { name: '煤矿石', side: 11, top: 11, bottom: 11, color: 0x555a61 },
    11: { name: '木板', side: 12, top: 12, bottom: 12, color: 0xb38650 },
    12: { name: '白雪', side: 15, top: 13, bottom: 2, color: 0xe9f1f4 }
  };
  const HOT = [1, 2, 3, 4, 5, 6, 7, 8];
  const FACES = [
    { d: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: .82 },
    { d: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: .82 },
    { d: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
    { d: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: .55 },
    { d: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: .72 },
    { d: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: .72 }
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (n, m) => ((n % m) + m) % m;
  const key3 = (x, y, z) => `${x},${y},${z}`;
  const key2 = (x, z) => `${x},${z}`;

  function hashSeed(text) {
    let h = 2166136261 >>> 0;
    const s = String(text == null || text === '' ? Date.now() : text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function hash2(x, z, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  class Noise {
    constructor(seed) { this.seed = seed >>> 0; }
    value(x, z) {
      const xi = Math.floor(x), zi = Math.floor(z);
      const tx = x - xi, tz = z - zi;
      const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
      const a = hash2(xi, zi, this.seed), b = hash2(xi + 1, zi, this.seed);
      const c = hash2(xi, zi + 1, this.seed), d = hash2(xi + 1, zi + 1, this.seed);
      return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    }
    fbm(x, z, octaves) {
      let sum = 0, amp = .5, norm = 0;
      for (let i = 0; i < octaves; i++) {
        sum += this.value(x, z) * amp; norm += amp;
        x = x * 2.03 + 17.17; z = z * 2.01 - 11.31; amp *= .5;
      }
      return sum / norm;
    }
  }

  function makeAtlas() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 16;
    const c = cv.getContext('2d');
    const rnd = (i, j) => hash2(i, j, 918273);
    const tile = (index, base, kind) => {
      const ox = index * 16;
      c.fillStyle = base; c.fillRect(ox, 0, 16, 16);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const n = rnd(x + index * 31, y);
        if (n > .64) {
          c.fillStyle = `rgba(${n > .84 ? '255,255,255' : '0,0,0'},${.035 + n * .07})`;
          c.fillRect(ox + x, y, 1, 1);
        }
      }
      if (kind === 'grassSide') {
        c.fillStyle = '#5b9f3e'; c.fillRect(ox, 0, 16, 4);
        for (let x = 0; x < 16; x++) if (rnd(x, 44) > .42) c.fillRect(ox + x, 3, 1, 2 + Math.floor(rnd(x, 45) * 3));
      } else if (kind === 'logSide') {
        c.fillStyle = 'rgba(48,29,15,.3)';
        for (let x = 1; x < 16; x += 4) c.fillRect(ox + x, 0, 1, 16);
      } else if (kind === 'logTop') {
        c.strokeStyle = 'rgba(76,48,24,.55)';
        for (let r = 2; r < 8; r += 2) c.strokeRect(ox + 8 - r, 8 - r, r * 2, r * 2);
      } else if (kind === 'leaves') {
        c.clearRect(ox, 0, 16, 16);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const n = rnd(x + index * 17, y + 9);
          if (n > .14) { c.fillStyle = n > .7 ? '#3f8a43' : '#2e6d35'; c.fillRect(ox + x, y, 1, 1); }
        }
      } else if (kind === 'ore') {
        c.fillStyle = '#252a30';
        [[3, 4], [10, 3], [6, 10], [12, 12], [2, 12]].forEach(([x, y], i) => {
          c.fillRect(ox + x, y, 3, 2); c.fillRect(ox + x + 1, y - 1, 1, 4);
          if (i % 2) c.fillRect(ox + x + 2, y + 2, 2, 1);
        });
      } else if (kind === 'brick') {
        c.strokeStyle = 'rgba(224,196,177,.42)'; c.lineWidth = 1;
        for (let y = 0; y <= 16; y += 4) { c.beginPath(); c.moveTo(ox, y + .5); c.lineTo(ox + 16, y + .5); c.stroke(); }
        for (let row = 0; row < 4; row++) for (let x = (row % 2) * 4; x < 16; x += 8) {
          c.beginPath(); c.moveTo(ox + x + .5, row * 4); c.lineTo(ox + x + .5, row * 4 + 4); c.stroke();
        }
      } else if (kind === 'glass') {
        c.clearRect(ox, 0, 16, 16);
        c.fillStyle = 'rgba(151,211,226,.16)'; c.fillRect(ox, 0, 16, 16);
        c.strokeStyle = 'rgba(211,244,250,.72)'; c.strokeRect(ox + .5, .5, 15, 15);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(ox + 3, 3, 1, 5); c.fillRect(ox + 4, 3, 3, 1);
      } else if (kind === 'planks') {
        c.strokeStyle = 'rgba(74,46,22,.4)';
        for (let y = 0; y < 16; y += 4) c.fillRect(ox, y, 16, 1);
        for (let row = 0; row < 4; row++) c.fillRect(ox + (row % 2 ? 5 : 11), row * 4, 1, 4);
      } else if (kind === 'snow') {
        c.fillStyle = '#f4fbff'; c.fillRect(ox, 0, 16, 16);
      }
    };
    tile(0, '#63a843', 'grassTop');
    tile(1, '#63a843', 'grassTop');
    tile(2, '#865a3b', 'dirt');
    tile(3, '#7d838b', 'stone');
    tile(4, '#6b4a2b', 'logSide');
    tile(5, '#a77d48', 'logTop');
    tile(6, '#33763a', 'leaves');
    tile(7, '#a95343', 'brick');
    tile(8, '#a8dce8', 'glass');
    tile(9, '#d8c58b', 'sand');
    tile(10, '#303236', 'bedrock');
    tile(11, '#71777f', 'ore');
    tile(12, '#b38650', 'planks');
    tile(13, '#e9f1f4', 'snow');
    tile(14, '#865a3b', 'grassSide');
    tile(15, '#865a3b', 'snowSide');
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    return tex;
  }

  class World {
    constructor(seed, edits) {
      this.seed = seed;
      this.noise = new Noise(seed);
      this.biomeNoise = new Noise(seed ^ 0x9e3779b9);
      this.chunks = new Map();
      this.edits = edits || new Map();
      this.editTop = new Map();
      for (const [k, v] of this.edits) {
        if (!v) continue;
        const [x, y, z] = k.split(',').map(Number);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) this.noteEditTop(x, y, z);
      }
      this.heightCache = new Map();
      this.treeCache = new Map();
    }
    noteEditTop(x, y, z) {
      const k = key2(x, z);
      const cur = this.editTop.get(k);
      if (cur === undefined || y > cur) this.editTop.set(k, y);
    }
    height(x, z) {
      const k = key2(x, z);
      if (this.heightCache.has(k)) return this.heightCache.get(k);
      const n = this.noise.fbm(x * .018, z * .018, 5);
      const mountain = Math.pow(this.noise.fbm(x * .006 + 90, z * .006 - 40, 3), 3);
      const detail = this.noise.fbm(x * .071, z * .071, 2);
      const river = Math.abs(this.noise.fbm(x * .009 - 120, z * .009 + 60, 2) - .51);
      let h = Math.floor(9 + n * 15 + mountain * 27 + (detail - .5) * 4);
      if (river < .045) h -= Math.floor((.045 - river) * 150) + 3;
      h = clamp(h, 4, HEIGHT - 10);
      this.heightCache.set(k, h);
      if (this.heightCache.size > 24000) this.heightCache.clear();
      return h;
    }
    biome(x, z, h) {
      const b = this.biomeNoise.fbm(x * .012, z * .012, 3);
      if (h <= SEA + 1) return 'sand';
      if (h >= 31 || b > .72 && h > 24) return 'snow';
      if (b < .29 && h < 20) return 'desert';
      return 'grass';
    }
    natural(x, y, z) {
      if (y < 0 || y >= HEIGHT) return 0;
      if (y === 0) return 9;
      const h = this.height(x, z);
      if (y > h) return y <= SEA ? 13 : 0;
      if (y === h) {
        const biome = this.biome(x, z, h);
        return biome === 'sand' || y <= SEA + 1 ? 8 : biome === 'snow' ? 12 : 1;
      }
      if (y >= h - 3) return this.biome(x, z, h) === 'sand' ? 8 : 2;
      if (y < h - 5 && hash2(x + y * 19, z - y * 23, this.seed ^ 77) > .965) return 10;
      return 3;
    }
    treeAt(x, z) {
      const k = key2(x, z);
      if (this.treeCache.has(k)) return this.treeCache.get(k);
      const h = this.height(x, z);
      let tree = 0;
      if (h > SEA + 1 && h < 30 && this.biome(x, z, h) !== 'desert' && !mod(x, 2) && !mod(z, 2)) {
        const r = hash2(x, z, this.seed ^ 0x51ed270b);
        if (r > .982) tree = 4 + Math.floor(r * 100) % 3;
      }
      this.treeCache.set(k, tree);
      return tree;
    }
    treeBlock(x, y, z) {
      // 只在树冠可能覆盖的相邻树干列中查找，避免每个方块扫描整片森林。
      if (y < 1 || y > HEIGHT - 1) return 0;
      for (let tx = x - 2; tx <= x + 2; tx++) for (let tz = z - 2; tz <= z + 2; tz++) {
        const h = this.height(tx, tz), th = this.treeAt(tx, tz);
        if (!th) continue;
        const base = h + 1;
        if (x === tx && z === tz && y >= base && y < base + th) return 4;
        const dy = y - base;
        if (dy < th - 3 || dy > th + 1) continue;
        const radius = dy >= th ? 1 : 2;
        const dx = x - tx, dz = z - tz;
        if (Math.abs(dx) > radius || Math.abs(dz) > radius || !dx && !dz && dy < th) continue;
        if (Math.abs(dx) === radius && Math.abs(dz) === radius && hash2(tx + dx + dy, tz + dz, this.seed) > .48) continue;
        return 5;
      }
      return 0;
    }
    get(x, y, z) {
      if (y < 0) return 9;
      if (y >= HEIGHT) return 0;
      const e = this.edits.get(key3(x, y, z));
      if (e !== undefined) return e;
      const natural = this.natural(x, y, z);
      if (natural) return natural;
      return this.treeBlock(x, y, z);
    }
    set(x, y, z, id) {
      if (y <= 0 || y >= HEIGHT) return false;
      const before = this.get(x, y, z);
      if (before === id) return false;
      this.edits.set(key3(x, y, z), id);
      if (id !== 0) this.noteEditTop(x, y, z);
      return true;
    }
    surfaceY(x, z) {
      for (let y = HEIGHT - 1; y >= 0; y--) {
        const id = this.get(x, y, z);
        if (id && id !== 13 && id !== 5) return y + 1;
      }
      return SEA + 1;
    }
    chunk(cx, cz) {
      const k = key2(cx, cz);
      if (this.chunks.has(k)) return this.chunks.get(k);
      const data = { cx, cz, meshes: [], generated: false, dirty: true };
      this.chunks.set(k, data);
      return data;
    }
    deleteChunk(cx, cz) {
      const c = this.chunks.get(key2(cx, cz));
      if (!c) return;
      c.meshes.forEach(m => {
        if (m.parent) m.parent.remove(m);
        m.geometry.dispose();
      });
      this.chunks.delete(key2(cx, cz));
    }
  }

  class Game {
    constructor(container, opts) {
      this.container = container;
      this.opts = opts;
      this.seedText = opts.seed || String(Math.floor(Math.random() * 900000000) + 100000000);
      this.seed = hashSeed(this.seedText);
      this.renderDistance = clamp(+opts.dist || 5, 3, 8);
      this.creative = opts.mode === '创造';
      this.edits = new Map();
      this.loadEdits();
      this.world = new World(this.seed, this.edits);
      this.keys = Object.create(null);
      this.touchMove = { x: 0, y: 0 };
      this.yaw = 0; this.pitch = -.12;
      this.player = { x: .5, y: 24, z: .5, vx: 0, vy: 0, onGround: false, flying: this.creative };
      this.slot = 0;
      this.inventory = HOT.map(id => ({ id, count: this.creative ? Infinity : 24 }));
      this.broken = 0; this.placed = 0;
      this.paused = false; this.dead = false; this.closed = false;
      this.night = 0; this.nightTarget = 0;
      this.frames = 0; this.fps = 60; this.fpsTime = 0;
      this.lastTime = 0; this.saveTime = 0; this.remeshTime = 0;
      this.currentChunk = '';
      this.dirtyChunks = new Set();
      this.ray = null;
      this.isTouch = matchMedia('(pointer: coarse)').matches;
      this.initThree();
      this.bindInput();
      this.respawn(true);
      this.updateCamera();
      this.scene.updateMatrixWorld(true);
      this.ensureChunks(true);
      this.animate = this.animate.bind(this);
      this.raf = requestAnimationFrame(this.animate);
    }
    storageKey() { return `win11-mc3d-${this.seed}`; }
    loadEdits() {
      try {
        const raw = JSON.parse(localStorage.getItem(this.storageKey()) || 'null');
        if (raw && raw.version === 1 && raw.edits) {
          for (const [k, v] of raw.edits) if (Array.isArray(k.split(',')) && k.split(',').length === 3) this.edits.set(k, +v || 0);
          this.savedPlayer = raw.player || null;
          this.broken = raw.broken || 0; this.placed = raw.placed || 0;
        }
      } catch (_) { /* 存储不可用时仍可游玩 */ }
    }
    save() {
      try {
        const edits = [...this.edits.entries()];
        const payload = { version: 1, edits: edits.slice(-12000), player: this.player, broken: this.broken, placed: this.placed };
        localStorage.setItem(this.storageKey(), JSON.stringify(payload));
        this.saveError = false;
      } catch (_) { this.saveError = true; }
    }
    initThree() {
      const scene = this.scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8fc8ee);
      scene.fog = new THREE.Fog(0x9ccbe4, this.renderDistance * CHUNK * .48, this.renderDistance * CHUNK * .96);
      this.camera = new THREE.PerspectiveCamera(72, 1, .08, 220);
      this.renderer = new THREE.WebGLRenderer({ antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(this.isTouch ? 1.5 : 1.75, window.devicePixelRatio || 1));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.domElement.setAttribute('aria-label', 'Minecraft 3D 世界');
      this.container.prepend(this.renderer.domElement);
      this.atlas = makeAtlas();
      this.material = new THREE.MeshLambertMaterial({ map: this.atlas, vertexColors: true, alphaTest: .25, side: THREE.FrontSide });
      this.waterMaterial = new THREE.MeshLambertMaterial({ color: 0x3989c9, transparent: true, opacity: .68, depthWrite: false });
      this.sky = new THREE.HemisphereLight(0xc9e8ff, 0x536044, 1.65);
      scene.add(this.sky);
      this.sun = new THREE.DirectionalLight(0xfff2d2, 2.15);
      this.sun.position.set(.6, 1, .35);
      scene.add(this.sun);
      this.clouds = this.makeClouds();
      scene.add(this.clouds);
      const boxGeo = new THREE.BoxGeometry(1.002, 1.002, 1.002);
      const edges = new THREE.EdgesGeometry(boxGeo);
      this.selection = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x101418, transparent: true, opacity: .85 }));
      this.selection.visible = false;
      scene.add(this.selection);
      this.boxGeo = boxGeo;
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
      this.resize();
    }
    makeClouds() {
      const group = new THREE.Group();
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .72, depthWrite: false });
      const r = (n) => hash2(n, 19, 771) ;
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(geo, mat);
        m.scale.set(10 + r(i) * 18, 1.2, 5 + r(i + 60) * 10);
        m.position.set((r(i + 100) - .5) * 150, 40 + r(i + 200) * 5, (r(i + 300) - .5) * 150);
        group.add(m);
      }
      return group;
    }
    resize() {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }
    safeSpawn(x, z) {
      const y = this.world.surfaceY(x, z) + .02;
      const p = { x: x + .5, y, z: z + .5 };
      if (this.collides(p)) return null;
      // 树冠可能从相邻树干伸到出生点上方，额外检查两格半径。
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        for (let dy = 0; dy <= 3; dy++) {
          const id = this.world.get(x + dx, Math.floor(y) + dy, z + dz);
          if (id === 4 || id === 5) return null;
        }
      }
      return p;
    }
    spawnPoint() {
      for (let radius = 0; radius <= 64; radius += 4) {
        for (let dz = -radius; dz <= radius; dz += 4) for (let dx = -radius; dx <= radius; dx += 4) {
          const x = 8 + dx, z = 8 + dz, h = this.world.height(x, z);
          if (h > SEA + 2 && h < 31 && !this.world.treeAt(x, z)) {
            const p = this.safeSpawn(x, z);
            if (p) return p;
          }
        }
      }
      return { x: 8.5, y: this.world.height(8, 8) + 4, z: 8.5 };
    }
    respawn(first) {
      const saved = first && this.savedPlayer;
      let p = saved && Number.isFinite(saved.x) ? saved : this.spawnPoint();
      this.player.x = p.x; this.player.z = p.z; this.player.y = p.y;
      if (this.collides(this.player)) p = this.spawnPoint();
      this.player.x = p.x; this.player.z = p.z;
      this.player.y = Math.max(p.y, this.world.surfaceY(Math.floor(p.x), Math.floor(p.z)) + .02);
      this.player.vx = this.player.vy = this.player.vz = 0;
      this.dead = false;
    }
    blockCamera(x, y, z) {
      const id = this.world.get(Math.floor(x), Math.floor(y), Math.floor(z));
      return id !== 0 && id !== 13 && id !== 5 && id !== 7;
    }
    collides(p) {
      const r = .29, h = 1.76;
      const minX = Math.floor(p.x - r), maxX = Math.floor(p.x + r);
      const minY = Math.floor(p.y + .001), maxY = Math.floor(p.y + h);
      const minZ = Math.floor(p.z - r), maxZ = Math.floor(p.z + r);
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        const id = this.world.get(x, y, z);
        if (id && id !== 13 && id !== 5 && id !== 7) return true;
      }
      return false;
    }
    moveAxis(axis, amount) {
      if (!amount) return;
      const p = this.player;
      const steps = Math.max(1, Math.ceil(Math.abs(amount) / .18));
      const d = amount / steps;
      for (let i = 0; i < steps; i++) {
        p[axis] += d;
        if (this.collides(p)) {
          p[axis] -= d;
          if (axis === 'y') { if (d < 0) p.onGround = true; p.vy = 0; }
          else { p[axis === 'x' ? 'vx' : 'vz'] = 0; }
          break;
        }
        if (axis === 'y' && d < 0) p.onGround = false;
      }
    }
    updatePlayer(dt) {
      const p = this.player;
      if (this.dead) return;
      const wasGround = p.onGround;
      const forward = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0) - this.touchMove.y;
      const strafe = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0) + this.touchMove.x;
      const len = Math.hypot(forward, strafe);
      const f = len > 1 ? forward / len : forward, s = len > 1 ? strafe / len : strafe;
      const speed = p.flying ? 7.5 : 4.65;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const vx = (-sin * f + cos * s) * speed;
      const vz = (-cos * f - sin * s) * speed;
      const accel = p.onGround || p.flying ? 15 : 5;
      p.vx += (vx - p.vx) * Math.min(1, accel * dt);
      p.vz += (vz - p.vz) * Math.min(1, accel * dt);
      p.onGround = false;
      this.moveAxis('x', p.vx * dt);
      this.moveAxis('z', p.vz * dt);
      const jump = this.keys.Space || this.touchJump;
      if (p.flying) {
        p.vy += (((jump ? 6.5 : 0) - (this.keys.ShiftLeft || this.keys.ShiftRight || this.touchDown ? 6.5 : 0)) - p.vy) * Math.min(1, 12 * dt);
      } else {
        if (jump && wasGround) { p.vy = 7.4; p.onGround = false; this.touchJump = false; }
        p.vy = Math.max(-28, p.vy - 21.5 * dt);
      }
      this.moveAxis('y', p.vy * dt);
      if (p.y < -8 || p.y < 1 && this.world.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) === 13) {
        this.dead = true; this.respawn(false); this.opts.onNote?.('已回到出生点');
      }
      const below = this.world.get(Math.floor(p.x), Math.floor(p.y - .15), Math.floor(p.z));
      if (!p.flying && below && below !== 13 && p.vy === 0) p.onGround = true;
    }
    updateCamera() {
      const p = this.player;
      const bob = p.onGround && (Math.abs(p.vx) + Math.abs(p.vz) > .6) ? Math.sin(performance.now() * .011) * .035 : 0;
      this.camera.position.set(p.x, p.y + 1.62 + bob, p.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
    ensureChunks(force) {
      const cx = Math.floor(this.player.x / CHUNK), cz = Math.floor(this.player.z / CHUNK);
      const k = key2(cx, cz);
      if (!force && k === this.currentChunk) {
        let rebuilt = 0;
        for (const c of this.world.chunks.values()) if (c.dirty && rebuilt++ < 1) this.buildChunk(c);
        return;
      }
      this.currentChunk = k;
      const r = this.renderDistance;
      const wanted = [];
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dz * dz > (r + .35) * (r + .35)) continue;
        wanted.push([cx + dx, cz + dz, dx * dx + dz * dz]);
      }
      wanted.sort((a, b) => a[2] - b[2]);
      let budget = force ? 8 : 2;
      for (const [x, z] of wanted) {
        const c = this.world.chunk(x, z);
        if (c.dirty && budget-- > 0) this.buildChunk(c);
      }
      for (const [ck, c] of this.world.chunks) {
        if (Math.abs(c.cx - cx) > r + 2 || Math.abs(c.cz - cz) > r + 2) this.world.deleteChunk(c.cx, c.cz);
        else if (c.dirty && budget-- > 0) this.buildChunk(c);
      }
    }
    buildChunk(c) {
      const positions = [], normals = [], uvs = [], colors = [], indices = [];
      const waterPos = [], waterIdx = [];
      const x0 = c.cx * CHUNK, z0 = c.cz * CHUNK;
      const get = (x, y, z) => this.world.get(x, y, z);
      const addFace = (face, x, y, z, id) => {
        const type = TYPES[id];
        const tile = face.d[1] === 1 ? type.top : face.d[1] === -1 ? type.bottom : type.side;
        const pad = .35 / 256, vpad = .35 / 16;
        const u0 = tile / 16 + pad, u1 = (tile + 1) / 16 - pad;
        const uv = [[u0, 1 - vpad], [u1, 1 - vpad], [u1, vpad], [u0, vpad]];
        const base = positions.length / 3;
        for (let i = 0; i < 4; i++) {
          const v = face.corners[i];
          positions.push(x + v[0], y + v[1], z + v[2]);
          normals.push(...face.d);
          uvs.push(...uv[i]);
          colors.push(face.shade, face.shade, face.shade);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      for (let lx = 0; lx < CHUNK; lx++) for (let lz = 0; lz < CHUNK; lz++) {
        const x = x0 + lx, z = z0 + lz;
        const h = this.world.height(x, z);
        const treeH = this.world.treeAt(x, z);
        const editTop = this.world.editTop.get(key2(x, z));
        const maxY = Math.min(HEIGHT - 1, Math.max(h + (treeH ? treeH + 2 : 0), SEA + 1, editTop === undefined ? 0 : editTop));
        for (let y = 0; y <= maxY; y++) {
          const id = get(x, y, z);
          if (!id) continue;
          if (id === 13) {
            if (y === SEA) {
              const base = waterPos.length / 3;
              waterPos.push(x, SEA + .88, z, x, SEA + .88, z + 1, x + 1, SEA + .88, z + 1, x + 1, SEA + .88, z);
              waterIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
            continue;
          }
          for (const face of FACES) {
            const nx = x + face.d[0], ny = y + face.d[1], nz = z + face.d[2];
            const next = get(nx, ny, nz);
            const hidden = next && next !== 13 && (id !== 7 || next !== 7);
            if (!hidden) addFace(face, x, y, z, id);
          }
        }
      }
      c.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); });
      c.meshes = [];
      if (positions.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.setIndex(indices);
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, this.material);
        mesh.matrixAutoUpdate = false;
        this.scene.add(mesh); c.meshes.push(mesh);
      }
      if (waterPos.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
        geo.setIndex(waterIdx); geo.computeVertexNormals(); geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, this.waterMaterial);
        mesh.matrixAutoUpdate = false; mesh.renderOrder = 2;
        this.scene.add(mesh); c.meshes.push(mesh);
      }
      c.generated = true; c.dirty = false;
    }
    addTree(pos, nor, uv, col, idx, x, y, z, height, get) {
      const put = (bx, by, bz, id) => {
        if (by >= HEIGHT) return;
        for (const face of FACES) {
          const next = get(bx + face.d[0], by + face.d[1], bz + face.d[2]);
          if (next && next !== 13) continue;
          const type = TYPES[id], tile = face.d[1] === 1 ? type.top : face.d[1] === -1 ? type.bottom : type.side;
          const base = pos.length / 3;
          const tex = [[tile / 16, 1], [(tile + 1) / 16, 1], [(tile + 1) / 16, 0], [tile / 16, 0]];
          face.corners.forEach((v, i) => {
            pos.push(bx + v[0], by + v[1], bz + v[2]); nor.push(...face.d); uv.push(...tex[i]); col.push(face.shade, face.shade, face.shade);
          });
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      };
      for (let i = 0; i < height; i++) put(x, y + i, z, 4);
      for (let dy = height - 3; dy <= height + 1; dy++) {
        const radius = dy >= height ? 1 : 2;
        for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
          if (!dx && !dz && dy < height) continue;
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && hash2(x + dx + dy, z + dz, this.seed) > .48) continue;
          put(x + dx, y + dy, z + dz, 5);
        }
      }
    }
    markDirty(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const nearX = x - cx * CHUNK <= 1 || cx * CHUNK + CHUNK - 1 - x <= 1;
      const nearZ = z - cz * CHUNK <= 1 || cz * CHUNK + CHUNK - 1 - z <= 1;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx === 0 || nearX) && (dz === 0 || nearZ)) {
          const c = this.world.chunk(cx + dx, cz + dz); c.dirty = true;
        }
      }
      this.remeshTime = 0;
      this.dirtyChunks.add(key2(cx, cz));
    }
    flushDirty() {
      if (!this.dirtyChunks.size) return;
      const [k] = this.dirtyChunks;
      this.dirtyChunks.delete(k);
      const [cx, cz] = k.split(',').map(Number);
      const c = this.world.chunks.get(k);
      if (c && c.dirty) this.buildChunk(c);
    }
    raycast() {
      const origin = this.camera.position.clone();
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
      const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
      const dx = Math.abs(1 / (dir.x || 1e-10)), dy = Math.abs(1 / (dir.y || 1e-10)), dz = Math.abs(1 / (dir.z || 1e-10));
      let tx = ((sx > 0 ? x + 1 - origin.x : origin.x - x) * dx);
      let ty = ((sy > 0 ? y + 1 - origin.y : origin.y - y) * dy);
      let tz = ((sz > 0 ? z + 1 - origin.z : origin.z - z) * dz);
      let normal = [0, 0, 0], distance = 0;
      for (let i = 0; i < 80 && distance <= REACH; i++) {
        const id = this.world.get(x, y, z);
        if (id && id !== 13 && distance > 1e-6) return { x, y, z, id, normal, distance };
        if (tx < ty && tx < tz) { x += sx; distance = tx; tx += dx; normal = [-sx, 0, 0]; }
        else if (ty < tz) { y += sy; distance = ty; ty += dy; normal = [0, -sy, 0]; }
        else { z += sz; distance = tz; tz += dz; normal = [0, 0, -sz]; }
      }
      return null;
    }
    updateSelection() {
      this.ray = this.paused ? null : this.raycast();
      if (!this.ray) { this.selection.visible = false; return; }
      this.selection.visible = true;
      this.selection.position.set(this.ray.x + .5, this.ray.y + .5, this.ray.z + .5);
    }
    intersectsPlayer(x, y, z) {
      const p = this.player, r = .3, h = 1.76;
      return x + 1 > p.x - r && x < p.x + r && z + 1 > p.z - r && z < p.z + r && y + 1 > p.y && y < p.y + h;
    }
    breakBlock() {
      if (this.paused || this.dead) return;
      const hit = this.raycast();
      if (!hit) return;
      if (hit.y <= 0 || hit.id === 9) return this.opts.onNote?.('基岩无法破坏');
      if (hit.id === 7 && false) return;
      this.world.set(hit.x, hit.y, hit.z, 0);
      this.broken++;
      const item = this.inventory.find(i => i.id === hit.id);
      if (item && !this.creative) item.count = Math.min(99, item.count + 1);
      this.markDirty(hit.x, hit.z);
      this.opts.onChange?.();
      this.opts.onAchievement?.('break');
    }
    placeBlock() {
      if (this.paused || this.dead) return;
      const hit = this.raycast();
      if (!hit) return;
      const x = hit.x + hit.normal[0], y = hit.y + hit.normal[1], z = hit.z + hit.normal[2];
      if (!hit.normal.some(Boolean)) return;
      if (this.world.get(x, y, z) !== 0) return;
      if (this.intersectsPlayer(x, y, z)) return this.opts.onNote?.('不能把方块放在自己身体里');
      const item = this.inventory[this.slot];
      if (!this.creative && item.count <= 0) return this.opts.onNote?.('这个方块用完了，挖掘同类方块可补充');
      if (!this.world.set(x, y, z, item.id)) return;
      if (!this.creative) item.count--;
      this.placed++;
      this.markDirty(x, z);
      this.opts.onChange?.();
      this.opts.onAchievement?.('place');
    }
    selectSlot(i) { this.slot = mod(i, this.inventory.length); this.opts.onChange?.(); }
    start() {
      this.hasStarted = true;
      this.setPaused(false);
      if (!this.isTouch) {
        try {
          const request = this.renderer.domElement.requestPointerLock?.();
          if (request?.catch) request.catch(() => { this.pointerLockUnavailable = true; this.opts.onNote?.('当前环境使用鼠标拖动视角，点击场景挖掘、右键放置'); });
        } catch (_) { this.pointerLockUnavailable = true; }
      }
    }
    setPaused(v) {
      this.paused = v;
      this.keys = Object.create(null); this.touchMove = { x: 0, y: 0 }; this.touchJump = false; this.touchDown = false;
      if (v && document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
      this.opts.onPause?.(v);
    }
    toggleNight() { this.nightTarget = this.nightTarget ? 0 : 1; this.opts.onAchievement?.('night'); }
    resetWorld() {
      try { localStorage.removeItem(this.storageKey()); } catch (_) {}
      const oldWorld = this.world;
      oldWorld.chunks.forEach(c => c.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); }));
      oldWorld.chunks.clear();
      this.edits.clear(); this.world = new World(this.seed, this.edits);
      this.broken = this.placed = 0; this.savedPlayer = null;
      this.inventory = HOT.map(id => ({ id, count: this.creative ? Infinity : 24 }));
      this.respawn(false); this.currentChunk = ''; this.dirtyChunks.clear(); this.ensureChunks(true); this.opts.onChange?.();
      this.opts.onNote?.('已根据同一颗粒重新生成世界');
    }
    bindInput() {
      const cv = this.renderer.domElement;
      this.handlers = [];
      const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); this.handlers.push(() => target.removeEventListener(type, fn, opts)); };
      on(window, 'keydown', e => {
        if (!this.opts.isActive()) return;
        if (e.code === 'Escape') { e.preventDefault(); this.setPaused(!this.paused); return; }
        if (this.paused) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
        this.keys[e.code] = true;
        if (/^Digit[1-8]$/.test(e.code)) this.selectSlot(+e.code.slice(5) - 1);
        if (e.code === 'KeyF' && this.creative) { this.player.flying = !this.player.flying; this.opts.onNote?.(this.player.flying ? '创造飞行已开启' : '创造飞行已关闭'); }
      });
      on(window, 'keyup', e => { this.keys[e.code] = false; });
      on(window, 'blur', () => { this.keys = Object.create(null); if (!this.paused) this.setPaused(true); });
      on(document, 'pointerlockchange', () => {
        if (!this.isTouch && !this.pointerLockUnavailable && document.pointerLockElement !== cv && !this.paused && this.hasStarted) this.setPaused(true);
      });
      on(document, 'pointerlockerror', () => { this.pointerLockUnavailable = true; });
      let drag = null;
      on(cv, 'contextmenu', e => e.preventDefault());
      on(cv, 'pointerdown', e => {
        if (this.paused) return;
        this.opts.onFocus?.();
        if (!this.isTouch && document.pointerLockElement !== cv && !this.pointerLockUnavailable) {
          this.hasStarted = true;
          this.start();
          return;
        }
        if (this.isTouch || document.pointerLockElement !== cv) {
          drag = { id: e.pointerId, button: e.button, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: false };
          cv.setPointerCapture?.(e.pointerId);
        } else if (document.pointerLockElement === cv) {
          if (e.button === 0) this.breakBlock();
          if (e.button === 2) this.placeBlock();
        }
      });
      on(cv, 'pointermove', e => {
        if (this.paused) return;
        if (!this.isTouch && document.pointerLockElement === cv) {
          this.yaw -= e.movementX * .0022;
          this.pitch = clamp(this.pitch - e.movementY * .0022, -1.52, 1.52);
        } else if (drag && e.pointerId === drag.id) {
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8) drag.moved = true;
          this.yaw -= dx * .005; this.pitch = clamp(this.pitch - dy * .005, -1.52, 1.52);
          drag.x = e.clientX; drag.y = e.clientY;
        }
      });
      const endTouch = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag; drag = null;
        if (!d.moved && performance.now() - d.time < 500) {
          if (d.button === 2) this.placeBlock(); else this.breakBlock();
        }
      };
      on(cv, 'pointerup', endTouch);
      on(cv, 'pointercancel', () => { drag = null; });
      on(cv, 'wheel', e => { if (!this.paused) { e.preventDefault(); this.selectSlot(this.slot + (e.deltaY > 0 ? 1 : -1)); } }, { passive: false });
      this.opts.bindTouch?.({
        move: (x, y) => { this.touchMove.x = x; this.touchMove.y = y; },
        jump: down => { this.touchJump = down; },
        down: down => { this.touchDown = down; },
        break: () => this.breakBlock(),
        place: () => this.placeBlock(),
        slot: i => this.selectSlot(i)
      });
    }
    animate(now) {
      if (this.closed) return;
      this.raf = requestAnimationFrame(this.animate);
      const dt = this.lastTime ? Math.min(.05, (now - this.lastTime) / 1000) : .016;
      this.lastTime = now;
      this.frames++; this.fpsTime += dt;
      if (this.fpsTime > .75) { this.fps = Math.round(this.frames / this.fpsTime); this.frames = 0; this.fpsTime = 0; this.opts.onChange?.(); }
      if (!this.paused) {
        this.updatePlayer(dt);
        this.updateCamera();
        this.ensureChunks(false);
        this.flushDirty();
        this.updateSelection();
        this.night += (this.nightTarget - this.night) * Math.min(1, dt * 1.5);
        this.saveTime += dt; this.remeshTime += dt;
        if (this.saveTime > 12) { this.saveTime = 0; this.save(); }
      }
      const day = 1 - this.night * .82;
      this.sky.intensity = 1.65 * day + .16;
      this.sun.intensity = 2.15 * day + .08;
      this.scene.background.setHex(this.night > .5 ? 0x071225 : 0x8fc8ee);
      this.scene.fog.color.copy(this.scene.background).lerp(new THREE.Color(0x9ccbe4), .35 * day);
      this.clouds.position.x = Math.floor(this.player.x / 30) * 30 + (now * .0015) % 30;
      this.clouds.position.z = Math.floor(this.player.z / 30) * 30;
      this.renderer.render(this.scene, this.camera);
      this.opts.onFrame?.();
    }
    close() {
      if (this.closed) return;
      this.save(); this.closed = true;
      cancelAnimationFrame(this.raf);
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
      this.handlers.forEach(fn => fn()); this.resizeObserver.disconnect();
      this.world.chunks.forEach(c => c.meshes.forEach(m => m.geometry.dispose()));
      this.material.dispose(); this.waterMaterial.dispose(); this.atlas.dispose(); this.boxGeo.dispose();
      this.selection.geometry.dispose(); this.selection.material.dispose();
      this.renderer.dispose(); this.renderer.domElement.remove();
    }
  }

  window.Minecraft3D = { Game, TYPES, HOT, CHUNK, SEA };
})();
