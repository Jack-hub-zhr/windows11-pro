/* ==========================================================================
   Minecraft 1.21.4（网页重制版）— 无限种子化体素世界
   单版本：仅保留 3D 世界（Three.js r160，本地依赖，MIT，见 three.LICENSE.txt）
   区块 16×16，世界高度 72；纹理图集、地形、物理、生存、合成、生物与音效均由本文件生成。
   ========================================================================== */
(function () {
  'use strict';

  const MC_VERSION = '1.21.4';
  const CHUNK = 16;
  const HEIGHT = 72;
  const SEA = 22;
  const REACH = 5;
  const ATLAS_TILES = 48;
  const DAY_LENGTH = 600; // 现实 10 分钟 = 游戏内一昼夜

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (n, m) => ((n % m) + m) % m;
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const key3 = (x, y, z) => `${x},${y},${z}`;
  const key2 = (x, z) => `${x},${z}`;
  // 兼容部分 WebView / 旧浏览器不提供 KeyboardEvent.code 的情况
  function keyCodeOf(e) {
    if (e.code) return e.code;
    const k = e.key;
    if (!k) return '';
    if (k === ' ' || k === 'Spacebar') return 'Space';
    if (k.length === 1) {
      if (/[a-z]/i.test(k)) return 'Key' + k.toUpperCase();
      if (/[0-9]/.test(k)) return 'Digit' + k;
    }
    return k;
  }

  function hashSeed(text) {
    let h = 2166136261 >>> 0;
    const s = String(text == null || text === '' ? Date.now() : text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function hash2(x, z, seed) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function hash3(x, y, z, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 1103515245) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  class Noise {
    constructor(seed) { this.seed = seed >>> 0; }
    value2(x, z) {
      const xi = Math.floor(x), zi = Math.floor(z);
      const tx = x - xi, tz = z - zi;
      const u = tx * tx * (3 - 2 * tx), v = tz * tz * (3 - 2 * tz);
      const a = hash2(xi, zi, this.seed), b = hash2(xi + 1, zi, this.seed);
      const c = hash2(xi, zi + 1, this.seed), d = hash2(xi + 1, zi + 1, this.seed);
      return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    }
    value3(x, y, z) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const tx = x - xi, ty = y - yi, tz = z - zi;
      const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty), w = tz * tz * (3 - 2 * tz);
      const s = this.seed;
      const c000 = hash3(xi, yi, zi, s), c100 = hash3(xi + 1, yi, zi, s);
      const c010 = hash3(xi, yi + 1, zi, s), c110 = hash3(xi + 1, yi + 1, zi, s);
      const c001 = hash3(xi, yi, zi + 1, s), c101 = hash3(xi + 1, yi, zi + 1, s);
      const c011 = hash3(xi, yi + 1, zi + 1, s), c111 = hash3(xi + 1, yi + 1, zi + 1, s);
      const x00 = c000 + (c100 - c000) * u, x10 = c010 + (c110 - c010) * u;
      const x01 = c001 + (c101 - c001) * u, x11 = c011 + (c111 - c011) * u;
      const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
      return y0 + (y1 - y0) * w;
    }
    fbm(x, z, octaves) {
      let sum = 0, amp = .5, norm = 0;
      for (let i = 0; i < octaves; i++) {
        sum += this.value2(x, z) * amp; norm += amp;
        x = x * 2.03 + 17.17; z = z * 2.01 - 11.31; amp *= .5;
      }
      return sum / norm;
    }
  }

  /* ---------------- 纹理瓦片编号 ---------------- */
  const TL = {
    grassTop: 0, grassSide: 1, dirt: 2, stone: 3, cobble: 4, oakSide: 5, oakTop: 6, oakLeaves: 7,
    planks: 8, sand: 9, gravel: 10, water: 11, glass: 12, bricks: 13, bedrock: 14,
    coal: 15, iron: 16, gold: 17, diamond: 18, snow: 19, snowySide: 20, ice: 21,
    craftTop: 22, craftSide: 23, furnaceFront: 24, furnaceSide: 25, sandTop: 26, sandSide: 27,
    spruceSide: 28, spruceTop: 29, spruceLeaves: 30, birchSide: 31, birchTop: 32, birchLeaves: 33,
    cactusSide: 34, cactusTop: 35, tallGrass: 36, poppy: 37, dandelion: 38, deadBush: 39, torch: 40,
    stoneBricks: 41, mossyCobble: 42, grassSideTint: 43, bedTop: 44, bedSide: 45
  };

  /* ---------------- 方块定义 ---------------- */
  const B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, OAK_LOG: 4, OAK_LEAVES: 5, PLANKS: 6, COBBLE: 7,
    SAND: 8, GRAVEL: 9, WATER: 10, GLASS: 11, BRICKS: 12, BEDROCK: 13, COAL_ORE: 14,
    IRON_ORE: 15, GOLD_ORE: 16, DIAMOND_ORE: 17, SNOW_BLOCK: 18, SNOWY_GRASS: 19, ICE: 20,
    CRAFTING: 21, FURNACE: 22, SANDSTONE: 23, SPRUCE_LOG: 24, SPRUCE_LEAVES: 25,
    BIRCH_LOG: 26, BIRCH_LEAVES: 27, CACTUS: 28, TALL_GRASS: 29, POPPY: 30, DANDELION: 31,
    DEAD_BUSH: 32, STONE_BRICKS: 33, MOSSY_COBBLE: 34, TORCH: 35, BED: 36
  };

  /* 每类方块：side/top/bottom 瓦片、硬度、工具、掉落、声音材质、透明/植物标记 */
  const TYPES = {
    1: { name: '草方块', side: TL.grassSide, top: TL.grassTop, bottom: TL.dirt, color: '#6dab4f', hardness: .6, tool: 'shovel', drop: B.DIRT, sound: 'grass', tint: true },
    2: { name: '泥土', side: TL.dirt, top: TL.dirt, bottom: TL.dirt, color: '#8a6045', hardness: .5, tool: 'shovel', drop: B.DIRT, sound: 'gravel' },
    3: { name: '石头', side: TL.stone, top: TL.stone, bottom: TL.stone, color: '#7f7f7f', hardness: 1.5, tool: 'pickaxe', minTier: 0, drop: B.COBBLE, sound: 'stone' },
    4: { name: '橡木原木', side: TL.oakSide, top: TL.oakTop, bottom: TL.oakTop, color: '#6c5130', hardness: 2, tool: 'axe', drop: B.OAK_LOG, sound: 'wood' },
    5: { name: '橡树树叶', side: TL.oakLeaves, top: TL.oakLeaves, bottom: TL.oakLeaves, color: '#3f7f35', hardness: .2, tool: 'shears', drop: 0, sound: 'grass', leaves: true, tint: true, drops: () => Math.random() < .08 ? [{ id: 107, count: 1 }] : (Math.random() < .15 ? [{ id: 100, count: 1 }] : []) },
    6: { name: '橡木木板', side: TL.planks, top: TL.planks, bottom: TL.planks, color: '#b58a54', hardness: 2, tool: 'axe', drop: B.PLANKS, sound: 'wood' },
    7: { name: '圆石', side: TL.cobble, top: TL.cobble, bottom: TL.cobble, color: '#7e7e7e', hardness: 2, tool: 'pickaxe', minTier: 0, drop: B.COBBLE, sound: 'stone' },
    8: { name: '沙子', side: TL.sand, top: TL.sand, bottom: TL.sand, color: '#d9cd8a', hardness: .5, tool: 'shovel', drop: B.SAND, sound: 'sand' },
    9: { name: '沙砾', side: TL.gravel, top: TL.gravel, bottom: TL.gravel, color: '#857e78', hardness: .6, tool: 'shovel', drop: B.GRAVEL, sound: 'gravel' },
    10: { name: '水', side: TL.water, top: TL.water, bottom: TL.water, color: '#3b7fd4', hardness: -1, liquid: true, transparent: true, sound: 'water' },
    11: { name: '玻璃', side: TL.glass, top: TL.glass, bottom: TL.glass, color: '#b9e2ee', hardness: .3, drop: 0, sound: 'glass', transparent: true, transparentRender: true },
    12: { name: '砖块', side: TL.bricks, top: TL.bricks, bottom: TL.bricks, color: '#9c4a3c', hardness: 2, tool: 'pickaxe', minTier: 0, drop: B.BRICKS, sound: 'stone' },
    13: { name: '基岩', side: TL.bedrock, top: TL.bedrock, bottom: TL.bedrock, color: '#3a3a3e', hardness: -1, sound: 'stone' },
    14: { name: '煤矿石', side: TL.coal, top: TL.coal, bottom: TL.coal, color: '#555a61', hardness: 3, tool: 'pickaxe', minTier: 0, drop: 101, sound: 'stone' },
    15: { name: '铁矿石', side: TL.iron, top: TL.iron, bottom: TL.iron, color: '#b79c82', hardness: 3, tool: 'pickaxe', minTier: 1, drop: 102, sound: 'stone' },
    16: { name: '金矿石', side: TL.gold, top: TL.gold, bottom: TL.gold, color: '#c9b25a', hardness: 3, tool: 'pickaxe', minTier: 2, drop: 104, sound: 'stone' },
    17: { name: '钻石矿石', side: TL.diamond, top: TL.diamond, bottom: TL.diamond, color: '#5fe7e2', hardness: 3, tool: 'pickaxe', minTier: 2, drop: 106, sound: 'stone' },
    18: { name: '雪块', side: TL.snow, top: TL.snow, bottom: TL.snow, color: '#eef5fa', hardness: .2, tool: 'shovel', drop: B.SNOW_BLOCK, sound: 'snow' },
    19: { name: '雪地草方块', side: TL.snowySide, top: TL.snow, bottom: TL.dirt, color: '#e8f1f5', hardness: .6, tool: 'shovel', drop: B.DIRT, sound: 'snow' },
    20: { name: '冰', side: TL.ice, top: TL.ice, bottom: TL.ice, color: '#9ec8ee', hardness: .5, tool: 'pickaxe', minTier: 0, drop: 0, sound: 'glass', transparent: true, transparentRender: true, solid: true },
    21: { name: '工作台', side: TL.craftSide, top: TL.craftTop, bottom: TL.planks, color: '#b38650', hardness: 2.5, tool: 'axe', drop: B.CRAFTING, sound: 'wood', interactive: 'crafting' },
    22: { name: '熔炉', side: TL.furnaceSide, front: TL.furnaceFront, top: TL.stone, bottom: TL.stone, color: '#777b80', hardness: 3.5, tool: 'pickaxe', minTier: 0, drop: B.FURNACE, sound: 'stone', interactive: 'furnace', frontFacing: true },
    23: { name: '砂岩', side: TL.sandSide, top: TL.sandTop, bottom: TL.sandTop, color: '#dfd29a', hardness: .8, tool: 'pickaxe', minTier: 0, drop: B.SANDSTONE, sound: 'stone' },
    24: { name: '云杉原木', side: TL.spruceSide, top: TL.spruceTop, bottom: TL.spruceTop, color: '#4a321d', hardness: 2, tool: 'axe', drop: B.SPRUCE_LOG, sound: 'wood' },
    25: { name: '云杉树叶', side: TL.spruceLeaves, top: TL.spruceLeaves, bottom: TL.spruceLeaves, color: '#2b5d3f', hardness: .2, tool: 'shears', drop: 0, sound: 'grass', leaves: true, drops: () => Math.random() < .06 ? [{ id: 100, count: 1 }] : [] },
    26: { name: '白桦原木', side: TL.birchSide, top: TL.birchTop, bottom: TL.birchTop, color: '#d9d6ce', hardness: 2, tool: 'axe', drop: B.BIRCH_LOG, sound: 'wood' },
    27: { name: '白桦树叶', side: TL.birchLeaves, top: TL.birchLeaves, bottom: TL.birchLeaves, color: '#6da653', hardness: .2, tool: 'shears', drop: 0, sound: 'grass', leaves: true, drops: () => Math.random() < .07 ? [{ id: 100, count: 1 }] : [] },
    28: { name: '仙人掌', side: TL.cactusSide, top: TL.cactusTop, bottom: TL.cactusTop, color: '#3f7f37', hardness: .4, drop: B.CACTUS, sound: 'cloth' },
    29: { name: '草丛', side: TL.tallGrass, top: TL.tallGrass, bottom: TL.tallGrass, color: '#5a9a48', hardness: 0, tool: 'shears', drop: 0, sound: 'grass', plant: true, cross: true, tint: true },
    30: { name: '虞美人', side: TL.poppy, top: TL.poppy, bottom: TL.poppy, color: '#d23b35', hardness: 0, drop: B.POPPY, sound: 'grass', plant: true, cross: true },
    31: { name: '蒲公英', side: TL.dandelion, top: TL.dandelion, bottom: TL.dandelion, color: '#f2d43d', hardness: 0, drop: B.DANDELION, sound: 'grass', plant: true, cross: true },
    32: { name: '枯萎的灌木', side: TL.deadBush, top: TL.deadBush, bottom: TL.deadBush, color: '#8a6a42', hardness: 0, drop: 0, sound: 'grass', plant: true, cross: true },
    33: { name: '石砖', side: TL.stoneBricks, top: TL.stoneBricks, bottom: TL.stoneBricks, color: '#7a7a7a', hardness: 1.5, tool: 'pickaxe', minTier: 0, drop: B.STONE_BRICKS, sound: 'stone' },
    34: { name: '苔石', side: TL.mossyCobble, top: TL.mossyCobble, bottom: TL.mossyCobble, color: '#6f8060', hardness: 2, tool: 'pickaxe', minTier: 0, drop: B.MOSSY_COBBLE, sound: 'stone' },
    35: { name: '火把', side: TL.torch, top: TL.torch, bottom: TL.torch, color: '#f2c54b', hardness: 0, drop: B.TORCH, sound: 'wood', plant: true, cross: true },
    36: { name: '床', side: TL.bedSide, top: TL.bedTop, bottom: TL.planks, color: '#b3312d', hardness: .3, tool: 'axe', drop: B.BED, sound: 'wood', interactive: 'bed' }
  };

  /* 为所有可放置方块自动生成物品条目 */
  const ITEMS = {};
  Object.keys(TYPES).forEach(k => {
    const id = +k, t = TYPES[id];
    if (id === 10) return; // 水不可作为物品
    if (id === 13) return; // 基岩
    ITEMS[id] = { name: t.name, stack: 64, place: id, tile: t.top != null ? t.top : t.side, type: t };
  });

  const TOOL_MATS = {
    wood: { name: '木', tier: 0, speed: 2, dur: 59, color: '#9c6f3c', dark: '#5e4426' },
    stone: { name: '石', tier: 1, speed: 4, dur: 131, color: '#8a8a8a', dark: '#4f4f4f' },
    iron: { name: '铁', tier: 2, speed: 6, dur: 250, color: '#d0d5d8', dark: '#7d858a' },
    diamond: { name: '钻石', tier: 3, speed: 8, dur: 1561, color: '#4fd8d4', dark: '#1b7f7c' }
  };
  const TOOL_KINDS = {
    pickaxe: { name: '镐', damage: { wood: 2, stone: 3, iron: 4, diamond: 5 } },
    axe: { name: '斧', damage: { wood: 3, stone: 4, iron: 5, diamond: 6 } },
    shovel: { name: '锹', damage: { wood: 2, stone: 2, iron: 3, diamond: 4 } },
    sword: { name: '剑', damage: { wood: 4, stone: 5, iron: 6, diamond: 7 } }
  };
  const TOOL_IDS = {};
  let toolIdSeq = 200;
  Object.keys(TOOL_MATS).forEach(matKey => {
    Object.keys(TOOL_KINDS).forEach(kind => {
      const id = toolIdSeq++;
      TOOL_IDS[`${matKey}_${kind}`] = id;
      const m = TOOL_MATS[matKey], k = TOOL_KINDS[kind];
      ITEMS[id] = {
        name: `${m.name}${k.name}`, stack: 1, tool: { kind, tier: m.tier, mat: matKey, speed: m.speed, damage: k.damage[matKey], durability: m.dur },
        iconTool: { kind, mat: matKey }, color: m.color
      };
    });
  });
  Object.assign(ITEMS, {
    100: { name: '木棍', stack: 64, color: '#b58a54' },
    101: { name: '煤炭', stack: 64, color: '#2a2a2c' },
    102: { name: '粗铁', stack: 64, color: '#d2a17a' },
    103: { name: '铁锭', stack: 64, color: '#d8dde0' },
    104: { name: '粗金', stack: 64, color: '#f2c84b' },
    105: { name: '金锭', stack: 64, color: '#f2c84b' },
    106: { name: '钻石', stack: 64, color: '#5fe7e2' },
    107: { name: '苹果', stack: 64, food: { hunger: 4, sat: 2.4 }, color: '#d23b35' },
    108: { name: '面包', stack: 64, food: { hunger: 5, sat: 6 }, color: '#c68d4c' },
    109: { name: '生猪排', stack: 64, food: { hunger: 3, sat: 1.8 }, color: '#e58a8a' },
    110: { name: '熟猪排', stack: 64, food: { hunger: 8, sat: 12.8 }, color: '#c8875a' },
    111: { name: '生牛肉', stack: 64, food: { hunger: 3, sat: 1.8 }, color: '#b5453c' },
    112: { name: '牛排', stack: 64, food: { hunger: 8, sat: 12.8 }, color: '#8a4a32' },
    113: { name: '生羊肉', stack: 64, food: { hunger: 2, sat: 1.2 }, color: '#c96a62' },
    114: { name: '熟羊肉', stack: 64, food: { hunger: 6, sat: 9.6 }, color: '#8a5a3e' },
    115: { name: '生鸡肉', stack: 64, food: { hunger: 2, sat: 1.2 }, color: '#e8b1a8' },
    116: { name: '熟鸡肉', stack: 64, food: { hunger: 6, sat: 7.2 }, color: '#c99052' },
    117: { name: '羊毛', stack: 64, color: '#ece9e0' },
    118: { name: '羽毛', stack: 64, color: '#e8e8e8' },
    119: { name: '火药', stack: 64, color: '#6f6f6f' },
    120: { name: '腐肉', stack: 64, food: { hunger: 4, sat: 0.8 }, color: '#7a5a3e' }
  });

  /* 合成配方：2x2 可在背包，3x3 需工作台 */
  const RECIPES = [];
  const addShapeless = (ing, id, count, needsTable) => RECIPES.push({ type: 'shapeless', ingredients: ing, result: { id, count }, needsTable: !!needsTable });
  const addShaped = (pattern, key, id, count, needsTable) => RECIPES.push({ type: 'shaped', pattern, key, result: { id, count }, needsTable: !!needsTable });
  addShapeless([B.OAK_LOG], B.PLANKS, 4);
  addShapeless([B.SPRUCE_LOG], B.PLANKS, 4);
  addShapeless([B.BIRCH_LOG], B.PLANKS, 4);
  addShaped(['P', 'P'], { P: B.PLANKS }, 100, 4); // 木棍
  addShaped(['PP', 'PP'], { P: B.PLANKS }, B.CRAFTING, 1); // 工作台
  addShaped(['CCC', 'C C', 'CCC'], { C: B.COBBLE }, B.FURNACE, 1, true); // 熔炉
  addShaped(['CC', 'CC'], { C: B.COBBLE }, B.STONE_BRICKS, 4); // 石砖（简化）
  addShaped(['C', 'S'], { C: 101, S: 100 }, B.TORCH, 4); // 火把
  addShaped(['SS', 'SS'], { S: B.SAND }, B.SANDSTONE, 1); // 砂岩
  addShaped(['WWW', 'PPP'], { W: 117, P: B.PLANKS }, B.BED, 1, true); // 床
  const TOOL_KEY_BY_MAT = { wood: B.PLANKS, stone: B.COBBLE, iron: 103, diamond: 106 };
  Object.keys(TOOL_MATS).forEach(mat => {
    const M = TOOL_KEY_BY_MAT[mat], S = 100;
    const matName = mat;
    addShaped(['MMM', ' S ', ' S '], { M, S }, TOOL_IDS[`${matName}_pickaxe`], 1, true);
    addShaped(['MM', 'MS', ' S'], { M, S }, TOOL_IDS[`${matName}_axe`], 1, true);
    addShaped(['M', 'S', 'S'], { M, S }, TOOL_IDS[`${matName}_shovel`], 1, true);
    addShaped(['M', 'M', 'S'], { M, S }, TOOL_IDS[`${matName}_sword`], 1, true);
  });

  const SMELT = {
    [102]: 103, [104]: 105, [B.SAND]: B.GLASS, [B.COBBLE]: B.STONE,
    109: 110, 111: 112, 113: 114, 115: 116
  };
  const FUELS = { 101: 80, [B.PLANKS]: 15, [B.OAK_LOG]: 15, [B.SPRUCE_LOG]: 15, [B.BIRCH_LOG]: 15, 100: 5 };

  function matchRecipe(grid, size) {
    // grid: 长度为 size*size 的数组（slot 或 null）
    const items = grid.map(s => s ? { id: s.id, count: s.count } : null);
    for (const r of RECIPES) {
      if (r.needsTable && size < 3) continue;
      if (r.type === 'shapeless') {
        const need = r.ingredients.slice();
        let ok = true;
        const pool = items.filter(Boolean).map(s => s.id);
        if (pool.length !== need.length) continue;
        for (const id of need) {
          const idx = pool.indexOf(id);
          if (idx < 0) { ok = false; break; }
          pool.splice(idx, 1);
        }
        if (ok && !pool.length) return { ...r.result, recipe: r };
      } else {
        const p = r.pattern, h = p.length, w = Math.max(...p.map(row => row.length));
        if (w > size || h > size) continue;
        for (let oy = 0; oy <= size - h; oy++) for (let ox = 0; ox <= size - w; ox++) {
          let ok = true;
          for (let y = 0; y < size && ok; y++) for (let x = 0; x < size && ok; x++) {
            const cell = items[y * size + x];
            const py = y - oy, px = x - ox;
            let want = null;
            if (py >= 0 && py < h && px >= 0 && px < p[py].length && p[py][px] !== ' ') want = r.key[p[py][px]];
            if (want == null) { if (cell) ok = false; }
            else if (!cell || cell.id !== want) ok = false;
          }
          if (ok) return { ...r.result, recipe: r };
        }
      }
    }
    return null;
  }

  /* ---------------- 程序化 16×16 像素纹理图集 ---------------- */
  const tileCache = new Map();
  let atlasCanvas = null;

  function drawAtlas() {
    const cv = document.createElement('canvas');
    cv.width = ATLAS_TILES * 16; cv.height = 16;
    const c = cv.getContext('2d');
    const rnd = (x, y, seed) => hash2(x * 7 + seed, y * 13 - seed, 20261222);
    const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
    const fillNoise = (tile, colors, seed, alpha) => {
      const ox = tile * 16;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const r = rnd(x + ox, y, seed);
        c.fillStyle = pick(colors, r);
        if (alpha != null) c.globalAlpha = alpha;
        c.fillRect(ox + x, y, 1, 1);
        c.globalAlpha = 1;
      }
    };
    const rect = (tile, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(tile * 16 + x, y, w, h); };

    // 草方块 / 泥土 / 草方块侧面
    fillNoise(TL.grassTop, ['#6fa64d', '#77b054', '#639846', '#7fbd5b', '#5d8f42', '#8cc765'], 11);
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd(i, 3, 31) * 15), y = Math.floor(rnd(i, 9, 47) * 15);
      rect(TL.grassTop, x, y, 2, 1, rnd(i, 4, 8) > .5 ? '#8bc964' : '#5e8f42');
    }
    fillNoise(TL.dirt, ['#8a6045', '#7e563d', '#946a4c', '#73503a', '#9e7354', '#6d4b35'], 12);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(rnd(i, 5, 19) * 14), y = Math.floor(rnd(i, 7, 23) * 14);
      rect(TL.dirt, x, y, 2, 1, rnd(i, 8, 3) > .5 ? '#a67d5d' : '#61412e');
    }
    fillNoise(TL.grassSide, ['#8a6045', '#7e563d', '#946a4c', '#73503a', '#9e7354'], 13);
    for (let x = 0; x < 16; x++) {
      const depth = 3 + Math.floor(rnd(x, 1, 77) * 3);
      for (let y = 0; y < depth; y++) {
        const col = y === depth - 1 ? '#5e8f42' : pick(['#6fa64d', '#77b054', '#639846', '#7fbd5b'], rnd(x, y, 88));
        rect(TL.grassSide, x, y, 1, 1, col);
      }
    }
    for (let i = 0; i < 8; i++) rect(TL.grassSide, Math.floor(rnd(i, 2, 5) * 15), 6 + Math.floor(rnd(i, 4, 9) * 8), 2, 1, '#73503a');

    // 石头 / 圆石 / 石砖 / 苔石 / 基岩
    fillNoise(TL.stone, ['#7f7f7f', '#777777', '#888888', '#6f6f6f', '#8f8f8f', '#7a7a7a'], 14);
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(rnd(i, 3, 41) * 13), y = Math.floor(rnd(i, 5, 43) * 15);
      rect(TL.stone, x, y, 2 + (i % 2), 1, rnd(i, 6, 17) > .5 ? '#707070' : '#929292');
    }
    fillNoise(TL.cobble, ['#787878', '#6f6f6f', '#828282', '#747474'], 15);
    // 圆石：不规则石块 + 深色缝隙
    const cobblePatches = [[1, 1, 5, 4], [7, 1, 4, 3], [12, 1, 3, 5], [1, 6, 4, 4], [6, 5, 5, 5], [12, 7, 3, 4], [1, 11, 6, 4], [8, 11, 4, 4], [13, 12, 2, 3]];
    cobblePatches.forEach(([px, py, pw, ph], i) => {
      const base = pick(['#858585', '#7c7c7c', '#8d8d8d', '#747474', '#808080'], rnd(i, 2, 61));
      rect(TL.cobble, px, py, pw, ph, base);
      rect(TL.cobble, px, py, pw, 1, '#9a9a9a');
      rect(TL.cobble, px, py + ph - 1, pw, 1, '#5f5f5f');
    });
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (rnd(x, y, 73) > .86) rect(TL.cobble, x, y, 1, 1, '#636363');
    }
    fillNoise(TL.stoneBricks, ['#7c7c7c', '#757575', '#848484', '#707070'], 16);
    for (let y = 0; y < 16; y += 8) rect(TL.stoneBricks, 0, y, 16, 1, '#555555');
    for (let row = 0; row < 2; row++) for (let x = (row ? 4 : 0); x < 16; x += 8) rect(TL.stoneBricks, x, row * 8, 1, 8, '#555555');
    fillNoise(TL.mossyCobble, ['#7b7b75', '#72726c', '#85857e', '#6c7a5c', '#657452'], 17);
    for (let i = 0; i < 18; i++) rect(TL.mossyCobble, Math.floor(rnd(i, 3, 67) * 15), Math.floor(rnd(i, 5, 69) * 15), 1 + (i % 2), 1, '#5f8047');
    fillNoise(TL.bedrock, ['#3a3a3e', '#2b2b2f', '#49494e', '#171719', '#55555b'], 18);
    for (let i = 0; i < 20; i++) rect(TL.bedrock, Math.floor(rnd(i, 1, 71) * 15), Math.floor(rnd(i, 2, 72) * 15), 2, 2, rnd(i, 3, 73) > .5 ? '#0f0f11' : '#606066');

    // 原木 / 树叶 / 木板
    const logSide = (tile, base, dark, light, seed) => {
      fillNoise(tile, base, seed);
      for (let x = 1; x < 16; x += 4) {
        for (let y = 0; y < 16; y++) if (rnd(x, y, seed + 5) > .25) rect(tile, x, y, 1, 1, dark);
        for (let y = 0; y < 16; y += 5) rect(tile, x + 2, y, 1, 2, light);
      }
    };
    logSide(TL.oakSide, ['#6c5130', '#644a2b', '#755935', '#5c4326'], '#4a341c', '#8a6940', 21);
    logSide(TL.spruceSide, ['#4a321d', '#3f2a17', '#553a22', '#392614'], '#2e1d0e', '#6a4a2c', 22);
    logSide(TL.birchSide, ['#d9d6ce', '#cfccc4', '#e3e0d8', '#c5c2ba'], '#8a8882', '#f1efe8', 23);
    for (let i = 0; i < 7; i++) rect(TL.birchSide, Math.floor(rnd(i, 2, 81) * 12), Math.floor(rnd(i, 4, 83) * 15), 3, 1, '#4a4844');
    const logTop = (tile, ring, light, bark) => {
      fillNoise(tile, ['#9c7c4b', '#947444', '#a58551'], 24);
      for (let r = 6; r >= 1; r -= 2) {
        const col = r % 4 === 0 ? ring : light;
        for (let x = 8 - r; x <= 7 + r; x++) { rect(tile, x, 8 - r, 1, 1, col); rect(tile, x, 7 + r, 1, 1, col); }
        for (let y = 8 - r; y <= 7 + r; y++) { rect(tile, 8 - r, y, 1, 1, col); rect(tile, 7 + r, y, 1, 1, col); }
      }
      for (let i = 0; i < 16; i++) { rect(tile, i, 0, 1, 1, bark); rect(tile, i, 15, 1, 1, bark); rect(tile, 0, i, 1, 1, bark); rect(tile, 15, i, 1, 1, bark); }
    };
    logTop(TL.oakTop, '#7a5a33', '#b08b57', '#5c452a');
    logTop(TL.spruceTop, '#5a4329', '#8f7048', '#3a2a17');
    logTop(TL.birchTop, '#b9a77c', '#d8c89e', '#8f8a7a');
    const leaves = (tile, colors, seed) => {
      const ox = tile * 16;
      c.clearRect(ox, 0, 16, 16);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const r = rnd(x, y, seed);
        if (r < .055) continue;
        const r2 = rnd(x + 3, y + 7, seed + 11);
        c.fillStyle = colors[Math.min(colors.length - 1, Math.floor(r2 * colors.length))];
        c.fillRect(ox + x, y, 1, 1);
      }
      // 稀疏的亮色叶簇
      for (let i = 0; i < 10; i++) {
        const x = Math.floor(rnd(i, 3, seed) * 15), y = Math.floor(rnd(i, 5, seed + 7) * 15);
        const col = colors[Math.floor(rnd(i, 6, seed + 9) * colors.length)];
        c.fillStyle = col; c.fillRect(ox + x, y, 1, 1);
      }
    };
    leaves(TL.oakLeaves, ['#3f7a34', '#4b8c3e', '#346c2c', '#58a04a', '#2f6129'], 25);
    leaves(TL.spruceLeaves, ['#2b5d3f', '#336b49', '#234f35', '#3f7d58', '#1e442d'], 26);
    leaves(TL.birchLeaves, ['#6da653', '#7db35f', '#5e9648', '#8bc46c', '#528540'], 27);
    fillNoise(TL.planks, ['#b58a54', '#ad834e', '#bd925b', '#a87e49'], 28);
    for (let row = 0; row < 4; row++) {
      const y = row * 4;
      rect(TL.planks, 0, y, 16, 1, '#8a663c');
      for (let x = 0; x < 16; x++) if (rnd(x, y + 1, 29) > .8) rect(TL.planks, x, y + 1 + (x % 3), 1, 1, '#9e7544');
      const seam = row % 2 ? 5 : 11;
      rect(TL.planks, seam, y, 1, 4, '#7d5a34');
    }
    rect(TL.planks, 0, 15, 16, 1, '#7d5a34');

    // 沙 / 砂砾 / 雪 / 冰 / 水
    fillNoise(TL.sand, ['#d9cd8a', '#d2c580', '#e1d698', '#c9bb76', '#e8dfa8'], 30);
    fillNoise(TL.gravel, ['#857e78', '#7b746e', '#928b84', '#6f6862', '#9b948d', '#635d58'], 31);
    fillNoise(TL.snow, ['#f2f7fb', '#eaf2f8', '#ffffff', '#e3edf5'], 32);
    fillNoise(TL.snowySide, ['#8a6045', '#7e563d', '#946a4c', '#73503a'], 33);
    for (let x = 0; x < 16; x++) {
      const depth = 3 + Math.floor(rnd(x, 2, 91) * 3);
      for (let y = 0; y < depth; y++) rect(TL.snowySide, x, y, 1, 1, pick(['#eef5fa', '#ffffff', '#e3edf5'], rnd(x, y, 92)));
    }
    const oxIce = TL.ice * 16;
    c.clearRect(oxIce, 0, 16, 16);
    c.fillStyle = 'rgba(150,200,240,.72)'; c.fillRect(oxIce, 0, 16, 16);
    for (let i = 0; i < 14; i++) rect(TL.ice, Math.floor(rnd(i, 2, 93) * 13), Math.floor(rnd(i, 4, 94) * 15), 3, 1, 'rgba(235,248,255,.75)');
    for (let i = 0; i < 8; i++) rect(TL.ice, Math.floor(rnd(i, 6, 95) * 15), Math.floor(rnd(i, 8, 96) * 15), 2, 1, 'rgba(100,160,215,.55)');
    const oxWater = TL.water * 16;
    c.clearRect(oxWater, 0, 16, 16);
    c.fillStyle = 'rgba(48,112,205,.82)'; c.fillRect(oxWater, 0, 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = rnd(x, y, 97);
      if (r > .78) { c.fillStyle = r > .9 ? 'rgba(120,175,240,.85)' : 'rgba(35,90,180,.75)'; c.fillRect(oxWater + x, y, 1, 1); }
    }
    for (let i = 0; i < 5; i++) rect(TL.water, Math.floor(rnd(i, 2, 98) * 11), Math.floor(rnd(i, 4, 99) * 16), 4, 1, 'rgba(145,195,250,.7)');
    const oxGlass = TL.glass * 16;
    c.clearRect(oxGlass, 0, 16, 16);
    c.fillStyle = 'rgba(190,228,240,.16)'; c.fillRect(oxGlass, 0, 16, 16);
    c.strokeStyle = 'rgba(225,247,255,.9)'; c.lineWidth = 1; c.strokeRect(oxGlass + .5, .5, 15, 15);
    rect(TL.glass, 3, 3, 1, 5, 'rgba(255,255,255,.75)'); rect(TL.glass, 4, 3, 3, 1, 'rgba(255,255,255,.75)');
    rect(TL.glass, 10, 11, 1, 2, 'rgba(255,255,255,.45)');

    // 矿石
    const ore = (tile, colors, seed) => {
      fillNoise(tile, ['#7f7f7f', '#777777', '#888888', '#6f6f6f'], seed);
      for (let i = 0; i < 12; i++) {
        const x = 1 + Math.floor(rnd(i, 2, seed + 3) * 12), y = 1 + Math.floor(rnd(i, 4, seed + 5) * 12);
        const col = colors[i % colors.length];
        rect(tile, x, y, 2, 2, col); rect(tile, x + 1, y - 1, 1, 2, col); rect(tile, x - 1, y + 1, 1, 1, col);
        if (i % 3 === 0) rect(tile, x, y, 1, 1, '#ffffff');
      }
    };
    ore(TL.coal, ['#262628', '#19191b', '#343436'], 41);
    ore(TL.iron, ['#d6b18e', '#c79c76', '#e8c7a4'], 42);
    ore(TL.gold, ['#f2c84b', '#d8a92c', '#ffe37a'], 43);
    ore(TL.diamond, ['#5fe7e2', '#32bdb8', '#a8fffb'], 44);

    // 砖块
    fillNoise(TL.bricks, ['#9c4a3c', '#934336', '#a65345', '#8c3e32'], 45);
    for (let y = 0; y < 16; y += 4) rect(TL.bricks, 0, y, 16, 1, '#b7a99b');
    for (let row = 0; row < 4; row++) for (let x = (row % 2 ? 4 : 0); x < 16; x += 8) rect(TL.bricks, x, row * 4, 1, 4, '#b7a99b');

    // 工作台 / 熔炉 / 砂岩
    fillNoise(TL.craftTop, ['#b58a54', '#ad834e', '#bd925b'], 46);
    for (let i = 0; i <= 16; i += 5) { rect(TL.craftTop, i, 0, 1, 16, '#6b4a2a'); rect(TL.craftTop, 0, i, 16, 1, '#6b4a2a'); }
    for (let y = 0; y < 16; y += 5) for (let x = 0; x < 16; x += 5) {
      rect(TL.craftTop, x + 1, y + 1, 1, 1, '#d8b17a'); rect(TL.craftTop, x + 2, y + 2, 2, 1, '#8a5f38');
    }
    fillNoise(TL.craftSide, ['#b58a54', '#ad834e', '#bd925b'], 47);
    rect(TL.craftSide, 0, 0, 16, 3, '#8a663c');
    rect(TL.craftSide, 0, 13, 16, 3, '#7d5a34');
    for (let i = 0; i < 16; i += 4) rect(TL.craftSide, i, 0, 1, 16, '#8a663c');
    // 工具图案
    rect(TL.craftSide, 3, 5, 1, 5, '#d8dde0'); rect(TL.craftSide, 2, 5, 3, 1, '#d8dde0');
    rect(TL.craftSide, 10, 5, 1, 6, '#6b4a2a'); rect(TL.craftSide, 9, 10, 4, 1, '#8b8b8b'); rect(TL.craftSide, 11, 9, 1, 3, '#8b8b8b');
    const furnaceBase = (tile, seed) => {
      fillNoise(tile, ['#777b80', '#70747a', '#80858a', '#696d73'], seed);
    };
    furnaceBase(TL.furnaceSide, 48);
    for (let y = 0; y < 16; y += 5) rect(TL.furnaceSide, 0, y, 16, 1, '#5c6065');
    furnaceBase(TL.furnaceFront, 49);
    rect(TL.furnaceFront, 3, 3, 10, 4, '#3a3d41');
    rect(TL.furnaceFront, 4, 4, 8, 2, '#16181a');
    rect(TL.furnaceFront, 3, 9, 10, 5, '#26282b');
    for (let i = 0; i < 6; i++) rect(TL.furnaceFront, 4 + (i % 3) * 3, 10 + Math.floor(i / 3) * 2, 2, 1, '#f29b3d');
    fillNoise(TL.sandTop, ['#dfd29a', '#d8ca8e', '#e7dba8'], 50);
    for (let i = 0; i < 6; i++) rect(TL.sandTop, Math.floor(rnd(i, 2, 101) * 13), Math.floor(rnd(i, 4, 102) * 15), 3, 1, '#cbbd7f');
    fillNoise(TL.sandSide, ['#dfd29a', '#d8ca8e', '#e7dba8'], 51);
    for (let y = 1; y < 16; y += 4) rect(TL.sandSide, 0, y, 16, 1, '#c7b677');
    for (let i = 0; i < 8; i++) rect(TL.sandSide, Math.floor(rnd(i, 2, 103) * 14), Math.floor(rnd(i, 4, 104) * 15), 2, 1, '#ece1b5');

    // 仙人掌
    fillNoise(TL.cactusSide, ['#3f7f37', '#397431', '#478b3e', '#326b2b'], 52);
    for (let x = 1; x < 16; x += 4) for (let y = 0; y < 16; y++) rect(TL.cactusSide, x, y, 1, 1, '#2d5e27');
    for (let i = 0; i < 10; i++) rect(TL.cactusSide, Math.floor(rnd(i, 2, 105) * 15), Math.floor(rnd(i, 4, 106) * 15), 1, 1, '#dfe6c5');
    fillNoise(TL.cactusTop, ['#4d8d40', '#478438', '#569a48', '#3f7833'], 53);
    rect(TL.cactusTop, 7, 7, 2, 2, '#2d5e27');

    // 植物 / 火把（透明背景）
    const clearTile = tile => c.clearRect(tile * 16, 0, 16, 16);
    clearTile(TL.tallGrass);
    for (let i = 0; i < 9; i++) {
      const x = 1 + Math.floor(rnd(i, 2, 111) * 14), h = 6 + Math.floor(rnd(i, 4, 112) * 8);
      const col = pick(['#5a9a48', '#4d873d', '#6aaa55', '#427634'], rnd(i, 6, 113));
      for (let k = 0; k < h; k++) rect(TL.tallGrass, x + (k > h / 2 ? (i % 2 ? 1 : -1) : 0), 15 - k, 1, 1, col);
    }
    clearTile(TL.poppy);
    for (let y = 7; y < 16; y++) rect(TL.poppy, 7, y, 1, 1, '#3f7a34');
    rect(TL.poppy, 5, 10, 2, 1, '#4d8f3f'); rect(TL.poppy, 8, 11, 2, 1, '#4d8f3f');
    [[6, 3], [7, 2], [8, 3], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [6, 5], [7, 5], [8, 5], [7, 6]].forEach(([x, y]) => rect(TL.poppy, x, y, 1, 1, '#d23b35'));
    rect(TL.poppy, 7, 4, 1, 1, '#f7d94c'); rect(TL.poppy, 6, 3, 1, 1, '#f06a62');
    clearTile(TL.dandelion);
    for (let y = 8; y < 16; y++) rect(TL.dandelion, 7, y, 1, 1, '#3f7a34');
    rect(TL.dandelion, 5, 11, 2, 1, '#4d8f3f'); rect(TL.dandelion, 8, 10, 2, 1, '#4d8f3f');
    [[6, 3], [7, 2], [8, 3], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [6, 5], [7, 5], [8, 5], [7, 6]].forEach(([x, y]) => rect(TL.dandelion, x, y, 1, 1, '#f2d43d'));
    rect(TL.dandelion, 7, 4, 1, 1, '#fff08a'); rect(TL.dandelion, 6, 3, 1, 1, '#e8b82c');
    clearTile(TL.deadBush);
    const bushCol = '#8a6a42', bushCol2 = '#6c5130';
    for (let y = 8; y < 16; y++) rect(TL.deadBush, 7, y, 1, 1, bushCol);
    [[7, 8, -1, -2], [7, 9, 1, -1], [7, 11, -3, -1], [7, 10, 2, -2], [4, 6, -1, -1], [9, 7, 1, -1], [4, 10, -1, 1], [10, 9, 1, 1]].forEach(([x, y, dx, dy], i) => {
      for (let k = 0; k < 3; k++) rect(TL.deadBush, x + dx * k, y + dy * k, 1, 1, i % 2 ? bushCol : bushCol2);
    });
    clearTile(TL.torch);
    for (let y = 6; y < 16; y++) rect(TL.torch, 7, y, 1, 1, '#6b4a2a');
    rect(TL.torch, 7, 4, 1, 2, '#f2a02c'); rect(TL.torch, 6, 3, 3, 2, '#ffd96a'); rect(TL.torch, 7, 1, 1, 2, '#fff3b0'); rect(TL.torch, 6, 4, 3, 1, '#f2a02c');

    // 使用左上角像素兜底空白瓦片
    for (let i = 0; i < ATLAS_TILES; i++) {
      if (i > 45) fillNoise(i, ['#6dab4f', '#7fbd5b'], 60 + i);
    }
    // 床：红色被子 + 白色枕头
    fillNoise(TL.bedTop, ['#b3312d', '#a52a27', '#c23a35'], 54);
    rect(TL.bedTop, 2, 2, 5, 4, '#f4f2ec');
    rect(TL.bedTop, 2, 2, 5, 1, '#ffffff');
    rect(TL.bedTop, 8, 2, 6, 12, '#c23a35');
    rect(TL.bedTop, 2, 7, 12, 1, '#d8d4c8');
    rect(TL.bedTop, 2, 8, 12, 6, '#bd342f');
    rect(TL.bedTop, 2, 13, 12, 1, '#8e2725');
    rect(TL.bedTop, 13, 2, 1, 12, '#8e2725');
    fillNoise(TL.bedSide, ['#8a6240', '#7e5838', '#966c48'], 55);
    rect(TL.bedSide, 0, 0, 16, 5, '#b3312d');
    rect(TL.bedSide, 0, 5, 16, 1, '#7d2422');
    rect(TL.bedSide, 0, 6, 16, 1, '#e6e2d8');
    rect(TL.bedSide, 0, 11, 16, 1, '#6b4a2a');
    rect(TL.bedSide, 1, 12, 2, 4, '#6b4a2a');
    rect(TL.bedSide, 13, 12, 2, 4, '#6b4a2a');
    atlasCanvas = cv;
    return cv;
  }

  function tileCanvas(tile) {
    if (tileCache.has(tile)) return tileCache.get(tile);
    if (!atlasCanvas) drawAtlas();
    const cv = document.createElement('canvas');
    cv.width = 16; cv.height = 16;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(atlasCanvas, tile * 16, 0, 16, 16, 0, 0, 16, 16);
    tileCache.set(tile, cv);
    return cv;
  }

  /* ---------------- 物品图标（背包 / 快捷栏） ---------------- */
  const TOOL_ART = {
    pickaxe: [
      '................', '....DDDDDD......', '...DMMMMMMD.....', '..DMMDDDDMMD....', '..DM..HD..MD....',
      '......HH........', '......HH........', '......HH........', '......HH........', '......HH........',
      '......HH........', '......HH........', '......HH........', '......HH........', '......HH........', '................'
    ],
    axe: [
      '................', '.....DDDD.......', '....DMMMMD......', '...DMMMMMMD.....', '...DMMMMMHD.....',
      '...DMMMMHD......', '....DDDHHD......', '......HHD.......', '......HH........', '......HH........',
      '......HH........', '......HH........', '......HH........', '......HH........', '......HH........', '................'
    ],
    shovel: [
      '................', '......DDD.......', '.....DMMMD......', '....DMMMMD......', '....DMMMMD......',
      '.....DMMD.......', '......HD........', '......HH........', '......HH........', '......HH........',
      '......HH........', '......HH........', '......HH........', '......HH........', '......HH........', '................'
    ],
    sword: [
      '................', '.........DD.....', '........DMMD....', '.......DMMMD....', '......DMMMD.....',
      '.....DMMMD......', '....DMMMD.......', '...DMMMD........', '..DMMMD.........', '...DHMD.........',
      '....DHH.........', '....HHD.........', '...HHD..........', '...HD...........', '..D.............', '................'
    ]
  };

  function drawToolArt(c, art, mat) {
    const m = TOOL_MATS[mat] || TOOL_MATS.wood;
    c.imageSmoothingEnabled = false;
    const solid = (x, y) => { const ch = art[y] && art[y][x]; return ch && ch !== '.'; };
    c.fillStyle = 'rgba(30,26,22,.6)';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) c.fillRect(x * 4, y * 4, 4, 4);
    }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const ch = art[y] && art[y][x];
      if (!ch || ch === '.') continue;
      c.fillStyle = ch === 'M' ? m.color : ch === 'D' ? m.dark : ch === 'H' ? '#7a5a34' : '#a98556';
      c.fillRect(x * 4, y * 4, 4, 4);
    }
  }

  function drawItemArt(c, id) {
    const it = ITEMS[id];
    const col = (it && it.color) || '#b58a54';
    const px = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x * 4, y * 4, w * 4, h * 4); };
    if (id === 100) { // 木棍
      for (let i = 0; i < 10; i++) { px(4 + Math.floor(i * .7), 12 - i, 1, 1, '#7a5a34'); px(5 + Math.floor(i * .7), 12 - i, 1, 1, '#a98556'); }
      return;
    }
    if (id === 101) { // 煤炭
      [[5, 6, 6, 5], [4, 8, 2, 3], [10, 5, 2, 2], [6, 4, 3, 2], [5, 10, 5, 2]].forEach(([x, y, w, h], i) => px(x, y, w, h, i % 2 ? '#2a2a2c' : '#3a3a3e'));
      px(7, 6, 2, 1, '#5a5a60'); return;
    }
    if (id === 102 || id === 104) { // 粗矿
      const base = id === 102 ? '#d2a17a' : '#f2c84b', lite = id === 102 ? '#e8c7a4' : '#ffe37a', dark = id === 102 ? '#a67a58' : '#c79b2e';
      [[5, 6, 6, 4], [4, 8, 8, 3], [6, 5, 4, 6], [6, 9, 5, 2]].forEach(([x, y, w, h]) => px(x, y, w, h, base));
      px(6, 6, 2, 1, lite); px(9, 9, 2, 1, dark); return;
    }
    if (id === 103 || id === 105) { // 锭
      const base = id === 103 ? '#d8dde0' : '#f2c84b', lite = id === 103 ? '#f4f7f8' : '#ffe37a', dark = id === 103 ? '#9aa1a6' : '#c79b2e';
      [[4, 7, 8, 4], [5, 6, 6, 2], [4, 10, 8, 1]].forEach(([x, y, w, h]) => px(x, y, w, h, base));
      px(5, 7, 5, 1, lite); px(4, 10, 8, 1, dark); return;
    }
    if (id === 106) { // 钻石
      [[7, 4, 2, 1], [5, 5, 6, 2], [4, 7, 8, 3], [5, 10, 6, 1], [6, 11, 4, 1]].forEach(([x, y, w, h]) => px(x, y, w, h, '#5fe7e2'));
      px(5, 6, 2, 2, '#a8fffb'); px(9, 8, 2, 1, '#32bdb8'); px(6, 10, 3, 1, '#32bdb8'); return;
    }
    if (id === 107) { // 苹果
      [[6, 4, 4, 8], [5, 5, 6, 6], [7, 3, 1, 2]].forEach(([x, y, w, h]) => px(x, y, w, h, '#d23b35'));
      px(6, 5, 2, 2, '#f06a62'); px(8, 4, 2, 1, '#4d8f3f'); px(9, 3, 1, 2, '#6b4a2a'); return;
    }
    if (id === 108) { // 面包
      [[4, 6, 8, 5], [5, 5, 6, 1], [5, 11, 6, 1]].forEach(([x, y, w, h]) => px(x, y, w, h, '#c68d4c'));
      px(5, 7, 2, 1, '#e0b070'); px(8, 7, 2, 1, '#e0b070'); px(6, 9, 4, 1, '#a36d35'); return;
    }
    if ([109, 110, 111, 112, 113, 114, 115, 116].includes(id)) { // 肉
      const raw = id % 2 === 1;
      const base = id === 109 || id === 110 ? (raw ? '#e58a8a' : '#c8875a') : id === 111 || id === 112 ? (raw ? '#b5453c' : '#8a4a32') : id === 113 || id === 114 ? (raw ? '#c96a62' : '#8a5a3e') : (raw ? '#e8b1a8' : '#c99052');
      const lite = raw ? '#f5b0aa' : '#e2aa72';
      [[4, 6, 8, 5], [5, 5, 6, 7], [7, 4, 3, 2]].forEach(([x, y, w, h]) => px(x, y, w, h, base));
      px(6, 6, 3, 2, lite); px(9, 10, 2, 1, '#6b3c2a'); return;
    }
    if (id === 117) { // 羊毛
      [[4, 5, 8, 7], [5, 4, 6, 1], [5, 12, 6, 1]].forEach(([x, y, w, h]) => px(x, y, w, h, '#ece9e0'));
      px(5, 6, 2, 1, '#ffffff'); px(9, 9, 2, 1, '#cfcbc0'); return;
    }
    if (id === 118) { // 羽毛
      for (let i = 0; i < 9; i++) { px(11 - i, 4 + i, 1, 1, '#e8e8e8'); px(10 - i, 4 + i, 1, 1, '#cfcfcf'); }
      px(9, 5, 3, 1, '#ffffff'); return;
    }
    if (id === 119) { // 火药
      [[5, 8, 6, 4], [6, 6, 4, 2], [7, 5, 2, 1]].forEach(([x, y, w, h]) => px(x, y, w, h, '#6f6f6f'));
      px(6, 7, 2, 1, '#999999'); px(9, 9, 2, 1, '#4a4a4a'); return;
    }
    if (id === 120) { // 腐肉
      [[5, 6, 6, 5], [4, 8, 2, 3], [10, 7, 2, 3], [7, 5, 2, 2]].forEach(([x, y, w, h], i) => px(x, y, w, h, i % 2 ? '#7a5a3e' : '#6a7a44'));
      px(7, 8, 2, 1, '#4d5a32'); return;
    }
    px(5, 5, 6, 6, col); px(6, 6, 2, 2, '#ffffff88');
  }

  const iconCache = new Map();
  function drawIcon(canvas, id) {
    if (!canvas) return;
    canvas.width = 64; canvas.height = 64;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 64, 64);
    c.imageSmoothingEnabled = false;
    if (!atlasCanvas) drawAtlas();
    const it = ITEMS[id];
    if (!it) return;
    if (it.tool) {
      drawToolArt(c, TOOL_ART[it.tool.kind] || TOOL_ART.pickaxe, it.tool.mat);
      return;
    }
    const block = it.place && TYPES[it.place];
    if (block && !block.cross) {
      const top = tileCanvas(block.top != null ? block.top : block.side), side = tileCanvas(block.side);
      const face = (corners, transform, overlay) => {
        c.save();
        c.beginPath();
        corners.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.closePath(); c.clip();
        c.setTransform(1.75, 1, -1.75, 1, 32, 2);
        if (transform === 'left') c.setTransform(1.75, 1, 0, 1.75, 4, 18);
        else if (transform === 'right') c.setTransform(1.75, -1, 0, 1.75, 32, 34);
        c.drawImage(transform === 'top' ? top : side, 0, 0, 16, 16, 0, 0, 16, 16);
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (overlay) { c.fillStyle = overlay; c.fillRect(0, 0, 64, 64); }
        c.restore();
      };
      // 右手系等距方块：顶面 + 左面 + 右面
      face([[4, 18], [32, 34], [32, 62], [4, 46]], 'left', 'rgba(0,0,0,.16)');
      face([[32, 34], [60, 18], [60, 46], [32, 62]], 'right', 'rgba(0,0,0,.34)');
      face([[32, 2], [60, 18], [32, 34], [4, 18]], 'top', null);
    } else if (block && block.cross) {
      c.drawImage(tileCanvas(block.side), 0, 0, 16, 16, 8, 8, 48, 48);
    } else {
      drawItemArt(c, id);
    }
  }
  function iconDataURL(id) {
    let url = iconCache.get(id);
    if (url) return url;
    const cv = document.createElement('canvas');
    drawIcon(cv, id);
    url = cv.toDataURL();
    iconCache.set(id, url);
    return url;
  }

  /* ---------------- 生物群系 ---------------- */
  const BIOME_LIST = [
    { id: 0, key: 'ocean', name: '海洋', tint: [1, 1, 1] },
    { id: 1, key: 'beach', name: '沙滩', tint: [1, 1, 1] },
    { id: 2, key: 'plains', name: '平原', tint: [1, 1, 1] },
    { id: 3, key: 'forest', name: '森林', tint: [0.95, 1, 0.92] },
    { id: 4, key: 'birch', name: '白桦森林', tint: [1.02, 1.02, 0.94] },
    { id: 5, key: 'taiga', name: '针叶林', tint: [0.82, 0.95, 0.92] },
    { id: 6, key: 'snowy', name: '雪原', tint: [0.86, 0.96, 1] },
    { id: 7, key: 'desert', name: '沙漠', tint: [1, 0.9, 0.6] },
    { id: 8, key: 'savanna', name: '热带草原', tint: [1, 0.88, 0.58] },
    { id: 9, key: 'swamp', name: '沼泽', tint: [0.65, 0.85, 0.62] },
    { id: 10, key: 'mountains', name: '山地', tint: [0.86, 0.94, 0.9] }
  ];
  const BIOME = Object.fromEntries(BIOME_LIST.map(b => [b.key, b]));

  function blockType(id) { return TYPES[id] || null; }
  function isSolidId(id) { const t = TYPES[id]; return !!id && !!t && !t.liquid && !t.plant; }
  function isOpaqueId(id) { const t = TYPES[id]; return !!id && !!t && !t.liquid && !t.plant && !t.transparent && !t.leaves; }
  function isPlantId(id) { const t = TYPES[id]; return !!t && !!t.plant; }
  function isTransparentRenderId(id) { const t = TYPES[id]; return !!t && !!t.transparentRender; }

  class World {
    constructor(seed, editsArray, worldType) {
      this.seed = seed >>> 0;
      this.worldType = worldType || 'default';
      this.noise = new Noise(this.seed);
      this.tempNoise = new Noise(this.seed ^ 0x51f15e);
      this.humidNoise = new Noise(this.seed ^ 0x9e3779b9);
      this.mountNoise = new Noise(this.seed ^ 0x2f6e2b1);
      this.caveNoise = new Noise(this.seed ^ 0x7a3c19d);
      this.caveNoise2 = new Noise(this.seed ^ 0x4b1d8e7);
      this.chunks = new Map();   // 网格数据
      this.data = new Map();     // 区块方块缓存
      this.edits = new Map();    // "x,y,z" -> id
      this.editChunks = new Map(); // "cx,cz" -> Map(idx -> id)
      this.colCache = new Map();
      this.treeCache = new Map();
      this.structureCache = new Map();
      if (editsArray) {
        for (const [k, v] of editsArray) {
          const parts = k.split(',').map(Number);
          if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) continue;
          const [x, y, z] = parts;
          if (y <= 0 || y >= HEIGHT) continue;
          const id = +v || 0;
          this.edits.set(k, id);
          const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
          const ck = key2(cx, cz);
          let m = this.editChunks.get(ck);
          if (!m) { m = new Map(); this.editChunks.set(ck, m); }
          const idx = (y * CHUNK + (z - cz * CHUNK)) * CHUNK + (x - cx * CHUNK);
          m.set(idx, id);
        }
      }
    }

    column(x, z) {
      const k = key2(x, z);
      const cached = this.colCache.get(k);
      if (cached) return cached;
      let h, biome, temp = .5, humid = .5;
      if (this.worldType === 'flat') {
        h = SEA + 4; biome = BIOME.plains; temp = .55; humid = .45;
      } else {
        temp = this.tempNoise.fbm(x * .0034 + 13, z * .0034 - 21, 3);
        humid = this.humidNoise.fbm(x * .0034 - 34, z * .0034 + 57, 3);
        const base = this.noise.fbm(x * .012, z * .012, 4);
        const hills = this.noise.fbm(x * .052, z * .052, 2);
        const mask = smoothstep(.54, .78, this.mountNoise.fbm(x * .004 + 40, z * .004 - 70, 3));
        const ridge = 1 - Math.abs(this.mountNoise.fbm(x * .016 + 11, z * .016 - 7, 3) * 2 - 1);
        const mountain = Math.pow(ridge, 2.15) * 31 * mask;
        const riverN = Math.abs(this.noise.fbm(x * .0056 - 120, z * .0056 + 60, 2) - .5);
        const detail = (hills - .5) * 3.2;
        h = SEA + 4 + (base - .5) * 17 + detail + mountain;
        if (riverN < .04) h -= (.04 - riverN) * 230 + 2;
        if (this.worldType === 'islands') {
          const cont = this.mountNoise.fbm(x * .003 + 90, z * .003 - 30, 3);
          const mask2 = smoothstep(.47, .6, cont);
          h = SEA - 4 + (h - (SEA - 4)) * (.18 + mask2 * 1.65) - 3 * (1 - mask2);
        }
        h = clamp(Math.floor(h), 4, HEIGHT - 11);
        if (h < SEA - 5) biome = BIOME.ocean;
        else if (h <= SEA + 1) biome = temp < .34 ? BIOME.snowy : BIOME.beach;
        else if (h >= 49 || (mask > .3 && h >= 41)) biome = BIOME.mountains;
        else if (temp < .34) biome = humid > .55 ? BIOME.taiga : BIOME.snowy;
        else if (temp > .64 && humid < .44) biome = BIOME.desert;
        else if (temp > .59 && humid < .58) biome = BIOME.savanna;
        else if (humid > .70 && temp > .38 && temp < .66 && h <= SEA + 4) biome = BIOME.swamp;
        else if (humid > .60 && temp < .48) biome = BIOME.birch;
        else if (humid > .55) biome = BIOME.forest;
        else biome = BIOME.plains;
      }
      let surface = B.GRASS, sub = B.DIRT, subDepth = 3;
      if (biome === BIOME.desert) { surface = B.SAND; sub = B.SANDSTONE; subDepth = 3; }
      else if (biome === BIOME.beach) { surface = B.SAND; sub = B.SAND; subDepth = 3; }
      else if (biome === BIOME.ocean) { surface = h < SEA - 7 ? B.GRAVEL : B.SAND; sub = B.SAND; subDepth = 3; }
      else if (biome === BIOME.snowy) { surface = B.SNOWY_GRASS; sub = B.DIRT; subDepth = 3; }
      else if (biome === BIOME.mountains) {
        if (h >= 50) { surface = B.SNOW_BLOCK; sub = B.STONE; subDepth = 2; }
        else if (h >= 44) { surface = B.STONE; sub = B.STONE; subDepth = 3; }
        else { surface = B.GRASS; sub = B.DIRT; subDepth = 3; }
      }
      const col = {
        h, biome, biomeId: biome.id, biomeName: biome.key, temp, humid,
        surface, sub, subDepth,
        cold: temp < .34
      };
      this.colCache.set(k, col);
      if (this.colCache.size > 22000) this.colCache.clear();
      return col;
    }

    treeAt(x, z) {
      const k = key2(x, z);
      if (this.treeCache.has(k)) return this.treeCache.get(k);
      let tree = null;
      const col = this.column(x, z);
      if (this.worldType !== 'flat' && col.h > SEA + 1 && (col.surface === B.GRASS || col.surface === B.SNOWY_GRASS)) {
        let density = 0, type = 'oak';
        const key = col.biomeName;
        if (key === 'forest') { density = .042; type = hash2(x + 3, z - 5, this.seed) > .28 ? 'oak' : 'birch'; }
        else if (key === 'birch') { density = .045; type = 'birch'; }
        else if (key === 'taiga') { density = .032; type = 'spruce'; }
        else if (key === 'snowy') { density = .011; type = 'spruce'; }
        else if (key === 'plains') { density = .006; type = 'oak'; }
        else if (key === 'savanna') { density = .005; type = 'oak'; }
        else if (key === 'swamp') { density = .018; type = 'oak'; }
        else if (key === 'mountains') { density = .008; type = col.temp < .45 ? 'spruce' : 'oak'; }
        else if (key === 'birch') type = 'birch';
        if (density > 0 && hash2(x, z, this.seed ^ 0x51ed270b) < density && col.h < HEIGHT - 12) {
          const r = hash2(x + 17, z - 31, this.seed ^ 0x19c3f);
          const height = type === 'spruce' ? 5 + Math.floor(r * 3) : 4 + Math.floor(r * 3);
          tree = { type, height };
        }
      }
      this.treeCache.set(k, tree);
      if (this.treeCache.size > 18000) this.treeCache.clear();
      return tree;
    }

    structureAtRegion(rx, rz) {
      const k = key2(rx, rz);
      if (this.structureCache.has(k)) return this.structureCache.get(k);
      const regionSize = 176;
      let st = null;
      if (this.worldType !== 'flat') {
        const r = hash2(rx + 7, rz - 13, this.seed ^ 0xabcdef);
        if (r > .58) {
          const cx = Math.floor(rx * regionSize + 42 + hash2(rx + 11, rz + 5, this.seed ^ 0x111) * (regionSize - 84));
          const cz = Math.floor(rz * regionSize + 42 + hash2(rx + 23, rz + 9, this.seed ^ 0x222) * (regionSize - 84));
          if (Math.hypot(cx - 8, cz - 8) > 48) {
            const col = this.column(cx, cz);
            if (col.h > SEA + 2 && col.h < 43 && ['plains', 'forest', 'savanna', 'birch'].includes(col.biomeName)) {
              st = { cx, cz, variant: r > .82 ? 'tower' : 'house' };
            }
          }
        }
      }
      this.structureCache.set(k, st);
      if (this.structureCache.size > 400) this.structureCache.clear();
      return st;
    }

    isCave(x, y, z, h) {
      if (this.worldType === 'flat') return false;
      if (h < SEA + 2 || y < 3 || y > h - 2) return false;
      const n = this.caveNoise.value3(x * .048, y * .07, z * .048);
      if (Math.abs(n - .5) < .052) return true;
      if (y < h - 5) {
        const n2 = this.caveNoise2.value3(x * .026 + 40, y * .04, z * .026 - 15);
        if (n2 > .80) return true;
      }
      return false;
    }

    oreAt(x, y, z) {
      const r = hash2(x + y * 31, z - y * 17, this.seed ^ 0x5eed77);
      if (y < 16 && r > .9965) return B.DIAMOND_ORE;
      if (y < 24 && r > .9935) return B.GOLD_ORE;
      if (y < 46 && r > .982) return B.IRON_ORE;
      if (y < 62 && r > .971) return B.COAL_ORE;
      return B.STONE;
    }

    generateData(cx, cz) {
      const x0 = cx * CHUNK, z0 = cz * CHUNK;
      const blocks = new Uint8Array(CHUNK * CHUNK * HEIGHT);
      const data = {
        cx, cz, blocks,
        biomes: new Uint8Array(CHUNK * CHUNK),
        surface: new Int16Array(CHUNK * CHUNK),
        top: new Int16Array(CHUNK * CHUNK),
        generated: true
      };
      const idxOf = (lx, y, lz) => (y * CHUNK + lz) * CHUNK + lx;
      const put = (lx, y, lz, id, overwrite) => {
        if (lx < 0 || lx >= CHUNK || lz < 0 || lz >= CHUNK || y < 0 || y >= HEIGHT) return;
        const idx = idxOf(lx, y, lz);
        if (!overwrite && blocks[idx]) return;
        blocks[idx] = id;
      };
      const putWorld = (x, y, z, id, overwrite) => put(x - x0, y, z - z0, id, overwrite);

      // 1. 地形、水体、洞穴、矿石
      for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
        const x = x0 + lx, z = z0 + lz;
        const col = this.column(x, z);
        const ci = lz * CHUNK + lx;
        data.biomes[ci] = col.biomeId;
        data.surface[ci] = col.h;
        for (let y = 0; y < HEIGHT; y++) {
          let id = 0;
          if (y === 0) id = B.BEDROCK;
          else if (y > col.h) {
            if (y <= SEA) {
              if (y === SEA && col.cold && hash2(x, z, this.seed ^ 0x1ce) > .28) id = B.ICE;
              else id = B.WATER;
            }
          } else {
            const depth = col.h - y;
            if (depth === 0) id = col.surface;
            else if (depth <= col.subDepth) id = col.sub;
            else {
              if (this.isCave(x, y, z, col.h)) id = 0;
              else id = this.oreAt(x, y, z);
            }
          }
          blocks[idxOf(lx, y, lz)] = id;
        }
      }

      // 2. 地表植物
      for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
        const x = x0 + lx, z = z0 + lz;
        const col = this.column(x, z);
        const y = col.h + 1;
        if (y >= HEIGHT || col.h <= SEA) continue;
        const r = hash2(x, z, this.seed ^ 0x777);
        if (col.surface === B.GRASS) {
          const key = col.biomeName;
          let grassChance = .08;
          if (key === 'plains') grassChance = .18;
          else if (key === 'savanna') grassChance = .22;
          else if (key === 'swamp') grassChance = .24;
          else if (key === 'forest' || key === 'birch') grassChance = .10;
          else if (key === 'mountains') grassChance = .05;
          if (r < grassChance) put(lx, y, lz, B.TALL_GRASS, false);
          else if (r > .987) put(lx, y, lz, r > .9935 ? B.POPPY : B.DANDELION, false);
        } else if (col.surface === B.SAND && col.biomeName === 'desert') {
          if (r > .992) {
            const ch = 1 + Math.floor(hash2(x + 5, z - 9, this.seed) * 3);
            for (let k = 0; k < ch; k++) put(lx, y + k, lz, B.CACTUS, false);
          } else if (r > .975) put(lx, y, lz, B.DEAD_BUSH, false);
        }
      }

      // 3. 结构：小屋 / 瞭望塔
      const regionSize = 176;
      for (let rz = Math.floor((z0 - 16) / regionSize); rz <= Math.floor((z0 + CHUNK + 16) / regionSize); rz++) {
        for (let rx = Math.floor((x0 - 16) / regionSize); rx <= Math.floor((x0 + CHUNK + 16) / regionSize); rx++) {
          const st = this.structureAtRegion(rx, rz);
          if (!st) continue;
          if (st.cx + 6 < x0 || st.cx - 6 > x0 + CHUNK - 1 || st.cz + 6 < z0 || st.cz - 6 > z0 + CHUNK - 1) continue;
          let maxH = 0;
          for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
            const c = this.column(st.cx + dx, st.cz + dz);
            if (c.h > maxH) maxH = c.h;
          }
          const fy = maxH + 1;
          const isTower = st.variant === 'tower';
          const wallH = isTower ? 7 : 4;
          const half = isTower ? 3 : 4;
          const wood = B.PLANKS, corner = B.OAK_LOG, floor = B.COBBLE, roof = isTower ? B.STONE_BRICKS : B.PLANKS;
          // 地基
          for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
            const x = st.cx + dx, z = st.cz + dz;
            const col = this.column(x, z);
            for (let y = col.h + 1; y < fy; y++) putWorld(x, y, z, y === fy - 1 ? floor : B.COBBLE, true);
            putWorld(x, fy, z, floor, true);
          }
          // 墙体与内部
          for (let y = fy + 1; y <= fy + wallH; y++) {
            for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
              const edgeX = Math.abs(dx) === half, edgeZ = Math.abs(dz) === half;
              if (!edgeX && !edgeZ) { putWorld(st.cx + dx, y, st.cz + dz, 0, true); continue; }
              let id = wood;
              if (edgeX && edgeZ) id = corner;
              else if (y === fy + 2 && (Math.abs(dx) === Math.max(1, half - 2) || Math.abs(dz) === Math.max(1, half - 2)) && (edgeX || edgeZ) && (Math.abs(dx) === half || Math.abs(dz) === half)) {
                if ((dx + dz + y) % 2 === 0) id = B.GLASS;
                else if (y === fy + 2) id = B.GLASS;
                else id = wood;
              }
              if (Math.abs(dz) === half && dz > 0 && dx === 0 && y <= fy + 2) id = 0; // 门
              putWorld(st.cx + dx, y, st.cz + dz, id, true);
            }
          }
          // 屋顶
          for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) {
            const edge = Math.abs(dx) === half || Math.abs(dz) === half;
            putWorld(st.cx + dx, fy + wallH + 1, st.cz + dz, roof, true);
            if (isTower && !edge && Math.abs(dx) <= half - 1 && Math.abs(dz) <= half - 1) {
              putWorld(st.cx + dx, fy + wallH + 2, st.cz + dz, roof, true);
            } else if (!isTower && Math.abs(dx) <= half - 1 && Math.abs(dz) <= half - 1) {
              putWorld(st.cx + dx, fy + wallH + 2, st.cz + dz, roof, true);
            }
          }
          if (!isTower && half >= 4) {
            for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) putWorld(st.cx + dx, fy + wallH + 3, st.cz + dz, roof, true);
          }
          // 室内设施
          putWorld(st.cx - half + 1, fy + 1, st.cz - half + 1, B.CRAFTING, true);
          putWorld(st.cx + half - 1, fy + 1, st.cz - half + 1, B.FURNACE, true);
          putWorld(st.cx, fy + wallH, st.cz, B.TORCH, false);
        }
      }

      // 4. 树木（扫描相邻区块边缘，保证树冠跨区块连续）
      for (let tz = z0 - 3; tz <= z0 + CHUNK + 2; tz++) for (let tx = x0 - 3; tx <= x0 + CHUNK + 2; tx++) {
        const tree = this.treeAt(tx, tz);
        if (!tree) continue;
        const col = this.column(tx, tz);
        const baseY = col.h + 1;
        const logId = tree.type === 'spruce' ? B.SPRUCE_LOG : tree.type === 'birch' ? B.BIRCH_LOG : B.OAK_LOG;
        const leafId = tree.type === 'spruce' ? B.SPRUCE_LEAVES : tree.type === 'birch' ? B.BIRCH_LEAVES : B.OAK_LEAVES;
        const th = tree.height;
        for (let k = 0; k < th; k++) putWorld(tx, baseY + k, tz, logId, true);
        if (tree.type === 'spruce') {
          for (let dy = th - 3; dy <= th + 1; dy++) {
            const radius = dy >= th ? 0 : dy === th - 1 ? 1 : 2;
            for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
              if (!dx && !dz && dy < th) continue;
              if (radius === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
              putWorld(tx + dx, baseY + dy, tz + dz, leafId, false);
            }
          }
        } else {
          for (let dy = th - 3; dy <= th + 1; dy++) {
            const radius = dy >= th ? 1 : 2;
            for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
              if (!dx && !dz && dy < th) continue;
              if (Math.abs(dx) === radius && Math.abs(dz) === radius) {
                if (dy === th - 3 || hash2(tx + dx + dy, tz + dz, this.seed) > .42) continue;
              }
              putWorld(tx + dx, baseY + dy, tz + dz, leafId, false);
            }
          }
        }
      }

      // 5. 玩家编辑覆盖
      const edits = this.editChunks.get(key2(cx, cz));
      if (edits) for (const [idx, id] of edits) blocks[idx] = id;

      // 6. 每列最高非空气高度
      for (let lz = 0; lz < CHUNK; lz++) for (let lx = 0; lx < CHUNK; lx++) {
        let top = 0;
        for (let y = HEIGHT - 1; y >= 0; y--) {
          if (blocks[idxOf(lx, y, lz)]) { top = y + 1; break; }
        }
        data.top[lz * CHUNK + lx] = top;
      }
      return data;
    }

    ensureData(cx, cz) {
      const k = key2(cx, cz);
      let d = this.data.get(k);
      if (!d) {
        d = this.generateData(cx, cz);
        this.data.set(k, d);
        if (this.data.size > 420) {
          // 清理离玩家最远的区块数据（保留网格所在区块）
          const cx0 = this.lastCx ?? cx, cz0 = this.lastCz ?? cz;
          let farKey = null, farDist = 0;
          for (const [key] of this.data) {
            const [x, z] = key.split(',').map(Number);
            if (this.chunks.has(key)) continue;
            const dist = (x - cx0) ** 2 + (z - cz0) ** 2;
            if (dist > farDist) { farDist = dist; farKey = key; }
          }
          if (farKey) this.data.delete(farKey);
        }
      }
      return d;
    }

    get(x, y, z) {
      if (y < 0) return B.BEDROCK;
      if (y >= HEIGHT) return 0;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      return d.blocks[(y * CHUNK + lz) * CHUNK + lx];
    }

    set(x, y, z, id) {
      if (y <= 0 || y >= HEIGHT) return false;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      const idx = (y * CHUNK + lz) * CHUNK + lx;
      const before = d.blocks[idx];
      if (before === id) return false;
      d.blocks[idx] = id;
      this.edits.set(key3(x, y, z), id);
      const ck = key2(cx, cz);
      let edits = this.editChunks.get(ck);
      if (!edits) { edits = new Map(); this.editChunks.set(ck, edits); }
      edits.set(idx, id);
      const ci = lz * CHUNK + lx;
      if (id !== 0) {
        if (y + 1 > d.top[ci]) d.top[ci] = y + 1;
      } else if (y + 1 >= d.top[ci]) {
        let top = 0;
        for (let yy = HEIGHT - 1; yy >= 0; yy--) {
          if (d.blocks[idxOfLocal(lx, yy, lz)]) { top = yy + 1; break; }
        }
        d.top[ci] = top;
      }
      return true;
    }

    topAt(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      return d.top[(z - cz * CHUNK) * CHUNK + (x - cx * CHUNK)];
    }
    surfaceY(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      return d.surface[(z - cz * CHUNK) * CHUNK + (x - cx * CHUNK)] + 1;
    }
    biomeAt(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      return BIOME_LIST[d.biomes[(z - cz * CHUNK) * CHUNK + (x - cx * CHUNK)]] || BIOME_LIST[2];
    }
    biomeTint(x, z) {
      const bx = Math.floor(x / CHUNK), bz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(bx, bz)) || this.ensureData(bx, bz);
      const b = BIOME_LIST[d.biomes[(z - bz * CHUNK) * CHUNK + (x - bx * CHUNK)]] || BIOME_LIST[2];
      return b.tint;
    }
    columnTopBlock(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const d = this.data.get(key2(cx, cz)) || this.ensureData(cx, cz);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      for (let y = HEIGHT - 1; y >= 0; y--) {
        const id = d.blocks[(y * CHUNK + lz) * CHUNK + lx];
        if (id) return { y, id };
      }
      return null;
    }

    chunk(cx, cz) {
      const k = key2(cx, cz);
      if (this.chunks.has(k)) return this.chunks.get(k);
      const data = { cx, cz, meshes: [], generated: false, dirty: true };
      this.chunks.set(k, data);
      return data;
    }
    deleteChunk(cx, cz) {
      const k = key2(cx, cz);
      const c = this.chunks.get(k);
      if (c) {
        c.meshes.forEach(m => { if (m.parent) m.parent.remove(m); m.geometry.dispose(); });
        this.chunks.delete(k);
      }
      // 保留附近区块数据，较远数据释放
      if (!this.chunks.has(k)) this.data.delete(k);
    }
  }
  function idxOfLocal(lx, y, lz) { return (y * CHUNK + lz) * CHUNK + lx; }

  const FACES = [
    { d: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: .82, axis: 'x' },
    { d: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: .82, axis: 'x' },
    { d: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1, axis: 'y' },
    { d: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: .58, axis: 'y' },
    { d: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: .74, axis: 'z' },
    { d: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: .74, axis: 'z' }
  ];
  const AO_LEVELS = [0.52, 0.68, 0.84, 1];
  const PAD_U = 0.015625 / ATLAS_TILES;
  const PAD_V = 0.015625;

  function uvFor(tile, face, corner) {
    const u0 = tile / ATLAS_TILES + PAD_U, u1 = (tile + 1) / ATLAS_TILES - PAD_U;
    const v0 = PAD_V, v1 = 1 - PAD_V;
    let uc, vc;
    if (face.axis === 'x') { uc = corner[2]; vc = corner[1]; }
    else if (face.axis === 'z') { uc = corner[0]; vc = corner[1]; }
    else { uc = corner[0]; vc = corner[2]; }
    return [u0 + (u1 - u0) * uc, v0 + (v1 - v0) * vc];
  }

  /* ---------------- 合成音效（WebAudio，不引入外部素材） ---------------- */
  class McAudio {
    constructor() { this.ctx = null; this.master = null; this.volume = .55; this.noiseBuf = null; this.muted = false; }
    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return true; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 1.2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        return true;
      } catch (_) { this.ctx = null; return false; }
    }
    setVolume(v) { this.volume = clamp(v, 0, 1); if (this.master) this.master.gain.value = this.volume; }
    noise(dur, freq, q, gain, type) {
      if (!this.ensure() || !this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
      src.playbackRate.value = .85 + Math.random() * .35;
      const f = this.ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), t + .008);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur + .02);
    }
    tone(freq, dur, type, gain, slideTo) {
      if (!this.ensure() || !this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain), t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + .02);
    }
    surfaceProfile(surface) {
      switch (surface) {
        case 'stone': return { f: 1050, q: 1.6, type: 'bandpass' };
        case 'wood': return { f: 520, q: 2.2, type: 'bandpass' };
        case 'sand': return { f: 1900, q: .7, type: 'highpass' };
        case 'gravel': return { f: 750, q: .8, type: 'bandpass' };
        case 'snow': return { f: 1300, q: .5, type: 'lowpass' };
        case 'glass': return { f: 2800, q: 3.5, type: 'highpass' };
        case 'cloth': return { f: 400, q: .6, type: 'lowpass' };
        case 'water': return { f: 800, q: .8, type: 'lowpass' };
        default: return { f: 780, q: 1, type: 'bandpass' };
      }
    }
    step(surface) {
      const p = this.surfaceProfile(surface);
      this.noise(.09, p.f, p.q, .085, p.type);
      if (surface === 'stone' || surface === 'wood') this.tone(surface === 'stone' ? 140 : 105, .06, 'triangle', .04, 70);
    }
    dig(surface) {
      const p = this.surfaceProfile(surface);
      this.noise(.075, p.f * 1.05, p.q, .075, p.type);
    }
    breakBlock(surface) {
      const p = this.surfaceProfile(surface);
      this.noise(.16, p.f, p.q, .20, p.type);
      this.noise(.12, p.f * .55, 1, .12, 'lowpass');
      if (surface === 'glass') this.tone(2400, .13, 'triangle', .10, 900);
      if (surface === 'wood') this.tone(160, .1, 'triangle', .06, 70);
    }
    place(surface) {
      const p = this.surfaceProfile(surface);
      this.noise(.09, p.f * .85, p.q, .13, p.type);
      this.tone(surface === 'wood' ? 150 : 110, .07, 'triangle', .05, 70);
    }
    hurt() { this.tone(330, .22, 'sawtooth', .13, 110); this.noise(.16, 500, .8, .12, 'lowpass'); }
    pop() { this.tone(720, .07, 'sine', .08, 1180); }
    eat() { this.noise(.12, 900, 1.2, .08, 'bandpass'); this.tone(360, .1, 'sine', .04, 280); }
    craft() { this.tone(520, .08, 'triangle', .07, 760); this.tone(760, .1, 'triangle', .05, 1040); }
    click() { this.tone(440, .04, 'square', .025, 380); }
    explode() { this.noise(.55, 120, .7, .42, 'lowpass'); this.tone(90, .5, 'sawtooth', .20, 32); }
    bowHit() { this.tone(200, .09, 'square', .08, 120); }
    levelUp() { this.tone(523, .12, 'triangle', .08); this.tone(659, .12, 'triangle', .07); this.tone(784, .18, 'triangle', .07); }
  }

  /* ---------------- 生物贴图与模型 ---------------- */
  function makeMobFaceTexture(kind) {
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
    const c = cv.getContext('2d');
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    if (kind === 'pig') {
      px(0, 0, 16, 16, '#f0a5a5');
      px(2, 5, 3, 2, '#ffffff'); px(3, 6, 1, 1, '#2b2b2b');
      px(11, 5, 3, 2, '#ffffff'); px(12, 6, 1, 1, '#2b2b2b');
      px(5, 8, 6, 4, '#e58a8a'); px(6, 9, 1, 2, '#b85f5f'); px(9, 9, 1, 2, '#b85f5f');
      px(0, 0, 16, 2, '#f7c1c1');
    } else if (kind === 'cow') {
      px(0, 0, 16, 16, '#6b4a34');
      px(0, 0, 5, 6, '#ece9e0'); px(11, 9, 5, 5, '#ece9e0');
      px(2, 5, 3, 2, '#ffffff'); px(3, 6, 1, 1, '#1d1d1d');
      px(11, 5, 3, 2, '#ffffff'); px(12, 6, 1, 1, '#1d1d1d');
      px(4, 9, 8, 4, '#a48b78'); px(6, 10, 1, 2, '#4a3a30'); px(9, 10, 1, 2, '#4a3a30');
    } else if (kind === 'sheep') {
      px(0, 0, 16, 16, '#e8e4da');
      px(2, 4, 12, 11, '#c9a98a');
      px(3, 6, 3, 2, '#ffffff'); px(4, 7, 1, 1, '#1d1d1d');
      px(10, 6, 3, 2, '#ffffff'); px(11, 7, 1, 1, '#1d1d1d');
      px(6, 10, 4, 2, '#8f6e58');
      px(0, 0, 16, 3, '#f5f2eb'); px(0, 0, 3, 8, '#f5f2eb'); px(13, 0, 3, 8, '#f5f2eb');
    } else if (kind === 'chicken') {
      px(0, 0, 16, 16, '#f2f0e6');
      px(2, 5, 3, 2, '#1d1d1d'); px(3, 5, 1, 1, '#ffffff');
      px(11, 5, 3, 2, '#1d1d1d'); px(12, 5, 1, 1, '#ffffff');
      px(5, 8, 6, 3, '#e8b82c'); px(6, 11, 4, 3, '#c83a32');
      px(0, 0, 16, 2, '#ffffff');
    } else if (kind === 'zombie') {
      px(0, 0, 16, 16, '#5b8a3c');
      px(2, 4, 4, 2, '#1f2a18'); px(10, 4, 4, 2, '#1f2a18');
      px(3, 5, 1, 1, '#8fbf5f'); px(11, 5, 1, 1, '#8fbf5f');
      px(4, 9, 8, 2, '#2d3f22'); px(2, 11, 12, 2, '#4a7432');
      px(0, 0, 16, 2, '#6f9f4a');
    } else if (kind === 'creeper') {
      px(0, 0, 16, 16, '#5aa84a');
      for (let i = 0; i < 22; i++) px((i * 7) % 16, (i * 5) % 16, 2, 2, i % 2 ? '#4c9140' : '#67b657');
      px(3, 4, 3, 3, '#102010'); px(10, 4, 3, 3, '#102010');
      px(5, 8, 6, 2, '#102010'); px(7, 10, 2, 3, '#102010');
      px(4, 10, 2, 3, '#102010'); px(10, 10, 2, 3, '#102010');
    } else if (kind === 'spider') {
      px(0, 0, 16, 16, '#302a2a');
      px(2, 4, 12, 9, '#3d3232');
      px(3, 5, 2, 2, '#c62c2c'); px(6, 5, 2, 2, '#c62c2c');
      px(10, 5, 2, 2, '#c62c2c'); px(12, 5, 1, 2, '#c62c2c');
      px(5, 10, 6, 1, '#1b1717');
    } else {
      px(0, 0, 16, 16, '#c9a98a');
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
    return tex;
  }
  function mobMat(hex) { return new THREE.MeshLambertMaterial({ color: hex }); }
  function mobBox(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); return m; }

  const MOB_DEFS = {
    pig: { name: '猪', w: .7, h: .8, len: 1.0, health: 10, speed: 1.25, passive: true, drops: [[109, 1, 3]], color: '#f0a5a5' },
    cow: { name: '牛', w: .8, h: 1.2, len: 1.2, health: 10, speed: 1.15, passive: true, drops: [[111, 1, 3]], color: '#6b4a34' },
    sheep: { name: '羊', w: .75, h: 1.1, len: 1.05, health: 8, speed: 1.25, passive: true, drops: [[117, 1, 2]], color: '#e8e4da' },
    chicken: { name: '鸡', w: .45, h: .65, len: .55, health: 4, speed: 1.4, passive: true, drops: [[115, 1, 1], [118, 0, 2]], color: '#f2f0e6' },
    zombie: { name: '僵尸', w: .6, h: 1.8, len: .6, health: 20, speed: 2.15, passive: false, damage: 2, drops: [[120, 0, 2]], color: '#5b8a3c' },
    creeper: { name: '苦力怕', w: .6, h: 1.6, len: .6, health: 20, speed: 2.0, passive: false, damage: 8, drops: [[119, 0, 2]], color: '#5aa84a' },
    spider: { name: '蜘蛛', w: .9, h: .6, len: 1.1, health: 16, speed: 3.0, passive: false, damage: 2, drops: [], color: '#302a2a' }
  };

  function buildMobModel(type) {
    const def = MOB_DEFS[type];
    const group = new THREE.Group();
    const faceTex = makeMobFaceTexture(type);
    const faceMat = new THREE.MeshLambertMaterial({ map: faceTex });
    const mats = (color) => [mobMat(color), mobMat(color), mobMat(color), mobMat(color), faceMat, mobMat(color)];
    const bodyCol = type === 'zombie' ? '#2a6b66' : type === 'creeper' ? '#5aa84a' : type === 'spider' ? '#302a2a' : def.color;
    const legCol = type === 'zombie' ? '#3a4a8a' : type === 'creeper' ? '#4c9140' : type === 'spider' ? '#221d1d' : def.color;
    const parts = { legs: [], arms: [] };
    if (type === 'spider') {
      const head = mobBox(.55, .45, .55, [mobMat('#302a2a'), mobMat('#302a2a'), mobMat('#302a2a'), mobMat('#302a2a'), faceMat, mobMat('#302a2a')]);
      head.position.set(0, .42, .45); group.add(head);
      const body = mobBox(.65, .45, .7, mobMat('#3a3030')); body.position.set(0, .42, -.2); group.add(body);
      for (let i = 0; i < 8; i++) {
        const leg = mobBox(.1, .1, .62, mobMat('#241f1f'));
        leg.position.set((i < 4 ? -.38 : .38), .35, -.35 + (i % 4) * .26);
        leg.rotation.y = (i < 4 ? -1 : 1) * .45;
        leg.rotation.z = (i < 4 ? -1 : 1) * .3;
        group.add(leg); parts.legs.push(leg);
      }
      parts.head = head;
    } else {
      const legH = def.h * .42;
      const bodyW = def.w * .95, bodyH = def.h * .48, bodyD = def.len * .85;
      const body = mobBox(bodyW, bodyH, bodyD, mobMat(bodyCol));
      body.position.set(0, legH + bodyH / 2, -.05); group.add(body);
      const headSize = Math.max(def.w, def.h * .36) * .95;
      const head = mobBox(headSize, headSize, headSize, [mobMat(bodyCol), mobMat(bodyCol), mobMat(bodyCol), mobMat(bodyCol), faceMat, mobMat(bodyCol)]);
      const headY = legH + bodyH + headSize / 2 - .02;
      head.position.set(0, headY, def.len * .45 - .05); group.add(head);
      parts.head = head;
      // 腿
      const legW = Math.max(.16, def.w * .24), legD = Math.max(.18, def.len * .22);
      const legPositions = [[-bodyW * .32, legH, def.len * .28], [bodyW * .32, legH, def.len * .28], [-bodyW * .32, legH, -def.len * .34], [bodyW * .32, legH, -def.len * .34]];
      legPositions.forEach(([x, y, z]) => {
        const leg = mobBox(legW, legH, legD, mobMat(legCol));
        leg.geometry.translate(0, -legH / 2, 0);
        leg.position.set(x, y, z);
        group.add(leg); parts.legs.push(leg);
      });
      if (type === 'zombie') {
        [-1, 1].forEach(side => {
          const arm = mobBox(.2, bodyH * .95, .24, mobMat(bodyCol));
          arm.geometry.translate(0, -bodyH * .475, 0);
          arm.position.set(side * (bodyW / 2 + .1), legH + bodyH - .05, 0);
          arm.rotation.x = -1.25;
          group.add(arm); parts.arms.push(arm);
        });
      } else if (type === 'creeper') {
        // 苦力怕四只短脚 + 绿色身体
        parts.legs.forEach(l => { l.scale.y = .8; });
      } else if (type === 'pig' || type === 'cow' || type === 'sheep') {
        // 耳朵
        [-1, 1].forEach(side => {
          const ear = mobBox(.1, .12, .12, mobMat(bodyCol));
          ear.position.set(side * (headSize * .48), headY + headSize * .28, def.len * .45);
          group.add(ear);
        });
      } else if (type === 'chicken') {
        const beak = mobBox(.16, .08, .16, mobMat('#e8b82c'));
        beak.position.set(0, headY - .05, def.len * .45 + headSize * .45);
        group.add(beak);
      }
    }
    return { group, parts, faceTex };
  }

  function makeAtlas() {
    const cv = drawAtlas();
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    return tex;
  }
  function makeCelestialTexture(kind) {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32;
    const c = cv.getContext('2d');
    if (kind === 'sun') {
      c.fillStyle = '#fff3b0'; c.fillRect(0, 0, 32, 32);
      c.fillStyle = '#ffe37a'; c.fillRect(3, 3, 26, 26);
      c.fillStyle = '#fffbe0'; c.fillRect(7, 7, 18, 18);
      c.fillStyle = '#ffffff'; c.fillRect(11, 11, 10, 10);
    } else {
      c.fillStyle = '#cfd6e2'; c.fillRect(0, 0, 32, 32);
      c.fillStyle = '#aeb7c7'; c.fillRect(4, 4, 24, 24);
      c.fillStyle = '#8b95a8'; c.fillRect(8, 8, 5, 5); c.fillRect(18, 12, 6, 4); c.fillRect(11, 20, 4, 4);
      c.fillStyle = '#e8edf5'; c.fillRect(15, 5, 4, 4); c.fillRect(6, 17, 3, 3);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
    return tex;
  }
  function makeCloudTexture() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(255,255,255,.88)';
    const blobs = [[8, 26, 30, 12], [20, 34, 26, 10], [66, 14, 34, 12], [78, 22, 24, 9], [28, 78, 38, 13], [42, 86, 26, 9], [88, 68, 32, 12], [96, 76, 22, 8], [54, 108, 34, 11]];
    blobs.forEach(([x, y, w, h]) => {
      c.fillRect(x, y, w, h);
      c.fillRect(x + 4, y - 3, w - 10, 3);
      c.fillRect(x + 3, y + h, w - 8, 3);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function makeCrackTextures() {
    const list = [];
    for (let s = 0; s < 10; s++) {
      const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
      const c = cv.getContext('2d');
      c.clearRect(0, 0, 16, 16);
      c.fillStyle = 'rgba(10,10,10,.78)';
      const n = 2 + s * 2;
      for (let i = 0; i < n; i++) {
        const r = hash2(i + s * 13, i * 7 + 3, 991);
        let x = Math.floor(r * 16), y = Math.floor(hash2(i + 5, s + 7, 992) * 16);
        const len = 2 + Math.floor(hash2(i, s, 993) * (2 + s));
        const dx = hash2(i, s + 2, 994) > .5 ? 1 : -1;
        for (let k = 0; k < len; k++) {
          if (x >= 0 && x < 16 && y >= 0 && y < 16) c.fillRect(x, y, 1, 1);
          x += dx; y += k % 2 ? 1 : 0;
        }
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      list.push(tex);
    }
    return list;
  }
  function makeIconTexture(id) {
    const tex = new THREE.CanvasTexture(iconCanvasFor(id));
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;
    return tex;
  }
  function iconCanvasFor(id) {
    const cv = document.createElement('canvas');
    drawIcon(cv, id);
    return cv;
  }

  function defaultStarterInventory(creative) {
    const inv = Array.from({ length: 36 }, () => null);
    if (creative) {
      const ids = [B.GRASS, B.DIRT, B.STONE, B.PLANKS, B.COBBLE, B.OAK_LOG, B.GLASS, B.BRICKS, B.SAND];
      ids.forEach((id, i) => { inv[i] = { id, count: 64 }; });
    } else {
      inv[0] = { id: TOOL_IDS.wood_pickaxe, count: TOOL_MATS.wood.dur };
      inv[1] = { id: TOOL_IDS.wood_axe, count: TOOL_MATS.wood.dur };
      inv[2] = { id: 108, count: 6 };
      inv[3] = { id: B.PLANKS, count: 16 };
    }
    return inv;
  }
  function worldStorageKey(seedText, worldType, mode) {
    return `win11-mc-v2-${hashSeed(seedText)}-${worldType || 'default'}-${mode === '创造' ? 'creative' : 'survival'}`;
  }
  const WORLDS_KEY = 'win11-mc-worlds-v2';

  class Game {
    constructor(container, opts) {
      this.container = container;
      this.opts = opts || {};
      this.seedText = String(this.opts.seed || Math.floor(Math.random() * 900000000) + 100000000).trim() || '2026';
      this.seed = hashSeed(this.seedText);
      this.worldType = this.opts.worldType || 'default';
      this.renderDistance = clamp(+this.opts.dist || (matchMedia('(pointer: coarse)').matches ? 4 : 6), 2, 12);
      this.creative = this.opts.mode === '创造';
      this.difficulty = this.opts.diff || '普通';
      this.peace = this.difficulty === '和平';
      this.isTouch = matchMedia('(pointer: coarse)').matches;
      this.audio = new McAudio();
      this.audio.setVolume(this.opts.volume != null ? +this.opts.volume : .55);
      this.edits = new Map();
      this.furnaces = new Map();
      this.inventory = defaultStarterInventory(this.creative);
      this.slot = 0;
      this.health = 20; this.maxHealth = 20; this.hunger = 20; this.saturation = 5;
      this.xp = 0; this.level = 0; this.xpProgress = 0;
      this.time = .02;
      this.broken = 0; this.placed = 0; this.playtime = 0;
      this.keys = Object.create(null);
      this.touchMove = { x: 0, y: 0 };
      this.touchJump = false; this.touchDown = false;
      this.jumpRequested = false;
      this.yaw = 0; this.pitch = -.08;
      this.player = { x: .5, y: 30, z: .5, vx: 0, vy: 0, vz: 0, onGround: false, flying: this.creative };
      this.savedPlayer = null;
      this.screen = 'start';
      this.dead = false; this.paused = false; this.closed = false;
      this.hurtFlash = 0; this.underwater = false; this.inWater = false;
      this.mobs = []; this.drops = []; this.particles = [];
      this.ray = null; this.mining = null; this.mineProgress = 0; this.mineKey = '';
      this.swing = 0; this.swingActive = false;
      this.fovBase = 70; this.sensitivity = 1;
      this.frames = 0; this.fps = 60; this.fpsTime = 0; this.lastTime = 0;
      this.lowFpsTimer = 0; this.autoQualityDrops = 0;
      this.saveTime = 0; this.hudTime = 0; this.stepDist = 0; this.spawnTimer = 0; this.burnTimer = 0; this.regenTimer = 0;
      this.currentChunk = ''; this.dirtyChunks = new Set();
      this.heldCache = new Map(); this.itemDropTex = new Map();
      this.loadSave();
      this.world = new World(this.seed, [...this.edits.entries()], this.worldType);
      this.initThree();
      this.spawnPlayer(true);
      this.updateCamera();
      this.bindInput();
      this.ensureChunks(true);
      this.saveMeta();
      this.animate = this.animate.bind(this);
      this.raf = requestAnimationFrame(this.animate);
    }

    storageKey() { return worldStorageKey(this.seedText, this.worldType, this.creative ? '创造' : '生存'); }

    loadSave() {
      this.loadedSave = false;
      try {
        const raw = JSON.parse(localStorage.getItem(this.storageKey()) || 'null');
        if (!raw || raw.version !== 2) return;
        this.loadedSave = true;
        if (Array.isArray(raw.edits)) raw.edits.forEach(pair => { if (Array.isArray(pair) && pair.length === 2) this.edits.set(String(pair[0]), +pair[1] || 0); });
        if (Array.isArray(raw.inventory)) {
          const inv = Array.from({ length: 36 }, () => null);
          raw.inventory.slice(0, 36).forEach((s, i) => { if (s && ITEMS[s.id]) inv[i] = { id: s.id, count: Math.max(1, Math.min(ITEMS[s.id].stack || 64, +s.count || 1)) }; });
          this.inventory = inv;
        }
        this.slot = clamp(+raw.slot || 0, 0, 8);
        if (Number.isFinite(raw.health)) this.health = clamp(raw.health, 0, 20);
        if (Number.isFinite(raw.hunger)) this.hunger = clamp(raw.hunger, 0, 20);
        if (Number.isFinite(raw.saturation)) this.saturation = clamp(raw.saturation, 0, 20);
        if (Number.isFinite(raw.xp)) this.xp = raw.xp;
        if (Number.isFinite(raw.level)) this.level = raw.level;
        if (Number.isFinite(raw.time)) this.time = raw.time % 1;
        if (raw.player && Number.isFinite(raw.player.x)) this.savedPlayer = raw.player;
        this.broken = raw.broken || 0; this.placed = raw.placed || 0; this.playtime = raw.playtime || 0;
        if (Number.isFinite(raw.dist)) this.renderDistance = clamp(raw.dist, 2, 12);
        if (Number.isFinite(raw.sens)) this.sensitivity = clamp(raw.sens, .2, 3);
        if (Number.isFinite(raw.fov)) this.fovBase = clamp(raw.fov, 50, 110);
        if (Number.isFinite(raw.vol)) this.audio.setVolume(clamp(raw.vol, 0, 1));
        if (Array.isArray(raw.furnaces)) this.furnaces = new Map(raw.furnaces);
        if (raw.bedSpawn && Number.isFinite(raw.bedSpawn.x)) this.bedSpawn = raw.bedSpawn;
      } catch (_) { this.loadedSave = false; }
      if (this.loadedSave && this.health <= 0) this.health = 20;
    }

    save() {
      try {
        const payload = {
          version: 2, seed: this.seedText, worldType: this.worldType, mode: this.creative ? '创造' : '生存', diff: this.difficulty,
          edits: [...this.edits.entries()].slice(-20000).map(([k, v]) => [k, v]),
          inventory: this.inventory.map(s => s ? { id: s.id, count: s.count } : null),
          slot: this.slot, health: this.health, hunger: this.hunger, saturation: this.saturation,
          xp: this.xp, level: this.level, time: this.time,
          player: { x: this.player.x, y: this.player.y, z: this.player.z, yaw: this.yaw, pitch: this.pitch, flying: this.player.flying },
          dist: this.renderDistance, sens: this.sensitivity, fov: this.fovBase, vol: this.audio.volume,
          broken: this.broken, placed: this.placed, playtime: this.playtime,
          furnaces: [...this.furnaces.entries()].map(([k, v]) => [k, v]),
          bedSpawn: this.bedSpawn || null
        };
        localStorage.setItem(this.storageKey(), JSON.stringify(payload));
        this.saveError = false;
        this.saveMeta();
      } catch (_) { this.saveError = true; }
    }
    saveMeta() {
      try {
        const key = this.storageKey();
        let list = [];
        try { list = JSON.parse(localStorage.getItem(WORLDS_KEY) || '[]') || []; } catch (_) {}
        if (!Array.isArray(list)) list = [];
        const biome = this.world ? this.world.biomeAt(Math.floor(this.player.x), Math.floor(this.player.z)).name : '平原';
        const entry = {
          key, seed: this.seedText, worldType: this.worldType, mode: this.creative ? '创造' : '生存', diff: this.difficulty,
          lastPlayed: Date.now(), playtime: Math.floor(this.playtime), broken: this.broken, placed: this.placed, biome,
          x: Math.round(this.player.x), y: Math.round(this.player.y), z: Math.round(this.player.z)
        };
        list = list.filter(x => x && x.key !== key);
        list.unshift(entry);
        localStorage.setItem(WORLDS_KEY, JSON.stringify(list.slice(0, 24)));
      } catch (_) {}
    }
    saveMetaThrottled() {
      const now = performance.now();
      if (!this._lastMeta || now - this._lastMeta > 6000) { this._lastMeta = now; this.saveMeta(); }
    }

    initThree() {
      const scene = this.scene = new THREE.Scene();
      scene.background = new THREE.Color(0x88c1ef);
      this.camera = new THREE.PerspectiveCamera(this.fovBase, 1, .06, 520);
      this.camera.rotation.order = 'YXZ';
      scene.add(this.camera);
      this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(this.isTouch ? 1.25 : 1.65, window.devicePixelRatio || 1));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.domElement.setAttribute('aria-label', 'Minecraft 1.21.4 世界');
      this.container.prepend(this.renderer.domElement);
      this.atlas = makeAtlas();
      this.material = new THREE.MeshLambertMaterial({ map: this.atlas, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide });
      this.transMaterial = new THREE.MeshLambertMaterial({ map: this.atlas, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, alphaTest: .01, side: THREE.FrontSide });
      this.hemi = new THREE.HemisphereLight(0xdcefff, 0x5d674b, 1.55);
      scene.add(this.hemi);
      this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.1);
      this.sunTarget = new THREE.Object3D(); scene.add(this.sunTarget);
      this.sunLight.target = this.sunTarget; scene.add(this.sunLight);
      this.moonLight = new THREE.DirectionalLight(0x9fb6ff, .35);
      this.moonLight.position.set(-.5, .8, -.3); scene.add(this.moonLight);
      this.torchLight = new THREE.PointLight(0xffc477, 0, 15, 2);
      scene.add(this.torchLight);

      // 天空穹顶
      this.skyUniforms = {
        topColor: { value: new THREE.Color(0x4f8fdf) },
        horizonColor: { value: new THREE.Color(0xa9d6f2) },
        bottomColor: { value: new THREE.Color(0x779fc2) }
      };
      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; varying vec3 vDir; void main(){ float h = normalize(vDir).y; vec3 col = mix(horizonColor, topColor, smoothstep(0.0, 0.55, h)); if (h < 0.0) col = mix(horizonColor, bottomColor, smoothstep(0.0, -0.45, h)); gl_FragColor = vec4(col, 1.0); }',
        side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false
      });
      this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), skyMat);
      this.skyDome.renderOrder = -10; this.skyDome.frustumCulled = false;
      scene.add(this.skyDome);
      this.skyGroup = new THREE.Group(); scene.add(this.skyGroup);
      this.sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(19, 19), new THREE.MeshBasicMaterial({ map: makeCelestialTexture('sun'), transparent: true, depthWrite: false, depthTest: true, fog: false }));
      this.sunMesh.renderOrder = -9; this.sunMesh.frustumCulled = false; this.skyGroup.add(this.sunMesh);
      this.moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), new THREE.MeshBasicMaterial({ map: makeCelestialTexture('moon'), transparent: true, depthWrite: false, depthTest: true, fog: false }));
      this.moonMesh.renderOrder = -9; this.moonMesh.frustumCulled = false; this.skyGroup.add(this.moonMesh);
      const starGeo = new THREE.BufferGeometry();
      const starPos = [];
      for (let i = 0; i < 420; i++) {
        const a = hash2(i, 1, 4411) * Math.PI * 2;
        const y = .05 + hash2(i, 2, 4412) * .95;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        starPos.push(Math.cos(a) * r * 240, y * 240, Math.sin(a) * r * 240);
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
      this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, depthTest: true, fog: false });
      this.stars = new THREE.Points(starGeo, this.starMat);
      this.stars.renderOrder = -8; this.stars.frustumCulled = false; this.skyGroup.add(this.stars);

      // 方块云层
      this.cloudTex = makeCloudTexture();
      this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), new THREE.MeshBasicMaterial({ map: this.cloudTex, transparent: true, opacity: .82, depthWrite: false, side: THREE.DoubleSide }));
      this.clouds.rotation.x = -Math.PI / 2;
      this.clouds.position.y = 108;
      scene.add(this.clouds);

      // 选中框 & 破坏裂纹
      const boxGeo = new THREE.BoxGeometry(1.006, 1.006, 1.006);
      this.selection = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: .85 }));
      this.selection.visible = false; scene.add(this.selection);
      this.boxGeo = boxGeo;
      this.crackTextures = makeCrackTextures();
      this.crackMat = new THREE.MeshBasicMaterial({ map: this.crackTextures[0], transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      this.crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), this.crackMat);
      this.crackMesh.visible = false; this.crackMesh.renderOrder = 2; scene.add(this.crackMesh);

      // 手持物品
      this.handGroup = new THREE.Group();
      this.handGroup.position.set(.56, -.47, -.82);
      this.camera.add(this.handGroup);
      this.handBaseY = -.47; this.handBaseX = .56; this.handBaseZ = -.82;
      this.rebuildHeld();

      scene.fog = new THREE.Fog(0xa9d6f2, (this.renderDistance * CHUNK - 3) * .55, this.renderDistance * CHUNK - 3);
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
      this.resize();
    }

    heldMaterial(tile) {
      const tex = this.atlas.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1 / ATLAS_TILES, 1);
      tex.offset.set(tile / ATLAS_TILES, 0);
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
      return new THREE.MeshLambertMaterial({ map: tex, transparent: false, alphaTest: .5 });
    }
    rebuildHeld() {
      this.handGroup.clear();
      const s = this.inventory[this.slot];
      if (!s) { this.heldId = 0; return; }
      const id = s.id;
      this.heldId = id;
      let mesh = this.heldCache.get(id);
      if (!mesh) {
        const it = ITEMS[id];
        const block = it && it.place && TYPES[it.place];
        if (block && !block.cross) {
          const t = TYPES[it.place];
          const side = this.heldMaterial(t.side), top = this.heldMaterial(t.top != null ? t.top : t.side), bottom = this.heldMaterial(t.bottom != null ? t.bottom : t.side);
          mesh = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .25), [side, side, top, bottom, side, side]);
          mesh.rotation.set(-.18, .68, .08);
          mesh.position.set(.02, 0, 0);
        } else {
          const tex = makeIconTexture(id);
          mesh = new THREE.Mesh(new THREE.PlaneGeometry(.27, .27), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .35, side: THREE.DoubleSide }));
          mesh.rotation.set(-.16, -.46, -.32);
          mesh.position.set(0, 0, 0);
        }
        this.heldCache.set(id, mesh);
      }
      this.handGroup.clear();
      this.handGroup.add(mesh);
    }

    resize() {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    buildChunk(c) {
      const world = this.world;
      const data = world.ensureData(c.cx, c.cz);
      const positions = [], normals = [], uvs = [], colors = [], indices = [];
      const tPositions = [], tNormals = [], tUvs = [], tColors = [], tIndices = [];
      const neighborMap = new Map([[key2(c.cx, c.cz), data]]);
      const getData = (cx, cz) => {
        const k = key2(cx, cz);
        let d = neighborMap.get(k);
        if (!d) { d = (cx === c.cx && cz === c.cz) ? data : world.ensureData(cx, cz); neighborMap.set(k, d); }
        return d;
      };
      const get = (x, y, z) => {
        if (y < 0) return B.BEDROCK;
        if (y >= HEIGHT) return 0;
        const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
        const d = getData(cx, cz);
        const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
        return d.blocks[(y * CHUNK + lz) * CHUNK + lx];
      };
      const opaque = (x, y, z) => isOpaqueId(get(x, y, z));
      const x0 = c.cx * CHUNK, z0 = c.cz * CHUNK;

      const vao = (x, y, z, face, corner) => {
        const axes = face.axis === 'x' ? [1, 2] : face.axis === 'y' ? [0, 2] : [0, 1];
        const a1 = axes[0], a2 = axes[1];
        const d1 = corner[a1] ? 1 : -1, d2 = corner[a2] ? 1 : -1;
        const bx = x + face.d[0], by = y + face.d[1], bz = z + face.d[2];
        const o1 = [0, 0, 0], o2 = [0, 0, 0];
        o1[a1] = d1; o2[a2] = d2;
        const s1 = opaque(bx + o1[0], by + o1[1], bz + o1[2]) ? 1 : 0;
        const s2 = opaque(bx + o2[0], by + o2[1], bz + o2[2]) ? 1 : 0;
        const cc = opaque(bx + o1[0] + o2[0], by + o1[1] + o2[1], bz + o1[2] + o2[2]) ? 1 : 0;
        if (s1 && s2) return .52;
        return AO_LEVELS[3 - (s1 + s2 + cc)];
      };
      const pushQuad = (arr, x, y, z, id, face, target) => {
        const type = TYPES[id];
        let tile = type.side;
        if (face.d[1] === 1) tile = type.top != null ? type.top : type.side;
        else if (face.d[1] === -1) tile = type.bottom != null ? type.bottom : type.side;
        else if (type.front && face.d[2] === 1) tile = type.front;
        const P = target === 'trans' ? tPositions : positions;
        const N = target === 'trans' ? tNormals : normals;
        const U = target === 'trans' ? tUvs : uvs;
        const C = target === 'trans' ? tColors : colors;
        const I = target === 'trans' ? tIndices : indices;
        let tr = 1, tg = 1, tb = 1;
        if (type.tint) {
          if (id !== B.GRASS || face.d[1] === 1) {
            const tint = world.biomeTint(x, z);
            tr = tint[0]; tg = tint[1]; tb = tint[2];
          }
        }
        const base = P.length / 3;
        for (let i = 0; i < 4; i++) {
          const v = face.corners[i];
          const vy = id === B.WATER && v[1] ? .9 : v[1];
          P.push(x + v[0], y + vy, z + v[2]);
          N.push(face.d[0], face.d[1], face.d[2]);
          const uv = uvFor(tile, face, v);
          U.push(uv[0], uv[1]);
          const ao = target === 'trans' ? 1 : vao(x, y, z, face, v);
          const sh = face.shade * ao;
          C.push(Math.min(1, sh * tr), Math.min(1, sh * tg), Math.min(1, sh * tb));
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      const pushCross = (x, y, z, id) => {
        const type = TYPES[id];
        const tile = type.side;
        let tr = 1, tg = 1, tb = 1;
        if (type.tint) { const tint = world.biomeTint(x, z); tr = tint[0]; tg = tint[1]; tb = tint[2]; }
        const u0 = tile / ATLAS_TILES + PAD_U, u1 = (tile + 1) / ATLAS_TILES - PAD_U;
        const v0 = PAD_V, v1 = 1 - PAD_V;
        const planes = [
          [[.15, 0, .15], [.85, 0, .85], [.85, 1, .85], [.15, 1, .15]],
          [[.85, 0, .15], [.15, 0, .85], [.15, 1, .85], [.85, 1, .15]]
        ];
        const plantUV = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        planes.forEach(plane => {
          const base = positions.length / 3;
          plane.forEach((p, i) => {
            positions.push(x + p[0], y + p[1], z + p[2]);
            normals.push(0, 1, 0);
            uvs.push(plantUV[i][0], plantUV[i][1]);
            colors.push(Math.min(1, .95 * tr), Math.min(1, .95 * tg), Math.min(1, .95 * tb));
          });
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
        });
      };

      for (let lz = 0; lz < CHUNK; lz++) {
        for (let lx = 0; lx < CHUNK; lx++) {
          const x = x0 + lx, z = z0 + lz;
          const ci = lz * CHUNK + lx;
          const maxY = Math.min(HEIGHT - 1, data.top[ci]);
          for (let y = 0; y <= maxY; y++) {
            const id = data.blocks[(y * CHUNK + lz) * CHUNK + lx];
            if (!id) continue;
            const type = TYPES[id];
            if (type.plant && type.cross) { pushCross(x, y, z, id); continue; }
            if (id === B.WATER) {
              for (const face of FACES) {
                const nx = x + face.d[0], ny = y + face.d[1], nz = z + face.d[2];
                const nid = get(nx, ny, nz);
                if (nid === B.WATER || isOpaqueId(nid)) continue;
                pushQuad(null, x, y, z, id, face, 'trans');
              }
              continue;
            }
            if (type.transparentRender) {
              for (const face of FACES) {
                const nx = x + face.d[0], ny = y + face.d[1], nz = z + face.d[2];
                const nid = get(nx, ny, nz);
                if (nid === id || isOpaqueId(nid)) continue;
                pushQuad(null, x, y, z, id, face, 'trans');
              }
              continue;
            }
            for (const face of FACES) {
              const nx = x + face.d[0], ny = y + face.d[1], nz = z + face.d[2];
              const nid = get(nx, ny, nz);
              if (isOpaqueId(nid)) continue;
              if (nid === id && type.leaves) continue;
              pushQuad(null, x, y, z, id, face, 'main');
            }
          }
        }
      }

      c.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); });
      c.meshes = [];
      const makeMesh = (P, N, U, C, I, material, order) => {
        if (!P.length) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        geo.setIndex(I);
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, material);
        mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
        this.scene.add(mesh); c.meshes.push(mesh);
      };
      makeMesh(positions, normals, uvs, colors, indices, this.material, 0);
      makeMesh(tPositions, tNormals, tUvs, tColors, tIndices, this.transMaterial, 2);
      c.generated = true; c.dirty = false;
    }

    ensureChunks(force) {
      const cx = Math.floor(this.player.x / CHUNK), cz = Math.floor(this.player.z / CHUNK);
      this.world.lastCx = cx; this.world.lastCz = cz;
      const k = key2(cx, cz);
      const r = this.renderDistance;
      if (!force && k === this.currentChunk) {
        let budget = 4;
        for (const c of this.world.chunks.values()) {
          if (c.dirty && budget-- > 0) this.buildChunk(c);
        }
        return;
      }
      this.currentChunk = k;
      const wanted = [];
      // 方形区块范围（和 MC 一样），保证渲染边界整齐，树冠不会被边缘区块裁掉
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        wanted.push({ cx: cx + dx, cz: cz + dz, d: dx * dx + dz * dz });
      }
      wanted.sort((a, b) => a.d - b.d);
      let budget = force ? Math.min(30, wanted.length) : 4;
      for (const w of wanted) {
        const c = this.world.chunk(w.cx, w.cz);
        if (c.dirty && budget-- > 0) this.buildChunk(c);
      }
      for (const [, c] of this.world.chunks) {
        if (Math.abs(c.cx - cx) > r + 1 || Math.abs(c.cz - cz) > r + 1) this.world.deleteChunk(c.cx, c.cz);
      }
    }

    markDirty(x, z) {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (dx !== 0 && !(dx === -1 && lx === 0) && !(dx === 1 && lx === CHUNK - 1)) continue;
        if (dz !== 0 && !(dz === -1 && lz === 0) && !(dz === 1 && lz === CHUNK - 1)) continue;
        const c = this.world.chunk(cx + dx, cz + dz);
        c.dirty = true;
      }
      this.dirtyChunks.add(key2(cx, cz));
    }

    isSolidAt(x, y, z) { return isSolidId(this.world.get(Math.floor(x), Math.floor(y), Math.floor(z))); }
    collidesAt(x, y, z, r, h) {
      const rr = r == null ? .29 : r, hh = h == null ? 1.8 : h;
      const minX = Math.floor(x - rr), maxX = Math.floor(x + rr);
      const minY = Math.floor(y + .001), maxY = Math.floor(y + hh);
      const minZ = Math.floor(z - rr), maxZ = Math.floor(z + rr);
      for (let by = minY; by <= maxY; by++) for (let bz = minZ; bz <= maxZ; bz++) for (let bx = minX; bx <= maxX; bx++) {
        if (isSolidId(this.world.get(bx, by, bz))) return true;
      }
      return false;
    }
    blockAtPlayer(x, y, z) {
      return this.world.get(Math.floor(x), Math.floor(y), Math.floor(z));
    }
    hasGroundBelow(x, z, y) {
      const rr = .26;
      for (let dx = -rr; dx <= rr; dx += rr * 2) for (let dz = -rr; dz <= rr; dz += rr * 2) {
        if (this.isSolidAt(x + dx, y - .12, z + dz)) return true;
      }
      return false;
    }

    spawnPoint() {
      if (this.bedSpawn && Number.isFinite(this.bedSpawn.x) && !this.collidesAt(this.bedSpawn.x, this.bedSpawn.y, this.bedSpawn.z, .29, 1.8)) return { ...this.bedSpawn };
      for (let radius = 0; radius <= 96; radius += 6) {
        for (let dz = -radius; dz <= radius; dz += 6) for (let dx = -radius; dx <= radius; dx += 6) {
          const x = 8 + dx, z = 8 + dz;
          const col = this.world.column(x, z);
          if (col.h > SEA + 1 && col.h < HEIGHT - 12 && col.surface !== B.SAND) {
            const y = this.world.surfaceY(x, z) + .02;
            const p = { x: x + .5, y, z: z + .5 };
            if (!this.collidesAt(p.x, p.y, p.z, .29, 1.8)) return p;
          }
        }
      }
      return { x: 8.5, y: this.world.surfaceY(8, 8) + 3, z: 8.5 };
    }
    spawnPlayer(first) {
      const saved = first && this.savedPlayer;
      let p = saved && Number.isFinite(saved.x) ? saved : this.spawnPoint();
      if (saved && Number.isFinite(saved.yaw)) { this.yaw = saved.yaw; this.pitch = saved.pitch || 0; }
      if (saved && saved.flying != null) this.player.flying = !!saved.flying && this.creative;
      if (this.collidesAt(p.x, p.y, p.z, .29, 1.8) || (saved && p.y <= 0)) p = this.spawnPoint();
      this.player.x = p.x; this.player.z = p.z;
      this.player.y = Math.max(p.y, this.world.surfaceY(Math.floor(p.x), Math.floor(p.z)) + .02);
      this.player.vx = this.player.vy = this.player.vz = 0;
      this.player.onGround = false;
      this.dead = false;
    }
    respawn() {
      const p = this.spawnPoint();
      this.player.x = p.x; this.player.y = p.y; this.player.z = p.z;
      this.player.vx = this.player.vy = this.player.vz = 0;
      this.player.flying = this.creative;
      this.health = this.maxHealth; this.hunger = 20; this.saturation = 5;
      this.hurtFlash = 0; this.dead = false;
      this.setScreen(null);
      this.requestLock();
    }

    lookDir() {
      return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    }
    raycastBlock() {
      const origin = this.camera.position;
      const dir = this.lookDir();
      const ox = origin.x, oy = origin.y, oz = origin.z;
      let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
      const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
      const dx = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
      const dy = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
      const dz = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);
      let tx = sx > 0 ? (x + 1 - ox) * dx : ox === x ? 0 : (ox - x) * dx;
      let ty = sy > 0 ? (y + 1 - oy) * dy : oy === y ? 0 : (oy - y) * dy;
      let tz = sz > 0 ? (z + 1 - oz) * dz : oz === z ? 0 : (oz - z) * dz;
      if (sx < 0 && ox === x) tx = dx;
      if (sy < 0 && oy === y) ty = dy;
      if (sz < 0 && oz === z) tz = dz;
      if (sx === 0) tx = Infinity;
      if (sy === 0) ty = Infinity;
      if (sz === 0) tz = Infinity;
      let normal = [0, 0, 0], distance = 0;
      for (let i = 0; i < 120 && distance <= REACH + 1; i++) {
        const id = this.world.get(x, y, z);
        if (id && id !== B.WATER && distance > .00001) return { x, y, z, id, normal, distance };
        if (tx < ty && tx < tz) { x += sx; distance = tx; tx += dx; normal = [-sx, 0, 0]; }
        else if (ty < tz) { y += sy; distance = ty; ty += dy; normal = [0, -sy, 0]; }
        else { z += sz; distance = tz; tz += dz; normal = [0, 0, -sz]; }
        if (distance > REACH + 1) break;
      }
      return null;
    }
    raycastMob() {
      const origin = this.camera.position, dir = this.lookDir();
      let best = null;
      for (const mob of this.mobs) {
        if (mob.dead) continue;
        const def = MOB_DEFS[mob.type];
        const hw = Math.max(def.w, def.len) * .42, hh = def.h * .95;
        const cx = mob.x, cy = mob.y + hh / 2, cz = mob.z;
        let tmin = 0, tmax = 4.8;
        let hit = true;
        const mins = [cx - hw, cy - hh / 2, cz - hw], maxs = [cx + hw, cy + hh / 2, cz + hw];
        const o = [origin.x, origin.y, origin.z], d = [dir.x, dir.y, dir.z];
        for (let a = 0; a < 3 && hit; a++) {
          if (Math.abs(d[a]) < 1e-8) {
            if (o[a] < mins[a] || o[a] > maxs[a]) hit = false;
          } else {
            let t1 = (mins[a] - o[a]) / d[a], t2 = (maxs[a] - o[a]) / d[a];
            if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
            tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
            if (tmin > tmax) hit = false;
          }
        }
        if (hit && tmin >= 0 && tmin <= 4.8 && (!best || tmin < best.distance)) best = { mob, distance: tmin };
      }
      return best;
    }

    selectSlot(i) {
      this.slot = mod(i, 9);
      this.rebuildHeld();
      this.slotNameTimer = 1.6;
      this.opts.onInventory?.();
    }
    getHeldItem() {
      const s = this.inventory[this.slot];
      return s ? ITEMS[s.id] : null;
    }
    getHeldStack() { return this.inventory[this.slot]; }
    countItem(id) {
      let n = 0;
      this.inventory.forEach(s => { if (s && s.id === id) n += s.count; });
      return n;
    }
    addItem(id, count) {
      if (!ITEMS[id] || count <= 0) return 0;
      const toolItem = ITEMS[id].tool;
      const max = toolItem ? toolItem.durability : (ITEMS[id].stack || 64);
      let left = count;
      if (!toolItem) {
        for (let i = 0; i < 36 && left > 0; i++) {
          const s = this.inventory[i];
          if (s && s.id === id && s.count < max) {
            const add = Math.min(max - s.count, left);
            s.count += add; left -= add;
          }
        }
      } else if (left > max) left = max;
      for (let i = 0; i < 36 && left > 0; i++) {
        if (!this.inventory[i]) {
          const add = Math.min(max, left);
          this.inventory[i] = { id, count: add }; left -= add;
        }
      }
      if (left !== count) { this.rebuildHeld(); this.opts.onInventory?.(); }
      return left;
    }
    removeItem(id, count) {
      let left = count;
      for (let i = 35; i >= 0 && left > 0; i--) {
        const s = this.inventory[i];
        if (s && s.id === id) {
          const take = Math.min(s.count, left);
          s.count -= take; left -= take;
          if (s.count <= 0) this.inventory[i] = null;
        }
      }
      if (left !== count) { this.rebuildHeld(); this.opts.onInventory?.(); }
      return count - left;
    }
    consumeTool(amount) {
      if (this.creative) return;
      const s = this.inventory[this.slot];
      if (!s || !ITEMS[s.id] || !ITEMS[s.id].tool) return;
      s.count--; // 工具不堆叠，count 即剩余耐久
      if (s.count <= 0) {
        this.inventory[this.slot] = null;
        this.audio.breakBlock('wood');
        this.note('工具已损坏');
      }
      this.rebuildHeld();
      this.opts.onInventory?.();
    }
    recipeIngredients(recipe) {
      const map = new Map();
      if (recipe.type === 'shapeless') {
        recipe.ingredients.forEach(id => map.set(id, (map.get(id) || 0) + 1));
      } else {
        recipe.pattern.forEach(row => [...row].forEach(ch => {
          if (ch === ' ') return;
          const id = recipe.key[ch];
          map.set(id, (map.get(id) || 0) + 1);
        }));
      }
      return map;
    }
    craftRecipe(recipe) {
      const need = this.recipeIngredients(recipe);
      for (const [id, n] of need) if (this.countItem(id) < n) return false;
      for (const [id, n] of need) this.removeItem(id, n);
      const left = this.addItem(recipe.result.id, recipe.result.count);
      if (left > 0) this.spawnDrop(recipe.result.id, left, this.player.x, this.player.y + 1, this.player.z, 0, 2, 0, 1.2);
      this.audio.craft();
      this.opts.onInventory?.();
      return true;
    }
    note(text) { this.opts.onNote?.(text); }

    startSwing() { this.swing = 0; this.swingActive = true; }
    getFurnace(x, y, z) {
      const k = key3(x, y, z);
      let st = this.furnaces.get(k);
      if (!st) { st = { input: null, fuel: null, output: null, burn: 0, burnMax: 0, cook: 0 }; this.furnaces.set(k, st); }
      return st;
    }
    canSmeltFurnace(st) {
      if (!st.input || !st.input.count) return false;
      const outId = SMELT[st.input.id];
      if (!outId) return false;
      if (!st.output) return true;
      return st.output.id === outId && st.output.count < 64;
    }
    updateFurnaces(dt) {
      for (const st of this.furnaces.values()) {
        if (st.burn > 0) {
          st.burn -= dt;
          if (st.burn <= 0) {
            st.burn = 0;
            if (this.canSmeltFurnace(st) && st.fuel && st.fuel.count > 0 && FUELS[st.fuel.id]) {
              st.burnMax = FUELS[st.fuel.id];
              st.burn = st.burnMax;
              st.fuel.count--;
              if (st.fuel.count <= 0) st.fuel = null;
            }
          }
        } else if (this.canSmeltFurnace(st) && st.fuel && st.fuel.count > 0 && FUELS[st.fuel.id]) {
          st.burnMax = FUELS[st.fuel.id];
          st.burn = st.burnMax;
          st.fuel.count--;
          if (st.fuel.count <= 0) st.fuel = null;
        }
        if (st.burn > 0 && this.canSmeltFurnace(st)) {
          st.cook += dt;
          if (st.cook >= 8) {
            st.cook = 0;
            const outId = SMELT[st.input.id];
            if (!st.output) st.output = { id: outId, count: 1 };
            else st.output.count++;
            st.input.count--;
            if (st.input.count <= 0) st.input = null;
          }
        } else if (st.cook > 0) {
          st.cook = Math.max(0, st.cook - dt * 2);
        }
      }
    }

    getDropsFor(id, heldTool) {
      const type = TYPES[id];
      if (!type || type.hardness < 0) return [];
      if (type.drops) return type.drops() || [];
      if (!type.drop) return [];
      if (type.minTier != null) {
        if (!heldTool || !heldTool.tool || heldTool.tool.kind !== type.tool || heldTool.tool.tier < type.minTier) return [];
      }
      return [{ id: type.drop, count: 1 }];
    }

    spawnParticles(x, y, z, color, count, spread, life, gravity) {
      if (!this.particleGeo) this.particleGeo = new THREE.BoxGeometry(1, 1, 1);
      if (!this.particleMats) this.particleMats = new Map();
      let mat = this.particleMats.get(color);
      if (!mat) { mat = new THREE.MeshBasicMaterial({ color }); this.particleMats.set(color, mat); }
      const sp = spread == null ? .5 : spread;
      const lf = life == null ? .65 : life;
      for (let i = 0; i < count && this.particles.length < 320; i++) {
        const m = new THREE.Mesh(this.particleGeo, mat);
        const size = .06 + Math.random() * .08;
        m.scale.set(size, size, size);
        m.position.set(x + (Math.random() - .5) * sp, y + (Math.random() - .5) * sp, z + (Math.random() - .5) * sp);
        this.scene.add(m);
        this.particles.push({
          mesh: m, vx: (Math.random() - .5) * 3.2, vy: Math.random() * 3.2 + .6, vz: (Math.random() - .5) * 3.2,
          life: lf * (.7 + Math.random() * .6), maxLife: lf, gravity: gravity == null ? 14 : gravity, base: size
        });
      }
    }
    spawnBlockParticles(x, y, z, id, count) {
      const type = TYPES[id];
      const col = type ? type.color : '#8a8a8a';
      this.spawnParticles(x + .5, y + .5, z + .5, col, count || 14, .75, .7, 15);
    }

    spawnDrop(id, count, x, y, z, vx, vy, vz, pickupDelay) {
      if (!ITEMS[id] || count <= 0) return;
      let tex = this.itemDropTex.get(id);
      if (!tex) { tex = makeIconTexture(id); this.itemDropTex.set(id, tex); }
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: .3, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(.38, .38, 1);
      sprite.position.set(x, y, z);
      this.scene.add(sprite);
      this.drops.push({ id, count, x, y, z, vx: vx || 0, vy: vy || 0, vz: vz || 0, age: 0, pickupDelay: pickupDelay == null ? .35 : pickupDelay, sprite, resting: false });
      if (this.drops.length > 120) this.removeDrop(0);
    }
    removeDrop(i) {
      const d = this.drops[i]; if (!d) return;
      this.scene.remove(d.sprite);
      d.sprite.material.dispose();
      this.drops.splice(i, 1);
    }
    updateDrops(dt) {
      const px = this.player.x, py = this.player.y + .9, pz = this.player.z;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.age += dt;
        if (!d.resting) {
          d.vy -= 16 * dt;
          d.x += d.vx * dt; d.z += d.vz * dt;
          d.y += d.vy * dt;
          const top = this.world.columnTopBlock(Math.floor(d.x), Math.floor(d.z));
          const floorY = top ? top.y + 1 + .28 : SEA + .5;
          if (d.y <= floorY) { d.y = floorY; d.vy = 0; d.resting = true; }
          d.vx *= Math.pow(.12, dt); d.vz *= Math.pow(.12, dt);
        }
        const dist = Math.hypot(d.x - px, d.y - py, d.z - pz);
        if (d.age > d.pickupDelay && dist < 4.5) {
          const pull = Math.min(1, dt * 9);
          d.x += (px - d.x) * pull;
          if (!d.resting) d.y += (py - .4 - d.y) * pull;
          d.z += (pz - d.z) * pull;
        }
        d.sprite.position.set(d.x, d.y + Math.sin(d.age * 3.2 + i) * .06, d.z);
        const near = dist < 1.6 || (Math.hypot(d.x - px, d.z - pz) < .95 && Math.abs(d.y - (py - .4)) < 2.2);
        if (d.age > d.pickupDelay && near) {
          const left = this.addItem(d.id, d.count);
          if (left <= 0) { this.audio.pop(); this.removeDrop(i); continue; }
          d.count = left;
        }
        if (d.age > 300) this.removeDrop(i);
      }
    }
    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.scene.remove(p.mesh); this.particles.splice(i, 1); continue; }
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 5; p.mesh.rotation.z += dt * 4;
        const k = clamp(p.life / p.maxLife, 0, 1);
        p.mesh.scale.setScalar(p.base * k);
      }
    }

    spawnMob(type, x, z) {
      const def = MOB_DEFS[type];
      if (!def) return null;
      const bx = Math.floor(x), bz = Math.floor(z);
      const top = this.world.columnTopBlock(bx, bz);
      if (!top || !isSolidId(top.id)) return null;
      const y = top.y + 1;
      if (y >= HEIGHT - 3) return null;
      const b1 = this.world.get(bx, y, bz), b2 = this.world.get(bx, y + 1, bz);
      if (b1 && b1 !== B.TALL_GRASS && b1 !== B.POPPY && b1 !== B.DANDELION) return null;
      if (b2) return null;
      if (top.id === B.CACTUS) return null;
      if (type !== 'spider' && top.id === B.WATER) return null;
      let model;
      try { model = buildMobModel(type); } catch (_) { return null; }
      model.group.position.set(x + .5, y, z + .5);
      const yaw = Math.random() * Math.PI * 2;
      model.group.rotation.y = yaw;
      this.scene.add(model.group);
      const mob = {
        type, x: x + .5, y, z: z + .5, vx: 0, vy: 0, vz: 0, yaw,
        health: def.health, maxHealth: def.health, group: model.group, parts: model.parts, faceTex: model.faceTex,
        onGround: false, hurtTimer: 0, attackCool: 0, fuse: 0, age: 0, burn: 0, walkPhase: Math.random() * 6,
        wanderTimer: 1 + Math.random() * 4, wanderYaw: yaw, walking: Math.random() > .35, dead: false, panic: 0
      };
      this.mobs.push(mob);
      return mob;
    }
    removeMob(i) {
      const m = this.mobs[i]; if (!m) return;
      this.scene.remove(m.group);
      m.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      if (m.faceTex) m.faceTex.dispose();
      this.mobs.splice(i, 1);
    }
    damageMob(mob, amount, knockX, knockZ) {
      if (!mob || mob.dead) return;
      mob.health -= amount;
      mob.hurtTimer = .26;
      mob.panic = 4.5;
      if (knockX || knockZ) { mob.vx += knockX * 5; mob.vz += knockZ * 5; mob.vy = Math.max(mob.vy, 3.2); }
      if (mob.health <= 0) {
        mob.dead = true;
        const def = MOB_DEFS[mob.type];
        def.drops.forEach(([id, lo, hi]) => {
          const n = lo + Math.floor(Math.random() * (hi - lo + 1));
          if (n > 0) this.spawnDrop(id, n, mob.x, mob.y + .8, mob.z, (Math.random() - .5) * 1.6, 2, (Math.random() - .5) * 1.6, .5);
        });
        this.addXp(2 + Math.floor(Math.random() * 4));
        this.spawnParticles(mob.x, mob.y + .6, mob.z, '#b8b0a0', 8, .5, .6, 10);
        const idx = this.mobs.indexOf(mob);
        if (idx >= 0) this.removeMob(idx);
      }
    }
    explodeAt(x, y, z, power) {
      this.audio.explode();
      this.spawnParticles(x, y + .4, z, '#d8d8d8', 26, power * 1.4, .9, 8);
      this.spawnParticles(x, y + .4, z, '#ffb84d', 14, power, .55, 5);
      const R = Math.ceil(power);
      for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy + dz * dz > power * power) continue;
        const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz;
        if (by <= 0) continue;
        const id = this.world.get(bx, by, bz);
        if (!id || id === B.BEDROCK || id === B.WATER) continue;
        const t = TYPES[id];
        if (!t || t.hardness < 0) continue;
        this.world.set(bx, by, bz, 0);
        this.markDirty(bx, bz);
        if (Math.random() < .35) this.spawnBlockParticles(bx, by, bz, id, 3);
      }
      const dx = this.player.x - x, dy = this.player.y + .9 - y, dz = this.player.z - z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < power * 2.2) {
        const dmg = Math.max(1, Math.round((1 - dist / (power * 2.2)) * 16));
        this.damage(dmg);
        this.player.vx += (dx / (dist || 1)) * 6; this.player.vz += (dz / (dist || 1)) * 6; this.player.vy += 4;
      }
      this.saveMetaThrottled();
    }
    updateMobs(dt) {
      if (this.peace) {
        for (let i = this.mobs.length - 1; i >= 0; i--) if (!MOB_DEFS[this.mobs[i].type].passive) this.removeMob(i);
      }
      this.spawnTimer += dt;
      if (this.spawnTimer > 2.2) {
        this.spawnTimer = 0;
        let passive = 0, hostile = 0;
        for (const m of this.mobs) { if (MOB_DEFS[m.type].passive) passive++; else hostile++; }
        const day = this.sunHeight > .08;
        if (day && passive < 9) this.trySpawnMob(true);
        if (!day && !this.peace && hostile < 10) this.trySpawnMob(false);
      }
      const px = this.player.x, py = this.player.y, pz = this.player.z;
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const mob = this.mobs[i];
        const def = MOB_DEFS[mob.type];
        mob.age += dt;
        mob.hurtTimer = Math.max(0, mob.hurtTimer - dt);
        mob.attackCool = Math.max(0, mob.attackCool - dt);
        mob.panic = Math.max(0, mob.panic - dt);
        const dx = px - mob.x, dz = pz - mob.z;
        const distP = Math.hypot(dx, dz);
        if (distP > 96) { this.removeMob(i); continue; }
        if (mob.age < .7) continue;
        // 白天燃烧
        if (!def.passive && this.sunHeight > .12 && !this.peace) {
          const top = this.world.columnTopBlock(Math.floor(mob.x), Math.floor(mob.z));
          const exposed = top && Math.floor(mob.y) >= top.y;
          if (exposed && mob.y > SEA) {
            mob.burn += dt;
            if (Math.random() < dt * 8) this.spawnParticles(mob.x, mob.y + 1.1, mob.z, Math.random() < .5 ? '#ff9a3c' : '#6a6a6a', 1, .2, .45, 2);
            if (mob.burn >= 1) { mob.burn = 0; this.damageMob(mob, 2); if (mob.dead) continue; }
          }
        }
        let speed = def.speed;
        let moveDir = null;
        if (def.passive) {
          if (mob.panic > 0 && distP < 16) {
            moveDir = Math.atan2(-dx, -dz); speed = def.speed * 1.7; mob.walking = true;
          } else {
            mob.wanderTimer -= dt;
            if (mob.wanderTimer <= 0) {
              mob.wanderTimer = 2.5 + Math.random() * 4.5;
              mob.walking = Math.random() > .35;
              mob.wanderYaw = Math.random() * Math.PI * 2;
            }
            if (mob.walking) moveDir = mob.wanderYaw;
          }
        } else {
          if (mob.type === 'creeper') {
            if (distP < 3.4 && distP > 0) {
              mob.fuse += dt;
              if (mob.fuse >= 1.45) {
                const ex = mob.x, ey = mob.y + .9, ez = mob.z;
                const idx = this.mobs.indexOf(mob);
                if (idx >= 0) this.removeMob(idx);
                this.explodeAt(ex, ey, ez, this.difficulty === '困难' ? 3.1 : this.difficulty === '简单' ? 2.2 : 2.6);
                continue;
              }
            } else if (mob.fuse > 0) mob.fuse = Math.max(0, mob.fuse - dt * 1.5);
          }
          if (distP < 30 && !this.dead) moveDir = Math.atan2(dx, dz);
          if (distP < 1.55 && mob.attackCool <= 0 && mob.type !== 'creeper') {
            mob.attackCool = 1.0;
            const dmg = this.difficulty === '简单' ? 1 : this.difficulty === '困难' ? 3 : 2;
            this.damage(dmg);
            this.player.vx += (dx / (distP || 1)) * 4; this.player.vz += (dz / (distP || 1)) * 4;
          }
        }
        // 物理与移动
        let ax = 0, az = 0;
        if (moveDir != null) {
          ax = Math.sin(moveDir); az = Math.cos(moveDir);
          if (mob.panic <= 0) mob.yaw = moveDir;
        }
        // 前方悬崖/水面检查（被动生物）
        if (def.passive && mob.walking && mob.onGround) {
          const aheadX = mob.x + ax * .8, aheadZ = mob.z + az * .8;
          if (!this.hasGroundBelow(aheadX, aheadZ, mob.y) || this.world.get(Math.floor(aheadX), Math.floor(mob.y + .2), Math.floor(aheadZ)) === B.WATER) {
            mob.wanderYaw = mob.wanderYaw + Math.PI * (.6 + Math.random() * .8);
            mob.wanderTimer = 1.2;
            ax = Math.sin(mob.wanderYaw); az = Math.cos(mob.wanderYaw);
          }
        }
        const inWater = this.world.get(Math.floor(mob.x), Math.floor(mob.y + .2), Math.floor(mob.z)) === B.WATER;
        if (inWater) {
          mob.vy += 9 * dt; mob.vy = Math.min(mob.vy, 1.4);
          ax *= .55; az *= .55;
        } else {
          mob.vy = Math.max(-26, mob.vy - 26 * dt);
        }
        const targetVx = ax * speed, targetVz = az * speed;
        const accel = mob.onGround ? 12 : 4;
        mob.vx += (targetVx - mob.vx) * Math.min(1, accel * dt);
        mob.vz += (targetVz - mob.vz) * Math.min(1, accel * dt);
        const w = def.w / 2;
        const moveAxis = (axis, delta) => {
          if (!delta) return;
          const old = mob[axis];
          mob[axis] += delta;
          if (this.collidesAt(mob.x, mob.y, mob.z, w, def.h)) {
            mob[axis] = old;
            if (axis === 'y') { if (delta < 0) mob.onGround = true; mob.vy = 0; }
            else if (mob.onGround) { mob.vy = 6.8; mob.vx *= .3; mob.vz *= .3; }
          } else if (axis === 'y') {
            if (delta < 0) mob.onGround = false;
          }
        };
        moveAxis('x', mob.vx * dt);
        moveAxis('z', mob.vz * dt);
        moveAxis('y', mob.vy * dt);
        const belowId = this.world.get(Math.floor(mob.x), Math.floor(mob.y - .08), Math.floor(mob.z));
        if (!mob.onGround && isSolidId(belowId) && mob.vy <= 0) mob.onGround = true;
        // 模型与动画
        mob.group.position.set(mob.x, mob.y + (mob.hurtTimer > 0 ? Math.sin(mob.hurtTimer * 80) * .03 : 0), mob.z);
        mob.group.rotation.y = mob.yaw;
        const moving = Math.hypot(mob.vx, mob.vz) > .3;
        mob.walkPhase += dt * (moving ? 7.5 * speed : 0);
        const swing = moving ? Math.sin(mob.walkPhase) * .55 : 0;
        mob.parts.legs.forEach((leg, li) => {
          leg.rotation.x = (li % 2 === 0 ? swing : -swing) * (li < 2 ? 1 : -1);
        });
        if (mob.type === 'creeper' && mob.fuse > 0) {
          const s = 1 + Math.min(.25, mob.fuse * .18);
          mob.group.scale.setScalar(s);
        }
        if (mob.hurtTimer > 0) {
          if (!mob.flashOn) { mob.flashOn = true; mob.parts.head.material?.forEach?.(m => { m.emissive?.setHex?.(0x662222); }); }
        } else if (mob.flashOn) {
          mob.flashOn = false;
          mob.parts.head.material?.forEach?.(m => m.emissive?.setHex?.(0x000000));
        }
      }
    }
    trySpawnMob(passive) {
      const types = passive ? ['pig', 'cow', 'sheep', 'chicken'] : ['zombie', 'creeper', 'spider'];
      const type = types[Math.floor(Math.random() * types.length)];
      for (let attempt = 0; attempt < 8; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = passive ? 14 + Math.random() * 24 : 18 + Math.random() * 26;
        const x = this.player.x + Math.cos(ang) * dist, z = this.player.z + Math.sin(ang) * dist;
        const bx = Math.floor(x), bz = Math.floor(z);
        // 确保该列区块已有数据（会按需生成）
        const top = this.world.columnTopBlock(bx, bz);
        if (!top || !isSolidId(top.id)) continue;
        if (passive) {
          const bi = this.world.biomeAt(bx, bz);
          if (bi.key === 'ocean') continue;
        }
        const mob = this.spawnMob(type, bx, bz);
        if (mob) return mob;
      }
      return null;
    }

    movePlayerAxis(axis, amount) {
      if (!amount) return;
      const p = this.player;
      const steps = Math.max(1, Math.ceil(Math.abs(amount) / .2));
      const d = amount / steps;
      for (let i = 0; i < steps; i++) {
        const old = p[axis];
        p[axis] += d;
        if (this.collidesAt(p.x, p.y, p.z, .29, 1.8)) {
          p[axis] = old;
          if (axis === 'y') { if (d < 0) p.onGround = true; p.vy = 0; }
          else p[axis === 'x' ? 'vx' : 'vz'] = 0;
          break;
        }
      }
    }
    addXp(n) {
      this.xp += n;
      const level = Math.floor(this.xp / 10);
      if (level > this.level) { this.level = level; this.audio.levelUp(); }
      this.xpProgress = (this.xp % 10) / 10;
      this.opts.onVitals?.();
    }
    damage(amount) {
      if (this.dead || this.creative || this.invuln > 0 || amount <= 0) return;
      this.invuln = .5;
      this.health = Math.max(0, this.health - amount);
      this.hurtFlash = 1;
      this.audio.hurt();
      this.opts.onVitals?.();
      if (this.health <= 0) this.die();
    }
    die() {
      if (this.dead) return;
      this.dead = true;
      this.mining = false; this.eating = false; this.secondaryHeld = false;
      for (let i = 0; i < this.inventory.length; i++) {
        const s = this.inventory[i];
        if (!s) continue;
        this.spawnDrop(s.id, s.count, this.player.x, this.player.y + 1.1, this.player.z, (Math.random() - .5) * 3.5, 2.5 + Math.random() * 1.5, (Math.random() - .5) * 3.5, 1.1);
        this.inventory[i] = null;
      }
      this.rebuildHeld();
      this.opts.onInventory?.();
      this.setScreen('death');
      this.save();
    }
    finishEat() {
      const s = this.inventory[this.slot];
      const item = s ? ITEMS[s.id] : null;
      if (!item || !item.food) return;
      if (this.hunger >= 20) { this.note('现在还不饿'); return; }
      this.hunger = Math.min(20, this.hunger + item.food.hunger);
      this.saturation = Math.min(20, this.saturation + (item.food.sat || 0));
      if (!this.creative) {
        s.count--;
        if (s.count <= 0) this.inventory[this.slot] = null;
      }
      this.audio.eat();
      this.startSwing();
      this.rebuildHeld();
      this.opts.onInventory?.(); this.opts.onVitals?.();
    }
    dropSelected(full) {
      const s = this.inventory[this.slot];
      if (!s) return;
      const n = full ? s.count : 1;
      const dir = this.lookDir();
      this.spawnDrop(s.id, n, this.player.x + dir.x * .6, this.player.y + 1.4, this.player.z + dir.z * .6, dir.x * 4, dir.y * 4 + 1.5, dir.z * 4, 1.1);
      s.count -= n;
      if (s.count <= 0) this.inventory[this.slot] = null;
      this.rebuildHeld();
      this.opts.onInventory?.();
    }
    attackMob(mob) {
      if (this.attackCool > 0) return false;
      this.attackCool = .36;
      const held = this.getHeldItem();
      let dmg = 1;
      if (held && held.tool) dmg = held.tool.damage;
      else if (held && held.tool === undefined && held.place) dmg = 1;
      if (this.difficulty === '简单') dmg = Math.max(1, dmg - 1);
      if (this.difficulty === '困难') dmg = dmg + 1;
      const dx = mob.x - this.player.x, dz = mob.z - this.player.z;
      const len = Math.hypot(dx, dz) || 1;
      this.damageMob(mob, dmg, dx / len, dz / len);
      this.audio.noise(.08, 320, 1.1, .11, 'lowpass');
      if (held && held.tool) this.consumeTool(1);
      this.startSwing();
      return true;
    }
    breakTarget(hit) {
      if (!hit) return;
      const type = TYPES[hit.id];
      if (!type || hit.id === B.BEDROCK || type.hardness < 0) { this.note('基岩无法破坏'); return; }
      const held = this.getHeldItem();
      const drops = this.creative ? [] : this.getDropsFor(hit.id, held);
      this.world.set(hit.x, hit.y, hit.z, 0);
      this.markDirty(hit.x, hit.z);
      this.broken++;
      this.spawnBlockParticles(hit.x, hit.y, hit.z, hit.id, 14);
      this.audio.breakBlock(type.sound);
      if (hit.id === B.COAL_ORE || hit.id === B.IRON_ORE || hit.id === B.GOLD_ORE || hit.id === B.DIAMOND_ORE) this.addXp(2 + Math.floor(Math.random() * 3));
      if (drops.length) {
        // 地下/洞穴里挖掉的方块：掉落物直接出现在该列地面等待领取，不悬浮在挖开的位置
        const col = this.world.column(hit.x, hit.z);
        const deep = hit.y < col.h;
        const sy = deep ? Math.max(col.h + 1, col.h < SEA ? SEA + 1 : col.h + 1) : hit.y + .65;
        drops.forEach(d => this.spawnDrop(d.id, d.count, hit.x + .5, sy, hit.z + .5,
          deep ? 0 : (Math.random() - .5) * 1.8, deep ? 0 : 2.2, deep ? 0 : (Math.random() - .5) * 1.8, deep ? .2 : .4));
        if (held && held.tool) this.consumeTool(1);
      }
      this.opts.onAchievement?.('break');
      this.opts.onInventory?.();
    }
    intersectsPlayerBlock(bx, by, bz) {
      const p = this.player, r = .3, h = 1.8;
      return bx + 1 > p.x - r && bx < p.x + r && bz + 1 > p.z - r && bz < p.z + r && by + 1 > p.y && by < p.y + h;
    }
    placeBlock() {
      const hit = this.raycastBlock();
      if (!hit) return;
      const s = this.inventory[this.slot];
      if (!s) return;
      const item = ITEMS[s.id];
      if (!item || item.place == null) return;
      let px = hit.x, py = hit.y, pz = hit.z;
      const hitType = TYPES[hit.id];
      if (!(hitType && hitType.plant)) { px += hit.normal[0]; py += hit.normal[1]; pz += hit.normal[2]; }
      if (py <= 0 || py >= HEIGHT) return;
      const cur = this.world.get(px, py, pz);
      if (cur && cur !== B.WATER && !(TYPES[cur] && TYPES[cur].plant)) return;
      if (this.intersectsPlayerBlock(px, py, pz)) { this.note('不能把方块放在自己身体里'); return; }
      if (!this.world.set(px, py, pz, item.place)) return;
      if (!this.creative) {
        s.count--;
        if (s.count <= 0) this.inventory[this.slot] = null;
      }
      this.placed++;
      this.markDirty(px, pz);
      this.audio.place(TYPES[item.place].sound);
      this.startSwing();
      this.rebuildHeld();
      this.opts.onInventory?.();
      this.opts.onAchievement?.('place');
    }
    primaryDown() {
      if (this.screen !== null || this.dead) return;
      const blockHit = this.raycastBlock();
      const mobHit = this.raycastMob();
      if (mobHit && (!blockHit || mobHit.distance < blockHit.distance)) {
        if (this.attackMob(mobHit.mob)) return;
      }
      this.mining = true;
      if (this.creative) {
        this.creativeBreakCool = .06;
        const hit = this.raycastBlock();
        if (hit && hit.id !== B.BEDROCK) { this.breakTarget(hit); this.creativeBreakCool = .24; }
      }
    }
    primaryUp() { this.mining = false; this.mineProgress = 0; this.mineKey = ''; if (this.crackMesh) this.crackMesh.visible = false; }
    secondaryDown() {
      if (this.screen !== null || this.dead) return;
      this.secondaryHeld = true;
      const hit = this.raycastBlock();
      const held = this.getHeldItem();
      const sneak = this.keys.ShiftLeft || this.keys.ShiftRight;
      if (hit && TYPES[hit.id] && TYPES[hit.id].interactive && !sneak) {
        if (TYPES[hit.id].interactive === 'crafting') { this.openInventory(true); return; }
        if (TYPES[hit.id].interactive === 'furnace') { this.openFurnace(hit.x, hit.y, hit.z); return; }
        if (TYPES[hit.id].interactive === 'bed') { this.sleepInBed(hit); return; }
      }
      if (held && held.food) {
        if (this.hunger >= 20) { this.note('现在还不饿'); return; }
        this.eating = true; this.eatTimer = 0;
        return;
      }
      this.placeBlock();
    }
    secondaryUp() { this.secondaryHeld = false; if (this.eating) { this.eating = false; this.eatTimer = 0; } }

    updateMining(dt) {
      if (this.screen !== null || this.dead || !this.mining) {
        if (this.crackMesh) this.crackMesh.visible = false;
        return;
      }
      if (this.creative) {
        this.creativeBreakCool = Math.max(0, (this.creativeBreakCool || 0) - dt);
        if (this.creativeBreakCool <= 0) {
          const hit = this.raycastBlock();
          if (hit && hit.id !== B.BEDROCK) { this.breakTarget(hit); this.creativeBreakCool = .24; }
        }
        if (this.crackMesh) this.crackMesh.visible = false;
        return;
      }
      const hit = this.raycastBlock();
      if (!hit) { this.mineProgress = 0; this.mineKey = ''; if (this.crackMesh) this.crackMesh.visible = false; return; }
      const key = key3(hit.x, hit.y, hit.z);
      if (key !== this.mineKey) { this.mineKey = key; this.mineProgress = 0; this.digTimer = 0; }
      const type = TYPES[hit.id];
      if (!type || type.hardness < 0) { if (this.crackMesh) this.crackMesh.visible = false; return; }
      const held = this.getHeldItem();
      const canHarvest = type.minTier == null || (held && held.tool && held.tool.kind === type.tool && held.tool.tier >= type.minTier);
      let speed = 1;
      if (held && held.tool) speed = (type.tool && held.tool.kind === type.tool) ? held.tool.speed : 1.15;
      const breakTime = Math.max(.05, type.hardness * (canHarvest ? 1.5 : 5) / speed);
      this.mineProgress += dt / breakTime;
      this.digTimer -= dt;
      if (this.digTimer <= 0) { this.digTimer = .24; this.audio.dig(type.sound); this.startSwing(); }
      if (this.mineProgress >= 1) {
        this.breakTarget(hit);
        this.mineProgress = 0; this.mineKey = '';
        if (this.crackMesh) this.crackMesh.visible = false;
        return;
      }
      const stage = Math.min(9, Math.floor(this.mineProgress * 10));
      this.crackMat.map = this.crackTextures[stage];
      this.crackMat.needsUpdate = true;
      this.crackMesh.position.set(hit.x + .5, hit.y + .5, hit.z + .5);
      this.crackMesh.visible = true;
    }

    updatePlayer(dt) {
      const p = this.player, keys = this.keys;
      this.invuln = Math.max(0, this.invuln - dt);
      this.attackCool = Math.max(0, this.attackCool - dt);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.6);
      if (this.dead) return;
      const bx = Math.floor(p.x), bz = Math.floor(p.z);
      const feetId = this.world.get(bx, Math.floor(p.y + .1), bz);
      const midId = this.world.get(bx, Math.floor(p.y + 1), bz);
      const eyeId = this.world.get(bx, Math.floor(p.y + 1.62), bz);
      this.inWater = feetId === B.WATER || midId === B.WATER;
      this.underwater = eyeId === B.WATER;
      if (!this.creative) p.flying = false;
      const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - this.touchMove.y;
      const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + this.touchMove.x;
      const len = Math.hypot(forward, strafe);
      const f = len > 1 ? forward / len : forward, s = len > 1 ? strafe / len : strafe;
      const moving = len > .04;
      const flying = p.flying;
      const sneakHeld = !!(keys.ShiftLeft || keys.ShiftRight);
      this.sneaking = sneakHeld && !flying && !this.inWater;
      // 冲刺：Ctrl 或双击 W
      if (keys.ControlLeft || keys.ControlRight || this.sprintLatch) {
        if (moving && forward > .1 && this.hunger > 6) this.sprinting = true;
      }
      if (!moving || forward <= .1 || this.hunger <= 6 || this.sneaking || this.inWater) this.sprinting = false;
      let speed = flying ? 10.5 : this.sneaking ? 1.35 : this.sprinting ? 5.612 : 4.317;
      if (this.inWater) speed = this.sprinting ? 3.4 : 2.6;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const vx = (-sin * f + cos * s) * speed;
      const vz = (-cos * f - sin * s) * speed;
      const accel = flying ? 8 : p.onGround ? 16 : this.inWater ? 6 : 4;
      p.vx += (vx - p.vx) * Math.min(1, accel * dt);
      p.vz += (vz - p.vz) * Math.min(1, accel * dt);
      const jumpHeld = !!(keys.Space || this.touchJump);
      const jumpWanted = jumpHeld || this.jumpRequested;
      if (flying) {
        const up = jumpHeld ? 1 : 0, down = sneakHeld || this.touchDown ? 1 : 0;
        p.vy += ((up - down) * 6.2 - p.vy) * Math.min(1, 12 * dt);
        p.fallMax = null;
      } else if (this.inWater) {
        p.vy -= 8 * dt;
        if (jumpHeld) p.vy += 26 * dt;
        p.vy = clamp(p.vy, -4, 3.2);
        // 浅水（脚在水中、身体露出水面）时可以像岸上一样起跳离开水面
        if (jumpWanted && p.onGround && midId !== B.WATER) { p.vy = 7.4; p.onGround = false; }
        p.fallMax = null;
      } else {
        p.vy = Math.max(-42, p.vy - 28 * dt);
        if (jumpWanted && p.onGround) { p.vy = 8.4; p.onGround = false; }
      }
      const prevX = p.x, prevZ = p.z;
      const wasGround = p.onGround;
      let dx = p.vx * dt, dz = p.vz * dt;
      if (this.sneaking && p.onGround) {
        if (dx && !this.hasGroundBelow(p.x + dx, p.z, p.y)) { dx = 0; p.vx = 0; }
        if (dz && !this.hasGroundBelow(p.x, p.z + dz, p.y)) { dz = 0; p.vz = 0; }
      }
      this.movePlayerAxis('x', dx);
      this.movePlayerAxis('z', dz);
      p.onGround = false;
      this.movePlayerAxis('y', p.vy * dt);
      if (!flying) {
        const belowId = this.world.get(Math.floor(p.x), Math.floor(p.y - .08), Math.floor(p.z));
        if (isSolidId(belowId) && p.vy <= 0) p.onGround = true;
      }
      // 每帧消费一次跳跃请求：低帧率下快速点按空格 / 跳跃键也不会丢失
      this.jumpRequested = false;
      if (!flying && !p.flying && !this.inWater) {
        if (!p.onGround) { if (p.fallMax == null || p.y > p.fallMax) p.fallMax = p.y; }
        else {
          if (!wasGround && p.fallMax != null) {
            const fall = p.fallMax - p.y;
            if (fall > 3.25 && !this.creative) {
              const dmg = Math.floor(fall - 3);
              if (dmg > 0) this.damage(dmg);
            }
          }
          p.fallMax = null;
        }
      } else p.fallMax = null;
      if (p.y < -16 && !this.dead) { p.y = SEA + 8; p.vy = 0; this.damage(4); }
      // 饥饿与恢复
      if (!this.creative && !this.dead) {
        if (this.sprinting && moving) this.hunger = Math.max(0, this.hunger - dt * .26);
        else this.hunger = Math.max(0, this.hunger - dt * .008);
        if (this.hunger >= 18 && this.health < 20) {
          this.regenTimer += dt;
          if (this.regenTimer > 2.4) {
            this.regenTimer = 0;
            this.health = Math.min(20, this.health + 1);
            this.hunger = Math.max(0, this.hunger - .3);
            this.opts.onVitals?.();
          }
        } else if (this.hunger < 18) this.regenTimer = 0;
        if (this.peace && this.health < 20) {
          this.peaceRegen = (this.peaceRegen || 0) + dt;
          if (this.peaceRegen > 3.5) {
            this.peaceRegen = 0;
            this.health = Math.min(20, this.health + 1);
            this.opts.onVitals?.();
          }
        } else this.peaceRegen = 0;
        if (this.hunger <= 0) {
          this.starveTimer = (this.starveTimer || 0) + dt;
          if (this.starveTimer > 3.5 && this.difficulty !== '和平') { this.starveTimer = 0; this.damage(1); }
        } else this.starveTimer = 0;
      }
      // 进食
      if (this.eating) {
        if (this.secondaryHeld && !this.dead) {
          this.eatTimer += dt;
          if (this.eatTimer >= 1.2) { this.finishEat(); this.eating = false; }
        } else this.eating = false;
      }
      // 脚步声
      const moved = Math.hypot(p.x - prevX, p.z - prevZ);
      if (p.onGround && moved > .001) {
        this.stepDist += moved;
        if (this.stepDist > 1.9) {
          this.stepDist = 0;
          const id = this.world.get(Math.floor(p.x), Math.floor(p.y - .1), Math.floor(p.z));
          const t = TYPES[id];
          if (t) this.audio.step(t.sound);
          if (this.sprinting) this.spawnParticles(p.x, p.y + .05, p.z, '#cfc7b8', 1, .2, .3, 4);
        }
      }
      // 冲刺 FOV 与视角晃动在 updateCamera 中处理
    }

    updateCamera(dt) {
      const p = this.player;
      const moving = Math.hypot(p.vx, p.vz) > .6;
      const bob = p.onGround && moving ? Math.sin(performance.now() * .012) * .04 : 0;
      const eye = this.sneaking ? 1.45 : 1.62;
      this.camera.position.set(p.x, p.y + eye + bob, p.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      const targetFov = (this.fovBase || 70) + (this.sprinting ? 8 : 0) + (p.flying && moving ? 4 : 0);
      if (Math.abs(this.camera.fov - targetFov) > .05) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
        this.camera.updateProjectionMatrix();
      }
      if (this.handGroup) {
        const hs = p.onGround && moving ? Math.sin(performance.now() * .012) * .022 : 0;
        this.handGroup.position.x = this.handBaseX;
        this.handGroup.position.y = this.handBaseY + hs + (this.mining ? Math.sin(performance.now() * .03) * .01 : 0);
        if (this.swingActive) {
          this.swing += dt * 4.8;
          if (this.swing >= 1) { this.swing = 1; this.swingActive = false; }
          const t = Math.sin(this.swing * Math.PI);
          this.handGroup.rotation.x = -t * 1.15;
          this.handGroup.rotation.z = t * .35;
          this.handGroup.position.z = this.handBaseZ - t * .14;
        } else {
          this.handGroup.rotation.x = 0;
          this.handGroup.rotation.z = 0;
          this.handGroup.position.z = this.handBaseZ;
        }
      }
    }

    setScreen(screen) {
      if (this.screen === screen) return;
      this.screen = screen;
      if (screen !== null) {
        this.keys = Object.create(null);
        this.touchMove = { x: 0, y: 0 }; this.touchJump = false; this.touchDown = false;
        this.jumpRequested = false; this.sprintLatch = false;
        this.mining = false; this.secondaryHeld = false; this.eating = false;
        if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
        if (this.crackMesh) this.crackMesh.visible = false;
      }
      this.opts.onScreen?.(screen);
      this.opts.onInventory?.();
    }
    requestLock() {
      this.hasStarted = true;
      if (this.isTouch) return;
      try {
        const cv = this.renderer.domElement;
        const pr = cv.requestPointerLock?.();
        if (pr && pr.catch) pr.catch(() => { this.pointerLockUnavailable = true; this.note('当前环境使用鼠标拖动视角 · 左键挖掘、右键放置'); });
      } catch (_) { this.pointerLockUnavailable = true; }
    }
    start() {
      this.audio.ensure();
      this.setScreen(null);
      this.requestLock();
    }
    setPaused(v) {
      if (v) { if (this.screen === null) this.setScreen('pause'); }
      else if (this.screen === 'pause' || this.screen === 'start') this.start();
    }
    handleFocusLost() {
      this.keys = Object.create(null); this.touchMove = { x: 0, y: 0 }; this.touchJump = false; this.touchDown = false;
      this.jumpRequested = false; this.sprintLatch = false;
      if (this.screen === null) this.setScreen('pause');
    }
    openInventory(crafting) {
      if (this.dead) return;
      const size = crafting ? 9 : 4;
      if (!this.craftingGrid || this.craftingGrid.length !== size) this.craftingGrid = Array(size).fill(null);
      this.setScreen(crafting ? 'crafting' : 'inventory');
    }
    returnCraftingGrid() {
      if (!this.craftingGrid) return;
      for (let i = 0; i < this.craftingGrid.length; i++) {
        const s = this.craftingGrid[i]; if (!s) continue;
        const left = this.addItem(s.id, s.count);
        if (left > 0) this.spawnDrop(s.id, left, this.player.x, this.player.y + 1, this.player.z, 0, 2, 0, .6);
        this.craftingGrid[i] = null;
      }
      this.craftingGrid = null;
      this.opts.onInventory?.();
    }
    closeScreen() {
      const s = this.screen;
      if (s === 'inventory' || s === 'crafting') {
        this.returnCraftingGrid();
        this.setScreen(null);
        this.requestLock();
      } else if (s === 'furnace') {
        this.setScreen(null);
        this.requestLock();
      } else if (s === 'pause') {
        this.start();
      }
    }
    openFurnace(x, y, z) {
      this.furnacePos = { x, y, z };
      this.setScreen('furnace');
    }
    sleepInBed(hit) {
      if (this.sunHeight > .05) { this.note('只能在夜晚睡觉'); return; }
      this.setTime(.02);
      this.bedSpawn = { x: hit.x + .5, y: hit.y + 1, z: hit.z + .5 };
      this.note('已设置重生点并睡到天亮');
      this.opts.onAchievement?.('sleep');
      this.saveMetaThrottled();
    }
    furnaceState() { return this.furnacePos ? this.getFurnace(this.furnacePos.x, this.furnacePos.y, this.furnacePos.z) : null; }

    bindInput() {
      const cv = this.renderer.domElement;
      this.handlers = [];
      const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); this.handlers.push(() => target.removeEventListener(type, fn, opts)); };
      on(window, 'keydown', e => {
        if (!this.opts.isActive || !this.opts.isActive()) return;
        const code = keyCodeOf(e);
        if (code === 'Escape') {
          if (this.screen === 'inventory' || this.screen === 'crafting' || this.screen === 'furnace') { e.preventDefault(); this.closeScreen(); }
          else if (this.screen === 'pause') { e.preventDefault(); this.start(); }
          else if (this.screen === null) { e.preventDefault(); this.setPaused(true); }
          return;
        }
        if (code === 'KeyE' && !e.repeat) {
          if (this.screen === null) { e.preventDefault(); this.openInventory(false); return; }
          if (this.screen === 'inventory' || this.screen === 'crafting' || this.screen === 'furnace') { e.preventDefault(); this.closeScreen(); return; }
        }
        if (code === 'F3') { e.preventDefault(); this.debug = !this.debug; this.opts.onDebug?.(this.debug); return; }
        if (this.screen !== null) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'].includes(code)) e.preventDefault();
        if (code === 'Space') {
          // 记录一次跳跃请求，下一帧即使已松开也能起跳
          this.jumpRequested = true;
          if (!e.repeat && this.creative) {
            const now = performance.now();
            if (now - (this.lastSpaceTap || 0) < 300) {
              this.player.flying = !this.player.flying; this.player.vy = 0;
              this.note(this.player.flying ? '飞行模式开启' : '飞行模式关闭');
              this.lastSpaceTap = 0;
            } else this.lastSpaceTap = now;
          }
        }
        if (code === 'KeyF' && !e.repeat && this.creative) {
          this.player.flying = !this.player.flying; this.player.vy = 0;
          this.note(this.player.flying ? '飞行模式开启' : '飞行模式关闭');
        }
        if (code === 'KeyQ' && !e.repeat) { this.dropSelected(e.ctrlKey); return; }
        if (/^Digit[1-9]$/.test(code)) { this.selectSlot(+code.slice(5) - 1); return; }
        if (code === 'KeyW' && !e.repeat) {
          const now = performance.now();
          if (now - (this.lastWTap || 0) < 300) this.sprintLatch = true;
          this.lastWTap = now;
        }
        this.keys[code] = true;
      });
      on(window, 'keyup', e => {
        const code = keyCodeOf(e);
        this.keys[code] = false;
        if (code === 'KeyW') { this.sprintLatch = false; this.sprinting = false; }
      });
      on(window, 'blur', () => { this.handleFocusLost(); });
      on(document, 'pointerlockchange', () => {
        if (document.pointerLockElement === cv) { this.pointerLockUnavailable = false; return; }
        if (!this.isTouch && this.hasStarted && this.screen === null && !this.pointerLockUnavailable) this.setPaused(true);
      });
      on(document, 'pointerlockerror', () => {
        this.pointerLockUnavailable = true;
        this.note('当前环境使用鼠标拖动视角 · 左键挖掘、右键放置');
      });
      on(document, 'mousemove', e => {
        if (document.pointerLockElement === cv && this.screen === null && !this.dead) {
          this.yaw -= e.movementX * .0022 * this.sensitivity;
          this.pitch = clamp(this.pitch - e.movementY * .0022 * this.sensitivity, -1.55, 1.55);
        }
      });
      let drag = null;
      on(cv, 'contextmenu', e => e.preventDefault());
      on(cv, 'pointerdown', e => {
        if (!this.opts.isActive || !this.opts.isActive()) return;
        this.opts.onFocus?.();
        if (this.screen !== null) return;
        const touchPointer = this.isTouch || e.pointerType === 'touch';
        if (touchPointer) {
          drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: false, button: e.button, touch: true };
          try { cv.setPointerCapture?.(e.pointerId); } catch (_) {}
          return;
        }
        if (document.pointerLockElement === cv) {
          // 指针锁定时也要登记按键状态，松开后立即停止挖掘/使用
          drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: true, button: e.button, touch: false, locked: true };
          if (e.button === 0) this.primaryDown();
          else if (e.button === 2) this.secondaryDown();
          return;
        }
        if (!this.pointerLockUnavailable && !this.hasStarted && e.button === 0) { this.start(); return; }
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: performance.now(), moved: false, button: e.button, touch: false };
        try { cv.setPointerCapture?.(e.pointerId); } catch (_) {}
        if (e.button === 0) this.primaryDown();
        else if (e.button === 2) this.secondaryDown();
      });
      on(cv, 'pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        if (drag.locked) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) drag.moved = true;
        if (!this.dead && this.screen === null) {
          this.yaw -= dx * .004 * this.sensitivity;
          this.pitch = clamp(this.pitch - dy * .004 * this.sensitivity, -1.55, 1.55);
        }
        drag.x = e.clientX; drag.y = e.clientY;
      });
      const endPointer = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag; drag = null;
        if (!d.touch) {
          if (d.button === 0) this.primaryUp();
          else if (d.button === 2) this.secondaryUp();
        }
      };
      on(cv, 'pointerup', endPointer);
      on(cv, 'pointercancel', endPointer);
      // 兜底：若 pointerup 没有回到画布（触控板/指针锁定退出等），松开鼠标也必须立即停止挖掘
      const stopAllUse = () => { if (this.mining) this.primaryUp(); if (this.secondaryHeld) this.secondaryUp(); drag = null; };
      on(window, 'pointerup', e => {
        if (this.screen !== null || !this.opts.isActive || !this.opts.isActive()) return;
        if (e.button === 0) this.primaryUp();
        else if (e.button === 2) this.secondaryUp();
      });
      on(window, 'pointercancel', stopAllUse);
      on(window, 'blur', stopAllUse);
      on(cv, 'wheel', e => {
        if (this.screen === null && !this.dead) { e.preventDefault(); this.selectSlot(this.slot + (e.deltaY > 0 ? 1 : -1)); }
      }, { passive: false });
      this.opts.bindTouch?.({
        move: (x, y) => { this.touchMove.x = x; this.touchMove.y = y; },
        jump: down => { this.touchJump = down; if (down) this.jumpRequested = true; },
        down: down => { this.touchDown = down; },
        break: down => { if (this.screen !== null || this.dead) return; if (down) this.primaryDown(); else this.primaryUp(); },
        place: down => { if (this.screen !== null || this.dead) return; if (down) this.secondaryDown(); else this.secondaryUp(); },
        slot: i => this.selectSlot(i)
      });
    }

    updateSky(dt) {
      if (this.screen === null && !this.dead) this.time = (this.time + dt / DAY_LENGTH) % 1;
      const angle = this.time * Math.PI * 2;
      const sunDir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), .26).normalize();
      const sunH = sunDir.y;
      this.sunHeight = sunH;
      const dayFactor = smoothstep(-.18, .24, sunH);
      const nightFactor = 1 - smoothstep(-.26, .06, sunH);
      const horizonMix = clamp(1 - Math.abs(sunH) * 3.0, 0, 1);
      const dayTop = new THREE.Color(0x4f8fdf), dayHor = new THREE.Color(0xa9d6f2);
      const nightTop = new THREE.Color(0x050914), nightHor = new THREE.Color(0x14203a);
      const duskHor = new THREE.Color(0xf09a63);
      const top = nightTop.clone().lerp(dayTop, dayFactor);
      const hor = nightHor.clone().lerp(dayHor, dayFactor);
      if (sunH > -.25 && sunH < .28) hor.lerp(duskHor, horizonMix * .55 * (sunH < 0 ? 1 : .7));
      this.skyUniforms.topColor.value.copy(top);
      this.skyUniforms.horizonColor.value.copy(hor);
      this.skyUniforms.bottomColor.value.copy(hor).multiplyScalar(.72);
      this.scene.background.copy(hor);
      this.scene.fog.color.copy(hor);
      this.scene.fog.far = this.renderDistance * CHUNK - 3;
      this.scene.fog.near = this.scene.fog.far * .55;
      this.hemi.intensity = .30 + dayFactor * 1.38;
      this.hemi.color.copy(new THREE.Color(0xdcefff).lerp(new THREE.Color(0x9fb2ff), nightFactor));
      this.sunLight.intensity = dayFactor * 2.15;
      this.sunLight.color.copy(new THREE.Color(0xffe0b0).lerp(new THREE.Color(0xfff4dc), clamp(sunH, 0, 1)));
      this.moonLight.intensity = nightFactor * .42;
      this.skyGroup.position.copy(this.camera.position);
      this.skyDome.position.copy(this.camera.position);
      const dist = 210;
      this.sunMesh.position.copy(sunDir).multiplyScalar(dist);
      this.sunMesh.lookAt(this.camera.position);
      this.moonMesh.position.copy(sunDir).multiplyScalar(-dist);
      this.moonMesh.lookAt(this.camera.position);
      this.sunMesh.visible = sunH > -.12; this.moonMesh.visible = sunH < .12;
      this.starMat.opacity = nightFactor * .95;
      this.stars.visible = nightFactor > .02;
      const isNight = sunH < -.06;
      if (this._wasNight === false && isNight) this.opts.onAchievement?.('night');
      this._wasNight = isNight;
      this.clouds.position.x = this.player.x; this.clouds.position.z = this.player.z;
      this.clouds.material.opacity = .22 + dayFactor * .62;
      this.cloudTex.offset.x = (this.time * 18 + performance.now() * .000004) % 1;
      this.cloudTex.offset.y = (this.time * 6) % 1;
      this.sunLight.position.set(this.player.x + sunDir.x * 100, this.player.y + sunDir.y * 100, this.player.z + sunDir.z * 100);
      this.sunTarget.position.set(this.player.x, this.player.y, this.player.z);
      // 火把动态光源：每 0.5s 在玩家附近找最近火把，夜间/洞穴里照亮周围
      if (this._torchTick == null || performance.now() - this._torchTick > 500) {
        this._torchTick = performance.now();
        const px = Math.floor(this.player.x), py = Math.floor(this.player.y), pz = Math.floor(this.player.z);
        let best = null, bd = 1e9;
        for (let dy = -4; dy <= 4; dy++) for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
          if (this.world.get(px + dx, py + dy, pz + dz) === B.TORCH) {
            const d = dx * dx + dy * dy * 2 + dz * dz;
            if (d < bd) { bd = d; best = [px + dx + .5, py + dy + .55, pz + dz + .5]; }
          }
        }
        this._torchPos = best;
      }
      if (this._torchPos) {
        this.torchLight.position.set(this._torchPos[0], this._torchPos[1], this._torchPos[2]);
        this.torchLight.intensity = (0.2 + nightFactor) * 9;
      } else this.torchLight.intensity = 0;
    }

    setRenderDistance(n) {
      this.renderDistance = clamp(+n || 6, 2, 12);
      this.currentChunk = '';
    }
    setSensitivity(v) { this.sensitivity = clamp(+v || 1, .2, 3); }
    setFov(v) { this.fovBase = clamp(+v || 70, 50, 110); }
    setVolume(v) { this.audio.setVolume(clamp(+v || 0, 0, 1)); }
    toggleNight() { this.time = this.sunHeight > 0 ? .72 : .08; this.opts.onAchievement?.('night'); }
    setTime(t) { this.time = mod(+t || 0, 1); }
    getDebug() {
      const p = this.player;
      const yawDeg = mod(-this.yaw * 180 / Math.PI, 360);
      const facing = yawDeg < 45 || yawDeg >= 315 ? '北 (-Z)' : yawDeg < 135 ? '东 (+X)' : yawDeg < 225 ? '南 (+Z)' : '西 (-X)';
      return {
        fps: this.fps, x: p.x, y: p.y, z: p.z,
        cx: Math.floor(p.x / CHUNK), cz: Math.floor(p.z / CHUNK),
        biome: this.world.biomeAt(Math.floor(p.x), Math.floor(p.z)).name,
        facing, chunks: this.world.chunks.size, mobs: this.mobs.length, drops: this.drops.length,
        time: this.time, day: this.sunHeight > 0, chunksBuilt: [...this.world.chunks.values()].filter(c => c.generated).length
      };
    }

    animate(now) {
      if (this.closed) return;
      this.raf = requestAnimationFrame(this.animate);
      const rawDt = this.lastTime ? (now - this.lastTime) / 1000 : .016;
      const dt = Math.min(.05, rawDt);
      this.lastTime = now;
      this.frames++; this.fpsTime += rawDt;
      if (this.fpsTime > .6) { this.fps = Math.round(this.frames / this.fpsTime); this.frames = 0; this.fpsTime = 0; }
      const active = this.opts.isActive ? this.opts.isActive() : true;
      if (active && this.screen === null && !this.dead) {
        if (this.fps > 0 && this.fps < 24) this.lowFpsTimer += rawDt; else this.lowFpsTimer = 0;
        if (this.lowFpsTimer > 7 && this.autoQualityDrops < 4) {
          let changed = false;
          if (this.renderDistance > 3) { this.renderDistance--; this.currentChunk = ''; changed = true; }
          else if (this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); changed = true; }
          if (changed) { this.autoQualityDrops++; this.note(`帧率较低，已自动降低画质（渲染距离 ${this.renderDistance} 区块）`); }
          else this.autoQualityDrops = 4;
          this.lowFpsTimer = 0;
        }
      }
      if (active && !this.dead && (this.screen === null || this.screen === 'furnace')) this.updateFurnaces(dt);
      if (this.screen === null && !this.dead && active) {
        this.playtime += dt;
        this.updatePlayer(dt);
        this.updateMining(dt);
        this.updateMobs(dt);
        this.updateDrops(dt);
        this.updateParticles(dt);
        this.ensureChunks(false);
        this.ray = this.raycastBlock();
        if (this.ray) {
          this.selection.visible = true;
          this.selection.position.set(this.ray.x + .5, this.ray.y + .5, this.ray.z + .5);
        } else this.selection.visible = false;
        this.saveTime += dt;
        if (this.saveTime > 12) { this.saveTime = 0; this.save(); }
        this.saveMetaThrottled();
      } else {
        this.selection.visible = false;
        if (this.crackMesh) this.crackMesh.visible = false;
        if (this.screen !== null) this.updateParticles(dt);
      }
      if (this.slotNameTimer > 0) this.slotNameTimer -= dt;
      this.updateCamera(dt);
      this.updateSky(dt);
      this.renderer.render(this.scene, this.camera);
      this.opts.onFrame?.();
    }

    close() {
      if (this.closed) return;
      this.save();
      this.closed = true;
      cancelAnimationFrame(this.raf);
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock?.();
      this.handlers.forEach(fn => { try { fn(); } catch (_) {} });
      this.resizeObserver.disconnect();
      this.mobs.forEach(m => { this.scene.remove(m.group); m.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (m.faceTex) m.faceTex.dispose(); });
      this.drops.forEach(d => { this.scene.remove(d.sprite); d.sprite.material.dispose(); });
      this.particles.forEach(p => this.scene.remove(p.mesh));
      this.world.chunks.forEach(c => c.meshes.forEach(m => { this.scene.remove(m); m.geometry.dispose(); }));
      this.heldCache.forEach(m => {
        if (m.geometry) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach(mat => { if (mat.map) mat.map.dispose(); mat.dispose(); });
      });
      this.material.dispose(); this.transMaterial.dispose(); this.atlas.dispose();
      this.boxGeo.dispose(); this.selection.geometry.dispose(); this.selection.material.dispose();
      this.crackMesh.geometry.dispose(); this.crackMat.dispose();
      this.crackTextures.forEach(t => t.dispose());
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }

  window.Minecraft3D = {
    Game, World, TYPES, ITEMS, B, TL, CHUNK, HEIGHT, SEA, MC_VERSION, RECIPES, TOOL_IDS, TOOL_MATS, SMELT, FUELS, MOB_DEFS,
    matchRecipe, drawIcon, iconDataURL, worldStorageKey, WORLDS_KEY, Noise, hashSeed, hash2
  };
})();
