/* ==========================================================================
   Shell：桌面图标 / 程序坞（含系统托盘） / 开始菜单 / 快捷设置 / 通知中心与日历 /
   小组件 / 右键菜单 / 提示框 / 通知气泡 / 锁屏·登录·睡眠·关机
   ========================================================================== */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const p2 = n => String(n).padStart(2, '0');

  /* ---------------- 应用清单 ---------------- */
  const USER = 'Jack';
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
    { id: 'todo', name: 'Microsoft To Do', icon: 'todo', key: 'M' },
    { id: 'notes', name: '便签', icon: 'notes', key: 'B' },
    { id: 'weather', name: '天气', icon: 'weather', key: 'T' },
    { id: 'music', name: '音乐', icon: 'music', key: 'Y' },
    { id: 'chat', name: '聊天', icon: 'chat', key: 'L' },
    { id: 'video', name: '电影和电视', icon: 'video', key: 'D' },
    { id: 'map', name: '地图', icon: 'map', key: 'D' },
    { id: 'code', name: 'Visual Studio Code', icon: 'code', key: 'V' },
    { id: 'xbox', name: 'Xbox', icon: 'xbox', key: 'X' },
    { id: 'solitaire', name: 'Microsoft Solitaire Collection', icon: 'cards', key: 'M' },
    { id: 'minecraft', name: 'Minecraft Launcher', icon: 'minecraft', key: 'M' },
    { id: 'forza', name: 'Forza Horizon 5', icon: 'forza', key: 'F' },
    { id: 'taskmgr', name: '任务管理器', icon: 'taskmgr', key: 'R' }
  ];
  const APP = Object.fromEntries(APPS.map(a => [a.id, a]));
  const DOCK_PINNED = ['explorer', 'edge', 'store', 'settings', 'notepad', 'terminal', 'calculator', 'photos'];
  const DESKTOP_PATH = ['C:', '用户', USER, '桌面'];
  const RECOMMENDED = [
    { name: '会议纪要.txt', sub: '刚刚', icon: 'txt', path: DESKTOP_PATH },
    { name: '季度经营报告.docx', sub: '2 小时前', icon: 'doc', path: ['C:', '用户', USER, '文档'] },
    { name: '设计规范.txt', sub: '昨天 14:12', icon: 'txt', path: ['C:', '用户', USER, '文档'] },
    { name: '2027 预算表.xlsx', sub: '11月28日', icon: 'doc', path: ['C:', '用户', USER, '文档'] },
    { name: '海岸.jpg', sub: '10月5日', icon: 'img', path: ['C:', '用户', USER, '图片'] },
    { name: 'Win11 壁纸合集.zip', sub: '11月30日', icon: 'zip', path: ['C:', '用户', USER, '下载'] }
  ].map(r => Object.assign(r, { open: () => FSUtil.openEntry(r.path, r.name) }));

  function openApp(id) {
    const w = WM.openApp(id);
    if (!w) toast('Windows', '无法打开该应用。');
    return w;
  }

  /* ---------------- 提示框 ---------------- */
  const tip = () => $('#tooltip');
  let tipTimer = null;
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-tip]');
    clearTimeout(tipTimer);
    if (e.pointerType === 'touch' || e.pointerType === 'pen' || !t) { tip().classList.remove('show'); return; }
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
    document.querySelectorAll('.tray-btn.open').forEach(b => b.classList.remove('open'));
  }
  function buildMenu(items) {
    const m = el('<div class="ctx"></div>');
    items.forEach(it => {
      if (it.sep) { m.appendChild(el('<div class="ctx-sep"></div>')); return; }
      const row = el(`<div class="ctx-item ${it.dis ? 'dis' : ''}">${it.icon ? Icon.glyph(it.icon) : '<span class="ic"></span>'}<span>${esc(it.label)}</span>${it.sub ? Icon.glyph('chevron-right').replace('<svg', '<svg class="arrow"') : it.kbd ? `<span class="kbd">${it.kbd}</span>` : ''}</div>`);
      const openSub = () => {
        if (subEl) subEl.remove();
        subEl = buildMenu(it.sub);
        document.body.appendChild(subEl);
        const r = row.getBoundingClientRect(), b = subEl.getBoundingClientRect();
        /* 触屏上优先在父菜单右侧展开，空间不足时改为左侧 / 下方 */
        let left = r.right + 2;
        if (left + b.width > innerWidth - 6) left = Math.max(6, r.left - b.width - 2);
        subEl.style.left = left + 'px';
        subEl.style.top = Math.max(6, Math.min(innerHeight - b.height - 6, r.top - 4)) + 'px';
      };
      row.addEventListener('click', e => {
        if (it.dis) return;
        if (it.sub) { e.stopPropagation(); openSub(); return; }
        e.stopPropagation();
        closeCtx();
        if (it.act) it.act();
      });
      if (it.sub) {
        row.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') openSub(); });
        row.addEventListener('pointerleave', () => {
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
    ctxEl.style.left = Math.max(6, Math.min(x, innerWidth - b.width - 6)) + 'px';
    ctxEl.style.top = Math.max(6, Math.min(y, innerHeight - b.height - 6)) + 'px';
  }
  document.addEventListener('pointerdown', e => { if (ctxEl && !ctxEl.contains(e.target) && !(subEl && subEl.contains(e.target))) closeCtx(); }, true);
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
    if (e.target.closest('#desktop, .win, #dock')) e.preventDefault();
  });

  /* 系统菜单里的“移动”“大小”：用方向键调整窗口，按 Enter 完成、Esc 取消 */
  function keyboardRect(w, mode) {
    const onKey = e => {
      const k = e.key;
      if (k === 'Enter' || k === 'Escape') { cleanup(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const s = e.shiftKey ? 1 : 12, r = Object.assign({}, w.rect);
      if (mode === 'move') { r.x += d[0] * s; r.y = Math.max(0, r.y + d[1] * s); }
      else { r.width = Math.max(w.minWidth, r.width + d[0] * s); r.height = Math.max(w.minHeight, r.height + d[1] * s); }
      WM.setRect(w, r);
    };
    const cleanup = () => { removeEventListener('keydown', onKey, true); w.el.classList.remove('kbrect'); };
    w.el.classList.add('kbrect');
    addEventListener('keydown', onKey, true);
    toast(mode === 'move' ? '移动' : '大小', '使用方向键调整，按 Enter 完成，Esc 取消');
  }

  function windowMenu(w, x, y) {
    contextMenu(x, y, [
      { label: '还原', icon: 'window-restore', dis: !(w.maximized || w.snapped), act: () => { if (w.maximized) WM.toggleMax(w); else if (w.snapped) { WM.applySnap(w, w.restoreRect); } } },
      { label: '移动', icon: 'arrow-right', dis: w.maximized, act: () => keyboardRect(w, 'move') },
      { label: '大小', icon: 'grid', dis: w.maximized, act: () => keyboardRect(w, 'size') },
      { label: '最小化', icon: 'window-min', act: () => WM.minimize(w) },
      { label: '最大化', icon: 'window-max', dis: w.maximized, act: () => WM.toggleMax(w) },
      { sep: true },
      { label: '关闭', icon: 'window-close', kbd: 'Alt+F4', act: () => WM.close(w) }
    ]);
  }

  /* ---------------- 浮层开关 ---------------- */
  const FLYOUTS = ['start', 'quick', 'notif', 'widgets'];
  /* 快捷设置 / 通知中心 / 隐藏图标菜单：右边缘对齐程序坞右端 */
  function anchorToDock(f) {
    const r = $('#dock').getBoundingClientRect();
    f.style.right = Math.max(12, Math.round(innerWidth - r.right + 8)) + 'px';
  }
  function closeAll(except) {
    FLYOUTS.forEach(id => { if (id !== except) $('#' + id).classList.remove('open'); });
    $('#tray-overflow').classList.remove('open');
    document.querySelectorAll('.dk-btn.open, .tray-btn.open').forEach(b => b.classList.remove('open'));
    if (except !== 'start') { const s = $('#start'); if (s.classList.contains('open')) setStartView('home'); }
  }
  function toggle(id) {
    const f = $('#' + id), open = !f.classList.contains('open');
    closeAll(id);
    if (open && (id === 'quick' || id === 'notif')) anchorToDock(f);
    f.classList.toggle('open', open);
    document.querySelectorAll(id === 'start' ? '[data-act="start"]' : `[data-fly="${id}"]`).forEach(b => b.classList.toggle('open', open));
    if (id === 'start' && open) setTimeout(() => { const i = $('#start .st-search input'); if (i && $('#start').dataset.view === 'home') i.focus(); }, 60);
  }

  /* ---------------- 系统托盘（位于程序坞右段） ---------------- */
  const OVERFLOW = [
    ['security', 'Windows 安全中心', 'lock'],
    ['drive', '安全删除硬件', 'drive'],
    ['user', '输入指示', 'user'],
    ['globe', '位置', 'globe']
  ];
  function initTray() {
    const t = $('#dock-tray');
    t.innerHTML = `
      <button class="tray-btn" id="tray-widgets" data-fly="widgets" data-tip="小组件">${Icon.app('weather')}<span>22°C</span></button>
      <button class="tray-btn" id="tray-search" data-act="search" data-tip="搜索">${Icon.glyph('search')}</button>
      <button class="tray-btn" id="tray-overflow-btn" data-tip="显示隐藏的图标">${Icon.glyph('chevron-up')}</button>
      <button class="tray-btn" id="tray-onedrive" data-tip="OneDrive">${Icon.app('onedrive')}</button>
      <button class="tray-btn" id="tray-qs" data-fly="quick" data-tip="网络、音量与电池">${Icon.glyph('wifi')}${Icon.glyph('volume')}${Icon.glyph('battery')}</button>
      <button class="tray-btn" id="tray-ime" data-tip="输入法">中</button>
      <button class="tray-btn" id="tray-clock" data-fly="notif" data-tip="通知中心"><span class="time"></span><span class="date"></span></button>
      <button class="tray-btn" id="tray-bell" data-fly="notif" data-tip="通知">${Icon.glyph('bell')}</button>
      <button class="tray-btn" id="tray-desktop" data-tip="显示桌面"></button>`;

    t.addEventListener('click', e => {
      const act = e.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'start') toggle('start');
        else if (act.dataset.act === 'search') { toggle('start'); setTimeout(() => { const i = $('#start .st-search input'); if (i) i.focus(); }, 80); }
        return;
      }
      const fly = e.target.closest('[data-fly]');
      if (fly) { toggle(fly.dataset.fly); return; }
      if (e.target.closest('#tray-overflow-btn')) {
        const o = $('#tray-overflow');
        const open = !o.classList.contains('open');
        closeAll();
        if (open) anchorToDock(o);
        o.classList.toggle('open', open);
        e.target.closest('#tray-overflow-btn').classList.toggle('open', open);
        return;
      }
      if (e.target.closest('#tray-ime')) {
        const b = e.target.closest('#tray-ime');
        b.textContent = b.textContent === '中' ? '英' : '中';
        toast('输入法', b.textContent === '中' ? '已切换到中文（简体）' : '已切换到英文');
        return;
      }
      if (e.target.closest('#tray-onedrive')) { closeAll(); WM.openApp('explorer', { path: ['OneDrive'] }); return; }
      if (e.target.closest('#tray-desktop')) { closeAll(); WM.minimizeAll(); return; }
    });

    const ov = $('#tray-overflow');
    ov.innerHTML = OVERFLOW.map(([id, tipText, ic]) => `<button class="tray-btn" data-o="${id}" data-tip="${tipText}">${Icon.glyph(ic)}</button>`).join('');
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-o]');
      if (!b) return;
      const k = b.dataset.o;
      closeAll();
      if (k === 'security') WM.openApp('settings', { page: 'privacy' });
      else if (k === 'drive') toast('安全删除硬件', '没有可安全删除的设备。');
      else if (k === 'user') toast('输入指示', '中文（简体）· 微软拼音');
      else if (k === 'globe') openApp('map');
    });

    t.addEventListener('contextmenu', e => {
      if (!e.target.closest('#tray-clock')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'clock', label: '调整日期和时间', act: () => WM.openApp('settings', { page: 'time' }) },
        { icon: 'bell', label: '通知和操作中心设置', act: () => WM.openApp('settings', { page: 'notification' }) },
        { icon: 'settings', label: '任务栏设置', act: () => WM.openApp('settings', { page: 'taskbar' }) }
      ]);
    });

    tickClock();
    setInterval(tickClock, 1000);
  }

  function tickClock() {
    const d = new Date();
    const t = $('#tray-clock .time'), dt = $('#tray-clock .date');
    if (t) t.textContent = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    if (dt) dt.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]}`;
  }

  /* ---------------- 锁屏 / 登录 / 睡眠 / 关机 / 重启（Windows 11 官方流程） ----------------
     lock ──点击/按键──▶ signin ──PIN──▶ 桌面
     sleep ──唤醒──▶ lock
     shutdown ──▶ off ──开机──▶ boot ──▶ lock
     restart ──▶ boot ──▶ lock
     -------------------------------------------------------------------------- */
  const LK = { state: 'desktop', timer: null, clock: null, pending: 'shutdown', pendingText: '正在关机', narr: false, zoom: false, kbd: false, net: 'Office-5G', mode: 'PIN' };
  const NETS = ['Office-5G', 'Guest', 'iPhone 热点'];
  const lk = () => $('#lock');
  const lockShown = () => lk().classList.contains('show');

  function lkPaintClock() {
    const d = new Date();
    const t = lk().querySelector('.lk-time'), dt = lk().querySelector('.lk-date');
    if (t) t.textContent = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    if (dt) dt.textContent = `${d.getMonth() + 1}月${d.getDate()}日，${['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()]}`;
  }

  function lkSet(state) {
    const L = lk();
    clearTimeout(LK.timer); clearInterval(LK.clock);
    LK.state = state;
    L.dataset.state = state;
    const on = state !== 'desktop';
    L.classList.toggle('show', on);
    document.body.classList.toggle('locked', on);
    if (state === 'lock') { lkPaintClock(); LK.clock = setInterval(lkPaintClock, 1000); }
    else if (state === 'signin') {
      L.querySelector('.lk-msg').textContent = '';
      setTimeout(() => { const i = L.querySelector('.lk-pin input'); if (i) i.focus(); }, 60);
    } else if (state === 'shutdown') {
      L.querySelector('.lk-shutdown .lk-text').textContent = LK.pendingText;
      LK.timer = setTimeout(() => lkSet(LK.pending === 'restart' ? 'boot' : 'off'), 1800);
    } else if (state === 'boot') {
      L.querySelector('.lk-boot .lk-text').textContent = '正在启动 Windows';
      LK.timer = setTimeout(() => lkSet('lock'), 2200);
    }
  }

  const lock = () => { closeAll(); closeCtx(); lkSet('lock'); };
  const sleep = () => { closeAll(); closeCtx(); lkSet('sleep'); };
  const shutdown = () => { closeAll(); closeCtx(); LK.pending = 'shutdown'; LK.pendingText = '正在关机'; lkSet('shutdown'); };
  const restart = () => { closeAll(); closeCtx(); LK.pending = 'restart'; LK.pendingText = '正在重启'; lkSet('shutdown'); };

  function lkSignIn() {
    const L = lk(), inp = L.querySelector('.lk-pin input'), msg = L.querySelector('.lk-msg');
    if (!inp.value.trim()) {
      msg.textContent = `请输入${LK.mode}`;
      msg.classList.remove('err'); void msg.offsetWidth; msg.classList.add('err');
      inp.focus();
      return;
    }
    inp.value = '';
    lkSet('desktop');
  }

  function lkRenderNet() {
    const box = lk().querySelector('.lk-net');
    box.innerHTML = '<h4>网络</h4>' + NETS.map(n =>
      `<div class="lk-net-item" data-net="${esc(n)}">${Icon.glyph('wifi')}<span>${esc(n)}</span>${n === LK.net ? '<span class="st">已连接</span>' : ''}</div>`).join('');
  }

  function lkAct(act, btn) {
    const L = lk();
    if (act === 'signin') { lkSignIn(); return; }
    if (act === 'opts') {
      const r = btn.getBoundingClientRect();
      contextMenu(r.left, r.bottom + 4, ['PIN', '密码', '图片密码'].map(m => ({
        icon: LK.mode === m ? 'check' : 'user', label: m,
        act: () => {
          LK.mode = m;
          const inp = L.querySelector('.lk-pin input');
          inp.placeholder = m; inp.type = m === 'PIN' ? 'password' : 'text';
          inp.focus();
        }
      })));
      return;
    }
    if (act === 'ease') {
      const r = btn.getBoundingClientRect();
      contextMenu(r.left - 120, r.top - 150, [
        { icon: 'mic', label: `讲述人${LK.narr ? '（已开启）' : ''}`, act: () => { LK.narr = !LK.narr; L.querySelector('.lk-narr').hidden = !LK.narr; L.querySelector('.lk-narr').textContent = '讲述人：已开启'; } },
        { icon: 'zoom-in', label: `放大镜${LK.zoom ? '（已开启）' : ''}`, act: () => { LK.zoom = !LK.zoom; L.querySelector('.lk-signin').classList.toggle('zoom', LK.zoom); } },
        { icon: 'grid', label: `屏幕键盘${LK.kbd ? '（已开启）' : ''}`, act: () => { LK.kbd = !LK.kbd; L.querySelector('.lk-kbd').hidden = !LK.kbd; } }
      ]);
      return;
    }
    if (act === 'power') {
      const r = btn.getBoundingClientRect();
      contextMenu(r.left - 90, r.top - 120, [
        { icon: 'sleep', label: '睡眠', act: sleep },
        { icon: 'power', label: '关机', act: shutdown },
        { icon: 'refresh', label: '重启', act: restart }
      ]);
      return;
    }
    if (act === 'net') {
      const box = L.querySelector('.lk-net');
      box.hidden = !box.hidden;
      if (!box.hidden) lkRenderNet();
      return;
    }
    if (act === 'ime') {
      btn.textContent = btn.textContent === '中' ? '英' : '中';
      return;
    }
  }

  function lkKey(k) {
    const inp = lk().querySelector('.lk-pin input');
    if (k === '清空') inp.value = '';
    else if (k === '⌫') inp.value = inp.value.slice(0, -1);
    else if (inp.value.length < 12) inp.value += k;
    inp.focus();
  }

  function initLock() {
    const L = lk();
    const dots = n => Array.from({ length: n }, (_, i) =>
      `<i style="transform:rotate(${(i * 360 / n).toFixed(1)}deg) translateY(-17px);animation-delay:${(-i * 1.2 / n).toFixed(2)}s"></i>`).join('');
    const logo = Icon.app('windows-color');
    L.innerHTML = `
      <div class="lk-screen lk-lock">
        <div class="lk-time"></div><div class="lk-date"></div>
        <div class="lk-hint">${Icon.glyph('chevron-up')}</div>
      </div>
      <div class="lk-screen lk-signin">
        <div class="lk-narr" hidden></div>
        <div class="lk-user">
          <div class="avatar">J</div>
          <div class="lk-name">${USER}</div>
          <div class="lk-pin"><input type="password" placeholder="PIN" maxlength="12" autocomplete="off"><button class="lk-go" data-act="signin" aria-label="登录">${Icon.glyph('arrow-right')}</button></div>
          <div class="lk-msg"></div>
          <button class="lk-opts" data-act="opts">登录选项</button>
        </div>
        <div class="lk-kbd" hidden>${['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>
        <div class="lk-net" hidden></div>
        <div class="lk-corner bl">
          <button class="lk-cbtn" data-act="net" data-tip="网络">${Icon.glyph('wifi')}<span class="lk-netname">${LK.net}</span></button>
          <button class="lk-cbtn" data-act="ime" data-tip="输入法">中</button>
        </div>
        <div class="lk-corner br">
          <button class="lk-cbtn" data-act="ease" data-tip="轻松使用">${Icon.glyph('accessibility')}</button>
          <button class="lk-cbtn" data-act="power" data-tip="电源">${Icon.glyph('power')}</button>
        </div>
      </div>
      <div class="lk-screen lk-sleep"></div>
      <div class="lk-screen lk-shutdown"><div class="lk-logo">${logo}</div><div class="lk-dots">${dots(8)}</div><div class="lk-text"></div></div>
      <div class="lk-screen lk-boot"><div class="lk-logo">${logo}</div><div class="lk-dots">${dots(8)}</div><div class="lk-text"></div></div>
      <div class="lk-screen lk-off"></div>`;

    L.addEventListener('click', e => {
      if (LK.state === 'lock') { lkSet('signin'); return; }
      if (LK.state === 'sleep') { lkSet('lock'); return; }
      if (LK.state === 'off') { LK.pending = 'boot'; lkSet('boot'); return; }
      if (LK.state !== 'signin') return;
      const net = e.target.closest('[data-net]');
      if (net) {
        LK.net = net.dataset.net;
        L.querySelector('.lk-netname').textContent = LK.net;
        L.querySelector('.lk-net').hidden = true;
        return;
      }
      const b = e.target.closest('[data-act]');
      if (b) { lkAct(b.dataset.act, b); return; }
      const k = e.target.closest('[data-k]');
      if (k) lkKey(k.dataset.k);
    });
    L.querySelector('.lk-pin input').addEventListener('keydown', e => { if (e.key === 'Enter') lkSignIn(); });
    L.addEventListener('focusin', e => {
      if (!LK.narr) return;
      const t = e.target.closest('input, button');
      if (!t) return;
      L.querySelector('.lk-narr').textContent = '讲述人：' + (t.getAttribute('aria-label') || t.dataset.tip || t.placeholder || t.textContent.trim());
    });

    document.addEventListener('keydown', e => {
      if (!lockShown()) return;
      if (LK.state === 'signin') {
        if (e.key === 'Escape') { e.preventDefault(); lkSet('lock'); }
        return;
      }
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (LK.state === 'lock') lkSet('signin');
      else if (LK.state === 'sleep') lkSet('lock');
      else if (LK.state === 'off') { LK.pending = 'boot'; lkSet('boot'); }
    }, true);

    lkSet('lock');   // 每次打开页面都先显示锁屏
  }

  /* ---------------- 底部程序坞 ---------------- */
  function renderDock() {
    const host = $('#dock-items');
    const wins = WM.list();
    const narrowDock = matchMedia('(max-width: 900px)').matches;
    const phoneDock = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)').matches;
    const order = phoneDock ? DOCK_PINNED.slice(0, 3) : narrowDock ? DOCK_PINNED.slice(0, 5) : [...DOCK_PINNED];
    wins.forEach(w => { if (!order.includes(w.appId)) order.push(w.appId); });
    const active = WM.active();
    const apps = order.map(id => {
      const a = APP[id] || { icon: 'folder', name: id };
      const list = wins.filter(w => w.appId === id);
      const isActive = active && active.appId === id;
      return `<button class="dk-btn ${list.length ? 'running' : ''} ${isActive ? 'active' : ''}" data-app="${id}" data-tip="${esc(a.name)}">${Icon.app(a.icon)}<span class="ind"></span></button>`;
    }).join('');
    host.innerHTML = `<button class="dk-btn dk-start" data-act="start" data-tip="开始">${Icon.app('windows-color')}</button><span class="dk-sep dk-sep-start"></span><div class="dk-apps">${apps}</div><span class="dk-sep dk-sep-end"></span><button class="dk-btn dk-taskview" data-act="taskview" data-tip="任务视图">${Icon.glyph('taskview')}</button><button class="dk-btn dk-recycle" data-act="recycle" data-tip="回收站">${Icon.app('recycle')}</button>`;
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
      else if (act.dataset.act === 'recycle') WM.openApp('explorer', { path: ['trash'] });
    });
    $('#dock-items').addEventListener('contextmenu', e => {
      const b = e.target.closest('[data-app]');
      if (!b) return;
      const id = b.dataset.app, a = APP[id] || { name: id };
      const list = WM.list().filter(w => w.appId === id);
      const pinned = DOCK_PINNED.includes(id);
      contextMenu(e.clientX, e.clientY, [
        { icon: 'folder', label: a.name, act: () => openApp(id) },
        { sep: true },
        { icon: 'pin', label: pinned ? '从程序坞取消固定' : '固定到程序坞', act: () => { const i = DOCK_PINNED.indexOf(id); if (i >= 0) DOCK_PINNED.splice(i, 1); else DOCK_PINNED.push(id); renderDock(); } },
        { icon: 'close', label: '关闭窗口', dis: !list.length, act: () => list.forEach(w => WM.close(w)) }
      ]);
    });
    $('#dock').addEventListener('contextmenu', e => {
      if (e.target.closest('.dk-btn, #dock-tray')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'list', label: '任务管理器', act: () => openApp('taskmgr') },
        { sep: true },
        { icon: 'settings', label: '程序坞设置', act: () => WM.openApp('settings', { page: 'taskbar' }) }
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
        <div class="st-home-body">
          <div class="st-head"><h3>已固定</h3><button class="st-link" data-all="1">所有应用${Icon.glyph('chevron-right')}</button></div>
          <div class="st-grid">${['explorer', 'edge', 'store', 'settings', 'notepad', 'calculator', 'terminal', 'photos', 'music', 'video', 'map', 'code', 'xbox', 'solitaire', 'minecraft', 'forza', 'weather', 'todo'].map(id => APP[id]).filter(Boolean).map(a => `<div class="st-pin" data-open="${a.id}">${Icon.app(a.icon)}<span>${esc(a.name)}</span></div>`).join('')}</div>
          <div class="st-head"><h3>推荐的项目</h3><button class="st-link" data-more="1">更多${Icon.glyph('chevron-right')}</button></div>
          <div class="st-rec">${RECOMMENDED.map((r, i) => `<div class="st-rec-item" data-rec="${i}">${Icon.app(r.icon)}<div class="tx"><div class="t">${esc(r.name)}</div><div class="s">${r.sub}</div></div></div>`).join('')}</div>
        </div>
        <div class="st-footer">
          <div class="st-user" data-user="1" data-tip="帐户设置"><div class="avatar">J</div><span>${USER}</span></div>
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
      const lq = q.toLowerCase();
      const hits = APPS.filter(a => a.name.toLowerCase().includes(lq));
      const files = FSUtil.allFiles().filter(x => x.name.toLowerCase().includes(lq)).slice(0, 6);
      const res = s.querySelector('.st-results');
      res.innerHTML = `<div class="st-all-letter">最佳匹配</div>` + (hits.length
        ? hits.map(a => `<div class="st-all-item" data-open="${a.id}">${Icon.app(a.icon)}<div><div>${esc(a.name)}</div><div class="sub">应用</div></div></div>`).join('')
        : '') +
        (files.length ? `<div class="st-all-letter">文件</div>` + files.map(x => `<div class="st-all-item" data-file="${esc(x.name)}" data-path="${esc(x.path.join('|'))}">${Icon.app(x.node.kind === 'img' ? 'img' : x.node.kind === 'txt' ? 'txt' : x.node.kind === 'zip' ? 'zip' : 'doc')}<div><div>${esc(x.name)}</div><div class="sub">${esc(x.path.slice(0, -1).join('\\'))}</div></div></div>`).join('') : '') +
        (!hits.length && !files.length ? '<div class="st-empty">未找到匹配的应用或文件。</div>' : '');
    }));
    inputs.forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const first = s.querySelector('.st-view:not([hidden]) [data-open], .st-view:not([hidden]) [data-file]'); if (first) first.click(); }
    }));

    s.addEventListener('click', e => {
      const pin = e.target.closest('[data-open]');
      if (pin) { closeAll(); openApp(pin.dataset.open); return; }
      const file = e.target.closest('[data-file]');
      if (file) { closeAll(); FSUtil.openEntry(file.dataset.path.split('|'), file.dataset.file); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) { closeAll(); RECOMMENDED[+rec.dataset.rec].open(); return; }
      if (e.target.closest('[data-all]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-back]')) { setStartView('home'); return; }
      if (e.target.closest('[data-more]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-user]')) { closeAll(); WM.openApp('settings', { page: 'accounts' }); return; }
      if (e.target.closest('[data-power]')) {
        const r = e.target.closest('[data-power]').getBoundingClientRect();
        contextMenu(r.left - 120, r.top - 140, [
          { icon: 'lock', label: '锁定', act: lock },
          { icon: 'sleep', label: '睡眠', act: sleep },
          { icon: 'power', label: '关机', act: shutdown },
          { icon: 'refresh', label: '重启', act: restart }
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
  function initFx() {
    const mk = (id, css) => { const d = document.createElement('div'); d.id = id; d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8900;' + css; document.body.appendChild(d); return d; };
    const dim = mk('fx-dim', 'background:#000;opacity:0;');
    const night = mk('fx-night', 'background:#ff8a3c;mix-blend-mode:multiply;opacity:0;transition:opacity .3s linear;');
    window.ShellFx = {
      brightness(v) { dim.style.opacity = String(Math.max(0, Math.min(1, (100 - v) / 100 * 0.75))); },
      night(on) { night.style.opacity = on ? '.34' : '0'; }
    };
  }

  function initQuick() {
    const q = $('#quick');
    const T = [
      { id: 'wifi', label: 'WLAN', icon: 'wifi', on: true, chev: 'network' },
      { id: 'bt', label: '蓝牙', icon: 'bluetooth', on: false, chev: 'bluetooth' },
      { id: 'air', label: '飞行模式', icon: 'airplane', on: false },
      { id: 'eco', label: '节电模式', icon: 'leaf', on: false },
      { id: 'night', label: '夜间模式', icon: 'moon', on: false },
      { id: 'acc', label: '辅助功能', icon: 'accessibility', on: false, chev: 'accessibility' }
    ];
    q.innerHTML = `
      <div class="qs-grid">${T.map(t => `<button class="qs-tile ${t.on ? 'on' : ''}" data-t="${t.id}" ${t.chev ? `data-page="${t.chev}"` : ''}>${Icon.glyph(t.icon)}<span>${t.label}</span>${t.chev ? Icon.glyph('chevron-right').replace('<svg', '<svg class="chev"') : ''}</button>`).join('')}</div>
      <div class="qs-slider">${Icon.glyph('sun')}<input type="range" class="w11" min="0" max="100" value="100" data-s="b"></div>
      <div class="qs-slider">${Icon.glyph('volume')}<input type="range" class="w11" min="0" max="100" value="62" data-s="v"></div>
      <div class="qs-foot">
        <div class="qs-batt">${Icon.glyph('battery')}<span>92%</span></div>
        <span class="sp"></span>
        <button class="qs-icon-btn" data-tip="编辑快捷设置" data-edit="1">${Icon.glyph('pencil')}</button>
        <button class="qs-icon-btn" data-tip="所有设置" data-settings="1">${Icon.glyph('settings')}</button>
      </div>`;
    const sync = r => r.style.setProperty('--p', r.value + '%');
    q.querySelectorAll('input[type=range]').forEach(r => {
      sync(r);
      r.addEventListener('input', () => {
        sync(r);
        if (r.dataset.s === 'b') ShellFx.brightness(+r.value);
        else { const v = +r.value; q.querySelector('.qs-slider:nth-child(3) svg').outerHTML = Icon.glyph(v === 0 ? 'volume-mute' : 'volume'); }
      });
    });
    q.addEventListener('click', e => {
      const t = e.target.closest('.qs-tile');
      if (t) {
        if (e.target.closest('.chev') && t.dataset.page) { closeAll(); WM.openApp('settings', { page: t.dataset.page }); return; }
        t.classList.toggle('on');
        if (t.dataset.t === 'night') ShellFx.night(t.classList.contains('on'));
        return;
      }
      if (e.target.closest('[data-settings]')) { closeAll(); openApp('settings'); return; }
      if (e.target.closest('[data-edit]')) {
        const r = e.target.closest('[data-edit]').getBoundingClientRect();
        contextMenu(r.left - 150, r.top - 110, [
          { icon: 'check', label: '全部开启', act: () => q.querySelectorAll('.qs-tile').forEach(b => b.classList.add('on')) },
          { icon: 'close', label: '全部关闭', act: () => q.querySelectorAll('.qs-tile').forEach(b => { b.classList.remove('on'); if (b.dataset.t === 'night') ShellFx.night(false); }) },
          { icon: 'refresh', label: '重置为默认', act: () => q.querySelectorAll('.qs-tile').forEach(b => { const d = T.find(x => x.id === b.dataset.t); b.classList.toggle('on', !!d.on); if (b.dataset.t === 'night') ShellFx.night(false); }) }
        ]);
      }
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
      list.innerHTML = NOTIFS.length ? NOTIFS.map((x, i) => `<div class="nc-card"><button class="nc-close" data-del="${i}" data-tip="删除通知">${Icon.glyph('close')}</button>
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
      const card = e.target.closest('.nc-card');
      if (card) {
        const x = NOTIFS[+card.querySelector('[data-del]').dataset.del];
        closeAll();
        if (x.app === 'Microsoft Store') openApp('store');
        else if (x.app === '邮件') openApp('mail');
        else WM.openApp('settings', { page: 'privacy' });
        return;
      }
      const nav = e.target.closest('[data-m]');
      if (nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + (+nav.dataset.m), 1); renderCal(); return; }
      const d = e.target.closest('.d:not(.out)');
      if (d) { n.querySelectorAll('.d.sel').forEach(x => x.classList.remove('sel')); d.classList.add('sel'); return; }
      if (e.target.closest('.cal-focus')) { closeAll(); WM.openApp('clock', { page: 'focus' }); }
    });
    renderList(); renderCal();
  }

  /* ---------------- 小组件 ---------------- */
  function initWidgets() {
    const w = $('#widgets');
    w.innerHTML = `
      <div class="wg-card" data-open="weather"><div class="wg-title">天气</div>
        <div class="wg-weather">${Icon.app('weather')}<div><div class="wg-temp">22°C</div><div class="wg-sub">晴转多云 · 体感 21°C · 湿度 46%</div></div></div>
      </div>
      <div class="wg-card"><div class="wg-title">Microsoft To Do</div>
        <label class="wg-todo"><input type="checkbox" checked>完成 Windows 11 桌面复刻</label>
        <label class="wg-todo"><input type="checkbox">核对任务栏与开始菜单像素</label>
        <label class="wg-todo"><input type="checkbox">补充深色主题细节</label>
        <button class="btn" data-open="todo" style="margin-top:8px">打开 To Do</button>
      </div>
      <div class="wg-card"><div class="wg-title">资讯</div>
        <div class="wg-news">
          ${[['深色界面设计为何更受欢迎', '设计 · 2 小时前', 'linear-gradient(135deg,#4cc2ff,#7b5cff)'], ['Windows 11 视觉体系解析', '科技 · 5 小时前', 'linear-gradient(135deg,#ff8fc0,#c30052)'], ['如何让桌面更干净高效', '效率 · 昨天', 'linear-gradient(135deg,#5ae0a0,#038387)']].map(n => `<div class="wg-news-item" data-news="${esc(n[0])}"><div class="wg-thumb" style="background:${n[2]}"></div><div><div class="t">${n[0]}</div><div class="s">${n[1]}</div></div></div>`).join('')}
        </div>
      </div>`;
    w.addEventListener('click', e => {
      const news = e.target.closest('[data-news]');
      if (news) { closeAll(); WM.openApp('edge', { search: news.dataset.news }); return; }
      const o = e.target.closest('[data-open]');
      if (o) { closeAll(); openApp(o.dataset.open); }
    });
  }

  /* ---------------- 桌面图标：系统图标 + 全部应用 + 桌面文件夹内的文件 ---------------- */
  const desk = { view: 'medium', sort: 'default', sel: new Set(), editing: null, clip: null };
  const HIDDEN = new Set();      // 已删除的系统 / 应用图标
  const EXTRA = [];              // 粘贴出来的快捷方式副本
  const RENAMES = {};            // 系统 / 应用图标的自定义名称
  let extraSeq = 1;
  const deskFS = () => FSUtil.userDir().children['桌面'];
  const fileIcon = n => n.type === 'folder' ? 'folder' : ({ txt: 'txt', doc: 'doc', xls: 'doc', img: 'img', zip: 'zip', pdf: 'doc', exe: 'doc' }[n.kind] || 'txt');

  function deskItems() {
    const list = [
      { id: 'recycle', name: '回收站', icon: 'recycle', sys: true, open: () => WM.openApp('explorer', { path: ['trash'] }) },
      { id: 'thispc', name: '此电脑', icon: 'thispc', sys: true, open: () => WM.openApp('explorer', { path: ['thispc'] }) }
    ];
    APPS.forEach(a => list.push({ id: 'app:' + a.id, name: a.name, icon: a.icon, open: () => openApp(a.id) }));
    EXTRA.forEach(x => list.push(x));
    Object.entries(deskFS().children).forEach(([name, node]) => list.push({
      id: 'file:' + name, name, icon: fileIcon(node), node,
      open: () => node.type === 'folder' ? WM.openApp('explorer', { path: DESKTOP_PATH.concat(name) }) : FSUtil.openEntry(DESKTOP_PATH, name)
    }));
    return list.filter(it => !HIDDEN.has(it.id)).map(it => Object.assign({}, it, { name: RENAMES[it.id] || it.name }));
  }

  function deskSorted() {
    const items = deskItems();
    const by = (k, dir) => items.sort((a, b) => dir * String(k(a) || '').localeCompare(String(k(b) || ''), 'zh-CN'));
    if (desk.sort === 'name') by(i => i.name, 1);
    else if (desk.sort === 'type') by(i => i.icon, 1);
    else if (desk.sort === 'date') by(i => i.node && i.node.modified, -1);
    else if (desk.sort === 'size') by(i => i.node && i.node.size, -1);
    return items;
  }

  function renderDesktop() {
    const host = $('#desktop-icons');
    const items = deskSorted();
    host.dataset.view = desk.view;
    host.innerHTML = items.map(it => `<div class="dicon ${desk.sel.has(it.id) ? 'sel' : ''}" data-id="${esc(it.id)}">${Icon.app(it.icon)}<span>${esc(it.name)}</span></div>`).join('');
    if (!desk.editing) return;
    const row = host.querySelector(`[data-id="${CSS.escape(desk.editing)}"] span`);
    if (!row) { desk.editing = null; return; }
    const old = row.textContent;
    const inp = el(`<input class="drename" value="${esc(old)}">`);
    row.replaceWith(inp);
    inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim();
      const id = desk.editing;
      desk.editing = null;
      if (ok && v && v !== old) deskRename(id, old, v);
      renderDesktop();
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
    inp.addEventListener('pointerdown', e => e.stopPropagation());
    inp.addEventListener('dblclick', e => e.stopPropagation());
  }

  function deskRename(id, old, v) {
    if (id.startsWith('file:')) {
      const dir = deskFS();
      if (dir.children[v]) { toast('重命名', '同名项目已存在。'); return; }
      const node = dir.children[old];
      delete dir.children[old];
      dir.children[v] = node;
      desk.sel.delete(id); desk.sel.add('file:' + v);
    } else if (id.startsWith('x')) {
      const x = EXTRA.find(e => e.id === id);
      if (x) x.name = v;
    } else RENAMES[id] = v;
  }

  function deskDelete(it) {
    if (it.node) {
      const dir = deskFS();
      delete dir.children[it.name];
      FSUtil.trashAdd({ name: it.name, kind: it.node.type === 'folder' ? 'folder' : it.node.kind, icon: it.icon, node: it.node, parent: dir, from: '桌面' });
    } else if (it.extra) {
      EXTRA.splice(EXTRA.indexOf(it.extra), 1);
      FSUtil.trashAdd({ name: it.name, kind: '快捷方式', icon: it.icon, restore: () => EXTRA.push(it.extra) });
    } else {
      HIDDEN.add(it.id);
      FSUtil.trashAdd({ name: it.name, kind: '快捷方式', icon: it.icon, restore: () => HIDDEN.delete(it.id) });
    }
    desk.sel.delete(it.id);
    renderDesktop();
    toast('回收站', `已删除“${it.name}”`);
  }

  function deskNew(kind) {
    const dir = deskFS();
    const base = kind === 'folder' ? '新建文件夹' : '新建文本文档';
    let name = base, i = 2;
    while (dir.children[name]) name = `${base} ${i++}`;
    dir.children[name] = kind === 'folder' ? FSUtil.d({}, FSUtil.nowStr()) : FSUtil.f('txt', FSUtil.nowStr(), '0 KB', { text: '' });
    desk.sel = new Set(['file:' + name]);
    renderDesktop();
  }

  function deskPaste() {
    const c = desk.clip;
    if (!c) return;
    const it = c.it, dir = deskFS();
    if (it.node) {
      const base = c.mode === 'cut' ? it.name : it.name.replace(/(\.[^.]+)?$/, m => ' - 副本' + (m || ''));
      let name = base, i = 2;
      while (dir.children[name]) name = `${base} (${i++})`;
      dir.children[name] = c.mode === 'cut' ? it.node : JSON.parse(JSON.stringify(it.node));
      if (c.mode === 'cut') { delete dir.children[it.name]; desk.clip = null; }
      desk.sel = new Set(['file:' + name]);
    } else {
      const src = it.extra || it;
      const copy = { id: 'x' + extraSeq++, name: src.name + ' - 副本', icon: src.icon, open: src.open, extra: true };
      copy.extra = copy;
      EXTRA.push(copy);
      if (c.mode === 'cut') {
        if (it.extra) EXTRA.splice(EXTRA.indexOf(it.extra), 1); else HIDDEN.add(it.id);
        desk.clip = null;
      }
      desk.sel = new Set([copy.id]);
    }
    renderDesktop();
  }

  function initDesktop() {
    const host = $('#desktop-icons');
    const select = ids => { desk.sel = new Set(ids); host.querySelectorAll('.dicon').forEach(ic => ic.classList.toggle('sel', desk.sel.has(ic.dataset.id))); };
    const chk = v => (desk.sort === v ? '✓ ' : '');

    host.addEventListener('click', e => {
      const ic = e.target.closest('.dicon');
      if (!ic) return;
      const id = ic.dataset.id;
      if (e.ctrlKey || e.metaKey) { desk.sel.has(id) ? desk.sel.delete(id) : desk.sel.add(id); select(desk.sel); return; }
      select([id]);
    });
    host.addEventListener('dblclick', e => {
      const ic = e.target.closest('.dicon');
      if (!ic) return;
      const it = deskItems().find(x => x.id === ic.dataset.id);
      if (it) it.open();
    });
    host.addEventListener('contextmenu', e => {
      const ic = e.target.closest('.dicon');
      if (!ic) return;
      const it = deskItems().find(x => x.id === ic.dataset.id);
      if (!it) return;
      if (!desk.sel.has(it.id)) select([it.id]);
      contextMenu(e.clientX, e.clientY, [
        { icon: 'folder', label: '打开', act: () => it.open() },
        { sep: true },
        { icon: 'cut', label: '剪切', act: () => { desk.clip = { it, mode: 'cut' }; toast('剪切', `已剪切“${it.name}”`); } },
        { icon: 'copy', label: '复制', act: () => { desk.clip = { it, mode: 'copy' }; toast('复制', `已复制“${it.name}”`); } },
        { icon: 'pencil', label: '重命名', act: () => { desk.editing = it.id; renderDesktop(); } },
        { icon: 'trash', label: '删除', act: () => deskDelete(it) },
        { sep: true },
        { icon: 'info', label: '属性', act: () => toast('属性', `${it.name} · ${it.node ? (FSUtil.TYPE_LABEL[it.node.type === 'folder' ? 'folder' : it.node.kind] || '文件') : '快捷方式'}`) }
      ]);
    });

    // 空白处：橡皮筋选择 + 右键菜单
    const deskEl = $('#desktop');
    deskEl.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.dicon') || e.target.closest('.win')) return;
      closeAll(); closeCtx();
      select([]);
      /* 触摸拖动用于滚动桌面，不画橡皮筋；框选保留给鼠标 / 触控板 */
      if (e.pointerType === 'touch') return;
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
        host.querySelectorAll('.dicon').forEach(ic => {
          const r = ic.getBoundingClientRect();
          if (r.left < x + w && r.right > x && r.top < y + h && r.bottom > y) hit.push(ic.dataset.id);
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
    const refresh = () => { host.style.opacity = '.35'; renderDesktop(); setTimeout(() => { host.style.opacity = ''; }, 140); };
    deskEl.addEventListener('contextmenu', e => {
      if (e.target.closest('.dicon') || e.target.closest('.win')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'grid', label: '查看', sub: [
          { label: (desk.view === 'large' ? '✓ ' : '') + '大图标', act: () => { desk.view = 'large'; renderDesktop(); } },
          { label: (desk.view === 'medium' ? '✓ ' : '') + '中等图标', act: () => { desk.view = 'medium'; renderDesktop(); } },
          { label: (desk.view === 'small' ? '✓ ' : '') + '小图标', act: () => { desk.view = 'small'; renderDesktop(); } }
        ] },
        { icon: 'sort', label: '排序方式', sub: [
          { label: chk('default') + '默认', act: () => { desk.sort = 'default'; renderDesktop(); } },
          { label: chk('name') + '名称', act: () => { desk.sort = 'name'; renderDesktop(); } },
          { label: chk('type') + '类型', act: () => { desk.sort = 'type'; renderDesktop(); } },
          { label: chk('date') + '修改日期', act: () => { desk.sort = 'date'; renderDesktop(); } },
          { label: chk('size') + '大小', act: () => { desk.sort = 'size'; renderDesktop(); } }
        ] },
        { icon: 'refresh', label: '刷新', act: refresh },
        { sep: true },
        { icon: 'paste', label: '粘贴', dis: !desk.clip, act: deskPaste },
        { icon: 'terminal', label: '在终端中打开', act: () => openApp('terminal') },
        { sep: true },
        { icon: 'plus', label: '新建文件夹', act: () => deskNew('folder') },
        { icon: 'doc', label: '新建文本文档', act: () => deskNew('txt') },
        { sep: true },
        { icon: 'pc', label: '显示设置', act: () => WM.openApp('settings', { page: 'display' }) },
        { icon: 'image', label: '个性化', act: () => WM.openApp('settings', { page: 'personalization' }) },
        { sep: true },
        { icon: 'more', label: '显示更多选项', sub: [
          { icon: 'list', label: '任务管理器', act: () => openApp('taskmgr') },
          { icon: 'pc', label: '屏幕分辨率', act: () => toast('显示', `当前分辨率 ${innerWidth} × ${innerHeight}`) },
          { icon: 'refresh', label: '刷新', act: refresh }
        ] }
      ]);
    });

    renderDesktop();
    document.addEventListener('fs-change', renderDesktop);
  }

  /* ---------------- 触屏（Win11 逻辑）：点按 = 选中/点击，双击 = 打开，长按 = 右键 ---------------- */
  function initTouch() {
    const root = document.documentElement;
    const coarse = matchMedia('(pointer: coarse)');
    const syncInput = () => {
      root.classList.toggle('touch-ui', coarse.matches || navigator.maxTouchPoints > 0);
      root.classList.toggle('compact-ui', innerWidth <= 760);
    };
    syncInput();
    coarse.addEventListener?.('change', syncInput);
    addEventListener('resize', () => { syncInput(); renderDock(); });

    const HOLD_MS = 500, MOVE_TOL = 12, DBL_MS = 330, DBL_DIST = 34;
    let timer = null, start = null, lastTap = null;

    const isTouch = e => e.pointerType === 'touch' || e.pointerType === 'pen';
    const clear = () => { if (timer) { clearTimeout(timer); timer = null; } start = null; };
    const swallowNextClick = (alsoDouble = false) => {
      const block = e => { e.stopPropagation(); e.preventDefault(); };
      const onClick = e => { block(e); document.removeEventListener('click', onClick, true); };
      const onDouble = e => { block(e); document.removeEventListener('dblclick', onDouble, true); };
      document.addEventListener('click', onClick, true);
      if (alsoDouble) document.addEventListener('dblclick', onDouble, true);
      setTimeout(() => {
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('dblclick', onDouble, true);
      }, 500);
    };
    const openContext = (x, y, target) => {
      const t = document.elementFromPoint(x, y) || target;
      if (!t || t.closest('input, textarea, .cd-editor, .np-editor')) return false;
      const ev = new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, view: window,
        clientX: x, clientY: y, button: 2, buttons: 2
      });
      t.dispatchEvent(ev);
      /* preventDefault 或实际弹出自绘菜单都视为已处理 */
      return ev.defaultPrevented || !!document.querySelector('.ctx');
    };

    document.addEventListener('pointerdown', e => {
      if (!isTouch(e) || lockShown()) return;
      clear();
      start = { x: e.clientX, y: e.clientY, target: e.target, id: e.pointerId, time: performance.now() };
      timer = setTimeout(() => {
        timer = null;
        if (!start) return;
        /* 可长按选择文本的编辑区、游戏画布、地图不弹系统右键 */
        if (start.target.closest('input, textarea, .cd-editor, .np-editor, canvas, .fz-pad, .mc-touch')) return;
        if (openContext(start.x, start.y, start.target) !== false) {
          if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { /* 不支持振动 */ } }
          swallowNextClick();
          const ring = $('#touch-ring');
          if (ring) {
            ring.style.left = start.x + 'px'; ring.style.top = start.y + 'px';
            ring.classList.remove('run'); void ring.offsetWidth; ring.classList.add('run');
          }
        }
      }, HOLD_MS);
    }, true);
    document.addEventListener('pointermove', e => {
      if (start && e.pointerId === start.id && isTouch(e) && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOL) clear();
    }, true);
    document.addEventListener('pointerup', e => {
      if (!start || e.pointerId !== start.id) return;
      const tap = start; clear();
      if (performance.now() - (tap.time || 0) > 900) return;
      const now = performance.now();
      const ic = tap.target.closest?.('.dicon, .ex-row, .ex-grid-item, .ex-tile');
      const isOpenable = ic && !ic.hasAttribute('data-trash');
      /* 第一次点按可能触发选中并重绘，因此用稳定标识而不是 DOM 节点判断同一项目 */
      const key = ic ? (ic.dataset.id || (ic.dataset.name + '|' + ($('.ex-address')?.textContent || ''))) : '';
      if (isOpenable && lastTap && lastTap.key === key && now - lastTap.t < DBL_MS && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < DBL_DIST) {
        lastTap = null;
        /* 再阻止浏览器生成的原生 click / dblclick，避免重复打开或重复前进 */
        ic.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, clientX: tap.x, clientY: tap.y }));
        swallowNextClick(true);
      } else if (isOpenable) {
        lastTap = { key, t: now, x: tap.x, y: tap.y };
      }
    }, true);
    document.addEventListener('pointercancel', clear, true);

    // 双指轻点 = 右键；双指滚动交给原生 overflow / touch-action
    const touches = new Map();
    document.addEventListener('pointerdown', e => {
      if (!isTouch(e) || lockShown()) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
      if (touches.size === 2) clear();
    }, true);
    document.addEventListener('pointerup', e => {
      const was = touches.get(e.pointerId);
      touches.delete(e.pointerId);
      if (!was) return;
      if (touches.size === 1 && performance.now() - was.t < 260) {
        const other = [...touches.values()][0];
        if (other && performance.now() - other.t < 400 && Math.hypot(was.x - other.x, was.y - other.y) < 80) {
          openContext((was.x + other.x) / 2, (was.y + other.y) / 2, e.target);
          swallowNextClick();
        }
      }
    }, true);
    document.addEventListener('pointercancel', e => touches.delete(e.pointerId), true);

    // 软键盘弹出时压缩工作区，避免输入框和窗口底部被遮住
    const vv = visualViewport;
    let kbWin = null, kbPrev = null;
    const onViewport = () => {
      const inset = vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
      root.style.setProperty('--kbd-inset', inset + 'px');
      root.classList.toggle('keyboard-open', inset > 120);
      const w = WM.active();
      if (w && inset > 120) {
        if (kbWin !== w) { kbWin = w; kbPrev = { ...w.rect }; }
        const ae = document.activeElement;
        if (ae && w.contentEl.contains(ae)) {
          setTimeout(() => { try { ae.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { /* ignore */ } }, 120);
        }
        WM.setRect(w, { x: w.rect.x, y: w.rect.y, width: w.rect.width, height: Math.max(240, innerHeight - inset - cssDock() - w.rect.y) });
      } else if (inset <= 120 && kbWin) {
        if (WM.get(kbWin.id)) {
          const a = { w: innerWidth, h: innerHeight - cssDock() };
          if (kbWin.maximized) WM.setRect(kbWin, { x: 0, y: 0, width: a.w, height: a.h });
          else if (kbWin.snapped) WM.applySnap(kbWin, kbWin.snapped);
          else if (kbPrev) WM.setRect(kbWin, kbPrev);
        }
        kbWin = null; kbPrev = null;
      }
      clearTimeout(window.__vvRz);
      window.__vvRz = setTimeout(Wallpaper.render, 180);
    };
    const cssDock = () => {
      const layer = $('#windows');
      const b = layer && parseFloat(getComputedStyle(layer).bottom);
      return Number.isFinite(b) ? b : 76;
    };
    vv?.addEventListener('resize', onViewport);
    vv?.addEventListener('scroll', onViewport);
    onViewport();
  }

  /* ---------------- 全局 ---------------- */
  function init() {
    Wallpaper.apply('aurora');
    addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(Wallpaper.render, 150); });
    initFx();
    initDesktop();
    initTray();
    initDock();
    initStart();
    initQuick();
    initNotif();
    initWidgets();
    initTouch();
    initLock();

    // 程序坞自动隐藏时：鼠标移到底部边缘即可唤出
    document.addEventListener('pointermove', e => {
      document.body.classList.toggle('dock-peek', e.clientY > innerHeight - 14);
    });

    // 点击外部关闭浮层
    document.addEventListener('pointerdown', e => {
      if (lockShown()) return;
      if (e.target.closest('.flyout, #dock-tray, #tray-overflow, [data-fly], [data-act="start"], [data-act="search"], #tray-overflow-btn')) return;
      closeAll();
    }, true);
    document.addEventListener('keydown', e => {
      if (lockShown()) return;
      if (e.key === 'Escape') { closeAll(); closeCtx(); WM.taskView(false); return; }
      if (e.key === 'OS' || (e.key === 'Meta' && !e.repeat)) { toggle('start'); return; }
      if (e.altKey && e.key === 'F4') { const w = WM.active(); if (w) WM.close(w); }
      if (e.altKey && e.key === 'Tab') { e.preventDefault(); WM.taskView(); }
    });
  }

  function clearNotifs() {
    NOTIFS.length = 0;
    const l = $('#notif .nc-list');
    if (l) l.innerHTML = '<div class="nc-empty">没有新通知</div>';
  }

  window.Shell = { toast, contextMenu, windowMenu, openApp, closeAll, toggle, lock, sleep, shutdown, restart, clearNotifs, APP, APPS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
