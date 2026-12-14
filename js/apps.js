/* ==========================================================================
   应用：文件资源管理器 / 设置 / 记事本 / 终端 / 计算器 / 浏览器 / 照片 / 关于
   ========================================================================== */
(function () {
  'use strict';

  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ======================= 本地持久化 ======================= */
  const STORE_KEY = 'win11-web-apps-v2';
  let appStore = {};
  try { appStore = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (_) { appStore = {}; }
  function readStore(key, fallback) {
    try {
      const v = appStore[key];
      return v === undefined ? JSON.parse(JSON.stringify(fallback)) : v;
    } catch (_) { return fallback; }
  }
  function writeStore(key, value) {
    appStore[key] = value;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(appStore)); }
    catch (_) {
      // 图片 dataURL 可能触及配额；保留其他轻量状态，不让操作中断。
      try {
        const compact = JSON.parse(JSON.stringify(appStore));
        Object.keys(compact).forEach(k => {
          if (compact[k] && typeof compact[k] === 'object') delete compact[k].__imageDraft;
        });
        localStorage.setItem(STORE_KEY, JSON.stringify(compact));
      } catch (e) { /* 隐私模式或空间不足时仅保留内存状态 */ }
    }
  }
  const nextId = items => items.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1;

  /* 浏览器下载与剪贴板：只有实际成功后才向用户报告完成。 */
  function downloadBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function downloadText(name, text, type) {
    downloadBlob(name, new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
  }
  function downloadDataUrl(name, dataUrl) {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* 继续尝试兼容方式 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch (_) { return false; }
  }
  const timestampName = () => {
    const d = new Date();
    return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  };
  function parseFsPath(text, base) {
    let value = String(text || '').trim().replace(/\//g, '\\');
    if (!value) return null;
    if (/^(home|thispc|gallery|trash|主页|此电脑|图库|回收站)$/i.test(value)) {
      const key = ({ 主页: 'home', 此电脑: 'thispc', 图库: 'gallery', 回收站: 'trash' })[value] || value.toLowerCase();
      return [key];
    }
    const raw = value.split('\\').filter(Boolean);
    if (/^[a-z]:$/i.test(raw[0])) raw[0] = raw[0].toUpperCase();
    if (raw[0] === '~') raw.splice(0, 1, 'C:', '用户', USER);
    const absolute = !!FS[raw[0]];
    const out = (!absolute && base && base.length) ? base.slice() : [];
    raw.forEach(p => {
      if (!p || p === '.') return;
      if (p === '..') { if (out.length > 1) out.pop(); }
      else out.push(p);
    });
    return out.length ? out : (absolute ? raw : (base ? base.slice() : raw));
  }
  function uniqueName(parent, base, ext) {
    let name = ext ? base + ext : base, i = 2;
    while (parent.children[name]) name = `${base} (${i++})${ext || ''}`;
    return name;
  }
  function openDialog(root, title, body, buttons) {
    root.querySelector(':scope > .app-modal')?.remove();
    const mask = h(`<div class="app-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="position:absolute;inset:0;z-index:30;display:grid;place-items:center;background:rgba(0,0,0,.38);padding:20px">
      <div style="width:min(460px,100%);max-height:90%;overflow:auto;background:#2b2b2b;border:1px solid rgba(255,255,255,.1);border-radius:8px;box-shadow:0 18px 48px rgba(0,0,0,.5)">
        <div style="padding:18px 20px 8px;font-size:18px;font-weight:600">${esc(title)}</div>
        <div class="app-modal-body" style="padding:8px 20px 16px;font-size:13px;line-height:20px;color:var(--text-secondary);user-select:text"></div>
        <div class="app-modal-actions" style="display:flex;justify-content:flex-end;gap:8px;padding:0 20px 18px"></div>
      </div></div>`);
    const bodyHost = mask.querySelector('.app-modal-body');
    if (body instanceof Node) bodyHost.appendChild(body); else bodyHost.innerHTML = body || '';
    const close = () => mask.remove();
    (buttons || [{ label: '确定', value: 'ok', accent: true }]).forEach(b => {
      const btn = h(`<button type="button" class="btn ${b.accent ? 'accent' : ''}">${esc(b.label)}</button>`);
      btn.addEventListener('click', () => { if (!b.act || b.act(mask, close) !== false) close(); });
      mask.querySelector('.app-modal-actions').appendChild(btn);
    });
    mask.addEventListener('pointerdown', e => { if (e.target === mask) close(); });
    mask.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    root.appendChild(mask);
    setTimeout(() => mask.querySelector('input,select,textarea,.btn')?.focus(), 20);
    return { mask, close, body: bodyHost };
  }
  function sizeBytes(value) {
    const m = String(value || '').match(/([\d.]+)\s*(KB|MB|GB|B)/i);
    if (!m) return 0;
    const n = parseFloat(m[1]), unit = m[2].toUpperCase();
    return n * ({ B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[unit] || 1);
  }

  const APP_ICON_BY_NAME = { 画图: 'paint', 相机: 'camera', 邮件: 'mail', 日历: 'calendar', 'Microsoft Store': 'store', 便签: 'notes', 聊天: 'chat', 时钟: 'clock', 闹钟: 'clock', 'Windows 更新': 'refresh', 记事本: 'notepad', 资源管理器: 'explorer' };
  const appNotifications = readStore('appNotifications', []);
  let notificationSeq = nextId(appNotifications);
  function syncNotificationCenter() {
    const host = document.querySelector('#notif .nc-list');
    if (!host || typeof Icon === 'undefined') return;
    host.querySelectorAll('.app-nc, .nc-empty').forEach(x => x.remove());
    if (!appNotifications.length && !host.children.length) host.innerHTML = '<div class="nc-empty">没有新通知</div>';
    appNotifications.slice(0, 12).forEach(n => {
      const card = document.createElement('div');
      card.className = 'nc-card app-nc';
      card.dataset.nid = n.id;
      card.innerHTML = `<button class="nc-close" aria-label="删除通知">${Icon.glyph('close')}</button>
        <div class="nc-app">${Icon.app(APP_ICON_BY_NAME[n.app] || n.icon || 'settings')}<span>${esc(n.app)}</span><span class="time">${esc(n.time || '刚刚')}</span></div>
        <div class="nc-title">${esc(n.title || n.app)}</div><div class="nc-body">${esc(n.body || '')}</div>`;
      card.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target.closest('.nc-close')) {
          const i = appNotifications.findIndex(x => x.id === n.id);
          if (i >= 0) appNotifications.splice(i, 1);
          writeStore('appNotifications', appNotifications); card.remove(); return;
        }
        const target = APP_ICON_BY_NAME[n.app];
        if (target && window.Apps && Apps[target]) WM.openApp(target);
      });
      host.prepend(card);
    });
  }
  const APP_ID_BY_TITLE = {
    时钟: 'clock', 闹钟: 'clock', 日历: 'calendar', 邮件: 'mail', 聊天: 'chat', 便签: 'notes',
    音乐: 'music', 画图: 'paint', 相机: 'camera', 记事本: 'notepad', 终端: 'terminal',
    收藏夹: 'edge', 下载: 'edge', 'Microsoft Edge': 'edge', 'Microsoft Store': 'store',
    文件资源管理器: 'explorer', 回收站: 'explorer'
  };
  function notify(title, body) {
    const notifyAppId = APP_ID_BY_TITLE[title] || title;
    if (SET.notifOn === false || SET[`appNotify:${notifyAppId}`] === false) return;
    if (!SET.dnd && window.Shell && Shell.toast) Shell.toast(title, body, { record: false });
    appNotifications.unshift({ id: notificationSeq++, app: title, title, body, time: '刚刚' });
    appNotifications.length = Math.min(appNotifications.length, 30);
    writeStore('appNotifications', appNotifications);
    syncNotificationCenter();
    try { document.dispatchEvent(new CustomEvent('win-app-notification', { detail: { title, body, time: Date.now() } })); } catch (_) {}
  }
  setTimeout(syncNotificationCenter, 300);
  document.addEventListener('DOMContentLoaded', () => setTimeout(syncNotificationCenter, 100));

  /* ======================= 虚拟文件系统 ======================= */
  const USER = 'Jack';
  const p2 = n => String(n).padStart(2, '0');
  const nowStr = () => { const d = new Date(); return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const userDir = () => FS['C:'].children['用户'].children[USER];
  const TYPE_LABEL = { folder: '文件夹', txt: '文本文档', doc: 'Microsoft Word 文档', xls: 'Microsoft Excel 工作表', img: 'JPEG 图像', zip: '压缩文件', drive: '本地磁盘' };
  const f = (kind, modified, size, extra) => Object.assign({ type: 'file', kind, modified, size }, extra || {});
  const d = (children, modified) => ({ type: 'folder', modified: modified || '2026/11/20 09:12', children });

  const FS = {
    'C:': {
      type: 'drive', label: '本地磁盘 (C:)', total: 512, used: 186, children: {
        'Windows': d({}),
        'Program Files': d({ 'Microsoft Office': d({}), 'Windows NT': d({}) }),
        '用户': d({
          [USER]: d({
            '桌面': d({
              '会议纪要.txt': f('txt', '2026/12/03 09:41', '4 KB', { text: '会议纪要\n\n时间：2026 年 12 月 3 日 09:30\n地点：线上会议\n\n议题：\n1. 桌面端 UI 复刻项目排期\n2. 深色主题视觉规范\n3. 交付节点与验收标准\n\n结论：本周完成窗口系统与任务栏，\n下周完成资源管理器与设置应用。\n' })
            }),
            '文档': d({
              '季度经营报告.docx': f('doc', '2026/12/01 16:20', '248 KB'),
              '2027 预算表.xlsx': f('xls', '2026/11/28 10:05', '86 KB'),
              '会议纪要.txt': f('txt', '2026/12/03 09:41', '4 KB', { text: '会议纪要\n\n时间：2026 年 12 月 3 日 09:30\n地点：线上会议\n\n议题：\n1. 桌面端 UI 复刻项目排期\n2. 深色主题视觉规范\n3. 交付节点与验收标准\n\n结论：本周完成窗口系统与任务栏，\n下周完成资源管理器与设置应用。\n' }),
              '设计规范.txt': f('txt', '2026/11/25 14:12', '2 KB', { text: 'Windows 11 深色设计规范\n\n任务栏：48px\n开始菜单：642 × 724，间距 12px\n标题栏：32px，图标 16px\n窗口圆角：8px，控件圆角：4px\n基底色：#202020\n' }),
              '项目资料': d({ '接口文档.docx': f('doc', '2026/10/12 08:30', '512 KB') })
            }),
            '下载': d({
              'Win11 壁纸合集.zip': f('zip', '2026/11/30 21:02', '128 MB'),
              '安装包.exe': f('exe', '2026/11/19 13:44', '64 MB'),
              '发票.pdf': f('pdf', '2026/11/02 17:20', '320 KB')
            }),
            '图片': d({
              '海岸.jpg': f('img', '2026/10/05 18:22', '3.2 MB'),
              '城市夜景.jpg': f('img', '2026/10/05 18:24', '2.8 MB'),
              '山脉.jpg': f('img', '2026/09/18 09:10', '4.1 MB'),
              '极光.jpg': f('img', '2026/12/02 22:40', '5.6 MB')
            }),
            '音乐': d({}),
            '视频': d({})
          })
        })
      }
    },
    'D:': {
      type: 'drive', label: '数据 (D:)', total: 1024, used: 412, children: {
        '工作': d({ '需求文档.docx': f('doc', '2026/11/11 11:11', '1.2 MB'), '原型图.jpg': f('img', '2026/11/12 15:30', '2.1 MB') }),
        '备份': d({})
      }
    },
    'OneDrive': { type: 'folder', modified: '2026/12/01 08:00', children: { '文档': d({ '同步说明.txt': f('txt', '2026/11/20 08:00', '1 KB', { text: 'OneDrive 文件会自动同步到云端。\n' }) }), '图片': d({}) } }
  };

  const savedFS = readStore('fs', null);
  if (savedFS && savedFS['C:'] && savedFS['C:'].children) {
    try {
      Object.keys(savedFS).forEach(k => { if (savedFS[k] && savedFS[k].children) FS[k] = savedFS[k]; });
    } catch (_) { /* 损坏的存档不影响初始文件 */ }
  }
  let fsSaveTimer = 0;
  function persistFS() {
    clearTimeout(fsSaveTimer);
    fsSaveTimer = setTimeout(() => writeStore('fs', FS), 250);
  }

  function resolve(path) {
    if (!path || !path.length) return null;
    if (path.length === 1 && (path[0] === 'home' || path[0] === 'thispc' || path[0] === 'gallery' || path[0] === 'trash')) return { type: path[0] };
    let node = FS[path[0]];
    for (let i = 1; i < path.length; i++) {
      if (!node || !node.children) return null;
      node = node.children[path[i]];
    }
    return node || null;
  }
  const pathStr = p => (p.length === 1 && ['home', 'thispc', 'gallery', 'trash'].includes(p[0])) ? ({ home: '主页', thispc: '此电脑', gallery: '图库', trash: '回收站' }[p[0]]) : p.join('\\');

  function allFiles() {
    const out = [];
    Object.keys(FS).forEach(root => (function walk(node, path) {
      if (!node) return;
      if (node.type === 'drive' || node.type === 'folder') {
        Object.entries(node.children || {}).forEach(([k, v]) => walk(v, path.concat(k)));
      } else out.push({ name: path[path.length - 1], path, node });
    })(FS[root], [root]));
    return out;
  }
  const recentFiles = () => allFiles().filter(x => x.node.type === 'file').sort((a, b) => (b.node.modified > a.node.modified ? 1 : -1)).slice(0, 7);
  const imageFiles = () => allFiles().filter(x => x.node.kind === 'img');

  /* 回收站：{ name, kind, icon, node, parent, from, restore } */
  const TRASH = readStore('trash', []);
  function saveTrash() {
    writeStore('trash', TRASH.map(t => ({ name: t.name, kind: t.kind, icon: t.icon, node: t.node, from: t.from, parentPath: t.parentPath || null, restoreLabel: t.restoreLabel || '' })));
  }
  TRASH.forEach(t => { if (!t.parent && t.parentPath) t.parent = resolve(t.parentPath); });
  function trashAdd(entry) { TRASH.unshift(entry); saveTrash(); return entry; }

  /* 打开一个文件（文件夹 / 驱动器由调用方自行导航） */
  function openEntry(p, name) {
    const node = resolve(p);
    if (!node) return false;
    let item = node.children && node.children[name];
    if (!item) {
      const pool = node.type === 'home' ? recentFiles() : node.type === 'gallery' ? imageFiles() : [];
      const hit = pool.find(x => x.name === name);
      if (hit) item = hit.node;
    }
    if (!item || item.type === 'folder' || item.type === 'drive') return false;
    if (item.kind === 'txt') {
      if (SET.defaultTxt === '终端') WM.openApp('terminal', { cwd: p, file: name });
      else Apps.notepad.create({ name, text: item.text || '', path: p.concat(name) });
    } else if (item.kind === 'img') {
      if (SET.defaultImg === '画图') Apps.paint.create({ name, src: item.dataUrl, path: p.concat(name) });
      else Apps.photos.create({ name, src: item.dataUrl, path: p.concat(name) });
    }
    else if (window.Apps.viewer) Apps.viewer.create({ name, kind: item.kind, size: item.size, modified: item.modified, text: item.text });
    else Shell.toast('Windows', `没有可用于打开“${name}”的应用。`);
    return true;
  }

  /* 虚拟文件系统发生变更后通知桌面刷新图标 */
  const fsChanged = () => { persistFS(); document.dispatchEvent(new CustomEvent('fs-change')); };
  addEventListener('beforeunload', () => {
    clearTimeout(fsSaveTimer);
    try { writeStore('fs', FS); } catch (_) {}
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(fsSaveTimer); writeStore('fs', FS); } });

  window.FSUtil = { FS, resolve, pathStr, userDir, nowStr, p2, f, d, USER, TYPE_LABEL, TRASH, trashAdd, openEntry, allFiles, recentFiles, imageFiles, fsChanged };

  /* ======================= 文件资源管理器 ======================= */
  function createExplorer(opts) {
    let w;
    const st = {
      tabs: [{ path: opts.path || ['home'], hist: [opts.path || ['home']], hi: 0 }],
      active: 0, view: readStore('explorerView', 'details'), sort: readStore('explorerSort', 'name'), sel: new Set(), paths: {}, editing: null, clip: null, search: '', searchResults: null
    };
    const tab = () => st.tabs[st.active];
    const iconOf = n => n.type === 'folder' ? 'folder' : ({ txt: 'txt', doc: 'doc', xls: 'doc', img: 'img', zip: 'zip', pdf: 'doc', exe: 'doc' }[n.kind] || 'txt');

    /* 在当前视图里定位一个项目的真实位置（主页 / 图库里是虚拟列表） */
    function locate(name, preferred) {
      const full = preferred || (st.lastFull && st.lastFull[st.lastFull.length - 1] === name ? st.lastFull : null);
      if (full && full.length > 1) {
        const n = resolve(full);
        if (n) return { parent: resolve(full.slice(0, -1)), node: n, path: full };
      }
      const node = resolve(tab().path);
      if (node && node.children && node.children[name]) return { parent: node, node: node.children[name], path: tab().path.concat(name) };
      const pool = node && node.type === 'home' ? recentFiles() : node && node.type === 'gallery' ? imageFiles() : [];
      let hit = pool.find(x => x.name === name);
      if (!hit) hit = (st.searchResults || []).find(x => x.name === name);
      if (!hit) return null;
      const parent = resolve(hit.path.slice(0, -1));
      return parent && parent.children ? { parent, node: hit.node, path: hit.path } : null;
    }
    function toTrash(name) {
      const hit = locate(name);
      if (!hit) return false;
      delete hit.parent.children[name];
      trashAdd({ name, kind: hit.node.type === 'folder' ? 'folder' : hit.node.kind, icon: iconOf(hit.node), node: hit.node, parent: hit.parent, parentPath: hit.path.slice(0, -1), from: pathStr(hit.path.slice(0, -1)) });
      return true;
    }
    function newItem(kind) {
      const node = resolve(tab().path);
      if (!node || !node.children) { Shell.toast('文件资源管理器', '此位置无法新建项目。'); return; }
      const base = kind === 'folder' ? '新建文件夹' : '新建文本文档';
      let n = base, i = 2;
      while (node.children[n]) n = `${base} ${i++}`;
      node.children[n] = kind === 'folder' ? d({}, nowStr()) : f('txt', nowStr(), '0 KB', { text: '' });
      st.sel = new Set([n]); st.editing = n;
      st.lastFull = tab().path.concat(n);
      render();
    }
    function selectedHits() {
      return [...st.sel].map(n => {
        const preferred = st.paths[n] || (st.lastFull && st.lastFull.at(-1) === n ? st.lastFull : null);
        return locate(n, preferred);
      }).filter(Boolean);
    }
    function copySel(mode) {
      const items = selectedHits().map(hit => ({ name: hit.path.at(-1), parent: hit.parent, node: hit.node })).filter(Boolean);
      if (!items.length) return;
      st.clip = { mode, items };
      Shell.toast(mode === 'cut' ? '剪切' : '复制', `已${mode === 'cut' ? '剪切' : '复制'} ${items.length} 个项目`);
      renderStatus();
    }
    function exportEntry(name, node, path) {
      if (node.dataUrl) { downloadDataUrl(name, node.dataUrl); Shell.toast('导出', `已开始下载“${name}”`); }
      else if (typeof node.text === 'string') { downloadText(name, node.text); Shell.toast('导出', `已开始下载“${name}”`); }
      else {
        const manifest = `${name}\n类型：${TYPE_LABEL[node.kind] || node.kind || '文件'}\n大小：${node.size || '未知'}\n修改时间：${node.modified || '未知'}\n位置：${pathStr(path.slice(0, -1))}\n\n此演示文件仅保存了元数据，没有原始二进制内容。`;
        downloadText(name + '.txt', manifest);
        Shell.toast('导出', '原文件没有可下载的二进制内容，已导出文件信息清单。');
      }
    }
    function showProperties(name) {
      const hit = name ? locate(name) : null;
      const node = hit ? hit.node : resolve(tab().path);
      if (!node) return;
      const path = hit ? hit.path : tab().path;
      const folder = node.type === 'folder' || node.type === 'drive';
      let count = 0, bytes = 0;
      if (folder) {
        count = Object.keys(node.children || {}).length;
        const walk = n => {
          if (n.children) Object.values(n.children).forEach(walk);
          else bytes += sizeBytes(n.size);
        };
        walk(node);
      } else bytes = sizeBytes(node.size);
      const body = `<div style="display:grid;grid-template-columns:88px 1fr;gap:8px 12px">
        <span>名称</span><b style="color:var(--text-primary);word-break:break-all">${esc(hit ? name : pathStr(path))}</b>
        <span>类型</span><span>${folder ? '文件夹' : (TYPE_LABEL[node.kind] || '文件')}</span>
        <span>位置</span><span style="word-break:break-all">${esc(pathStr(path.slice(0, -1)))}</span>
        <span>修改时间</span><span>${esc(node.modified || '—')}</span>
        <span>${folder ? '项目数' : '大小'}</span><span>${folder ? `${count} 个直接子项目 · 约 ${(bytes / 1024 / 1024).toFixed(1)} MB` : esc(node.size || `${bytes} B`)}</span>
      </div>`;
      openDialog(w.root, '属性', body, hit ? [
        { label: '导出', act: () => exportEntry(name, node, path) },
        { label: '关闭', accent: true }
      ] : [{ label: '确定', accent: true }]);
    }

    function paste() {
      const node = resolve(tab().path);
      if (!st.clip) return;
      if (!node || !node.children) { Shell.toast('文件资源管理器', '此位置无法粘贴。'); return; }
      st.sel = new Set();
      st.clip.items.forEach(it => {
        if (st.clip.mode === 'cut' && (!it.parent || it.parent.children[it.name] !== it.node)) return;
        if (st.clip.mode === 'cut' && it.parent === node) { st.sel.add(it.name); return; }
        const base = st.clip.mode === 'cut' ? it.name : it.name.replace(/(\.[^.]+)?$/, m => ' - 副本' + (m || ''));
        let n = base, i = 2;
        while (node.children[n]) n = `${base} (${i++})`;
        node.children[n] = st.clip.mode === 'cut' ? it.node : JSON.parse(JSON.stringify(it.node));
        if (st.clip.mode === 'cut' && it.parent && it.parent.children[it.name] === it.node) delete it.parent.children[it.name];
        st.sel.add(n);
      });
      if (st.clip.mode === 'cut') st.clip = null;
      render();
    }

    w = WM.create({
      appId: 'explorer', title: '文件资源管理器', icon: 'explorer', tabbed: true,
      width: 1040, height: 640, minWidth: 560, minHeight: 340,
      content: `<div class="ex">
        <div class="ex-nav">
          <button class="icon-btn" data-nav="back" data-tip="后退">${Icon.glyph('arrow-left')}</button>
          <button class="icon-btn" data-nav="fwd" data-tip="前进">${Icon.glyph('arrow-right')}</button>
          <button class="icon-btn" data-nav="up" data-tip="向上">${Icon.glyph('arrow-up')}</button>
          <button class="icon-btn" data-nav="refresh" data-tip="刷新">${Icon.glyph('refresh')}</button>
          <div class="ex-address"><div class="ex-crumbs" style="display:flex;align-items:center;gap:2px;min-width:0;overflow:hidden"></div><input hidden></div>
          <div class="ex-search">${Icon.glyph('search')}<input placeholder="搜索"></div>
        </div>
        <div class="ex-cmd">
          <button class="ex-cmd-btn" data-cmd="new">${Icon.glyph('plus')}<span>新建</span>${Icon.glyph('chevron-down').replace('<svg', '<svg class="chev"')}</button>
          <span class="sep"></span>
          <button class="ex-cmd-btn" data-cmd="cut" disabled>${Icon.glyph('cut')}<span>剪切</span></button>
          <button class="ex-cmd-btn" data-cmd="copy" disabled>${Icon.glyph('copy')}<span>复制</span></button>
          <button class="ex-cmd-btn" data-cmd="paste" disabled>${Icon.glyph('paste')}<span>粘贴</span></button>
          <button class="ex-cmd-btn" data-cmd="rename" disabled>${Icon.glyph('pencil')}<span>重命名</span></button>
          <button class="ex-cmd-btn" data-cmd="share" disabled>${Icon.glyph('share')}<span>共享</span></button>
          <button class="ex-cmd-btn" data-cmd="del" disabled>${Icon.glyph('trash')}<span>删除</span></button>
          <span class="sep"></span>
          <button class="ex-cmd-btn" data-cmd="sort">${Icon.glyph('sort')}<span>排序</span>${Icon.glyph('chevron-down').replace('<svg', '<svg class="chev"')}</button>
          <button class="ex-cmd-btn" data-cmd="view">${Icon.glyph('grid')}<span>查看</span>${Icon.glyph('chevron-down').replace('<svg', '<svg class="chev"')}</button>
          <span class="sp"></span>
          <button class="ex-cmd-btn" data-cmd="more">${Icon.glyph('more')}</button>
        </div>
        <div class="ex-body">
          <div class="ex-side"></div>
          <div class="ex-main"><div class="ex-list"></div><div class="ex-status"></div></div>
        </div>
      </div>`,
      onMount(win, root) {
        w = win;
        w.root = root;
        const q = s => root.querySelector(s);
        w.q = q;

        root.querySelector('.ex-nav').addEventListener('click', e => {
          const b = e.target.closest('[data-nav]');
          if (!b || b.disabled) return;
          const t = tab(), a = b.dataset.nav;
          if (a === 'back' && t.hi > 0) { t.hi--; t.path = t.hist[t.hi]; }
          else if (a === 'fwd' && t.hi < t.hist.length - 1) { t.hi++; t.path = t.hist[t.hi]; }
          else if (a === 'up') { if (t.path.length > 1) go(t.path.slice(0, -1)); }
          else if (a === 'refresh') {
            st.sel.clear();
            render();
            const l = w.root.querySelector('.ex-list');
            l.style.opacity = '.35';
            setTimeout(() => { l.style.opacity = ''; }, 140);
            return;
          }
          render();
        });

        root.querySelector('.ex-cmd').addEventListener('click', e => {
          const b = e.target.closest('[data-cmd]');
          if (!b) return;
          const c = b.dataset.cmd;
          const r = b.getBoundingClientRect();
          const copy = copyText;
          if (c === 'new') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'folder', label: '文件夹', act: () => newItem('folder') },
              { icon: 'doc', label: '文本文档', act: () => newItem('txt') }
            ]);
          } else if (c === 'cut') copySel('cut');
          else if (c === 'copy') copySel('copy');
          else if (c === 'paste') paste();
          else if (c === 'del') {
            const n = selectedHits().map(h => h.path.at(-1)).filter(toTrash).length;
            st.sel.clear(); render();
            if (n) Shell.toast('回收站', `已将 ${n} 个项目移入回收站`);
          } else if (c === 'rename' && st.sel.size === 1) { st.editing = [...st.sel][0]; render(); }
          else if (c === 'share') {
            const name = [...st.sel][0] || '';
            const hit = locate(name);
            if (!hit) return;
            const link = `https://onedrive.live.com/?v=1&file=${encodeURIComponent(hit.path.join('/'))}`;
            copy(link).then(ok => Shell.toast('共享', ok ? `“${name}”的模拟共享链接已复制；链接不会上传文件。` : `浏览器未允许复制，共享链接：${link}`));
          } else if (c === 'sort') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'sort', label: (st.sort === 'name' ? '✓ ' : '') + '名称', act: () => { st.sort = 'name'; writeStore('explorerSort', st.sort); render(); } },
              { icon: 'clock', label: (st.sort === 'date' ? '✓ ' : '') + '修改日期', act: () => { st.sort = 'date'; writeStore('explorerSort', st.sort); render(); } },
              { icon: 'drive', label: (st.sort === 'size' ? '✓ ' : '') + '大小', act: () => { st.sort = 'size'; writeStore('explorerSort', st.sort); render(); } }
            ]);
          } else if (c === 'view') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'details', label: (st.view === 'details' ? '✓ ' : '') + '详细信息', act: () => { st.view = 'details'; writeStore('explorerView', st.view); render(); } },
              { icon: 'grid', label: (st.view === 'grid' ? '✓ ' : '') + '大图标', act: () => { st.view = 'grid'; writeStore('explorerView', st.view); render(); } }
            ]);
          } else if (c === 'more') {
            Shell.contextMenu(r.right - 220, r.bottom + 4, [
              { icon: 'copy', label: '复制路径', dis: !st.sel.size, act: () => { const p = tab().path.concat([...st.sel][0]).join('\\'); copy(p); Shell.toast('复制路径', p); } },
              { icon: 'terminal', label: '在终端中打开', act: () => WM.openApp('terminal', { cwd: tab().path }) },
              { icon: 'info', label: '属性', act: () => showProperties('') }
            ]);
          }
        });

        // 地址栏编辑
        const addr = q('.ex-address'), crumbs = q('.ex-crumbs'), input = addr.querySelector('input');
        addr.addEventListener('click', e => {
          if (e.target.closest('.ex-crumb') || e.target === input) return;
          crumbs.hidden = true; input.hidden = false;
          input.value = tab().path.length === 1 && ['home', 'thispc', 'gallery'].includes(tab().path[0]) ? '' : tab().path.join('\\');
          input.focus(); input.select();
        });
        input.addEventListener('blur', () => { crumbs.hidden = false; input.hidden = true; });
        input.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            const parts = parseFsPath(input.value, tab().path);
            if (parts && resolve(parts)) { go(parts); input.blur(); }
            else Shell.toast('文件资源管理器', `找不到路径“${input.value}”。`);
          } else if (e.key === 'Escape') input.blur();
        });
        const searchInput = q('.ex-search input');
        searchInput.value = st.search;
        searchInput.addEventListener('input', e => {
          st.search = e.target.value;
          st.sel.clear();
          renderMain(); renderStatus();
        });
        searchInput.addEventListener('keydown', e => { if (e.key === 'Escape') { searchInput.value = ''; st.search = ''; renderMain(); renderStatus(); } });

        q('.ex-side').addEventListener('click', e => {
          const it = e.target.closest('.ex-nav-item');
          if (!it) return;
          go(it.dataset.path.split('|'));
        });
        q('.ex-side').addEventListener('contextmenu', e => e.preventDefault());

        const list = q('.ex-list');
        list.addEventListener('click', e => {
          const rs = e.target.closest('[data-restore]');
          if (rs) {
            const t = TRASH[+rs.dataset.restore];
            if (t) {
              if (t.parent && t.node) t.parent.children[t.name] = t.node;
              else if (t.restore) t.restore();
              TRASH.splice(TRASH.indexOf(t), 1);
              saveTrash(); fsChanged();
              Shell.toast('回收站', `已还原“${t.name}”`);
              render();
            }
            return;
          }
          const pg = e.target.closest('[data-purge]');
          if (pg) { TRASH.splice(+pg.dataset.purge, 1); saveTrash(); render(); return; }
          if (e.target.closest('[data-empty]')) { TRASH.length = 0; saveTrash(); Shell.toast('回收站', '已清空回收站'); render(); return; }
          const row = e.target.closest('[data-name]');
          if (!row) { st.sel.clear(); updateSelection(); return; }
          const name = row.dataset.name;
          if (row.dataset.full) { st.lastFull = row.dataset.full.split('|'); st.paths[name] = st.lastFull; }
          if (e.ctrlKey || e.metaKey) { st.sel.has(name) ? st.sel.delete(name) : st.sel.add(name); }
          else st.sel = new Set([name]);
          updateSelection();
        });
        let touchStart = null, lastTouchTap = null, touchOpenedAt = 0, suppressClick = false, lastPointer = 'mouse';
        const activateRow = row => {
          if (row.dataset.path) go(row.dataset.path.split('|'));
          else openItem(row.dataset.name, row.dataset.full ? row.dataset.full.split('|') : null);
        };
        list.addEventListener('pointerdown', e => {
          lastPointer = e.pointerType || 'mouse';
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          const row = e.target.closest('[data-name]');
          if (!row || e.target.closest('input, button, [data-restore], [data-purge]')) return;
          touchStart = { id: e.pointerId, row, target: e.target, x: e.clientX, y: e.clientY };
          suppressClick = false;
        });
        list.addEventListener('pointerup', e => {
          if (!touchStart || touchStart.id !== e.pointerId) return;
          const start = touchStart;
          touchStart = null;
          const row = start.row;
          if (!row.isConnected || document.querySelector('.ctx')) { lastTouchTap = null; return; }
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 28) { lastTouchTap = null; return; }
          // 第一次触摸立即给出选中反馈；不依赖 iOS 可能延迟或缺失的 click。
          if (!start.target.closest('input, button, [data-restore], [data-purge]')) {
            const name = row.dataset.name;
            if (row.dataset.full) { st.lastFull = row.dataset.full.split('|'); st.paths[name] = st.lastFull; }
            st.sel = new Set([name]);
            updateSelection();
          }
          const now = performance.now(), last = lastTouchTap;
          const repeated = last && last.name === row.dataset.name && now - last.time <= 650 && Math.hypot(e.clientX - last.x, e.clientY - last.y) <= 44;
          if (!repeated) {
            lastTouchTap = { name: row.dataset.name, time: now, x: e.clientX, y: e.clientY };
            return;
          }
          lastTouchTap = null;
          touchOpenedAt = now;
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 500);
          st.sel = new Set([row.dataset.name]);
          activateRow(row);
        });
        list.addEventListener('pointercancel', () => { touchStart = null; });
        list.addEventListener('click', e => {
          if (e.pointerType === 'mouse') suppressClick = false;
          if (!suppressClick || e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopImmediatePropagation();
          suppressClick = false;
        }, true);
        list.addEventListener('dblclick', e => {
          const row = e.target.closest('[data-name]');
          if (!row) return;
          if (lastPointer !== 'mouse' && performance.now() - touchOpenedAt < 800) { e.preventDefault(); e.stopImmediatePropagation(); return; }
          activateRow(row);
        });
        list.addEventListener('contextmenu', e => {
          e.preventDefault(); e.stopPropagation();
          const row = e.target.closest('[data-name]');
          const node = resolve(tab().path);
          if (row) {
            const name = row.dataset.name;
            if (!st.sel.has(name)) st.sel = new Set([name]);
            render();
            Shell.contextMenu(e.clientX, e.clientY, [
              { icon: 'folder', label: '打开', act: () => openItem(name) },
              { sep: true },
              { icon: 'cut', label: '剪切', act: () => copySel('cut') },
              { icon: 'copy', label: '复制', act: () => copySel('copy') },
              { icon: 'pencil', label: '重命名', act: () => { st.editing = name; render(); } },
              { icon: 'trash', label: '删除', act: () => { if (toTrash(name)) Shell.toast('回收站', `已将“${name}”移入回收站`); st.sel.clear(); render(); } },
              { sep: true },
              { icon: 'save', label: '导出 / 下载副本', act: () => { const hit = locate(name); if (hit) exportEntry(name, hit.node, hit.path); } },
              { icon: 'info', label: '属性', act: () => showProperties(name) }
            ]);
          } else {
            Shell.contextMenu(e.clientX, e.clientY, [
              { icon: 'refresh', label: '刷新', act: () => render() },
              { icon: 'paste', label: '粘贴', dis: !st.clip, act: paste },
              { sep: true },
              { icon: 'plus', label: '新建文件夹', act: () => newItem('folder') },
              { icon: 'doc', label: '新建文本文档', act: () => newItem('txt') },
              { sep: true },
              { icon: 'info', label: '属性', act: () => showProperties('') }
            ]);
          }
        });

        q('.ex-status').addEventListener('click', e => {
          const b = e.target.closest('[data-view]');
          if (b) { st.view = b.dataset.view; render(); }
        });

        render();
      }
    });

    function go(path) {
      const t = tab();
      t.hist = t.hist.slice(0, t.hi + 1);
      t.hist.push(path); t.hi = t.hist.length - 1; t.path = path;
      st.sel.clear(); st.editing = null; st.search = ''; st.searchResults = null;
      const si = w.root?.querySelector('.ex-search input'); if (si) si.value = '';
      render();
    }

    function openItem(name, preferred) {
      const p = tab().path, node = resolve(p);
      if (!node) return;
      if (node.type === 'thispc') { if (FS[name]) go([name]); return; }
      const hit = locate(name, preferred);
      if (!hit) return;
      if (hit.node.type === 'folder' || hit.node.type === 'drive') go(hit.path || p.concat(name));
      else openEntry(hit.path ? hit.path.slice(0, -1) : p, name);
    }

    function items(node) {
      if (!node || !node.children) return [];
      const arr = Object.entries(node.children).map(([name, v]) => ({ name, ...v }));
      arr.sort((a, b) => {
        if ((a.type === 'folder') !== (b.type === 'folder')) return a.type === 'folder' ? -1 : 1;
        if (st.sort === 'date') return (b.modified || '').localeCompare(a.modified || '');
        if (st.sort === 'size') return sizeBytes(b.size) - sizeBytes(a.size);
        return a.name.localeCompare(b.name, 'zh-CN');
      });
      return arr;
    }

    function iconFor(it) {
      if (it.type === 'folder') return 'folder';
      if (it.type === 'drive') return 'drive';
      return { txt: 'txt', doc: 'doc', xls: 'doc', img: 'img', zip: 'zip', pdf: 'doc', exe: 'doc' }[it.kind] || 'txt';
    }

    function renderTabs() {
      const el = w.tabsEl;
      el.innerHTML = st.tabs.map((t, i) => {
        const node = resolve(t.path);
        const title = t.path.length === 1 && ['home', 'thispc', 'gallery', 'trash'].includes(t.path[0])
          ? pathStr(t.path) : (t.path[t.path.length - 1] || '主页');
        const ic = node && node.type === 'drive' ? 'drive' : (t.path[0] === 'trash' ? 'recycle' : (t.path[0] === 'thispc' ? 'thispc' : 'folder'));
        return `<div class="wtab ${i === st.active ? 'active' : ''}" data-t="${i}">${Icon.html(ic, 16).replace('<svg', '<svg class="ficon"')}<span class="tt">${esc(title)}</span><span class="x" data-x="${i}">${Icon.glyph('close')}</span></div>`;
      }).join('') + `<button class="wtab-new" data-new="1" data-tip="新建标签页">${Icon.glyph('plus')}</button>`;
      el.onclick = e => {
        const x = e.target.closest('[data-x]');
        if (x) {
          const i = +x.dataset.x;
          if (st.tabs.length === 1) { WM.close(w); return; }
          st.tabs.splice(i, 1);
          st.active = Math.max(0, Math.min(st.active, st.tabs.length - 1));
          render(); return;
        }
        const t = e.target.closest('[data-t]');
        if (t) { st.active = +t.dataset.t; st.sel.clear(); render(); return; }
        if (e.target.closest('[data-new]')) { st.tabs.push({ path: ['home'], hist: [['home']], hi: 0 }); st.active = st.tabs.length - 1; render(); }
      };
    }

    function renderAddress() {
      const p = tab().path, crumbs = w.q('.ex-crumbs');
      const parts = [];
      if (p.length === 1 && ['home', 'thispc', 'gallery', 'trash'].includes(p[0])) {
        parts.push({ label: pathStr(p), path: p, icon: p[0] === 'home' ? 'home' : p[0] === 'gallery' ? 'image' : p[0] === 'trash' ? 'recycle' : 'thispc' });
      } else {
        p.forEach((seg, i) => parts.push({ label: seg, path: p.slice(0, i + 1), icon: i === 0 ? 'drive' : (resolve(p.slice(0, i + 1)) && resolve(p.slice(0, i + 1)).type === 'folder' && i === p.length - 1 && false ? 'folder' : null) }));
        if (p[0] === 'OneDrive') parts[0].icon = 'cloud';
      }
      crumbs.innerHTML = parts.map((c, i) =>
        (i ? `<span class="ex-crumb-sep">${Icon.glyph('chevron-right')}</span>` : '') +
        `<span class="ex-crumb" data-p="${c.path.join('|')}">${c.icon ? Icon.html(c.icon, 16) : ''}${esc(c.label)}</span>`
      ).join('');
      crumbs.onclick = e => {
        const c = e.target.closest('.ex-crumb');
        if (c) { e.stopPropagation(); go(c.dataset.p.split('|')); }
      };
    }

    function renderSide() {
      const p = tab().path, cur = p.join('|');
      const row = (label, icon, path, chev) => `<div class="ex-nav-item ${path.join('|') === cur ? 'sel' : ''}" data-path="${path.join('|')}">${chev ? `<span class="tw">${Icon.glyph(chev)}</span>` : '<span class="tw"></span>'}${Icon.html(icon, 16).replace('<svg', '<svg class="ni"')}<span class="nm">${label}</span></div>`;
      let html = row('主页', 'home', ['home'], null) + row('图库', 'image', ['gallery'], null) +
        row('OneDrive - 个人', 'onedrive', ['OneDrive'], 'chevron-down') +
        row('此电脑', 'thispc', ['thispc'], 'chevron-down') +
        row('回收站', 'recycle', ['trash'], null);
      if (p[0] === 'thispc' || (p.length && FS[p[0]] && FS[p[0]].type === 'drive')) {
        Object.keys(FS).filter(k => FS[k].type === 'drive').forEach(k => {
          html += `<div class="ex-nav-item ${p.join('|') === k ? 'sel' : ''}" data-path="${k}" style="padding-left:26px">${Icon.html('drive', 16).replace('<svg', '<svg class="ni"')}<span class="nm">${FS[k].label}</span></div>`;
        });
      }
      w.q('.ex-side').innerHTML = html;
    }

    function renderMain() {
      const p = tab().path, node = resolve(p), list = w.q('.ex-list');
      const search = st.search.trim().toLowerCase();
      let html = '';
      const searchTree = (rootNode, rootPath) => {
        const matches = [];
        const walk = (folder, base, depth) => {
          if (!folder?.children || depth > 6 || matches.length >= 200) return;
          Object.entries(folder.children).forEach(([name, value]) => {
            const path = base.concat(name);
            if (name.toLowerCase().includes(search)) matches.push({ name, node: value, path });
            if (value.children) walk(value, path, depth + 1);
          });
        };
        walk(rootNode, rootPath, 0);
        return matches;
      };
      const resultRows = matches => `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>` +
        matches.map(x => `<div class="ex-row" data-name="${esc(x.name)}" data-full="${esc(x.path.join('|'))}">${rowCells(x.name, x.node)}<div class="c">${esc(x.path.slice(0, -1).join('\\'))}</div></div>`).join('') +
        (!matches.length ? `<div class="ex-empty">没有找到包含“${esc(st.search.trim())}”的项目。</div>` : `<div class="ex-empty" style="padding:8px 16px">找到 ${matches.length} 个项目；双击结果可打开。</div>`);

      if (!node) { list.innerHTML = '<div class="ex-empty">此位置不可用。</div>'; return; }

      if (search && (node.type === 'thispc' || node.type === 'drive')) {
        const roots = node.type === 'thispc' ? Object.keys(FS).map(k => [FS[k], [k]]) : [[node, p]];
        const matches = roots.flatMap(([n, path]) => searchTree(n, path));
        st.searchResults = matches;
        html += `<div class="ex-section">搜索结果</div>` + resultRows(matches);
      } else if (node.type === 'home') {
        const quick = ['桌面', '文档', '下载', '图片', '音乐', '视频'].map(n => [n, ['C:', '用户', USER, n].join('|')]);
        html += `<div class="ex-section">快速访问</div><div class="ex-tiles">${quick.map(([n, pt]) => `<div class="ex-tile" data-name="${n}" data-path="${pt}">${Icon.html('folder', 48)}<div class="tx"><div class="t">${n}</div><div class="s">本地</div></div></div>`).join('')}</div>`;
        html += `<div class="ex-section">最近使用的文件</div>`;
        html += `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>`;
        const rec = recentFiles().filter(x => !search || x.name.toLowerCase().includes(search));
        html += rec.map(x => `<div class="ex-row" data-name="${esc(x.name)}" data-full="${esc(x.path.join('|'))}">${rowCells(x.name, x.node)}</div>`).join('');
        if (!rec.length) html += '<div class="ex-empty">没有匹配的项目。</div>';
      } else if (node.type === 'gallery') {
        const imgs = imageFiles().filter(x => !search || x.name.toLowerCase().includes(search));
        html += `<div class="ex-section">图片</div>` + (imgs.length
          ? `<div class="ex-grid">${imgs.map(x => `<div class="ex-grid-item" data-name="${esc(x.name)}" data-full="${esc(x.path.join('|'))}">${Icon.html('img', 48)}<span>${esc(x.name)}</span></div>`).join('')}</div>`
          : '<div class="ex-empty">没有匹配的图片。</div>');
      } else if (node.type === 'trash') {
        html += `<div class="ex-section">回收站</div>`;
        html += TRASH.length
          ? `<div class="ex-head"><div class="h">名称</div><div class="h">原位置</div><div class="h">类型</div><div class="h">操作</div></div>` +
            TRASH.map((t, i) => `<div class="ex-row" data-trash="${i}"><div class="c1">${Icon.html(t.icon || 'doc', 16)}<span>${esc(t.name)}</span></div>` +
              `<div class="c">${esc(t.from || '桌面')}</div><div class="c">${esc(TYPE_LABEL[t.kind] || t.kind || '文件')}</div>` +
              `<div class="c"><button class="btn" data-restore="${i}">还原</button> <button class="btn" data-purge="${i}">删除</button></div></div>`).join('') +
            `<div style="padding:12px 16px"><button class="btn" data-empty="1">清空回收站</button></div>`
          : '<div class="ex-empty">回收站为空。</div>';
      } else if (node.type === 'thispc') {
        html += `<div class="ex-section">设备和驱动器</div><div class="ex-tiles">${Object.entries(FS).filter(([, v]) => v.type === 'drive').map(([k, v]) => {
          const pct = Math.round(v.used / v.total * 100);
          return `<div class="ex-tile" data-name="${k}" style="height:76px">${Icon.html('drive', 48)}<div class="tx" style="flex:1"><div class="t">${v.label}</div><div style="height:4px;border-radius:2px;background:rgba(255,255,255,.16);margin:6px 0 4px"><div style="width:${pct}%;height:100%;border-radius:2px;background:var(--accent-fill-default)"></div></div><div class="s">${v.total - v.used} GB 可用，共 ${v.total} GB</div></div></div>`;
        }).join('')}</div>`;
        html += `<div class="ex-section">文件夹</div><div class="ex-tiles">${items(FS['C:']).map(it => `<div class="ex-tile" data-name="${esc(it.name)}">${Icon.html('folder', 48)}<div class="tx"><div class="t">${esc(it.name)}</div><div class="s">本地磁盘 (C:)</div></div></div>`).join('')}</div>`;
      } else if (node.type === 'drive') {
        const arr = items(node);
        html += `<div class="ex-section">${esc(node.label)}</div>` + (st.view === 'grid'
          ? `<div class="ex-grid">${arr.map(it => `<div class="ex-grid-item" data-name="${esc(it.name)}">${Icon.html(iconFor(it), 48)}<span>${esc(it.name)}</span></div>`).join('')}</div>`
          : `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>` + arr.map(it => `<div class="ex-row" data-name="${esc(it.name)}">${rowCells(it.name, it)}</div>`).join(''));
      } else {
        let arr;
        st.searchResults = null;
        if (search) {
          const matches = [];
          const walk = (folder, base, depth) => {
            if (!folder || !folder.children || depth > 5 || matches.length >= 200) return;
            Object.entries(folder.children).forEach(([name, value]) => {
              const path = base.concat(name);
              if (name.toLowerCase().includes(search)) matches.push({ name, node: value, path });
              if (value.type === 'folder') walk(value, path, depth + 1);
            });
          };
          walk(node, p, 0);
          st.searchResults = matches;
          arr = matches.map(x => ({ ...x.node, name: x.name, fullPath: x.path }));
        } else {
          arr = items(node).map(it => ({ ...it, fullPath: p.concat(it.name) }));
        }
        const grid = st.view === 'grid' && !search;
        const fullAttr = it => ` data-full="${esc((it.fullPath || p.concat(it.name)).join('|'))}"`;
        html += grid
          ? `<div class="ex-grid">${arr.map(it => `<div class="ex-grid-item" data-name="${esc(it.name)}"${fullAttr(it)}>${Icon.html(iconFor(it), 48)}<span>${esc(it.name)}</span></div>`).join('')}</div>`
          : `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>` + arr.map(it => `<div class="ex-row" data-name="${esc(it.name)}"${fullAttr(it)}>${rowCells(it.name, it)}${search && it.fullPath ? `<div class="c">${esc(it.fullPath.slice(0, -1).join('\\'))}</div>` : ''}</div>`).join('');
        if (!arr.length) html += `<div class="ex-empty">${search ? `没有找到包含“${esc(search)}”的项目。` : '此文件夹为空。'}</div>`;
        else if (search) html += `<div class="ex-empty" style="padding:8px 16px">在当前位置递归找到 ${arr.length} 个项目；双击结果可打开。</div>`;
      }
      list.innerHTML = html;

      // 选中态
      list.querySelectorAll('[data-name]').forEach(el => el.classList.toggle('sel', st.sel.has(el.dataset.name)));

      // 重命名输入
      if (st.editing) {
        const row = list.querySelector(`[data-name="${CSS.escape(st.editing)}"] .c1 span`) || list.querySelector(`[data-name="${CSS.escape(st.editing)}"] span`);
        if (row) {
          const old = st.editing;
          const inp = h(`<input class="rename" value="${esc(old)}">`);
          row.replaceWith(inp);
          inp.focus(); inp.select();
          const done = ok => {
            const v = inp.value.trim();
            const full = st.lastFull && st.lastFull.at(-1) === old ? st.lastFull : null;
            const hit = ok && v && v !== old ? locate(old, full) : null;
            if (hit) {
              if (hit.parent.children[v]) Shell.toast('重命名', '同名项目已存在。');
              else {
                hit.parent.children[v] = hit.node;
                delete hit.parent.children[old];
                st.sel = new Set([v]);
              }
            }
            st.editing = null; render();
          };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
          inp.addEventListener('blur', () => done(true));
        }
      }
    }

    function rowCells(name, it) {
      const editing = st.editing === name;
      return `<div class="c1">${Icon.html(iconFor(it), 16)}${editing ? '<span></span>' : `<span>${esc(name)}</span>`}</div>` +
        `<div class="c">${it.modified || ''}</div><div class="c">${TYPE_LABEL[it.type === 'folder' ? 'folder' : it.kind] || '文件'}</div><div class="c">${it.size || ''}</div>`;
    }

    function updateSelection() {
      w.q('.ex-list').querySelectorAll('[data-name]').forEach(el => el.classList.toggle('sel', st.sel.has(el.dataset.name)));
      renderStatus();
    }

    function renderStatus() {
      const node = resolve(tab().path);
      const total = node && node.children ? Object.keys(node.children).length : (node && node.type === 'home' ? recentFiles().length : (node && node.type === 'trash' ? TRASH.length : 0));
      w.q('.ex-status').innerHTML = `<span>${total} 个项目${st.sel.size ? ` · 已选择 ${st.sel.size} 项` : ''}</span><span class="sp"></span>
        <button class="view-btn ${st.view === 'details' ? 'on' : ''}" data-view="details" data-tip="详细信息">${Icon.glyph('details')}</button>
        <button class="view-btn ${st.view === 'grid' ? 'on' : ''}" data-view="grid" data-tip="大图标">${Icon.glyph('grid')}</button>`;
      const hasSel = st.sel.size > 0;
      w.root.querySelectorAll('[data-cmd="cut"],[data-cmd="copy"],[data-cmd="share"],[data-cmd="del"]').forEach(b => b.disabled = !hasSel);
      w.root.querySelector('[data-cmd="paste"]').disabled = !st.clip;
      w.root.querySelector('[data-cmd="rename"]').disabled = st.sel.size !== 1;
    }

    function render() {
      renderTabs(); renderAddress(); renderSide(); renderMain(); renderStatus();
      w.title = '文件资源管理器';
      const t = tab();
      const nb = w.root.querySelector('[data-nav=back]'), nf = w.root.querySelector('[data-nav=fwd]'), nu = w.root.querySelector('[data-nav=up]');
      if (nb) nb.disabled = t.hi === 0;
      if (nf) nf.disabled = t.hi >= t.hist.length - 1;
      if (nu) nu.disabled = t.path.length <= 1;
      fsChanged();
    }

    w.go = go;
    return w;
  }

  /* ======================= 设置 ======================= */
  const ACCENTS = [
    { name: '默认蓝', base: '#0078D4', l1: '#4CC2FF', l2: '#60CDFF', l3: '#98ECFE' },
    { name: '紫', base: '#8764B8', l1: '#B4A0FF', l2: '#C2A5FF', l3: '#D9C8FF' },
    { name: '玫红', base: '#C30052', l1: '#FF7EB6', l2: '#FF8FC0', l3: '#FFB3D4' },
    { name: '红', base: '#E81123', l1: '#FF8080', l2: '#FF8A8A', l3: '#FFB3B3' },
    { name: '橙', base: '#F7630C', l1: '#FFB26B', l2: '#FFBC7D', l3: '#FFD3A8' },
    { name: '绿', base: '#107C10', l1: '#5AE0A0', l2: '#6FE0A8', l3: '#A6F0CB' },
    { name: '青', base: '#038387', l1: '#4FD6D6', l2: '#60DDDD', l3: '#A0EEEE' },
    { name: '灰', base: '#7A7574', l1: '#B9B4B3', l2: '#C4BFBD', l3: '#DAD6D5' }
  ];

  const NAV = [
    { id: 'system', name: '系统', icon: 'pc' },
    { id: 'bluetooth', name: '蓝牙和其他设备', icon: 'bluetooth' },
    { id: 'network', name: '网络和 Internet', icon: 'globe' },
    { id: 'personalization', name: '个性化', icon: 'image' },
    { id: 'apps', name: '应用', icon: 'apps' },
    { id: 'accounts', name: '帐户', icon: 'user' },
    { id: 'time', name: '时间和语言', icon: 'clock' },
    { id: 'gaming', name: '游戏', icon: 'play' },
    { id: 'accessibility', name: '辅助功能', icon: 'accessibility' },
    { id: 'privacy', name: '隐私和安全性', icon: 'lock' },
    { id: 'update', name: 'Windows 更新', icon: 'refresh', badge: '1' }
  ];

  const GENERIC = {
    bluetooth: [['蓝牙', () => SET.btOn ? `已开启 · 可发现：${SET.btDiscoverable ? '是' : '否'}` : '已关闭', 'bluetooth', 'bluetooth'], ['设备', '配对、连接和管理音频与输入设备', 'drive', 'devices'], ['打印机和扫描仪', '添加设备并查看打印队列', 'image', 'printers']],
    network: [['WLAN', () => SET.airplane ? '飞行模式已开启' : SET.wifiOn ? (SET.wifiNetwork ? `已连接：${SET.wifiNetwork}` : '已开启，未连接') : '已关闭', 'wifi', 'wifi'], ['以太网', () => SET.ethernetOn ? '已连接 · 1 Gbps' : '未连接', 'drive', 'ethernet'], ['VPN', () => SET.vpnOn ? '已连接：Contoso VPN' : '未连接', 'lock', 'vpn'], ['移动热点', () => SET.hotspotOn ? '已开启 · 8 台设备可连接' : '已关闭', 'cast', 'hotspot'], ['代理', () => SET.proxyOn ? '使用手动代理' : '自动检测设置', 'globe', 'proxy']],
    apps: [['已安装的应用', () => `${STORE_ITEMS.length} 个可管理的应用`, 'apps', 'installedApps'], ['默认应用', '为文件和链接设置默认值', 'doc', 'defaultApps'], ['可选功能', '添加或删除 Windows 功能', 'plus', 'optionalApps']],
    accounts: [['你的信息', () => SET.accountName, 'user', 'yourInfo'], ['电子邮件和帐户', () => SET.accountEmail, 'mail', 'emailAccounts'], ['登录选项', '无密码登录和账户安全', 'lock', 'signin']],
    time: [['日期和时间', () => SET.autoTime ? `自动同步 · ${nowStr().slice(0, 10)}` : '手动设置日期和时间', 'clock', 'dateTime'], ['语言和区域', () => `${SET.language} · ${SET.region}`, 'globe', 'language'], ['附加时钟', '添加和管理其他时区时钟', 'plus', 'extraClocks']],
    gaming: [['游戏栏', () => SET.gameBar ? '已开启' : '已关闭', 'play', 'gaming'], ['捕获', () => SET.captures ? '截图和录制已开启' : '捕获已关闭', 'camera', 'captures'], ['游戏模式', () => SET.gameMode ? '已开启' : '已关闭', 'star', 'gaming']],
    accessibility: [['视觉', () => `文本 ${SET.textSize}% · ${SET.contrast ? '对比度主题' : '默认对比度'}`, 'eye', 'vision'], ['听觉', () => SET.captions ? '实时字幕已开启' : '实时字幕已关闭', 'volume', 'hearing'], ['交互', () => SET.stickyKeys ? '粘滞键已开启' : '键盘、鼠标和语音', 'accessibility', 'interaction']],
    privacy: [['Windows 安全中心', '设备保护状态与安全通知', 'lock', 'security'], ['搜索权限', () => `安全搜索：${SET.safeSearch}`, 'search', 'searchPrivacy'], ['诊断和反馈', () => SET.diagnostics ? '发送可选诊断数据' : '仅发送必需诊断数据', 'info', 'diagnostics']],
    update: [['Windows 更新', () => SET.updatePaused ? '更新已暂停' : `上次检查：${SET.lastCheck}`, 'refresh', 'windowsUpdate'], ['传递优化', () => SET.deliveryOptimization ? '已开启' : '已关闭', 'download', 'delivery'], ['高级选项', () => SET.autoUpdate ? '自动接收更新' : '手动检查更新', 'settings', 'updateOptions']]
  };

  const SET = {
    brightness: 100, night: false, scale: '100%', rotate: '横向',
    volume: 62, mute: false, outDev: '扬声器 (Realtek)', inDev: '麦克风阵列',
    notifOn: true, dnd: false, eco: false, sleepAfter: '15 分钟',
    snap: true, tvBtn: true, rdp: false, accentName: '默认蓝', dark: true,
    lockDetail: true, dockAuto: false,
    btOn: false, btDiscoverable: false, btName: 'DESKTOP-WIN11',
    wifiOn: true, wifiNetwork: 'Office-5G', ethernetOn: false, vpnOn: false, hotspotOn: false, metered: false,
    airplane: false, proxyOn: false,
    accountName: USER, accountEmail: 'jack@outlook.com', avatarColor: '#0078d4',
    syncEnabled: true, helloPin: true, accountNotifications: true,
    autoTime: true, timeZone: '(UTC+08:00) 北京，重庆，香港特别行政区',
    timeFormat: '24 小时', language: '中文（简体，中国）', region: '中国',
    gameBar: true, captures: true, gameMode: true,
    textSize: 100, contrast: false, narrator: false, animations: true, captions: true, stickyKeys: false,
    locationAccess: true, cameraAccess: true, micAccess: true, diagnostics: false, advertisingId: false,
    safeSearch: '中等', securityNotifications: true,
    autoUpdate: true, otherUpdates: false, deliveryOptimization: true, updatePaused: false,
    lastCheck: '今天 09:12', pcName: 'DESKTOP-WIN11', transparency: true,
    uiFont: 'Microsoft YaHei UI', uiFontSize: 14,
    defaultTxt: '记事本', defaultImg: '照片', defaultHttp: 'Microsoft Edge'
  };
  Object.assign(SET, readStore('settings', {}));
  if (SET.language !== '中文（简体，中国）') SET.language = '中文（简体，中国）';
  if (SET.dark === false) SET.dark = true;
  if (!['100%', '125%', '150%'].includes(SET.scale)) SET.scale = '100%';
  let ACCENT = ACCENTS.find(a => a.name === SET.accentName) || ACCENTS[0];
  function applyAccent(a) {
    ACCENT = a;
    const s = document.documentElement.style;
    s.setProperty('--accent', a.base);
    s.setProperty('--accent-light1', a.l1);
    s.setProperty('--accent-light2', a.l2);
    s.setProperty('--accent-light3', a.l3);
    s.setProperty('--accent-fill-default', a.l2);
    s.setProperty('--accent-text', a.l3);
  }

  /* 详情页：每一行都必须有可操作的控件（开关 / 滑块 / 下拉 / 按钮） */
  const DETAILS = {
    display: { title: '显示', parent: 'system', rows: [
      ['sun', '亮度', '调整屏幕亮度', 'slider', 'brightness', 100, 20, 100],
      ['moon', '夜间模式', '使用暖色调保护眼睛', 'switch', 'night', false],
      ['pc', '缩放', '更改文本、应用和其他项目的大小', 'select', 'scale', '100%', ['100%', '125%', '150%']],
      ['pc', '显示方向偏好', '仅保存方向偏好；浏览器不能旋转整个桌面', 'select', 'rotate', '横向', ['横向', '纵向', '横向（翻转）', '纵向（翻转）']],
      ['image', '高级显示', '1920 × 1080 · 60 Hz · 8 位', 'info']
    ] },
    sound: { title: '声音', parent: 'system', rows: [
      ['volume', '主音量', '调整系统音量', 'slider', 'volume', 62, 0, 100],
      ['volume-mute', '静音', '关闭所有声音', 'switch', 'mute', false],
      ['drive', '输出设备', '选择播放声音的设备', 'select', 'outDev', '扬声器 (Realtek)', ['扬声器 (Realtek)', '耳机', '显示器 (HDMI)']],
      ['mic', '输入设备', '选择录制声音的设备', 'select', 'inDev', '麦克风阵列', ['麦克风阵列', '外接麦克风']],
      ['bell', '测试声音', '播放测试音', 'button', 'testSound', '播放']
    ] },
    notification: { title: '通知', parent: 'system', rows: [
      ['bell', '来自应用和系统的警报', '获取来自应用和系统的通知', 'switch', 'notifOn', true],
      ['moon', '请勿打扰', '隐藏通知横幅', 'switch', 'dnd', false],
      ['bell', '清除所有通知', '清空通知中心', 'button', 'clearNotifs', '清除']
    ] },
    power: { title: '电源和电池', parent: 'system', rows: [
      ['leaf', '节电模式', '延长电池续航', 'switch', 'eco', false],
      ['sleep', '睡眠超时', '接通电源后多久进入睡眠', 'select', 'sleepAfter', '15 分钟', ['5 分钟', '15 分钟', '30 分钟', '从不']],
      ['battery', '电池', '92% · 剩余约 6 小时', 'info'],
      ['sleep', '立即睡眠', '关闭屏幕并进入睡眠状态', 'button', 'sleepNow', '睡眠'],
      ['power', '立即关机', '关闭电脑', 'button', 'shutdownNow', '关机'],
      ['refresh', '立即重启', '重新启动电脑', 'button', 'restartNow', '重启']
    ] },
    storage: { title: '存储', parent: 'system', rows: () => [
      ['drive', '本地磁盘 (C:)', `已用 ${FS['C:'].used} GB / 共 ${FS['C:'].total} GB`, 'info'],
      ['drive', '数据 (D:)', `已用 ${FS['D:'].used} GB / 共 ${FS['D:'].total} GB`, 'info'],
      ['trash', '临时文件', SET.tempCleaned ? '临时文件已清理' : '约 12 GB 临时文件可清理', 'button', 'cleanTemp', SET.tempCleaned ? '已清理' : '清理']
    ] },
    multitask: { title: '多任务处理', parent: 'system', rows: [
      ['grid', '贴靠窗口', '拖动窗口到屏幕边缘时自动贴靠', 'switch', 'snap', true],
      ['apps', '任务视图按钮', '在任务栏显示任务视图按钮', 'switch', 'tvBtn', true],
      ['pc', 'Alt + Tab', '在打开的窗口之间切换', 'info']
    ] },
    remote: { title: '远程桌面', parent: 'system', rows: [
      ['pc', '启用远程桌面', '仅保存偏好；网页不会开放真实远程连接', 'switch', 'rdp', false],
      ['pc', '电脑名称', () => SET.pcName, 'info']
    ] },
    about: { title: '系统信息', parent: 'system', rows: [
      ['pc', '设备名称', () => SET.pcName, 'info'],
      ['pc', '处理器', 'Web Runtime 4.0', 'info'],
      ['drive', '机带 RAM', '16.0 GB', 'info'],
      ['lock', '设备 ID', '8F3A-4C21-9E77', 'info'],
      ['info', '系统类型', '64 位操作系统，基于 Web 的处理器', 'info'],
      ['windows-color', 'Windows 规格', 'Windows 11 专业版 · 24H2 · 26100.2033', 'info'],
      ['save', '重命名这台电脑', '名称保存在此演示环境，重启后完全生效', 'button', 'renamePc', '重命名']
    ] },
    background: { title: '背景', parent: 'personalization', custom: 'wp' },
    colors: { title: '颜色', parent: 'personalization', custom: 'sw' },
    theme: { title: '主题', parent: 'personalization', rows: [
      ['image', '当前主题', 'Windows 11 深色 · 极光', 'info'],
      ['sun', '主题色', '切换主题强调色', 'select', 'accentName', '默认蓝', ACCENTS.map(a => a.name)],
      ['moon', '深色模式', '此复刻使用固定 Win11 深色主题；浅色模式未提供', 'info']
    ] },
    lockscreen: { title: '锁屏界面', parent: 'personalization', rows: [
      ['lock', '立即锁定', '锁定电脑并显示锁屏界面', 'button', 'lockNow', '锁定'],
      ['image', '锁屏背景', '与桌面壁纸相同', 'info'],
      ['clock', '在锁屏界面上显示详细状态', '当前锁屏仅显示时间和日期；此偏好会保存', 'switch', 'lockDetail', true]
    ] },
    taskbar: { title: '任务栏', parent: 'personalization', rows: [
      ['list', '自动隐藏任务栏', '鼠标移到底部时显示', 'switch', 'dockAuto', false],
      ['apps', '显示任务视图按钮', '在任务栏显示任务视图按钮', 'switch', 'tvBtn', true],
      ['settings', '任务管理器', '查看正在运行的应用', 'button', 'openTaskmgr', '打开']
    ] },
    fonts: { title: '字体', parent: 'personalization', rows: [
      ['text', 'Microsoft YaHei UI', '默认界面字体', 'info'],
      ['text', 'Cascadia Mono', '等宽字体', 'info'],
      ['text', 'Segoe UI Variable', '西文字体', 'info']
    ] },
    keyboard: { title: '键盘', parent: 'accessibility', rows: [
      ['accessibility', '粘滞键', '一次按一个键执行组合快捷键', 'switch', 'stickyKeys'],
      ['settings', '筛选键', '忽略短暂或重复的按键', 'switch', 'filterKeys'],
      ['text', '重复延迟', '调整按住按键后开始重复的等待时间', 'select', 'keyDelay', '短', ['最短', '短', '长', '最长']],
      ['text', '光标闪烁速度', '调整文本光标的闪烁频率', 'slider', 'cursorBlink', 50, 0, 100]
    ] },
    appAdvanced: { title: '应用高级设置', parent: 'apps', rows: () => {
      const it = STORE_ITEMS.find(x => x.id === SET.selectedApp);
      if (!it) return [['apps', '未选择应用', '返回已安装应用列表选择项目', 'info']];
      return [
        [it.icon, it.name, `${it.dev} · ${it.size}`, 'info'],
        ['download', '应用内下载', '允许此应用保存内容到本地虚拟文件系统', 'switch', `appDownload:${it.id}`, true],
        ['bell', '应用通知', '允许显示来自此应用的通知', 'switch', `appNotify:${it.id}`, true],
        ['refresh', '重置应用数据', '清除此应用保存的本地状态（部分系统数据除外）', 'button', `resetApp:${it.id}`, '重置'],
        ['trash', STORE_INSTALLED.has(it.id) ? '卸载' : '从库中移除', '从本机应用列表移除；网页内置应用仍可重新获取', 'button', `uninstallApp:${it.id}`, '卸载']
      ];
    } }
  };
  const BT_DEVICES = readStore('btDevices', [
    { name: 'MX Master 3S', kind: '鼠标', icon: 'pc', connected: false },
    { name: 'WH-1000XM5', kind: '耳机', icon: 'volume', connected: true }
  ]);
  const PRINTERS = readStore('printers', [{ name: 'Microsoft Print to PDF', status: '就绪', isDefault: true }]);
  const VPN_PROFILES = readStore('vpnProfiles', [{ name: 'Contoso VPN', server: 'vpn.contoso.example', connected: false }]);
  const CLOCKS = readStore('extraClocks', []);
  const INSTALLED_OPTIONAL = readStore('optionalFeatures', ['Microsoft 打印到 PDF', '旧版组件']);
  const UPDATE_HISTORY = readStore('updateHistory', [{ t: '今天 09:12', title: 'Windows 安全中心更新 KB5034441', status: '已安装' }]);
  const LANGUAGE_PACKS = readStore('languagePacks', ['中文（简体，中国）']);
  const EXTRA_ACCOUNTS = readStore('extraAccounts', []);
  let globalAlarmKey = '';
  setInterval(() => {
    const d = new Date(), hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    if (hm !== globalAlarmKey) {
      globalAlarmKey = hm;
      readStore('clockAlarms', []).filter(a => a.on && a.t === hm).forEach(a => notify('闹钟', `${a.t} · ${a.l}`));
    }
  }, 5000);

  /* 导航下的真实二级页；rows 可动态生成，避免“一个页面只有一个开关”。 */
  const EXTRA_DETAILS = {
    bluetooth: { title: '蓝牙', parent: 'bluetooth', rows: () => [
      ['bluetooth', '蓝牙', SET.btOn ? '允许此设备连接蓝牙设备' : '蓝牙已关闭', 'switch', 'btOn'],
      ['search', '可发现', SET.btDiscoverable ? '其他蓝牙设备可以发现此电脑' : '仅已配对设备可连接', 'switch', 'btDiscoverable'],
      ['pc', '设备名称', '其他设备看到的电脑名称', 'text', 'btName'],
      ['plus', '添加设备', '配对鼠标、键盘、耳机或其他设备', 'button', 'pairDevice', '添加设备']
    ].concat(BT_DEVICES.map((d, i) => [d.icon, d.name, `${d.kind} · ${d.connected ? '已连接' : '已配对'}`, 'button', `btConnect:${i}`, d.connected ? '断开' : '连接'])) },
    devices: { title: '设备', parent: 'bluetooth', rows: () => BT_DEVICES.map((d, i) => [d.icon, d.name, d.kind, 'button', `btRemove:${i}`, '删除设备']).concat([['plus', '添加设备', '搜索并配对新的蓝牙设备', 'button', 'pairDevice', '添加']]) },
    printers: { title: '打印机和扫描仪', parent: 'bluetooth', rows: () => PRINTERS.map((p, i) => ['image', p.name, `${p.status}${p.isDefault ? ' · 默认打印机' : ''}`, 'button', `printerTest:${i}`, '打印测试页']).concat([['plus', '添加打印机或扫描仪', '在本地和网络中查找设备', 'button', 'addPrinter', '添加设备']]) },
    wifi: { title: 'WLAN', parent: 'network', rows: () => {
      const networks = [['Office-5G', '已连接，安全'], ['Guest', '可连接'], ['Coffee Shop', '信号较弱']];
      return [['wifi', 'WLAN', SET.wifiOn ? '无线网卡已启用' : '无线网卡已关闭', 'switch', 'wifiOn'],
        ['globe', '随机硬件地址', '连接网络时使用随机 MAC 地址', 'switch', 'randomMac'],
        ['wifi', '按流量计费', '减少后台数据用量', 'switch', 'metered']
      ].concat(SET.wifiOn && !SET.airplane ? networks.map(([n]) => ['wifi', n, SET.wifiNetwork === n ? '已连接，安全' : '可连接', 'button', `wifiConnect:${n}`, SET.wifiNetwork === n ? '断开' : '连接']) : []);
    } },
    ethernet: { title: '以太网', parent: 'network', rows: [
      ['drive', '以太网', SET.ethernetOn ? '已连接 · 1 Gbps' : '未连接', 'switch', 'ethernetOn'],
      ['globe', 'IP 分配', SET.autoIp ? '自动 (DHCP)' : '手动', 'select', 'ipMode', '自动 (DHCP)', ['自动 (DHCP)', '手动']],
      ['info', 'IPv4 地址', SET.ethernetOn ? '192.168.1.108' : '未分配', 'info']
    ] },
    vpn: { title: 'VPN', parent: 'network', rows: () => [['lock', '允许 VPN 连接', '连接到工作或学校网络', 'switch', 'vpnOn']].concat(VPN_PROFILES.map((v, i) => ['lock', v.name, v.server, 'button', `vpnConnect:${i}`, SET.vpnOn ? '断开' : '连接'])).concat([['plus', '添加 VPN 连接', '保存新的 VPN 配置', 'button', 'addVpn', '添加 VPN']]) },
    hotspot: { title: '移动热点', parent: 'network', rows: [
      ['cast', '移动热点', SET.hotspotOn ? '正在共享 Office-5G' : '热点已关闭', 'switch', 'hotspotOn'],
      ['pc', '网络名称', '其他设备搜索到的名称', 'text', 'hotspotName'],
      ['lock', '密码', '至少 8 个字符', 'text', 'hotspotPassword'],
      ['globe', '共享我的 Internet 连接', '选择用于共享的网络', 'select', 'hotspotSource', 'WLAN', ['WLAN', '以太网']]
    ] },
    proxy: { title: '代理', parent: 'network', rows: [
      ['globe', '使用代理服务器', '通过手动代理转发网络请求', 'switch', 'proxyOn'],
      ['globe', '代理地址', '例如 127.0.0.1:7890', 'text', 'proxyAddress'],
      ['save', '保存代理设置', '应用地址和端口配置', 'button', 'saveProxy', '保存']
    ] },
    installedApps: { title: '已安装的应用', parent: 'apps', custom: 'appsList' },
    defaultApps: { title: '默认应用', parent: 'apps', rows: [
      ['doc', '文本文件 (.txt)', '选择打开文本文件的应用', 'select', 'defaultTxt', '记事本', ['记事本', '终端']],
      ['image', '图片 (.jpg/.png)', '选择打开图片的应用', 'select', 'defaultImg', '照片', ['照片', '画图']],
      ['globe', 'Web 浏览器', '打开网页和链接', 'select', 'defaultHttp', 'Microsoft Edge', ['Microsoft Edge']],
      ['save', '重置默认值', '恢复系统推荐的文件关联', 'button', 'resetDefaults', '重置']
    ] },
    optionalApps: { title: '可选功能', parent: 'apps', rows: () => INSTALLED_OPTIONAL.map((n, i) => ['plus', n, '已安装', 'button', `removeOptional:${i}`, '卸载']).concat([['plus', '添加可选功能', '安装字体、语言和管理工具', 'button', 'addOptional', '查看功能']]) },
    yourInfo: { title: '你的信息', parent: 'accounts', rows: [
      ['user', '显示名称', '显示在登录屏幕和账户菜单中', 'text', 'accountName'],
      ['mail', '账户电子邮件', '用于同步和 Microsoft 服务', 'text', 'accountEmail'],
      ['image', '头像颜色', '更改本地账户头像背景', 'select', 'avatarColor', '#0078d4', ['#0078d4', '#8764b8', '#c30052', '#107c10', '#f7630c']],
      ['save', '保存账户资料', '更新本机显示名称和电子邮件', 'button', 'saveProfile', '保存']
    ] },
    emailAccounts: { title: '电子邮件和帐户', parent: 'accounts', rows: () => [
      ['mail', SET.accountEmail, 'Microsoft 帐户 · 已同步', 'button', 'syncAccount', '立即同步'],
      ['cloud', '同步设置', '在设备间同步主题、语言和偏好', 'switch', 'syncEnabled'],
      ['plus', '添加帐户', '添加电子邮件、工作或学校帐户', 'button', 'addAccount', '添加帐户']
    ] },
    signin: { title: '登录选项', parent: 'accounts', rows: [
      ['lock', '无密码登录', '已启用：点击锁屏、用户区域或“登录”按钮即可进入桌面', 'info'],
      ['bell', '账户通知', '接收账户安全和验证通知', 'switch', 'accountNotifications'],
      ['user', '账户显示名称', () => SET.accountName, 'button', 'manageAccount', '管理账户'],
      ['info', '账户类型', '管理员 · 本地账户 · 不保存密码或 PIN', 'info']
    ] },
    dateTime: { title: '日期和时间', parent: 'time', rows: [
      ['clock', '自动设置时间', '与 Internet 时间服务器同步', 'switch', 'autoTime'],
      ['globe', '时区', '选择所在时区', 'select', 'timeZone', '(UTC+08:00) 北京，重庆，香港特别行政区', ['(UTC+08:00) 北京，重庆，香港特别行政区', '(UTC+09:00) 东京，大阪', '(UTC+00:00) 伦敦', '(UTC-05:00) 纽约']],
      ['clock', '时间格式', '选择 12 小时或 24 小时制', 'select', 'timeFormat', '24 小时', ['24 小时', '12 小时']],
      ['refresh', '立即同步', '重新获取系统时间', 'button', 'syncTime', '立即同步']
    ] },
    language: { title: '语言和区域', parent: 'time', rows: [
      ['globe', 'Windows 显示语言', '当前界面仅提供简体中文', 'select', 'language', '中文（简体，中国）', ['中文（简体，中国）']],
      ['globe', '国家或地区', '影响应用和区域格式', 'select', 'region', '中国', ['中国', '美国', '英国', '日本']],
      ['text', '区域格式', '保存首选格式；当前应用文本仍为中文', 'select', 'localeFormat', '中文（简体，中国）', ['中文（简体，中国）', 'English (United States)']],
      ['clock', '当前本地时间', () => { try { return new Intl.DateTimeFormat(SET.localeFormat, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: SET.timeFormat === '12 小时' }).format(new Date()); } catch (_) { return nowStr(); } }, 'info'],
      ['plus', '添加语言', '安装其他显示语言', 'button', 'addLanguage', '添加语言']
    ] },
    extraClocks: { title: '附加时钟', parent: 'time', rows: () => CLOCKS.map((z, i) => ['clock', z, '在通知中心显示', 'button', `removeClock:${i}`, '删除']).concat([['plus', '添加时钟', '选择要显示的其他时区', 'select', 'newClockZone', '东京', ['东京', '伦敦', '纽约', '悉尼']], ['clock', '添加所选时区', '保存一个附加时钟', 'button', 'addClock', '添加']]) },
    gaming: { title: '游戏', parent: 'gaming', rows: [
      ['play', 'Xbox Game Bar', '使用控制器上的 Xbox 按钮打开', 'switch', 'gameBar'],
      ['star', '游戏模式', '优化电脑上的游戏体验', 'switch', 'gameMode'],
      ['camera', '捕获', '允许录制游戏剪辑和截图', 'switch', 'captures'],
      ['apps', '打开 Xbox', '查看游戏库和成就', 'button', 'openXbox', '打开 Xbox']
    ] },
    captures: { title: '捕获', parent: 'gaming', rows: [
      ['camera', '录制发生的事情', '保存刚才的游戏片段', 'switch', 'captures'],
      ['image', '截图保存位置', '捕获的图片保存到图片文件夹', 'button', 'openCaptures', '打开文件夹'],
      ['save', '保存捕获位置', '将当前图片文件夹作为保存位置', 'button', 'captureLocation', '应用']
    ] },
    vision: { title: '视觉', parent: 'accessibility', rows: [
      ['text', '文本大小', '放大整个系统中的文本', 'slider', 'textSize', 100, 100, 200],
      ['eye', '对比度主题', '使用更高对比度的颜色', 'switch', 'contrast'],
      ['volume', '讲述人', '朗读屏幕上的内容（演示）', 'switch', 'narrator'],
      ['sun', '动画效果', '显示窗口和控件动画', 'switch', 'animations']
    ] },
    hearing: { title: '听觉', parent: 'accessibility', rows: [
      ['bell', '实时字幕', '为音频生成字幕（演示状态）', 'switch', 'captions'],
      ['volume', '音频警报', '系统通知时播放声音', 'switch', 'audioAlerts']
    ] },
    interaction: { title: '交互', parent: 'accessibility', rows: [
      ['accessibility', '粘滞键', '一次按一个键执行组合快捷键', 'switch', 'stickyKeys'],
      ['pc', '鼠标键', '使用数字小键盘控制鼠标', 'switch', 'mouseKeys'],
      ['settings', '键盘设置', '调整重复延迟和光标闪烁', 'button', 'keyboardSettings', '打开']
    ] },
    security: { title: 'Windows 安全中心', parent: 'privacy', rows: [
      ['lock', '实时保护', '扫描设备上的文件和应用', 'switch', 'realtimeProtection'],
      ['bell', '安全通知', '接收威胁和操作建议', 'switch', 'securityNotifications'],
      ['search', '上次快速扫描', '今天 09:12 · 未发现威胁', 'info'],
      ['refresh', '立即扫描', '运行模拟快速安全扫描', 'button', 'scanNow', '立即扫描']
    ] },
    searchPrivacy: { title: '搜索权限', parent: 'privacy', rows: [
      ['search', '安全搜索', '控制 Web 搜索中的成人内容', 'select', 'safeSearch', '中等', ['严格', '中等', '关闭']],
      ['search', '搜索历史记录', '在此设备上保存搜索记录', 'switch', 'searchHistory'],
      ['trash', '清除搜索历史记录', '删除本机保存的搜索词', 'button', 'clearSearchHistory', '清除']
    ] },
    diagnostics: { title: '诊断和反馈', parent: 'privacy', rows: [
      ['info', '可选诊断数据', '发送更多使用情况和诊断信息', 'switch', 'diagnostics'],
      ['search', '广告 ID', '允许应用使用广告 ID', 'switch', 'advertisingId'],
      ['info', '反馈频率', '选择 Windows 询问反馈的频率', 'select', 'feedbackFreq', '自动', ['自动', '经常', '从不']]
    ] },
    windowsUpdate: { title: 'Windows 更新', parent: 'update', rows: () => [
      ['refresh', '自动获取更新', '在可用时自动下载并安装更新', 'switch', 'autoUpdate'],
      ['clock', '暂停更新', SET.updatePaused ? '更新已暂停 7 天' : '更新当前正常', 'switch', 'updatePaused'],
      ['info', '上次检查时间', SET.lastCheck, 'info'],
      ['refresh', '检查更新', '联机检查最新更新（模拟）', 'button', 'checkUpdates', '检查更新']
    ].concat((SET.showAllUpdates ? UPDATE_HISTORY : UPDATE_HISTORY.slice(0, 3)).map(u => ['save', u.title, `${u.t} · ${u.status}`, 'info'])) },
    delivery: { title: '传递优化', parent: 'update', rows: [
      ['download', '允许从其他电脑下载', '从本地设备和 Internet 获取更新', 'switch', 'deliveryOptimization'],
      ['download', '允许上传', '向其他设备发送部分更新文件', 'switch', 'deliveryUpload'],
      ['drive', '活动时间', '避免在使用设备时重启', 'select', 'activeHours', '08:00 - 22:00', ['08:00 - 22:00', '09:00 - 23:00', '全天']]
    ] },
    updateOptions: { title: '高级选项', parent: 'update', rows: [
      ['refresh', '接收其他 Microsoft 产品的更新', '更新 Office 和其他应用', 'switch', 'otherUpdates'],
      ['clock', '重启通知', '需要重启时通知我', 'switch', 'restartNotify'],
      ['save', '更新历史记录', SET.showAllUpdates ? `显示全部 ${UPDATE_HISTORY.length} 条；点击收起` : `最近 3 条，共 ${UPDATE_HISTORY.length} 条；点击展开`, 'button', 'viewUpdateHistory', SET.showAllUpdates ? '收起' : '查看']
    ] }
  };

  const DETAIL_OPTS = {};
  function collectDetailOptions(d) {
    let rows = d.rows;
    if (typeof rows === 'function') { try { rows = rows(); } catch (_) { rows = []; } }
    (Array.isArray(rows) ? rows : []).forEach(r => {
      if (!Array.isArray(r)) return;
      if (r[3] === 'select') DETAIL_OPTS[r[4]] = r[6];
      if (r[3] === 'switch' && r[5] === undefined && SET[r[4]] === undefined) SET[r[4]] = false;
      if (['switch', 'slider', 'select', 'text'].includes(r[3]) && SET[r[4]] === undefined && r[5] !== undefined) SET[r[4]] = r[5];
    });
  }
  Object.keys(DETAILS).forEach(k => collectDetailOptions(DETAILS[k]));
  Object.keys(EXTRA_DETAILS).forEach(k => { const d = EXTRA_DETAILS[k]; if (Array.isArray(d.rows)) collectDetailOptions(d); });

  function persistSettings() {
    writeStore('settings', SET);
    syncQuickSettings();
    try { document.dispatchEvent(new CustomEvent('win-settings-persisted', { detail: { settings: SET } })); } catch (_) {}
  }
  function applySettingsFX(key, value) {
    if (key === 'brightness' && window.ShellFx) ShellFx.brightness(value);
    else if (key === 'night' && window.ShellFx) ShellFx.night(value);
    else if (key === 'dockAuto') document.body.classList.toggle('dock-auto', value);
    else if (key === 'tvBtn') document.body.classList.toggle('no-tv', !value);
    else if (key === 'accentName') { const a = ACCENTS.find(x => x.name === value); if (a) applyAccent(a); }
    else if (key === 'textSize') document.documentElement.style.setProperty('--app-text-scale', value / 100);
    else if (key === 'scale') document.documentElement.style.setProperty('--app-display-scale', parseFloat(value) / 100);
    else if (key === 'transparency') document.body.classList.toggle('no-transparency', !value);
    else if (key === 'contrast') document.body.classList.toggle('high-contrast-demo', value);
    else if (key === 'animations') document.body.classList.toggle('reduce-motion', !value);
    else if (key === 'uiFont') document.documentElement.style.setProperty('--font', `${value}, "Microsoft YaHei UI", system-ui, sans-serif`);
    else if (key === 'narrator') {
      try {
        if (value && 'speechSynthesis' in window) {
          speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance('讲述人已开启。这是网页演示。'); u.lang = 'zh-CN'; speechSynthesis.speak(u);
        } else if ('speechSynthesis' in window) speechSynthesis.cancel();
      } catch (_) {}
    }
  }
  const QUICK_KEYS = { wifi: 'wifiOn', bt: 'btOn', air: 'airplane', eco: 'eco', night: 'night', acc: 'narrator' };
  function syncQuickSettings() {
    const q = document.querySelector('#quick');
    if (!q) return;
    q.querySelectorAll('.qs-tile').forEach(b => {
      const key = QUICK_KEYS[b.dataset.t];
      if (key) { b.classList.toggle('on', !!SET[key]); b.setAttribute('aria-pressed', String(!!SET[key])); }
    });
    const bright = q.querySelector('[data-s="b"]'), vol = q.querySelector('[data-s="v"]');
    if (bright) { bright.value = SET.brightness; bright.style.setProperty('--p', SET.brightness + '%'); }
    if (vol) { vol.value = SET.mute ? 0 : SET.volume; vol.style.setProperty('--p', vol.value + '%'); }
  }
  Object.keys(SET).forEach(k => { if (['brightness', 'night', 'dockAuto', 'tvBtn', 'textSize', 'scale', 'transparency', 'contrast', 'animations', 'uiFont'].includes(k)) applySettingsFX(k, SET[k]); });
  function initQuickBridge() {
    syncQuickSettings();
    if (document.documentElement.dataset.appsSettingsBridge === '1') return;
    document.documentElement.dataset.appsSettingsBridge = '1';
    /* 快捷设置由 shell.js 统一处理；这里只接收外部变更，避免两个 click 监听器重复切换。 */
    document.addEventListener('app-settings-external', e => {
      const detail = e.detail;
      if (!detail || detail.source !== 'shell' || !detail.patch) return;
      Object.entries(detail.patch).forEach(([key, value]) => {
        SET[key] = value;
        applySettingsFX(key, value);
      });
      syncQuickSettings();
      document.querySelectorAll('.win[data-app-id="settings"] [data-sw], .win[data-app-id="settings"] [data-sel], .win[data-app-id="settings"] [data-rng]').forEach(control => {
        const key = control.dataset.sw || control.dataset.sel || control.dataset.rng;
        if (!(key in detail.patch)) return;
        if (control.dataset.sw) {
          const on = !!SET[key];
          control.classList.toggle('on', on);
          control.setAttribute('aria-checked', String(on));
        } else {
          control.value = SET[key];
          if (control.dataset.rng) control.style.setProperty('--p', ((SET[key] - control.min) / (control.max - control.min) * 100) + '%');
        }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(initQuickBridge, 0));
  else setTimeout(initQuickBridge, 0);
  function syncAccountShell() {
    document.querySelectorAll('.st-user > span, .lk-name').forEach(el => { el.textContent = SET.accountName || USER; });
    const initial = (SET.accountName || USER).trim()[0] || 'J';
    document.querySelectorAll('.st-user .avatar, .lk-user .avatar').forEach(el => { el.textContent = initial; el.style.background = SET.avatarColor; });
  }
  syncAccountShell();
  const savedWallpaper = readStore('wallpaper', null);
  if (savedWallpaper && window.Wallpaper && Wallpaper.THEMES.some(t => t.id === savedWallpaper)) Wallpaper.apply(savedWallpaper);
  if (window.WM && WM.applySnap) {
    const originalSnap = WM.applySnap;
    WM.applySnap = function (w, r) {
      if (!SET.snap && r && r.width < innerWidth - 20) { notify('多任务处理', '贴靠窗口已在设置中关闭。'); return; }
      return originalSnap.apply(this, arguments);
    };
  }

  const FX = {
    brightness: v => applySettingsFX('brightness', v),
    night: v => applySettingsFX('night', v),
    dockAuto: v => applySettingsFX('dockAuto', v),
    tvBtn: v => applySettingsFX('tvBtn', v),
    accentName: v => applySettingsFX('accentName', v),
    textSize: v => applySettingsFX('textSize', v),
    contrast: v => applySettingsFX('contrast', v),
    animations: v => applySettingsFX('animations', v),
    uiFont: v => applySettingsFX('uiFont', v),
    cleanTemp: () => {
      if (SET.tempCleaned) { Shell.toast('存储', '临时文件已经清理过了。'); return; }
      FS['C:'].used = Math.max(120, FS['C:'].used - 12);
      SET.tempCleaned = true;
      fsChanged(); Shell.toast('存储', '已清理临时文件，释放 12 GB 空间。');
    },
    clearNotifs: () => {
      if (window.Shell && Shell.clearNotifs) Shell.clearNotifs();
      appNotifications.length = 0; writeStore('appNotifications', []); syncNotificationCenter();
      Shell.toast('通知', '已清除所有通知。');
    },
    lockNow: () => Shell.lock(),
    sleepNow: () => Shell.sleep(),
    shutdownNow: () => Shell.shutdown(),
    restartNow: () => Shell.restart(),
    openTaskmgr: () => WM.openApp('taskmgr'),
    testSound: () => {
      syncQuickSettings();
      if (SET.mute || SET.volume === 0) { notify('声音', SET.mute ? '设备已静音。' : '音量为 0。'); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = 660;
        const level = .15 * SET.volume / 100;
        g.gain.setValueAtTime(level, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .35);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + .36);
        setTimeout(() => ctx.close(), 600);
      } catch (e) { /* 无音频设备时忽略 */ }
      notify('声音', `正在以 ${SET.volume}% 音量播放测试音。`);
    }
  };

  function createSettings(opts) {
    let page = opts.page || 'system';
    let detail = null;
    let searchQ = '';
    let preserveSearchFocus = false;
    let w;
    if (DETAILS[opts.page] || EXTRA_DETAILS[opts.page]) {
      detail = { id: opts.page };
      page = (DETAILS[opts.page] || EXTRA_DETAILS[opts.page]).parent;
    } else if (!NAV.some(n => n.id === page) && page !== 'about') page = 'system';

    w = WM.create({
      appId: 'settings', title: '设置', icon: 'settings', width: 1000, height: 660, minWidth: 640, minHeight: 420,
      content: `<div class="set">
        <div class="set-side">
          <div class="set-profile"><div class="avatar" data-avatar style="background:${esc(SET.avatarColor)}">${esc((SET.accountName || USER)[0].toUpperCase())}</div><div><div class="nm" data-profile-name>${esc(SET.accountName)}</div><div class="em" data-profile-email>${esc(SET.accountEmail)}</div></div></div>
          <div class="set-search">${Icon.glyph('search')}<input placeholder="查找设置"></div>
          <div class="set-nav"></div>
        </div>
        <div class="set-content"></div>
      </div>`,
      onMount(win, root) {
        w = win;
        w.root = root;
        const content = root.querySelector('.set-content');
        const openDetail = (id, rowEl) => {
          const known = DETAILS[id] || EXTRA_DETAILS[id];
          const parent = known ? known.parent : page;
          const title = known ? known.title : (rowEl?.querySelector('.t')?.textContent || id);
          detail = { id, title, desc: rowEl?.querySelector('.s')?.textContent || '' };
          page = parent;
          searchQ = '';
          const si = root.querySelector('.set-search input'); if (si) si.value = '';
          render();
        };
        root.querySelector('.set-nav').addEventListener('click', e => {
          const it = e.target.closest('.set-nav-item');
          if (it) { page = it.dataset.id; detail = null; render(); }
        });
        const saveAndRefresh = () => { persistSettings(); render(); };
        const doAction = (id, btn) => {
          if (FX[id]) { FX[id](); persistSettings(); return; }
          const [base, arg] = id.split(':');
          if (base === 'pairDevice') {
            const found = ['Logitech K380 键盘', 'Xbox 无线控制器', 'Surface Headphones'].filter(n => !BT_DEVICES.some(d => d.name === n));
            if (!found.length) { notify('蓝牙', '没有发现新的可配对设备。'); return; }
            const r = btn.getBoundingClientRect();
            Shell.contextMenu(r.left - 120, r.bottom + 4, found.map(name => ({ icon: 'bluetooth', label: name, act: () => {
              BT_DEVICES.push({ name, kind: '蓝牙设备', icon: 'bluetooth', connected: false });
              writeStore('btDevices', BT_DEVICES); notify('蓝牙', `已配对“${name}”。`); render();
            } })));
          } else if (base === 'btConnect') {
            const d = BT_DEVICES[+arg]; if (!d) return;
            if (!SET.btOn) { notify('蓝牙', '请先开启蓝牙。'); return; }
            d.connected = !d.connected; writeStore('btDevices', BT_DEVICES); render();
          } else if (base === 'btRemove') {
            const d = BT_DEVICES[+arg]; if (!d) return;
            BT_DEVICES.splice(+arg, 1); writeStore('btDevices', BT_DEVICES); notify('蓝牙', `已删除设备“${d.name}”。`); render();
          } else if (base === 'printerTest') {
            const p = PRINTERS[+arg]; if (!p) return;
            p.status = '测试页已生成'; writeStore('printers', PRINTERS);
            downloadText(`打印机测试页-${p.name.replace(/[\\/:*?"<>|]/g, '-')}.txt`, `Windows 11 网页演示\n\n打印机：${p.name}\n时间：${nowStr()}\n\n此文件是测试页副本。浏览器不能直接调用系统打印机；请下载后使用系统打印功能。`);
            notify('打印机', '已生成并下载测试页副本；未向真实打印机发送任务。'); render();
          } else if (base === 'addPrinter') {
            const name = `Canon PIXMA ${420 + PRINTERS.length}`;
            PRINTERS.push({ name, status: '就绪', isDefault: false }); writeStore('printers', PRINTERS); notify('打印机', `已添加“${name}”。`); render();
          } else if (base === 'wifiConnect') {
            SET.wifiNetwork = SET.wifiNetwork === arg ? '' : arg;
            persistSettings(); notify('WLAN', SET.wifiNetwork ? `已连接到“${arg}”。` : '已断开 WLAN。'); render();
          } else if (base === 'vpnConnect') {
            const v = VPN_PROFILES[+arg]; if (!v) return;
            SET.vpnOn = !SET.vpnOn; v.connected = SET.vpnOn;
            writeStore('vpnProfiles', VPN_PROFILES); persistSettings(); render();
          } else if (base === 'addVpn') {
            const name = `工作 VPN ${VPN_PROFILES.length + 1}`;
            VPN_PROFILES.push({ name, server: 'vpn.example.com', connected: false });
            writeStore('vpnProfiles', VPN_PROFILES); notify('VPN', `已保存“${name}”。`); render();
          } else if (base === 'removeOptional') {
            const name = INSTALLED_OPTIONAL[+arg]; INSTALLED_OPTIONAL.splice(+arg, 1);
            writeStore('optionalFeatures', INSTALLED_OPTIONAL); notify('可选功能', `已卸载“${name}”。`); render();
          } else if (base === 'removeClock') {
            CLOCKS.splice(+arg, 1); writeStore('extraClocks', CLOCKS); render();
          } else if (base === 'removeLanguage') {
            const pack = LANGUAGE_PACKS[+arg]; if (pack && pack !== SET.language) { LANGUAGE_PACKS.splice(+arg, 1); writeStore('languagePacks', LANGUAGE_PACKS); render(); }
          } else if (base === 'openApp') {
            const app = arg === 'photos' && SET.defaultImg === '画图' ? 'paint' : arg;
            if (window.Apps && Apps[app]) WM.openApp(app);
          } else if (base === 'appSettings') {
            SET.selectedApp = arg; persistSettings(); openDetail('appAdvanced', btn);
          } else if (base === 'resetApp') {
            resetAppData(arg, btn);
          } else if (base === 'uninstallApp') {
            const item = STORE_ITEMS.find(x => x.id === arg);
            openDialog(root, `卸载 ${item?.name || arg}？`, '只会从本机应用列表移除，文档、图片和其他应用数据不会被删除。', [
              { label: '取消' },
              { label: '卸载', accent: true, act: () => {
                STORE_INSTALLED.delete(arg); persistStoreInstalled();
                SET.selectedApp = null; persistSettings();
                detail = null; render();
                notify('应用', `已从已安装列表移除${item?.name || arg}。`);
              } }
            ]);
          } else if (id === 'addAccount') {
            const r = btn.getBoundingClientRect();
            Shell.contextMenu(r.left - 140, r.bottom + 4, [
              { icon: 'mail', label: 'Outlook 帐户', act: () => addExtraAccount('outlook.com') },
              { icon: 'user', label: '工作或学校帐户', act: () => addExtraAccount('contoso.com') }
            ]);
          } else if (id === 'syncAccount') {
            SET.lastSync = nowStr(); persistSettings(); notify('帐户', '本地配置已重新保存；不会连接或同步真实 Microsoft 帐户。'); render();
          } else if (id === 'manageAccount') {
            openDetail('yourInfo', btn);
          } else if (id === 'syncTime') {
            SET.clockSyncedAt = nowStr(); SET.lastCheck = nowStr(); persistSettings(); notify('时间和语言', '已读取本机时间；网页无法修改系统时钟。'); render();
          } else if (id === 'addLanguage') {
            const pack = 'English (United States)';
            if (!LANGUAGE_PACKS.includes(pack)) LANGUAGE_PACKS.push(pack);
            writeStore('languagePacks', LANGUAGE_PACKS); notify('语言', '英语语言包已添加；界面仍保持中文。'); render();
          } else if (id === 'addClock') {
            const zone = SET.newClockZone || '东京';
            if (!CLOCKS.includes(zone)) CLOCKS.push(zone);
            writeStore('extraClocks', CLOCKS); notify('附加时钟', `已添加${zone}时间。`); render();
          } else if (id === 'openXbox') WM.openApp('xbox');
          else if (id === 'openCaptures') WM.openApp('explorer', { path: ['C:', '用户', USER, '图片'] });
          else if (id === 'captureLocation') { SET.capturePath = '图片\\屏幕截图'; persistSettings(); notify('捕获', '保存位置已设为 图片\\屏幕截图。'); }
          else if (id === 'scanNow') {
            btn.disabled = true; btn.textContent = '正在扫描…';
            setTimeout(() => { SET.lastScan = nowStr(); persistSettings(); notify('Windows 安全中心', '本地演示扫描完成；未执行真实病毒扫描。'); if (WM.get(w.id) && detail && detail.id === 'security') render(); }, 700);
          } else if (id === 'clearSearchHistory') {
            SET.recentSearches = []; persistSettings(); notify('搜索权限', '此设备上的设置搜索记录已清除。'); render();
          } else if (id === 'checkUpdates') {
            btn.disabled = true; btn.textContent = '正在检查…';
            setTimeout(() => {
              SET.lastCheck = nowStr();
              UPDATE_HISTORY.unshift({ t: SET.lastCheck, title: '检查完成：当前设备已是最新状态', status: '已是最新' });
              writeStore('updateHistory', UPDATE_HISTORY); persistSettings();
              notify('Windows 更新', '本地模拟检查完成，没有可用更新；未连接 Windows Update。');
              if (WM.get(w.id) && detail && detail.id === 'windowsUpdate') render();
            }, 800);
          } else if (id === 'viewUpdateHistory') { SET.showAllUpdates = !SET.showAllUpdates; persistSettings(); render(); }
          else if (id === 'renamePc') {
            const input = h(`<input class="set-text" style="width:100%" maxlength="32" value="${esc(SET.pcName)}" aria-label="新的电脑名称">`);
            openDialog(root, '重命名这台电脑', input, [
              { label: '取消' },
              { label: '下一步', accent: true, act: mask => {
                const name = mask.querySelector('input').value.trim();
                if (!/^[\w-]{2,32}$/.test(name)) { Shell.toast('重命名电脑', '请输入 2–32 位字母、数字、下划线或连字符。'); return false; }
                SET.pcName = name.toUpperCase(); persistSettings(); render();
                Shell.toast('重命名电脑', `名称已保存为 ${SET.pcName}，重启后完全生效。`);
              } }
            ]);
            setTimeout(() => { input.focus(); input.select(); }, 30);
          } else if (id === 'addOptional') {
            const candidates = ['XPS 查看器', '无线显示器', '步骤记录器'];
            const name = candidates.find(x => !INSTALLED_OPTIONAL.includes(x));
            if (!name) { notify('可选功能', '没有更多可安装的演示功能。'); return; }
            INSTALLED_OPTIONAL.push(name); writeStore('optionalFeatures', INSTALLED_OPTIONAL); notify('可选功能', `已安装“${name}”。`); render();
          } else if (base === 'applyFont') {
            SET.uiFont = arg; applySettingsFX('uiFont', arg); persistSettings(); render(); notify('字体', `界面字体已切换为 ${arg}。`);
          } else if (id === 'saveProxy' || id === 'saveProfile') { persistSettings(); render(); notify('设置', '更改已保存。'); }
          else if (id === 'resetDefaults') {
            SET.defaultTxt = '记事本'; SET.defaultImg = '照片'; SET.defaultHttp = 'Microsoft Edge'; persistSettings(); render(); notify('默认应用', '已恢复推荐的文件关联。');
          } else if (id === 'keyboardSettings') { openDetail('keyboard', btn); }
          else notify('设置', '该设置项没有可执行的附加操作；当前选择已保存。');
        };
        const addExtraAccount = domain => {
          const addr = `${SET.accountName.toLowerCase().replace(/\s+/g, '.')}@${domain}`;
          if (!EXTRA_ACCOUNTS.some(a => a.addr === addr)) EXTRA_ACCOUNTS.push({ addr, kind: domain.includes('contoso') ? '工作或学校' : 'Outlook' });
          writeStore('extraAccounts', EXTRA_ACCOUNTS); render();
        };

        root.querySelector('.set-nav').addEventListener('click', e => {
          const it = e.target.closest('.set-nav-item');
          if (it) { page = it.dataset.id; detail = null; searchQ = ''; root.querySelector('.set-search input').value = ''; render(); }
        });
        function resetAppData(appId, btn) {
          const item = STORE_ITEMS.find(x => x.id === appId);
          openDialog(root, `重置 ${item?.name || appId}？`, '这会清除该应用的草稿、历史和界面状态；已保存到“文档”“图片”等文件夹的用户文件会保留。重置后页面将刷新。', [
            { label: '取消' },
            { label: '重置', accent: true, act: () => {
              const keys = {
                notepad: ['notepadDrafts'], calculator: ['calcHistory'], edge: ['edgeFavorites', 'edgeHistory', 'edgeDownloads', 'edgeSettings'],
                clock: ['clockAlarms', 'focusDone', 'extraClocks'], todo: ['todoTasks'], calendar: ['calendarEvents'],
                mail: ['mailData'], notes: ['notes'], music: ['musicState'], chat: ['chatMessages', 'chatCurrent'], paint: ['paintDraft']
              }[appId] || [];
              keys.forEach(k => { delete appStore[k]; });
              try { localStorage.setItem(STORE_KEY, JSON.stringify(appStore)); } catch (_) {}
              if (WM.list().some(x => x.appId === appId)) WM.list().filter(x => x.appId === appId).forEach(x => WM.close(x));
              setTimeout(() => location.reload(), 180);
            } }
          ]);
        }
        content.addEventListener('click', e => {
          if (e.target.closest('[data-back]')) { detail = null; render(); return; }
          const sw = e.target.closest('[data-sw]');
          if (sw) {
            const k = sw.dataset.sw;
            if (k.startsWith('appNotify:')) {
              const id = k.split(':')[1], nk = `appNotify:${id}`;
              SET[nk] = !SET[nk];
            } else if (k.startsWith('appDownload:')) {
              const dk = k, current = SET[dk] !== false;
              SET[dk] = !current;
            } else SET[k] = !SET[k];
            if (k === 'wifiOn' && SET[k]) SET.airplane = false;
            if (k === 'airplane' && SET[k]) { SET.wifiOn = false; SET.btOn = false; }
            applySettingsFX(k.split(':')[0], SET[k]); persistSettings(); syncQuickSettings(); render(); return;
          }
          const act = e.target.closest('[data-act]');
          if (act && !act.disabled) { doAction(act.dataset.act, act); return; }
          const go = e.target.closest('[data-go]');
          if (go) { openDetail(go.dataset.go, go); return; }
          const appOpen = e.target.closest('[data-open-app]');
          if (appOpen) { WM.openApp(appOpen.dataset.openApp); return; }
          const appInfo = e.target.closest('[data-app-info]');
          if (appInfo) { doAction(`appSettings:${appInfo.dataset.appInfo}`, appInfo); return; }
          const wp = e.target.closest('.wp-item');
          if (wp) { Wallpaper.apply(wp.dataset.id); writeStore('wallpaper', wp.dataset.id); render(); return; }
          const sc = e.target.closest('.swatch');
          if (sc) { SET.accentName = ACCENTS[+sc.dataset.i].name; applySettingsFX('accentName', SET.accentName); persistSettings(); render(); }
        });
        content.addEventListener('change', e => {
          const sel = e.target.closest('[data-sel]');
          if (sel) {
            const k = sel.dataset.sel; SET[k] = sel.value;
            applySettingsFX(k, SET[k]); persistSettings(); render();
            return;
          }
          const text = e.target.closest('[data-text]');
          if (text) {
            const k = text.dataset.text; SET[k] = text.value.trim(); persistSettings();
            if (k === 'accountName' || k === 'accountEmail') updateProfile();
            else render();
          }
        });
        content.addEventListener('input', e => {
          const r = e.target.closest('[data-rng]');
          if (r) {
            const k = r.dataset.rng;
            SET[k] = +r.value;
            r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
            const lab = r.parentElement.querySelector('.val');
            if (lab) lab.textContent = SET[k] + (k === 'textSize' ? '%' : r.dataset.unit || '%');
            applySettingsFX(k, SET[k]); persistSettings(); return;
          }
          const text = e.target.closest('[data-text]');
          if (text) {
            SET[text.dataset.text] = text.value; persistSettings();
            if (text.dataset.text === 'accountName' || text.dataset.text === 'accountEmail') updateProfile();
            return;
          }
          const appSearch = e.target.closest('[data-app-search]');
          if (appSearch) { renderAppList(appSearch.value); }
        });
        function updateProfile() {
          const nm = root.querySelector('[data-profile-name]'), em = root.querySelector('[data-profile-email]'), av = root.querySelector('[data-avatar]');
          if (nm) nm.textContent = SET.accountName || USER;
          if (em) em.textContent = SET.accountEmail || '';
          if (av) av.textContent = (SET.accountName || USER)[0].toUpperCase();
        }
        const searchInput = root.querySelector('.set-search input');
        searchInput.addEventListener('input', e => {
          searchQ = e.target.value;
          preserveSearchFocus = true;
          render();
        });
        searchInput.addEventListener('keydown', e => {
          if (e.key === 'Enter' && searchQ && SET.searchHistory !== false) {
            SET.recentSearches = [searchQ].concat((SET.recentSearches || []).filter(x => x !== searchQ)).slice(0, 8);
            persistSettings(); render();
          }
        });
        render();
      }
    });

    function row(icon, title, desc, go, right) {
      return `<div class="set-row ${go ? 'click' : ''}" ${go ? `data-go="${go}" role="button" tabindex="0"` : ''}>
        ${Icon.glyph(icon).replace('<svg', '<svg class="ic"')}
        <div class="tx"><div class="t">${title}</div>${desc ? `<div class="s">${desc}</div>` : ''}</div>
        <div class="ctl">${right || ''}${go ? Icon.glyph('chevron-right') : ''}</div></div>`;
    }

    function ctlHtml(r) {
      const type = r[3], key = r[4];
      if (type === 'switch') return `<button type="button" class="switch ${SET[key] ? 'on' : ''}" role="switch" aria-checked="${!!SET[key]}" aria-label="${esc(r[1])}" data-sw="${key}"></button>`;
      if (type === 'slider') return `<input aria-label="${esc(r[1])}" type="range" class="w11" min="${r[6]}" max="${r[7]}" value="${SET[key]}" data-rng="${key}"><span class="val">${SET[key]}%</span>`;
      if (type === 'select') {
        const opts = r[6] || DETAIL_OPTS[key] || [];
        return `<select class="set-select" aria-label="${esc(r[1])}" data-sel="${key}">${opts.map(o => `<option value="${esc(o)}" ${String(SET[key]) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      }
      if (type === 'text') return `<input class="set-text" aria-label="${esc(r[1])}" value="${esc(SET[key] ?? '')}" data-text="${key}">`;
      if (type === 'button') return `<button class="btn" data-act="${esc(key)}">${esc(r[5])}</button>`;
      if (type === 'info') return `<span class="val">${esc(r[5] !== undefined ? r[5] : (r[2] || ''))}</span>`;
      return `<span class="val">${esc(key || '')}</span>`;
    }

    function detailFor(d) {
      return DETAILS[d.id] || EXTRA_DETAILS[d.id] || { title: d.title || d.id, parent: page, rows: [] };
    }

    function renderAppList(q = '') {
      const host = w.root.querySelector('[data-app-list]');
      if (!host) return;
      const query = q.trim().toLowerCase();
      const list = STORE_ITEMS.filter(i => !query || (i.name + i.dev + i.desc).toLowerCase().includes(query));
      host.innerHTML = list.length ? list.map(it => `<div class="set-row">${Icon.glyph(it.icon).replace('<svg', '<svg class="ic"')}
        <div class="tx"><div class="t">${esc(it.name)}</div><div class="s">${esc(it.dev)} · ${esc(it.size)}</div></div>
        <div class="ctl"><button class="btn" data-app-info="${it.id}">选项</button><button class="btn accent" data-open-app="${it.id}" ${window.Apps && Apps[it.id] ? '' : 'disabled'}>打开</button></div></div>`).join('')
        : '<div class="set-empty">未找到匹配的应用。</div>';
    }

    function renderSearch(q) {
      const query = q.toLowerCase();
      const hits = [];
      NAV.forEach(n => { if (n.name.toLowerCase().includes(query)) hits.push({ title: n.name, desc: '设置类别', go: n.id, icon: n.icon }); });
      Object.keys(DETAILS).concat(Object.keys(EXTRA_DETAILS)).forEach(k => {
        const d = DETAILS[k] || EXTRA_DETAILS[k];
        let rows = d.rows || [];
        if (typeof rows === 'function') { try { rows = rows(); } catch (_) { rows = []; } }
        if (!Array.isArray(rows)) rows = [];
        const text = `${d.title} ${rows.map(r => `${r[1]} ${typeof r[2] === 'function' ? r[2]() : (r[2] || '')}`).join(' ')}`.toLowerCase();
        if (text.includes(query)) hits.push({ title: d.title, desc: rows.slice(0, 2).map(r => r[1]).join(' · ') || '设置', go: k, icon: rows[0]?.[0] || 'settings' });
      });
      return `<div class="set-title">“${esc(q)}”的搜索结果</div><div class="set-sub">${hits.length} 个匹配项${SET.recentSearches?.length ? ` · 最近：${esc(SET.recentSearches.slice(0, 3).join('、'))}` : ''}</div>` +
        (hits.length ? `<div class="set-group">${hits.map(x => row(x.icon, x.title, x.desc, x.go)).join('')}</div>` : '<div class="set-empty">未找到匹配项，可尝试“蓝牙”“音量”“账户”或“更新”。</div>');
    }

    function render() {
      const navPage = detail ? ((DETAILS[detail.id] || EXTRA_DETAILS[detail.id] || {}).parent || page) : page;
      w.root.querySelector('.set-nav').innerHTML = NAV.map(n =>
        `<div class="set-nav-item ${n.id === navPage ? 'sel' : ''}" data-id="${n.id}">${Icon.glyph(n.icon)}<span>${n.name}</span>${n.badge && n.id === 'update' && !SET.updatePaused ? `<span class="badge">${n.badge}</span>` : ''}</div>`).join('');

      const c = w.root.querySelector('.set-content');
      let html = '';
      const cur = NAV.find(n => n.id === page) || { name: '关于' };
      const profileName = w.root.querySelector('[data-profile-name]'), profileEmail = w.root.querySelector('[data-profile-email]'), avatar = w.root.querySelector('[data-avatar]');
      if (profileName) profileName.textContent = SET.accountName;
      if (profileEmail) profileEmail.textContent = SET.accountEmail;
      if (avatar) { avatar.textContent = (SET.accountName || USER)[0].toUpperCase(); avatar.style.background = SET.avatarColor; }

      if (searchQ) {
        html = renderSearch(searchQ);
      } else if (detail) {
        const d = detailFor(detail);
        const rows = typeof d.rows === 'function' ? d.rows() : (d.rows || []);
        html = `<div class="set-back"><button class="btn" data-back="1">${Icon.glyph('arrow-left')}<span>返回</span></button></div>
          <div class="set-title">${esc(d.title)}</div>`;
        if (d.custom === 'appsList') {
          html += `<div class="set-search set-app-search">${Icon.glyph('search')}<input data-app-search placeholder="搜索已安装的应用"></div><div class="set-group" data-app-list></div>`;
        } else if (rows.length) {
          html += `<div class="set-group">${rows.map(r => {
            const desc = typeof r[2] === 'function' ? r[2]() : r[2];
            const info = r[3] === 'info' && r[5] !== undefined ? (typeof r[5] === 'function' ? r[5]() : r[5]) : desc;
            const rowData = r[3] === 'info' && r[5] !== undefined ? [r[0], r[1], info, r[3], r[4], info] : r;
            return `<div class="set-row">${Icon.glyph(r[0]).replace('<svg', '<svg class="ic"')}
              <div class="tx"><div class="t">${esc(r[1])}</div>${desc ? `<div class="s">${esc(desc)}</div>` : ''}</div>
              <div class="ctl">${ctlHtml(rowData)}</div></div>`;
          }).join('')}</div>`;
        }
        if (detail.id === 'yourInfo' || detail.id === 'emailAccounts') {
          html += `<div class="set-h">其他帐户</div><div class="set-group">${EXTRA_ACCOUNTS.length ? EXTRA_ACCOUNTS.map(a => row('mail', a.addr, a.kind)).join('') : '<div class="set-empty">尚未添加其他帐户。</div>'}</div>`;
        }
        if (detail.id === 'language') {
          html += `<div class="set-h">首选语言</div><div class="set-group">${LANGUAGE_PACKS.map((l, i) => `<div class="set-row">${Icon.glyph('globe').replace('<svg', '<svg class="ic"')}<div class="tx"><div class="t">${esc(l)}</div><div class="s">${l === SET.language ? '当前显示语言' : '已添加的语言包'}</div></div><div class="ctl">${l === SET.language ? '' : `<button class="btn" data-act="removeLanguage:${i}">删除</button>`}</div></div>`).join('')}</div>`;
        }
        if (detail.id === 'about') {
          html += `<div class="set-group">${row('pc', '重命名这台电脑', SET.pcName, null, '<button class="btn" data-act="renamePc">重命名</button>')}</div>`;
        }
        if (d.custom === 'wp') {
          const curWp = Wallpaper.current().id;
          html += `<div class="set-group"><div class="wp-grid">${Wallpaper.THEMES.map(t => `<div class="wp-item ${t.id === curWp ? 'sel' : ''}" data-id="${t.id}" data-tip="${t.name}"><canvas data-wp="${t.id}"></canvas></div>`).join('')}</div></div>`;
        } else if (d.custom === 'sw') {
          html += `<div class="set-group"><div class="swatches">${ACCENTS.map((a, i) => `<button type="button" class="swatch ${a.name === SET.accentName ? 'sel' : ''}" data-i="${i}" data-tip="${a.name}" aria-label="${a.name}" style="background:${a.base}"></button>`).join('')}</div>
            <div class="set-group"><div class="set-row">${Icon.glyph('eye').replace('<svg', '<svg class="ic"')}<div class="tx"><div class="t">透明效果</div><div class="s">让窗口和任务栏使用半透明材质</div></div><div class="ctl">${ctlHtml(['eye', '透明效果', '', 'switch', 'transparency'])}</div></div></div>`;
        } else if (detail.id === 'fonts') {
          html += `<div class="set-group">${[['Microsoft YaHei UI', '微软雅黑界面字体'], ['Segoe UI Variable', 'Segoe 系统界面字体'], ['Cascadia Mono', '等宽编程字体']].map(([v, n]) => `<div class="set-row">${Icon.glyph('text').replace('<svg', '<svg class="ic"')}<div class="tx"><div class="t">${v}</div><div class="s">${n}</div></div><div class="ctl"><button class="btn" data-act="applyFont:${v}">${SET.uiFont === v ? '使用中' : '应用'}</button></div></div>`).join('')}</div>`;
        }
      } else if (page === 'system') {
        html = `<div class="set-title">系统</div>
          <div class="set-group">
            ${row('pc', '显示', '显示器、亮度、夜间模式、显示配置文件', 'display')}
            ${row('volume', '声音', '音量级别、输出、输入、声音设备', 'sound')}
            ${row('bell', '通知', '来自应用和系统的警报、请勿打扰', 'notification')}
            ${row('leaf', '电源和电池', '睡眠、电池使用情况、节电模式', 'power')}
            ${row('drive', '存储', '存储空间、驱动器、配置规则', 'storage')}
            ${row('grid', '多任务处理', '贴靠窗口、桌面、任务切换', 'multitask')}
            ${row('pc', '远程桌面', '远程桌面、远程协助', 'remote')}
            ${row('info', '系统信息', '设备规格、重命名电脑、Windows 规格', 'about')}
          </div>`;
      } else if (page === 'about') {
        html = `<div class="set-title">关于</div>
          <div class="set-group"><div class="set-about">${Icon.app('thispc')}<div><div style="font-size:18px;font-weight:600">DESKTOP-WIN11</div><div class="s" style="font-size:12px;color:var(--text-secondary)">重命名</div></div></div></div>
          <div class="set-h">设备规格</div>
          <div class="set-group"><div class="set-kv">
            <div class="k">处理器</div><div>Web Runtime 4.0</div>
            <div class="k">机带 RAM</div><div>16.0 GB</div>
            <div class="k">设备 ID</div><div>8F3A-4C21-9E77</div>
            <div class="k">产品 ID</div><div>00330-80000-00000-AA123</div>
            <div class="k">系统类型</div><div>64 位操作系统，基于 Web 的处理器</div>
          </div></div>
          <div class="set-h">Windows 规格</div>
          <div class="set-group"><div class="set-kv">
            <div class="k">版本</div><div>Windows 11 专业版</div>
            <div class="k">版本号</div><div>24H2</div>
            <div class="k">操作系统内部版本</div><div>26100.2033</div>
            <div class="k">体验</div><div>Windows 功能体验包 1000.26100.32.0</div>
          </div></div>`;
      } else if (page === 'personalization') {
        html = `<div class="set-title">个性化</div>
          <div class="set-group">
            ${row('image', '背景', '背景图像、颜色、幻灯片放映', 'background', `<span class="val">${Wallpaper.current().name}</span>`)}
            ${row('sun', '颜色', '主题色、透明效果、深色模式', 'colors', `<span class="val">深色 · ${ACCENT.name}</span>`)}
            ${row('grid', '主题', '安装、创建、管理', 'theme')}
            ${row('lock', '锁屏界面', '锁屏界面应用、背景、动画', 'lockscreen')}
            ${row('list', '任务栏', '任务栏行为、系统托盘图标', 'taskbar')}
            ${row('doc', '字体', '安装、管理', 'fonts')}
          </div>`;
      } else {
        const rows = GENERIC[page] || [];
        html = `<div class="set-title">${cur.name}</div><div class="set-group">${rows.map(r => row(r[2], r[0], typeof r[1] === 'function' ? r[1]() : r[1], r[3])).join('')}</div>`;
        if (page === 'bluetooth') html += `<div class="set-h">快捷操作</div><div class="set-group">${row('bluetooth', '蓝牙开关', SET.btOn ? '已开启' : '已关闭', null, ctlHtml(['bluetooth', '蓝牙开关', '', 'switch', 'btOn']))}</div>`;
        if (page === 'network') html += `<div class="set-h">快速设置</div><div class="set-group">${[['wifi', 'WLAN', 'wifiOn'], ['globe', '飞行模式', 'airplane'], ['cast', '移动热点', 'hotspotOn']].map(([ic, title, key]) => row(ic, title, SET[key] ? '已开启' : '已关闭', null, ctlHtml([ic, title, '', 'switch', key]))).join('')}</div>`;
        if (page === 'accounts') html += `<div class="set-h">帐户操作</div><div class="set-group">${row('cloud', '同步你的设置', SET.syncEnabled ? '主题、语言和偏好已同步' : '同步已暂停', null, ctlHtml(['cloud', '同步设置', '', 'switch', 'syncEnabled']))}</div>`;
        if (page === 'time') html += `<div class="set-h">时钟显示</div><div class="set-group">${row('clock', '时间格式', SET.timeFormat, 'dateTime')}${row('globe', '附加时钟', CLOCKS.length ? CLOCKS.join('、') : '未添加', 'extraClocks')}</div>`;
        if (page === 'update') html += `<div class="set-h">更新状态</div><div class="set-group">${row('refresh', '自动更新', SET.autoUpdate ? '已开启' : '已关闭', null, ctlHtml(['refresh', '自动更新', '', 'switch', 'autoUpdate']))}${row('save', '更新历史记录', `${UPDATE_HISTORY.length} 条记录`, 'windowsUpdate')}</div>`;
      }
      c.innerHTML = html;
      c.scrollTop = 0;
      c.querySelectorAll('canvas[data-wp]').forEach(cv => Wallpaper.preview(cv, cv.dataset.wp));
      c.querySelectorAll('input[type=range]').forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'));
      if (preserveSearchFocus && searchQ) {
        const input = w.root.querySelector('.set-search:not(.set-app-search) input');
        if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
        preserveSearchFocus = false;
      }
      syncAccountShell();
      if (detail && detail.id === 'installedApps') renderAppList();
    }

    return w;
  }

  /* ======================= 记事本 ======================= */
  function createNotepad(opts) {
    let name = opts.name || '无标题';
    let filePath = Array.isArray(opts.path) ? opts.path.slice() : null;
    let draftKey = filePath ? `file:${filePath.join('|')}` : `new:${Date.now()}`;
    const draftKeys = new Set([draftKey]);
    const savedView = readStore('notepadView', {});
    let zoom = savedView.zoom || 100, wrap = savedView.wrap !== false, showStatus = savedView.status !== false, draftTimer = 0, savedText = opts.text || '';
    return WM.create({
      appId: 'notepad', title: `${name} - 记事本`, icon: 'notepad', width: 760, height: 520, minWidth: 360, minHeight: 220,
      content: `<div class="np">
        <div class="np-menu"><button data-m="file">文件</button><button data-m="edit">编辑</button><button data-m="view">查看</button></div>
        <input type="file" accept=".txt,.md,.log,.json,.js,.css,.html,.csv,text/plain" hidden data-local-open>
        <div class="np-save" hidden><span>另存为</span><input class="textbox" value=""><select class="set-select" aria-label="保存位置" data-dest><option value="文档">文档</option><option value="桌面">桌面</option><option value="下载">下载</option></select><button class="btn accent">保存</button><button class="btn" data-download="1">下载副本</button><button class="btn" data-cancel="1">取消</button></div>
        <textarea class="np-editor" spellcheck="false"></textarea>
        <div class="np-status"><span class="pos">第 1 行，第 1 列</span><span class="zoom">100%</span><span>Windows (CRLF)</span><span>UTF-8</span></div>
      </div>`,
      onMount(w, root) {
        const ta = root.querySelector('.np-editor'), pos = root.querySelector('.pos'), zoomEl = root.querySelector('.zoom');
        const bar = root.querySelector('.np-save'), st = root.querySelector('.np-status');
        const upd = () => {
          const v = ta.value.slice(0, ta.selectionStart).split('\n');
          pos.textContent = `第 ${v.length} 行，第 ${v[v.length - 1].length + 1} 列`;
        };
        const setZoom = z => { zoom = Math.max(50, Math.min(400, z)); ta.style.fontSize = (14 * zoom / 100) + 'px'; zoomEl.textContent = zoom + '%'; writeStore('notepadView', { zoom, wrap, status: showStatus }); };
        const markSaved = () => {
          savedText = ta.value;
          w.titleEl.textContent = `${name} - 记事本`;
          const dirty = root.querySelector('.np-dirty'); if (dirty) dirty.remove();
        };
        const markDirty = () => {
          if (ta.value === savedText) { markSaved(); return; }
          if (!root.querySelector('.np-dirty')) {
            const dot = document.createElement('span'); dot.className = 'np-dirty'; dot.title = '未保存的更改';
            dot.style.cssText = 'width:7px;height:7px;border-radius:50%;background:var(--accent-fill-default);margin-left:auto';
            root.querySelector('.np-menu').appendChild(dot);
          }
          w.titleEl.textContent = `• ${name} - 记事本`;
        };
        const insert = t => { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); upd(); ta.focus(); };
        const save = (asName, destination, overwrite) => {
          let nm = (asName || name || '无标题.txt').trim();
          if (!/\.txt$/i.test(nm)) nm += '.txt';
          let parent = destination || (filePath ? resolve(filePath.slice(0, -1)) : userDir().children['文档']);
          if (!parent || !parent.children) parent = userDir().children['文档'];
          if (!overwrite && parent.children[nm] && (!filePath || parent.children[nm] !== resolve(filePath))) {
            openDialog(root, '替换文件？', `“${nm}”已存在于这个位置。替换会覆盖原有内容。`, [
              { label: '取消' },
              { label: '替换', accent: true, act: () => save(nm, parent, true) }
            ]);
            return false;
          }
          parent.children[nm] = f('txt', nowStr(), `${Math.max(1, Math.round(new Blob([ta.value]).size / 1024))} KB`, { text: ta.value });
          filePath = pathForParent(parent, nm);
          draftKey = `file:${filePath.join('|')}`;
          name = nm;
          bar.hidden = true;
          markSaved();
          const drafts = readStore('notepadDrafts', {});
          draftKeys.add(draftKey);
          Object.keys(drafts).forEach(k => { if (draftKeys.has(k)) delete drafts[k]; });
          writeStore('notepadDrafts', drafts);
          fsChanged();
          Shell.toast('记事本', `已保存到 ${filePath.slice(0, -1).join('\\')}\\${nm}`);
          ta.focus();
          return true;
        };
        function pathForParent(parent, nm) {
          const roots = [['C:', '用户', USER, '文档'], ['C:', '用户', USER, '桌面'], ['C:', '用户', USER, '下载']];
          for (const p of roots) {
            const n = resolve(p);
            if (n === parent) return p.concat(nm);
          }
          const found = allFiles().find(x => x.node === parent);
          return found ? found.path.concat(nm) : ['C:', '用户', USER, '文档', nm];
        }
        const drafts = readStore('notepadDrafts', {});
        ta.value = drafts[draftKey] !== undefined ? drafts[draftKey] : (opts.text || '');
        const saveDraft = () => {
          clearTimeout(draftTimer);
          draftTimer = setTimeout(() => {
            const all = readStore('notepadDrafts', {});
            if (ta.value !== savedText) all[draftKey] = ta.value;
            else delete all[draftKey];
            writeStore('notepadDrafts', all);
          }, 300);
        };
        const showSaveAs = () => {
          bar.hidden = false;
          const i = bar.querySelector('input');
          i.value = name === '无标题' || name === '无标题.txt' ? `无标题-${timestampName()}.txt` : name;
          const parentName = filePath ? filePath[filePath.length - 2] : '文档';
          const dest = bar.querySelector('[data-dest]');
          if ([...dest.options].some(o => o.value === parentName)) dest.value = parentName;
          i.focus(); i.select();
        };
        const downloadCopy = () => {
          const nm = /\.txt$/i.test(name) ? name : `${name}.txt`;
          downloadText(nm, ta.value);
          Shell.toast('记事本', `已开始下载“${nm}”。`);
        };
        let closePromptOpen = false;
        const requestNotepadClose = () => {
          if (ta.value === savedText) return true;
          if (closePromptOpen) return false;
          closePromptOpen = true;
          openDialog(root, '保存更改？', `“${name}”有尚未保存的更改。保存后关闭、不保存关闭，或继续编辑。`, [
            { label: '取消', act: mask => { closePromptOpen = false; mask.remove(); return false; } },
            { label: '不保存', act: () => { ta.value = savedText; WM.close(w, true); } },
            { label: '保存', accent: true, act: () => { if (save()) WM.close(w, true); else { closePromptOpen = false; return false; } } }
          ]);
          const mask = root.querySelector('.modal-mask');
          if (mask) mask.addEventListener('click', e => { if (e.target === mask || e.target.closest('[data-cancel]')) closePromptOpen = false; });
          return false;
        };
        w.beforeClose = requestNotepadClose;
        w.onClose = () => { w.beforeClose = null; };
        const findDialog = replace => {
          const wrapEl = h(`<div style="display:flex;flex-direction:column;gap:10px">
            <input class="set-text" style="width:100%" data-find placeholder="查找内容" aria-label="查找内容">
            ${replace ? '<input class="set-text" style="width:100%" data-replace placeholder="替换为" aria-label="替换为">' : ''}
            <div class="s">区分大小写；查找范围为当前全文。</div></div>`);
          openDialog(root, replace ? '替换' : '查找', wrapEl, replace ? [
            { label: '全部替换', accent: true, act: mask => {
              const needle = mask.querySelector('[data-find]').value;
              const replacement = mask.querySelector('[data-replace]').value;
              if (!needle) return false;
              const parts = ta.value.split(needle), count = parts.length - 1;
              if (count) { ta.value = parts.join(replacement); upd(); markDirty(); saveDraft(); }
              Shell.toast('记事本', count ? `已替换 ${count} 处。` : '没有找到匹配内容。');
            } },
            { label: '关闭' }
          ] : [
            { label: '查找下一个', accent: true, act: mask => {
              const needle = mask.querySelector('[data-find]').value;
              if (!needle) return false;
              const start = ta.selectionEnd < ta.value.length ? ta.selectionEnd : 0;
              let at = ta.value.indexOf(needle, start);
              if (at < 0) at = ta.value.indexOf(needle, 0);
              if (at >= 0) { ta.focus(); ta.setSelectionRange(at, at + needle.length); upd(); }
              else Shell.toast('查找', '找不到指定内容。');
              return false;
            } },
            { label: '关闭' }
          ]);
        };
        ta.addEventListener('input', () => { upd(); markDirty(); saveDraft(); });
        ta.addEventListener('keyup', upd);
        ta.addEventListener('click', upd);
        ta.addEventListener('keydown', e => {
          if (e.isComposing || e.keyCode === 229) return;
          const k = e.key.toLowerCase();
          if (e.ctrlKey && k === 's') { e.preventDefault(); save(); }
          else if (e.ctrlKey && k === 'n') { e.preventDefault(); Apps.notepad.create({ name: '无标题' }); }
          else if (e.ctrlKey && k === 'o') { e.preventDefault(); root.querySelector('[data-local-open]').click(); }
          else if (e.ctrlKey && k === 'f') { e.preventDefault(); findDialog(false); }
          else if (e.ctrlKey && k === 'h') { e.preventDefault(); findDialog(true); }
          else if (e.key === 'F5') { e.preventDefault(); insert(nowStr()); }
          else if (e.ctrlKey && (e.key === '+' || e.key === '=')) { e.preventDefault(); setZoom(zoom + 10); }
          else if (e.ctrlKey && e.key === '-') { e.preventDefault(); setZoom(zoom - 10); }
          else if (e.ctrlKey && k === '0') { e.preventDefault(); setZoom(100); }
        });
        root.querySelector('.np-menu').addEventListener('click', e => {
          const b = e.target.closest('[data-m]');
          if (!b) return;
          const r = b.getBoundingClientRect();
          const M = {
            file: [
              { icon: 'plus', label: '新建', kbd: 'Ctrl+N', act: () => Apps.notepad.create({ name: '无标题' }) },
              { icon: 'folder', label: '打开本地文件…', kbd: 'Ctrl+O', act: () => root.querySelector('[data-local-open]').click() },
              { icon: 'folder', label: '从虚拟文档打开…', act: () => WM.openApp('explorer', { path: ['C:', '用户', USER, '文档'] }) },
              { icon: 'save', label: '保存', kbd: 'Ctrl+S', act: () => save() },
              { icon: 'save', label: '另存为…', act: showSaveAs },
              { icon: 'download', label: '下载副本', act: downloadCopy },
              { sep: true },
              { icon: 'close', label: '退出', act: requestNotepadClose }
            ],
            edit: [
              { icon: 'undo', label: '撤销', kbd: 'Ctrl+Z', act: () => { ta.focus(); document.execCommand('undo'); } },
              { icon: 'cut', label: '剪切', kbd: 'Ctrl+X', act: () => { ta.focus(); document.execCommand('cut'); } },
              { icon: 'copy', label: '复制', kbd: 'Ctrl+C', act: () => { ta.focus(); document.execCommand('copy'); } },
              { icon: 'paste', label: '粘贴', kbd: 'Ctrl+V', act: () => { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(insert, () => Shell.toast('记事本', '浏览器不允许读取剪贴板，请使用 Ctrl+V。')); else Shell.toast('记事本', '请使用 Ctrl+V 粘贴。'); } },
              { icon: 'all', label: '全选', kbd: 'Ctrl+A', act: () => { ta.focus(); ta.select(); } },
              { icon: 'search', label: '查找…', kbd: 'Ctrl+F', act: () => findDialog(false) },
              { icon: 'pencil', label: '替换…', kbd: 'Ctrl+H', act: () => findDialog(true) },
              { icon: 'arrow-right', label: '转到行…', act: () => {
                const input = h('<input class="set-text" style="width:100%" type="number" min="1" aria-label="行号">');
                openDialog(root, '转到行', input, [
                  { label: '取消' },
                  { label: '转到', accent: true, act: () => {
                    const line = Math.max(1, +input.value || 1);
                    const starts = [0];
                    for (let i = 0; i < ta.value.length; i++) if (ta.value[i] === '\n') starts.push(i + 1);
                    const at = starts[Math.min(line, starts.length) - 1];
                    ta.focus(); ta.setSelectionRange(at, at); upd();
                  } }
                ]);
              } },
              { sep: true },
              { icon: 'clock', label: '时间/日期', kbd: 'F5', act: () => insert(nowStr()) }
            ],
            view: [
              { icon: 'zoom-in', label: '放大', kbd: 'Ctrl++', act: () => setZoom(zoom + 10) },
              { icon: 'zoom-out', label: '缩小', kbd: 'Ctrl+-', act: () => setZoom(zoom - 10) },
              { icon: 'refresh', label: '重置缩放', act: () => setZoom(100) },
              { sep: true },
              { icon: 'list', label: (wrap ? '✓ ' : '') + '自动换行', act: () => { wrap = !wrap; ta.wrap = wrap ? 'soft' : 'off'; writeStore('notepadView', { zoom, wrap, status: showStatus }); } },
              { icon: 'details', label: (showStatus ? '✓ ' : '') + '状态栏', act: () => { showStatus = !showStatus; st.hidden = !showStatus; writeStore('notepadView', { zoom, wrap, status: showStatus }); } }
            ]
          };
          Shell.contextMenu(r.left, r.bottom + 2, M[b.dataset.m]);
        });
        root.querySelector('[data-local-open]').addEventListener('change', async e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5 MB，演示编辑器仅打开较小的文本文件。');
            ta.value = await file.text();
            name = file.name; filePath = null; draftKey = `local:${file.name}:${file.lastModified}`; draftKeys.add(draftKey);
            savedText = ta.value; markSaved(); upd();
            Shell.toast('记事本', `已读取本地文件“${file.name}”；保存会写入虚拟文档，或使用“下载副本”。`);
          } catch (err) { Shell.toast('记事本', err.message || '无法读取该文件。'); }
          e.target.value = '';
        });
        bar.addEventListener('click', e => {
          if (e.target.closest('[data-cancel]')) { bar.hidden = true; ta.focus(); return; }
          if (e.target.closest('[data-download]')) { downloadCopy(); return; }
          if (e.target.closest('.btn.accent')) {
            const v = bar.querySelector('input').value.trim();
            const destName = bar.querySelector('[data-dest]').value;
            if (v) save(v, userDir().children[destName]);
          }
        });
        bar.querySelector('input').addEventListener('keydown', e => {
          if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) save(v, userDir().children[bar.querySelector('[data-dest]').value]); }
          if (e.key === 'Escape') { bar.hidden = true; ta.focus(); }
        });
        ta.wrap = wrap ? 'soft' : 'off'; st.hidden = !showStatus; setZoom(zoom); markDirty(); upd();
        setTimeout(() => ta.focus(), 50);
      }
    });
  }

  /* ======================= 终端 ======================= */
  function createTerminal(opts) {
    return WM.create({
      appId: 'terminal', title: '终端', icon: 'terminal', tabbed: true, width: 820, height: 500, minWidth: 420, minHeight: 240,
      content: `<div class="wt"><div class="wt-scroll"><div class="wt-out"></div><div class="wt-in"><span class="ps"></span><input spellcheck="false" autocomplete="off"></div></div></div>`,
      onMount(w, root) {
        const box = root.querySelector('.wt-scroll'), out = root.querySelector('.wt-out');
        const ps = root.querySelector('.ps'), inp = root.querySelector('input');
        const sessions = [];
        let cur = 0;
        const S = () => sessions[cur];
        const prompt = () => `PS ${S().cwd.join('\\')}> `;
        const draw = l => { const d = document.createElement('div'); d.className = 'wt-line' + (l.c ? ' ' + l.c : ''); d.textContent = l.t; out.appendChild(d); };
        const renderOut = () => { out.textContent = ''; S().lines.forEach(draw); box.scrollTop = box.scrollHeight; };
        const print = (t, c) => { S().lines.push({ t, c }); draw({ t, c }); box.scrollTop = box.scrollHeight; };
        const banner = () => {
          print('Windows PowerShell', 'ok');
          print('版权所有 (C) Microsoft Corporation。保留所有权利。');
          print('安装最新的 PowerShell，了解新功能和改进！https://aka.ms/PSWindows');
        };
        const renderTabs = () => {
          w.tabsEl.innerHTML = sessions.map((s, i) =>
            `<div class="wtab ${i === cur ? 'active' : ''}" data-t="${i}">${Icon.html('terminal', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">${i === 0 ? 'Windows PowerShell' : 'PowerShell ' + (i + 1)}</span><span class="x" data-x="${i}">${Icon.glyph('close')}</span></div>`).join('') +
            `<button class="wtab-new" data-new="1" data-tip="新建标签页">${Icon.glyph('plus')}</button>`;
        };
        const sync = () => { renderTabs(); renderOut(); ps.textContent = prompt(); inp.value = ''; inp.focus(); };
        const addSession = (cwd) => { sessions.push({ cwd: Array.isArray(cwd) && resolve(cwd)?.children ? cwd.slice() : ['C:', '用户', USER], lines: [], hist: readStore('terminalHistory', []), hi: 0 }); cur = sessions.length - 1; };
        const parseArgs = line => {
          const out = []; let cur = '', quote = null;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (quote) { if (ch === quote) quote = null; else cur += ch; }
            else if (ch === '"' || ch === "'") quote = ch;
            else if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } }
            else cur += ch;
          }
          if (cur) out.push(cur);
          return out;
        };
        const resolveArg = (a, allowFile) => {
          if (!a) return null;
          const parts = parseFsPath(a, S().cwd);
          const node = parts && resolve(parts);
          return node && (allowFile || node.children) ? { parts, node } : null;
        };
        const saveHistory = () => writeStore('terminalHistory', S().hist.slice(-100));

        const ALIAS = { calc: 'calculator', msedge: 'edge', explorer: 'explorer', mspaint: 'paint', notepad: 'notepad', taskmgr: 'taskmgr', code: 'code' };
        const CMDS = {
          help: () => print('可用命令：help  dir [路径]  cd [路径]  cls  echo [文本] [> 文件]  type <文件>\n  mkdir <目录>  del <文件>  copy <源> <目标>  move <源> <目标>  ren <旧> <新>\n  set-content <文件> -value <文本>  export-file <文件>  history  color\n  start <应用|文件>  ver  whoami  date  ipconfig'),
          dir: a => {
            const hit = a ? resolveArg(a) : { node: resolve(S().cwd), parts: S().cwd };
            if (!hit || !hit.node.children) { print(`dir : 找不到目录“${a || ''}”。`, 'err'); return; }
            print('    目录: ' + hit.parts.join('\\') + '\n');
            const entries = Object.entries(hit.node.children).sort(([an, av], [bn, bv]) => (av.type === bv.type ? an.localeCompare(bn) : av.type === 'folder' ? -1 : 1));
            entries.forEach(([n, v]) => print(`${v.modified || ''}   ${v.type === 'folder' ? '<DIR>' : (v.size || '').padStart(10)}  ${n}`));
            print(`\n${entries.length} 个项目`);
          },
          cd: a => {
            const cwd = S().cwd;
            if (!a || a === '~') { cwd.splice(0, cwd.length, 'C:', '用户', USER); return; }
            const hit = resolveArg(a);
            if (hit) cwd.splice(0, cwd.length, ...hit.parts);
            else print(`cd : 找不到路径“${a}”，因为该路径不存在。`, 'err');
          },
          cls: () => { S().lines.length = 0; out.textContent = ''; },
          clear: () => { S().lines.length = 0; out.textContent = ''; },
          echo: (a, args) => {
            const ri = args.findIndex(x => x === '>' || x === '>>');
            if (ri < 0) { print(a || ''); return; }
            const text = args.slice(0, ri).join(' '), append = args[ri] === '>>', file = args[ri + 1];
            if (!file) { print('echo : 缺少重定向文件名。', 'err'); return; }
            const existing = resolveArg(file, true);
            let parentHit = resolveArg(file.includes('\\') ? file.slice(0, file.lastIndexOf('\\')) : '.');
            if (file.includes('\\') && !parentHit) {
              const p = parseFsPath(file, S().cwd); p.pop(); parentHit = resolveArg(p.join('\\'));
            }
            const parent = parentHit?.node || resolve(S().cwd);
            if (!parent?.children) { print('echo : 目标目录不可写。', 'err'); return; }
            const name = existing ? existing.parts.at(-1) : file.split('\\').pop();
            const old = existing?.node?.text || '';
            parent.children[name] = f('txt', nowStr(), `${Math.max(1, Math.round(new Blob([append ? old + text + '\n' : text + '\n']).size / 1024))} KB`, { text: append ? old + text + '\n' : text + '\n' });
            fsChanged(); print(`已写入 ${name}`, 'ok');
          },
          type: a => {
            const hit = resolveArg(a, true);
            if (!hit || hit.node.children) { print(`type : 找不到文件“${a}”。`, 'err'); return; }
            print(hit.node.text ?? `[二进制文件 ${hit.node.size || ''}，请使用 export-file 导出]`);
          },
          mkdir: a => {
            if (!a) { print('mkdir : 缺少目录名。', 'err'); return; }
            const parts = parseFsPath(a, S().cwd), name = parts.at(-1); parts.pop();
            const parent = resolve(parts);
            if (!parent?.children) { print('mkdir : 父目录不存在。', 'err'); return; }
            if (parent.children[name]) { print(`mkdir : 项目“${name}”已存在。`, 'err'); return; }
            parent.children[name] = d({}, nowStr()); fsChanged();
            print(`已创建目录 ${name}`, 'ok');
          },
          del: a => {
            const hit = resolveArg(a, true);
            if (!hit || hit.parts.length <= 1) { print(`del : 找不到文件“${a}”。`, 'err'); return; }
            const parent = resolve(hit.parts.slice(0, -1)), name = hit.parts.at(-1);
            delete parent.children[name];
            trashAdd({ name, kind: hit.node.type === 'folder' ? 'folder' : hit.node.kind, icon: hit.node.type === 'folder' ? 'folder' : 'txt', node: hit.node, parent, parentPath: hit.parts.slice(0, -1), from: pathStr(S().cwd) });
            fsChanged(); print(`已将 ${name} 移入回收站`, 'ok');
          },
          copy: (a, args) => {
            const src = resolveArg(args[0], true), dstArg = args[1];
            if (!src || !dstArg) { print('copy : 用法 copy <源> <目标目录>。', 'err'); return; }
            const dst = resolveArg(dstArg);
            if (!dst) { print(`copy : 目标目录“${dstArg}”不存在。`, 'err'); return; }
            const name = uniqueName(dst.node, src.parts.at(-1).replace(/(\.[^.]+)?$/, '$1 - 副本'));
            dst.node.children[name] = JSON.parse(JSON.stringify(src.node)); fsChanged();
            print(`已复制为 ${name}`, 'ok');
          },
          move: (a, args) => {
            const src = resolveArg(args[0], true), dstArg = args[1];
            if (!src || !dstArg) { print('move : 用法 move <源> <目标目录>。', 'err'); return; }
            const dst = resolveArg(dstArg), parent = resolve(src.parts.slice(0, -1));
            if (!dst || !parent) { print('move : 源或目标路径无效。', 'err'); return; }
            const name = src.parts.at(-1);
            if (dst.node.children[name]) { print(`move : 目标已存在“${name}”。`, 'err'); return; }
            delete parent.children[name]; dst.node.children[name] = src.node; fsChanged();
            print(`已移动 ${name}`, 'ok');
          },
          ren: (a, args) => {
            const src = resolveArg(args[0], true), newName = args[1];
            if (!src || !newName || /[\\/:*?"<>|]/.test(newName)) { print('ren : 请提供有效旧名称和新名称。', 'err'); return; }
            const parent = resolve(src.parts.slice(0, -1)), old = src.parts.at(-1);
            if (parent.children[newName]) { print('ren : 同名项目已存在。', 'err'); return; }
            parent.children[newName] = src.node; delete parent.children[old]; fsChanged();
            print(`已重命名为 ${newName}`, 'ok');
          },
          'set-content': (a, args) => {
            const file = args[0], vi = args.findIndex(x => x.toLowerCase() === '-value');
            if (!file || vi < 0 || vi + 1 >= args.length) { print('set-content : 用法 set-content <文件> -value <文本>。', 'err'); return; }
            const parts = parseFsPath(file, S().cwd), name = parts.at(-1), parent = resolve(parts.slice(0, -1));
            if (!parent?.children) { print('set-content : 目标目录不存在。', 'err'); return; }
            const text = args.slice(vi + 1).join(' ');
            parent.children[name] = f('txt', nowStr(), `${Math.max(1, Math.round(new Blob([text]).size / 1024))} KB`, { text });
            fsChanged(); print(`已写入 ${name}`, 'ok');
          },
          'export-file': a => {
            const hit = resolveArg(a, true);
            if (!hit || hit.node.children) { print(`export-file : 找不到文件“${a}”。`, 'err'); return; }
            const name = hit.parts.at(-1);
            if (hit.node.dataUrl) downloadDataUrl(name, hit.node.dataUrl);
            else downloadText(name, hit.node.text ?? `[${hit.node.kind || 'file'} 元数据文件]`);
            print(`已请求浏览器下载 ${name}；实际保存位置由浏览器下载设置决定。`, 'ok');
          },
          history: () => S().hist.slice(-20).forEach((x, i) => print(`${Math.max(1, S().hist.length - 20 + i + 1)}  ${x}`)),
          ver: () => print('Microsoft Windows [版本 10.0.26100.2033]'),
          whoami: () => print('desktop-win11\\' + USER.toLowerCase()),
          date: () => print(nowStr()),
          ipconfig: () => {
            print('Windows IP 配置\n');
            print('无线局域网适配器 WLAN:\n');
            print(`   状态 . . . . . . . . . . . . . . . : ${SET.airplane || !SET.wifiOn ? '媒体已断开' : '已连接'}`);
            if (!SET.airplane && SET.wifiOn) {
              print(`   SSID . . . . . . . . . . . . . . . : ${SET.wifiNetwork || '未连接'}`);
              print('   IPv4 地址 . . . . . . . . . . . . : 192.168.1.108');
              print('   子网掩码  . . . . . . . . . . . . : 255.255.255.0');
              print('   默认网关. . . . . . . . . . . . . : 192.168.1.1');
            }
          },
          color: () => { out.style.color = out.style.color ? '' : '#9cdcfe'; print('已切换控制台配色。', 'ok'); },
          start: (a, args) => {
            const k = (args[0] || '').toLowerCase().replace(/\.exe$/, '');
            const id = ALIAS[k] || k;
            if (window.Apps && window.Apps[id]) {
              const fileArg = args.slice(1).join(' ');
              const hit = fileArg ? resolveArg(fileArg, true) : null;
              if (hit && hit.node.type !== 'folder' && id === 'notepad') Apps.notepad.create({ name: hit.parts.at(-1), text: hit.node.text || '', path: hit.parts });
              else WM.openApp(id, id === 'explorer' && hit?.node.children ? { path: hit.parts } : undefined);
              print(`正在启动 ${args[0]}…`, 'ok');
            } else {
              const hit = resolveArg(args[0], true);
              if (hit && hit.node.type !== 'folder') { openEntry(hit.parts.slice(0, -1), hit.parts.at(-1)); print(`正在打开 ${args[0]}…`, 'ok'); }
              else if (hit?.node.children) { WM.openApp('explorer', { path: hit.parts }); print(`正在打开 ${args[0]}…`, 'ok'); }
              else print(`start : 无法启动“${args[0] || ''}”。`, 'err');
            }
          }
        };

        w.tabsEl.onclick = e => {
          const x = e.target.closest('[data-x]');
          if (x) {
            const i = +x.dataset.x;
            if (sessions.length === 1) { WM.close(w); return; }
            sessions.splice(i, 1);
            cur = Math.max(0, Math.min(cur, sessions.length - 1));
            sync(); return;
          }
          const t = e.target.closest('[data-t]');
          if (t) { cur = +t.dataset.t; sync(); return; }
          if (e.target.closest('[data-new]')) { addSession(); banner(); sync(); }
        };

        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            const line = inp.value.trim();
            print(prompt() + inp.value);
            inp.value = '';
            if (!line) return;
            S().hist.push(line); S().hi = S().hist.length; saveHistory();
            const tokens = parseArgs(line), cmd = tokens[0], args = tokens.slice(1), arg = args.join(' ');
            if (cmd.toLowerCase() === 'exit') { WM.close(w); return; }
            if (CMDS[cmd.toLowerCase()]) CMDS[cmd.toLowerCase()](arg, args);
            else print(`${cmd} : 无法将“${cmd}”项识别为 cmdlet、函数、脚本文件或可执行程序的名称。`, 'err');
            ps.textContent = prompt();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (S().hi > 0) { S().hi--; inp.value = S().hist[S().hi] || ''; }
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (S().hi < S().hist.length) { S().hi++; inp.value = S().hist[S().hi] || ''; }
            else inp.value = '';
          } else if (e.key === 'Tab') {
            e.preventDefault();
            const parts = inp.value.split(/\s+/);
            const prefix = parts[parts.length - 1] || '';
            const node = resolve(S().cwd);
            const names = node?.children ? Object.keys(node.children) : [];
            const match = names.find(n => n.toLowerCase().startsWith(prefix.toLowerCase()));
            if (match) { parts[parts.length - 1] = /\s/.test(match) ? `"${match}"` : match; inp.value = parts.join(' '); }
          }
        });
        box.addEventListener('click', () => inp.focus());
        addSession(opts && opts.cwd); banner();
        if (opts && opts.file) { print(`正在打开 ${opts.file}`); const it = resolve(S().cwd)?.children?.[opts.file]; if (it) print(it.text || `[${it.kind || '文件'}]`); }
        sync();
        setTimeout(() => inp.focus(), 60);
      }
    });
  }

  /* ======================= 计算器 ======================= */
  function createCalculator() {
    return WM.create({
      appId: 'calculator', title: '计算器', icon: 'calculator', width: 360, height: 520, minWidth: 320, minHeight: 440,
      content: `<div class="calc">
        <div class="calc-head">
          <button class="calc-mode" data-mode="1" data-tip="选择计算器模式">${Icon.glyph('list')}<span class="calc-mode-name">标准</span>${Icon.glyph('chevron-down')}</button>
          <span style="flex:1"></span>
          <button class="calc-mode" data-hist="1" data-tip="历史记录">${Icon.glyph('clock')}</button>
        </div>
        <div class="calc-disp"><div class="calc-expr"></div><div class="calc-res">0</div></div>
        <div class="calc-hist" hidden></div>
        <div class="calc-grid"></div>
      </div>`,
      onMount(w, root) {
        const q = s => root.querySelector(s);
        const grid = q('.calc-grid'), resEl = q('.calc-res'), exprEl = q('.calc-expr'), histEl = q('.calc-hist');
        const KEYS = [
          ['%', 'op'], ['CE', 'op'], ['C', 'op'], ['⌫', 'op'],
          ['1/x', 'op'], ['x²', 'op'], ['√x', 'op'], ['÷', 'op'],
          ['7'], ['8'], ['9'], ['×', 'op'],
          ['4'], ['5'], ['6'], ['−', 'op'],
          ['1'], ['2'], ['3'], ['+', 'op'],
          ['±'], ['0'], ['.'], ['=', 'eq']
        ];
        const SCI = [['sin', 'op'], ['cos', 'op'], ['tan', 'op'], ['ln', 'op'], ['log', 'op'], ['xʸ', 'op'], ['π', 'op'], ['e', 'op']];
        let cur = '0', prev = null, op = null, reset = true, expr = '', sci = false, repeatOp = null, repeatB = null;
        const hist = readStore('calcHistory', []);
        const num = () => parseFloat(cur) || 0;
        const fmt = v => Number.isFinite(v) ? String(+v.toPrecision(12)) : '无效输入';
        const saveHistory = () => writeStore('calcHistory', hist);
        const calc = (a, b, o) => (o === 'xʸ' ? Math.pow(a, b) : ({ '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b }[o]));
        const show = () => { resEl.textContent = cur; exprEl.textContent = expr; };
        const renderGrid = () => {
          const keys = sci ? SCI.concat(KEYS) : KEYS;
          grid.innerHTML = keys.map(([k, c]) => `<button class="calc-key ${c || ''}" data-k="${k}">${k === '⌫' ? Icon.glyph('back') : k}</button>`).join('');
        };
        const renderHist = () => {
          histEl.innerHTML = (hist.length ? hist.map((t, i) => `<div class="calc-hist-item" data-h="${i}">${esc(t)}</div>`).join('') : '<div class="calc-hist-empty">尚无历史记录</div>') +
            (hist.length ? '<div style="padding:6px 10px;text-align:right"><button class="btn" data-clear-hist="1">清除历史</button></div>' : '');
        };
        const press = k => {
          if (/^[0-9]$/.test(k)) { cur = (reset || cur === '0') ? k : (cur.length < 16 ? cur + k : cur); reset = false; }
          else if (k === '.') { if (reset) { cur = '0.'; reset = false; } else if (!cur.includes('.')) cur += '.'; }
          else if (k === 'C') { cur = '0'; prev = null; op = null; expr = ''; reset = true; repeatOp = repeatB = null; }
          else if (k === 'CE') { cur = '0'; reset = true; }
          else if (k === '⌫') { if (!reset) cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
          else if (k === '±') { if (/^-?\d+(?:\.\d+)?$/.test(cur) && cur !== '0') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur; }
          else if (k === '%') {
            const base = (op != null && prev != null) ? prev : 1;
            cur = fmt(base * num() / 100); reset = true;
          }
          else if (k === '1/x') { cur = num() === 0 ? '无法除以零' : fmt(1 / num()); reset = true; }
          else if (k === 'x²') { cur = fmt(num() ** 2); reset = true; }
          else if (k === '√x') { cur = num() < 0 ? '无效输入' : fmt(Math.sqrt(num())); reset = true; }
          else if (k === 'π') { cur = fmt(Math.PI); reset = false; }
          else if (k === 'e') { cur = fmt(Math.E); reset = false; }
          else if (k === 'sin' || k === 'cos' || k === 'tan') { const r = num() * Math.PI / 180; cur = fmt(k === 'sin' ? Math.sin(r) : k === 'cos' ? Math.cos(r) : Math.tan(r)); reset = true; }
          else if (k === 'ln') { cur = fmt(Math.log(num())); reset = true; }
          else if (k === 'log') { cur = fmt(Math.log10(num())); reset = true; }
          else if (['+', '−', '×', '÷', 'xʸ'].includes(k)) {
            if (prev != null && op && !reset) cur = fmt(calc(prev, num(), op));
            if (/无效|无法/.test(cur)) { prev = null; op = null; expr = ''; reset = true; show(); return; }
            prev = num(); op = k; expr = `${fmt(prev)} ${k}`; reset = true; cur = fmt(prev); repeatOp = repeatB = null;
          } else if (k === '=') {
            if (op != null && prev != null) {
              const a = prev, b = num(), o = op;
              cur = fmt(calc(a, b, o));
              expr = `${fmt(a)} ${o} ${fmt(b)} =`;
              hist.unshift(`${fmt(a)} ${o} ${fmt(b)} = ${cur}`);
              hist.length = Math.min(hist.length, 30);
              saveHistory();
              repeatOp = o; repeatB = b;
              prev = null; op = null; reset = true;
            } else if (repeatOp != null && repeatB != null && !/无效|无法/.test(cur)) {
              const a = num(), b = repeatB, o = repeatOp;
              cur = fmt(calc(a, b, o));
              expr = `${fmt(a)} ${o} ${fmt(b)} =`;
              hist.unshift(`${fmt(a)} ${o} ${fmt(b)} = ${cur}`);
              hist.length = Math.min(hist.length, 30); saveHistory();
              reset = true;
            }
          }
          show();
        };
        grid.addEventListener('click', e => { const b = e.target.closest('.calc-key'); if (b) press(b.dataset.k); });
        histEl.addEventListener('click', e => {
          if (e.target.closest('[data-clear-hist]')) { hist.length = 0; saveHistory(); renderHist(); return; }
          const it = e.target.closest('[data-h]');
          if (!it) return;
          cur = hist[+it.dataset.h].split('= ')[1] || '0';
          reset = true; show();
        });
        q('[data-mode]').addEventListener('click', e => {
          const r = e.currentTarget.getBoundingClientRect();
          Shell.contextMenu(r.left, r.bottom + 4, [
            { icon: 'calculator', label: (sci ? '' : '✓ ') + '标准', act: () => { sci = false; q('.calc-mode-name').textContent = '标准'; renderGrid(); } },
            { icon: 'grid', label: (sci ? '✓ ' : '') + '科学', act: () => { sci = true; q('.calc-mode-name').textContent = '科学'; renderGrid(); } }
          ]);
        });
        q('[data-hist]').addEventListener('click', () => { histEl.hidden = !histEl.hidden; renderHist(); });
        const onKey = e => {
          if (!WM.get(w.id) || WM.active() !== w) return;
          const k = e.key;
          if (/^[0-9]$/.test(k)) press(k);
          else if (k === '.') press('.');
          else if (k === '+') press('+');
          else if (k === '-') press('−');
          else if (k === '*') press('×');
          else if (k === '/') { e.preventDefault(); press('÷'); }
          else if (k === 'Enter' || k === '=') { e.preventDefault(); press('='); }
          else if (k === 'Backspace') press('⌫');
          else if (k === 'Escape') press('C');
          else if (k === '%') press('%');
        };
        addEventListener('keydown', onKey);
        w.onClose = () => removeEventListener('keydown', onKey);
        renderGrid(); show();
      }
    });
  }

  /* ======================= 浏览器 ======================= */
  function createEdge(opts) {
    const LINKS = [
      { name: 'Microsoft', color: '#0078d4', icon: 'windows-color', q: 'Microsoft 官网' },
      { name: '必应', color: '#038387', icon: 'search', q: '必应搜索' },
      { name: 'GitHub', color: '#333840', icon: 'code', q: 'GitHub 开源代码托管' },
      { name: 'Office', color: '#d83b01', icon: 'doc', q: 'Microsoft Office 在线办公' },
      { name: 'Outlook', color: '#0078d4', icon: 'mail', q: 'Outlook 邮箱' },
      { name: 'OneDrive', color: '#0078d4', icon: 'onedrive', q: 'OneDrive 云存储' },
      { name: '天气', color: '#8764b8', icon: 'weather', q: '天气' },
      { name: '新闻', color: '#c30052', icon: 'globe', q: '今日新闻' }
    ];
    const w = WM.create({
      appId: 'edge', title: 'Microsoft Edge', icon: 'edge', tabbed: true, width: 1040, height: 680, minWidth: 520, minHeight: 360,
      content: `<div class="edge">
        <div class="edge-bar">
          <button class="icon-btn" data-a="back" data-tip="后退">${Icon.glyph('arrow-left')}</button>
          <button class="icon-btn" data-a="fwd" data-tip="前进">${Icon.glyph('arrow-right')}</button>
          <button class="icon-btn" data-a="reload" data-tip="刷新">${Icon.glyph('refresh')}</button>
          <button class="icon-btn" data-a="home" data-tip="主页">${Icon.glyph('home')}</button>
          <div class="edge-url">${Icon.glyph('lock')}<input placeholder="搜索或输入网址" spellcheck="false"></div>
          <button class="icon-btn" data-a="star" data-tip="添加到收藏夹">${Icon.glyph('star')}</button>
          <button class="icon-btn" data-a="ext" data-tip="扩展">${Icon.glyph('apps')}</button>
          <button class="icon-btn" data-a="profile" data-tip="个人资料">${Icon.glyph('user')}</button>
          <button class="icon-btn" data-a="more" data-tip="设置及其他">${Icon.glyph('more')}</button>
        </div>
        <div class="edge-bm"></div>
        <div class="edge-page"></div>
      </div>`,
      onMount(w, root) {
        const page = root.querySelector('.edge-page'), urlInp = root.querySelector('.edge-url input'), bm = root.querySelector('.edge-bm');
        const tabs = [];
        const oldMarks = readStore('edgeFavorites', ['Microsoft 官网', 'GitHub 开源代码托管']);
        const marks = oldMarks.map(m => typeof m === 'string' ? { title: m, url: `https://www.bing.com/search?q=${encodeURIComponent(m)}`, entry: { type: 'search', q: m } } : m).filter(Boolean);
        const edgeHistory = readStore('edgeHistory', []);
        const downloads = readStore('edgeDownloads', []);
        const edgeSettings = Object.assign({ sync: false, blockPopups: true, sendDoNotTrack: false, searchEngine: 'bing', homepage: 'newtab' }, readStore('edgeSettings', {}));
        let zoomPct = readStore('edgeZoom', 100);
        let cur = 0;
        const saveMarks = () => writeStore('edgeFavorites', marks);
        const saveDownloads = () => writeStore('edgeDownloads', downloads.slice(0, 50));
        const saveSettings = () => writeStore('edgeSettings', edgeSettings);
        const T = () => tabs[cur];
        const results = q => [
          { t: `${q} - 官方文档`, u: `https://docs.example.com/${encodeURIComponent(q)}`, d: `${q} 的完整说明、常见问题与使用指南。` },
          { t: `${q} 教程与入门`, u: `https://learn.example.com/${encodeURIComponent(q)}`, d: `从零开始了解 ${q}，包含示例与最佳实践。` },
          { t: `${q} 是什么？`, u: `https://baike.example.com/${encodeURIComponent(q)}`, d: `百科条目：${q} 的定义、背景与发展历程。` },
          { t: `${q} 最新动态`, u: `https://news.example.com/${encodeURIComponent(q)}`, d: `与 ${q} 相关的最新资讯、版本更新与社区讨论。` }
        ];
        const titleOf = e => !e ? '新标签页' : e.type === 'newtab' ? '新标签页' : e.type === 'search' ? `${e.q} - 搜索` : ({ favorites: '收藏夹', history: '历史记录', downloads: '下载', settings: '设置', extensions: '扩展' }[e.type] || e.title || e.url);
        const urlOf = e => !e ? '' : e.type === 'newtab' ? 'edge://newtab' : e.type === 'search' ? `https://www.bing.com/search?q=${encodeURIComponent(e.q)}` : e.type === 'page' ? e.url : `edge://${e.type}`;
        const externalSearch = q => {
          const engine = edgeSettings.searchEngine;
          return engine === 'google' ? `https://www.google.com/search?q=${encodeURIComponent(q)}` : engine === 'baidu' ? `https://www.baidu.com/s?wd=${encodeURIComponent(q)}` : `https://www.bing.com/search?q=${encodeURIComponent(q)}`;
        };
        const openExternal = url => {
          let win = null;
          try { win = window.open(url, '_blank'); } catch (_) {}
          if (win) { try { win.opener = null; } catch (_) {} }
          else {
            const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            document.body.appendChild(a); a.click(); a.remove();
            Shell.toast('Microsoft Edge', '已请求在新标签页打开；若浏览器拦截，请允许此站点的弹出窗口。');
          }
        };
        const entryKey = e => e.type === 'search' ? `search:${e.q}` : e.type === 'page' ? `page:${e.url}` : `${e.type}:${e.q || ''}`;
        const isFavorite = e => !!e && e.type !== 'newtab' && marks.some(m => m.key === entryKey(e) || (!m.key && m.url === urlOf(e)));
        const rememberHistory = e => {
          if (!e || ['newtab', 'favorites', 'history', 'downloads', 'settings', 'extensions'].includes(e.type)) return;
          const url = urlOf(e), title = titleOf(e), key = entryKey(e);
          const hit = edgeHistory.findIndex(x => x.key === key || (!x.key && x.url === url));
          if (hit >= 0) edgeHistory.splice(hit, 1);
          edgeHistory.unshift({ key, url, title, time: nowStr(), entry: e });
          edgeHistory.length = Math.min(edgeHistory.length, 100);
          writeStore('edgeHistory', edgeHistory);
        };
        const renderTabs = () => {
          w.tabsEl.innerHTML = tabs.map((t, i) =>
            `<div class="wtab ${i === cur ? 'active' : ''}" data-t="${i}">${Icon.html('edge', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">${esc(titleOf(t.stack[t.hi]))}</span><span class="x" data-x="${i}" title="关闭标签页">${Icon.glyph('close')}</span></div>`).join('') +
            `<button class="wtab-new" data-new="1" data-tip="新建标签页">${Icon.glyph('plus')}</button>`;
        };
        const renderBm = () => {
          bm.innerHTML = marks.length
            ? marks.map((m, i) => `<button class="edge-bm-item" data-bm="${i}" title="${esc(m.title)}">${Icon.glyph('star')}<span>${esc(m.title)}</span></button>`).join('')
            : '<span class="edge-bm-empty">暂无收藏夹，点击地址栏右侧星标添加</span>';
        };
        const panelHead = (title, desc, actions = '') => `<div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap"><div><h2 style="font-size:24px;font-weight:600">${esc(title)}</h2><div class="s" style="margin-top:4px">${esc(desc)}</div></div><span style="flex:1"></span>${actions}</div>`;
        const renderPanel = e => {
          if (e.type === 'favorites') {
            page.innerHTML = `<div class="edge-art" style="max-width:900px">${panelHead('收藏夹', `${marks.length} 个项目`, '<button class="btn" data-edge-act="add-current">收藏当前页</button>')}
              ${marks.length ? marks.map((m, i) => `<div class="edge-hist-row" style="display:flex;align-items:center;gap:10px;padding:11px 4px;border-bottom:1px solid var(--stroke-divider)"><span style="color:var(--accent-text)">${Icon.glyph('star')}</span><button class="edge-link-btn" data-open-mark="${i}" style="flex:1;text-align:left;background:none;border:0;color:var(--text-primary);cursor:pointer"><b>${esc(m.title)}</b><div class="s">${esc(m.url)}</div></button><button class="icon-btn" data-del-mark="${i}" title="删除收藏">${Icon.glyph('trash')}</button></div>`).join('') : '<div class="empty-state">还没有收藏。打开网页后点击星标即可添加。</div>'}</div>`;
          } else if (e.type === 'history') {
            page.innerHTML = `<div class="edge-art" style="max-width:900px">${panelHead('历史记录', '仅保存在此浏览器的本地演示数据中', `<button class="btn" data-edge-act="clear-history" ${edgeHistory.length ? '' : 'disabled'}>清空历史</button>`)}
              ${edgeHistory.length ? edgeHistory.map((h, i) => `<div style="display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid var(--stroke-divider)"><span class="s" style="width:128px;flex:none">${esc(h.time)}</span><button class="edge-link-btn" data-open-hist="${i}" style="flex:1;text-align:left;background:none;border:0;color:var(--text-primary);cursor:pointer"><b>${esc(h.title)}</b><div class="s">${esc(h.url)}</div></button><button class="icon-btn" data-del-hist="${i}" title="删除此记录">${Icon.glyph('close')}</button></div>`).join('') : '<div class="empty-state">浏览记录为空。</div>'}</div>`;
          } else if (e.type === 'downloads') {
            page.innerHTML = `<div class="edge-art" style="max-width:900px">${panelHead('下载', '下载文件由浏览器保存，具体位置取决于浏览器设置', `<button class="btn" data-edge-act="clear-downloads" ${downloads.length ? '' : 'disabled'}>清空列表</button>`)}
              ${downloads.length ? downloads.map(d => `<div style="display:flex;align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--stroke-divider)"><span style="color:var(--accent-text)">${Icon.glyph('download')}</span><div style="flex:1;min-width:0"><b style="display:block;word-break:break-all">${esc(d.name)}</b><div class="s">${esc(d.time)} · ${esc(d.size)} · 已完成</div><div style="height:3px;background:var(--control-track);margin-top:7px;border-radius:2px"><div style="width:100%;height:100%;background:var(--accent-fill-default)"></div></div></div><button class="btn" data-save-download="${d.id}">再次保存</button><button class="icon-btn" data-del-download="${d.id}" title="从列表移除">${Icon.glyph('trash')}</button></div>`).join('') : '<div class="empty-state">暂无下载。可在“设置及其他”中导出当前页面。</div>'}</div>`;
          } else if (e.type === 'extensions') {
            page.innerHTML = `<div class="edge-art" style="max-width:900px">${panelHead('扩展', '管理已安装的扩展', '<button class="btn accent" data-edge-act="get-ext">获取扩展</button>')}<div class="empty-state">尚未安装扩展。此演示不会下载或运行第三方扩展。</div></div>`;
          } else {
            page.innerHTML = `<div class="edge-art" style="max-width:820px">${panelHead('设置', '个性化浏览、搜索和隐私选项')}
              <section style="display:flex;flex-direction:column;gap:16px">
                <label style="display:flex;justify-content:space-between;gap:20px;align-items:center"><span><b>同步个人资料</b><div class="s">在此演示中仅保存开关状态，不会连接 Microsoft 账户。</div></span><input type="checkbox" data-es="sync" ${edgeSettings.sync ? 'checked' : ''}></label>
                <label style="display:flex;justify-content:space-between;gap:20px;align-items:center"><span><b>阻止弹出窗口</b><div class="s">阻止模拟页面自动打开窗口；手动“打开真实网站”不受影响。</div></span><input type="checkbox" data-es="blockPopups" ${edgeSettings.blockPopups ? 'checked' : ''}></label>
                <label style="display:flex;justify-content:space-between;gap:20px;align-items:center"><span><b>发送“请勿跟踪”请求</b><div class="s">只保存偏好，不会改变外部网站的实际行为。</div></span><input type="checkbox" data-es="sendDoNotTrack" ${edgeSettings.sendDoNotTrack ? 'checked' : ''}></label>
                <label style="display:flex;justify-content:space-between;gap:20px;align-items:center"><span><b>真实搜索使用的搜索引擎</b></span><select class="set-select" data-es-select="searchEngine"><option value="bing" ${edgeSettings.searchEngine === 'bing' ? 'selected' : ''}>Bing</option><option value="google" ${edgeSettings.searchEngine === 'google' ? 'selected' : ''}>Google</option><option value="baidu" ${edgeSettings.searchEngine === 'baidu' ? 'selected' : ''}>百度</option></select></label>
                <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:12px"><button class="btn" data-edge-act="clear-history">清除浏览历史</button><button class="btn" data-edge-act="clear-downloads">清空下载列表</button><button class="btn" data-edge-act="reset-settings">恢复默认设置</button></div>
              </section></div>`;
          }
        };
        const starActive = () => {
          const e = T()?.stack[T()?.hi], b = root.querySelector('[data-a=star]');
          if (b) { b.classList.toggle('on', isFavorite(e)); b.style.color = isFavorite(e) ? 'var(--accent-text)' : ''; b.title = isFavorite(e) ? '从收藏夹移除' : '添加到收藏夹'; }
        };
        const render = () => {
          const tb = T(); if (!tb) return;
          const e = tb.stack[tb.hi];
          urlInp.value = urlOf(e);
          renderTabs(); renderBm(); starActive();
          const bb = root.querySelector('.edge-bar [data-a=back]'), fb = root.querySelector('.edge-bar [data-a=fwd]');
          if (bb) bb.disabled = tb.hi === 0;
          if (fb) fb.disabled = tb.hi >= tb.stack.length - 1;
          page.style.zoom = zoomPct + '%';
          page.scrollTop = 0;
          if (e.type === 'newtab') {
            page.innerHTML = `<div class="edge-newtab">
              <div class="edge-logo">Microsoft <b>Edge</b></div>
              <div class="edge-search">${Icon.glyph('search')}<input placeholder="搜索网页" aria-label="搜索网页"><button class="btn accent" data-web-search="1">搜索</button></div>
              <div class="edge-links">${LINKS.map((l, i) => `<div class="edge-link" data-link="${i}"><div class="ic" style="background:${l.color}">${Icon.app(l.icon)}</div><span>${l.name}</span></div>`).join('')}</div>
            </div>`;
            const si = page.querySelector('.edge-search input');
            si.addEventListener('keydown', ev => { if (ev.key === 'Enter' && si.value.trim()) search(si.value.trim()); });
          } else if (e.type === 'search') {
            const rs = results(e.q);
            page._rs = rs;
            page.innerHTML = `<div class="edge-results"><div class="q">${esc(e.q)}</div><div class="cnt">本地演示结果 · 不代表真实搜索排名</div>
              <button class="btn accent" data-real-search="${esc(e.q)}" style="margin:8px 0 16px">在真实浏览器中搜索“${esc(e.q.slice(0, 30))}”</button>
              ${rs.map((r, i) => `<div class="edge-res" data-res="${i}"><div class="u">${esc(r.u)}</div><div class="ti">${esc(r.t)}</div><div class="de">${esc(r.d)}</div></div>`).join('')}</div>`;
          } else if (['favorites', 'history', 'downloads', 'settings', 'extensions'].includes(e.type)) {
            renderPanel(e);
          } else {
            page.innerHTML = `<div class="edge-art">
              <div class="u">${esc(e.url)}</div>
              <h1>${esc(e.title)}</h1>
              ${(e.body || []).map(p => `<p>${esc(p)}</p>`).join('')}
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px"><button class="btn" data-art-back="1">返回</button><button class="btn accent" data-open-real="${esc(e.url)}">在浏览器新标签页打开真实网站</button><button class="btn" data-save-page="1">导出此页 HTML</button></div>
              <p class="s" style="margin-top:18px">受浏览器安全和网站 X-Frame-Options/CSP 限制，外部网页不能可靠地嵌入此窗口。</p>
            </div>`;
          }
        };
        const nav = entry => { const t = T(); t.stack = t.stack.slice(0, t.hi + 1); t.stack.push(entry); t.hi = t.stack.length - 1; rememberHistory(entry); render(); };
        const search = q => nav({ type: 'search', q });
        const newTab = entry => { tabs.push({ stack: [entry || { type: 'newtab' }], hi: 0 }); cur = tabs.length - 1; render(); };
        const openResult = i => {
          const r = page._rs[i];
          nav({ type: 'page', title: r.t, url: r.u, body: [r.d, `这是“${r.t}”的本地模拟网页内容。`, '你可以导出此页，或使用“在浏览器新标签页打开真实网站”访问真实网络。'] });
        };
        const star = () => {
          const e = T().stack[T().hi];
          if (!e || e.type === 'newtab' || ['favorites', 'history', 'downloads', 'settings', 'extensions'].includes(e.type)) { Shell.toast('收藏夹', '此页面不能添加为网址收藏。'); return; }
          const key = entryKey(e), i = marks.findIndex(m => m.key === key);
          if (i >= 0) marks.splice(i, 1);
          else marks.push({ key, title: titleOf(e), url: urlOf(e), entry: e });
          saveMarks(); renderBm(); starActive();
          Shell.toast('收藏夹', i >= 0 ? `已移除“${titleOf(e)}”` : `已添加“${titleOf(e)}”`);
        };
        const exportPage = () => {
          const e = T().stack[T().hi];
          const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${esc(titleOf(e))}</title><body style="font-family:system-ui;max-width:800px;margin:40px auto;line-height:1.8"><h1>${esc(titleOf(e))}</h1><p>${esc(urlOf(e))}</p>${(e.body || [e.q || '']).map(p => `<p>${esc(p)}</p>`).join('')}</body></html>`;
          const name = `${titleOf(e).replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) || 'edge-page'}-${timestampName()}.html`;
          downloadText(name, html, 'text/html;charset=utf-8');
          downloads.unshift({ id: nextId(downloads), name, url: urlOf(e), time: nowStr(), size: `${Math.max(1, Math.round(new Blob([html]).size / 1024))} KB`, text: html });
          saveDownloads();
          Shell.toast('下载', `已开始下载“${name}”，下载记录已保存。`);
        };
        w.tabsEl.onclick = ev => {
          const x = ev.target.closest('[data-x]');
          if (x) {
            const i = +x.dataset.x;
            if (tabs.length === 1) { WM.close(w); return; }
            tabs.splice(i, 1);
            cur = Math.max(0, Math.min(cur, tabs.length - 1));
            render(); return;
          }
          const t = ev.target.closest('[data-t]');
          if (t) { cur = +t.dataset.t; render(); return; }
          if (ev.target.closest('[data-new]')) newTab();
        };
        root.querySelector('.edge-bar').addEventListener('click', ev => {
          const b = ev.target.closest('[data-a]');
          if (!b) return;
          const a = b.dataset.a, t = T(), r = b.getBoundingClientRect();
          if (a === 'back') { if (t.hi > 0) { t.hi--; render(); } }
          else if (a === 'fwd') { if (t.hi < t.stack.length - 1) { t.hi++; render(); } }
          else if (a === 'reload') { b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 350 }); render(); }
          else if (a === 'home') { if (edgeSettings.homepage === 'bing') search('必应'); else nav({ type: 'newtab' }); }
          else if (a === 'star') star();
          else if (a === 'ext') Shell.contextMenu(r.left - 180, r.bottom + 4, [
            { icon: 'apps', label: '管理扩展', act: () => nav({ type: 'extensions' }) },
            { icon: 'plus', label: '获取 Microsoft Edge 扩展', act: () => { search('Microsoft Edge 扩展'); setTimeout(() => openExternal('https://microsoftedge.microsoft.com/addons/'), 0); } }
          ]);
          else if (a === 'profile') Shell.contextMenu(r.left - 180, r.bottom + 4, [
            { icon: 'user', label: USER, act: () => WM.openApp('settings', { page: 'accounts' }) },
            { icon: 'cloud', label: edgeSettings.sync ? '关闭同步偏好' : '开启同步偏好', act: () => { edgeSettings.sync = !edgeSettings.sync; saveSettings(); Shell.toast('个人资料', edgeSettings.sync ? '同步偏好已开启（不会连接云端账户）。' : '同步偏好已关闭。'); } },
            { icon: 'settings', label: '个人资料设置', act: () => WM.openApp('settings', { page: 'accounts' }) }
          ]);
          else if (a === 'more') Shell.contextMenu(r.left - 210, r.bottom + 4, [
            { icon: 'plus', label: '新建标签页', kbd: 'Ctrl+T', act: () => newTab() },
            { icon: 'download', label: '下载', kbd: 'Ctrl+J', act: () => nav({ type: 'downloads' }) },
            { icon: 'clock', label: '历史记录', kbd: 'Ctrl+H', act: () => nav({ type: 'history' }) },
            { icon: 'star', label: '收藏夹', kbd: 'Ctrl+Shift+O', act: () => nav({ type: 'favorites' }) },
            { sep: true },
            { icon: 'download', label: '导出当前页面', act: exportPage },
            { icon: 'zoom-in', label: `放大（当前 ${zoomPct}%）`, act: () => { zoomPct = Math.min(200, zoomPct + 10); writeStore('edgeZoom', zoomPct); render(); } },
            { icon: 'zoom-out', label: `缩小（当前 ${zoomPct}%）`, act: () => { zoomPct = Math.max(50, zoomPct - 10); writeStore('edgeZoom', zoomPct); render(); } },
            { icon: 'settings', label: '浏览器设置', act: () => nav({ type: 'settings' }) }
          ]);
        });
        page.addEventListener('click', ev => {
          const searchBtn = ev.target.closest('[data-web-search]');
          if (searchBtn) { const input = page.querySelector('.edge-search input'); const q = input?.value.trim(); if (q) search(q); return; }
          const link = ev.target.closest('[data-link]');
          if (link) { search(LINKS[+link.dataset.link].q); return; }
          const res = ev.target.closest('[data-res]');
          if (res) { openResult(+res.dataset.res); return; }
          if (ev.target.closest('[data-art-back]')) { const t = T(); if (t.hi > 0) { t.hi--; render(); } else nav({ type: 'newtab' }); return; }
          const real = ev.target.closest('[data-open-real]'); if (real) { openExternal(real.dataset.openReal); return; }
          const realSearch = ev.target.closest('[data-real-search]'); if (realSearch) { openExternal(externalSearch(realSearch.dataset.realSearch)); return; }
          if (ev.target.closest('[data-save-page]')) { exportPage(); return; }
          const openMark = ev.target.closest('[data-open-mark]'); if (openMark) { const m = marks[+openMark.dataset.openMark]; if (m) nav(m.entry || { type: 'page', title: m.title, url: m.url, body: ['已打开保存的网址。'] }); return; }
          const delMark = ev.target.closest('[data-del-mark]'); if (delMark) { marks.splice(+delMark.dataset.delMark, 1); saveMarks(); render(); return; }
          const openHist = ev.target.closest('[data-open-hist]'); if (openHist) { const h = edgeHistory[+openHist.dataset.openHist]; if (h) nav(h.entry); return; }
          const delHist = ev.target.closest('[data-del-hist]'); if (delHist) { edgeHistory.splice(+delHist.dataset.delHist, 1); writeStore('edgeHistory', edgeHistory); render(); return; }
          const saveDl = ev.target.closest('[data-save-download]'); if (saveDl) {
            const d = downloads.find(x => String(x.id) === saveDl.dataset.saveDownload);
            if (d) { downloadText(d.name, d.text || `下载记录：${d.name}\n来源：${d.url}\n时间：${d.time}`); Shell.toast('下载', `已再次请求保存“${d.name}”。`); }
            return;
          }
          const delDl = ev.target.closest('[data-del-download]'); if (delDl) { const i = downloads.findIndex(x => String(x.id) === delDl.dataset.delDownload); if (i >= 0) downloads.splice(i, 1); saveDownloads(); render(); return; }
          const act = ev.target.closest('[data-edge-act]');
          if (act) {
            const a = act.dataset.edgeAct;
            if (a === 'add-current') star();
            else if (a === 'clear-history') {
              if (!edgeHistory.length) return;
              openDialog(root, '清空浏览历史？', '将删除此演示浏览器中的全部历史记录，收藏和下载文件不受影响。', [{ label: '取消' }, { label: '清空', accent: true, act: () => { edgeHistory.length = 0; writeStore('edgeHistory', edgeHistory); render(); } }]);
            } else if (a === 'clear-downloads') { downloads.length = 0; saveDownloads(); render(); }
            else if (a === 'get-ext') openExternal('https://microsoftedge.microsoft.com/addons/');
            else if (a === 'reset-settings') { Object.assign(edgeSettings, { sync: false, blockPopups: true, sendDoNotTrack: false, searchEngine: 'bing', homepage: 'newtab' }); saveSettings(); render(); }
          }
        });
        page.addEventListener('change', ev => {
          const sw = ev.target.closest('[data-es]');
          if (sw) { edgeSettings[sw.dataset.es] = sw.checked; saveSettings(); return; }
          const sel = ev.target.closest('[data-es-select]');
          if (sel) { edgeSettings[sel.dataset.esSelect] = sel.value; saveSettings(); }
        });
        bm.addEventListener('click', ev => { const b = ev.target.closest('[data-bm]'); if (b) { const m = marks[+b.dataset.bm]; if (m) nav(m.entry || { type: 'page', title: m.title, url: m.url, body: ['从收藏夹打开。'] }); } });
        urlInp.addEventListener('keydown', ev => {
          if (ev.key !== 'Enter') return;
          const v = urlInp.value.trim();
          if (!v) return;
          const internal = { 'edge://favorites': 'favorites', 'edge://history': 'history', 'edge://downloads': 'downloads', 'edge://settings': 'settings' }[v];
          if (internal) nav({ type: internal });
          else if (/^https?:\/\//i.test(v)) nav({ type: 'page', title: v.replace(/^https?:\/\//i, '').split('/')[0], url: v, body: ['这是通过地址栏访问的本地模拟页面，并未请求该网址。', '可点击“在浏览器新标签页打开真实网站”进行实际访问。'] });
          else search(v);
        });
        const onKey = ev => {
          if (!WM.get(w.id) || WM.active() !== w || !ev.ctrlKey) return;
          const k = ev.key.toLowerCase();
          if (k === 't') { ev.preventDefault(); newTab(); }
          else if (k === 'w') { ev.preventDefault(); if (tabs.length === 1) WM.close(w); else { const i = cur; tabs.splice(i, 1); cur = Math.max(0, Math.min(cur, tabs.length - 1)); render(); } }
          else if (k === 'j') { ev.preventDefault(); nav({ type: 'downloads' }); }
          else if (k === 'h') { ev.preventDefault(); nav({ type: 'history' }); }
          else if (ev.shiftKey && k === 'o') { ev.preventDefault(); nav({ type: 'favorites' }); }
        };
        addEventListener('keydown', onKey);
        w.onClose = () => removeEventListener('keydown', onKey);
        tabs.push({ stack: [opts && opts.search ? { type: 'search', q: opts.search } : { type: 'newtab' }], hi: 0 });
        render();
        setTimeout(() => { const i = page.querySelector('.edge-search input'); if (i) i.focus(); }, 80);
      }
    });
    return w;
  }

  /* ======================= 照片查看器 ======================= */
  function createPhotos(opts) {
    const w = WM.create({
      appId: 'photos', title: `${opts.name || '照片'} - 照片`, icon: 'photos', width: 860, height: 600, minWidth: 400, minHeight: 320,
      content: `<div class="ph">
        <div class="ph-stage"><canvas></canvas><div class="ph-name"></div></div>
        <div class="ph-bar">
          <button class="icon-btn" data-a="prev" data-tip="上一个">${Icon.glyph('chevron-left')}</button>
          <button class="icon-btn" data-a="next" data-tip="下一个">${Icon.glyph('chevron-right')}</button>
          <span style="flex:1"></span>
          <button class="icon-btn" data-a="zin" data-tip="放大">${Icon.glyph('zoom-in')}</button>
          <button class="icon-btn" data-a="zout" data-tip="缩小">${Icon.glyph('zoom-out')}</button>
          <button class="icon-btn" data-a="rot" data-tip="旋转">${Icon.glyph('refresh')}</button>
          <button class="icon-btn" data-a="reset" data-tip="还原">${Icon.glyph('grid')}</button>
          <span style="flex:1"></span>
          <button class="icon-btn" data-a="slide" data-tip="幻灯片放映">${Icon.glyph('play')}</button>
          <button class="icon-btn" data-a="del" data-tip="删除">${Icon.glyph('trash')}</button>
        </div>
      </div>`,
      onMount(w, root) {
        const cv = root.querySelector('canvas'), nameEl = root.querySelector('.ph-name');
        const W = 800, H = 500;
        cv.width = W; cv.height = H;
        const c = cv.getContext('2d');
        let list = imageFiles(), idx = Math.max(0, list.findIndex(x => x.name === opts.name));
        let scale = 1, rot = 0, slide = null;
        const apply = () => { cv.style.transform = `scale(${scale}) rotate(${rot}deg)`; };
        const draw = () => {
          list = imageFiles();
          if (!list.length) {
            c.fillStyle = '#0b0b0b'; c.fillRect(0, 0, W, H);
            nameEl.textContent = '图片文件夹为空';
            cv.style.transform = 'none';
            return;
          }
          if (idx >= list.length) idx = 0;
          if (idx < 0) idx = list.length - 1;
          const item = list[idx];
          nameEl.textContent = `${item.name} · ${idx + 1} / ${list.length}`;
          w.titleEl.textContent = `${item.name} - 照片`;
          c.fillStyle = '#0b0b0b'; c.fillRect(0, 0, W, H);
          if (item.node.dataUrl) {
            const im = new Image();
            im.onload = () => { const k = Math.min(W / im.width, H / im.height); c.fillStyle = '#0b0b0b'; c.fillRect(0, 0, W, H); c.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); };
            im.src = item.node.dataUrl;
          } else {
            const hue = [...item.name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
            const g = c.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, `hsl(${hue},70%,28%)`);
            g.addColorStop(1, `hsl(${(hue + 60) % 360},75%,12%)`);
            c.fillStyle = g; c.fillRect(0, 0, W, H);
            c.fillStyle = 'rgba(255,255,255,.14)';
            for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(80 + i * 160, 110 + (i % 2) * 40, 30 + i * 6, 0, 7); c.fill(); }
            c.fillStyle = 'rgba(0,0,0,.35)';
            c.beginPath(); c.moveTo(0, H); c.lineTo(0, 300); c.lineTo(180, 200); c.lineTo(360, 330); c.lineTo(540, 220); c.lineTo(W, 340); c.lineTo(W, H); c.fill();
          }
          apply();
        };
        const go = d => { idx = (idx + d + list.length) % Math.max(1, list.length); scale = 1; rot = 0; draw(); };
        root.querySelector('.ph-bar').addEventListener('click', e => {
          const b = e.target.closest('[data-a]');
          if (!b) return;
          const a = b.dataset.a;
          if (a === 'prev') go(-1);
          else if (a === 'next') go(1);
          else if (a === 'zin') { scale = Math.min(4, scale + .25); apply(); }
          else if (a === 'zout') { scale = Math.max(.25, scale - .25); apply(); }
          else if (a === 'rot') { rot = (rot + 90) % 360; apply(); }
          else if (a === 'reset') { scale = 1; rot = 0; apply(); }
          else if (a === 'slide') {
            if (slide) { clearInterval(slide); slide = null; b.classList.remove('on'); }
            else { slide = setInterval(() => go(1), 2500); b.classList.add('on'); }
          } else if (a === 'del') {
            const item = list[idx];
            if (!item) return;
            const parent = resolve(item.path.slice(0, -1));
            if (parent && parent.children) {
              delete parent.children[item.name];
              trashAdd({ name: item.name, kind: 'img', icon: 'img', node: item.node, parent, parentPath: item.path.slice(0, -1), from: pathStr(item.path.slice(0, -1)) });
              Shell.toast('回收站', `已将“${item.name}”移入回收站`);
            }
            scale = 1; rot = 0;
            draw();
            fsChanged();
          }
        });
        w.onClose = () => { if (slide) clearInterval(slide); };
        draw();
      }
    });
    return w;
  }

  /* ======================= 关于 Windows ======================= */
  function createAbout() {
    return WM.create({
      appId: 'about', title: '关于 Windows', icon: 'windows-color', width: 420, height: 320, minWidth: 420, minHeight: 320, resizable: false,
      content: `<div class="about">
        <div class="about-top">${Icon.app('windows-color')}<div><h2>Windows 11</h2><div class="ver">专业版 · 版本 24H2</div></div></div>
        <p>© Microsoft Corporation. 保留所有权利。<br><br>Windows 11 网页版复刻（深色主题）<br>内部版本 26100.2033</p>
        <div class="sp"></div>
        <div class="foot"><button class="btn accent" style="min-width:88px;justify-content:center">确定</button></div>
      </div>`,
      onMount(w, root) { root.querySelector('.btn').onclick = () => WM.close(w); }
    });
  }

  /* ======================= Microsoft Store ======================= */
  const STORE_ITEMS = [
    { id: 'edge', name: 'Microsoft Edge', icon: 'edge', cat: '应用', dev: 'Microsoft Corporation', rating: 4.6, size: '128 MB', desc: '快速、安全的浏览器，内置 Copilot、阅读模式与垂直标签页。' },
    { id: 'photos', name: '照片', icon: 'photos', cat: '应用', dev: 'Microsoft Corporation', rating: 4.4, size: '86 MB', desc: '查看、裁剪与整理你的照片和视频，支持 iCloud 同步。' },
    { id: 'notepad', name: '记事本', icon: 'notepad', cat: '应用', dev: 'Microsoft Corporation', rating: 4.5, size: '24 MB', desc: '轻量文本编辑器，支持标签页、自动保存与拼写检查。' },
    { id: 'calculator', name: '计算器', icon: 'calculator', cat: '应用', dev: 'Microsoft Corporation', rating: 4.7, size: '18 MB', desc: '标准、科学、程序员与日期计算，并保留计算历史记录。' },
    { id: 'terminal', name: '终端', icon: 'terminal', cat: '应用', dev: 'Microsoft Corporation', rating: 4.8, size: '42 MB', desc: '在一个窗口中运行 PowerShell、命令提示符与 WSL。' },
    { id: 'clock', name: '时钟', icon: 'clock', cat: '应用', dev: 'Microsoft Corporation', rating: 4.5, size: '30 MB', desc: '焦点时段、计时器、闹钟、秒表与世界时钟。' },
    { id: 'paint', name: '画图', icon: 'paint', cat: '应用', dev: 'Microsoft Corporation', rating: 4.3, size: '64 MB', desc: '用画笔、形状与颜色创作，作品可直接保存到图片文件夹。' },
    { id: 'camera', name: '相机', icon: 'camera', cat: '应用', dev: 'Microsoft Corporation', rating: 4.1, size: '36 MB', desc: '拍照并保存到图片文件夹，支持镜像与定时拍摄。' },
    { id: 'mail', name: '邮件', icon: 'mail', cat: '应用', dev: 'Microsoft Corporation', rating: 4.2, size: '72 MB', desc: '管理多个邮箱账户，收发、回复与整理邮件。' },
    { id: 'calendar', name: '日历', icon: 'calendar', cat: '应用', dev: 'Microsoft Corporation', rating: 4.4, size: '54 MB', desc: '按月查看日程，快速添加事件并与邮件联动。' },
    { id: 'todo', name: 'Microsoft To Do', icon: 'todo', cat: '应用', dev: 'Microsoft Corporation', rating: 4.6, size: '48 MB', desc: '用“我的一天”规划任务，重要事项加星标。' },
    { id: 'notes', name: '便签', icon: 'notes', cat: '应用', dev: 'Microsoft Corporation', rating: 4.5, size: '22 MB', desc: '随手记录灵感，支持多种便签颜色。' },
    { id: 'weather', name: '天气', icon: 'weather', cat: '应用', dev: 'Microsoft Corporation', rating: 4.4, size: '40 MB', desc: '逐小时预报、10 天趋势与多城市切换。' },
    { id: 'music', name: '音乐', icon: 'music', cat: '应用', dev: 'Microsoft Corporation', rating: 4.2, size: '58 MB', desc: '本地音乐播放，支持播放列表与进度控制。' },
    { id: 'chat', name: '聊天', icon: 'chat', cat: '应用', dev: 'Microsoft Corporation', rating: 4.3, size: '96 MB', desc: '与同事和好友即时沟通，支持会话与未读提醒。' },
    { id: 'code', name: 'Visual Studio Code', icon: 'code', cat: '应用', dev: 'Microsoft Corporation', rating: 4.8, size: '210 MB', desc: '轻量代码编辑器，支持扩展、调试与 Git。' },
    { id: 'map', name: '地图', icon: 'map', cat: '应用', dev: 'Microsoft Corporation', rating: 4.0, size: '88 MB', desc: '路线规划、实时路况与离线地图。' },
    { id: 'video', name: '电影和电视', icon: 'video', cat: '应用', dev: 'Microsoft Corporation', rating: 4.1, size: '74 MB', desc: '播放本地视频与购买的电影。' },
    { id: 'xbox', name: 'Xbox 应用', icon: 'xbox', cat: '游戏', dev: 'Microsoft Corporation', rating: 4.3, size: '180 MB', desc: 'Xbox 主机伴侣：游戏库、成就与远程游玩。' },
    { id: 'solitaire', name: 'Microsoft Solitaire Collection', icon: 'cards', cat: '游戏', dev: 'Microsoft Corporation', rating: 4.6, size: '120 MB', desc: '经典纸牌合集：纸牌、空当接龙与蜘蛛纸牌。' },
    { id: 'minecraft', name: 'Minecraft 启动器', icon: 'gamepad', cat: '游戏', dev: 'Mojang Studios', rating: 4.5, size: '320 MB', desc: '启动 Minecraft 并管理版本与资源包。' },
    { id: 'forza', name: 'Forza Horizon 5', icon: 'gamepad', cat: '游戏', dev: 'Xbox Game Studios', rating: 4.7, size: '128 GB', desc: '开放世界赛车冒险，驰骋墨西哥多彩地貌。' }
  ];
  let STORE_INSTALLED = new Set(readStore('storeInstalled', STORE_ITEMS.filter(i => window.Apps && window.Apps[i.id]).map(i => i.id)));
  const persistStoreInstalled = () => writeStore('storeInstalled', [...STORE_INSTALLED]);

  function createStore() {
    return WM.create({
      appId: 'store', title: 'Microsoft Store', icon: 'store', width: 1020, height: 660, minWidth: 620, minHeight: 420,
      content: `<div class="store">
        <div class="store-side"></div>
        <div class="store-main">
          <div class="store-top">
            <button class="icon-btn" data-back="1" data-tip="后退" hidden>${Icon.glyph('arrow-left')}</button>
            <div class="store-search">${Icon.glyph('search')}<input placeholder="搜索应用、游戏和电影"></div>
            <span class="sp" style="flex:1"></span>
            <button class="icon-btn" data-tip="库" data-lib="1">${Icon.glyph('download')}</button>
          </div>
          <div class="store-body"></div>
        </div>
      </div>`,
      onMount(w, root) {
        const TABS = [['home', '精选', 'star'], ['apps', '应用', 'apps'], ['games', '游戏', 'play'], ['lib', '库', 'download']];
        let tab = readStore('storeTab', 'home'), detail = null, q = '';
        const installs = new Map();
        const ratings = readStore('storeRatings', {});
        const detailStack = [];
        const side = root.querySelector('.store-side'), body = root.querySelector('.store-body'), back = root.querySelector('[data-back]');
        const inp = root.querySelector('.store-search input');

        const card = it => `<div class="store-card" data-item="${it.id}">${Icon.app(it.icon)}<div class="tx"><div class="t">${esc(it.name)}</div><div class="s">${esc(it.dev)}</div></div><span class="st">${STORE_INSTALLED.has(it.id) ? '已安装' : '获取'}</span></div>`;
        const grid = list => `<div class="store-grid">${list.map(card).join('')}</div>`;

        const render = () => {
          side.innerHTML = TABS.map(([id, name, ic]) => `<div class="store-tab ${tab === id ? 'sel' : ''}" data-tab="${id}">${Icon.glyph(ic)}<span>${name}</span></div>`).join('');
          back.hidden = !detail;
          if (detail) {
            const it = detail, inst = STORE_INSTALLED.has(it.id), installation = installs.get(it.id);
            body.innerHTML = `<div class="store-detail">
              <div class="store-dhead">${Icon.app(it.icon)}<div><h2>${esc(it.name)}</h2><div class="s">${esc(it.dev)} · ${it.cat}</div>
                <div style="margin-top:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  <button class="btn accent" data-get="${it.id}" ${installation ? 'disabled' : ''}>${installation ? `正在下载 ${Math.floor(installation.p)}%` : inst ? '打开' : '获取'}</button>
                  ${installation ? '<button class="btn" data-cancel-install="' + it.id + '">取消下载</button>' : ''}
                  ${inst ? `<button class="btn" data-uninstall-store="${it.id}">卸载</button>` : ''}
                  <div class="store-prog" ${installation ? '' : 'hidden'}><i style="width:${installation?.p || 0}%"></i></div>
                </div></div></div>
              <div class="store-meta"><div>评分<b>${it.rating} ★</b></div><div>大小<b>${it.size}</b></div><div>类别<b>${it.cat}</b></div><div>年龄分级<b>3+</b></div></div>
              <div class="store-shots"><div class="store-shot" style="background:linear-gradient(135deg,#0b4fa8,#4cc2ff)"></div><div class="store-shot" style="background:linear-gradient(135deg,#3b3e8f,#7b5cff)"></div><div class="store-shot" style="background:linear-gradient(135deg,#107c10,#5ae0a0)"></div></div>
              <div class="store-h">简介</div><div class="store-desc">${esc(it.desc)}</div>
              <div class="store-h">我的评分</div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${[1,2,3,4,5].map(n => `<button class="btn" data-rate="${it.id}" data-stars="${n}" aria-label="${n} 星" style="min-width:42px;color:${n <= (ratings[it.id] || 0) ? 'var(--accent-text)' : ''}">${n} ★</button>`).join('')}<span class="s">${ratings[it.id] ? `已保存 ${ratings[it.id]} 星` : '点击评分并保存到本机'}</span></div>
            </div>`;
            return;
          }
          let list = STORE_ITEMS;
          if (q) list = list.filter(i => `${i.name} ${i.id} ${i.dev} ${i.desc} ${(i.keywords || []).join(' ')}`.toLowerCase().includes(q));
          else if (tab === 'apps') list = list.filter(i => i.cat === '应用');
          else if (tab === 'games') list = list.filter(i => i.cat === '游戏');
          else if (tab === 'lib') list = list.filter(i => STORE_INSTALLED.has(i.id));
          if (q) { body.innerHTML = `<div class="store-h">“${esc(q)}”的搜索结果（${list.length}）</div>` + (list.length ? grid(list) : '<div class="app-empty">未找到匹配的应用。</div>'); return; }
          if (tab === 'home') {
            const hero = STORE_ITEMS[0];
            body.innerHTML = `<div class="store-hero"><h2>${esc(hero.name)}</h2><p>${esc(hero.desc)}</p><button class="btn" data-item="${hero.id}">了解详情</button></div>
              <div class="store-h">为你推荐</div>${grid(list.slice(0, 6))}
              <div class="store-h">热门游戏</div>${grid(STORE_ITEMS.filter(i => i.cat === '游戏'))}`;
          } else if (tab === 'lib') {
            body.innerHTML = `<div class="store-h">已安装（${list.length}）</div>` + (list.length ? grid(list) : '<div class="app-empty">尚未安装任何应用。</div>');
          } else {
            body.innerHTML = `<div class="store-h">${tab === 'apps' ? '应用' : '游戏'}（${list.length}）</div>${grid(list)}`;
          }
        };

        side.addEventListener('click', e => {
          const t = e.target.closest('[data-tab]');
          if (t) { tab = t.dataset.tab; detail = null; q = ''; inp.value = ''; writeStore('storeTab', tab); render(); }
        });
        back.addEventListener('click', () => { detail = detailStack.pop() || null; render(); });
        root.querySelector('[data-lib]').addEventListener('click', () => { tab = 'lib'; detail = null; render(); });
        inp.addEventListener('input', () => { q = inp.value.trim().toLowerCase(); detail = null; render(); });
        body.addEventListener('click', e => {
          const it = e.target.closest('[data-item]');
          if (it) {
            const next = STORE_ITEMS.find(x => x.id === it.dataset.item);
            if (detail && next && detail.id !== next.id) detailStack.push(detail);
            detail = next; render(); return;
          }
          const rate = e.target.closest('[data-rate]');
          if (rate) {
            ratings[rate.dataset.rate] = +rate.dataset.stars;
            writeStore('storeRatings', ratings); render(); return;
          }
          const cancel = e.target.closest('[data-cancel-install]');
          if (cancel) {
            const id = cancel.dataset.cancelInstall, job = installs.get(id);
            if (job) { clearInterval(job.timer); installs.delete(id); render(); notify('Microsoft Store', '已取消下载。'); }
            return;
          }
          const uninstall = e.target.closest('[data-uninstall-store]');
          if (uninstall) {
            const id = uninstall.dataset.uninstallStore, item = STORE_ITEMS.find(x => x.id === id);
            STORE_INSTALLED.delete(id); persistStoreInstalled(); render();
            notify('Microsoft Store', `已卸载“${item.name}”。`); return;
          }
          const get = e.target.closest('[data-get]');
          if (get) {
            const id = get.dataset.get, item = STORE_ITEMS.find(x => x.id === id);
            if (STORE_INSTALLED.has(id)) {
              if (window.Apps && window.Apps[id]) WM.openApp(id); else Shell.toast('Microsoft Store', `“${item.name}”的内容包未包含在当前演示中。`);
              return;
            }
            if (installs.has(id)) return;
            const job = { p: 0, timer: 0 };
            installs.set(id, job);
            render();
            job.timer = setInterval(() => {
              if (!WM.get(w.id) || !installs.has(id)) { clearInterval(job.timer); return; }
              job.p = Math.min(100, job.p + 8 + Math.round(Math.random() * 12));
              if (detail?.id === id) {
                const fill = body.querySelector('.store-prog i'), btn = body.querySelector('[data-get]');
                if (fill) fill.style.width = job.p + '%';
                if (btn) btn.textContent = `正在下载 ${Math.floor(job.p)}%`;
              }
              if (job.p >= 100) {
                clearInterval(job.timer); installs.delete(id);
                STORE_INSTALLED.add(id); persistStoreInstalled();
                notify('Microsoft Store', `“${item.name}”安装完成`);
                if (detail?.id === id) render();
              }
            }, 180);
          }
        });
        w.onClose = () => installs.forEach(job => clearInterval(job.timer));
        render();
      }
    });
  }

  /* ======================= 画图 ======================= */
  const PT_COLORS = ['#000000', '#ffffff', '#e5484d', '#f7630c', '#ffc83d', '#107c10', '#038387', '#0078d4', '#8764b8', '#c30052', '#7a7574', '#8b5cf6'];
  function createPaint(opts) {
    opts = opts || {};
    let filePath = Array.isArray(opts.path) ? opts.path.slice() : null;
    return WM.create({
      appId: 'paint', title: `${opts.name || '未命名'} - 画图`, icon: 'paint', width: 980, height: 640, minWidth: 620, minHeight: 420,
      content: `<div class="pt">
        <div class="pt-bar">
          ${[['brush', '画笔', 'brush'], ['eraser', '橡皮擦', 'eraser'], ['line', '直线', 'line'], ['rect', '矩形', 'square'], ['ellipse', '椭圆', 'circle']].map(([id, tip, ic], i) => `<button class="pt-tool ${i ? '' : 'sel'}" data-tool="${id}" data-tip="${tip}">${Icon.glyph(ic)}</button>`).join('')}
          <span class="pt-sep"></span>
          <div class="pt-colors">${PT_COLORS.map((c, i) => `<div class="pt-color ${i ? '' : 'sel'}" data-c="${c}" style="background:${c}"></div>`).join('')}</div>
          <span class="pt-sep"></span>
          <input type="range" class="w11 pt-size" min="1" max="40" value="6" data-tip="笔刷大小">
          <span class="pt-sep"></span>
          <button class="icon-btn" data-act="undo" data-tip="撤销 (Ctrl+Z)" disabled>${Icon.glyph('undo')}</button>
          <button class="icon-btn" data-act="clear" data-tip="清空画布">${Icon.glyph('trash')}</button>
          <span style="flex:1"></span>
          <button class="btn" data-act="download" data-tip="下载 PNG 副本">${Icon.glyph('download')}<span>下载</span></button>
          <button class="btn" data-act="save">${Icon.glyph('save')}<span>保存到图片</span></button>
        </div>
        <div class="pt-stage"><canvas></canvas></div>
        <div class="pt-status"><span class="pos"></span><span class="sz"></span><span class="tool"></span></div>
      </div>`,
      onMount(w, root) {
        const stage = root.querySelector('.pt-stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
        const size = root.querySelector('.pt-size'), posEl = root.querySelector('.pos'), szEl = root.querySelector('.sz'), toolEl = root.querySelector('.tool');
        let tool = 'brush', color = PT_COLORS[0], drawing = false, sx = 0, sy = 0, snap = null, dirty = false;
        const undo = [];
        const undoBtn = root.querySelector('[data-act="undo"]');
        const updateUndo = () => { undoBtn.disabled = !undo.length; };
        const storeDraft = () => { try { writeStore('paintDraft', cv.toDataURL('image/png')); } catch (_) {} };
        const markDirty = () => { dirty = true; w.titleEl.textContent = `• ${filePath ? filePath.at(-1) : (opts.name || '未命名')} - 画图`; };

        const r0 = stage.getBoundingClientRect();
        cv.width = Math.max(240, Math.floor(r0.width - 24));
        cv.height = Math.max(160, Math.floor(r0.height - 24));
        cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
        c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
        szEl.textContent = `${cv.width} × ${cv.height} 像素`;
        toolEl.textContent = '画笔';

        const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
        const push = () => { undo.push(c.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift(); updateUndo(); };
        const style = () => { c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = +size.value; c.strokeStyle = tool === 'eraser' ? '#ffffff' : color; };

        cv.addEventListener('pointerdown', e => {
          if (e.button !== 0) return;
          cv.setPointerCapture(e.pointerId);
          push();
          const p = at(e); sx = p.x; sy = p.y; drawing = true;
          if (tool === 'brush' || tool === 'eraser') { style(); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + .01, p.y + .01); c.stroke(); }
          else snap = c.getImageData(0, 0, cv.width, cv.height);
        });
        cv.addEventListener('pointermove', e => {
          const p = at(e);
          posEl.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
          if (!drawing) return;
          style();
          if (tool === 'brush' || tool === 'eraser') { c.lineTo(p.x, p.y); c.stroke(); return; }
          c.putImageData(snap, 0, 0);
          c.beginPath();
          if (tool === 'line') { c.moveTo(sx, sy); c.lineTo(p.x, p.y); }
          else if (tool === 'rect') c.rect(sx, sy, p.x - sx, p.y - sy);
          else c.ellipse((sx + p.x) / 2, (sy + p.y) / 2, Math.abs(p.x - sx) / 2, Math.abs(p.y - sy) / 2, 0, 0, Math.PI * 2);
          c.stroke();
        });
        const end = () => {
          if (!drawing) return;
          drawing = false; snap = null;
          storeDraft(); markDirty();
        };
        cv.addEventListener('pointerup', end);
        cv.addEventListener('pointercancel', end);
        cv.addEventListener('pointerleave', () => { posEl.textContent = ''; });

        const syncSize = () => {
          size.style.setProperty('--p', (size.value / 40 * 100) + '%');
          size.setAttribute('aria-valuetext', `${size.value} 像素`);
        };
        size.addEventListener('input', syncSize); syncSize();
        try {
          const draft = opts.src || (filePath ? null : readStore('paintDraft', null));
          if (draft) {
            const im = new Image();
            im.onload = () => {
              c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
              const k = Math.min(cv.width / im.width, cv.height / im.height);
              c.drawImage(im, (cv.width - im.width * k) / 2, (cv.height - im.height * k) / 2, im.width * k, im.height * k);
              push();
            };
            im.src = draft;
          }
        } catch (_) {}

        root.querySelector('.pt-bar').addEventListener('click', e => {
          const t = e.target.closest('[data-tool]');
          if (t) { tool = t.dataset.tool; root.querySelectorAll('.pt-tool').forEach(b => b.classList.toggle('sel', b === t)); toolEl.textContent = t.dataset.tip; return; }
          const col = e.target.closest('[data-c]');
          if (col) { color = col.dataset.c; root.querySelectorAll('.pt-color').forEach(b => b.classList.toggle('sel', b === col)); if (tool === 'eraser') root.querySelector('[data-tool="brush"]').click(); return; }
          const act = e.target.closest('[data-act]');
          if (!act) return;
          if (act.dataset.act === 'undo') { undoLast(); }
          else if (act.dataset.act === 'clear') {
            push(); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); storeDraft(); markDirty();
          }
          else if (act.dataset.act === 'download') {
            const name = `画图_${timestampName()}.png`;
            downloadDataUrl(name, cv.toDataURL('image/png'));
            notify('画图', `已开始下载“${name}”。`);
          }
          else if (act.dataset.act === 'save') {
            let name = filePath ? filePath[filePath.length - 1] : `画图_${nowStr().replace(/[\/: ]/g, '-')}.png`;
            if (!/\.(png|jpg|jpeg)$/i.test(name)) name += '.png';
            const parent = filePath ? resolve(filePath.slice(0, -1)) : userDir().children['图片'];
            const dataUrl = cv.toDataURL('image/png');
            if (!parent || !parent.children) { notify('画图', '保存位置不可用。'); return; }
            parent.children[name] = f('img', nowStr(), `${Math.max(1, Math.round(dataUrl.length * .75 / 1024))} KB`, { dataUrl });
            if (!filePath) filePath = ['C:', '用户', USER, '图片', name];
            dirty = false; w.titleEl.textContent = `${name} - 画图`;
            writeStore('paintDraft', null);
            fsChanged(); notify('画图', `已保存到 ${filePath.slice(0, -1).join('\\')}\\${name}`);
          }
        });
        const undoLast = () => { const img = undo.pop(); if (img) { c.putImageData(img, 0, 0); updateUndo(); storeDraft(); markDirty(); } };
        const onKey = e => {
          if (!WM.get(w.id) || WM.active() !== w || !e.ctrlKey || e.key.toLowerCase() !== 'z') return;
          e.preventDefault(); undoLast();
        };
        addEventListener('keydown', onKey);
        const oldClose = w.onClose;
        w.onClose = () => { removeEventListener('keydown', onKey); if (oldClose) oldClose(); };
      }
    });
  }

  /* ======================= 时钟 ======================= */
  const CK_NAV = [['focus', '焦点时段', 'timer'], ['timer', '计时器', 'clock'], ['alarm', '闹钟', 'alarm'], ['sw', '秒表', 'stopwatch'], ['world', '世界时钟', 'globe']];
  const CK_CITIES = [['北京', 8], ['东京', 9], ['伦敦', 0], ['纽约', -5], ['悉尼', 11], ['迪拜', 4]];
  const CK_CIRC = 289;
  function createClock(opts) {
    return WM.create({
      appId: 'clock', title: '时钟', icon: 'clock', width: 880, height: 560, minWidth: 600, minHeight: 420,
      content: `<div class="app"><div class="app-side"></div><div class="ck-main"></div></div>`,
      onMount(w, root) {
        const side = root.querySelector('.app-side'), main = root.querySelector('.ck-main');
        let page = opts && CK_NAV.some(n => n[0] === opts.page) ? opts.page : readStore('clockPage', 'focus'), ticks = 0;
        const st = {
          focus: { total: 1500, left: 1500, running: false, done: 0 },
          timer: { total: 300, left: 300, running: false },
          sw: { ms: 0, running: false, laps: [] },
          alarms: readStore('clockAlarms', [{ id: 1, t: '07:00', l: '起床', on: true }, { id: 2, t: '09:30', l: '周会提醒', on: false }, { id: 3, t: '22:30', l: '休息', on: true }])
        };
        st.focus.done = readStore('focusDone', 0);
        const saveAlarms = () => writeStore('clockAlarms', st.alarms);
        let lastAlarmKey = '';
        const mmss = s => `${p2(Math.floor(s / 60))}:${p2(Math.floor(s % 60))}`;
        const fmtSw = ms => `${p2(Math.floor(ms / 60000))}:${p2(Math.floor(ms / 1000) % 60)}.${p2(Math.floor(ms / 10) % 100)}`;
        const ring = (pct, inner) => `<div class="ck-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="4"/><circle class="pr" cx="50" cy="50" r="46" fill="none" stroke="var(--accent-fill-default)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${Math.max(0, pct * CK_CIRC).toFixed(1)} ${CK_CIRC}"/></svg>${inner}</div>`;
        const setRing = pct => { const c = main.querySelector('.pr'); if (c) c.setAttribute('stroke-dasharray', `${Math.max(0, pct * CK_CIRC).toFixed(1)} ${CK_CIRC}`); };

        const render = () => {
          side.innerHTML = CK_NAV.map(([id, name, ic]) => `<div class="app-nav-item ${page === id ? 'sel' : ''}" data-p="${id}">${Icon.glyph(ic)}<span>${name}</span></div>`).join('');
          if (page === 'focus') {
            const f = st.focus;
            main.innerHTML = `${ring(f.left / f.total, `<div style="text-align:center;position:relative"><div class="val">${mmss(f.left)}</div><div class="lbl">已完成 ${f.done} 个时段</div></div>`)}
              <div class="ck-row"><button class="btn accent" data-a="ftoggle">${f.running ? '暂停' : '开始'}</button><button class="btn" data-a="freset">重置</button></div>`;
          } else if (page === 'timer') {
            const t = st.timer;
            main.innerHTML = `${ring(t.left / t.total, `<div class="val">${mmss(t.left)}</div>`)}
              <div class="ck-row">${[1, 5, 10, 25].map(m => `<button class="btn" data-preset="${m}">${m} 分钟</button>`).join('')}</div>
              <div class="ck-row"><button class="btn accent" data-a="ttoggle">${t.running ? '暂停' : '开始'}</button><button class="btn" data-a="treset">重置</button></div>`;
          } else if (page === 'alarm') {
            main.innerHTML = `<div class="ck-list">${st.alarms.map(a => `<div class="ck-item"><div><div class="t">${esc(a.t)}</div><div class="s">${esc(a.l)}</div></div><span class="sp"></span><button class="icon-btn" data-del-alarm="${a.id}" data-tip="删除闹钟">${Icon.glyph('trash')}</button><button type="button" class="switch ${a.on ? 'on' : ''}" role="switch" aria-checked="${a.on}" aria-label="${esc(a.l)}" data-alarm="${a.id}"></button></div>`).join('')}</div>
              <div class="ck-row"><div class="textbox" style="width:132px"><input aria-label="闹钟时间" type="time" data-newtime value="08:00"></div><div class="textbox" style="width:190px"><input aria-label="闹钟名称" data-newlabel placeholder="闹钟名称"></div><button class="btn accent" data-a="addalarm">添加闹钟</button></div>`;
          } else if (page === 'sw') {
            const s = st.sw;
            main.innerHTML = `<div class="ck-big">${fmtSw(s.ms)}</div>
              <div class="ck-row"><button class="btn accent" data-a="stoggle">${s.running ? '暂停' : '开始'}</button><button class="btn" data-a="slap" ${s.ms > 0 ? '' : 'disabled'}>圈</button><button class="btn" data-a="sreset">重置</button></div>
              <div class="ck-list">${s.laps.map((l, i) => `<div class="ck-item"><div class="t" style="font-size:15px">${l}</div><span class="sp"></span><div class="s">第 ${s.laps.length - i} 圈</div></div>`).join('')}</div>`;
          } else {
            const now = new Date(), utc = now.getTime() + now.getTimezoneOffset() * 60000;
            const cities = CK_CITIES.concat(CLOCKS.filter(z => !CK_CITIES.some(c => c[0] === z)).map(z => {
              const found = CK_CITIES.find(c => c[0] === z);
              return found || [z, ({ 东京: 9, 伦敦: 0, 纽约: -5, 悉尼: 11 })[z] ?? 0];
            }));
            main.innerHTML = `<div class="ck-list">${cities.map(([name, off]) => { const d = new Date(utc + off * 3600000); return `<div class="ck-item"><div><div class="t">${p2(d.getHours())}:${p2(d.getMinutes())}</div><div class="s">${name} · UTC${off >= 0 ? '+' : ''}${off}</div></div><span class="sp"></span><div class="s">${d.getMonth() + 1}月${d.getDate()}日</div></div>`; }).join('')}</div>`;
          }
        };

        main.addEventListener('click', e => {
          const a = e.target.closest('[data-a]');
          if (a) {
            const k = a.dataset.a;
            if (k === 'ftoggle') st.focus.running = !st.focus.running;
            else if (k === 'freset') { st.focus.left = st.focus.total; st.focus.running = false; }
            else if (k === 'ttoggle') st.timer.running = !st.timer.running;
            else if (k === 'treset') { st.timer.left = st.timer.total; st.timer.running = false; }
            else if (k === 'stoggle') st.sw.running = !st.sw.running;
            else if (k === 'slap') st.sw.laps.unshift(fmtSw(st.sw.ms));
            else if (k === 'sreset') { st.sw.ms = 0; st.sw.running = false; st.sw.laps = []; }
            else if (k === 'addalarm') {
              const t = main.querySelector('[data-newtime]').value || '08:00';
              const l = main.querySelector('[data-newlabel]').value.trim() || '闹钟';
              st.alarms.push({ id: nextId(st.alarms), t, l, on: true }); saveAlarms();
            }
            render(); return;
          }
          const delAlarm = e.target.closest('[data-del-alarm]');
          if (delAlarm) {
            const i = st.alarms.findIndex(x => x.id === +delAlarm.dataset.delAlarm);
            if (i >= 0) st.alarms.splice(i, 1);
            saveAlarms(); render(); return;
          }
          const pre = e.target.closest('[data-preset]');
          if (pre) { const m = +pre.dataset.preset; st.timer.total = st.timer.left = m * 60; st.timer.running = false; render(); return; }
          const al = e.target.closest('[data-alarm]');
          if (al) { const x = st.alarms.find(a => a.id === +al.dataset.alarm); if (x) { x.on = !x.on; saveAlarms(); render(); } }
        });
        side.addEventListener('click', e => { const n = e.target.closest('[data-p]'); if (n) { page = n.dataset.p; writeStore('clockPage', page); render(); } });

        let last = performance.now();
        const iv = setInterval(() => {
          const now = performance.now(), dt = (now - last) / 1000; last = now; ticks++;
          let full = false;
          if (st.focus.running) {
            st.focus.left -= dt;
            if (st.focus.left <= 0) { st.focus.left = st.focus.total; st.focus.running = false; st.focus.done++; writeStore('focusDone', st.focus.done); notify('时钟', '焦点时段已完成，休息一下'); full = true; }
          }
          if (st.timer.running) {
            st.timer.left -= dt;
            if (st.timer.left <= 0) { st.timer.left = st.timer.total; st.timer.running = false; notify('时钟', '计时结束'); full = true; }
          }
          const hm = `${p2(new Date().getHours())}:${p2(new Date().getMinutes())}`;
          if (hm !== lastAlarmKey) {
            lastAlarmKey = hm;
            st.alarms.filter(a => a.on && a.t === hm).forEach(a => notify('闹钟', `${a.t} · ${a.l}`));
          }
          if (st.sw.running) st.sw.ms += dt * 1000;
          if (full) { render(); return; }
          if (page === 'focus') { const v = main.querySelector('.ck-ring .val'); if (v) v.textContent = mmss(st.focus.left); setRing(st.focus.left / st.focus.total); }
          else if (page === 'timer') { const v = main.querySelector('.ck-ring .val'); if (v) v.textContent = mmss(st.timer.left); setRing(st.timer.left / st.timer.total); }
          else if (page === 'sw') { const b = main.querySelector('.ck-big'); if (b) b.textContent = fmtSw(st.sw.ms); }
          else if (page === 'world' && ticks % 10 === 0) render();
        }, 100);
        w.onClose = () => clearInterval(iv);
        render();
      }
    });
  }

  /* ======================= Microsoft To Do ======================= */
  const TD_LISTS = [['day', '我的一天', 'sun'], ['important', '重要', 'star'], ['planned', '计划', 'calendar'], ['tasks', '任务', 'list'], ['done', '已完成', 'check']];
  const TD_TASKS = readStore('todoTasks', [
    { id: 1, title: '完成 Windows 11 桌面复刻', star: true, done: false, due: '今天' },
    { id: 2, title: '核对标题栏与托盘像素', star: false, done: false, due: '今天' },
    { id: 3, title: '补充深色主题细节', star: false, done: false, due: '明天' },
    { id: 4, title: '准备周会演示材料', star: true, done: true, due: '昨天' }
  ]);
  const saveTodos = () => writeStore('todoTasks', TD_TASKS);
  function createTodo() {
    return WM.create({
      appId: 'todo', title: 'Microsoft To Do', icon: 'todo', width: 860, height: 580, minWidth: 560, minHeight: 400,
      content: `<div class="app"><div class="app-side"></div><div class="td-main">
        <div class="app-title"></div><div class="app-sub"></div>
        <div class="td-add"><div class="textbox"><input placeholder="添加任务" data-new></div><button class="btn accent" data-add="1">添加</button></div>
        <div class="td-list"></div>
      </div></div>`,
      onMount(w, root) {
        let list = readStore('todoList', 'day');
        const side = root.querySelector('.app-side'), listEl = root.querySelector('.td-list'), inp = root.querySelector('[data-new]');
        const visible = id => TD_TASKS.filter(t => id === 'done' ? t.done : id === 'important' ? (t.star && !t.done) : id === 'planned' ? (!t.done && !!t.due) : id === 'day' ? (!t.done && (t.due === '今天' || t.star)) : !t.done);
        const render = () => {
          const name = TD_LISTS.find(l => l[0] === list)[1];
          side.innerHTML = TD_LISTS.map(([id, nm, ic]) => `<div class="app-nav-item ${list === id ? 'sel' : ''}" data-l="${id}">${Icon.glyph(ic)}<span>${nm}</span><span class="cnt">${visible(id).length}</span></div>`).join('');
          const d = new Date();
          root.querySelector('.app-title').textContent = name;
          root.querySelector('.app-sub').textContent = list === 'day' ? `${d.getMonth() + 1}月${d.getDate()}日 · ${['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()]}` : '';
          const items = visible(list);
          listEl.innerHTML = items.length ? items.map(t => `<div class="td-item ${t.done ? 'done' : ''}" data-id="${t.id}">
            <div class="td-check" data-check="1" role="checkbox" aria-checked="${t.done}" tabindex="0">${Icon.glyph('check')}</div><span class="tt" data-edit-task="1" title="点击编辑任务">${esc(t.title)}</span><span class="due">${t.due || ''}</span>
            <button class="icon-btn star ${t.star ? 'on' : ''}" data-star="1" data-tip="标记为重要">${Icon.glyph(t.star ? 'star-fill' : 'star')}</button>
            <button class="icon-btn" data-del="1" data-tip="删除">${Icon.glyph('trash')}</button></div>`).join('')
            : '<div class="app-empty">这里没有任务</div>';
        };
        const add = () => {
          const v = inp.value.trim(); if (!v) return;
          TD_TASKS.unshift({ id: nextId(TD_TASKS), title: v, star: list === 'important', done: false, due: list === 'planned' ? '明天' : '今天' });
          // 在“已完成”等不会显示新任务的视图中添加后，立即切回“任务”，让操作结果可见。
          if (!visible(list).some(t => t.title === v)) list = 'tasks';
          writeStore('todoList', list);
          saveTodos(); inp.value = ''; render();
          listEl.querySelector('.td-item')?.scrollIntoView({ block: 'nearest' });
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
        root.querySelector('[data-add]').addEventListener('click', add);
        const editTask = t => {
          const box = h('<div style="display:flex;flex-direction:column;gap:10px"><label>标题<input class="set-text" data-title style="width:100%"></label><label>截止日期<select class="set-select" data-due style="width:100%"><option value="">无日期</option><option>今天</option><option>明天</option><option>本周</option><option>已计划</option></select></label><label>备注<textarea class="set-text" data-note rows="4" style="width:100%;resize:vertical"></textarea></label></div>');
          box.querySelector('[data-title]').value = t.title;
          box.querySelector('[data-due]').value = t.due || '';
          box.querySelector('[data-note]').value = t.note || '';
          openDialog(root, '编辑任务', box, [
            { label: '取消' },
            { label: '保存', accent: true, act: () => {
              const title = box.querySelector('[data-title]').value.trim();
              if (!title) return false;
              t.title = title; t.due = box.querySelector('[data-due]').value; t.note = box.querySelector('[data-note]').value;
              saveTodos(); render();
            } }
          ]);
        };
        listEl.addEventListener('click', e => {
          const row = e.target.closest('.td-item'); if (!row) return;
          const t = TD_TASKS.find(x => x.id === +row.dataset.id); if (!t) return;
          if (e.target.closest('[data-check]')) t.done = !t.done;
          else if (e.target.closest('[data-star]')) t.star = !t.star;
          else if (e.target.closest('[data-del]')) TD_TASKS.splice(TD_TASKS.indexOf(t), 1);
          else if (e.target.closest('[data-edit-task]')) { editTask(t); return; }
          else return;
          saveTodos(); render();
        });
        listEl.addEventListener('keydown', e => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          const row = e.target.closest('.td-item'); if (!row || !e.target.closest('[data-check]')) return;
          e.preventDefault();
          const t = TD_TASKS.find(x => x.id === +row.dataset.id); if (t) { t.done = !t.done; saveTodos(); render(); }
        });
        side.addEventListener('click', e => { const n = e.target.closest('[data-l]'); if (n) { list = n.dataset.l; writeStore('todoList', list); render(); } });
        render();
      }
    });
  }

  /* ======================= 日历 ======================= */
  const dayKey = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const EVENTS = readStore('calendarEvents', null) || {};
  if (!readStore('calendarEvents', null)) (function seedEvents() {
    const d = new Date();
    const k = off => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + off));
    EVENTS[k(0)] = [{ id: 1, t: '09:30', title: '团队周会' }, { id: 2, t: '14:00', title: '设计评审' }];
    EVENTS[k(1)] = [{ id: 3, t: '10:00', title: '项目同步' }];
    EVENTS[k(3)] = [{ id: 4, t: '15:30', title: '客户演示' }];
    EVENTS[k(-2)] = [{ id: 5, t: '19:00', title: '健身' }];
    writeStore('calendarEvents', EVENTS);
  })();
  const saveEvents = () => writeStore('calendarEvents', EVENTS);
  function createCalendar() {
    return WM.create({
      appId: 'calendar', title: '日历', icon: 'calendar', width: 960, height: 620, minWidth: 640, minHeight: 440,
      content: `<div class="cal2">
        <div class="cal2-main">
          <div class="cal2-head"><span class="m"></span><span class="sp"></span>
            <button class="btn" data-nav="0">今天</button>
            <button class="icon-btn" data-nav="-1" data-tip="上个月">${Icon.glyph('chevron-up')}</button>
            <button class="icon-btn" data-nav="1" data-tip="下个月">${Icon.glyph('chevron-down')}</button>
          </div>
          <div class="cal2-grid"></div>
        </div>
        <div class="cal2-side"></div>
      </div>`,
      onMount(w, root) {
        const today = new Date();
        const savedMonth = readStore('calendarMonth', null);
        const baseMonth = savedMonth && /^\d{4}-\d{1,2}$/.test(savedMonth) ? savedMonth.split('-').map(Number) : [today.getFullYear(), today.getMonth() + 1];
        let cur = new Date(baseMonth[0], baseMonth[1] - 1, 1);
        let sel = readStore('calendarSelected', dayKey(today));
        const grid = root.querySelector('.cal2-grid'), side = root.querySelector('.cal2-side'), mEl = root.querySelector('.m');
        const WD = ['日', '一', '二', '三', '四', '五', '六'];
        const render = () => {
          const y = cur.getFullYear(), m = cur.getMonth();
          mEl.textContent = `${y}年${m + 1}月`;
          const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate(), prev = new Date(y, m, 0).getDate();
          const cell = (d, out) => {
            const date = new Date(y, m + (out ? (d > 20 ? -1 : 1) : 0), d), key = dayKey(date), evs = EVENTS[key] || [];
            return `<div class="cal2-day ${out ? 'out' : ''} ${key === dayKey(today) ? 'today' : ''} ${key === sel ? 'sel' : ''}" data-d="${key}"><div class="n">${d}</div>${evs.slice(0, 3).map(e => `<div class="cal2-ev" data-event-jump="${e.id}">${e.t} ${esc(e.title)}</div>`).join('')}</div>`;
          };
          let html = WD.map(x => `<div class="cal2-wd">${x}</div>`).join('');
          for (let i = first - 1; i >= 0; i--) html += cell(prev - i, true);
          for (let d = 1; d <= dim; d++) html += cell(d, false);
          for (let i = 1, rest = (7 - ((first + dim) % 7)) % 7; i <= rest; i++) html += cell(i, true);
          grid.innerHTML = html;
          const [sy, sm, sd] = sel.split('-').map(Number);
          const evs = (EVENTS[sel] || []).slice().sort((a, b) => a.t.localeCompare(b.t));
          side.innerHTML = `<h3>${sy}年${sm}月${sd}日</h3>
            ${evs.length ? evs.map(e => `<div class="ck-item" data-event-id="${e.id}"><div><div class="t" style="font-size:15px">${esc(e.t)}</div><div class="s">${esc(e.title)}</div></div><span class="sp"></span><button class="icon-btn" data-edit-event="${e.id}" data-tip="编辑">${Icon.glyph('pencil')}</button><button class="icon-btn" data-del-event="${e.id}" data-tip="删除">${Icon.glyph('trash')}</button></div>`).join('') : '<div class="app-empty" style="padding:20px 0">当天没有日程</div>'}
            <div class="cal2-form"><div class="textbox"><input data-et placeholder="事件名称"></div><div class="textbox"><input type="time" data-etime value="10:00"></div><button class="btn accent" data-add="1">添加事件</button></div>`;
        };
        root.querySelector('.cal2-head').addEventListener('click', e => {
          const n = e.target.closest('[data-nav]'); if (!n) return;
          const v = +n.dataset.nav;
          if (v === 0) { cur = new Date(today.getFullYear(), today.getMonth(), 1); sel = dayKey(today); }
          else cur = new Date(cur.getFullYear(), cur.getMonth() + v, 1);
          writeStore('calendarMonth', `${cur.getFullYear()}-${p2(cur.getMonth() + 1)}`);
          render();
        });
        grid.addEventListener('click', e => {
          const ev = e.target.closest('[data-event-jump]');
          const d = e.target.closest('[data-d]'); if (!d) return;
          sel = d.dataset.d;
          const [y, m] = sel.split('-').map(Number); cur = new Date(y, m - 1, 1);
          writeStore('calendarSelected', sel); writeStore('calendarMonth', `${y}-${p2(m)}`);
          render();
          if (ev) { const row = side.querySelector(`[data-event-id="${ev.dataset.eventJump}"]`); if (row) row.scrollIntoView({ block: 'nearest' }); }
        });
        const addEvent = () => {
          const titleEl = side.querySelector('[data-et]');
          const title = titleEl.value.trim(); if (!title) { titleEl.focus(); return; }
          const time = side.querySelector('[data-etime]').value || '10:00';
          const all = Object.values(EVENTS).flat();
          (EVENTS[sel] = EVENTS[sel] || []).push({ id: nextId(all), t: time, title });
          saveEvents();
          if (SET.calendarNotifications !== false) notify('日历', `${title} · ${time}`);
          render();
        };
        side.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-et],[data-etime]')) addEvent(); });
        const editEvent = ev => {
          const box = h('<div style="display:flex;flex-direction:column;gap:10px"><label>名称<input class="set-text" data-title style="width:100%"></label><label>时间<input class="set-text" type="time" data-time style="width:100%"></label></div>');
          box.querySelector('[data-title]').value = ev.title; box.querySelector('[data-time]').value = ev.t;
          openDialog(root, '编辑日程', box, [
            { label: '取消' }, { label: '保存', accent: true, act: () => {
              const title = box.querySelector('[data-title]').value.trim(); if (!title) return false;
              ev.title = title; ev.t = box.querySelector('[data-time]').value || ev.t;
              saveEvents(); render();
            } }
          ]);
        };
        side.addEventListener('click', e => {
          if (e.target.closest('[data-add]')) { addEvent(); return; }
          const edit = e.target.closest('[data-edit-event]');
          if (edit) {
            const ev = (EVENTS[sel] || []).find(x => x.id === +edit.dataset.editEvent);
            if (ev) editEvent(ev);
            return;
          }
          const del = e.target.closest('[data-del-event]');
          if (del) {
            const arr = EVENTS[sel] || [];
            const i = arr.findIndex(x => x.id === +del.dataset.delEvent);
            if (i >= 0) arr.splice(i, 1);
            saveEvents(); render();
          }
        });
        render();
      }
    });
  }

  /* ======================= 邮件 ======================= */
  const MAIL_FOLDERS = [['inbox', '收件箱', 'mail'], ['sent', '已发送', 'send'], ['drafts', '草稿', 'doc'], ['trash', '已删除', 'trash']];
  const MAIL = readStore('mailData', null) || {
    inbox: [
      { id: 1, from: '设计团队', addr: 'design@contoso.com', subject: 'Windows 11 深色主题评审', body: 'Hi Jack，\n\n请查看深色主题规范，并在周四前反馈意见。\n\n主要变更：\n1. 标题栏恢复 Win11 右上角按钮\n2. 顶部菜单栏改为右下角托盘\n3. 新增睡眠 / 唤醒界面\n\n谢谢！', time: '09:12', unread: true },
      { id: 2, from: 'Microsoft Store', addr: 'store@microsoft.com', subject: '你的应用有可用更新', body: '你好 Jack，\n\nMicrosoft Store 中有 3 个应用可更新。打开 Store 的“库”页面即可查看。\n\nMicrosoft Store 团队', time: '昨天', unread: true },
      { id: 3, from: '日历邀请', addr: 'calendar@contoso.com', subject: '邀请：团队周会', body: '你已被邀请参加团队周会。\n\n时间：今天 09:30\n地点：线上会议\n\n可在日历中查看详情。', time: '昨天', unread: false }
    ],
    sent: [{ id: 4, from: '我', addr: 'jack@outlook.com', subject: 'Re: 桌面复刻进度', body: '进度正常，本周内完成全部改动并部署。', time: '周一', unread: false }],
    drafts: [],
    trash: []
  };
  let mailSeq = Math.max(10, nextId(Object.values(MAIL).flat()));
  const saveMail = () => writeStore('mailData', MAIL);
  function createMail() {
    return WM.create({
      appId: 'mail', title: '邮件', icon: 'mail', width: 1040, height: 640, minWidth: 680, minHeight: 420,
      content: `<div class="ml"><div class="ml-side"></div><div class="ml-list"></div><div class="ml-read"></div></div>`,
      onMount(w, root) {
        let folder = 'inbox', selId = (MAIL.inbox[0] || {}).id, compose = false, reply = false, draftId = null, query = '';
        const side = root.querySelector('.ml-side'), listEl = root.querySelector('.ml-list'), read = root.querySelector('.ml-read');
        const cur = () => MAIL[folder];
        const msg = () => cur().find(m => m.id === selId) || null;
        const render = () => {
          side.innerHTML = `<button class="btn accent" data-compose="1" style="margin:4px 4px 10px;justify-content:center">${Icon.glyph('pencil')}<span>撰写</span></button>` +
            MAIL_FOLDERS.map(([id, name, ic]) => `<div class="app-nav-item ${folder === id && !compose ? 'sel' : ''}" data-f="${id}">${Icon.glyph(ic)}<span>${name}</span><span class="cnt">${MAIL[id].length || ''}</span></div>`).join('');
          const items = cur().filter(m => !query || `${m.from} ${m.addr} ${m.subject} ${m.body}`.toLowerCase().includes(query.toLowerCase()));
          listEl.innerHTML = `<div style="padding:8px 10px"><input class="set-text" data-mail-search placeholder="搜索当前文件夹" aria-label="搜索邮件" style="width:100%" value="${esc(query)}"></div>` + (items.length ? items.map(m => `<div class="ml-item ${m.id === selId && !compose ? 'sel' : ''} ${m.unread ? 'unread' : ''}" data-m="${m.id}"><div class="fr"><span class="nm">${esc(m.from)}</span><span class="tm">${m.time}</span></div><div class="sb">${esc(m.subject)}</div><div class="pv">${esc(m.body.replace(/\n+/g, ' '))}</div></div>`).join('') : '<div class="app-empty">此文件夹为空</div>');
          if (compose) {
            const draft = MAIL.drafts.find(x => x.id === draftId);
            read.innerHTML = `<div class="ml-compose"><div class="textbox"><input data-to placeholder="收件人" value="${esc(draft?.addr || 'team@contoso.com')}"></div><div class="textbox"><input data-sub placeholder="主题" value="${esc(draft?.subject || '')}"></div><textarea data-body placeholder="输入邮件内容">${esc(draft?.body || '')}</textarea><div class="ck-row" style="justify-content:flex-start"><button class="btn accent" data-send="1">${Icon.glyph('send')}<span>发送</span></button><button class="btn" data-save-draft="1">保存草稿</button><button class="btn" data-cancel="1">取消</button></div></div>`;
            return;
          }
          const m = msg();
          if (!m) { read.innerHTML = '<div class="app-empty" style="margin:auto">选择一封邮件查看</div>'; return; }
          read.innerHTML = `<div class="ml-head"><h2>${esc(m.subject)}</h2><div class="ml-from"><div class="avatar">${esc(m.from[0])}</div><div><div>${esc(m.from)}</div><div>${esc(m.addr)} · ${m.time}</div></div></div></div>
            <div class="ml-body">${esc(m.body)}</div>
            <div class="ml-acts">${folder === 'trash' ? `<button class="btn accent" data-restore="1">${Icon.glyph('reply')}<span>还原</span></button><button class="btn" data-del="1">${Icon.glyph('trash')}<span>永久删除</span></button>` : `<button class="btn" data-reply="1">${Icon.glyph('reply')}<span>回复</span></button><button class="btn" data-read="1">${Icon.glyph('mail')}<span>${m.unread ? '标为已读' : '标为未读'}</span></button><button class="btn" data-del="1">${Icon.glyph('trash')}<span>删除</span></button>`}
            ${reply ? `<div class="ml-reply"><textarea data-rbody placeholder="回复 ${esc(m.from)}…"></textarea><div class="ck-row" style="justify-content:flex-start"><button class="btn accent" data-rsend="1">发送</button><button class="btn" data-rcancel="1">取消</button></div></div>` : ''}`;
        };
        const readCompose = () => ({
          addr: read.querySelector('[data-to]').value.trim(),
          subject: read.querySelector('[data-sub]').value.trim(),
          body: read.querySelector('[data-body]').value
        });
        const saveDraft = silent => {
          const v = readCompose();
          if (!v.addr && !v.subject && !v.body.trim()) return null;
          let d = MAIL.drafts.find(x => x.id === draftId);
          if (!d) { d = { id: mailSeq++, from: '我', time: '刚刚', unread: false }; MAIL.drafts.unshift(d); draftId = d.id; }
          Object.assign(d, v, { subject: v.subject || '（无主题）', preview: v.body });
          saveMail();
          if (!silent) notify('邮件', '草稿已保存。');
          return d;
        };
        side.addEventListener('click', e => {
          if (e.target.closest('[data-compose]')) {
            if (compose) saveDraft(true);
            compose = true; reply = false; draftId = null; render(); return;
          }
          const f = e.target.closest('[data-f]');
          if (f) {
            if (compose) saveDraft(true);
            folder = f.dataset.f; compose = false; reply = false; draftId = null; query = ''; selId = (cur()[0] || {}).id; render();
          }
        });
        listEl.addEventListener('input', e => {
          if (!e.target.matches('[data-mail-search]')) return;
          query = e.target.value;
          const pos = e.target.selectionStart;
          render();
          const next = listEl.querySelector('[data-mail-search]');
          if (next) { next.focus(); next.setSelectionRange(pos, pos); }
        });
        listEl.addEventListener('click', e => {
          const it = e.target.closest('[data-m]'); if (!it) return;
          if (compose) saveDraft(true);
          selId = +it.dataset.m; compose = false; reply = false; draftId = null;
          if (folder === 'drafts') {
            const d = msg();
            if (d) { compose = true; draftId = d.id; render(); }
            return;
          }
          const m = msg(); if (m) { m.unread = false; saveMail(); }
          render();
        });
        read.addEventListener('click', e => {
          if (e.target.closest('[data-send]')) {
            const to = read.querySelector('[data-to]').value.trim() || 'team@contoso.com';
            const sub = read.querySelector('[data-sub]').value.trim() || '（无主题）';
            const body = read.querySelector('[data-body]').value.trim() || '（空）';
            MAIL.sent.unshift({ id: mailSeq++, from: SET.accountName || '我', addr: to, subject: sub, body, time: '刚刚', unread: false });
            if (draftId != null) { const di = MAIL.drafts.findIndex(x => x.id === draftId); if (di >= 0) MAIL.drafts.splice(di, 1); }
            draftId = null; compose = false; saveMail(); notify('邮件', `已发送至 ${to}`); render(); return;
          }
          if (e.target.closest('[data-save-draft]')) { saveDraft(false); return; }
          if (e.target.closest('[data-cancel]')) { saveDraft(true); draftId = null; compose = false; saveMail(); render(); return; }
          const m = msg(); if (!m) return;
          if (e.target.closest('[data-reply]')) { reply = true; render(); return; }
          if (e.target.closest('[data-rcancel]')) { reply = false; render(); return; }
          if (e.target.closest('[data-rsend]')) {
            const body = read.querySelector('[data-rbody]').value.trim(); if (!body) return;
            MAIL.sent.unshift({ id: mailSeq++, from: SET.accountName || '我', addr: m.addr, subject: 'Re: ' + m.subject, body, time: '刚刚', unread: false });
            reply = false; saveMail(); notify('邮件', `已回复 ${m.from}`); render(); return;
          }
          if (e.target.closest('[data-read]')) { m.unread = !m.unread; saveMail(); render(); return; }
          if (e.target.closest('[data-restore]') && folder === 'trash') {
            const i = MAIL.trash.indexOf(m); if (i < 0) return;
            MAIL.trash.splice(i, 1); m.deletedFrom = m.deletedFrom || 'inbox';
            const target = MAIL_FOLDERS.some(f => f[0] === m.deletedFrom) && m.deletedFrom !== 'trash' ? m.deletedFrom : 'inbox';
            delete m.deletedFrom; MAIL[target].unshift(m);
            saveMail(); selId = m.id; render(); notify('邮件', '邮件已还原。'); return;
          }
          if (e.target.closest('[data-del]')) {
            const arr = cur(); const i = arr.indexOf(m); if (i < 0) return;
            arr.splice(i, 1);
            if (folder !== 'trash') { m.deletedFrom = folder; MAIL.trash.unshift(m); }
            saveMail(); selId = (cur()[0] || {}).id; render();
          }
        });
        render();
      }
    });
  }

  /* ======================= 便签 ======================= */
  const NT_COLORS = ['#ffe27a', '#b8f0c0', '#bfe3ff', '#ffc2d6', '#e2d0ff', '#ffd0a8'];
  const NOTES = readStore('notes', [
    { id: 1, c: 0, text: '买咖啡豆、牛奶\n下午 3 点取快递' },
    { id: 2, c: 2, text: '桌面复刻待办：\n• 睡眠唤醒界面\n• 托盘移到右下角\n• 应用图标靠左' },
    { id: 3, c: 1, text: '周末给妈妈打电话' }
  ]);
  const saveNotes = () => writeStore('notes', NOTES);
  function createNotes() {
    return WM.create({
      appId: 'notes', title: '便签', icon: 'notes', width: 820, height: 560, minWidth: 460, minHeight: 320,
      content: `<div class="nt"><div class="nt-bar"><button class="btn accent" data-new="1">${Icon.glyph('plus')}<span>新建便签</span></button><span style="flex:1"></span><span style="font-size:12px;color:var(--text-secondary)">点击文字即可编辑</span></div><div class="nt-grid"></div></div>`,
      onMount(w, root) {
        const grid = root.querySelector('.nt-grid');
        const render = () => {
          grid.innerHTML = NOTES.map(n => `<div class="nt-card" data-id="${n.id}" style="background:${NT_COLORS[n.c]}">
            <textarea spellcheck="false" placeholder="在此输入…">${esc(n.text)}</textarea>
            <div class="nt-f">${NT_COLORS.map((c, i) => `<div class="nt-dot" data-c="${i}" style="background:${c};${i === n.c ? 'box-shadow:0 0 0 2px #fff,0 0 0 3px rgba(0,0,0,.35)' : ''}"></div>`).join('')}<span class="sp"></span>
            <button class="icon-btn" data-del="1" data-tip="删除便签">${Icon.glyph('trash')}</button></div></div>`).join('');
        };
        root.querySelector('[data-new]').addEventListener('click', () => {
          NOTES.unshift({ id: nextId(NOTES), c: Math.floor(Math.random() * NT_COLORS.length), text: '' });
          saveNotes(); render();
          const ta = grid.querySelector('textarea'); if (ta) ta.focus();
        });
        grid.addEventListener('input', e => {
          const card = e.target.closest('.nt-card'); if (!card) return;
          const n = NOTES.find(x => x.id === +card.dataset.id);
          if (n) { n.text = e.target.value; saveNotes(); }
        });
        grid.addEventListener('click', e => {
          const card = e.target.closest('.nt-card'); if (!card) return;
          const n = NOTES.find(x => x.id === +card.dataset.id); if (!n) return;
          const dot = e.target.closest('[data-c]');
          if (dot) { n.c = +dot.dataset.c; saveNotes(); render(); return; }
          if (e.target.closest('[data-del]')) { NOTES.splice(NOTES.indexOf(n), 1); saveNotes(); render(); }
        });
        render();
      }
    });
  }

  /* ======================= 天气 ======================= */
  const WX_CITIES = [
    { name: '上海', temp: 22, cond: '晴转多云', hi: 24, lo: 16, hum: 46, wind: '东南风 3 级', kind: 'sun' },
    { name: '北京', temp: 6, cond: '晴', hi: 9, lo: -2, hum: 28, wind: '西北风 4 级', kind: 'sun' },
    { name: '广州', temp: 27, cond: '多云', hi: 29, lo: 21, hum: 72, wind: '南风 2 级', kind: 'cloud' },
    { name: '成都', temp: 15, cond: '阴', hi: 17, lo: 11, hum: 81, wind: '东北风 1 级', kind: 'cloud' },
    { name: '杭州', temp: 19, cond: '小雨', hi: 21, lo: 14, hum: 88, wind: '东风 2 级', kind: 'rain' }
  ];
  const wxIcon = kind => Icon.glyph(kind === 'sun' ? 'sun' : 'cloud').replace('<svg', `<svg style="color:${kind === 'sun' ? '#ffc83d' : kind === 'rain' ? '#7fb8ff' : '#d5dde6'}"`);
  function createWeather() {
    return WM.create({
      appId: 'weather', title: '天气', icon: 'weather', width: 860, height: 620, minWidth: 560, minHeight: 420,
      content: `<div class="wx"></div>`,
      onMount(w, root) {
        let idx = readStore('weatherCity', 0);
        const box = root.querySelector('.wx');
        const render = () => {
          const c = WX_CITIES[idx], now = new Date();
          const hours = Array.from({ length: 8 }, (_, i) => {
            const h = (now.getHours() + i) % 24;
            const t = Math.round(c.temp + Math.sin((h - 6) / 24 * Math.PI * 2) * 4);
            return { h, t, kind: c.kind === 'rain' ? 'rain' : (t >= c.hi - 2 ? 'sun' : 'cloud') };
          });
          const days = Array.from({ length: 10 }, (_, i) => {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), k = Math.round(Math.sin(i * 1.3) * 2);
            return { label: i === 0 ? '今天' : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()], lo: c.lo + k, hi: c.hi + k, kind: ['sun', 'cloud', 'rain'][i % 3] };
          });
          const min = Math.min(...days.map(d => d.lo)), max = Math.max(...days.map(d => d.hi)), span = Math.max(1, max - min);
          box.innerHTML = `<div class="wx-cities">${WX_CITIES.map((x, i) => `<button class="wx-chip ${i === idx ? 'sel' : ''}" data-i="${i}">${x.name}</button>`).join('')}</div>
            <div class="wx-now">${wxIcon(c.kind)}<div><div class="wx-temp">${c.temp}°C</div><div class="wx-cond">${c.name} · ${c.cond}</div></div>
              <div class="wx-kv"><div>最高 / 最低<b>${c.hi}° / ${c.lo}°</b></div><div>湿度<b>${c.hum}%</b></div><div>风<b>${c.wind}</b></div></div></div>
            <div class="store-h" style="margin:0">逐小时预报</div>
            <div class="wx-hours">${hours.map(h => `<div class="wx-hour"><span>${p2(h.h)}:00</span>${wxIcon(h.kind)}<span class="t">${h.t}°</span></div>`).join('')}</div>
            <div class="store-h" style="margin:0">10 天预报</div>
            <div>${days.map(d => `<div class="wx-day"><span>${d.label}</span>${wxIcon(d.kind)}<span style="color:var(--text-secondary);text-align:right">${d.lo}°</span><div class="wx-bar"><i style="left:${(d.lo - min) / span * 100}%;right:${100 - (d.hi - min) / span * 100}%"></i></div><span>${d.hi}°</span></div>`).join('')}</div>`;
        };
        box.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { idx = +b.dataset.i; writeStore('weatherCity', idx); render(); } });
        render();
      }
    });
  }

  /* ======================= 音乐 ======================= */
  const MU_TRACKS = [
    { t: 'Aurora', a: 'Windows Sounds', al: 'Bloom Sessions', d: 214 },
    { t: 'Mica', a: 'Fluent', al: 'Design Tokens', d: 187 },
    { t: 'Acrylic Rain', a: 'Shell Collective', al: 'Dark Mode', d: 243 },
    { t: 'Snap Layout', a: 'Task View', al: 'Multitasking', d: 198 },
    { t: 'Focus Session', a: 'Clock', al: 'Pomodoro', d: 262 },
    { t: 'Night Light', a: 'Fluent', al: 'Design Tokens', d: 176 }
  ];
  const MU_COVERS = ['linear-gradient(135deg,#4cc2ff,#7b5cff)', 'linear-gradient(135deg,#ff8fc0,#c30052)', 'linear-gradient(135deg,#5ae0a0,#038387)', 'linear-gradient(135deg,#ffb26b,#f7630c)', 'linear-gradient(135deg,#98ecfe,#0078d4)', 'linear-gradient(135deg,#c2a5ff,#5b32d6)'];
  function createMusic() {
    return WM.create({
      appId: 'music', title: '音乐', icon: 'music', width: 940, height: 600, minWidth: 620, minHeight: 420,
      content: `<div class="mu"><div class="mu-body"><div class="app-side" style="width:180px"></div><div class="mu-list"></div><div class="mu-now"></div></div>
        <input type="file" accept="audio/*" hidden data-audio-file><audio data-audio hidden></audio>
        <div class="mu-bar"><div class="mu-ctl"><button class="icon-btn" data-a="prev" data-tip="上一曲">${Icon.glyph('skip-prev')}</button><button class="mu-play" data-a="play" data-tip="播放 / 暂停">${Icon.glyph('play')}</button><button class="icon-btn" data-a="next" data-tip="下一曲">${Icon.glyph('skip-next')}</button><button class="icon-btn" data-a="import" data-tip="导入本地音频">${Icon.glyph('folder')}</button></div>
          <span class="cur" style="font-size:12px;color:var(--text-secondary);min-width:40px;text-align:right">0:00</span>
          <input type="range" class="w11" data-seek min="0" max="100" value="0" style="flex:1;max-width:420px">
          <span class="dur" style="font-size:12px;color:var(--text-secondary);min-width:40px">0:00</span>
          <span class="sp"></span>${Icon.glyph('volume')}<input type="range" class="w11" data-vol min="0" max="100" value="70" style="width:110px"></div></div>`,
      onMount(w, root) {
        const savedMusic = readStore('musicState', { fav: [1, 3], recent: [0], vol: 70, i: 0, pos: 0, view: 'all' });
        let localTrack = null, localUrl = null;
        const trackCount = () => MU_TRACKS.length + (localTrack ? 1 : 0);
        const trackAt = k => k < MU_TRACKS.length ? MU_TRACKS[k] : localTrack;
        const isLocal = () => i >= MU_TRACKS.length && !!localTrack;
        let i = Math.max(0, Math.min(MU_TRACKS.length - 1, savedMusic.i || 0));
        let pos = Math.max(0, Math.min(MU_TRACKS[i].d, savedMusic.pos || 0)), playing = false, view = savedMusic.view || 'all';
        const fav = new Set(savedMusic.fav || [1, 3]), recent = (savedMusic.recent || [0]).filter(k => k >= 0 && k < MU_TRACKS.length);
        let volume = Math.max(0, Math.min(100, savedMusic.vol ?? 70));
        let audioCtx = null, gainNode = null, oscNode = null, lastStateSave = 0;
        const saveMusic = () => writeStore('musicState', { fav: [...fav], recent: recent.filter(k => k < MU_TRACKS.length), vol: volume, i: Math.min(i, MU_TRACKS.length - 1), pos, view });
        const stopTone = () => { try { if (oscNode) oscNode.stop(); } catch (_) {} oscNode = null; };
        const syncTone = () => {
          if (!audioCtx) return;
          if (!gainNode) { gainNode = audioCtx.createGain(); gainNode.connect(audioCtx.destination); }
          gainNode.gain.setTargetAtTime(playing ? volume / 100 * 0.018 : 0, audioCtx.currentTime, .05);
          if (playing && !oscNode) {
            oscNode = audioCtx.createOscillator();
            oscNode.type = 'sine'; oscNode.frequency.value = 174 + i * 32;
            oscNode.connect(gainNode); oscNode.start();
          } else if (oscNode) oscNode.frequency.setTargetAtTime(174 + i * 32, audioCtx.currentTime, .1);
          if (!playing) stopTone();
        };
        const toggleTone = () => {
          try {
            if (playing && !audioCtx) {
              const AC = window.AudioContext || window.webkitAudioContext;
              if (AC) audioCtx = new AC();
            }
            if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
            syncTone();
          } catch (_) {}
        };
        const side = root.querySelector('.app-side'), list = root.querySelector('.mu-list'), now = root.querySelector('.mu-now');
        const seek = root.querySelector('[data-seek]'), vol = root.querySelector('[data-vol]'), curEl = root.querySelector('.cur'), durEl = root.querySelector('.dur'), playBtn = root.querySelector('.mu-play');
        const audio = root.querySelector('audio[data-audio]'), fileInput = root.querySelector('[data-audio-file]');
        audio.volume = volume / 100;
        const fmt = s => `${Math.floor(s / 60)}:${p2(Math.floor(s % 60))}`;
        const sync = () => {
          const t = trackAt(i) || MU_TRACKS[0], duration = isLocal() && Number.isFinite(audio.duration) ? audio.duration : t.d;
          pos = Math.max(0, Math.min(duration || 0, pos));
          const pct = duration ? pos / duration * 100 : 0;
          curEl.textContent = fmt(pos); durEl.textContent = fmt(duration);
          seek.value = Math.round(pct); seek.style.setProperty('--p', pct + '%');
          playBtn.innerHTML = Icon.glyph(playing ? 'pause' : 'play');
        };
        const stopAllAudio = () => {
          playing = false; stopTone();
          try { audio.pause(); } catch (_) {}
        };
        const applyPlayback = () => {
          if (isLocal()) {
            stopTone();
            if (playing) audio.play().catch(() => { playing = false; sync(); notify('音乐', '浏览器无法播放此音频格式，请选择其他文件。'); });
            else audio.pause();
          } else {
            try { audio.pause(); } catch (_) {}
            if (playing) toggleTone(); else stopTone();
          }
          sync();
        };
        const stepTrack = delta => {
          const count = trackCount();
          i = (i + delta + count) % count; pos = 0;
          if (isLocal()) { audio.src = localUrl; audio.currentTime = 0; }
          else { audio.removeAttribute('src'); audio.load(); }
        };
        const render = () => {
          side.innerHTML = [['all', '我的音乐', 'music-note'], ['fav', '收藏', 'heart'], ['recent', '最近播放', 'clock']]
            .map(([id, n, ic]) => `<div class="app-nav-item ${view === id ? 'sel' : ''}" data-v="${id}">${Icon.glyph(ic)}<span>${n}</span></div>`).join('');
          const allTracks = MU_TRACKS.map((t, k) => ({ t, k })).concat(localTrack ? [{ t: localTrack, k: MU_TRACKS.length }] : []);
          const rows = allTracks.filter(x => view === 'all' || (view === 'fav' ? fav.has(x.k) : recent.includes(x.k)));
          list.innerHTML = rows.length
            ? rows.map(({ t, k }) => `<div class="mu-track ${k === i ? 'sel' : ''}" data-k="${k}"><span class="n">${k + 1}</span><span>${esc(t.t)}</span><span class="al">${esc(t.al)}</span><button class="mu-fav ${fav.has(k) ? 'on' : ''}" data-fav="${k}" data-tip="${fav.has(k) ? '取消收藏' : '添加到收藏'}">${Icon.glyph(fav.has(k) ? 'star-fill' : 'star')}</button><span class="d">${fmt(t.d)}</span></div>`).join('')
            : '<div class="app-empty">这里还没有内容。</div>';
          const t = trackAt(i) || MU_TRACKS[0];
          now.innerHTML = `<div class="mu-cover" style="background:${MU_COVERS[i % MU_COVERS.length]}"></div><div style="font-size:16px;font-weight:600;text-align:center">${esc(t.t)}</div><div style="font-size:13px;color:var(--text-secondary);text-align:center">${esc(t.a)} · ${esc(t.al)}</div><div class="s" style="font-size:11px;text-align:center;margin-top:6px">${isLocal() ? '本地音频 · 仅本次会话保留' : '内置演示音调 · 非原始歌曲录音'}</div>`;
          sync();
        };
        root.querySelector('.mu-bar').addEventListener('click', e => {
          const a = e.target.closest('[data-a]'); if (!a) return;
          const k = a.dataset.a;
          if (k === 'import') { fileInput.click(); return; }
          if (k === 'play') {
            playing = !playing;
            if (isLocal() && !audio.src) audio.src = localUrl;
          } else { stepTrack(k === 'prev' ? -1 : 1); playing = true; }
          applyPlayback(); saveMusic(); render();
        });
        const play = k => {
          if (k >= trackCount()) return;
          const changed = i !== k;
          i = k; pos = 0; playing = true;
          if (isLocal()) { audio.src = localUrl; audio.currentTime = 0; }
          else if (changed) { audio.removeAttribute('src'); audio.load(); }
          const r = recent.indexOf(k); if (r >= 0) recent.splice(r, 1); recent.unshift(k);
          applyPlayback(); saveMusic(); render();
        };
        fileInput.addEventListener('change', () => {
          const file = fileInput.files && fileInput.files[0]; if (!file) return;
          if (localUrl) URL.revokeObjectURL(localUrl);
          localUrl = URL.createObjectURL(file);
          localTrack = { t: file.name.replace(/\.[^.]+$/, ''), a: '本地文件', al: file.name, d: 0, local: true };
          play(MU_TRACKS.length);
          fileInput.value = '';
        });
        audio.addEventListener('loadedmetadata', () => { if (isLocal()) { localTrack.d = audio.duration; sync(); } });
        audio.addEventListener('timeupdate', () => { if (isLocal() && playing) { pos = audio.currentTime; sync(); } });
        audio.addEventListener('ended', () => { if (isLocal()) { stepTrack(1); playing = true; applyPlayback(); render(); } });
        side.addEventListener('click', e => { const v = e.target.closest('[data-v]'); if (v) { view = v.dataset.v; saveMusic(); render(); } });
        list.addEventListener('click', e => {
          const f = e.target.closest('[data-fav]');
          if (f) {
            const k = +f.dataset.fav;
            const title = trackAt(k)?.t || `曲目 ${k + 1}`;
            if (fav.has(k)) { fav.delete(k); Shell.toast('音乐', `已从收藏中移除“${title}”`); }
            else { fav.add(k); Shell.toast('音乐', `已将“${title}”添加到收藏`); }
            saveMusic(); render(); return;
          }
          const t = e.target.closest('[data-k]');
          if (t) play(+t.dataset.k);
        });
        seek.setAttribute('aria-label', '播放进度');
        vol.value = volume; vol.setAttribute('aria-label', '音量');
        seek.addEventListener('input', () => {
          const duration = isLocal() && Number.isFinite(audio.duration) ? audio.duration : trackAt(i).d;
          pos = seek.value / 100 * duration;
          if (isLocal()) { try { audio.currentTime = pos; } catch (_) {} }
          sync(); saveMusic();
        });
        vol.addEventListener('input', () => { volume = +vol.value; audio.volume = volume / 100; vol.style.setProperty('--p', volume + '%'); if (!isLocal()) syncTone(); saveMusic(); });
        vol.style.setProperty('--p', volume + '%');
        const iv = setInterval(() => {
          if (playing && !isLocal()) {
            pos += 0.25;
            if (pos >= trackAt(i).d) { stepTrack(1); applyPlayback(); render(); } else sync();
          }
          if (Date.now() - lastStateSave > 5000) { lastStateSave = Date.now(); saveMusic(); }
        }, 250);
        w.onClose = () => { clearInterval(iv); stopAllAudio(); if (localUrl) URL.revokeObjectURL(localUrl); if (audioCtx) audioCtx.close().catch(() => {}); saveMusic(); };
        render();
      }
    });
  }

  /* ======================= 聊天 ======================= */
  const CHATS = readStore('chatMessages', null) || [
    { id: 1, name: '设计组', color: '#7b5cff', unread: 2, msgs: [{ me: false, text: '深色主题规范已更新到共享文档。', time: '09:20' }, { me: false, text: '标题栏按钮改回 Win11 样式了。', time: '09:21' }] },
    { id: 2, name: '张伟', color: '#038387', unread: 0, msgs: [{ me: false, text: '中午一起吃饭？', time: '昨天' }, { me: true, text: '好，12 点楼下见。', time: '昨天' }] },
    { id: 3, name: '产品评审', color: '#c30052', unread: 1, msgs: [{ me: false, text: '周四下午 3 点开评审会，请准备演示。', time: '周一' }] }
  ];
  const saveChats = () => writeStore('chatMessages', CHATS);
  const CH_REPLIES = ['收到，我看一下。', '好的，没问题。', '这个方案我同意。', '稍后回复你。', '没问题，辛苦了。'];
  function createChat() {
    return WM.create({
      appId: 'chat', title: '聊天', icon: 'chat', width: 900, height: 600, minWidth: 560, minHeight: 400,
      content: `<div class="ch"><div class="ch-list"></div><div class="ch-main"><div class="ch-head"></div><div class="ch-thread"></div>
        <div class="ch-input"><div class="textbox"><input placeholder="输入消息" data-msg></div><button class="btn accent" data-send="1">${Icon.glyph('send')}<span>发送</span></button></div></div></div>`,
      onMount(w, root) {
        let cur = Math.max(0, Math.min(CHATS.length - 1, readStore('chatCurrent', 0)));
        const listEl = root.querySelector('.ch-list'), head = root.querySelector('.ch-head'), thread = root.querySelector('.ch-thread');
        let replyTimers = 0;
        const now = () => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
        const render = () => {
          listEl.innerHTML = CHATS.map((c, i) => `<div class="ch-item ${i === cur ? 'sel' : ''}" data-i="${i}"><div class="avatar" style="background:${c.color}">${esc(c.name[0])}</div><div class="tx"><div class="t">${esc(c.name)}</div><div class="s">${esc((c.msgs[c.msgs.length - 1] || {}).text || '')}</div></div>${c.unread ? `<span class="bd">${c.unread}</span>` : ''}</div>`).join('');
          const c = CHATS[cur];
          head.innerHTML = `<div class="avatar" style="width:28px;height:28px;font-size:12px;background:${c.color}">${esc(c.name[0])}</div><span>${esc(c.name)}</span>`;
          thread.innerHTML = c.msgs.map(m => `<div class="ch-msg ${m.me ? 'me' : ''}">${esc(m.text)}<div class="tm">${m.time}</div></div>`).join('');
          thread.scrollTop = thread.scrollHeight;
        };
        const send = () => {
          const inp = root.querySelector('[data-msg]');
          const v = inp.value.trim();
          if (!v) { inp.focus(); notify('聊天', '请输入消息后再发送。'); return; }
          const c = CHATS[cur];
          c.msgs.push({ me: true, text: v, time: now() });
          inp.value = ''; saveChats(); render();
          const conv = c, pageAtSend = cur;
          replyTimers++;
          setTimeout(() => {
            if (!WM.get(w.id)) return;
            conv.msgs.push({ me: false, text: CH_REPLIES[(conv.msgs.length + replyTimers) % CH_REPLIES.length], time: now() });
            if (cur !== pageAtSend) conv.unread = (conv.unread || 0) + 1;
            saveChats(); render();
          }, 900);
        };
        root.querySelector('[data-msg]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
        root.querySelector('[data-send]').addEventListener('click', send);
        listEl.addEventListener('click', e => {
          const it = e.target.closest('[data-i]');
          if (it) {
            cur = +it.dataset.i; CHATS[cur].unread = 0;
            writeStore('chatCurrent', cur); saveChats(); render();
          }
        });
        CHATS[cur].unread = 0;
        saveChats();
        render();
      }
    });
  }

  /* ======================= 相机 ======================= */
  function createCamera() {
    return WM.create({
      appId: 'camera', title: '相机', icon: 'camera', width: 760, height: 560, minWidth: 460, minHeight: 380,
      content: `<div class="cm"><div class="cm-stage"><video autoplay playsinline muted hidden></video><canvas></canvas><div class="cm-note"></div><div class="cm-count" hidden style="position:absolute;inset:0;display:grid;place-items:center;font-size:84px;color:#fff;text-shadow:0 4px 20px #000;pointer-events:none"></div><div class="cm-flash"></div></div>
        <div class="cm-bar"><button class="icon-btn" data-a="switch" data-tip="切换摄像头" style="color:#fff">${Icon.glyph('refresh')}</button><button class="icon-btn" data-a="mirror" data-tip="镜像" style="color:#fff;font-size:12px">镜</button><button class="icon-btn" data-a="timer" data-tip="倒计时：关闭" style="color:#fff;font-size:12px">关</button><button class="cm-shutter" data-a="shot" data-tip="拍照"></button><button class="icon-btn" data-a="download" data-tip="下载最近照片" style="color:#fff" disabled>${Icon.glyph('download')}</button><button class="icon-btn" data-a="open" data-tip="打开图片文件夹" style="color:#fff">${Icon.glyph('folder')}</button></div></div>`,
      onMount(w, root) {
        const video = root.querySelector('video'), cv = root.querySelector('canvas'), note = root.querySelector('.cm-note'), flash = root.querySelector('.cm-flash'), countEl = root.querySelector('.cm-count');
        const downloadBtn = root.querySelector('[data-a="download"]');
        let stream = null, mirror = false, raf = 0, t = 0, facing = 'user', timerSec = 0, lastPhoto = null, closed = false, capturePending = false;
        const W = 640, H = 400;
        cv.width = W; cv.height = H;
        const c = cv.getContext('2d');
        const demo = () => {
          if (closed || stream) return;
          t += 0.02;
          const g = c.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, `hsl(${(t * 20) % 360},60%,24%)`);
          g.addColorStop(1, `hsl(${(t * 20 + 60) % 360},65%,12%)`);
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.fillStyle = 'rgba(255,255,255,.16)';
          for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(120 + i * 140 + Math.sin(t + i) * 30, 180 + Math.cos(t * 1.3 + i) * 50, 26 + i * 8, 0, 7); c.fill(); }
          raf = requestAnimationFrame(demo);
        };
        const fallback = err => {
          if (closed) return;
          if (stream) { stream.getTracks().forEach(x => x.stop()); stream = null; }
          video.hidden = true; cv.hidden = false;
          const reason = !window.isSecureContext ? '摄像头需要 HTTPS 或 localhost 安全上下文。' : err?.name === 'NotAllowedError' ? '摄像头权限被拒绝，请在浏览器地址栏中允许访问。' : err?.name === 'NotFoundError' ? '未检测到可用摄像头。' : err?.name === 'NotReadableError' ? '摄像头正被其他应用占用。' : '无法启动摄像头，当前显示本地演示画面。';
          note.textContent = reason; cancelAnimationFrame(raf); demo();
        };
        const start = () => {
          if (!navigator.mediaDevices?.getUserMedia) { fallback(new Error('unsupported')); return; }
          if (stream) stream.getTracks().forEach(x => x.stop());
          cancelAnimationFrame(raf);
          navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: facing } }, audio: false }).then(s => {
            if (closed || !WM.get(w.id)) { s.getTracks().forEach(x => x.stop()); return; }
            stream = s; video.srcObject = s; video.hidden = false; cv.hidden = true; note.textContent = '';
            video.style.transform = mirror && facing === 'user' ? 'scaleX(-1)' : '';
          }).catch(fallback);
        };
        start();
        w.onClose = () => { closed = true; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(x => x.stop()); };
        const takePhoto = () => {
          const out = document.createElement('canvas'); out.width = W; out.height = H;
          const oc = out.getContext('2d');
          if (mirror && facing === 'user') { oc.translate(W, 0); oc.scale(-1, 1); }
          if (stream && video.videoWidth) {
            const k = Math.min(W / video.videoWidth, H / video.videoHeight);
            oc.drawImage(video, (W - video.videoWidth * k) / 2, (H - video.videoHeight * k) / 2, video.videoWidth * k, video.videoHeight * k);
          } else oc.drawImage(cv, 0, 0, W, H);
          const name = `照片_${nowStr().replace(/[\/: ]/g, '-')}.jpg`;
          const dataUrl = out.toDataURL('image/jpeg', 0.85);
          userDir().children['图片'].children[name] = f('img', nowStr(), `${Math.max(1, Math.round(dataUrl.length * .75 / 1024))} KB`, { dataUrl });
          lastPhoto = { name, dataUrl }; downloadBtn.disabled = false;
          fsChanged();
          flash.classList.add('on'); setTimeout(() => flash.classList.remove('on'), 120);
          notify('相机', `已保存到 图片\\${name}`);
        };
        root.querySelector('.cm-bar').addEventListener('click', async e => {
          const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
          const act = a.dataset.a;
          if (act === 'mirror') { mirror = !mirror; (stream ? video : cv).style.transform = mirror ? 'scaleX(-1)' : ''; return; }
          if (act === 'switch') { facing = facing === 'user' ? 'environment' : 'user'; mirror = false; start(); return; }
          if (act === 'timer') { timerSec = timerSec === 0 ? 3 : timerSec === 3 ? 10 : 0; a.textContent = timerSec ? `${timerSec}s` : '关'; a.dataset.tip = timerSec ? `倒计时 ${timerSec} 秒` : '倒计时：关闭'; return; }
          if (act === 'download') { if (lastPhoto) { downloadDataUrl(lastPhoto.name, lastPhoto.dataUrl); notify('相机', `已开始下载“${lastPhoto.name}”。`); } return; }
          if (act === 'open') { WM.openApp('explorer', { path: ['C:', '用户', USER, '图片'] }); return; }
          if (act !== 'shot' || capturePending) return;
          capturePending = true; a.disabled = true;
          try {
            for (let n = timerSec; n > 0; n--) {
              if (closed) return;
              countEl.hidden = false; countEl.textContent = n;
              await new Promise(r => setTimeout(r, 1000));
            }
            if (!closed) { countEl.hidden = true; takePhoto(); }
          } finally { capturePending = false; countEl.hidden = true; a.disabled = false; }
        });
      }
    });
  }

  window.Apps = {
    explorer: { create: createExplorer, single: false },
    settings: { create: createSettings, single: true },
    notepad: { create: createNotepad, single: false },
    terminal: { create: createTerminal, single: false },
    calculator: { create: createCalculator, single: true },
    edge: { create: createEdge, single: false },
    photos: { create: createPhotos, single: false },
    store: { create: createStore, single: true },
    paint: { create: createPaint, single: false },
    clock: { create: createClock, single: true },
    todo: { create: createTodo, single: true },
    calendar: { create: createCalendar, single: true },
    mail: { create: createMail, single: true },
    notes: { create: createNotes, single: false },
    weather: { create: createWeather, single: true },
    music: { create: createMusic, single: true },
    chat: { create: createChat, single: true },
    camera: { create: createCamera, single: true },
    about: { create: createAbout, single: true }
  };
})();
