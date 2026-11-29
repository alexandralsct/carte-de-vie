/* v252 : la liste des éléments écartés de « À valider » était coupée à 500. Une fois pleine, chaque « Non merci » faisait sortir
   les refus les plus anciens, qui revenaient. Test : une liste déjà pleine (500 entrées, dont l'offre A refusée en premier),
   puis « Non merci » sur l'offre B : A et B restent écartées, et les entrées d'éléments qui ont quitté la veille sont retirées.
   Données de démonstration neutres. Usage : python3 -m http.server 8767 (racine du dépôt), puis node tests/masques-pleins.mjs. */
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const URL = (process.env.URL || 'http://localhost:8767/index.html') + '?test';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
const esp = (name, x, y, rub) => ({ name, groupe: 'Revenus', color: '#3E95C9', prio: 2, x, y, rub, tasks: [], ideas: [], dates: [], links: [], log: [], _m: Date.now() });
const ev = (n, objet, type, source = 'JOB') => ({ id: 'EV-' + n, type, source, objet, detail: 'score 7 · Site de démonstration', lien: '', quand: '2026-10-19 12:' + String(n).padStart(2, '0'), qui: 'Démo', comment: '', pourquoi: '' });
const mini = x => x.toLowerCase();
const A = 'Architecte de démonstration F/H', B = 'Chargé de projet exemple F/H';
const autres = Array.from({ length: 25 }, (_, i) => ev(10 + i, 'Alerte de démonstration ' + i, 'ALERTE_DEMO', 'DEMO'));
const COCKPIT = { maj: '2026-10-19', a_relire: [], statuts: {}, sante: {}, alertes: [ev(1, A, 'OFFRE_PERTINENTE'), ev(2, B, 'OFFRE_PERTINENTE'), ...autres] };
const cleA = 'OFFRE_PERTINENTE|2026-10-19 12:01|' + A;
const vieux = Array.from({ length: 249 }, (_, i) => ['NOUVELLE_ANNONCE_DEMO|2026-09-01 10:00|Ancienne annonce ' + i, '~ancienne annonce ' + i]).flat();
const masques = [cleA, '~' + mini(A).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/s\b/g, '').trim(), ...vieux, 'ordre|2026-10-01|Échange de démonstration'];
const carte = JSON.stringify({ 'espaces/travail': esp('Travail', 40, 40, [{ id: 'travail-r0', name: 'Candidatures', items: [] }]), 'meta/cockpit': COCKPIT,
  'meta/cockpit_masques': { ids: masques, coches: [], _m: Date.now() }, 'meta/layout': { mx: 50, my: 50, sx: -1.5, sy: -900, _m: Date.now() } });
for (const [nom, profil] of [['App téléphone', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }], ['App ordinateur', { viewport: { width: 1280, height: 900 } }]]) {
  console.log('— ' + nom);
  const ctx = await b.newContext(Object.assign({}, profil, { serviceWorkers: 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris' }));
  await ctx.addInitScript(([c]) => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.clear(); localStorage.setItem('test:carte-de-vie-v1', c);
    ['hRap', 'compagnon', 'mouvements'].forEach(k => localStorage.setItem('test:' + k, '0')); ['compagnonChoisi', 'carte-de-vie-vu'].forEach(k => localStorage.setItem('test:' + k, '1')); } }, [carte]);
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1800);
  const lis = () => p.evaluate(() => JSON.parse(localStorage.getItem('test:carte-de-vie-v1') || localStorage.getItem('carte-de-vie-v1')));
  const ouvrir = async () => { await p.evaluate(() => window.__v227.ESSAI.ouvreVal()); await p.waitForTimeout(600); };
  const carteOffres = () => p.locator('#valIn section.card', { hasText: "Offres d'emploi" });
  await ouvrir();
  let txt = await carteOffres().textContent();
  ok(!mini(txt).includes(mini(A)) && mini(txt).includes(mini(B)), nom + ' : liste pleine (500) : l\'offre A, refusée en premier, reste écartée ; B est proposée');
  await carteOffres().locator('.vprop', { hasText: B }).locator('button', { hasText: 'Non merci' }).click(); await p.waitForTimeout(900);
  await p.reload(); await p.waitForTimeout(1800); await ouvrir();
  txt = await p.locator('#valIn').textContent();
  ok(!mini(txt).includes(mini(A)) && !mini(txt).includes(mini(B)), nom + ' : après « Non merci » sur B et rechargement, ni A ni B ne reviennent');
  const ids = ((await lis())['meta/cockpit_masques'] || {}).ids || [];
  ok(ids.includes(cleA) && !ids.some(k => k.includes('Ancienne annonce')), nom + ' : la liste garde A et B, et retire les annonces qui ont quitté la veille (' + ids.length + ' entrées)');
  ok(ids.includes('ordre|2026-10-01|Échange de démonstration'), nom + ' : les entrées qui ne viennent pas de la veille (échanges) sont gardées');
  ok(err.length === 0, nom + ' : aucune erreur de page' + (err.length ? ' : ' + err[0] : ''));
  await ctx.close();
}
await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est vert'); process.exit(ko ? 1 : 0);
