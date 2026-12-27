/* Google Material 3 风格交互：涟漪反馈 + 按压缩放 + Dock 弹跳 */
(function () {
  if (window.__gMotion) return;
  window.__gMotion = true;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TARGETS = [
    'button', '.st-pin', '.st-rec', '.st-all-item', '.ctx-item', '.set-nav-item',
    '.mc-hslot', '.mc-islot', '.tray-btn', '.win-caption .cap', '.dicon', '.dk-btn'
  ].join(',');

  function rippleEl(el, clientX, clientY) {
    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    if (cs.overflow === 'visible') el.style.overflow = 'hidden';

    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, clientX - r.left));
    const y = Math.max(0, Math.min(r.height, clientY - r.top));
    const dx = Math.max(x, r.width - x), dy = Math.max(y, r.height - y);
    const d = Math.ceil(Math.sqrt(dx * dx + dy * dy) * 2);

    const rip = document.createElement('span');
    rip.className = 'g-ripple';
    // 亮色按钮上使用深色涟漪，保证可见
    const m = cs.backgroundColor.match(/[\d.]+/g);
    if (m) {
      const lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
      if (lum > 0.6 && (m[3] === undefined || +m[3] > .35)) rip.classList.add('g-ripple-dark');
    }
    rip.style.cssText = `left:${x}px;top:${y}px;width:${d}px;height:${d}px;`;
    for (const n of Array.from(el.children)) if (n.classList && n.classList.contains('g-ripple')) n.remove();
    el.appendChild(rip);
    const kill = () => rip.remove();
    rip.addEventListener('animationend', kill, { once: true });
    setTimeout(kill, 900);
  }

  function press(el) {
    if (reduce || !el || el.classList.contains('g-pressed')) return;
    el.classList.add('g-pressed');
    let done = false;
    const up = () => {
      if (done) return;
      done = true;
      el.classList.remove('g-pressed');
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    setTimeout(up, 700);
  }

  document.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    const el = e.target.closest && e.target.closest(TARGETS);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    if (el.closest('input, textarea, select')) return;
    rippleEl(el, e.clientX, e.clientY);
    press(el);
    // 任务栏图标点击弹跳（Material Emphasized）
    if (!reduce && el.classList.contains('dk-btn') && el.dataset.app) {
      el.classList.remove('g-bounce');
      void el.offsetWidth;
      el.classList.add('g-bounce');
      el.addEventListener('animationend', () => el.classList.remove('g-bounce'), { once: true });
    }
  }, { capture: true, passive: true });

  // 键盘触发 Space/Enter 时也给一个居中涟漪（无障碍）
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target && e.target.closest && e.target.closest(TARGETS);
    if (!el || el.tagName !== 'BUTTON') return;
    const r = el.getBoundingClientRect();
    rippleEl(el, r.left + r.width / 2, r.top + r.height / 2);
  }, true);
})();
