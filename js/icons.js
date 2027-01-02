/* ==========================================================================
   图标集：全部手绘 SVG（系统字形 24×24 线性图标 + 32×32 彩色应用图标）
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 线性字形（currentColor） ---------- */
  const S = (d, extra) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}>${d}</svg>`;
  const F = (d) => `<svg viewBox="0 0 24 24" fill="currentColor">${d}</svg>`;

  const G = {
    search: S('<circle cx="10.5" cy="10.5" r="6.2"/><path d="M15.2 15.2 20.5 20.5" stroke-width="1.8"/>'),
    taskview: S('<rect x="3.5" y="7" width="11.5" height="11.5" rx="2.2"/><path d="M9.5 7V5.6a2 2 0 0 1 2-2h7.3a2 2 0 0 1 2 2v7.3a2 2 0 0 1-2 2h-1.4"/>'),
    'chevron-up': S('<path d="M5.5 14.5 12 8l6.5 6.5"/>'),
    'chevron-down': S('<path d="M5.5 9.5 12 16l6.5-6.5"/>'),
    'chevron-left': S('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    'chevron-right': S('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
    'arrow-left': S('<path d="M20 12H4.5M10.5 6 4.5 12l6 6"/>'),
    'arrow-right': S('<path d="M4 12h15.5M13.5 6l6 6-6 6"/>'),
    'arrow-up': S('<path d="M12 20V4.5M6 10.5l6-6 6 6"/>'),
    refresh: S('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20.2 4.2v4.4h-4.4"/>'),
    plus: S('<path d="M12 4.5v15M4.5 12h15"/>'),
    close: S('<path d="M5 5l14 14M19 5 5 19"/>'),
    more: F('<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>'),
    wifi: S('<path d="M2.8 9.3a13.6 13.6 0 0 1 18.4 0"/><path d="M5.9 12.6a9.3 9.3 0 0 1 12.2 0"/><path d="M9 15.9a4.9 4.9 0 0 1 6 0"/><circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/>'),
    volume: S('<path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z" fill="currentColor"/><path d="M15 9.2a4 4 0 0 1 0 5.6"/><path d="M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>'),
    'volume-mute': S('<path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z" fill="currentColor"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>'),
    battery: S('<rect x="2.5" y="7.5" width="17" height="9" rx="2.4"/><rect x="4.6" y="9.6" width="9.5" height="4.8" rx="1" fill="currentColor" stroke="none"/><path d="M21.2 10.4v3.2" stroke-width="2"/>'),
    bell: S('<path d="M12 3.6a5.4 5.4 0 0 0-5.4 5.4v3.1L5 15.4v1.2h14v-1.2l-1.6-3.3V9A5.4 5.4 0 0 0 12 3.6z"/><path d="M9.9 19.4a2.2 2.2 0 0 0 4.2 0"/>'),
    power: S('<path d="M12 3.2v8.3"/><path d="M7.4 6.4a7.6 7.6 0 1 0 9.2 0"/>'),
    settings: S('<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" stroke-width="2"/>'),
    bluetooth: S('<path d="M7.5 7.5 16.5 16.5 12 21V3l4.5 4.5L7.5 16.5"/>'),
    airplane: F('<path d="M12 2.4c.9 0 1.6.9 1.6 2v5.2l7.4 4.3v2.1l-7.4-2.2v4.7l2.2 1.6v1.5L12 20.6l-3.8.9v-1.5l2.2-1.6v-4.7l-7.4 2.2v-2.1l7.4-4.3V4.4c0-1.1.7-2 1.6-2z"/>'),
    moon: S('<path d="M20 14.6A8.4 8.4 0 1 1 9.4 4 7 7 0 0 0 20 14.6z"/>'),
    accessibility: S('<circle cx="12" cy="4.6" r="1.9" fill="currentColor" stroke="none"/><path d="M4.6 8.6h14.8M12 8.6v5M12 13.6l-3 6.6M12 13.6l3 6.6"/>'),
    cast: S('<path d="M3 18.6a2.4 2.4 0 0 1 2.4 2.4M3 14.2a6.8 6.8 0 0 1 6.8 6.8M3 9.8a11.2 11.2 0 0 1 11.2 11.2"/><path d="M3 6.6V5.2A2.2 2.2 0 0 1 5.2 3h13.6A2.2 2.2 0 0 1 21 5.2v11.6a2.2 2.2 0 0 1-2.2 2.2H14"/>'),
    leaf: S('<path d="M19.4 3.6c-8.4 0-13.4 3.7-13.4 9.8a5.6 5.6 0 0 0 1.7 4c1.4-1.6 3.4-3.1 5.5-3.6-1.6 2.6-3.6 4.1-5.7 5.1 1 .5 2.2.8 3.6.8 5.2 0 8.3-4.6 8.3-11.1z"/>'),
    sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.4M12 19v2.4M2.6 12H5M19 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>'),
    pencil: S('<path d="M4 20.2l1.1-4.6L16.6 4.1a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.9L8.6 19.1z"/><path d="M14.8 5.9l3.4 3.4"/>'),
    home: S('<path d="M3.8 11.6 12 4.2l8.2 7.4v7.6a1.6 1.6 0 0 1-1.6 1.6h-3.4v-5.4H8.8v5.4H5.4a1.6 1.6 0 0 1-1.6-1.6z"/>'),
    image: S('<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><circle cx="8.6" cy="10" r="1.6"/><path d="M4.4 17.4 9.6 12l3.8 3.6 2-1.8 4.2 4"/>'),
    drive: S('<rect x="3" y="8" width="18" height="8" rx="2.2"/><path d="M6.6 12h.01M9.6 12h.01"/>'),
    cloud: S('<path d="M7.4 18.4a4.4 4.4 0 0 1-.6-8.76 5.6 5.6 0 0 1 10.7 1.5 3.7 3.7 0 0 1-.9 7.26z"/>'),
    pc: S('<rect x="3" y="4.6" width="18" height="12" rx="2.2"/><path d="M9 20h6M12 16.6V20"/>'),
    recycle: S('<path d="M6.6 7.6h10.8M9.4 7.6V6a1.4 1.4 0 0 1 1.4-1.4h2.4A1.4 1.4 0 0 1 14.6 6v1.6M7.8 7.6l.8 11.6a1.8 1.8 0 0 0 1.8 1.6h3.2a1.8 1.8 0 0 0 1.8-1.6l.8-11.6"/>'),
    cut: S('<circle cx="6.4" cy="6.4" r="2.6"/><circle cx="6.4" cy="17.6" r="2.6"/><path d="M8.6 8.2 20 18M8.6 15.8 20 6"/>'),
    copy: S('<rect x="8.2" y="8.2" width="11.4" height="11.4" rx="2"/><path d="M5.6 15.6A1.6 1.6 0 0 1 4 14V5.6A1.6 1.6 0 0 1 5.6 4H14a1.6 1.6 0 0 1 1.6 1.6"/>'),
    paste: S('<path d="M9.2 4.6H7A1.6 1.6 0 0 0 5.4 6.2v13.2A1.6 1.6 0 0 0 7 21h10a1.6 1.6 0 0 0 1.6-1.6V6.2A1.6 1.6 0 0 0 17 4.6h-2.2"/><rect x="9.2" y="3" width="5.6" height="3.4" rx="1.2"/>'),
    share: S('<path d="M12 15.2V4.2M8 8.2l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
    trash: S('<path d="M4.6 7h14.8M9.4 7V5.2A1.4 1.4 0 0 1 10.8 3.8h2.4A1.4 1.4 0 0 1 14.6 5.2V7M6.6 7l.8 11.6a1.9 1.9 0 0 0 1.9 1.7h5.4a1.9 1.9 0 0 0 1.9-1.7L17.4 7"/>'),
    info: S('<circle cx="12" cy="12" r="8.4"/><path d="M12 11.2v5.4M12 7.6v.01"/>'),
    check: S('<path d="M4.6 12.6l4.8 4.8L19.4 6.8" stroke-width="1.8"/>'),
    grid: S('<rect x="4" y="4" width="6.6" height="6.6" rx="1.4"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.4"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.4"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.4"/>'),
    list: S('<path d="M4 6.4h16M4 12h16M4 17.6h16"/>'),
    details: S('<path d="M4 6.4h2M4 12h2M4 17.6h2M9.4 6.4H20M9.4 12H20M9.4 17.6H20"/>'),
    pin: S('<path d="M9.4 3.8h5.2l-.8 5.2 3 3.6H7.2l3-3.6z"/><path d="M12 12.6v7.6"/>'),
    user: S('<circle cx="12" cy="8" r="3.8"/><path d="M4.6 20.4a7.4 7.4 0 0 1 14.8 0"/>'),
    star: S('<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.8L12 17l-5.3 2.7 1.1-5.8L3.5 9.8l5.9-.8z"/>'),
    clock: S('<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 2"/>'),
    calendar: S('<rect x="3.6" y="5" width="16.8" height="15.4" rx="2.2"/><path d="M3.6 9.6h16.8M8 3.4v3.2M16 3.4v3.2"/>'),
    globe: S('<circle cx="12" cy="12" r="8.4"/><path d="M3.6 12h16.8M12 3.6c2.4 2.4 3.6 5.2 3.6 8.4s-1.2 6-3.6 8.4c-2.4-2.4-3.6-5.2-3.6-8.4s1.2-6 3.6-8.4z"/>'),
    terminal: S('<rect x="3" y="4.6" width="18" height="14.8" rx="2.2"/><path d="M7.4 9.6l3 2.8-3 2.8M13 15.4h4"/>'),
    doc: S('<path d="M6.4 3.4h7.2l4 4v12.2a1 1 0 0 1-1 1h-10.2a1 1 0 0 1-1-1V4.4a1 1 0 0 1 1-1z"/><path d="M13.6 3.4v4h4"/>'),
    sort: S('<path d="M7.4 4.4v15M7.4 19.4l-3-3M7.4 19.4l3-3M16.6 19.6v-15M16.6 4.6l-3 3M16.6 4.6l3 3"/>'),
    filter: S('<path d="M4 5.6h16l-6.2 7v5.6l-3.6 1.8V12.6z"/>'),
    'zoom-in': S('<circle cx="10.6" cy="10.6" r="6.2"/><path d="M15.2 15.2 20.5 20.5M10.6 8v5.2M8 10.6h5.2"/>'),
    'zoom-out': S('<circle cx="10.6" cy="10.6" r="6.2"/><path d="M15.2 15.2 20.5 20.5M8 10.6h5.2"/>'),
    mic: S('<rect x="9" y="3.4" width="6" height="10.4" rx="3"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8v3"/>'),
    chat: S('<path d="M4.4 6.2A2.2 2.2 0 0 1 6.6 4h10.8a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H10l-4.2 3.6v-3.6H6.6a2.2 2.2 0 0 1-2.2-2.2z"/>'),
    heart: S('<path d="M12 20s-7.4-4.4-7.4-9.6A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.4 2.8C19.4 15.6 12 20 12 20z"/>'),
    play: F('<path d="M7.4 4.6v14.8a.8.8 0 0 0 1.2.7l12-7.4a.8.8 0 0 0 0-1.4l-12-7.4a.8.8 0 0 0-1.2.7z"/>'),
    lock: S('<rect x="4.6" y="10.4" width="14.8" height="9.6" rx="2"/><path d="M8.2 10.4V7.6a3.8 3.8 0 0 1 7.6 0v2.8"/>'),
    eye: S('<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    link: S('<path d="M10.4 13.6a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.4 1.4"/><path d="M13.6 10.4a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.4-1.4"/>'),
    download: S('<path d="M12 4v11M7.4 10.6 12 15.2l4.6-4.6"/><path d="M5 19.4h14"/>'),
    apps: F('<circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'),
    all: S('<path d="M4 6.4h2.4M4 12h2.4M4 17.6h2.4M10 6.4h10M10 12h10M10 17.6h10"/>'),
    'back-sm': S('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    back: S('<path d="M9.4 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9L3.6 12z"/><path d="M11.6 10.2l4 3.6M15.6 10.2l-4 3.6"/>'),
    sleep: S('<path d="M20 14.6A8.4 8.4 0 1 1 9.4 4 7 7 0 0 0 20 14.6z"/>'),
    mail: S('<rect x="3.4" y="5.6" width="17.2" height="12.8" rx="2"/><path d="M4.4 7.4 12 12.6l7.6-5.2"/>'),
    pause: F('<rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/>'),
    'skip-prev': F('<rect x="5" y="5.4" width="2.6" height="13.2" rx="1"/><path d="M19 6.2v11.6a.7.7 0 0 1-1.1.6L9.4 12.6a.7.7 0 0 1 0-1.2l8.5-5.8a.7.7 0 0 1 1.1.6z"/>'),
    'skip-next': F('<rect x="16.4" y="5.4" width="2.6" height="13.2" rx="1"/><path d="M5 6.2v11.6a.7.7 0 0 0 1.1.6l8.5-5.8a.7.7 0 0 0 0-1.2L6.1 5.6A.7.7 0 0 0 5 6.2z"/>'),
    send: S('<path d="M20.6 3.4 10.4 13.6M20.6 3.4l-6.4 17.2-3.8-7-7-3.8z"/>'),
    brush: S('<path d="M14.4 4.6 19.4 9.6 9.8 19.2H4.8v-5z"/><path d="M12.6 6.4l5 5"/>'),
    eraser: S('<path d="M8.6 19.4 3.8 14.6a1.8 1.8 0 0 1 0-2.6l8.4-8.4a1.8 1.8 0 0 1 2.6 0l5.6 5.6a1.8 1.8 0 0 1 0 2.6l-7.6 7.6z"/><path d="M9.4 9.2l7.6 7.6M8.6 19.4h11"/>'),
    circle: S('<circle cx="12" cy="12" r="7.6"/>'),
    square: S('<rect x="4.8" y="4.8" width="14.4" height="14.4" rx="1.6"/>'),
    line: S('<path d="M5 19 19 5"/>'),
    undo: S('<path d="M8.4 5.4 4 9.8l4.4 4.4"/><path d="M4 9.8h10a6 6 0 0 1 0 12h-3"/>'),
    redo: S('<path d="M15.6 5.4 20 9.8l-4.4 4.4"/><path d="M20 9.8H10a6 6 0 0 0 0 12h3"/>'),
    save: S('<path d="M5 4.6h11.2L19.4 7.8V19a.8.8 0 0 1-.8.8H5.4a.8.8 0 0 1-.8-.8V5.4a.8.8 0 0 1 .8-.8z"/><path d="M8 4.6v4.6h7V4.6M7.6 19.8v-5.4h8.8v5.4"/>'),
    timer: S('<circle cx="12" cy="13.4" r="7.2"/><path d="M12 9.8v3.6l2.4 1.6M9.6 3.2h4.8"/>'),
    alarm: S('<circle cx="12" cy="13" r="7.2"/><path d="M12 9.4V13l2.6 1.8M4.6 5.4 7 3.4M19.4 5.4 17 3.4"/>'),
    stopwatch: S('<circle cx="12" cy="13.6" r="7"/><path d="M12 10.2v3.4l2.2 1.4M10 3.2h4M12 3.2v3.4M18.4 7.6l1.4-1.4"/>'),
    reply: S('<path d="M9.6 6.4 4.4 11.6l5.2 5.2"/><path d="M4.4 11.6h9.2a5.8 5.8 0 0 1 5.8 5.8v1"/>'),
    forward: S('<path d="M14.4 6.4l5.2 5.2-5.2 5.2"/><path d="M19.6 11.6h-9.2a5.8 5.8 0 0 0-5.8 5.8v1"/>'),
    flag: S('<path d="M6 20.4V4.4M6 5.2h11.4l-2 3.4 2 3.4H6"/>'),
    'star-fill': F('<path d="m12 3.4 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.3l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z"/>'),
    'music-note': S('<path d="M9.4 17.6V6.2l9.2-2v11.4"/><circle cx="6.8" cy="17.6" r="2.6"/><circle cx="16" cy="15.6" r="2.6"/>'),
    camera: S('<path d="M4.6 8.6h3l1.6-2.4h5.6l1.6 2.4h3a1.4 1.4 0 0 1 1.4 1.4v8a1.4 1.4 0 0 1-1.4 1.4H4.6a1.4 1.4 0 0 1-1.4-1.4v-8A1.4 1.4 0 0 1 4.6 8.6z"/><circle cx="12" cy="13.6" r="3.4"/>'),
    drop: S('<path d="M12 3.6c3.4 3.6 5.6 6.6 5.6 9.6a5.6 5.6 0 0 1-11.2 0c0-3 2.2-6 5.6-9.6z"/>'),
    text: S('<path d="M5.6 6.4V4.8h12.8v1.6M12 4.8v14.4M9.2 19.2h5.6"/>'),
    fullscreen: S('<path d="M4.6 9V4.6H9M15 4.6h4.4V9M19.4 15v4.4H15M9 19.4H4.6V15"/>'),
    attach: S('<path d="M19.4 11.2 12 18.6a4.4 4.4 0 0 1-6.2-6.2l7.6-7.6a2.9 2.9 0 0 1 4.1 4.1l-7.5 7.5a1.4 1.4 0 0 1-2-2l6.8-6.8"/>'),
    'window-min': '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><path d="M0 5h10"/></svg>',
    'window-max': '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><rect x=".5" y=".5" width="9" height="9" rx="1.2"/></svg>',
    'window-restore': '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><path d="M2.5 2.5V1.6a1.1 1.1 0 0 1 1.1-1.1h5.3a1.1 1.1 0 0 1 1.1 1.1v5.3a1.1 1.1 0 0 1-1.1 1.1H7.5"/><rect x=".5" y="2.5" width="7" height="7" rx="1.2"/></svg>',
    'window-close': '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><path d="M0 0l10 10M10 0 0 10"/></svg>',
    'window-menu': '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><path d="M0 5h10"/></svg>',
    keyboard: S('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7 14h10"/>'),
    shield: S('<path d="M12 3 4.8 5.8v5.4c0 4.4 3 8 7.2 9.4 4.2-1.4 7.2-5 7.2-9.4V5.8z"/><path d="m9.2 11.8 2.1 2.1 3.9-4"/>'),
    palette: S('<path d="M12 3a9 9 0 1 0 0 18c1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7z"/><circle cx="7.6" cy="11.2" r="1"/><circle cx="10.4" cy="7.6" r="1"/><circle cx="14.8" cy="8" r="1"/><circle cx="17.4" cy="11.4" r="1"/>'),
    'map-pin': S('<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    activity: S('<path d="M3 12h4l2.6-6 4 12 2.6-6H21"/>'),
    sparkles: S('<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
    megaphone: S('<path d="M4 10v4a1 1 0 0 0 1 1h2l3 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M13 8a5 5 0 0 1 0 8M16 5.5a9 9 0 0 1 0 13"/>'),
    windows: F('<rect x="2" y="2" width="9.4" height="9.4" rx=".6"/><rect x="12.6" y="2" width="9.4" height="9.4" rx=".6"/><rect x="2" y="12.6" width="9.4" height="9.4" rx=".6"/><rect x="12.6" y="12.6" width="9.4" height="9.4" rx=".6"/>')
  };

  /* ---------- 彩色应用图标（32×32） ---------- */
  const grad = (id, a, b, dir) =>
    `<linearGradient id="${id}" x1="0" y1="${dir === 'h' ? 0 : 0}" x2="${dir === 'h' ? 1 : 0}" y2="${dir === 'h' ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const A = (defs, body) => `<svg viewBox="0 0 32 32"><defs>${defs}</defs>${body}</svg>`;

  const folderBack = 'M3 8.6A2.6 2.6 0 0 1 5.6 6h6.1a2 2 0 0 1 1.5.7l1.6 1.8h11.6A2.6 2.6 0 0 1 29 11.1v13.3a2.6 2.6 0 0 1-2.6 2.6H5.6A2.6 2.6 0 0 1 3 24.4z';
  const folderFront = 'M3 13.6A2.6 2.6 0 0 1 5.6 11h20.8a2.6 2.6 0 0 1 2.6 2.6v10.8a2.6 2.6 0 0 1-2.6 2.6H5.6A2.6 2.6 0 0 1 3 24.4z';
  const page = 'M7 3.6h10.6L25 11v17.4a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.6a1 1 0 0 1 1-1z';

  const APPS = {
    explorer: A(
      grad('g-ex1', '#F3B440', '#DC9620') + grad('g-ex2', '#FFE38A', '#FFC53A') + grad('g-ex3', '#55B0F5', '#1C6DC2'),
      `<path d="${folderBack}" fill="url(#g-ex1)"/><path d="${folderFront}" fill="url(#g-ex2)"/>` +
      `<path d="M9.6 20.4a1.6 1.6 0 0 1 1.6-1.6h9.6a1.6 1.6 0 0 1 1.6 1.6v4.2a1.6 1.6 0 0 1-1.6 1.6h-9.6a1.6 1.6 0 0 1-1.6-1.6z" fill="url(#g-ex3)"/>` +
      `<path d="M11.2 21.6h9.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>`
    ),
    folder: A(
      grad('g-fd1', '#FFE38A', '#FFC53A'),
      `<path d="${folderBack}" fill="#DC9620"/><path d="${folderFront}" fill="url(#g-fd1)"/>`
    ),
    settings: (() => {
      const gear = (cx, cy, teeth, ro, ri) => {
        const step = (Math.PI * 2) / teeth;
        let d = '';
        for (let i = 0; i < teeth; i++) {
          const a = i * step;
          const pts = [[ri, a - step * 0.3], [ro, a - step * 0.17], [ro, a + step * 0.17], [ri, a + step * 0.3]];
          pts.forEach(([r, ang], j) => {
            const x = cx + r * Math.cos(ang), y = cy + r * Math.sin(ang);
            d += (i === 0 && j === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
          });
        }
        return d + 'Z';
      };
      return A(
        grad('g-st1', '#B9C0CA', '#6F7784') + grad('g-st2', '#8E96A3', '#5C6470'),
        `<path fill-rule="evenodd" d="${gear(16, 16, 8, 13.4, 10.4)}M16 20.6a4.6 4.6 0 1 0 0-9.2a4.6 4.6 0 0 0 0 9.2z" fill="url(#g-st1)"/>` +
        `<circle cx="16" cy="16" r="7.6" fill="none" stroke="url(#g-st2)" stroke-width="1.6"/>` +
        `<circle cx="16" cy="16" r="2.6" fill="#59606C"/>`
      );
    })(),
    edge: A(
      grad('g-ed1', '#1E9FE0', '#0A4FA0') + grad('g-ed2', '#39C6F4', '#2C7FE0', 'h') + grad('g-ed3', '#3FD673', '#1FA9C9', 'h'),
      `<circle cx="16" cy="16" r="13" fill="url(#g-ed1)"/>` +
      `<path d="M3.2 15.6C4 9.4 9.2 4.6 15.6 4.6c5.2 0 9.4 3.2 11 7.8-2.2-1.6-4.9-2.4-7.8-2.4-6.4 0-11.4 4-12.6 9.4-.4-1.2-.8-2.4-3-3.8z" fill="url(#g-ed2)"/>` +
      `<path d="M28.8 17.4c-.9 5.9-6 10.2-12 10.2-4.6 0-8.6-2.4-10.6-6 2.4 1.4 5.2 2 8.2 2 5.6 0 10.2-3 11.6-7.4.6-1.6.9-3.2.9-4.8 1.2.9 1.9 3.4 1.9 6z" fill="url(#g-ed3)"/>` +
      `<path d="M15.6 20.6c-2.4 0-4.2-1.6-4.2-3.8 0-2.4 2-4 4.6-4h9.4c.5 1.2.7 2.5.7 3.8 0 4.4-4.4 8-10.5 8z" fill="#0B4C9E" fill-opacity=".55"/>`
    ),
    store: A(
      grad('g-sh1', '#FFFFFF', '#E4E8EE'),
      `<path d="M11.4 11.6V9.2a4.6 4.6 0 0 1 9.2 0v2.4" stroke="#8D96A3" stroke-width="2" fill="none"/>` +
      `<path d="M5.6 10.6h20.8l-1.2 15.4a2.6 2.6 0 0 1-2.6 2.4H9.4a2.6 2.6 0 0 1-2.6-2.4z" fill="url(#g-sh1)"/>` +
      `<rect x="10.4" y="14" width="5" height="5" fill="#F25022"/><rect x="16.6" y="14" width="5" height="5" fill="#7FBA00"/>` +
      `<rect x="10.4" y="20.2" width="5" height="5" fill="#00A4EF"/><rect x="16.6" y="20.2" width="5" height="5" fill="#FFB900"/>`
    ),
    notepad: A(
      grad('g-np1', '#FFFFFF', '#E8EEF6'),
      `<path d="M6 6.6A2.6 2.6 0 0 1 8.6 4h14.8A2.6 2.6 0 0 1 26 6.6V25a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 25z" fill="url(#g-np1)"/>` +
      `<path d="M6 6.6A2.6 2.6 0 0 1 8.6 4h14.8A2.6 2.6 0 0 1 26 6.6V10H6z" fill="#3C7BD9"/>` +
      `<rect x="10" y="14" width="12" height="2" rx="1" fill="#9DB7DD"/><rect x="10" y="18.4" width="12" height="2" rx="1" fill="#9DB7DD"/><rect x="10" y="22.8" width="7.6" height="2" rx="1" fill="#9DB7DD"/>`
    ),
    terminal: A(
      grad('g-tm1', '#2B2B2B', '#161616'),
      `<rect x="3" y="5" width="26" height="22" rx="3.2" fill="url(#g-tm1)"/>` +
      `<path d="M3 8.2A3.2 3.2 0 0 1 6.2 5h19.6A3.2 3.2 0 0 1 29 8.2V10H3z" fill="#4A4A4A"/>` +
      `<path d="M8.4 15.4l4.6 3.8-4.6 3.8" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M15.6 23h6.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`
    ),
    calculator: A(
      grad('g-cc1', '#F4F6F9', '#D3D9E1'),
      `<rect x="6" y="3" width="20" height="26" rx="3.2" fill="url(#g-cc1)"/>` +
      `<rect x="9" y="6" width="14" height="6.4" rx="1.6" fill="#2B3038"/>` +
      `<rect x="9" y="14.6" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="14" y="14.6" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="19" y="14.6" width="4" height="3.4" rx="1" fill="#6B7482"/>` +
      `<rect x="9" y="19.2" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="14" y="19.2" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="19" y="19.2" width="4" height="3.4" rx="1" fill="#6B7482"/>` +
      `<rect x="9" y="23.8" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="14" y="23.8" width="4" height="3.4" rx="1" fill="#6B7482"/><rect x="19" y="23.8" width="4" height="3.4" rx="1" fill="#0078D4"/>`
    ),
    photos: A(
      grad('g-ph1', '#5CC0F8', '#1B74D6'),
      `<rect x="4" y="6" width="24" height="20" rx="3.2" fill="url(#g-ph1)"/>` +
      `<circle cx="21.4" cy="11.6" r="2.6" fill="#FFE27A"/>` +
      `<path d="M4 21.4l6.6-7.2 5.2 5.4 3.4-3.2 8.8 8.4V23a3.2 3.2 0 0 1-3.2 3.2H7.2A3.2 3.2 0 0 1 4 23z" fill="#2FBF71"/>` +
      `<path d="M4 23.4l4.4-4.8 3.6 3.6-2 4H7.2A3.2 3.2 0 0 1 4 23.4z" fill="#1E9E5C"/>`
    ),
    clock: A(
      grad('g-ck1', '#3D8FE0', '#1C5FBF'),
      `<circle cx="16" cy="16" r="12.6" fill="url(#g-ck1)"/><circle cx="16" cy="16" r="9.6" fill="#F5F7FA"/>` +
      `<path d="M16 9.6V16l4.2 2.6" stroke="#2B3038" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="16" r="1.4" fill="#2B3038"/>`
    ),
    paint: A(
      '',
      `<path d="M16 4.2c-6.6 0-12 4.9-12 11 0 6.1 5.4 11 12 11 1.4 0 2.5-1.1 2.5-2.5 0-.7-.3-1.3-.7-1.8-.4-.4-.6-1-.6-1.6 0-1.3 1.1-2.4 2.4-2.4H22c3.3 0 6-2.7 6-6 0-4.4-5.4-7.7-12-7.7z" fill="#F2B84B"/>` +
      `<circle cx="10" cy="14" r="2.1" fill="#E5484D"/><circle cx="14.6" cy="10.2" r="2.1" fill="#3E9B4F"/><circle cx="20" cy="12.4" r="2.1" fill="#3B82F6"/><circle cx="20.6" cy="18.4" r="2.1" fill="#8B5CF6"/>`
    ),
    camera: A(
      grad('g-cm1', '#5A6573', '#39424E'),
      `<path d="M11 8.6l1.6-3h6.8l1.6 3z" fill="#4A5563"/>` +
      `<rect x="3.6" y="8.6" width="24.8" height="16.8" rx="3.2" fill="url(#g-cm1)"/>` +
      `<circle cx="16" cy="17" r="5.4" fill="#1F2933"/><circle cx="16" cy="17" r="3.2" fill="#4CC2FF"/><circle cx="25" cy="12" r="1.2" fill="#E5484D"/>`
    ),
    mail: A(
      grad('g-ml1', '#3C8FE6', '#1B5FBF'),
      `<rect x="3.6" y="6.6" width="24.8" height="18.8" rx="3.2" fill="url(#g-ml1)"/>` +
      `<path d="M5.2 9.6 16 17l10.8-7.4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    calendar: A(
      '',
      `<rect x="4.6" y="6" width="22.8" height="21.4" rx="3.2" fill="#F4F6F9"/>` +
      `<path d="M4.6 9.2A3.2 3.2 0 0 1 7.8 6h16.4a3.2 3.2 0 0 1 3.2 3.2v3.4H4.6z" fill="#D94B4B"/>` +
      `<rect x="8.6" y="16" width="3.4" height="3.4" rx="1" fill="#9AA3AF"/><rect x="14.3" y="16" width="3.4" height="3.4" rx="1" fill="#9AA3AF"/><rect x="20" y="16" width="3.4" height="3.4" rx="1" fill="#9AA3AF"/>` +
      `<rect x="8.6" y="21.2" width="3.4" height="3.4" rx="1" fill="#9AA3AF"/><rect x="14.3" y="21.2" width="3.4" height="3.4" rx="1" fill="#9AA3AF"/>`
    ),
    music: A(
      grad('g-ms1', '#F0555A', '#C62F3A'),
      `<path d="M12.4 22.6a3.6 3.6 0 1 1-2.2-3.3V7.4l12.4-2.6v12.6a3.6 3.6 0 1 1-2.2-3.3V9.4l-8 1.7z" fill="url(#g-ms1)"/>`
    ),
    video: A(
      grad('g-vd1', '#8B5CF6', '#5B32D6'),
      `<rect x="3.6" y="6.6" width="24.8" height="18.8" rx="3.2" fill="url(#g-vd1)"/><path d="M13 11.4v9.2l8.4-4.6z" fill="#fff"/>`
    ),
    todo: A(
      grad('g-td1', '#3C8FE6', '#1B5FBF'),
      `<rect x="4.6" y="4" width="22.8" height="24" rx="3.2" fill="url(#g-td1)"/>` +
      `<path d="M9.8 12.6l3 3 6.2-6.6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M9.8 21.4h12.4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-opacity=".8"/>`
    ),
    map: A(
      grad('g-mp1', '#3ED07F', '#1E9E5C'),
      `<path d="M16 3c-5 0-9 3.9-9 8.8 0 6.3 7.4 15 8.3 15.9.4.4 1 .4 1.4 0C17.6 26.8 25 18.1 25 11.8 25 6.9 21 3 16 3z" fill="url(#g-mp1)"/><circle cx="16" cy="11.6" r="3.6" fill="#fff"/>`
    ),
    code: A(
      grad('g-cd1', '#27364A', '#182232'),
      `<rect x="4" y="4" width="24" height="24" rx="5.4" fill="url(#g-cd1)"/>` +
      `<path d="M12.6 11.2 8.2 16l4.4 4.8M19.4 11.2 23.8 16l-4.4 4.8" stroke="#4CC2FF" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    recycle: A(
      grad('g-rc1', '#EEF1F5', '#CBD2DB'),
      `<path d="M9 10.4h14l-1.3 15a2.3 2.3 0 0 1-2.3 2.1h-6.8a2.3 2.3 0 0 1-2.3-2.1z" fill="url(#g-rc1)"/>` +
      `<path d="M6.8 10.4h18.4" stroke="#AEB6C2" stroke-width="2.2" stroke-linecap="round"/><path d="M12 7.4h8" stroke="#AEB6C2" stroke-width="2.2" stroke-linecap="round"/>` +
      `<path d="M12.8 18l3.2-3.2 3.2 3.2M19.2 21.6 16 24.8l-3.2-3.2" stroke="#2B7CD3" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    thispc: A(
      grad('g-pc1', '#55C4FF', '#0A6FD0'),
      `<rect x="3.6" y="5.6" width="24.8" height="16" rx="2.6" fill="#2B3038"/>` +
      `<rect x="5.4" y="7.4" width="21.2" height="12.4" rx="1.2" fill="url(#g-pc1)"/>` +
      `<path d="M12.6 21.6h6.8l1.4 3.2H11.2z" fill="#9AA3AF"/><rect x="8.6" y="24.4" width="14.8" height="2.2" rx="1.1" fill="#9AA3AF"/>`
    ),
    drive: A(
      grad('g-dr1', '#E9EDF1', '#BFC7D1'),
      `<rect x="3.6" y="10.6" width="24.8" height="10.8" rx="2.6" fill="url(#g-dr1)"/>` +
      `<path d="M3.6 13.2a2.6 2.6 0 0 1 2.6-2.6h19.6a2.6 2.6 0 0 1 2.6 2.6v1.8H3.6z" fill="#F4F6F9"/>` +
      `<circle cx="7.8" cy="18" r="1.3" fill="#2FBF71"/><rect x="19.4" y="17.2" width="6.2" height="1.7" rx=".85" fill="#8A93A0"/>`
    ),
    onedrive: A(
      grad('g-od1', '#3C8FE6', '#1B5FBF'),
      `<path d="M10.4 24.4a5.6 5.6 0 0 1-.7-11.16 7.2 7.2 0 0 1 13.7 1.4 5 5 0 0 1-.8 9.76z" fill="url(#g-od1)"/>`
    ),
    txt: A(
      '',
      `<path d="${page}" fill="#F4F6F9"/><path d="M17.6 3.6V11H25z" fill="#C9D0D9"/>` +
      `<rect x="9.4" y="14.6" width="12.4" height="1.9" rx=".95" fill="#9AA3AF"/><rect x="9.4" y="18.8" width="12.4" height="1.9" rx=".95" fill="#9AA3AF"/><rect x="9.4" y="23" width="7.6" height="1.9" rx=".95" fill="#9AA3AF"/>`
    ),
    html: A(
      '',
      `<path d="${page}" fill="#F4F6F9"/><path d="M17.6 3.6V11H25z" fill="#C9D0D9"/>` +
      `<rect x="7.4" y="13.2" width="17.2" height="11.4" rx="2" fill="#0A64C8"/>` +
      `<path d="M12.8 16.2l-2.8 2.7 2.8 2.7M19.2 16.2l2.8 2.7-2.8 2.7M16.9 15.6l-1.8 6.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    img: A(
      '',
      `<path d="${page}" fill="#F4F6F9"/><path d="M17.6 3.6V11H25z" fill="#C9D0D9"/>` +
      `<rect x="9.2" y="15" width="12.8" height="10" rx="1.6" fill="#4FB4F5"/><circle cx="18.4" cy="18.4" r="1.4" fill="#FFE27A"/>` +
      `<path d="M9.2 22.4l3.4-3.4 2.6 2.6 1.6-1.4 5.2 4.6v.2a1.6 1.6 0 0 1-1.6 1.6H10.8a1.6 1.6 0 0 1-1.6-1.6z" fill="#2FBF71"/>`
    ),
    doc: A(
      '',
      `<path d="${page}" fill="#F4F6F9"/><path d="M17.6 3.6V11H25z" fill="#C9D0D9"/>` +
      `<rect x="9.2" y="13.6" width="12.8" height="7.6" rx="1.4" fill="#2B579A"/>` +
      `<path d="M11.8 15.4l1.4 4.2 1.4-4.2M16.6 15.4l1.4 4.2 1.4-4.2" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="9.4" y="23.6" width="12.4" height="1.9" rx=".95" fill="#9AA3AF"/>`
    ),
    zip: A(
      '',
      `<path d="${page}" fill="#F4F6F9"/><path d="M17.6 3.6V11H25z" fill="#C9D0D9"/>` +
      `<rect x="13.4" y="5" width="3.6" height="2.4" rx=".8" fill="#E0A82E"/><rect x="13.4" y="8.6" width="3.6" height="2.4" rx=".8" fill="#E0A82E"/><rect x="13.4" y="12.2" width="3.6" height="2.4" rx=".8" fill="#E0A82E"/><rect x="13.4" y="15.8" width="3.6" height="2.4" rx=".8" fill="#E0A82E"/>` +
      `<rect x="12.6" y="19.6" width="5.2" height="5.6" rx="1.4" fill="#8A93A0"/>`
    ),
    notes: A(
      '',
      `<rect x="5" y="4" width="22" height="24" rx="3.2" fill="#FFE27A"/><path d="M5 7.2A3.2 3.2 0 0 1 8.2 4h15.6A3.2 3.2 0 0 1 27 7.2v3.4H5z" fill="#F2B84B"/>` +
      `<rect x="9" y="14" width="14" height="2" rx="1" fill="#B88A2A"/><rect x="9" y="18.4" width="14" height="2" rx="1" fill="#B88A2A"/><rect x="9" y="22.8" width="8.6" height="2" rx="1" fill="#B88A2A"/>`
    ),
    chat: A(
      grad('g-ch1', '#6B6FD6', '#3B3E8F'),
      `<rect x="4" y="5" width="24" height="17" rx="4" fill="url(#g-ch1)"/><path d="M9 21.4v5.2l5.4-5.2z" fill="#3B3E8F"/>` +
      `<path d="M9.6 11h12.8M9.6 15.2h8.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`
    ),
    xbox: A(
      grad('g-xb1', '#3ED07F', '#107C10'),
      `<circle cx="16" cy="16" r="13" fill="url(#g-xb1)"/>` +
      `<path d="M9.4 8.2c2.2 1.6 4.4 4 6.6 7 2.2-3 4.4-5.4 6.6-7M8.6 23.4c2-2.6 4.4-5 7.4-7.6 3 2.6 5.4 5 7.4 7.6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    ),
    cards: A(
      '',
      `<rect x="6.6" y="6" width="13.6" height="19" rx="2.2" fill="#F4F6F9" transform="rotate(-12 13 15)"/>` +
      `<rect x="12" y="6.4" width="13.6" height="19" rx="2.2" fill="#fff" stroke="#C9D0D9" stroke-width="1"/>` +
      `<path d="M18.8 11.2c1.6 1.8 2.4 3 2.4 4.1a2.4 2.4 0 0 1-4.8 0c0-1.1.8-2.3 2.4-4.1z" fill="#E5484D"/>` +
      `<path d="M15.6 20.6h6.4" stroke="#9AA3AF" stroke-width="1.6" stroke-linecap="round"/>`
    ),
    gamepad: A(
      grad('g-gp1', '#5B6472', '#2B3038'),
      `<path d="M9.6 9h12.8a5.6 5.6 0 0 1 5.5 6.6l-1 5a3.4 3.4 0 0 1-5.8 1.6l-1.6-2.4h-7l-1.6 2.4A3.4 3.4 0 0 1 5.1 20.6l-1-5A5.6 5.6 0 0 1 9.6 9z" fill="url(#g-gp1)"/>` +
      `<path d="M10.4 13.4v4M8.4 15.4h4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>` +
      `<circle cx="20" cy="14.2" r="1.3" fill="#4CC2FF"/><circle cx="22.6" cy="16.6" r="1.3" fill="#E5484D"/>`
    ),
    minecraft: A(
      '',
      `<path d="M16 3.6 28 9.8v12.4L16 28.4 4 22.2V9.8z" fill="#6B4A2F"/>` +
      `<path d="M16 3.6 28 9.8 16 16 4 9.8z" fill="#74C947"/>` +
      `<path d="M16 16v12.4l12-6.2V9.8z" fill="#8A5A35"/>` +
      `<path d="M4 9.8 16 16v12.4L4 22.2z" fill="#5E3F28"/>` +
      `<path d="M8.4 7.6l3.2-1.6 3 1.6-3.2 1.7zM20.2 8.4l2.8 1.4-2.6 1.4-2.8-1.4z" fill="#4E9E2E"/>` +
      `<path d="M19.4 18.6l3-1.5v3.1l-3 1.6zM9 17.4l3 1.6v3.2l-3-1.6z" fill="#4A301D"/>`
    ),
    forza: A(
      grad('g-fz1', '#FF8A3D', '#D13B1F'),
      `<circle cx="16" cy="16" r="13" fill="url(#g-fz1)"/>` +
      `<path d="M6 19.5h20M7.5 23h13" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M9.2 17.2l2-4.4a2.6 2.6 0 0 1 2.4-1.6h4.8a2.6 2.6 0 0 1 2.4 1.6l2 4.4" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M7.4 17.2h17.2v3.4a1.4 1.4 0 0 1-1.4 1.4H8.8a1.4 1.4 0 0 1-1.4-1.4z" fill="#fff"/>` +
      `<circle cx="11" cy="22" r="2" fill="#20242B"/><circle cx="21" cy="22" r="2" fill="#20242B"/>`
    ),
    taskmgr: A(
      grad('g-tm1', '#3B82F6', '#1E3A8A'),
      `<rect x="4" y="5" width="24" height="22" rx="4" fill="url(#g-tm1)"/>` +
      `<rect x="7" y="8" width="18" height="13" rx="2" fill="#0E1726"/>` +
      `<path d="M8.6 16.4l3.2-3.4 2.6 2.2 3.4-4.6 3.6 3.2 2-1.4" fill="none" stroke="#5EEAD4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M11 24h10" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`
    ),
    weather: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8.6" r="4" fill="#FFC83D"/><path d="M9 1.6v1.7M2.3 8.6H4M4.3 3.9l1.1 1.1M13.7 3.9l-1.1 1.1" stroke="#FFC83D" stroke-width="1.7" stroke-linecap="round"/><path d="M8.3 20.2a3.7 3.7 0 0 1-.4-7.38 5 5 0 0 1 9.6 1.1 3.15 3.15 0 0 1-.5 6.28z" fill="#F2F4F7"/></svg>`,
    'windows-color': `<svg viewBox="0 0 24 24"><path fill="#0078D4" d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z"/></svg>`
  };

  /* ---------- 输出 ---------- */
  const cache = {};
  function glyph(name) {
    if (cache['g:' + name]) return cache['g:' + name];
    const raw = G[name];
    if (!raw) return '';
    const out = raw.startsWith('<svg') ? raw : S(raw);
    return (cache['g:' + name] = out);
  }
  function app(name) {
    if (cache['a:' + name]) return cache['a:' + name];
    const raw = APPS[name];
    if (!raw) return glyph(name);
    return (cache['a:' + name] = raw);
  }
  function html(name, size) {
    const s = size ? ` style="width:${size}px;height:${size}px"` : '';
    const svg = (APPS[name] ? app(name) : glyph(name)).replace('<svg ', '<svg' + s + ' ');
    return svg;
  }

  window.Icon = { glyph, app, html, G, APPS };
})();
