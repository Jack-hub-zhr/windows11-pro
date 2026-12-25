/* ==========================================================================
   壁纸：加载本地紫色抽象花形 3D 壁纸（img/wallpaper.jpg），按 cover 铺满
   - 保留 4 套色相主题，默认主题 1:1 使用原图
   - 同步生成低分辨率 --mica-bg，供毛玻璃窗口取色
   ========================================================================== */
(function () {
  'use strict';

  const SRC = 'img/wallpaper.jpg?v=20261224-mc5';
  const THEMES = [
    { id: 'aurora', name: '紫韵流光', hue: 0, sat: 1 },
    { id: 'nebula', name: '星云紫', hue: 26, sat: 1.06 },
    { id: 'forest', name: '墨绿', hue: -104, sat: 0.94 },
    { id: 'ember', name: '熔岩', hue: 148, sat: 1 }
  ];

  let img = null;
  let imgReady = false;
  let current = THEMES[0];
  let revealed = false;

  function loadImage() {
    if (img) return;
    img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      imgReady = true;
      if (revealed) { document.body.classList.add('wallpaper-ready'); try { render(); } catch (e) { console.warn('壁纸绘制失败，使用 CSS 背景', e); } }
      document.querySelectorAll('canvas[data-wp]').forEach(cv => preview(cv, cv.dataset.wp));
    };
    img.onerror = () => {
      // 图片加载失败时仍显示桌面（由 CSS 背景兜底），并尝试绕过缓存重试一次。
      document.body.classList.add('wallpaper-ready');
      if (!img.__retried) { img.__retried = true; img.src = SRC + '&retry=' + Date.now(); }
    };
    img.src = SRC;
  }

  function hueMatrix(deg, sat) {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const m = [
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072
    ];
    if (sat !== 1) {
      const lr = 0.2126, lg = 0.7152, lb = 0.0722;
      for (let k = 0; k < 9; k += 3) {
        const L = lr * m[k] + lg * m[k + 1] + lb * m[k + 2];
        m[k] = L + (m[k] - L) * sat; m[k + 1] = L + (m[k + 1] - L) * sat; m[k + 2] = L + (m[k + 2] - L) * sat;
      }
    }
    return m;
  }

  function placeholder(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#8f88e6');
    g.addColorStop(0.55, '#aaa4f1');
    g.addColorStop(1, '#b9b4f5');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  function draw(cv, th, w, h) {
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    if (!imgReady || !img || !img.naturalWidth) {
      placeholder(c, w, h);
      return;
    }
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    // 等比铺满（cover）
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    const dx = (w - dw) / 2, dy = (h - dh) / 2;

    if (!th.hue && th.sat === 1) {
      c.drawImage(img, dx, dy, dw, dh);
      return;
    }
    // 主题色相：先绘制到临时画布，再逐像素做色相变换
    try {
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      const tc = tmp.getContext('2d');
      tc.imageSmoothingEnabled = true;
      tc.imageSmoothingQuality = 'high';
      tc.drawImage(img, dx, dy, dw, dh);
      const id = tc.getImageData(0, 0, w, h), d = id.data;
      const m = hueMatrix(th.hue, th.sat);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = Math.max(0, Math.min(255, r * m[0] + g * m[1] + b * m[2]));
        d[i + 1] = Math.max(0, Math.min(255, r * m[3] + g * m[4] + b * m[5]));
        d[i + 2] = Math.max(0, Math.min(255, r * m[6] + g * m[7] + b * m[8]));
      }
      tc.putImageData(id, 0, 0);
      c.drawImage(tmp, 0, 0);
    } catch (_) {
      // 像素处理不可用时退回原图，保证壁纸始终可见。
      c.drawImage(img, dx, dy, dw, dh);
    }
  }

  function render() {
    if (!revealed) return;
    const cv = document.getElementById('wallpaper');
    if (!cv) return;
    if (!innerWidth || !innerHeight) return;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    const maxPx = 2.4e6;
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (w < 1 || h < 1) return;
    try {
      draw(cv, current, w, h);
    } catch (e) {
      console.warn('壁纸绘制失败，保留 CSS 背景', e);
      return;
    }

    // Mica：缩到 1/24 后拉伸，天然模糊
    try {
      const small = document.createElement('canvas');
      small.width = Math.max(48, Math.round(innerWidth / 24));
      small.height = Math.max(27, Math.round(innerHeight / 24));
      const sc = small.getContext('2d');
      sc.imageSmoothingEnabled = true;
      sc.imageSmoothingQuality = 'high';
      sc.drawImage(cv, 0, 0, small.width, small.height);
      document.documentElement.style.setProperty('--mica-bg', `url(${small.toDataURL('image/jpeg', 0.85)})`);
    } catch (_) {}
  }

  function apply(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    current = t;
    if (revealed) render();
    return t;
  }

  // 读取用户在“设置 → 个性化”里选择的壁纸主题，避免刷新后被重置为默认主题
  function savedTheme() {
    try {
      const raw = JSON.parse(localStorage.getItem('win11-web-apps-v2') || '{}');
      return THEMES.find(x => x.id === (raw && raw.wallpaper)) || null;
    } catch (_) { return null; }
  }

  function show() {
    revealed = true;
    const st = savedTheme();
    if (st) current = st;
    // CSS 壁纸作为兜底立即显示；canvas 加载/绘制完成后叠加主题效果。
    document.body.classList.add('wallpaper-ready');
    if (imgReady) {
      try { render(); } catch (e) { console.warn('壁纸绘制失败，使用 CSS 背景', e); }
    } else {
      loadImage();
    }
  }

  function hide() {
    revealed = false;
    document.body.classList.remove('wallpaper-ready');
  }

  function preview(canvas, id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    draw(canvas, t, 320, 200);
  }

  loadImage();
  window.Wallpaper = { THEMES, apply, render, show, hide, preview, current: () => current };
})();
