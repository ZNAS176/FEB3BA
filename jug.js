/* ===================== Tiro por jugador, bloque JUGADORES y ÁRBITROS ===================== */
const KF = { P: 'Personal', O: 'Ofensiva', T: 'Técnica', D: 'Disruptiva', F: 'Flagrante', A: 'Antideportiva', X: 'Descalificante' };
const REFX = {}; // nombre completo -> versiones cortas
const refName = (s) => {
  const [ap, no] = String(s).split(','), full = tc(((no || '') + ' ' + ap).trim());
  const sur = tc((ap || '').trim()).split(' '), ini = (no || '').trim().split(/\s+/).filter(Boolean).map((x) => x[0].toUpperCase() + '.').join('');
  REFX[full] = { short: tc((ap || '').trim()) + (ini ? ', ' + ini : ''), tag: sur.length > 1 && sur[0].length <= 3 ? sur.slice(0, 2).join(' ') : sur[0] };
  return full;
};
const refShort = (n) => (REFX[n] ? REFX[n].short : n), refTag = (n) => (REFX[n] ? REFX[n].tag : n);
const zl = () => [0, 1, 2].map(() => ({ a: 0, m: 0 }));
const zoneTally = (rows) => { const z = zl(); rows.forEach((r) => { const k = zoneOf(r); z[k].a += 1; z[k].m += r[5]; }); return z; };
const rate = (m, a) => (a ? pct(100 * m / a) : '—');

/* ---------- datos derivados ---------- */
// Tiros de cada jugador (la FEB da el dorsal; se cruza con el acta de cada partido)
function addShots(C) {
  Object.values(C.P).forEach((p) => { p.sh = []; });
  C.games.forEach((g) => {
    const rows = SH[g.i];
    if (!rows) return;
    [0, 1].forEach((s) => {
      const side = g.sides[s], byNo = new Map(side.pl.map((p) => [String(p[1]), C.P[side.name + '|' + norm(p[0])]]));
      rows.forEach((r) => { if (r[0] !== s) return; const p = byNo.get(String(r[1])); if (p) p.sh.push(r.slice(0, 6).concat(g.i)); });
    });
  });
  C.zlg = zoneTally(Object.values(C.P).flatMap((p) => p.sh));
}

// Árbitros y faltas
function addFaltas(C, FJ) {
  C.refs = {}; C.ev = []; C.faN = 0; C._tb = null; C.pairs = {};
  Object.values(C.P).forEach((p) => { p.fl = new Map(); p.fo = 0; p.dr = 0; p.tec = 0; p.gr = 0; p.ofe = 0; });
  const gm = new Map(C.games.map((g) => [g.i, g]));
  Object.entries((FJ && FJ.games) || {}).forEach(([id, fg]) => {
    const g = gm.get(Number(id));
    if (!g || !fg.f) return;
    C.faN += 1;
    g.refs = (fg.r || []).map(refName);
    g.fa = { fouls: [0, 0], ft: [0, 0], tec: [0, 0], gr: [0, 0], ev: [], byP: new Map() };
    fg.f.forEach(([team, name, kind, q, ft, drawn]) => {
      const side = g.sides[team], key = side.name + '|' + norm(name), p = C.P[key];
      const bench = !p;
      if (!bench || kind !== 'T') g.fa.fouls[team] += 1; // la técnica del banquillo no cuenta como falta personal
      g.fa.ft[team] += ft;
      if (kind === 'T' || kind === 'D') g.fa.tec[team] += 1;
      if (kind === 'A' || kind === 'F' || kind === 'X') g.fa.gr[team] += 1;
      const ev = { gid: g.i, j: g.j, team, name: bench ? tc(name) : p.n, key: bench ? null : key, kind, q, ft, drawn: drawn ? norm(drawn) : null };
      g.fa.ev.push(ev);
      if (kind !== 'P' && kind !== 'O') C.ev.push(ev);
      if (p) {
        const f = p.fl.get(g.i) || { n: 0, O: 0, T: 0, D: 0, F: 0, A: 0, X: 0, P: 0 };
        f.n += 1; f[kind] += 1; p.fl.set(g.i, f);
        p.fo += 1; if (kind === 'O') p.ofe += 1; if (kind === 'T' || kind === 'D') p.tec += 1; if (kind === 'A' || kind === 'F' || kind === 'X') p.gr += 1;
        g.fa.byP.set(key, (g.fa.byP.get(key) || 0) + 1);
      }
      if (drawn && kind !== 'T') { const o = C.P[g.sides[1 - team].name + '|' + norm(drawn)]; if (o) o.dr += 1; }
    });
    if (g.refs.length >= 2) { const pk = g.refs.slice().sort().join(' + '); (C.pairs[pk] || (C.pairs[pk] = { name: pk, refs: g.refs.slice().sort(), g: [] })).g.push(g); }
    g.refs.forEach((rn) => { (C.refs[rn] || (C.refs[rn] = { name: rn, g: [] })).g.push(g); });
  });
  const gms = C.games.filter((g) => g.fa), n = gms.length || 1, sum = (f) => gms.reduce((s, g) => s + f(g), 0);
  C.rlg = { n: gms.length, f: sum((g) => g.fa.fouls[0] + g.fa.fouls[1]) / n, hv: sum((g) => g.fa.fouls[1] - g.fa.fouls[0]) / n, ft: sum((g) => g.fa.ft[0] + g.fa.ft[1]) / n, tec: sum((g) => g.fa.tec[0] + g.fa.tec[1]) / n, gr: sum((g) => g.fa.gr[0] + g.fa.gr[1]) / n };
  Object.values(C.pairs).forEach((P) => {
    const k = P.g.length, s = (f) => P.g.reduce((x, g) => x + f(g), 0);
    P.n = k; P.f = s((g) => g.fa.fouls[0] + g.fa.fouls[1]) / k; P.hv = s((g) => g.fa.fouls[1] - g.fa.fouls[0]) / k; P.ft = s((g) => g.fa.ft[0] + g.fa.ft[1]) / k;
    P.tecN = s((g) => g.fa.tec[0] + g.fa.tec[1]); P.grN = s((g) => g.fa.gr[0] + g.fa.gr[1]);
  });
  Object.values(C.refs).forEach((R) => {
    const k = R.g.length, s = (f) => R.g.reduce((x, g) => x + f(g), 0);
    R.n = k; R.f = s((g) => g.fa.fouls[0] + g.fa.fouls[1]) / k; R.hv = s((g) => g.fa.fouls[1] - g.fa.fouls[0]) / k;
    R.ft = s((g) => g.fa.ft[0] + g.fa.ft[1]) / k; R.tecN = s((g) => g.fa.tec[0] + g.fa.tec[1]); R.grN = s((g) => g.fa.gr[0] + g.fa.gr[1]);
    R.tec = R.tecN / k; R.gr = R.grN / k;
    R.pl = {};
    adjust(R, R.g);
    R.g.forEach((g) => [0, 1].forEach((t) => g.sides[t].pl.forEach((pp) => {
      if (!pp[2]) return;
      const key = g.sides[t].name + '|' + norm(pp[0]), o = R.pl[key] || (R.pl[key] = { g: 0, f: 0 });
      o.g += 1; o.f += g.fa.byP.get(key) || 0;
    })));
  });
  Object.values(C.pairs).forEach((P) => adjust(P, P.g));
}

