// El planeta en 3D y en directo. Los movimientos salen del reloj: todo el mundo ve lo mismo a la vez.
(function (g) {
  'use strict';
  const M = g.Motor, R = 50, TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, suave = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const fr = x => { x = Math.sin(x) * 43758.5453; return x - Math.floor(x); };

  function crear(caja, op) {
    const T = g.THREE; if (!T) return null;
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, movil = matchMedia('(pointer:coarse)').matches, MAX = movil ? 380 : 800;
    let ren; try { ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    const lienzo = ren.domElement; lienzo.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; caja.prepend(lienzo);
    const etiqueta = document.createElement('div'); etiqueta.className = 'etiqueta'; etiqueta.hidden = true; caja.append(etiqueta);
    const esc3 = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 1500), V = (x, y, z) => new T.Vector3(x, y, z);
    const sol = new T.DirectionalLight(0xffffff, 1), cielo = new T.HemisphereLight(0xbfe9e6, 0x3a2a30, .3); esc3.add(sol, sol.target, cielo);
    sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); sol.shadow.bias = -.0012; sol.shadow.normalBias = .07;
    const fuego = new T.PointLight(0xffa04a, 0, 13, 1.6); esc3.add(fuego);

    // ---- utilidades de malla
    const mats = {}, mat = (c, ex) => mats[c + (ex ? JSON.stringify(ex) : '')] || (mats[c + (ex ? JSON.stringify(ex) : '')] = new T.MeshLambertMaterial({ color: c, ...ex }));
    const G = { caja: new T.BoxGeometry(1, 1, 1), bola: new T.SphereGeometry(1, 20, 14), cil: new T.CylinderGeometry(1, 1, 1, 18), cono: new T.ConeGeometry(1, 1, 18), pir: new T.ConeGeometry(1, 1, 4, 1), media: new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), roca: new T.IcosahedronGeometry(1, 0), cuerpo: new T.CylinderGeometry(.13, .24, .46, 16), dona: new T.TorusGeometry(1, .16, 8, 24) };
    G.pir.rotateY(Math.PI / 4);
    const pon = (o, geo, c, x, y, z, sx, sy = sx, sz = sx, ex) => { const m = new T.Mesh(G[geo], typeof c === 'object' ? c : mat(c, ex)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; o.add(m); return m; };
    const ventana = new T.MeshLambertMaterial({ color: 0x9ccfca, emissive: 0xffc75e, emissiveIntensity: .8 });

    // ---- terreno
    const alt = d => g.Planeta.alto(d.x, -d.y, d.z), hum = d => g.Planeta.humedad(d.x, -d.y, d.z);
    const paso1 = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, frioEn = d => g.Planeta.frio(d.y, hum(d), alt(d)), verdeEn = d => frioEn(d) > .66 ? 0 : Math.max(paso1(-.05, .05, U.vida.value - alt(d) * .55 + hum(d) * .55), g.Planeta.pradera(hum(d), alt(d)) * (1 - U.dano.value));
    const TW = movil ? 640 : 896, TH = TW / 2, datos = new Uint8Array(TW * TH * 4), tex = new T.DataTexture(datos, TW, TH, T.RGBAFormat);
    tex.wrapS = T.RepeatWrapping; tex.minFilter = tex.magFilter = T.LinearFilter;
    const U = { mapa: { value: tex }, vida: { value: 0 }, ceniza: { value: 0 }, rojo: { value: 0 }, grieta: { value: 0 }, foco: { value: 0 }, solD: { value: V(...[g.Planeta.luz[0], -g.Planeta.luz[1], g.Planeta.luz[2]]) }, luces: { value: 0 }, dano: { value: 0 } };
    const RUIDO = `uniform sampler2D mapa;uniform float vida,ceniza,rojo,grieta,foco,dano;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec4 lee(vec3 d){return texture2D(mapa,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5));}`;
    const suelo = new T.MeshLambertMaterial({ color: 0xffffff });
    suelo.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;' + RUIDO).replace('#include <map_fragment>', `
        vec3 d=normalize(vP);vec4 m=lee(d);float q=(m.r-.5)*2.,a=.12*q/max(.02,1.-abs(q)),hu=(m.g-.5)*1.2;
        float f1=n3(vP*.9),f2=n3(vP*3.5),f3=n3(vP*13.),a0=a;a+=(f1-.5)*.008+(f2-.5)*.004;vec3 c;
        if(a<0.){float t=clamp(1.+a*5.,0.,1.);c=mix(vec3(.03,.23,.31),vec3(.19,.6,.6),t*t);c+=smoothstep(-.007,-.001,a)*.35+(f2-.5)*.04;}
        else{float t=clamp(a*2.7,0.,1.);c=mix(vec3(.80,.44,.35),vec3(.95,.76,.64),t);float v=max(smoothstep(-.05,.05,vida-a*.55+hu*.55+(f1-.5)*.05),smoothstep(0.,.09,hu-max(0.,a0)*.3+(f1-.5)*.03)*.94*(1.-dano));c=mix(c,mix(vec3(.42,.63,.36),vec3(.62,.69,.42),t),v);
          c=mix(c,vec3(.97,.85,.67),(1.-smoothstep(.008,.014,a))*.75);c*=.9+f2*.12+f3*.1;}
        float gr=dot(c,vec3(.333));c=mix(c,vec3(gr*.62,gr*.57,gr*.56),ceniza);
        float polo=abs(d.y)+hu*.3+max(0.,a0)*.35+(f2-.5)*.02,placa=smoothstep(.34,.4,n3(vP*.55+7.)+(f2-.5)*.12);
        c=mix(c,mix(vec3(.78,.88,.91),vec3(.95,.98,.98),f1*.6+f2*.4),(a<0.?smoothstep(.78,.82,polo)*placa*.96:smoothstep(.64,.73,polo))*(1.-ceniza*.8));c=mix(c,c*vec3(1.1,.72,.62),rojo);
        diffuseColor.rgb*=c;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float k=abs(hu*.8+(m.b-.5)*.5+.02);totalEmissiveRadiance+=vec3(1.,.4,.12)*grieta*(1.-smoothstep(0.,.02,k));`);
    };
    const bola = new T.Mesh(new T.SphereGeometry(R, 320, 200), suelo); bola.receiveShadow = true; esc3.add(bola);
    const nubes = new T.Mesh(new T.SphereGeometry(R * 1.05, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vP;uniform vec3 solD;' + RUIDO + 'void main(){vec3 d=normalize(vP);float n=(lee(d).b-.5)*1.+(n3(vP*.7)-.5)*.1+(n3(vP*2.2)-.5)*.05;float l=smoothstep(-.15,.7,dot(d,solD));gl_FragColor=vec4(mix(vec3(.05,.13,.16),mix(vec3(1.,.98,.94),vec3(1.,.6,.5),rojo),l),smoothstep(.06,.3,n)*.8*(1.-foco)*(1.-ceniza));}' }));
    esc3.add(nubes);
    const aire = new T.Mesh(new T.SphereGeometry(R * 1.16, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: U,
      vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'varying vec3 n,p;uniform float foco,rojo,ceniza;void main(){float f=pow(clamp(abs(dot(normalize(n),normalize(p)))*1.9,0.,1.),2.6);gl_FragColor=vec4(mix(vec3(.45,.86,.82),vec3(1.,.4,.3),rojo)*(1.-ceniza*.8),f*.75*(1.-foco));}' })); esc3.add(aire);
    { const p = [], r = M.azar(91); for (let i = 0; i < 1400; i++) { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); p.push(s * Math.cos(a) * 900, z * 900, s * Math.sin(a) * 900); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); var estrellas = new T.Points(b, new T.PointsMaterial({ color: 0xfff6e4, size: 2.2, sizeAttenuation: false, transparent: true })); esc3.add(estrellas); }
    const astro = (c, r) => { const m = new T.Mesh(G.bola, new T.MeshBasicMaterial({ color: c })); m.scale.setScalar(r); esc3.add(m); return m; };
    const luna = astro(0xf1d9c5, 9), roja = astro(0xff6a4c, 5); luna.position.set(-190, 190, -150); roja.position.set(190, 175, -190);
    const almas = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffe8b4, size: 2.4, sizeAttenuation: false, transparent: true })); { const p = [], r = M.azar(7); for (let i = 0; i < 1800; i++) { const a = r() * TAU, q = R * (1.2 + r() * .16); p.push(Math.cos(a) * q, Math.sin(a) * q * .2 + (r() - .5), Math.sin(a) * q); } almas.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); almas.visible = false; esc3.add(almas); }

    // ---- marcos locales: x este, y arriba, z hacia la cámara
    const marco = (d, ref) => { const e = ref ? ref.clone().addScaledVector(d, -ref.dot(d)) : V(0, 1, 0).cross(d); if (e.lengthSq() < 1e-6) e.set(1, 0, 0); e.normalize(); const s = e.clone().cross(d); return { d: d.clone(), e, s, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(e, d, s)) }; };
    const mover = (f, x, z) => f.d.clone().multiplyScalar(R).addScaledVector(f.e, x).addScaledVector(f.s, z).normalize();
    const TIPOS = ['campo', 'obra', 'clinica', 'taller', 'torre', 'laboratorio', 'escuela', 'refugio', 'bosque', 'monte', 'mirador'];
    let ciudades = [], todas = null, nc = 0;
    function buscaCiudades() {
      const r = M.azar(M.huella('ciudades3d')), l = [], apto = d => { if (alt(d) < .02 || Math.abs(d.y) > .8) return false; const f = marco(d); let n = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; if (alt(mover(f, Math.cos(a) * 7, Math.sin(a) * 7)) > .012) n++; } return n >= 9; };
      let mejor = null; const meta = V(.12, -.02, .99).normalize();
      for (let i = 0; i < 5000 && l.length < 22; i++) { let d; if (!l.length) { if (i < 700) { d = V(meta.x + (r() - .5) * .9, meta.y + (r() - .5) * .9, meta.z).normalize(); if ((!mejor || d.dot(meta) > mejor.dot(meta)) && apto(d)) mejor = d; continue; } d = mejor || V(0, 0, 1); } else { const z = r() * 1.5 - .75, a = r() * TAU, s = Math.sqrt(1 - z * z); d = V(s * Math.cos(a), z, s * Math.sin(a)); if (l.some(c => c.f.d.dot(d) > .9) || !apto(d)) continue; } l.push({ i: l.length, f: marco(d), sitios: {} }); }
      return l;
    }
    function sitio(c, tipo, sem) {
      const k = ['casa', 'cama'].includes(tipo) ? 'casa' + Math.floor(M.dado('hogar', sem) * 40) : tipo; if (c.sitios[k]) return c.sitios[k];
      const vale = d => alt(d) > .013; let d = null;
      if (tipo === 'plaza') d = c.f.d.clone();
      else if (tipo === 'mar') { const a0 = M.dado('mar', c.i) * TAU; for (let q = 5; q < 80 && !d; q += 1.2) for (let i = 0; i < 28; i++) { const a = a0 + i / 28 * TAU, x = mover(c.f, Math.cos(a) * q, Math.sin(a) * q); if (alt(x) < -.006 && alt(mover(c.f, Math.cos(a) * (q + 3), Math.sin(a) * (q + 3))) < -.01) { let y = x; for (let s = .4; s < 8; s += .4) { y = mover(c.f, Math.cos(a) * (q - s), Math.sin(a) * (q - s)); if (alt(y) > .008) break; } d = y; c.haciaMar = x; break; } } }
      else { const i = TIPOS.indexOf(tipo), hog = k.startsWith('casa'), n = hog ? +k.slice(4) : i; for (let j = 0; j < 24 && !d; j++) { const a = hog ? n * 2.399 + j * .5 : (i % 6) / 6 * TAU + (i > 5 ? .5 : 0) + j * .26, q = (hog ? 9.6 + n % 3 * .5 : i > 5 ? 8.4 : 5.3) - (j > 14 ? 2 : 0), x = mover(c.f, Math.cos(a) * q, Math.sin(a) * q); if (vale(x)) d = x; } }
      const p = d || c.f.d, haciaC = c.f.d.clone().sub(p); if (tipo !== 'mar' && haciaC.length() * R > 1) haciaC.normalize(); else haciaC.set(0, 0, 0);
      if (tipo === 'mar' && d && c.haciaMar) haciaC.copy(d).sub(c.haciaMar).normalize(); // la cámara queda en tierra y el decorado, al fondo
      const f = haciaC.lengthSq() ? marco(p, p.clone().cross(haciaC)) : marco(p); if (tipo === 'mar' && c.haciaMar) f.mar = c.haciaMar; return c.sitios[k] = f;
    }

    const vida = g.Vida3D.crear({ T, R, esc3, pon, marco, mover, alt, hum, V, movil, quieto, ventana });

    // ---- capas instanciadas
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), giroY = new T.Quaternion(), EY = V(0, 1, 0), v1 = V(), v2 = V(), col = new T.Color();
    const inst = (geo, material, n, sombra = true) => { const m = new T.InstancedMesh(geo, material, n); m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = true; m.count = 0; if (material === blanco) m.setColorAt(0, col.set(0xffffff)); esc3.add(m); return m; };
    const blanco = new T.MeshLambertMaterial({ color: 0xffffff }), tr = (geo, x, y, z, sx, sy, sz) => { const h = geo.clone(); h.scale(sx, sy, sz); h.translate(x, y, z); return h; };
    function une(l) { const p = [], n = []; for (const h of l) { const k = h.index ? h.toNonIndexed() : h; p.push(...k.attributes.position.array); n.push(...k.attributes.normal.array); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return b; }
    const NCASA = 1000, CP0 = new T.ConeGeometry(1, 1, 5);
    const casas = { pared: inst(tr(G.caja, 0, .5, 0, 1.3, 1, 1.1), blanco, NCASA), techo: inst(tr(G.pir, 0, 1.34, 0, 1.1, .72, .98), blanco, NCASA), vent: inst(une([tr(G.caja, -.33, .55, .56, .28, .28, .04), tr(G.caja, .33, .55, .56, .28, .28, .04), tr(G.caja, .66, .55, 0, .04, .28, .3)]), ventana, NCASA, false), puerta: inst(tr(G.caja, 0, .26, .56, .26, .52, .05), mat(0x7a4a33), NCASA, false) };
    const filas = []; for (let y = 0; y < 7; y++) for (let x = -1; x < 2; x++) { filas.push(tr(G.caja, x * .3, .5 + y * .5, .5, .17, .26, .04)); filas.push(tr(G.caja, .5, .5 + y * .5, x * .3, .04, .26, .17)); filas.push(tr(G.caja, -.5, .5 + y * .5, x * .3, .04, .26, .17)); filas.push(tr(G.caja, x * .3, .5 + y * .5, -.5, .17, .26, .04)); }
    const torres = { cuerpo: inst(tr(G.caja, 0, 2, 0, 1, 4, 1), blanco, NCASA), vent: inst(une(filas), ventana, NCASA, false), tapa: inst(une([tr(G.caja, 0, 4.12, 0, .8, .24, .8), tr(G.caja, 0, 4.7, 0, .06, 1, .06)]), mat(0x2f8f8b), NCASA) };
    const arboles = { copa: inst(une([tr(G.roca, 0, 1.15, 0, .55, .62, .55), tr(G.roca, .22, 1.55, .1, .36, .38, .36)]), blanco, 1500), tronco: inst(tr(G.cil, 0, .35, 0, .09, .7, .09), mat(0x7a4a33), 1500) };
    const CN = new T.ConeGeometry(1, 1, 7), pinos = { copa: inst(une([tr(CN, 0, .75, 0, .55, .8, .55), tr(CN, 0, 1.25, 0, .42, .7, .42), tr(CN, 0, 1.7, 0, .28, .6, .28)]), blanco, 420), tronco: inst(tr(G.cil, 0, .2, 0, .08, .4, .08), mat(0x5b3a2a), 420) }, hielos = inst(une([tr(CP0, 0, .45, 0, .3, .95, .3), tr(CP0, .32, .25, .1, .2, .55, .2), tr(CP0, -.26, .2, .18, .16, .42, .16)]), new T.MeshLambertMaterial({ color: 0xbfe6ee, emissive: 0x2a5f6c, emissiveIntensity: .35, flatShading: true }), 260);
    const rocas = inst(G.roca, blanco, 500), CP = new T.ConeGeometry(1, 1, 7, 1), montes = inst(tr(CP, 0, .5, 0, 1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 260), nieve = inst(tr(CP, 0, .86, 0, .3, .3, .3), new T.MeshLambertMaterial({ color: 0xfbf4ea, flatShading: true }), 260);
    const coloca = (m, i, f, x, z, giro, s, sy = s) => { v1.copy(mover(f, x, z)); const w = marco(v1); q4.copy(w.q).multiply(giroY.setFromAxisAngle(EY, giro)); m4.compose(v1.multiplyScalar(R), q4, v2.set(s, sy, s)); (Array.isArray(m) ? m : [m]).forEach(k => k.setMatrixAt(i, m4)); };
    const caminos = new T.Group(); esc3.add(caminos);
    const puntos = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'uniform vec3 solD;uniform float foco,luces;varying float a;void main(){vec3 d=normalize(position);a=smoothstep(.12,-.12,dot(d,solD))*(1.-foco)*luces;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(420./-q.z,1.5,5.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(1.,.8,.42,a*.85);}' })); puntos.frustumCulled = false; esc3.add(puntos);
    let edif = [], sueltos = []; const CERO = new T.Matrix4().makeScale(0, 0, 0);
    const estorba = (d, f, l0) => { v2.copy(d).sub(f.d).multiplyScalar(R); const l = v2.length(), z = v2.dot(f.s); return l < l0 || (z > -.5 && z < 9 && Math.abs(v2.dot(f.e)) < 3.5); };
    function construye() {
      const v = op.vista, pob = v.pob, lg = pob > 0 ? Math.log10(pob) : 0, muerto = v.situacion === 'extincion', dano = muerto ? 1 : v.dano || 0; if (!todas) todas = buscaCiudades();
      nc = pob < 1000 ? 1 : Math.min(todas.length, 2 + Math.floor((lg - 3) * 6.4)); ciudades = todas.slice(0, nc);
      U.vida.value = (pob ? -.16 + lg * .062 : -.2) - dano * .28; U.ceniza.value = muerto ? .95 : dano * .7; U.rojo.value = v.situacion === 'catastrofe' ? 1 : 0; U.dano.value = dano; U.grieta.value = v.quebrado ? 1 : v.situacion === 'catastrofe' ? .5 : 0; U.luces.value = muerto || pob < 1e4 ? 0 : 1 - dano * .8; almas.visible = muerto; roja.visible = pob >= 1000 && !v.pasado; roja.scale.setScalar(2 + Math.pow(clamp((lg - 3) / 3), 4) * 13);
      const r = M.azar(M.huella('casas3d')); let a = 0, b = 0; edif = [];
      const PARED = [0xfbeedd, 0xf6d9c4, 0xdcebe2, 0xffd9b8, 0xe9f0ea], TECHO = [0xe8573f, 0xe8573f, 0x2f8f8b, 0xc9452d, 0xf2b84b];
      for (const c of ciudades) {
        const total = pob < 1 ? 0 : pob < 10 ? Math.ceil(pob / 4) : pob < 1000 ? 3 + (lg - 1) * 11 : Math.min(46, 14 + (lg - 3) * 11 - c.i * .7 + (c.i ? 0 : 10)); let n = 0;
        for (let i = 0; i < 90 && n < total; i++) {
          const q = 2.9 + Math.sqrt(i / 90) * 8.2, an = i * 2.39996, x = Math.cos(an) * q, z = Math.sin(an) * q, d = mover(c.f, x, z), w = r(), w2 = r(); if (alt(d) < .013) continue;
          if (TIPOS.some(t => sitio(c, t).d.distanceTo(d) * R < 3)) continue; n++;
          const roto = w2 < dano * .85, alta = lg > 4.6 && w < clamp((lg - 4.4) * .34) * (q < 7.5 ? 1 : .35), giro = Math.round(r() * 4) * Math.PI / 2 + .2 * (w - .5), s = .82 + w2 * .3, sy = alta ? s * (.6 + w * 1.3 * clamp((lg - 4) / 2.2, .4, 1)) : s * (roto ? .55 : 1);
          edif.push({ alta, c, x, z, giro, s, sy, roto, d, p: PARED[Math.floor(r() * 5)], t: frioEn(d) > .68 ? (r(), 0xeef5f6) : TECHO[Math.floor(r() * 5)], i: alta ? b++ : a++ });
        }
      }
      sueltos = []; levanta(null);
      const rr = M.azar(M.huella('bosque3d')); let na = 0, nr = 0, nm = 0, np = 0, nh = 0; const cimas = []; sueltos = []; const libre = (d, q) => !todas.some(c => c.f.d.distanceTo(d) * R < q);
      for (let i = 0; i < 9000 && (na < 1500 || nm < 130); i++) {
        const z = rr() * 1.7 - .85, an = rr() * TAU, s = Math.sqrt(1 - z * z), w = rr(), d = V(s * Math.cos(an), z, s * Math.sin(an)), h = alt(d); if (h < .02) continue;
        if (h > .1 && nm < 130 && libre(d, 15)) { const k = 1.1 + w * 1.9 + h * 3; if (cimas.some(c => c.distanceTo(d) * R < 3.1)) continue; cimas.push(d); const f = marco(d); coloca([montes, nieve], nm, f, 0, 0, w * 6, k, k * 1.3); sueltos.push({ m: [montes, nieve], i: nm, d, k: m4.clone(), l: 5 }); montes.setColorAt(nm++, col.set(muerto ? 0x5a5150 : (frioEn(d) > .68 ? [0xdfeaec, 0xcfdfe3, 0xe9f1f1] : [0xb8694f, 0xa8604c, 0xc67e60])[Math.floor(w * 3)])); continue; }
        const fr0 = frioEn(d), cerca0 = () => todas.some(c => c.f.d.distanceTo(d) * R < 11 && (c.f.d.distanceTo(d) * R < 3 || TIPOS.some(t => sitio(c, t).d.distanceTo(d) * R < 2.2)));
        if (fr0 > .6 && fr0 < .82 && np < 420 && w < .62) { if (cerca0()) continue; coloca([pinos.copa, pinos.tronco], np, marco(d), 0, 0, w * 6, .75 + w * .9); sueltos.push({ m: [pinos.copa, pinos.tronco], i: np, d, k: m4.clone() }); pinos.copa.setColorAt(np++, col.set(fr0 > .69 ? [0xdcebe8, 0xc4ddd8][Math.floor(w * 3) % 2] : [0x2f6652, 0x3b7560][Math.floor(w * 3) % 2])); }
        else if (fr0 > .74 && nh < 260 && w > .7) { if (cerca0()) continue; coloca(hielos, nh, marco(d), 0, 0, w * 6, .5 + (w - .7) * 3.4); sueltos.push({ m: [hielos], i: nh++, d, k: m4.clone() }); }
        else if (fr0 <= .64 && na < 1500 && verdeEn(d) > .55 && w < (pob < 1000 ? .5 : 1)) { if (cerca0()) continue; coloca([arboles.copa, arboles.tronco], na, marco(d), 0, 0, w * 6, .7 + w * .8); sueltos.push({ m: [arboles.copa, arboles.tronco], i: na, d, k: m4.clone() }); arboles.copa.setColorAt(na++, col.set([0x4f8a5a, 0x5f9b62, 0x3e7450, 0x7fae5c][Math.floor(w * 4)])); }
        else if (nr < 500) { coloca(rocas, nr, marco(d), 0, 0, w * 6, .12 + w * .35); sueltos.push({ m: [rocas], i: nr, d, k: m4.clone() }); rocas.setColorAt(nr++, col.set(muerto ? 0x4d4747 : 0xc98a72)); }
      }
      arboles.copa.count = arboles.tronco.count = muerto ? 0 : na; rocas.count = nr; montes.count = nieve.count = nm; pinos.copa.count = pinos.tronco.count = muerto ? 0 : np; hielos.count = muerto ? 0 : nh; for (const m of [arboles.copa, arboles.tronco, pinos.copa, pinos.tronco, hielos, rocas, montes, nieve]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      caminos.children.forEach(k => k.geometry.dispose()); caminos.clear(); const pos = [], lp = []; const mr = M.azar(3);
      for (const c of ciudades) {
        const n = Math.round(30 + lg * 26); for (let i = 0; i < n; i++) { const an = mr() * TAU, q = Math.pow(mr(), 1.3) * 12, d = mover(c.f, Math.cos(an) * q, Math.sin(an) * q); if (alt(d) > 0) lp.push(d.x * R * 1.012, d.y * R * 1.012, d.z * R * 1.012); }
        if (!c.i) continue; const o = ciudades.slice(0, c.i).sort((x, y) => y.f.d.dot(c.f.d) - x.f.d.dot(c.f.d))[0], an = c.f.d.angleTo(o.f.d), n2 = Math.ceil(an * R / .7), eje = c.f.d.clone().cross(o.f.d).normalize(); let ant = null;
        for (let i = 0; i <= n2; i++) { const d = c.f.d.clone().applyAxisAngle(eje, an * i / n2), l = eje.clone().multiplyScalar(.32), p = d.clone().multiplyScalar(R + .035), A = p.clone().add(l), B = p.clone().sub(l), t = alt(d) > .004 && i * .7 > 2.6 && (n2 - i) * .7 > 2.6; if (t && ant) pos.push(...ant[0], ...ant[1], ...A, ...ant[1], ...B, ...A); if (t && i % 2) { const h = d.multiplyScalar(R * 1.012); lp.push(h.x, h.y, h.z); } ant = t ? [A, B] : null; }
      }
      if (pos.length) { const b2 = new T.BufferGeometry(); b2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b2.computeVertexNormals(); const m = new T.Mesh(b2, mat(muerto ? 0x4a4544 : 0xf4e3cc, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; caminos.add(m); }
      vida.construye(v, ciudades.length ? ciudades : todas);
      puntos.geometry.dispose(); puntos.geometry = new T.BufferGeometry(); puntos.geometry.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
    }
    function levanta(f) { // f: marco enfocado; despeja lo que taparía la cámara
      for (const x of sueltos) for (const m of x.m) { m.setMatrixAt(x.i, f && estorba(x.d, f, x.l || 2.6) ? CERO : x.k); m.instanceMatrix.needsUpdate = true; }
      let a = 0, b = 0; for (const e of edif) {
        let s = e.s, sy = e.sy; if (f && estorba(e.d, f, 3)) s = sy = 0;
        const gr = e.roto ? 0x5d5452 : e.p;
        if (e.alta) { const L = [torres.cuerpo, torres.vent, torres.tapa]; coloca(L, b, e.c.f, e.x, e.z, e.giro, s, sy); if (e.roto) { m4.makeScale(0, 0, 0); torres.tapa.setMatrixAt(b, m4); torres.vent.setMatrixAt(b, m4); } torres.cuerpo.setColorAt(b++, col.set(gr)); }
        else { const L = Object.values(casas); coloca(L, a, e.c.f, e.x, e.z, e.giro, s, sy); if (e.roto) { m4.makeScale(0, 0, 0); casas.techo.setMatrixAt(a, m4); casas.vent.setMatrixAt(a, m4); } casas.pared.setColorAt(a, col.set(gr)); casas.techo.setColorAt(a++, col.set(e.t)); }
      }
      for (const m of Object.values(casas)) m.count = a; for (const m of Object.values(torres)) m.count = b; for (const m of [...Object.values(casas), ...Object.values(torres)]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }

    // ---- hierba, flores o nieve a los pies de la personita
    const hierba = inst(une([tr(CP0, 0, .11, 0, .03, .24, .03), tr(CP0, .07, .08, .02, .025, .18, .025), tr(CP0, -.06, .08, -.03, .025, .16, .025)]), blanco, 170, false), flor = inst(une([tr(G.cil, 0, .1, 0, .01, .2, .01), tr(G.bola, 0, .22, 0, .05, .04, .05)]), blanco, 60, false), monton = inst(tr(G.media, 0, 0, 0, 1, .4, 1), new T.MeshLambertMaterial({ color: 0xf6fbfb }), 40, false);
    function alfombra(f, dentro) {
      hierba.count = flor.count = monton.count = 0; if (!f || dentro || op.vista.situacion === 'extincion') return; const r = M.azar(Math.floor((f.d.x + 2) * 1e6)), ve = verdeEn(f.d), helado = frioEn(f.d) > .66; let a = 0, b = 0, c = 0;
      for (let i = 0; i < 260; i++) { const x = (r() - .5) * 15, z = -3.5 + r() * 9, w = r(), d = mover(f, x, z); if (alt(d) < .013 || (Math.abs(x) < 1.7 && z > -1 && z < 2)) continue; if (helado) { if (c < 40 && w < .3) coloca(monton, c++, f, x, z, w * 20, .12 + w); } else if (w < verdeEn(d) * .85) { if (w < .16 && b < 60) { flor.setColorAt(b, col.set([0xe8573f, 0xf2b84b, 0xfff3e2, 0xc96f9a][Math.floor(w * 25) % 4])); coloca(flor, b++, f, x, z, 0, 1 + w * 3); } else if (a < 170) { hierba.setColorAt(a, col.set([0x5f9b52, 0x7fae5c, 0x4f8a4a][Math.floor(w * 60) % 3])); coloca(hierba, a++, f, x, z, w * 40, .8 + w * .9); } } }
      hierba.count = a; flor.count = b; monton.count = c; for (const m of [hierba, flor, monton]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
    const clima = c => { const h = reloj(); return frioEn(c.f.d) > .66 ? 'nieve' : op.vista.situacion === 'normal' && op.vista.pob > 0 && M.dado('lluvia', c.i, h.dia, Math.floor(h.h / 3)) < .16 ? 'lluvia' : h.h > 20 || h.h < 5.5 ? 'luces' : ''; };

    // ---- encuentros: dos personitas se acercan, hacen algo juntas y siguen con lo suyo
    const GESTOS = { amistad: ['abrazo', 'charla', 'choque', 'juego', 'risa'], amor: ['amor', 'baile', 'charla', 'abrazo'], rivalidad: ['pelea', 'pelea', 'charla'], vecina: ['charla', 'saludo', 'risa', 'baile', 'charla', 'juego', 'choque'] };
    const SEP = { abrazo: .2, amor: .27, choque: .33, juego: .85, pelea: .36, baile: .36, saludo: .5, charla: .37, risa: .36 };
    const HACE = { abrazo: 'Se abraza con', charla: 'Charla con', choque: 'Choca los cinco con', juego: 'Juega a la pelota con', risa: 'Se ríe a carcajadas con', amor: 'Va de la mano con', baile: 'Baila con', pelea: 'Discute con', saludo: 'Saluda a' };
    function encuentro(h, t, m) {
      const e = h.enc; if (!e || (e.con && e.con.de) || (e.t0 !== undefined && e.t0 === null)) return m;
      const u = e.t0 != null ? (t - e.t0) / e.P : t / e.P + e.f, c = Math.floor(u), x = (u - c) * e.P; if (u < 0 || x > e.D || (e.t0 == null && Math.max(h.libre || 0, e.con.libre || 0) > t - x)) return m;
      const g0 = e.g[(c + e.k) % e.g.length], tx = e.cx + e.lado * SEP[g0], w = x < 3 ? suave(x / 3) : x > e.D - 3 ? suave((e.D - x) / 3) : 1, px = mix(m.x, tx, w), pz = mix(m.z, e.cz, w);
      if (x < 3 || x > e.D - 3) { const s = x < 3 ? 1 : -1; return { x: px, z: pz, g: Math.atan2((tx - m.x) * s, (e.cz - m.z) * s), anda: true }; }
      return { x: px, z: pz, g: Math.atan2(-e.lado, g0 === 'abrazo' ? .15 : g0 === 'amor' ? 1.6 : .6), anda: false, gesto: g0, lado: e.lado, cx: e.cx, cz: e.cz };
    }
    const une2 = (a, b, tipo) => { const s = a.s + b.s, z = { P: 26 + fr(s) * 14, D: 14 + fr(s * 2) * 5, f: fr(s * 3.7), k: Math.floor(fr(s * 7.3) * 7), cx: (fr(s * 5.1) - .5) * 6, cz: .3 + fr(s * 1.9) * 2.6, g: GESTOS[tipo], tipo }; a.enc = { ...z, lado: -1, con: b }; b.enc = { ...z, lado: 1, con: a }; };
    function empareja(ya, ts) {
      const lug = new Map(), t = (ts / 1000) % 1e6; for (const h of hab) { h.antes = h.enc && h.enc.con; h.enc = null; if (h.act.tipo === 'cama' || op.vista.situacion !== 'normal') continue; if (!lug.has(h.f)) lug.set(h.f, []); lug.get(h.f).push(h); }
      for (const l of lug.values()) { const libres = new Map(l.map(h => [h.k, h])); if (op.vista.pob <= hab.length) for (const h of l) { if (h.enc) continue; h.v = h.v || M.vinculos(h.p, op.mundo, op.porN); for (const v of h.v) { const o = libres.get(v.n); if (o && !o.enc) { une2(h, o, v.tipo); break; } } } const r = l.filter(h => !h.enc).sort((a, b) => a.s - b.s); for (let i = 0; i + 1 < r.length; i += 2) une2(r[i], r[i + 1], 'vecina'); }
      for (const h of hab) if (h.enc && h.enc.con !== h.antes) h.libre = ya ? 0 : t;
    }
    // Quien acompaña a la personita buscada: antes un vínculo suyo; si no, alguien que esté despierto
    function compania(p, a) {
      if (a.tipo === 'cama' || op.vista.situacion !== 'normal' || op.vista.pob < 1) return null; const ts = Date.now(), vale = q => { const b = M.ahora(q, op.mundo, ts); return b.tipo !== 'cama' && (b.tipo === a.tipo || !b.enTurno); };
      const vs = p.n ? M.vinculos(p, op.mundo, op.porN) : [], h0 = reloj(), giro = Math.floor(h0.h) + h0.dia; for (let i = 0; i < vs.length; i++) { const v = vs[(i + giro) % vs.length]; if (vale(v.p)) return { p: v.p, n: v.n, tipo: v.tipo }; }
      for (let i = 0; i < 14; i++) { const n = 1 + Math.floor(M.dado('visita', p.semilla, h0.dia, Math.floor(h0.h), i) * op.vista.pob); if (n === p.n) continue; const q = op.porN(n); if (q.semilla !== p.semilla && vale(q)) return { p: q, n, tipo: 'vecina' }; } return null;
    }
    const QUIEN = { amistad: 'su amiga, la habitante ', amor: 'su amor, la habitante ', rivalidad: 'su rival, la habitante ', vecina: 'la habitante ' };

    // ---- habitantes
    const gente = { ropa: inst(une([tr(G.cuerpo, 0, .4, 0, 1, 1, 1), tr(G.bola, -.24, .42, 0, .06, .13, .06), tr(G.bola, .24, .42, 0, .06, .13, .06)]), blanco, MAX), piel: inst(tr(G.bola, 0, .82, 0, .21, .21, .21), blanco, MAX), pelo: inst(tr(G.bola, 0, .89, -.035, .222, .185, .21), blanco, MAX), pies: inst(une([tr(G.caja, -.08, .1, 0, .08, .2, .09), tr(G.caja, .08, .1, 0, .08, .2, .09)]), mat(0x3b2f3a), MAX) };
    for (const k of ['piel', 'pelo', 'pies']) gente[k].instanceMatrix = gente.ropa.instanceMatrix;
    let hab = [], despiertos = 0;
    const rasgosCol = p => ({ ropa: g.Ficha.VEST[Math.floor(p.aspecto.ropa * 8)], piel: g.Ficha.PIEL[Math.floor(p.aspecto.piel * 7)], pelo: g.Ficha.PELO[Math.floor(p.aspecto.pelo * 7)] });
    const vive = p => ciudades[Math.floor(M.dado('casa', p.semilla) * nc)] || ciudades[0];
    function puebla() {
      const pob = op.vista.situacion === 'extincion' ? 0 : op.vista.pob, n = Math.min(pob, MAX, pob < 1000 ? 130 : 40 + nc * 60); hab = [];
      for (let i = 0; i < n; i++) { const k = pob <= n ? i + 1 : 1 + Math.floor((i + fr(i * 7.13)) / n * pob), p = op.porN(k), c = rasgosCol(p); hab.push({ p, k, c: vive(p), s: (p.semilla % 99991) / 13.7, act: null }); gente.ropa.setColorAt(i, col.set(c.ropa)); gente.piel.setColorAt(i, col.set(c.piel)); gente.pelo.setColorAt(i, col.set(c.pelo)); }
      for (const m of Object.values(gente)) { m.count = n; if (m.instanceColor) m.instanceColor.needsUpdate = true; } activa(true);
    }
    const reloj = () => M.hora(Date.now(), op.mundo.tz);
    function activa(ya) { const ts = Date.now(); despiertos = 0; for (const h of hab) { const a = M.ahora(h.p, op.mundo, ts); if (a.tipo !== 'cama') despiertos++; if (h.act && h.act.tipo === a.tipo) { h.act = a; continue; } const f = sitio(h.c, a.tipo, h.p.semilla); if (!ya && h.f && h.act.tipo !== 'cama' && a.tipo !== 'cama') { h.de = h.f; h.t0 = ts; h.libre = 0; h.dur = Math.max(6e3, Math.min(4e4, h.f.d.angleTo(f.d) * R / .9 * 1e3)); } h.act = a; h.f = f; } empareja(ya, ts); if (op.alContar) op.alContar(despiertos, hab.length); }
    // Movimiento a partir de la hora: camina a un punto cercano, se para, actúa y vuelve a empezar
    function paso(s, t, pose, foco) {
      const P = (pose === 'andar' ? 7 : 11) + fr(s) * 5, u = t / P + fr(s * 3.1), k = Math.floor(u) % 100000, f = (u - Math.floor(u)) * P, W = pose === 'andar' ? P * .72 : 2.6, ax = foco ? 1.1 : 4.2, pt = n => [(fr(s + n * 12.9) - .5) * 2 * ax, foco ? .5 + fr(s * 1.7 + n * 4.1) * 1 : -.4 + fr(s * 1.7 + n * 4.1) * 4];
      const a = pt(k), b = pt(k + 1); if (f < W) { const e = f / W; return { x: mix(a[0], b[0], e), z: mix(a[1], b[1], e), g: Math.atan2(b[0] - a[0], b[1] - a[1]), anda: true }; } return { x: b[0], z: b[1], g: (fr(s + k) - .5) * (pose === 'trabajo' ? 1.9 : 1.2), anda: false };
    }
    function donde(h, t, foco) {
      let m = paso(h.s, t, h.act.pose, foco); if (h.lejos) m.x += h.lejos; if (!h.de) m = encuentro(h, t, m); let d = mover(h.f, m.x, m.z), w = marco(d, h.f.e); if (h.de) { const e = (Date.now() - h.t0) / h.dur; if (e >= 1) { h.de = null; h.libre = t; } else { d = h.de.d.clone().lerp(d, e).normalize(); w = marco(d); const h2 = h.f.d.clone().sub(d); m.g = Math.atan2(h2.dot(w.e), h2.dot(w.s)); m.anda = true; } } return { w, m };
    }

    // ---- personita con detalle
    const HERR = { agricultura: o => { pon(o, 'cil', 0x8d5130, 0, 0, 0, .018, .8, .018); pon(o, 'caja', 0x8fa3a3, .07, .38, 0, .18, .05, .06); }, construccion: o => { pon(o, 'cil', 0x8d5130, 0, .06, 0, .02, .36, .02); pon(o, 'caja', 0x6f7f80, 0, .24, 0, .2, .1, .1); }, medicina: o => { pon(o, 'caja', 0xfbfaf4, 0, -.12, 0, .24, .18, .1); pon(o, 'caja', 0xe8573f, 0, -.12, .052, .04, .12, .01); pon(o, 'caja', 0xe8573f, 0, -.12, .052, .12, .04, .01); }, exploracion: o => pon(o, 'caja', 0xf6e7d2, 0, .06, .05, .3, .22, .015), pesca: o => { const c = pon(o, 'cil', 0x8d5130, .16, .34, .1, .012, .95, .012); c.rotation.set(.4, 0, -.45); }, ingenieria: o => { pon(o, 'caja', 0x8fa3a3, 0, .08, 0, .05, .32, .03); pon(o, 'dona', 0x8fa3a3, 0, .28, 0, .06); }, arte: o => { pon(o, 'cil', 0x8d5130, 0, .1, 0, .014, .34, .014); pon(o, 'cono', 0xe8573f, 0, .31, 0, .03, .09, .03); }, guardia: o => { pon(o, 'cil', 0x8d5130, 0, .12, 0, .018, 1.15, .018); pon(o, 'cono', 0xdfe9e6, 0, .78, 0, .05, .18, .05); }, ciencia: o => { pon(o, 'cono', 0x9fe0d6, 0, .06, 0, .1, .2, .1); pon(o, 'cil', 0xcdeee9, 0, .18, 0, .03, .1, .03); }, ensenanza: o => { pon(o, 'caja', 0xfffaf0, -.07, .06, .03, .15, .2, .03).rotation.y = .3; pon(o, 'caja', 0xf2b84b, .07, .06, .03, .15, .2, .03).rotation.y = -.3; }, cocina: o => { pon(o, 'cil', 0x8d5130, 0, .1, 0, .016, .4, .016); pon(o, 'bola', 0xa8663f, 0, .32, 0, .05, .07, .025); } };
    const GORRO = { agricultura: o => { pon(o, 'cil', 0xf0cf7a, 0, .09, 0, .34, .025, .34); pon(o, 'media', 0xe3b95a, 0, .09, 0, .19, .17, .19); }, construccion: o => { pon(o, 'media', 0xf2b84b, 0, .06, 0, .235, .21, .235); pon(o, 'caja', 0xd99a2b, 0, .07, .2, .26, .025, .14); }, medicina: o => { pon(o, 'cil', 0xfbfaf4, 0, .16, 0, .17, .1, .17); pon(o, 'caja', 0xe8573f, 0, .16, .172, .035, .08, .01); pon(o, 'caja', 0xe8573f, 0, .16, .172, .08, .03, .01); }, exploracion: o => { pon(o, 'cil', 0xa8663f, 0, .1, 0, .32, .025, .32); pon(o, 'cil', 0x8d5130, 0, .17, 0, .17, .15, .17); }, pesca: o => { pon(o, 'media', 0x2f6f8b, 0, .05, 0, .232, .22, .232); pon(o, 'bola', 0xfff6e8, 0, .29, 0, .05); }, ingenieria: o => { for (const x of [-.08, .08]) { const l = pon(o, 'cil', 0x9ad6d6, x, .12, .185, .065, .05, .065); l.rotation.x = 1.3; } }, arte: o => pon(o, 'bola', 0xe8573f, .04, .17, 0, .24, .07, .22).rotation.z = -.2, guardia: o => { pon(o, 'media', 0xb9c9c6, 0, .04, 0, .24, .24, .24); pon(o, 'caja', 0xe8573f, 0, .29, 0, .035, .14, .2); }, ciencia: () => { }, ensenanza: o => { pon(o, 'caja', 0x2b2f4a, 0, .22, 0, .42, .025, .42); pon(o, 'cil', 0x2b2f4a, 0, .16, 0, .17, .1, .17); }, cocina: o => { pon(o, 'cil', 0xfffaf0, 0, .18, 0, .17, .12, .17); pon(o, 'bola', 0xfffaf0, 0, .28, 0, .22, .11, .22); } };
    function figura(p) {
      const o = new T.Group(), c = rasgosCol(p), piel = +('0x' + c.piel.slice(1)), ropa = +('0x' + c.ropa.slice(1)), pelo = +('0x' + c.pelo.slice(1)), t = new T.Group(); o.add(t); const u = { t };
      u.pi = [-1, 1].map(s => { const h = new T.Group(); h.position.set(s * .09, .22, 0); pon(h, 'cil', 0x3b2f3a, 0, -.1, 0, .05, .2, .05); pon(h, 'bola', 0x2b2024, 0, -.19, .03, .065, .035, .09); t.add(h); return h; });
      pon(t, 'cuerpo', ropa, 0, .42, 0, 1); pon(t, 'bola', ropa, 0, .64, 0, .135, .07, .125);
      u.br = [-1, 1].map(s => { const h = new T.Group(); h.position.set(s * .15, .61, 0); pon(h, 'cil', ropa, 0, -.11, 0, .045, .24, .045); pon(h, 'bola', piel, 0, -.25, 0, .055); h.rotation.z = s * .35; t.add(h); return h; });
      const cab = u.cab = new T.Group(); cab.position.y = .85; t.add(cab); pon(cab, 'bola', piel, 0, 0, 0, .215, .21, .205);
      const e = Math.floor(p.aspecto.peinado * 4); const pl = pon(cab, 'media', pelo, 0, .015, -.02, .232, .225, .225); pl.rotation.x = -.42; if (e === 1) pon(cab, 'bola', pelo, 0, -.08, -.1, .22, .24, .15); if (e === 2) pon(cab, 'bola', pelo, 0, .26, -.05, .1); if (e === 3) for (const s of [-1, 1]) pon(cab, 'bola', pelo, s * .23, -.03, -.03, .07, .1, .07);
      u.ojos = [-1, 1].map(s => pon(cab, 'bola', 0x2b2024, s * .078, .01, .188, .026, .034, .02)); for (const s of [-1, 1]) pon(cab, 'bola', 0xf08a70, s * .125, -.05, .162, .036, .024, .018); pon(cab, 'bola', 0x8a332c, 0, -.075, .19, p.tiene('miedosa') ? .02 : .042, p.tiene('miedosa') ? .028 : .012, .012);
      u.util = new T.Group(); u.util.position.set(0, -.25, .04); HERR[p.rol](u.util); u.br[1].add(u.util); u.gorro = new T.Group(); GORRO[p.rol](u.gorro); cab.add(u.gorro); o.userData = u; esc3.add(o); return o;
    }
    function anima(o, pose, anda, t, s, m) {
      const u = o.userData, w = t * 7 + s; u.util.visible = u.gorro.visible = pose === 'trabajo'; const lie = pose === 'cama'; u.pi.forEach(k => k.visible = !lie); u.t.rotation.set(0, 0, 0); u.t.position.set(0, 0, 0); u.ojos.forEach(k => k.scale.y = lie || (t + s) % 4.3 < .13 ? .004 : .034);
      if (lie) { u.t.rotation.z = Math.PI / 2; u.t.position.set(.42, .62, 0); u.t.rotation.y = 0; u.br.forEach(b => b.rotation.x = 0); u.cab.rotation.set(0, -1.1, 0); return; } u.cab.rotation.set(0, Math.sin(t * .7 + s) * .25, Math.sin(t * .9 + s) * .05);
      if (anda) { u.pi[0].rotation.x = Math.sin(w) * .7; u.pi[1].rotation.x = -Math.sin(w) * .7; u.br[0].rotation.x = -Math.sin(w) * .6; u.br[1].rotation.x = pose === 'trabajo' ? -.5 : Math.sin(w) * .6; u.t.position.y = Math.abs(Math.cos(w)) * .035; }
      else { u.pi.forEach(k => k.rotation.x = 0); u.t.position.y = Math.sin(t * 2.2 + s) * .008; if (pose === 'trabajo') { u.br[1].rotation.x = -1.15 + Math.sin(t * 4.5 + s) * .6; u.br[0].rotation.x = -.5; u.cab.rotation.x = .18; } else { const saluda = (t + s * 2) % 9 < 2; u.br[1].rotation.x = saluda ? -2.7 : Math.sin(t * 1.6 + s) * .12; u.br[1].rotation.z = saluda ? .35 + Math.sin(t * 9) * .3 : .35; u.br[0].rotation.x = -Math.sin(t * 1.6 + s) * .12; } }
      if (anda || pose === 'trabajo') u.br[1].rotation.z = .35; u.br[0].rotation.z = -.35;
      if (!m || !m.gesto) return; const [i, d] = u.br, l = m.lado, habla = Math.sin(t * 1.4) * l > 0; u.util.visible = false; u.cab.rotation.set(0, 0, 0); i.rotation.set(0, 0, -.35); d.rotation.set(0, 0, .35);
      if (m.gesto === 'abrazo') { i.rotation.x = d.rotation.x = -1.5; i.rotation.z = .35; d.rotation.z = -.35; u.cab.rotation.z = l * .22; u.t.rotation.x = .06; u.t.rotation.z = Math.sin(t * 2.2) * .04; }
      else if (m.gesto === 'amor') { const b = l < 0 ? d : i; b.rotation.z = l < 0 ? .85 : -.85; u.cab.rotation.z = l * .2; u.t.rotation.z = Math.sin(t * 1.5) * .05; }
      else if (m.gesto === 'choque') { const q = Math.max(0, Math.sin(t * 2.6)); d.rotation.x = -1.2 - q * 1.2; u.t.position.y = q * q * .09; }
      else if (m.gesto === 'juego') { const q = (t * .8 + m.cx) % 2, yo = l < 0 ? Math.min(q, 2 - q) : 1 - Math.min(q, 2 - q); i.rotation.x = d.rotation.x = -1.7 + yo * 1.1; u.t.position.y = Math.max(0, .3 - yo) * .25; }
      else if (m.gesto === 'pelea') { if (habla) { d.rotation.x = -1.5 + Math.sin(t * 13) * .45; i.rotation.x = -.7; u.t.rotation.x = .14; u.cab.rotation.x = Math.sin(t * 11) * .08; } else { i.rotation.x = d.rotation.x = -.9; i.rotation.z = .5; d.rotation.z = -.5; u.cab.rotation.y = l * .5; } }
      else if (m.gesto === 'baile') { const b = Math.sin(t * 6); u.t.position.y = Math.abs(b) * .09; u.t.rotation.y = Math.sin(t * 3) * .55; i.rotation.x = -2.5 + b * .5; d.rotation.x = -2.5 - b * .5; u.pi[0].rotation.x = b * .5; u.pi[1].rotation.x = -b * .5; }
      else if (m.gesto === 'saludo') { d.rotation.x = -2.7; d.rotation.z = .35 + Math.sin(t * 9 + l) * .35; }
      else if (m.gesto === 'risa') { u.t.rotation.x = -.08 + Math.sin(t * 9 + l) * .05; u.t.position.y = Math.abs(Math.sin(t * 9 + l)) * .025; i.rotation.x = d.rotation.x = -.8; u.cab.rotation.x = -.16; }
      else { if (habla) { d.rotation.x = -.95 + Math.sin(t * 5) * .35; i.rotation.x = -.5 + Math.sin(t * 4.1) * .3; u.cab.rotation.x = Math.sin(t * 5.5) * .05; } else u.cab.rotation.x = .04 + Math.max(0, Math.sin(t * 3.4)) * .13; }
    }

    // ---- decorados: el sitio donde está cada cual
    const planta = (o, x, z, s = 1, c = 0x4f8a5a) => { pon(o, 'cil', 0x7a4a33, x, .35 * s, z, .09 * s, .7 * s, .09 * s); pon(o, 'roca', c, x, 1.15 * s, z, .6 * s, .66 * s, .6 * s); pon(o, 'roca', c, x + .25 * s, 1.55 * s, z, .38 * s); };
    const gira = [];
    const DECO = {
      campo(o) { for (let i = 0; i < 6; i++) { pon(o, 'caja', 0x8a4f38, -2.5 + i, .03, -.9, .55, .08, 3.4); for (let k = 0; k < 5; k++) pon(o, 'cono', i % 2 ? 0x7fae5c : 0xe3b95a, -2.5 + i, .2, -2.3 + k * .7, .13, .36, .13); } pon(o, 'cil', 0x8d5130, 2.9, .6, -1.6, .04, 1.2, .04); pon(o, 'caja', 0xe8573f, 2.9, .8, -1.6, .8, .3, .1); pon(o, 'bola', 0xf0cf7a, 2.9, 1.2, -1.6, .18); },
      obra(o) { pon(o, 'caja', 0xf3d8c0, 0, .55, -1.5, 2.6, 1.1, .25); pon(o, 'caja', 0xf3d8c0, -1.2, .35, -.8, .25, .7, 1.3); for (const x of [-1.5, 0, 1.5]) pon(o, 'cil', 0x8d5130, x, 1.05, -1.15, .04, 2.1, .04); pon(o, 'caja', 0x8d5130, 0, 1.25, -1.15, 3.2, .06, .3); for (let i = 0; i < 6; i++) pon(o, 'caja', 0xc98566, 2 + (i % 3) * .3, .1 + Math.floor(i / 3) * .2, -.3, .27, .17, .4); },
      clinica(o) { pon(o, 'caja', 0xfbfaf4, 0, .8, -1.8, 2.8, 1.6, 1.4); pon(o, 'caja', 0x2f8f8b, 0, 1.68, -1.8, 3, .16, 1.6); pon(o, 'caja', 0xe8573f, 0, 1.15, -1.08, .18, .6, .05); pon(o, 'caja', 0xe8573f, 0, 1.15, -1.08, .6, .18, .05); pon(o, 'caja', ventana, .95, .8, -1.09, .45, .45, .04); pon(o, 'caja', ventana, -.95, .8, -1.09, .45, .45, .04); pon(o, 'caja', 0x7fb9b7, 0, .35, -1.08, .5, .7, .05); pon(o, 'caja', 0xfbfaf4, -2.1, .3, -.2, 1.1, .1, .4); },
      taller(o) { pon(o, 'caja', 0xd9a98a, .4, .75, -1.9, 2.8, 1.5, 1.4); for (let i = 0; i < 3; i++) { const t = pon(o, 'caja', 0x8f4a3d, -.5 + i * .92, 1.65, -1.9, .8, .1, 1.5); t.rotation.z = .5; } pon(o, 'caja', 0x5a3a34, 0, .5, -1.18, .9, 1, .04); pon(o, 'caja', ventana, 1.2, .8, -1.18, .6, .4, .04); const e = new T.Group(); e.position.set(-2, .85, -1); pon(e, 'dona', 0x8fa3a3, 0, 0, 0, .55, .55, 1); for (let i = 0; i < 4; i++) pon(e, 'caja', 0x8fa3a3, 0, 0, 0, 1.45, .14, .14).rotation.z = i * Math.PI / 4; pon(o, 'caja', 0x6b4a3a, -2, .4, -1.15, .2, .8, .2); o.add(e); gira.push(e); },
      torre(o) { pon(o, 'cil', 0xd9b8a0, .3, 1.5, -1.9, .75, 3, .75); pon(o, 'cil', 0xc9a48c, .3, 3.1, -1.9, .92, .25, .92); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pon(o, 'caja', 0xd9b8a0, .3 + Math.cos(a) * .82, 3.34, -1.9 + Math.sin(a) * .82, .26, .26, .26); } pon(o, 'caja', 0xc9a48c, -2.2, .55, -1.9, 3.4, 1.1, .35); pon(o, 'caja', 0xc9a48c, 2.7, .55, -1.9, 3.2, 1.1, .35); pon(o, 'caja', 0x4a3333, .3, .45, -1.16, .45, .9, .06); hoguera(o, 1.9, -.3, .7); },
      laboratorio(o) { pon(o, 'cil', 0xf3e4d6, .5, .6, -1.9, 1.15, 1.2, 1.15); pon(o, 'media', 0x2f8f8b, .5, 1.2, -1.9, 1.15); const t = pon(o, 'cil', 0xfff6e8, .8, 2.25, -1.5, .17, 1.5, .17); t.rotation.set(.75, 0, -.3); pon(o, 'caja', 0x5a4640, .5, .4, -.76, .42, .8, .06); pon(o, 'caja', 0x8d5130, -1.6, .5, -.3, 1, .06, .5); pon(o, 'cil', 0x8d5130, -1.6, .25, -.3, .05, .5, .05); pon(o, 'cono', 0xe8573f, -1.8, .66, -.3, .11, .26, .11); pon(o, 'cono', 0x9ad6d6, -1.4, .63, -.3, .09, .2, .09); },
      escuela(o) { pon(o, 'caja', 0xa8663f, .2, 1.1, -1.3, 2.5, 1.35, .08); pon(o, 'caja', 0x2f5a50, .2, 1.1, -1.25, 2.3, 1.15, .06); pon(o, 'dona', 0xf6efe0, -.4, 1.15, -1.21, .28, .28, .1); for (const y of [1.35, 1.15, .95]) pon(o, 'caja', 0xf6efe0, .75, y, -1.21, .7, .03, .02); for (const x of [-.9, 1.3]) pon(o, 'cil', 0xa8663f, x, .3, -1.3, .05, .6, .05); for (const x of [-1.9, 2.2]) pon(o, 'caja', 0xf2b84b, x, .2, -.1, .6, .4, .35); planta(o, -2.6, -1.4, 1.2); },
      refugio(o) { pon(o, 'media', 0xc9d9d4, 0, 0, -1.9, 1.8, 1.5, 1.4); pon(o, 'media', ventana, 0, 0, -1.2, .6, .9, .85); for (const x of [-2.2, 2.2]) pon(o, 'media', 0x9ad6d6, x, 0, -1.4, .7); },
      bosque(o) { for (const [x, z, s, c] of [[-1.7, -1.1, 1.25, 0x3e7450], [1.6, -1.3, 1.5, 0x4f8a5a], [-.1, -2.4, 1.6, 0x5f9b62], [2.9, -.2, 1, 0x7fae5c], [-3, .1, 1.1, 0x4f8a5a], [-2.6, -2.8, 1.7, 0x3e7450], [2.8, -2.8, 1.8, 0x3e7450]]) planta(o, x, z, s, op.vista.pob < 200 ? 0xc78a5a : c); pon(o, 'cil', 0x8d5130, .9, .1, -.4, .1, 1, .1).rotation.z = Math.PI / 2; },
      monte(o) { const k = { flatShading: true }; for (const [x, z, s, h] of [[-.8, -3.2, 1.8, 3.4], [1.6, -2.9, 1.5, 2.5], [-2.9, -2, 1.1, 1.6]]) { pon(o, 'cono', 0xb8694f, x, h / 2, z, s, h, s, k); pon(o, 'cono', 0xfbf4ea, x, h * .86, z, s * .3, h * .3, s * .3, k); } for (const [x, z, s] of [[1.9, -.4, .3], [-1.8, -.3, .4], [2.6, .2, .2]]) pon(o, 'roca', 0xa8604c, x, s * .6, z, s); },
      mirador(o) { for (let i = -3; i <= 3; i++) pon(o, 'cil', 0x6b3b2f, i * .6, .35, -1, .035, .7, .035); pon(o, 'caja', 0x6b3b2f, 0, .7, -1, 3.9, .07, .09); pon(o, 'caja', 0xa8663f, 0, .02, -.2, 4, .05, 1.8); pon(o, 'caja', 0x8d5130, -1.2, .28, -.4, 1, .07, .35); for (const x of [-1.6, -.8]) pon(o, 'caja', 0x8d5130, x, .13, -.4, .07, .26, .3); },
      mar(o, f) { if (f.mar) { const w = f.mar.clone().sub(f.d), a = Math.atan2(w.dot(f.e), w.dot(f.s)), h = new T.Group(); h.rotation.y = a; o.add(h); for (let i = 0; i < 9; i++) pon(h, 'caja', i % 2 ? 0xa8663f : 0x9a5a38, 1.7, .16, .4 + i * .42, 1, .06, .37); for (const z of [1.6, 3.8]) for (const x of [1.2, 2.2]) pon(h, 'cil', 0x6b3b2f, x, .1, z, .05, .5, .05); const b = new T.Group(); b.position.set(-.3, .05, 4.6); pon(b, 'bola', 0xe8573f, 0, .08, 0, .45, .28, 1); pon(b, 'cil', 0x7a4a33, 0, .9, 0, .035, 1.6, .035); const v = pon(b, 'cono', 0xfff6e8, .3, 1, 0, .42, 1.2, .04); h.add(b); b.userData.barco = 1; gira.push(b); if ((op.vista.obras || []).includes('faro')) { pon(o, 'cil', 0xfff3e6, -3.2, 1.2, -1.5, .4, 2.4, .4); pon(o, 'cil', 0xe8573f, -3.2, 1.3, -1.5, .41, .4, .41); pon(o, 'cil', ventana, -3.2, 2.6, -1.5, .28, .4, .28); pon(o, 'cono', 0xe8573f, -3.2, 2.95, -1.5, .36, .35, .36); } } pon(o, 'caja', 0x8d5130, -1.8, .15, -.4, .4, .3, .4); },
      plaza(o) { if (op.vista.pob < 1000) { hoguera(o, 0, -.9, 1.1); for (let i = 0; i < 5; i++) { const a = Math.PI + i / 4 * Math.PI; const l = pon(o, 'cil', 0x8d5130, Math.cos(a) * 1.6, .12, -.9 + Math.sin(a) * 1.3, .12, .8, .12); l.rotation.set(0, -a + Math.PI / 2, Math.PI / 2); } } else { pon(o, 'cil', 0xe9d5bf, 0, .02, -.4, 2.9, .05, 2.9); pon(o, 'cil', 0xfbe6d2, 0, .16, -1.4, 1, .32, 1); pon(o, 'cil', 0x6fc7c9, 0, .3, -1.4, .85, .08, .85); pon(o, 'cil', 0xfbe6d2, 0, .6, -1.4, .14, .9, .14); pon(o, 'bola', 0x9fe0d6, 0, 1.15, -1.4, .22); for (const x of [-2.3, 2.3]) { pon(o, 'cil', 0x2f6f74, x, .8, -1, .04, 1.6, .04); pon(o, 'bola', ventana, x, 1.65, -1, .15); } } },
      casa(o, f, p) { const c = p ? +('0x' + g.Ficha.VEST[Math.floor(p.aspecto.pelo * 8)].slice(1)) : 0xe8573f; pon(o, 'caja', 0xfbeedd, .5, .75, -1.7, 2.2, 1.5, 1.5); const t = pon(o, 'pir', c, .5, 1.95, -1.7, 1.85, 1, 1.4); t.castShadow = true; pon(o, 'caja', 0x7a4a33, .5, .42, -.93, .42, .84, .05); for (const x of [-.2, 1.2]) pon(o, 'caja', ventana, x, .85, -.93, .4, .4, .04); planta(o, -1.7, -1.3, 1.1); pon(o, 'caja', 0xa8604c, 1.15, 2.2, -1.9, .24, .7, .24); for (let i = 0; i < 4; i++) { const h = pon(o, 'bola', 0xf6efe6, 1.15, 2.6, -1.9, .1, .1, .1, { transparent: true, opacity: .5 }); h.castShadow = false; h.userData.humo = i / 4 + .001; gira.push(h); } for (let i = 0; i < 5; i++) pon(o, 'bola', [0xe8573f, 0xf2b84b, 0xc96f9a][i % 3], 1.9 + (i % 2) * .2, .12, -.8 + i * .22, .07); },
      cama(o, f, p) { const c = rasgosCol(p), n = v => +('0x' + v.slice(1)); pon(o, 'caja', 0xa8663f, 0, .04, 0, 3.2, .08, 2.6); pon(o, 'caja', 0xe9b795, 0, 1, -1.3, 3.2, 2, .12); pon(o, 'caja', 0xf3cdb0, -1.55, 1, 0, .12, 2, 2.6); pon(o, 'caja', 0x7a4a33, .75, 1.25, -1.23, .8, .7, .05); pon(o, 'caja', ventana, .75, 1.25, -1.21, .68, .58, .05); pon(o, 'caja', 0x7a4a33, -.95, .4, -.1, .1, .75, 1); pon(o, 'caja', 0x7a4a33, .95, .28, -.1, .1, .5, 1); pon(o, 'caja', 0xfbf0e0, 0, .34, -.1, 1.85, .2, .95); pon(o, 'caja', 0xfffaf0, -.62, .48, -.1, .4, .1, .65); pon(o, 'bola', n(c.ropa), .3, .5, -.1, .68, .26, .5); pon(o, 'caja', 0x8d5130, 1.25, .25, -.8, .35, .42, .35); pon(o, 'bola', ventana, 1.25, .6, -.8, .11); },
      memoria() { }
    };
    function hoguera(o, x, z, s) { for (let i = 0; i < 3; i++) { const l = pon(o, 'cil', 0x5b3a2a, x, .08, z, .07 * s, .8 * s, .07 * s); l.rotation.set(0, i * 1.05, Math.PI / 2); } const b = new T.MeshBasicMaterial({ color: 0xff8a45 }), y = new T.MeshBasicMaterial({ color: 0xffe08a }); const f = new T.Group(); f.position.set(x, .1, z); const m = pon(f, 'cono', b, 0, .32 * s, 0, .24 * s, .66 * s, .24 * s), n = pon(f, 'cono', y, 0, .2 * s, .04, .13 * s, .4 * s, .13 * s); m.castShadow = n.castShadow = false; f.userData.llama = 1; o.add(f); gira.push(f); }
    let deco = new T.Group(); esc3.add(deco);
    function decora(c, tipo, f, p) {
      esc3.remove(deco); deco = new T.Group(); esc3.add(deco); gira.length = 0; if (!c || op.vista.situacion === 'extincion') return; const mete = (t, w, q) => { const o = new T.Group(); DECO[t](o, w, q); o.quaternion.copy(w.q); o.position.copy(w.d).multiplyScalar(R); deco.add(o); }, pob = op.vista.pob;
      if (tipo) mete(tipo, f, p); if (pob < 1) return; const otros = pob < 10 ? ['plaza'] : pob < 200 ? ['plaza', 'campo', 'obra', 'bosque'] : ['plaza', ...TIPOS.filter(t => t !== 'refugio' || pob >= 3e5), 'mar']; for (const t of otros) if (t !== tipo) { const w = sitio(c, t); if (!f || !estorba(w.d, f, 3.6)) mete(t, w); }
    }

    // ---- cámara
    let W = 1, H = 1, ang = .15, incl = .2, yaw = 0, cerca = 5.6, vel = 0, foco = null, vuelo = null, k = 0, zoomG = 1, activo = false, listo = false;
    const L0 = U.solD.value.clone(), pie = V(), Y = V(0, 1, 0);
    const lejos = () => { const m = W / H; return (m < 1 ? 172 / Math.max(.62, m) : 158) * zoomG; };
    const orbita = () => V(Math.sin(ang) * Math.cos(incl), Math.sin(incl), Math.cos(ang) * Math.cos(incl));
    function enfoca(p, nombre) {
      if (!listo) { pendiente = [p, nombre]; return; } suelta2();
      const a = M.ahora(p, op.mundo, Date.now()), c = vive(p), f = a.tipo === 'memoria' ? marco(orbita().applyAxisAngle(Y, .3)) : sitio(c, a.tipo, p.semilla), fig = figura(p), era = k > .5 && foco;
      foco = { p, nombre, c, f, act: a, s: (p.semilla % 99991) / 13.7, fig }; if (a.tipo === 'memoria') fig.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive.set(0xffd890); o.material.emissiveIntensity = .55; o.castShadow = false; } });
      const q = compania(p, a); if (q) { const s2 = (q.p.semilla % 99991) / 13.7, z = { P: 27, D: 17, t0: null, k: Math.floor(M.dado('gesto', p.semilla, reloj().dia, Math.floor(reloj().h * 6)) * 7), cx: 0, cz: 1.15, g: GESTOS[q.tipo], tipo: q.tipo }; foco.enc = { ...z, lado: -1 }; foco.con = { ...q, f, s: s2, act: { ...a, pose: 'pie' }, lejos: 1.7, enc: { ...z, lado: 1 }, fig: figura(q.p) }; }
      const ms = M.mascota(p); if (ms && a.tipo !== 'memoria') foco.bicho = vida.bicho(ms, p.semilla);
      decora(c, a.tipo, f, p); alfombra(f, a.tipo === 'cama'); foco.clima = a.tipo === 'cama' || a.tipo === 'memoria' ? '' : clima(c); levanta(f); yaw = a.tipo === 'cama' ? .25 : 0; cerca = 5.6; const cd = era ? orbDesde() : orbita(); vuelo = { t0: performance.now(), dur: quieto ? 1 : era ? 4200 : 4600, de: cd, ini: era ? k : 0 }; etiqueta.hidden = true; etiqueta.innerHTML = '<b></b><span></span>'; pinta2(); caja.classList.add('cerca'); arranca();
    }
    const suelta2 = () => { if (!foco) return; quita(foco.fig); if (foco.con) quita(foco.con.fig); if (foco.bicho) quita(foco.bicho.o); };
    const orbDesde = () => cam.position.clone().normalize();
    const pinta2 = () => { etiqueta.firstChild.textContent = '@' + foco.nombre; etiqueta.lastChild.textContent = foco.gesto && foco.con ? HACE[foco.gesto] + ' ' + QUIEN[foco.con.tipo] + M.num(foco.con.n) : foco.act.accion; };
    const quita = o => { esc3.remove(o); };
    function vuelve() { if (!foco) return; const d = foco.f.d; incl = clamp(Math.asin(d.y), -1, 1); ang = Math.atan2(d.x, d.z); vuelo = { vuelta: true, t0: performance.now(), dur: quieto ? 1 : 2600, ini: k }; etiqueta.hidden = true; caja.classList.remove('cerca'); }
    let pendiente = null;
    function camara(ahora) {
      let e = 1, giro = orbita(), dF = foco && foco.f.d;
      if (vuelo) {
        const t = clamp((ahora - vuelo.t0) / vuelo.dur);
        if (vuelo.vuelta) { k = vuelo.ini * (1 - suave(t)); if (t >= 1) { suelta2(); alfombra(null); foco = null; vuelo = null; levanta(null); decora(op.vista.pob < 1000 ? ciudades[0] : null); k = 0; } }
        else { const g1 = suave(t / .42); giro = vuelo.de.clone(); const an = giro.angleTo(dF), eje = giro.clone().cross(dF); if (eje.lengthSq() < 1e-9) eje.copy(Y); giro.applyAxisAngle(eje.normalize(), an * g1); k = Math.max(vuelo.ini * (1 - suave(t / .3)), suave((t - .3) / .7)); if (t >= 1) { vuelo = null; k = 1; etiqueta.hidden = false; } }
      }
      if (!foco) { cam.position.copy(giro).multiplyScalar(lejos()); cam.up.copy(Y); cam.lookAt(0, 0, 0); return; }
      const f = foco.f, D0 = lejos() - R, D = Math.exp(mix(Math.log(D0), Math.log(cerca * (W / H < .8 ? 1.15 : 1)), k)), ob = f.s.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(f.e, Math.sin(yaw)).multiplyScalar(.94).addScaledVector(f.d, .36), k2 = suave((k - .35) / .65);
      const base = giro.clone().lerp(f.d, suave(k * 1.6)).normalize(), dir = base.clone().lerp(ob, k2).normalize(), punto = base.clone().multiplyScalar(R).lerp(pie, suave(k * 1.5));
      cam.position.copy(punto).addScaledVector(dir, D); const n0 = marco(f.d).s.negate(), n1 = f.s.clone().negate(), th = Math.atan2(n0.clone().cross(n1).dot(f.d), n0.dot(n1)); cam.up.copy(Y).lerp(n0, clamp(k * 4)).applyAxisAngle(f.d, th * suave(k * 1.3)).lerp(f.d, k2).normalize(); cam.lookAt(punto.clone().multiplyScalar(mix(0, 1, suave(k * 2.2))).addScaledVector(f.d, .62 * k2));
      const mn = R + .5; if (cam.position.length() < mn) cam.position.setLength(mn);
    }
    let nocheA = 0;
    function luz() {
      const h = reloj().h, cat = op.vista.situacion === 'catastrofe', muerto = op.vista.situacion === 'extincion', f = foco && foco.f, dia = clamp(Math.sin((h - 6.2) / 13.4 * Math.PI) * 3 + .15), noche = cat || muerto ? 1 : h > 6 && h < 20 ? 1 - dia : 1, dirF = V(); if (f) { const a = clamp((h - 6.2) / 13.4, .1, .9) * Math.PI; if (noche > .9) dirF.copy(f.d).multiplyScalar(.9).addScaledVector(f.e, .5).addScaledVector(f.s, .55); else dirF.copy(f.d).multiplyScalar(Math.max(.4, Math.sin(a))).addScaledVector(f.e, Math.cos(a)).addScaledVector(f.s, .55); dirF.normalize(); }
      nocheA = noche; const s = f ? L0.clone().lerp(dirF, suave(k * 1.4)).normalize() : L0; U.foco.value = suave(k * 1.6); const kf = suave(k * 1.4);
      sol.target.position.copy(f ? pie : V()); sol.position.copy(sol.target.position).addScaledVector(s, 34); sol.castShadow = kf > .6; sol.intensity = mix(1.12, mix(.68, cat ? .6 : .34, noche), kf); sol.color.set(0xfff3e0).lerp(col.set(cat ? 0xff7a5a : 0xcfdcf2), kf * noche); cielo.intensity = mix(cat ? .3 : .17, mix(.5, .46, noche), kf); cielo.color.set(0xd6f3ee).lerp(col.set(cat ? 0xff9a7a : 0xa3b6c8), noche * kf); cielo.groundColor.set(0x6b4a40).lerp(col.set(0x2a3448), noche);
      if (f && k > .3) { const c = V().copy(f.d); cielo.position.copy(c); } else cielo.position.set(0, 1, 0); ventana.emissiveIntensity = muerto ? 0 : mix(.75, noche * .95, kf); estrellas.material.opacity = mix(1, noche, kf);
      const [c1, c2] = cat ? ['#4a1420', '#c04a38'] : muerto ? ['#0c1416', '#1a2325'] : g.Ficha.cielo(h).map((c, i) => foco && foco.clima === 'lluvia' && k > .5 && noche < .8 ? ['#6f8f94', '#b9c9c6'][i] : c), a = cat ? '74,20,32' : muerto ? '24,33,35' : '6,38,43'; caja.style.background = `linear-gradient(rgba(${a},${1 - kf}),rgba(${a},${1 - kf})),linear-gradient(${c1},${c2} 62%)`;
      if (f && op.vista.situacion !== 'extincion') { const pl = foco.act.tipo === 'torre' ? foco.f : sitio(foco.c, 'plaza'), x = foco.act.tipo === 'torre' ? 1.9 : 0, z = foco.act.tipo === 'torre' ? -.3 : -.9; fuego.position.copy(mover(pl, x, z)).multiplyScalar(R + .8); const cama = foco.act.tipo === 'cama'; if (cama) fuego.position.copy(mover(foco.f, 1, -.3)).multiplyScalar(R + 1.1); fuego.intensity = kf * (cama ? .75 : op.vista.pob < 1000 || foco.act.tipo === 'torre' ? .5 + noche * .7 : noche * .5) * (.92 + Math.sin(performance.now() / 90) * .05); } else fuego.intensity = !f && op.vista.pob > 0 && op.vista.pob < 1000 && listo ? (fuego.position.copy(mover(ciudades[0].f, 0, -.9)).multiplyScalar(R + 2), 1.2) : 0;
    }
    const cercanas = new Map(); let tAct = 0, tCua = 0;
    function cuadro(ahora) {
      if (!activo) return; requestAnimationFrame(cuadro); if (!listo) return; const t = (Date.now() / 1000) % 1e6;
      if (ahora - tAct > 15000) { tAct = ahora; activa(); if (foco && !vuelo) { const a = M.ahora(foco.p, op.mundo, Date.now()); if (a.tipo !== foco.act.tipo) enfoca(foco.p, foco.nombre); else if (a.accion !== foco.act.accion) { foco.act = a; pinta2(); } } }
      if (!foco && !vuelo && !arrastra) { ang += (quieto ? 0 : .00055) + vel; vel *= .94; } if (foco && !arrastra) { yaw += vel; vel *= .9; }
      let mia = null, yoM = null; const dt = Math.min(.05, (ahora - tCua) / 1000); tCua = ahora; vida.empieza(); if (foco && !vuelo && foco.enc && foco.enc.t0 === null) foco.enc.t0 = foco.con.enc.t0 = t + 1.5;
      if (foco) { const w = foco.act.tipo; if (w === 'memoria') { pie.copy(foco.f.d).multiplyScalar(R + 2.2 + Math.sin(t) * .12); foco.fig.position.copy(pie); foco.fig.quaternion.copy(foco.f.q); anima(foco.fig, 'pie', false, t, foco.s); }
        else if (w === 'cama') { pie.copy(foco.f.d).multiplyScalar(R + .1); foco.fig.position.copy(mover(foco.f, 0, -.1)).multiplyScalar(R + .02); foco.fig.quaternion.copy(foco.f.q); anima(foco.fig, 'cama', false, t, foco.s); }
        else { const { w: b, m } = donde({ ...foco }, t, true); mia = b.d; const q = b.q.clone().multiply(giroY.setFromAxisAngle(EY, m.g)); v1.copy(b.d).multiplyScalar(R + .02); if (!foco.ya) { foco.ya = true; foco.fig.quaternion.copy(q); pie.copy(v1); } foco.fig.position.copy(v1); foco.fig.quaternion.slerp(q, .14); pie.lerp(v1, .06); anima(foco.fig, foco.act.pose, m.anda, t, foco.s, m); if (foco.gesto !== m.gesto) { foco.gesto = m.gesto; pinta2(); } if (m.gesto) vida.gesto(foco.f, m.gesto, m.cx, m.cz, SEP[m.gesto], t, m.cx); yoM = m; } }
      let suya = null; if (foco && foco.con) { const c = foco.con, { w, m } = donde(c, t, true); suya = w.d; c.fig.position.copy(w.d).multiplyScalar(R + .02); q4.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); if (c.ya) c.fig.quaternion.slerp(q4, .14); else c.fig.quaternion.copy(q4); c.ya = true; anima(c.fig, 'pie', m.anda, t, c.s, m); }
      if (foco && foco.bicho) vida.sigue(foco.bicho, foco.f, yoM ? yoM.x : 0, yoM ? yoM.z : 0, dt, t, foco.act.tipo === 'cama');
      const cerquita = [], lim = Math.cos(13 / R);
      hab.forEach((h, i) => {
        const soyYo = foco && (h.p.semilla === foco.p.semilla || (foco.con && h.p.semilla === foco.con.p.semilla)); if (h.act.tipo === 'cama' || soyYo) { m4.makeScale(0, 0, 0); gente.ropa.setMatrixAt(i, m4); return; }
        const { w, m } = donde(h, t, false); if (foco && k > .6 && w.d.dot(foco.f.d) > lim) { const l = w.d.distanceTo(foco.f.d); if (v1.copy(w.d).multiplyScalar(R + .6).distanceTo(cam.position) > 2.9 && (!mia ? l * R > 2.7 : v2.copy(w.d).sub(mia).multiplyScalar(R), v2.length() > .75 && (foco.act.tipo !== 'cama' || l * R > 4.4) && (!suya || w.d.distanceTo(suya) * R > .7) && !(v2.dot(foco.f.s) > 0 && Math.abs(v2.dot(foco.f.e)) < .7))) cerquita.push([l, h, w, m, i]); else { m4.makeScale(0, 0, 0); gente.ropa.setMatrixAt(i, m4); return; } }
        q4.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); const b = m.anda ? Math.abs(Math.sin(t * 7 + h.s)) * .05 : 0, esc = mix(1.5, 1, suave(k * 1.5)); m4.compose(v1.copy(w.d).multiplyScalar(R + b), q4, v2.set(esc, esc, esc)); gente.ropa.setMatrixAt(i, m4);
      });
      cerquita.sort((a, b) => a[0] - b[0]); const vivas = new Set(); for (const [, h, w, m, i] of cerquita.slice(0, movil ? 9 : 18)) { let o = cercanas.get(h); if (!o) { o = figura(h.p); cercanas.set(h, o); } vivas.add(h); o.position.copy(w.d).multiplyScalar(R + .02); o.quaternion.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); anima(o, h.act.pose, m.anda, t, h.s, m); if (m.gesto && (m.lado < 0 || !vivas.has(h.enc.con))) vida.gesto(h.f, m.gesto, m.cx, m.cz, SEP[m.gesto], t, m.cx); m4.makeScale(0, 0, 0); gente.ropa.setMatrixAt(i, m4); } for (const [h, o] of cercanas) if (!vivas.has(h)) { quita(o); cercanas.delete(h); }
      gente.ropa.instanceMatrix.needsUpdate = true; for (const o of gira) { if (o.userData.llama) o.scale.set(1, .9 + Math.sin(t * 11) * .12, 1); else if (o.userData.humo) { const u = (t * .16 + o.userData.humo) % 1; o.position.set(1.15 + u * u * .7, 2.6 + u * 1.7, -1.9); o.scale.setScalar(.08 + Math.sin(u * Math.PI) * .2); } else if (o.userData.barco) o.rotation.z = Math.sin(t * 1.3) * .08; else o.rotation.z = t * .6; }
      if (!quieto) nubes.rotation.y = t * .004 % TAU; almas.rotation.set(.15, t * .02 % TAU, .3); camara(ahora); luz(); vida.acaba(); vida.anima(t, k, nocheA, cam); vida.tiempo(foco && foco.clima, foco && foco.f, t, k); const sx = W / H > 1.25 && op.lado ? W * .2 * (1 - suave(k * 2)) : 0; cam.setViewOffset(W, H, -sx, 0, W, H); ren.render(esc3, cam);
      if (foco && !vuelo) { v1.copy(foco.fig.position).addScaledVector(foco.f.d, foco.act.tipo === 'cama' ? 1.15 : 1.42).project(cam); etiqueta.style.transform = `translate(-50%,-100%) translate(${clamp((v1.x + 1) / 2 * W, 120, W - 120)}px,${clamp((1 - v1.y) / 2 * H, 84, H - 20)}px)`; }
    }
    // ---- gestos
    let arrastra = null; const dedos = new Map(); let pin = 0;
    lienzo.addEventListener('pointerdown', e => { dedos.set(e.pointerId, e); lienzo.setPointerCapture(e.pointerId); arrastra = { x: e.clientX, y: e.clientY }; vel = 0; lienzo.style.cursor = 'grabbing'; });
    lienzo.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, e); if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pin) acerca(pin / d); pin = d; return; } const dx = e.clientX - arrastra.x, dy = e.clientY - arrastra.y; arrastra = { x: e.clientX, y: e.clientY }; if (vuelo) return; const s = foco ? .007 : .005 * zoomG; vel = -dx * s * .4; if (foco) yaw -= dx * s; else { ang -= dx * s; if (e.pointerType === 'mouse') incl = clamp(incl + dy * s, -1.2, 1.2); } });
    const suelta = e => { dedos.delete(e.pointerId); pin = 0; if (!dedos.size) { arrastra = null; lienzo.style.cursor = 'grab'; } else { const q = [...dedos.values()][0]; arrastra = { x: q.clientX, y: q.clientY }; } }; lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta);
    function acerca(f) { if (foco) cerca = clamp(cerca * f, 2.6, 16); else zoomG = clamp(zoomG * f, .5, 1.25); }
    const mide = () => { const b = caja.getBoundingClientRect(); if (!b.width) return; W = b.width; H = b.height; ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(mide); ro.observe(caja); mide(); let visible = true; const arranca = () => { if (!activo && visible && !document.hidden) { activo = true; requestAnimationFrame(cuadro); } };
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) arranca(); else activo = false; }); io.observe(caja); document.addEventListener('visibilitychange', () => document.hidden ? activo = false : arranca());
    // Terreno por franjas para no congelar la página
    let fila = 0; (function franja() { const fin = performance.now() + 24; for (; fila < TH && performance.now() < fin; fila++) { const la = ((fila + .5) / TH - .5) * Math.PI, y = Math.sin(la), c = Math.cos(la); for (let i = 0; i < TW; i++) { const lo = ((i + .5) / TW - .5) * TAU, x = Math.cos(lo) * c, z = Math.sin(lo) * c, o = (fila * TW + i) * 4, a = g.Planeta.alto(x, -y, z); datos[o] = 255 * (.5 + .5 * a / (Math.abs(a) + .12)); datos[o + 1] = 255 * clamp(.5 + g.Planeta.humedad(x, -y, z) / 1.2); datos[o + 2] = 255 * clamp(.5 + g.Planeta.nube(x, -y, z)); datos[o + 3] = 255; } } if (op.alCargar) op.alCargar(fila / TH); if (fila < TH) return setTimeout(franja, 0); tex.needsUpdate = true; construye(); puebla(); decora(op.vista.pob < 1000 ? ciudades[0] : null); listo = true; mide(); { const d = ciudades[0].f.d; ang = Math.atan2(d.x, d.z) - .25; } if (pendiente) { const q = pendiente; pendiente = null; enfoca(...q); } arranca(); })();
    return { enfoca, vuelve, acerca, actualiza(n) { Object.assign(op, n); if (listo) { if (foco) { suelta2(); alfombra(null); foco = null; vuelo = null; k = 0; etiqueta.hidden = true; caja.classList.remove('cerca'); } for (const o of cercanas.values()) quita(o); cercanas.clear(); construye(); puebla(); decora(op.vista.pob < 1000 ? ciudades[0] : null); } }, estado: () => ({ k, foco: foco && foco.act, listo }) };
  }
  g.Planeta3D = { crear };
})(window);
