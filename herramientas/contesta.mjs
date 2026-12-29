// Contesta a quien ha escrito VIVO y sigue sin respuesta. Solo si respuestas.txt dice «si».
// Los registros son públicos: solo cantidades. Lo que no es un VIVO claro se deja para una persona.
import fs from 'node:fs'; import '../publico/motor.js'; import { cuenta, pide } from './seguidores.mjs'; import { lee } from './mensaje.mjs';
const M = globalThis.Motor, YO = 'habitanteuno', WEB = 'planetavacio-es.github.io', DIA = 864e5, abre = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const HOLA = ['¡Te damos la bienvenida al planeta! 🪐 Tu personita ya está por ahí. Búscala: ', 'Una luz nueva se ha encendido en la aldea. Es la tuya. ✨ Ve a verla: ', '¡Ya eres habitante! 🏡 Mira a qué te dedicas y qué estás haciendo ahora mismo: ', 'El censo te ha encontrado. 👀 Ya tienes trabajo, manías y hasta un sueño: ', 'Han llamado a la puerta del planeta y eras tú. 🚪 Pasa: ', 'Tu personita acaba de llegar y ya anda haciendo de las suyas. 😄 Búscala: ', 'Hay alguien nuevo en la aldea y se llama como tú. 🪐 Compruébalo: ', '¡Llegas a tiempo! Al millón pasa algo, pero todavía queda. 😏 Mientras tanto, esta es tu vida aquí: '];
const SEXO = { m: 'Chico', f: 'Chica', n: 'Persona no binaria' }, BANDO = { millon: 'quiere llegar al millón', freno: 'quiere frenarlo antes' };
const deMi = m => M.norm(m.from && m.from.username) === YO;
// Decide la respuesta para una conversación (mensajes del más nuevo al más antiguo). Devuelve { s, para, texto } o el motivo para no contestar
export function decide(mensajes, lista, fuera, ahora, azar = Math.random) {
  const k = mensajes.findIndex(deMi), nuevos = k < 0 ? mensajes : mensajes.slice(0, k); if (!nuevos.length) return 'contestada';
  const u = M.norm(nuevos[0].from && nuevos[0].from.username); if (!u || !M.valido(u)) return 'sin usuario';
  if (ahora - Date.parse(nuevos[0].created_time) > DIA * .98) return 'más de un día'; // Instagram solo deja contestar durante 24 horas
  const q = nuevos.map(m => lee(m.message)).filter(x => x.vivo); if (!q.length) return 'para una persona';
  if (nuevos.some(m => !m.message) || nuevos.map(m => m.message).join(' ').split(/\s+/).length > 25) return 'para una persona';
  const s = M.semillaUsuario(u), x = lista.find(y => y.s === s); if (fuera.includes(s)) return 'para una persona'; if (!x) return 'sin apuntar';
  const saludada = mensajes.some(m => deMi(m) && (HOLA.some(h => (m.message || '').includes(h.slice(0, 25))) || /Elección guardada|Ya estás en el censo/.test(m.message || ''))), g = q.map(y => y.g).find(Boolean), b = q.map(y => y.b).find(Boolean);
  let texto;
  if (!saludada) texto = HOLA[Math.floor(azar() * HOLA.length)] + WEB + (x.g && x.b ? '' : '\n\nPuedes elegir cómo es tu personita, pero solo una vez.') + '\n\nRecuerda seguir la cuenta: hace falta para quedarte en el planeta.';
  else if ((g && g !== x.g) || (b && b !== x.b)) texto = 'Tu elección ya estaba hecha, y solo se puede elegir una vez. 🪐 Aquí sigue tu personita: ' + WEB;
  else if (g || b) texto = '¡Elección guardada! 🪐 ' + (x.g ? SEXO[x.g] + (x.b ? ', y del bando que ' + BANDO[x.b] : '') : 'Tu bando ' + BANDO[x.b]) + '. Ya se ve así en el planeta: ' + WEB;
  else texto = '¡Ya estabas dentro! 🪐 Aquí tienes a tu personita: ' + WEB;
  return { s, para: nuevos[0].from.id, texto };
}
// Si la web todavía no se ha actualizado, no se le dice que ya puede verse
const ESPERA = '¡Hemos recibido tu VIVO! 🪐 Ya estás en el censo. Tu personita aparecerá en la próxima actualización de ' + WEB, pronto = t => ESPERA + '.' + (t.includes('\n\n') ? t.slice(t.indexOf('\n\n')) : '');
const pausa = t => new Promise(r => setTimeout(r, t)), CAMPOS = 'messages.limit(20){from,message,created_time}';
// ¿Sale ya en la web? Compara códigos, no nombres
async function enLaWeb() { try { const t = await (await fetch('https://' + WEB + '/?' + Date.now(), { signal: AbortSignal.timeout(20000) })).text(), c = /"censo":"([^"]*)"/.exec(t); return new Set((c ? c[1] : '').split(' ').map(x => x.split(',')[0])); } catch { return new Set(); } }
export { pronto };
export async function contesta({ seco = false, solo = 0, espera = 0 } = {}) {
  const c = await cuenta(), lista = abre('./nombres.json'), fuera = abre('./fuera.json'), r = await pide(c.base, `/${c.id}/conversations`, { platform: 'instagram', fields: 'id,' + CAMPOS, limit: 25 }); if (r.error) throw new Error(r.error);
  const cuentaDe = {}, suma = t => cuentaDe[t] = (cuentaDe[t] || 0) + 1, pend = [];
  for (const v of r.data || []) { const d = decide((v.messages && v.messages.data) || [], lista, fuera, Date.now()); if (typeof d === 'string') suma(d); else if (solo && d.s !== solo) suma('no toca ahora'); else pend.push({ ...d, id: v.id }); }
  let web = await enLaWeb(); const hasta = Date.now() + espera; while (pend.some(p => !web.has(p.s.toString(36))) && Date.now() < hasta) { await pausa(15000); web = await enLaWeb(); }
  console.log(`En la web: ${web.size}. Por contestar: ${pend.length}`);
  for (const p of pend.slice(0, 20)) {
    const sale = web.has(p.s.toString(36)); if (!sale) suma('aún no sale en la web'); if (seco) { suma('se contestaría'); continue; }
    const v = await pide(c.base, '/' + p.id, { fields: CAMPOS }), otra = v.error ? v.error : decide((v.messages && v.messages.data) || [], lista, fuera, Date.now()); if (typeof otra === 'string') { suma(v.error ? 'fallo: ' + v.error : otra); continue; } // justo antes: ¿sigue sin respuesta?
    const e = await pide(c.base, `/${c.id}/messages`, { recipient: JSON.stringify({ id: p.para }), message: JSON.stringify({ text: sale ? p.texto : pronto(p.texto) }) }, undefined, 'POST'); suma(e.error ? 'fallo: ' + e.error : 'enviadas'); if (e.error) break; await pausa(1500);
  }
  console.log('Conversaciones: ' + JSON.stringify(cuentaDe));
}
if (import.meta.url === 'file://' + process.argv[1]) { if (!/^s[ií]/i.test(fs.readFileSync(new URL('./respuestas.txt', import.meta.url), 'utf8').trim())) console.log('Respuestas apagadas.'); else await contesta({ espera: 24e4 }).catch(e => { console.error('No he podido contestar: ' + e.message); process.exit(1); }); }
