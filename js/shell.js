/* ==========================================================================
   Shell：桌面图标 / 任务栏（含系统托盘） / 开始菜单 / 快捷设置 / 通知中心与日历 /
   小组件 / 右键菜单 / 提示框 / 通知气泡 / 锁屏·登录·睡眠·关机
   ========================================================================== */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const clone = value => { try { return JSON.parse(JSON.stringify(value)); } catch (_) { return value; } };

  /* ---------------- 与应用共用的本地存储 ----------------
     外壳只读写 shell 字段；settings 与 apps.js 的 SET 是同一份对象快照。
     storage 事件负责其他标签页，app-settings-external 负责当前页面。 */
  const STORE_KEY = 'win11-web-apps-v2';
  const nativeGetItem = Storage.prototype.getItem;
  const nativeSetItem = Storage.prototype.setItem;
  const pendingSettings = new Map();
  let settingsCache = null;
  let shellWrite = false;
  let appKnownStore = diskStore();
  function emitExternalSettings(before, after, source) {
    if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return;
    const patch = {};
    new Set([...Object.keys(before), ...Object.keys(after)]).forEach(k => {
      if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) patch[k] = after[k];
    });
    if (!Object.keys(patch).length) return;
    queueMicrotask(() => {
      try {
        document.dispatchEvent(new CustomEvent('app-settings-external', {
          detail: { key: Object.keys(patch)[0], value: patch[Object.keys(patch)[0]], patch, source }
        }));
      } catch (_) {}
    });
  }
  function diskStore() {
    try { return JSON.parse(nativeGetItem.call(localStorage, STORE_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  }
  /* apps.js 持有自己的旧 appStore 快照并整体写回。对外壳刚更新、而应用并未
     主动修改的顶层键/设置键采用磁盘新值；应用真正改变的键（含重置删除）
     正常接收。只合并这一已知存储，不拦截任何点击或其他 localStorage 键。 */
  const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const SHELL_OWNED_KEYS = new Set(['shell', 'shellNotifications', 'calendarSelected', 'shellCalendarFilter', 'shellNewsIndex']);
  function mergeStaleSnapshot(incoming, current, known) {
    if (shellWrite || !incoming || typeof incoming !== 'object') return incoming;
    const mergeObject = (next, disk, base, isSettings) => {
      if (!next || typeof next !== 'object') return next;
      if (!disk || typeof disk !== 'object' || !base || typeof base !== 'object') return next;
      Object.keys(disk).forEach(k => {
        const appUnchanged = sameJSON(next[k], base[k]);
        const diskChanged = !sameJSON(disk[k], base[k]);
        if (appUnchanged && diskChanged) {
          if (disk[k] === undefined) delete next[k];
          else next[k] = disk[k];
        } else if (!(k in next) && sameJSON(base[k], undefined) && diskChanged) {
          next[k] = disk[k];
        }
      });
      if (isSettings) {
        pendingSettings.forEach((p, k) => {
          const nextValue = next[k];
          if (sameJSON(nextValue, p.value)) p.confirmed = true;
          else if (sameJSON(nextValue, p.base) && !p.confirmed) next[k] = disk[k];
          else pendingSettings.delete(k);
        });
      }
      return next;
    };
    SHELL_OWNED_KEYS.forEach(k => { if (current[k] !== undefined) incoming[k] = current[k]; });
    Object.keys(current).forEach(k => {
      if (SHELL_OWNED_KEYS.has(k)) return;
      if (!(k in incoming) && !(k in known) && current[k] !== undefined) incoming[k] = current[k];
      else if (k in incoming) {
        const appUnchanged = sameJSON(incoming[k], known[k]);
        const diskChanged = !sameJSON(current[k], known[k]);
        if (appUnchanged && diskChanged) incoming[k] = current[k];
      }
    });
    if (incoming.settings) incoming.settings = mergeObject(incoming.settings, current.settings, known.settings, true);
    return incoming;
  }
  try {
    Storage.prototype.setItem = function (key, raw) {
      if (this === localStorage && key === STORE_KEY) {
        try {
          const incoming = JSON.parse(String(raw));
          const current = diskStore();
          if (incoming && typeof incoming === 'object' && current && typeof current === 'object') {
            const beforeSettings = appKnownStore.settings || {};
            mergeStaleSnapshot(incoming, current, appKnownStore);
            if (!shellWrite) {
              if (incoming.settings) emitExternalSettings(beforeSettings, incoming.settings, 'app');
              appKnownStore = clone(incoming);
            }
            raw = JSON.stringify(incoming);
          }
        } catch (_) { /* 非 JSON 或损坏数据走原始写入 */ }
      }
      return nativeSetItem.call(this, key, raw);
    };
  } catch (_) { /* 某些隐私环境禁止改写原型；仍可使用普通读写 */ }
  let appStore = diskStore();
  function readStore(key, fallback) {
    appStore = diskStore();
    try {
      const value = appStore[key];
      return value === undefined ? clone(fallback) : value;
    } catch (_) { return clone(fallback); }
  }
  function writeStore(key, value) {
    appStore = diskStore();
    appStore[key] = value;
    shellWrite = true;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(appStore)); } catch (_) { /* 隐私模式/配额：保留内存状态 */ }
    finally { shellWrite = false; }
  }
  function readSettings() {
    if (!settingsCache) settingsCache = Object.assign({}, diskStore().settings || {});
    return Object.assign({}, settingsCache);
  }
  function patchSettings(patch, eventKey) {
    const before = readSettings();
    Object.entries(patch).forEach(([key, value]) => pendingSettings.set(key, { base: before[key], value }));
    const settings = Object.assign({}, before, patch);
    settingsCache = settings;
    writeStore('settings', settings);
    try {
      document.dispatchEvent(new CustomEvent('app-settings-external', {
        detail: { key: eventKey || Object.keys(patch)[0], value: patch[eventKey || Object.keys(patch)[0]], patch, source: 'shell' }
      }));
    } catch (_) {}
    syncShellSettings();
  }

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
    { id: 'minecraft', name: 'Minecraft', icon: 'minecraft', key: 'M' },
    { id: 'forza', name: 'Forza Horizon 5', icon: 'forza', key: 'F' },
    { id: 'taskmgr', name: '任务管理器', icon: 'taskmgr', key: 'R' }
  ];
  const APP = Object.fromEntries(APPS.map(a => [a.id, a]));
  const DEFAULT_DOCK_PINNED = ['explorer', 'edge', 'store', 'settings', 'notepad', 'terminal', 'calculator', 'photos'];
  const DEFAULT_START_PINNED = ['explorer', 'edge', 'store', 'settings', 'notepad', 'calculator', 'terminal', 'photos', 'music', 'video', 'map', 'code', 'xbox', 'solitaire', 'minecraft', 'forza', 'weather', 'todo'];
  const shellState = readStore('shell', {});
  const stateArray = (value, fallback) => Array.isArray(value) ? value.filter(x => typeof x === 'string') : clone(fallback);
  const DOCK_PINNED = stateArray(shellState.dockPinned, DEFAULT_DOCK_PINNED).filter(id => APP[id]);
  const START_PINNED = stateArray(shellState.startPinned, DEFAULT_START_PINNED).filter(id => APP[id]);
  const START_REC_HIDDEN = new Set(stateArray(shellState.recommendedDismissed, []));
  const DESKTOP_PATH = ['C:', '用户', USER, '桌面'];
  const saveShell = patch => {
    Object.assign(shellState, patch);
    writeStore('shell', shellState);
  };
  const RECOMMENDED = [
    { name: '会议纪要.txt', sub: '刚刚', icon: 'txt', path: DESKTOP_PATH },
    { name: '季度经营报告.docx', sub: '2 小时前', icon: 'doc', path: ['C:', '用户', USER, '文档'] },
    { name: '设计规范.txt', sub: '昨天 14:12', icon: 'txt', path: ['C:', '用户', USER, '文档'] },
    { name: '2027 预算表.xlsx', sub: '11月28日', icon: 'doc', path: ['C:', '用户', USER, '文档'] },
    { name: '海岸.jpg', sub: '10月5日', icon: 'img', path: ['C:', '用户', USER, '图片'] },
    { name: 'Win11 壁纸合集.zip', sub: '11月30日', icon: 'zip', path: ['C:', '用户', USER, '下载'] }
  ].map(r => Object.assign(r, { open: () => FSUtil.openEntry(r.path, r.name) }));

  function openApp(id, opts) {
    const w = WM.openApp(id, opts);
    if (w) revealWindowDesktop(w);
    else toast('Windows', '无法打开该应用。');
    return w;
  }

  /* 设置搜索索引指向 apps.js 已实现的真实页面；关键词同时覆盖常用控件。 */
  const SETTINGS_INDEX = [
    ['system', '系统', '显示 声音 通知 电源 存储 多任务 远程 关于 电脑名称'],
    ['display', '显示', '屏幕 亮度 夜间 模式 缩放 分辨率 方向 显示器'],
    ['sound', '声音', '音量 静音 扬声器 耳机 麦克风 测试音'],
    ['notification', '通知', '警报 请勿打扰 专注 清除通知'],
    ['power', '电源和电池', '睡眠 节电 关机 重启 电池'],
    ['storage', '存储', '磁盘 空间 临时文件 清理'],
    ['multitask', '多任务处理', '贴靠 窗口 任务视图 alt tab'],
    ['about', '系统信息', '关于 设备 处理器 内存 电脑名称 windows 版本'],
    ['bluetooth', '蓝牙和设备', '蓝牙 配对 设备 鼠标 键盘 耳机'],
    ['devices', '设备', '打印机 扫描仪 鼠标 键盘 删除设备'],
    ['printers', '打印机和扫描仪', '打印 扫描 队列 默认打印机'],
    ['network', '网络和 Internet', 'wifi wlan 无线 网络 internet 飞行模式'],
    ['wifi', 'WLAN', 'wifi wlan 无线 热点 连接 网络'],
    ['ethernet', '以太网', '网线 网络 ip dns dhcp'],
    ['vpn', 'VPN', '虚拟专用网 代理 工作网络'],
    ['hotspot', '移动热点', '共享网络 热点 wifi'],
    ['proxy', '代理', '代理服务器 网络地址'],
    ['personalization', '个性化', '背景 颜色 主题 锁屏 字体 外观 壁纸'],
    ['background', '背景', '壁纸 桌面 图片 主题'],
    ['colors', '颜色', '强调色 主题色 深色 模式'],
    ['theme', '主题', '强调色 深色 桌面主题'],
    ['lockscreen', '锁屏界面', '锁定 壁纸 锁屏 状态'],
    ['taskbar', '任务栏', '自动隐藏 任务视图按钮 任务管理器 居中'],
    ['fonts', '字体', '字体 segoe 雅黑'],
    ['apps', '应用', '安装 卸载 默认应用 可选功能'],
    ['installedApps', '已安装的应用', '应用 程序 卸载 重置'],
    ['defaultApps', '默认应用', 'txt 图片 浏览器 文件关联'],
    ['optionalApps', '可选功能', '语言 功能 组件 安装'],
    ['accounts', '帐户', '用户 账户 头像 电子邮件 登录'],
    ['yourInfo', '你的信息', '账户名称 头像 颜色 个人资料'],
    ['emailAccounts', '电子邮件和帐户', '邮件 同步 microsoft 账户'],
    ['signin', '登录选项', 'pin 密码 hello 无密码 账户安全'],
    ['time', '时间和语言', '日期 时间 语言 区域 时钟'],
    ['dateTime', '日期和时间', '时钟 时区 24小时 自动同步'],
    ['language', '语言和区域', '显示语言 国家 地区 格式'],
    ['extraClocks', '附加时钟', '时区 东京 伦敦 纽约'],
    ['gaming', '游戏', 'game bar 游戏模式 xbox 捕获'],
    ['captures', '捕获', '截图 录制 游戏 保存位置'],
    ['accessibility', '辅助功能', '讲述人 放大镜 对比度 文本 键盘 鼠标'],
    ['vision', '视觉', '文本大小 对比度 讲述人 动画'],
    ['hearing', '听觉', '实时字幕 音频警报 声音'],
    ['interaction', '交互', '粘滞键 鼠标键 键盘'],
    ['keyboard', '键盘', '粘滞键 筛选键 重复延迟 光标'],
    ['privacy', '隐私和安全性', '安全 位置 相机 麦克风 诊断 权限'],
    ['security', 'Windows 安全中心', ' defender 杀毒 实时保护 扫描 威胁'],
    ['searchPrivacy', '搜索权限', '安全搜索 历史记录 清除搜索'],
    ['diagnostics', '诊断和反馈', '诊断数据 广告 id 反馈'],
    ['update', 'Windows 更新', '更新 检查 重启 补丁'],
    ['windowsUpdate', 'Windows 更新', '检查更新 历史记录 暂停'],
    ['delivery', '传递优化', '下载 上传 更新 带宽'],
    ['updateOptions', '高级选项', '更新历史 重启通知 其他 microsoft 更新']
  ].map(([page, title, keywords]) => ({ page, title, keywords }));
  const SETTINGS_PARENT = {};
  ['display', 'sound', 'notification', 'power', 'storage', 'multitask', 'remote', 'about'].forEach(p => { SETTINGS_PARENT[p] = 'system'; });
  ['bluetooth', 'devices', 'printers'].forEach(p => { SETTINGS_PARENT[p] = 'bluetooth'; });
  ['wifi', 'ethernet', 'vpn', 'hotspot', 'proxy'].forEach(p => { SETTINGS_PARENT[p] = 'network'; });
  ['background', 'colors', 'theme', 'lockscreen', 'taskbar', 'fonts'].forEach(p => { SETTINGS_PARENT[p] = 'personalization'; });
  ['installedApps', 'defaultApps', 'optionalApps', 'appAdvanced'].forEach(p => { SETTINGS_PARENT[p] = 'apps'; });
  ['yourInfo', 'emailAccounts', 'signin'].forEach(p => { SETTINGS_PARENT[p] = 'accounts'; });
  ['dateTime', 'language', 'extraClocks'].forEach(p => { SETTINGS_PARENT[p] = 'time'; });
  ['captures'].forEach(p => { SETTINGS_PARENT[p] = 'gaming'; });
  ['vision', 'hearing', 'interaction', 'keyboard'].forEach(p => { SETTINGS_PARENT[p] = 'accessibility'; });
  ['security', 'searchPrivacy', 'diagnostics'].forEach(p => { SETTINGS_PARENT[p] = 'privacy'; });
  ['windowsUpdate', 'delivery', 'updateOptions'].forEach(p => { SETTINGS_PARENT[p] = 'update'; });

  function openSettings(page) {
    closeAll();
    const existing = WM.list().find(w => w.appId === 'settings' && !w.closing);
    if (!existing) return WM.openApp('settings', { page: page || 'system' });
    WM.focus(existing);
    if (!page) return existing;
    const root = existing.el;
    const parent = SETTINGS_PARENT[page] || page;
    const nav = root.querySelector(`.set-nav-item[data-id="${parent}"]`);
    if (nav) nav.click();
    setTimeout(() => {
      if (!WM.get(existing.id)) return;
      const target = root.querySelector(`[data-go="${page}"]`);
      if (target) target.click();
      else if (parent === page && nav) nav.click();
      else WM.openApp('settings', { page });
    }, 30);
    return existing;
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
  function toast(title, body, options) {
    const host = $('#toast-host');
    const opts = options || {};
    const silent = readSettings().dnd === true;
    if (!silent) {
      const t = el(`<div class="toast"><div class="t">${esc(title)}</div><div class="b">${esc(body || '')}</div></div>`);
      host.appendChild(t);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 3600);
    }
    // 清除通知的确认提示不应再次进入通知中心。
    if (opts.record !== false && title !== '通知' && Array.isArray(NOTIFS)) {
      NOTIFS.unshift({ id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, app: title, icon: 'bell', time: '刚刚', title, body: String(body || ''), toast: true });
      NOTIFS = NOTIFS.slice(0, 40);
      saveNotifs();
      if ($('#notif .nc-shell-list')) renderNotifications();
    }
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
          subEl.classList.toggle('on-lock', lockShown());
          document.body.appendChild(subEl);
          const r = row.getBoundingClientRect(), b = subEl.getBoundingClientRect();
          subEl.style.left = Math.min(innerWidth - b.width - 6, r.right + 2) + 'px';
          subEl.style.top = Math.min(innerHeight - b.height - 6, r.top - 4) + 'px';
        });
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
    ctxEl.classList.toggle('on-lock', lockShown());
    document.body.appendChild(ctxEl);
    const b = ctxEl.getBoundingClientRect();
    ctxEl.style.left = Math.max(6, Math.min(x, innerWidth - b.width - 6)) + 'px';
    ctxEl.style.top = Math.max(6, Math.min(y, innerHeight - b.height - 6)) + 'px';
  }
  document.addEventListener('pointerdown', e => { if (ctxEl && !ctxEl.contains(e.target) && !(subEl && subEl.contains(e.target))) closeCtx(); }, true);
  document.addEventListener('contextmenu', e => {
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
  /* 快捷设置 / 通知中心 / 隐藏图标菜单：右边缘对齐任务栏右端 */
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
    if (open && taskViewOpen) closeTaskView();
    if (open && id === 'start') clearStartSearch();
    if (open && id === 'notif') { NOTIFS = readStore('shellNotifications', NOTIFS); renderNotifications(); renderCalendar(); }
    if (open && id === 'widgets') renderWidgetTodos();
    if (open && id === 'quick') syncShellSettings();
    if (id === 'start' && open) setTimeout(() => { const i = $('#start .st-search input'); if (i && $('#start').dataset.view === 'home') i.focus(); }, 60);
  }

  /* ---------------- 任务视图与虚拟桌面 ----------------
     窗口仍由 WM 统一创建；外壳仅记录窗口所属桌面并控制可见性。 */
  const desks = Array.isArray(shellState.desktops) && shellState.desktops.length
    ? shellState.desktops.filter(d => d && d.id).slice(0, 8).map((d, i) => ({ id: String(d.id), name: String(d.name || `桌面 ${i + 1}`).slice(0, 24) }))
    : [{ id: 'd1', name: '桌面 1' }];
  let activeDesk = desks.some(d => d.id === shellState.activeDesktop) ? shellState.activeDesktop : desks[0].id;
  const winDesk = new Map();
  let taskViewOpen = false;
  let deskSeq = Math.max(1, ...desks.map(d => +String(d.id).replace(/\D/g, '') || 0)) + 1;

  function deskOf(w) {
    if (!winDesk.has(w.id)) winDesk.set(w.id, activeDesk);
    return winDesk.get(w.id);
  }
  function saveDesks() {
    saveShell({ desktops: desks, activeDesktop: activeDesk });
  }
  function syncDeskVisibility() {
    WM.list().forEach(w => {
      const hidden = !taskViewOpen && deskOf(w) !== activeDesk;
      w.el.classList.toggle('vd-hidden', hidden);
    });
  }
  function onWindowsChanged() {
    WM.list().forEach(w => { if (!winDesk.has(w.id)) winDesk.set(w.id, activeDesk); });
    syncDeskVisibility();
  }
  function revealWindowDesktop(w) {
    if (!w) return;
    const id = deskOf(w);
    if (id !== activeDesk && desks.some(d => d.id === id)) {
      activeDesk = id; saveDesks(); syncDeskVisibility(); renderDock();
    }
    w.el.classList.remove('vd-hidden');
  }
  function closeTaskView() {
    if (!taskViewOpen) return;
    taskViewOpen = false;
    const host = $('#taskview');
    host.classList.remove('open');
    host.innerHTML = '';
    syncDeskVisibility();
  }
  function windowCard(w) {
    const a = APP[w.appId] || { name: w.title || w.appId, icon: 'apps' };
    return `<div class="tv-win-card ${w.minimized ? 'min' : ''}" data-tv-win="${esc(w.id)}" role="button" tabindex="0">
      <button class="tv-win-close" data-tv-close="${esc(w.id)}" data-tip="关闭">${Icon.glyph('close')}</button>
      <div class="tv-win-preview">${Icon.app(w.icon || a.icon)}<span>${esc(w.title || a.name)}</span></div>
      <div class="tv-win-name">${Icon.app(w.icon || a.icon)}<span>${esc(w.title || a.name)}</span></div>
    </div>`;
  }
  function renderTaskView() {
    const host = $('#taskview');
    const current = WM.list().filter(w => deskOf(w) === activeDesk);
    host.innerHTML = `<div class="tv-virtual-bar">
        <div class="tv-desktop-list">${desks.map(d => {
          const count = WM.list().filter(w => deskOf(w) === d.id).length;
          return `<div class="tv-desktop ${d.id === activeDesk ? 'active' : ''}">
            ${desks.length > 1 ? `<button class="tv-desk-close" data-tv-del="${esc(d.id)}" data-tip="关闭桌面并转移窗口" aria-label="关闭${esc(d.name)}">${Icon.glyph('close')}</button>` : ''}
            <button class="tv-desktop-main" data-tv-desk="${esc(d.id)}" data-tip="单击切换，双击重命名${esc(d.name)}">
              <span class="tv-desktop-screen">${Icon.glyph('apps')}<i>${count}</i></span><span>${esc(d.name)}</span></button></div>`;
        }).join('')}</div>
        <button class="tv-new-desktop" data-tv-new title="新建桌面">${Icon.glyph('plus')}<span>新建桌面</span></button>
      </div>
      <div class="tv-windows">${current.length ? current.map(windowCard).join('') : '<div class="tv-empty">当前桌面没有打开的窗口</div>'}</div>
      <div class="tv-hint">点击窗口切换 · Ctrl + Win + ←/→ 切换桌面 · Esc 退出</div>`;
  }
  function openTaskView() {
    if (lockShown()) return;
    closeAll(); closeCtx();
    taskViewOpen = true;
    WM.list().forEach(w => w.el.classList.remove('vd-hidden'));
    $('#taskview').classList.add('open');
    renderTaskView();
  }
  function toggleTaskView(force) {
    const next = force === undefined ? !taskViewOpen : !!force;
    if (next) openTaskView(); else closeTaskView();
  }
  function switchDesktop(id, fromTaskView) {
    if (!desks.some(d => d.id === id)) return;
    activeDesk = id;
    saveDesks();
    if (fromTaskView) { closeTaskView(); }
    syncDeskVisibility();
    renderDock();
    const next = WM.list().filter(w => deskOf(w) === id && !w.minimized).sort((a, b) => (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0))[0];
    if (next) WM.focus(next);
    if (taskViewOpen) renderTaskView();
  }
  function createDesktop() {
    if (desks.length >= 8) { toast('虚拟桌面', '最多可创建 8 个桌面。'); return; }
    const d = { id: 'd' + Date.now().toString(36) + deskSeq++, name: `桌面 ${desks.length + 1}` };
    desks.push(d); activeDesk = d.id; saveDesks(); closeTaskView(); syncDeskVisibility(); renderDock();
    toast('虚拟桌面', `已创建并切换到“${d.name}”。`);
  }
  function removeDesktop(id) {
    if (desks.length <= 1) { toast('虚拟桌面', '至少保留一个桌面。'); return; }
    const index = desks.findIndex(d => d.id === id);
    if (index < 0) return;
    const target = desks[index - 1] || desks[index + 1];
    WM.list().forEach(w => { if (deskOf(w) === id) winDesk.set(w.id, target.id); });
    desks.splice(index, 1);
    if (activeDesk === id) activeDesk = target.id;
    saveDesks(); syncDeskVisibility(); renderTaskView(); renderDock();
    toast('虚拟桌面', `已关闭该桌面，窗口已移至“${target.name}”。`);
  }
  function renameDesktop(id) {
    const d = desks.find(x => x.id === id);
    if (!d) return;
    closeCtx();
    const mask = el(`<div class="shell-dialog-mask" role="dialog" aria-modal="true" aria-label="重命名桌面">
      <div class="shell-dialog"><div class="title">重命名桌面</div>
        <input class="textbox" maxlength="24" aria-label="桌面名称" value="${esc(d.name)}">
        <div class="actions"><button class="btn" data-cancel>取消</button><button class="btn accent" data-ok>重命名</button></div>
      </div></div>`);
    document.body.appendChild(mask);
    const input = mask.querySelector('input');
    const done = save => {
      const name = input.value.trim();
      if (save && name) { d.name = name.slice(0, 24); saveDesks(); renderTaskView(); }
      mask.remove();
    };
    mask.addEventListener('click', e => {
      if (e.target === mask || e.target.closest('[data-cancel]')) done(false);
      if (e.target.closest('[data-ok]')) done(true);
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    setTimeout(() => { input.focus(); input.select(); }, 30);
  }
  function initTaskView() {
    WM.onChange(onWindowsChanged);
    const host = $('#taskview');
    host.addEventListener('click', e => {
      const close = e.target.closest('[data-tv-close]');
      if (close) {
        e.stopPropagation();
        const w = WM.get(close.dataset.tvClose);
        if (w) WM.close(w);
        setTimeout(renderTaskView, 160);
        return;
      }
      const delDesk = e.target.closest('[data-tv-del]');
      if (delDesk) { e.stopPropagation(); removeDesktop(delDesk.dataset.tvDel); return; }
      const d = e.target.closest('[data-tv-desk]');
      if (d) { switchDesktop(d.dataset.tvDesk, true); return; }
      if (e.target.closest('[data-tv-new]')) { createDesktop(); return; }
      const card = e.target.closest('[data-tv-win]');
      if (card) {
        const w = WM.get(card.dataset.tvWin);
        if (w) { closeTaskView(); revealWindowDesktop(w); WM.focus(w); }
        return;
      }
      if (e.target === host || e.target.classList.contains('tv-windows')) closeTaskView();
    });
    host.addEventListener('dblclick', e => {
      const d = e.target.closest('[data-tv-desk]');
      if (d) renameDesktop(d.dataset.tvDesk);
    });
    host.addEventListener('keydown', e => {
      const card = e.target.closest('[data-tv-win]');
      if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); card.click(); }
    });
    saveDesks();
  }

  /* ---------------- 系统托盘（位于任务栏右段） ---------------- */
  const OVERFLOW = [
    ['security', 'Windows 安全中心', 'lock'],
    ['drive', '安全删除硬件', 'drive'],
    ['user', '输入指示', 'user'],
    ['globe', '位置', 'globe']
  ];
  const trayState = {
    ime: shellState.ime === '英' ? '英' : '中',
    oneDrive: Object.assign({ paused: false, lastSync: '刚刚' }, shellState.oneDrive || {})
  };
  function saveTray() {
    saveShell({ ime: trayState.ime, oneDrive: trayState.oneDrive });
  }
  function setIme(value, notify) {
    trayState.ime = value === '英' ? '英' : '中';
    saveTray();
    document.querySelectorAll('#tray-ime, .lk-cbtn[data-act="ime"]').forEach(b => { b.textContent = trayState.ime; });
    $('#tray-ime')?.setAttribute('aria-label', trayState.ime === '中' ? '中文输入法，点击切换到英文' : '英文输入法，点击切换到中文');
    if (notify) toast('输入法', trayState.ime === '中' ? '已切换到中文（简体）· 微软拼音' : '已切换到英文（美国）');
  }
  function renderTrayStatus() {
    const s = readSettings();
    const qs = $('#tray-qs');
    if (qs) {
      const wifiIcon = s.airplane ? 'airplane' : s.wifiOn === false ? 'globe' : 'wifi';
      const volIcon = s.mute || !s.volume ? 'volume-mute' : 'volume';
      qs.innerHTML = `${Icon.glyph(wifiIcon)}${Icon.glyph(volIcon)}${Icon.glyph('battery')}`;
      qs.dataset.tip = s.airplane ? '飞行模式已开启' : s.wifiOn === false ? 'WLAN 已关闭' : (s.wifiNetwork || '网络、音量与电池');
      qs.setAttribute('aria-label', '快捷设置');
    }
    const od = $('#tray-onedrive');
    if (od) {
      od.classList.toggle('paused', !!trayState.oneDrive.paused);
      od.dataset.tip = trayState.oneDrive.paused ? 'OneDrive 同步已暂停' : 'OneDrive · 所有文件已同步';
    }
    setIme(trayState.ime, false);
  }
  function showOneDrive(x, y) {
    const od = trayState.oneDrive;
    contextMenu(x, y, [
      { icon: 'cloud', label: od.paused ? 'OneDrive 同步已暂停' : `OneDrive · ${od.lastSync || '已是最新'}` , dis: true },
      { icon: 'folder', label: '打开 OneDrive 文件夹', act: () => openApp('explorer', { path: ['OneDrive'] }) },
      { icon: 'refresh', label: od.paused ? '恢复同步' : '立即同步', act: () => {
        if (od.paused) od.paused = false;
        od.lastSync = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        saveTray(); renderTrayStatus();
        toast('OneDrive', '已检查本地虚拟 OneDrive 文件夹；未连接真实云端账户。');
      } },
      { icon: 'clock', label: od.paused ? '继续同步' : '暂停同步 2 小时', act: () => {
        od.paused = !od.paused;
        saveTray(); renderTrayStatus();
        toast('OneDrive', od.paused ? '同步状态已暂停（仅保存演示状态）。' : '已恢复同步状态。');
      } },
      { sep: true },
      { icon: 'settings', label: 'OneDrive 账户设置', act: () => openSettings('emailAccounts') }
    ]);
  }
  function initTray() {
    const t = $('#dock-tray');
    $('#tray-widgets').innerHTML = `${Icon.app('weather')}<span>22°C</span>`;
    t.innerHTML = `
      <button class="tray-btn" id="tray-overflow-btn" data-tip="显示隐藏的图标" aria-label="显示隐藏的图标">${Icon.glyph('chevron-up')}</button>
      <button class="tray-btn" id="tray-onedrive" data-tip="OneDrive" aria-label="OneDrive">${Icon.app('onedrive')}</button>
      <button class="tray-btn" id="tray-qs" data-fly="quick" data-tip="网络、音量与电池" aria-label="快捷设置"></button>
      <button class="tray-btn" id="tray-ime" data-tip="输入法" aria-label="输入法">中</button>
      <button class="tray-btn" id="tray-clock" data-fly="notif" data-tip="通知中心"><span class="time"></span><span class="date"></span></button>
      <button class="tray-btn" id="tray-desktop" data-tip="显示桌面" aria-label="显示桌面"></button>`;

    $('#tray-widgets').addEventListener('click', () => toggle('widgets'));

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
      if (e.target.closest('#tray-ime')) { setIme(trayState.ime === '中' ? '英' : '中', true); return; }
      if (e.target.closest('#tray-onedrive')) {
        const r = e.target.closest('#tray-onedrive').getBoundingClientRect();
        closeAll(); showOneDrive(Math.max(8, r.right - 230), r.top - 190); return;
      }
      if (e.target.closest('#tray-desktop')) { closeAll(); WM.minimizeAll(); return; }
    });
    t.addEventListener('contextmenu', e => {
      const od = e.target.closest('#tray-onedrive');
      if (od) { e.preventDefault(); e.stopPropagation(); showOneDrive(e.clientX, e.clientY); return; }
      if (!e.target.closest('#tray-clock')) return;
      e.preventDefault();
      contextMenu(e.clientX, e.clientY, [
        { icon: 'clock', label: '调整日期和时间', act: () => openSettings('dateTime') },
        { icon: 'bell', label: '通知设置', act: () => openSettings('notification') },
        { icon: 'settings', label: '任务栏设置', act: () => openSettings('taskbar') }
      ]);
    });

    const ov = $('#tray-overflow');
    ov.innerHTML = OVERFLOW.map(([id, tipText, ic]) => `<button class="tray-btn" data-o="${id}" data-tip="${tipText}" aria-label="${tipText}">${Icon.glyph(ic)}</button>`).join('');
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-o]');
      if (!b) return;
      const k = b.dataset.o;
      closeAll();
      if (k === 'security') openSettings('security');
      else if (k === 'drive') toast('安全删除硬件', '没有可安全删除的存储设备。');
      else if (k === 'user') openSettings('language');
      else if (k === 'globe') {
        const s = readSettings();
        contextMenu(Math.max(8, b.getBoundingClientRect().left - 150), b.getBoundingClientRect().top - 116, [
          { icon: 'globe', label: `定位服务：${s.locationAccess === false ? '关' : '开'}`, act: () => patchSettings({ locationAccess: s.locationAccess === false }, 'locationAccess') },
          { icon: 'settings', label: '隐私和安全性设置', act: () => openSettings('privacy') }
        ]);
      }
    });

    tickClock();
    renderTrayStatus();
    setInterval(tickClock, 1000);
  }

  function tickClock() {
    const d = new Date();
    const s = readSettings();
    const hour = s.timeFormat === '12 小时' ? ((d.getHours() + 11) % 12 + 1) : d.getHours();
    const t = $('#tray-clock .time'), dt = $('#tray-clock .date');
    if (t) t.textContent = `${p2(hour)}:${p2(d.getMinutes())}${s.timeFormat === '12 小时' ? (d.getHours() < 12 ? ' AM' : ' PM') : ''}`;
    if (dt) dt.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]}`;
  }

  /* ---------------- 锁屏 / 登录 / 睡眠 / 关机 / 重启（Windows 11 官方流程） ----------------
     lock ──点击/按键──▶ 桌面（无密码）
     sleep ──唤醒──▶ lock
     shutdown ──▶ off ──开机──▶ boot ──▶ lock
     restart ──▶ boot ──▶ lock
     -------------------------------------------------------------------------- */
  const LK = {
    state: 'desktop', timer: null, clock: null, pending: 'shutdown', pendingText: '正在关机',
    narr: readSettings().narrator === true,
    zoom: shellState.lockZoom === true,
    kbd: shellState.lockKeyboard === true,
    mode: '无密码', kbdBuffer: ''
  };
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
      const account = readSettings(), name = account.accountName || USER;
      L.querySelector('.lk-name').textContent = name;
      const avatar = L.querySelector('.lk-user .avatar');
      avatar.textContent = name.trim()[0] || 'J';
      avatar.style.background = account.avatarColor || '#0078d4';
      L.querySelector('.lk-netname').textContent = account.wifiNetwork || (account.wifiOn === false ? 'WLAN 已关闭' : '网络');
      L.querySelector('.lk-net').hidden = true;
      lkSyncEase();
      setTimeout(() => { const b = L.querySelector('[data-act="signin"]'); if (b) b.focus(); }, 60);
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
    /* 按需求不设置密码：单击登录按钮、用户头像或锁屏任意位置即可进入桌面 */
    lkSet('desktop');
  }

  function lkRenderNet() {
    const box = lk().querySelector('.lk-net');
    const s = readSettings();
    const current = s.wifiNetwork || '';
    box.innerHTML = `<h4>网络 · ${s.wifiOn === false ? 'WLAN 已关闭' : '选择可用网络'}</h4>
      <div class="lk-net-item" data-net-action="wifi">${Icon.glyph(s.wifiOn === false ? 'globe' : 'wifi')}<span>WLAN</span><span class="st">${s.airplane ? '飞行模式' : s.wifiOn === false ? '关' : '开'}</span></div>` +
      (s.wifiOn === false || s.airplane ? '' : NETS.map(n =>
        `<button class="lk-net-item" data-net="${esc(n)}">${Icon.glyph('wifi')}<span>${esc(n)}</span>${n === current ? '<span class="st">已连接</span>' : ''}</button>`).join('')) +
      `<div class="lk-net-item" data-net-action="settings">${Icon.glyph('settings')}<span>网络和 Internet 设置</span></div>`;
  }

  function lkSyncEase() {
    const L = lk();
    L.querySelector('.lk-signin').classList.toggle('zoom', LK.zoom);
    L.querySelector('.lk-kbd').hidden = !LK.kbd;
    L.querySelector('.lk-narr').hidden = !LK.narr;
    if (LK.narr && !L.querySelector('.lk-narr').textContent) L.querySelector('.lk-narr').textContent = '讲述人：已开启。按登录按钮即可进入桌面。';
  }
  function lkPersistEase() {
    saveShell({ lockZoom: LK.zoom, lockKeyboard: LK.kbd });
    if (LK.narr !== readSettings().narrator) patchSettings({ narrator: LK.narr }, 'narrator');
  }

  function lkAct(act, btn) {
    const L = lk();
    if (act === 'signin') { lkSignIn(); return; }
    if (act === 'opts') {
      const r = btn.getBoundingClientRect();
      contextMenu(r.left, r.bottom + 4, [
        { icon: 'check', label: '无密码登录（已启用）', dis: true },
        { icon: 'user', label: `账户：${readSettings().accountName || USER}`, dis: true },
        { icon: 'accessibility', label: `讲述人${LK.narr ? '（已开启）' : '（已关闭）'}`, act: () => { LK.narr = !LK.narr; lkSyncEase(); lkPersistEase(); } }
      ]);
      return;
    }
    if (act === 'ease') {
      const r = btn.getBoundingClientRect();
      contextMenu(Math.max(8, r.left - 150), r.top - 164, [
        { icon: 'mic', label: `讲述人${LK.narr ? ' ✓' : ''}`, act: () => { LK.narr = !LK.narr; lkSyncEase(); lkPersistEase(); } },
        { icon: 'zoom-in', label: `放大镜（登录区缩放）${LK.zoom ? ' ✓' : ''}`, act: () => { LK.zoom = !LK.zoom; lkSyncEase(); lkPersistEase(); } },
        { icon: 'grid', label: `屏幕键盘${LK.kbd ? ' ✓' : ''}`, act: () => { LK.kbd = !LK.kbd; lkSyncEase(); lkPersistEase(); } },
        { icon: 'settings', label: '辅助功能设置', act: () => { lkSet('desktop'); openSettings('accessibility'); } }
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
    if (act === 'ime') { setIme(trayState.ime === '中' ? '英' : '中', false); return; }
  }

  function lkKey(k) {
    /* 无密码账户不需要输入；屏幕键盘提供真实按键反馈，Enter/清空可登录或清除演示缓冲。 */
    if (k === '清空') { LK.kbdBuffer = ''; return; }
    if (k === '⌫') { LK.kbdBuffer = LK.kbdBuffer.slice(0, -1); return; }
    if (k === '登录' || k === 'Enter') { lkSignIn(); return; }
    LK.kbdBuffer = (LK.kbdBuffer + k).slice(-32);
    const out = lk().querySelector('.lk-kbd-buffer');
    if (out) out.textContent = LK.kbdBuffer ? `已输入 ${'•'.repeat(Math.min(LK.kbdBuffer.length, 12))}（无需密码，点击登录）` : '无密码账户，直接选择登录';
  }

  function initLock() {
    const L = lk();
    const bootLogo = '<div class="lk-winlogo"><i></i><i></i><i></i><i></i></div><div class="lk-dots"><i></i><i></i><i></i></div>';
    const account = readSettings();
    const accountName = account.accountName || USER;
    const keyboardRows = ['1234567890⌫', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map(row =>
      `<div class="lk-kbd-row">${[...row].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>`).join('') +
      `<div class="lk-kbd-row"><button data-k="清空">清空</button><button data-k="中/英">中/英</button><button class="space" data-k="空格">空格</button><button class="primary" data-k="登录">登录</button></div>`;
    L.innerHTML = `
      <div class="lk-screen lk-lock">
        <div class="lk-time"></div><div class="lk-date"></div>
        <div class="lk-hint">${Icon.glyph('chevron-up')}<span>点击或按任意键继续</span></div>
      </div>
      <div class="lk-screen lk-signin">
        <div class="lk-narr" hidden aria-live="polite"></div>
        <div class="lk-user">
          <div class="avatar" style="background:${esc(account.avatarColor || '#0078d4')}">${esc(accountName.trim()[0] || 'J')}</div>
          <div class="lk-name">${esc(accountName)}</div>
          <button class="lk-signin-btn" data-act="signin">${Icon.glyph('user')}<span>登录</span>${Icon.glyph('arrow-right')}</button>
          <button class="lk-opts" data-act="opts">登录选项</button>
        </div>
        <div class="lk-kbd" hidden aria-label="屏幕键盘">
          <div class="lk-kbd-head"><span>屏幕键盘</span><span class="lk-kbd-buffer">无密码账户，直接选择登录</span></div>
          ${keyboardRows}
        </div>
        <div class="lk-net" hidden></div>
        <div class="lk-corner bl">
          <button class="lk-cbtn" data-act="net" data-tip="网络" aria-label="网络">${Icon.glyph('wifi')}<span class="lk-netname">${esc(account.wifiNetwork || '网络')}</span></button>
          <button class="lk-cbtn" data-act="ime" data-tip="输入法" aria-label="输入法">${trayState.ime}</button>
        </div>
        <div class="lk-corner br">
          <button class="lk-cbtn" data-act="ease" data-tip="轻松使用">${Icon.glyph('accessibility')}</button>
          <button class="lk-cbtn" data-act="power" data-tip="电源">${Icon.glyph('power')}</button>
        </div>
      </div>
      <div class="lk-screen lk-sleep"></div>
      <div class="lk-screen lk-shutdown">${bootLogo}<div class="lk-text"></div></div>
      <div class="lk-screen lk-boot">${bootLogo}<div class="lk-text"></div></div>
      <div class="lk-screen lk-off"></div>`;

    L.addEventListener('click', e => {
      if (LK.state === 'lock') { lkSignIn(); return; }
      if (LK.state === 'sleep') { lkSet('lock'); return; }
      if (LK.state === 'off') { LK.pending = 'boot'; lkSet('boot'); return; }
      if (LK.state !== 'signin') return;
      // 忽略来自已隐藏锁屏层的迟到/补发事件，避免一次触摸穿过两个状态。
      if (!e.target.closest('.lk-signin')) return;
      /* 点击用户区域或空白处直接登录；网络、电源和辅助功能按钮保持原行为 */
      if (!e.target.closest('.lk-corner, .lk-net, .lk-kbd, .lk-opts, [data-act]')) { lkSignIn(); return; }
      const netAction = e.target.closest('[data-net-action]');
      if (netAction) {
        if (netAction.dataset.netAction === 'wifi') {
          const s = readSettings();
          patchSettings({ wifiOn: s.wifiOn === false, airplane: false }, 'wifiOn');
          lkRenderNet();
        } else {
          L.querySelector('.lk-net').hidden = true;
          lkSet('desktop');
          openSettings('wifi');
        }
        return;
      }
      const net = e.target.closest('[data-net]');
      if (net) {
        patchSettings({ wifiNetwork: net.dataset.net, wifiOn: true, airplane: false }, 'wifiNetwork');
        L.querySelector('.lk-netname').textContent = net.dataset.net;
        L.querySelector('.lk-net').hidden = true;
        toast('WLAN', `已连接到“${net.dataset.net}”（模拟网络状态）。`);
        return;
      }
      const b = e.target.closest('[data-act]');
      if (b) { lkAct(b.dataset.act, b); return; }
      const k = e.target.closest('[data-k]');
      if (k) {
        if (k.dataset.k === '中/英') setIme(trayState.ime === '中' ? '英' : '中', false);
        else if (k.dataset.k === '空格') lkKey(' ');
        else lkKey(k.dataset.k);
      }
    });
    L.addEventListener('keydown', e => { if (e.key === 'Enter' && LK.state === 'signin' && !e.target.closest('.lk-corner')) lkSignIn(); });
    L.addEventListener('focusin', e => {
      if (!LK.narr) return;
      const t = e.target.closest('button');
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
      if (LK.state === 'lock') lkSignIn();
      else if (LK.state === 'sleep') lkSet('lock');
      else if (LK.state === 'off') { LK.pending = 'boot'; lkSet('boot'); }
    }, true);

    lkSet('desktop');   // 页面启动由进入流程（启动动画 → OOBE）接管；手动锁定仍显示锁屏
  }

  /* ---------------- 进入流程：启动动画 + OOBE 开箱设置 ----------------
     参考 windows11-pro.onrender.com 的 BootScreen / OobeSetup：
     boot（2×2 彩色徽标 + 三点脉冲，可跳过）→ 7 步 OOBE → 桌面 */
  const OOBE_STEPS = ['welcome', 'region', 'keyboard', 'account', 'privacy', 'final'];
  const OOBE_REGIONS = ['中国', '美国', '英国', '加拿大', '澳大利亚', '德国', '法国', '日本', '其他'];
  const OOBE_KEYBOARDS = ['美式英语 (US)', '英式英语 (UK)', '加拿大法语', '德语', '法语', '日语', '其他'];
  const OOBE_PRIVACY = [
    ['location', 'map-pin', '位置', '允许应用访问你的位置'],
    ['diagnostics', 'activity', '诊断数据', '向 Microsoft 发送诊断数据'],
    ['tailoredExperiences', 'sparkles', '个性化体验', '获取个性化提示和建议'],
    ['ads', 'megaphone', '广告', '允许应用展示个性化广告']
  ];
  let entryActive = false;
  let entryBootOn = null, entryBootTimer = null;
  const entryState = {
    step: 'welcome', region: OOBE_REGIONS[0], keyboard: OOBE_KEYBOARDS[0], username: '',
    privacy: { location: true, diagnostics: true, tailoredExperiences: false, ads: false },
    settingUp: false, progress: 0, timer: null, doneTimer: null, transition: false
  };

  function oobeInner() {
    const st = entryState;
    const back = `<button class="win-btn win-btn-secondary ob-icon-btn" type="button" data-ob="back" aria-label="上一步">${Icon.glyph('chevron-left')}</button>`;
    const next = (disabled) => `<button class="win-btn win-btn-primary ob-icon-btn" type="button" data-ob="next" aria-label="下一步"${disabled ? ' disabled' : ''}>${Icon.glyph('chevron-right')}</button>`;
    if (st.step === 'welcome') {
      return `<div class="ob-logo"><i></i><i></i><i></i><i></i></div>
        <h1 class="ob-title">欢迎使用 Windows 11</h1>
        <p class="ob-sub">让我们开始设置</p>
        <button class="win-btn win-btn-primary win-btn-lg" type="button" data-ob="next">开始</button>`;
    }
    if (st.step === 'region') {
      return `<div class="ob-head">${Icon.glyph('globe')}<h2>选择你的地区</h2></div>
        <div class="ob-list">${OOBE_REGIONS.map(r => `<button class="ob-option ${st.region === r ? 'sel' : ''}" type="button" data-ob-option="region" data-value="${esc(r)}"><span>${esc(r)}</span>${st.region === r ? Icon.glyph('check') : ''}</button>`).join('')}</div>
        <div class="ob-nav">${back}${next(false)}</div>`;
    }
    if (st.step === 'keyboard') {
      return `<div class="ob-head">${Icon.glyph('keyboard')}<h2>键盘布局</h2></div>
        <div class="ob-list">${OOBE_KEYBOARDS.map(k => `<button class="ob-option ${st.keyboard === k ? 'sel' : ''}" type="button" data-ob-option="keyboard" data-value="${esc(k)}"><span>${esc(k)}</span>${st.keyboard === k ? Icon.glyph('check') : ''}</button>`).join('')}</div>
        <div class="ob-nav">${back}${next(false)}</div>`;
    }
    if (st.step === 'account') {
      return `<div class="ob-head">${Icon.glyph('user')}<h2>创建你的账户</h2></div>
        <div class="ob-account"><label class="ob-field-label" for="ob-username">用户名</label><input id="ob-username" class="win-input" type="text" value="${esc(st.username)}" placeholder="输入你的名字" maxlength="24" autocomplete="off" spellcheck="false"></div>
        <div class="ob-nav">${back}${next(!st.username.trim())}</div>`;
    }
    if (st.step === 'privacy') {
      return `<div class="ob-head">${Icon.glyph('shield')}<h2>隐私设置</h2></div>
        <div class="ob-list ob-privacy">${OOBE_PRIVACY.map(([key, ic, title, desc]) => `<div class="ob-row"><div class="ob-row-left">${Icon.glyph(ic)}<div><p class="ob-row-title">${title}</p><p class="ob-row-desc">${desc}</p></div></div><button class="win-toggle ${st.privacy[key] ? 'active' : ''}" type="button" role="switch" aria-checked="${st.privacy[key]}" aria-label="${title}" data-ob-privacy="${key}"></button></div>`).join('')}</div>
        <div class="ob-nav">${back}${next(false)}</div>`;
    }
    if (st.settingUp) {
      return `<div class="ob-final"><div class="ob-loader">${Icon.glyph('refresh')}</div>
        <h2 class="ob-title">正在准备就绪</h2>
        <p class="ob-sub">这不会花费太长时间...</p>
        <div class="ob-progressbar"><i style="width:${Math.round(st.progress)}%"></i></div>
        <p class="ob-pct">${Math.round(st.progress)}%</p></div>`;
    }
    return `<div class="ob-final"><div class="ob-done-icon">${Icon.glyph('check')}</div>
      <h2 class="ob-title">一切就绪！</h2>
      <p class="ob-sub">欢迎，${esc(st.username.trim() || USER)}。你的 Windows 11 体验已准备就绪。</p>
      <button class="win-btn win-btn-primary win-btn-lg" type="button" data-ob="finish">进入桌面</button></div>`;
  }

  function oobeRender(animate = true) {
    const stage = $('#ob-stage'), prog = $('#ob-progress');
    if (!stage) return;
    const st = entryState.step;
    const center = st === 'welcome' || st === 'final';
    const wide = st === 'privacy';
    stage.innerHTML = `<div class="ob-step ${center ? 'ob-center' : ''} ${wide ? 'ob-wide' : ''}${animate ? ' ob-in' : ''}">${oobeInner()}</div>`;
    // 壁纸延迟到“一切就绪！”步骤才真正渲染，避免启动/设置阶段提前闪现。
    if (st === 'final' && !entryState.settingUp) Wallpaper.show();
    const idx = OOBE_STEPS.indexOf(st);
    if (prog) prog.innerHTML = OOBE_STEPS.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('');
    // 仅桌面端自动聚焦输入框；手机端避免自动弹出键盘并导致视口横向偏移
    if (st === 'account' && innerWidth > 680) setTimeout(() => {
      const inp = $('#ob-username');
      if (!inp) return;
      inp.focus({ preventScroll: true });
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (_) {}
    }, 80);
  }

  function oobeGo(dir) {
    if (entryState.transition || entryState.settingUp) return;
    const i = OOBE_STEPS.indexOf(entryState.step), ni = i + dir;
    if (ni < 0 || ni >= OOBE_STEPS.length) return;
    if (entryState.step === 'account' && dir > 0 && !entryState.username.trim()) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    entryState.transition = true;
    const cur = $('#ob-stage .ob-step');
    if (cur) cur.classList.add('ob-out');
    setTimeout(() => {
      if (!entryActive) return;
      entryState.step = OOBE_STEPS[ni];
      entryState.transition = false;
      oobeRender(true);
    }, 260);
  }

  function oobeSelect(kind, value) {
    entryState[kind] = value;
    document.querySelectorAll(`#ob-stage [data-ob-option="${kind}"]`).forEach(b => {
      const on = b.dataset.value === value;
      b.classList.toggle('sel', on);
      const chk = b.querySelector('svg');
      if (on && !chk) b.insertAdjacentHTML('beforeend', Icon.glyph('check'));
      if (!on && chk) chk.remove();
    });
  }

  function oobeTogglePrivacy(key) {
    entryState.privacy[key] = !entryState.privacy[key];
    const b = document.querySelector(`#ob-stage [data-ob-privacy="${key}"]`);
    if (!b) return;
    b.classList.toggle('active', entryState.privacy[key]);
    b.setAttribute('aria-checked', String(entryState.privacy[key]));
  }

  function oobeFinish() {
    if (entryState.settingUp) return;
    entryState.settingUp = true;
    entryState.progress = 0;
    oobeRender(false);
    clearInterval(entryState.timer); clearTimeout(entryState.doneTimer);
    entryState.timer = setInterval(() => {
      const p = entryState.progress + Math.random() * 16 + 6;
      if (p >= 100) {
        clearInterval(entryState.timer); entryState.timer = null;
        entryState.progress = 100;
        const bar = $('#ob-stage .ob-progressbar > i'), pct = $('#ob-stage .ob-pct');
        if (bar) bar.style.width = '100%';
        if (pct) pct.textContent = '100%';
        entryState.doneTimer = setTimeout(oobeComplete, 500);
      } else {
        entryState.progress = p;
        const bar = $('#ob-stage .ob-progressbar > i'), pct = $('#ob-stage .ob-pct');
        if (bar) bar.style.width = Math.round(p) + '%';
        if (pct) pct.textContent = Math.round(p) + '%';
      }
    }, 300);
  }

  function oobeComplete() {
    if (!entryActive) return;
    const name = (entryState.username.trim() || USER).slice(0, 24);
    patchSettings({ accountName: name }, 'accountName');
    saveShell({ oobe: { completed: true, region: entryState.region, keyboard: entryState.keyboard, privacy: entryState.privacy, completedAt: Date.now() } });
    syncAccountShell();
    const host = $('#entry'), oobe = $('#entry-oobe');
    if (oobe) oobe.classList.add('leaving');
    setTimeout(() => {
      entryActive = false;
      clearInterval(entryState.timer); clearTimeout(entryState.doneTimer);
      if (host) host.innerHTML = '';
      Wallpaper.show();
      document.body.classList.remove('locked');
      lkSet('desktop');
      toast('Windows 11', `欢迎回来，${name}。`);
    }, 450);
  }

  function initEntry() {
    const host = $('#entry');
    if (!host) { Wallpaper.show(); return; }
    const account = readSettings();
    clearTimeout(entryBootOn); clearTimeout(entryBootTimer);
    clearInterval(entryState.timer); clearTimeout(entryState.doneTimer);
    Object.assign(entryState, {
      step: 'welcome', region: OOBE_REGIONS[0], keyboard: OOBE_KEYBOARDS[0],
      username: account.accountName || USER,
      privacy: { location: true, diagnostics: true, tailoredExperiences: false, ads: false },
      settingUp: false, progress: 0, timer: null, doneTimer: null, transition: false
    });
    entryActive = true;
    document.body.classList.add('locked');
    host.innerHTML = `
      <div class="entry-boot" id="entry-boot">
        <div class="eb-logo"><i></i><i></i><i></i><i></i></div>
        <div class="eb-dots"><i></i><i></i><i></i></div>
        <button class="eb-skip" type="button">点击跳过</button>
      </div>
      <div class="entry-oobe" id="entry-oobe" hidden>
        <div class="ob-glow ob-glow-a"></div>
        <div class="ob-glow ob-glow-b"></div>
        <div class="ob-stage" id="ob-stage"></div>
        <div class="ob-progress" id="ob-progress"></div>
      </div>`;
    const boot = $('#entry-boot');
    const finishBoot = () => {
      if (!entryActive || !boot || boot.classList.contains('leaving')) return;
      clearTimeout(entryBootOn); clearTimeout(entryBootTimer);
      boot.classList.add('leaving');
      setTimeout(() => {
        if (!entryActive) return;
        boot.hidden = true;
        const oobe = $('#entry-oobe');
        if (oobe) {
          oobe.hidden = false;
          requestAnimationFrame(() => oobe.classList.add('show'));
        }
        oobeRender(true);
      }, 600);
    };
    entryBootOn = setTimeout(() => boot.classList.add('on'), 200);
    entryBootTimer = setTimeout(finishBoot, 3500);
    boot.querySelector('.eb-skip').addEventListener('click', finishBoot);

    const stage = $('#ob-stage');
    stage.addEventListener('click', e => {
      if (entryState.transition || entryState.settingUp) return;
      const opt = e.target.closest('[data-ob-option]');
      if (opt) { oobeSelect(opt.dataset.obOption, opt.dataset.value); return; }
      const priv = e.target.closest('[data-ob-privacy]');
      if (priv) { oobeTogglePrivacy(priv.dataset.obPrivacy); return; }
      const act = e.target.closest('[data-ob]');
      if (!act || act.disabled) return;
      if (act.dataset.ob === 'next') oobeGo(1);
      else if (act.dataset.ob === 'back') oobeGo(-1);
      else if (act.dataset.ob === 'finish') oobeFinish();
    });
    stage.addEventListener('input', e => {
      if (!e.target || e.target.id !== 'ob-username') return;
      entryState.username = e.target.value;
      const btn = stage.querySelector('[data-ob="next"]');
      if (btn) btn.disabled = !entryState.username.trim();
    });
  }

  /* ---------------- 底部任务栏 ---------------- */
  function saveDockPins() { saveShell({ dockPinned: DOCK_PINNED }); }
  function renderDock() {
    const host = $('#dock-items');
    const wins = WM.list();
    const order = [...DOCK_PINNED];
    wins.forEach(w => { if (!order.includes(w.appId)) order.push(w.appId); });
    const active = WM.active();
    const apps = order.map(id => {
      const a = APP[id] || (id === 'win11html' ? { icon: 'html', name: 'windows11.html' } : { icon: 'folder', name: id });
      const list = wins.filter(w => w.appId === id);
      const currentList = list.filter(w => deskOf(w) === activeDesk);
      const isActive = active && active.appId === id && deskOf(active) === activeDesk;
      return `<button class="dk-btn ${list.length ? 'running' : ''} ${isActive ? 'active' : ''}" data-app="${id}" data-tip="${esc(a.name)}${list.length > currentList.length ? '（其他桌面）' : ''}" aria-label="${esc(a.name)}">${Icon.app(a.icon)}<span class="ind"></span></button>`;
    }).join('');
    host.innerHTML = `<button class="dk-btn dk-start" data-act="start" data-tip="开始">${Icon.app('windows-color')}</button><button class="dk-btn dk-search" data-act="search" data-tip="搜索">${Icon.glyph('search')}</button><button class="dk-btn dk-taskview" data-act="taskview" data-tip="任务视图">${Icon.glyph('taskview')}</button><span class="dk-sep"></span>${apps}`;
    if ($('#start').classList.contains('open')) host.querySelector('[data-act="start"]').classList.add('open');
  }

  function initDock() {
    $('#dock-items').addEventListener('click', e => {
      const appBtn = e.target.closest('[data-app]');
      if (appBtn) {
        const id = appBtn.dataset.app;
        const own = WM.list().filter(w => w.appId === id && deskOf(w) === activeDesk);
        if (!own.length) {
          const other = WM.list().find(w => w.appId === id);
          if (other) { revealWindowDesktop(other); WM.focus(other); }
          else openApp(id);
          return;
        }
        if (!WM.toggleByApp(id)) openApp(id);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'start') toggle('start');
      else if (act.dataset.act === 'taskview') toggleTaskView();
      else if (act.dataset.act === 'search') {
        toggle('start');
        setTimeout(() => { const i = $('#start .st-search input'); if (i) { i.focus(); i.select(); } }, 80);
      }
    });
    $('#dock-items').addEventListener('contextmenu', e => {
      const b = e.target.closest('[data-app]');
      if (!b) return;
      const id = b.dataset.app, a = APP[id] || { name: id };
      const list = WM.list().filter(w => w.appId === id);
      const pinned = DOCK_PINNED.includes(id);
      const otherDesks = desks.length > 1 && list.length ? [{ sep: true }, ...desks.filter(d => d.id !== activeDesk).map(d => ({
        icon: 'taskview', label: `移到“${d.name}”`, act: () => list.forEach(w => { winDesk.set(w.id, d.id); w.el.classList.add('min'); w.minimized = true; })
      }))] : [];
      contextMenu(e.clientX, e.clientY, [
        { icon: 'folder', label: a.name, act: () => openApp(id) },
        { sep: true },
        { icon: 'pin', label: pinned ? '从任务栏取消固定' : '固定到任务栏', act: () => { const i = DOCK_PINNED.indexOf(id); if (i >= 0) DOCK_PINNED.splice(i, 1); else DOCK_PINNED.push(id); saveDockPins(); renderDock(); toast('任务栏', pinned ? `已取消固定${a.name}。` : `已固定${a.name}。`); } },
        ...otherDesks,
        { icon: 'close', label: '关闭所有窗口', dis: !list.length, act: () => list.forEach(w => WM.close(w)) }
      ]);
    });
    $('#dock').addEventListener('contextmenu', e => {
      if (e.target.closest('.dk-btn, #dock-tray')) return;
      contextMenu(e.clientX, e.clientY, [
        { icon: 'list', label: '任务管理器', act: () => openApp('taskmgr') },
        { sep: true },
        { icon: 'settings', label: '任务栏设置', act: () => WM.openApp('settings', { page: 'taskbar' }) }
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
  }
  function clearStartSearch() {
    const s = $('#start');
    s.querySelectorAll('.st-search input').forEach(i => { i.value = ''; });
    setStartView('home');
  }

  function initStart() {
    const s = $('#start');
    s.innerHTML = `
      <div class="st-view" data-view="home">
        <div class="st-search">${Icon.glyph('search')}<input placeholder="搜索应用、文件和设置"></div>
        <div class="st-home-body">
          <div class="st-head"><h3>已固定</h3><button class="st-link" data-all="1">所有应用${Icon.glyph('chevron-right')}</button></div>
          <div class="st-grid"></div>
          <div class="st-head"><h3>推荐的项目</h3><button class="st-link" data-more="1">更多${Icon.glyph('chevron-right')}</button></div>
          <div class="st-rec"></div>
        </div>
        <div class="st-footer">
          <div class="st-user" data-user="1" data-tip="帐户设置" role="button" tabindex="0"><div class="avatar">J</div><span>${USER}</span></div>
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
    let searchSeq = 0;
    inputs.forEach(inp => inp.addEventListener('input', () => {
      const q = inp.value.trim();
      inputs.forEach(o => { if (o !== inp) o.value = inp.value; });
      if (!q) { searchSeq++; clearStartSearch(); return; }
      setStartView('results');
      renderSearch(q, ++searchSeq);
    }));
    inputs.forEach(inp => inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = s.querySelector('.st-view[data-view="results"] [data-result]');
        if (first) first.click();
        else toast('搜索', '没有可打开的最佳匹配。');
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        if (inp.value) { inputs.forEach(o => { o.value = ''; }); clearStartSearch(); }
        else toggle('start');
      } else if (e.key === 'ArrowDown') {
        const first = s.querySelector('.st-view[data-view="results"] [data-result]');
        if (first) { e.preventDefault(); first.focus(); }
      }
    }));

    function savePins() { saveShell({ startPinned: START_PINNED }); }
    function renderPins() {
      const grid = s.querySelector('.st-grid');
      grid.innerHTML = START_PINNED.length ? START_PINNED.map(id => APP[id]).filter(Boolean).map(a =>
        `<div class="st-pin" data-open="${a.id}" data-tip="${esc(a.name)}" role="button" tabindex="0">${Icon.app(a.icon)}<span>${esc(a.name)}</span></div>`).join('')
        : '<div class="st-empty" style="grid-column:1/-1">尚未固定应用。可在“所有应用”中右键固定。</div>';
    }
    function renderRecommended() {
      const rec = s.querySelector('.st-rec');
      const visible = RECOMMENDED.map((r, i) => ({ r, i })).filter(x => !START_REC_HIDDEN.has(String(x.i))).slice(0, 6);
      rec.innerHTML = visible.length ? visible.map(({ r, i }) => `<div class="st-rec-item" data-rec="${i}" role="button" tabindex="0">${Icon.app(r.icon)}<div class="tx"><div class="t">${esc(r.name)}</div><div class="s">${esc(r.sub)}</div></div></div>`).join('')
        : '<div class="st-empty">没有推荐项目。右键推荐项可重新显示。</div>';
    }
    function pinMenu(id, x, y) {
      const a = APP[id];
      if (!a) return;
      const pinned = START_PINNED.includes(id), docked = DOCK_PINNED.includes(id);
      contextMenu(x, y, [
        { icon: 'folder', label: '打开', act: () => { closeAll(); openApp(id); } },
        { sep: true },
        { icon: 'pin', label: pinned ? '从“开始”取消固定' : '固定到“开始”', act: () => {
          const i = START_PINNED.indexOf(id);
          if (i >= 0) START_PINNED.splice(i, 1); else START_PINNED.push(id);
          savePins(); renderPins(); toast('开始', pinned ? `已取消固定${a.name}。` : `已固定${a.name}。`);
        } },
        { icon: 'apps', label: docked ? '从任务栏取消固定' : '固定到任务栏', act: () => {
          const i = DOCK_PINNED.indexOf(id);
          if (i >= 0) DOCK_PINNED.splice(i, 1); else DOCK_PINNED.push(id);
          saveDockPins(); renderDock();
        } },
        { icon: 'settings', label: '应用设置', dis: id !== 'settings', act: () => openSettings('apps') }
      ]);
    }
    function recMenu(i, x, y) {
      const r = RECOMMENDED[i];
      if (!r) return;
      contextMenu(x, y, [
        { icon: 'folder', label: '打开', act: () => { closeAll(); r.open(); } },
        { icon: 'search', label: '在文件资源管理器中显示', act: () => { closeAll(); openApp('explorer', { path: r.path }); } },
        { sep: true },
        { icon: 'close', label: '从推荐中删除', act: () => { START_REC_HIDDEN.add(String(i)); saveShell({ recommendedDismissed: [...START_REC_HIDDEN] }); renderRecommended(); } }
      ]);
    }

    s.addEventListener('click', e => {
      const setting = e.target.closest('[data-setting]');
      if (setting) { openSettings(setting.dataset.setting); return; }
      const pin = e.target.closest('[data-open]');
      if (pin) { closeAll(); openApp(pin.dataset.open); return; }
      const file = e.target.closest('[data-file]');
      if (file) { closeAll(); FSUtil.openEntry(file.dataset.path.split('|'), file.dataset.file); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) { closeAll(); RECOMMENDED[+rec.dataset.rec].open(); return; }
      if (e.target.closest('[data-all]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-back]')) { clearStartSearch(); return; }
      if (e.target.closest('[data-more]')) { fillAll(); setStartView('all'); return; }
      if (e.target.closest('[data-user]')) {
        const r = e.target.closest('[data-user]').getBoundingClientRect();
        contextMenu(r.left + 8, r.top - 132, [
          { icon: 'user', label: readSettings().accountName || USER, dis: true },
          { icon: 'settings', label: '帐户设置', act: () => openSettings('yourInfo') },
          { icon: 'lock', label: '锁定', act: lock },
          { icon: 'signout', label: '注销（返回锁屏）', act: lock }
        ]);
        return;
      }
      if (e.target.closest('[data-power]')) {
        const r = e.target.closest('[data-power]').getBoundingClientRect();
        contextMenu(r.left - 120, r.top - 166, [
          { icon: 'lock', label: '锁定', act: lock },
          { icon: 'sleep', label: '睡眠', act: sleep },
          { icon: 'power', label: '关机', act: shutdown },
          { icon: 'refresh', label: '重启', act: restart }
        ]);
      }
    });
    s.addEventListener('keydown', e => {
      const item = e.target.closest('[role="button"][data-open], [role="button"][data-rec], [data-user]');
      if (item && (e.key === 'Enter' || e.key === ' ') && e.target === item) { e.preventDefault(); item.click(); }
    });
    s.addEventListener('contextmenu', e => {
      const app = e.target.closest('[data-open]');
      if (app) { e.preventDefault(); e.stopPropagation(); pinMenu(app.dataset.open, e.clientX, e.clientY); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) { e.preventDefault(); e.stopPropagation(); recMenu(+rec.dataset.rec, e.clientX, e.clientY); }
    });

    function renderSearch(q, seq) {
      setTimeout(() => {
        if (seq !== searchSeq || !s.classList.contains('open')) return;
        const lq = q.toLocaleLowerCase('zh-CN');
        const words = lq.split(/\s+/).filter(Boolean);
        const match = text => words.every(word => String(text || '').toLocaleLowerCase('zh-CN').includes(word));
        const hits = APPS.filter(a => match(`${a.name} ${a.id}`)).map(a => Object.assign(a, {
          rank: a.name.toLocaleLowerCase('zh-CN') === lq ? 0 : a.name.toLocaleLowerCase('zh-CN').startsWith(lq) ? 1 : 2
        })).sort((a, b) => a.rank - b.rank).slice(0, 8);
        const settings = SETTINGS_INDEX.filter(x => match(`${x.title} ${x.keywords}`)).map(x => Object.assign({}, x, {
          rank: x.title === q || x.page.toLocaleLowerCase() === lq ? 0 : x.title.includes(q) ? 1 : 2
        })).sort((a, b) => a.rank - b.rank).slice(0, 8);
        const files = FSUtil.allFiles().filter(x => match(`${x.name} ${x.path.join(' ')}`)).slice(0, 6);
        const bestApp = hits[0], bestSetting = settings[0], bestFile = files[0];
        let best = null;
        if (bestSetting && /设置|显示|声音|通知|电源|蓝牙|网络|wifi|个性化|账户|帐户|时间|语言|游戏|辅助|隐私|更新|任务栏|背景|颜色|字体|存储|关于|代理|热点|vpn|ip/i.test(q)) best = { type: 'setting', value: bestSetting };
        else if (bestApp) best = { type: 'app', value: bestApp };
        else if (bestSetting) best = { type: 'setting', value: bestSetting };
        else if (bestFile) best = { type: 'file', value: bestFile };
        const parts = [];
        if (best) {
          const b = best.value;
          const icon = best.type === 'app' ? b.icon : best.type === 'setting' ? 'settings' : 'doc';
          const name = best.type === 'file' ? b.name : b.title || b.name;
          const sub = best.type === 'app' ? '应用' : best.type === 'setting' ? `设置 · ${b.title}` : b.path.slice(0, -1).join('\\');
          const attr = best.type === 'app' ? `data-open="${b.id}"` : best.type === 'setting' ? `data-setting="${b.page}"` : `data-file="${esc(b.name)}" data-path="${esc(b.path.join('|'))}"`;
          parts.push(`<div class="st-all-letter">最佳匹配</div><div class="st-all-item st-best" data-result ${attr} tabindex="0">${best.type === 'app' ? Icon.app(icon) : Icon.glyph(icon)}<div><div>${esc(name)}</div><div class="sub">${esc(sub)}</div></div><span class="st-result-tag">打开</span></div>`);
        }
        if (hits.length) parts.push(`<div class="st-all-letter">应用</div>` + hits.map(a => `<div class="st-all-item" data-result data-open="${a.id}" tabindex="0">${Icon.app(a.icon)}<div><div>${esc(a.name)}</div><div class="sub">应用${START_PINNED.includes(a.id) ? ' · 已固定' : ''}</div></div></div>`).join(''));
        if (settings.length) parts.push(`<div class="st-all-letter">设置</div>` + settings.map(x => `<div class="st-all-item" data-result data-setting="${x.page}" tabindex="0">${Icon.glyph('settings')}<div><div>${esc(x.title)}</div><div class="sub">设置 · ${esc(SETTINGS_PARENT[x.page] || x.page)}</div></div></div>`).join(''));
        if (files.length) parts.push(`<div class="st-all-letter">文件</div>` + files.map(x => `<div class="st-all-item" data-result data-file="${esc(x.name)}" data-path="${esc(x.path.join('|'))}" tabindex="0">${Icon.app(x.node.kind === 'img' ? 'img' : x.node.kind === 'txt' ? 'txt' : x.node.kind === 'zip' ? 'zip' : 'doc')}<div><div>${esc(x.name)}</div><div class="sub">${esc(x.path.slice(0, -1).join('\\'))}</div></div></div>`).join(''));
        if (!parts.length) parts.push(`<div class="st-empty">未找到与“${esc(q)}”匹配的应用、文件或设置。<br><span class="sub">可尝试“蓝牙”“亮度”“任务栏”“账户”等关键词。</span></div>`);
        s.querySelector('.st-results').innerHTML = parts.join('');
      }, 90);
    }

    function fillAll() {
      const sorted = [...APPS].sort((a, b) => (a.key || a.name[0]).localeCompare(b.key || b.name[0]) || a.name.localeCompare(b.name, 'zh-CN'));
      const groups = {};
      sorted.forEach(a => { const L = a.key || a.name[0].toUpperCase(); (groups[L] = groups[L] || []).push(a); });
      s.querySelector('.st-all-list').innerHTML = Object.keys(groups).map(L =>
        `<div class="st-all-letter">${L}</div>` + groups[L].map(a => `<div class="st-all-item" data-open="${a.id}" data-context-app="${a.id}" tabindex="0">${Icon.app(a.icon)}<span>${esc(a.name)}</span>${START_PINNED.includes(a.id) ? `<span class="st-pin-mark" data-tip="已固定到开始">${Icon.glyph('pin')}</span>` : ''}</div>`).join('')
      ).join('');
      s.querySelectorAll('.st-all-item[data-open]').forEach(row => row.addEventListener('contextmenu', e => {
        e.preventDefault(); e.stopPropagation(); pinMenu(row.dataset.open, e.clientX, e.clientY);
      }));
    }

    renderPins();
    renderRecommended();
    syncAccountShell();
    fillAll();
    document.addEventListener('shell-refresh-start', renderRecommended);
  }

  function syncAccountShell() {
    const s = readSettings(), name = s.accountName || USER, initial = name.trim()[0] || 'J';
    document.querySelectorAll('.st-user > span, .lk-name').forEach(n => { n.textContent = name; });
    document.querySelectorAll('.st-user .avatar, .lk-user .avatar').forEach(a => {
      a.textContent = initial;
      a.style.background = s.avatarColor || '#0078d4';
    });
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

  const QUICK_TILES = [
    { id: 'wifi', label: 'WLAN', icon: 'wifi', key: 'wifiOn', fallback: true, page: 'wifi' },
    { id: 'bt', label: '蓝牙', icon: 'bluetooth', key: 'btOn', fallback: false, page: 'bluetooth' },
    { id: 'air', label: '飞行模式', icon: 'airplane', key: 'airplane', fallback: false },
    { id: 'eco', label: '节电模式', icon: 'leaf', key: 'eco', fallback: false },
    { id: 'night', label: '夜间模式', icon: 'moon', key: 'night', fallback: false },
    { id: 'acc', label: '讲述人', icon: 'accessibility', key: 'narrator', fallback: false, page: 'accessibility' }
  ];
  const hiddenQuick = new Set(stateArray(shellState.hiddenQuick, []));
  function saveQuickTiles() { saveShell({ hiddenQuick: [...hiddenQuick] }); }
  function quickSyncRange(r) {
    if (!r) return;
    const min = +r.min || 0, max = +r.max || 100;
    r.style.setProperty('--p', ((+r.value - min) / (max - min) * 100) + '%');
  }
  function syncShellSettings() {
    const s = readSettings();
    const q = $('#quick');
    if (q) {
      QUICK_TILES.forEach(t => {
        const b = q.querySelector(`[data-t="${t.id}"]`);
        if (!b) return;
        const on = s[t.key] === undefined ? t.fallback : !!s[t.key];
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        b.hidden = hiddenQuick.has(t.id);
      });
      const bright = q.querySelector('[data-s="b"]'), vol = q.querySelector('[data-s="v"]');
      if (bright) { bright.value = s.brightness ?? 100; quickSyncRange(bright); }
      if (vol) { vol.value = s.mute ? 0 : (s.volume ?? 62); quickSyncRange(vol); }
      const volIcon = q.querySelector('.qs-slider.volume svg');
      if (volIcon) volIcon.outerHTML = Icon.glyph(s.mute || !s.volume ? 'volume-mute' : 'volume');
    }
    if (window.ShellFx) {
      ShellFx.brightness(s.brightness ?? 100);
      ShellFx.night(!!s.night);
    }
    document.body.classList.toggle('dock-auto', !!s.dockAuto);
    document.body.classList.toggle('no-tv', s.tvBtn === false);
    document.body.classList.toggle('no-transparency', s.transparency === false);
    document.body.classList.toggle('high-contrast-demo', !!s.contrast);
    document.body.classList.toggle('reduce-motion', s.animations === false);
    document.documentElement.style.setProperty('--app-text-scale', (s.textSize || 100) / 100);
    document.documentElement.style.setProperty('--app-display-scale', parseFloat(s.scale || '100%') / 100);
    if (s.uiFont) document.documentElement.style.setProperty('--font', `${s.uiFont}, "Microsoft YaHei UI", system-ui, sans-serif`);
    syncAccountShell();
    renderTrayStatus();
    tickClock();
    if (lockShown() && LK.state === 'signin') {
      LK.narr = !!s.narrator;
      lkSyncEase();
    }
    if (typeof renderNotifications === 'function') renderNotifications();
    if (typeof renderCalendar === 'function') renderCalendar();
  }

  let settingsBridgeTimer = null;
  function bridgeSettingsToApps(detail) {
    const patch = detail && detail.patch;
    if (!patch || detail.source === 'app') { syncShellSettings(); return; }
    const settingsWins = WM.list().filter(w => w.appId === 'settings' && !w.closing);
    settingsWins.forEach(w => {
      Object.entries(patch).forEach(([key, value]) => {
        const applyControl = () => {
          if (!WM.get(w.id)) return;
          const root = w.el;
          const sw = root.querySelector(`[data-sw="${CSS.escape(key)}"]`);
          if (sw && String(sw.getAttribute('aria-checked')) !== String(!!value)) { sw.click(); return; }
          const range = root.querySelector(`[data-rng="${CSS.escape(key)}"]`);
          if (range && +range.value !== +value) {
            range.value = value;
            range.dispatchEvent(new Event('input', { bubbles: true }));
            return;
          }
          const select = root.querySelector(`[data-sel="${CSS.escape(key)}"]`);
          if (select && select.value !== String(value)) {
            select.value = String(value);
            select.dispatchEvent(new Event('change', { bubbles: true }));
            return;
          }
          const text = root.querySelector(`[data-text="${CSS.escape(key)}"]`);
          if (text && document.activeElement !== text && text.value !== String(value ?? '')) {
            text.value = value ?? '';
            text.dispatchEvent(new Event('change', { bubbles: true }));
          }
        };
        applyControl();
        clearTimeout(settingsBridgeTimer);
        settingsBridgeTimer = setTimeout(applyControl, 80);
      });
    });
    syncShellSettings();
  }

  function initQuick() {
    const q = $('#quick');
    q.innerHTML = `
      <div class="qs-grid">${QUICK_TILES.map(t => `<button class="qs-tile" data-t="${t.id}" data-key="${t.key}" aria-pressed="false">${Icon.glyph(t.icon)}<span>${t.label}</span>${t.page ? Icon.glyph('chevron-right').replace('<svg', '<svg class="chev"') : ''}</button>`).join('')}</div>
      <div class="qs-slider brightness">${Icon.glyph('sun')}<input type="range" class="w11" min="20" max="100" value="100" data-s="b" aria-label="亮度"></div>
      <div class="qs-slider volume">${Icon.glyph('volume')}<input type="range" class="w11" min="0" max="100" value="62" data-s="v" aria-label="音量"></div>
      <div class="qs-foot">
        <button class="qs-batt" data-battery="1" data-tip="电源和电池设置">${Icon.glyph('battery')}<span>92%</span></button>
        <span class="sp"></span>
        <button class="qs-icon-btn" data-tip="编辑快捷设置" aria-label="编辑快捷设置" data-edit="1">${Icon.glyph('pencil')}</button>
        <button class="qs-icon-btn" data-tip="所有设置" aria-label="所有设置" data-settings="1">${Icon.glyph('settings')}</button>
      </div>`;
    q.querySelectorAll('input[type=range]').forEach(r => {
      r.addEventListener('input', () => {
        quickSyncRange(r);
        const value = +r.value;
        if (r.dataset.s === 'b') {
          ShellFx.brightness(value);
          patchSettings({ brightness: value }, 'brightness');
        } else {
          const icon = q.querySelector('.qs-slider.volume svg');
          if (icon) icon.outerHTML = Icon.glyph(value === 0 ? 'volume-mute' : 'volume');
          patchSettings(Object.assign({ volume: value }, value > 0 ? { mute: false } : {}), 'volume');
        }
      });
      r.addEventListener('change', () => {
        if (r.dataset.s === 'v' && +r.value > 0 && readSettings().testSound !== false) toast('音量', `主音量已设为 ${r.value}%。`);
      });
    });
    q.addEventListener('click', e => {
      const t = e.target.closest('.qs-tile');
      if (t) {
        if (e.target.closest('.chev') && t.dataset.page) { openSettings(t.dataset.page); return; }
        const def = QUICK_TILES.find(x => x.id === t.dataset.t);
        const next = !t.classList.contains('on');
        const patch = { [def.key]: next };
        if (def.key === 'wifiOn' && next) patch.airplane = false;
        if (def.key === 'airplane' && next) { patch.wifiOn = false; patch.btOn = false; }
        if (def.key === 'airplane' && !next && readSettings().wifiNetwork) patch.wifiOn = true;
        t.classList.toggle('on', next);
        patchSettings(patch, def.key);
        return;
      }
      if (e.target.closest('[data-battery]')) { openSettings('power'); return; }
      if (e.target.closest('[data-settings]')) { openSettings('system'); return; }
      if (e.target.closest('[data-edit]')) {
        const r = e.target.closest('[data-edit]').getBoundingClientRect();
        contextMenu(Math.max(8, r.right - 230), Math.max(8, r.top - 290), [
          ...QUICK_TILES.map(t => ({
            icon: hiddenQuick.has(t.id) ? 'plus' : 'check',
            label: `${hiddenQuick.has(t.id) ? '显示' : '隐藏'}${t.label}`,
            act: () => { if (hiddenQuick.has(t.id)) hiddenQuick.delete(t.id); else hiddenQuick.add(t.id); saveQuickTiles(); syncShellSettings(); }
          })),
          { sep: true },
          { icon: 'refresh', label: '恢复默认磁贴', act: () => { hiddenQuick.clear(); saveQuickTiles(); syncShellSettings(); toast('快捷设置', '已恢复默认显示的磁贴。'); } }
        ]);
      }
    });
    syncShellSettings();
  }

  const DEFAULT_NOTIFS = [
    { id: 'n-store', app: 'Microsoft Store', icon: 'store', time: '刚刚', title: '应用更新可用', body: 'Microsoft Store 有 3 个应用可更新。', target: 'store' },
    { id: 'n-security', app: 'Windows 安全中心', icon: 'lock', time: '10 分钟前', title: '设备受到保护', body: '未发现威胁，无需执行任何操作。', setting: 'security' },
    { id: 'n-mail', app: '邮件', icon: 'mail', time: '1 小时前', title: '设计评审邀请', body: '请确认本周四下午的评审会议时间。', target: 'mail' }
  ];
  let NOTIFS = readStore('shellNotifications', null);
  if (!Array.isArray(NOTIFS)) NOTIFS = clone(DEFAULT_NOTIFS);
  let calMonth = new Date();
  let calSelected = readStore('calendarSelected', dayKey(new Date()));
  let calFilter = readStore('shellCalendarFilter', '');
  let notifListObserver = null;
  function saveNotifs() { writeStore('shellNotifications', NOTIFS); }
  function renderNotifications() {
    const host = $('#notif .nc-shell-list');
    if (!host) return;
    host.innerHTML = NOTIFS.map(x => `<div class="nc-card nc-shell-card" data-nid="${esc(x.id)}" tabindex="0" role="button">
      <button class="nc-close" data-del="${esc(x.id)}" aria-label="删除通知" data-tip="删除通知">${Icon.glyph('close')}</button>
      <div class="nc-app">${Icon.app(x.icon || 'bell')}<span>${esc(x.app)}</span><span class="time">${esc(x.time || '刚刚')}</span></div>
      <div class="nc-title">${esc(x.title)}</div><div class="nc-body">${esc(x.body)}</div></div>`).join('');
    updateNotifEmpty();
    const dnd = $('#notif [data-dnd]');
    if (dnd) {
      const on = readSettings().dnd === true;
      dnd.classList.toggle('on', on);
      dnd.setAttribute('aria-pressed', String(on));
      dnd.dataset.tip = on ? '关闭请勿打扰' : '开启请勿打扰';
    }
  }
  function updateNotifEmpty() {
    const list = $('#notif .nc-list');
    const empty = $('#notif .nc-empty');
    if (!list || !empty) return;
    const appCards = list.querySelectorAll('.app-nc').length;
    empty.hidden = NOTIFS.length > 0 || appCards > 0;
  }
  function renderCalendar() {
    const n = $('#notif');
    if (!n || !n.querySelector('.cal-days')) return;
    const y = calMonth.getFullYear(), m = calMonth.getMonth(), now = new Date();
    n.querySelector('.cal-head .m').textContent = `${y}年${m + 1}月`;
    const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate(), prevDim = new Date(y, m, 0).getDate();
    const events = readStore('calendarEvents', {}) || {};
    const wd = ['日', '一', '二', '三', '四', '五', '六'];
    let html = wd.map(w => `<div class="wd">${w}</div>`).join('');
    for (let i = first - 1; i >= 0; i--) {
      const d = new Date(y, m - 1, prevDim - i);
      html += `<div class="d out" data-date="${dayKey(d)}">${prevDim - i}</div>`;
    }
    for (let d = 1; d <= dim; d++) {
      const date = new Date(y, m, d), key = dayKey(date);
      const isToday = key === dayKey(now), selected = key === calSelected;
      const count = (events[key] || []).length;
      html += `<button class="d ${isToday ? 'today' : ''} ${selected ? 'sel' : ''} ${count ? 'has-events' : ''}" data-d="${d}" data-date="${key}" aria-label="${key}${count ? `，${count} 个日程` : ''}">${d}${count ? '<i></i>' : ''}</button>`;
    }
    const rest = (7 - ((first + dim) % 7)) % 7;
    for (let i = 1; i <= rest; i++) {
      const date = new Date(y, m + 1, i);
      html += `<div class="d out" data-date="${dayKey(date)}">${i}</div>`;
    }
    n.querySelector('.cal-days').innerHTML = html;
    const selectedDate = (() => { const [sy, sm, sd] = calSelected.split('-').map(Number); return new Date(sy, sm - 1, sd); })();
    n.querySelector('.cal-foot .lbl').textContent = `${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日，${['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][selectedDate.getDay()]}`;
    const eventHost = n.querySelector('.cal-events');
    if (eventHost) {
      const list = (events[calSelected] || []).slice().sort((a, b) => String(a.t).localeCompare(String(b.t)));
      eventHost.innerHTML = `<div class="cal-events-head"><span>${list.length ? '当天日程' : '当天没有日程'}</span><button data-cal-add title="在日历应用中添加">${Icon.glyph('plus')}</button></div>` +
        list.slice(0, 4).map(e => `<button class="cal-event" data-open-calendar="1"><span>${esc(e.t || '')}</span><b>${esc(e.title)}</b></button>`).join('');
    }
  }
  function initNotif() {
    const n = $('#notif');
    n.innerHTML = `<div class="nc-head"><span>通知</span><div><button class="nc-head-btn" data-dnd data-tip="请勿打扰" aria-label="请勿打扰">${Icon.glyph('moon')}</button><button class="nc-head-btn" data-clear-all data-tip="清除所有通知" aria-label="清除所有通知">${Icon.glyph('trash')}</button></div></div>
      <div class="nc-list"><div class="nc-shell-list"></div><div class="nc-empty">没有新通知</div></div>
      <div class="cal">
        <div class="cal-head"><span class="m"></span><span class="sp"></span>
          <button class="cal-nav" data-today title="回到今天">今天</button>
          <button class="cal-nav" data-m="-1" data-tip="上个月" aria-label="上个月">${Icon.glyph('chevron-up')}</button>
          <button class="cal-nav" data-m="1" data-tip="下个月" aria-label="下个月">${Icon.glyph('chevron-down')}</button>
        </div>
        <div class="cal-days"></div>
        <div class="cal-events"></div>
        <div class="cal-foot"><span class="lbl"></span><button class="cal-focus">${Icon.glyph('clock')}<span>专注时段</span></button></div>
      </div>`;
    const list = n.querySelector('.nc-list');
    if (notifListObserver) notifListObserver.disconnect();
    notifListObserver = new MutationObserver(updateNotifEmpty);
    notifListObserver.observe(list, { childList: true, subtree: false });
    n.addEventListener('click', e => {
      if (e.target.closest('[data-clear-all]')) {
        clearAllUserNotifications();
        return;
      }
      if (e.target.closest('[data-dnd]')) {
        const next = readSettings().dnd !== true;
        patchSettings({ dnd: next }, 'dnd');
        toast('通知', next ? '已开启请勿打扰；通知仍会保留在通知中心。' : '已关闭请勿打扰。');
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        NOTIFS = NOTIFS.filter(x => String(x.id) !== del.dataset.del);
        saveNotifs(); renderNotifications();
        return;
      }
      const card = e.target.closest('.nc-shell-card');
      if (card) {
        const x = NOTIFS.find(v => String(v.id) === card.dataset.nid);
        closeAll();
        if (!x) return;
        if (x.setting) openSettings(x.setting);
        else if (x.target) openApp(x.target);
        else toast(x.app || '通知', `${x.title}\n${x.body}`);
        return;
      }
      if (e.target.closest('[data-open-calendar]') || e.target.closest('[data-cal-add]')) {
        writeStore('calendarSelected', calSelected);
        const [y, m] = calSelected.split('-').map(Number);
        writeStore('calendarMonth', `${y}-${p2(m)}`);
        closeAll(); openApp('calendar'); return;
      }
      const nav = e.target.closest('[data-m]');
      if (nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + (+nav.dataset.m), 1); renderCalendar(); return; }
      if (e.target.closest('[data-today]')) { calMonth = new Date(); calSelected = dayKey(new Date()); renderCalendar(); return; }
      const d = e.target.closest('.d:not(.out)');
      if (d) {
        calSelected = d.dataset.date;
        writeStore('calendarSelected', calSelected);
        const [y, m] = calSelected.split('-').map(Number);
        calMonth = new Date(y, m - 1, 1);
        renderCalendar();
        return;
      }
      if (e.target.closest('.cal-focus')) { closeAll(); openApp('clock', { page: 'focus' }); }
    });
    n.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.nc-shell-card')) { e.preventDefault(); e.target.click(); }
    });
    renderNotifications();
    renderCalendar();
  }

  function clearAllUserNotifications() {
    NOTIFS = [];
    saveNotifs();
    /* 每张应用卡片都有独立删除闭包，逐个点击可同步更新 apps.js 内部数组，
       比只改 localStorage 更可靠；按从后向前删除避免节点失效。 */
    const appCards = [...document.querySelectorAll('.nc-list > .app-nc')];
    for (let i = appCards.length - 1; i >= 0; i--) appCards[i].querySelector('.nc-close')?.click();
    writeStore('appNotifications', []);
    renderNotifications();
    toast('通知', '已清除通知中心的全部通知。');
  }

  /* ---------------- 小组件 ---------------- */
  const NEWS = [
    { title: '深色界面设计为何更受欢迎', source: '设计观察 · 2 小时前', tone: 'linear-gradient(135deg,#4cc2ff,#7b5cff)', query: '深色界面设计 最佳实践' },
    { title: 'Windows 11 视觉体系解析', source: '科技 · 5 小时前', tone: 'linear-gradient(135deg,#ff8fc0,#c30052)', query: 'Windows 11 Fluent Design 视觉体系' },
    { title: '如何让桌面更干净高效', source: '效率 · 昨天', tone: 'linear-gradient(135deg,#5ae0a0,#038387)', query: 'Windows 11 桌面整理 效率技巧' }
  ];
  let newsIndex = readStore('shellNewsIndex', 0);
  function todoTasks() {
    const tasks = readStore('todoTasks', null);
    return Array.isArray(tasks) ? tasks : [];
  }
  function renderWidgetTodos() {
    const host = $('#widgets .wg-todos');
    if (!host) return;
    const tasks = todoTasks().filter(t => !t.done).slice(0, 4);
    host.innerHTML = tasks.length ? tasks.map(t => `<label class="wg-todo"><input type="checkbox" data-todo-id="${+t.id}" aria-label="完成：${esc(t.title)}"><span>${esc(t.title)}</span></label>`).join('')
      : '<div class="wg-empty">所有任务都已完成，或还没有任务。</div>';
    const done = $('#widgets .wg-done-count');
    const all = todoTasks();
    if (done) done.textContent = `${all.filter(t => t.done).length}/${all.length} 已完成`;
  }
  function renderNews() {
    const host = $('#widgets .wg-news');
    if (!host) return;
    const rotated = NEWS.map((_, i) => NEWS[(i + newsIndex) % NEWS.length]);
    host.innerHTML = rotated.map(n => `<button class="wg-news-item" data-news="${esc(n.query)}"><div class="wg-thumb" style="background:${n.tone}">${Icon.glyph('search')}</div><div><div class="t">${esc(n.title)}</div><div class="s">${esc(n.source)}</div></div></button>`).join('');
  }
  function initWidgets() {
    const w = $('#widgets');
    w.innerHTML = `
      <div class="wg-card wg-weather-card" data-open-weather="1" role="button" tabindex="0"><div class="wg-title">天气 <span class="wg-demo">演示</span></div>
        <div class="wg-weather">${Icon.app('weather')}<div><div class="wg-temp">22°C</div><div class="wg-sub">晴转多云 · 体感 21°C · 湿度 46%</div></div></div>
        <div class="wg-foot">点击打开天气应用</div>
      </div>
      <div class="wg-card"><div class="wg-title">Microsoft To Do <span class="wg-done-count"></span></div>
        <div class="wg-todos"></div>
        <div class="wg-add-todo"><input data-new-todo placeholder="添加任务并按 Enter" aria-label="添加小组件任务"><button data-add-todo aria-label="添加任务">${Icon.glyph('plus')}</button></div>
        <button class="btn" data-open="todo" style="margin-top:8px">打开 To Do</button>
      </div>
      <div class="wg-card"><div class="wg-title">资讯 <button class="wg-refresh" data-news-refresh title="更换一组摘要">${Icon.glyph('refresh')}</button></div>
        <div class="wg-news"></div>
        <div class="wg-foot">摘要为本地演示；点击可在浏览器中搜索。</div>
      </div>`;
    renderWidgetTodos();
    renderNews();
    const addTodo = () => {
      const input = w.querySelector('[data-new-todo]');
      const title = input.value.trim();
      if (!title) { input.focus(); return; }
      const tasks = todoTasks();
      const id = tasks.reduce((m, t) => Math.max(m, +t.id || 0), 0) + 1;
      tasks.unshift({ id, title, star: false, done: false, due: '今天' });
      writeStore('todoTasks', tasks);
      input.value = '';
      renderWidgetTodos();
      toast('Microsoft To Do', `已添加“${title}”。`);
    };
    w.addEventListener('change', e => {
      const box = e.target.closest('[data-todo-id]');
      if (!box) return;
      const tasks = todoTasks(), task = tasks.find(t => +t.id === +box.dataset.todoId);
      if (task) { task.done = box.checked; writeStore('todoTasks', tasks); renderWidgetTodos(); }
    });
    w.addEventListener('click', e => {
      if (e.target.closest('[data-add-todo]')) { addTodo(); return; }
      if (e.target.closest('[data-news-refresh]')) {
        newsIndex = (newsIndex + 1) % NEWS.length;
        writeStore('shellNewsIndex', newsIndex); renderNews(); return;
      }
      const news = e.target.closest('[data-news]');
      if (news) { closeAll(); openApp('edge', { search: news.dataset.news }); return; }
      if (e.target.closest('[data-open-weather]')) { closeAll(); openApp('weather'); return; }
      const o = e.target.closest('[data-open]');
      if (o) { closeAll(); openApp(o.dataset.open); }
    });
    w.addEventListener('keydown', e => {
      if (e.target.matches('[data-new-todo]') && e.key === 'Enter') { e.preventDefault(); addTodo(); }
      if (e.target.matches('[data-open-weather]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
    });
    document.addEventListener('win-app-notification', () => { if ($('#widgets').classList.contains('open')) renderWidgetTodos(); });
  }

  /* ---------------- 桌面图标：系统图标 + 全部应用 + 桌面文件夹内的文件 ---------------- */
  const desk = {
    view: ['large', 'medium', 'small'].includes(shellState.deskView) ? shellState.deskView : 'medium',
    sort: ['default', 'name', 'type', 'date', 'size'].includes(shellState.deskSort) ? shellState.deskSort : 'default',
    showIcons: shellState.showDesktopIcons !== false,
    sel: new Set(), editing: null, clip: null
  };
  let lastTouchLongPress = 0;
  const HIDDEN = new Set(stateArray(shellState.deskHidden, []));      // 已删除的系统 / 应用图标
  const EXTRA = Array.isArray(shellState.deskExtra) ? shellState.deskExtra.filter(x => x && x.id).map(x => ({
    id: String(x.id), name: String(x.name || '快捷方式'), icon: x.icon || 'apps', appId: x.appId || '',
    extra: true, open: () => x.appId ? openApp(x.appId) : toast('快捷方式', '原项目已不可用。')
  })) : [];
  const RENAMES = Object.assign({}, shellState.deskRenames || {});            // 系统 / 应用图标的自定义名称
  let extraSeq = EXTRA.reduce((m, x) => Math.max(m, +String(x.id).replace(/\D/g, '') || 0), 0) + 1;
  function saveDesktopLayout() {
    saveShell({
      deskView: desk.view, deskSort: desk.sort, showDesktopIcons: desk.showIcons,
      deskHidden: [...HIDDEN], deskRenames: RENAMES,
      deskExtra: EXTRA.map(x => ({ id: x.id, name: x.name, icon: x.icon, appId: x.appId }))
    });
  }
  saveDesktopLayout();
  const deskFS = () => FSUtil.userDir().children['桌面'];
  const fileIcon = n => n.type === 'folder' ? 'folder' : ({ txt: 'txt', doc: 'doc', xls: 'doc', img: 'img', zip: 'zip', pdf: 'doc', exe: 'doc' }[n.kind] || 'txt');

  /* 桌面上的 windows11.html：打开后就是 Win11 自己（嵌套桌面），里面还有同一个文件，可无限套娃。
     每层嵌套带递增的 d 参数，保证 iframe 地址与父文档不同，避免浏览器把递归加载当成重复导航而中断。 */
  function openWin11Self() {
    const prev = WM.list().find(w => w.appId === 'win11html');
    if (prev) { WM.focus(prev); return prev; }
    const dm = location.search.match(/[?&]d=(\d+)/);
    const depth = dm ? parseInt(dm[1], 10) || 0 : 0;
    return WM.create({
      appId: 'win11html', title: 'windows11.html', icon: 'html',
      width: Math.min(1000, Math.max(420, innerWidth - 160)),
      height: Math.min(660, Math.max(300, innerHeight - 150)),
      minWidth: 360, minHeight: 240,
      onMount(w, body) {
        body.style.cssText = 'padding:0;overflow:hidden;background:#000';
        const frame = el('<iframe class="win11-embed" title="windows11.html"></iframe>');
        frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#000';
        frame.src = 'index.html?embed=1&d=' + (depth + 1);
        body.appendChild(frame);
        w.meta.frame = frame;
      },
      onClose(w) { const f = w.meta.frame; if (f) f.src = 'about:blank'; }
    });
  }
  window.Apps = window.Apps || {};
  window.Apps.win11html = { create: () => openWin11Self(), single: true };

  function deskItems() {
    const list = [
      { id: 'recycle', name: '回收站', icon: 'recycle', sys: true, open: () => WM.openApp('explorer', { path: ['trash'] }) },
      { id: 'thispc', name: '此电脑', icon: 'thispc', sys: true, open: () => WM.openApp('explorer', { path: ['thispc'] }) },
      { id: 'win11html', name: 'windows11.html', icon: 'html', sys: true, open: openWin11Self }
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
    host.hidden = !desk.showIcons;
    host.innerHTML = items.map(it => `<div class="dicon ${desk.sel.has(it.id) ? 'sel' : ''}" data-id="${esc(it.id)}" role="button" tabindex="0" aria-label="${esc(it.name)}" title="${esc(it.name)}">${Icon.app(it.icon)}<span>${esc(it.name)}</span></div>`).join('');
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
      saveDesktopLayout();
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
    if (it.node) FSUtil.fsChanged();
    saveDesktopLayout();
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
    FSUtil.fsChanged();
    renderDesktop();
    toast('桌面', `已创建“${name}”。`);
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
      const copy = { id: 'x' + extraSeq++, name: src.name + ' - 副本', icon: src.icon, appId: src.id && src.id.startsWith('app:') ? src.id.slice(4) : '', open: src.open, extra: true };
      copy.extra = copy;
      EXTRA.push(copy);
      if (c.mode === 'cut') {
        if (it.extra) EXTRA.splice(EXTRA.indexOf(it.extra), 1); else HIDDEN.add(it.id);
        desk.clip = null;
      }
      desk.sel = new Set([copy.id]);
    }
    FSUtil.fsChanged();
    saveDesktopLayout();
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
    let lastTouchTap = null, touchStart = null, touchOpenedAt = 0, suppressClick = false, lastPointer = 'mouse';
    host.addEventListener('pointerdown', e => {
      lastPointer = e.pointerType || 'mouse';
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      const ic = e.target.closest('.dicon');
      if (!ic || e.target.closest('input, textarea')) return;
      touchStart = { id: e.pointerId, ic, target: e.target, x: e.clientX, y: e.clientY };
      suppressClick = false;
    });
    host.addEventListener('pointerup', e => {
      if (!touchStart || touchStart.id !== e.pointerId) return;
      const start = touchStart;
      touchStart = null;
      const ic = start.ic;
      if (!ic.isConnected || performance.now() - lastTouchLongPress < 700) { lastTouchTap = null; return; }
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 28) { lastTouchTap = null; return; }
      select([ic.dataset.id]);
      const now = performance.now();
      const last = lastTouchTap;
      const repeated = last && last.id === ic.dataset.id && now - last.time <= 650 && Math.hypot(e.clientX - last.x, e.clientY - last.y) <= 44;
      if (repeated) {
        lastTouchTap = null;
        touchOpenedAt = now;
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 500);
        select([ic.dataset.id]);
        const it = deskItems().find(x => x.id === ic.dataset.id);
        if (it) it.open();
      } else {
        lastTouchTap = { id: ic.dataset.id, time: now, x: e.clientX, y: e.clientY };
      }
    });
    host.addEventListener('pointercancel', () => { touchStart = null; });
    host.addEventListener('click', e => {
      if (e.pointerType === 'mouse') suppressClick = false;
      if (!suppressClick || e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      suppressClick = false;
    }, true);
    host.addEventListener('dblclick', e => {
      const ic = e.target.closest('.dicon');
      if (!ic) return;
      // 触摸双击已在 pointerup 打开，忽略浏览器补发的 dblclick。
      if (lastPointer !== 'mouse' && performance.now() - touchOpenedAt < 800) { e.preventDefault(); e.stopImmediatePropagation(); return; }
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
          { label: (desk.view === 'large' ? '✓ ' : '') + '大图标', act: () => { desk.view = 'large'; saveDesktopLayout(); renderDesktop(); } },
          { label: (desk.view === 'medium' ? '✓ ' : '') + '中等图标', act: () => { desk.view = 'medium'; saveDesktopLayout(); renderDesktop(); } },
          { label: (desk.view === 'small' ? '✓ ' : '') + '小图标', act: () => { desk.view = 'small'; saveDesktopLayout(); renderDesktop(); } },
          { sep: true },
          { label: (desk.showIcons ? '✓ ' : '') + '显示桌面图标', act: () => { desk.showIcons = !desk.showIcons; saveDesktopLayout(); renderDesktop(); } }
        ] },
        { icon: 'sort', label: '排序方式', sub: [
          { label: chk('default') + '默认', act: () => { desk.sort = 'default'; saveDesktopLayout(); renderDesktop(); } },
          { label: chk('name') + '名称', act: () => { desk.sort = 'name'; saveDesktopLayout(); renderDesktop(); } },
          { label: chk('type') + '类型', act: () => { desk.sort = 'type'; saveDesktopLayout(); renderDesktop(); } },
          { label: chk('date') + '修改日期', act: () => { desk.sort = 'date'; saveDesktopLayout(); renderDesktop(); } },
          { label: chk('size') + '大小', act: () => { desk.sort = 'size'; saveDesktopLayout(); renderDesktop(); } }
        ] },
        { icon: 'refresh', label: '刷新', act: refresh },
        { sep: true },
        { icon: 'paste', label: '粘贴', dis: !desk.clip, act: deskPaste },
        { icon: 'terminal', label: '在终端中打开', act: () => openApp('terminal', { cwd: DESKTOP_PATH }) },
        { icon: 'plus', label: '新建', sub: [
          { icon: 'folder', label: '文件夹', act: () => deskNew('folder') },
          { icon: 'txt', label: '文本文档', act: () => deskNew('txt') }
        ] },
        { sep: true },
        { icon: 'pc', label: '显示设置', act: () => openSettings('display') },
        { icon: 'image', label: '个性化', act: () => openSettings('background') },
        { sep: true },
        { icon: 'more', label: '显示更多选项', sub: [
          { icon: 'list', label: '任务管理器', act: () => openApp('taskmgr') },
          { icon: 'pc', label: '屏幕分辨率', act: () => openSettings('display') },
          { icon: 'star', label: '恢复默认开始推荐项', act: () => { START_REC_HIDDEN.clear(); saveShell({ recommendedDismissed: [] }); document.dispatchEvent(new CustomEvent('shell-refresh-start')); toast('开始', '已恢复推荐项目。'); } },
          { icon: 'refresh', label: '刷新', act: refresh }
        ] }
      ]);
    });

    renderDesktop();
    document.addEventListener('fs-change', renderDesktop);
  }

  /* ---------------- 触屏（Win11 逻辑）：单击 = 左键选中，双击 = 打开，长按 = 右键菜单 ---------------- */
  function initTouch() {
    const HOLD_MS = 520, MOVE_TOL = 12;
    let timer = null, start = null;

    const isTouch = e => e.pointerType === 'touch' || e.pointerType === 'pen';
    const clear = () => { if (timer) { clearTimeout(timer); timer = null; } start = null; };
    const canLongPress = t => {
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return false;
      if (t.closest('#dock-items [data-app], #tray-clock')) return true;
      if (t.closest('.cap, button, .wtab, .wtab-new, [data-restore], [data-purge]')) return false;
      return !!t.closest('#desktop, .ex-list, .win-titlebar, #dock');
    };
    // 只吞掉长按结束时的那一次 click；下一次新触摸按下时立即解除，不能影响快速连续操作。
    let disposeSwallow = null;
    const swallowNextClick = () => {
      if (disposeSwallow) disposeSwallow();
      const onClick = e => { e.stopPropagation(); e.preventDefault(); if (disposeSwallow) disposeSwallow(); };
      const timer = setTimeout(() => { if (disposeSwallow) disposeSwallow(); }, 900);
      disposeSwallow = () => {
        clearTimeout(timer);
        document.removeEventListener('click', onClick, true);
        disposeSwallow = null;
      };
      document.addEventListener('click', onClick, true);
    };

    document.addEventListener('pointerdown', e => {
      if (disposeSwallow) disposeSwallow();
      if (!isTouch(e) || lockShown() || !canLongPress(e.target)) return;
      clear();
      start = { x: e.clientX, y: e.clientY, target: e.target };
      timer = setTimeout(() => {
        timer = null;
        const t = document.elementFromPoint(start.x, start.y) || start.target;
        // 移动到按钮或不支持上下文菜单的区域时不发菜单。
        if (!canLongPress(t)) return;
        if (t.closest('.dicon')) lastTouchLongPress = performance.now();
        swallowNextClick();
        if (navigator.vibrate) navigator.vibrate(10);
        t.dispatchEvent(new MouseEvent('contextmenu', {
          bubbles: true, cancelable: true, view: window,
          clientX: start.x, clientY: start.y, button: 2, buttons: 2
        }));
      }, HOLD_MS);
    }, true);
    document.addEventListener('pointermove', e => {
      if (start && isTouch(e) && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOL) clear();
    }, true);
    document.addEventListener('pointerup', clear, true);
    document.addEventListener('pointercancel', clear, true);

    /* 触控兼容兜底：个别移动浏览器在 pointerdown 重绘、轻微移动或节点被替换后
       不发送 click。仅在“有效 click 没有到达原控件”时补一次，避免重复触发。 */
    const ACTIVATOR = 'button, a[href], input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], [role="button"], [role="switch"], [role="checkbox"], [role="tab"], [data-act], [data-go], [data-nav], [data-open], [data-setting], [data-sw], [data-cmd], [data-a], [data-m], [data-fly], [data-t], [data-l], [data-page], [data-tab], [data-item], [data-link], [data-res], [data-bm], [data-open-mark], [data-open-hist], [data-get], [data-check], [data-star], [data-del], [data-edit-task], [data-fav], [data-tool], .pt-color, .nt-dot, [data-d], [data-f], [data-i], [data-p], .ex-crumb[data-p], .app-nav-item[data-p], [data-v], .app-nav-item[data-v], .mc-ver[data-v], .mc-seg button[data-v], [data-n], [data-r], [data-file], .st-all-item, .notif-item, .tv-window, .vd-card, .set-nav-item, .set-row.click, .app-nav-item, .store-tab, .ex-nav-item, .ex-tile, .ex-crumb, .ctx-item, .st-pin, .st-rec, .cal-day, .cal2-day, .td-item, .ml-item, .nt-card, .nt-dot, .ch-item, .wx-chip, .mc-ver, .mp-item, .vd-item, .sl-card, .cd-node.file, .tm-tab, .tm-row .switch, .lk-lock, .lk-signin, .lk-sleep, .lk-off, [data-net-action], [data-net]';
    const SCOPE = '.win-content, .win-titlebar, .flyout, .ctx, .app-modal-mask, .app-modal, .shell-dialog-mask, [role="dialog"], #dock, #taskview, #desktop-icons, #lock';
    const EXCLUDED = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"], canvas, .rz, .cap, .dicon, .ex-list [data-name], .mc-pad, .fz-pad, .mc-move, .fz-btn, .vw-cell';
    let tap = null, fallbackTimer = 0, suppressNative = null;
    const closestActivator = target => {
      if (!(target instanceof Element)) return null;
      if (target.closest(EXCLUDED) || !target.closest(SCOPE)) return null;
      const a = target.closest(ACTIVATOR);
      if (!a || !a.matches(ACTIVATOR) || a.closest('[disabled], [aria-disabled="true"], .dis')) return null;
      if (!a.isConnected) return null;
      const r = a.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return null;
      // 只补角色，不把普通文字、空白面板变成“按钮”。
      if (!a.getAttribute('role') && !a.matches('button, a[href], input')) {
        a.setAttribute('role', 'button');
        if (!a.hasAttribute('tabindex')) a.tabIndex = 0;
      }
      return a;
    };
    const sameActivator = (a, b) => !!(a && b && (a === b || a.contains(b) || b.contains(a)));
    document.addEventListener('click', e => {
      if (e.__winTouchBoost) return;
      if (suppressNative && performance.now() - suppressNative.time < 750) {
        const s = suppressNative;
        const near = Math.hypot(e.clientX - s.x, e.clientY - s.y) < 40;
        if (near) {
          e.preventDefault(); e.stopImmediatePropagation(); suppressNative = null; return;
        }
      }
      if (tap && !tap.clicked) {
        const near = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 36;
        if (sameActivator(tap.el, e.target) || near) tap.clicked = true;
      }
    }, true);
    document.addEventListener('scroll', e => {
      // 只取消控件所在滚动容器的滚动；手机地址栏引起的 document 滚动不应吞掉点击兜底。
      if (tap && e.target instanceof Element && e.target.contains(tap.el)) tap.cancelled = true;
    }, true);
    document.addEventListener('contextmenu', () => { if (tap) tap.cancelled = true; }, true);
    document.addEventListener('pointerdown', e => {
      if (!isTouch(e)) return;
      clearTimeout(fallbackTimer);
      suppressNative = null;
      const el = closestActivator(e.target);
      if (!el || e.isPrimary === false) { tap = null; return; }
      if (!el.getAttribute('role') && !el.matches('button, a[href], input')) {
        el.setAttribute('role', 'button');
        if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
      }
      tap = { id: e.pointerId, x: e.clientX, y: e.clientY, el, time: performance.now(), clicked: false, cancelled: false, moved: false };
    }, true);
    document.addEventListener('pointermove', e => {
      if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 14) tap.moved = true;
    }, true);
    document.addEventListener('pointercancel', e => { if (tap && e.pointerId === tap.id) tap = null; }, true);
    document.addEventListener('pointerup', e => {
      if (!tap || e.pointerId !== tap.id) return;
      const current = tap;
      if (current.el instanceof Element && !current.el.getAttribute('role') && !current.el.matches('button, a[href], input')) {
        current.el.setAttribute('role', 'button');
        if (!current.el.hasAttribute('tabindex')) current.el.tabIndex = 0;
      }
      if (current.moved || current.cancelled || performance.now() - current.time > 900) { tap = null; return; }
      fallbackTimer = setTimeout(() => {
        if (tap === current) tap = null;
        if (current.clicked || current.moved || current.cancelled) return;
        let el = current.el;
        // 仅当原节点已被重绘移除时才重新命中；原节点只是隐藏/换页时不能激活新页面的控件。
        if (!el || !el.isConnected) {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          el = closestActivator(hit);
        }
        if (!el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return;
        if (e.clientY < r.top - 24 || e.clientY > r.bottom + 24) return;
        const ev = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: e.clientX, clientY: e.clientY });
        ev.__winTouchBoost = true;
        suppressNative = { el, x: e.clientX, y: e.clientY, time: performance.now() };
        el.dispatchEvent(ev);
      }, 340);
    }, false);
  }

  /* ---------------- 全局 ---------------- */
  function init() {
    const savedWp = readStore('wallpaper', null);
    Wallpaper.apply(savedWp && Wallpaper.THEMES.some(t => t.id === savedWp) ? savedWp : 'aurora');
    addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(Wallpaper.render, 150); });
    initFx();
    initDesktop();
    initTaskView();
    initTray();
    initDock();
    initStart();
    initQuick();
    initNotif();
    initWidgets();
    initTouch();
    initLock();
    // 作为桌面 windows11.html 的嵌套窗口（?embed=1）打开时，跳过开机动画与 OOBE，直接显示同一个桌面
    if (/[?&]embed=1(?:&|$)/.test(location.search)) {
      entryActive = false;
      document.body.classList.remove('locked');
      const entryHost = $('#entry');
      if (entryHost) entryHost.innerHTML = '';
      Wallpaper.show();
      lkSet('desktop');
    } else initEntry();
    syncShellSettings();
    document.addEventListener('app-settings-external', e => {
      settingsCache = Object.assign({}, diskStore().settings || {});
      if (e.detail && e.detail.source === 'shell') syncShellSettings();
      else if (e.detail && e.detail.patch) bridgeSettingsToApps(e.detail);
      else syncShellSettings();
    });
    window.addEventListener('storage', e => {
      if (e.key !== STORE_KEY || !e.newValue) return;
      const next = diskStore();
      settingsCache = Object.assign({}, next.settings || {});
      syncShellSettings();
      if (Array.isArray(next.calendarEvents)) renderCalendar();
    });
    document.addEventListener('fs-change', () => { if ($('#desktop-icons') && !document.body.classList.contains('locked')) renderDesktop(); });

    // 任务栏自动隐藏时：鼠标移到底部边缘即可唤出
    const peekDock = y => {
      if (!document.body.classList.contains('dock-auto')) return;
      document.body.classList.toggle('dock-peek', y > innerHeight - 18);
      if (y > innerHeight - 18) {
        clearTimeout(window.__dockPeekTimer);
        window.__dockPeekTimer = setTimeout(() => {
          if (!$('#dock:hover') && !$('#start.open') && !$('#quick.open') && !$('#notif.open') && !$('#widgets.open')) document.body.classList.remove('dock-peek');
        }, 2600);
      }
    };
    document.addEventListener('pointermove', e => peekDock(e.clientY));
    document.addEventListener('pointerdown', e => peekDock(e.clientY), true);

    // 点击外部关闭浮层
    document.addEventListener('pointerdown', e => {
      if (lockShown() || entryActive) return;
      if (e.target.closest('.flyout, .ctx, .ctx-sub, #dock-tray, #tray-overflow, [data-fly], [data-act="start"], [data-act="search"], #tray-overflow-btn')) return;
      closeAll();
    }, true);
    document.addEventListener('keydown', e => {
      if (lockShown() || entryActive) return;
      if (e.key === 'Escape') {
        if (taskViewOpen) { e.preventDefault(); closeTaskView(); }
        else { closeAll(); closeCtx(); }
        return;
      }
      if (e.key === 'OS' || (e.key === 'Meta' && !e.repeat)) { e.preventDefault(); toggle('start'); return; }
      if (e.ctrlKey && (e.metaKey || e.altKey) && e.key === 'ArrowRight') {
        e.preventDefault(); switchDesktop(desks[(desks.findIndex(d => d.id === activeDesk) + 1) % desks.length].id); return;
      }
      if (e.ctrlKey && (e.metaKey || e.altKey) && e.key === 'ArrowLeft') {
        e.preventDefault(); switchDesktop(desks[(desks.findIndex(d => d.id === activeDesk) - 1 + desks.length) % desks.length].id); return;
      }
      if (e.ctrlKey && (e.metaKey || e.altKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); createDesktop(); return; }
      if (e.altKey && e.key === 'F4') { const w = WM.active(); if (w) WM.close(w); }
      if (e.altKey && e.key === 'Tab') { e.preventDefault(); toggleTaskView(); }
    });
  }

  function clearNotifs() {
    NOTIFS = [];
    saveNotifs();
    document.querySelectorAll('.nc-list > .app-nc .nc-close').forEach(btn => btn.click());
    renderNotifications();
  }

  window.Shell = { toast, contextMenu, windowMenu, openApp, openSettings, closeAll, toggle, lock, sleep, shutdown, restart, clearNotifs, toggleTaskView, APP, APPS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