// Ajuste por equipo: compara los partidos del árbitro (o pareja) con lo que esos mismos equipos sufren en el resto de partidos
function teamBase() {
  const T = {};
  C.games.filter((g) => g.fa).forEach((g) => [0, 1].forEach((t) => {
    const o = T[g.sides[t].name] || (T[g.sides[t].name] = { n: 0, f: 0, ft: 0, tec: 0 });
    o.n += 1; o.f += g.fa.fouls[t]; o.ft += g.fa.ft[t]; o.tec += g.fa.tec[t] + g.fa.gr[t];
  }));
  return T;
}
function adjust(R, gs) {
  const T = C._tb || (C._tb = teamBase()), set = new Set(gs.map((g) => g.i)), L = C.rlg;
  let ef = 0, eft = 0, k = 0;
  gs.forEach((g) => [0, 1].forEach((t) => {
    const o = T[g.sides[t].name], mine = gs.filter((x) => x.sides[0].name === g.sides[t].name || x.sides[1].name === g.sides[t].name);
    let n = o.n, f = o.f, ft = o.ft;
    mine.forEach((x) => { const s = x.sides[0].name === g.sides[t].name ? 0 : 1; n -= 1; f -= x.fa.fouls[s]; ft -= x.fa.ft[s]; });
    if (n < 2) { f = L.f / 2; ft = L.ft / 2; n = 1; }
    ef += f / n; eft += ft / n; k += 0;
  }));
  const m = gs.length || 1;
  R.af = gs.reduce((x, g) => x + g.fa.fouls[0] + g.fa.fouls[1], 0) / m - ef / m;
  R.aft = gs.reduce((x, g) => x + g.fa.ft[0] + g.fa.ft[1], 0) / m - eft / m;
}

/* ---------- percentiles y perfil ---------- */
const mn = (p) => p.sec / 60;
const PM = [
  { id: 'p40', grp: 'Anotación', l: 'Puntos por 40 min', get: (p) => p.p40, f: (x) => fmt(x), hi: true },
  { id: 'ts', grp: 'Anotación', l: 'Acierto real (TS%)', get: (p) => p.ts, f: pct, hi: true, need: (p) => p.fga + 0.44 * p.p1a >= 12 },
  { id: 'p3', grp: 'Anotación', l: 'Triples %', get: (p) => p.p3, f: pct, hi: true, need: (p) => p.p3a >= 8 },
  { id: 'zc', grp: 'Anotación', l: 'Acierto cerca del aro', get: (p) => { const z = zoneTally(p.sh || []); return z[0].a >= 8 ? 100 * z[0].m / z[0].a : NaN; }, f: pct, hi: true },
  { id: 'zm', grp: 'Anotación', l: 'Acierto media distancia', get: (p) => { const z = zoneTally(p.sh || []); return z[1].a >= 8 ? 100 * z[1].m / z[1].a : NaN; }, f: pct, hi: true },
  { id: 'ft', grp: 'Anotación', l: 'Libres %', get: (p) => p.ft, f: pct, hi: true, need: (p) => p.p1a >= 8 },
  { id: 'fta', grp: 'Anotación', l: 'Libres obtenidos por 40', get: (p) => 40 * p.p1a / mn(p), f: (x) => fmt(x), hi: true },
  { id: 'usg', grp: 'Creación', l: 'Protagonismo (USG%)', get: (p) => p.usg, f: pct, hi: true, role: true },
  { id: 'astp', grp: 'Creación', l: 'Asistencias (AST%)', get: (p) => p.astp, f: pct, hi: true },
  { id: 'tovp', grp: 'Creación', l: 'Pérdidas (por 100 jugadas)', get: (p) => p.tovp, f: pct, hi: false, need: (p) => p.fga + 0.44 * p.p1a + p.tov >= 20 },
  { id: 'rebp', grp: 'Rebote', l: 'Rebote (REB%)', get: (p) => p.rebp, f: pct, hi: true },
  { id: 'orbp', grp: 'Rebote', l: 'Rebote ofensivo', get: (p) => p.orbp, f: pct, hi: true },
  { id: 'drbp', grp: 'Rebote', l: 'Rebote defensivo', get: (p) => p.drbp, f: pct, hi: true },
  { id: 'stlp', grp: 'Defensa', l: 'Robos (ROB%)', get: (p) => p.stlp, f: pct, hi: true },
  { id: 'blkp', grp: 'Defensa', l: 'Tapones (TAP%)', get: (p) => p.blkp, f: pct, hi: true },
  { id: 'pf40', grp: 'Disciplina', l: 'Faltas por 40 min', get: (p) => 40 * p.pf / mn(p), f: (x) => fmt(x), hi: false },
  { id: 'dr40', grp: 'Disciplina', l: 'Faltas recibidas por 40', get: (p) => (C.faN ? 40 * p.dr / mn(p) : NaN), f: (x) => fmt(x), hi: true },
  { id: 'gs40', grp: 'Impacto', l: 'Game Score por 40', get: (p) => 40 * p.gmsc / mn(p), f: (x) => fmt(x), hi: true },
  { id: 'onoff', grp: 'Impacto', l: 'Con él − sin él (por 40)', get: (p) => onOff(p), f: (x) => sgn(x), hi: true }
];
function onOff(p) {
  const t = C.T[p.teamFull];
  if (!t || !t.pq || !p.pq) return NaN;
  const on = p.pq.reduce((s, q) => ({ s: s.s + q.sec, d: s.d + q.pf - q.pa }), { s: 0, d: 0 });
  const all = t.pq.reduce((s, q) => ({ s: s.s + q.sec, d: s.d + q.pf - q.pa }), { s: 0, d: 0 });
  const offS = all.s - on.s;
  if (on.s < 600 || offS < 600) return NaN;
  return 2400 * on.d / on.s - 2400 * (all.d - on.d) / offS;
}
const POOLP = () => C._pool || (C._pool = Object.values(C.P).filter((p) => p.mpg >= 10 && p.sec >= 1800));
function pctile(m, p) {
  if (m.need && !m.need(p)) return null;
  const v = m.get(p);
  if (!isFinite(v)) return null;
  const arr = POOLP().filter((q) => (!m.need || m.need(q)) && isFinite(m.get(q))).map((q) => m.get(q));
  if (arr.length < 8) return null;
  let b = 0, e = 0;
  arr.forEach((x) => { if (x === v) e += 1; else if (m.hi ? x < v : x > v) b += 1; });
  return 100 * (b + e / 2) / arr.length;
}
function profile(p) {
  if (p._pr) return p._pr;
  const rows = PM.map((m) => ({ m, v: m.get(p), pc: pctile(m, p) })).filter((x) => x.pc != null);
  const sel = rows.filter((x) => !x.m.role);
  const fort = sel.filter((x) => x.pc >= 70).sort((a, b) => b.pc - a.pc).slice(0, 4);
  const deb = sel.filter((x) => x.pc <= 30).sort((a, b) => a.pc - b.pc).slice(0, 4);
  const g = (id) => { const x = rows.find((r) => r.m.id === id); return x ? x.pc : null; };
  const z = zoneTally(p.sh || []), tot = z[0].a + z[1].a + z[2].a;
  const s3 = tot ? z[2].a / tot : null, sr = tot ? z[0].a / tot : null;
  const sc = [
    ['Creador', g('astp')], ['Interior', g('rebp') != null && sr != null ? (g('rebp') + 100 * Math.min(1, sr * 1.6)) / 2 : null],
    ['Tirador', s3 != null && p.p3a >= 10 && g('p3') != null ? (100 * Math.min(1, s3 * 1.6) + g('p3')) / 2 : null], ['Anotador', g('usg') != null && g('ts') != null ? (g('usg') * 0.6 + g('ts') * 0.4) : null]
  ].filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]);
  const role = p.mpg < 10 ? 'Poco uso' : sc.length && sc[0][1] >= 68 ? sc[0][0] : 'Rotación';
  p._pr = { rows, fort, deb, z, tot, s3, sr, role };
  return p._pr;
}
const smallN = (p) => p.gp < 3 || p.sec < 1800;

