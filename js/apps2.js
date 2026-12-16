/* ==========================================================================
   应用（第二组）：电影和电视 / 地图 / Visual Studio Code / Xbox 应用 /
   Microsoft Solitaire Collection / Minecraft 启动器 / Forza Horizon 5 /
   任务管理器 / 通用文件查看器
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 通用小工具 ---------- */
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = n => String(n).padStart(2, '0');
  const mmss = s => { s = Math.max(0, Math.floor(s)); return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };
  const alive = w => !!WM.get(w.id);
  const setRange = el => { const max = +el.max || 100; el.style.setProperty('--p', ((+el.value / max) * 100).toFixed(2) + '%'); };
  const rnd = seed => { let s = (Math.abs(seed) % 2147483647) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const hashStr = str => { let x = 7; for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) % 1000003; return x; };
  const near = (arr, v) => arr.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), arr[0]);
  /* 同一次桌面会话内的轻量状态共享；不写磁盘、不引入依赖 */
  const session = (() => {
    const data = new Map();
    return {
      get(key, fallback) { return data.has(key) ? data.get(key) : fallback; },
      set(key, value) { data.set(key, value); }
    };
  })();
  const closeGuards = new Map();
  const baseWMClose = WM.close;
  WM.close = function (w, force) {
    const guard = w && closeGuards.get(w.id);
    if (guard && !force && guard() === false) return;
    return baseWMClose.call(WM, w);
  };
  const ACH_SYNC = 'win11-achievement-progress';
  const unlockAchievement = id => {
    const a = (typeof XB_ACH !== 'undefined') && XB_ACH.find(x => x.id === id);
    if (!a || a.state !== 'locked') return false;
    a.state = 'ready';
    document.dispatchEvent(new CustomEvent(ACH_SYNC, { detail: { id } }));
    if (window.Shell && Shell.toast) Shell.toast('Xbox', `已达成“${a.name}”，可前往 Xbox 成就页领取`);
    return true;
  };
  /* 让 canvas 与 CSS 尺寸同步，返回 2D 上下文（已按 DPR 缩放） */
  const fit = cv => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return null;
    const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, W: cw, H: ch };
  };
  const CANVAS_FONT = '"Segoe UI Variable Text","Segoe UI","Microsoft YaHei UI","PingFang SC",system-ui,sans-serif';
  /* 收集需要在窗口关闭时执行的清理动作 */
  const cleaner = () => { const list = []; return { add: f => list.push(f), run: () => { list.splice(0).forEach(f => { try { f(); } catch (e) { /* 清理失败不影响关闭 */ } }); } }; };

  /* ==========================================================================
     电影和电视
     ========================================================================== */
  const FILMS = [
    { id: 'aurora', title: '极光之夜', dur: 214, tag: '纪录片 · 自然', year: 2024, scene: 'aurora',
      subs: ['在北纬 69 度的夜晚，天空开始呼吸。', '极光带由高能粒子与大气碰撞而成。', '绿色的光幕之下，是一整个冬季的寂静。', '摄影师用延时记录下这场光之舞蹈。'] },
    { id: 'ocean', title: '深蓝之下', dur: 186, tag: '纪录片 · 海洋', year: 2023, scene: 'ocean',
      subs: ['海面以下两百米，光线逐渐消失。', '洋流带着养分，喂养着整片海域。', '鱼群用身体组成流动的图案。', '每下降一米，压力就增加一个大气压。'] },
    { id: 'city', title: '黄昏城市', dur: 248, tag: '剧情 · 都市', year: 2025, scene: 'city',
      subs: ['傍晚六点，城市的灯一盏一盏亮起来。', '她站在天台上，看着车流汇成光带。', '“明天就要搬走了。”', '远处的塔楼在晚霞里变成剪影。'] },
    { id: 'space', title: '星际远航', dur: 302, tag: '科幻 · 冒险', year: 2026, scene: 'space',
      subs: ['引擎点火，我们离开了第三颗行星。', '前方的气态巨行星带着一圈冰环。', '“保持航向，绕过引力井。”', '群星在舷窗外缓慢移动。'] },
    { id: 'forest', title: '雨林深处', dur: 165, tag: '纪录片 · 生态', year: 2022, scene: 'forest',
      subs: ['穿过最后一片云雾，森林出现在脚下。', '树冠层是地球上最繁忙的栖息地。', '落叶与雨水，养活了数以万计的物种。', '清晨的雾气从山谷缓缓升起。'] },
    { id: 'neon', title: '霓虹公路', dur: 228, tag: '动画 · 音乐', year: 2025, scene: 'neon',
      subs: ['合成器的低音里，公路向地平线延伸。', '落日被切成一条一条的霓虹。', '“把速度再提一点。”', '终点线就在下一个弯道之后。'] }
  ];

  const FX = (() => {
    const r = rnd(7);
    return {
      stars: Array.from({ length: 90 }, () => ({ x: r(), y: r(), r: 1 + r() * 1.6, p: r() * 6.28 })),
      mount: Array.from({ length: 14 }, () => 0.62 + r() * 0.3),
      bld: Array.from({ length: 24 }, () => ({ w: 0.03 + r() * 0.05, h: 0.18 + r() * 0.5, lit: Array.from({ length: 10 }, () => r() > 0.45), p: r() * 6 })),
      hills: [0.55, 0.68, 0.8],
      trees: Array.from({ length: 27 }, () => ({ x: r(), s: 0.6 + r() * 0.8 })),
      leaves: Array.from({ length: 26 }, () => ({ x: r(), y: r(), v: 0.05 + r() * 0.1, p: r() * 6 })),
      bubbles: Array.from({ length: 24 }, () => ({ x: r(), y: r(), v: 0.04 + r() * 0.08, r: 2 + r() * 5, p: r() * 6 })),
      streak: Array.from({ length: 120 }, () => ({ x: r(), y: r(), z: 0.2 + r() * 0.8 }))
    };
  })();

  const SCENES = {
    aurora(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#04060f'); g.addColorStop(1, '#0c2233');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      FX.stars.forEach(s => {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.p));
        c.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
        c.fillRect(s.x * W, s.y * H * 0.7, s.r, s.r);
      });
      for (let i = 0; i < 3; i++) {
        const base = H * (0.22 + i * 0.1);
        c.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const y = base + Math.sin(x * 0.006 + t * 0.7 + i * 1.7) * 34 + Math.sin(x * 0.017 - t * 0.4 + i) * 14;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.lineTo(W, base + 130); c.lineTo(0, base + 130); c.closePath();
        const ag = c.createLinearGradient(0, base - 40, 0, base + 130);
        ag.addColorStop(0, 'rgba(60,255,170,0)');
        ag.addColorStop(0.3, i === 1 ? 'rgba(160,90,255,.46)' : 'rgba(60,255,170,.42)');
        ag.addColorStop(1, 'rgba(40,120,200,0)');
        c.fillStyle = ag; c.fill();
      }
      c.fillStyle = '#06090f';
      c.beginPath(); c.moveTo(0, H);
      FX.mount.forEach((m, i) => c.lineTo((i / (FX.mount.length - 1)) * W, H * m));
      c.lineTo(W, H); c.closePath(); c.fill();
    },
    ocean(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a5c8a'); g.addColorStop(0.55, '#06395c'); g.addColorStop(1, '#02162a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const x = W * (0.15 + i * 0.24) + Math.sin(t * 0.4 + i) * 30;
        const lg = c.createLinearGradient(x, 0, x + 60, H);
        lg.addColorStop(0, 'rgba(180,240,255,.22)'); lg.addColorStop(1, 'rgba(180,240,255,0)');
        c.fillStyle = lg;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50, 0); c.lineTo(x + 170, H); c.lineTo(x + 40, H); c.closePath(); c.fill();
      }
      for (let i = 0; i < 16; i++) {
        const y = H * (0.28 + ((i * 37) % 50) / 100);
        const x = ((t * (40 + (i % 5) * 12) + i * 130) % (W + 80)) - 40;
        c.fillStyle = i % 3 ? 'rgba(255,214,102,.85)' : 'rgba(255,255,255,.75)';
        c.beginPath(); c.ellipse(x, y + Math.sin(t * 2 + i) * 6, 9, 4, 0, 0, 6.28); c.fill();
        c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x - 15, y - 4); c.lineTo(x - 15, y + 4); c.closePath(); c.fill();
      }
      FX.bubbles.forEach(b => {
        const y = H - ((t * b.v * 60 + b.y * H) % H);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
        c.beginPath(); c.arc(b.x * W + Math.sin(t + b.p) * 6, y, b.r, 0, 6.28); c.stroke();
      });
      for (let i = 0; i < 10; i++) {
        const x = W * (i + 0.5) / 10;
        c.strokeStyle = 'rgba(46,160,110,.7)'; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, H);
        c.quadraticCurveTo(x + Math.sin(t * 1.2 + i) * 22, H - 40, x + Math.sin(t * 1.2 + i * 2) * 30, H - 80 - (i % 3) * 22);
        c.stroke();
      }
      c.lineCap = 'butt';
    },
    city(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1b1140'); g.addColorStop(0.45, '#7a2b5a'); g.addColorStop(0.75, '#f0803c'); g.addColorStop(1, '#ffd27a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      const sy = H * 0.66;
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(W * 0.62, sy - 10, H * 0.13, 0, 6.28); c.fill();
      FX.stars.slice(0, 6).forEach((s, i) => {
        const x = ((s.x * W + t * (6 + i * 3)) % (W + 200)) - 100;
        c.fillStyle = 'rgba(255,180,140,.28)';
        c.beginPath(); c.ellipse(x, H * (0.2 + s.y * 0.3), 70 + i * 12, 14 + i * 3, 0, 0, 6.28); c.fill();
      });
      let x = 0;
      FX.bld.forEach((b, i) => {
        const bw = b.w * W * 1.6, bh = b.h * H;
        c.fillStyle = i % 2 ? '#120c24' : '#1a1233';
        c.fillRect(x, H - bh, bw, bh);
        for (let r = 0; r < 12; r++) {
          for (let k = 0; k < 3; k++) {
            const on = b.lit[(r + k) % b.lit.length] && Math.sin(t * 0.8 + b.p + r) > -0.6;
            if (!on) continue;
            c.fillStyle = (r + k) % 4 ? 'rgba(255,214,120,.9)' : 'rgba(160,220,255,.85)';
            c.fillRect(x + 6 + (k * (bw - 12)) / 3, H - bh + 10 + (r * (bh - 16)) / 12, Math.max(3, (bw - 12) / 3 - 6), 5);
          }
        }
        x += bw + 4;
      });
      for (let i = 0; i < 14; i++) {
        const y = H * 0.93 + (i % 2) * 8;
        const dir = i % 2 ? 1 : -1;
        const px = ((((t * (60 + (i % 4) * 22) * dir + i * 190) % (W + 60)) + (W + 60)) % (W + 60)) - 30;
        c.fillStyle = dir > 0 ? 'rgba(255,240,200,.95)' : 'rgba(255,90,90,.95)';
        c.fillRect(px, y, 12, 3);
      }
    },
    space(c, W, H, t) {
      c.fillStyle = '#05060f'; c.fillRect(0, 0, W, H);
      FX.streak.forEach(s => {
        const x = (((s.x * W - t * 30 * s.z) % W) + W) % W;
        c.fillStyle = `rgba(255,255,255,${(0.3 + s.z * 0.6).toFixed(2)})`;
        c.fillRect(x, s.y * H, 1 + s.z * 2, 1 + s.z * 2);
      });
      const px = W * 0.7, py = H * 0.45, pr = H * 0.22;
      const pg = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#ffb37a'); pg.addColorStop(0.6, '#b3543a'); pg.addColorStop(1, '#3a1420');
      c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, 6.28); c.fill();
      c.strokeStyle = 'rgba(255,230,200,.55)'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.34, -0.3, 0, 6.28); c.stroke();
      const sx = W * 0.22 + Math.sin(t * 0.6) * 24, sy = H * 0.62 + Math.cos(t * 0.9) * 16;
      c.fillStyle = '#dfe7f2';
      c.beginPath(); c.moveTo(sx + 46, sy); c.lineTo(sx - 26, sy - 15); c.lineTo(sx - 14, sy); c.lineTo(sx - 26, sy + 15); c.closePath(); c.fill();
      const fl = c.createLinearGradient(sx - 14, 0, sx - 90, 0);
      fl.addColorStop(0, 'rgba(120,220,255,.9)'); fl.addColorStop(1, 'rgba(120,220,255,0)');
      c.fillStyle = fl;
      c.beginPath(); c.moveTo(sx - 16, sy - 8); c.lineTo(sx - 60 - Math.sin(t * 20) * 10, sy); c.lineTo(sx - 16, sy + 8); c.closePath(); c.fill();
    },
    forest(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#a8e0c8'); g.addColorStop(0.5, '#3f8f6f'); g.addColorStop(1, '#0f2a22');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const x = ((t * (8 + i * 5) + i * 300) % (W + 400)) - 200;
        c.fillStyle = 'rgba(255,255,255,.10)';
        c.beginPath(); c.ellipse(x, H * (0.35 + i * 0.08), 190, 26, 0, 0, 6.28); c.fill();
      }
      FX.hills.forEach((hy, li) => {
        c.fillStyle = ['#2f7a5c', '#1f5a45', '#123a2e'][li];
        c.beginPath(); c.moveTo(0, H);
        for (let x = 0; x <= W; x += 20) c.lineTo(x, H * hy + Math.sin(x * 0.008 + li * 2 + t * 0.05 * (li + 1)) * 18);
        c.lineTo(W, H); c.closePath(); c.fill();
        FX.trees.forEach((tr, i) => {
          if (i % 3 !== li) return;
          const x = ((tr.x * W + t * (4 + li * 6)) % (W + 60)) - 30;
          const y = H * hy + Math.sin(x * 0.008 + li * 2) * 18;
          const s = tr.s * (0.5 + li * 0.25);
          c.fillStyle = ['#1d4d3a', '#173d2f', '#0d2a20'][li];
          c.beginPath(); c.moveTo(x, y - 46 * s); c.lineTo(x + 15 * s, y); c.lineTo(x - 15 * s, y); c.closePath(); c.fill();
        });
      });
      FX.leaves.forEach(l => {
        const y = (l.y * H + t * l.v * 60) % H;
        const x = (l.x * W + Math.sin(t * 1.4 + l.p) * 26) % W;
        c.fillStyle = 'rgba(255,196,92,.85)';
        c.beginPath(); c.ellipse(x, y, 5, 2.6, t + l.p, 0, 6.28); c.fill();
      });
    },
    neon(c, W, H, t) {
      const hz = H * 0.55;
      const g = c.createLinearGradient(0, 0, 0, hz);
      g.addColorStop(0, '#12022e'); g.addColorStop(0.6, '#5a1478'); g.addColorStop(1, '#ff3d81');
      c.fillStyle = g; c.fillRect(0, 0, W, hz);
      const sx = W * 0.5, sy = hz - 6, sr = H * 0.26;
      const sg = c.createLinearGradient(0, sy - sr, 0, sy + sr);
      sg.addColorStop(0, '#ffd54a'); sg.addColorStop(1, '#ff2e88');
      c.save();
      c.beginPath(); c.arc(sx, sy, sr, Math.PI, 0); c.closePath(); c.clip();
      c.fillStyle = sg; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      c.fillStyle = 'rgba(18,2,46,.85)';
      for (let i = 0; i < 6; i++) c.fillRect(sx - sr, sy - sr * 0.1 - i * 12 + ((t * 12) % 12), sr * 2, 3 + i * 0.8);
      c.restore();
      c.fillStyle = '#0a0320'; c.fillRect(0, hz, W, H - hz);
      c.strokeStyle = 'rgba(255,61,129,.75)'; c.lineWidth = 1.5;
      for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(sx + i * 26, hz); c.lineTo(sx + i * 190, H); c.stroke(); }
      for (let i = 0; i < 9; i++) {
        const p = (i + ((t * 0.9) % 1)) / 9;
        const y = hz + (H - hz) * p * p;
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      }
    }
  };

  function createVideo() {
    let film = 0, playing = false, time = 0, rate = 1, vol = 70, muted = false, subOn = true;
    let raf = 0, last = 0, dirty = true, scrubbing = false, fakeFs = false, fsTimer = 0;
    const cl = cleaner();

    return WM.create({
      appId: 'video', title: '电影和电视', icon: 'video', width: 1080, height: 680, minWidth: 660, minHeight: 440,
      content: `<div class="vd">
        <div class="vd-lib">
          <div class="vd-lib-h">${Icon.glyph('video')}<span>影片库</span><span class="vd-cnt">${FILMS.length} 部影片</span></div>
          <div class="vd-list"></div>
        </div>
        <div class="vd-stage">
          <div class="vd-view">
            <canvas></canvas>
            <div class="vd-badge"></div>
            <div class="vd-sub"></div>
          </div>
          <div class="vd-bar">
            <div class="vd-seekrow">
              <span class="vd-time vd-cur">0:00</span>
              <input type="range" class="w11 vd-seek" min="0" max="1000" step="1" value="0" aria-label="播放进度">
              <span class="vd-time vd-dur">0:00</span>
            </div>
            <div class="vd-ctl">
              <button class="icon-btn" data-a="prev" data-tip="上一部">${Icon.glyph('skip-prev')}</button>
              <button class="btn vd-mini" data-a="back" aria-label="后退 10 秒">${Icon.glyph('reply')}后退 10 秒</button>
              <button class="vd-play" data-a="play" data-tip="播放">${Icon.glyph('play')}</button>
              <button class="btn vd-mini" data-a="fwd" aria-label="前进 10 秒">前进 10 秒${Icon.glyph('forward')}</button>
              <button class="icon-btn" data-a="next" data-tip="下一部">${Icon.glyph('skip-next')}</button>
              <span class="vd-sp"></span>
              <button class="icon-btn" data-a="mute" data-tip="静音">${Icon.glyph('volume')}</button>
              <input type="range" class="w11 vd-vol" min="0" max="100" step="1" value="70" aria-label="音量">
              <span class="vd-volp">70%</span>
              <div class="vd-speed">${[0.5, 1, 1.5, 2].map(r => `<button data-rate="${r}">${r}×</button>`).join('')}</div>
              <button class="btn vd-mini" data-a="sub">${Icon.glyph('text')}字幕</button>
              <button class="icon-btn" data-a="fs" data-tip="全屏">${Icon.glyph('fullscreen')}</button>
            </div>
          </div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const cv = q('.vd-view canvas'), stage = q('.vd-stage'), subEl = q('.vd-sub'), badge = q('.vd-badge');
        const seek = q('.vd-seek'), volEl = q('.vd-vol'), listEl = q('.vd-list');
        const playBtn = q('[data-a="play"]'), muteBtn = q('[data-a="mute"]'), subBtn = q('[data-a="sub"]'), fsBtn = q('[data-a="fs"]');
        const curEl = q('.vd-cur'), durEl = q('.vd-dur'), volp = q('.vd-volp');

        const drawThumbs = () => {
          listEl.querySelectorAll('canvas').forEach(t => {
            const f = FILMS[+t.dataset.i];
            const c = t.getContext('2d');
            c.save(); c.scale(t.width / 320, t.height / 180);
            SCENES[f.scene](c, 320, 180, 24 + f.dur * 0.2);
            c.restore();
          });
        };
        const renderList = () => {
          listEl.innerHTML = FILMS.map((f, i) => `<div class="vd-item ${i === film ? 'sel' : ''}" data-i="${i}">
            <div class="vd-thumb"><canvas width="160" height="90" data-i="${i}"></canvas><span class="vd-d">${mmss(f.dur)}</span></div>
            <div class="vd-tx"><div class="vd-t">${esc(f.title)}</div><div class="vd-s">${esc(f.tag)} · ${f.year}</div></div>
          </div>`).join('');
          drawThumbs();
        };
        const draw = () => {
          const f = fit(cv);
          if (!f) return;
          const cur = FILMS[film];
          SCENES[cur.scene](f.c, f.W, f.H, time + 12);
          if (playing && !muted && vol > 0) {
            for (let i = 0; i < 5; i++) {
              const hh = 4 + Math.abs(Math.sin(time * 6 + i * 1.3)) * 18 * (vol / 100);
              f.c.fillStyle = 'rgba(255,255,255,.78)';
              f.c.fillRect(f.W - 74 + i * 10, f.H - 22 - hh, 6, hh);
            }
          }
        };
        const sync = () => {
          const cur = FILMS[film];
          curEl.textContent = mmss(time);
          durEl.textContent = mmss(cur.dur);
          if (!scrubbing) { seek.value = Math.round(time * 10); }
          setRange(seek);
          /* 仅在图标状态变化时重建 SVG：pointerup 时重建按钮内容会让浏览器丢失随后的 click */
          const pi = playing ? 'pause' : 'play';
          if (playBtn.dataset.icon !== pi) { playBtn.dataset.icon = pi; playBtn.innerHTML = Icon.glyph(pi); }
          playBtn.dataset.tip = playing ? '暂停' : '播放';
          const mi = muted || vol === 0 ? 'volume-mute' : 'volume';
          if (muteBtn.dataset.icon !== mi) { muteBtn.dataset.icon = mi; muteBtn.innerHTML = Icon.glyph(mi); }
          muteBtn.classList.toggle('on', muted || vol === 0);
          subBtn.classList.toggle('on', subOn);
          const line = cur.subs[Math.floor(time / 5) % cur.subs.length];
          subEl.textContent = subOn ? line : '';
          subEl.hidden = !subOn;
          const bk = `${film}|${rate}`;
          if (badge.dataset.k !== bk) {
            badge.dataset.k = bk;
            badge.innerHTML = `<b>${esc(cur.title)}</b><span>${esc(cur.tag)} · ${cur.year} · ${rate}×</span>`;
          }
          listEl.querySelectorAll('.vd-item').forEach((el, i) => el.classList.toggle('sel', i === film));
          dirty = true;
        };
        const load = i => {
          film = (i + FILMS.length) % FILMS.length;
          time = 0;
          seek.max = FILMS[film].dur * 10;
          sync();
        };
        const setPlaying = v => {
          if (v && time >= FILMS[film].dur) time = 0;
          playing = v; last = 0; sync();
        };

        const syncFs = () => {
          const on = !!document.fullscreenElement || fakeFs;
          fsBtn.classList.toggle('on', on);
          stage.classList.toggle('vd-fake-fs', fakeFs);
          fsBtn.dataset.tip = on ? '退出全屏' : '全屏';
          dirty = true;
        };
        const toggleFs = () => {
          clearTimeout(fsTimer);
          if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); return; }
          if (fakeFs) { fakeFs = false; syncFs(); return; }
          const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
          let p = null;
          try { p = req ? req.call(stage) : null; } catch (e) { p = null; }
          if (p && typeof p.catch === 'function') p.catch(() => { fakeFs = true; syncFs(); });
          else if (!req) { fakeFs = true; syncFs(); }
          /* 浏览器拒绝或静默失败时退回窗口内铺满 */
          fsTimer = setTimeout(() => { if (!document.fullscreenElement && !fakeFs) { fakeFs = true; syncFs(); } }, 600);
        };
        document.addEventListener('fullscreenchange', syncFs);
        cl.add(() => { clearTimeout(fsTimer); document.removeEventListener('fullscreenchange', syncFs); });

        const onKey = e => {
          if (!alive(w) || (WM.active() !== w && !w.el.contains(document.activeElement))) return;
          if (e.key === 'Escape' && fakeFs) { fakeFs = false; syncFs(); }
          else if (e.key === ' ' && !e.target.closest('input, button')) { e.preventDefault(); setPlaying(!playing); }
        };
        window.addEventListener('keydown', onKey);
        cl.add(() => window.removeEventListener('keydown', onKey));

        q('.vd-ctl').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          const r = e.target.closest('[data-rate]');
          if (r) { rate = +r.dataset.rate; root.querySelectorAll('.vd-speed button').forEach(x => x.classList.toggle('on', x === r)); sync(); return; }
          if (!b) return;
          const a = b.dataset.a, cur = FILMS[film];
          if (a === 'play') setPlaying(!playing);
          else if (a === 'back') { time = clamp(time - 10, 0, cur.dur); sync(); }
          else if (a === 'fwd') { time = clamp(time + 10, 0, cur.dur); sync(); }
          else if (a === 'prev') load(film - 1);
          else if (a === 'next') load(film + 1);
          else if (a === 'mute') { muted = !muted; sync(); }
          else if (a === 'sub') { subOn = !subOn; sync(); }
          else if (a === 'fs') toggleFs();
        });
        listEl.addEventListener('click', e => {
          const it = e.target.closest('.vd-item');
          if (it) load(+it.dataset.i);
        });
        seek.addEventListener('pointerdown', () => { scrubbing = true; });
        seek.addEventListener('input', () => { time = +seek.value / 10; sync(); });
        const endScrub = () => { if (!scrubbing) return; scrubbing = false; sync(); };
        seek.addEventListener('change', endScrub);
        window.addEventListener('pointerup', endScrub);
        cl.add(() => window.removeEventListener('pointerup', endScrub));
        seek.addEventListener('keydown', e => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            time = clamp(time + (e.key === 'ArrowLeft' ? -5 : 5), 0, FILMS[film].dur);
            seek.value = Math.round(time * 10);
            sync();
          }
        });
        volEl.addEventListener('input', () => { vol = +volEl.value; muted = vol === 0 ? muted : false; volp.textContent = vol + '%'; setRange(volEl); sync(); });
        q('.vd-view').addEventListener('dblclick', toggleFs);

        root.querySelectorAll('.vd-speed button').forEach(b => b.classList.toggle('on', +b.dataset.rate === rate));
        setRange(volEl);
        renderList();
        load(0);
        const frame = now => {
          if (!alive(w)) { raf = 0; return; }
          const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
          last = now;
          if (playing) {
            time += dt * rate;
            if (time >= FILMS[film].dur) { time = FILMS[film].dur; playing = false; }
            sync();
          }
          if (dirty) { dirty = false; draw(); }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        w.onClose = () => { cancelAnimationFrame(raf); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     地图
     ========================================================================== */
  const MP = {
    W: 2600, H: 1900,
    vx: [200, 460, 720, 980, 1240, 1500, 1760, 2020, 2280],
    hy: [180, 420, 660, 900, 1140, 1380, 1620],
    majorV: [720, 1500, 2280],
    majorH: [420, 1140],
    parks: [
      { x: 480, y: 440, w: 220, h: 200, name: '中央公园' },
      { x: 1520, y: 1160, w: 220, h: 200, name: '湖畔公园' },
      { x: 1780, y: 200, w: 220, h: 200, name: '植物园' }
    ],
    river: [[0, 760], [400, 800], [800, 760], [1200, 820], [1600, 780], [2000, 840], [2600, 800]],
    pois: [
      { id: 'me', name: '我的位置', type: '位置', x: 1240, y: 900, rating: 5.0, addr: '中心大道 1 号', desc: '当前所在位置，定位精度约 12 米。' },
      { id: 'coffee', name: '星云咖啡', type: '咖啡', x: 760, y: 440, rating: 4.6, addr: '环城西路 18 号', desc: '手冲咖啡与烘焙甜点，提供免费无线网络。' },
      { id: 'park1', name: '中央公园', type: '公园', x: 590, y: 540, rating: 4.8, addr: '公园路 3 号', desc: '城市中心最大的绿地，环湖步道全长 3 公里。' },
      { id: 'museum', name: '城市博物馆', type: '博物馆', x: 1000, y: 700, rating: 4.7, addr: '文化街 26 号', desc: '馆藏古代器物与本地历史影像，周一闭馆。' },
      { id: 'metro', name: '地铁 2 号线 · 中心站', type: '地铁', x: 1240, y: 660, rating: 4.4, addr: '中心大道地下', desc: '首末班车 06:00 – 23:30，可换乘 1 号线。' },
      { id: 'park2', name: '湖畔公园', type: '公园', x: 1630, y: 1260, rating: 4.6, addr: '湖滨路 9 号', desc: '沿河而建的休闲公园，设有露天音乐台。' },
      { id: 'book', name: '远航书店', type: '书店', x: 1500, y: 420, rating: 4.5, addr: '学府街 41 号', desc: '两层楼的独立书店，设有阅读区与咖啡吧。' },
      { id: 'hospital', name: '市第一医院', type: '医院', x: 1760, y: 900, rating: 4.2, addr: '健康路 100 号', desc: '三级综合医院，急诊 24 小时开放。' },
      { id: 'school', name: '实验小学', type: '学校', x: 460, y: 1140, rating: 4.5, addr: '育才路 7 号', desc: '市重点小学，设有室内体育馆与游泳馆。' },
      { id: 'mall', name: '环球购物中心', type: '商场', x: 2020, y: 660, rating: 4.4, addr: '商贸大道 88 号', desc: '六层商业综合体，含影院与美食广场。' },
      { id: 'park3', name: '植物园', type: '公园', x: 1890, y: 300, rating: 4.7, addr: '园林路 12 号', desc: '收集超过 1200 种植物，春季花展最受欢迎。' },
      { id: 'noodle', name: '老街面馆', type: '餐厅', x: 980, y: 1380, rating: 4.6, addr: '老街 5 号', desc: '开业二十年的手工面馆，招牌红烧牛肉面。' },
      { id: 'hotel', name: '湖景酒店', type: '酒店', x: 1500, y: 1380, rating: 4.3, addr: '湖滨路 66 号', desc: '四星级酒店，客房可俯瞰河景。' },
      { id: 'station', name: '火车东站', type: '车站', x: 2280, y: 1140, rating: 4.1, addr: '站前广场', desc: '高铁与城际列车始发站，连接周边城市。' },
      { id: 'market', name: '夜市', type: '夜市', x: 720, y: 1620, rating: 4.7, addr: '南环路步行街', desc: '每晚 18:00 开市，超过 200 个小吃摊位。' },
      { id: 'library', name: '市图书馆', type: '图书馆', x: 460, y: 660, rating: 4.8, addr: '文昌路 2 号', desc: '藏书 180 万册，提供自习室与数字资源。' }
    ]
  };
  const MP_COLOR = { 位置: '#4cc2ff', 咖啡: '#c98b5a', 公园: '#3ed07f', 博物馆: '#b388ff', 地铁: '#4c8dff', 书店: '#f0a030', 医院: '#ff6b6b', 学校: '#ffc83d', 商场: '#ff8ad8', 餐厅: '#ff9f43', 酒店: '#9ad0ff', 车站: '#e0e0e0', 图书馆: '#7ad3c8', 夜市: '#ff7ab8' };
  const MP_MODE = {
    drive: { name: '驾车', v: 38, extra: 0, color: '#60cdff', dash: [] },
    walk: { name: '步行', v: 5, extra: 0, color: '#3ed07f', dash: [2, 8] },
    bus: { name: '公交', v: 21, extra: 4, color: '#ffb347', dash: [12, 8] }
  };
  const MP_SAT = (() => { const r = rnd(99); return Array.from({ length: 80 }, () => ({ x: r() * 2600, y: r() * 1900, w: 60 + r() * 260, h: 50 + r() * 200, a: 0.04 + r() * 0.1, dark: r() > 0.5 })); })();
  const MP_CONT = (() => { const r = rnd(31); return Array.from({ length: 8 }, () => ({ x: 200 + r() * 2200, y: 150 + r() * 1600, rx: 150 + r() * 260, ry: 110 + r() * 200 })); })();

  function createMap() {
    const view = { x: 1240, y: 900, z: 0.85 };
    let layer = 'road', sel = null, query = '';
    const route = { from: 'me', to: 'museum', mode: 'drive', pts: null, km: 0, min: 0 };
    let raf = 0, tween = 0, pulse = 0;
    const cl = cleaner();

    return WM.create({
      appId: 'map', title: '地图', icon: 'map', width: 1120, height: 700, minWidth: 700, minHeight: 460,
      content: `<div class="mp">
        <div class="mp-side">
          <div class="mp-search textbox">${Icon.glyph('search')}<input placeholder="搜索地点或类别"></div>
          <div class="mp-list"></div>
          <div class="mp-route">
            <div class="mp-rh">${Icon.glyph('flag')}<span>路线规划</span></div>
            <div class="mp-row"><span class="mp-k">起点</span><select class="mp-sel" data-k="from" aria-label="起点"></select></div>
            <div class="mp-row"><span class="mp-k">终点</span><select class="mp-sel" data-k="to" aria-label="终点"></select></div>
            <div class="mp-seg" data-k="mode"><button data-m="drive">驾车</button><button data-m="walk">步行</button><button data-m="bus">公交</button></div>
            <div class="mp-res"></div>
            <div class="mp-rbtn"><button class="btn" data-a="swap">${Icon.glyph('sort')}交换起终点</button><button class="btn" data-a="clear">清除路线</button></div>
          </div>
        </div>
        <div class="mp-map">
          <canvas></canvas>
          <div class="mp-tools">
            <div class="mp-seg" data-k="layer"><button data-l="road">道路</button><button data-l="sat">卫星</button><button data-l="terrain">地形</button></div>
            <div class="mp-zoom">
              <button class="icon-btn" data-a="zin" data-tip="放大">${Icon.glyph('plus')}</button>
              <button class="icon-btn" data-a="zout" data-tip="缩小">${Icon.glyph('zoom-out')}</button>
              <button class="icon-btn" data-a="me" data-tip="回到我的位置">${Icon.glyph('home')}</button>
            </div>
          </div>
          <div class="mp-info" hidden></div>
          <div class="mp-scale"><i></i><span></span></div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const cv = q('.mp-map canvas'), wrap = q('.mp-map'), listEl = q('.mp-list'), info = q('.mp-info');
        const scaleBar = q('.mp-scale i'), scaleTxt = q('.mp-scale span');
        const sels = { from: q('select[data-k="from"]'), to: q('select[data-k="to"]') };
        const P = id => MP.pois.find(p => p.id === id);

        [sels.from, sels.to].forEach(s => {
          const emptyOption = document.createElement('option');
          emptyOption.value = ''; emptyOption.textContent = '选择地点'; s.appendChild(emptyOption);
        });
        MP.pois.forEach(p => {
          [sels.from, sels.to].forEach(s => { const o = document.createElement('option'); o.value = p.id; o.textContent = `${p.name}（${p.type}）`; s.appendChild(o); });
        });
        sels.from.value = route.from; sels.to.value = route.to;

        const renderList = () => {
          const kw = query.trim().toLowerCase();
          const arr = MP.pois.filter(p => !kw || p.name.toLowerCase().includes(kw) || p.type.toLowerCase().includes(kw) || p.addr.toLowerCase().includes(kw));
          listEl.innerHTML = arr.length
            ? arr.map(p => `<div class="mp-item ${sel === p.id ? 'sel' : ''}" data-id="${p.id}">
                <span class="mp-dot" style="background:${MP_COLOR[p.type] || '#ccc'}"></span>
                <span class="mp-tx"><span class="mp-t">${esc(p.name)}</span><span class="mp-s">${esc(p.type)} · ${esc(p.addr)}</span></span>
                <span class="mp-r">${p.rating.toFixed(1)}</span>
              </div>`).join('')
            : `<div class="app-empty">没有找到与“${esc(query)}”相关的地点</div>`;
        };
        const showInfo = p => {
          if (!p) { info.hidden = true; info.innerHTML = ''; return; }
          info.hidden = false;
          info.innerHTML = `<div class="mp-ic-h"><span class="mp-dot" style="background:${MP_COLOR[p.type] || '#ccc'}"></span><b>${esc(p.name)}</b><span class="mp-ic-t">${esc(p.type)}</span><button class="icon-btn" data-a="closeinfo" data-tip="关闭">${Icon.glyph('close')}</button></div>
            <div class="mp-ic-b">${esc(p.desc)}</div>
            <div class="mp-ic-m">${Icon.glyph('star-fill')}<span>${p.rating.toFixed(1)}</span><span>·</span><span>${esc(p.addr)}</span></div>
            <div class="mp-ic-a"><button class="btn" data-a="setfrom">设为起点</button><button class="btn accent" data-a="setto">设为终点</button></div>`;
        };
        const select = (id, center) => {
          sel = id;
          const p = P(id);
          showInfo(p || null);
          renderList();
          if (p && center) flyTo(p.x, p.y);
        };
        const plan = () => {
          const a = P(route.from), b = P(route.to);
          root.querySelectorAll('[data-k="mode"] button').forEach(x => x.classList.toggle('on', x.dataset.m === route.mode));
          if (!a || !b || a.id === b.id) {
            route.pts = null;
            route.km = route.min = 0;
            q('.mp-res').innerHTML = !a && !b
              ? '<span class="mp-warn">请选择起点和终点</span>'
              : a && b && a.id === b.id ? '<span class="mp-warn">起点与终点相同，请重新选择</span>'
                : `<span class="mp-warn">请选择${!a ? '起点' : '终点'}</span>`;
            draw(); return;
          }
          const ya = near(MP.hy, a.y), xb = near(MP.vx, b.x);
          route.pts = [[a.x, a.y], [a.x, ya], [xb, ya], [xb, b.y], [b.x, b.y]];
          let len = 0;
          for (let i = 1; i < route.pts.length; i++) len += Math.hypot(route.pts[i][0] - route.pts[i - 1][0], route.pts[i][1] - route.pts[i - 1][1]);
          const m = MP_MODE[route.mode];
          route.km = (len * 4) / 1000;
          route.min = Math.max(1, Math.round((route.km / m.v) * 60 + m.extra));
          q('.mp-res').innerHTML = `<div class="mp-res1"><b>${route.km.toFixed(1)} 公里</b><span>约 ${route.min} 分钟</span></div>
            <div class="mp-res2">${m.name} · ${route.mode === 'bus' ? '含 4 分钟候车' : route.mode === 'walk' ? '沿人行道步行' : '经城市主干道'}</div>`;
          draw();
        };
        const draw = () => {
          const f = fit(cv);
          if (!f) return;
          const { c, W, H } = f;
          const z = view.z, ox = W / 2 - view.x * z, oy = H / 2 - view.y * z;
          const X = v => v * z + ox, Y = v => v * z + oy;
          if (layer === 'sat') {
            c.fillStyle = '#0d1915'; c.fillRect(0, 0, W, H);
            MP_SAT.forEach(p => { c.fillStyle = p.dark ? `rgba(0,0,0,${p.a})` : `rgba(120,190,150,${p.a})`; c.fillRect(X(p.x), Y(p.y), p.w * z, p.h * z); });
          } else if (layer === 'terrain') {
            c.fillStyle = '#241f16'; c.fillRect(0, 0, W, H);
            MP_CONT.forEach(k => {
              for (let i = 5; i >= 1; i--) {
                c.beginPath(); c.ellipse(X(k.x), Y(k.y), (k.rx * z * i) / 5, (k.ry * z * i) / 5, 0, 0, 6.28);
                c.fillStyle = `rgba(${140 + i * 16},${112 + i * 12},${64 + i * 8},.10)`; c.fill();
                c.strokeStyle = 'rgba(230,200,150,.3)'; c.lineWidth = 1; c.stroke();
              }
            });
          } else { c.fillStyle = '#161c22'; c.fillRect(0, 0, W, H); }

          MP.parks.forEach(p => {
            c.fillStyle = layer === 'sat' ? '#17422c' : layer === 'terrain' ? '#2d3d22' : '#1e4b35';
            c.beginPath();
            if (c.roundRect) c.roundRect(X(p.x), Y(p.y), p.w * z, p.h * z, 10 * z); else c.rect(X(p.x), Y(p.y), p.w * z, p.h * z);
            c.fill();
          });
          /* 河流 */
          c.lineJoin = 'round'; c.lineCap = 'round';
          c.strokeStyle = layer === 'sat' ? '#0f3350' : layer === 'terrain' ? '#24475e' : '#1a4566';
          c.lineWidth = 70 * z;
          c.beginPath();
          MP.river.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
          c.stroke();
          /* 道路 */
          const roadCol = layer === 'sat' ? '#5c6672' : layer === 'terrain' ? '#6d614c' : '#39434f';
          const majorCol = layer === 'sat' ? '#7d8794' : layer === 'terrain' ? '#8a7b5e' : '#4d5b6b';
          c.fillStyle = roadCol;
          MP.vx.forEach(x => c.fillRect(X(x) - 7 * z, 0, 14 * z, H));
          MP.hy.forEach(y => c.fillRect(0, Y(y) - 7 * z, W, 14 * z));
          c.fillStyle = majorCol;
          MP.majorV.forEach(x => c.fillRect(X(x) - 13 * z, 0, 26 * z, H));
          MP.majorH.forEach(y => c.fillRect(0, Y(y) - 13 * z, W, 26 * z));
          if (layer === 'road') {
            c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.setLineDash([10 * z, 12 * z]);
            MP.majorV.forEach(x => { c.beginPath(); c.moveTo(X(x), 0); c.lineTo(X(x), H); c.stroke(); });
            MP.majorH.forEach(y => { c.beginPath(); c.moveTo(0, Y(y)); c.lineTo(W, Y(y)); c.stroke(); });
            c.setLineDash([]);
          }
          /* 公园名 */
          c.font = `12px ${CANVAS_FONT}`; c.textAlign = 'center';
          MP.parks.forEach(p => { c.fillStyle = 'rgba(160,230,190,.75)'; c.fillText(p.name, X(p.x + p.w / 2), Y(p.y + p.h / 2) + 4); });
          /* 路线 */
          if (route.pts) {
            const m = MP_MODE[route.mode];
            const path = () => { c.beginPath(); route.pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); };
            c.setLineDash([]); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 9; path(); c.stroke();
            c.strokeStyle = m.color; c.lineWidth = 5; c.setLineDash(m.dash); path(); c.stroke();
            c.setLineDash([]);
            if (route.mode === 'bus') {
              [0.34, 0.67].forEach(k => {
                const i = Math.min(route.pts.length - 2, Math.floor(k * (route.pts.length - 1)));
                const a = route.pts[i], b = route.pts[i + 1];
                c.fillStyle = '#fff'; c.beginPath(); c.arc(X(a[0] + (b[0] - a[0]) * 0.5), Y(a[1] + (b[1] - a[1]) * 0.5), 5, 0, 6.28); c.fill();
                c.strokeStyle = m.color; c.lineWidth = 2; c.stroke();
              });
            }
            const s = route.pts[0], e = route.pts[route.pts.length - 1];
            c.fillStyle = '#3ed07f'; c.beginPath(); c.arc(X(s[0]), Y(s[1]), 7, 0, 6.28); c.fill();
            c.fillStyle = '#ff6b6b'; c.beginPath(); c.arc(X(e[0]), Y(e[1]), 7, 0, 6.28); c.fill();
          }
          /* POI */
          MP.pois.forEach(p => {
            const sx = X(p.x), sy = Y(p.y);
            if (sx < -30 || sy < -30 || sx > W + 30 || sy > H + 30) return;
            const col = MP_COLOR[p.type] || '#ccc';
            const isSel = sel === p.id;
            const kw = query.trim().toLowerCase();
            const hit = !kw || p.name.toLowerCase().includes(kw) || p.type.toLowerCase().includes(kw);
            if (isSel) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, 13, 0, 6.28); c.stroke(); }
            c.globalAlpha = hit ? 1 : 0.25;
            c.fillStyle = col; c.beginPath(); c.arc(sx, sy, isSel ? 8 : 6.5, 0, 6.28); c.fill();
            c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke();
            if (z >= 0.72 || isSel) {
              c.font = `${isSel ? '600 13px' : '12px'} ${CANVAS_FONT}`;
              c.textAlign = 'left';
              c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)';
              c.strokeText(p.name, sx + 12, sy + 4);
              c.fillStyle = isSel ? '#fff' : 'rgba(255,255,255,.86)';
              c.fillText(p.name, sx + 12, sy + 4);
            }
            c.globalAlpha = 1;
          });
          /* 我的位置 */
          const me = P('me');
          const pr = 10 + (pulse % 20);
          c.strokeStyle = `rgba(76,194,255,${(0.7 - (pulse % 20) / 28).toFixed(2)})`; c.lineWidth = 2;
          c.beginPath(); c.arc(X(me.x), Y(me.y), pr, 0, 6.28); c.stroke();
          c.fillStyle = '#4cc2ff'; c.beginPath(); c.arc(X(me.x), Y(me.y), 5, 0, 6.28); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
          /* 比例尺 */
          const meters = [100, 200, 500, 1000, 2000, 5000].find(m => (m / 4) * z >= 60) || 5000;
          scaleBar.style.width = Math.round((meters / 4) * z) + 'px';
          scaleTxt.textContent = meters >= 1000 ? `${meters / 1000} 公里` : `${meters} 米`;
        };
        const zoomAt = (sx, sy, k) => {
          const cw = cv.clientWidth, ch = cv.clientHeight;
          const wx = view.x + (sx - cw / 2) / view.z, wy = view.y + (sy - ch / 2) / view.z;
          view.z = clamp(view.z * k, 0.35, 3);
          view.x = clamp(wx - (sx - cw / 2) / view.z, 0, MP.W);
          view.y = clamp(wy - (sy - ch / 2) / view.z, 0, MP.H);
          draw();
        };
        const flyTo = (tx, ty) => {
          cancelAnimationFrame(tween);
          const sx = view.x, sy = view.y, t0 = performance.now();
          const step = now => {
            if (!alive(w)) { tween = 0; return; }
            const k = clamp((now - t0) / 380, 0, 1), e = 1 - Math.pow(1 - k, 3);
            view.x = sx + (tx - sx) * e; view.y = sy + (ty - sy) * e;
            draw();
            if (k < 1) tween = requestAnimationFrame(step); else tween = 0;
          };
          tween = requestAnimationFrame(step);
        };
        const hitTest = (sx, sy) => {
          const cw = cv.clientWidth, ch = cv.clientHeight;
          const z = view.z, ox = cw / 2 - view.x * z, oy = ch / 2 - view.y * z;
          let best = null, bd = 15;
          MP.pois.forEach(p => { const d = Math.hypot(p.x * z + ox - sx, p.y * z + oy - sy); if (d < bd) { bd = d; best = p; } });
          return best;
        };

        /* 拖拽平移 + 点击选中 */
        let drag = null;
        cv.addEventListener('pointerdown', e => {
          if (e.button !== 0) return;
          try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件没有可捕获的指针 */ }
          drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: 0 };
        });
        cv.addEventListener('pointermove', e => {
          if (!drag) return;
          const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
          view.x = clamp(drag.vx - dx / view.z, 0, MP.W);
          view.y = clamp(drag.vy - dy / view.z, 0, MP.H);
          draw();
        });
        const endDrag = e => {
          if (!drag) return;
          const moved = drag.moved;
          drag = null;
          if (moved < 5) {
            const r = cv.getBoundingClientRect();
            const p = hitTest(e.clientX - r.left, e.clientY - r.top);
            select(p ? p.id : null, false);
            draw();
          }
        };
        cv.addEventListener('pointerup', endDrag);
        cv.addEventListener('pointercancel', () => { drag = null; });
        cv.addEventListener('wheel', e => {
          e.preventDefault();
          const r = cv.getBoundingClientRect();
          zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.15 : 1 / 1.15);
        }, { passive: false });

        q('.mp-tools').addEventListener('click', e => {
          const l = e.target.closest('[data-l]');
          const a = e.target.closest('[data-a]');
          if (l) { layer = l.dataset.l; root.querySelectorAll('[data-k="layer"] button').forEach(x => x.classList.toggle('on', x === l)); draw(); return; }
          if (!a) return;
          if (a.dataset.a === 'zin') zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1.25);
          else if (a.dataset.a === 'zout') zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1 / 1.25);
          else if (a.dataset.a === 'me') { const me = P('me'); select('me', true); view.z = Math.max(view.z, 0.9); draw(); }
        });
        q('.mp-route').addEventListener('click', e => {
          const m = e.target.closest('[data-m]');
          const a = e.target.closest('[data-a]');
          if (m) { route.mode = m.dataset.m; plan(); return; }
          if (!a) return;
          if (a.dataset.a === 'swap') { const t = route.from; route.from = route.to; route.to = t; sels.from.value = route.from; sels.to.value = route.to; plan(); }
          else if (a.dataset.a === 'clear') { route.from = route.to = ''; sels.from.value = ''; sels.to.value = ''; plan(); }
        });
        sels.from.addEventListener('change', () => { route.from = sels.from.value; plan(); });
        sels.to.addEventListener('change', () => { route.to = sels.to.value; plan(); });
        const searchInput = q('.mp-search input');
        const search = () => {
          query = searchInput.value;
          sel = null;
          showInfo(null);
          renderList();
          draw();
          const kw = query.trim().toLowerCase();
          if (!kw) return;
          const first = MP.pois.find(p => p.name.toLowerCase().includes(kw) || p.type.toLowerCase().includes(kw) || p.addr.toLowerCase().includes(kw));
          if (first) select(first.id, true);
        };
        searchInput.addEventListener('input', () => { query = searchInput.value; renderList(); draw(); });
        searchInput.addEventListener('keydown', e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          search();
        });
        listEl.addEventListener('click', e => { const it = e.target.closest('.mp-item'); if (it) select(it.dataset.id, true); });
        info.addEventListener('click', e => {
          const a = e.target.closest('[data-a]');
          if (!a || !sel) return;
          const p = P(sel);
          if (a.dataset.a === 'closeinfo') { select(null, false); draw(); }
          else if (a.dataset.a === 'setfrom') { route.from = p.id; sels.from.value = p.id; plan(); }
          else if (a.dataset.a === 'setto') { route.to = p.id; sels.to.value = p.id; plan(); }
        });

        renderList();
        root.querySelectorAll('[data-k="layer"] button').forEach(x => x.classList.toggle('on', x.dataset.l === layer));
        plan();
        const loop = () => {
          if (!alive(w)) { raf = 0; return; }
          pulse += 0.35;
          draw();
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        w.onClose = () => { cancelAnimationFrame(raf); cancelAnimationFrame(tween); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     Visual Studio Code
     ========================================================================== */
  const CD_FILES = {
    'main.js': `// 入口文件：演示 console.log 输出
const names = ['世界', 'Windows 11', 'Trae'];

function greet(name) {
  return '你好，' + name + '！';
}

for (const n of names) {
  console.log(greet(n));
}

function fib(n) {
  const out = [0, 1];
  for (let i = 2; i < n; i++) out.push(out[i - 1] + out[i - 2]);
  return out;
}

console.log('前 10 个斐波那契数：', fib(10).join(', '));
console.log('1~5 的平方和 =', [1, 2, 3, 4, 5].reduce((a, b) => a + b * b, 0));
`,
    'utils.js': `// 工具函数集合
function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatTime(sec) {
  return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
}

console.log('clamp(15, 0, 10) =', clamp(15, 0, 10));
console.log('formatTime(125) =', formatTime(125));
`,
    'README.md': `# 项目示例

这是 Visual Studio Code 窗口里的示例项目，位于 文档\\项目。

- main.js：入口文件，点击“运行”查看输出
- utils.js：工具函数
- data.json：示例数据

## 快捷键

- Ctrl + S：保存当前文件
- Tab：插入两个空格
`,
    'data.json': `{
  "name": "win11-web",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "start": "node main.js"
  },
  "keywords": ["windows", "desktop", "web"]
}
`
  };
  const CD_LANG = { js: 'JavaScript', json: 'JSON', md: 'Markdown', html: 'HTML', css: 'CSS', txt: '纯文本' };
  const cdSize = t => (Math.max(1, Math.round(t.length / 1024 * 10) / 10)) + ' KB';

  function createCode() {
    const cl = cleaner();
    let tabs = [], active = -1, untitled = 0, msgTimer = 0, treeCollapsed = false, closeConfirm = null;

    return WM.create({
      appId: 'code', title: 'Visual Studio Code', icon: 'code', tabbed: true, width: 1120, height: 700, minWidth: 700, minHeight: 440,
      content: `<div class="cd">
        <div class="cd-side">
          <div class="cd-side-h"><span>资源管理器</span><button class="icon-btn" data-a="refresh" data-tip="刷新文件树">${Icon.glyph('refresh')}</button></div>
          <div class="cd-tree"></div>
        </div>
        <div class="cd-main">
          <div class="cd-toolbar">
            <button class="btn" data-a="new">${Icon.glyph('plus')}新建文件</button>
            <button class="btn" data-a="save">${Icon.glyph('save')}保存</button>
            <button class="btn accent" data-a="run">${Icon.glyph('play')}运行</button>
            <span class="cd-file"></span>
          </div>
          <div class="cd-editor">
            <div class="cd-gutter"></div>
            <textarea class="cd-area" spellcheck="false" wrap="off"></textarea>
            <div class="cd-empty" hidden>从左侧文件树打开一个文件，或点击“新建文件”开始编辑。</div>
          </div>
          <div class="cd-out">
            <div class="cd-out-h"><span>输出</span><span class="cd-out-c"></span><span class="cd-sp"></span><button class="btn cd-mini" data-a="clearout">${Icon.glyph('trash')}清空</button></div>
            <div class="cd-out-b"></div>
          </div>
          <div class="cd-status">
            <span class="cd-st-pos">行 1，列 1</span><span class="cd-st-lang">—</span><span class="cd-sp"></span>
            <span class="cd-st-msg"></span><span class="cd-st-save"></span>
          </div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const area = q('.cd-area'), gutter = q('.cd-gutter'), empty = q('.cd-empty'), tree = q('.cd-tree');
        const outB = q('.cd-out-b'), outC = q('.cd-out-c'), fileEl = q('.cd-file');
        const posEl = q('.cd-st-pos'), langEl = q('.cd-st-lang'), saveEl = q('.cd-st-save'), msgEl = q('.cd-st-msg');

        /* 准备项目文件夹 */
        const docs = FSUtil.userDir().children['文档'];
        if (!docs.children['项目']) docs.children['项目'] = FSUtil.d({}, FSUtil.nowStr());
        const proj = docs.children['项目'];
        Object.entries(CD_FILES).forEach(([name, text]) => {
          if (!proj.children[name]) proj.children[name] = FSUtil.f('txt', FSUtil.nowStr(), cdSize(text), { text });
        });

        const cur = () => tabs[active] || null;
        const renderTree = () => {
          const names = Object.keys(proj.children).sort();
          const t = cur();
          tree.innerHTML = `<div class="cd-node dir" data-a="toggle-tree" role="button" tabindex="0" aria-expanded="${!treeCollapsed}">${Icon.glyph(treeCollapsed ? 'chevron-right' : 'chevron-down')}${Icon.glyph('folder')}<span>项目</span></div>` +
            (treeCollapsed ? '' : names.map(n => `<div class="cd-node file ${t && t.name === n ? 'sel' : ''}" data-name="${esc(n)}">${Icon.glyph('doc')}<span>${esc(n)}</span>${tabs.some(x => x.name === n && x.dirty) ? '<i class="cd-dot"></i>' : ''}</div>`).join(''));
        };
        const renderTabs = () => {
          w.tabsEl.innerHTML = tabs.map((t, i) => `<div class="wtab ${i === active ? 'active' : ''}" data-t="${i}">${Icon.html('code', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">${esc(t.name)}${t.dirty ? ' ●' : ''}</span><span class="x" data-x="${i}">${Icon.glyph('close')}</span></div>`).join('') +
            `<button class="wtab-new" data-new="1" data-tip="新建文件">${Icon.glyph('plus')}</button>`;
        };
        const renderGutter = () => {
          const n = area.value.split('\n').length;
          if (gutter.childElementCount !== n) { let s = ''; for (let i = 1; i <= n; i++) s += `<div>${i}</div>`; gutter.innerHTML = s; }
        };
        const syncStatus = () => {
          const t = cur();
          if (!t) { posEl.textContent = '行 1，列 1'; langEl.textContent = '—'; saveEl.textContent = ''; fileEl.textContent = ''; return; }
          const before = area.value.slice(0, area.selectionStart);
          const lines = before.split('\n');
          const ln = lines.length, col = lines[lines.length - 1].length + 1;
          posEl.textContent = `行 ${ln}，列 ${col}`;
          langEl.textContent = CD_LANG[(t.name.split('.').pop() || '').toLowerCase()] || '纯文本';
          saveEl.textContent = t.dirty ? '未保存' : '已保存';
          saveEl.classList.toggle('dirty', t.dirty);
          fileEl.textContent = `文档\\项目\\${t.name}`;
          [...gutter.children].forEach((d, i) => d.classList.toggle('cur', i === ln - 1));
        };
        const setEditor = () => {
          const t = cur();
          area.hidden = !t; gutter.hidden = !t; empty.hidden = !!t;
          area.value = t ? t.text : '';
          renderGutter();
          gutter.scrollTop = area.scrollTop = 0;
          syncStatus();
        };
        const refresh = () => { renderTabs(); renderTree(); syncStatus(); };
        const activate = i => { active = i; setEditor(); refresh(); };
        const openFile = name => {
          const node = proj.children[name];
          if (!node) return;
          const i = tabs.findIndex(t => t.name === name);
          if (i >= 0) { activate(i); return; }
          tabs.push({ name, text: node.text || '', dirty: false });
          activate(tabs.length - 1);
        };
        const newFile = () => {
          treeCollapsed = false;
          let name;
          do { name = `新建文件-${++untitled}.js`; } while (proj.children[name]);
          tabs.push({ name, text: '', dirty: true });
          activate(tabs.length - 1);
          area.focus();
        };
        const closeTab = i => {
          const t = tabs[i];
          if (!t) return;
          const finish = () => {
            tabs.splice(i, 1);
            if (active >= tabs.length) active = tabs.length - 1;
            else if (active > i) active--;
            setEditor(); refresh();
          };
          if (t.dirty) confirmClose([t], finish);
          else finish();
        };
        const say = msg => {
          msgEl.textContent = msg;
          clearTimeout(msgTimer);
          msgTimer = setTimeout(() => { msgEl.textContent = ''; }, 2600);
          cl.add(() => clearTimeout(msgTimer));
        };
        const storeTab = t => {
          t.text = t === cur() ? area.value : t.text;
          proj.children[t.name] = FSUtil.f('txt', FSUtil.nowStr(), cdSize(t.text), { text: t.text });
          t.dirty = false;
        };
        const save = () => {
          const t = cur();
          if (!t) { say('没有打开的文件'); return; }
          storeTab(t);
          refresh();
          FSUtil.fsChanged();
          say(`已保存 文档\\项目\\${t.name}`);
          Shell.toast('Visual Studio Code', `已保存“${t.name}”`);
        };
        function confirmClose(dirtyTabs, after) {
          if (closeConfirm) return;
          const names = dirtyTabs.map(t => t.name).join('、');
          closeConfirm = document.createElement('div');
          closeConfirm.className = 'cd-confirm';
          closeConfirm.innerHTML = `<div class="cd-dialog" role="dialog" aria-modal="true" aria-labelledby="cd-confirm-title">
            <div class="cd-dialog-t" id="cd-confirm-title">保存对 ${esc(names)} 的更改？</div>
            <div class="cd-dialog-s">未保存的更改将丢失。保存后再关闭，或选择“不保存”继续。</div>
            <div class="cd-dialog-actions">
              <button class="btn" data-close="cancel">取消</button>
              <button class="btn" data-close="discard">不保存</button>
              <button class="btn accent" data-close="save">保存</button>
            </div>
          </div>`;
          w.contentEl.appendChild(closeConfirm);
          const done = action => {
            if (!closeConfirm) return;
            closeConfirm.remove();
            closeConfirm = null;
            if (action === 'cancel') return;
            if (action === 'save') {
              dirtyTabs.forEach(storeTab);
              refresh();
              FSUtil.fsChanged();
            }
            after();
          };
          closeConfirm.addEventListener('click', e => {
            const b = e.target.closest('[data-close]');
            if (b) done(b.dataset.close);
          });
          closeConfirm.querySelector('[data-close="cancel"]').focus();
        }
        const requestWindowClose = () => {
          if (closeConfirm) return false;
          if (cur()) cur().text = area.value;
          const dirty = tabs.filter(t => t.dirty);
          if (dirty.length) { confirmClose(dirty, () => WM.close(w, true)); return false; }
          return true;
        };
        closeGuards.set(w.id, requestWindowClose);
        const guardCaptionClose = e => {
          if (!e.target.closest('.cap-close') || !tabs.some(t => t.dirty)) return;
          if (e.type === 'click' || e.pointerType !== 'mouse') {
            e.preventDefault();
            e.stopImmediatePropagation();
            WM.close(w);
          }
        };
        const capClose = w.el.querySelector('.cap-close');
        capClose.addEventListener('pointerup', guardCaptionClose, true);
        capClose.addEventListener('click', guardCaptionClose, true);
        const outAppend = (text, cls) => {
          const d = document.createElement('div');
          d.className = 'cd-line' + (cls ? ' ' + cls : '');
          d.textContent = text;
          outB.appendChild(d);
          outB.scrollTop = outB.scrollHeight;
          outC.textContent = outB.childElementCount + ' 行';
        };
        const run = () => {
          const t = cur();
          if (!t) { outAppend('没有打开的文件，请先从左侧打开一个文件。', 'warn'); return; }
          outAppend(`▶ 运行 ${t.name}`, 'cmd');
          const fmt = v => { if (typeof v === 'string') return v; try { return JSON.stringify(v); } catch (e) { return String(v); } };
          const logs = [];
          const fake = {
            log: (...a) => logs.push(['log', a.map(fmt).join(' ')]),
            info: (...a) => logs.push(['info', a.map(fmt).join(' ')]),
            warn: (...a) => logs.push(['warn', a.map(fmt).join(' ')]),
            error: (...a) => logs.push(['err', a.map(fmt).join(' ')])
          };
          let ret;
          try {
            ret = new Function('console', t.text)(fake);
            logs.forEach(([k, s]) => outAppend(s, k));
            if (ret !== undefined) outAppend('=> ' + fmt(ret), 'log');
            if (!logs.length && ret === undefined) outAppend('（程序运行结束，没有输出）', 'dim');
          } catch (err) {
            logs.forEach(([k, s]) => outAppend(s, k));
            outAppend('✖ ' + (err && err.message ? err.message : String(err)), 'err');
          }
        };

        w.tabsEl.onclick = e => {
          const x = e.target.closest('[data-x]');
          if (x) { closeTab(+x.dataset.x); return; }
          if (e.target.closest('[data-new]')) { newFile(); return; }
          const tb = e.target.closest('[data-t]');
          if (tb) activate(+tb.dataset.t);
        };
        const toggleTree = () => { treeCollapsed = !treeCollapsed; renderTree(); };
        tree.addEventListener('click', e => {
          if (e.target.closest('[data-a="toggle-tree"]')) { toggleTree(); return; }
          const n = e.target.closest('.cd-node.file');
          if (n) openFile(n.dataset.name);
        });
        tree.addEventListener('keydown', e => {
          if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-a="toggle-tree"]')) {
            e.preventDefault(); toggleTree();
          }
        });
        q('.cd-side-h').addEventListener('click', e => { if (e.target.closest('[data-a="refresh"]')) { renderTree(); say('文件树已刷新'); } });
        q('.cd-toolbar').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          if (!b) return;
          if (b.dataset.a === 'new') newFile();
          else if (b.dataset.a === 'save') save();
          else if (b.dataset.a === 'run') run();
        });
        q('.cd-out-h').addEventListener('click', e => {
          if (!e.target.closest('[data-a="clearout"]')) return;
          outB.innerHTML = '';
          outC.textContent = '0 行';
        });
        const onInput = () => {
          const t = cur();
          if (!t) return;
          t.text = area.value;
          if (!t.dirty) { t.dirty = true; renderTabs(); renderTree(); }
          renderGutter();
          syncStatus();
        };
        area.addEventListener('input', onInput);
        area.addEventListener('scroll', () => { gutter.scrollTop = area.scrollTop; });
        ['keyup', 'click', 'select', 'focus'].forEach(ev => area.addEventListener(ev, syncStatus));
        area.addEventListener('keydown', e => {
          if (e.key !== 'Tab' || !cur()) return;
          e.preventDefault();
          const s = area.selectionStart, en = area.selectionEnd;
          area.value = area.value.slice(0, s) + '  ' + area.value.slice(en);
          area.selectionStart = area.selectionEnd = s + 2;
          onInput();
        });
        const onKey = e => {
          if (!alive(w) || (WM.active() !== w && !w.el.contains(document.activeElement))) return;
          if (closeConfirm && e.key === 'Escape') {
            e.preventDefault();
            closeConfirm.querySelector('[data-close="cancel"]').click();
            return;
          }
          if (closeConfirm) return;
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
        };
        window.addEventListener('keydown', onKey);
        cl.add(() => window.removeEventListener('keydown', onKey));

        renderTree();
        openFile('main.js');
        outAppend('输出面板：点击“运行”执行当前文件，console.log 的内容会显示在这里。', 'dim');
        w.onClose = () => { closeGuards.delete(w.id); w.tabsEl.onclick = null; cl.run(); };
      }
    });
  }

  /* ==========================================================================
     Xbox 应用
     ========================================================================== */
  const XB_GAMES = [
    { id: 'solitaire', name: 'Microsoft Solitaire Collection', icon: 'cards', desc: '经典克朗代克纸牌：发牌、翻牌、撤销与提示一应俱全。', got: 12, total: 20, last: '昨天' },
    { id: 'minecraft', name: 'Minecraft', icon: 'gamepad', desc: '在程序生成的方块世界中探索、挖掘与建造。', got: 7, total: 15, last: '3 天前' },
    { id: 'forza', name: 'Forza Horizon 5', icon: 'gamepad', desc: '俯视角街机赛车：三条圈数、三名对手、实时排名。', got: 18, total: 30, last: '上周' }
  ];
  const XB_ACH = [
    { id: 'a1', game: 'solitaire', name: '初次洗牌', desc: '完成一局纸牌的发牌。', pts: 10, state: 'claimed' },
    { id: 'a2', game: 'solitaire', name: '四色归位', desc: '把四张 A 全部放入回收区。', pts: 20, state: 'ready' },
    { id: 'a3', game: 'solitaire', name: '稳扎稳打', desc: '在一局中移动 50 次牌。', pts: 30, state: 'locked' },
    { id: 'a4', game: 'minecraft', name: '第一块方块', desc: '在世界中放置任意一个方块。', pts: 10, state: 'claimed' },
    { id: 'a5', game: 'minecraft', name: '矿工生涯', desc: '累计破坏 20 个方块。', pts: 20, state: 'ready' },
    { id: 'a6', game: 'minecraft', name: '昼夜交替', desc: '把世界切换到夜晚。', pts: 15, state: 'locked' },
    { id: 'a7', game: 'forza', name: '首次冲线', desc: '完成一场比赛。', pts: 20, state: 'ready' },
    { id: 'a8', game: 'forza', name: '干净利落', desc: '单圈不发生碰撞。', pts: 40, state: 'locked' },
    { id: 'a9', game: 'forza', name: '极速传说', desc: '时速超过 200 公里。', pts: 30, state: 'claimed' }
  ];
  const XB_FRIENDS = [
    { id: 'f1', name: '林晓雨', tag: 'XiaoYu#2041', status: '在线', game: '正在玩 Forza Horizon 5', color: '#3c8fe6', msgs: [['them', '晚上一起跑两圈？'], ['me', '好，八点上线。']] },
    { id: 'f2', name: '陈默', tag: 'ChenMo#7788', status: '游戏中', game: '正在玩 Minecraft', color: '#3ed07f', msgs: [['them', '我建了个新存档，种子是 2026。']] },
    { id: 'f3', name: '王梓涵', tag: 'ZiHan#1302', status: '在线', game: '正在玩 Microsoft Solitaire Collection', color: '#ff8ad8', msgs: [] },
    { id: 'f4', name: '赵北', tag: 'ZhaoBei#9001', status: '离线', game: '上次在线 2 小时前', color: '#ffc83d', msgs: [['them', '周末打牌吗？']] },
    { id: 'f5', name: '周若楠', tag: 'RuoNan#5512', status: '离线', game: '上次在线 昨天', color: '#b388ff', msgs: [] }
  ];
  const XB_REPLY = ['好呀，马上来。', '等我两分钟，我把这一局打完。', '哈哈，没问题。', '我现在有空，来吧。', '这个主意不错。', '稍等，我先上线。'];

  function createXbox() {
    let tab = 'lib', filter = 'all', fid = 'f1';
    const timers = [];
    const cl = cleaner();

    return WM.create({
      appId: 'xbox', title: 'Xbox', icon: 'xbox', width: 1040, height: 680, minWidth: 680, minHeight: 440,
      content: `<div class="xb app">
        <div class="app-side">
          <div class="xb-me"><div class="xb-av">J</div><div class="xb-me-tx"><div class="xb-nm">Jack</div><div class="xb-sc">玩家分数 <b>0</b></div></div></div>
          <div class="app-nav-item sel" data-tab="lib">${Icon.glyph('apps')}<span>游戏库</span></div>
          <div class="app-nav-item" data-tab="ach">${Icon.glyph('star')}<span>成就</span><span class="cnt"></span></div>
          <div class="app-nav-item" data-tab="fr">${Icon.glyph('chat')}<span>好友</span><span class="cnt">${XB_FRIENDS.length}</span></div>
        </div>
        <div class="app-main"></div>
      </div>`,
      onMount(w, root) {
        const main = root.querySelector('.app-main');
        const navs = [...root.querySelectorAll('.app-nav-item')];
        const score = () => XB_ACH.filter(a => a.state === 'claimed').reduce((s, a) => s + a.pts, 0);
        const gameName = id => (XB_GAMES.find(g => g.id === id) || {}).name || id;

        const renderLib = () => {
          main.innerHTML = `<div class="app-title">游戏库</div>
            <div class="app-sub">已安装 ${XB_GAMES.length} 款游戏 · 点击“开始游戏”会直接打开对应的游戏窗口</div>
            <div class="xb-grid">${XB_GAMES.map(g => `<div class="card xb-card">
              <div class="xb-ic">${Icon.html(g.icon, 56)}</div>
              <div class="xb-tx">
                <div class="xb-t">${esc(g.name)}</div>
                <div class="xb-d">${esc(g.desc)}</div>
                <div class="xb-m">${Icon.glyph('star-fill')}<span>成就 ${g.got} / ${g.total}</span>
                  <span class="xb-bar"><i style="width:${Math.round((g.got / g.total) * 100)}%"></i></span>
                  <span class="xb-last">上次游玩：${g.last}</span></div>
              </div>
              <button class="btn accent xb-play" data-play="${g.id}">${Icon.glyph('play')}开始游戏</button>
            </div>`).join('')}</div>`;
        };
        const renderAch = () => {
          const claimed = XB_ACH.filter(a => a.state === 'claimed').length;
          const list = XB_ACH.filter(a => (filter === 'all' ? true : filter === 'claimed' ? a.state === 'claimed' : a.state !== 'claimed'));
          main.innerHTML = `<div class="app-title">成就</div>
            <div class="app-sub">已解锁 ${claimed} / ${XB_ACH.length} · 玩家分数 ${score()} · 可领取 ${XB_ACH.filter(a => a.state === 'ready').length} 项</div>
            <div class="xb-filter">
              <button class="btn ${filter === 'all' ? 'accent' : ''}" data-f="all">全部</button>
              <button class="btn ${filter === 'claimed' ? 'accent' : ''}" data-f="claimed">已解锁</button>
              <button class="btn ${filter === 'open' ? 'accent' : ''}" data-f="open">未解锁</button>
            </div>
            <div class="xb-achs">${list.length ? list.map(a => `<div class="ck-item xb-ach ${a.state}">
              <div class="xb-ach-ic">${Icon.glyph(a.state === 'locked' ? 'lock' : 'star-fill')}</div>
              <div class="tx"><div class="t">${esc(a.name)}<span class="xb-pts">${a.pts} 分</span></div>
                <div class="s">${esc(gameName(a.game))} · ${esc(a.desc)}</div></div>
              ${a.state === 'ready' ? `<button class="btn accent" data-claim="${a.id}">领取成就</button>` : `<span class="xb-st">${a.state === 'claimed' ? '已解锁' : '未解锁'}</span>`}
            </div>`).join('') : '<div class="app-empty">该筛选条件下没有成就</div>'}</div>`;
        };
        const renderFr = (focusInput = false, draftOverride = null) => {
          const f = XB_FRIENDS.find(x => x.id === fid) || XB_FRIENDS[0];
          const oldInput = main.querySelector('.xb-input input');
          const draft = draftOverride != null ? draftOverride : (oldInput ? oldInput.value : '');
          const restoreFocus = focusInput || (oldInput && document.activeElement === oldInput);
          main.innerHTML = `<div class="xb-fr">
            <div class="xb-flist">${XB_FRIENDS.map(x => `<div class="xb-fitem ${x.id === fid ? 'sel' : ''}" data-fid="${x.id}">
              <div class="xb-av" style="background:${x.color}">${esc(x.name[0])}</div>
              <div class="xb-tx"><div class="xb-t">${esc(x.name)}<span class="xb-tag">${esc(x.tag)}</span></div><div class="xb-s">${esc(x.game)}</div></div>
              <span class="xb-dot ${x.status === '离线' ? 'off' : ''}"></span>
            </div>`).join('')}</div>
            <div class="xb-chat">
              <div class="xb-chat-h">
                <div class="xb-av" style="background:${f.color}">${esc(f.name[0])}</div>
                <div class="xb-tx"><div class="xb-t">${esc(f.name)}</div><div class="xb-s">${esc(f.status)} · ${esc(f.game)}</div></div>
                <span class="cd-sp"></span>
                <button class="btn" data-a="invite">${Icon.glyph('gamepad')}邀请对战</button>
              </div>
              <div class="xb-thread">${f.msgs.length ? f.msgs.map(m => `<div class="xb-msg ${m[0] === 'me' ? 'me' : ''}">${esc(m[1])}</div>`).join('') : '<div class="app-empty">还没有聊天记录，发一条消息打个招呼吧。</div>'}</div>
              <div class="xb-input"><div class="textbox"><input placeholder="发送消息给 ${esc(f.name)}" value="${esc(draft)}"></div><button class="btn accent" data-a="send">${Icon.glyph('send')}发送</button></div>
            </div>
          </div>`;
          const th = main.querySelector('.xb-thread');
          th.scrollTop = th.scrollHeight;
          if (restoreFocus) {
            const inp = main.querySelector('.xb-input input');
            inp.focus();
            const end = inp.value.length;
            inp.setSelectionRange(end, end);
          }
        };
        const render = () => {
          navs.forEach(n => n.classList.toggle('sel', n.dataset.tab === tab));
          root.querySelector('.xb-sc b').textContent = score();
          root.querySelector('[data-tab="ach"] .cnt').textContent = XB_ACH.filter(a => a.state === 'ready').length || '';
          if (tab === 'lib') renderLib();
          else if (tab === 'ach') renderAch();
          else renderFr();
        };
        const send = text => {
          const f = XB_FRIENDS.find(x => x.id === fid);
          const t = text.trim();
          if (!t) return;
          f.msgs.push(['me', t]);
          renderFr(true, '');
          const id = setTimeout(() => {
            if (!alive(w)) return;
            f.msgs.push(['them', XB_REPLY[Math.floor(Math.random() * XB_REPLY.length)]]);
            if (tab === 'fr') renderFr();
          }, 650);
          timers.push(id);
        };

        root.querySelector('.app-side').addEventListener('click', e => {
          const n = e.target.closest('.app-nav-item');
          if (!n) return;
          tab = n.dataset.tab;
          render();
        });
        main.addEventListener('click', e => {
          const play = e.target.closest('[data-play]');
          if (play) { WM.openApp(play.dataset.play); return; }
          const claim = e.target.closest('[data-claim]');
          if (claim) {
            const a = XB_ACH.find(x => x.id === claim.dataset.claim);
            if (a && a.state === 'ready') {
              a.state = 'claimed';
              const g = XB_GAMES.find(x => x.id === a.game);
              if (g && g.got < g.total) g.got++;
              Shell.toast('Xbox', `已解锁成就“${a.name}”，获得 ${a.pts} 分`);
              render();
            }
            return;
          }
          const fl = e.target.closest('[data-f]');
          if (fl) { filter = fl.dataset.f; renderAch(); return; }
          const fi = e.target.closest('[data-fid]');
          if (fi) { fid = fi.dataset.fid; renderFr(false, ''); return; }
          const act = e.target.closest('[data-a]');
          if (!act) return;
          if (act.dataset.a === 'send') {
            const inp = main.querySelector('.xb-input input');
            send(inp.value);
          } else if (act.dataset.a === 'invite') {
            const friend = XB_FRIENDS.find(x => x.id === fid);
            const game = XB_GAMES.find(g => friend && friend.game.includes(g.name)) || XB_GAMES[0];
            send(`邀请你一起玩 ${game.name}`);
            Shell.toast('Xbox', `已向 ${friend ? friend.name : '好友'} 发送《${game.name}》对战邀请`);
          }
        });
        main.addEventListener('keydown', e => {
          if (e.key === 'Enter' && e.target.closest('.xb-input')) { e.preventDefault(); const text = e.target.value; e.target.value = ''; send(text); }
        });

        const onAchSync = () => { if (alive(w)) render(); };
        document.addEventListener(ACH_SYNC, onAchSync);
        cl.add(() => document.removeEventListener(ACH_SYNC, onAchSync));

        render();
        w.onClose = () => { timers.forEach(clearTimeout); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     Microsoft Solitaire Collection（克朗代克纸牌）
     ========================================================================== */
  const SUITS = ['♠', '♥', '♣', '♦'];
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const isRed = c => c.s === 1 || c.s === 3;
  const cardName = c => SUITS[c.s] + RANKS[c.r];

  function createSolitaire() {
    let state = null, undo = [], moves = 0, secs = 0, started = false, won = false, sel = null, hint = null, tick = 0, lastAuto = null;
    const cl = cleaner();

    return WM.create({
      appId: 'solitaire', title: 'Microsoft Solitaire Collection', icon: 'cards', width: 1000, height: 700, minWidth: 620, minHeight: 480,
      content: `<div class="sl">
        <div class="sl-bar">
          <button class="btn" data-a="new">${Icon.glyph('refresh')}新游戏</button>
          <button class="btn" data-a="undo">${Icon.glyph('undo')}撤销</button>
          <button class="btn" data-a="hint">${Icon.glyph('info')}提示</button>
          <span class="sl-sp"></span>
          <span class="sl-stat">步数 <b class="sl-moves">0</b></span>
          <span class="sl-stat">用时 <b class="sl-time">0:00</b></span>
          <span class="sl-stat">归位 <b class="sl-home">0</b> / 52</span>
        </div>
        <div class="sl-msg"></div>
        <div class="sl-board">
          <div class="sl-top"></div>
          <div class="sl-tab"></div>
        </div>
        <div class="sl-win" hidden>
          <div class="sl-win-card">
            <div class="sl-win-t">恭喜通关！</div>
            <div class="sl-win-s"></div>
            <button class="btn accent" data-a="again">${Icon.glyph('refresh')}再来一局</button>
          </div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const board = q('.sl-board'), topRow = q('.sl-top'), tabRow = q('.sl-tab');
        const msgEl = q('.sl-msg'), winEl = q('.sl-win');

        const getPile = key => (key === 'stock' ? state.stock : key === 'waste' ? state.waste : key[0] === 'f' ? state.found[+key[1]] : state.tab[+key[1]]);
        const cardHTML = (c, key, k) => {
          const isSel = sel && sel.key === key && k >= sel.idx;
          const isHint = hint && hint.key === key && hint.idx === k;
          const cls = c.up ? (isRed(c) ? 'red' : 'blk') : 'back';
          const face = c.up
            ? `<span class="sl-c1">${RANKS[c.r]}<i>${SUITS[c.s]}</i></span><span class="sl-c2">${SUITS[c.s]}</span><span class="sl-c3">${RANKS[c.r]}<i>${SUITS[c.s]}</i></span>`
            : '';
          return `<div class="sl-card ${cls}${isSel ? ' sel' : ''}${isHint ? ' hint' : ''}" data-cid="${c.id}" style="--off:${c.up ? 24 : 10}px">${face}</div>`;
        };
        const syncStats = () => {
          q('.sl-moves').textContent = moves;
          q('.sl-time').textContent = mmss(secs);
          q('.sl-home').textContent = state.found.reduce((s, p) => s + p.length, 0);
          q('[data-a="undo"]').disabled = !undo.length;
        };
        const render = () => {
          const top = (key, p) => (p.length ? cardHTML(p[p.length - 1], key, p.length - 1) : '');
          topRow.innerHTML =
            `<div class="sl-slot" data-p="stock">${state.stock.length ? cardHTML(state.stock[state.stock.length - 1], 'stock', state.stock.length - 1) : `<span class="sl-re">${Icon.glyph('refresh')}</span>`}</div>` +
            `<div class="sl-slot" data-p="waste">${top('waste', state.waste)}</div>` +
            `<div class="sl-slot sl-gap"></div>` +
            [0, 1, 2, 3].map(i => `<div class="sl-slot" data-p="f${i}">${state.found[i].length ? cardHTML(state.found[i][state.found[i].length - 1], 'f' + i, state.found[i].length - 1) : `<span class="sl-suit">${SUITS[i]}</span>`}</div>`).join('');
          tabRow.innerHTML = state.tab.map((p, i) => `<div class="sl-col" data-p="t${i}">${p.map((c, k) => cardHTML(c, 't' + i, k)).join('')}</div>`).join('');
          syncStats();
        };
        const pushUndo = () => { undo.push(JSON.stringify({ state, moves })); if (undo.length > 120) undo.shift(); };
        const canFound = (c, i) => { const p = state.found[i]; return p.length ? p[p.length - 1].s === c.s && c.r === p[p.length - 1].r + 1 : c.r === 1; };
        const canTab = (c, i) => { const p = state.tab[i]; const t = p[p.length - 1]; return p.length ? (t.up && isRed(t) !== isRed(c) && c.r === t.r - 1) : c.r === 13; };
        const afterMove = () => {
          moves++;
          started = true;
          sel = null;
          hint = null;
          msgEl.textContent = '';
          if (moves === 50) unlockAchievement('a3');
          if (state.found.filter(p => p.length && p[p.length - 1].r === 1).length === 4) unlockAchievement('a2');
          if (state.found.every(p => p.length === 13)) {
            won = true;
            winEl.hidden = false;
            q('.sl-win-s').textContent = `步数 ${moves} · 用时 ${mmss(secs)}`;
          }
          render();
        };
        const tryMove = (src, dstKey) => {
          const from = getPile(src.key);
          const moving = src.key[0] === 't' ? from.slice(src.idx) : from.slice(-1);
          if (!moving.length) return false;
          const head = moving[0];
          if (dstKey[0] === 'f') {
            const fi = +dstKey[1];
            if (moving.length > 1 || !canFound(head, fi)) return false;
            pushUndo();
            from.splice(src.idx, moving.length);
            state.found[fi].push(head);
          } else if (dstKey[0] === 't') {
            const ti = +dstKey[1];
            if (src.key === dstKey || !canTab(head, ti)) return false;
            pushUndo();
            from.splice(src.idx, moving.length);
            state.tab[ti].push(...moving);
          } else return false;
          afterMove();
          return true;
        };
        const dealStock = () => {
          if (!state.stock.length && !state.waste.length) { msgEl.textContent = '发牌堆和弃牌堆都是空的'; return; }
          pushUndo();
          if (state.stock.length) { const c = state.stock.pop(); c.up = true; state.waste.push(c); }
          else { state.stock = state.waste.reverse().map(c => { c.up = false; return c; }); state.waste = []; }
          afterMove();
        };
        const autoMove = (key, cid) => {
          const now = performance.now(), autoKey = `${key}:${cid}`;
          if (lastAuto && lastAuto.key === autoKey && now - lastAuto.time < 350) { lastAuto = null; return; }
          lastAuto = { key: autoKey, time: now };
          const pile = getPile(key);
          const idx = pile.findIndex(c => c.id === cid);
          if (idx < 0 || !pile[idx].up) return;
          const moving = key[0] === 't' ? pile.slice(idx) : pile.slice(-1);
          if (moving.length === 1) for (let i = 0; i < 4; i++) if (tryMove({ key, idx }, 'f' + i)) return;
          for (let i = 0; i < 7; i++) if (tryMove({ key, idx }, 't' + i)) return;
          msgEl.textContent = `${cardName(moving[0])} 现在没有可移动的位置`;
        };
        const findHint = () => {
          const srcs = [];
          if (state.waste.length) srcs.push({ key: 'waste', idx: state.waste.length - 1, c: state.waste[state.waste.length - 1] });
          state.tab.forEach((p, i) => { if (p.length && p[p.length - 1].up) srcs.push({ key: 't' + i, idx: p.length - 1, c: p[p.length - 1] }); });
          for (const s of srcs) for (let i = 0; i < 4; i++) if (canFound(s.c, i)) return { ...s, text: `提示：把 ${cardName(s.c)} 移到右上角回收区` };
          for (const s of srcs) {
            for (let i = 0; i < 7; i++) {
              if ('t' + i === s.key) continue;
              if (!state.tab[i].length && s.c.r === 13) continue;
              if (canTab(s.c, i)) {
                const tp = state.tab[i];
                const target = tp.length ? cardName(tp[tp.length - 1]) : '空的牌列';
                return { ...s, text: `提示：把 ${cardName(s.c)} 移到 ${target}` };
              }
            }
          }
          if (state.stock.length || state.waste.length) return { key: 'stock', idx: state.stock.length - 1, text: '提示：点击发牌堆翻出新牌' };
          return { key: null, text: '提示：当前没有可移动的牌' };
        };
        const onClick = (key, cid) => {
          if (won) return;
          if (key === 'stock') { dealStock(); return; }
          const pile = getPile(key);
          const idx = cid >= 0 ? pile.findIndex(c => c.id === cid) : -1;
          if (sel && tryMove(sel, key)) return;
          if (idx >= 0) {
            const c = pile[idx];
            if (!c.up) {
              if (idx === pile.length - 1) { pushUndo(); c.up = true; afterMove(); }
              else msgEl.textContent = '先移开上面的牌，才能翻开这张牌';
              return;
            }
            if (sel && sel.key === key && sel.idx === idx) { sel = null; render(); return; }
            sel = { key, idx };
            hint = null;
            render();
            return;
          }
          if (sel) { sel = null; render(); }
        };
        const newGame = () => {
          const deck = [];
          for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ id: s * 13 + r, r, s, up: false });
          const r = rnd((Date.now() % 99991) + 17);
          for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
          const tab = [[], [], [], [], [], [], []];
          let n = 0;
          for (let i = 0; i < 7; i++) for (let k = 0; k <= i; k++) { const c = deck[n++]; c.up = k === i; tab[i].push(c); }
          state = { stock: deck.slice(n), waste: [], found: [[], [], [], []], tab };
          undo = []; moves = 0; secs = 0; started = false; won = false; sel = null; hint = null;
          winEl.hidden = true;
          msgEl.textContent = '新的一局已经发好：点击牌堆翻牌，选中一张牌后再点击目标位置移动。';
          render();
        };

        board.addEventListener('click', e => {
          const pileEl = e.target.closest('[data-p]');
          if (!pileEl) return;
          const cardEl = e.target.closest('.sl-card');
          /* 第一击的选中重绘会替换卡牌节点，部分浏览器不再补发 dblclick；第二击直接处理双击。 */
          if (e.detail >= 2 && cardEl && !won) {
            autoMove(pileEl.dataset.p, +cardEl.dataset.cid);
            return;
          }
          onClick(pileEl.dataset.p, cardEl ? +cardEl.dataset.cid : -1);
        });
        board.addEventListener('dblclick', e => {
          const cardEl = e.target.closest('.sl-card');
          if (!cardEl || won) return;
          autoMove(cardEl.closest('[data-p]').dataset.p, +cardEl.dataset.cid);
        });
        root.querySelector('.sl-bar').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          if (!b) return;
          const a = b.dataset.a;
          if (a === 'new' || a === 'again') newGame();
          else if (a === 'undo') {
            if (!undo.length) return;
            const s = JSON.parse(undo.pop());
            state = s.state; moves = s.moves; sel = null; hint = null; won = false;
            winEl.hidden = true;
            msgEl.textContent = '已撤销上一步';
            render();
          } else if (a === 'hint') {
            hint = findHint();
            msgEl.textContent = hint.text;
            render();
          }
        });
        winEl.addEventListener('click', e => { if (e.target.closest('[data-a="again"]')) newGame(); });

        newGame();
        tick = setInterval(() => { if (started && !won && alive(w)) { secs++; syncStats(); } }, 1000);
        w.onClose = () => { clearInterval(tick); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     Minecraft 启动器 + 2D 方块世界
     ========================================================================== */
  const MC_VERSIONS = [
    { v: '1.21.4', note: '最新版本：新增铜傀儡与深板岩洞穴群。' },
    { v: '1.20.4', note: '长期支持版本：樱花林与考古系统。' },
    { v: '1.19.4', note: '荒野更新：红树林与深暗之域。' },
    { v: '1.16.5', note: '下界更新：下界合金与玄武岩三角洲。' }
  ];
  const MC_BLOCKS = {
    1: { name: '草方块', col: '#8a5a3a', top: '#5fb24a' },
    2: { name: '泥土', col: '#8a5a3a' },
    3: { name: '石头', col: '#7d8087' },
    4: { name: '木头', col: '#6b4a2b' },
    5: { name: '树叶', col: '#2f7d3a' },
    6: { name: '砖块', col: '#b0503f' },
    7: { name: '玻璃', col: '#a8d8ea' },
    8: { name: '沙子', col: '#d9c68a' },
    9: { name: '基岩', col: '#2b2d31' },
    10: { name: '煤矿石', col: '#5b5e64' }
  };
  const MC_HOT = [1, 2, 3, 4, 5, 6, 7, 8];
  const mixHex = (a, b, k) => {
    const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
  };

  function createMinecraft() {
    const cfg = { ver: MC_VERSIONS[0].v, dist: 5, diff: '普通', mode: '生存', seed: String(Math.floor(Math.random() * 900000000) + 100000000) };
    return WM.create({
      appId: 'minecraft', title: 'Minecraft 启动器', icon: 'gamepad', width: 920, height: 600, minWidth: 640, minHeight: 430,
      content: `<div class="mc">
        <div class="mc-side">
          <div class="mc-side-h">版本</div>
          <div class="mc-vers"></div>
        </div>
        <div class="mc-main">
          <div class="mc-hero">
            <div class="mc-logo">MINECRAFT</div>
            <div class="mc-sub"></div>
            <button class="btn accent mc-launch">${Icon.glyph('play')}启动</button>
          </div>
          <div class="mc-set">
            <div class="mc-row"><div class="tx"><div class="t">渲染距离</div><div class="s">决定可见区块数量，数值越高越消耗性能</div></div>
              <div class="ctl"><input type="range" class="w11 mc-dist" min="2" max="16" step="1" value="8" aria-label="渲染距离"><span class="mc-distv">8 区块</span></div></div>
            <div class="mc-row"><div class="tx"><div class="t">难度</div><div class="s">影响怪物伤害与饥饿速度</div></div>
              <div class="ctl mc-seg" data-k="diff"><button data-v="和平">和平</button><button data-v="简单">简单</button><button data-v="普通">普通</button><button data-v="困难">困难</button></div></div>
            <div class="mc-row"><div class="tx"><div class="t">游戏模式</div><div class="s">生存模式受重力影响，创造模式可以自由飞行</div></div>
              <div class="ctl mc-seg" data-k="mode"><button data-v="生存">生存</button><button data-v="创造">创造</button></div></div>
            <div class="mc-row"><div class="tx"><div class="t">世界种子</div><div class="s">相同的种子会生成相同的地形</div></div>
              <div class="ctl"><div class="textbox mc-seed"><input value="${cfg.seed}" spellcheck="false" aria-label="世界种子"></div></div></div>
          </div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const vers = q('.mc-vers'), sub = q('.mc-sub'), dist = q('.mc-dist'), distv = q('.mc-distv');
        const renderVers = () => {
          vers.innerHTML = MC_VERSIONS.map(v => `<div class="mc-ver ${v.v === cfg.ver ? 'sel' : ''}" data-v="${v.v}"><div class="t">${v.v}</div><div class="s">${esc(v.note)}</div></div>`).join('');
          const cur = MC_VERSIONS.find(v => v.v === cfg.ver);
          sub.textContent = `版本 ${cur.v} · ${cfg.mode}模式 · 难度 ${cfg.diff} · 渲染距离 ${cfg.dist} 区块 · 种子 ${cfg.seed || '随机'}`;
        };
        const syncSeg = () => root.querySelectorAll('.mc-seg').forEach(seg => [...seg.children].forEach(b => b.classList.toggle('on', b.dataset.v === cfg[seg.dataset.k])));
        vers.addEventListener('click', e => { const v = e.target.closest('.mc-ver'); if (!v) return; cfg.ver = v.dataset.v; renderVers(); });
        q('.mc-set').addEventListener('click', e => {
          const b = e.target.closest('.mc-seg button');
          if (!b) return;
          cfg[b.parentElement.dataset.k] = b.dataset.v;
          syncSeg(); renderVers();
        });
        dist.addEventListener('input', () => { cfg.dist = +dist.value; distv.textContent = cfg.dist + ' 区块'; setRange(dist); renderVers(); });
        q('.mc-seed input').addEventListener('input', e => { cfg.seed = e.target.value; renderVers(); });
        q('.mc-launch').addEventListener('click', () => openMinecraftGame({ ...cfg }));
        setRange(dist);
        syncSeg();
        renderVers();
      }
    });
  }

  function openMinecraftGame(cfg) {
    if (!window.Minecraft3D || !window.THREE) return openMinecraft2DGame(cfg);
    let game = null, disposed = false, resetArmed = false, resetTimer = 0, lastHud = 0;
    const hot = Minecraft3D.HOT.map(id => ({ id }));
    const w = WM.create({
      appId: 'minecraft-game', title: 'Minecraft 3D · 无限世界', icon: 'gamepad', width: 1180, height: 760, minWidth: 480, minHeight: 360,
      content: `<div class="mc-game mc3d-game">
        <div class="mc3d-stage">
          <div class="mc3d-loading">正在生成无限世界的第一片地形…</div>
          <div class="mc3d-hud">
            <div class="mc3d-hud-l"><span class="mc3d-pos">正在生成地形</span><span class="mc3d-fps"></span></div>
            <div class="mc3d-hud-r">
              <button class="btn" data-a="daynight">${Icon.glyph('moon')}<span>夜晚</span></button>
              <button class="btn" data-a="save">${Icon.glyph('save')}<span>保存</span></button>
              <button class="btn" data-a="pause">${Icon.glyph('pause')}<span>暂停</span></button>
              <button class="btn" data-a="reset">${Icon.glyph('refresh')}<span>重置</span></button>
            </div>
          </div>
          <div class="mc3d-cross" aria-hidden="true"></div>
          <div class="mc3d-target"></div>
          <div class="mc-note"></div>
          <div class="mc3d-help">WASD 移动 · 空格跳跃 · 鼠标左键挖掘 / 右键放置 · 滚轮或 1–8 切换 · Esc 暂停${cfg.mode === '创造' ? ' · F 飞行' : ''}</div>
          <div class="mc3d-touch">
            <div class="mc3d-stick" aria-label="移动摇杆"><div class="mc3d-knob"></div></div>
            <div class="mc3d-actions">
              <button data-touch="break" aria-label="挖掘方块">⛏</button>
              <button data-touch="place" aria-label="放置方块">▣</button>
              <button data-touch="jump" class="jump" aria-label="跳跃">↑</button>
              ${cfg.mode === '创造' ? '<button data-touch="down" aria-label="向下飞">↓</button>' : ''}
            </div>
          </div>
          <div class="mc-pause mc3d-pause">
            <div class="mc-pause-card">
              <div class="mc-pause-t">进入 3D 世界</div>
              <div class="mc-pause-s">无限随机地形 · 河流、雪山、森林与矿藏<br>相同种子会生成相同世界；你的修改会自动保存</div>
              <button class="btn accent" data-a="resume">${Icon.glyph('play')}<span>进入世界</span></button>
              <button class="btn mc3d-fallback" hidden>使用兼容 2D 模式</button>
            </div>
          </div>
        </div>
        <div class="mc-hot mc3d-hot">${hot.map((b, i) => {
          const t = Minecraft3D.TYPES[b.id];
          const color = ['#63a843', '#865a3b', '#7d838b', '#6b4a2b', '#33763a', '#a95343', '#a8dce8', '#d8c58b'][i];
          return `<button class="mc-slot ${i === 0 ? 'sel' : ''}" data-i="${i}" aria-label="${t.name}">
            <span class="mc-sw" style="background:${color}"></span><span class="mc-nm">${t.name}</span><span class="mc-ct"></span><span class="mc-key">${i + 1}</span>
          </button>`;
        }).join('')}</div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const stage = q('.mc3d-stage'), pauseEl = q('.mc3d-pause'), loading = q('.mc3d-loading');
        const noteEl = q('.mc-note'), posEl = q('.mc3d-pos'), fpsEl = q('.mc3d-fps');
        let noteTimer = 0;
        const note = text => {
          noteEl.textContent = text; noteEl.classList.add('show');
          clearTimeout(noteTimer); noteTimer = setTimeout(() => noteEl.classList.remove('show'), 1900);
        };
        const syncHot = () => {
          if (!game) return;
          root.querySelectorAll('.mc-slot').forEach((b, i) => {
            const item = game.inventory[i];
            b.classList.toggle('sel', i === game.slot);
            const ct = b.querySelector('.mc-ct');
            const value = item.count === Infinity ? '∞' : item.count;
            if (ct.textContent !== String(value)) ct.textContent = value;
          });
        };
        const syncPause = paused => {
          pauseEl.hidden = !paused;
          const b = q('[data-a="pause"] span');
          if (b) b.textContent = paused ? '继续' : '暂停';
        };
        const frameHud = () => {
          const now = performance.now();
          if (now - lastHud < 180 || !game) return;
          lastHud = now;
          const p = game.player;
          posEl.textContent = `XYZ ${Math.floor(p.x)} / ${Math.floor(p.y)} / ${Math.floor(p.z)} · ${game.world.chunks.size} 区块`;
          fpsEl.textContent = `${game.fps} FPS · ${cfg.mode} · ${game.creative && p.flying ? '飞行' : '步行'}`;
        };
        const pauseFromWM = () => {
          if (!game || disposed) return;
          if (w.minimized || WM.active() !== w) {
            if (!game.paused) game.setPaused(true);
          }
        };
        const unsubWM = WM.onChange(pauseFromWM);
        const bindTouch = api => {
          const stick = q('.mc3d-stick'), knob = q('.mc3d-knob');
          let stickId = null;
          const moveStick = e => {
            const r = stick.getBoundingClientRect();
            let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
            const len = Math.hypot(dx, dy), max = r.width * .34;
            if (len > max) { dx = dx / len * max; dy = dy / len * max; }
            knob.style.transform = `translate(${dx}px,${dy}px)`;
            api.move(dx / max, dy / max);
          };
          stick.addEventListener('pointerdown', e => {
            e.preventDefault(); e.stopPropagation(); stickId = e.pointerId; stick.setPointerCapture?.(e.pointerId); moveStick(e);
          });
          stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
          const end = e => {
            if (e.pointerId !== stickId) return;
            stickId = null; knob.style.transform = ''; api.move(0, 0);
          };
          stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
          root.querySelectorAll('[data-touch]').forEach(b => {
            const type = b.dataset.touch;
            b.addEventListener('pointerdown', e => {
              e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId);
              if (type === 'break') api.break();
              else if (type === 'place') api.place();
              else if (type === 'jump') api.jump(true);
              else if (type === 'down') api.down(true);
              b.classList.add('down');
            });
            const up = () => {
              b.classList.remove('down');
              if (type === 'jump') api.jump(false);
              if (type === 'down') api.down(false);
            };
            b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
          });
        };
        const boot = () => {
          if (disposed) return;
          try {
            game = new Minecraft3D.Game(stage, {
              ...cfg,
              isActive: () => alive(w) && !w.minimized && WM.active() === w,
              onChange: syncHot,
              onFrame: frameHud,
              onNote: note,
              onPause: syncPause,
              onFocus: () => WM.focus(w),
              bindTouch,
              onAchievement: kind => {
                if (kind === 'place') unlockAchievement('a4');
                if (kind === 'break' && game.broken >= 20) unlockAchievement('a5');
                if (kind === 'night') unlockAchievement('a6');
              }
            });
            w.meta.mc3d = game;
            loading.hidden = true;
            syncHot(); syncPause(true);
            if (matchMedia('(pointer: coarse)').matches) q('.mc3d-help').textContent = '左侧摇杆移动 · 右侧滑动视角 · 点按场景挖掘 · ▣ 放置方块 · ↑ 跳跃';
          } catch (err) {
            loading.textContent = '3D 渲染初始化失败，可切换到兼容 2D 模式。';
            q('.mc3d-fallback').hidden = false;
            console.error('Minecraft 3D init failed', err);
          }
        };
        setTimeout(boot, 40);
        q('.mc-hot').addEventListener('click', e => {
          const b = e.target.closest('.mc-slot'); if (b && game) game.selectSlot(+b.dataset.i);
        });
        q('.mc3d-hud-r').addEventListener('click', e => {
          const b = e.target.closest('[data-a]'); if (!b || !game) return;
          const a = b.dataset.a;
          if (a === 'pause') game.setPaused(!game.paused);
          else if (a === 'resume') game.start();
          else if (a === 'daynight') { game.toggleNight(); note(game.nightTarget ? '夜幕降临' : '天亮了'); }
          else if (a === 'save') { game.save(); note(game.saveError ? '浏览器存储不可用，本次修改仅在当前页面保留' : '世界与玩家位置已保存'); }
          else if (a === 'reset') {
            if (!resetArmed) {
              resetArmed = true; b.querySelector('span').textContent = '确认重置';
              clearTimeout(resetTimer); resetTimer = setTimeout(() => { resetArmed = false; b.querySelector('span').textContent = '重置'; }, 3500);
              note('再次点击“确认重置”将清除本种子的本地修改');
            } else {
              resetArmed = false; game.resetWorld(); syncHot(); note('世界已重置');
            }
          }
        });
        pauseEl.addEventListener('click', e => {
          if (e.target.closest('[data-a="resume"]') && game) game.start();
        });
        q('.mc3d-fallback').addEventListener('click', () => {
          WM.close(w, true); openMinecraft2DGame(cfg);
        });
        w.onClose = () => {
          disposed = true; clearTimeout(noteTimer); clearTimeout(resetTimer); unsubWM();
          if (game) game.close();
        };
      }
    });
    return w;
  }

  function openMinecraft2DGame(cfg) {
    const TS = 26, WW = 180, HH = 54;
    let tiles = new Uint8Array(WW * HH);
    const at = (x, y) => (x < 0 || y < 0 || x >= WW || y >= HH ? 9 : tiles[y * WW + x]);
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < WW && y < HH) tiles[y * WW + x] = v; };
    const cl = cleaner();
    const keys = { left: false, right: false, up: false, down: false };
    const p = { x: 30, y: 10, vx: 0, vy: 0, w: 0.6, h: 1.75, onGround: false, face: 1 };
    const hot = MC_HOT.map(id => ({ id, n: cfg.mode === '创造' ? Infinity : 32 }));
    let slot = 0, mode = 'break', night = 0, nightTarget = 0, paused = false, raf = 0, last = 0, noteTimer = 0, hover = null, cam = { x: 0, y: 0 };
    let placed = 0, broken = 0;

    const gen = () => {
      const r = rnd(hashStr(cfg.seed || 'seed') + 3);
      const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
      tiles = new Uint8Array(WW * HH);
      for (let x = 0; x < WW; x++) {
        const hgt = Math.round(30 + Math.sin(x * 0.045 + ph[0]) * 5 + Math.sin(x * 0.11 + ph[1]) * 2.4 + Math.sin(x * 0.23 + ph[2]) * 1.1);
        for (let y = 0; y < HH; y++) {
          let t = 0;
          if (y === HH - 1) t = 9;
          else if (y > hgt) t = (y > hgt + 3 && r() < 0.06) ? 10 : 3;
          else if (y === hgt) t = 1;
          else if (y > hgt - 4) t = 2;
          tiles[y * WW + x] = t;
        }
      }
      for (let x = 6; x < WW - 6; x++) {
        if (r() >= 0.1) continue;
        let y = 0;
        while (y < HH && tiles[y * WW + x] !== 1) y++;
        if (y < 3 || at(x, y - 1) !== 0) continue;
        const th = 4 + Math.floor(r() * 2);
        for (let k = 1; k <= th; k++) set(x, y - k, 4);
        for (let dx = -2; dx <= 2; dx++) {
          for (let dy = -2; dy <= 1; dy++) {
            if (Math.abs(dx) + Math.abs(dy) > 3) continue;
            if (at(x + dx, y - th + dy) === 0) set(x + dx, y - th + dy, 5);
          }
        }
        x += 3;
      }
      let sy = 0;
      while (sy < HH && at(30, sy) !== 1) sy++;
      p.x = 30; p.y = sy - p.h - 0.01; p.vx = 0; p.vy = 0;
      /* 整平出生区域，避免玩家一出生就被山坡或树木卡住 */
      for (let tx = 26; tx <= 34; tx++) {
        for (let ty = 0; ty < sy; ty++) set(tx, ty, 0);
        set(tx, sy, 1);
        for (let ty = sy + 1; ty <= sy + 3; ty++) if (at(tx, ty) === 0) set(tx, ty, 2);
      }
    };
    const solid = (tx, ty) => at(tx, ty) !== 0;
    const collides = (x, y) => {
      const x0 = Math.floor(x), x1 = Math.floor(x + p.w - 0.001);
      const y0 = Math.floor(y), y1 = Math.floor(y + p.h - 0.001);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) return true;
      return false;
    };
    const step = dt => {
      const creative = cfg.mode === '创造';
      const ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (ax) { p.vx += ax * 36 * dt; p.face = ax; } else p.vx *= Math.pow(0.0012, dt);
      p.vx = clamp(p.vx, -7, 7);
      if (creative) {
        p.vy = keys.up ? -7 : keys.down ? 7 : 0;
      } else {
        p.vy += 30 * dt * (keys.down ? 2.2 : 1);
        if (keys.up && p.onGround) { p.vy = -10.4; p.onGround = false; }
        p.vy = Math.min(p.vy, 32);
      }
      let nx = p.x + p.vx * dt;
      if (collides(nx, p.y)) {
        nx = p.vx > 0 ? Math.floor(nx + p.w - 0.001) - p.w : Math.floor(nx) + 1;
        if (collides(nx, p.y)) nx = p.x;
        p.vx = 0;
      }
      p.x = nx;
      let ny = p.y + p.vy * dt;
      p.onGround = false;
      if (collides(p.x, ny)) {
        if (p.vy > 0) { ny = Math.floor(ny + p.h - 0.001) - p.h; p.onGround = true; }
        else ny = Math.floor(ny) + 1;
        if (collides(p.x, ny)) ny = p.y;
        p.vy = 0;
      }
      p.y = ny;
      night += (nightTarget - night) * Math.min(1, dt * 3);
    };
    const drawTile = (c, t, x, y) => {
      const b = MC_BLOCKS[t];
      if (!b) return;
      if (t === 7) {
        c.fillStyle = 'rgba(168,216,234,.26)'; c.fillRect(x, y, TS, TS);
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, TS - 2, TS - 2);
        return;
      }
      c.fillStyle = b.col; c.fillRect(x, y, TS, TS);
      if (t === 1) { c.fillStyle = b.top; c.fillRect(x, y, TS, 7); }
      else if (t === 4) { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + 6, y, 3, TS); c.fillRect(x + 16, y, 3, TS); }
      else if (t === 5) { c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 4; i++) c.fillRect(x + 3 + ((i * 7) % 18), y + 3 + ((i * 11) % 18), 4, 4); }
      else if (t === 6) {
        c.fillStyle = 'rgba(255,255,255,.28)';
        c.fillRect(x, y + 8, TS, 2); c.fillRect(x, y + 17, TS, 2);
        c.fillRect(x + 12, y, 2, 8); c.fillRect(x + 6, y + 10, 2, 7); c.fillRect(x + 18, y + 10, 2, 7); c.fillRect(x + 12, y + 19, 2, 7);
      } else if (t === 3) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + 5, y + 6, 5, 4); c.fillRect(x + 15, y + 15, 6, 4); }
      else if (t === 10) { c.fillStyle = '#16181b'; for (let i = 0; i < 4; i++) c.fillRect(x + 3 + ((i * 9) % 18), y + 4 + ((i * 13) % 17), 5, 5); }
      else if (t === 8) { c.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 4; i++) c.fillRect(x + 2 + ((i * 7) % 20), y + 3 + ((i * 11) % 19), 3, 3); }
      else if (t === 9) { c.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 4; i++) c.fillRect(x + 2 + ((i * 7) % 20), y + 2 + ((i * 5) % 20), 5, 5); }
      else if (t === 2) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + 4, y + 9, 5, 4); c.fillRect(x + 16, y + 16, 5, 4); }
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + TS - 2, TS, 2); c.fillRect(x + TS - 2, y, 2, TS);
    };
    const draw = () => {
      const f = fit(cv);
      if (!f) return;
      const { c, W: cw, H: ch } = f;
      const sky = c.createLinearGradient(0, 0, 0, ch);
      sky.addColorStop(0, mixHex('#3f8fe0', '#050914', night));
      sky.addColorStop(1, mixHex('#bfe6ff', '#131d3a', night));
      c.fillStyle = sky; c.fillRect(0, 0, cw, ch);
      /* 太阳 / 月亮 / 星星 */
      const sx = cw * 0.78, sy = ch * 0.16;
      if (night < 0.5) { c.fillStyle = `rgba(255,236,150,${(1 - night * 2).toFixed(2)})`; c.beginPath(); c.arc(sx, sy, 26, 0, 6.28); c.fill(); }
      else { c.fillStyle = `rgba(220,230,255,${((night - 0.5) * 2).toFixed(2)})`; c.beginPath(); c.arc(sx, sy, 20, 0, 6.28); c.fill(); }
      if (night > 0.2) {
        c.fillStyle = `rgba(255,255,255,${((night - 0.2) * 1.1).toFixed(2)})`;
        for (let i = 0; i < 40; i++) c.fillRect((i * 97) % cw, (i * 53) % (ch * 0.6), 2, 2);
      }
      for (let i = 0; i < 4; i++) {
        const cx = (((i * 340 + last * 0.02) % (cw + 300)) + (cw + 300)) % (cw + 300) - 150;
        c.fillStyle = `rgba(255,255,255,${(0.75 - night * 0.5).toFixed(2)})`;
        c.beginPath();
        if (c.roundRect) c.roundRect(cx, ch * (0.08 + i * 0.07), 120, 22, 11); else c.rect(cx, ch * (0.08 + i * 0.07), 120, 22);
        c.fill();
      }
      cam.x = clamp(p.x + p.w / 2 - cw / 2 / TS, 0, Math.max(0, WW - cw / TS));
      cam.y = clamp(p.y + p.h / 2 - ch / 2 / TS, 0, Math.max(0, HH - ch / TS));
      const x0 = Math.max(0, Math.floor(cam.x)), x1 = Math.min(WW - 1, Math.floor(cam.x + cw / TS) + 1);
      const y0 = Math.max(0, Math.floor(cam.y)), y1 = Math.min(HH - 1, Math.floor(cam.y + ch / TS) + 1);
      const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, viewR = cfg.dist * 2;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (Math.hypot(x + 0.5 - pcx, y + 0.5 - pcy) > viewR) continue;
          const t = tiles[y * WW + x];
          if (t) drawTile(c, t, Math.round((x - cam.x) * TS), Math.round((y - cam.y) * TS));
        }
      }
      const vg = c.createRadialGradient((pcx - cam.x) * TS, (pcy - cam.y) * TS, viewR * TS * 0.68, (pcx - cam.x) * TS, (pcy - cam.y) * TS, viewR * TS);
      vg.addColorStop(0, 'rgba(4,8,16,0)'); vg.addColorStop(1, 'rgba(4,8,16,.72)');
      c.fillStyle = vg; c.fillRect(0, 0, cw, ch);
      /* 悬停方块 */
      if (hover) {
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
        c.strokeRect(Math.round((hover[0] - cam.x) * TS) + 1, Math.round((hover[1] - cam.y) * TS) + 1, TS - 2, TS - 2);
      }
      /* 玩家 */
      const px = Math.round((p.x - cam.x) * TS), py = Math.round((p.y - cam.y) * TS);
      const pw = Math.round(p.w * TS), phh = Math.round(p.h * TS);
      c.fillStyle = '#3b6fd4'; c.fillRect(px, py + phh * 0.42, pw, phh * 0.38);
      c.fillStyle = '#5b4636'; c.fillRect(px, py + phh * 0.8, pw, phh * 0.2);
      c.fillStyle = '#e8b98f'; c.fillRect(px - 1, py, pw + 2, phh * 0.42);
      c.fillStyle = '#3a2a1c'; c.fillRect(px - 1, py, pw + 2, phh * 0.12);
      c.fillStyle = '#1b1b1b';
      c.fillRect(p.face > 0 ? px + pw - 5 : px + 2, py + phh * 0.2, 3, 4);
      if (night > 0.02) { c.fillStyle = `rgba(4,8,30,${(night * 0.5).toFixed(3)})`; c.fillRect(0, 0, cw, ch); }
    };

    let cv, hotEl, noteEl, hudPos, hudClock, hudMode, modeBtn, dayBtn, pauseBtn, pauseEl;
    return WM.create({
      appId: 'minecraft-game', title: 'MINECRAFT', icon: 'gamepad', width: 1000, height: 640, minWidth: 660, minHeight: 460,
      content: `<div class="mc-game">
        <div class="mc-stage">
          <canvas></canvas>
          <div class="mc-hud">
            <div class="mc-hud-l"><span class="mc-pos"></span><span class="mc-clock"></span><span class="mc-stat2"></span></div>
            <div class="mc-hud-r">
              <button class="btn" data-a="daynight">${Icon.glyph('moon')}切换昼夜</button>
              <button class="btn" data-a="mode">${Icon.glyph('brush')}模式：破坏</button>
              <button class="btn" data-a="pause">${Icon.glyph('pause')}暂停</button>
              <button class="btn" data-a="reset">${Icon.glyph('refresh')}重置世界</button>
            </div>
          </div>
          <div class="mc-note"></div>
          <div class="mc-pause" hidden>
            <div class="mc-pause-card">
              <div class="mc-pause-t">游戏已暂停</div>
              <div class="mc-pause-s">按 Esc 或点击“继续游戏”返回世界</div>
              <button class="btn accent" data-a="resume">${Icon.glyph('play')}继续游戏</button>
            </div>
          </div>
          <div class="mc-pad" aria-label="触摸移动控制">
            <button class="mc-move" data-k="left" aria-label="向左移动">${Icon.glyph('chevron-left')}</button>
            <button class="mc-move" data-k="up" aria-label="跳跃或向上飞">${Icon.glyph('chevron-up')}</button>
            <button class="mc-move" data-k="down" aria-label="向下">${Icon.glyph('chevron-down')}</button>
            <button class="mc-move" data-k="right" aria-label="向右移动">${Icon.glyph('chevron-right')}</button>
          </div>
        </div>
        <div class="mc-hot"></div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        cv = q('.mc-stage canvas'); hotEl = q('.mc-hot'); noteEl = q('.mc-note');
        const pad = q('.mc-pad');
        hudPos = q('.mc-pos'); hudClock = q('.mc-clock'); hudMode = q('.mc-stat2');
        modeBtn = q('[data-a="mode"]'); dayBtn = q('[data-a="daynight"]');
        pauseBtn = q('[data-a="pause"]'); pauseEl = q('.mc-pause');

        const note = t => {
          noteEl.textContent = t;
          noteEl.classList.add('show');
          clearTimeout(noteTimer);
          noteTimer = setTimeout(() => noteEl.classList.remove('show'), 1600);
        };
        const renderHot = () => {
          hotEl.innerHTML = hot.map((b, i) => `<button class="mc-slot ${i === slot ? 'sel' : ''}" data-i="${i}">
            <span class="mc-sw" style="background:${MC_BLOCKS[b.id].top || MC_BLOCKS[b.id].col}"></span>
            <span class="mc-nm">${MC_BLOCKS[b.id].name}</span>
            <span class="mc-ct">${b.n === Infinity ? '∞' : b.n}</span>
            <span class="mc-key">${i + 1}</span>
          </button>`).join('');
        };
        const setPaused = v => {
          paused = v;
          Object.keys(keys).forEach(k => { keys[k] = false; });
          pad.querySelectorAll('.mc-move.down').forEach(b => b.classList.remove('down'));
          hover = null;
          pauseEl.hidden = !paused;
          last = 0;
          syncHud();
        };
        const syncHud = () => {
          const pos = `坐标 X ${Math.floor(p.x)} · Y ${Math.floor(HH - p.y - p.h)}`;
          if (hudPos.textContent !== pos) hudPos.textContent = pos;
          const clock = nightTarget ? '夜晚' : '白天';
          if (hudClock.textContent !== clock) hudClock.textContent = clock;
          const stats = `${cfg.mode} · 难度 ${cfg.diff} · 放置 ${placed} · 破坏 ${broken}`;
          if (hudMode.textContent !== stats) hudMode.textContent = stats;
          const mk = mode === 'break' ? '模式：破坏' : '模式：放置';
          if (modeBtn.dataset.k !== mk) { modeBtn.dataset.k = mk; modeBtn.innerHTML = Icon.glyph('brush') + mk; }
          const dk = nightTarget ? '切换到白天' : '切换到夜晚';
          if (dayBtn.dataset.k !== dk) { dayBtn.dataset.k = dk; dayBtn.innerHTML = Icon.glyph(nightTarget ? 'sun' : 'moon') + dk; }
          const pk = paused ? '继续' : '暂停';
          if (pauseBtn.dataset.k !== pk) { pauseBtn.dataset.k = pk; pauseBtn.innerHTML = Icon.glyph(paused ? 'play' : 'pause') + pk; }
        };
        const tileAt = e => {
          const r = cv.getBoundingClientRect();
          return [Math.floor((e.clientX - r.left) / TS + cam.x), Math.floor((e.clientY - r.top) / TS + cam.y)];
        };
        const reach = (tx, ty) => Math.hypot(tx + 0.5 - (p.x + p.w / 2), ty + 0.5 - (p.y + p.h / 2)) <= 6;
        const inRenderDistance = (tx, ty) => Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) <= cfg.dist * 2;

        cv.addEventListener('pointermove', e => { const t = tileAt(e); hover = reach(t[0], t[1]) && inRenderDistance(t[0], t[1]) ? t : null; });
        cv.addEventListener('pointerleave', () => { hover = null; });
        cv.addEventListener('contextmenu', e => e.preventDefault());
        cv.addEventListener('pointerdown', e => {
          if (paused) return;
          const [tx, ty] = tileAt(e);
          if (tx < 0 || ty < 0 || tx >= WW || ty >= HH) return;
          if (!reach(tx, ty) || !inRenderDistance(tx, ty)) { note('距离太远，够不到那个方块'); return; }
          const creative = cfg.mode === '创造';
          const placing = e.button === 2 || mode === 'place';
          if (placing) {
            if (at(tx, ty) !== 0) { note('那里已经有方块了'); return; }
            const b = hot[slot];
            if (!creative && b.n <= 0) { note(`${MC_BLOCKS[b.id].name}已经用完`); return; }
            if (tx + 1 > p.x && tx < p.x + p.w && ty + 1 > p.y && ty < p.y + p.h) { note('不能把方块放在自己身上'); return; }
            set(tx, ty, b.id);
            if (!creative) b.n--;
            placed++;
            unlockAchievement('a4');
            note(`放置了${MC_BLOCKS[b.id].name}`);
          } else {
            const cur = at(tx, ty);
            if (cur === 0) return;
            if (cur === 9) { note('基岩无法破坏'); return; }
            set(tx, ty, 0);
            broken++;
            if (broken >= 20) unlockAchievement('a5');
            const hb = hot.find(x => x.id === cur);
            if (hb && !creative) hb.n++;
            note(`破坏了${MC_BLOCKS[cur].name}`);
          }
          renderHot(); syncHud(); draw();
        });
        hotEl.addEventListener('click', e => {
          const s = e.target.closest('.mc-slot');
          if (!s) return;
          slot = +s.dataset.i;
          renderHot();
        });
        q('.mc-hud-r').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          if (!b) return;
          const a = b.dataset.a;
          if (a === 'daynight') { nightTarget = nightTarget ? 0 : 1; if (nightTarget) unlockAchievement('a6'); note(nightTarget ? '夜幕降临' : '天亮了'); }
          else if (a === 'mode') { mode = mode === 'break' ? 'place' : 'break'; note(mode === 'break' ? '左键破坏方块' : '左键放置方块'); }
          else if (a === 'pause') setPaused(!paused);
          else if (a === 'reset') { setPaused(false); gen(); placed = broken = 0; note('世界已重新生成'); renderHot(); }
          syncHud();
        });
        pauseEl.addEventListener('click', e => {
          if (e.target.closest('[data-a="resume"]')) setPaused(false);
        });
        const keyOf = e => {
          const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
          if (k === 'a' || k === 'ArrowLeft') return 'left';
          if (k === 'd' || k === 'ArrowRight') return 'right';
          if (k === 'w' || k === 'ArrowUp' || k === ' ') return 'up';
          if (k === 's' || k === 'ArrowDown') return 'down';
          return null;
        };
        const onKeyDown = e => {
          if (WM.active() !== w) return;
          if (e.key === 'Escape') { e.preventDefault(); setPaused(!paused); return; }
          if (paused) return;
          const k = keyOf(e);
          if (k) { keys[k] = true; e.preventDefault(); return; }
          if (/^[1-8]$/.test(e.key)) { slot = +e.key - 1; renderHot(); }
        };
        const onKeyUp = e => { const k = keyOf(e); if (k) keys[k] = false; };
        const setPadKey = (btn, down) => {
          if (paused) return;
          const k = btn && btn.dataset.k;
          if (k) keys[k] = down;
          if (btn) btn.classList.toggle('down', down);
        };
        pad.addEventListener('pointerdown', e => {
          const btn = e.target.closest('[data-k]');
          if (!btn) return;
          e.preventDefault(); e.stopPropagation();
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件可能无法捕获 */ }
          setPadKey(btn, true);
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => pad.addEventListener(ev, e => {
          const btn = e.target.closest('[data-k]');
          if (btn) setPadKey(btn, false);
        }));
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        cl.add(() => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); });

        gen();
        renderHot();
        syncHud();
        note('A/D 移动，W 或空格跳跃，鼠标左键破坏，右键放置，数字键 1–8 切换方块');
        const frame = now => {
          if (!alive(w)) { raf = 0; return; }
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
          last = now;
          if (!paused) step(dt);
          draw();
          syncHud();
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        w.onClose = () => { Object.keys(keys).forEach(k => { keys[k] = false; }); cancelAnimationFrame(raf); clearTimeout(noteTimer); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     Forza Horizon 5（俯视角赛车）
     ========================================================================== */
  const FZ_PTS = [[260, 300], [620, 220], [1000, 260], [1380, 380], [1620, 640], [1540, 900], [1240, 1020], [900, 900], [620, 1040], [300, 940], [200, 640]];
  const FZ_TRACK = (() => {
    const out = [], n = FZ_PTS.length;
    for (let i = 0; i < n; i++) {
      const p0 = FZ_PTS[(i - 1 + n) % n], p1 = FZ_PTS[i], p2 = FZ_PTS[(i + 1) % n], p3 = FZ_PTS[(i + 2) % n];
      for (let k = 0; k < 12; k++) {
        const t = k / 12, t2 = t * t, t3 = t2 * t;
        const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    return out;
  })();
  const FZ_ROAD = 120, FZ_LAPS = 3;
  const FZ_TREES = (() => {
    const r = rnd(4242), out = [];
    let guard = 0;
    while (out.length < 70 && guard++ < 5000) {
      const x = 60 + r() * 1800, y = 60 + r() * 1200;
      let d = Infinity;
      FZ_TRACK.forEach(p => { d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); });
      if (d > FZ_ROAD / 2 + 44) out.push({ x, y, s: 12 + r() * 14 });
    }
    return out;
  })();
  const FZ_FONT = '"Segoe UI Variable Text","Segoe UI","Microsoft YaHei UI","PingFang SC",system-ui,sans-serif';

  function createForza() {
    const cl = cleaner();
    const keys = { left: false, right: false, up: false, down: false };
    let cars = [], pl = null, time = 0, countdown = 3, cdT = 0, paused = false, raf = 0, last = 0, hits = 0, hitCd = 0, lapMsg = '';

    const nearest = (x, y, hint) => {
      const n = FZ_TRACK.length;
      let best = 0, bd = Infinity;
      const from = hint == null ? 0 : hint - 8, to = hint == null ? n - 1 : hint + 26;
      for (let k = from; k <= to; k++) {
        const i = ((k % n) + n) % n;
        const d = (FZ_TRACK[i][0] - x) ** 2 + (FZ_TRACK[i][1] - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      return { i: best, d: Math.sqrt(bd) };
    };
    const place = (idx, off) => {
      const a = FZ_TRACK[idx], b = FZ_TRACK[(idx + 1) % FZ_TRACK.length];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return { x: a[0] + Math.cos(ang + Math.PI / 2) * off, y: a[1] + Math.sin(ang + Math.PI / 2) * off, a: ang };
    };
    const reset = () => {
      cars = [
        { name: '你', color: '#60cdff', ai: 0, idx: 2, off: -22 },
        { name: '林晓雨', color: '#ff6b6b', ai: 228, idx: 4, off: 22 },
        { name: '陈默', color: '#3ed07f', ai: 206, idx: 6, off: -22 },
        { name: '王梓涵', color: '#ffc83d', ai: 186, idx: 8, off: 22 }
      ].map(c => Object.assign(c, place(c.idx, c.off), { v: 0, lap: 1, d: 0, cp: false, lapStart: 0, best: 0, done: false, cleanLap: true }));
      pl = cars[0];
      time = 0; countdown = 3; cdT = 0; paused = false; hits = 0; hitCd = 0; lapMsg = '';
      const res = document.querySelector('.fz-res');
      if (res) res.hidden = true;
    };
    const progress = car => {
      const n = FZ_TRACK.length;
      const r = nearest(car.x, car.y, car.idx);
      if (r.i > n * 0.4 && r.i < n * 0.6) car.cp = true;
      if (car.idx > n * 0.75 && r.i < n * 0.25 && car.cp) {
        const lt = time - car.lapStart;
        if (!car.best || lt < car.best) car.best = lt;
        car.lapStart = time;
        car.cp = false;
        if (car === pl) {
          if (car.cleanLap) unlockAchievement('a8');
          car.cleanLap = true;
        }
        car.lap++;
        if (car.lap > FZ_LAPS) { car.lap = FZ_LAPS; car.done = true; }
        else if (car === pl) lapMsg = `第 ${car.lap} 圈 · 上一圈 ${lt.toFixed(1)} 秒`;
      }
      car.idx = r.i;
      car.d = r.d;
    };
    const step = dt => {
      const n = FZ_TRACK.length;
      cars.forEach(car => {
        if (car.done) { car.v *= Math.pow(0.2, dt); }
        else if (car.ai) {
          const look = FZ_TRACK[(car.idx + 7) % n];
          let d = Math.atan2(look[1] - car.y, look[0] - car.x) - car.a;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          car.a += clamp(d, -2.4 * dt, 2.4 * dt);
          const target = car.ai * (1 - Math.min(0.5, Math.abs(d) * 0.6));
          car.v += clamp(target - car.v, -280 * dt, 170 * dt);
        } else {
          const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
          const off = car.d > FZ_ROAD / 2;
          const maxV = off ? 150 : 330;
          if (keys.up) car.v += 215 * dt;
          if (keys.down) car.v -= 330 * dt;
          car.v -= car.v * (off ? 1.5 : 0.5) * dt;
          if (car.v > maxV) car.v = Math.max(maxV, car.v - 300 * dt);
          car.v = Math.max(car.v, -90);
          car.a += steer * 2.5 * clamp(car.v / 110, -1, 1) * dt;
        }
        car.x += Math.cos(car.a) * car.v * dt;
        car.y += Math.sin(car.a) * car.v * dt;
        progress(car);
      });
      hitCd -= dt;
      for (let i = 0; i < cars.length; i++) {
        for (let j = i + 1; j < cars.length; j++) {
          const a = cars[i], b = cars[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d < 26 && d > 0.01) {
            const push = (26 - d) / 2, nx = dx / d, ny = dy / d;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
            const avg = (a.v + b.v) / 2;
            a.v = avg * 0.92; b.v = avg * 0.92;
            if (a === pl || b === pl) pl.cleanLap = false;
            if ((a === pl || b === pl) && hitCd <= 0) { hits++; hitCd = 0.7; }
          }
        }
      }
      time += dt;
    };
    const drawCar = (c, car) => {
      c.save();
      c.translate(car.x, car.y);
      c.rotate(car.a);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-18, -10, 42, 26);
      c.fillStyle = car.color;
      c.beginPath();
      if (c.roundRect) c.roundRect(-20, -12, 40, 24, 6); else c.rect(-20, -12, 40, 24);
      c.fill();
      c.fillStyle = 'rgba(18,26,36,.88)'; c.fillRect(-6, -9, 16, 18);
      c.fillStyle = '#fff'; c.fillRect(16, -10, 4, 5); c.fillRect(16, 5, 4, 5);
      c.fillStyle = '#ff5252'; c.fillRect(-20, -10, 3, 5); c.fillRect(-20, 5, 3, 5);
      c.restore();
    };
    const draw = () => {
      const f = fit(cv);
      if (!f) return;
      const { c, W: cw, H: ch } = f;
      const camX = clamp(pl.x - cw / 2, -120, 1900 - cw), camY = clamp(pl.y - ch / 2, -120, 1300 - ch);
      c.fillStyle = '#1f3b24'; c.fillRect(0, 0, cw, ch);
      c.save();
      c.translate(-camX, -camY);
      c.fillStyle = 'rgba(255,255,255,.03)';
      for (let i = 0; i < 20; i++) c.fillRect(i * 100, 0, 50, 1300);
      FZ_TREES.forEach(t => { c.fillStyle = '#14301b'; c.beginPath(); c.arc(t.x + 3, t.y + 4, t.s, 0, 6.28); c.fill(); c.fillStyle = '#2b5c33'; c.beginPath(); c.arc(t.x, t.y, t.s, 0, 6.28); c.fill(); });
      const path = () => { c.beginPath(); FZ_TRACK.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
      c.lineJoin = 'round';
      c.strokeStyle = '#c9ced6'; c.lineWidth = FZ_ROAD + 10; path(); c.stroke();
      c.strokeStyle = '#2f3238'; c.lineWidth = FZ_ROAD; path(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 2; c.setLineDash([18, 16]); path(); c.stroke();
      c.setLineDash([]);
      const s0 = FZ_TRACK[0], s1 = FZ_TRACK[1];
      c.save();
      c.translate(s0[0], s0[1]);
      c.rotate(Math.atan2(s1[1] - s0[1], s1[0] - s0[0]));
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(-10 + j * 10, -FZ_ROAD / 2 + i * 12, 10, 12); }
      c.restore();
      cars.forEach(car => drawCar(c, car));
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.arc(pl.x, pl.y, 30, 0, 6.28); c.stroke();
      c.restore();
      /* 速度表 */
      const kmh = Math.round(Math.abs(pl.v) * 0.7);
      const gx = cw - 92, gy = ch - 86, gr = 56;
      c.lineWidth = 10; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,.16)';
      c.beginPath(); c.arc(gx, gy, gr, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
      c.strokeStyle = kmh > 190 ? '#ff6b6b' : '#60cdff';
      c.beginPath(); c.arc(gx, gy, gr, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.min(1, kmh / 240))); c.stroke();
      c.lineCap = 'butt';
      c.fillStyle = '#fff'; c.textAlign = 'center';
      c.font = `600 26px ${FZ_FONT}`;
      c.fillText(kmh, gx, gy + 6);
      c.font = `11px ${FZ_FONT}`;
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.fillText('km/h', gx, gy + 24);
      if (lapMsg) { c.font = `600 14px ${FZ_FONT}`; c.fillStyle = 'rgba(255,255,255,.9)'; c.textAlign = 'left'; c.fillText(lapMsg, 20, 30); }
    };

    let cv, hud;
    return WM.create({
      appId: 'forza', title: 'Forza Horizon 5', icon: 'gamepad', width: 1020, height: 680, minWidth: 660, minHeight: 480,
      content: `<div class="fz">
        <div class="fz-bar">
          <div class="fz-hud">
            <span class="fz-k">圈数 <b class="fz-lap">1</b> / ${FZ_LAPS}</span>
            <span class="fz-k">用时 <b class="fz-time">0:00.0</b></span>
            <span class="fz-k">排名 <b class="fz-pos">1</b> / 4</span>
            <span class="fz-k">最快圈 <b class="fz-best">--</b></span>
            <span class="fz-k">碰撞 <b class="fz-hit">0</b> 次</span>
          </div>
          <span class="cd-sp"></span>
          <button class="btn" data-a="pause">${Icon.glyph('pause')}暂停</button>
          <button class="btn accent" data-a="restart">${Icon.glyph('refresh')}重新开始</button>
        </div>
        <div class="fz-stage">
          <canvas></canvas>
          <div class="fz-count"></div>
          <div class="fz-pad">
            <button class="fz-btn" data-k="left">${Icon.glyph('chevron-left')}左转</button>
            <button class="fz-btn" data-k="right">右转${Icon.glyph('chevron-right')}</button>
            <span class="cd-sp"></span>
            <button class="fz-btn" data-k="down">${Icon.glyph('chevron-down')}刹车</button>
            <button class="fz-btn fz-go" data-k="up">${Icon.glyph('chevron-up')}加速</button>
          </div>
          <div class="fz-res" hidden>
            <div class="fz-res-card">
              <div class="fz-res-t">比赛完成</div>
              <div class="fz-res-s"></div>
              <button class="btn accent" data-a="again">${Icon.glyph('refresh')}重新开始</button>
            </div>
          </div>
        </div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        cv = q('.fz-stage canvas');
        hud = { lap: q('.fz-lap'), time: q('.fz-time'), pos: q('.fz-pos'), best: q('.fz-best'), hit: q('.fz-hit'), count: q('.fz-count'), res: q('.fz-res'), pause: q('[data-a="pause"]') };
        const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

        const sync = () => {
          const order = [...cars].sort((a, b) => (b.lap - a.lap) || (b.idx - a.idx));
          hud.lap.textContent = Math.min(pl.lap, FZ_LAPS);
          hud.time.textContent = fmt(time);
          hud.pos.textContent = order.indexOf(pl) + 1;
          hud.best.textContent = pl.best ? pl.best.toFixed(1) + ' 秒' : '--';
          hud.hit.textContent = hits;
          hud.count.textContent = paused ? '已暂停' : countdown > 0 ? String(countdown) : countdown === 0 ? '开始！' : '';
          hud.count.classList.toggle('show', paused || countdown >= 0);
          const pk = paused ? '继续' : '暂停';
          if (hud.pause.dataset.k !== pk) { hud.pause.dataset.k = pk; hud.pause.innerHTML = Icon.glyph(paused ? 'play' : 'pause') + pk; }
        };
        const finish = () => {
          const order = [...cars].sort((a, b) => (b.lap - a.lap) || (b.idx - a.idx));
          unlockAchievement('a7');
          if (Math.abs(pl.v) * 0.7 > 200) unlockAchievement('a9');
          hud.res.hidden = false;
          q('.fz-res-s').innerHTML = `用时 <b>${fmt(time)}</b> · 排名 <b>第 ${order.indexOf(pl) + 1} 名</b><br>最快圈 <b>${pl.best ? pl.best.toFixed(1) + ' 秒' : '--'}</b> · 碰撞 <b>${hits}</b> 次`;
        };

        root.querySelector('.fz-bar').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          if (!b) return;
          if (b.dataset.a === 'pause') {
            paused = !paused;
            if (paused) Object.keys(keys).forEach(k => { keys[k] = false; });
          } else reset();
          sync();
        });
        hud.res.addEventListener('click', e => { if (e.target.closest('[data-a="again"]')) { reset(); sync(); } });
        const pad = q('.fz-pad');
        const setKey = (k, v) => { if (k) keys[k] = v; };
        pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b) return; try { b.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件没有可捕获的指针 */ } setKey(b.dataset.k, true); });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => pad.addEventListener(ev, e => { const b = e.target.closest('[data-k]'); if (b) setKey(b.dataset.k, false); }));
        const keyOf = e => {
          const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
          if (k === 'a' || k === 'ArrowLeft') return 'left';
          if (k === 'd' || k === 'ArrowRight') return 'right';
          if (k === 'w' || k === 'ArrowUp') return 'up';
          if (k === 's' || k === 'ArrowDown') return 'down';
          return null;
        };
        const onDown = e => { if (WM.active() !== w) return; const k = keyOf(e); if (k) { keys[k] = true; e.preventDefault(); } };
        const onUp = e => { const k = keyOf(e); if (k) keys[k] = false; };
        window.addEventListener('keydown', onDown);
        window.addEventListener('keyup', onUp);
        cl.add(() => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); });

        reset();
        const frame = now => {
          if (!alive(w)) { raf = 0; return; }
          const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
          last = now;
          if (!paused) {
            if (countdown > 0) { cdT += dt; if (cdT >= 1) { cdT = 0; countdown--; } }
            else if (countdown === 0) { countdown = -1; step(dt); }
            else step(dt);
            if (pl.done && hud.res.hidden) finish();
          }
          draw();
          sync();
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        w.onClose = () => { cancelAnimationFrame(raf); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     任务管理器
     ========================================================================== */
  const TM_LABEL = {
    explorer: '文件资源管理器', settings: '设置', notepad: '记事本', terminal: '终端', calculator: '计算器', edge: 'Microsoft Edge',
    photos: '照片', store: 'Microsoft Store', paint: '画图', clock: '时钟', todo: 'Microsoft To Do', calendar: '日历', mail: '邮件',
    notes: '便签', weather: '天气', music: '音乐', chat: '聊天', camera: '相机', about: '关于 Windows', video: '电影和电视',
    map: '地图', code: 'Visual Studio Code', xbox: 'Xbox', solitaire: 'Microsoft Solitaire Collection', minecraft: 'Minecraft 启动器',
    forza: 'Forza Horizon 5', taskmgr: '任务管理器', viewer: '文件查看器'
  };
  const TM_PUB = { minecraft: 'Mojang Studios', forza: 'Xbox Game Studios', code: 'Microsoft Corporation', xbox: 'Xbox Game Studios', solitaire: 'Xbox Game Studios' };
  const TM_IMPACT = { edge: '高', store: '高', code: '高', forza: '高', minecraft: '高', xbox: '高', notepad: '低', calculator: '低', notes: '低', todo: '低', clock: '低', about: '低', viewer: '低' };
  const TM_CHARTS = [['cpu', 'CPU', '#60cdff'], ['mem', '内存', '#b388ff'], ['disk', '磁盘', '#3ed07f'], ['net', '网络', '#ffc83d']];
  const TM_STARTUP = session.get('taskmgr-startup', { disabled: new Set() });

  function createTaskmgr() {
    const cl = cleaner();
    const stats = new Map();
    const hist = { cpu: [], mem: [], disk: [], net: [] };
    const MAXH = 60;
    let tab = 'proc', live = true, tProc = 0, tPerf = 0;

    return WM.create({
      appId: 'taskmgr', title: '任务管理器', icon: 'settings', width: 940, height: 620, minWidth: 620, minHeight: 420,
      content: `<div class="tm">
        <div class="tm-tabs">
          <button class="tm-tab sel" data-t="proc">${Icon.glyph('apps')}进程</button>
          <button class="tm-tab" data-t="perf">${Icon.glyph('details')}性能</button>
          <button class="tm-tab" data-t="start">${Icon.glyph('power')}启动</button>
          <span class="cd-sp"></span>
          <span class="tm-sum"></span>
        </div>
        <div class="tm-body"></div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const body = q('.tm-body'), sumEl = q('.tm-sum');
        const tabs = [...root.querySelectorAll('.tm-tab')];

        const metric = win => {
          let m = stats.get(win.id);
          if (!m) { const r = rnd(hashStr(win.appId) + 5); m = { cpu: 0.4 + r() * 3, mem: 40 + r() * 220 }; stats.set(win.id, m); }
          return m;
        };
        const prune = () => { const ids = new Set(WM.list().map(x => x.id)); [...stats.keys()].forEach(k => { if (!ids.has(k)) stats.delete(k); }); };
        const procRow = win => {
          const m = metric(win);
          return `<div class="tm-row" data-pid="${esc(win.id)}"><span class="tm-name">${Icon.html(win.icon, 16)}<span>${esc(win.title || win.appId)}</span></span>
            <span class="tm-st">${win.minimized ? '已最小化' : '正在运行'}</span>
            <span class="tm-num">${m.cpu.toFixed(1)}%</span>
            <span class="tm-num">${Math.round(m.mem)} MB</span>
            <span><button class="btn tm-end" data-end="${win.id}">结束任务</button></span></div>`;
        };
        const updateProcStats = () => {
          if (tab !== 'proc') return;
          const rows = [...body.querySelectorAll('.tm-row[data-pid]')];
          rows.forEach(row => {
            const win = WM.get(row.dataset.pid);
            if (!win) return;
            const m = metric(win);
            row.querySelector('.tm-st').textContent = win.minimized ? '已最小化' : '正在运行';
            row.querySelector('.tm-num').textContent = m.cpu.toFixed(1) + '%';
            row.querySelectorAll('.tm-num')[1].textContent = Math.round(m.mem) + ' MB';
          });
        };
        const renderProc = () => {
          const list = WM.list();
          body.innerHTML = `<div class="tm-head"><span>应用</span><span>状态</span><span>CPU</span><span>内存</span><span>操作</span></div>` +
            (list.length ? list.map(procRow).join('') : '<div class="app-empty">当前没有正在运行的应用窗口</div>');
        };
        const renderPerf = () => {
          body.innerHTML = `<div class="tm-perf">${TM_CHARTS.map(([k, n]) => `<div class="card tm-chart">
            <div class="tm-ch-h"><span>${n}</span><b data-v="${k}">0%</b></div>
            <canvas data-k="${k}"></canvas>
            <div class="tm-ch-s" data-s="${k}"></div>
          </div>`).join('')}</div>`;
          drawCharts();
        };
        const drawCharts = () => {
          TM_CHARTS.forEach(([k, , color]) => {
            const cv = body.querySelector(`canvas[data-k="${k}"]`);
            if (!cv) return;
            const f = fit(cv);
            if (!f) return;
            const { c, W, H } = f;
            c.clearRect(0, 0, W, H);
            c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
            for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(0, (H * i) / 4); c.lineTo(W, (H * i) / 4); c.stroke(); }
            const arr = hist[k];
            if (arr.length < 2) return;
            const stepX = W / (MAXH - 1);
            c.beginPath();
            arr.forEach((v, i) => { const x = i * stepX, y = H - 2 - (v / 100) * (H - 6); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
            c.strokeStyle = color; c.lineWidth = 2; c.stroke();
            c.lineTo((arr.length - 1) * stepX, H); c.lineTo(0, H); c.closePath();
            c.fillStyle = color + '2e'; c.fill();
          });
          const load = WM.list().length;
          const set = (k, v, s) => { const a = body.querySelector(`[data-v="${k}"]`), b = body.querySelector(`[data-s="${k}"]`); if (a) a.textContent = v; if (b) b.textContent = s; };
          const cpu = hist.cpu[hist.cpu.length - 1] || 0, mem = hist.mem[hist.mem.length - 1] || 0;
          const disk = hist.disk[hist.disk.length - 1] || 0, net = hist.net[hist.net.length - 1] || 0;
          set('cpu', cpu.toFixed(0) + '%', `${load} 个应用 · 8 核 16 线程 · 3.42 GHz`);
          set('mem', mem.toFixed(0) + '%', `${((mem / 100) * 16).toFixed(1)} GB / 16 GB · ${load} 个窗口`);
          set('disk', disk.toFixed(0) + '%', `读写 ${(disk * 1.6).toFixed(1)} MB/s · SSD (C:)`);
          set('net', net.toFixed(0) + '%', `下行 ${(net * 12).toFixed(0)} Kbps · 上行 ${(net * 3).toFixed(0)} Kbps`);
        };
        const renderStart = () => {
          const ids = Object.keys(window.Apps);
          body.innerHTML = `<div class="tm-head tm-start"><span>应用</span><span>发布者</span><span>启动影响</span><span>状态</span><span>开机启动</span></div>` +
            ids.map(id => {
              const on = !TM_STARTUP.disabled.has(id);
              const ic = Icon.APPS[id] ? Icon.html(id, 20) : Icon.html('apps', 20);
              return `<div class="tm-row tm-start"><span class="tm-name">${ic}<span>${esc(TM_LABEL[id] || id)}</span></span>
                <span class="tm-st">${esc(TM_PUB[id] || 'Microsoft Corporation')}</span>
                <span class="tm-st">${TM_IMPACT[id] || '中'}</span>
                <span class="tm-st ${on ? '' : 'off'}">${on ? '已启用' : '已禁用'}</span>
                <span><button class="switch ${on ? 'on' : ''}" data-id="${id}" role="switch" aria-checked="${on}" aria-label="${esc(TM_LABEL[id] || id)} 开机启动"></button></span></div>`;
            }).join('');
        };
        const render = () => {
          tabs.forEach(t => t.classList.toggle('sel', t.dataset.t === tab));
          if (tab === 'proc') renderProc();
          else if (tab === 'perf') renderPerf();
          else renderStart();
          const list = WM.list();
          const cpu = list.reduce((s, x) => s + metric(x).cpu, 0), mem = list.reduce((s, x) => s + metric(x).mem, 0);
          sumEl.textContent = `${list.length} 个窗口 · CPU ${cpu.toFixed(1)}% · 内存 ${Math.round(mem)} MB`;
        };
        const sample = () => {
          const load = WM.list().length;
          const push = (k, v) => { hist[k].push(clamp(v, 0, 100)); if (hist[k].length > MAXH) hist[k].shift(); };
          push('cpu', 4 + load * 2.4 + Math.random() * 6);
          push('mem', 26 + load * 3 + Math.random() * 2);
          push('disk', Math.random() * 10 + (Math.random() < 0.2 ? 32 : 0));
          push('net', Math.random() * 8 + (Math.random() < 0.3 ? 26 : 0));
          if (tab === 'perf') drawCharts();
        };

        q('.tm-tabs').addEventListener('click', e => {
          const t = e.target.closest('.tm-tab');
          if (!t) return;
          tab = t.dataset.t;
          render();
        });
        body.addEventListener('click', e => {
          const end = e.target.closest('[data-end]');
          if (end) { const win = WM.get(end.dataset.end); if (win) WM.close(win, true); return; }
          const sw = e.target.closest('.switch');
          if (sw) {
            const id = sw.dataset.id;
            if (TM_STARTUP.disabled.has(id)) TM_STARTUP.disabled.delete(id); else TM_STARTUP.disabled.add(id);
            const on = !TM_STARTUP.disabled.has(id);
            session.set('taskmgr-startup', TM_STARTUP);
            Shell.toast('任务管理器', `${TM_LABEL[id] || id} 的开机启动已${on ? '启用' : '禁用'}`);
            renderStart();
          }
        });
        const onWin = () => {
          if (!live || !alive(w)) return;
          prune();
          if (tab === 'proc') {
            const ids = WM.list().map(x => x.id);
            const rendered = [...body.querySelectorAll('.tm-row[data-pid]')].map(x => x.dataset.pid);
            /* 焦点切换也会触发 onChange；仅窗口集合变化时重建，避免替换正在点击的按钮。 */
            if (JSON.stringify(ids) !== JSON.stringify(rendered)) renderProc();
            else updateProcStats();
          }
          const list = WM.list();
          sumEl.textContent = `${list.length} 个窗口 · CPU ${list.reduce((s, x) => s + metric(x).cpu, 0).toFixed(1)}% · 内存 ${Math.round(list.reduce((s, x) => s + metric(x).mem, 0))} MB`;
        };
        WM.onChange(onWin);
        tProc = setInterval(() => {
          if (!alive(w)) return;
          stats.forEach(m => { m.cpu = clamp(m.cpu + (Math.random() - 0.5) * 1.2, 0.1, 14); m.mem = clamp(m.mem + (Math.random() - 0.5) * 8, 24, 512); });
          updateProcStats();
          onWin();
        }, 2000);
        tPerf = setInterval(() => { if (alive(w)) sample(); }, 1000);
        render();
        sample();
        w.onClose = () => { live = false; clearInterval(tProc); clearInterval(tPerf); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     通用文件查看器
     ========================================================================== */
  const VW_TYPE = { doc: 'Microsoft Word 文档', xls: 'Microsoft Excel 工作表', pdf: 'PDF 文档', zip: '压缩文件', exe: '应用程序' };
  const VW_CHECKS = [
    { t: '操作系统', need: 'Windows 10 / 11（64 位）', ok: false, why: '当前是浏览器环境，没有 Windows 内核' },
    { t: '处理器架构', need: 'x64 本地指令', ok: false, why: '浏览器沙箱不允许执行本地机器码' },
    { t: '图形接口', need: 'DirectX 12', ok: false, why: '这里只提供 Canvas 与 WebGL 渲染' },
    { t: '文件系统', need: '本地磁盘读写', ok: false, why: '网页版使用虚拟文件系统' },
    { t: '可用内存', need: '4 GB 以上', ok: true, why: '检测到 16 GB，满足要求' }
  ];
  const vwParas = (title, text, seedName) => {
    if (text && text.trim()) return text.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const r = rnd(hashStr(seedName) + 7);
    const pct = (4 + r() * 12).toFixed(1);
    return [
      `${title}由相关部门编制，用于说明当前阶段的整体情况与后续安排。`,
      `一、总体概况\n报告期内各项主要指标保持稳定，核心业务收入较上期提升约 ${pct}%，成本控制与资源利用率同步改善。`,
      '二、重点工作\n1. 完成产品线梳理与定位调整，明确各阶段交付节点。\n2. 推进跨部门协作机制，缩短需求从提出到落地的周期。\n3. 建立数据看板，对关键指标进行周度跟踪与复盘。',
      '三、风险与对策\n需关注供应链波动与人力成本上升带来的压力，建议提前锁定关键资源，并通过自动化手段降低重复性投入。',
      '四、下一步计划\n下一阶段将围绕效率与质量两个方向持续投入，确保既定目标按期达成。'
    ];
  };
  const vwSheet = name => {
    const r = rnd(hashStr(name) + 11);
    const title = name.replace(/\.[^.]+$/, '');
    const budget = /预算|经营|财务|成本/.test(title);
    const cols = budget ? ['项目', '1月', '2月', '3月', '4月', '5月', '6月', '合计'] : ['列 A', '列 B', '列 C', '列 D', '列 E', '列 F', '列 G', '合计'];
    const items = budget ? ['销售收入', '原材料', '人工成本', '房租水电', '市场推广', '研发投入', '管理费用'] : Array.from({ length: 7 }, (_, i) => `条目 ${i + 1}`);
    const rows = items.map(it => [it, ...cols.slice(1, -1).map(() => Math.round((20 + r() * 180) * 10) / 10)]);
    return { cols, rows };
  };
  const vwPages = (name, text) => {
    const title = name.replace(/\.[^.]+$/, '');
    const r = rnd(hashStr(name) + 19);
    const lines = [];
    if (text && text.trim()) lines.push(...text.split('\n'));
    else {
      lines.push(title, '');
      ['一、概述', '二、明细', '三、说明', '四、附录'].forEach((hd, i) => {
        lines.push(hd, '');
        ['发票金额', '开票日期', '购买方', '备注说明'].forEach((k, j) => lines.push(`${i + 1}.${j + 1}　${k}：${(100 + r() * 900).toFixed(2)} 元，核对无误。`));
        lines.push('');
      });
    }
    const per = 11, pages = [];
    for (let i = 0; i < lines.length; i += per) pages.push(lines.slice(i, i + per));
    return pages.length ? pages : [['']];
  };
  const vwZipItems = name => {
    const base = name.replace(/\.[^.]+$/, '');
    const r = rnd(hashStr(name) + 23);
    const items = /壁纸|图片|照片|图/.test(base)
      ? Array.from({ length: 8 }, (_, i) => ({ n: `${base} ${pad2(i + 1)}.jpg`, k: 'img', s: (1.2 + r() * 3.6).toFixed(1) + ' MB' }))
      : [{ n: 'README.txt', k: 'txt', s: '2 KB' }, { n: `${base} 说明.docx`, k: 'doc', s: '48 KB' }, { n: '数据表.xlsx', k: 'xls', s: '96 KB' }, { n: 'config.json', k: 'txt', s: '4 KB' }];
    items.push({ n: '说明.txt', k: 'txt', s: '1 KB' });
    return items;
  };

  function createViewer(opts) {
    opts = opts || {};
    const name = opts.name || '未命名';
    const kind = opts.kind || 'doc';
    const size = opts.size || '—';
    const modified = opts.modified || '—';
    const base = name.replace(/\.[^.]+$/, '');
    const dims = { doc: [820, 640], xls: [980, 620], pdf: [780, 660], zip: [760, 560], exe: [740, 580] }[kind] || [820, 620];
    const cl = cleaner();
    let timer = 0;

    return WM.create({
      appId: 'viewer', title: name, icon: 'doc', width: dims[0], height: dims[1], minWidth: 480, minHeight: 340,
      content: '<div class="vw"></div>',
      onMount(w, root) {
        const host = root.querySelector('.vw');
        const typeLabel = (FSUtil.TYPE_LABEL && FSUtil.TYPE_LABEL[kind]) || VW_TYPE[kind] || '文件';
        const head = `<div class="vw-head">${Icon.html(kind === 'zip' ? 'zip' : kind === 'xls' ? 'doc' : 'doc', 20)}
          <div class="vw-hx"><div class="vw-t">${esc(name)}</div><div class="vw-s">${esc(typeLabel)} · ${esc(size)} · 修改于 ${esc(modified)}</div></div></div>`;

        /* ---- doc ---- */
        const renderDoc = () => {
          const paras = vwParas(base, opts.text, name);
          host.innerHTML = `${head}<div class="vw-scroll"><div class="vw-page">
            <h1>${esc(base)}</h1>
            ${paras.map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
          </div></div>`;
        };

        /* ---- xls ---- */
        const sheet = vwSheet(name);
        const orig = JSON.stringify(sheet.rows);
        let changed = 0;
        const sumOf = row => row.slice(1).reduce((s, v) => s + (typeof v === 'number' ? v : (parseFloat(v) || 0)), 0);
        const fillSheet = () => {
          const tb = host.querySelector('.vw-table tbody');
          if (!tb) return;
          tb.innerHTML = sheet.rows.map((row, r) => `<tr><th class="vw-idx">${r + 1}</th>${row.map((v, c) =>
            `<td class="vw-cell${c === 0 ? ' vw-lab' : ''}" data-r="${r}" data-c="${c}">${esc(typeof v === 'number' ? v.toFixed(1) : v)}</td>`).join('')}<td class="vw-sum">${sumOf(row).toFixed(1)}</td></tr>`).join('');
          host.querySelector('.vw-chg').textContent = changed ? `已修改 ${changed} 处` : '未修改 · 点击单元格即可编辑';
        };
        const renderXls = () => {
          host.innerHTML = `${head}<div class="vw-bar"><span class="vw-chg"></span><span class="cd-sp"></span><button class="btn" data-a="reset">${Icon.glyph('undo')}还原</button></div>
            <div class="vw-scroll"><table class="vw-table"><thead><tr><th class="vw-idx"></th>${sheet.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
          fillSheet();
        };
        const startEdit = td => {
          const r = +td.dataset.r, c = +td.dataset.c;
          td.innerHTML = `<input class="vw-in" value="${esc(String(sheet.rows[r][c]))}">`;
          const inp = td.firstChild;
          inp.focus();
          inp.select();
          let done = false;
          const commit = ok => {
            if (done) return;
            done = true;
            if (ok) {
              const nv = inp.value.trim();
              const val = c === 0 ? nv : (parseFloat(nv) || 0);
              if (val !== sheet.rows[r][c]) { sheet.rows[r][c] = val; changed++; }
            }
            fillSheet();
          };
          inp.addEventListener('blur', () => commit(true));
          inp.addEventListener('keydown', ev => {
            if (ev.key === 'Enter') { ev.preventDefault(); commit(true); }
            else if (ev.key === 'Escape') { ev.preventDefault(); commit(false); }
          });
        };

        /* ---- pdf ---- */
        const pages = vwPages(name, opts.text);
        let page = 0;
        const renderPdf = () => {
          host.innerHTML = `${head}<div class="vw-scroll"><div class="vw-page vw-pdf">
            <div class="vw-pdf-h"><span>${esc(base)}</span><span>第 ${page + 1} / ${pages.length} 页</span></div>
            <div class="vw-pdf-b">${pages[page].map(l => `<div class="vw-line">${esc(l) || '&nbsp;'}</div>`).join('')}</div>
          </div></div>
          <div class="vw-foot">
            <button class="btn" data-a="prev" ${page === 0 ? 'disabled' : ''}>${Icon.glyph('chevron-left')}上一页</button>
            <span class="vw-pg">第 ${page + 1} / ${pages.length} 页</span>
            <button class="btn" data-a="next" ${page >= pages.length - 1 ? 'disabled' : ''}>下一页${Icon.glyph('chevron-right')}</button>
          </div>`;
        };

        /* ---- zip ---- */
        const zipItems = vwZipItems(name);
        let extracted = false;
        const renderZip = () => {
          host.innerHTML = `${head}<div class="vw-bar"><span class="vw-chg">${zipItems.length} 个文件 · 压缩率约 62%</span><span class="cd-sp"></span>
            <button class="btn accent" data-a="extract">${Icon.glyph('download')}${extracted ? '重新解压缩' : '全部解压缩'}</button></div>
            <div class="vw-scroll"><div class="vw-list">${zipItems.map(it => `<div class="vw-item">${Icon.html(it.k === 'img' ? 'img' : it.k === 'txt' ? 'txt' : 'doc', 20)}<span class="vw-nm">${esc(it.n)}</span><span class="vw-sz">${esc(it.s)}</span></div>`).join('')}</div></div>
            ${extracted ? `<div class="vw-note">${Icon.glyph('check')}<span>已解压缩到 下载\\${esc(base)}，共 ${zipItems.length} 个文件。</span></div>` : ''}`;
        };
        const doExtract = () => {
          const dl = FSUtil.userDir().children['下载'];
          if (!dl.children[base]) dl.children[base] = FSUtil.d({}, FSUtil.nowStr());
          const dir = dl.children[base];
          zipItems.forEach(it => {
            dir.children[it.n] = FSUtil.f(it.k, FSUtil.nowStr(), it.s, it.k === 'txt' ? { text: `${base}\n\n来自压缩包 ${name} 的文件：${it.n}\n` } : {});
          });
          extracted = true;
          Shell.toast('文件查看器', `已解压缩 ${zipItems.length} 个文件到 下载\\${base}`);
          renderZip();
        };

        /* ---- exe ---- */
        let compatOpen = false, checking = false;
        const renderExe = () => {
          host.innerHTML = `${head}<div class="vw-scroll"><div class="vw-exe">
            <div class="vw-kv">
              <span class="k">文件名</span><span class="v">${esc(name)}</span>
              <span class="k">文件类型</span><span class="v">应用程序（.exe）</span>
              <span class="k">文件大小</span><span class="v">${esc(size)}</span>
              <span class="k">修改时间</span><span class="v">${esc(modified)}</span>
              <span class="k">位置</span><span class="v">C:\\用户\\${esc(FSUtil.USER)}\\下载</span>
            </div>
            <div class="vw-note">${Icon.glyph('info')}<span>网页版 Windows 11 运行在浏览器里，没有本地进程与系统接口，因此无法执行这个程序。</span></div>
            <button class="btn" data-a="compat">${Icon.glyph('check')}${compatOpen ? '收起兼容性检测' : '查看兼容性'}</button>
            ${compatOpen ? `<div class="vw-compat">${checking
              ? '<div class="vw-checking">正在检测运行环境…</div>'
              : `${VW_CHECKS.map(c => `<div class="vw-chk"><span class="vw-chk-ic ${c.ok ? 'ok' : 'no'}">${Icon.glyph(c.ok ? 'check' : 'close')}</span>
                  <span class="vw-chk-t"><b>${esc(c.t)}</b><span>要求：${esc(c.need)}</span></span>
                  <span class="vw-chk-w">${esc(c.why)}</span></div>`).join('')}
                  <div class="vw-concl">结论：${VW_CHECKS.filter(c => !c.ok).length} 项不满足，此程序需要在本地 Windows 环境中运行。</div>
                  <button class="btn" data-a="recheck">${Icon.glyph('refresh')}重新检测</button>`}</div>` : ''}
          </div></div>`;
        };

        const render = () => {
          if (kind === 'xls') renderXls();
          else if (kind === 'pdf') renderPdf();
          else if (kind === 'zip') renderZip();
          else if (kind === 'exe') renderExe();
          else renderDoc();
        };

        host.addEventListener('click', e => {
          if (kind === 'xls') {
            const td = e.target.closest('td.vw-cell');
            if (td && !td.querySelector('input')) { startEdit(td); return; }
            if (e.target.closest('[data-a="reset"]')) { sheet.rows = JSON.parse(orig); changed = 0; fillSheet(); }
            return;
          }
          if (kind === 'pdf') {
            const a = e.target.closest('[data-a]');
            if (!a) return;
            if (a.dataset.a === 'prev' && page > 0) { page--; renderPdf(); }
            else if (a.dataset.a === 'next' && page < pages.length - 1) { page++; renderPdf(); }
            return;
          }
          if (kind === 'zip') { if (e.target.closest('[data-a="extract"]')) doExtract(); return; }
          if (kind === 'exe') {
            const a = e.target.closest('[data-a]');
            if (!a) return;
            if (a.dataset.a === 'compat') { compatOpen = !compatOpen; checking = false; renderExe(); }
            else if (a.dataset.a === 'recheck') {
              checking = true;
              renderExe();
              clearTimeout(timer);
              timer = setTimeout(() => { checking = false; if (alive(w)) renderExe(); }, 520);
            }
          }
        });

        render();
        w.onClose = () => { clearTimeout(timer); cl.run(); };
      }
    });
  }

  /* ==========================================================================
     照片 / 天气的轻量补强（不改动 apps.js 的既有绘制与预报逻辑）
     ========================================================================== */
  function enhancePhotos(opts, baseCreate) {
    const w = baseCreate(opts || {});
    const root = w.contentEl, cv = root.querySelector('.ph-stage canvas');
    const nameEl = root.querySelector('.ph-name'), slideBtn = root.querySelector('[data-a="slide"]');
    const actions = ['prev', 'next', 'zin', 'zout', 'rot', 'reset', 'slide', 'del']
      .map(a => root.querySelector(`[data-a="${a}"]`)).filter(Boolean);
    let empty = FSUtil.imageFiles().length === 0, emptyTimer = 0;
    const drawEmpty = () => {
      const c = cv.getContext('2d');
      c.fillStyle = '#0b0b0b'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = 'rgba(255,255,255,.62)';
      c.font = '20px "Segoe UI Variable Text","Microsoft YaHei UI",sans-serif';
      c.textAlign = 'center';
      c.fillText('图片文件夹中没有照片', cv.width / 2, cv.height / 2 - 4);
      c.fillStyle = 'rgba(255,255,255,.38)';
      c.font = '14px "Segoe UI Variable Text","Microsoft YaHei UI",sans-serif';
      c.fillText('从相机拍照或把图片放入“图片”文件夹后即可查看', cv.width / 2, cv.height / 2 + 26);
      cv.style.transform = 'none';
    };
    const syncEmpty = () => {
      const isEmpty = FSUtil.imageFiles().length === 0;
      if (isEmpty && !empty && slideBtn.classList.contains('on')) slideBtn.click();
      actions.forEach(b => { b.disabled = isEmpty; });
      if (!isEmpty && empty) {
        empty = false;
        /* 直接调用原查看器刷新，绕过空图库时已禁用的导航按钮 */
        const target = root.querySelector('[data-a="next"]');
        if (target) { target.disabled = false; target.click(); }
      }
      if (isEmpty) {
        empty = true;
        nameEl.textContent = '图片文件夹为空';
        w.titleEl.textContent = '照片';
        drawEmpty();
        clearTimeout(emptyTimer);
        emptyTimer = setTimeout(() => { if (FSUtil.imageFiles().length === 0 && alive(w)) drawEmpty(); }, 180);
      }
    };
    const onFs = () => { if (alive(w)) syncEmpty(); };
    const onKey = e => {
      if (!alive(w) || WM.active() !== w || e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        root.querySelector(`[data-a="${e.key === 'ArrowLeft' ? 'prev' : 'next'}"]`).click();
      }
    };
    document.addEventListener('fs-change', onFs);
    window.addEventListener('keydown', onKey);
    root.querySelector('.ph-stage').addEventListener('dblclick', () => {
      if (!empty && !slideBtn.disabled) slideBtn.click();
    });
    const oldClose = w.onClose;
    w.onClose = () => {
      clearTimeout(emptyTimer);
      document.removeEventListener('fs-change', onFs);
      window.removeEventListener('keydown', onKey);
      if (oldClose) oldClose();
    };
    if (empty) syncEmpty();
    return w;
  }

  function enhanceWeather(opts, baseCreate) {
    const w = baseCreate(opts), box = w.contentEl.querySelector('.wx');
    let unit = session.get('weather-unit', 'C');
    const conv = c => unit === 'C' ? Math.round(c) : Math.round(c * 9 / 5 + 32);
    const apply = () => {
      let unitBtn = box.querySelector('[data-unit]');
      if (!unitBtn) {
        unitBtn = document.createElement('button');
        unitBtn.className = 'wx-chip wx-unit';
        unitBtn.dataset.unit = '1';
        box.querySelector('.wx-cities').appendChild(unitBtn);
      }
      unitBtn.textContent = `°${unit}`;
      unitBtn.setAttribute('aria-label', `温度单位：°${unit}，点击切换`);
      unitBtn.title = '切换摄氏 / 华氏';
      box.querySelectorAll('.wx-chip[data-i]').forEach(b => b.setAttribute('aria-pressed', String(b.classList.contains('sel'))));
      box.querySelectorAll('.wx-temp, .wx-hour .t, .wx-day > span:nth-child(3), .wx-day > span:nth-child(5)').forEach(el => {
        if (!el.dataset.c) el.dataset.c = (el.textContent.match(/-?\d+(?:\.\d+)?/) || ['0'])[0];
        el.textContent = `${conv(+el.dataset.c)}°`;
        if (el.classList.contains('wx-temp')) el.textContent += unit;
      });
      const hiLo = box.querySelector('.wx-kv > div:first-child b');
      if (hiLo) {
        if (!hiLo.dataset.c) hiLo.dataset.c = JSON.stringify((hiLo.textContent.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).slice(0, 2));
        const vals = JSON.parse(hiLo.dataset.c);
        if (vals.length === 2) hiLo.textContent = `${conv(vals[0])}° / ${conv(vals[1])}°`;
      }
    };
    box.addEventListener('click', e => {
      if (e.target.closest('[data-unit]')) {
        unit = unit === 'C' ? 'F' : 'C';
        session.set('weather-unit', unit);
      }
      if (e.target.closest('[data-unit], [data-i]')) apply();
    });
    apply();
    return w;
  }

  /* ==========================================================================
     注册
     ========================================================================== */
  window.Apps = window.Apps || {};
  const photosApp = window.Apps.photos, weatherApp = window.Apps.weather;
  Object.assign(window.Apps, {
    photos: photosApp ? { ...photosApp, create(opts) { return enhancePhotos(opts, photosApp.create); } } : undefined,
    weather: weatherApp ? { ...weatherApp, create(opts) { return enhanceWeather(opts, weatherApp.create); } } : undefined,
    video: { create: createVideo, single: true },
    map: { create: createMap, single: true },
    code: { create: createCode, single: true },
    xbox: { create: createXbox, single: true },
    solitaire: { create: createSolitaire, single: true },
    minecraft: { create: createMinecraft, single: true },
    forza: { create: createForza, single: true },
    taskmgr: { create: createTaskmgr, single: true },
    viewer: { create: createViewer, single: false }
  });
})();
