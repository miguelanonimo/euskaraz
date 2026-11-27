// Palabras y grupos de ejercicios que más se fallan EN CONJUNTO.
// Uso:  node scripts/informe-palabras.mjs [minimo-de-intentos]   (por defecto 5)
//
// Lee el progreso (euskaraz_progreso.data.srs) de todas las cuentas con la clave
// de servicio y suma aciertos y fallos por clave. No imprime ni usa ningún
// user_id: solo totales. Con pocas cuentas, el mínimo evita sacar conclusiones
// de una sola persona (por defecto, 5 intentos entre todas).
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const URL_BASE = 'https://jdijrqkzhohpzdwlsyvg.supabase.co';
const ENV = path.join(os.homedir(), '.config', 'euskaraz', 'supabase.env');
const env = Object.fromEntries((await readFile(ENV, 'utf8')).split('\n')
  .filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
if (!env.SUPABASE_SECRET) { console.error('Falta SUPABASE_SECRET en ' + ENV); process.exit(1); }
const minimo = Number(process.argv[2]) || 5;

const r = await fetch(URL_BASE + '/rest/v1/euskaraz_progreso?select=data', { headers: { apikey: env.SUPABASE_SECRET, Authorization: 'Bearer ' + env.SUPABASE_SECRET } });
if (!r.ok) { console.error('Error ' + r.status + ': ' + (await r.text()).slice(0, 200)); process.exit(1); }
const filas = await r.json();

const tot = new Map();
let cuentasConDatos = 0;
for (const { data } of filas) {
  const srs = data && data.srs;
  if (!srs || !Object.keys(srs).length) continue;
  cuentasConDatos++;
  for (const [k, f] of Object.entries(srs)) {
    const t = tot.get(k) || { a: 0, f: 0 };
    t.a += f.aciertos || 0; t.f += f.fallos || 0; tot.set(k, t);
  }
}
console.log(`Cuentas con progreso: ${cuentasConDatos} de ${filas.length}`);
const lista = (prefijo) => [...tot].filter(([k]) => k.startsWith(prefijo))
  .map(([k, t]) => ({ k: k.slice(2), n: t.a + t.f, f: t.f, p: t.f / (t.a + t.f) }))
  .filter((x) => x.n >= minimo).sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 20);
const pinta = (titulo, xs) => {
  console.log('\n' + titulo + ` (mínimo ${minimo} intentos en total)`);
  if (!xs.length) console.log('  (aún no hay datos suficientes)');
  for (const x of xs) console.log('  ' + x.k.padEnd(28) + String(Math.round(100 * x.p)).padStart(4) + '% fallo   (' + x.f + ' de ' + x.n + ')');
};
pinta('Palabras con más fallos', lista('v:'));
pinta('Grupos de ejercicios con más fallos', lista('g:'));
