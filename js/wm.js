/* ==========================================================================
   窗口管理器：创建 / 拖拽 / 缩放 / 最大化 / 最小化 / 贴靠 / 贴靠布局 / 任务视图
   ========================================================================== */
(function () {
  'use strict';

  const wins = new Map();
  const subs = [];
  let zTop = 100;
  let active = null;
  let idSeq = 1;

  const captionHTML = () => `
    <div class="win-caption">
      <button class="cap cap-min" data-act="min" aria-label="最小化">${Icon.glyph('window-min')}</button>
      <button class="cap cap-max" data-act="max" aria-label="最大化">${Icon.glyph('window-max')}</button>
      <button class="cap cap-close" data-act="close" aria-label="关闭">${Icon.glyph('window-close')}</button>
    </div>`;
  const handlesHTML = () => ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].map(d => `<div class="rz ${d}" data-rz="${d}"></div>`).join('');

  // 工作区 = 底部程序坞以上（顶部菜单栏已移除）
  const cssNum = n => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n)) || 0;
  const metrics = () => ({ top: 0, bottom: cssNum('--dock-space') });
  const workArea = () => { const m = metrics(); return { w: innerWidth, h: innerHeight - m.top - m.bottom }; };
  const syncMax = w => {
    const b = w.el.querySelector('.cap-max');
    if (!b) return;
    b.innerHTML = Icon.glyph(w.maximized ? 'window-restore' : 'window-max');
    b.setAttribute('aria-label', w.maximized ? '还原' : '最大化');
  };

  function emit() { subs.forEach(f => f()); }

  function setRect(w, r) {
    w.rect = { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
    const s = w.el.style;
    s.left = w.rect.x + 'px'; s.top = w.rect.y + 'px';
    s.width = w.rect.width + 'px'; s.height = w.rect.height + 'px';
    // 组件按窗口实际宽度响应；手机上的窄窗口和桌面上的手动缩窄都适用。
    w.el.classList.toggle('w-narrow', w.rect.width <= 620);
    w.el.classList.toggle('w-xnarrow', w.rect.width <= 460);
  }

  function create(o) {
    const id = o.id || `${o.appId}-${idSeq++}`;
    const el = document.createElement('div');
    el.className = 'win';
    el.dataset.id = id;
    el.dataset.appId = o.appId;
    const w = {
      id, appId: o.appId, title: o.title || '', icon: o.icon || 'folder',
      el, minimized: false, maximized: false, snapped: null,
      minWidth: o.minWidth || 320, minHeight: o.minHeight || 200,
      resizable: o.resizable !== false, tabbed: !!o.tabbed, restoreRect: null,
      tabsEl: null, contentEl: null, onClose: o.onClose, meta: o.meta || {}
    };
    const tb = w.tabbed
      ? `<div class="win-titlebar tabbed"><div class="win-tabs"></div>${captionHTML()}</div>`
      : `<div class="win-titlebar"><div class="win-icon">${Icon.html(w.icon, 16)}</div><div class="win-title">${w.title}</div>${captionHTML()}</div>`;
    el.innerHTML = `${tb}<div class="win-content"></div>${w.resizable ? handlesHTML() : ''}`;
    w.contentEl = el.querySelector('.win-content');
    w.tabsEl = el.querySelector('.win-tabs');
    w.titleEl = el.querySelector('.win-title');

    const a = workArea();
    const width = Math.min(o.width || 900, a.w - 40);
    const height = Math.min(o.height || 600, a.h - 40);
    const n = wins.size;
    const x = o.x != null ? o.x : Math.max(20, Math.round((a.w - width) / 2) + ((n % 5) * 28 - 56));
    const y = o.y != null ? o.y : Math.max(12, Math.round((a.h - height) / 2) + ((n % 5) * 24 - 48));
    setRect(w, { x, y, width, height });

    layer().appendChild(el);
    wins.set(id, w);
    bind(w);

    if (o.content) {
      if (typeof o.content === 'string') w.contentEl.innerHTML = o.content;
      else w.contentEl.appendChild(o.content);
    }
    if (o.onMount) o.onMount(w, w.contentEl);
    // 打开动画结束后释放 transform，否则 fill-mode: both 会覆盖最小化状态。
    w.readyTimer = setTimeout(() => el.classList.add('is-ready'), 340);
    focus(w);
    emit();
    return w;
  }

  function bind(w) {
    const el = w.el;
    el.addEventListener('pointerdown', () => focus(w), true);

    // 标题栏：拖拽 / 双击最大化 / 右键系统菜单
    const tb = el.querySelector('.win-titlebar');
    tb.addEventListener('dblclick', e => {
      if (e.target.closest('.cap, .wtab, .wtab-new, button')) return;
      toggleMax(w);
    });
    tb.addEventListener('contextmenu', e => {
      if (e.target.closest('.cap, .wtab, .wtab-new, button')) return;
      e.preventDefault(); e.stopPropagation();
      Shell.windowMenu(w, e.clientX, e.clientY);
    });
    tb.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.cap, .wtab, .wtab-new, button, input')) return;
      startDrag(w, e);
    });

    // 标题栏按钮：逐按钮直接绑定。触摸在 pointerup 执行，避免长按/轻微移动后
    // 浏览器不生成 click；鼠标和键盘仍使用原生 click。
    el.querySelectorAll('.win-caption .cap').forEach(b => {
      b.type = 'button';
      let touch = null, skipClick = false, skipTimer = 0;
      const activate = () => {
        const act = b.dataset.act;
        if (act === 'min') minimize(w);
        else if (act === 'max') toggleMax(w);
        else if (act === 'close') close(w);
      };
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        focus(w);
        if (e.pointerType === 'mouse') skipClick = false;
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
          try { b.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });
      b.addEventListener('pointerup', e => {
        if (!touch || touch.id !== e.pointerId) return;
        const r = b.getBoundingClientRect();
        const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        const drift = Math.hypot(e.clientX - touch.x, e.clientY - touch.y);
        touch = null;
        if (!inside || drift > 24) return;
        e.preventDefault();
        e.stopPropagation();
        skipClick = true;
        clearTimeout(skipTimer);
        skipTimer = setTimeout(() => { skipClick = false; }, 800);
        activate();
      });
      b.addEventListener('pointercancel', () => { touch = null; });
      b.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        // 键盘 click（detail=0）和真实鼠标操作不使用触摸去重状态。
        if (e.detail === 0) { activate(); return; }
        // 触摸已在 pointerup 执行，忽略随后到来的兼容 click，避免关闭两次或最小化后又还原。
        if (skipClick || e.pointerType === 'touch') { skipClick = false; return; }
        activate();
      });
    });
    const maxBtn = el.querySelector('.cap-max');
    let hoverTimer = null;
    maxBtn.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
      hoverTimer = setTimeout(() => showSnapFlyout(w, maxBtn), 420);
    });
    maxBtn.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); hideSnapFlyout(); });

    // 缩放
    el.querySelectorAll('.rz').forEach(h => {
      h.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        e.stopPropagation();
        startResize(w, e, h.dataset.rz);
      });
    });
  }

  /* ---------- 焦点 ---------- */
  function focus(w) {
    if (!w) return;
    if (w.minimized) restore(w);
    zTop++;
    w.el.style.zIndex = zTop;
    wins.forEach(x => x.el.classList.toggle('inactive', x !== w));
    active = w;
    emit();
  }

  function dockMetric(w) {
    const dock = document.getElementById('dock');
    const item = document.querySelector(`#dock-items [data-app="${CSS.escape(w.appId)}"]`);
    const wr = w.el.getBoundingClientRect(), dr = dock?.getBoundingClientRect();
    const ir = item?.getBoundingClientRect();
    const targetX = ir ? ir.left + ir.width / 2 : innerWidth / 2;
    w.el.style.setProperty('--dock-origin-x', `${((targetX - wr.left) / Math.max(1, wr.width)) * 100}%`);
    w.el.style.setProperty('--min-y', `${Math.max(46, (dr ? dr.top : innerHeight - 48) - wr.top + 18)}px`);
  }

  function minimize(w) {
    if (w.minimized) return;
    clearTimeout(w.readyTimer);
    clearTimeout(w.restoreTimer);
    w.el.classList.remove('restoring');
    w.el.classList.add('is-ready');
    dockMetric(w);
    w.minimized = true;
    w.el.classList.add('min');
    if (active === w) active = null;
    const next = [...wins.values()].filter(x => !x.minimized).sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
    if (next) focus(next); else emit();
  }

  function restore(w) {
    if (!w.minimized) { focus(w); return; }
    // 沿用最小化前测得的图标位置；此时窗口仍带缩放/位移动画，重新测量会偏移。
    w.minimized = false;
    w.el.classList.remove('min');
    w.el.classList.remove('restoring');
    void w.el.offsetWidth;
    w.el.classList.add('restoring');
    clearTimeout(w.restoreTimer);
    w.restoreTimer = setTimeout(() => w.el.classList.remove('restoring'), 340);
    focus(w);
    emit();
  }

  function toggleMax(w) {
    const a = workArea();
    clearTimeout(w.restoreTimer);
    w.el.classList.remove('restoring');
    if (!w.maximized) {
      w.restoreRect = { ...w.rect };
      w.maximized = true; w.snapped = null;
      w.el.classList.add('max');
      setRect(w, { x: 0, y: 0, width: a.w, height: a.h });
    } else {
      w.maximized = false;
      w.el.classList.remove('max');
      setRect(w, w.restoreRect || { x: 80, y: 60, width: 900, height: 600 });
    }
    syncMax(w);
    emit();
  }

  function close(w, force) {
    if (!wins.has(w.id)) return;
    if (!force && typeof w.beforeClose === 'function' && w.beforeClose() === false) return;
    wins.delete(w.id);
    w.el.classList.add('closing');
    setTimeout(() => { w.el.remove(); if (w.onClose) w.onClose(w); }, 210);
    if (active === w) {
      active = null;
      const next = [...wins.values()].filter(x => !x.minimized).sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
      if (next) focus(next);
    }
    emit();
  }

  /* ---------- 拖拽 ---------- */
  const preview = () => document.getElementById('snap-preview');
  let pendingSnap = null;

  function startDrag(w, e) {
    focus(w);
    const a = workArea();
    const m = metrics();
    let sx = e.clientX, sy = e.clientY;
    let r = { ...w.rect };
    let moved = false;
    const wasMax = w.maximized || w.snapped;

    w.el.classList.add('dragging');
    const onMove = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (!moved && wasMax) {
        // 从最大化/贴靠状态拖出：还原尺寸并让指针落在标题栏上
        const rr = w.restoreRect || { width: 900, height: 600 };
        const nw = rr.width, nh = rr.height;
        const nx = Math.round(ev.clientX - nw / 2), ny = Math.round(Math.max(0, ev.clientY - m.top - 16));
        if (w.maximized) { w.maximized = false; w.el.classList.remove('max'); syncMax(w); }
        w.snapped = null;
        r = { x: nx, y: ny, width: nw, height: nh };
        sx = ev.clientX; sy = ev.clientY;
        setRect(w, r);
        moved = true;
        return;
      }
      moved = true;
      setRect(w, { x: r.x + dx, y: Math.max(-w.rect.height + 40, r.y + dy), width: r.width, height: r.height });

      // 贴靠预览
      const p = preview();
      if (ev.clientY <= m.top + 8) { pendingSnap = { x: 0, y: 0, width: a.w, height: a.h }; }
      else if (ev.clientX <= 8) { pendingSnap = { x: 0, y: 0, width: a.w / 2, height: a.h }; }
      else if (ev.clientX >= innerWidth - 8) { pendingSnap = { x: a.w / 2, y: 0, width: a.w / 2, height: a.h }; }
      else pendingSnap = null;
      if (pendingSnap) {
        p.style.left = pendingSnap.x + 4 + 'px';
        p.style.top = pendingSnap.y + m.top + 4 + 'px';
        p.style.width = pendingSnap.width - 8 + 'px';
        p.style.height = pendingSnap.height - 8 + 'px';
        p.classList.add('show');
      } else p.classList.remove('show');
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      w.el.classList.remove('dragging');
      preview().classList.remove('show');
      if (pendingSnap) {
        applySnap(w, pendingSnap);
        pendingSnap = null;
      }
      emit();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  }

  function applySnap(w, r) {
    const a = workArea();
    if (!w.maximized && !w.snapped) w.restoreRect = { ...w.rect };
    const full = r.width >= a.w - 1 && r.height >= a.h - 1;
    if (full) {
      w.maximized = true; w.snapped = null;
      w.el.classList.add('max');
      setRect(w, { x: 0, y: 0, width: a.w, height: a.h });
    } else {
      w.maximized = false; w.snapped = r;
      w.el.classList.remove('max');
      setRect(w, r);
    }
    syncMax(w);
  }

  /* ---------- 缩放 ---------- */
  function startResize(w, e, dir) {
    focus(w);
    if (w.maximized) return;
    const sx = e.clientX, sy = e.clientY, r0 = { ...w.rect };
    const a = workArea();
    w.el.classList.add('resizing');
    const onMove = ev => {
      let dx = ev.clientX - sx, dy = ev.clientY - sy;
      let { x, y, width, height } = r0;
      if (dir.includes('e')) width = Math.max(w.minWidth, r0.width + dx);
      if (dir.includes('s')) height = Math.max(w.minHeight, r0.height + dy);
      if (dir.includes('w')) { const nw = Math.max(w.minWidth, r0.width - dx); x = r0.x + (r0.width - nw); width = nw; }
      if (dir.includes('n')) { const nh = Math.max(w.minHeight, r0.height - dy); y = r0.y + (r0.height - nh); height = nh; }
      y = Math.max(0, y);
      setRect(w, { x, y, width: Math.min(width, a.w + 400), height: Math.min(height, a.h + 400) });
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      w.el.classList.remove('resizing');
      w.snapped = null;
      emit();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
  }

  /* ---------- 贴靠布局浮层 ---------- */
  const LAYOUTS = [
    [[0, 0, .5, 1], [.5, 0, .5, 1]],
    [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
    [[0, 0, .66, 1], [.66, 0, .34, 1]],
    [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]
  ];
  function showSnapFlyout(w, btn) {
    const f = document.getElementById('snap-flyout');
    f.innerHTML = LAYOUTS.map((lay, i) => {
      const cols = [...new Set(lay.map(z => z[0]))].length;
      const rows = [...new Set(lay.map(z => z[1]))].length;
      const zones = lay.map((z, j) => `<div class="sl-zone" data-i="${i}" data-j="${j}"></div>`).join('');
      return `<div class="sl-opt" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">${zones}</div>`;
    }).join('');
    const r = btn.getBoundingClientRect();
    f.classList.add('open');
    const fw = f.offsetWidth, fh = f.offsetHeight;
    f.style.left = Math.min(innerWidth - fw - 8, Math.max(8, r.right - fw + 23)) + 'px';
    f.style.top = (r.bottom + 6) + 'px';
    f.onclick = ev => {
      const z = ev.target.closest('.sl-zone');
      if (!z) return;
      const [fx, fy, fw2, fh2] = LAYOUTS[+z.dataset.i][+z.dataset.j];
      const a = workArea();
      applySnap(w, { x: Math.round(a.w * fx), y: Math.round(a.h * fy), width: Math.round(a.w * fw2), height: Math.round(a.h * fh2) });
      hideSnapFlyout();
    };
  }
  function hideSnapFlyout() { document.getElementById('snap-flyout').classList.remove('open'); }

  /* ---------- 任务视图 ---------- */
  let tvOpen = false;
  function taskView(on) {
    const host = document.getElementById('taskview');
    const list = [...wins.values()];
    if (on === undefined) on = !tvOpen;
    if (on) {
      if (!list.length) return;
      const a = workArea();
      const cols = Math.min(3, list.length);
      const rows = Math.ceil(list.length / cols);
      const cellW = Math.min(360, (a.w - 120) / cols);
      const cellH = cellW * 0.62;
      const gapX = 40, gapY = 76;
      const totalW = cols * cellW + (cols - 1) * gapX;
      const totalH = rows * cellH + (rows - 1) * gapY;
      const ox = (a.w - totalW) / 2, oy = Math.max(40, (a.h - totalH) / 2 - 20);
      host.innerHTML = '<div class="tv-grid"></div>';
      const grid = host.firstChild;
      grid.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      list.forEach((w, i) => {
        const c = i % cols, r = Math.floor(i / cols);
        const cx = ox + c * (cellW + gapX) + cellW / 2;
        const cy = oy + r * (cellH + gapY) + cellH / 2;
        const s = Math.min(cellW / w.rect.width, cellH / w.rect.height);
        const tx = cx - (w.rect.width * s) / 2 - w.rect.x;
        const ty = cy - (w.rect.height * s) / 2 - w.rect.y;
        w._tv = { transform: w.el.style.transform, min: w.minimized };
        w.el.classList.remove('min');
        w.el.style.transition = 'transform .22s cubic-bezier(.16,1,.3,1)';
        w.el.style.transformOrigin = '0 0';
        w.el.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
        w.el.style.pointerEvents = 'auto';
        w.el.onclick = () => { taskView(false); focus(w); };
        const lab = document.createElement('div');
        lab.className = 'tv-label';
        lab.style.cssText = `position:absolute;left:${cx - cellW / 2}px;top:${cy + cellH / 2 + 10}px;width:${cellW}px;justify-content:center;pointer-events:auto`;
        lab.innerHTML = `${Icon.html(w.icon, 16)}<span>${w.title}</span>`;
        lab.onclick = () => { taskView(false); focus(w); };
        grid.appendChild(lab);
      });
      document.getElementById('windows').style.zIndex = 8600;
      host.classList.add('open');
      tvOpen = true;
    } else {
      list.forEach(w => {
        if (!w._tv) return;
        w.el.style.transform = w._tv.transform || '';
        w.el.style.transition = '';
        w.el.style.transformOrigin = '';
        w.el.onclick = null;
        if (w._tv.min) w.el.classList.add('min');
        w._tv = null;
      });
      document.getElementById('windows').style.zIndex = '';
      host.classList.remove('open');
      host.innerHTML = '';
      tvOpen = false;
    }
    emit();
  }

  function layer() { return document.getElementById('windows'); }

  function openApp(appId, opts) {
    const app = window.Apps && window.Apps[appId];
    if (!app) return null;
    const existing = [...wins.values()].filter(w => w.appId === appId);
    if (app.single && existing.length) { focus(existing[0]); return existing[0]; }
    return app.create(opts || {});
  }

  window.WM = {
    create, focus, minimize, restore, toggleMax, close, taskView, openApp, applySnap, setRect,
    list: () => [...wins.values()],
    get: id => wins.get(id),
    byEl: el => [...wins.values()].find(w => w.el === el) || null,
    active: () => active,
    onChange: f => { subs.push(f); return () => { const i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); }; },
    toggleByApp(appId) {
      const list = [...wins.values()].filter(w => w.appId === appId);
      if (!list.length) return false;
      const w = list[0];
      if (w.minimized) { focus(w); return true; }
      if (active === w) { minimize(w); return true; }
      focus(w);
      return true;
    },
    minimizeAll() { wins.forEach(w => { if (!w.minimized) minimize(w); }); }
  };
})();
