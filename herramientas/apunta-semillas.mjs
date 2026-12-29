// PERSONAS="semilla:aspecto:bando semilla::" FUERA="semilla semilla" node herramientas/apunta-semillas.mjs
// Apunta a varias personas a la vez desde el censo lanzado a mano. Los registros son públicos: aquí solo llegan semillas, nunca usuarios.
import fs from 'node:fs'; import { apunta } from './mensaje.mjs';
const F = new URL('./nombres.json', import.meta.url), l = JSON.parse(fs.readFileSync(F)), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
// PERSONAS: comprobado que siguen la cuenta (entran o vuelven). FUERA: comprobado que no la siguen (dejan de contar y no vuelven solos).
const FF = new URL('./fuera.json', import.meta.url), antes = JSON.parse(fs.readFileSync(FF)), fuera = new Set(antes), saca = (process.env.FUERA || '').trim().split(/\s+/).filter(Boolean);
if (saca.some(x => !/^\d{1,16}$/.test(x) || !Number.isSafeInteger(+x))) { console.error('Hay un código mal escrito: no se cambia nada'); process.exit(1); }
let nuevos = 0;
for (const p of (process.env.PERSONAS || '').trim().split(/\s+/).filter(Boolean)) {
  const m = /^(\d{1,16}):([mfn]?):(millon|freno|)$/.exec(p); if (!m || !Number.isSafeInteger(+m[1])) { console.error('Hay una persona mal escrita: no se apunta a nadie'); process.exit(1); }
  if (apunta(l, +m[1], { g: m[2], b: m[3] }, hoy)) nuevos++; fuera.delete(+m[1]);
}
for (const x of saca) fuera.add(+x);
if (JSON.stringify([...fuera]) !== JSON.stringify(antes)) fs.writeFileSync(FF, JSON.stringify([...fuera]) + '\n');
if (nuevos) fs.writeFileSync(F, '[\n' + l.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(`Apuntados o completados: ${nuevos}. Total: ${l.length}. Fuera: ${fuera.size}`);
