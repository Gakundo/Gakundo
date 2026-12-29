// node herramientas/apunta.mjs usuario ["VIVO, chica, frenar"]  → añade o completa a alguien en el censo guardando solo su semilla
import fs from 'node:fs'; import '../publico/motor.js'; import { lee, apunta } from './mensaje.mjs';
const M = globalThis.Motor, F = new URL('./nombres.json', import.meta.url), l = JSON.parse(fs.readFileSync(F)), u = M.norm(process.argv[2]);
if (!M.valido(u)) { console.error('Usuario no válido'); process.exit(1); }
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()), nuevo = apunta(l, M.semillaUsuario(u), lee(process.argv[3]), hoy);
if (nuevo) fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n'); console.log((nuevo ? 'Apuntado' : 'Sin cambios') + '. Total: ' + l.length);
