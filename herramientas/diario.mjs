// Censo de cada hora: cuenta a quienes han mandado VIVO (nombres.json) y vuelve a generar la página. Solo escribe si encendido.txt dice «si».
// Las reglas del planeta llegan cifradas en el secreto PLANETA_MOTOR. Los registros son públicos: nunca se muestra su contenido.
import fs from 'node:fs'; import path from 'node:path'; import { gunzipSync } from 'node:zlib'; import { spawnSync } from 'node:child_process';
import '../publico/motor.js';
const motor$ = globalThis.Motor.semillaUsuario;
const raiz = path.resolve(import.meta.dirname, '..'), en = p => path.join(raiz, p), HIST = en('herramientas/historial.json');
const encendido = /^s[ií]/i.test(fs.readFileSync(en('herramientas/encendido.txt'), 'utf8').trim()), prueba = process.argv.indexOf('--prueba');
const corta = t => { console.error(t); process.exit(1); };
// Prueba: node herramientas/diario.mjs --prueba salida.html [otra-lista.json]
const LISTA = prueba > 0 && process.argv[prueba + 2] ? path.resolve(process.argv[prueba + 2]) : en('herramientas/nombres.json');
const caja = (process.env.PLANETA_MOTOR || '').replace(/\s+/g, ''); console.log('Motor guardado: ' + (caja ? 'sí' : 'no'));
let motor = null; if (caja) try { motor = JSON.parse(gunzipSync(Buffer.from(caja, 'base64'))); console.log('Motor legible: sí'); } catch { corta('El secreto PLANETA_MOTOR está incompleto. Hay que volver a pegarlo entero.'); }
if (!encendido && prueba < 0) { console.log('Apagado: la página no cambia.'); process.exit(0); }
if (!motor) corta('Falta el secreto PLANETA_MOTOR.');
const E = motor.estado, dia = t => new Intl.DateTimeFormat('en-CA', { timeZone: E.config.tz }).format(new Date(t)), hoy = dia(Date.now());
// Recogida de los VIVO que llegan por mensaje: solo si vivos.txt dice «si»
if (prueba < 0 && /^s[ií]/i.test(fs.readFileSync(en('herramientas/vivos.txt'), 'utf8').trim())) try { const { recoge } = await import('./recoge.mjs'), F = en('herramientas/nombres.json'), l = JSON.parse(fs.readFileSync(F)), q = await recoge(l, hoy); console.log(`Mensajes: ${q.personas} personas, ${q.vivos} con VIVO, ${q.nuevos} novedades`); if (q.nuevos) fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n'); } catch (e) { console.log('Mensajes: no se han podido leer esta vez.'); }
// Solo cuenta quien ha mandado VIVO. La lista guarda semillas (el mismo cálculo que hace la página), nunca usuarios en claro
const antes = new Map(E.censo.map(x => [motor$(x.u), x]));
// fuera.json: escribieron VIVO pero no siguen la cuenta. Conservan su sitio y sus elecciones en la lista, pero no cuentan ni salen
const fuera = new Set(JSON.parse(fs.readFileSync(en('herramientas/fuera.json')))), lista = JSON.parse(fs.readFileSync(LISTA)).filter(x => !fuera.has(x.s)), primero = lista.map(x => x.dia).filter(Boolean).sort()[0] || '2026-12-29'; // sin fecha: estaba desde el primer día
E.censo = lista.map(x => { const v = antes.get(x.s) || {}, g = x.g || v.g, b = x.b || v.b, ts = Date.parse((x.dia || primero) + 'T12:00:00Z'); return { u: x.s, v: v.n || 1e9, ts, ...(g ? { g } : {}), ...(b ? { b } : {}) }; })
  .sort((x, y) => (y.v === 1) - (x.v === 1) || x.ts - y.ts).map(({ v, ...x }, i) => ({ ...x, n: i + 1 }));
const n = E.censo.length; if (!n) corta('La lista de habitantes está vacía. No cambio nada.'); if (n >= 1e6) corta('¡El millón! Este paso se hace a mano.');
// El historial sale de la propia lista: cuántos había al acabar cada día
const llegadas = E.censo.map(x => dia(x.ts)), nuevo = [...new Set([...llegadas, hoy])].sort().map(f => ({ fecha: f, pob: llegadas.filter(d => d <= f).length }));
E.historial = nuevo; E.config.pob = n; E.config.inicio = nuevo[0].fecha;
const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || '/tmp', 'planeta-')), dir = path.join(tmp, 'motor'); fs.mkdirSync(dir); fs.symlinkSync(en('publico'), path.join(tmp, 'publico'));
fs.writeFileSync(path.join(dir, 'mundo.js'), motor.mundo); fs.writeFileSync(path.join(dir, 'publica.js'), motor.publica); fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(E));
// La profecía elegida se carga antes que las reglas, para que cuente en el reparto
const ban = globalThis.Motor.escribirBandos(E.censo.map(x => ({ s: motor$(x.u), b: x.b }))), pre = path.join(dir, 'antes.cjs'); fs.writeFileSync(pre, `require('../publico/motor.js');globalThis.Motor.leerBandos(${JSON.stringify(ban)})`);
const r = spawnSync(process.execPath, ['-r', pre, path.join(dir, 'publica.js'), path.join(dir, 'estado.json')], { encoding: 'utf8', maxBuffer: 2 ** 26, env: { PATH: process.env.PATH } }); fs.rmSync(tmp, { recursive: true });
if (r.status !== 0 || !r.stdout.includes('window.PLANETA=') || !r.stdout.trimEnd().endsWith('</html>')) corta('No se ha podido generar la página. La anterior sigue en su sitio.');
const salida = prueba > 0 ? process.argv[prueba + 1] : en('index.html'); fs.writeFileSync(salida, r.stdout.replace('window.PLANETA={', () => 'window.PLANETA={"ban":' + JSON.stringify(ban) + ',')); if (prueba < 0) fs.writeFileSync(HIST, JSON.stringify(nuevo) + '\n');
console.log('Página preparada: ' + n + ' habitantes, día ' + hoy);
