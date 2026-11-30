/* Variante « style LIFE » (V.0.0.5.1) : la tuile « À traiter » (déjà présente) montre ses tâches puis la même liste que « À valider » de la carte (propositions,
   veille sans ce qui a été écarté, suggestions des espaces, espace « À traiter ») ; « Traiter dans la carte » ouvre l'écran
   À valider de la carte (#valider). Données de démonstration neutres, GitHub simulé. Usage : python3 -m http.server 8767
   (racine du dépôt), puis node tests/variante-a-valider.mjs. Deux parties : App téléphone puis App ordinateur. */
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://localhost:8767/';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
const recent = new Date(Date.now() - 864e5).toISOString(), vieux = new Date(Date.now() - 20 * 864e5).toISOString();
const ev = (n, objet, source) => ({ id: 'EV-' + n, type: 'OFFRE_DEMO', source, objet, detail: 'détail de démonstration', quand: '2026-11-2' + n + ' 10:00' });
const CARTE = {
  'espaces/a-traiter': { name: 'À traiter', prio: 2, order: 1, tasks: [{ id: 't1', text: 'Tâche à traiter', done: false }, { id: 't2', text: 'Tâche faite', done: true }], rub: [] },
  'espaces/jardin': { name: 'Jardin', prio: 2, order: 2, tasks: [], rub: [], sugg: [{ id: 's1', titre: 'Suggestion du jardin', t: recent }, { id: 's2', titre: 'Déjà faite', done: true }] },
  'espaces/prioritaire': { name: 'Prioritaire', prio: 1, order: 3, tasks: [], rub: [], sugg: [{ id: 's3', titre: 'Suggestion masquée (priorité 1)' }] },
  'meta/propositions': { liste: [
    { id: 'p1', type: 'tache', etat: 'nouvelle', t: recent, quand: recent, source: 'Claude', data: { text: 'Proposition récente' } },
    { id: 'p2', type: 'tache', etat: 'a_decider', raison: 'raison de démonstration', t: recent, quand: recent, data: { text: 'Proposition à décider' } },
    { id: 'p3', type: 'tache', etat: 'nouvelle', t: vieux, quand: vieux, data: { text: 'Proposition ancienne' } },
    { id: 'p4', type: 'tache', etat: 'acceptee', t: recent, data: { text: 'Proposition déjà acceptée' } } ] },
  'meta/cockpit': { a_relire: [], alertes: [ev(1, 'Offre gardée', 'JOB'), ev(2, 'Offre écartée', 'JOB'), ev(3, 'Offre gardée', 'JOB'), ev(4, 'Idée de démonstration', 'SIDE-LAB')] },
  'meta/cockpit_masques': { ids: ['~offre ecartee'] }
};
for (const [nom, profil] of [['App téléphone', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }], ['App ordinateur', { viewport: { width: 1280, height: 900 } }]]) {
  console.log('— ' + nom);
  const ctx = await b.newContext(Object.assign({}, profil, { serviceWorkers: 'block', locale: 'fr-FR' }));
  await ctx.addInitScript(() => { localStorage.setItem('carte-de-vie-sync', JSON.stringify({ repo: 'compte-demo/depot-demo', token: 'jeton-demo' })); });
  await ctx.route('https://api.github.com/**', r => r.request().url().endsWith('/contents/carte.json')
    ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, body: JSON.stringify(CARTE) })
    : r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(BASE + 'variante-life/index.html'); await p.waitForTimeout(1200);
  const tuiles = await p.$$eval('#tuiles .tuile', l => l.map(b => b.textContent));
  ok(tuiles.length === 4 && !tuiles.some(t => /À valider/.test(t)), nom + ' : pas de tuile en plus (Moi + 3 espaces) ' + JSON.stringify(tuiles));
  ok(tuiles[1] === 'À traiter7', nom + ' : la tuile « À traiter » compte ses tâches et ce qui est à valider (1 + 6) ' + JSON.stringify(tuiles[1]));
  await p.click('#tuiles .tuile:nth-child(2)'); await p.waitForTimeout(300);
  const txt = await p.$eval('#fil', e => e.textContent);
  ok(txt.indexOf('Tâche à traiter') >= 0 && txt.indexOf('Tâche à traiter') < txt.indexOf('Proposition récente'), nom + ' : les tâches de l\'espace d\'abord, puis la liste À valider');
  ok(/Proposition récente/.test(txt) && /Proposition à décider/.test(txt) && /raison de démonstration/.test(txt), nom + ' : propositions nouvelles et à décider, avec la raison');
  ok(/Propositions plus anciennes/.test(txt) && /Proposition ancienne/.test(txt) && !/déjà acceptée/.test(txt), nom + ' : anciennes à part, acceptées absentes');
  ok(/Offres d'emploi : 1/.test(txt) && (txt.match(/Offre gardée/g) || []).length === 1 && !/Offre écartée/.test(txt), nom + ' : veille sans ce qui a été écarté (« Non merci »), doublon replié');
  ok(/Side business : 1/.test(txt), nom + ' : veille rangée par source');
  ok(/Suggestion du jardin/.test(txt) && !/Déjà faite/.test(txt) && !/priorité 1/.test(txt), nom + ' : suggestions des espaces (comme la carte)');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nom + ' : rien ne déborde en largeur');
  await Promise.all([p.waitForURL(/\/#valider$|\/index\.html#valider$|\/$/), p.click('text=Traiter dans la carte')]);
  ok(/#valider$/.test(p.url()) || /carte-de-vie\/?$/.test(p.url()) || p.url() === BASE, nom + ' : « Traiter dans la carte » ouvre la carte (' + p.url().replace(BASE, '/') + ')');
  ok(err.length === 0, nom + ' : aucune erreur de page' + (err.length ? ' : ' + err[0] : ''));
  await ctx.close();
}
/* côté carte : l'adresse #valider ouvre l'écran À valider */
for (const [nom, profil] of [['App téléphone', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }], ['App ordinateur', { viewport: { width: 1280, height: 900 } }]]) {
  const ctx = await b.newContext(Object.assign({}, profil, { serviceWorkers: 'block', locale: 'fr-FR' }));
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('i')) { sessionStorage.setItem('i', '1'); localStorage.clear(); localStorage.setItem('test:carte-de-vie-v1', JSON.stringify({ 'espaces/jardin': { name: 'Jardin', groupe: 'Vie perso', color: '#3E95C9', prio: 2, x: 50, y: 50, rub: [], tasks: [], ideas: [], dates: [], links: [], log: [] } }));
    ['hRap', 'compagnon', 'mouvements'].forEach(k => localStorage.setItem('test:' + k, '0')); ['compagnonChoisi', 'carte-de-vie-vu'].forEach(k => localStorage.setItem('test:' + k, '1')); } });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(BASE + 'index.html?test#valider'); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => { const v = document.getElementById('valPage'); return !!v && !v.hidden; }), nom + ' (carte) : l\'adresse #valider ouvre « À valider »');
  ok(err.length === 0, nom + ' (carte) : aucune erreur de page' + (err.length ? ' : ' + err[0] : ''));
  await ctx.close();
}
await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est vert'); process.exit(ko ? 1 : 0);