function advice(p) {
  const P = profile(p), z = P.z, d = [], u = [], m = [];
  const pc = (id) => { const x = P.rows.find((r) => r.m.id === id); return x ? x.pc : null; };
  const fgaTot = P.tot;
  if (fgaTot >= 15) {
    if (P.sr >= 0.45) d.push(`Ataca el aro: el ${pct(100 * P.sr)} de sus tiros son cerca de la canasta (acierta ${rate(z[0].m, z[0].a)}). Cerrar la pintura y ayudar pronto.`);
    if (P.s3 >= 0.4 && p.p3a >= 10) d.push(p.p3 >= 36 ? `Tirador peligroso: ${pct(100 * P.s3)} de sus tiros son triples y acierta ${pct(p.p3)}. No ayudar desde su lado y salir a su tiro.` : `Tira mucho de tres (${pct(100 * P.s3)} de sus tiros) pero acierta ${pct(p.p3)}: se le puede conceder el tiro exterior.`);
    if (z[1].a / fgaTot >= 0.3) d.push(`Le gusta la media distancia (${pct(100 * z[1].a / fgaTot)} de sus tiros, ${rate(z[1].m, z[1].a)}).`);
  }
  if (p.p1a >= 10 && p.fga && p.p1a / p.fga >= 0.4) d.push(`Busca el contacto: ${fmt(40 * p.p1a / mn(p))} libres por 40 min. Defender sin faltas innecesarias.`);
  if (p.p1a >= 10 && p.ft < 62) d.push(`Mal tirador de libres (${pct(p.ft)}): en final de partido se le puede hacer falta.`);
  if (pc('tovp') != null && pc('tovp') <= 25) d.push(`Pierde balones (${pct(p.tovp)} de sus jugadas): presionarle con el balón.`);
  if (pc('astp') != null && pc('astp') >= 75) u.push(`Buen pasador (${pct(p.astp)} de AST%): hacerle jugar el pick and roll y moverse sin balón.`);
  if (pc('usg') != null && pc('ts') != null && pc('usg') <= 40 && pc('ts') >= 70) u.push(`Muy eficiente con pocos tiros (${pct(p.ts)} de TS% con USG ${pct(p.usg)}): buscarle más balones.`);
  if (pc('usg') != null && pc('ts') != null && pc('usg') >= 70 && pc('ts') <= 35) u.push(`Gasta muchas posesiones (USG ${pct(p.usg)}) con poca eficiencia (TS ${pct(p.ts)}): conviene repartir mejor sus tiros.`);
  if (pc('orbp') != null && pc('orbp') >= 75) u.push(`Gran reboteador ofensivo (${pct(p.orbp)}): bloquearle el rebote tras tiro.`);
  if (pc('stlp') != null && pc('stlp') >= 80) u.push(`Roba muchos balones (${pct(p.stlp)} de ROB%): cuidar los pases a su zona.`);
  if (pc('blkp') != null && pc('blkp') >= 80) u.push(`Intimida con tapones (${pct(p.blkp)}): fintar antes de lanzar cerca del aro.`);
  const o = onOff(p);
  if (isFinite(o) && Math.abs(o) >= 12) m.push(o > 0 ? `El equipo mejora ${sgn(o)} puntos por 40 min con él en pista respecto a cuando descansa.` : `El equipo rinde ${sgn(o)} puntos por 40 min peor con él en pista que sin él (puede ser ruido con pocos partidos).`);
  const pf4 = p.log.filter((g) => g.pf >= 4).length;
  if (p.gp >= 3 && 40 * p.pf / mn(p) >= 6.5) m.push(`Acumula faltas (${fmt(40 * p.pf / mn(p))} por 40 min; 4 o más faltas en ${pf4} de ${p.gp} partidos): vigilar sus minutos.`);
  if (p.gp >= 5) {
    const last = p.log.slice(-3), prev = p.log.slice(0, -3), a = last.reduce((s, g) => s + g.gs, 0) / last.length, b = prev.reduce((s, g) => s + g.gs, 0) / prev.length;
    if (Math.abs(a - b) >= 4) m.push(a > b ? `En racha: Game Score ${fmt(a)} en los últimos 3 partidos frente a ${fmt(b)} antes.` : `Baja de rendimiento: Game Score ${fmt(a)} en los últimos 3 partidos frente a ${fmt(b)} antes.`);
    const hh = p.log.filter((g) => g.home), aa = p.log.filter((g) => !g.home);
    if (hh.length >= 2 && aa.length >= 2) { const x = hh.reduce((s, g) => s + g.gs, 0) / hh.length, y = aa.reduce((s, g) => s + g.gs, 0) / aa.length; if (Math.abs(x - y) >= 5) m.push(x > y ? `Rinde mejor en casa (Game Score ${fmt(x)}) que fuera (${fmt(y)}).` : `Rinde mejor fuera (Game Score ${fmt(y)}) que en casa (${fmt(x)}).`); }
  }
  if (p.gp >= 4) { const v = p.log.map((g) => g.gs), mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) * (x - mu), 0) / (v.length - 1)); if (sd >= 7) m.push(`Muy irregular (Game Score entre ${fmt(Math.min(...v))} y ${fmt(Math.max(...v))}).`); else if (sd <= 3 && mu >= 8) m.push(`Muy regular: Game Score entre ${fmt(Math.min(...v))} y ${fmt(Math.max(...v))}.`); }
  return { d, u, m };
}

