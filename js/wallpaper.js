/* ==========================================================================
   壁纸：自绘程序化「暗夜绽放」深色壁纸 + 生成模糊副本用于模拟 Mica
   ========================================================================== */
(function () {
  'use strict';

  const THEMES = [
    {
      id: 'aurora', name: '极光蓝',
      bg: ['#02050c', '#07122b'], glow: 'rgba(40,110,255,.36)',
      petals: [['#05163a', '#0d3680', '#2b74d6'], ['#08224f', '#1450aa', '#4592ec'], ['#0e3a7c', '#2b7ee4', '#8cc8ff']]
    },
    {
      id: 'nebula', name: '星云紫',
      bg: ['#05030d', '#170c2e'], glow: 'rgba(140,80,255,.32)',
      petals: [['#190a3c', '#3a1a80', '#7c52dc'], ['#23104e', '#5020aa', '#9c72f2'], ['#31176e', '#6b36d2', '#c8a6ff']]
    },
    {
      id: 'forest', name: '墨绿',
      bg: ['#020807', '#051c17'], glow: 'rgba(30,190,150,.26)',
      petals: [['#04221e', '#0a584e', '#20998a'], ['#062e2e', '#0f6e66', '#37b8a8'], ['#0a403e', '#179086', '#84eada']]
    },
    {
      id: 'ember', name: '熔岩',
      bg: ['#090303', '#260c0c'], glow: 'rgba(255,80,50,.26)',
      petals: [['#280908', '#781e13', '#cf5038'], ['#320f0a', '#94271a', '#e6704a'], ['#40150e', '#ae3820', '#ffb28c']]
    }
  ];

  function draw(cv, th, w, h) {
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const cx = w * 0.5, cy = h * 0.54, R = Math.min(w, h) * 0.4;
    const unit = Math.max(1, w / 1600);
    // 花瓣先画到离屏画布，合成时整体轻微模糊，去掉矢量硬边
    const fl = document.createElement('canvas');
    fl.width = w; fl.height = h;
    const f = fl.getContext('2d');

    // 背景：近黑 + 中心深色雾
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
    g.addColorStop(0, th.bg[1]);
    g.addColorStop(1, th.bg[0]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // 中心辉光
    c.globalCompositeOperation = 'screen';
    const gl = c.createRadialGradient(cx, cy, 0, cx, cy, R * 2.3);
    gl.addColorStop(0, th.glow);
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gl;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';

    // 圆弧折面花瓣：宽而圆的弧面，逐层叠压；每片带投影、折面明暗与边缘高光弧
    const shape = (len, wid, curl) => {
      f.beginPath();
      f.moveTo(0, 0);
      f.bezierCurveTo(len * 0.06, -wid, len * 0.84, -wid * 1.08, len, curl * wid * 0.1);
      f.bezierCurveTo(len * 0.9, wid * 0.96, len * 0.12, wid * 0.86, 0, 0);
      f.closePath();
    };
    const petal = (rot, len, wid, cols, alpha, light, curl) => {
      f.save();
      f.translate(cx, cy);
      f.rotate(rot);
      // 投影：让叠压的层分开
      f.shadowColor = 'rgba(0,0,0,.72)';
      f.shadowBlur = len * 0.18 * unit;
      f.shadowOffsetY = len * 0.05 * unit;
      const pg = f.createLinearGradient(0, 0, len, 0);
      pg.addColorStop(0, cols[0]);
      pg.addColorStop(0.5, cols[1]);
      pg.addColorStop(1, cols[2]);
      f.fillStyle = pg;
      f.globalAlpha = alpha;
      shape(len, wid, curl);
      f.fill();
      f.shadowColor = 'transparent';
      f.shadowBlur = 0;
      f.shadowOffsetY = 0;

      // 折面明暗：垂直于花瓣轴，模拟弯曲的薄片
      const fg = f.createLinearGradient(0, -wid, 0, wid);
      fg.addColorStop(0, `rgba(255,255,255,${0.5 * light})`);
      fg.addColorStop(0.28, `rgba(255,255,255,${0.12 * light})`);
      fg.addColorStop(0.6, 'rgba(0,0,0,.2)');
      fg.addColorStop(1, 'rgba(0,0,0,.6)');
      f.fillStyle = fg;
      shape(len, wid, curl);
      f.fill();

      // 根部压暗，把视线推向花瓣外缘
      const rg = f.createRadialGradient(0, 0, 0, 0, 0, len * 0.52);
      rg.addColorStop(0, 'rgba(0,0,0,.5)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = rg;
      shape(len, wid, curl);
      f.fill();
      f.globalAlpha = 1;

      // 边缘高光弧
      f.strokeStyle = `rgba(205,232,255,${0.6 * light})`;
      f.lineWidth = 1.6 * unit;
      f.beginPath();
      f.moveTo(len * 0.05, -wid * 0.56);
      f.bezierCurveTo(len * 0.34, -wid * 1.02, len * 0.8, -wid * 0.97, len * 0.985, -wid * 0.02);
      f.stroke();

      // 折痕
      f.strokeStyle = 'rgba(255,255,255,.1)';
      f.lineWidth = 1 * unit;
      f.beginPath();
      f.moveTo(len * 0.08, -wid * 0.04);
      f.bezierCurveTo(len * 0.4, -wid * 0.3, len * 0.74, -wid * 0.22, len * 0.94, 0);
      f.stroke();
      f.restore();
    };

    // 花朵下方的柔和投影
    const sh = f.createRadialGradient(cx, cy + R * 0.12, R * 0.1, cx, cy + R * 0.12, R * 1.3);
    sh.addColorStop(0, 'rgba(0,0,0,.5)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = sh;
    f.fillRect(0, 0, w, h);

    const layers = [
      { n: 7, scale: 1, wr: 0.52, alpha: 0.9, light: 0.5, off: 0.32 },
      { n: 5, scale: 0.76, wr: 0.6, alpha: 0.95, light: 0.78, off: 0.98 },
      { n: 3, scale: 0.5, wr: 0.68, alpha: 1, light: 1.02, off: 1.62 }
    ];
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    layers.forEach((L, li) => {
      const len = R * L.scale, wid = len * L.wr;
      for (let i = 0; i < L.n; i++) {
        const a = (i / L.n) * Math.PI * 2 + L.off + (rnd() - 0.5) * 0.14;
        petal(a, len * (0.92 + rnd() * 0.16), wid * (0.94 + rnd() * 0.12), th.petals[li], L.alpha, L.light, i % 2 ? 1 : -1);
      }
    });

    // 中心高光
    const hl = f.createRadialGradient(cx, cy, 0, cx, cy, R * 0.44);
    hl.addColorStop(0, 'rgba(255,255,255,.18)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    f.fillStyle = hl;
    f.beginPath(); f.arc(cx, cy, R * 0.44, 0, Math.PI * 2); f.fill();

    // 合成花瓣层
    c.save();
    c.filter = `blur(${Math.max(1, Math.round(1.4 * unit))}px)`;
    c.drawImage(fl, 0, 0);
    c.restore();

    // 方向光：左上提亮、右下压暗，增加体积感
    const dl = c.createLinearGradient(0, 0, w, h);
    dl.addColorStop(0, 'rgba(130,180,255,.10)');
    dl.addColorStop(0.5, 'rgba(0,0,0,0)');
    dl.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = dl;
    c.fillRect(0, 0, w, h);

    // 柔光：把画面自身模糊后叠加，让花瓣边缘带一点辉光
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.32;
    c.filter = `blur(${Math.round(22 * unit)}px)`;
    c.drawImage(cv, 0, 0);
    c.restore();

    // 暗角
    const vg = c.createRadialGradient(cx, cy, Math.min(w, h) * 0.36, cx, cy, Math.max(w, h) * 0.84);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.7)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);

    // 细颗粒，避免色带
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 6;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    c.putImageData(img, 0, 0);
  }

  let current = THEMES[0];

  function render() {
    const cv = document.getElementById('wallpaper');
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    draw(cv, current, w, h);

    // Mica：缩到 1/24 后拉伸，天然模糊
    const small = document.createElement('canvas');
    small.width = Math.max(48, Math.round(innerWidth / 24));
    small.height = Math.max(27, Math.round(innerHeight / 24));
    const sc = small.getContext('2d');
    sc.imageSmoothingEnabled = true;
    sc.imageSmoothingQuality = 'high';
    sc.drawImage(cv, 0, 0, small.width, small.height);
    document.documentElement.style.setProperty('--mica-bg', `url(${small.toDataURL('image/jpeg', 0.85)})`);
  }

  function apply(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    current = t;
    render();
    return t;
  }

  function preview(canvas, id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    draw(canvas, t, 320, 200);
  }

  window.Wallpaper = { THEMES, apply, render, preview, current: () => current };
})();
