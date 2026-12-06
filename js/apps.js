/* ==========================================================================
   应用：文件资源管理器 / 设置 / 记事本 / 终端 / 计算器 / 浏览器 / 照片 / 关于
   ========================================================================== */
(function () {
  'use strict';

  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
    (function walk(node, path) {
      if (!node) return;
      if (node.type === 'drive' || node.type === 'folder') {
        Object.entries(node.children || {}).forEach(([k, v]) => walk(v, path.concat(k)));
      } else out.push({ name: path[path.length - 1], path, node });
    })(FS['C:'], ['C:']);
    return out;
  }
  const recentFiles = () => allFiles().filter(x => x.node.type === 'file').sort((a, b) => (b.node.modified > a.node.modified ? 1 : -1)).slice(0, 7);
  const imageFiles = () => allFiles().filter(x => x.node.kind === 'img');

  /* 回收站：{ name, kind, icon, node, parent, from, restore } */
  const TRASH = [];
  function trashAdd(entry) { TRASH.unshift(entry); return entry; }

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
    if (item.kind === 'txt') Apps.notepad.create({ name, text: item.text || '' });
    else if (item.kind === 'img') Apps.photos.create({ name, src: item.dataUrl });
    else if (window.Apps.viewer) Apps.viewer.create({ name, kind: item.kind, size: item.size, modified: item.modified, text: item.text });
    else Shell.toast('Windows', `没有可用于打开“${name}”的应用。`);
    return true;
  }

  /* 虚拟文件系统发生变更后通知桌面刷新图标 */
  const fsChanged = () => document.dispatchEvent(new CustomEvent('fs-change'));

  window.FSUtil = { FS, resolve, pathStr, userDir, nowStr, p2, f, d, USER, TYPE_LABEL, TRASH, trashAdd, openEntry, allFiles, recentFiles, imageFiles, fsChanged };

  /* ======================= 文件资源管理器 ======================= */
  function createExplorer(opts) {
    let w;
    const st = {
      tabs: [{ path: opts.path || ['home'], hist: [opts.path || ['home']], hi: 0 }],
      active: 0, view: 'details', sort: 'name', sel: new Set(), editing: null, clip: null
    };
    const tab = () => st.tabs[st.active];
    const iconOf = n => n.type === 'folder' ? 'folder' : ({ txt: 'txt', doc: 'doc', xls: 'doc', img: 'img', zip: 'zip', pdf: 'doc', exe: 'doc' }[n.kind] || 'txt');

    /* 在当前视图里定位一个项目的真实位置（主页 / 图库里是虚拟列表） */
    function locate(name) {
      const node = resolve(tab().path);
      if (node && node.children && node.children[name]) return { parent: node, node: node.children[name] };
      const pool = node && node.type === 'home' ? recentFiles() : node && node.type === 'gallery' ? imageFiles() : [];
      const hit = pool.find(x => x.name === name);
      if (!hit) return null;
      const parent = resolve(hit.path.slice(0, -1));
      return parent && parent.children ? { parent, node: hit.node } : null;
    }
    function toTrash(name) {
      const hit = locate(name);
      if (!hit) return false;
      delete hit.parent.children[name];
      trashAdd({ name, kind: hit.node.type === 'folder' ? 'folder' : hit.node.kind, icon: iconOf(hit.node), node: hit.node, parent: hit.parent, from: pathStr(tab().path) });
      return true;
    }
    function newItem(kind) {
      const node = resolve(tab().path);
      if (!node || !node.children) { Shell.toast('文件资源管理器', '此位置无法新建项目。'); return; }
      const base = kind === 'folder' ? '新建文件夹' : '新建文本文档';
      let n = base, i = 2;
      while (node.children[n]) n = `${base} ${i++}`;
      node.children[n] = kind === 'folder' ? d({}, nowStr()) : f('txt', nowStr(), '0 KB', { text: '' });
      st.sel = new Set([n]);
      render();
    }
    function copySel(mode) {
      const items = [...st.sel].map(n => { const hit = locate(n); return hit ? { name: n, parent: hit.parent, node: hit.node } : null; }).filter(Boolean);
      if (!items.length) return;
      st.clip = { mode, items };
      Shell.toast(mode === 'cut' ? '剪切' : '复制', `已${mode === 'cut' ? '剪切' : '复制'} ${items.length} 个项目`);
      renderStatus();
    }
    function paste() {
      const node = resolve(tab().path);
      if (!st.clip) return;
      if (!node || !node.children) { Shell.toast('文件资源管理器', '此位置无法粘贴。'); return; }
      st.sel = new Set();
      st.clip.items.forEach(it => {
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
          <button class="icon-btn ex-nav-menu" data-nav="menu" data-tip="导航窗格">${Icon.glyph('list')}</button>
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
          if (a === 'menu') { q('.ex-side').classList.toggle('open'); return; }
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
          const copy = t => { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(() => {}); };
          if (c === 'new') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'folder', label: '文件夹', act: () => newItem('folder') },
              { icon: 'doc', label: '文本文档', act: () => newItem('txt') }
            ]);
          } else if (c === 'cut') copySel('cut');
          else if (c === 'copy') copySel('copy');
          else if (c === 'paste') paste();
          else if (c === 'del') {
            const n = [...st.sel].filter(toTrash).length;
            st.sel.clear(); render();
            if (n) Shell.toast('回收站', `已将 ${n} 个项目移入回收站`);
          } else if (c === 'rename' && st.sel.size === 1) { st.editing = [...st.sel][0]; render(); }
          else if (c === 'share') {
            const name = [...st.sel][0] || '';
            copy(`https://onedrive.live.com/?v=1&file=${encodeURIComponent(name)}`);
            Shell.toast('共享', `已创建“${name}”的共享链接并复制到剪贴板`);
          } else if (c === 'sort') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'sort', label: (st.sort === 'name' ? '✓ ' : '') + '名称', act: () => { st.sort = 'name'; render(); } },
              { icon: 'clock', label: (st.sort === 'date' ? '✓ ' : '') + '修改日期', act: () => { st.sort = 'date'; render(); } },
              { icon: 'drive', label: (st.sort === 'size' ? '✓ ' : '') + '大小', act: () => { st.sort = 'size'; render(); } }
            ]);
          } else if (c === 'view') {
            Shell.contextMenu(r.left, r.bottom + 4, [
              { icon: 'details', label: (st.view === 'details' ? '✓ ' : '') + '详细信息', act: () => { st.view = 'details'; render(); } },
              { icon: 'grid', label: (st.view === 'grid' ? '✓ ' : '') + '大图标', act: () => { st.view = 'grid'; render(); } }
            ]);
          } else if (c === 'more') {
            Shell.contextMenu(r.right - 220, r.bottom + 4, [
              { icon: 'copy', label: '复制路径', dis: !st.sel.size, act: () => { const p = tab().path.concat([...st.sel][0]).join('\\'); copy(p); Shell.toast('复制路径', p); } },
              { icon: 'terminal', label: '在终端中打开', act: () => WM.openApp('terminal') },
              { icon: 'info', label: '属性', act: () => Shell.toast('属性', pathStr(tab().path)) }
            ]);
          }
        });

        // 地址栏编辑
        const addr = q('.ex-address'), crumbs = q('.ex-crumbs'), input = addr.querySelector('input');
        addr.addEventListener('click', e => {
          if (e.target.closest('.ex-crumb')) return;
          crumbs.hidden = true; input.hidden = false;
          input.value = tab().path.length === 1 && ['home', 'thispc', 'gallery'].includes(tab().path[0]) ? '' : tab().path.join('\\');
          input.focus(); input.select();
        });
        input.addEventListener('blur', () => { crumbs.hidden = false; input.hidden = true; });
        input.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            const parts = input.value.split('\\').filter(Boolean);
            if (parts.length && resolve(parts)) go(parts);
            input.blur();
          } else if (e.key === 'Escape') input.blur();
        });
        q('.ex-search input').addEventListener('input', e => render());

        q('.ex-side').addEventListener('click', e => {
          const it = e.target.closest('.ex-nav-item');
          if (!it) return;
          q('.ex-side').classList.remove('open');
          go(it.dataset.path.split('|'));
        });
        const exSearch = q('.ex-search');
        exSearch.addEventListener('click', () => {
          if (matchMedia('(max-width: 760px)').matches && !exSearch.classList.contains('expanded')) {
            exSearch.classList.add('expanded');
            const inp = exSearch.querySelector('input');
            inp.focus();
          }
        });
        q('.ex-list').addEventListener('pointerdown', () => q('.ex-side').classList.remove('open'));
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
              Shell.toast('回收站', `已还原“${t.name}”`);
              render();
            }
            return;
          }
          const pg = e.target.closest('[data-purge]');
          if (pg) { TRASH.splice(+pg.dataset.purge, 1); render(); return; }
          if (e.target.closest('[data-empty]')) { TRASH.length = 0; Shell.toast('回收站', '已清空回收站'); render(); return; }
          const row = e.target.closest('[data-name]');
          if (!row) { st.sel.clear(); updateSelection(); return; }
          const name = row.dataset.name;
          if (e.ctrlKey || e.metaKey) { st.sel.has(name) ? st.sel.delete(name) : st.sel.add(name); }
          else st.sel = new Set([name]);
          updateSelection();
        });
        list.addEventListener('dblclick', e => {
          const row = e.target.closest('[data-name]');
          if (!row) return;
          if (row.dataset.path) go(row.dataset.path.split('|'));
          else openItem(row.dataset.name);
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
              { icon: 'info', label: '属性', act: () => { const hit = locate(name); Shell.toast('属性', `${name} · ${hit ? (TYPE_LABEL[hit.node.type === 'folder' ? 'folder' : hit.node.kind] || '文件') : '项目'}`); } }
            ]);
          } else {
            Shell.contextMenu(e.clientX, e.clientY, [
              { icon: 'refresh', label: '刷新', act: () => render() },
              { icon: 'paste', label: '粘贴', dis: !st.clip, act: paste },
              { sep: true },
              { icon: 'plus', label: '新建文件夹', act: () => newItem('folder') },
              { icon: 'doc', label: '新建文本文档', act: () => newItem('txt') },
              { sep: true },
              { icon: 'info', label: '属性', act: () => Shell.toast('属性', pathStr(tab().path)) }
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
      st.sel.clear(); st.editing = null;
      render();
    }

    function openItem(name) {
      const p = tab().path, node = resolve(p);
      if (!node) return;
      if (node.type === 'drive') { go([name]); return; }
      if (node.type === 'thispc') { if (FS[name]) go([name]); return; }
      const hit = locate(name);
      if (!hit) return;
      if (hit.node.type === 'folder') go(p.concat(name));
      else openEntry(p, name);
    }

    function items(node) {
      if (!node || !node.children) return [];
      const arr = Object.entries(node.children).map(([name, v]) => ({ name, ...v }));
      arr.sort((a, b) => {
        if ((a.type === 'folder') !== (b.type === 'folder')) return a.type === 'folder' ? -1 : 1;
        if (st.sort === 'date') return (b.modified || '').localeCompare(a.modified || '');
        if (st.sort === 'size') return (b.size || '').localeCompare(a.size || '');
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
      const search = (w.q('.ex-search input').value || '').trim().toLowerCase();
      let html = '';

      if (!node) { list.innerHTML = '<div class="ex-empty">此位置不可用。</div>'; return; }

      if (node.type === 'home') {
        const quick = ['桌面', '文档', '下载', '图片', '音乐', '视频'].map(n => [n, ['C:', '用户', USER, n].join('|')]);
        html += `<div class="ex-section">快速访问</div><div class="ex-tiles">${quick.map(([n, pt]) => `<div class="ex-tile" data-name="${n}" data-path="${pt}">${Icon.html('folder', 48)}<div class="tx"><div class="t">${n}</div><div class="s">本地</div></div></div>`).join('')}</div>`;
        html += `<div class="ex-section">最近使用的文件</div>`;
        html += `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>`;
        const rec = recentFiles().filter(x => !search || x.name.toLowerCase().includes(search));
        html += rec.map(x => `<div class="ex-row" data-name="${esc(x.name)}">${rowCells(x.name, x.node)}</div>`).join('');
        if (!rec.length) html += '<div class="ex-empty">没有匹配的项目。</div>';
      } else if (node.type === 'gallery') {
        const imgs = imageFiles().filter(x => !search || x.name.toLowerCase().includes(search));
        html += `<div class="ex-section">图片</div>` + (imgs.length
          ? `<div class="ex-grid">${imgs.map(x => `<div class="ex-grid-item" data-name="${esc(x.name)}">${Icon.html('img', 48)}<span>${esc(x.name)}</span></div>`).join('')}</div>`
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
          return `<div class="ex-tile" data-name="${k}" style="height:76px">${Icon.html('drive', 48)}<div class="tx" style="flex:1"><div class="t">${v.label}</div><div style="height:4px;border-radius:2px;background:rgba(255,255,255,.16);margin:6px 0 4px"><div style="width:${pct}%;height:100%;border-radius:2px;background:var(--accent-fill-default)"></div></div><div class="s">${v.used} GB 可用，共 ${v.total} GB</div></div></div>`;
        }).join('')}</div>`;
        html += `<div class="ex-section">文件夹</div><div class="ex-tiles">${items(FS['C:']).map(it => `<div class="ex-tile" data-name="${esc(it.name)}">${Icon.html('folder', 48)}<div class="tx"><div class="t">${esc(it.name)}</div><div class="s">本地磁盘 (C:)</div></div></div>`).join('')}</div>`;
      } else if (node.type === 'drive') {
        const arr = items(node);
        html += `<div class="ex-section">${esc(node.label)}</div>` + (st.view === 'grid'
          ? `<div class="ex-grid">${arr.map(it => `<div class="ex-grid-item" data-name="${esc(it.name)}">${Icon.html(iconFor(it), 48)}<span>${esc(it.name)}</span></div>`).join('')}</div>`
          : `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>` + arr.map(it => `<div class="ex-row" data-name="${esc(it.name)}">${rowCells(it.name, it)}</div>`).join(''));
      } else {
        let arr = items(node);
        if (search) arr = arr.filter(it => it.name.toLowerCase().includes(search));
        html += st.view === 'grid'
          ? `<div class="ex-grid">${arr.map(it => `<div class="ex-grid-item" data-name="${esc(it.name)}">${Icon.html(iconFor(it), 48)}<span>${esc(it.name)}</span></div>`).join('')}</div>`
          : `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>` + arr.map(it => `<div class="ex-row" data-name="${esc(it.name)}">${rowCells(it.name, it)}</div>`).join('');
        if (!arr.length) html += '<div class="ex-empty">此文件夹为空。</div>';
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
            const hit = ok && v && v !== old ? locate(old) : null;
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
    bluetooth: [['蓝牙', '已关闭', 'bluetooth'], ['设备', '鼠标、键盘、笔、音频设备', 'drive'], ['打印机和扫描仪', '未安装打印机', 'image']],
    network: [['WLAN', '已连接：Office-5G', 'wifi'], ['以太网', '未连接', 'drive'], ['VPN', '添加 VPN 连接', 'lock'], ['移动热点', '已关闭', 'cast']],
    apps: [['已安装的应用', '24 个应用', 'apps'], ['默认应用', '为文件和链接设置默认值', 'doc'], ['可选功能', '添加或删除 Windows 功能', 'plus']],
    accounts: [['你的信息', USER, 'user'], ['电子邮件和帐户', 'jack@outlook.com', 'mail'], ['登录选项', 'Windows Hello、密码', 'lock']],
    time: [['日期和时间', '2026/12/4 星期五', 'clock'], ['语言和区域', '中文（简体，中国）', 'globe'], ['附加时钟', '未添加', 'plus']],
    gaming: [['游戏栏', '已开启', 'play'], ['捕获', '截图和录屏位置', 'camera'], ['游戏模式', '已开启', 'star']],
    accessibility: [['视觉', '文本大小、对比度、讲述人', 'eye'], ['听觉', '音频、字幕', 'volume'], ['交互', '鼠标、键盘、语音', 'accessibility']],
    privacy: [['Windows 安全中心', '无需执行任何操作', 'lock'], ['搜索权限', '安全搜索：中等', 'search'], ['诊断和反馈', '已开启', 'info']],
    update: [['Windows 更新', '上次检查：今天 09:12', 'refresh'], ['传递优化', '已开启', 'download'], ['高级选项', '更新选项、传递优化', 'settings']]
  };

  const SET = {};
  let ACCENT = ACCENTS[0];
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
      ['pc', '显示方向', '更改屏幕旋转方向', 'select', 'rotate', '横向', ['横向', '纵向', '横向（翻转）', '纵向（翻转）']],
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
    storage: { title: '存储', parent: 'system', rows: [
      ['drive', '本地磁盘 (C:)', '已用 186 GB / 共 512 GB', 'info'],
      ['drive', '数据 (D:)', '已用 412 GB / 共 1024 GB', 'info'],
      ['trash', '临时文件', '清理临时文件以释放空间', 'button', 'cleanTemp', '清理']
    ] },
    multitask: { title: '多任务处理', parent: 'system', rows: [
      ['grid', '贴靠窗口', '拖动窗口到屏幕边缘时自动贴靠', 'switch', 'snap', true],
      ['apps', '任务视图按钮', '在程序坞显示任务视图按钮', 'switch', 'tvBtn', true],
      ['pc', 'Alt + Tab', '在打开的窗口之间切换', 'info']
    ] },
    remote: { title: '远程桌面', parent: 'system', rows: [
      ['pc', '启用远程桌面', '允许其他设备连接到此电脑', 'switch', 'rdp', false],
      ['pc', '电脑名称', 'DESKTOP-WIN11', 'info']
    ] },
    background: { title: '背景', parent: 'personalization', custom: 'wp' },
    colors: { title: '颜色', parent: 'personalization', custom: 'sw' },
    theme: { title: '主题', parent: 'personalization', rows: [
      ['image', '当前主题', 'Windows 11 深色 · 极光', 'info'],
      ['sun', '主题色', '切换主题强调色', 'select', 'accentName', '默认蓝', ACCENTS.map(a => a.name)],
      ['moon', '深色模式', '应用深色主题', 'switch', 'dark', true]
    ] },
    lockscreen: { title: '锁屏界面', parent: 'personalization', rows: [
      ['lock', '立即锁定', '锁定电脑并显示锁屏界面', 'button', 'lockNow', '锁定'],
      ['image', '锁屏背景', '与桌面壁纸相同', 'info'],
      ['clock', '在锁屏界面上显示详细状态', '显示日历与天气信息', 'switch', 'lockDetail', true]
    ] },
    taskbar: { title: '任务栏', parent: 'personalization', rows: [
      ['list', '自动隐藏程序坞', '鼠标移到底部时显示', 'switch', 'dockAuto', false],
      ['apps', '显示任务视图按钮', '在程序坞显示任务视图按钮', 'switch', 'tvBtn', true],
      ['settings', '任务管理器', '查看正在运行的应用', 'button', 'openTaskmgr', '打开']
    ] },
    fonts: { title: '字体', parent: 'personalization', rows: [
      ['text', 'Microsoft YaHei UI', '默认界面字体', 'info'],
      ['text', 'Cascadia Mono', '等宽字体', 'info'],
      ['text', 'Segoe UI Variable', '西文字体', 'info']
    ] }
  };
  const DETAIL_OPTS = {};
  Object.keys(DETAILS).forEach(k => (DETAILS[k].rows || []).forEach(r => {
    if (r[3] === 'select') DETAIL_OPTS[r[4]] = r[6];
    if (r[3] === 'switch' || r[3] === 'slider' || r[3] === 'select') { if (SET[r[4]] === undefined) SET[r[4]] = r[5]; }
  }));

  const FX = {
    brightness: v => { if (window.ShellFx) ShellFx.brightness(v); },
    night: v => { if (window.ShellFx) ShellFx.night(v); },
    dockAuto: v => document.body.classList.toggle('dock-auto', v),
    tvBtn: v => document.body.classList.toggle('no-tv', !v),
    accentName: v => { const a = ACCENTS.find(x => x.name === v); if (a) applyAccent(a); },
    cleanTemp: () => { FS['C:'].used = Math.max(120, FS['C:'].used - 12); Shell.toast('存储', '已清理临时文件，释放 12 GB 空间。'); },
    clearNotifs: () => { if (window.Shell && Shell.clearNotifs) Shell.clearNotifs(); Shell.toast('通知', '已清除所有通知。'); },
    lockNow: () => Shell.lock(),
    sleepNow: () => Shell.sleep(),
    shutdownNow: () => Shell.shutdown(),
    restartNow: () => Shell.restart(),
    openTaskmgr: () => WM.openApp('taskmgr'),
    testSound: () => {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = 660;
        g.gain.setValueAtTime(.15, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .35);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + .36);
        setTimeout(() => ctx.close(), 600);
      } catch (e) { /* 无音频设备时忽略 */ }
      Shell.toast('声音', '正在播放测试音。');
    }
  };

  function createSettings(opts) {
    let page = opts.page || 'system';
    let detail = null;
    let w;
    if (DETAILS[opts.page]) { detail = { id: opts.page }; page = DETAILS[opts.page].parent; }
    else if (!NAV.some(n => n.id === page) && page !== 'about') page = 'system';

    w = WM.create({
      appId: 'settings', title: '设置', icon: 'settings', width: 1000, height: 660, minWidth: 640, minHeight: 420,
      content: `<div class="set">
        <button class="icon-btn set-nav-menu" data-setnav="menu" data-tip="设置分类">${Icon.glyph('list')}</button>
        <div class="set-side">
          <div class="set-profile"><div class="avatar">J</div><div><div class="nm">${USER}</div><div class="em">jack@outlook.com</div></div></div>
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
          if (id === 'about') { detail = null; page = 'about'; render(); return; }
          const t = rowEl && rowEl.querySelector('.t'), s = rowEl && rowEl.querySelector('.s');
          detail = { id, title: t ? t.textContent : id, desc: s ? s.textContent : '' };
          render();
        };
        root.querySelector('.set-nav').addEventListener('click', e => {
          const it = e.target.closest('.set-nav-item');
          if (it) { page = it.dataset.id; detail = null; render(); root.querySelector('.set-side').classList.remove('open'); }
        });
        root.querySelector('[data-setnav="menu"]').addEventListener('click', () => {
          root.querySelector('.set-side').classList.toggle('open');
        });
        content.addEventListener('pointerdown', () => root.querySelector('.set-side').classList.remove('open'));
        content.addEventListener('click', e => {
          if (e.target.closest('[data-back]')) { detail = null; render(); return; }
          const sw = e.target.closest('[data-sw]');
          if (sw) { const k = sw.dataset.sw; SET[k] = !SET[k]; if (FX[k]) FX[k](SET[k]); render(); return; }
          const sel = e.target.closest('[data-sel]');
          if (sel) {
            const k = sel.dataset.sel, o = DETAIL_OPTS[k] || [];
            SET[k] = o[(o.indexOf(SET[k]) + 1) % o.length];
            if (FX[k]) FX[k](SET[k]);
            render(); return;
          }
          const act = e.target.closest('[data-act]');
          if (act) { if (FX[act.dataset.act]) FX[act.dataset.act](); return; }
          const go = e.target.closest('[data-go]');
          if (go) { openDetail(go.dataset.go, go); return; }
          const wp = e.target.closest('.wp-item');
          if (wp) { Wallpaper.apply(wp.dataset.id); render(); return; }
          const sc = e.target.closest('.swatch');
          if (sc) { applyAccent(ACCENTS[+sc.dataset.i]); render(); }
        });
        content.addEventListener('input', e => {
          const r = e.target.closest('[data-rng]');
          if (!r) return;
          const k = r.dataset.rng;
          SET[k] = +r.value;
          r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
          const lab = r.parentElement.querySelector('.val');
          if (lab) lab.textContent = SET[k] + '%';
          if (FX[k]) FX[k](SET[k]);
        });
        root.querySelector('.set-search input').addEventListener('input', e => {
          const q = e.target.value.trim();
          if (!q) { render(); return; }
          const navHits = NAV.filter(n => n.name.includes(q));
          const detHits = Object.keys(DETAILS).filter(k => DETAILS[k].title.includes(q));
          const hits = navHits.map(n => row(n.icon, n.name, '', n.id)) .concat(detHits.map(k => row('settings', DETAILS[k].title, '设置项', k)));
          content.innerHTML = `<div class="set-title">搜索结果</div>` +
            (hits.length ? `<div class="set-group">${hits.join('')}</div>` : '<div class="set-empty">未找到匹配项。</div>');
        });
        render();
      }
    });

    function row(icon, title, desc, go, right) {
      return `<div class="set-row ${go ? 'click' : ''}" ${go ? `data-go="${go}"` : ''}>
        ${Icon.glyph(icon).replace('<svg', '<svg class="ic"')}
        <div class="tx"><div class="t">${title}</div>${desc ? `<div class="s">${desc}</div>` : ''}</div>
        <div class="ctl">${right || ''}${go ? Icon.glyph('chevron-right') : ''}</div></div>`;
    }

    function ctlHtml(r) {
      const type = r[3], key = r[4];
      if (type === 'switch') return `<div class="switch ${SET[key] ? 'on' : ''}" data-sw="${key}"></div>`;
      if (type === 'slider') return `<input type="range" class="w11" min="${r[6]}" max="${r[7]}" value="${SET[key]}" data-rng="${key}"><span class="val">${SET[key]}%</span>`;
      if (type === 'select') return `<button class="btn" data-sel="${key}">${esc(SET[key])}${Icon.glyph('chevron-down').replace('<svg', '<svg class="chev"')}</button>`;
      if (type === 'button') return `<button class="btn" data-act="${key}">${esc(r[5])}</button>`;
      return `<span class="val">${esc(key || '')}</span>`;
    }

    function detailFor(d) {
      if (DETAILS[d.id]) return DETAILS[d.id];
      const key = 'gen_' + d.id;
      if (SET[key] === undefined) SET[key] = true;
      return { title: d.title || d.id, rows: [['settings', d.title || d.id, d.desc || '管理此设备的设置', 'switch', key]] };
    }

    function render() {
      const navPage = detail ? (DETAILS[detail.id] ? DETAILS[detail.id].parent : page) : page;
      w.root.querySelector('.set-nav').innerHTML = NAV.map(n =>
        `<div class="set-nav-item ${n.id === navPage ? 'sel' : ''}" data-id="${n.id}">${Icon.glyph(n.icon)}<span>${n.name}</span>${n.badge ? `<span class="badge">${n.badge}</span>` : ''}</div>`).join('');

      const c = w.root.querySelector('.set-content');
      let html = '';
      const cur = NAV.find(n => n.id === page) || { name: '关于' };

      if (detail) {
        const d = detailFor(detail);
        html = `<div class="set-back"><button class="btn" data-back="1">${Icon.glyph('arrow-left')}<span>返回</span></button></div>
          <div class="set-title">${esc(d.title)}</div>
          <div class="set-group">${(d.rows || []).map(r => `<div class="set-row">${Icon.glyph(r[0]).replace('<svg', '<svg class="ic"')}
            <div class="tx"><div class="t">${esc(r[1])}</div>${r[2] ? `<div class="s">${esc(r[2])}</div>` : ''}</div>
            <div class="ctl">${ctlHtml(r)}</div></div>`).join('')}</div>`;
        if (d.custom === 'wp') {
          const curWp = Wallpaper.current().id;
          html += `<div class="set-group"><div class="wp-grid">${Wallpaper.THEMES.map(t => `<div class="wp-item ${t.id === curWp ? 'sel' : ''}" data-id="${t.id}" data-tip="${t.name}"><canvas data-wp="${t.id}"></canvas></div>`).join('')}</div></div>`;
        } else if (d.custom === 'sw') {
          html += `<div class="set-group"><div class="swatches">${ACCENTS.map((a, i) => `<div class="swatch ${a === ACCENT ? 'sel' : ''}" data-i="${i}" data-tip="${a.name}" style="background:${a.base}"></div>`).join('')}</div></div>`;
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
        html = `<div class="set-title">${cur.name}</div><div class="set-group">${rows.map((r, i) => row(r[2], r[0], r[1], `${page}:${i}`)).join('')}</div>`;
      }
      c.innerHTML = html;
      c.scrollTop = 0;
      c.querySelectorAll('canvas[data-wp]').forEach(cv => Wallpaper.preview(cv, cv.dataset.wp));
      c.querySelectorAll('input[type=range]').forEach(r => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'));
    }

    return w;
  }

  /* ======================= 记事本 ======================= */
  function createNotepad(opts) {
    let name = opts.name || '无标题';
    let zoom = 100, wrap = true, showStatus = true;
    return WM.create({
      appId: 'notepad', title: `${name} - 记事本`, icon: 'notepad', width: 760, height: 520, minWidth: 360, minHeight: 220,
      content: `<div class="np">
        <div class="np-menu"><button data-m="file">文件</button><button data-m="edit">编辑</button><button data-m="view">查看</button></div>
        <div class="np-save" hidden><span>另存为</span><input class="textbox" value=""><button class="btn accent">保存</button><button class="btn" data-cancel="1">取消</button></div>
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
        const setZoom = z => { zoom = Math.max(50, Math.min(400, z)); ta.style.fontSize = (14 * zoom / 100) + 'px'; zoomEl.textContent = zoom + '%'; };
        const insert = t => { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); upd(); ta.focus(); };
        const save = asName => {
          const nm = asName || name;
          userDir().children['文档'].children[nm] = f('txt', nowStr(), Math.max(1, Math.round(ta.value.length / 1024)) + ' KB', { text: ta.value });
          name = nm;
          w.titleEl.textContent = `${nm} - 记事本`;
          bar.hidden = true;
          Shell.toast('记事本', `已保存到 文档\\${nm}`);
          ta.focus();
        };
        ta.value = opts.text || '';
        ta.addEventListener('input', upd);
        ta.addEventListener('keyup', upd);
        ta.addEventListener('click', upd);
        ta.addEventListener('keydown', e => {
          const k = e.key.toLowerCase();
          if (e.ctrlKey && k === 's') { e.preventDefault(); save(); }
          else if (e.ctrlKey && k === 'n') { e.preventDefault(); Apps.notepad.create({ name: '无标题' }); }
          else if (e.key === 'F5') { e.preventDefault(); insert(nowStr()); }
          else if (e.ctrlKey && (e.key === '+' || e.key === '=')) { e.preventDefault(); setZoom(zoom + 10); }
          else if (e.ctrlKey && e.key === '-') { e.preventDefault(); setZoom(zoom - 10); }
        });
        root.querySelector('.np-menu').addEventListener('click', e => {
          const b = e.target.closest('[data-m]');
          if (!b) return;
          const r = b.getBoundingClientRect();
          const M = {
            file: [
              { icon: 'plus', label: '新建', kbd: 'Ctrl+N', act: () => Apps.notepad.create({ name: '无标题' }) },
              { icon: 'folder', label: '打开…', kbd: 'Ctrl+O', act: () => WM.openApp('explorer', { path: ['C:', '用户', USER, '文档'] }) },
              { icon: 'save', label: '保存', kbd: 'Ctrl+S', act: () => save() },
              { icon: 'save', label: '另存为…', act: () => { bar.hidden = false; const i = bar.querySelector('input'); i.value = name; i.focus(); i.select(); } },
              { sep: true },
              { icon: 'close', label: '退出', act: () => WM.close(w) }
            ],
            edit: [
              { icon: 'undo', label: '撤销', kbd: 'Ctrl+Z', act: () => { ta.focus(); document.execCommand('undo'); } },
              { icon: 'cut', label: '剪切', kbd: 'Ctrl+X', act: () => { ta.focus(); document.execCommand('cut'); } },
              { icon: 'copy', label: '复制', kbd: 'Ctrl+C', act: () => { ta.focus(); document.execCommand('copy'); } },
              { icon: 'paste', label: '粘贴', kbd: 'Ctrl+V', act: () => { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(insert, () => Shell.toast('记事本', '浏览器不允许读取剪贴板，请使用 Ctrl+V。')); else Shell.toast('记事本', '请使用 Ctrl+V 粘贴。'); } },
              { icon: 'all', label: '全选', kbd: 'Ctrl+A', act: () => { ta.focus(); ta.select(); } },
              { sep: true },
              { icon: 'clock', label: '时间/日期', kbd: 'F5', act: () => insert(nowStr()) }
            ],
            view: [
              { icon: 'zoom-in', label: '放大', kbd: 'Ctrl++', act: () => setZoom(zoom + 10) },
              { icon: 'zoom-out', label: '缩小', kbd: 'Ctrl+-', act: () => setZoom(zoom - 10) },
              { icon: 'refresh', label: '重置缩放', act: () => setZoom(100) },
              { sep: true },
              { icon: 'list', label: (wrap ? '✓ ' : '') + '自动换行', act: () => { wrap = !wrap; ta.wrap = wrap ? 'soft' : 'off'; } },
              { icon: 'details', label: (showStatus ? '✓ ' : '') + '状态栏', act: () => { showStatus = !showStatus; st.hidden = !showStatus; } }
            ]
          };
          Shell.contextMenu(r.left, r.bottom + 2, M[b.dataset.m]);
        });
        bar.addEventListener('click', e => {
          if (e.target.closest('[data-cancel]')) { bar.hidden = true; ta.focus(); return; }
          if (e.target.closest('.btn.accent')) { const v = bar.querySelector('input').value.trim(); if (v) save(v); }
        });
        bar.querySelector('input').addEventListener('keydown', e => {
          if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) save(v); }
          if (e.key === 'Escape') { bar.hidden = true; ta.focus(); }
        });
        upd();
        setTimeout(() => ta.focus(), 50);
      }
    });
  }

  /* ======================= 终端 ======================= */
  function createTerminal() {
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
        const addSession = () => { sessions.push({ cwd: ['C:', '用户', USER], lines: [], hist: [], hi: 0 }); cur = sessions.length - 1; };

        const ALIAS = { calc: 'calculator', msedge: 'edge', explorer: 'explorer', mspaint: 'paint', notepad: 'notepad', taskmgr: 'taskmgr', code: 'code' };
        const CMDS = {
          help: () => print('可用命令：help  dir  cd  cls  echo  type  mkdir  del  ver  whoami  date  ipconfig  color  start <应用>'),
          dir: () => {
            const node = resolve(S().cwd);
            if (!node || !node.children) { print('路径不可用。', 'err'); return; }
            print('    目录: ' + S().cwd.join('\\') + '\n');
            Object.entries(node.children).forEach(([n, v]) => print((v.type === 'folder' ? '<DIR>          ' : '               ') + n));
            print('');
          },
          cd: a => {
            const cwd = S().cwd;
            if (!a || a === '~') { cwd.length = 3; cwd[1] = '用户'; return; }
            if (a === '..') { if (cwd.length > 1) cwd.pop(); return; }
            const node = resolve(cwd.concat(a));
            if (node && node.children) cwd.push(a);
            else print(`cd : 找不到路径“${a}”，因为该路径不存在。`, 'err');
          },
          cls: () => { S().lines.length = 0; out.textContent = ''; },
          clear: () => { S().lines.length = 0; out.textContent = ''; },
          echo: a => print(a || ''),
          type: a => {
            const node = resolve(S().cwd);
            const it = node && node.children && node.children[a];
            if (!it) { print(`type : 找不到文件“${a}”。`, 'err'); return; }
            print(it.text || `[二进制文件 ${it.size || ''}]`);
          },
          mkdir: a => {
            const node = resolve(S().cwd);
            if (!node || !node.children) { print('无法在此位置创建目录。', 'err'); return; }
            node.children[a] = d({}, nowStr());
            fsChanged();
            print(`已创建目录 ${a}`, 'ok');
          },
          del: a => {
            const node = resolve(S().cwd);
            if (!node || !node.children || !node.children[a]) { print(`del : 找不到文件“${a}”。`, 'err'); return; }
            delete node.children[a];
            fsChanged();
            print(`已删除 ${a}`, 'ok');
          },
          ver: () => print('Microsoft Windows [版本 10.0.26100.2033]'),
          whoami: () => print('desktop-win11\\' + USER.toLowerCase()),
          date: () => print(nowStr()),
          ipconfig: () => {
            print('Windows IP 配置\n');
            print('无线局域网适配器 WLAN:\n');
            print('   IPv4 地址 . . . . . . . . . . . . : 192.168.1.108');
            print('   子网掩码  . . . . . . . . . . . . : 255.255.255.0');
            print('   默认网关. . . . . . . . . . . . . : 192.168.1.1\n');
          },
          color: () => { out.style.color = out.style.color ? '' : '#9cdcfe'; print('已切换控制台配色。', 'ok'); },
          start: a => {
            const k = (a || '').toLowerCase().replace(/\.exe$/, '');
            const id = ALIAS[k] || k;
            if (window.Apps && window.Apps[id]) { WM.openApp(id); print(`正在启动 ${a}…`, 'ok'); }
            else print(`start : 无法启动“${a || ''}”。`, 'err');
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
            S().hist.push(line); S().hi = S().hist.length;
            const [cmd, ...rest] = line.split(/\s+/), arg = rest.join(' ');
            if (CMDS[cmd.toLowerCase()]) CMDS[cmd.toLowerCase()](arg);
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
          }
        });
        box.addEventListener('click', () => inp.focus());
        addSession(); banner(); sync();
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
        let cur = '0', prev = null, op = null, reset = true, expr = '', sci = false;
        const hist = [];
        const num = () => parseFloat(cur) || 0;
        const fmt = v => (Number.isFinite(v) ? String(+v.toPrecision(12)) : '除数不能为零');
        const calc = (a, b, o) => (o === 'xʸ' ? Math.pow(a, b) : ({ '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b }[o]));
        const show = () => { resEl.textContent = cur; exprEl.textContent = expr; };
        const renderGrid = () => {
          const keys = sci ? SCI.concat(KEYS) : KEYS;
          grid.innerHTML = keys.map(([k, c]) => `<button class="calc-key ${c || ''}" data-k="${k}">${k === '⌫' ? Icon.glyph('back') : k}</button>`).join('');
        };
        const renderHist = () => {
          histEl.innerHTML = hist.length ? hist.map((t, i) => `<div class="calc-hist-item" data-h="${i}">${esc(t)}</div>`).join('') : '<div class="calc-hist-empty">尚无历史记录</div>';
        };
        const press = k => {
          if (/^[0-9]$/.test(k)) { cur = (reset || cur === '0') ? k : (cur.length < 16 ? cur + k : cur); reset = false; }
          else if (k === '.') { if (reset) { cur = '0.'; reset = false; } else if (!cur.includes('.')) cur += '.'; }
          else if (k === 'C') { cur = '0'; prev = null; op = null; expr = ''; reset = true; }
          else if (k === 'CE') { cur = '0'; reset = true; }
          else if (k === '⌫') { if (!reset) cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
          else if (k === '±') { cur = String(-num()); }
          else if (k === '%') { cur = fmt(num() / 100); reset = true; }
          else if (k === '1/x') { cur = fmt(1 / num()); reset = true; }
          else if (k === 'x²') { cur = fmt(num() ** 2); reset = true; }
          else if (k === '√x') { cur = fmt(Math.sqrt(num())); reset = true; }
          else if (k === 'π') { cur = fmt(Math.PI); reset = false; }
          else if (k === 'e') { cur = fmt(Math.E); reset = false; }
          else if (k === 'sin' || k === 'cos' || k === 'tan') { const r = num() * Math.PI / 180; cur = fmt(k === 'sin' ? Math.sin(r) : k === 'cos' ? Math.cos(r) : Math.tan(r)); reset = true; }
          else if (k === 'ln') { cur = fmt(Math.log(num())); reset = true; }
          else if (k === 'log') { cur = fmt(Math.log10(num())); reset = true; }
          else if (['+', '−', '×', '÷', 'xʸ'].includes(k)) {
            if (prev != null && op && !reset) cur = fmt(calc(prev, num(), op));
            prev = num(); op = k; expr = `${fmt(prev)} ${k}`; reset = true;
          } else if (k === '=') {
            if (op != null && prev != null) {
              const a = prev, b = num(), o = op;
              cur = fmt(calc(a, b, o));
              expr = `${fmt(a)} ${o} ${fmt(b)} =`;
              hist.unshift(`${fmt(a)} ${o} ${fmt(b)} = ${cur}`);
              hist.length = Math.min(hist.length, 12);
              prev = null; op = null; reset = true;
              renderHist();
            }
          }
          show();
        };
        grid.addEventListener('click', e => { const b = e.target.closest('.calc-key'); if (b) press(b.dataset.k); });
        histEl.addEventListener('click', e => {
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
          <div class="edge-url">${Icon.glyph('lock')}<input placeholder="搜索或输入网址"></div>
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
        const marks = ['Microsoft 官网', 'GitHub 开源代码托管'];
        let cur = 0;
        const T = () => tabs[cur];
        const results = q => [
          { t: `${q} - 官方文档`, u: `https://docs.example.com/${encodeURIComponent(q)}`, d: `${q} 的完整说明、常见问题与使用指南。` },
          { t: `${q} 教程与入门`, u: `https://learn.example.com/${encodeURIComponent(q)}`, d: `从零开始了解 ${q}，包含示例与最佳实践。` },
          { t: `${q} 是什么？`, u: `https://baike.example.com/${encodeURIComponent(q)}`, d: `百科条目：${q} 的定义、背景与发展历程。` },
          { t: `${q} 最新动态`, u: `https://news.example.com/${encodeURIComponent(q)}`, d: `与 ${q} 相关的最新资讯、版本更新与社区讨论。` }
        ];
        const titleOf = e => e.type === 'newtab' ? '新标签页' : e.type === 'search' ? `${e.q} - 搜索` : e.title;
        const urlOf = e => e.type === 'newtab' ? '' : e.type === 'search' ? `https://www.bing.com/search?q=${encodeURIComponent(e.q)}` : e.url;
        const renderTabs = () => {
          w.tabsEl.innerHTML = tabs.map((t, i) =>
            `<div class="wtab ${i === cur ? 'active' : ''}" data-t="${i}">${Icon.html('edge', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">${esc(titleOf(t.stack[t.hi]))}</span><span class="x" data-x="${i}">${Icon.glyph('close')}</span></div>`).join('') +
            `<button class="wtab-new" data-new="1" data-tip="新建标签页">${Icon.glyph('plus')}</button>`;
        };
        const renderBm = () => {
          bm.innerHTML = marks.length
            ? marks.map(m => `<button class="edge-bm-item" data-bm="${esc(m)}">${Icon.glyph('star')}<span>${esc(m)}</span></button>`).join('')
            : '<span class="edge-bm-empty">暂无收藏夹</span>';
        };
        const render = () => {
          const e = T().stack[T().hi];
          urlInp.value = urlOf(e);
          renderTabs(); renderBm();
          const tb = T();
          const bb = root.querySelector('.edge-bar [data-a=back]'), fb = root.querySelector('.edge-bar [data-a=fwd]');
          if (bb) bb.disabled = tb.hi === 0;
          if (fb) fb.disabled = tb.hi >= tb.stack.length - 1;
          page.scrollTop = 0;
          if (e.type === 'newtab') {
            page.innerHTML = `<div class="edge-newtab">
              <div class="edge-logo">Microsoft <b>Edge</b></div>
              <div class="edge-search">${Icon.glyph('search')}<input placeholder="搜索网页"></div>
              <div class="edge-links">${LINKS.map((l, i) => `<div class="edge-link" data-link="${i}"><div class="ic" style="background:${l.color}">${Icon.app(l.icon)}</div><span>${l.name}</span></div>`).join('')}</div>
            </div>`;
            const si = page.querySelector('.edge-search input');
            si.addEventListener('keydown', ev => { if (ev.key === 'Enter' && si.value.trim()) nav({ type: 'search', q: si.value.trim() }); });
          } else if (e.type === 'search') {
            const rs = results(e.q);
            page._rs = rs;
            page.innerHTML = `<div class="edge-results"><div class="q">${esc(e.q)}</div><div class="cnt">约 ${(e.q.length * 1387 + 520).toLocaleString()} 个结果</div>
              ${rs.map((r, i) => `<div class="edge-res" data-res="${i}"><div class="u">${esc(r.u)}</div><div class="ti">${esc(r.t)}</div><div class="de">${esc(r.d)}</div></div>`).join('')}</div>`;
          } else {
            page.innerHTML = `<div class="edge-art">
              <div class="u">${esc(e.url)}</div>
              <h1>${esc(e.title)}</h1>
              ${(e.body || []).map(p => `<p>${esc(p)}</p>`).join('')}
              <button class="btn" data-art-back="1">返回搜索结果</button>
            </div>`;
          }
        };
        const nav = entry => { const t = T(); t.stack = t.stack.slice(0, t.hi + 1); t.stack.push(entry); t.hi = t.stack.length - 1; render(); };
        const search = q => nav({ type: 'search', q });
        const openResult = i => {
          const r = page._rs[i];
          nav({ type: 'page', title: r.t, url: r.u, body: [r.d, `这是“${r.t}”的模拟网页内容。网页版 Windows 11 不会发起真实网络请求，页面内容由本地生成。`, '你可以在地址栏输入新的关键词继续搜索，或点击下方按钮返回搜索结果。'] });
        };
        const star = () => {
          const e = T().stack[T().hi];
          const key = e.type === 'newtab' ? '' : e.type === 'search' ? e.q : e.title;
          if (!key) { Shell.toast('Microsoft Edge', '当前页面无法添加到收藏夹。'); return; }
          const i = marks.indexOf(key);
          if (i >= 0) { marks.splice(i, 1); Shell.toast('Microsoft Edge', `已从收藏夹移除“${key}”`); }
          else { marks.push(key); Shell.toast('Microsoft Edge', `已添加“${key}”到收藏夹`); }
          renderBm();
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
          if (ev.target.closest('[data-new]')) { tabs.push({ stack: [{ type: 'newtab' }], hi: 0 }); cur = tabs.length - 1; render(); }
        };
        root.querySelector('.edge-bar').addEventListener('click', ev => {
          const b = ev.target.closest('[data-a]');
          if (!b) return;
          const a = b.dataset.a, t = T(), r = b.getBoundingClientRect();
          if (a === 'back') { if (t.hi > 0) { t.hi--; render(); } }
          else if (a === 'fwd') { if (t.hi < t.stack.length - 1) { t.hi++; render(); } }
          else if (a === 'reload') { render(); Shell.toast('Microsoft Edge', '页面已刷新。'); }
          else if (a === 'home') { if (t.stack[t.hi].type === 'newtab') Shell.toast('Microsoft Edge', '当前已在主页。'); else nav({ type: 'newtab' }); }
          else if (a === 'star') star();
          else if (a === 'ext') Shell.contextMenu(r.left - 180, r.bottom + 4, [
            { icon: 'apps', label: '管理扩展', act: () => Shell.toast('Microsoft Edge', '已安装 0 个扩展。') },
            { icon: 'plus', label: '获取 Microsoft Edge 扩展', act: () => search('Microsoft Edge 扩展') }
          ]);
          else if (a === 'profile') Shell.contextMenu(r.left - 180, r.bottom + 4, [
            { icon: 'user', label: USER, act: () => WM.openApp('settings', { page: 'accounts' }) },
            { icon: 'cloud', label: '同步已开启', act: () => Shell.toast('Microsoft Edge', '同步已开启。') },
            { icon: 'settings', label: '个人资料设置', act: () => WM.openApp('settings', { page: 'accounts' }) }
          ]);
          else if (a === 'more') Shell.contextMenu(r.left - 200, r.bottom + 4, [
            { icon: 'plus', label: '新建标签页', kbd: 'Ctrl+T', act: () => { tabs.push({ stack: [{ type: 'newtab' }], hi: 0 }); cur = tabs.length - 1; render(); } },
            { icon: 'clock', label: '历史记录', act: () => Shell.toast('Microsoft Edge', `本标签页共 ${t.stack.length} 条访问记录。`) },
            { icon: 'star', label: '收藏夹', act: () => { if (marks.length) search(marks[0]); else Shell.toast('Microsoft Edge', '收藏夹为空。'); } },
            { icon: 'zoom-in', label: '缩放 100%', act: () => Shell.toast('Microsoft Edge', '当前缩放比例为 100%。') },
            { icon: 'settings', label: '设置', act: () => WM.openApp('settings', { page: 'network' }) }
          ]);
        });
        page.addEventListener('click', ev => {
          const link = ev.target.closest('[data-link]');
          if (link) { search(LINKS[+link.dataset.link].q); return; }
          const res = ev.target.closest('[data-res]');
          if (res) { openResult(+res.dataset.res); return; }
          if (ev.target.closest('[data-art-back]')) { const t = T(); if (t.hi > 0) { t.hi--; render(); } }
        });
        bm.addEventListener('click', ev => { const b = ev.target.closest('[data-bm]'); if (b) search(b.dataset.bm); });
        urlInp.addEventListener('keydown', ev => {
          if (ev.key !== 'Enter') return;
          const v = urlInp.value.trim();
          if (!v) return;
          if (/^https?:\/\//i.test(v)) nav({ type: 'page', title: v.replace(/^https?:\/\//i, '').split('/')[0], url: v, body: ['这是通过地址栏直接访问的模拟页面。', '网页版 Windows 11 不会发起真实网络请求，页面内容由本地生成。'] });
          else search(v);
        });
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
              trashAdd({ name: item.name, kind: 'img', icon: 'img', node: item.node, parent, from: pathStr(item.path.slice(0, -1)) });
              Shell.toast('回收站', `已将“${item.name}”移入回收站`);
            }
            scale = 1; rot = 0;
            draw();
            fsChanged();
          }
        });
        /* 触屏：左右滑动切换、双击缩放、双指捏合缩放 */
        const stage = root.querySelector('.ph-stage');
        const pts = new Map();
        let sx = 0, sy = 0, moved = false, pinchD = 0, pinchS = 1, lastTap = 0;
        const distance = () => { const a = [...pts.values()]; return a.length >= 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
        cv.style.touchAction = 'pan-y';
        stage.addEventListener('pointerdown', e => {
          if (e.pointerType === 'mouse') return;
          pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pts.size === 1) { sx = e.clientX; sy = e.clientY; moved = false; }
          if (pts.size === 2) { pinchD = distance(); pinchS = scale; moved = true; }
        });
        stage.addEventListener('pointermove', e => {
          if (!pts.has(e.pointerId)) return;
          pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pts.size >= 2 && pinchD > 0) {
            scale = Math.max(1, Math.min(4, pinchS * distance() / pinchD));
            apply();
          } else if (pts.size === 1 && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) moved = true;
        });
        const endTouch = e => {
          const wasSingle = pts.size === 1;
          pts.delete(e.pointerId);
          if (pts.size < 2) pinchD = 0;
          if (wasSingle && !moved && e.type === 'pointerup') {
            const now = performance.now();
            if (now - lastTap < 400) { scale = scale > 1 ? 1 : 2; apply(); lastTap = 0; }
            else lastTap = now;
          } else if (wasSingle && moved && pts.size === 0 && scale === 1 && e.type === 'pointerup') {
            const dx = e.clientX - sx, dy = e.clientY - sy;
            if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.35) go(dx < 0 ? 1 : -1);
          }
        };
        stage.addEventListener('pointerup', endTouch);
        stage.addEventListener('pointercancel', endTouch);
        stage.addEventListener('wheel', e => {
          if (!e.ctrlKey) return;
          e.preventDefault();
          scale = Math.max(.25, Math.min(4, scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
          apply();
        }, { passive: false });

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
  let STORE_INSTALLED = new Set();

  function createStore() {
    STORE_INSTALLED = new Set(STORE_ITEMS.filter(i => window.Apps && window.Apps[i.id]).map(i => i.id));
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
        let tab = 'home', detail = null, q = '';
        const side = root.querySelector('.store-side'), body = root.querySelector('.store-body'), back = root.querySelector('[data-back]');
        const inp = root.querySelector('.store-search input');

        const card = it => `<div class="store-card" data-item="${it.id}">${Icon.app(it.icon)}<div class="tx"><div class="t">${esc(it.name)}</div><div class="s">${esc(it.dev)}</div></div><span class="st">${STORE_INSTALLED.has(it.id) ? '已安装' : '获取'}</span></div>`;
        const grid = list => `<div class="store-grid">${list.map(card).join('')}</div>`;

        const render = () => {
          side.innerHTML = TABS.map(([id, name, ic]) => `<div class="store-tab ${tab === id ? 'sel' : ''}" data-tab="${id}">${Icon.glyph(ic)}<span>${name}</span></div>`).join('');
          back.hidden = !detail;
          if (detail) {
            const it = detail, inst = STORE_INSTALLED.has(it.id);
            body.innerHTML = `<div class="store-detail">
              <div class="store-dhead">${Icon.app(it.icon)}<div><h2>${esc(it.name)}</h2><div class="s">${esc(it.dev)} · ${it.cat}</div>
                <div style="margin-top:12px;display:flex;align-items:center;gap:10px">
                  <button class="btn accent" data-get="${it.id}">${inst ? '打开' : '获取'}</button>
                  <div class="store-prog" hidden><i style="width:0%"></i></div>
                </div></div></div>
              <div class="store-meta"><div>评分<b>${it.rating} ★</b></div><div>大小<b>${it.size}</b></div><div>类别<b>${it.cat}</b></div><div>年龄分级<b>3+</b></div></div>
              <div class="store-shots"><div class="store-shot" style="background:linear-gradient(135deg,#0b4fa8,#4cc2ff)"></div><div class="store-shot" style="background:linear-gradient(135deg,#3b3e8f,#7b5cff)"></div><div class="store-shot" style="background:linear-gradient(135deg,#107c10,#5ae0a0)"></div></div>
              <div class="store-h">简介</div><div class="store-desc">${esc(it.desc)}</div>
            </div>`;
            return;
          }
          let list = STORE_ITEMS;
          if (q) list = list.filter(i => (i.name + i.dev + i.desc).toLowerCase().includes(q));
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
          if (t) { tab = t.dataset.tab; detail = null; q = ''; inp.value = ''; render(); }
        });
        back.addEventListener('click', () => { detail = null; render(); });
        root.querySelector('[data-lib]').addEventListener('click', () => { tab = 'lib'; detail = null; render(); });
        inp.addEventListener('input', () => { q = inp.value.trim().toLowerCase(); detail = null; render(); });
        body.addEventListener('click', e => {
          const it = e.target.closest('[data-item]');
          if (it) { detail = STORE_ITEMS.find(x => x.id === it.dataset.item); render(); return; }
          const get = e.target.closest('[data-get]');
          if (get) {
            const id = get.dataset.get, item = STORE_ITEMS.find(x => x.id === id);
            if (STORE_INSTALLED.has(id)) {
              if (window.Apps && window.Apps[id]) WM.openApp(id); else Shell.toast('Microsoft Store', `无法打开“${item.name}”。`);
              return;
            }
            const bar = body.querySelector('.store-prog'), fill = bar.firstElementChild;
            get.disabled = true; get.textContent = '正在下载…'; bar.hidden = false;
            let p = 0;
            const iv = setInterval(() => {
              p += 8 + Math.round(Math.random() * 12);
              fill.style.width = Math.min(100, p) + '%';
              if (p >= 100) {
                clearInterval(iv);
                STORE_INSTALLED.add(id);
                Shell.toast('Microsoft Store', `“${item.name}”安装完成`);
                render();
              }
            }, 180);
          }
        });
        render();
      }
    });
  }

  /* ======================= 画图 ======================= */
  const PT_COLORS = ['#000000', '#ffffff', '#e5484d', '#f7630c', '#ffc83d', '#107c10', '#038387', '#0078d4', '#8764b8', '#c30052', '#7a7574', '#8b5cf6'];
  function createPaint() {
    return WM.create({
      appId: 'paint', title: '画图', icon: 'paint', width: 980, height: 640, minWidth: 620, minHeight: 420,
      content: `<div class="pt">
        <div class="pt-bar">
          ${[['brush', '画笔', 'brush'], ['eraser', '橡皮擦', 'eraser'], ['line', '直线', 'line'], ['rect', '矩形', 'square'], ['ellipse', '椭圆', 'circle']].map(([id, tip, ic], i) => `<button class="pt-tool ${i ? '' : 'sel'}" data-tool="${id}" data-tip="${tip}">${Icon.glyph(ic)}</button>`).join('')}
          <span class="pt-sep"></span>
          <div class="pt-colors">${PT_COLORS.map((c, i) => `<div class="pt-color ${i ? '' : 'sel'}" data-c="${c}" style="background:${c}"></div>`).join('')}</div>
          <span class="pt-sep"></span>
          <input type="range" class="w11 pt-size" min="1" max="40" value="6" data-tip="笔刷大小">
          <span class="pt-sep"></span>
          <button class="icon-btn" data-act="undo" data-tip="撤销">${Icon.glyph('undo')}</button>
          <button class="icon-btn" data-act="clear" data-tip="清空画布">${Icon.glyph('trash')}</button>
          <span style="flex:1"></span>
          <button class="btn" data-act="save">${Icon.glyph('save')}<span>保存到图片</span></button>
        </div>
        <div class="pt-stage"><canvas></canvas></div>
        <div class="pt-status"><span class="pos"></span><span class="sz"></span><span class="tool"></span></div>
      </div>`,
      onMount(w, root) {
        const stage = root.querySelector('.pt-stage'), cv = root.querySelector('canvas'), c = cv.getContext('2d');
        const size = root.querySelector('.pt-size'), posEl = root.querySelector('.pos'), szEl = root.querySelector('.sz'), toolEl = root.querySelector('.tool');
        let tool = 'brush', color = PT_COLORS[0], drawing = false, sx = 0, sy = 0, snap = null;
        const undo = [];

        const r0 = stage.getBoundingClientRect();
        cv.width = Math.max(240, Math.floor(r0.width - 24));
        cv.height = Math.max(160, Math.floor(r0.height - 24));
        cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
        c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
        szEl.textContent = `${cv.width} × ${cv.height} 像素`;
        toolEl.textContent = '画笔';

        const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
        const push = () => { undo.push(c.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 20) undo.shift(); };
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
        const end = () => { drawing = false; snap = null; };
        cv.addEventListener('pointerup', end);
        cv.addEventListener('pointercancel', end);
        cv.addEventListener('pointerleave', () => { posEl.textContent = ''; });

        const syncSize = () => size.style.setProperty('--p', (size.value / 40 * 100) + '%');
        size.addEventListener('input', syncSize); syncSize();

        root.querySelector('.pt-bar').addEventListener('click', e => {
          const t = e.target.closest('[data-tool]');
          if (t) { tool = t.dataset.tool; root.querySelectorAll('.pt-tool').forEach(b => b.classList.toggle('sel', b === t)); toolEl.textContent = t.dataset.tip; return; }
          const col = e.target.closest('[data-c]');
          if (col) { color = col.dataset.c; root.querySelectorAll('.pt-color').forEach(b => b.classList.toggle('sel', b === col)); if (tool === 'eraser') root.querySelector('[data-tool="brush"]').click(); return; }
          const act = e.target.closest('[data-act]');
          if (!act) return;
          if (act.dataset.act === 'undo') { const img = undo.pop(); if (img) c.putImageData(img, 0, 0); }
          else if (act.dataset.act === 'clear') { push(); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); }
          else if (act.dataset.act === 'save') {
            const name = `画图_${nowStr().replace(/[\/: ]/g, '-')}.png`;
            userDir().children['图片'].children[name] = f('img', nowStr(), '640 KB', { dataUrl: cv.toDataURL('image/png') });
            Shell.toast('画图', `已保存到 图片\\${name}`);
          }
        });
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
      content: `<div class="app"><button class="icon-btn app-menu-btn" data-navmenu="1" data-tip="时钟分类">${Icon.glyph('list')}</button><div class="app-side"></div><div class="ck-main"></div></div>`,
      onMount(w, root) {
        const side = root.querySelector('.app-side'), main = root.querySelector('.ck-main');
        root.querySelector('[data-navmenu]').addEventListener('click', () => side.classList.toggle('open'));
        let page = opts && CK_NAV.some(n => n[0] === opts.page) ? opts.page : 'focus', ticks = 0;
        const st = {
          focus: { total: 1500, left: 1500, running: false, done: 0 },
          timer: { total: 300, left: 300, running: false },
          sw: { ms: 0, running: false, laps: [] },
          alarms: [{ t: '07:00', l: '起床', on: true }, { t: '09:30', l: '周会提醒', on: false }, { t: '22:30', l: '休息', on: true }]
        };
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
            main.innerHTML = `<div class="ck-list">${st.alarms.map((a, i) => `<div class="ck-item"><div><div class="t">${a.t}</div><div class="s">${esc(a.l)}</div></div><span class="sp"></span><div class="switch ${a.on ? 'on' : ''}" data-alarm="${i}"></div></div>`).join('')}</div>
              <div class="ck-row"><div class="textbox" style="width:132px"><input type="time" data-newtime value="08:00"></div><div class="textbox" style="width:190px"><input data-newlabel placeholder="闹钟名称"></div><button class="btn accent" data-a="addalarm">添加闹钟</button></div>`;
          } else if (page === 'sw') {
            const s = st.sw;
            main.innerHTML = `<div class="ck-big">${fmtSw(s.ms)}</div>
              <div class="ck-row"><button class="btn accent" data-a="stoggle">${s.running ? '暂停' : '开始'}</button><button class="btn" data-a="slap" ${s.running ? '' : 'disabled'}>圈</button><button class="btn" data-a="sreset">重置</button></div>
              <div class="ck-list">${s.laps.map((l, i) => `<div class="ck-item"><div class="t" style="font-size:15px">${l}</div><span class="sp"></span><div class="s">第 ${s.laps.length - i} 圈</div></div>`).join('')}</div>`;
          } else {
            const now = new Date(), utc = now.getTime() + now.getTimezoneOffset() * 60000;
            main.innerHTML = `<div class="ck-list">${CK_CITIES.map(([name, off]) => { const d = new Date(utc + off * 3600000); return `<div class="ck-item"><div><div class="t">${p2(d.getHours())}:${p2(d.getMinutes())}</div><div class="s">${name}</div></div><span class="sp"></span><div class="s">${d.getMonth() + 1}月${d.getDate()}日</div></div>`; }).join('')}</div>`;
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
            else if (k === 'addalarm') { const t = main.querySelector('[data-newtime]').value || '08:00'; const l = main.querySelector('[data-newlabel]').value.trim() || '闹钟'; st.alarms.push({ t, l, on: true }); }
            render(); return;
          }
          const pre = e.target.closest('[data-preset]');
          if (pre) { const m = +pre.dataset.preset; st.timer.total = st.timer.left = m * 60; st.timer.running = false; render(); return; }
          const al = e.target.closest('[data-alarm]');
          if (al) { const x = st.alarms[+al.dataset.alarm]; x.on = !x.on; render(); }
        });
        side.addEventListener('click', e => { const n = e.target.closest('[data-p]'); if (n) { page = n.dataset.p; side.classList.remove('open'); render(); } });

        let last = performance.now();
        const iv = setInterval(() => {
          const now = performance.now(), dt = (now - last) / 1000; last = now; ticks++;
          let full = false;
          if (st.focus.running) {
            st.focus.left -= dt;
            if (st.focus.left <= 0) { st.focus.left = st.focus.total; st.focus.running = false; st.focus.done++; Shell.toast('时钟', '焦点时段已完成，休息一下'); full = true; }
          }
          if (st.timer.running) {
            st.timer.left -= dt;
            if (st.timer.left <= 0) { st.timer.left = st.timer.total; st.timer.running = false; Shell.toast('时钟', '计时结束'); full = true; }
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
  const TD_TASKS = [
    { id: 1, title: '完成 Windows 11 桌面复刻', star: true, done: false, due: '今天' },
    { id: 2, title: '核对标题栏与托盘像素', star: false, done: false, due: '今天' },
    { id: 3, title: '补充深色主题细节', star: false, done: false, due: '明天' },
    { id: 4, title: '准备周会演示材料', star: true, done: true, due: '昨天' }
  ];
  let tdSeq = 5;
  function createTodo() {
    return WM.create({
      appId: 'todo', title: 'Microsoft To Do', icon: 'todo', width: 860, height: 580, minWidth: 560, minHeight: 400,
      content: `<div class="app"><button class="icon-btn app-menu-btn" data-navmenu="1" data-tip="任务列表">${Icon.glyph('list')}</button><div class="app-side"></div><div class="td-main">
        <div class="app-title"></div><div class="app-sub"></div>
        <div class="td-add"><div class="textbox"><input placeholder="添加任务" data-new></div><button class="btn accent" data-add="1">添加</button></div>
        <div class="td-list"></div>
      </div></div>`,
      onMount(w, root) {
        let list = 'day';
        const side = root.querySelector('.app-side'), listEl = root.querySelector('.td-list'), inp = root.querySelector('[data-new]');
        root.querySelector('[data-navmenu]').addEventListener('click', () => side.classList.toggle('open'));
        const visible = id => TD_TASKS.filter(t => id === 'done' ? t.done : id === 'important' ? (t.star && !t.done) : id === 'planned' ? (!t.done && !!t.due) : id === 'day' ? (!t.done && (t.due === '今天' || t.star)) : !t.done);
        const render = () => {
          const name = TD_LISTS.find(l => l[0] === list)[1];
          side.innerHTML = TD_LISTS.map(([id, nm, ic]) => `<div class="app-nav-item ${list === id ? 'sel' : ''}" data-l="${id}">${Icon.glyph(ic)}<span>${nm}</span><span class="cnt">${visible(id).length}</span></div>`).join('');
          const d = new Date();
          root.querySelector('.app-title').textContent = name;
          root.querySelector('.app-sub').textContent = list === 'day' ? `${d.getMonth() + 1}月${d.getDate()}日 · ${['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()]}` : '';
          const items = visible(list);
          listEl.innerHTML = items.length ? items.map(t => `<div class="td-item ${t.done ? 'done' : ''}" data-id="${t.id}">
            <div class="td-check" data-check="1">${Icon.glyph('check')}</div><span class="tt">${esc(t.title)}</span><span class="due">${t.due || ''}</span>
            <button class="icon-btn star ${t.star ? 'on' : ''}" data-star="1" data-tip="标记为重要">${Icon.glyph(t.star ? 'star-fill' : 'star')}</button>
            <button class="icon-btn" data-del="1" data-tip="删除">${Icon.glyph('trash')}</button></div>`).join('')
            : '<div class="app-empty">这里没有任务</div>';
        };
        const add = () => {
          const v = inp.value.trim(); if (!v) return;
          TD_TASKS.unshift({ id: tdSeq++, title: v, star: list === 'important', done: false, due: list === 'planned' ? '明天' : '今天' });
          inp.value = ''; render();
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
        root.querySelector('[data-add]').addEventListener('click', add);
        listEl.addEventListener('click', e => {
          const row = e.target.closest('.td-item'); if (!row) return;
          const t = TD_TASKS.find(x => x.id === +row.dataset.id);
          if (e.target.closest('[data-check]')) t.done = !t.done;
          else if (e.target.closest('[data-star]')) t.star = !t.star;
          else if (e.target.closest('[data-del]')) TD_TASKS.splice(TD_TASKS.indexOf(t), 1);
          else return;
          render();
        });
        side.addEventListener('click', e => { const n = e.target.closest('[data-l]'); if (n) { list = n.dataset.l; side.classList.remove('open'); render(); } });
        render();
      }
    });
  }

  /* ======================= 日历 ======================= */
  const dayKey = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const EVENTS = {};
  (function seedEvents() {
    const d = new Date();
    const k = off => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + off));
    EVENTS[k(0)] = [{ t: '09:30', title: '团队周会' }, { t: '14:00', title: '设计评审' }];
    EVENTS[k(1)] = [{ t: '10:00', title: '项目同步' }];
    EVENTS[k(3)] = [{ t: '15:30', title: '客户演示' }];
    EVENTS[k(-2)] = [{ t: '19:00', title: '健身' }];
  })();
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
        let cur = new Date(today.getFullYear(), today.getMonth(), 1);
        let sel = dayKey(today);
        const grid = root.querySelector('.cal2-grid'), side = root.querySelector('.cal2-side'), mEl = root.querySelector('.m');
        const WD = ['日', '一', '二', '三', '四', '五', '六'];
        const render = () => {
          const y = cur.getFullYear(), m = cur.getMonth();
          mEl.textContent = `${y}年${m + 1}月`;
          const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate(), prev = new Date(y, m, 0).getDate();
          const cell = (d, out) => {
            const key = out ? '' : dayKey(new Date(y, m, d)), evs = out ? [] : (EVENTS[key] || []);
            return `<div class="cal2-day ${out ? 'out' : ''} ${key === dayKey(today) ? 'today' : ''} ${key && key === sel ? 'sel' : ''}" ${out ? '' : `data-d="${key}"`}><div class="n">${d}</div>${evs.slice(0, 3).map(e => `<div class="cal2-ev">${e.t} ${esc(e.title)}</div>`).join('')}</div>`;
          };
          let html = WD.map(x => `<div class="cal2-wd">${x}</div>`).join('');
          for (let i = first - 1; i >= 0; i--) html += cell(prev - i, true);
          for (let d = 1; d <= dim; d++) html += cell(d, false);
          for (let i = 1, rest = (7 - ((first + dim) % 7)) % 7; i <= rest; i++) html += cell(i, true);
          grid.innerHTML = html;
          const [sy, sm, sd] = sel.split('-').map(Number);
          const evs = (EVENTS[sel] || []).slice().sort((a, b) => a.t.localeCompare(b.t));
          side.innerHTML = `<h3>${sy}年${sm}月${sd}日</h3>
            ${evs.length ? evs.map((e, i) => `<div class="ck-item"><div><div class="t" style="font-size:15px">${e.t}</div><div class="s">${esc(e.title)}</div></div><span class="sp"></span><button class="icon-btn" data-del="${i}" data-tip="删除">${Icon.glyph('trash')}</button></div>`).join('') : '<div class="app-empty" style="padding:20px 0">当天没有日程</div>'}
            <div class="cal2-form"><div class="textbox"><input data-et placeholder="事件名称"></div><div class="textbox"><input type="time" data-etime value="10:00"></div><button class="btn accent" data-add="1">添加事件</button></div>`;
        };
        root.querySelector('.cal2-head').addEventListener('click', e => {
          const n = e.target.closest('[data-nav]'); if (!n) return;
          const v = +n.dataset.nav;
          if (v === 0) { cur = new Date(today.getFullYear(), today.getMonth(), 1); sel = dayKey(today); }
          else cur = new Date(cur.getFullYear(), cur.getMonth() + v, 1);
          render();
        });
        grid.addEventListener('click', e => { const d = e.target.closest('[data-d]'); if (d) { sel = d.dataset.d; render(); } });
        side.addEventListener('click', e => {
          if (e.target.closest('[data-add]')) {
            const title = side.querySelector('[data-et]').value.trim(); if (!title) return;
            (EVENTS[sel] = EVENTS[sel] || []).push({ t: side.querySelector('[data-etime]').value || '10:00', title });
            render(); return;
          }
          const del = e.target.closest('[data-del]');
          if (del) { EVENTS[sel].splice(+del.dataset.del, 1); render(); }
        });
        render();
      }
    });
  }

  /* ======================= 邮件 ======================= */
  const MAIL_FOLDERS = [['inbox', '收件箱', 'mail'], ['sent', '已发送', 'send'], ['drafts', '草稿', 'doc'], ['trash', '已删除', 'trash']];
  const MAIL = {
    inbox: [
      { id: 1, from: '设计团队', addr: 'design@contoso.com', subject: 'Windows 11 深色主题评审', body: 'Hi Jack，\n\n请查看深色主题规范，并在周四前反馈意见。\n\n主要变更：\n1. 标题栏恢复 Win11 右上角按钮\n2. 顶部菜单栏改为右下角托盘\n3. 新增睡眠 / 唤醒界面\n\n谢谢！', time: '09:12', unread: true },
      { id: 2, from: 'Microsoft Store', addr: 'store@microsoft.com', subject: '你的应用有可用更新', body: '你好 Jack，\n\nMicrosoft Store 中有 3 个应用可更新。打开 Store 的“库”页面即可查看。\n\nMicrosoft Store 团队', time: '昨天', unread: true },
      { id: 3, from: '日历邀请', addr: 'calendar@contoso.com', subject: '邀请：团队周会', body: '你已被邀请参加团队周会。\n\n时间：今天 09:30\n地点：线上会议\n\n可在日历中查看详情。', time: '昨天', unread: false }
    ],
    sent: [{ id: 4, from: '我', addr: 'jack@outlook.com', subject: 'Re: 桌面复刻进度', body: '进度正常，本周内完成全部改动并部署。', time: '周一', unread: false }],
    drafts: [],
    trash: []
  };
  let mailSeq = 10;
  function createMail() {
    return WM.create({
      appId: 'mail', title: '邮件', icon: 'mail', width: 1040, height: 640, minWidth: 680, minHeight: 420,
      content: `<div class="ml"><button class="icon-btn app-menu-btn" data-navmenu="1" data-tip="邮件文件夹">${Icon.glyph('list')}</button><div class="ml-side"></div><div class="ml-list"></div><div class="ml-read"></div></div>`,
      onMount(w, root) {
        let folder = 'inbox', selId = MAIL.inbox[0].id, compose = false, reply = false;
        const side = root.querySelector('.ml-side'), listEl = root.querySelector('.ml-list'), read = root.querySelector('.ml-read');
        root.querySelector('[data-navmenu]').addEventListener('click', () => {
          side.classList.toggle('open'); root.querySelector('.ml').classList.remove('reading');
        });
        const cur = () => MAIL[folder];
        const msg = () => cur().find(m => m.id === selId) || null;
        const render = () => {
          side.innerHTML = `<button class="btn accent" data-compose="1" style="margin:4px 4px 10px;justify-content:center">${Icon.glyph('pencil')}<span>撰写</span></button>` +
            MAIL_FOLDERS.map(([id, name, ic]) => `<div class="app-nav-item ${folder === id && !compose ? 'sel' : ''}" data-f="${id}">${Icon.glyph(ic)}<span>${name}</span><span class="cnt">${MAIL[id].length || ''}</span></div>`).join('');
          const items = cur();
          listEl.innerHTML = items.length ? items.map(m => `<div class="ml-item ${m.id === selId && !compose ? 'sel' : ''} ${m.unread ? 'unread' : ''}" data-m="${m.id}"><div class="fr"><span class="nm">${esc(m.from)}</span><span class="tm">${m.time}</span></div><div class="sb">${esc(m.subject)}</div><div class="pv">${esc(m.body.replace(/\n+/g, ' '))}</div></div>`).join('') : '<div class="app-empty">此文件夹为空</div>';
          const back = `<button class="icon-btn ml-back" data-back="1" data-tip="返回邮件列表">${Icon.glyph('arrow-left')}</button>`;
          if (compose) {
            read.innerHTML = `${back}<div class="ml-compose"><div class="textbox"><input data-to placeholder="收件人" value="team@contoso.com"></div><div class="textbox"><input data-sub placeholder="主题"></div><textarea data-body placeholder="输入邮件内容"></textarea><div class="ck-row" style="justify-content:flex-start"><button class="btn accent" data-send="1">${Icon.glyph('send')}<span>发送</span></button><button class="btn" data-cancel="1">取消</button></div></div>`;
            return;
          }
          const m = msg();
          if (!m) { read.innerHTML = `${back}<div class="app-empty" style="margin:auto">选择一封邮件查看</div>`; return; }
          read.innerHTML = `${back}<div class="ml-head"><h2>${esc(m.subject)}</h2><div class="ml-from"><div class="avatar">${esc(m.from[0])}</div><div><div>${esc(m.from)}</div><div>${esc(m.addr)} · ${m.time}</div></div></div></div>
            <div class="ml-body">${esc(m.body)}</div>
            <div class="ml-acts"><button class="btn" data-reply="1">${Icon.glyph('reply')}<span>回复</span></button><button class="btn" data-read="1">${Icon.glyph('mail')}<span>${m.unread ? '标为已读' : '标为未读'}</span></button><button class="btn" data-del="1">${Icon.glyph('trash')}<span>删除</span></button></div>
            ${reply ? `<div class="ml-reply"><textarea data-rbody placeholder="回复 ${esc(m.from)}…"></textarea><div class="ck-row" style="justify-content:flex-start"><button class="btn accent" data-rsend="1">发送</button><button class="btn" data-rcancel="1">取消</button></div></div>` : ''}`;
        };
        side.addEventListener('click', e => {
          if (e.target.closest('[data-compose]')) { compose = true; reply = false; render(); return; }
          const f = e.target.closest('[data-f]');
          if (f) { folder = f.dataset.f; compose = false; reply = false; selId = (cur()[0] || {}).id; side.classList.remove('open'); root.querySelector('.ml').classList.remove('reading'); render(); }
        });
        listEl.addEventListener('click', e => {
          const it = e.target.closest('[data-m]'); if (!it) return;
          selId = +it.dataset.m; compose = false; reply = false;
          const m = msg(); if (m) m.unread = false;
          root.querySelector('.ml').classList.add('reading');
          render();
        });
        read.addEventListener('click', e => {
          if (e.target.closest('[data-back]')) { root.querySelector('.ml').classList.remove('reading'); return; }
        });
        read.addEventListener('click', e => {
          if (e.target.closest('[data-send]')) {
            const to = read.querySelector('[data-to]').value.trim() || 'team@contoso.com';
            const sub = read.querySelector('[data-sub]').value.trim() || '（无主题）';
            const body = read.querySelector('[data-body]').value.trim() || '（空）';
            MAIL.sent.unshift({ id: mailSeq++, from: '我', addr: to, subject: sub, body, time: '刚刚', unread: false });
            compose = false; Shell.toast('邮件', `已发送至 ${to}`); render(); return;
          }
          if (e.target.closest('[data-cancel]')) { compose = false; render(); return; }
          const m = msg(); if (!m) return;
          if (e.target.closest('[data-reply]')) { reply = true; render(); return; }
          if (e.target.closest('[data-rcancel]')) { reply = false; render(); return; }
          if (e.target.closest('[data-rsend]')) {
            const body = read.querySelector('[data-rbody]').value.trim(); if (!body) return;
            MAIL.sent.unshift({ id: mailSeq++, from: '我', addr: m.addr, subject: 'Re: ' + m.subject, body, time: '刚刚', unread: false });
            reply = false; Shell.toast('邮件', `已回复 ${m.from}`); render(); return;
          }
          if (e.target.closest('[data-read]')) { m.unread = !m.unread; render(); return; }
          if (e.target.closest('[data-del]')) {
            const arr = cur(); arr.splice(arr.indexOf(m), 1);
            if (folder !== 'trash') MAIL.trash.unshift(m);
            selId = (cur()[0] || {}).id; render();
          }
        });
        render();
      }
    });
  }

  /* ======================= 便签 ======================= */
  const NT_COLORS = ['#ffe27a', '#b8f0c0', '#bfe3ff', '#ffc2d6', '#e2d0ff', '#ffd0a8'];
  const NOTES = [
    { id: 1, c: 0, text: '买咖啡豆、牛奶\n下午 3 点取快递' },
    { id: 2, c: 2, text: '桌面复刻待办：\n• 睡眠唤醒界面\n• 托盘移到右下角\n• 应用图标靠左' },
    { id: 3, c: 1, text: '周末给妈妈打电话' }
  ];
  let ntSeq = 4;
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
          NOTES.unshift({ id: ntSeq++, c: Math.floor(Math.random() * NT_COLORS.length), text: '' });
          render();
          const ta = grid.querySelector('textarea'); if (ta) ta.focus();
        });
        grid.addEventListener('input', e => {
          const card = e.target.closest('.nt-card'); if (!card) return;
          const n = NOTES.find(x => x.id === +card.dataset.id); if (n) n.text = e.target.value;
        });
        grid.addEventListener('click', e => {
          const card = e.target.closest('.nt-card'); if (!card) return;
          const n = NOTES.find(x => x.id === +card.dataset.id);
          const dot = e.target.closest('[data-c]');
          if (dot) { n.c = +dot.dataset.c; render(); return; }
          if (e.target.closest('[data-del]')) { NOTES.splice(NOTES.indexOf(n), 1); render(); }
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
        let idx = 0;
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
        box.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { idx = +b.dataset.i; render(); } });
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
      content: `<div class="mu"><button class="icon-btn app-menu-btn" data-navmenu="1" data-tip="音乐分类">${Icon.glyph('list')}</button><div class="mu-body"><div class="app-side" style="width:180px"></div><div class="mu-list"></div><div class="mu-now"></div></div>
        <div class="mu-bar"><div class="mu-ctl"><button class="icon-btn" data-a="prev" data-tip="上一曲">${Icon.glyph('skip-prev')}</button><button class="mu-play" data-a="play" data-tip="播放 / 暂停">${Icon.glyph('play')}</button><button class="icon-btn" data-a="next" data-tip="下一曲">${Icon.glyph('skip-next')}</button></div>
          <span class="cur" style="font-size:12px;color:var(--text-secondary);min-width:40px;text-align:right">0:00</span>
          <input type="range" class="w11" data-seek min="0" max="100" value="0" style="flex:1;max-width:420px">
          <span class="dur" style="font-size:12px;color:var(--text-secondary);min-width:40px">0:00</span>
          <span class="sp"></span>${Icon.glyph('volume')}<input type="range" class="w11" data-vol min="0" max="100" value="70" style="width:110px"></div></div>`,
      onMount(w, root) {
        let i = 0, pos = 0, playing = false, view = 'all';
        const fav = new Set([1, 3]), recent = [0];
        const side = root.querySelector('.app-side'), list = root.querySelector('.mu-list'), now = root.querySelector('.mu-now');
        root.querySelector('[data-navmenu]').addEventListener('click', () => side.classList.toggle('open'));
        const seek = root.querySelector('[data-seek]'), vol = root.querySelector('[data-vol]'), curEl = root.querySelector('.cur'), durEl = root.querySelector('.dur'), playBtn = root.querySelector('.mu-play');
        const fmt = s => `${Math.floor(s / 60)}:${p2(Math.floor(s % 60))}`;
        const sync = () => {
          const t = MU_TRACKS[i], pct = pos / t.d * 100;
          curEl.textContent = fmt(pos); durEl.textContent = fmt(t.d);
          seek.value = Math.round(pct); seek.style.setProperty('--p', pct + '%');
          playBtn.innerHTML = Icon.glyph(playing ? 'pause' : 'play');
        };
        const render = () => {
          side.innerHTML = [['all', '我的音乐', 'music-note'], ['fav', '收藏', 'heart'], ['recent', '最近播放', 'clock']]
            .map(([id, n, ic]) => `<div class="app-nav-item ${view === id ? 'sel' : ''}" data-v="${id}">${Icon.glyph(ic)}<span>${n}</span></div>`).join('');
          const rows = MU_TRACKS.map((t, k) => ({ t, k })).filter(x => view === 'all' || (view === 'fav' ? fav.has(x.k) : recent.includes(x.k)));
          list.innerHTML = rows.length
            ? rows.map(({ t, k }) => `<div class="mu-track ${k === i ? 'sel' : ''}" data-k="${k}"><span class="n">${k + 1}</span><span>${esc(t.t)}</span><span class="al">${esc(t.al)}</span><button class="mu-fav ${fav.has(k) ? 'on' : ''}" data-fav="${k}" data-tip="${fav.has(k) ? '取消收藏' : '添加到收藏'}">${Icon.glyph(fav.has(k) ? 'star-fill' : 'star')}</button><span class="d">${fmt(t.d)}</span></div>`).join('')
            : '<div class="app-empty">这里还没有内容。</div>';
          const t = MU_TRACKS[i];
          now.innerHTML = `<div class="mu-cover" style="background:${MU_COVERS[i % MU_COVERS.length]}"></div><div style="font-size:16px;font-weight:600;text-align:center">${esc(t.t)}</div><div style="font-size:13px;color:var(--text-secondary);text-align:center">${esc(t.a)} · ${esc(t.al)}</div>`;
          sync();
        };
        root.querySelector('.mu-bar').addEventListener('click', e => {
          const a = e.target.closest('[data-a]'); if (!a) return;
          const k = a.dataset.a;
          if (k === 'play') playing = !playing;
          else if (k === 'prev') { i = (i - 1 + MU_TRACKS.length) % MU_TRACKS.length; pos = 0; }
          else { i = (i + 1) % MU_TRACKS.length; pos = 0; }
          render();
        });
        const play = k => { i = k; pos = 0; playing = true; const r = recent.indexOf(k); if (r >= 0) recent.splice(r, 1); recent.unshift(k); render(); };
        side.addEventListener('click', e => { const v = e.target.closest('[data-v]'); if (v) { view = v.dataset.v; side.classList.remove('open'); render(); } });
        list.addEventListener('click', e => {
          const f = e.target.closest('[data-fav]');
          if (f) {
            const k = +f.dataset.fav;
            if (fav.has(k)) { fav.delete(k); Shell.toast('音乐', `已从收藏中移除“${MU_TRACKS[k].t}”`); }
            else { fav.add(k); Shell.toast('音乐', `已将“${MU_TRACKS[k].t}”添加到收藏`); }
            render(); return;
          }
          const t = e.target.closest('[data-k]');
          if (t) play(+t.dataset.k);
        });
        seek.addEventListener('input', () => { pos = seek.value / 100 * MU_TRACKS[i].d; sync(); });
        vol.addEventListener('input', () => vol.style.setProperty('--p', vol.value + '%'));
        vol.style.setProperty('--p', '70%');
        const iv = setInterval(() => {
          if (!playing) return;
          pos += 0.25;
          if (pos >= MU_TRACKS[i].d) { i = (i + 1) % MU_TRACKS.length; pos = 0; render(); } else sync();
        }, 250);
        w.onClose = () => clearInterval(iv);
        render();
      }
    });
  }

  /* ======================= 聊天 ======================= */
  const CHATS = [
    { id: 1, name: '设计组', color: '#7b5cff', unread: 2, msgs: [{ me: false, text: '深色主题规范已更新到共享文档。', time: '09:20' }, { me: false, text: '标题栏按钮改回 Win11 样式了。', time: '09:21' }] },
    { id: 2, name: '张伟', color: '#038387', unread: 0, msgs: [{ me: false, text: '中午一起吃饭？', time: '昨天' }, { me: true, text: '好，12 点楼下见。', time: '昨天' }] },
    { id: 3, name: '产品评审', color: '#c30052', unread: 1, msgs: [{ me: false, text: '周四下午 3 点开评审会，请准备演示。', time: '周一' }] }
  ];
  const CH_REPLIES = ['收到，我看一下。', '好的，没问题。', '这个方案我同意。', '稍后回复你。', '没问题，辛苦了。'];
  function createChat() {
    return WM.create({
      appId: 'chat', title: '聊天', icon: 'chat', width: 900, height: 600, minWidth: 560, minHeight: 400,
      content: `<div class="ch"><button class="icon-btn app-menu-btn" data-navmenu="1" data-tip="聊天列表">${Icon.glyph('list')}</button><div class="ch-list"></div><div class="ch-main"><div class="ch-head"></div><div class="ch-thread"></div>
        <div class="ch-input"><div class="textbox"><input placeholder="输入消息" data-msg></div><button class="btn accent" data-send="1">${Icon.glyph('send')}<span>发送</span></button></div></div></div>`,
      onMount(w, root) {
        let cur = 0;
        const listEl = root.querySelector('.ch-list'), head = root.querySelector('.ch-head'), thread = root.querySelector('.ch-thread'), inp = root.querySelector('[data-msg]');
        root.querySelector('[data-navmenu]').addEventListener('click', () => root.querySelector('.ch').classList.toggle('show-list'));
        const now = () => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
        const render = () => {
          listEl.innerHTML = CHATS.map((c, i) => `<div class="ch-item ${i === cur ? 'sel' : ''}" data-i="${i}"><div class="avatar" style="background:${c.color}">${esc(c.name[0])}</div><div class="tx"><div class="t">${esc(c.name)}</div><div class="s">${esc((c.msgs[c.msgs.length - 1] || {}).text || '')}</div></div>${c.unread ? `<span class="bd">${c.unread}</span>` : ''}</div>`).join('');
          const c = CHATS[cur];
          head.innerHTML = `<button class="icon-btn ch-back" data-back="1" data-tip="返回聊天列表">${Icon.glyph('arrow-left')}</button><div class="avatar" style="width:28px;height:28px;font-size:12px;background:${c.color}">${esc(c.name[0])}</div><span>${esc(c.name)}</span>`;
          thread.innerHTML = c.msgs.map(m => `<div class="ch-msg ${m.me ? 'me' : ''}">${esc(m.text)}<div class="tm">${m.time}</div></div>`).join('');
          thread.scrollTop = thread.scrollHeight;
        };
        const send = () => {
          const v = inp.value.trim(); if (!v) return;
          const c = CHATS[cur];
          c.msgs.push({ me: true, text: v, time: now() }); inp.value = ''; render();
          setTimeout(() => {
            if (!WM.get(w.id)) return;
            c.msgs.push({ me: false, text: CH_REPLIES[Math.floor(Math.random() * CH_REPLIES.length)], time: now() });
            render();
          }, 900);
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
        root.querySelector('[data-send]').addEventListener('click', send);
        head.addEventListener('click', e => { if (e.target.closest('[data-back]')) root.querySelector('.ch').classList.add('show-list'); });
        listEl.addEventListener('click', e => { const it = e.target.closest('[data-i]'); if (it) { cur = +it.dataset.i; CHATS[cur].unread = 0; root.querySelector('.ch').classList.remove('show-list'); render(); } });
        CHATS[cur].unread = 0;
        render();
      }
    });
  }

  /* ======================= 相机 ======================= */
  function createCamera() {
    return WM.create({
      appId: 'camera', title: '相机', icon: 'camera', width: 760, height: 560, minWidth: 460, minHeight: 380,
      content: `<div class="cm"><div class="cm-stage"><video autoplay playsinline muted hidden></video><canvas></canvas><div class="cm-note"></div><div class="cm-flash"></div></div>
        <div class="cm-bar"><button class="icon-btn" data-a="mirror" data-tip="镜像" style="color:#fff">${Icon.glyph('refresh')}</button><button class="cm-shutter" data-a="shot" data-tip="拍照"></button><button class="icon-btn" data-a="open" data-tip="打开图片文件夹" style="color:#fff">${Icon.glyph('folder')}</button></div></div>`,
      onMount(w, root) {
        const video = root.querySelector('video'), cv = root.querySelector('canvas'), note = root.querySelector('.cm-note'), flash = root.querySelector('.cm-flash');
        let stream = null, mirror = false, raf = 0, t = 0;
        const W = 640, H = 400;
        cv.width = W; cv.height = H;
        const c = cv.getContext('2d');
        const demo = () => {
          t += 0.02;
          const g = c.createLinearGradient(0, 0, W, H);
          g.addColorStop(0, `hsl(${(t * 20) % 360},60%,24%)`);
          g.addColorStop(1, `hsl(${(t * 20 + 60) % 360},65%,12%)`);
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          c.fillStyle = 'rgba(255,255,255,.16)';
          for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(120 + i * 140 + Math.sin(t + i) * 30, 180 + Math.cos(t * 1.3 + i) * 50, 26 + i * 8, 0, 7); c.fill(); }
          raf = requestAnimationFrame(demo);
        };
        const fallback = () => { video.hidden = true; cv.hidden = false; note.textContent = '未检测到摄像头 · 当前为演示画面'; demo(); };
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false }).then(s => {
            if (!WM.get(w.id)) { s.getTracks().forEach(x => x.stop()); return; }
            stream = s; video.srcObject = s; video.hidden = false; cv.hidden = true; note.textContent = '';
          }).catch(fallback);
        } else fallback();
        w.onClose = () => { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(x => x.stop()); };
        root.querySelector('.cm-bar').addEventListener('click', e => {
          const a = e.target.closest('[data-a]'); if (!a) return;
          if (a.dataset.a === 'mirror') { mirror = !mirror; (stream ? video : cv).style.transform = mirror ? 'scaleX(-1)' : ''; return; }
          if (a.dataset.a === 'open') { WM.openApp('explorer', { path: ['C:', '用户', USER, '图片'] }); return; }
          const out = document.createElement('canvas'); out.width = W; out.height = H;
          const oc = out.getContext('2d');
          if (mirror) { oc.translate(W, 0); oc.scale(-1, 1); }
          if (stream && video.videoWidth) {
            const k = Math.min(W / video.videoWidth, H / video.videoHeight);
            oc.drawImage(video, (W - video.videoWidth * k) / 2, (H - video.videoHeight * k) / 2, video.videoWidth * k, video.videoHeight * k);
          } else oc.drawImage(cv, 0, 0, W, H);
          const name = `照片_${nowStr().replace(/[\/: ]/g, '-')}.jpg`;
          userDir().children['图片'].children[name] = f('img', nowStr(), '1.4 MB', { dataUrl: out.toDataURL('image/jpeg', 0.85) });
          flash.classList.add('on'); setTimeout(() => flash.classList.remove('on'), 60);
          Shell.toast('相机', `已保存到 图片\\${name}`);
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
