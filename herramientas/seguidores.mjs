// Lee el número de seguidores de la cuenta con la API oficial de Instagram. Solo lectura.
// Los registros de este proyecto son públicos: aquí no se escribe nunca la clave ni identificadores.
const CUENTA = 'habitanteuno', clave = (process.env.INSTAGRAM_TOKEN || '').trim();
const limpia = t => String(t).split(clave || '\0').join('***').replace(/EAA\w+|IG[A-Z]{2}\w{20,}/g, '***').replace(/\d{8,}/g, '#');
export async function pide(base, ruta, datos = {}, llave = clave, method = 'GET') {
  const u = new URL(base + ruta); for (const [k, v] of Object.entries(datos)) u.searchParams.set(k, v);
  try { const r = await fetch(u, { method, headers: { Authorization: 'Bearer ' + llave }, signal: AbortSignal.timeout(20000) }), j = await r.json(); return j.error ? { error: `${r.status} (${j.error.code}) ${limpia(j.error.message)}` } : j; } catch (e) { return { error: limpia(e.message) }; }
}
export const seguidores = async () => (await cuenta()).n;
// Encuentra la cuenta con la clave: { base, id, n }
export async function cuenta() {
  if (!clave) throw new Error('No hay clave guardada con el nombre INSTAGRAM_TOKEN');
  const avisos = [], vale = o => o && o.username === CUENTA && Number.isInteger(o.followers_count) ? o.followers_count : null;
  if (clave.startsWith('IG')) { const r = await pide('https://graph.instagram.com', '/me', { fields: 'username,followers_count' }); if (vale(r) !== null) return { base: 'https://graph.instagram.com', id: 'me', n: r.followers_count }; avisos.push('Instagram: ' + (r.error || 'otra cuenta')); }
  const F = 'https://graph.facebook.com', ids = new Set();
  const d = await pide(F, '/debug_token', { input_token: clave });
  if (d.error) avisos.push('permisos: ' + d.error); else { avisos.push('permisos: ' + (d.data.scopes || []).join(', ') + ' | válida: ' + d.data.is_valid); for (const g of d.data.granular_scopes || []) if (g.scope.startsWith('instagram')) for (const i of g.target_ids || []) ids.add(i); }
  for (const [ruta, campos] of [['/me', 'id'], ['/me/accounts', 'instagram_business_account'], ['/me/assigned_instagram_accounts', 'id'], ['/me/instagram_accounts', 'id']]) {
    const r = await pide(F, ruta, { fields: campos }); if (r.error) { avisos.push(ruta + ': ' + r.error); continue; } if (r.id) ids.add(r.id); for (const x of r.data || []) ids.add(x.instagram_business_account ? x.instagram_business_account.id : x.id);
  }
  for (const id of ids) { const r = await pide(F, '/' + id, { fields: 'username,followers_count' }); if (vale(r) !== null) return { base: F, id, n: r.followers_count, otros: [...ids].filter(i => i !== id) }; avisos.push('cuenta: ' + (r.error || 'es otra')); }
  throw new Error('No he podido leer los seguidores.\n- ' + avisos.join('\n- '));
}
if (import.meta.url === 'file://' + process.argv[1]) seguidores().then(n => console.log('Seguidores: ' + n), e => { console.error(e.message); process.exit(1); });
