/* ==========================================================================
   应用：文件资源管理器 / 设置 / 记事本 / 终端 / 计算器 / 浏览器 / 照片 / 关于
   ========================================================================== */
(function () {
  'use strict';

  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ======================= 虚拟文件系统 ======================= */
  const TYPE_LABEL = { folder: '文件夹', txt: '文本文档', doc: 'Microsoft Word 文档', xls: 'Microsoft Excel 工作表', img: 'JPEG 图像', zip: '压缩文件', drive: '本地磁盘' };
  const f = (kind, modified, size, extra) => Object.assign({ type: 'file', kind, modified, size }, extra || {});
  const d = (children, modified) => ({ type: 'folder', modified: modified || '2026/11/20 09:12', children });

  const FS = {
    'C:': {
      type: 'drive', label: '本地磁盘 (C:)', total: 512, used: 186, children: {
        'Windows': d({}),
        'Program Files': d({ 'Microsoft Office': d({}), 'Windows NT': d({}) }),
        '用户': d({
          'Administrator': d({
            '桌面': d({}),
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
    if (path.length === 1 && (path[0] === 'home' || path[0] === 'thispc' || path[0] === 'gallery')) return { type: path[0] };
    let node = FS[path[0]];
    for (let i = 1; i < path.length; i++) {
      if (!node || !node.children) return null;
      node = node.children[path[i]];
    }
    return node || null;
  }
  const pathStr = p => (p.length === 1 && ['home', 'thispc', 'gallery'].includes(p[0])) ? ({ home: '主页', thispc: '此电脑', gallery: '图库' }[p[0]]) : p.join('\\');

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
  const RECENT = allFiles().filter(x => x.node.type === 'file').sort((a, b) => (b.node.modified > a.node.modified ? 1 : -1)).slice(0, 7);
  const IMAGES = allFiles().filter(x => x.node.kind === 'img');

  /* ======================= 文件资源管理器 ======================= */
  function createExplorer(opts) {
    let w;
    const st = {
      tabs: [{ path: opts.path || ['home'], hist: [opts.path || ['home']], hi: 0 }],
      active: 0, view: 'details', sort: 'name', sel: new Set(), editing: null
    };
    const tab = () => st.tabs[st.active];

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
          if (!b) return;
          const t = tab(), a = b.dataset.nav;
          if (a === 'back' && t.hi > 0) { t.hi--; t.path = t.hist[t.hi]; }
          else if (a === 'fwd' && t.hi < t.hist.length - 1) { t.hi++; t.path = t.hist[t.hi]; }
          else if (a === 'up') { if (t.path.length > 1) go(t.path.slice(0, -1)); }
          else if (a === 'refresh') { st.sel.clear(); }
          render();
        });

        root.querySelector('.ex-cmd').addEventListener('click', e => {
          const b = e.target.closest('[data-cmd]');
          if (!b) return;
          const c = b.dataset.cmd;
          const node = resolve(tab().path);
          if (c === 'new' && node && node.children) {
            let n = '新建文件夹', i = 2;
            while (node.children[n]) n = '新建文件夹 ' + (i++);
            node.children[n] = d({}, '2026/12/04 10:00');
            st.sel = new Set([n]);
            render();
          } else if (c === 'del') {
            const names = [...st.sel];
            names.forEach(n => { if (node && node.children) delete node.children[n]; });
            st.sel.clear();
            render();
            Shell.toast('文件资源管理器', `已删除 ${names.length} 个项目`);
          } else if (c === 'rename' && st.sel.size === 1) { st.editing = [...st.sel][0]; render(); }
          else if (c === 'sort') { st.sort = st.sort === 'name' ? 'date' : st.sort === 'date' ? 'size' : 'name'; render(); }
          else if (c === 'view') { st.view = st.view === 'details' ? 'grid' : 'details'; render(); }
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
          go(it.dataset.path.split('|'));
        });
        q('.ex-side').addEventListener('contextmenu', e => e.preventDefault());

        const list = q('.ex-list');
        list.addEventListener('click', e => {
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
        // 触屏：单击即可打开
        list.addEventListener('tapopen', e => {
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
              { icon: 'cut', label: '剪切', dis: true },
              { icon: 'copy', label: '复制', dis: true },
              { icon: 'pencil', label: '重命名', act: () => { st.editing = name; render(); } },
              { icon: 'trash', label: '删除', act: () => { if (node && node.children) delete node.children[name]; st.sel.clear(); render(); } },
              { sep: true },
              { icon: 'info', label: '属性', act: () => Shell.toast('属性', `${name} · ${TYPE_LABEL[resolve(tab().path).children[name].kind] || '文件夹'}`) }
            ]);
          } else {
            Shell.contextMenu(e.clientX, e.clientY, [
              { icon: 'refresh', label: '刷新', act: () => render() },
              { icon: 'plus', label: '新建文件夹', act: () => { if (node && node.children) { node.children['新建文件夹'] = d({}, '2026/12/04 10:00'); render(); } } },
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
      let item = node.children && node.children[name];
      if (!item) {
        const pool = node.type === 'home' ? RECENT : node.type === 'gallery' ? IMAGES : [];
        const hit = pool.find(x => x.name === name);
        if (hit) item = hit.node;
      }
      if (!item) return;
      if (item.type === 'folder') go(p.concat(name));
      else if (item.kind === 'txt') Apps.notepad.create({ name, text: item.text || '' });
      else if (item.kind === 'img') Apps.photos.create({ name });
      else Shell.toast('Windows', `没有可用于打开“${name}”的应用。`);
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
        const title = t.path.length === 1 && ['home', 'thispc', 'gallery'].includes(t.path[0])
          ? pathStr(t.path) : (t.path[t.path.length - 1] || '主页');
        const ic = node && node.type === 'drive' ? 'drive' : (t.path[0] === 'thispc' ? 'thispc' : 'folder');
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
      if (p.length === 1 && ['home', 'thispc', 'gallery'].includes(p[0])) {
        parts.push({ label: pathStr(p), path: p, icon: p[0] === 'home' ? 'home' : p[0] === 'gallery' ? 'image' : 'thispc' });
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
        row('此电脑', 'thispc', ['thispc'], 'chevron-down');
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
        const quick = [['桌面', 'C:|用户|Administrator|桌面'], ['文档', 'C:|用户|Administrator|文档'], ['下载', 'C:|用户|Administrator|下载'], ['图片', 'C:|用户|Administrator|图片'], ['音乐', 'C:|用户|Administrator|音乐'], ['视频', 'C:|用户|Administrator|视频']];
        html += `<div class="ex-section">快速访问</div><div class="ex-tiles">${quick.map(([n, pt]) => `<div class="ex-tile" data-name="${n}" data-path="${pt}">${Icon.html('folder', 48)}<div class="tx"><div class="t">${n}</div><div class="s">本地</div></div></div>`).join('')}</div>`;
        html += `<div class="ex-section">最近使用的文件</div>`;
        html += `<div class="ex-head"><div class="h">名称</div><div class="h">修改日期</div><div class="h">类型</div><div class="h">大小</div></div>`;
        html += RECENT.map(x => `<div class="ex-row" data-name="${esc(x.name)}">${rowCells(x.name, x.node)}</div>`).join('');
      } else if (node.type === 'gallery') {
        html += `<div class="ex-section">图片</div><div class="ex-grid">${IMAGES.map(x => `<div class="ex-grid-item" data-name="${esc(x.name)}">${Icon.html('img', 48)}<span>${esc(x.name)}</span></div>`).join('')}</div>`;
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
      list.querySelectorAll('[data-name]').forEach(el => { el.classList.toggle('sel', st.sel.has(el.dataset.name)); el.setAttribute('data-tapopen', ''); });

      // 重命名输入
      if (st.editing) {
        const row = list.querySelector(`[data-name="${CSS.escape(st.editing)}"] .c1 span`);
        if (row) {
          const old = st.editing;
          const inp = h(`<input class="rename" value="${esc(old)}">`);
          row.replaceWith(inp);
          inp.focus(); inp.select();
          const done = ok => {
            if (ok && inp.value && inp.value !== old && node.children) {
              const v = node.children[old];
              delete node.children[old];
              node.children[inp.value] = v;
              st.sel = new Set([inp.value]);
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
      const total = node && node.children ? Object.keys(node.children).length : (node && node.type === 'home' ? RECENT.length : 0);
      w.q('.ex-status').innerHTML = `<span>${total} 个项目${st.sel.size ? ` · 已选择 ${st.sel.size} 项` : ''}</span><span class="sp"></span>
        <button class="view-btn ${st.view === 'details' ? 'on' : ''}" data-view="details" data-tip="详细信息">${Icon.glyph('details')}</button>
        <button class="view-btn ${st.view === 'grid' ? 'on' : ''}" data-view="grid" data-tip="大图标">${Icon.glyph('grid')}</button>`;
      const hasSel = st.sel.size > 0;
      w.root.querySelectorAll('[data-cmd="cut"],[data-cmd="copy"],[data-cmd="share"],[data-cmd="del"],[data-cmd="paste"]').forEach(b => b.disabled = !hasSel && b.dataset.cmd !== 'paste');
      w.root.querySelector('[data-cmd="rename"]').disabled = st.sel.size !== 1;
    }

    function render() {
      renderTabs(); renderAddress(); renderSide(); renderMain(); renderStatus();
      w.title = '文件资源管理器';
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
    accounts: [['你的信息', 'Administrator', 'user'], ['电子邮件和帐户', 'Microsoft 帐户', 'mail'], ['登录选项', 'Windows Hello、密码', 'lock']],
    time: [['日期和时间', '2026/12/4 星期五', 'clock'], ['语言和区域', '中文（简体，中国）', 'globe'], ['附加时钟', '未添加', 'plus']],
    gaming: [['游戏栏', '已开启', 'play'], ['捕获', '截图和录屏位置', 'camera'], ['游戏模式', '已开启', 'star']],
    accessibility: [['视觉', '文本大小、对比度、讲述人', 'eye'], ['听觉', '音频、字幕', 'volume'], ['交互', '鼠标、键盘、语音', 'accessibility']],
    privacy: [['Windows 安全中心', '无需执行任何操作', 'lock'], ['搜索权限', '安全搜索：中等', 'search'], ['诊断和反馈', '已开启', 'info']],
    update: [['Windows 更新', '上次检查：今天 09:12', 'refresh'], ['传递优化', '已开启', 'download'], ['高级选项', '更新选项、传递优化', 'settings']]
  };

  function createSettings(opts) {
    let page = opts.page || 'system';
    let accent = ACCENTS[0];
    let w;

    w = WM.create({
      appId: 'settings', title: '设置', icon: 'settings', width: 1000, height: 660, minWidth: 640, minHeight: 420,
      content: `<div class="set">
        <div class="set-side">
          <div class="set-profile"><div class="avatar">A</div><div><div class="nm">Administrator</div><div class="em">Microsoft 帐户</div></div></div>
          <div class="set-search">${Icon.glyph('search')}<input placeholder="查找设置"></div>
          <div class="set-nav"></div>
        </div>
        <div class="set-content"></div>
      </div>`,
      onMount(win, root) {
        w = win;
        w.root = root;
        root.querySelector('.set-nav').addEventListener('click', e => {
          const it = e.target.closest('.set-nav-item');
          if (it) { page = it.dataset.id; render(); }
        });
        root.querySelector('.set-content').addEventListener('click', e => {
          const row = e.target.closest('[data-go]');
          if (row) { page = row.dataset.go; render(); return; }
          const wp = e.target.closest('.wp-item');
          if (wp) { Wallpaper.apply(wp.dataset.id); render(); return; }
          const sw = e.target.closest('.swatch');
          if (sw) { setAccent(ACCENTS[+sw.dataset.i]); render(); }
        });
        root.querySelector('.set-search input').addEventListener('input', e => {
          const q = e.target.value.trim();
          if (!q) { render(); return; }
          const hits = NAV.filter(n => n.name.includes(q));
          root.querySelector('.set-content').innerHTML = `<div class="set-title">搜索结果</div>` +
            (hits.length ? `<div class="set-group">${hits.map(n => row(n.icon, n.name, '', n.id)).join('')}</div>` : '<div class="set-empty">未找到匹配项。</div>');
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

    function setAccent(a) {
      accent = a;
      const s = document.documentElement.style;
      s.setProperty('--accent', a.base);
      s.setProperty('--accent-light1', a.l1);
      s.setProperty('--accent-light2', a.l2);
      s.setProperty('--accent-light3', a.l3);
      s.setProperty('--accent-fill-default', a.l2);
      s.setProperty('--accent-text', a.l3);
    }

    function render() {
      w.root.querySelector('.set-nav').innerHTML = NAV.map(n =>
        `<div class="set-nav-item ${n.id === page ? 'sel' : ''}" data-id="${n.id}">${Icon.glyph(n.icon)}<span>${n.name}</span>${n.badge ? `<span class="badge">${n.badge}</span>` : ''}</div>`).join('');

      const c = w.root.querySelector('.set-content');
      let html = '';
      const cur = NAV.find(n => n.id === page) || { name: '关于' };

      if (page === 'system') {
        html = `<div class="set-title">系统</div>
          <div class="set-group">
            ${row('pc', '显示', '显示器、亮度、夜间模式、显示配置文件')}
            ${row('volume', '声音', '音量级别、输出、输入、声音设备')}
            ${row('bell', '通知', '来自应用和系统的警报、请勿打扰', 'notification')}
            ${row('leaf', '电源和电池', '睡眠、电池使用情况、节电模式')}
            ${row('drive', '存储', '存储空间、驱动器、配置规则')}
            ${row('grid', '多任务处理', '贴靠窗口、桌面、任务切换')}
            ${row('pc', '远程桌面', '远程桌面、远程协助')}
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
        const curWp = Wallpaper.current().id;
        html = `<div class="set-title">个性化</div>
          <div class="set-group">
            ${row('image', '背景', '背景图像、颜色、幻灯片放映', null, `<span class="val">${Wallpaper.current().name}</span>`)}
            <div class="wp-grid">${Wallpaper.THEMES.map(t => `<div class="wp-item ${t.id === curWp ? 'sel' : ''}" data-id="${t.id}" data-tip="${t.name}"><canvas data-wp="${t.id}"></canvas></div>`).join('')}</div>
          </div>
          <div class="set-group">
            ${row('sun', '颜色', '主题色、透明效果、深色模式', null, `<span class="val">深色</span>`)}
            <div class="swatches">${ACCENTS.map((a, i) => `<div class="swatch ${a === accent ? 'sel' : ''}" data-i="${i}" data-tip="${a.name}" style="background:${a.base}"></div>`).join('')}</div>
          </div>
          <div class="set-group">
            ${row('grid', '主题', '安装、创建、管理')}
            ${row('lock', '锁屏界面', '锁屏界面应用、背景、动画')}
            ${row('list', '任务栏', '任务栏行为、系统托盘图标')}
            ${row('doc', '字体', '安装、管理')}
          </div>`;
      } else {
        const rows = GENERIC[page] || [];
        html = `<div class="set-title">${cur.name}</div><div class="set-group">${rows.map(r => row(r[2], r[0], r[1])).join('')}</div>`;
      }
      c.innerHTML = html;
      c.scrollTop = 0;
      c.querySelectorAll('canvas[data-wp]').forEach(cv => Wallpaper.preview(cv, cv.dataset.wp));
    }

    return w;
  }

  /* ======================= 记事本 ======================= */
  function createNotepad(opts) {
    const name = opts.name || '无标题';
    return WM.create({
      appId: 'notepad', title: `${name} - 记事本`, icon: 'notepad', width: 760, height: 520, minWidth: 360, minHeight: 220,
      content: `<div class="np">
        <div class="np-menu"><span>文件</span><span>编辑</span><span>查看</span></div>
        <textarea class="np-editor" spellcheck="false"></textarea>
        <div class="np-status"><span class="pos">第 1 行，第 1 列</span><span>100%</span><span>Windows (CRLF)</span><span>UTF-8</span></div>
      </div>`,
      onMount(w, root) {
        const ta = root.querySelector('.np-editor'), pos = root.querySelector('.pos');
        ta.value = opts.text || '';
        const upd = () => {
          const v = ta.value.slice(0, ta.selectionStart).split('\n');
          pos.textContent = `第 ${v.length} 行，第 ${v[v.length - 1].length + 1} 列`;
        };
        ta.addEventListener('input', upd);
        ta.addEventListener('keyup', upd);
        ta.addEventListener('click', upd);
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
        w.tabsEl.innerHTML = `<div class="wtab active">${Icon.html('terminal', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">Windows PowerShell</span><span class="x">${Icon.glyph('close')}</span></div><button class="wtab-new">${Icon.glyph('plus')}</button>`;
        const box = root.querySelector('.wt-scroll'), out = root.querySelector('.wt-out'), ps = root.querySelector('.ps'), inp = root.querySelector('input');
        const cwd = ['C:', 'Users', 'Administrator'];
        const prompt = () => `PS ${cwd.join('\\')}> `;
        const print = (t, cls) => { const d = document.createElement('div'); d.className = 'wt-line' + (cls ? ' ' + cls : ''); d.textContent = t; out.appendChild(d); box.scrollTop = box.scrollHeight; };
        const banner = () => {
          print('Windows PowerShell');
          print('版权所有 (C) Microsoft Corporation。保留所有权利。\n');
          print('安装最新的 PowerShell，了解新功能和改进！https://aka.ms/PSWindows\n');
        };
        banner();
        const sync = () => { ps.textContent = prompt(); };
        sync();

        const CMDS = {
          help: () => { print('可用命令：help  dir  cd  cls  echo  ver  whoami  date  ipconfig  start <应用>'); },
          dir: () => {
            print('    目录: ' + cwd.join('\\') + '\n');
            const node = resolve(cwd);
            const list = node && node.children ? Object.keys(node.children) : [];
            list.forEach(n => print((node.children[n].type === 'folder' ? '<DIR>          ' : '               ') + n));
            print('');
          },
          cd: a => {
            if (!a || a === '~') { cwd.length = 3; return; }
            if (a === '..') { if (cwd.length > 1) cwd.pop(); return; }
            const node = resolve(cwd.concat(a));
            if (node && node.children) cwd.push(a);
            else print(`cd : 找不到路径“${a}”，因为该路径不存在。`);
          },
          cls: () => { out.innerHTML = ''; },
          clear: () => { out.innerHTML = ''; },
          echo: a => print(a || ''),
          ver: () => print('Microsoft Windows [版本 10.0.26100.2033]'),
          whoami: () => print('desktop-win11\\administrator'),
          date: () => print(new Date().toLocaleString('zh-CN', { dateStyle: 'full', timeStyle: 'medium' })),
          ipconfig: () => {
            print('Windows IP 配置\n');
            print('无线局域网适配器 WLAN:\n');
            print('   IPv4 地址 . . . . . . . . . . . . : 192.168.1.108');
            print('   子网掩码  . . . . . . . . . . . . : 255.255.255.0');
            print('   默认网关. . . . . . . . . . . . . : 192.168.1.1\n');
          },
          start: a => {
            const map = { explorer: 'explorer', settings: 'settings', notepad: 'notepad', calc: 'calculator', calculator: 'calculator', msedge: 'edge', edge: 'edge', terminal: 'terminal' };
            if (map[(a || '').toLowerCase()]) WM.openApp(map[a.toLowerCase()]);
            else print('无法启动“' + (a || '') + '”。');
          }
        };

        inp.addEventListener('keydown', e => {
          if (e.key !== 'Enter') return;
          const line = inp.value;
          print(prompt() + line);
          inp.value = '';
          const [cmd, ...rest] = line.trim().split(/\s+/);
          const arg = rest.join(' ');
          if (cmd) {
            if (CMDS[cmd.toLowerCase()]) CMDS[cmd.toLowerCase()](arg);
            else print(`${cmd} : 无法将“${cmd}”项识别为 cmdlet、函数、脚本文件或可执行程序的名称。`);
          }
          sync();
        });
        box.addEventListener('click', () => inp.focus());
        setTimeout(() => inp.focus(), 60);
      }
    });
  }

  /* ======================= 计算器 ======================= */
  function createCalculator() {
    return WM.create({
      appId: 'calculator', title: '计算器', icon: 'calculator', width: 340, height: 520, minWidth: 300, minHeight: 420,
      content: `<div class="calc">
        <div class="calc-head">${Icon.glyph('list')}<span>标准</span></div>
        <div class="calc-disp"><div class="calc-expr"></div><div class="calc-res">0</div></div>
        <div class="calc-grid"></div>
      </div>`,
      onMount(w, root) {
        const exprEl = root.querySelector('.calc-expr'), resEl = root.querySelector('.calc-res'), grid = root.querySelector('.calc-grid');
        let cur = '0', prev = null, op = null, reset = false, expr = '';
        const KEYS = [
          ['%', 'op'], ['CE', 'op'], ['C', 'op'], ['⌫', 'op'],
          ['1/x', 'op'], ['x²', 'op'], ['√x', 'op'], ['÷', 'op'],
          ['7'], ['8'], ['9'], ['×', 'op'],
          ['4'], ['5'], ['6'], ['−', 'op'],
          ['1'], ['2'], ['3'], ['+', 'op'],
          ['±'], ['0'], ['.'], ['=', 'eq']
        ];
        grid.innerHTML = KEYS.map(([k, c]) => `<button class="calc-key ${c || ''}" data-k="${k}">${k === '⌫' ? Icon.glyph('back') : k}</button>`).join('');
        const show = () => { resEl.textContent = cur; exprEl.textContent = expr; };
        const num = () => parseFloat(cur.replace(/,/g, ''));
        const calc = (a, b, o) => ({ '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b }[o]);
        const fmt = v => (Number.isFinite(v) ? String(+v.toPrecision(12)) : '除数不能为零');
        grid.addEventListener('click', e => {
          const b = e.target.closest('.calc-key');
          if (!b) return;
          const k = b.dataset.k;
          if (/^[0-9]$/.test(k)) {
            cur = (reset || cur === '0') ? k : (cur.length < 16 ? cur + k : cur);
            reset = false;
          } else if (k === '.') { if (!cur.includes('.')) cur += '.'; }
          else if (k === 'C') { cur = '0'; prev = null; op = null; expr = ''; }
          else if (k === 'CE') { cur = '0'; }
          else if (k === '⌫') { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
          else if (k === '±') { cur = String(-num()); }
          else if (k === '%') { cur = String(num() / 100); }
          else if (k === '1/x') { cur = fmt(1 / num()); }
          else if (k === 'x²') { cur = fmt(num() ** 2); }
          else if (k === '√x') { cur = fmt(Math.sqrt(num())); }
          else if (['+', '−', '×', '÷'].includes(k)) {
            if (prev != null && op && !reset) { cur = fmt(calc(prev, num(), op)); }
            prev = num(); op = k; reset = true;
            expr = `${prev} ${k}`;
          } else if (k === '=') {
            if (op && prev != null) { expr = `${prev} ${op} ${cur} =`; cur = fmt(calc(prev, num(), op)); prev = null; op = null; reset = true; }
          }
          show();
        });
      }
    });
  }

  /* ======================= 浏览器 ======================= */
  function createEdge() {
    return WM.create({
      appId: 'edge', title: 'Microsoft Edge', icon: 'edge', tabbed: true, width: 1080, height: 680, minWidth: 560, minHeight: 360,
      content: `<div class="edge">
        <div class="edge-bar">
          <button class="icon-btn" data-tip="后退">${Icon.glyph('arrow-left')}</button>
          <button class="icon-btn" data-tip="前进">${Icon.glyph('arrow-right')}</button>
          <button class="icon-btn" data-tip="刷新">${Icon.glyph('refresh')}</button>
          <button class="icon-btn" data-tip="主页">${Icon.glyph('home')}</button>
          <div class="edge-url">${Icon.glyph('lock')}<input placeholder="搜索或输入 Web 地址"></div>
          <button class="icon-btn" data-tip="收藏夹">${Icon.glyph('star')}</button>
          <button class="icon-btn" data-tip="扩展">${Icon.glyph('apps')}</button>
          <button class="icon-btn" data-tip="个人资料">${Icon.glyph('user')}</button>
          <button class="icon-btn" data-tip="设置及其他">${Icon.glyph('more')}</button>
        </div>
        <div class="edge-page"></div>
      </div>`,
      onMount(w, root) {
        w.tabsEl.innerHTML = `<div class="wtab active">${Icon.html('edge', 16).replace('<svg', '<svg class="ficon"')}<span class="tt">新标签页</span><span class="x">${Icon.glyph('close')}</span></div><button class="wtab-new">${Icon.glyph('plus')}</button>`;
        const page = root.querySelector('.edge-page'), url = root.querySelector('.edge-url input');
        const LINKS = [['GitHub', '#24292f', 'code'], ['Microsoft', '#0067b8', 'windows'], ['新闻', '#c30052', 'globe'], ['视频', '#7c4dff', 'play'], ['地图', '#107c10', 'map'], ['邮箱', '#0078d4', 'mail'], ['日历', '#d94b4b', 'calendar'], ['云盘', '#038387', 'cloud']];
        const newTab = () => {
          url.value = '';
          page.innerHTML = `<div class="edge-newtab">
            <div class="edge-logo">Microsoft <b>Edge</b></div>
            <div class="edge-search">${Icon.glyph('search')}<input placeholder="搜索 Web"></div>
            <div class="edge-links">${LINKS.map(l => `<div class="edge-link"><div class="ic" style="background:${l[1]}">${Icon.glyph(l[2])}</div><span>${l[0]}</span></div>`).join('')}</div>
          </div>`;
          const s = page.querySelector('.edge-search input');
          s.addEventListener('keydown', e => { if (e.key === 'Enter' && s.value.trim()) search(s.value.trim()); });
          page.querySelector('.edge-links').addEventListener('click', e => {
            const it = e.target.closest('.edge-link');
            if (it) search(it.textContent);
          });
        };
        const search = q => {
          url.value = 'https://www.bing.com/search?q=' + encodeURIComponent(q);
          w.tabsEl.querySelector('.tt').textContent = q + ' - 必应';
          page.innerHTML = `<div class="edge-results">
            <div class="q">${esc(q)}</div><div class="cnt">约 128,000 条结果（0.42 秒）</div>
            ${[1, 2, 3, 4].map(i => `<div class="edge-res"><div class="u">https://www.example.com/${i}</div><div class="ti">${esc(q)} — 相关结果 ${i}</div><div class="de">这是与“${esc(q)}”相关的演示搜索结果。网页版复刻中的浏览器无法加载真实站点，此处仅呈现 Edge 的界面布局与排版样式。</div></div>`).join('')}
          </div>`;
        };
        url.addEventListener('keydown', e => { if (e.key === 'Enter' && url.value.trim()) search(url.value.trim()); });
        root.querySelector('.edge-bar').addEventListener('click', e => { if (e.target.closest('[data-tip="主页"]')) newTab(); });
        newTab();
      }
    });
  }

  /* ======================= 照片查看器 ======================= */
  function createPhotos(opts) {
    const name = opts.name || '照片';
    const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return WM.create({
      appId: 'photos', title: `${name} - 照片`, icon: 'photos', width: 820, height: 560, minWidth: 380, minHeight: 300,
      content: `<div style="flex:1;min-height:0;display:grid;place-items:center;background:#0b0b0b;position:relative">
        <canvas style="max-width:92%;max-height:86%;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.6)"></canvas>
        <div style="position:absolute;bottom:14px;left:0;right:0;text-align:center;font-size:12px;color:var(--text-secondary)">${esc(name)}</div>
      </div>`,
      onMount(w, root) {
        const cv = root.querySelector('canvas');
        const W = 640, H = 400;
        cv.width = W; cv.height = H;
        const c = cv.getContext('2d');
        const g = c.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, `hsl(${hue},70%,28%)`);
        g.addColorStop(1, `hsl(${(hue + 60) % 360},75%,12%)`);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(255,255,255,.14)';
        for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(80 + i * 130, 90 + (i % 2) * 40, 30 + i * 6, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(0,0,0,.35)';
        c.beginPath(); c.moveTo(0, H); c.lineTo(0, 260); c.lineTo(160, 170); c.lineTo(320, 280); c.lineTo(470, 190); c.lineTo(W, 300); c.lineTo(W, H); c.fill();
      }
    });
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

  window.Apps = {
    explorer: { create: createExplorer, single: false },
    settings: { create: createSettings, single: true },
    notepad: { create: createNotepad, single: false },
    terminal: { create: createTerminal, single: false },
    calculator: { create: createCalculator, single: true },
    edge: { create: createEdge, single: false },
    photos: { create: createPhotos, single: false },
    about: { create: createAbout, single: true }
  };
})();
