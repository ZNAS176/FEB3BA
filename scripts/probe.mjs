// Sondeo puntual: qué campos trae el acta y qué ofrece la página de jugador de la FEB
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36', 'Accept-Language': 'es-ES,es;q=0.9' };
const say = (t) => console.log('::warning title=PROBE::' + String(t).replace(/\n/g, ' ').slice(0, 3500));
const html = await (await fetch('https://baloncestoenvivo.feb.es/partido/2537025', { headers: UA })).text();
const tk = html.match(/id="_ctl0_token"[^>]*value="([^"]+)"/)[1];
const r = await fetch('https://intrafeb.feb.es/LiveStats.API/api/v1/BoxScore/2537025', { headers: { ...UA, Authorization: `Bearer ${tk}`, Accept: 'application/json' } });
const j = await r.json();
const team = (j.BOXSCORE && j.BOXSCORE.TEAM && [].concat(j.BOXSCORE.TEAM)[0]) || (j.TEAM && [].concat(j.TEAM)[0]) || j;
const pl = [].concat(team.PLAYER || [])[0];
say('PLAYER ' + JSON.stringify(pl));
const links = [...html.matchAll(/href="([^"]*(?:jugador|persona|player)[^"]*)"/gi)].map((m) => m[1]);
say('LINKS ' + JSON.stringify([...new Set(links)].slice(0, 8)));
const first = links[0];
if (first) {
  const u = new URL(first, 'https://baloncestoenvivo.feb.es/').href;
  const pr = await fetch(u, { headers: UA }); const t = await pr.text();
  say('PAGE ' + u + ' ' + pr.status + ' len ' + t.length);
  const txt = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  say('TEXT ' + txt.slice(0, 3000));
  const i = txt.search(/trayectoria|temporada/i); say('IDX ' + i + ' ' + txt.slice(Math.max(0, i - 100), i + 1500));
}
