/* ==========================================================================
   壁纸：用代码复刻的深色光晕壁纸（球体 + 底部粉白弧光）
   - 渐变场：54 个高斯径向基 + 二次多项式，系数由参考图最小二乘拟合
   - 弧光带：极坐标色带（24 个角度 × 25 个半径偏移），双线性插值
   - 全程 canvas 逐像素绘制，不加载任何图片文件
   ========================================================================== */
(function () {
  'use strict';

  const REF_W = 2560, REF_H = 1600;          // 参考坐标系
  const CX = 1285.9, CY = 591.4, R = 847.4;  // 球心与半径（参考坐标）
  const FW = 160, FH = 100;                  // 渐变场低分辨率网格
  const GX = [0,320,640,960,1280,1600,1920,2240,2560], GY = [0,320,640,960,1280,1600], SIG = 330.0;
  const CR = [-36.78,48.53,-52.83,35.57,44.77,-94.76,129.8,-28.54,-18.14,57.43,-44.71,111.4,-24.03,-40.9,202.8,-177.3,56.08,53.55,-24.03,64.86,-99.93,63.57,87.22,-235.4,257.8,-50.96,-40.1,82.72,-60.4,179.6,-49.75,-35.73,329.6,-273,158.2,55.81,4.065,0.8632,-6.005,-84.93,289.6,-602.2,586.8,-252.1,70.05,74.64,9.436,89.92,51.18,-57.75,417.4,-209.8,148.8,56.69,-15.25,-180.1,-185.6,178.7,87.68,14.42], CG = [-33.82,238.9,-76.71,373.8,139.7,282.5,-33.41,228.6,-54.47,169.6,-138,468.2,-285.2,72.2,-13.57,254.6,-34.75,150,25.14,339,-355.8,613.9,330.2,66.26,116.3,68.24,119.1,204.2,-224.1,752.5,-402.4,-62.3,223.6,164.9,102.1,92.95,26.26,322.7,-463.1,698.3,239,24.34,58.01,52.97,113.9,56.76,-53.78,518.2,-352.4,379.5,5.056,270.8,58.88,47.78,-221.8,-1636,-860,1641,874.3,-45.17], CB = [-1.043,189.3,-43.24,365.4,78.58,277.8,47.25,135.5,-21.83,109.1,-79.98,353.8,-289.9,110.4,-83.76,86.07,59.4,58.53,86.67,187.8,-162.6,490.5,277.7,140.7,237.4,-24.11,137.7,66.59,-25.75,407.9,-219.9,6.134,197.8,-51.39,244.5,-6.875,99.3,136.9,-198.9,515.9,210.5,-11.02,342.7,-141.9,187.2,-23.28,36.63,305.4,-266.9,339.3,68.24,48.37,168.8,-27.61,-197.5,-1376,-660.9,1414,730.5,-63.27];
  const RIM_OFF = [-140,-115,-92,-72,-56,-44,-34,-26,-19,-13,-8,-4,-1,2,6,11,17,24,32,44,58,76,100,130,170];
  const RIM_HEX = '17013e18013c16013d1101380a013804013503013303003414013714013714013614013515013415013314013116003017002f17002f18003018003017012f16012d16012b1500281202262e005a3101573100552b01542400561f015622005b26006025015f2b016430015331005131005131005131005131005131004f33004d33004b33004b34004b32004732004531004231013f2b00732b00712600711e01701400751300811800902500a34702c76b02e3970bf7a90ef7760cc03d01863f00813d00813c01803c017f3d017d3e017a41017844017445016f48016a4a016017008c1c009323009c2500a42301b01f01bc2302ce2a02dc3f02ee5a0afb7c15fc9519fba31bfbb622fcb71ef56d05c36603bd6702bb6a02b86f03b77403b27803aa7b03a27d02947b02830402b01805c42c09d53e0ce64517ef492cf55145fa645bfd7e66fc996efcb175fbca7afad47efbe484f9f481faf45ff5b027e79016e09216dc9813d39910d0990dc1970bb18b079979037e0c43e71733eb2a27f24e35f56249f8665dfa7b7cfd8f96fda49cfdbaa5fed2adfce5b4fdf4b5fdf7aef2faa6ddfaa4c9fa9fbdaf49d39831d8982bcf9825c8921abb890ca97505905c01712b8dfb3d81fa4a6ef85a5ff8706efa8187fca2b1ffb4bcfcc7c9fdded6fcf6dcf9fcd5eefbd0e7fbcbdefac4d0fabac3faa6bdd886c28b46cb863dc37d31b77423ab63139a4d0282000000129dfe2297fd308cfe3a81fd4b87fc68a1fb8cbffea1c3fbb3c5fec6c4fae2d1fbf7d2fafacdeffac6e5fabed8fbb5c9faa8b8d87fc2523eb64c36af462da53d21962b108114006c0b00440172c10074ca0075d30074da007ae80288fc209cfc36a4fe3893fd3771fd3f4ef96a54fb825bfba163fbb76dfdd573fcf465f74729c70128b10025a501249300218300206c011f53011b3d006696006b9a016d9d0070a40072ab0077b3007cbd0076c00066c1014eba012ab00311b81a02d73a00eb7108f79d14fc7015d5012d83012a7e01287700247002236800235c00214e001e41013d61013e5e00405e014461004b6501506b014f72014370032367010f641503863d01a94c00b65402be5601ba360e8e011f5501215401205001204e01214a001f46002043001f3c021e36012a4a002949002a43012c4501314701324a00294900133c010b3e00045005015603015301074f011446011a3a011939011a37001a35001a32001a33001830001830001b2e00192d011827012238002036002134012136002538002437001d3201162d02112c001e36032338011d30021d31011d30001b2f001b30001a2d00192c001a2c01192a011827001725011725001624021421011b2c001a29011828001a2701182601172501172501182602182600162400162400162400162400162400162400152300152301142201142201142202142202132101131f01111e01101d00162501142301142300132201122202132201132101132101132101132101132101132101122001132100122000111e01111e00101d00101d00101d00101d00111b010f19000e19000d1600121e00122000101f00101f00101b010f1a010f19010f18010f1a010f1a010f1a00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000005071004071004071004070e03060d03060d04060d05050d05060c04050a04050a00000000000000000000000000000000000000000000000000000000000000000000000000000000000005050d05050c06050b06050b06050b06050b06050b06050b06050b06050b06050b06050b06050b06050b06050b06050b06050a06050a06050a06050a06050a05040904030804030804040604032304042004042004041e04041e04041d04051b04051a04051a04051904051904051904051904051803041803041803041803041903041903041605041405041305041204041003030d';
  const NA = 24, NO = RIM_OFF.length;

  const THEMES = [
    { id: 'aurora', name: '深色光晕', hue: 0, sat: 1 },
    { id: 'nebula', name: '星云紫', hue: 26, sat: 1.05 },
    { id: 'forest', name: '墨绿', hue: -112, sat: 0.92 },
    { id: 'ember', name: '熔岩', hue: 152, sat: 1 }
  ];

  let rimTbl = null;
  function rimTable() {
    if (rimTbl) return rimTbl;
    const t = new Uint8Array(NA * NO * 3);
    for (let i = 0; i < NA * NO; i++) {
      t[i * 3] = parseInt(RIM_HEX.substr(i * 6, 2), 16);
      t[i * 3 + 1] = parseInt(RIM_HEX.substr(i * 6 + 2, 2), 16);
      t[i * 3 + 2] = parseInt(RIM_HEX.substr(i * 6 + 4, 2), 16);
    }
    return (rimTbl = t);
  }

  // 渐变场：参考坐标 (x, y) -> out[0..2]
  function field(x, y, out) {
    const xc = x < 0 ? 0 : x > REF_W ? REF_W : x;
    const yc = y < 0 ? 0 : y > REF_H ? REF_H : y;
    const xn = xc / REF_W, yn = yc / REF_H;
    const p = GX.length * GY.length;          // 多项式项起始下标
    let r = CR[p] + CR[p + 1] * xn + CR[p + 2] * yn + CR[p + 3] * xn * xn + CR[p + 4] * yn * yn + CR[p + 5] * xn * yn;
    let g = CG[p] + CG[p + 1] * xn + CG[p + 2] * yn + CG[p + 3] * xn * xn + CG[p + 4] * yn * yn + CG[p + 5] * xn * yn;
    let b = CB[p] + CB[p + 1] * xn + CB[p + 2] * yn + CB[p + 3] * xn * xn + CB[p + 4] * yn * yn + CB[p + 5] * xn * yn;
    const inv = 1 / (2 * SIG * SIG);
    for (let j = 0; j < GY.length; j++) {
      const dy = yc - GY[j];
      for (let i = 0; i < GX.length; i++) {
        const dx = xc - GX[i];
        const wgt = Math.exp(-(dx * dx + dy * dy) * inv);
        const k = j * GX.length + i;
        r += CR[k] * wgt; g += CG[k] * wgt; b += CB[k] * wgt;
      }
    }
    out[0] = r; out[1] = g; out[2] = b;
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

  function draw(cv, th, w, h) {
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    // 等比铺满：参考图按 cover 方式映射到画布
    const s = Math.max(w / REF_W, h / REF_H);
    const ox = (w - REF_W * s) / 2, oy = (h - REF_H * s) / 2;

    // 1) 渐变场：低分辨率逐像素求值后平滑放大
    const small = document.createElement('canvas');
    small.width = FW; small.height = FH;
    const sc = small.getContext('2d');
    const fimg = sc.createImageData(FW, FH), fd = fimg.data, out = [0, 0, 0];
    for (let j = 0; j < FH; j++) {
      const y = (j + 0.5) * REF_H / FH;
      for (let i = 0; i < FW; i++) {
        field((i + 0.5) * REF_W / FW, y, out);
        const k = (j * FW + i) * 4;
        fd[k] = out[0]; fd[k + 1] = out[1]; fd[k + 2] = out[2]; fd[k + 3] = 255;
      }
    }
    sc.putImageData(fimg, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(small, ox, oy, REF_W * s, REF_H * s);

    // 2) 弧光带：极坐标色带双线性插值，两端与渐变场平滑衔接
    const img = c.getImageData(0, 0, w, h), d = img.data;
    const t = rimTable();
    const o0 = RIM_OFF[0], o1 = RIM_OFF[NO - 1], oA = RIM_OFF[1], oB = RIM_OFF[NO - 2];
    const rIn = R + o0, rOut = R + o1;
    for (let py = 0; py < h; py++) {
      const ry = (py + 0.5 - oy) / s, dy = ry - CY, d2 = dy * dy;
      if (d2 > rOut * rOut) continue;
      const xo = Math.sqrt(rOut * rOut - d2);
      const pa = Math.max(0, Math.floor(ox + (CX - xo) * s)), pb = Math.min(w - 1, Math.ceil(ox + (CX + xo) * s));
      for (let px = pa; px <= pb; px++) {
        const rx = (px + 0.5 - ox) / s, dx = rx - CX;
        const o = Math.sqrt(dx * dx + d2) - R;
        if (o < o0 || o > o1) continue;
        let ang = Math.atan2(dy, dx);
        if (ang < 0) ang += Math.PI * 2;
        const af = ang / (Math.PI * 2) * NA;
        const a0 = Math.floor(af) % NA, at = af - Math.floor(af), a1 = (a0 + 1) % NA;
        let j = 0;
        while (j < NO - 2 && o > RIM_OFF[j + 1]) j++;
        const ot = (o - RIM_OFF[j]) / (RIM_OFF[j + 1] - RIM_OFF[j]);
        const k00 = (a0 * NO + j) * 3, k01 = k00 + 3, k10 = (a1 * NO + j) * 3, k11 = k10 + 3;
        const w00 = (1 - at) * (1 - ot), w01 = (1 - at) * ot, w10 = at * (1 - ot), w11 = at * ot;
        let cr = t[k00] * w00 + t[k01] * w01 + t[k10] * w10 + t[k11] * w11;
        let cg = t[k00 + 1] * w00 + t[k01 + 1] * w01 + t[k10 + 1] * w10 + t[k11 + 1] * w11;
        let cb = t[k00 + 2] * w00 + t[k01 + 2] * w01 + t[k10 + 2] * w10 + t[k11 + 2] * w11;

        let a = 1;
        if (o < oA) a = (o - o0) / (oA - o0);
        else if (o > oB) a = (o1 - o) / (o1 - oB);
        if (a < 1) {
          const fx = Math.min(FW - 1.001, Math.max(0, rx / REF_W * FW - 0.5));
          const fy = Math.min(FH - 1.001, Math.max(0, ry / REF_H * FH - 0.5));
          const fi = Math.floor(fx), fj = Math.floor(fy), tx = fx - fi, ty = fy - fj;
          const q = (fj * FW + fi) * 4, q2 = q + 4, q3 = q + FW * 4, q4 = q3 + 4;
          const b00 = (1 - tx) * (1 - ty), b10 = tx * (1 - ty), b01 = (1 - tx) * ty, b11 = tx * ty;
          const fr = fd[q] * b00 + fd[q2] * b10 + fd[q3] * b01 + fd[q4] * b11;
          const fg = fd[q + 1] * b00 + fd[q2 + 1] * b10 + fd[q3 + 1] * b01 + fd[q4 + 1] * b11;
          const fb = fd[q + 2] * b00 + fd[q2 + 2] * b10 + fd[q3 + 2] * b01 + fd[q4 + 2] * b11;
          cr = fr + (cr - fr) * a; cg = fg + (cg - fg) * a; cb = fb + (cb - fb) * a;
        }
        const k = (py * w + px) * 4;
        d[k] = cr; d[k + 1] = cg; d[k + 2] = cb;
      }
    }

    // 3) 主题色相（默认主题为 1:1 复刻，不做变换）
    if (th.hue || th.sat !== 1) {
      const m = hueMatrix(th.hue, th.sat);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = r * m[0] + g * m[1] + b * m[2];
        d[i + 1] = r * m[3] + g * m[4] + b * m[5];
        d[i + 2] = r * m[6] + g * m[7] + b * m[8];
      }
    }

    // 4) 细颗粒，避免暗部色带
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 3;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    c.putImageData(img, 0, 0);
  }

  let current = THEMES[0];

  function render() {
    const cv = document.getElementById('wallpaper');
    if (!cv) return;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    const maxPx = 2.4e6;
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    draw(cv, current, w, h);

    // Mica：缩到 1/24 后拉伸，天然模糊
    const small = document.createElement('canvas');
    small.width = Math.max(48, Math.round(innerWidth / 24));
    small.height = Math.max(27, Math.round(innerHeight / 24));
    const sc = small.getContext('2d');
    sc.imageSmoothingEnabled = true;
    sc.imageSmoothingQuality = 'high';
    sc.drawImage(cv, 0, 0, small.width, small.height);
    document.documentElement.style.setProperty('--mica-bg', `url(${small.toDataURL('image/jpeg', 0.85)})`);
  }

  function apply(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    current = t;
    render();
    return t;
  }

  function preview(canvas, id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    draw(canvas, t, 320, 200);
  }

  window.Wallpaper = { THEMES, apply, render, preview, current: () => current };
})();