/* ---------- vistas ---------- */
const teamsSorted = () => Object.values(C.T).sort((a, b) => (a.name === VEN ? -1 : b.name === VEN ? 1 : a.short.localeCompare(b.short, 'es')));
const pickTeam = (act, cur, label) => `<label><span class="lbl">${label}</span><select data-a="${act}" aria-label="${label}">${teamsSorted().map((t) => `<option value="${esc(t.name)}" ${t.name === cur ? 'selected' : ''}>${esc(t.short)}</option>`).join('')}</select></label>`;
const plLink = (p, txt) => `<button type="button" class="lk" data-a="goPl" data-v="${esc(p.key)}">${(txt ? '' : dor(p)) + esc(txt || p.n)}</button>`;
const bar = (pc) => `<span class="pbar"><i style="width:${Math.max(3, Math.round(pc))}%" class="${pc >= 70 ? 'g' : pc <= 30 ? 'b' : ''}"></i></span>`;

function viewJp() { // plantilla de un equipo
  const t = C.T[S.pT] || C.T[VEN];
  const ps = Object.values(C.P).filter((p) => p.teamFull === t.name).sort((a, b) => b.sec - a.sec);
  const tpts = ps.reduce((s, p) => s + p.pts, 0), top2 = ps.slice().sort((a, b) => b.pts - a.pts).slice(0, 2);
  const starters = ps.slice().sort((a, b) => b.st - a.st).slice(0, 5), stN = new Set(starters.map((p) => p.key));
  const bench = ps.filter((p) => !stN.has(p.key)).reduce((s, p) => s + p.pts, 0);
  const rot = ps.filter((p) => p.mpg >= 10).length;
  let h = `<div class="cmp-pick noprint" style="grid-template-columns:minmax(0,1fr)">${pickTeam('pT', t.name, 'Equipo')}</div>`;
  h += `<div class="tiles" style="padding-top:0">${tile('Rotación (10+ min)', rot)}${tile('Puntos de los 2 mejores', pct(100 * top2.reduce((s, p) => s + p.pts, 0) / tpts))}${tile('Puntos del banquillo', pct(100 * bench / tpts))}</div>`;
  h += `<p class="hint">Titulares habituales: ${esc(starters.map((p) => p.n).join(', '))}. Toca un jugador para ver su ficha completa. Los puntos fuertes y débiles comparan al jugador con los ${POOLP().length} de la liga que juegan 10 o más minutos por partido. <button type="button" class="lk" data-a="goTeamRe" data-v="${esc(t.name)}">Informe del equipo</button> · <button type="button" class="lk" data-a="goTeamLi" data-v="${esc(t.name)}">Calendario</button></p><div class="list">`;
  ps.forEach((p) => {
    const P = profile(p), f = P.fort.slice(0, 2).map((x) => x.m.l), d = P.deb.slice(0, 2).map((x) => x.m.l);
    h += `<div class="card ${p.teamFull === VEN ? 'v' : ''}"><button type="button" class="rowb" data-a="goPl" data-v="${esc(p.key)}"><span class="mid" style="grid-column:1/-1"><span class="nm">${dor(p)}${esc(p.n)} <em class="role">${esc(P.role)}</em></span>
      <span class="sub">${p.gp} partidos · ${fmt(p.mpg)} min · ${fmt(p.pts_g)} pts · ${fmt(p.reb_g)} reb · ${fmt(p.ast_g)} ast · TS ${pct(p.ts)}</span>
      ${f.length ? `<span class="sub up">▲ ${esc(f.join(' · '))}</span>` : ''}${d.length ? `<span class="sub dn">▼ ${esc(d.join(' · '))}</span>` : ''}${smallN(p) ? '<span class="sub">Pocos minutos: muestra pequeña</span>' : ''}</span></button></div>`;
  });
  return h + '</div>';
}

