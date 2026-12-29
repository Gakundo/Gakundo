// Prueba de solo lectura. Los registros son públicos: solo cantidades, nunca nombres, textos ni identificadores.
import { cuenta, pide } from './seguidores.mjs'; import { recoge } from './recoge.mjs';
const c = await cuenta(); console.log('Seguidores: ' + c.n);
const q = await recoge([], '2026-01-01'); console.log(`Personas con usuario legible: ${q.personas}. Con VIVO: ${q.vivos}. Se apuntarían: ${q.nuevos}`);
const r = await pide(c.base, `/${c.id}/conversations`, { platform: 'instagram', fields: 'participants', limit: 5 }), otros = (r.data || []).flatMap(k => k.participants ? k.participants.data : []).filter(x => x.username !== 'habitanteuno');
for (const f of ['is_user_follow_business', 'username', 'name']) { let si = 0, ver = 0; const mal = new Set(); for (const x of otros) { const p = await pide(c.base, '/' + x.id, { fields: f }); if (p.error) mal.add(p.error); else { si++; if (p[f] !== undefined) ver++; } } console.log(`Campo ${f}: responden ${si} de ${otros.length}, con dato ${ver}. ${[...mal].join(' | ')}`); }
