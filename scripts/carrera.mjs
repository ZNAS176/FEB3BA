// Trayectoria de cada jugador (temporadas anteriores) desde la ficha de jugador de baloncestoenvivo.feb.es
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36', 'Accept-Language': 'es-ES,es;q=0.9' };
const FILE = new URL('../carrera.json', import.meta.url);
const tcase = (s) => s.toLowerCase().replace(/(^|[\s\-.'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const normName = (s) => tcase(s.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim().replace('P. ZENTRO ', 'P. '));
const txt = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const cells = (tr) => [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => txt(c[1]));
const rowsOf = (h) => [...h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => cells(m[1]));
const nv = (s) => { const x = parseFloat(String(s).replace('%', '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const mins = (s) => { const m = /^(\d+):(\d+)$/.exec(s || ''); return m ? +m[1] + m[2] / 60 : null; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function get(u, opt = {}) {
  for (let n = 0; n < 4; n++) {
    const r = await fetch(u, { ...opt, headers: { ...UA, ...(opt.headers || {}) } });
    if (r.status === 429 || r.status >= 500) { await sleep(3000 * (n + 1)); continue; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  }
  throw new Error('reintentos agotados');
}

export function parseCarrera(first, post) {
  const out = { c: [], s: [] };
  const i0 = post.indexOf('trayectoriaDataGrid');
  if (i0 < 0) return null;
  const tabEnd = post.indexOf('</table>', i0);
  rowsOf(post.slice(i0, tabEnd)).slice(1).forEach((r) => { if (r.length >= 4) out.c.push({ s: r[0], cat: r[1], club: r[2], alta: r[4] || '', baja: r[5] || '' }); });
  const st = post.indexOf('Estadísticas Personales de Trayectoria');
  if (st >= 0) {
    const part = post.slice(st);
    const end = part.indexOf('FASE', part.indexOf('FASE') + 10); // la segunda tabla (totales) empieza con otra cabecera
    let ctx = null, tot = null;
    rowsOf(end > 0 ? part.slice(0, end) : part).forEach((r) => {
      if (r.length === 1 && /^Temp:/.test(r[0])) { const m = /Temp:\s*([\d/]+)\.\s*Equipo:\s*(.*)$/.exec(r[0]); ctx = m ? { s: m[1], t: m[2] } : null; return; }
      if (r.length >= 20) {
        const o = { f: r[0], g: nv(r[1]), m: mins(r[2]), p: nv(r[3]), t2: nv(r[4]), t3: nv(r[5]), tl: nv(r[7]), r: nv(r[10]), a: nv(r[11]), v: nv(r[19]) };
        if (!r[0]) tot = o; else if (ctx) out.s.push({ ...ctx, ...o });
      }
    });
    if (tot) out.tot = tot;
  }
  return out;
}

async function fetchPlayer(teamId, id) {
  const u = `https://baloncestoenvivo.feb.es/Jugador.aspx?i=${teamId}&c=${id}`;
  const r0 = await get(u); const t = await r0.text();
  const ck = (r0.headers.getSetCookie ? r0.headers.getSetCookie() : []).map((c) => c.split(';')[0]).join('; ');
  const val = (n) => (t.match(new RegExp('name="' + n + '"[^>]*value="([^"]*)"')) || [])[1] || '';
  const body = new URLSearchParams({ __EVENTTARGET: '', __EVENTARGUMENT: '', __LASTFOCUS: '', __VIEWSTATE: val('__VIEWSTATE'), __VIEWSTATEGENERATOR: val('__VIEWSTATEGENERATOR'), __EVENTVALIDATION: val('__EVENTVALIDATION'), '_ctl0:token': val('_ctl0:token'), '_ctl0:MainContentPlaceHolderMaster:estadisticasCarreraButton': 'Trayectoria' });
  const r = await get(u, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck, Referer: u }, body });
  return parseCarrera(t, await r.text());
}

// Jugadores (equipo, id) a partir de la página de un partido: el primer bloque de enlaces es el local y el segundo el visitante
async function rosterOf(game) {
  const h = await (await get(`https://baloncestoenvivo.feb.es/partido/${game.i}`)).text();
  const links = [...h.matchAll(/<a[^>]*href="[^"]*Jugador\.aspx\?i=(\d+)&amp;c=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ team: m[1], id: m[2], name: txt(m[3]) }));
  const order = [...new Set(links.map((l) => l.team))];
  return links.map((l) => ({ ...l, teamName: order.indexOf(l.team) === 0 ? game.h.name : game.a.name }));
}

export async function updateCarrera(games, maxPerRun = 220) {
  const db = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { p: {} };
  // Se recorren las actas de todos los partidos (una vez cada una) para localizar a todos los jugadores, no solo a los del último partido
  db.scanned = db.scanned || [];
  const seen = new Set(), todo = [];
  const pend = games.filter((g) => !db.scanned.includes(g.i)).sort((a, b) => b.i - a.i).slice(0, 120);
  for (const g of pend) {
    try { (await rosterOf(g)).forEach((l) => { if (seen.has(l.id)) return; seen.add(l.id); todo.push(l); }); db.scanned.push(g.i); } catch (e) { console.warn('Plantilla', g.i, e.message); }
    await sleep(250);
  }
  const key = (l) => { const [sur, giv = ''] = l.name.split(','); return l.teamName + '|' + normName(`${giv.trim().charAt(0)}. ${sur.trim()}`); };
  const have = new Set(Object.values(db.p).map((x) => x.id)), qs = new Set();
  const todoF = [...(db.q || []), ...todo].filter((l) => !have.has(l.id) && !qs.has(l.id) && qs.add(l.id));
  console.log(`Trayectoria: ${todoF.length} jugadores pendientes (máx. ${maxPerRun} por ejecución)`);
  let ok = 0;
  for (const l of todoF.slice(0, maxPerRun)) {
    try { const d = await fetchPlayer(l.team, l.id); db.p[key(l)] = { id: l.id, n: l.name, ...(d || { c: [], s: [] }) }; ok++; } catch (e) { console.warn('Trayectoria', l.id, e.message); }
    await sleep(500);
  }
  db.q = todoF.slice(maxPerRun).concat(todoF.slice(0, maxPerRun).filter((l) => !Object.values(db.p).some((x) => x.id === l.id)));
  db.updated = new Date().toISOString().slice(0, 10);
  if (ok || pend.length || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(db));
  console.log(`carrera.json actualizado (+${ok}).`);
}