const tcase0 = (x) => x.toLowerCase().replace(/(^|[\s\-.'(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
function careerOf(p) {
  const db = C.carDb; if (!db) return null;
  const ok = (x) => (x && (x.c.length || x.s.length) ? x : null);
  if (db[p.key]) return ok(db[p.key]);
  const m = /^(\S+)\s+(\S+)/.exec(p.key.split('|')[1] || ''), team = p.key.split('|')[0];
  if (!m) return null;
  const hit = Object.entries(db).find(([k]) => k.startsWith(team + '|' + m[1] + ' ' + m[2]));
  return hit ? ok(hit[1]) : null;
}
function trayectoria(p) {
  const L = p.log.slice().sort((a, b) => a.j - b.j), n = L.length;
  let h = '<section class="box"><h3>Trayectoria</h3>';
  if (n < 2) h += '<p class="hint">Con un solo partido todavía no hay evolución que mostrar.</p>';
  else {
    const mx = Math.max(10, ...L.map((g) => g.pts)), av = (a, f) => a.length ? a.reduce((s, g) => s + f(g), 0) / a.length : NaN;
    h += `<p class="hint">Puntos por jornada (barra) y valoración (número) en esta temporada.</p><div class="traj">${L.map((g) => `<button type="button" class="tb" data-a="goGame" data-v="${g.gid}" title="J${g.j} ${g.vs} ${esc(g.rival)}: ${g.pts} pt, VAL ${g.val}"><i style="height:${Math.max(3, Math.round(70 * g.pts / mx))}px" class="${g.home ? 'h' : 'a'}"></i><b>${g.pts}</b><small>J${g.j}</small><em>${g.val}</em></button>`).join('')}</div>
      <p class="rk">Azul: en casa · naranja: fuera.</p>`;
    const k = Math.min(5, Math.floor(n / 2)), last = L.slice(-k), prev = L.slice(0, n - k);
    const rows = [['Minutos', (g) => g.sec / 60], ['Puntos', (g) => g.pts], ['Rebotes', (g) => g.reb], ['Asistencias', (g) => g.ast], ['VAL', (g) => g.val]];
    const c = 'minmax(0,1fr) 50px 50px 46px';
    h += `<h4 class="sech">Últimos ${k} partidos frente a los anteriores</h4>${tbl(c, cell('') + cell('Últ.' + k, 'r') + cell('Antes', 'r') + cell('Dif.', 'r'), 'h')}${rows.map(([l, f]) => { const a = av(last, f), b = av(prev, f), d = a - b; return tbl(c, cell(l, 'e') + cell(fmt(a), 'r b') + cell(fmt(b), 'r') + `<span class="r ${d > 0.05 ? 'sp' : d < -0.05 ? 'sn' : ''}">${esc(sgn(d))}</span>`); }).join('')}`;
    const ca = L.filter((g) => g.home), fu = L.filter((g) => !g.home);
    if (ca.length && fu.length) h += `<h4 class="sech">Casa y fuera</h4>${tbl(c, cell('') + cell('Casa', 'r') + cell('Fuera', 'r') + cell('Dif.', 'r'), 'h')}${[['Puntos', (g) => g.pts], ['VAL', (g) => g.val]].map(([l, f]) => { const a = av(ca, f), b = av(fu, f), d = a - b; return tbl(c, cell(l + ' (' + ca.length + '/' + fu.length + ' PJ)', 'e') + cell(fmt(a), 'r b') + cell(fmt(b), 'r') + cell(sgn(d), 'r')); }).join('')}`;
    const best = L.slice().sort((a, b) => b.val - a.val)[0];
    h += `<p>Mejor partido: <button type="button" class="lk" data-a="goGame" data-v="${best.gid}">J${best.j} ${best.vs} ${esc(best.rival)}</button> (${best.pts} pt, VAL ${best.val}).</p>`;
  }
  const cr = careerOf(p);
  if (cr) {
    const cur = '26/27', ss = cr.s.filter((x) => x.s !== cur), seasons = cr.c.filter((x) => x.s !== cur).slice().reverse();
    const cc = 'minmax(0,1fr) 28px 38px 38px 40px 38px';
    const stOf = (x) => ss.filter((y) => y.s === x.s && x.club.toUpperCase().includes(y.t.toUpperCase()));
    const rows = seasons.length ? seasons : ss.map((y) => ({ s: y.s, cat: y.f, club: y.t }));
    h += `<h4 class="sech">Carrera (temporadas anteriores)</h4>${tbl(cc, cell('Temporada · equipo') + cell('PJ', 'r') + cell('MIN', 'r') + cell('PT', 'r') + cell('T3%', 'r') + cell('VAL', 'r'), 'h')}
      ${rows.map((x) => { const y = (stOf(x)[0]) || ss.find((z) => z.s === x.s); const nm = x.club.replace(/^.*\[(.*)\]$/, '$1'); return tbl(cc, `<span class="e w"><b>${esc(x.s)}</b> · ${esc(tcase0(nm))}<br><small class="mut">${esc(tcase0(x.cat || ''))}${x.baja ? ' · baja ' + esc(x.baja) : ''}</small></span>` + cell(y ? y.g : '—', 'r') + cell(y && y.m != null ? Math.round(y.m) : '—', 'r') + cell(y ? fmt(y.p) : '—', 'r b') + cell(y && y.t3 != null ? Math.round(y.t3) : '—', 'r') + cell(y ? fmt(y.v) : '—', 'r')); }).join('')}
      ${cr.tot ? tbl(cc, cell('Total carrera', 'e') + cell(cr.tot.g, 'r') + cell(Math.round(cr.tot.m), 'r') + cell(fmt(cr.tot.p), 'r b') + cell(cr.tot.t3 != null ? Math.round(cr.tot.t3) : '—', 'r') + cell(fmt(cr.tot.v), 'r'), 'me') : ''}
      <p class="hint">Medias por partido (minutos, puntos, triples %, valoración) según la web de la FEB. ${cr.tot ? 'Esta temporada: ' + fmt(p.pts_g) + ' pt y ' + fmt(p.val_g) + ' de VAL, frente a ' + fmt(cr.tot.p) + ' pt y ' + fmt(cr.tot.v) + ' de VAL de media en su carrera.' : ''}</p>`;
  } else h += '<p class="hint">La carrera en temporadas anteriores aparecerá cuando se descargue de la web de la FEB.</p>';
  return h + '</section>';
}
function viewJf() {
  const t = C.T[S.pT] || C.T[VEN];
  const ps = Object.values(C.P).filter((p) => p.teamFull === t.name).sort((a, b) => b.sec - a.sec);
  let p = C.P[S.pK];
  if (!p || p.teamFull !== t.name) p = ps[0];
  if (!p) return '<p class="empty">Sin jugadores.</p>';
  S.pK = p.key;
  const P = profile(p), A = advice(p), dateOf = (id) => C.games.find((g) => g.i === id);
  let h = `<div class="cmp-pick noprint" style="grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)">${pickTeam('pT', t.name, 'Equipo')}<label><span class="lbl">Jugador</span><select data-a="pK" aria-label="Jugador">${ps.map((q) => `<option value="${esc(q.key)}" ${q.key === p.key ? 'selected' : ''}>${q.dor ? '#' + esc(q.dor) + ' ' : ''}${esc(q.n)}</option>`).join('')}</select></label></div>`;
  h += `<section class="box full"><h3>${dor(p)}${esc(p.n)} · ${esc(p.team)}</h3><p><strong>${esc(P.role)}</strong> · ${p.gp} partidos (${p.st} de titular) · ${fmt(p.mpg)} min por partido.
    <button type="button" class="lk" data-a="goTeamRe" data-v="${esc(p.teamFull)}">Informe del equipo</button> · <button type="button" class="lk" data-a="goPlantilla" data-v="${esc(p.teamFull)}">Plantilla</button> · <button type="button" class="lk" data-a="goTeamLi" data-v="${esc(p.teamFull)}">Calendario</button></p>
    ${smallN(p) ? '<p class="warn">Muestra pequeña (menos de 3 partidos o 30 minutos): las valoraciones son orientativas.</p>' : ''}
    <div class="tiles" style="padding:0">${[['Puntos', fmt(p.pts_g)], ['Rebotes', fmt(p.reb_g)], ['Asist.', fmt(p.ast_g)], ['VAL', fmt(p.val_g)], ['TS%', pct(p.ts)], ['USG%', pct(p.usg)]].map(([l, v]) => tile(l, v)).join('')}</div></section>`;
  h += '<div class="rgrid">';
  const li = (x) => `<li><b>${esc(x.m.l)}</b>: ${esc(x.m.f(x.v))} <span class="rk">· ${x.pc >= 50 ? 'mejor que' : 'peor que'} el ${Math.round(x.pc >= 50 ? x.pc : 100 - x.pc)}% de la liga</span></li>`;
  h += `<section class="box"><h3>Puntos fuertes</h3>${P.fort.length ? '<ul class="al">' + P.fort.map(li).join('') + '</ul>' : '<p class="hint">Ninguna métrica destaca claramente sobre la media de la liga.</p>'}
    <h3 style="margin-top:12px">A mejorar</h3>${P.deb.length ? '<ul class="al">' + P.deb.map(li).join('') + '</ul>' : '<p class="hint">Ninguna métrica queda claramente por debajo de la media.</p>'}</section>`;
  const ul = (a) => '<ul class="al">' + a.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
  h += `<section class="box"><h3>Para el entrenador</h3>
    ${A.d.length ? `<h4 class="sech">Cómo defenderle</h4>${ul(A.d)}` : ''}${A.u.length ? `<h4 class="sech">Cómo aprovecharle</h4>${ul(A.u)}` : ''}${A.m.length ? `<h4 class="sech">Gestión y tendencia</h4>${ul(A.m)}` : ''}
    ${!A.d.length && !A.u.length && !A.m.length ? '<p class="hint">Todavía no hay datos suficientes para sacar conclusiones claras.</p>' : '<p class="hint">Orientación automática a partir de los datos: con pocos partidos es una pista, no una certeza.</p>'}</section>`;
  // percentiles agrupados
  const grp = {}; P.rows.forEach((x) => { (grp[x.m.grp] || (grp[x.m.grp] = [])).push(x); });
  h += `<section class="box"><h3>Perfil frente a la liga</h3><p class="hint">Barra llena: mejor que casi todos los jugadores de la liga con 10+ min (azul: entre el 30% mejor; naranja: entre el 30% peor).</p>${Object.entries(grp).map(([g, xs]) => `<h4 class="sech">${esc(g)}</h4>${xs.map((x) => `<div class="prow"><span>${esc(x.m.l)}</span><b>${esc(x.m.f(x.v))}</b>${bar(x.pc)}</div>`).join('')}`).join('')}</section>`;
  // tiro
  const z = P.z, tot = P.tot;
  const zc = 'minmax(0,1fr) 46px 54px 46px';
  const gsel = p.sh.length ? [...new Set(p.sh.map((r) => r[6]))] : [];
  const selG = S.pG != null && gsel.includes(S.pG) ? S.pG : null;
  const rows = p.sh.filter((r) => selG == null || r[6] === selG), zz = zoneTally(rows), tt = rows.length;
  h += `<section class="box"><h3>Tiro</h3>${p.sh.length ? `
    <div class="cmp-pick noprint" style="grid-template-columns:minmax(0,1fr)"><label><span class="lbl">Partidos</span><select data-a="pG" aria-label="Partidos del gráfico de tiro"><option value="all">Todos (acumulado)</option>${gsel.map((id) => { const g = dateOf(id), s = g.sides.findIndex((x) => x.name === p.teamFull), o = g.sides[1 - s]; return `<option value="${id}" ${selG === id ? 'selected' : ''}>J${g.j} · ${s === 0 ? 'vs' : 'en'} ${esc(sh(o.name))}</option>`; }).join('')}</select></label></div>
    ${tbl(zc, cell('Zona') + cell('Reparto', 'r') + cell('Acierto', 'r') + cell('Liga', 'r'), 'h')}
    ${zz.map((q, k) => tbl(zc, cell(ZN[k], 'e') + cell(tt ? pct(100 * q.a / tt) : '—', 'r') + cell(rate(q.m, q.a) + (q.a ? ' (' + q.m + '/' + q.a + ')' : ''), 'r b') + cell(rate(C.zlg[k].m, C.zlg[k].a), 'r'))).join('')}
    <div class="courts one">${courtSvg(rows, 'Tiros de ' + p.n, (r) => { const g = dateOf(r[6]); return 'J' + g.j + ' · ' + r[2] + 'º cuarto'; })}</div><p class="rk">● anotado · ✕ fallado · ${tt} tiros de campo. Todos se dibujan hacia el mismo aro.</p>` : '<p class="hint">Aún no hay datos de tiro de este jugador.</p>'}</section>`;
  h += trayectoria(p);
  // partidos
  const lc = 'minmax(0,1fr) 38px 30px 30px 30px 34px';
  h += `<section class="box"><h3>Partido a partido</h3>${tbl(lc, cell('') + cell('MIN', 'r') + cell('PT', 'r') + cell('RB', 'r') + cell('AS', 'r') + cell('GS', 'r'), 'h')}
    ${p.log.map((g) => tbl(lc, `<span class="e"><button type="button" class="lk" data-a="goGame" data-v="${g.gid}">J${g.j} ${g.vs} ${esc(g.rival)}</button></span>` + cell(mmss(g.sec), 'r') + cell(g.pts, 'r b') + cell(g.reb, 'r') + cell(g.ast, 'r') + cell(fmt(g.gs, 0), 'r'))).join('')}<p class="hint">GS: Game Score del partido.</p></section>`;
  // faltas y árbitros
  h += `<section class="box"><h3>Faltas y árbitros</h3>${C.faN ? faltasPlayer(p) : '<p class="hint">Los datos de árbitros y faltas aparecerán tras la próxima actualización automática.</p>'}</section>`;
  return h + '</div>';
}

function faltasPlayer(p) {
  const rows = [];
  p.log.forEach((g) => { const gg = C.games.find((x) => x.i === g.gid); if (gg && gg.fa) rows.push({ g: gg, f: p.fl.get(g.gid) || { n: 0, O: 0, T: 0, D: 0, F: 0, A: 0, X: 0 }, lg: g }); });
  if (!rows.length) return '<p class="hint">Sin datos de faltas.</p>';
  const m = mn(p);
  const byRef = {};
  rows.forEach((r) => r.g.refs.forEach((rn) => { const o = byRef[rn] || (byRef[rn] = { g: 0, f: 0 }); o.g += 1; o.f += r.f.n; }));
  const refs = Object.entries(byRef).sort((a, b) => b[1].f / b[1].g - a[1].f / a[1].g);
  const cols = 'minmax(0,1fr) 34px 34px';
  return `<div class="tiles t3" style="padding:0">${tile('Faltas por 40', fmt(40 * p.pf / m))}${tile('Recibidas por 40', fmt(40 * p.dr / m))}${tile('Técnicas', p.tec)}${tile('Graves (A/F/D)', p.gr)}</div>
    <h4 class="sech">Por partido</h4>${tbl('minmax(0,1fr) 34px 34px minmax(0,1.3fr)', cell('') + cell('Faltas', 'r') + cell('Téc.', 'r') + cell('Árbitros'), 'h')}
    ${rows.map((r) => tbl('minmax(0,1fr) 34px 34px minmax(0,1.3fr)', cell('J' + r.g.j + ' ' + r.lg.vs + ' ' + r.lg.rival, 'e') + cell(r.f.n, 'r b') + cell(r.f.T + r.f.D + r.f.F + r.f.A + r.f.X || '', 'r') + `<span class="refs">${r.g.refs.map((n) => `<button type="button" class="lk" data-a="goRef" data-v="${esc(n)}">${esc(refTag(n))}</button>`).join(', ')}</span>`)).join('')}
    ${refs.length > 1 ? `<h4 class="sech">Faltas por partido según el árbitro</h4>${tbl(cols, cell('') + cell('PJ', 'r') + cell('Falt.', 'r'), 'h')}${refs.map(([n, o]) => tbl(cols, `<span class="e"><button type="button" class="lk" data-a="goRef" data-v="${esc(n)}">${esc(n)}</button></span>` + cell(o.g, 'r') + cell(fmt(o.f / o.g), 'r b'))).join('')}<p class="hint">Con pocos partidos por árbitro la diferencia puede ser casualidad.</p>` : ''}`;
}

function viewJa() {
  if (!C.faN) return '<p class="empty">Los datos de árbitros y faltas aparecerán tras la próxima actualización automática.</p>';
  const L = C.rlg, all = Object.values(C.refs);
  const sorts = { f: ['Faltas por partido', (r) => r.f], af: ['Faltas ajustadas', (r) => r.af], hv: ['Visitante − local', (r) => r.hv], ft: ['Libres por partido', (r) => r.ft], tec: ['Técnicas y graves', (r) => r.tec + r.gr], n: ['Partidos', (r) => r.n] };
  const so = sorts[S.arSort] ? S.arSort : 'f';
  const list = all.slice().sort((a, b) => sorts[so][1](b) - sorts[so][1](a) || b.n - a.n);
  const cols = 'minmax(0,1fr) 28px 44px 44px 44px 40px 36px';
  if (S.arView === 'par') return viewPar();
  let h = `<div class="chips" role="group" aria-label="Vista">${chip('arView', 'ref', 'Árbitros', true)}${chip('arView', 'par', 'Parejas', false)}</div><p class="hint">Qué pitan los árbitros del grupo: faltas y libres por partido (suma de los dos equipos), a quién pitan más (visitante menos local), y técnicas y faltas graves. ${L.n} partidos analizados. La media de la liga: ${fmt(L.f)} faltas, ${fmt(L.ft)} libres, ${sgn(L.hv)} visitante−local y ${fmt(L.tec + L.gr)} técnicas o graves por partido.</p>`;
  h += `<div class="chips" role="group" aria-label="Ordenar árbitros">${Object.entries(sorts).map(([id, [l]]) => chip('arSort', id, l, id === so)).join('')}</div><div class="rgrid">`;
  h += `<section class="box"><h3>Árbitros</h3>${tbl(cols, cell('') + cell('PJ', 'r') + cell('Falt.', 'r') + cell('Aj.', 'r') + cell('V−L', 'r') + cell('Lib.', 'r') + cell('T/G', 'r'), 'h')}
    ${list.map((r) => tbl(cols, `<span class="e w${r.n < 3 ? ' dim' : ''}" title="${esc(r.name)}">${esc(refShort(r.name))}</span>` + cell(r.n, 'r') + cell(fmt(r.f), 'r b') + `<span class="r ${r.af > 0 ? 'sn' : 'sp'}">${esc(sgn(r.af))}</span>` + cell(sgn(r.hv), 'r') + cell(fmt(r.ft), 'r') + cell(r.tecN + r.grN, 'r'), (S.arSel === r.name ? 'on ' : '') + 'clk', `data-a="goRef" data-v="${esc(r.name)}" role="button" tabindex="0"`)).join('')}
    <p class="hint">PJ: partidos. Falt.: faltas por partido. Aj.: faltas por partido por encima (+) o por debajo (−) de lo que sufren esos mismos equipos con otros árbitros; así se descuenta que un equipo sea duro o limpio. V−L: faltas al visitante menos al local por partido. Lib.: libres por partido. T/G: técnicas y faltas graves en total. En gris, árbitros con menos de 3 partidos: poco fiables.</p></section>`;
  h += refDetail(S.arSel && C.refs[S.arSel] ? C.refs[S.arSel] : null);
  h += techList();
  return h + '</div>';
}

function viewPar() {
  const L = C.rlg, all = Object.values(C.pairs), rep = all.filter((p) => p.n >= 2).sort((a, b) => b.n - a.n || b.f - a.f);
  const cols = 'minmax(0,1fr) 28px 44px 44px 44px 36px';
  let h = `<div class="chips" role="group" aria-label="Vista">${chip('arView', 'ref', 'Árbitros', false)}${chip('arView', 'par', 'Parejas', true)}</div>
    <p class="hint">Cada partido lo pita una pareja. Aquí solo salen las parejas que han coincidido al menos 2 veces: ${rep.length} de ${all.length} parejas distintas en ${C.faN} partidos. Media de la liga: ${fmt(L.f)} faltas por partido.</p><div class="rgrid">`;
  h += `<section class="box"><h3>Parejas arbitrales</h3>${rep.length ? tbl(cols, cell('') + cell('PJ', 'r') + cell('Falt.', 'r') + cell('Aj.', 'r') + cell('V−L', 'r') + cell('T/G', 'r'), 'h') + rep.map((p) => tbl(cols, `<span class="e w" title="${esc(p.name)}">${esc(p.refs.map(refShort).join(' + '))}</span>` + cell(p.n, 'r') + cell(fmt(p.f), 'r b') + `<span class="r ${p.af > 0 ? 'sn' : 'sp'}">${esc(sgn(p.af))}</span>` + cell(sgn(p.hv), 'r') + cell(p.tecN + p.grN, 'r'))).join('') : '<p class="hint">Todavía no hay parejas que se repitan.</p>'}
    <p class="hint">Con 2 partidos por pareja los datos son solo orientativos. Aj.: faltas por partido sobre lo esperable para esos equipos.</p></section>`;
  const one = all.filter((p) => p.n < 2).sort((a, b) => b.g[0].j - a.g[0].j);
  h += `<section class="box"><h3>Parejas vistas una vez</h3>${one.map((p) => `<div class="gl"><span>${p.refs.map((n) => `<button type="button" class="lk" data-a="goRef" data-v="${esc(n)}">${esc(refShort(n))}</button>`).join(' + ')}<br><small class="mut">J${p.g[0].j} · ${fmt(p.f)} faltas</small></span></div>`).join('')}</section>`;
  return h + '</div>';
}

function refDetail(R) {
  if (!R) return '<section class="box"><h3>Detalle del árbitro</h3><p class="hint">Toca un árbitro de la tabla para ver sus partidos, los jugadores a los que más pita y sus técnicas.</p></section>';
  const L = C.rlg;
  const d = (v, a, f) => `${f(v)} <span class="rk">(liga ${f(a)})</span>`;
  let h = `<section class="box"><h3>${esc(R.name)}</h3>${R.n < 3 ? '<p class="warn">Solo ' + R.n + (R.n === 1 ? ' partido' : ' partidos') + ': los datos son orientativos.</p>' : ''}
    <div class="tiles t3" style="padding:0">${tile('Partidos', R.n)}${tile('Faltas/partido', fmt(R.f))}${tile('Libres/partido', fmt(R.ft))}${tile('Visit.−local', sgn(R.hv))}${tile('Técnicas', R.tecN)}${tile('Graves', R.grN)}</div>
    <p>Ajustado por los equipos que ha pitado, ${R.af > 0.5 ? 'pita ' + fmt(R.af) + ' faltas más por partido de lo normal' : R.af < -0.5 ? 'pita ' + fmt(-R.af) + ' faltas menos por partido de lo normal' : 'pita en la línea de lo normal'} (libres: ${sgn(R.aft)}).</p><p>Pita ${d(R.f, L.f, (x) => fmt(x))} faltas y ${d(R.ft, L.ft, (x) => fmt(x))} libres por partido. ${R.hv > 1.5 ? 'Pita bastantes más faltas al visitante que al local.' : R.hv < -1.5 ? 'Pita bastantes más faltas al local que al visitante.' : 'Reparte las faltas de forma equilibrada entre local y visitante.'}</p>`;
  const partners = Object.values(C.pairs).filter((P) => P.refs.includes(R.name));
  if (partners.length) h += `<h4 class="sech">Con quién pita</h4>${partners.map((P) => { const o = P.refs.find((x) => x !== R.name); return `<div class="gl"><span><button type="button" class="lk" data-a="goRef" data-v="${esc(o)}">${esc(o)}</button><br><small class="mut">${P.g.map((g) => 'J' + g.j).join(', ')} · ${fmt(P.f)} faltas/partido</small></span><strong>${P.n}</strong></div>`; }).join('')}`;
  const gcols = 'minmax(0,1fr) 40px 40px 34px';
  h += `<h4 class="sech">Partidos</h4>${tbl(gcols, cell('') + cell('Local', 'r') + cell('Visit.', 'r') + cell('T/G', 'r'), 'h')}${R.g.slice().sort((a, b) => a.i - b.i).map((g) => tbl(gcols, `<span class="e"><button type="button" class="lk" data-a="goGame" data-v="${g.i}">J${g.j} ${esc(sh(g.sides[0].name))} – ${esc(sh(g.sides[1].name))}</button></span>` + cell(g.fa.fouls[0], 'r') + cell(g.fa.fouls[1], 'r') + cell(g.fa.tec[0] + g.fa.tec[1] + g.fa.gr[0] + g.fa.gr[1] || '', 'r'))).join('')}`;
  const pl = Object.entries(R.pl).map(([key, o]) => ({ p: C.P[key], o })).filter((x) => x.p && x.o.g >= 2 && x.o.f >= 3).map((x) => { const rest = x.p.gp - x.o.g; return { ...x, w: x.o.f / x.o.g, r: rest > 0 ? (x.p.fo - x.o.f) / rest : NaN }; }).sort((a, b) => b.w - a.w).slice(0, 10);
  if (pl.length) { const pc = 'minmax(0,1fr) 28px 38px 42px'; h += `<h4 class="sech">Jugadores a los que más pita</h4>${tbl(pc, cell('') + cell('PJ', 'r') + cell('Falt.', 'r') + cell('Resto', 'r'), 'h')}${pl.map((x) => tbl(pc, `<span class="e">${plLink(x.p, x.p.n + ' · ' + x.p.team)}</span>` + cell(x.o.g, 'r') + cell(fmt(x.w), 'r b') + cell(fmt(x.r), 'r'))).join('')}<p class="hint">Falt.: faltas por partido con este árbitro (mínimo 2 partidos y 3 faltas). Resto: con los demás árbitros.</p>`; }
  const ev = C.ev.filter((e) => R.g.some((g) => g.i === e.gid));
  if (ev.length) h += `<h4 class="sech">Técnicas y faltas graves</h4>${ev.map(evRow).join('')}`;
  return h + '</section>';
}
const evRow = (e) => { const g = C.games.find((x) => x.i === e.gid), p = e.key && C.P[e.key]; return `<div class="gl"><span><b>${p ? plLink(p) : esc(e.name)}</b> <small class="mut">${esc(sh(g.sides[e.team].name))}</small><br><small class="mut">J${e.j} · ${e.q}º cuarto · ${esc(KF[e.kind])}${e.ft ? ' · ' + e.ft + ' libre' + (e.ft > 1 ? 's' : '') : ''}</small></span><strong>${e.kind}</strong></div>`; };

function techList() {
  const groups = {};
  C.ev.forEach((e) => { const k = e.key ? e.key : e.name + '|' + C.games.find((g) => g.i === e.gid).sides[e.team].name; (groups[k] || (groups[k] = [])).push(e); });
  const rows = Object.entries(groups).sort((a, b) => b[1].length - a[1].length || b[1][0].gid - a[1][0].gid).slice(0, 40);
  return `<section class="box"><h3>Técnicas y faltas graves por jugador</h3><p class="hint">Técnica (T), disruptiva (D), antideportiva (A), flagrante (F) y descalificante (X). El entrenador o el banquillo aparecen con su nombre.</p>
    ${rows.length ? rows.map(([k, es]) => { const p = es[0].key && C.P[es[0].key], g0 = C.games.find((g) => g.i === es[0].gid), kinds = {}; es.forEach((e) => { kinds[e.kind] = (kinds[e.kind] || 0) + 1; });
      return `<div class="gl"><span><b>${p ? plLink(p) : esc(es[0].name)}</b> <small class="mut">${esc(sh(g0.sides[es[0].team].name))}</small><br><small class="mut">${es.map((e) => 'J' + e.j + ' ' + e.kind + (C.games.find((g) => g.i === e.gid).refs ? ' (' + C.games.find((g) => g.i === e.gid).refs.map(refTag).join(', ') + ')' : '')).join(' · ')}</small></span><strong>${Object.entries(kinds).map(([a, b]) => a + (b > 1 ? '×' + b : '')).join(' ')}</strong></div>`; }).join('') : '<p class="hint">Todavía no hay técnicas ni faltas graves.</p>'}</section>`;
}

/* ---------- navegación y eventos del bloque ---------- */
// Devuelve 'top' (subir al inicio), 'keep' (mantener la posición) o false si no es una acción de este bloque
function jugClick(a, v) {
  if (a === 'goPl') { const p = C.P[v]; if (!p) return false; S.blk = 'jg'; S.tab = 'jf'; S.pK = v; S.pT = p.teamFull; S.pG = null; return 'top'; }
  if (a === 'goPlantilla') { S.blk = 'jg'; S.tab = 'jp'; S.pT = v; return 'top'; }
  if (a === 'goTeamRe') { S.blk = 'es'; S.tab = 're'; S.reT = v; S.reG = null; S.rePl = null; return 'top'; }
  if (a === 'goTeamLi') { S.blk = 'li'; S.tab = 'lc'; S.liT = v; return 'top'; }
  if (a === 'goRef') { const same = S.blk === 'jg' && S.tab === 'ja' && S.arSel === v; S.blk = 'jg'; S.tab = 'ja'; S.arSel = same ? null : v; return same ? 'keep' : 'top'; }
  if (a === 'arView') { S.arView = v; return 'keep'; }
  if (a === 'arSort') { S.arSort = v; return 'keep'; }
  if (a === 'shPl') { S.shPl = S.shPl === v ? null : v; return 'keep'; }
  if (a === 'rePl') { S.rePl = S.rePl === v ? null : v; return 'keep'; }
  return false;
}
function jugChange(el) {
  const a = el.dataset.a;
  if (a === 'pT') { S.pT = el.value; S.pK = null; return true; }
  if (a === 'pK') { S.pK = el.value; S.pG = null; return true; }
  if (a === 'pG') { S.pG = el.value === 'all' ? null : Number(el.value); return true; }
  return false;
}
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.tr.clk')) { e.preventDefault(); e.target.click(); } });

const TABS_JG = [['jp', 'Plantilla'], ['jf', 'Ficha'], ['ja', 'Árbitros']];
