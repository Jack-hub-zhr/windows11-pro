/* ==========================================================================
   Shell：桌面图标 / 任务栏 / 开始菜单 / 快捷设置 / 通知中心与日历 / 小组件 /
   右键菜单 / 提示框 / 通知气泡
   ========================================================================== */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- 应用清单 ---------------- */
  const APPS = [
    { id: 'edge', name: 'Microsoft Edge', icon: 'edge', key: 'M' },
    { id: 'explorer', name: '文件资源管理器', icon: 'explorer', key: 'W' },
    { id: 'settings', name: '设置', icon: 'settings', key: 'S' },
    { id: 'store', name: 'Microsoft Store', icon: 'store', key: 'M' },
    { id: 'notepad', name: '记事本', icon: 'notepad', key: 'J' },
    { id: 'calculator', name: '计算器', icon: 'calculator', key: 'J' },
    { id: 'terminal', name: '终端', icon: 'terminal', key: 'Z' },
    { id: 'photos', name: '照片', icon: 'photos', key: 'Z' },
    { id: 'clock', name: '时钟', icon: 'clock', key: 'S' },
    { id: 'paint', name: '画图', icon: 'paint', key: 'H' },
    { id: 'camera', name: '相机', icon: 'camera', key: 'X' },
    { id: 'mail', name: '邮件', icon: 'mail', key: 'Y' },
    { id: 'calendar', name: '日历', icon: 'calendar', key: 'R' },
    { id: 'music', name: '音乐', icon: 'music', key: 'Y' },
    { id: 'video', name: '电影和电视', icon: 'video', key: 'D' },
    { id: 'todo', name: 'Microsoft To Do', icon: 'todo', key: 'M' },
    { id: 'map', name: '地图', icon: 'map', key: 'D' },
    { id: 'code', name: 'Visual Studio Code', icon: 'code', key: 'V' }
  ];
  const APP = Object.fromEntries(APPS.map(a => [a.id, a]));
  const DOCK_PINNED = ['explorer', 'edge', 'store', 'settings', 'notepad', 'terminal', 'calculator', 'photos'];
  const RECOMMENDED = [
    { name: '会议纪要.txt', sub: '刚刚', icon: 'txt', open: () => WM.openApp('notepad', { name: '会议纪要.txt', text: '会议纪要\n\n时间：2026 年 12 月 3 日 09:30\n地点：线上会议\n\n议题：\n1. 桌面端 UI 复刻项目排期\n2. 深色主题视觉规范\n3. 交付节点与验收标准\n' }) },
    { name: '季度经营报告.docx', sub: '2 小时前', icon: 'doc', open: () => toast('Windows', '没有可用于打开“季度经营报告.docx”的应用。') },
    { name: '设计规范.txt', sub: '昨天 14:12', icon: 'txt', open: () => WM.openApp('notepad', { name: '设计规范.txt', text: 'Windows 11 深色设计规范\n\n任务栏：48px\n开始菜单：642 × 724，间距 12px\n标题栏：32px，图标 16px\n窗口圆角：8px，控件圆角：4px\n基底色：#202020\n' }) },
    { name: '2027 预算表.xlsx', sub: '11月28日', icon: 'doc', open: () => toast('Windows', '没有可用于打开“2027 预算表.xlsx”的应用。') },
    { name: '海岸.jpg', sub: '10月5日', icon: 'img', open: () => WM.openApp('photos', { name: '海岸.jpg' }) },
    { name: 'Win11 壁纸合集.zip', sub: '11月30日', icon: 'zip', open: () => toast('Windows', '没有可用于打开“Win11 壁纸合集.zip”的应用。') }
  ];
  const DESKTOP_ICONS = [
    { name: '此电脑', icon: 'thispc', open: () => WM.openApp('explorer', { path: ['thispc'] }) },
    { name: '回收站', icon: 'recycle', open: () => WM.openApp('explorer', { path: ['C:', '用户', 'Administrator'] }) },
    { name: '文件资源管理器', icon: 'explorer', open: () => WM.openApp('explorer') },
    { name: '会议纪要.txt', icon: 'txt', open: () => RECOMMENDED[0].open() }
  ];

  /* 未实现的应用：打开一个简洁的占位窗口 */
  function openApp(id) {
    if (window.Apps && window.Apps[id]) return WM.openApp(id);
    const a = APP[id];
    if (!a) return null;
    return WM.create({
      appId: id, title: a.name, icon: a.icon, width: 560, height: 380, minWidth: 360, minHeight: 240,
      content: `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center">
        ${Icon.html(a.icon, 64)}
        <div style="font-size:18px;font-weight:600;font-family:var(--font-display)">${esc(a.name)}</div>
        <div style="font-size:14px;color:var(--text-secondary);max-width:360px">此应用在网页版复刻中仅保留图标与窗口外观，功能尚未实现。</div>
      </div>`
    });
  }

  /* ---------------- 提示框 ---------------- */
  const tip = () => $('#tooltip');
  let tipTimer = null;
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-tip]');
    clearTimeout(tipTimer);
    if (!t) { tip().classList.remove('show'); return; }
    tipTimer = setTimeout(() => {
      const el2 = tip();
      el2.textContent = t.dataset.tip;
      el2.classList.add('show');
      const r = t.getBoundingClientRect(), b = el2.getBoundingClientRect();
      let x = r.left + r.width / 2 - b.width / 2;
      let y = r.top - b.height - 6;
      if (y < 6) y = r.bottom + 6;
      x = Math.max(6, Math.min(innerWidth - b.width - 6, x));
      el2.style.left = Math.round(x) + 'px';
      el2.style.top = Math.round(y) + 'px';
    }, 420);
  });

  /* ---------------- 通知气泡 ---------------- */
  function toast(title, body) {
    const host = $('#toast-host');
    const t = el(`<div class="toast"><div class="t">${esc(title)}</div><div class="b">${esc(body || '')}</div></div>`);
    host.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 3600);
  }

  /* ---------------- 右键菜单 ---------------- */
  let ctxEl = null, subEl = null;
  function closeCtx() {
    if (ctxEl) { ctxEl.remove(); ctxEl = null; }
    if (subEl) { subEl.remove(); subEl = null; }
    document.querySelectorAll('.mb-item.open').forEach(b => b.classList.remove('open'));
  }
  function buildMenu(items) {
    const m = el('<div class="ctx"></div>');
    items.forEach(it => {
      if (it.sep) { m.appendChild(el('<div class="ctx-sep"></div>')); return; }
      const row = el(`<div class="ctx-item ${it.dis ? 'dis' : ''}">${it.icon ? Icon.glyph(it.icon) : '<span class="ic"></span>'}<span>${esc(it.label)}</span>${it.sub ? Icon.glyph('chevron-right').replace('<svg', '<svg class="arrow"') : it.kbd ? `<span class="kbd">${it.kbd}</span>` : ''}</div>`);
      row.addEventListener('click', e => {
        if (it.dis) return;
        if (it.sub) return;
        e.stopPropagation();
        closeCtx();
        if (it.act) it.act();
      });
      if (it.sub) {
        row.addEventListener('pointerenter', () => {
          if (subEl) subEl.remove();
          subEl = buildMenu(it.sub);
          document.body.appendChild(subEl);
          const r = row.getBoundingClientRect(), b = subEl.getBoundingClientRect();
          subEl.style.left = Math.min(innerWidth - b.width - 6, r.right + 2) + 'px';
          subEl.style.top = Math.min(innerHeight - b.height - 6, r.top - 4) + 'px';
        });
        row.addEventListener('pointerleave', e => {
          setTimeout(() => { if (subEl && !subEl.matches(':hover') && !row.matches(':hover')) { subEl.remove(); subEl = null; } }, 120);
        });
      }
      m.appendChild(row);
    });
    return m;
  }
  function contextMenu(x, y, items) {
    closeCtx();
    ctxEl = buildMenu(items);
    document.body.appendChild(ctxEl);
    const b = ctxEl.getBoundingClientRect();
    ctxEl.style.left = Math.min(x, innerWidth - b.width - 6) + 'px';
    ctxEl.style.top = Math.min(y, innerHeight - b.height - 6) + 'px';
  }
  document.addEventListener('pointerdown', e => { if (ctxEl && !ctxEl.contains(e.target) && !(subEl && subEl.contains(e.target))) closeCtx(); }, true);
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('#desktop, .win, #menubar, #dock')) e.preventDefault();
  });

  function windowMenu(w, x, y) {
    contextMenu(x, y, [
      { label: '还原', icon: 'window-restore', dis: !(w.maximized || w.snapped), act: () => { if (w.maximized) WM.toggleMax(w); else if (w.snapped) { WM.applySnap(w, w.restoreRect); } } },
      { label: '移动', icon: 'arrow-right', dis: true },
      { label: '大小', icon: 'grid', dis: true },
      { label: '最小化', icon: 'window-min', act: () => WM.minimize(w) },
      { label: '最大化', icon: 'window-max', dis: w.maximized, act: () => WM.toggleMax(w) },
      { sep: true },
      { label: '关闭', icon: 'window-close', kbd: 'Alt+F4', act: () => WM.close(w) }
    ]);
  }

  /* ---------------- 浮层开关 ---------------- */
  const FLYOUTS = ['start', 'quick', 'notif', 'widgets'];
  function closeAll(except) {
    FLYOUTS.forEach(id => { if (id !== except) $('#' + id).classList.remove('open'); });
    $('#tray-overflow').classList.remove('open');
    document.querySelectorAll('.dk-btn.open, .mb-item.open').forEach(b => b.classList.remove('open'));
    if (except !== 'start') { const s = $('#start'); if (s.classList.contains('open')) setStartView('home'); }
  }
  function toggle(id) {
    const f = $('#' + id), open = !f.classList.contains('open');
    closeAll(id);
    f.classList.toggle('open', open);
    document.querySelectorAll(id === 'start' ? '[data-act="start"]' : `[data-fly="${id}"]`).forEach(b => b.classList.toggle('open', open));
    if (id === 'start' && open) setTimeout(() => { const i = $('#start .st-search input'); if (i && $('#start').dataset.view === 'home') i.focus(); }, 60);
  }

  /* ---------------- 顶部菜单栏 ---------------- */
  const MENUS = {
    app: () => {
      const a = WM.active();
      return [
        { icon: 'info', label: a ? `关于 ${a.title}` : '关于 Windows', act: () => WM.openApp('about') },
        { sep: true },
        { icon: 'settings', label: '系统设置…', act: () => openApp('settings') },
        { icon: 'close', label: '退出', dis: !a, act: () => WM.close(a) }
      ];
    },
    file: () => {
      const a = WM.active();
      return [
        { icon: 'plus', label: '新建窗口', act: () => openApp('explorer') },
        { icon: 'folder', label: '打开文件资源管理器', act: () => openApp('explorer') },
        { icon: 'terminal', label: '在终端中打开', act: () => openApp('terminal') },
        { sep: true },
        { icon: 'close', label: '关闭窗口', dis: !a, act: () => WM.close(a) }
      ];
    },
    edit: () => [
      { icon: 'cut', label: '剪切', dis: true },
      { icon: 'copy', label: '复制', dis: true },
      { icon: 'paste', label: '粘贴', dis: true },
      { sep: true },
      { icon: 'search', label: '搜索应用与文件', act: () => { toggle('start'); setTimeout(() => { const i = $('#start .st-search input'); if (i) i.focus(); }, 80); } }
    ],
    view: () => [
      { icon: 'taskview', label: '任务视图', act: () => WM.taskView() },
      { icon: 'grid', label: '显示桌面', act: () => WM.minimizeAll() },
      { icon: 'refresh', label: '刷新桌面', act: () => Wallpaper.render() },
      { sep: true },
      { icon: 'image', label: '个性化', act: () => WM.openApp('settings', { page: 'personalization' }) }
    ],
    window: () => {
      const a = WM.active();
      const list = WM.list();
      return [
        { icon: 'window-min', label: '最小化', dis: !a, act: () => WM.minimize(a) },
        { icon: 'window-max', label: a && a.maximized ? '还原' : '最大化', dis: !a, act: () => WM.toggleMax(a) },
        { sep: true },
        ...list.map(w => ({ icon: w.icon, label: w.title, act: () => WM.focus(w) })),
        { sep: true },
        { icon: 'close', label: '关闭所有窗口', dis: !list.length, act: () => list.forEach(w => WM.close(w)) }
      ];
    },
    help: () => [
      { icon: 'info', label: '关于 Windows', act: () => WM.openApp('about') },
      { icon: 'settings', label: '系统设置', act: () => openApp('settings') }
    ]
  };

  function openMenu(key, anchor) {
    const items = MENUS[key] && MENUS[key]();
    if (!items) return;
    const r = anchor.getBoundingClientRect();
    contextMenu(r.left, r.bottom + 4, items);
    anchor.classList.add('open');
  }

  function initMenubar() {
    $('#mb-left').innerHTML = `
      <button class="mb-item mb-logo" data-act="start" data-tip="开始">${Icon.glyph('windows')}</button>
      <button class="mb-item mb-app" id="mb-app" data-menu="app">Windows</button>
      <button class="mb-item" data-menu="file">文件</button>
      <button class="mb-item" data-menu="edit">编辑</button>
      <button class="mb-item" data-menu="view">显示</button>
      <button class="mb-item" data-menu="window">窗口</button>
      <button class="mb-item" data-menu="help">帮助</button>`;
    $('#mb-right').innerHTML = `
      <button class="mb-item" id="mb-widgets" data-fly="widgets" data-tip="小组件">${Icon.app('weather')}<span>22°C</span></button>
      <button class="mb-item" id="mb-search" data-act="search" data-tip="搜索">${Icon.glyph('search')}</button>
      <button class="mb-item" id="mb-overflow-btn" data-tip="显示隐藏的图标">${Icon.glyph('chevron-up')}</button>
      <button class="mb-item" data-tip="OneDrive">${Icon.app('onedrive')}</button>
      <button class="mb-item" id="mb-qs" data-fly="quick" data-tip="网络、音量与电池">${Icon.glyph('wifi')}${Icon.glyph('volume')}${Icon.glyph('battery')}</button>
      <button class="mb-item" id="mb-ime" data-tip="输入法">中</button>
      <button class="mb-item" id="mb-clock" data-fly="notif" data-tip="通知中心"><span class="date"></span><span class="time"></span></button>
      <button class="mb-item" id="mb-bell" data-fly="notif" data-tip="通知">${Icon.glyph('bell')}</button>`;

    $('#menubar').addEventListener('click', e => {
      const menu = e.target.closest('[data-menu]');
      if (menu) {
        if (menu.classList.contains('open')) closeCtx();
        else openMenu(menu.dataset.menu, menu);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'start') toggle('start');
        else if (act.dataset.act === 'search') { toggle('start'); setTimeout(() => { const i = $('#start .st-search input'); if (i) i.focus(); }, 80); }
        return;
      }
      const fly = e.target.closest('[data-fly]');
      if (fly) toggle(fly.dataset.fly);
    });

    $('#mb-overflow-btn').addEventListener('click', e => {
      const o = $('#tray-overflow');
      const open = !o.classList.contains('open');
      closeAll();
      o.classList.toggle('open', open);
      e.currentTarget.classList.toggle('open', open);
    });
    $('#tray-overflow').innerHTML = `<button class="mb-item" data-tip="Windows 安全中心">${Icon.glyph('lock')}</button><button class="mb-item" data-tip="安全删除硬件">${Icon.glyph('drive')}</button><button class="mb-item" data-tip="输入指示">${Icon.glyph('user')}</button>`;
    $('#mb-ime').addEventListener('click', e => { e.currentTarget.textContent = e.currentTarget.textContent === '中' ? '英' : '中'; });

    $('#menubar').addEventListener('contextmenu', e => {
      if (!e.target.closest('#mb-clock')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'clock', label: '调整日期和时间', act: () => openApp('settings') },
        { icon: 'bell', label: '通知和操作中心设置', act: () => openApp('settings') }
      ]);
    });

    tickClock();
    setInterval(tickClock, 1000);
    const syncApp = () => { const a = WM.active(), b = $('#mb-app'); if (b) b.textContent = a ? a.title : 'Windows'; };
    WM.onChange(syncApp);
    syncApp();
  }

  function tickClock() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    const t = $('#mb-clock .time'), dt = $('#mb-clock .date');
    if (t) t.textContent = `${p(d.getHours())}:${p(d.getMinutes())}`;
    if (dt) dt.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]}`;
  }

  /* ---------------- 底部程序坞 ---------------- */
  function renderDock() {
    const host = $('#dock-items');
    const wins = WM.list();
    const order = [...DOCK_PINNED];
    wins.forEach(w => { if (!order.includes(w.appId)) order.push(w.appId); });
    const active = WM.active();
    const apps = order.map(id => {
      const a = APP[id] || { icon: 'folder', name: id };
      const list = wins.filter(w => w.appId === id);
      const isActive = active && active.appId === id;
      return `<button class="dk-btn ${list.length ? 'running' : ''} ${isActive ? 'active' : ''}" data-app="${id}" data-tip="${esc(a.name)}">${Icon.app(a.icon)}<span class="ind"></span></button>`;
    }).join('');
    host.innerHTML = `<button class="dk-btn" data-act="start" data-tip="开始">${Icon.app('windows-color')}</button><span class="dk-sep"></span>${apps}<span class="dk-sep"></span><button class="dk-btn" data-act="taskview" data-tip="任务视图">${Icon.glyph('taskview')}</button><button class="dk-btn" data-act="recycle" data-tip="回收站">${Icon.app('recycle')}</button>`;
    if ($('#start').classList.contains('open')) host.querySelector('[data-act="start"]').classList.add('open');
  }

  function initDock() {
    $('#dock-items').addEventListener('click', e => {
      const appBtn = e.target.closest('[data-app]');
      if (appBtn) {
        const id = appBtn.dataset.app;
        if (!WM.toggleByApp(id)) openApp(id);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'start') toggle('start');
      else if (act.dataset.act === 'taskview') WM.taskView();
      else if (act.dataset.act === 'recycle') WM.openApp('explorer', { path: ['C:', '用户', 'Administrator'] });
    });
    $('#dock-items').addEventListener('contextmenu', e => {
      const b = e.target.closest('[data-app]');
      if (!b) return;
      const id = b.dataset.app, a = APP[id] || { name: id };
      const list = WM.list().filter(w => w.appId === id);
      contextMenu(e.clientX, e.clientY, [
        { icon: 'folder', label: a.name, act: () => openApp(id) },
        { sep: true },
        { icon: 'pin', label: '固定到程序坞', dis: DOCK_PINNED.includes(id) },
        { icon: 'close', label: '关闭窗口', dis: !list.length, act: () => list.forEach(w => WM.close(w)) }
      ]);
    });
    $('#dock').addEventListener('contextmenu', e => {
      if (e.target.closest('.dk-btn')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'list', label: '任务管理器', dis: true },
        { sep: true },
        { icon: 'settings', label: '程序坞设置', act: () => openApp('settings') }
      ]);
    });
    WM.onChange(renderDock);
    renderDock();
  }

  /* ---------------- 开始菜单 ---------------- */
  function setStartView(v) {
    const s = $('#start');
    s.dataset.view = v;
    s.querySelectorAll('.st-view').forEach(x => x.hidden = x.dataset.view !== v);
    const inp = s.querySelector('.st-search input');
    if (v !== 'home' && inp) inp.value = '';
  }

  function initStart() {
    const s = $('#start');
    s.innerHTML = `
      <div class="st-view" data-view="home">
        <div class="st-search">${Icon.glyph('search')}<input placeholder="搜索应用、文件和设置"></div>
        <div class="st-head"><h3>已固定</h3><button class="st-link" data-all="1">所有应用${Icon.glyph('chevron-right')}</button></div>
        <div class="st-grid">${APPS.map(a => `<div class="st-pin" data-open="${a.id}">${Icon.app(a.icon)}<span>${esc(a.name)}</span></div>`).join('')}</div>
        <div class="st-head"><h3>推荐的项目</h3><button class="st-link" data-more="1">更多${Icon.glyph('chevron-right')}</button></div>
        <div class="st-rec">${RECOMMENDED.map((r, i) => `<div class="st-rec-item" data-rec="${i}">${Icon.app(r.icon)}<div class="tx"><div class="t">${esc(r.name)}</div><div class="s">${r.sub}</div></div></div>`).join('')}</div>
        <div class="st-footer">
          <div class="st-user"><div class="avatar">A</div><span>Administrator</span></div>
          <button class="st-power" data-power="1" data-tip="电源">${Icon.glyph('power')}</button>
        </div>
      </div>
      <div class="st-view" data-view="all" hidden>
        <div class="st-search">${Icon.glyph('search')}<input placeholder="搜索应用、文件和设置"></div>
        <div class="st-all-head"><button class="st-back" data-back="1">${Icon.glyph('arrow-left')}</button><h3 style="margin:0;font-size:14px;font-weight:600">所有应用</h3></div>
        <div class="st-all-list"></div>
      </div>
      <div class="st-view" data-view="results" hidden>
        <div class="st-search">${Icon.glyph('search')}<input placeholder="搜索应用、文件和设置"></div>
        <div class="st-results"></div>
      </div>`;

    const inputs = s.querySelectorAll('.st-search input');
    inputs.forEach(inp => inp.addEventListener('input', () => {
      const q = inp.value.trim();
      inputs.forEach(o => { if (o !== inp) o.value = inp.value; });
      if (!q) { setStartView('home'); return; }
      setStartView('results');
      const hits = APPS.filter(a => a.name.toLowerCase().includes(q.toLowerCase()));
      const res = s.querySelector('.st-results');
      res.innerHTML = `<div class="st-all-letter">最佳匹配</div>` + (hits.length
        ? hits.map(a => `<div class="st-all-item" data-open="${a.id}">${Icon.app(a.icon)}<div><div>${esc(a.name)}</div><div class="sub">应用</div></div></div>`).join('')
        : '<div class="st-empty">未找到匹配的应用。</div>');
    }));
    inputs.forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const first = s.querySelector('.st-view:not([hidden]) [data-open]'); if (first) { closeAll(); openApp(first.dataset.open); } }
    }));

    s.addEventListener('click', e => {
      const pin = e.target.closest('[data-open]');
      if (pin) { closeAll(); openApp(pin.dataset.open); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) { closeAll(); RECOMMENDED[+rec.dataset.rec].open(); return; }
      if (e.target.closest('[data-all]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-back]')) { setStartView('home'); return; }
      if (e.target.closest('[data-more]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-power]')) {
        const r = e.target.closest('[data-power]').getBoundingClientRect();
        contextMenu(r.left - 120, r.top - 140, [
          { icon: 'user', label: '锁定', act: () => toast('Windows', '已锁定（演示）') },
          { icon: 'sleep', label: '睡眠', act: () => toast('Windows', '电脑即将进入睡眠状态（演示）') },
          { icon: 'power', label: '关机', act: () => toast('Windows', '正在关机（演示）') },
          { icon: 'refresh', label: '重启', act: () => toast('Windows', '正在重启（演示）') }
        ]);
      }
    });

    function fillAll() {
      const sorted = [...APPS].sort((a, b) => (a.key || a.name[0]).localeCompare(b.key || b.name[0]) || a.name.localeCompare(b.name, 'zh-CN'));
      const groups = {};
      sorted.forEach(a => { const L = a.key || a.name[0].toUpperCase(); (groups[L] = groups[L] || []).push(a); });
      s.querySelector('.st-all-list').innerHTML = Object.keys(groups).map(L =>
        `<div class="st-all-letter">${L}</div>` + groups[L].map(a => `<div class="st-all-item" data-open="${a.id}">${Icon.app(a.icon)}<span>${esc(a.name)}</span></div>`).join('')
      ).join('');
    }
  }

  /* ---------------- 快捷设置 ---------------- */
  function initQuick() {
    const q = $('#quick');
    const T = [
      { id: 'wifi', label: 'WLAN', icon: 'wifi', on: true, chev: true },
      { id: 'bt', label: '蓝牙', icon: 'bluetooth', on: false, chev: true },
      { id: 'air', label: '飞行模式', icon: 'airplane', on: false },
      { id: 'eco', label: '节电模式', icon: 'leaf', on: false },
      { id: 'night', label: '夜间模式', icon: 'moon', on: false },
      { id: 'acc', label: '辅助功能', icon: 'accessibility', on: false }
    ];
    q.innerHTML = `
      <div class="qs-grid">${T.map(t => `<button class="qs-tile ${t.on ? 'on' : ''}" data-t="${t.id}">${Icon.glyph(t.icon)}<span>${t.label}</span>${t.chev ? Icon.glyph('chevron-right').replace('<svg', '<svg class="chev"') : ''}</button>`).join('')}</div>
      <div class="qs-slider">${Icon.glyph('sun')}<input type="range" class="w11" min="0" max="100" value="78" data-s="b"></div>
      <div class="qs-slider">${Icon.glyph('volume')}<input type="range" class="w11" min="0" max="100" value="62" data-s="v"></div>
      <div class="qs-foot">
        <div class="qs-batt">${Icon.glyph('battery')}<span>92%</span></div>
        <span class="sp"></span>
        <button class="qs-icon-btn" data-tip="编辑快捷设置">${Icon.glyph('pencil')}</button>
        <button class="qs-icon-btn" data-tip="所有设置" data-settings="1">${Icon.glyph('settings')}</button>
      </div>`;
    const sync = r => r.style.setProperty('--p', r.value + '%');
    q.querySelectorAll('input[type=range]').forEach(r => { sync(r); r.addEventListener('input', () => sync(r)); });
    q.addEventListener('click', e => {
      const t = e.target.closest('.qs-tile');
      if (t) { t.classList.toggle('on'); return; }
      if (e.target.closest('[data-settings]')) { closeAll(); openApp('settings'); }
    });
  }

  /* ---------------- 通知中心 + 日历 ---------------- */
  const NOTIFS = [
    { app: 'Microsoft Store', icon: 'store', time: '刚刚', title: '应用更新可用', body: 'Microsoft Store 有 3 个应用可更新。' },
    { app: 'Windows 安全中心', icon: 'lock', time: '10 分钟前', title: '设备受到保护', body: '未发现威胁，无需执行任何操作。' },
    { app: '邮件', icon: 'mail', time: '1 小时前', title: '设计评审邀请', body: '请确认本周四下午的评审会议时间。' }
  ];
  let calMonth = new Date();
  function initNotif() {
    const n = $('#notif');
    n.innerHTML = `<div class="nc-list"></div>
      <div class="cal">
        <div class="cal-head"><span class="m"></span><span class="sp"></span>
          <button class="cal-nav" data-m="-1" data-tip="上个月">${Icon.glyph('chevron-up')}</button>
          <button class="cal-nav" data-m="1" data-tip="下个月">${Icon.glyph('chevron-down')}</button>
        </div>
        <div class="cal-days"></div>
        <div class="cal-foot"><span class="lbl"></span><button class="cal-focus">${Icon.glyph('clock')}<span>专注时段</span></button></div>
      </div>`;
    const list = n.querySelector('.nc-list');
    const renderList = () => {
      list.innerHTML = NOTIFS.length ? NOTIFS.map((x, i) => `<div class="nc-card"><button class="nc-close" data-del="${i}">${Icon.glyph('close')}</button>
        <div class="nc-app">${Icon.app(x.icon)}<span>${x.app}</span><span class="time">${x.time}</span></div>
        <div class="nc-title">${x.title}</div><div class="nc-body">${x.body}</div></div>`).join('')
        : '<div class="nc-empty">没有新通知</div>';
    };
    const renderCal = () => {
      const y = calMonth.getFullYear(), m = calMonth.getMonth();
      const now = new Date();
      n.querySelector('.cal-head .m').textContent = `${y}年${m + 1}月`;
      const first = new Date(y, m, 1).getDay();
      const dim = new Date(y, m + 1, 0).getDate();
      const prevDim = new Date(y, m, 0).getDate();
      const wd = ['日', '一', '二', '三', '四', '五', '六'];
      let html = wd.map(w => `<div class="wd">${w}</div>`).join('');
      for (let i = first - 1; i >= 0; i--) html += `<div class="d out">${prevDim - i}</div>`;
      for (let d = 1; d <= dim; d++) {
        const isToday = d === now.getDate() && m === now.getMonth() && y === now.getFullYear();
        html += `<div class="d ${isToday ? 'today' : ''}" data-d="${d}">${d}</div>`;
      }
      const rest = (7 - ((first + dim) % 7)) % 7;
      for (let i = 1; i <= rest; i++) html += `<div class="d out">${i}</div>`;
      n.querySelector('.cal-days').innerHTML = html;
      n.querySelector('.cal-foot .lbl').textContent = `${now.getMonth() + 1}月${now.getDate()}日，${['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][now.getDay()]}`;
    };
    n.addEventListener('click', e => {
      const del = e.target.closest('[data-del]');
      if (del) { NOTIFS.splice(+del.dataset.del, 1); renderList(); return; }
      const nav = e.target.closest('[data-m]');
      if (nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + (+nav.dataset.m), 1); renderCal(); return; }
      const d = e.target.closest('.d:not(.out)');
      if (d) { n.querySelectorAll('.d.sel').forEach(x => x.classList.remove('sel')); d.classList.add('sel'); return; }
      if (e.target.closest('.cal-focus')) { closeAll(); toast('专注时段', '已准备开始 25 分钟的专注时段（演示）'); }
    });
    renderList(); renderCal();
  }

  /* ---------------- 小组件 ---------------- */
  function initWidgets() {
    const w = $('#widgets');
    w.innerHTML = `
      <div class="wg-card"><div class="wg-title">天气</div>
        <div class="wg-weather">${Icon.app('weather')}<div><div class="wg-temp">22°C</div><div class="wg-sub">晴转多云 · 体感 21°C · 湿度 46%</div></div></div>
      </div>
      <div class="wg-card"><div class="wg-title">Microsoft To Do</div>
        <label class="wg-todo"><input type="checkbox" checked>完成 Windows 11 桌面复刻</label>
        <label class="wg-todo"><input type="checkbox">核对任务栏与开始菜单像素</label>
        <label class="wg-todo"><input type="checkbox">补充深色主题细节</label>
      </div>
      <div class="wg-card"><div class="wg-title">资讯</div>
        <div class="wg-news">
          ${[['深色界面设计为何更受欢迎', '设计 · 2 小时前', 'linear-gradient(135deg,#4cc2ff,#7b5cff)'], ['Windows 11 视觉体系解析', '科技 · 5 小时前', 'linear-gradient(135deg,#ff8fc0,#c30052)'], ['如何让桌面更干净高效', '效率 · 昨天', 'linear-gradient(135deg,#5ae0a0,#038387)']].map(n => `<div class="wg-news-item"><div class="wg-thumb" style="background:${n[2]}"></div><div><div class="t">${n[0]}</div><div class="s">${n[1]}</div></div></div>`).join('')}
        </div>
      </div>`;
  }

  /* ---------------- 桌面图标 ---------------- */
  function initDesktop() {
    const host = $('#desktop-icons');
    host.innerHTML = DESKTOP_ICONS.map((d, i) => `<div class="dicon" data-i="${i}" data-tapopen>${Icon.app(d.icon)}<span>${esc(d.name)}</span></div>`).join('');
    const icons = [...host.children];
    const select = (list) => icons.forEach((ic, i) => ic.classList.toggle('sel', list.includes(i)));

    host.addEventListener('click', e => {
      const ic = e.target.closest('.dicon');
      if (!ic) return;
      const i = +ic.dataset.i;
      if (e.ctrlKey || e.metaKey) { ic.classList.toggle('sel'); return; }
      select([i]);
    });
    host.addEventListener('dblclick', e => {
      const ic = e.target.closest('.dicon');
      if (ic) DESKTOP_ICONS[+ic.dataset.i].open();
    });
    // 触屏：单击即可打开
    host.addEventListener('tapopen', e => {
      const ic = e.target.closest('.dicon');
      if (ic) DESKTOP_ICONS[+ic.dataset.i].open();
    });
    host.addEventListener('contextmenu', e => {
      const ic = e.target.closest('.dicon');
      if (ic) {
        const i = +ic.dataset.i, d = DESKTOP_ICONS[i];
        if (!ic.classList.contains('sel')) select([i]);
        contextMenu(e.clientX, e.clientY, [
          { icon: 'folder', label: '打开', act: () => d.open() },
          { sep: true },
          { icon: 'cut', label: '剪切', dis: true },
          { icon: 'copy', label: '复制', dis: true },
          { icon: 'pencil', label: '重命名', dis: true },
          { icon: 'trash', label: '删除', dis: true },
          { sep: true },
          { icon: 'info', label: '属性', act: () => toast('属性', d.name) }
        ]);
      }
    });

    // 空白处：橡皮筋选择 + 右键菜单
    const desk = $('#desktop');
    desk.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.dicon') || e.target.closest('.win')) return;
      closeAll(); closeCtx();
      select([]);
      const rb = $('#rubber');
      const sx = e.clientX, sy = e.clientY;
      let on = false;
      const move = ev => {
        if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        on = true;
        const x = Math.min(sx, ev.clientX), y = Math.min(sy, ev.clientY);
        const w = Math.abs(ev.clientX - sx), h = Math.abs(ev.clientY - sy);
        Object.assign(rb.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
        const hit = [];
        icons.forEach((ic, i) => {
          const r = ic.getBoundingClientRect();
          if (r.left < x + w && r.right > x && r.top < y + h && r.bottom > y) hit.push(i);
        });
        select(hit);
      };
      const up = () => {
        rb.style.display = 'none';
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
    desk.addEventListener('contextmenu', e => {
      if (e.target.closest('.dicon') || e.target.closest('.win')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'grid', label: '查看', sub: [{ label: '大图标', act: () => { } }, { label: '中等图标', act: () => { } }, { label: '小图标', act: () => { } }] },
        { icon: 'sort', label: '排序方式', sub: [{ label: '名称', act: () => { } }, { label: '类型', act: () => { } }, { label: '修改日期', act: () => { } }, { label: '大小', act: () => { } }] },
        { icon: 'refresh', label: '刷新', act: () => { } },
        { sep: true },
        { icon: 'paste', label: '粘贴', dis: true },
        { icon: 'terminal', label: '在终端中打开', act: () => openApp('terminal') },
        { sep: true },
        { icon: 'pc', label: '显示设置', act: () => openApp('settings') },
        { icon: 'image', label: '个性化', act: () => WM.openApp('settings', { page: 'personalization' }) },
        { sep: true },
        { icon: 'more', label: '显示更多选项', act: () => toast('Windows', '经典右键菜单（演示）') }
      ]);
    });
  }

  /* ---------------- 触屏：单击 = 左键全部操作（含打开），双击 = 右键菜单 ---------------- */
  function initTouch() {
    const TAP_MS = 300, TAP_DIST = 36;
    let down = null, last = null, pending = null, touchMode = false;

    const isTouch = e => e.pointerType === 'touch' || e.pointerType === 'pen';
    const clearPending = () => { if (pending) { clearTimeout(pending); pending = null; } };
    const schedule = fn => { clearPending(); pending = setTimeout(() => { pending = null; fn(); }, TAP_MS); };
    // 双击第二次点按产生的原生 click / dblclick 一律吞掉
    const swallowNextClick = () => {
      const onClick = e => { e.stopPropagation(); e.preventDefault(); document.removeEventListener('click', onClick, true); };
      document.addEventListener('click', onClick, true);
      setTimeout(() => document.removeEventListener('click', onClick, true), 450);
    };

    document.addEventListener('dblclick', e => {
      if (touchMode) { e.stopPropagation(); e.preventDefault(); }
    }, true);

    document.addEventListener('pointerdown', e => {
      touchMode = isTouch(e);
      if (!touchMode) { down = null; return; }
      const win = e.target.closest('.win');
      down = {
        t: performance.now(), x: e.clientX, y: e.clientY, moved: false, win,
        wasActive: !!(win && WM.active() && WM.active().el === win)
      };
    }, true);

    document.addEventListener('pointermove', e => {
      if (down && isTouch(e) && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) down.moved = true;
    }, true);

    document.addEventListener('pointercancel', () => { down = null; last = null; clearPending(); }, true);

    document.addEventListener('pointerup', e => {
      if (!down || !isTouch(e)) return;
      const d = down;
      down = null;
      if (d.moved || performance.now() - d.t > 650) { last = null; clearPending(); return; }
      const now = performance.now();

      // 双击 = 鼠标右键
      if (last && now - last.t < TAP_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < TAP_DIST) {
        last = null;
        clearPending();
        swallowNextClick();
        const t = document.elementFromPoint(e.clientX, e.clientY) || e.target;
        t.dispatchEvent(new MouseEvent('contextmenu', {
          bubbles: true, cancelable: true, view: window,
          clientX: e.clientX, clientY: e.clientY, button: 2, buttons: 2
        }));
        return;
      }
      last = { t: now, x: e.clientX, y: e.clientY };

      // 单击 = 鼠标左键：平时需要双击才能"打开"的元素，延迟到确认不是双击后再执行
      const opener = e.target.closest('[data-tapopen]');
      if (opener) { schedule(() => opener.dispatchEvent(new CustomEvent('tapopen', { bubbles: true }))); return; }
      const tb = e.target.closest('.win-titlebar');
      if (tb && d.wasActive && !e.target.closest('.light, .wtab, .wtab-new, button, input')) {
        const w = WM.byEl(d.win);
        if (w) schedule(() => WM.toggleMax(w));
      }
    }, true);
  }

  /* ---------------- 全局 ---------------- */
  function init() {
    Wallpaper.apply('aurora');
    addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(Wallpaper.render, 150); });
    initDesktop();
    initMenubar();
    initDock();
    initStart();
    initQuick();
    initNotif();
    initWidgets();
    initTouch();

    // 点击外部关闭浮层
    document.addEventListener('pointerdown', e => {
      if (e.target.closest('.flyout, #tray-overflow, [data-fly], [data-act="start"], [data-act="search"], #mb-overflow-btn')) return;
      closeAll();
    }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeAll(); closeCtx(); WM.taskView(false); }
    });
  }

  window.Shell = { toast, contextMenu, windowMenu, openApp, closeAll, toggle, APP, APPS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
