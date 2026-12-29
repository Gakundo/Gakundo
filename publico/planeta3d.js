// El planeta en 3D y en directo. Los movimientos salen del reloj: todo el mundo ve lo mismo a la vez.
(function (g) {
  'use strict';
  const M = g.Motor, R = 50, TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, suave = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const fr = x => { x = Math.sin(x) * 43758.5453; return x - Math.floor(x); };

  function crear(caja, op) {
    const T = g.THREE; if (!T) return null; const O = g.Optica, C3 = g.Cuerpo3D;
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, movil = matchMedia('(pointer:coarse)').matches, MAX = movil ? 380 : 800;
    let ren; try { ren = new T.WebGLRenderer({ antialias: true, alpha: true, stencil: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    O.materiales(T, movil); const optica = O.crear({ T, ren, R, movil });
    const lienzo = ren.domElement; lienzo.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; caja.prepend(lienzo);
    const etiqueta = document.createElement('div'); etiqueta.className = 'etiqueta'; etiqueta.hidden = true; caja.append(etiqueta);
    const esc3 = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 1500), V = (x, y, z) => new T.Vector3(x, y, z);
    const sol = new T.DirectionalLight(0xffffff, 1), cielo = new T.HemisphereLight(0xbfe9e6, 0x3a2a30, .3); esc3.add(sol, sol.target, cielo);
    sol.castShadow = true; sol.shadow.mapSize.set(movil ? 1024 : 2048, movil ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 }); sol.shadow.bias = -.0012; sol.shadow.normalBias = .07;
    const fuego = new T.PointLight(0xffa04a, 0, 13, 1.6); esc3.add(fuego);

    // ---- utilidades de malla
    const mats = {}, mat = (c, ex) => mats[c + (ex ? JSON.stringify(ex) : '')] || (mats[c + (ex ? JSON.stringify(ex) : '')] = new T.MeshLambertMaterial({ color: c, ...ex }));
    const G = { caja: new T.BoxGeometry(1, 1, 1), bola: new T.SphereGeometry(1, 20, 14), cil: new T.CylinderGeometry(1, 1, 1, 18), cono: new T.ConeGeometry(1, 1, 18), pir: new T.ConeGeometry(1, 1, 4, 1), media: new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), roca: new T.IcosahedronGeometry(1, 0), cuerpo: new T.CylinderGeometry(.13, .24, .46, 16), dona: new T.TorusGeometry(1, .16, 8, 24), copa: C3.bulto(T, 1, .42, 3), piedra: C3.bulto(T, 4, .5, 2, true), colchon: C3.blando(T, 1.84, .2, .96, .07), almohada: C3.blando(T, .4, .13, .66, .06, .35), tabla: C3.blando(T, .08, .5, .9, .035), manta: C3.manta(T, -.1, .87, 0, .2), embozo: C3.manta(T, -.13, .06, .012, .12), franja: C3.manta(T, .5, .62, .006, .2) };
    G.pir.rotateY(Math.PI / 4);
    const pon = (o, geo, c, x, y, z, sx, sy = sx, sz = sx, ex) => { const m = new T.Mesh(G[geo], typeof c === 'object' ? c : mat(c, ex)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; o.add(m); return m; };
    const ventana = new T.MeshLambertMaterial({ color: 0x9ccfca, emissive: 0xffc75e, emissiveIntensity: .8 });

    // ---- terreno
    const alt = d => g.Planeta.alto(d.x, -d.y, d.z), hum = d => g.Planeta.humedad(d.x, -d.y, d.z);
    const paso1 = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, frioEn = d => g.Planeta.frio(d.y, hum(d), alt(d)), verdeEn = d => frioEn(d) > .66 ? 0 : Math.max(paso1(-.05, .05, U.vida.value - alt(d) * .55 + hum(d) * .55), g.Planeta.pradera(hum(d), alt(d)) * (1 - U.dano.value));
    const TW = movil ? 640 : 896, TH = TW / 2, datos = new Uint8Array(TW * TH * 4), tex = new T.DataTexture(datos, TW, TH, T.RGBAFormat);
    tex.wrapS = T.RepeatWrapping; tex.minFilter = tex.magFilter = T.LinearFilter;
    const U = { mapa: { value: tex }, vida: { value: 0 }, ceniza: { value: 0 }, rojo: { value: 0 }, grieta: { value: 0 }, foco: { value: 0 }, solD: { value: V(...[g.Planeta.luz[0], -g.Planeta.luz[1], g.Planeta.luz[2]]) }, luces: { value: 0 }, dano: { value: 0 }, tMar: { value: 0 }, espejo: { value: 0 }, tRef: { value: null }, mRef: { value: new T.Matrix4() }, cCie: { value: new T.Color(.6, .8, .85) } };
    const RUIDO = `uniform sampler2D mapa;uniform float vida,ceniza,rojo,grieta,foco,dano;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec4 lee(vec3 d){return texture2D(mapa,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5));}`;
    const suelo = new T.MeshLambertMaterial({ color: 0xffffff }); suelo.userData.suelo = true;
    suelo.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform float tMar,espejo;uniform sampler2D tRef;uniform mat4 mRef;uniform vec3 cCie;' + RUIDO + O.RUIDO).replace('#include <map_fragment>', `
        vec3 d=normalize(vP);vec4 m=lee(d);float q=(m.r-.5)*2.,a=.12*q/max(.02,1.-abs(q)),hu=(m.g-.5)*1.2;
        float f1=n3(vP*.9),f2=n3(vP*3.5),f3=n3(vP*13.),a0=a;a+=(f1-.5)*.008+(f2-.5)*.004;vec3 c;
        if(a<0.){float t=clamp(1.+a*5.,0.,1.);c=mix(vec3(.03,.23,.31),vec3(.19,.6,.6),t*t);c+=smoothstep(-.007,-.001,a)*.35+(f2-.5)*.04;}
        else{float t=clamp(a*2.7,0.,1.);c=mix(vec3(.80,.44,.35),vec3(.95,.76,.64),t);float v=max(smoothstep(-.05,.05,vida-a*.55+hu*.55+(f1-.5)*.05),smoothstep(0.,.09,hu-max(0.,a0)*.3+(f1-.5)*.03)*.94*(1.-dano));c=mix(c,mix(vec3(.42,.63,.36),vec3(.62,.69,.42),t),v);
          c=mix(c,vec3(.97,.85,.67),(1.-smoothstep(.008,.014,a))*.75);c*=.9+f2*.12+f3*.1;}
        float gr=dot(c,vec3(.333));c=mix(c,vec3(gr*.62,gr*.57,gr*.56),ceniza);
        float polo=abs(d.y)+hu*.3+max(0.,a0)*.35+(f2-.5)*.02,placa=smoothstep(.34,.4,n3(vP*.55+7.)+(f2-.5)*.12);
        c=mix(c,mix(vec3(.78,.88,.91),vec3(.95,.98,.98),f1*.6+f2*.4),(a<0.?smoothstep(.78,.82,polo)*placa*.96:smoothstep(.64,.73,polo))*(1.-ceniza*.8));c=mix(c,c*vec3(1.1,.72,.62),rojo);
        float agua=smoothstep(.001,-.004,a)*(1.-smoothstep(.78,.82,polo)*placa);diffuseColor.rgb*=c;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float k=abs(hu*.8+(m.b-.5)*.5+.02);totalEmissiveRadiance+=vec3(1.,.4,.12)*grieta*(1.-smoothstep(0.,.02,k));`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float ce=1.-smoothstep(10.,34.,vViewPosition.z),ol=(nz(vP*vec3(2.6)+vec3(tMar*.35,0.,tMar*.22))+.5*nz(vP*6.3-vec3(0.,tMar*.5,tMar*.3)))*.045;float tie=nz(vP*2.1)*.05+nz(vP*9.)*.012;if(ce>0.)normal=relieve(normal,-vViewPosition,mix(tie,ol,agua)*ce);else normal=relieve(normal,-vViewPosition,(f2*.05+f1*.22)*(1.-agua)*.8);}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>
        #if NUM_DIR_LIGHTS>0
        if(agua>0.){vec3 vv=normalize(vViewPosition),sl=directionalLights[0].direction,rr=reflect(-vv,normal);float fre=.05+.95*pow(1.-saturate(dot(vv,normal)),4.),gl=pow(saturate(dot(rr,sl)),mix(38.,170.,foco));vec3 ci=cCie;
          if(espejo>.5){vec4 q=mRef*vec4(vP,1.);vec2 uq=q.xy/q.w+(vec2(nz(vP*3.4+tMar*.4),nz(vP*3.4+9.-tMar*.3))-.5)*vec2(.02,.055);if(uq.x>0.&&uq.x<1.&&uq.y>0.&&uq.y<1.&&q.w>0.){vec4 tt=texture2D(tRef,uq);ci=mix(ci,tt.rgb,min(tt.a,1.));fre=max(fre,.55*min(tt.a,1.));}}
          reflectedLight.directDiffuse*=1.-fre*foco*agua;reflectedLight.directDiffuse+=(ci*fre*foco*.9+directionalLights[0].color*RECIPROCAL_PI*gl*mix(.42,1.5,foco))*agua*(1.-ceniza*.7);}
        #endif`); O.tela(s, suelo);
    };
    const NX = 320, NY = 200, bola = new T.Mesh(new T.SphereGeometry(R, NX, NY), suelo); bola.receiveShadow = true; esc3.add(bola);
    const nubes = new T.Mesh(new T.SphereGeometry(R * 1.05, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vP;uniform vec3 solD;' + RUIDO + 'void main(){vec3 d=normalize(vP);float n=(lee(d).b-.5)*1.+(n3(vP*.7)-.5)*.1+(n3(vP*2.2)-.5)*.05;float l=smoothstep(-.15,.7,dot(d,solD));gl_FragColor=vec4(mix(vec3(.05,.13,.16),mix(vec3(1.,.98,.94),vec3(1.,.6,.5),rojo),l),smoothstep(.06,.3,n)*.8*(1.-foco)*(1.-ceniza));}' }));
    esc3.add(nubes);
    const aire = new T.Mesh(new T.SphereGeometry(R * 1.16, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: U,
      vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',
      fragmentShader: 'varying vec3 n,p;uniform float foco,rojo,ceniza;void main(){float f=pow(clamp(abs(dot(normalize(n),normalize(p)))*1.9,0.,1.),2.6);gl_FragColor=vec4(mix(vec3(.45,.86,.82),vec3(1.,.4,.3),rojo)*(1.-ceniza*.8),f*.75*(1.-foco));}' })); esc3.add(aire);
    { const p = [], r = M.azar(91); for (let i = 0; i < 1400; i++) { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); p.push(s * Math.cos(a) * 900, z * 900, s * Math.sin(a) * 900); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); var estrellas = new T.Points(b, new T.PointsMaterial({ color: 0xfff6e4, size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false })); esc3.add(estrellas); }
    const astro = (c, r) => { const m = new T.Mesh(G.bola, new T.MeshBasicMaterial({ color: c })); m.scale.setScalar(r); esc3.add(m); return m; };
    const luna = astro(0xf1d9c5, 9), roja = astro(0xff6a4c, 5); luna.position.set(-190, 190, -150); roja.position.set(190, 175, -190);
    const almas = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffe8b4, size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false })); { const p = [], r = M.azar(7); for (let i = 0; i < 1800; i++) { const a = r() * TAU, q = R * (1.2 + r() * .16); p.push(Math.cos(a) * q, Math.sin(a) * q * .2 + (r() - .5), Math.sin(a) * q); } almas.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); almas.visible = false; esc3.add(almas); }

    // ---- relieve esculpido: valles llanos donde se vive y montañas alrededor. La malla y quien camina leen la misma altura
    const relG = new Float32Array((NX + 1) * (NY + 1));
    const rel = d => { const u = (Math.atan2(d.z, -d.x) / TAU + 1) % 1 * NX, w = Math.acos(clamp(d.y / (d.length() || 1), -1, 1)) / Math.PI * NY, i = Math.min(NX - 1, u | 0), j = Math.min(NY - 1, w | 0), a = u - i, b = w - j, o = j * (NX + 1) + i; return mix(mix(relG[o], relG[o + 1], a), mix(relG[o + NX + 1], relG[o + NX + 2], a), b); };
    function esculpe() {
      const llanos = []; for (const c of todas) { llanos.push(c.f.d, sitio(c, 'mar').d); } const p = bola.geometry.attributes.position, n = bola.geometry.attributes.normal, d = V(), c0 = Math.cos(21 / R), c1 = Math.cos(12.5 / R), W1 = NX + 1;
      for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const a = alt(d); if (a < .012 || Math.abs(d.y) > .985) { relG[i] = 0; continue; } let m = -1; for (const q of llanos) { const e = q.x * d.x + q.y * d.y + q.z * d.z; if (e > m) m = e; } const lib = 1 - paso1(c0, c1, m); if (!lib) continue; relG[i] = lib * (paso1(.012, .3, a) * 1.7 + paso1(.02, .1, a) * Math.abs(Math.sin(d.x * 31 + Math.sin(d.y * 23) * 2) * Math.sin(d.z * 29 + d.y * 17)) * .5); }
      for (let i = 0; i < p.count; i++) if (relG[i]) { d.fromBufferAttribute(p, i).setLength(R + relG[i]); p.setXYZ(i, d.x, d.y, d.z); }
      const A = V(), B = V(), E = V(), F = V(); for (let j = 2; j < NY - 1; j++) for (let i = 0; i <= NX; i++) { const o = j * W1; A.fromBufferAttribute(p, o + (i % NX + 1)); B.fromBufferAttribute(p, o + (i + NX - 1) % NX); E.fromBufferAttribute(p, o - W1 + i); F.fromBufferAttribute(p, o + W1 + i); A.sub(B).cross(E.sub(F)).normalize(); if (A.x * p.getX(o + i) + A.y * p.getY(o + i) + A.z * p.getZ(o + i) < 0) A.negate(); n.setXYZ(o + i, A.x, A.y, A.z); }
      p.needsUpdate = n.needsUpdate = true;
    }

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

    const vida = g.Vida3D.crear({ T, R, esc3, pon, marco, mover, alt, hum, V, movil, quieto, ventana, rel });

    // De viaje cambia de sitio en el planeta: hielo, pradera, costa o montes sin habitar, u otra ciudad
    function lugar(casa, a, sem) {
      let c = casa, t = a.tipo; const v = a.viaje; if (v) { const s = M.dado('dest', sem, v.vuelta), el = l => l.length ? l[Math.floor(s * l.length)] : casa, o = todas.filter(x => x !== casa);
        c = v.destino === 'ciudad' ? el(ciudades.filter(x => x !== casa)) : v.destino === 'hielo' ? el(o.filter(x => frioEn(x.f.d) > .68)) : v.destino === 'pradera' ? el(o.filter(x => frioEn(x.f.d) < .6).sort((x, y) => verdeEn(y.f.d) - verdeEn(x.f.d)).slice(0, 5)) : v.destino === 'mar' ? el(o.filter(x => frioEn(x.f.d) < .62 && sitio(x, 'mar').mar)) : el(o.filter(x => frioEn(x.f.d) < .62)); if (t === 'cama') t = 'acampada'; }
      return { c, t, f: sitio(c, t, sem) };
    }

    // ---- capas instanciadas
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), giroY = new T.Quaternion(), EY = V(0, 1, 0), v1 = V(), v2 = V(), col = new T.Color();
    const inst = (geo, material, n, sombra = true) => { const m = new T.InstancedMesh(geo, material, n); m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = true; m.count = 0; if (material === blanco) m.setColorAt(0, col.set(0xffffff)); esc3.add(m); return m; };
    const blanco = new T.MeshLambertMaterial({ color: 0xffffff }), tr = (geo, x, y, z, sx, sy, sz) => { const h = geo.clone(); h.scale(sx, sy, sz); h.translate(x, y, z); return h; };
    function une(l) { const p = [], n = []; for (const h of l) { const k = h.index ? h.toNonIndexed() : h; p.push(...k.attributes.position.array); n.push(...k.attributes.normal.array); } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return b; }
    const NCASA = 1000, CP0 = new T.ConeGeometry(1, 1, 5);
    const casas = { pared: inst(tr(G.caja, 0, .5, 0, 1.3, 1, 1.1), blanco, NCASA), techo: inst(tr(G.pir, 0, 1.34, 0, 1.1, .72, .98), blanco, NCASA), vent: inst(une([tr(G.caja, -.33, .55, .56, .28, .28, .04), tr(G.caja, .33, .55, .56, .28, .28, .04), tr(G.caja, .66, .55, 0, .04, .28, .3)]), ventana, NCASA, false), puerta: inst(tr(G.caja, 0, .26, .56, .26, .52, .05), mat(0x7a4a33), NCASA, false) };
    const filas = []; for (let y = 0; y < 7; y++) for (let x = -1; x < 2; x++) { filas.push(tr(G.caja, x * .3, .5 + y * .5, .5, .17, .26, .04)); filas.push(tr(G.caja, .5, .5 + y * .5, x * .3, .04, .26, .17)); filas.push(tr(G.caja, -.5, .5 + y * .5, x * .3, .04, .26, .17)); filas.push(tr(G.caja, x * .3, .5 + y * .5, -.5, .17, .26, .04)); }
    const torres = { cuerpo: inst(tr(G.caja, 0, 2, 0, 1, 4, 1), blanco, NCASA), vent: inst(une(filas), ventana, NCASA, false), tapa: inst(une([tr(G.caja, 0, 4.12, 0, .8, .24, .8), tr(G.caja, 0, 4.7, 0, .06, 1, .06)]), mat(0x2f8f8b), NCASA) };
    const COPA = C3.bulto(T, 1, .42, movil ? 1 : 2), arboles = { copa: inst(une([tr(COPA, 0, 1.15, 0, .55, .62, .55), tr(COPA, .22, 1.55, .1, .36, .38, .36)]), blanco, 1500), tronco: inst(tr(G.cil, 0, .35, 0, .09, .7, .09), mat(0x7a4a33), 1500) };
    const CN = new T.ConeGeometry(1, 1, 7), pinos = { copa: inst(une([tr(CN, 0, .75, 0, .55, .8, .55), tr(CN, 0, 1.25, 0, .42, .7, .42), tr(CN, 0, 1.7, 0, .28, .6, .28)]), blanco, 420), tronco: inst(tr(G.cil, 0, .2, 0, .08, .4, .08), mat(0x5b3a2a), 420) }, hielos = inst(une([tr(CP0, 0, .45, 0, .3, .95, .3), tr(CP0, .32, .25, .1, .2, .55, .2), tr(CP0, -.26, .2, .18, .16, .42, .16)]), new T.MeshLambertMaterial({ color: 0xbfe6ee, emissive: 0x2a5f6c, emissiveIntensity: .35, flatShading: true }), 260);
    const rocas = inst(G.piedra, blanco, 500), CP = new T.ConeGeometry(1, 1, 7, 1), montes = inst(tr(CP, 0, .5, 0, 1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 260), nieve = inst(tr(CP, 0, .86, 0, .3, .3, .3), new T.MeshLambertMaterial({ color: 0xfbf4ea, flatShading: true }), 260);
    const coloca = (m, i, f, x, z, giro, s, sy = s) => { v1.copy(mover(f, x, z)); const w = marco(v1); q4.copy(w.q).multiply(giroY.setFromAxisAngle(EY, giro)); m4.compose(v1.multiplyScalar(R + rel(v1)), q4, v2.set(s, sy, s)); (Array.isArray(m) ? m : [m]).forEach(k => k.setMatrixAt(i, m4)); };
    const caminos = new T.Group(); esc3.add(caminos);
    const puntos = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: 'uniform vec3 solD;uniform float foco,luces;varying float a;void main(){vec3 d=normalize(position);a=smoothstep(.12,-.12,dot(d,solD))*(1.-foco)*luces;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(420./-q.z,1.5,5.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(1.,.8,.42,a*.85);}' })); puntos.frustumCulled = false; esc3.add(puntos);
    let edif = [], sueltos = []; const CERO = new T.Matrix4().makeScale(0, 0, 0);
    const estorba = (d, f, l0) => { v2.copy(d).sub(f.d).multiplyScalar(R); const l = v2.length(), z = v2.dot(f.s); return l < l0 || (z > -.5 && z < 9 && Math.abs(v2.dot(f.e)) < 3.5); };
    function construye() {
      const v = op.vista, pob = v.pob, lg = pob > 0 ? Math.log10(pob) : 0, muerto = v.situacion === 'extincion', dano = muerto ? 1 : v.dano || 0; if (!todas) { todas = buscaCiudades(); esculpe(); }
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
        const n = Math.round(30 + lg * 26); for (let i = 0; i < n; i++) { const an = mr() * TAU, q = Math.pow(mr(), 1.3) * 12, d = mover(c.f, Math.cos(an) * q, Math.sin(an) * q); if (alt(d) > 0) { d.multiplyScalar(R * 1.012 + rel(d)); lp.push(d.x, d.y, d.z); } }
        if (!c.i) continue; const o = ciudades.slice(0, c.i).sort((x, y) => y.f.d.dot(c.f.d) - x.f.d.dot(c.f.d))[0], an = c.f.d.angleTo(o.f.d), n2 = Math.ceil(an * R / .7), eje = c.f.d.clone().cross(o.f.d).normalize(); let ant = null;
        for (let i = 0; i <= n2; i++) { const d = c.f.d.clone().applyAxisAngle(eje, an * i / n2), l = eje.clone().multiplyScalar(.32), p = d.clone().multiplyScalar(R + .05 + rel(d)), A = p.clone().add(l), B = p.clone().sub(l), t = alt(d) > .004 && i * .7 > 2.6 && (n2 - i) * .7 > 2.6; if (t && ant) pos.push(...ant[0], ...ant[1], ...A, ...ant[1], ...B, ...A); if (t && i % 2) { const h = d.multiplyScalar(R * 1.012 + rel(d)); lp.push(h.x, h.y, h.z); } ant = t ? [A, B] : null; }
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
    const SEP = { abrazo: .26, amor: .29, choque: .33, juego: .85, pelea: .36, baile: .36, saludo: .5, charla: .37, risa: .36 };
    const HACE = { abrazo: 'Se abraza con', charla: 'Charla con', choque: 'Choca los cinco con', juego: 'Juega a la pelota con', risa: 'Se ríe a carcajadas con', amor: 'Va de la mano con', baile: 'Baila con', pelea: 'Discute con', saludo: 'Saluda a' };
    // Cada sitio tiene algo que tocar: dónde se pone, hacia dónde mira, gesto, efecto y lo que cuenta el cartel
    const AMB = {
      campo: [[-.5, .95, 2.7, 'riega', 'agua', 'Riega los brotes'], [1.6, .95, 2.7, 'recoge', 'petalos', 'Recoge lo que ya está maduro']], obra: [[1.35, .05, 1.8, 'recoge', 'polvo', 'Apila ladrillos'], [-.6, -.3, 3.6, 'golpea', 'polvo', 'Clava una viga']], clinica: [[-1.2, .15, -1.7, 'recoge', '', 'Prepara la camilla']],
      taller: [[-1.15, -.45, -1.9, 'golpea', 'chispas', 'Ajusta el gran engranaje']], torre: [[1.05, .05, 1.7, 'calienta', 'chispas', 'Se calienta las manos en la hoguera']], laboratorio: [[-.75, .05, -1.8, 'usa', 'humo', 'Mezcla dos líquidos que no debía']], escuela: [[-.95, -.65, 2.7, 'usa', 'polvo', 'Escribe en la pizarra'], [1.45, .2, 1.8, 'empuja', '', 'Coloca los pupitres']],
      refugio: [[-1.3, -.3, -1.9, 'golpea', 'brillo', 'Comprueba que la cúpula aguanta']], bosque: [[-1, -.6, -1.9, 'empuja', 'hojas', 'Sacude un árbol y le caen las hojas encima'], [1, .3, 2.2, 'recoge', 'petalos', 'Recoge setas']], monte: [[1.15, 0, 1.9, 'empuja', 'polvo', 'Intenta mover una roca']], mirador: [[.8, -.5, 2.6, 'mira', 'brillo', 'Busca figuras en el cielo']],
      mar: [[.2, -.2, 2.5, 'lanza', 'salpica', 'Tira una piedra al agua']], casa: [[1.2, -.1, 1.9, 'riega', 'agua', 'Riega las flores de su puerta']], hielo: [[1.05, .1, 1.9, 'usa', 'nieve', 'Remata un muñeco de nieve'], [-.7, .5, -1.2, 'lanza', 'nieve', 'Lanza una bola de nieve']], pradera: [[-.6, -.2, 2.6, 'recoge', 'petalos', 'Recoge flores'], [1.15, .1, 1.9, 'calienta', 'chispas', 'Se calienta en la hoguera']]
    };
    const deAmb = tipo => tipo === 'plaza' ? op.vista.pob < 1000 ? [[.75, -.35, -2, 'calienta', 'chispas', 'Se calienta las manos en la hoguera']] : [[1.2, -.75, -1.9, 'lanza', 'salpica', 'Pide un deseo y tira una moneda a la fuente']] : AMB[tipo];
    function entorno(h, m, c, x, D) {
      const l = op.vista.situacion === 'normal' && deAmb(h.act.tipo); if (!l) return m; const a = l[(c + Math.floor(h.s)) % l.length], w = x < 2.6 ? suave(x / 2.6) : x > D - 2.6 ? suave((D - x) / 2.6) : 1, px = mix(m.x, a[0], w), pz = mix(m.z, a[1], w);
      if (x < 2.6 || x > D - 2.6) { const s = x < 2.6 ? 1 : -1; return { x: px, z: pz, g: Math.atan2((a[0] - m.x) * s, (a[1] - m.z) * s), anda: true }; } return { x: px, z: pz, g: a[2], anda: false, amb: a };
    }
    function encuentro(h, t, m) {
      const e = h.enc; if (!e && (h.amb || h.solo)) { const t0 = h.amb ? h.amb.t0 : (h.libre || 0); if (t0 === null) return m; const P = h.amb ? 17 : 26, u = (t - t0) / P + (h.amb ? 0 : fr(h.s)), c = Math.floor(u), x = (u - c) * P; return u < 0 || x > 12 || (h.solo && !h.amb && h.libre > t - x) ? m : entorno(h, m, c, x, 12); }
      if (e && e.t0 != null && h.amb && t > e.t0 && Math.floor((t - e.t0) / e.P) % 2) { const u = (t - e.t0) / e.P, c = Math.floor(u), x = (u - c) * e.P; return x > 13 ? m : entorno(h, m, c >> 1, x, 13); }
      if (e && e.t0 != null && Math.floor((t - e.t0) / e.P) % 2) return m;
      if (!e || (e.con && e.con.de) || (e.t0 !== undefined && e.t0 === null)) return m;
      const u = e.t0 != null ? (t - e.t0) / e.P : t / e.P + e.f, c = Math.floor(u), x = (u - c) * e.P; if (u < 0 || x > e.D || (e.t0 == null && Math.max(h.libre || 0, e.con.libre || 0) > t - x)) return m;
      const g0 = e.g[((e.t0 != null ? c >> 1 : c) + e.k) % e.g.length], tx = e.cx + e.lado * SEP[g0], w = x < 3 ? suave(x / 3) : x > e.D - 3 ? suave((e.D - x) / 3) : 1, px = mix(m.x, tx, w), pz = mix(m.z, e.cz, w);
      if (x < 3 || x > e.D - 3) { const s = x < 3 ? 1 : -1; return { x: px, z: pz, g: Math.atan2((tx - m.x) * s, (e.cz - m.z) * s), anda: true }; }
      return { x: px, z: pz, g: Math.atan2(-e.lado, g0 === 'abrazo' ? .15 : g0 === 'amor' ? 1.6 : .6), anda: false, gesto: g0, lado: e.lado, cx: e.cx, cz: e.cz };
    }
    const une2 = (a, b, tipo) => { const s = a.s + b.s, z = { P: 26 + fr(s) * 14, D: 14 + fr(s * 2) * 5, f: fr(s * 3.7), k: Math.floor(fr(s * 7.3) * 7), cx: (fr(s * 5.1) - .5) * 6, cz: .3 + fr(s * 1.9) * 2.6, g: GESTOS[tipo], tipo }; a.enc = { ...z, lado: -1, con: b }; b.enc = { ...z, lado: 1, con: a }; };
    const HUECOS = []; for (const z of [.7, 2, 3.3]) for (const x of [0, -2.1, 2.1, -4.2, 4.2]) HUECOS.push([x, z]);
    function empareja(ya, ts) {
      const lug = new Map(), t = (ts / 1000) % 1e6; for (const h of hab) { h.antes = h.enc && h.enc.con; h.enc = null; h.solo = false; if (h.act.tipo === 'cama' || op.vista.situacion !== 'normal') continue; if (!lug.has(h.f)) lug.set(h.f, []); lug.get(h.f).push(h); }
      for (const l of lug.values()) { const libres = new Map(l.map(h => [h.k, h])); if (op.vista.pob <= hab.length) for (const h of l) { if (h.enc) continue; h.v = h.v || M.vinculos(h.p, op.mundo, op.porN); for (const v of h.v) { const o = libres.get(v.n); if (o && !o.enc) { une2(h, o, v.tipo); break; } } } const r = l.filter(h => !h.enc).sort((a, b) => a.s - b.s); for (let i = 0; i + 1 < r.length; i += 2) une2(r[i], r[i + 1], 'vecina'); if (r.length % 2) r[r.length - 1].solo = true; let n = 0; for (const h of l) if (h.enc && h.enc.lado < 0) { const q = HUECOS[n++ % HUECOS.length]; h.enc.cx = h.enc.con.enc.cx = q[0]; h.enc.cz = h.enc.con.enc.cz = q[1]; } }
      for (const h of hab) if (h.enc && h.enc.con !== h.antes) h.libre = ya ? 0 : t;
    }
    // Quien acompaña a la personita buscada: antes un vínculo suyo; si no, alguien que esté despierto
    function compania(p, a) {
      if (a.tipo === 'cama' || a.viaje || op.vista.situacion !== 'normal' || op.vista.pob < 1) return null; const ts = Date.now(), vale = q => { const b = M.ahora(q, op.mundo, ts); return b.tipo !== 'cama' && !b.viaje && (b.tipo === a.tipo || !b.enTurno); };
      const vs = p.n ? M.vinculos(p, op.mundo, op.porN) : [], h0 = reloj(), giro = Math.floor(h0.h) + h0.dia; for (let i = 0; i < vs.length; i++) { const v = vs[(i + giro) % vs.length]; if (vale(v.p)) return { p: v.p, n: v.n, tipo: v.tipo }; }
      for (let i = 0; i < 14; i++) { const n = 1 + Math.floor(M.dado('visita', p.semilla, h0.dia, Math.floor(h0.h), i) * op.vista.pob); if (n === p.n) continue; const q = op.porN(n); if (q.semilla !== p.semilla && vale(q)) return { p: q, n, tipo: 'vecina' }; } return null;
    }
    const QUIEN = { amistad: x => x === 'm' ? 'su amigo, ' : x === 'n' ? 'su gran amistad, ' : 'su amiga, ', amor: () => 'su amor, ', rivalidad: () => 'su rival, ', vecina: () => '' };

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
    function activa(ya) { const ts = Date.now(); despiertos = 0; for (const h of hab) { const a = M.ahora(h.p, op.mundo, ts); if (a.tipo !== 'cama') despiertos++; if (h.act && h.act.tipo === a.tipo && !h.act.viaje === !a.viaje) { h.act = a; continue; } const f = lugar(h.c, a, h.p.semilla).f; if (!ya && h.f && !a.viaje && !h.act.viaje && h.act.tipo !== 'cama' && a.tipo !== 'cama') { h.de = h.f; h.t0 = ts; h.libre = 0; h.dur = Math.max(6e3, Math.min(4e4, h.f.d.angleTo(f.d) * R / .9 * 1e3)); } h.act = a; h.f = f; } empareja(ya, ts); if (op.alContar) op.alContar(despiertos, hab.length); }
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
    const TIPO = p => 'mfn'.includes(p.g || '-') ? p.g : 'x', FINO = movil ? .032 : .025;
    function figura(p) {
      const c = rasgosCol(p), ropa = +('0x' + c.ropa.slice(1)), piel = +('0x' + c.piel.slice(1)), pelo = +('0x' + c.pelo.slice(1)), m = p.g === 'm', u = C3.crea(T, TIPO(p), [ropa, piel, m ? 0x34405a : 0x3b2f3a, 0x2b2024], FINO), { o, cab } = u;
      const mp = new T.Mesh(C3.pelo(T, Math.floor(p.aspecto.peinado * 4), FINO), mat(pelo)); mp.castShadow = mp.receiveShadow = true; cab.add(mp);
      u.ojos = [-1, 1].map(s => pon(cab, 'bola', 0x2b2024, s * .078, .01, .188, .026, .034, .02)); for (const s of [-1, 1]) pon(cab, 'bola', 0xf08a70, s * .125, -.05, .162, .036, .024, .018); pon(cab, 'bola', 0x8a332c, 0, -.075, .19, p.tiene('miedosa') ? .02 : .042, p.tiene('miedosa') ? .028 : .012, .012);
      u.util = new T.Group(); u.util.position.set(0, -.13, .04); HERR[p.rol](u.util); u.co[1].add(u.util); u.gorro = new T.Group(); GORRO[p.rol](u.gorro); cab.add(u.gorro); u.gorro.scale.setScalar(1.05); o.userData = u; esc3.add(o); return o;
    }
    // ---- cuerpos: cada personita, mascota y objeto ocupa su sitio. Todo en metros alrededor de quien se mira
    const CUERPO = .25, ALCANCE = 15; let solidos = [];
    const local = d => { v2.copy(d).sub(foco.f.d).multiplyScalar(R); return [v2.dot(foco.f.e), v2.dot(foco.f.s)]; };
    function mideSolidos() {
      solidos = []; if (!foco) return; const f = foco.f, inv = new T.Matrix4(), rel = new T.Matrix4(), p = V();
      for (const o of deco.children) { o.updateMatrixWorld(true); const [ox, oz] = local(o.position.clone().normalize()); if (Math.hypot(ox, oz) > ALCANCE + 4) continue; inv.copy(o.matrixWorld).invert(); const ex = V(1, 0, 0).applyQuaternion(o.quaternion), ux = ex.dot(f.e), uz = ex.dot(f.s), ul = Math.hypot(ux, uz) || 1, c = ux / ul, sn = uz / ul;
        o.traverse(q => { if (!q.isMesh || q.userData.humo !== undefined) return; if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox; rel.multiplyMatrices(inv, q.matrixWorld); let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9, z0 = 9e9, z1 = -9e9; for (let i = 0; i < 8; i++) { p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(rel); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
          if (y0 > .98 || y1 < .3) return; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, a = (x1 - x0) / 2, d = (z1 - z0) / 2, X = ox + mx * c - mz * sn, Z = oz + mx * sn + mz * c; solidos.push(q.geometry !== G.caja && q.geometry !== G.pir && Math.abs(a - d) < .2 * Math.max(a, d) ? { x: X, z: Z, r: Math.max(a, d) } : { x: X, z: Z, a, d, c, s: sn }); }); }
      for (const e of edif) { const [x, z] = local(e.d); if (Math.hypot(x, z) > ALCANCE || estorba(e.d, f, 3)) continue; const w = marco(e.d), h = w.e.clone().multiplyScalar(Math.cos(e.giro)).addScaledVector(w.s, -Math.sin(e.giro)), ux = h.dot(f.e), uz = h.dot(f.s), l = Math.hypot(ux, uz); solidos.push({ x, z, a: (e.alta ? .5 : .67) * e.s, d: (e.alta ? .5 : .58) * e.s, c: ux / l, s: uz / l }); }
      const radio = m => m === montes ? .92 : m === arboles.copa ? .62 : m === pinos.copa ? .55 : m === hielos ? .48 : m === rocas ? .95 : 0;
      for (const q of sueltos) { if (q.d.dot(f.d) < Math.cos((ALCANCE + 4) / R) || estorba(q.d, f, q.l || 2.6)) continue; const e = q.k.elements, r = radio(q.m[0]) * Math.hypot(e[0], e[1], e[2]); if (r < .2) continue; const [x, z] = local(q.d); solidos.push({ x, z, r }); }
    }
    // Saca un círculo de radio r de los objetos; con «hacia», lo desliza por el borde en esa dirección
    function saca(b, r, hx, hz) {
      let n = 0; for (const o of solidos) {
        let dx = b.x - o.x, dz = b.z - o.z, nx, nz, hueco; if (o.r !== undefined) { const m = o.r + r; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const l = Math.hypot(dx, dz); if (l >= m) continue; nx = l > 1e-4 ? dx / l : 1; nz = l > 1e-4 ? dz / l : 0; hueco = m - l; }
        else { const u = dx * o.c + dz * o.s, v = -dx * o.s + dz * o.c, cu = clamp(u, -o.a, o.a), cv = clamp(v, -o.d, o.d); let pu = u - cu, pv = v - cv, l = Math.hypot(pu, pv); if (l >= r) continue; if (l > 1e-4) { pu /= l; pv /= l; hueco = r - l; } else { const fu = o.a - Math.abs(u), fv = o.d - Math.abs(v); if (fu < fv) { pu = u < 0 ? -1 : 1; pv = 0; hueco = fu + r; } else { pu = 0; pv = v < 0 ? -1 : 1; hueco = fv + r; } } nx = pu * o.c - pv * o.s; nz = pu * o.s + pv * o.c; }
        b.x += nx * hueco; b.z += nz * hueco; n++; if (hx || hz) { const tx = -nz, tz = nx, q = tx * hx + tz * hz, de = nx * hx + nz * hz; if (de < 0) { const s = Math.abs(q) > .15 * Math.hypot(hx, hz) ? Math.sign(q) : b.lado; b.lado = s; b.x += tx * s * -de * .8; b.z += tz * s * -de * .8; } }
      } return n;
    }
    function aparta(l) { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; let dx = b.x - a.x, dz = b.z - a.z; const m = a.r + b.r; if (Math.abs(dx) >= m || Math.abs(dz) >= m) continue; let d = Math.hypot(dx, dz); if (d >= m) continue; if (d < 1e-3) { dx = 1; dz = .3; d = 1; } const f = (m - d + .002) / d, pa = b.peso / (a.peso + b.peso), ex = dx * f + dz * f * .35, ez = dz * f - dx * f * .35; a.x -= ex * pa; a.z -= ez * pa; b.x += ex * (1 - pa); b.z += ez * (1 - pa); } }
    // l: { h, w, m, peso }. Cada cuerpo va hacia donde quiere ir, pero rodea lo que encuentra
    function fisica(l, dt) {
      const cs = []; for (const q of l) {
        const { h, w, m } = q, c = h.cu && h.cu.foco === foco ? h.cu : (h.cu = { foco, nuevo: true, v: 0, dx: 0, dz: 0, lado: h.s % 1 < .5 ? 1 : -1 }); c.r = CUERPO; c.peso = q.peso; const [tx, tz] = local(w.d), o = { x: tx, z: tz, lado: 1 }; for (let i = 0; i < 4 && saca(o, CUERPO); i++); c.tx = o.x; c.tz = o.z;
        const fx = w.e.clone().multiplyScalar(Math.sin(m.g)).addScaledVector(w.s, Math.cos(m.g)); c.gq = Math.atan2(fx.dot(foco.f.e), fx.dot(foco.f.s)); if (c.nuevo) { c.x = c.tx; c.z = c.tz; } c.x0 = c.x; c.z0 = c.z; const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), a = Math.min(d, dt * (m.anda ? 1.7 : 1.3)); c.hx = d > 1e-4 ? dx / d * a : 0; c.hz = d > 1e-4 ? dz / d * a : 0; c.x += c.hx; c.z += c.hz; saca(c, c.r, c.hx, c.hz); cs.push(c);
      }
      const b = foco.bicho; if (b && b.x !== null) { b.r = .2; b.peso = .15; cs.push(b); } const nv = cs.some(c => c.nuevo); for (let i = 0, n = nv ? 40 : 5; i < n; i++) { aparta(cs); for (const c of cs) saca(c, c.r); }
      l.forEach((q, i) => {
        const c = cs[i], m = q.m, mx = c.x - c.x0, mz = c.z - c.z0, e = Math.min(1, dt * 7); if (!c.nuevo && dt > 0) { c.dx = mix(c.dx, mx / dt, e); c.dz = mix(c.dz, mz / dt, e); } const v = Math.hypot(c.dx, c.dz), llega = Math.hypot(c.tx - c.x, c.tz - c.z) < .3; c.anda = v > (c.anda ? .18 : .32); c.llega = llega && !c.anda;
        const g2 = c.anda ? Math.atan2(c.dx, c.dz) : c.llega && !m.anda ? c.gq : c.g === undefined ? c.gq : c.g; if (c.nuevo) c.g = c.gq; else { let dg = g2 - c.g; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); c.g += dg * Math.min(1, dt * 9); } c.nuevo = false;
      });
      for (const q of l) { const c = q.h.cu, m = q.m, con = q.h.enc && (q.h === foco ? foco.con : q.h === foco.con ? foco : q.h.enc.con), cc = con && con.cu && con.cu.foco === foco ? con.cu : null, junto = c.llega && (!m.gesto || (cc && cc.llega)); q.w = marco(mover(foco.f, c.x, c.z), foco.f.e); q.m = { ...m, x: c.x, z: c.z, g: c.g, anda: c.anda, gesto: junto && !c.anda ? m.gesto : undefined, amb: c.llega ? m.amb : undefined }; if (q.m.gesto) { const dx = cc.x - c.x, dz = cc.z - c.z, d = Math.hypot(dx, dz) || 1; Object.assign(q.m, { cx: (c.x + cc.x) / 2, cz: (c.z + cc.z) / 2, sep: d / 2, ux: dx / d, uz: dz / d }); } }
    }
    // Para comprobarlo: lo más que se meten unos cuerpos en otros, en metros
    function choques() { if (!foco) return null; const l = []; for (const h of [foco, foco.con, ...cercanas.keys()]) if (h && h.cu && h.cu.foco === foco && h.act.tipo !== 'cama') l.push(h.cu); if (foco.bicho && foco.bicho.x !== null) l.push(foco.bicho); let pp = 0, po = 0, quien = ''; l.forEach((a, i) => { for (let j = i + 1; j < l.length; j++) pp = Math.max(pp, a.r + l[j].r - Math.hypot(a.x - l[j].x, a.z - l[j].z)); const o = { x: a.x, z: a.z }; for (const s of solidos) { const q = { x: a.x, z: a.z }, g0 = solidos; solidos = [s]; saca(q, a.r); solidos = g0; const d = Math.hypot(q.x - o.x, q.z - o.z); if (d > po) { po = d; quien = JSON.stringify(s); } } }); return { n: l.length, objetos: solidos.length, pp, po, quien }; }

    // ---- al tocarla reacciona, habla y suena
    const FRASES = { salto: ['¡Yupi!', '¡Mira qué alto!', '¡Otra vez!'], vuelta: ['¡Mareo, mareo!', '¡Qué vueltas da la vida!', '¡Tachán!'], hola: ['¡Hola! ¿Eres tú?', '¡Sabía que vendrías!', '¡Aquí abajo!'], risa: ['¡Ay, qué cosquillas!', '¡Para, para!', '¡Ja, ja, ja!'], susto: ['¡Qué susto!', '¿Quién anda ahí?', '¡Casi se me sale el corazón!'], baile: ['¡A bailar!', '¡Esta me la sé!', '¡Sígueme el ritmo!'], sueno: ['Mmm… cinco minutos más', 'Zzz… no quedan refugios… zzz', 'Shhh…'] };
    const VOZ = { salto: 'alegre', vuelta: 'alegre', hola: 'hola', risa: 'risa', susto: 'susto', baile: 'baile', sueno: 'sueno' };
    function toca(q, t) {
      const u = q.fig.userData, p = q.p, n = u.toques = (u.toques || 0) + 1; if (op.vista.situacion === 'extincion') { g.Sonido && g.Sonido.luz(); u.reac = { t, k: 'salto', n }; return; }
      const orden = p.tiene('miedosa') ? ['susto', 'hola', 'risa', 'salto', 'vuelta', 'baile'] : p.tiene('bromista') ? ['risa', 'vuelta', 'salto', 'baile', 'hola'] : ['hola', 'salto', 'risa', 'vuelta', 'baile'], k = q.act.pose === 'cama' ? 'sueno' : orden[(n - 1) % orden.length]; u.reac = { t, k, n };
      if (q === foco) { foco.dice = { t, x: FRASES[k][Math.floor(M.dado('frase', p.semilla, n) * 3)] }; pinta2(); } if (g.Sonido) g.Sonido.voz(p, VOZ[k]);
    }
    const DURA = 1.7;
    function reacciona(o, t) {
      const u = o.userData, r = u.reac, x = (t - r.t) / DURA; if (x < 0 || x > 1) { u.reac = null; return; } const [i, d] = u.br, e = Math.sin(x * Math.PI), y = Math.abs(Math.sin(x * Math.PI * 3));
      if (r.k === 'sueno') { u.t.position.x += Math.sin(x * TAU) * .05; u.t.position.y += e * .05; u.cab.rotation.y = (u.saco ? -.75 : -.3) + e * .3; u.ojos.forEach(q => q.scale.y = x > .25 && x < .6 ? .02 : .004); return; }
      u.util.visible = false; i.rotation.set(0, 0, -.35); d.rotation.set(0, 0, .35);
      if (r.k === 'salto') { u.t.position.y = y * .42 * (1 - x * .5); i.rotation.x = d.rotation.x = -2.8 * e; } else if (r.k === 'vuelta') { u.t.rotation.y = suave(x) * TAU * 2; u.t.position.y = e * .12; i.rotation.z = -.35 - e; d.rotation.z = .35 + e; }
      else if (r.k === 'hola') { d.rotation.x = -2.7 * Math.min(1, e * 2); d.rotation.z = .35 + Math.sin(t * 16) * .4; u.t.position.y = y * .07; } else if (r.k === 'risa') { u.t.rotation.z = Math.sin(t * 24) * .09; u.t.rotation.x = -.12 * e; u.t.position.y = Math.abs(Math.sin(t * 18)) * .04; i.rotation.x = d.rotation.x = -.9; }
      else if (r.k === 'susto') { u.t.position.y = x < .3 ? Math.sin(x / .3 * Math.PI) * .38 : 0; i.rotation.x = d.rotation.x = -2.2 * e; u.t.position.x = x > .3 ? Math.sin(t * 40) * .015 : 0; u.ojos.forEach(q => q.scale.y = .052); } else { const b = Math.sin(t * 11); u.t.position.y = Math.abs(b) * .12; u.t.rotation.y = b * .5; i.rotation.x = -2.4 + b * .6; d.rotation.x = -2.4 - b * .6; }
      if (['hola', 'risa', 'salto', 'baile'].includes(r.k) && k > .8) vida.icono({ hola: 'corazon', risa: 'risa', salto: 'estrella', baile: 'nota' }[r.k], o.position.clone().multiplyScalar(1 + .95 / R).addScaledVector(marco(o.position.clone().normalize()).e, .42), o.position.clone().normalize(), x);
    }
    const anima = (o, pose, anda, t, s, m) => { mueve(o, pose, anda, t, s, m); const u = o.userData; if (u.reac) reacciona(o, t); C3.articula(u, anda, t, s, pose === 'cama'); };
    function mueve(o, pose, anda, t, s, m) {
      const u = o.userData, w = t * 7 + s; u.util.visible = u.gorro.visible = pose === 'trabajo'; const lie = pose === 'cama'; u.pi.forEach(k => k.visible = !lie); u.t.rotation.set(0, 0, 0); u.t.position.set(0, 0, 0); u.ojos.forEach(k => k.scale.y = lie || (t + s) % 4.3 < .13 ? .004 : .034);
      if (lie && u.saco) { u.t.rotation.set(-Math.PI / 2, 0, Math.PI / 2); u.t.position.set(.42, .27, 0); u.br.forEach((b, i) => b.rotation.set(0, 0, i ? .08 : -.08)); u.cab.rotation.set(.1, -.75, 0); return; }
      if (lie) { u.t.rotation.z = Math.PI / 2; u.t.position.set(.42, .62, 0); u.t.rotation.y = 0; u.br.forEach((b, i) => b.rotation.set(i ? -.5 : -.2, 0, i ? .42 : -.05)); u.cab.rotation.set(.08, -.3, 0); return; } u.cab.rotation.set(0, Math.sin(t * .7 + s) * .25, Math.sin(t * .9 + s) * .05);
      if (anda) { u.pi[0].rotation.x = Math.sin(w) * .7; u.pi[1].rotation.x = -Math.sin(w) * .7; u.br[0].rotation.x = -Math.sin(w) * .6; u.br[1].rotation.x = pose === 'trabajo' ? -.5 : Math.sin(w) * .6; u.t.position.y = Math.abs(Math.cos(w)) * .035; }
      else { u.pi.forEach(k => k.rotation.x = 0); u.t.position.y = Math.sin(t * 2.2 + s) * .008; if (pose === 'trabajo') { u.br[1].rotation.x = -1.15 + Math.sin(t * 4.5 + s) * .6; u.br[0].rotation.x = -.5; u.cab.rotation.x = .18; } else { const saluda = (t + s * 2) % 9 < 2; u.br[1].rotation.x = saluda ? -2.7 : Math.sin(t * 1.6 + s) * .12; u.br[1].rotation.z = saluda ? .35 + Math.sin(t * 9) * .3 : .35; u.br[0].rotation.x = -Math.sin(t * 1.6 + s) * .12; } }
      if (anda || pose === 'trabajo') u.br[1].rotation.z = .35; u.br[0].rotation.z = -.35;
      if (m && m.amb) { const [i, d] = u.br, q = Math.sin(t * 5); u.util.visible = false; i.rotation.set(0, 0, -.2); d.rotation.set(0, 0, .2); switch (m.amb[3]) {
        case 'riega': d.rotation.x = -1.25 + Math.sin(t * 2) * .12; u.t.rotation.x = .1; u.cab.rotation.set(.22, 0, 0); break; case 'recoge': { const b = Math.max(0, Math.sin(t * 1.7)); u.t.rotation.x = b * .75; u.t.position.y = -b * .06; d.rotation.x = -.5 - b * .9; i.rotation.x = -.3 - b * .8; u.cab.rotation.set(-.1, 0, 0); break; }
        case 'golpea': d.rotation.x = -1.7 + Math.max(-.2, Math.sin(t * 7)) * .9; u.t.rotation.x = .08; u.cab.rotation.set(.1, 0, 0); break; case 'calienta': i.rotation.x = d.rotation.x = -1.3 + q * .06; u.cab.rotation.set(.12, 0, 0); break; case 'empuja': i.rotation.x = d.rotation.x = -1.5; u.t.rotation.x = .22 + Math.sin(t * 9) * .05; u.t.position.x = Math.sin(t * 9) * .012; break;
        case 'lanza': { const c = (t * .55) % 1; d.rotation.x = c < .55 ? .5 + c : c < .68 ? mix(1, -2.3, (c - .55) / .13) : mix(-2.3, 0, (c - .68) / .32); u.t.rotation.x = c > .55 && c < .85 ? .16 : -.05; break; } case 'mira': i.rotation.x = 0; d.rotation.x = -2; d.rotation.z = .1; u.cab.rotation.set(-.32, Math.sin(t * .8) * .3, 0); break; default: i.rotation.x = -1.1 + q * .18; d.rotation.x = -1.2 - q * .2; u.cab.rotation.set(.14, 0, 0); } return; }
      if (!m || !m.gesto) return; const [i, d] = u.br, l = m.lado, habla = Math.sin(t * 1.4) * l > 0; u.util.visible = false; u.cab.rotation.set(0, 0, 0); i.rotation.set(0, 0, -.35); d.rotation.set(0, 0, .35);
      if (m.gesto === 'abrazo') { i.rotation.x = d.rotation.x = -1.5; i.rotation.z = .35; d.rotation.z = -.35; u.cab.rotation.z = l * .22; u.t.rotation.x = .06; u.t.rotation.z = Math.sin(t * 2.2) * .04; }
      else if (m.gesto === 'amor') { const b = l < 0 ? d : i; b.rotation.z = l < 0 ? .85 : -.85; u.cab.rotation.z = l * .2; u.t.rotation.z = Math.sin(t * 1.5) * .05; }
      else if (m.gesto === 'choque') { const q = Math.max(0, Math.sin(t * 2.6)); d.rotation.x = -1.2 - q * 1.2; u.t.position.y = q * q * .09; }
      else if (m.gesto === 'juego') { const q = (t * .8) % 2, yo = l < 0 ? Math.min(q, 2 - q) : 1 - Math.min(q, 2 - q); i.rotation.x = d.rotation.x = -1.7 + yo * 1.1; u.t.position.y = Math.max(0, .3 - yo) * .25; }
      else if (m.gesto === 'pelea') { if (habla) { d.rotation.x = -1.5 + Math.sin(t * 13) * .45; i.rotation.x = -.7; u.t.rotation.x = .14; u.cab.rotation.x = Math.sin(t * 11) * .08; } else { i.rotation.x = d.rotation.x = -.9; i.rotation.z = .5; d.rotation.z = -.5; u.cab.rotation.y = l * .5; } }
      else if (m.gesto === 'baile') { const b = Math.sin(t * 6); u.t.position.y = Math.abs(b) * .09; u.t.rotation.y = Math.sin(t * 3) * .55; i.rotation.x = -2.5 + b * .5; d.rotation.x = -2.5 - b * .5; u.pi[0].rotation.x = b * .5; u.pi[1].rotation.x = -b * .5; }
      else if (m.gesto === 'saludo') { d.rotation.x = -2.7; d.rotation.z = .35 + Math.sin(t * 9 + l) * .35; }
      else if (m.gesto === 'risa') { u.t.rotation.x = -.08 + Math.sin(t * 9 + l) * .05; u.t.position.y = Math.abs(Math.sin(t * 9 + l)) * .025; i.rotation.x = d.rotation.x = -.8; u.cab.rotation.x = -.16; }
      else { if (habla) { d.rotation.x = -.95 + Math.sin(t * 5) * .35; i.rotation.x = -.5 + Math.sin(t * 4.1) * .3; u.cab.rotation.x = Math.sin(t * 5.5) * .05; } else u.cab.rotation.x = .04 + Math.max(0, Math.sin(t * 3.4)) * .13; }
    }

    // ---- decorados: el sitio donde está cada cual
    const planta = (o, x, z, s = 1, c = 0x4f8a5a) => { pon(o, 'cil', 0x7a4a33, x, .35 * s, z, .09 * s, .7 * s, .09 * s); pon(o, 'copa', c, x, 1.15 * s, z, .6 * s, .66 * s, .6 * s); pon(o, 'copa', c, x + .25 * s, 1.55 * s, z, .38 * s); };
    // Cama de madera torneada con colchón, almohada y una manta que se ajusta a quien duerme
    const lecho = (o, tela) => {
      const M1 = 0x8d5130, z = -.1; for (const [x, h] of [[-.96, .9], [.95, .58]]) { for (const q of [-.46, .46]) { pon(o, 'cil', M1, x, h / 2, z + q, .045, h, .045); pon(o, 'bola', M1, x, h + .03, z + q, .06); } pon(o, 'tabla', M1, x, h - .32, z, 1, x < 0 ? 1 : .62, 1); }
      for (const q of [-.44, .44]) pon(o, 'caja', M1, 0, .22, z + q, 1.9, .1, .05); pon(o, 'colchon', 0xfbf0e0, 0, .35, z, 1); pon(o, 'almohada', 0xfffaf0, -.65, .5, z, 1).rotation.z = -.12;
      const dos = { side: T.DoubleSide }; pon(o, 'manta', tela, 0, 0, z, 1, 1, 1, dos); pon(o, 'embozo', 0xfff6e8, 0, 0, z, 1, 1, 1, dos); pon(o, 'franja', 0xf6dfbd, 0, 0, z, 1, 1, 1, dos);
    };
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
      cama(o, f, p) { const c = rasgosCol(p), n = v => +('0x' + v.slice(1)); pon(o, 'caja', 0xa8663f, 0, .04, 0, 3.2, .08, 2.6); pon(o, 'caja', 0xe9b795, 0, 1, -1.3, 3.2, 2, .12); pon(o, 'caja', 0xf3cdb0, -1.55, 1, 0, .12, 2, 2.6); pon(o, 'caja', 0x7a4a33, .75, 1.25, -1.23, .8, .7, .05); pon(o, 'caja', ventana, .75, 1.25, -1.21, .68, .58, .05); lecho(o, n(c.ropa)); pon(o, 'caja', 0x8d5130, 1.25, .25, -.8, .35, .42, .35); pon(o, 'bola', ventana, 1.25, .6, -.8, .11); },
      memoria() { },
      hielo(o) { const n = 0xf4fafb, g2 = 0xcfe6ea; pon(o, 'media', n, -1.1, 0, -2.1, 1.35, 1.15, 1.25); pon(o, 'dona', g2, -1.1, .02, -2.1, 1.3, 1.2, .5).rotation.x = Math.PI / 2; pon(o, 'media', n, -1.1, 0, -1, .5, .62, .55); pon(o, 'media', 0x2c5560, -1.1, 0, -.62, .34, .46, .2); pon(o, 'bola', n, 1.75, .3, -.3, .36); pon(o, 'bola', n, 1.75, .82, -.3, .26); pon(o, 'bola', n, 1.75, 1.2, -.3, .19); pon(o, 'cono', 0xe88a3a, 1.75, 1.2, -.05, .03, .16, .03).rotation.x = Math.PI / 2; for (const x of [-.07, .07]) pon(o, 'bola', 0x2b2024, 1.75 + x, 1.26, -.13, .022); pon(o, 'cil', 0xe8573f, 1.75, 1.03, -.3, .2, .07, .2); pon(o, 'cil', 0x2b2f4a, 1.75, 1.42, -.3, .14, .2, .14); for (const [x, z, h] of [[-3.1, -1.6, 1.5], [2.9, -2, 2], [3.4, -1.5, 1.2]]) pon(o, 'cono', 0xbfe6ee, x, h / 2, z, .35, h, .35, { flatShading: true }); },
      tienda(o, x, z) { pon(o, 'pir', 0xe8573f, x, .75, z, 1.3, 1.5, 1.2); pon(o, 'pir', 0x5b2f2a, x, .5, z + .33, .55, 1, .75); pon(o, 'cil', 0x8d5130, x, 1.55, z, .03, .3, .03); },
      pradera(o) { DECO.tienda(o, -1.9, -1.9); hoguera(o, 1.9, -.4, .7); planta(o, 2.9, -2.1, 1.5); planta(o, .7, -3, 1.2, 0x7fae5c); for (let i = 0; i < 14; i++) pon(o, 'bola', [0xf0739a, 0xf2b84b, 0xfff3e2][i % 3], -3 + i * .45, .14, -.9 - fr(i * 3.3) * 1.6, .06); },
      acampada(o, f, p) { DECO.tienda(o, -.4, -2.3); hoguera(o, 2, -.7, .7); const c = +('0x' + rasgosCol(p).ropa.slice(1)); if (!G.saco) G.saco = C3.saco(T, movil ? .034 : .026); pon(o, 'colchon', 0x6b7f6a, .06, .02, -.1, 1.02, .2, .86); pon(o, 'saco', c, 0, .03, -.1, 1); const b = pon(o, 'dona', 0xf6dfbd, -.155, .255, -.1, .27, .175, .2); b.rotation.y = Math.PI / 2; }
    };
    function hoguera(o, x, z, s) { for (let i = 0; i < 3; i++) { const l = pon(o, 'cil', 0x5b3a2a, x, .08, z, .07 * s, .8 * s, .07 * s); l.rotation.set(0, i * 1.05, Math.PI / 2); } const b = new T.MeshBasicMaterial({ color: 0xff8a45 }), y = new T.MeshBasicMaterial({ color: 0xffe08a }); const f = new T.Group(); f.position.set(x, .1, z); const m = pon(f, 'cono', b, 0, .32 * s, 0, .24 * s, .66 * s, .24 * s), n = pon(f, 'cono', y, 0, .2 * s, .04, .13 * s, .4 * s, .13 * s); m.castShadow = n.castShadow = false; f.userData.llama = 1; o.add(f); gira.push(f); }
    let deco = new T.Group(); esc3.add(deco);
    function decora(c, tipo, f, p) {
      esc3.remove(deco); deco = new T.Group(); esc3.add(deco); gira.length = 0; if (!c || op.vista.situacion === 'extincion') return; const mete = (t, w, q) => { const o = new T.Group(); DECO[t](o, w, q); o.quaternion.copy(w.q); o.position.copy(w.d).multiplyScalar(R); deco.add(o); }, pob = op.vista.pob;
      if (tipo) mete(tipo, f, p); if (pob < 1 || c.i >= nc) return; const otros = pob < 10 ? ['plaza'] : pob < 200 ? ['plaza', 'campo', 'obra', 'bosque'] : ['plaza', ...TIPOS.filter(t => t !== 'refugio' || pob >= 3e5), 'mar']; for (const t of otros) if (t !== tipo) { const w = sitio(c, t); if (!f || !estorba(w.d, f, 3.6)) mete(t, w); }
    }

    // ---- cámara
    let W = 1, H = 1, ang = .15, incl = .2, yaw = 0, cerca = 5.6, vel = 0, foco = null, vuelo = null, k = 0, zoomG = 1, activo = false, listo = false;
    const L0 = U.solD.value.clone(), pie = V(), Y = V(0, 1, 0);
    const lejos = () => { const m = W / H; return (m < 1 ? 172 / Math.max(.62, m) : 158) * zoomG; };
    const orbita = () => V(Math.sin(ang) * Math.cos(incl), Math.sin(incl), Math.cos(ang) * Math.cos(incl));
    function enfoca(p, nombre) {
      if (!listo) { pendiente = [p, nombre]; return; } suelta2();
      const a = M.ahora(p, op.mundo, Date.now()), L = a.tipo === 'memoria' ? null : lugar(vive(p), a, p.semilla), c = L ? L.c : vive(p), tipo = L ? L.t : a.tipo, f = L ? L.f : marco(orbita().applyAxisAngle(Y, .3)), fig = figura(p), era = k > .5 && foco;
      foco = { p, nombre, c, f, act: a, s: (p.semilla % 99991) / 13.7, fig }; if (a.tipo === 'memoria') fig.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive.set(0xffd890); o.material.emissiveIntensity = .55; o.castShadow = false; } });
      const q = compania(p, a); if (q) { const s2 = (q.p.semilla % 99991) / 13.7, z = { P: 27, D: 17, t0: null, k: Math.floor(M.dado('gesto', p.semilla, reloj().dia, Math.floor(reloj().h * 6)) * 7), cx: 0, cz: 1.15, g: GESTOS[q.tipo], tipo: q.tipo }; foco.enc = { ...z, lado: -1 }; foco.con = { ...q, f, s: s2, act: { ...a, pose: 'pie' }, lejos: 1.7, enc: { ...z, lado: 1 }, fig: figura(q.p) }; }
      const ms = M.mascota(p); if (ms && a.tipo !== 'memoria') foco.bicho = vida.bicho(ms, p.semilla);
      decora(c, tipo, f, p); alfombra(f, tipo === 'cama'); foco.clima = tipo === 'cama' || a.tipo === 'memoria' ? '' : clima(c); if (tipo === 'acampada' && foco.clima === 'lluvia') foco.clima = 'luces'; foco.amb = { t0: null }; if (a.viaje && a.tipo !== 'cama') { const u = fig.userData.t; pon(u, 'caja', 0xa8663f, 0, .5, -.2, .26, .3, .16); pon(u, 'cil', 0xf2b84b, 0, .69, -.2, .06, .3, .06).rotation.z = Math.PI / 2; } if (foco.clima === 'lluvia') for (const q2 of [foco, foco.con]) if (q2) { const u = q2.fig.userData.t; pon(u, 'cil', 0x5b3a2a, .2, .95, .05, .014, .9, .014); pon(u, 'cono', [0xe8573f, 0xf2b84b, 0x2f8f8b, 0xc96f9a][q2.p.semilla % 4], .12, 1.45, 0, .5, .24, .5); } pista(); levanta(f); mideSolidos(); foco.agua = agua(f); fig.userData.saco = tipo === 'acampada'; yaw = a.tipo === 'cama' ? .25 : 0; cerca = 5.6; const cd = era ? orbDesde() : orbita(); vuelo = { t0: performance.now(), dur: quieto ? 1 : era ? 4200 : 4600, de: cd, ini: era ? k : 0 }; etiqueta.hidden = true; etiqueta.innerHTML = '<b></b><span></span>'; pinta2(); caja.classList.add('cerca'); arranca();
    }
    // El agua más cercana que se ve: sobre su plano se calcula el reflejo
    const agua = f => { if (f.mar) return f.mar.clone(); for (const z of [-2, -4, -6, 2, -9]) for (const x of [0, -3, 3, -6, 6]) { const d = mover(f, x, z); if (alt(d) < -.008) return d; } return null; };
    // Calidad de imagen: empieza alta y baja sola si el aparato no llega
    const pide = /[?&]calidad=(alta|media|baja)/.exec(location.search), PASOS = [[2, 2], [1, 2], [1, 1.25], [0, 1.5], [0, 1]]; let paso0 = !optica.puede ? 3 : pide ? { alta: 0, media: 1, baja: 3 }[pide[1]] : movil ? 1 : 0, lentos = 0, nF = 0, tF = 0;
    const calidad = () => { const [n, pr] = PASOS[paso0]; optica.nivel = optica.puede ? n : 0; ren.setPixelRatio(Math.min(devicePixelRatio || 1, pr)); mide(); lentos = 0; nF = 0; };
    const vigila = ahora => { const q = ahora - tF; tF = ahora; if (pide || q > 1500) return; nF++; lentos += ((q > 36 ? 1 : 0) - lentos) * (q > 80 ? .08 : .03); if (nF > 14 && lentos > .62 && paso0 < PASOS.length - 1) { paso0++; calidad(); } };
    const NIE = { k: 0, t: 0, niebla: 0, noche: 0, cNie: new T.Color(), cSol: new T.Color(), sd: V(), sol };
    const suelta2 = () => { if (!foco) return; quita(foco.fig); if (foco.con) quita(foco.con.fig); if (foco.bicho) quita(foco.bicho.o); };
    const orbDesde = () => cam.position.clone().normalize();
    const pinta2 = () => { etiqueta.firstChild.textContent = '@' + foco.nombre; etiqueta.lastChild.textContent = foco.dice ? foco.dice.x : foco.hace ? foco.hace[5] : foco.gesto && foco.con ? HACE[foco.gesto] + ' ' + QUIEN[foco.con.tipo](foco.con.p.g) + M.habitante(foco.con.p.g || (foco.con.tipo === 'vecina' ? 'f' : ''), M.num(foco.con.n)) : foco.act.accion; };
    const quita = o => { esc3.remove(o); const u = o.userData; if (u.esq) { u.esq.dispose(); u.malla.material.dispose(); } };
    function vuelve() { if (!foco) return; cartel.hidden = true; const d = foco.f.d; incl = clamp(Math.asin(d.y), -1, 1); ang = Math.atan2(d.x, d.z); vuelo = { vuelta: true, t0: performance.now(), dur: quieto ? 1 : 2600, ini: k }; etiqueta.hidden = true; caja.classList.remove('cerca'); }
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
      if (f && k > .3) { const c = V().copy(f.d); cielo.position.copy(c); } else cielo.position.set(0, 1, 0); ventana.emissiveIntensity = muerto ? 0 : mix(.75, noche * (optica.nivel ? 1.5 : .95), kf); estrellas.material.opacity = mix(1, noche, kf);
      const [c1, c2] = cat ? ['#4a1420', '#c04a38'] : muerto ? ['#0c1416', '#1a2325'] : g.Ficha.cielo(h).map((c, i) => foco && foco.clima === 'lluvia' && k > .5 && noche < .8 ? ['#6f8f94', '#b9c9c6'][i] : c), a = cat ? '74,20,32' : muerto ? '24,33,35' : '6,38,43'; { const v = foco && foco.clima; col.set(c2); if (cat) col.multiplyScalar(.75); NIE.cNie.copy(col).multiplyScalar(mix(.92, .8, noche)); U.cCie.value.copy(col).lerp(NIE.cSol.set(c1), .35); NIE.cSol.copy(col).lerp(sol.color, .6).multiplyScalar(mix(1.05, .85, noche)); NIE.niebla = suave((k - .45) / .5) * (cat ? .13 : muerto ? .12 : v === 'nieve' ? .1 : v === 'lluvia' ? .12 : h > 5.5 && h < 9 ? .1 : h > 18.5 ? .08 : .05); NIE.sd.copy(s); NIE.noche = noche * kf; NIE.k = kf; } caja.style.background = `linear-gradient(rgba(${a},${1 - kf}),rgba(${a},${1 - kf})),linear-gradient(${c1},${c2} 62%)`;
      if (f && op.vista.situacion !== 'extincion') { const pl = foco.act.tipo === 'torre' ? foco.f : sitio(foco.c, 'plaza'), x = foco.act.tipo === 'torre' ? 1.9 : 0, z = foco.act.tipo === 'torre' ? -.3 : -.9; fuego.position.copy(mover(pl, x, z)).multiplyScalar(R + .8); const cama = foco.act.tipo === 'cama'; if (cama) fuego.position.copy(mover(foco.f, 1, -.3)).multiplyScalar(R + 1.1); fuego.intensity = kf * (cama ? .75 : op.vista.pob < 1000 || foco.act.tipo === 'torre' ? .5 + noche * .7 : noche * .5) * (.92 + Math.sin(performance.now() / 90) * .05); } else fuego.intensity = !f && op.vista.pob > 0 && op.vista.pob < 1000 && listo ? (fuego.position.copy(mover(ciudades[0].f, 0, -.9)).multiplyScalar(R + 2), 1.2) : 0;
    }
    const OCULTA = [bola, nubes, aire, estrellas, caminos, puntos];
    const cercanas = new Map(); let tAct = 0, tCua = 0;
    function cuadro(ahora) {
      if (!activo) return; requestAnimationFrame(cuadro); if (!listo) return; const t = (Date.now() / 1000) % 1e6;
      if (ahora - tAct > 15000) { tAct = ahora; activa(); if (foco && !vuelo) { const a = M.ahora(foco.p, op.mundo, Date.now()); if (a.tipo !== foco.act.tipo) enfoca(foco.p, foco.nombre); else if (a.accion !== foco.act.accion) { foco.act = a; pinta2(); } } }
      if (!foco && !vuelo && !arrastra) { ang += (quieto ? 0 : .00055) + vel; vel *= .94; } if (foco && !arrastra) { yaw += vel; vel *= .9; }
      let mia = null, yoM = null; const dt = Math.min(.05, (ahora - tCua) / 1000); tCua = ahora; vida.empieza(); if (foco && !vuelo && foco.enc && foco.enc.t0 === null) foco.enc.t0 = foco.con.enc.t0 = t + 1.5; if (foco && !vuelo && foco.amb && foco.amb.t0 === null) foco.amb.t0 = t + 2.5;
      if (foco) { const w = foco.act.tipo; if (w === 'memoria') { pie.copy(foco.f.d).multiplyScalar(R + 2.2 + Math.sin(t) * .12); foco.fig.position.copy(pie); foco.fig.quaternion.copy(foco.f.q); anima(foco.fig, 'pie', false, t, foco.s); }
        else if (w === 'cama') { pie.copy(foco.f.d).multiplyScalar(R + .1); foco.fig.position.copy(mover(foco.f, 0, -.1)).multiplyScalar(R + .02); foco.fig.quaternion.copy(foco.f.q); anima(foco.fig, 'cama', false, t, foco.s); if (foco.dice && t - foco.dice.t > 2.4) { foco.dice = null; pinta2(); } }
      }
      // Quién está cerca: primero se decide adónde va cada cual y luego nadie atraviesa a nadie
      const lim = Math.cos(13 / R), grupo = [], cerquita = []; let yo = null, suyo = null;
      if (foco && !['memoria', 'cama'].includes(foco.act.tipo)) { yo = { h: foco, peso: 6, ...donde({ ...foco }, t, true) }; grupo.push(yo); if (foco.con) { suyo = { h: foco.con, peso: 4, ...donde(foco.con, t, true) }; grupo.push(suyo); } }
      const NADA = i => { m4.makeScale(0, 0, 0); gente.ropa.setMatrixAt(i, m4); }, pinta = (i, h, w, m) => { q4.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); const b = m.anda ? Math.abs(Math.sin(t * 7 + h.s)) * .05 : 0, esc = mix(1.5, 1, suave(k * 1.5)); m4.compose(v1.copy(w.d).multiplyScalar(R + b + rel(w.d)), q4, v2.set(esc, esc, esc)); gente.ropa.setMatrixAt(i, m4); };
      hab.forEach((h, i) => {
        if (h.act.tipo === 'cama' || (foco && (h.p.semilla === foco.p.semilla || (foco.con && h.p.semilla === foco.con.p.semilla)))) return NADA(i);
        const { w, m } = donde(h, t, false); if (!foco || k <= .6 || w.d.dot(foco.f.d) <= lim) { h.cu = null; return pinta(i, h, w, m); }
        const c = h.cu && h.cu.foco === foco ? h.cu : null, [x, z] = c ? [c.x, c.z] : local(w.d), y = yo && foco.cu ? foco.cu : { x: 0, z: 0 }, delante = z > y.z && Math.abs(x - y.x) < .7;
        if (v1.copy(mover(foco.f, x, z)).multiplyScalar(R + .6).distanceTo(cam.position) <= 2.9 || delante || (foco.act.tipo === 'cama' && Math.hypot(x, z) < 4.4)) { h.cu = null; return NADA(i); }
        grupo.push({ h, i, w, m, peso: 1 });
      });
      if (grupo.length) fisica(grupo, dt);
      if (yo) { const { w: b, m } = yo, q = b.q.clone().multiply(giroY.setFromAxisAngle(EY, m.g)); v1.copy(b.d).multiplyScalar(R + .02 + rel(b.d)); if (!foco.ya) { foco.ya = true; pie.copy(v1); } foco.fig.position.copy(v1); foco.fig.quaternion.copy(q); pie.lerp(v1, .06); anima(foco.fig, foco.act.pose, m.anda, t, foco.s, m); if (foco.dice && t - foco.dice.t > 2.4) { foco.dice = null; pinta2(); } if (foco.gesto !== m.gesto || foco.hace !== m.amb) { foco.gesto = m.gesto; foco.hace = m.amb; pinta2(); } if (m.amb && !foco.fig.userData.reac) vida.salta(m.amb[4], foco.f, m.x, m.z, m.g, t, .3); if (m.gesto) vida.gesto(foco.f, m, t, 0); yoM = m; }
      if (suyo) { const { w, m } = suyo, c = foco.con; c.fig.position.copy(w.d).multiplyScalar(R + .02 + rel(w.d)); c.fig.quaternion.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); anima(c.fig, 'pie', m.anda, t, c.s, m); }
      if (foco && foco.bicho) vida.sigue(foco.bicho, foco.f, yoM ? yoM.x : 0, yoM ? yoM.z : 0, dt, t, foco.act.tipo === 'cama', saca);
      for (const q of grupo) if (q.i !== undefined) { cerquita.push([Math.hypot(q.h.cu.x, q.h.cu.z), q.h, q.w, q.m, q.i]); pinta(q.i, q.h, q.w, q.m); }
      cerquita.sort((a, b) => a[0] - b[0]); const vivas = new Set(); for (const [, h, w, m, i] of cerquita.slice(0, movil ? 9 : 18)) { let o = cercanas.get(h); if (!o) { o = figura(h.p); cercanas.set(h, o); } vivas.add(h); o.userData.p = h.p; o.position.copy(w.d).multiplyScalar(R + .02 + rel(w.d)); o.quaternion.copy(w.q).multiply(giroY.setFromAxisAngle(EY, m.g)); anima(o, h.act.pose, m.anda, t, h.s, m); if (m.amb) vida.salta(m.amb[4], foco.f, m.x, m.z, m.g, t, fr(h.s)); if (m.gesto && (m.lado < 0 || !vivas.has(h.enc.con))) vida.gesto(foco.f, m, t, fr(h.s)); m4.makeScale(0, 0, 0); gente.ropa.setMatrixAt(i, m4); } for (const [h, o] of cercanas) if (!vivas.has(h)) { quita(o); cercanas.delete(h); }
      gente.ropa.instanceMatrix.needsUpdate = true; for (const o of gira) { if (o.userData.llama) o.scale.set(1, .9 + Math.sin(t * 11) * .12, 1); else if (o.userData.humo) { const u = (t * .16 + o.userData.humo) % 1; o.position.set(1.15 + u * u * .7, 2.6 + u * 1.7, -1.9); o.scale.setScalar(.08 + Math.sin(u * Math.PI) * .2); } else if (o.userData.barco) o.rotation.z = Math.sin(t * 1.3) * .08; else o.rotation.z = t * .6; }
      if (!quieto) nubes.rotation.y = t * .004 % TAU; almas.rotation.set(.15, t * .02 % TAU, .3); camara(ahora); luz(); vida.acaba(); vida.anima(t, k, nocheA, cam); vida.tiempo(foco && foco.clima, foco && foco.f, t, k); const sx = W / H > 1.25 && op.lado ? W * .2 * (1 - suave(k * 2)) : 0; cam.near = k < .05 ? 8 : .1; cam.setViewOffset(W, H, -sx, 0, W, H);
      U.tMar.value = quieto ? 0 : t % 5000; NIE.t = U.tMar.value; esc3.updateMatrixWorld(); cam.updateMatrixWorld(); U.espejo.value = 0; if (foco && foco.agua && k > .7 && (optica.nivel > 1 || (optica.nivel && foco.f.mar)) && optica.refleja(esc3, cam, foco.agua, U, OCULTA)) U.espejo.value = 1; optica.pinta(esc3, cam, NIE); vigila(ahora);
      if (foco && !vuelo) { v1.copy(foco.fig.position).addScaledVector(foco.f.d, foco.act.tipo === 'cama' ? 1.15 : 1.42).project(cam); etiqueta.style.transform = `translate(-50%,-100%) translate(${clamp((v1.x + 1) / 2 * W, 120, W - 120)}px,${clamp((1 - v1.y) / 2 * H, 84, H - 20)}px)`; }
    }
    // ---- gestos
    let arrastra = null; const dedos = new Map(); let pin = 0;
    lienzo.addEventListener('pointerdown', e => { dedos.set(e.pointerId, e); lienzo.setPointerCapture(e.pointerId); arrastra = { x: e.clientX, y: e.clientY }; vel = 0; lienzo.style.cursor = 'grabbing'; });
    lienzo.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, e); if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pin) acerca(pin / d); pin = d; return; } const dx = e.clientX - arrastra.x, dy = e.clientY - arrastra.y; arrastra = { x: e.clientX, y: e.clientY }; if (vuelo) return; const s = foco ? .007 : .005 * zoomG; vel = -dx * s * .4; if (foco) yaw -= dx * s; else { ang -= dx * s; if (e.pointerType === 'mouse') incl = clamp(incl + dy * s, -1.2, 1.2); } });
    let baja = null; const cartel = document.createElement('p'); cartel.className = 'pista'; cartel.hidden = true; caja.append(cartel); const pista = () => { cartel.textContent = 'Toca a tu personita'; cartel.hidden = tocada; }; let tocada = false;
    lienzo.addEventListener('pointerdown', e => { baja = dedos.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    lienzo.addEventListener('pointerup', e => {
      if (!baja || !foco || vuelo || performance.now() - baja.t > 450 || Math.hypot(e.clientX - baja.x, e.clientY - baja.y) > 12) return; const b = lienzo.getBoundingClientRect(), X = e.clientX - b.left, Y2 = e.clientY - b.top, t = (Date.now() / 1000) % 1e6; let mejor = null, md = 1;
      const prueba = (o, alto, ancho, f) => { const d = v1.copy(o.position).normalize(), a = V().copy(o.position).project(cam), c = V().copy(o.position).addScaledVector(d, alto).project(cam); if (a.z > 1) return; const ax = (a.x + 1) / 2 * W, ay = (1 - a.y) / 2 * H, cx = (c.x + 1) / 2 * W, cy = (1 - c.y) / 2 * H, h = Math.max(24, Math.hypot(ax - cx, ay - cy)), q = Math.max(Math.abs(X - (ax + cx) / 2) / Math.max(24, h * ancho), Math.abs(Y2 - (ay + cy) / 2) / (h * .62)); if (q < md) { md = q; mejor = f; } };
      const yo = foco, lie = yo.act.tipo === 'cama'; prueba(yo.fig, lie ? .95 : 1.1, lie ? 1.1 : .42, () => toca(yo, t)); if (yo.con) prueba(yo.con.fig, 1.1, .4, () => toca(yo.con, t)); if (yo.bicho) prueba(yo.bicho.o, .5, .6, () => { yo.bicho.salto = t; g.Sonido && g.Sonido.bicho(yo.bicho.ms.tipo); });
      if (!mejor) for (const o of cercanas.values()) prueba(o, 1.1, .4, () => toca({ fig: o, p: o.userData.p, act: { pose: 'pie' } }, t)); if (mejor) { mejor(); tocada = true; cartel.hidden = true; }
    });
    const suelta = e => { dedos.delete(e.pointerId); pin = 0; if (!dedos.size) { arrastra = null; lienzo.style.cursor = 'grab'; } else { const q = [...dedos.values()][0]; arrastra = { x: q.clientX, y: q.clientY }; } }; lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta);
    function acerca(f) { if (foco) cerca = clamp(cerca * f, 2.6, 16); else zoomG = clamp(zoomG * f, .5, 1.25); }
    const mide = () => { const b = caja.getBoundingClientRect(); if (!b.width) return; W = b.width; H = b.height; ren.setSize(W, H, false); optica.tam(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(mide); ro.observe(caja); calidad(); let visible = true; const arranca = () => { if (!activo && visible && !document.hidden) { activo = true; requestAnimationFrame(cuadro); } };
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) arranca(); else activo = false; }); io.observe(caja); document.addEventListener('visibilitychange', () => document.hidden ? activo = false : arranca());
    // Terreno por franjas para no congelar la página
    const MOLDES = [...'xfmn'].map(q => () => C3.cuerpo(T, q, FINO)); let fila = 0; (function franja() { const fin = performance.now() + 24; for (; fila < TH && performance.now() < fin; fila++) { const la = ((fila + .5) / TH - .5) * Math.PI, y = Math.sin(la), c = Math.cos(la); for (let i = 0; i < TW; i++) { const lo = ((i + .5) / TW - .5) * TAU, x = Math.cos(lo) * c, z = Math.sin(lo) * c, o = (fila * TW + i) * 4, a = g.Planeta.alto(x, -y, z); datos[o] = 255 * (.5 + .5 * a / (Math.abs(a) + .12)); datos[o + 1] = 255 * clamp(.5 + g.Planeta.humedad(x, -y, z) / 1.2); datos[o + 2] = 255 * clamp(.5 + g.Planeta.nube(x, -y, z)); datos[o + 3] = 255; } } if (op.alCargar) op.alCargar(fila / TH); if (fila < TH) return setTimeout(franja, 0); tex.needsUpdate = true; if (MOLDES.length) { MOLDES.pop()(); return setTimeout(franja, 0); } construye(); puebla(); decora(op.vista.pob < 1000 ? ciudades[0] : null); listo = true; mide(); { const d = ciudades[0].f.d; ang = Math.atan2(d.x, d.z) - .25; } if (pendiente) { const q = pendiente; pendiente = null; enfoca(...q); } arranca(); })();
    return { enfoca, vuelve, acerca, actualiza(n) { Object.assign(op, n); if (listo) { if (foco) { suelta2(); alfombra(null); foco = null; vuelo = null; k = 0; etiqueta.hidden = true; caja.classList.remove('cerca'); } for (const o of cercanas.values()) quita(o); cercanas.clear(); construye(); puebla(); decora(op.vista.pob < 1000 ? ciudades[0] : null); } }, choques, estado: () => ({ calidad: PASOS[paso0], k, foco: foco && foco.act, listo }) };
  }
  g.Planeta3D = { crear };
})(window);
