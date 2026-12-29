// Lee los mensajes que llegan a la cuenta y apunta a quien escribe VIVO. No contesta a nadie.
// Los registros son públicos: devuelve cantidades; en la lista solo entran semillas, nunca usuarios ni textos.
import '../publico/motor.js'; import { cuenta, pide } from './seguidores.mjs'; import { lee, apunta } from './mensaje.mjs';
const M = globalThis.Motor, YO = 'habitanteuno';
export function procesa(conversaciones, lista, hoy) {
  const gente = new Set(), vivos = new Set(); let nuevos = 0;
  for (const c of conversaciones) for (const m of [...((c.messages && c.messages.data) || [])].reverse()) { // de más antiguo a más nuevo: vale la primera elección
    const u = M.norm(m.from && m.from.username); if (!u || u === YO || !M.valido(u)) continue; gente.add(u);
    const q = lee(m.message); if (!q.vivo) continue; vivos.add(u); if (apunta(lista, M.semillaUsuario(u), q, hoy)) nuevos++;
  }
  return { personas: gente.size, vivos: vivos.size, nuevos };
}
export async function recoge(lista, hoy) {
  const c = await cuenta(), todas = []; let datos = { platform: 'instagram', fields: 'updated_time,messages.limit(20){from,message}', limit: 25 };
  for (let k = 0; k < 20; k++) { const r = await pide(c.base, `/${c.id}/conversations`, datos); if (r.error) { if (!k) throw new Error(r.error); break; } todas.push(...(r.data || [])); const sig = r.paging && r.paging.next && r.paging.cursors && r.paging.cursors.after; if (!sig) break; datos = { ...datos, after: sig }; }
  return procesa(todas, lista, hoy);
}
