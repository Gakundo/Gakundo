// Prueba de solo lectura: ¿se pueden leer los mensajes y saber quién sigue la cuenta?
// Los registros son públicos: aquí solo se escriben cantidades, nunca nombres, textos ni identificadores.
import { cuenta, pide } from './seguidores.mjs';
const c = await cuenta(), quien = [c.id, 'me', ...(c.otros || [])], campos = 'id,updated_time,participants,messages.limit(20){from,message}';
console.log('Seguidores: ' + c.n);
let bien = null, ruta = 0;
for (const id of quien) { ruta++; const r = await pide(c.base, `/${id}/conversations`, { platform: 'instagram', fields: campos, limit: 25 }); console.log(`Vía ${ruta}: ` + (r.error ? 'no: ' + r.error : 'sí, conversaciones: ' + (r.data || []).length)); if (!r.error && (r.data || []).length) { bien = r; break; } }
if (bien) {
  const esVivo = t => /(^|[^\p{L}])vivo([^\p{L}]|$)/iu.test(t || ''); let textos = 0, vivos = new Set(), gente = new Set();
  for (const k of bien.data) for (const m of (k.messages && k.messages.data) || []) { if (m.message) textos++; if (m.from && m.from.username !== 'habitanteuno') { gente.add(m.from.id); if (esVivo(m.message)) vivos.add(m.from.id); } }
  console.log(`Personas que han escrito: ${gente.size}. Mensajes con texto legible: ${textos}. Personas con VIVO: ${vivos.size}`);
  let n = 0, sigue = 0, nombre = 0; const fallos = new Set();
  for (const id of gente) { n++; const p = await pide(c.base, '/' + id, { fields: 'username,is_user_follow_business' }); if (p.error) { fallos.add(p.error); continue; } if (p.username) nombre++; if (p.is_user_follow_business === true) sigue++; }
  console.log(`Consultadas: ${n}. Con usuario: ${nombre}. Confirmadas como seguidoras: ${sigue}` + (fallos.size ? '\nFallos: ' + [...fallos].join(' | ') : ''));
}
