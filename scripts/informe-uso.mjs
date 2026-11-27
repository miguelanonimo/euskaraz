// Informe AGREGADO de uso de la app (tabla euskaraz_uso, ver supabase/uso/).
// Uso:  node scripts/informe-uso.mjs [dias]      (por defecto, los últimos 30)
//
// Solo lectura. Usa SUPABASE_SECRET de ~/.config/euskaraz/supabase.env (la misma
// clave que scripts/invitar.mjs). Los datos no llevan identidad, así que el
// informe solo habla del conjunto: pantallas, unidades, resultados, dispositivos.
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const URL_BASE = 'https://jdijrqkzhohpzdwlsyvg.supabase.co';
const ENV = path.join(os.homedir(), '.config', 'euskaraz', 'supabase.env');
const env = Object.fromEntries((await readFile(ENV, 'utf8')).split('\n')
  .filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
if (!env.SUPABASE_SECRET) { console.error('Falta SUPABASE_SECRET en ' + ENV); process.exit(1); }

const dias = Number(process.argv[2]) || 30;
const desde = new Date(Date.now() - dias * 864e5).toISOString();
const filas = [];
for (let off = 0; ; off += 1000) {
  const r = await fetch(`${URL_BASE}/rest/v1/euskaraz_uso?creado=gte.${desde}&select=creado,sesion,tipo,pantalla,unidad,modo,valor,dispositivo&order=id&offset=${off}&limit=1000`,
    { headers: { apikey: env.SUPABASE_SECRET, Authorization: 'Bearer ' + env.SUPABASE_SECRET } });
  if (!r.ok) { console.error('Error ' + r.status + ': ' + (await r.text()).slice(0, 200)); process.exit(1); }
  const lote = await r.json();
  filas.push(...lote);
  if (lote.length < 1000) break;
}

const cuenta = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); if (k != null) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
const tabla = (titulo, pares, total) => {
  console.log('\n' + titulo);
  for (const [k, n] of pares) console.log('  ' + String(k).padEnd(22) + String(n).padStart(6) + (total ? '  ' + Math.round(100 * n / total) + '%' : ''));
};

const pant = filas.filter((f) => f.tipo === 'pantalla');
const res = filas.filter((f) => f.tipo === 'resultado');
console.log(`Uso de Euskaraz — últimos ${dias} días`);
console.log(`Eventos: ${filas.length} · visitas (sesiones): ${new Set(filas.map((f) => f.sesion)).size} · sesiones de práctica terminadas: ${res.length}`);
if (!filas.length) process.exit(0);

tabla('Pantallas más abiertas', cuenta(pant, (f) => f.pantalla), pant.length);
tabla('Unidades más abiertas (cualquier pantalla de unidad)', cuenta(pant, (f) => f.unidad), pant.filter((f) => f.unidad).length);
tabla('Dispositivos', cuenta(filas, (f) => f.dispositivo), filas.length);
tabla('Tipos de práctica terminada', cuenta(res, (f) => f.modo), res.length);

// Qué cuesta: media de acierto por unidad y modo (solo sesiones terminadas).
const grupos = new Map();
for (const f of res) {
  const k = (f.unidad || '—') + ' · ' + f.modo + (f.pantalla ? ' · ' + f.pantalla : '');
  const g = grupos.get(k) || { n: 0, suma: 0 };
  g.n++; g.suma += f.valor ?? 0; grupos.set(k, g);
}
console.log('\nAcierto medio por unidad · modo (más difícil primero; mínimo 3 sesiones)');
[...grupos].filter(([, g]) => g.n >= 3).sort((a, b) => a[1].suma / a[1].n - b[1].suma / b[1].n).slice(0, 15)
  .forEach(([k, g]) => console.log('  ' + k.padEnd(34) + String(Math.round(g.suma / g.n)).padStart(4) + '%   (' + g.n + ' sesiones)'));

// Respuestas (solo hay datos desde que se desplegó la v154).
const resp = filas.filter((f) => f.tipo === 'respuesta');
if (resp.length) {
  const falloPor = (titulo, clave, min) => {
    const m = new Map();
    for (const f of resp) { const k = clave(f); if (k == null) continue; const g = m.get(k) || { n: 0, mal: 0 }; g.n++; if (!f.acierto) g.mal++; m.set(k, g); }
    console.log('\n' + titulo);
    [...m].filter(([, g]) => g.n >= min).sort((a, b) => b[1].mal / b[1].n - a[1].mal / a[1].n).slice(0, 15)
      .forEach(([k, g]) => console.log('  ' + String(k).padEnd(22) + String(Math.round(100 * g.mal / g.n)).padStart(4) + '% fallo   (' + g.mal + ' de ' + g.n + ')'));
  };
  console.log('\nRespuestas registradas: ' + resp.length);
  falloPor('Fallo por tipo de ejercicio', (f) => f.ejercicio, 5);
  falloPor('Fallo por grupo de ejercicios (mínimo 5 respuestas)', (f) => f.grupo, 5);
  falloPor('Fallo por modo', (f) => f.modo, 5);
}

// Visitas por día.
tabla('Visitas por día', cuenta(filas, (f) => f.creado.slice(0, 10)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d]) => [d, new Set(filas.filter((f) => f.creado.startsWith(d)).map((f) => f.sesion)).size]));
