// Árbitros y faltas de un partido a partir de la respuesta KeyFacts de la FEB.
// Salida: { i, r:[árbitros], f:[[equipo(0 local/1 visitante), nombre, tipo, cuarto, tirosLibres, nombreDelQueRecibe], ...] }
// Tipos: P personal, O ofensiva, T técnica, D disruptiva, F flagrante, A antideportiva, X descalificante.
// Las faltas del entrenador o del banquillo llevan como nombre "Entrenador", "Banquillo", etc.
const KIND = { personal: 'P', ofensiva: 'O', tecnica: 'T', disruptiva: 'D', flagrante: 'F', antideportiva: 'A', descalificante: 'X' };
const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = (s) => String(s || '').replace(/\t/g, ' ').replace(/\s+/g, ' ').trim();

export function buildFaltas(j, id) {
  const H = j.HEADER || {}, lines = (j.PLAYBYPLAY && j.PLAYBYPLAY.LINES) || [];
  const refs = [H.referee1, H.referee2, H.referee3].map(clean).filter(Boolean);
  if (!lines.length) return null;
  const who = /^\(([^)]*)\)\s*(.*?):\s/;
  const lic = new Map(); // licencia -> nombre
  lines.forEach((l) => { const m = who.exec(l.text || ''); if (m && l.idLicense) lic.set(String(l.idLicense), clean(m[2])); });
  const f = [];
  lines.filter((l) => l.action === 'foul' && !l.deleted).sort((a, b) => Number(a.num) - Number(b.num)).forEach((l) => {
    const m = who.exec(l.text || ''), k = /FALTA\s+([A-Za-zÀ-ÿ]+)/i.exec(l.text || '');
    if (!m || !k) return;
    const kind = KIND[plain(k[1])];
    if (!kind) return;
    const team = l.team === '1' ? 0 : l.team === '2' ? 1 : -1;
    if (team < 0) return;
    const ft = /Tiros libres:\s*(\d+)/i.exec(l.text);
    f.push([team, clean(m[2]), kind, Number(l.quarter) || 1, ft ? Number(ft[1]) : 0, l.logParam4 ? lic.get(String(l.logParam4)) || null : null]);
  });
  return { i: id, r: refs, f };
}
