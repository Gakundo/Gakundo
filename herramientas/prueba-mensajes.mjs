// Prueba de solo lectura. Los registros son públicos: solo cantidades, nunca nombres, textos, claves ni identificadores.
import { cuenta, pide } from './seguidores.mjs';
const c = await cuenta(), F = 'https://graph.facebook.com';
const r = await pide(c.base, `/${c.id}/conversations`, { platform: 'instagram', fields: 'updated_time,participants', limit: 25 }), otros = (r.data || []).flatMap(k => k.participants ? k.participants.data : []).filter(x => x.username !== 'habitanteuno');
console.log('Conversaciones: ' + (r.data || []).length + (r.error ? ' ' + r.error : ''));
const a = await pide(F, '/me/accounts', { fields: 'id,access_token,instagram_business_account' }); console.log('Páginas: ' + (a.error || a.data.length));
const pag = (a.data || []).find(x => x.instagram_business_account && x.instagram_business_account.id === c.id); console.log('Página de la cuenta: ' + !!pag + ', con llave propia: ' + !!(pag && pag.access_token));
const prueba = async (t, llave) => { let ok = 0, sigue = 0; const mal = new Set(); for (const x of otros) { const p = await pide(F, '/' + x.id, { fields: 'is_user_follow_business' }, llave); if (p.error) mal.add(p.error); else { ok++; if (p.is_user_follow_business) sigue++; } } console.log(`${t}: responden ${ok} de ${otros.length}, siguen ${sigue}. ${[...mal].join(' | ')}`); };
await prueba('Llave general');
if (pag && pag.access_token) { await prueba('Llave de la página', pag.access_token); const s = await pide(F, `/${pag.id}/subscribed_apps`, {}, pag.access_token); console.log('Avisos de mensajes: ' + (s.error || JSON.stringify((s.data || []).map(x => x.subscribed_fields || [])))); }
const d = await pide(F, '/debug_token', { input_token: (process.env.INSTAGRAM_TOKEN || '').trim() }); console.log('Permisos: ' + (d.error || d.data.scopes.join(', ')));
