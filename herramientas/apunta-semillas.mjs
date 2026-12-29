// PERSONAS="semilla:aspecto:bando semilla::" node herramientas/apunta-semillas.mjs
// Apunta a varias personas a la vez desde el censo lanzado a mano. Los registros son públicos: aquí solo llegan semillas, nunca usuarios.
import fs from 'node:fs'; import { apunta } from './mensaje.mjs';
const F = new URL('./nombres.json', import.meta.url), l = JSON.parse(fs.readFileSync(F)), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
let nuevos = 0;
for (const p of (process.env.PERSONAS || '').trim().split(/\s+/).filter(Boolean)) {
  const m = /^(\d{1,16}):([mfn]?):(millon|freno|)$/.exec(p); if (!m || !Number.isSafeInteger(+m[1])) { console.error('Hay una persona mal escrita: no se apunta a nadie'); process.exit(1); }
  if (apunta(l, +m[1], { g: m[2], b: m[3] }, hoy)) nuevos++;
}
if (nuevos) fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(`Apuntados o completados: ${nuevos}. Total: ${l.length}`);
