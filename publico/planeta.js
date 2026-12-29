// Dibuja el planeta. El encuadre y los continentes no cambian nunca: solo cambia lo que hacen sus habitantes.
(function (g) {
  'use strict';
  const W = 1080, R = 410, D = R * 2, CX = 540;
  const L = (() => { const v = [-.72, -.56, .41], m = Math.hypot(...v); return v.map(x => x / m); })();
  const { azar, huella, dado } = g.Motor;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const paso = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  const P = new Uint8Array(512); { const r = azar(huella('terreno-3')), p = [...Array(256).keys()]; for (let i = 255; i; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
  function ruido(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); x -= xi; y -= yi; z -= zi;
    const X = xi & 255, Y = yi & 255, Z = zi & 255, u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return mix(mix(mix(gr(P[AA], x, y, z), gr(P[BA], x - 1, y, z), u), mix(gr(P[AB], x, y - 1, z), gr(P[BB], x - 1, y - 1, z), u), v),
      mix(mix(gr(P[AA + 1], x, y, z - 1), gr(P[BA + 1], x - 1, y, z - 1), u), mix(gr(P[AB + 1], x, y - 1, z - 1), gr(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  const fbm = (x, y, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * ruido(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };

  // Relieve, humedad y nubes en cualquier punto de la esfera (v crece hacia abajo, como en pantalla)
  const alto = (u, v, z) => { const wx = fbm(u * 1.3 + 9, v * 1.3, z * 1.3, 2) * .7; return fbm(u * 1.35 + 3.1 + wx, v * 1.35 + 7.7, z * 1.35 + 1.4 - wx, 7) + .035; };
  const humedad = (u, v, z) => fbm(u * 2.4 + 20, v * 2.4, z * 2.4, 4);
  const nube = (u, v, z) => { const w = fbm(u * 2 + 40, v * 3, z * 2, 3); return fbm(u * 1.8 + 60 + w, v * 4.2 + w, z * 1.8, 5); };
  // Zonas del planeta: praderas donde hay humedad y hielo hacia los polos. El 3D usa las mismas cuentas.
  const frio = (v, hu, a) => Math.abs(v) + hu * .3 + Math.max(0, a) * .35;
  const pradera = (hu, a) => paso(.0, .09, hu - Math.max(0, a) * .3);
  let mapa = null;
  function terreno() {
    if (mapa) return mapa;
    const h = new Float32Array(D * D).fill(-9), nb = new Float32Array(D * D), hu = new Float32Array(D * D);
    for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
      const u = (i + .5) / R - 1, v = (j + .5) / R - 1, q = u * u + v * v; if (q > 1.003) continue;
      const z = Math.sqrt(Math.max(0, 1 - q)), k = j * D + i;
      h[k] = alto(u, v, z); hu[k] = humedad(u, v, z); nb[k] = nube(u, v, z);
    }
    const alt = (u, v) => { const i = Math.floor((u + 1) * R), j = Math.floor((v + 1) * R); return i < 0 || j < 0 || i >= D || j >= D ? -9 : h[j * D + i]; };
    // Centros de población, siempre en el mismo orden
    const r = azar(huella('centros-3')), c = []; let mejor = null;
    const llano = (u, v) => { const a = alt(u, v); return a > .015 && a < .22 && alt(u + .03, v) > 0 && alt(u - .03, v) > 0 && alt(u, v + .03) > 0; };
    for (let i = 0; i < 4000; i++) { const u = r() * 1.2 - .5, v = r() - .5, d = Math.hypot(u - .12, v - .02); if (llano(u, v) && (!mejor || d < mejor[2])) mejor = [u, v, d]; }
    c.push(mejor || [0, 0]);
    for (let i = 0, lim = .2; i < 9000 && c.length < 40; i++) {
      if (i % 1500 === 1499) lim *= .8;
      const a = r() * 6.283, q = Math.sqrt(r()) * .93, u = Math.cos(a) * q, v = Math.sin(a) * q;
      if (v < -.86 || !llano(u, v) || c.some(p => Math.hypot(p[0] - u, p[1] - v) < lim)) continue; c.push([u, v]);
    }
    const costa = [], sierra = [];
    for (let i = 0; i < 9000; i++) {
      const u = r() * 1.6 - .8, v = r() * 1.5 - .75; if (u * u + v * v > .75) continue; const a = alt(u, v);
      if (a < -.015 && a > -.07 && costa.length < 160) costa.push([u, v]); if (a > .1 && sierra.length < 160) sierra.push([u, v]);
    }
    return mapa = { h, hu, nb, alt, c, costa, sierra };
  }

  const luz = (u, v) => { const z = Math.sqrt(Math.max(0, 1 - u * u - v * v)); return u * L[0] + v * L[1] + z * L[2]; };
  const giro = (u, v) => Math.asin(clamp(u, -1, 1)) * (.35 + .65 * Math.min(1, Math.hypot(u, v)));

  // v: { pob, situacion, tipo, dano, obras[], quebrado }
  function superficie(v) {
    const T = terreno(), cv = document.createElement('canvas'); cv.width = cv.height = D;
    const c = cv.getContext('2d'), im = c.createImageData(D, D), px = im.data;
    const lg = v.pob > 0 ? Math.log10(v.pob) : 0, muerto = v.situacion === 'extincion', cat = v.situacion === 'catastrofe';
    const dano = muerto ? 1 : (v.dano || 0), ceniza = muerto ? 1 : dano * .75;
    const vida = (v.pob ? -.16 + lg * .062 : -.2) - dano * .28, mar = v.tipo === 'maremoto' ? (cat ? .05 : dano * .03) : 0;
    const aurora = cat && v.tipo === 'tormenta';
    const grietas = v.quebrado ? .02 : cat && v.tipo === 'volcan' ? .011 : muerto ? 0 : v.tipo === 'volcan' ? dano * .004 : 0;
    for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
      const k = j * D + i, a0 = T.h[k]; if (a0 < -8) continue;
      const u = (i + .5) / R - 1, w = (j + .5) / R - 1, q = u * u + w * w, z = Math.sqrt(Math.max(0, 1 - q)), a = a0 - mar;
      let r, gg, b, esp = 0, lum = u * L[0] + w * L[1] + z * L[2];
      const polo = frio(w, T.hu[k], a0);
      if (a < 0) {
        const t = clamp(1 + a * 5); r = mix(8, 48, t * t); gg = mix(58, 150, t * t); b = mix(78, 152, t * t); esp = 1;
        if (mar && a0 > 0) { r += 40; gg += 40; b += 38; }
        if (muerto) { const m = (r + gg + b) / 3 * .55; r = m * .9; gg = m; b = m * 1.1; }
      } else {
        const t = clamp(a * 2.7), n = T.hu[k]; r = mix(196, 240, t); gg = mix(104, 190, t); b = mix(84, 160, t);
        const ver = Math.max(paso(-.05, .05, vida - a * .55 + n * .55), pradera(n, a) * .92 * (1 - dano)); r = mix(r, mix(88, 150, t), ver); gg = mix(gg, mix(140, 168, t), ver); b = mix(b, mix(84, 100, t), ver);
        if (a < .012) { r = mix(r, 246, .55); gg = mix(gg, 214, .55); b = mix(b, 170, .55); }
        if (i > 1 && j > 1) { const d = (T.h[k] - T.h[k - 2] + T.h[k] - T.h[k - 2 * D]); if (d > -3 && d < 3) lum += clamp(d * 5.5, -.22, .22) * (lum > -.1 ? 1 : 0); }
        const m = (r + gg + b) / 3; r = mix(r, m * .62, ceniza); gg = mix(gg, m * .56, ceniza); b = mix(b, m * .55, ceniza);
      }
      if (polo > .64 && !v.quebrado) { const t = (a < 0 ? paso(.78, .82, polo) * (Math.abs(fbm(u * 14, w * 14, z * 14, 2)) > .035 ? .95 : .15) : paso(.64, .73, polo)) * (1 - ceniza * .8); r = mix(r, 236, t); gg = mix(gg, 244, t); b = mix(b, 240, t); }
      let s = paso(-.12, .75, lum);
      const nub = muerto ? 0 : paso(.05, .3, T.nb[k] + (v.pob ? 0 : -.05)) * .86; r = mix(r, cat ? 226 : 250, nub); gg = mix(gg, cat ? 150 : 248, nub); b = mix(b, cat ? 130 : 240, nub);
      if (esp && nub < .3) { const hx = L[0], hy = L[1], hz = L[2] + 1, m = Math.hypot(hx, hy, hz), e = Math.pow(clamp((u * hx + w * hy + z * hz) / m), 38) * (muerto ? 25 : 110); r += e; gg += e; b += e * .9; }
      const osc = .07; r = r * mix(osc * .6, 1.05, s) + 3; gg = gg * mix(osc, 1.03, s) + 10 * (1 - s); b = b * mix(osc * 1.5, 1, s) + 14 * (1 - s);
      const cre = paso(-.1, .06, lum) * (1 - paso(.06, .32, lum)); r += cre * 34; gg += cre * 6; // franja del atardecer
      if (cat) { r = r * 1.1 + 22 * (1 - s * .5); gg *= .8; b *= .72; }
      const bor = Math.pow(1 - z, 3.2) * (muerto ? .12 : .75) * (.18 + s); r = mix(r, cat ? 255 : 158, bor); gg = mix(gg, cat ? 130 : 232, bor); b = mix(b, cat ? 100 : 220, bor);
      if (grietas) { const f = Math.abs(T.hu[k] * .8 + T.nb[k] * .5 + .02); if (f < grietas) { const e = 1 - f / grietas; r = mix(r, 255, e); gg = mix(gg, 120, e); b = mix(b, 50, e); } }
      if (aurora) { const f = paso(.0, .25, Math.sin(w * 9 + T.hu[k] * 14) * .3) * .5; r = mix(r, 255, f); gg = mix(gg, 90, f * .8); b = mix(b, 150, f); }
      const o = k * 4; px[o] = r; px[o + 1] = gg; px[o + 2] = b; px[o + 3] = 255 * clamp((1 - Math.sqrt(q)) * R);
    }
    c.putImageData(im, 0, 0); return cv;
  }

  const oscuro = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) * f | 0},${((n >> 8) & 255) * f | 0},${Math.min(255, (n & 255) * f + (1 - f) * 22) | 0})`; };
  // Edificios: base en (0,0), hacia arriba -y
  function edificio(c, k, s, l, rnd, roto) {
    const n = l < .12, f = clamp(.42 + l * 1.5, .34, 1), col = (h) => oscuro(roto ? '#6f5f5b' : h, f), v = n && !roto ? '#ffe08a' : oscuro('#2d5a5c', f);
    const rec = (x, y, w, h, q) => { c.fillStyle = q; c.fillRect(x, y, w, h); }, pol = (q, ...p) => { c.fillStyle = q; c.beginPath(); p.forEach((a, i) => i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1])); c.fill(); };
    const pared = ['#fbeedd', '#f6d9c4', '#dcebe2', '#ffd9b8'][Math.floor(rnd * 4)];
    c.save(); c.scale(s, s);
    c.fillStyle = 'rgba(10,30,34,.28)'; c.beginPath(); c.ellipse(5, 0, 13, 3, 0, 0, 7); c.fill();
    if (k === 0) { pol(col('#d9a06b'), [-10, 0], [0, -17], [10, 0]); pol(col('#a8663f'), [0, -17], [10, 0], [3, 0]); pol(v, [-3, 0], [0, -7], [3, 0]); }
    else if (k === 1) { rec(-10, -11, 20, 11, col(pared)); rec(3, -11, 7, 11, 'rgba(20,40,60,.16)'); pol(col('#e8573f'), [-13, -10], [0, -21], [13, -10]); if (roto) pol('#2b2426', [2, -22], [9, -9], [14, -20]); rec(-6, -7, 4, 4, v); rec(3, -7, 4, 7, v); }
    else {
      const h = k === 2 ? 26 : 34 + rnd * 26, w = k === 2 ? 18 : 13 + rnd * 4;
      rec(-w / 2, -h, w, h, col(pared)); rec(w / 6, -h, w / 3, h, 'rgba(20,40,60,.18)');
      if (roto) pol('#2b2426', [-w / 2 - 1, -h - 1], [w / 2 + 1, -h - 1], [w / 2 + 1, -h * .7], [0, -h * .82]);
      else if (k === 2) rec(-w / 2 - 1, -h - 2, w + 2, 3, col('#2f8f8b')); else { rec(-w / 4, -h - 5, w / 2, 5, col('#2f8f8b')); rec(-.6, -h - 13, 1.2, 9, col('#e8573f')); }
      for (let y = -h + (roto ? 12 : 4); y < -5; y += 6) for (let x = -w / 2 + 2.5; x < w / 2 - 3; x += 4.6) if ((Math.sin(x * 12.9 + y * 78.2 + rnd * 99) + 1) / 2 > (n ? .3 : .55)) rec(x, y, 2.6, 3.4, v);
    }
    c.restore();
  }
  const OBRAS = {
    hoguera(c, n) { c.fillStyle = '#5b3a2a'; c.fillRect(-9, -3, 18, 3); c.fillStyle = '#ff7a45'; c.beginPath(); c.moveTo(-7, -3); c.quadraticCurveTo(-8, -14, 0, -24); c.quadraticCurveTo(9, -13, 7, -3); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(-3, -3); c.quadraticCurveTo(-3, -9, 0, -14); c.quadraticCurveTo(4, -9, 3, -3); c.fill(); },
    huerto(c) { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#7fae5c' : '#5d8f4e'; c.fillRect(-20 + i * 10, -5, 9, 5); c.beginPath(); c.arc(-15 + i * 10, -7, 4, 0, 7); c.fill(); } },
    observatorio(c) { c.fillStyle = '#f3e8dc'; c.fillRect(-14, -14, 28, 14); c.fillStyle = '#2f8f8b'; c.beginPath(); c.arc(0, -14, 14, Math.PI, 0); c.fill(); c.save(); c.translate(3, -20); c.rotate(.7); c.fillStyle = '#fff6e8'; c.fillRect(-3, -20, 6, 20); c.restore(); },
    murallas(c) { c.fillStyle = '#e3c7b0'; c.fillRect(-34, -12, 68, 12); for (let x = -34; x < 34; x += 10) c.fillRect(x, -17, 6, 6); c.fillStyle = '#4a3333'; c.beginPath(); c.arc(0, 0, 6, Math.PI, 0); c.fill(); },
    faro(c) { c.fillStyle = '#fff3e6'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(-4, -34); c.lineTo(4, -34); c.lineTo(7, 0); c.fill(); c.fillStyle = '#e8573f'; c.fillRect(-6, -13, 12, 6); c.fillRect(-5, -26, 10, 5); c.fillStyle = '#ffe08a'; c.fillRect(-4, -41, 8, 7); c.globalAlpha = .35; c.beginPath(); c.moveTo(0, -38); c.lineTo(60, -52); c.lineTo(60, -26); c.fill(); c.globalAlpha = 1; },
    silos(c) { for (const x of [-18, -4, 10]) { c.fillStyle = '#ffd9b8'; c.fillRect(x, -24, 11, 24); c.fillStyle = '#e8573f'; c.beginPath(); c.arc(x + 5.5, -24, 5.5, Math.PI, 0); c.fill(); } },
    teatro(c) { c.fillStyle = '#f6d9c4'; c.fillRect(-20, -14, 40, 14); c.fillStyle = '#e8573f'; c.beginPath(); c.moveTo(-23, -14); c.lineTo(0, -28); c.lineTo(23, -14); c.fill(); c.fillStyle = '#a14a3d'; for (let x = -16; x < 18; x += 8) c.fillRect(x, -13, 3, 13); },
    hospital(c) { c.fillStyle = '#f7faf4'; c.fillRect(-17, -26, 34, 26); c.fillStyle = '#e8573f'; c.fillRect(-3, -22, 6, 16); c.fillRect(-8, -17, 16, 6); },
    presa(c) { c.fillStyle = '#dcebe2'; c.beginPath(); c.moveTo(-28, -20); c.quadraticCurveTo(0, -12, 28, -20); c.lineTo(22, 0); c.lineTo(-22, 0); c.fill(); c.fillStyle = '#6fc7c9'; c.fillRect(-9, -14, 4, 14); c.fillRect(4, -14, 4, 14); },
    solar(c) { for (const x of [-22, -4, 14]) { c.fillStyle = '#1f5f78'; c.beginPath(); c.moveTo(x, -4); c.lineTo(x + 5, -16); c.lineTo(x + 17, -16); c.lineTo(x + 12, -4); c.fill(); c.fillStyle = '#9ad6d6'; c.fillRect(x + 5, -11, 8, 1.5); } },
    geotermia(c) { c.fillStyle = '#b8583f'; c.beginPath(); c.moveTo(-22, 0); c.lineTo(-6, -24); c.lineTo(6, -24); c.lineTo(22, 0); c.fill(); c.fillStyle = '#ffb27a'; c.fillRect(-6, -25, 12, 3); c.fillStyle = 'rgba(255,240,225,.7)'; for (const [x, y, q] of [[0, -32, 5], [5, -41, 7], [0, -52, 9]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } },
    refugios(c) { for (const [x, q] of [[-17, 12], [4, 16], [24, 9]]) { c.fillStyle = '#9ad6d6'; c.beginPath(); c.arc(x, 0, q, Math.PI, 0); c.fill(); c.fillStyle = '#23484c'; c.beginPath(); c.arc(x, 0, q * .4, Math.PI, 0); c.fill(); } },
    diques(c) { c.strokeStyle = '#f3e8dc'; c.lineWidth = 6; c.beginPath(); c.arc(0, 10, 32, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#e8573f'; c.stroke(); },
    memorial(c) { c.fillStyle = '#fff6e8'; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-3, -40); c.lineTo(0, -46); c.lineTo(3, -40); c.lineTo(5, 0); c.fill(); }
  };
  const personitaMini = (c, x, y, s, q) => { c.fillStyle = q; c.beginPath(); c.moveTo(x - 3 * s, y); c.lineTo(x, y - 8 * s); c.lineTo(x + 3 * s, y); c.fill(); c.fillStyle = '#ffe3cc'; c.beginPath(); c.arc(x, y - 9 * s, 2.6 * s, 0, 7); c.fill(); };
  const brillo = (c, x, y, q, col, a) => { const h = c.createRadialGradient(x, y, 0, x, y, q); h.addColorStop(0, `rgba(${col},${a})`); h.addColorStop(1, `rgba(${col},0)`); c.fillStyle = h; c.fillRect(x - q, y - q, q * 2, q * 2); };

  let cacheSup = { k: '', cv: null };
  function dibujar(lienzo, v, o = {}) {
    const H = o.suelto ? 1080 : o.historia ? 1920 : 1350, CY = o.historia ? 800 : 540; lienzo.width = W; lienzo.height = H;
    const c = lienzo.getContext('2d'), T = terreno(), pob = v.pob, lg = pob > 0 ? Math.log10(pob) : 0;
    const muerto = v.situacion === 'extincion', cat = v.situacion === 'catastrofe', dano = muerto ? 1 : v.dano || 0;
    const X = u => CX + u * R, Y = w => CY + w * R;
    // cielo
    const f = c.createLinearGradient(0, 0, 0, H); (cat ? ['#4a1420', '#a5362f'] : muerto ? ['#141c1e', '#263032'] : ['#06262b', '#0f4b50']).forEach((q, i) => f.addColorStop(i, q)); c.fillStyle = f; if (!o.suelto) c.fillRect(0, 0, W, H);
    const r = azar(huella('estrellas')); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(255,246,228,${.15 + r() * .7})`; const q = r() < .06 ? 2.4 : .8 + r() * .8; c.beginPath(); c.arc(r() * W, r() * H, q, 0, 7); c.fill(); }
    // luna y estrella roja de la profecía
    if (!v.quebrado) { c.fillStyle = muerto ? '#7b8482' : '#f1d9c5'; c.beginPath(); c.arc(132, CY - 372, 38, 0, 7); c.fill(); c.fillStyle = muerto ? '#1a2325' : cat ? '#621c24' : '#0a3136'; c.beginPath(); c.arc(148, CY - 362, 33, 0, 7); c.fill(); }
    if (pob >= 1000 && !v.pasado && !cat && !muerto) { const t = clamp((lg - 3) / 3), q = 3 + Math.pow(t, 4) * 26, x = 948, y = CY - 400; brillo(c, x, y, q * 5 + 14, '255,86,64', .75); c.fillStyle = '#ff7a5e'; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.fillStyle = '#ffe3d4'; c.beginPath(); c.arc(x, y, q * .5, 0, 7); c.fill(); }
    brillo(c, CX, CY, R * 1.22, cat ? '255,110,80' : muerto ? '110,130,130' : '120,220,210', muerto ? .25 : .8);
    const anillo = del => { if (!muerto) return; const q = azar(huella('almas')); for (let i = 0; i < 1500; i++) { const a = q() * 6.283, d = R * (1.17 + q() * .13), y = Math.sin(a) * d * .22; if ((y > 0) !== del) { q(); continue; } c.fillStyle = `rgba(255,232,180,${.25 + q() * .75})`; const x = Math.cos(a) * d; c.fillRect(CX + x * .985 - y * .25, CY + y + x * .17, 2.2, 2.2); } };
    anillo(false);

    const k = [Math.round(lg * 20), v.situacion, v.tipo, dano.toFixed(2), !!v.quebrado].join(); if (cacheSup.k !== k) cacheSup = { k, cv: superficie(v) };
    if (v.quebrado) {
      for (const [a, b, dx, dy, g2] of [[-3.3, -.6, -16, -14, -.02], [-.6, 1.3, 30, 10, .04], [1.3, 2.98, -8, 34, -.03]]) { c.save(); c.translate(CX + dx, CY + dy); c.rotate(g2); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R + 2, a, b); c.closePath(); c.clip(); c.drawImage(cacheSup.cv, -R, -R); c.restore(); }
      brillo(c, CX, CY, 210, '255,110,50', .9); const q = azar(5); for (let i = 0; i < 70; i++) { const a = q() * 6.28, d = R * (.95 + q() * .4), s = 3 + q() * 15; c.fillStyle = q() < .3 ? '#ff7a45' : '#4b4745'; c.save(); c.translate(CX + Math.cos(a) * d, CY + Math.sin(a) * d); c.rotate(a * 3); c.beginPath(); c.moveTo(-s, 0); c.lineTo(0, -s * .7); c.lineTo(s, s * .2); c.lineTo(0, s * .6); c.fill(); c.restore(); }
    } else c.drawImage(cacheSup.cv, CX - R, CY - R);

    const nc = pob < 1000 ? 1 : Math.min(T.c.length, 2 + Math.floor((lg - 3) * 8)), centros = T.c.slice(0, nc);
    if (!v.quebrado) {
      // caminos y rutas marinas
      if (pob >= 1000) {
        c.lineCap = 'round';
        for (let i = 1; i < nc; i++) {
          let m = 0, dm = 9; for (let j = 0; j < i; j++) { const d = Math.hypot(centros[i][0] - centros[j][0], centros[i][1] - centros[j][1]); if (d < dm) { dm = d; m = j; } }
          const [a, b] = [centros[i], centros[m]], n = Math.ceil(dm * 70), rr = azar(i * 77);
          const cu = (rr() - .5) * dm * .3, pt = t => { const s = Math.sin(t * Math.PI) * cu; return [mix(a[0], b[0], t) + (b[1] - a[1]) / (dm || 1) * s, mix(a[1], b[1], t) - (b[0] - a[0]) / (dm || 1) * s]; };
          for (let q = 0; q < n; q++) {
            const p1 = pt(q / n), p2 = pt((q + 1) / n), tierra = T.alt(...p1) > 0, noche = luz(...p1) < .1; if (!tierra && q % 2) continue; if (muerto && q % 3) continue;
            c.strokeStyle = !tierra ? 'rgba(235,250,245,.4)' : muerto ? 'rgba(40,36,36,.7)' : noche ? `rgba(255,205,120,${pob >= 1e5 ? .9 * (1 - dano) : .35})` : 'rgba(255,240,220,.9)'; c.lineWidth = tierra ? 1.6 + lg * .28 : 1.4;
            c.beginPath(); c.moveTo(X(p1[0]), Y(p1[1])); c.lineTo(X(p2[0]), Y(p2[1])); c.stroke();
          }
        }
      }
      // luces de noche
      if (pob >= 1e4 && !muerto) {
        const n = Math.round(420 * Math.pow(lg - 3.6, 2.8) * (1 - dano * .85)), q = azar(huella('luces')); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) { const e = centros[Math.floor(Math.pow(q(), 1.4) * nc)], a = q() * 6.283, d = Math.pow(q(), 1.8) * (.05 + lg * .025), u = e[0] + Math.cos(a) * d, w = e[1] + Math.sin(a) * d, b = q(); if (u * u + w * w > .97 || T.alt(u, w) < 0 || luz(u, w) > .08) continue; c.fillStyle = `rgba(255,${190 + b * 50 | 0},${90 + b * 80 | 0},${.35 + b * .6})`; const s = 1 + b * 1.6; c.fillRect(X(u), Y(w), s, s); }
        for (const e of centros) if (luz(...e) < .1) brillo(c, X(e[0]), Y(e[1]), 18 + lg * 7, '255,190,90', .42 * (1 - dano));
        c.globalCompositeOperation = 'source-over';
      }
      // construcciones
      const cosas = [], q = azar(huella('casas-2'));
      const total = pob < 1 ? 0 : pob < 10 ? 1 + Math.floor(pob / 4) : pob < 1000 ? Math.round(3 + (lg - 1) * 11) : Math.round(24 + Math.pow(lg - 3, 1.35) * 78);
      for (let i = 0; i < 620; i++) {
        const w1 = q(), a = q() * 6.283, d0 = q(), rnd = q(), rk = q();
        if (i >= total) break;
        const ci = i < 24 ? 0 : Math.floor(Math.pow(w1, 1.5) * nc), e = centros[ci], ab = i < 24 ? .035 + .12 * Math.sqrt(d0) : .02 + .085 * Math.sqrt(d0);
        const u = e[0] + Math.cos(a) * ab, w = e[1] + Math.sin(a) * ab * .8; if (u * u + w * w > .985 || T.alt(u, w) < .004) continue;
        const niv = lg - (ci / 40) * 1.6 + rk * 1.6 - ab * 5, kk = niv < 2.6 ? 0 : niv < 4.7 ? 1 : niv < 5.7 ? 2 : 3;
        cosas.push([w, u, cx => edificio(cx, kk, pob < 1000 ? 1.15 : .74, luz(u, w), rnd, muerto ? rk < .85 : rk < dano * .8)]);
      }
      const c0 = T.c[0];
      (v.obras || []).forEach(id => {
        if (!OBRAS[id]) return; const i = Object.keys(OBRAS).indexOf(id); let p;
        if (id === 'hoguera') p = c0; else if (['faro', 'diques'].includes(id)) { const m = id === 'faro' ? [-.45, -.3] : [-.52, -.08], dd = a => Math.hypot(a[0] - m[0], a[1] - m[1]); p = T.costa.slice().sort((a, b) => dd(a) - dd(b))[0]; }
        else { const a = i * 2.4 + .5; for (let d = .16 + (i % 3) * .06; d > .03; d -= .02) { p = [c0[0] + Math.cos(a) * d, c0[1] + Math.sin(a) * d]; if (T.alt(...p) > .01) break; } }
        if (p) cosas.push([p[1] + .002, p[0], cx => { cx.scale(1.15, 1.15); if (muerto) cx.filter = 'grayscale(1) brightness(.5)'; OBRAS[id](cx); cx.filter = 'none'; }]);
      });
      if (pob > 0 && pob < 1000 && !(v.obras || []).includes('hoguera')) cosas.push([c0[1], c0[0], cx => OBRAS.hoguera(cx)]);
      if (pob > 0 && pob < 1000) brillo(c, X(c0[0]), Y(c0[1]) - 8, 80, '255,170,80', .7);
      if (pob > 0 && !muerto) { const m = Math.min(pob, 130), z = azar(huella('gente')); for (let i = 0; i < m; i++) { const a = z() * 6.283, d = pob < 10 ? .05 + z() * .03 : .04 + z() * .17, col = g.Motor.elige(['#e8573f', '#2f8f8b', '#ffd36b', '#fff1df', '#5b6fb0'], z()), u = c0[0] + Math.cos(a) * d, w = c0[1] + Math.sin(a) * d * .8; if (T.alt(u, w) > 0 && pob < 5e4) cosas.push([w, u, cx => personitaMini(cx, 0, 0, pob < 10 ? 1.5 : 1.05, col)]); } }
      cosas.sort((a, b) => a[0] - b[0]);
      for (const [w, u, fn] of cosas) { c.save(); c.translate(X(u), Y(w)); c.rotate(giro(u, w)); fn(c); c.restore(); }
      // barcos
      if (pob >= 1000 && !muerto) { const n = Math.min(T.costa.length, Math.round((lg - 2.4) * 7 * (1 - dano))); for (let i = 0; i < n; i++) { const [u, w] = T.costa[(i * 37) % T.costa.length], x = X(u), y = Y(w); c.fillStyle = '#fff6e8'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 6, y - 2); c.lineTo(x, y - 2); c.fill(); c.fillStyle = '#e8573f'; c.fillRect(x - 5, y - 1, 11, 2.5); } }
      // órbita
      const sat = muerto ? 0 : ((v.obras || []).includes('arcas') ? 7 : 0) + (pob >= 5e5 ? 3 : 0) + (pob >= 5e6 ? 5 : 0);
      if (sat) { c.strokeStyle = 'rgba(210,245,238,.3)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(CX, CY, R * 1.2, R * .34, -.42, 0, 7); c.stroke(); for (let i = 0; i < sat; i++) { const a = .5 + i * .37, x0 = Math.cos(a) * R * 1.2, y0 = Math.sin(a) * R * .34, x = CX + x0 * Math.cos(-.42) - y0 * Math.sin(-.42), y = CY + x0 * Math.sin(-.42) + y0 * Math.cos(-.42); c.fillStyle = '#9ad6d6'; c.fillRect(x - 13, y - 3, 9, 6); c.fillRect(x + 4, y - 3, 9, 6); c.fillStyle = '#fff6e8'; c.fillRect(x - 4, y - 5, 8, 10); } }
      if ((v.obras || []).includes('escudo') && !muerto) { c.strokeStyle = 'rgba(190,255,240,.75)'; c.lineWidth = 4; c.beginPath(); c.arc(CX, CY, R + 20, -2.9, -.25); c.stroke(); const e = c.createRadialGradient(CX, CY, R, CX, CY, R + 20); e.addColorStop(0, 'rgba(160,255,235,0)'); e.addColorStop(1, 'rgba(160,255,235,.35)'); c.fillStyle = e; c.beginPath(); c.arc(CX, CY, R + 20, -2.9, -.25); c.arc(CX, CY, R, -.25, -2.9, true); c.fill(); }
      // huellas de la catástrofe
      if (v.tipo === 'meteoritos' && (cat || dano > .1)) {
        const z = azar(huella('impactos')), n = cat ? 9 : Math.round(3 + dano * 9);
        for (let i = 0; i < n; i++) { const u = z() * 1.3 - .65, w = z() * 1.3 - .65, s = 14 + z() * 34; if (cat) { c.strokeStyle = 'rgba(255,214,150,.9)'; c.lineWidth = 5; const gx = c.createLinearGradient(X(u), Y(w), X(u) + 250, Y(w) - 300); gx.addColorStop(0, 'rgba(255,240,200,1)'); gx.addColorStop(1, 'rgba(255,120,70,0)'); c.strokeStyle = gx; c.beginPath(); c.moveTo(X(u), Y(w)); c.lineTo(X(u) + 250, Y(w) - 300); c.stroke(); brillo(c, X(u), Y(w), s * 3, '255,170,90', 1); } else { c.fillStyle = 'rgba(38,24,26,.6)'; c.beginPath(); c.ellipse(X(u), Y(w), s, s * .75, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,214,190,.5)'; c.lineWidth = 2; c.beginPath(); c.ellipse(X(u), Y(w), s, s * .75, 0, .3, 3); c.stroke(); } }
      }
      if (v.tipo === 'maremoto' && cat) { c.save(); c.beginPath(); c.arc(CX, CY, R, 0, 7); c.clip(); for (let i = 0; i < 7; i++) { c.strokeStyle = `rgba(240,255,250,${.75 - i * .09})`; c.lineWidth = 15 - i * 1.6; c.beginPath(); c.arc(CX + 330, CY + 260, 120 + i * 75, 2.7, 5.2); c.stroke(); } c.restore(); }
      if (v.tipo === 'volcan' && cat) for (const [u, w] of T.sierra.slice(0, 9)) { brillo(c, X(u), Y(w), 70, '255,120,50', .95); const z = azar(u * 1e6 | 0); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(70,40,44,${.5 - i * .04})`; c.beginPath(); c.arc(X(u) + i * 9 + z() * 10, Y(w) - i * 15, 9 + i * 4, 0, 7); c.fill(); } }
    }
    anillo(true);
    // personita buscada
    if (o.marca) { const [x, y] = [X(o.marca[0]), Y(o.marca[1])]; brillo(c, x, y - 8, 60, '255,255,255', .7); c.strokeStyle = '#fff6e8'; c.lineWidth = 4; c.beginPath(); c.arc(x, y - 8, 30, 0, 7); c.stroke(); personitaMini(c, x, y + 4, 2, '#ff5a3c'); }
    // rótulo
    if (o.rotulo) {
      const y = o.historia ? 1420 : 1150; c.textAlign = 'center'; c.fillStyle = '#fff3e2';
      c.font = '400 132px "Young Serif", Georgia, serif'; c.fillText(g.Motor.num(pob), CX, y);
      c.font = '500 38px "Hanken Grotesk", system-ui, sans-serif'; c.fillText(muerto ? 'luces en la memoria' : pob === 1 ? 'habitante' : 'habitantes', CX, y + 74);
      c.fillStyle = cat ? '#ffd0b5' : '#ffb39c'; c.font = '400 40px "Young Serif", Georgia, serif'; c.fillText(o.rotulo, CX, y + 140);
    }
    return lienzo;
  }
  // Punto del planeta donde está una personita, en coordenadas del disco
  function sitio(tipo, semilla, pob) {
    tipo = { hielo: 'monte', pradera: 'monte' }[tipo] || tipo;
    const T = terreno(), a = dado('s', semilla, tipo), b = dado('t', semilla, tipo), nc = pob < 1000 ? 1 : Math.min(T.c.length, 2 + Math.floor((Math.log10(pob) - 3) * 8));
    if (tipo === 'memoria') { const x = Math.cos(a * 6.28) * 1.2, y = Math.sin(a * 6.28) * .26; return [x * .985 - y * .25, y + x * .17]; }
    if (tipo === 'mar' && T.costa.length) return T.costa[Math.floor(a * T.costa.length)];
    if ((tipo === 'monte' || tipo === 'bosque') && T.sierra.length) return T.sierra[Math.floor(a * T.sierra.length)];
    const e = T.c[Math.floor(dado('casa', semilla) * nc)]; for (let d = .02 + b * .09; d > 0; d -= .01) { const p = [e[0] + Math.cos(a * 6.28) * d, e[1] + Math.sin(a * 6.28) * d]; if (T.alt(...p) > .005 && Math.hypot(...p) < .97) return p; } return e;
  }
  g.Planeta = { dibujar, sitio, W, R, alto, humedad, nube, frio, pradera, luz: L };
})(window);
