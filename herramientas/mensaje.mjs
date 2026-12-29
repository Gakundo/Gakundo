// Entiende el mensaje con el que alguien pide ser habitante: «VIVO, chica, frenar», en cualquier orden y aunque falten partes
const llano = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const una = l => l.length === 1 ? l[0] : ''; // si se contradice, no se adivina
export function lee(texto) {
  let t = ' ' + llano(texto) + ' '; const g = [], b = [];
  if (/ no binari[oae] | nobinari[oae] | nb /.test(t)) { g.push('n'); t = t.replace(/ no binari[oae] | nobinari[oae] | nb /g, ' '); }
  if (/ (chica|mujer|femenin[oa]) /.test(t)) g.push('f'); if (/ (chico|hombre|masculin[oa]) /.test(t)) g.push('m');
  if (/ (llegar|llego) /.test(t)) b.push('millon'); if (/ (frenar|freno|salvar) /.test(t)) b.push('freno');
  // «VIVO» en mayúsculas vale siempre; en minúsculas, solo si el mensaje es corto («vivo en una casa muy grande» no cuenta)
  const sobra = t.replace(/ (vivo+|chic[ao]|mujer|hombre|femenin[oa]|masculin[oa]|llegar|llego|frenar|freno|salvar)(?= )/g, '').trim().split(' ').filter(Boolean).length;
  return { vivo: / vivo+ /.test(t) && (/VIVO/.test(String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || sobra <= 2), g: una(g), b: una(b) };
}
// Apunta o completa: lo que ya estaba elegido no cambia nunca. Devuelve true si algo es nuevo
export function apunta(lista, s, { g, b }, dia) {
  let x = lista.find(y => y.s === s), nuevo = !x; if (!x) lista.push(x = { s, dia });
  if (g && !x.g) { x.g = g; nuevo = true; } if (b && !x.b) { x.b = b; nuevo = true; } return nuevo;
}
