// Censo de cada hora: lee los seguidores y vuelve a generar la página. Solo escribe si encendido.txt dice «si».
// Las reglas del planeta llegan cifradas en el secreto PLANETA_MOTOR. Los registros son públicos: nunca se muestra su contenido.
import fs from 'node:fs'; import path from 'node:path'; import { gunzipSync } from 'node:zlib'; import { spawnSync } from 'node:child_process';
import { seguidores } from './seguidores.mjs'; import '../publico/motor.js';
const motor$ = globalThis.Motor.semillaUsuario;
const raiz = path.resolve(import.meta.dirname, '..'), en = p => path.join(raiz, p), HIST = en('herramientas/historial.json');
const encendido = /^s[ií]/i.test(fs.readFileSync(en('herramientas/encendido.txt'), 'utf8').trim()), prueba = process.argv.indexOf('--prueba');
const corta = t => { console.error(t); process.exit(1); };
const n = prueba > 0 ? +process.argv[prueba + 1] : await seguidores().catch(e => corta(e.message));
console.log('Seguidores: ' + n);
const caja = (process.env.PLANETA_MOTOR || '').replace(/\s+/g, ''); console.log('Motor guardado: ' + (caja ? 'sí' : 'no'));
let motor = null; if (caja) try { motor = JSON.parse(gunzipSync(Buffer.from(caja, 'base64'))); console.log('Motor legible: sí'); } catch { corta('El secreto PLANETA_MOTOR está incompleto. Hay que volver a pegarlo entero.'); }
if (!encendido && prueba < 0) { console.log('Apagado: la página no cambia.'); process.exit(0); }
if (!motor) corta('Falta el secreto PLANETA_MOTOR.');
if (!Number.isInteger(n) || n < 0) corta('Número de seguidores no válido.');
const hist = fs.existsSync(HIST) ? JSON.parse(fs.readFileSync(HIST)) : [], E = motor.estado, hoy = new Intl.DateTimeFormat('en-CA', { timeZone: E.config.tz }).format(new Date()), ult = hist.filter(h => h.fecha < hoy).pop();
if (n >= 1e6) corta('¡El millón! Este paso se hace a mano.');
if (ult && ult.pob >= 50 && n < ult.pob / 2) corta('La cifra ha caído más de la mitad en un día. No cambio nada hasta que alguien lo revise.');
const nuevo = [...hist.filter(h => h.fecha !== hoy), { fecha: hoy, pob: n }].sort((a, b) => a.fecha < b.fecha ? -1 : 1);
E.historial = nuevo; E.config.pob = n; E.config.inicio = nuevo[0].fecha; 
// Recogida de los VIVO que llegan por mensaje: solo si vivos.txt dice «si»
if (prueba < 0 && /^s[ií]/i.test(fs.readFileSync(en('herramientas/vivos.txt'), 'utf8').trim())) try { const { recoge } = await import('./recoge.mjs'), F = en('herramientas/nombres.json'), l = JSON.parse(fs.readFileSync(F)), q = await recoge(l, hoy); console.log(`Mensajes: ${q.personas} personas, ${q.vivos} con VIVO, ${q.nuevos} novedades`); if (q.nuevos) fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n'); } catch (e) { console.log('Mensajes: no se han podido leer esta vez.'); }
// Nombres añadidos después: solo semillas (el mismo cálculo que hace la página), nunca usuarios en claro
const ya = new Map(E.censo.map(x => [motor$(x.u), x])); for (const x of JSON.parse(fs.readFileSync(en('herramientas/nombres.json')))) if (ya.has(x.s)) { if (x.g) ya.get(x.s).g = x.g; if (x.b) ya.get(x.s).b = x.b; } else { E.censo.push({ u: x.s, n: Math.max(0, ...E.censo.map(y => y.n)) + 1, ts: Date.parse(x.dia + 'T12:00:00Z'), ...(x.g ? { g: x.g } : {}), ...(x.b ? { b: x.b } : {}) }); ya.set(x.s, E.censo[E.censo.length - 1]); }
E.censo = E.censo.filter(x => x.n <= n); console.log('Con nombre: ' + E.censo.length);
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || '/tmp', 'planeta-')), dir = path.join(tmp, 'motor'); fs.mkdirSync(dir); fs.symlinkSync(en('publico'), path.join(tmp, 'publico'));
fs.writeFileSync(path.join(dir, 'mundo.js'), motor.mundo); fs.writeFileSync(path.join(dir, 'publica.js'), motor.publica); fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(E));
// La profecía elegida se carga antes que las reglas, para que cuente en el reparto
const ban = globalThis.Motor.escribirBandos(E.censo.map(x => ({ s: motor$(x.u), b: x.b }))), pre = path.join(dir, 'antes.cjs'); fs.writeFileSync(pre, `require('../publico/motor.js');globalThis.Motor.leerBandos(${JSON.stringify(ban)})`);
const r = spawnSync(process.execPath, ['-r', pre, path.join(dir, 'publica.js'), path.join(dir, 'estado.json')], { encoding: 'utf8', maxBuffer: 2 ** 26, env: { PATH: process.env.PATH } }); fs.rmSync(tmp, { recursive: true });
if (r.status !== 0 || !r.stdout.includes('window.PLANETA=') || !r.stdout.trimEnd().endsWith('</html>')) corta('No se ha podido generar la página. La anterior sigue en su sitio.');
const salida = prueba > 0 ? process.argv[prueba + 2] : en('index.html'); fs.writeFileSync(salida, r.stdout.replace('window.PLANETA={', () => 'window.PLANETA={"ban":' + JSON.stringify(ban) + ',')); if (prueba < 0) fs.writeFileSync(HIST, JSON.stringify(nuevo) + '\n');
console.log('Página preparada: ' + n + ' habitantes, día ' + hoy);
