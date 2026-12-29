// Primer envío real, solo a la cuenta personal del dueño. Los registros son públicos: solo cantidades.
import { contesta } from './contesta.mjs'; await contesta({ solo: JSON.parse((await import('node:fs')).readFileSync(new URL('./nombres.json', import.meta.url)))[0].s });
