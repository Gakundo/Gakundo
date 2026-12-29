// node herramientas/apunta.mjs usuario [AAAA-MM-DD]  → añade a alguien al censo guardando solo su semilla
import fs from 'node:fs'; import '../publico/motor.js';
const M = globalThis.Motor, F = new URL('./nombres.json', import.meta.url), l = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : [], u = M.norm(process.argv[2]);
if (!M.valido(u)) { console.error('Usuario no válido'); process.exit(1); }
const s = M.semillaUsuario(u), dia = process.argv[3] || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
if (l.some(x => x.s === s)) console.log('Ya estaba'); else { l.push({ s, dia }); fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n'); console.log('Apuntado. Total: ' + l.length); }
