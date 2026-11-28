/* Test du bouton « Non merci » sur les offres d'emploi de « À valider » : l'offre doit disparaître, même si la veille la
   contient en double (autre date) et même si elle est republiée plus tard avec une nouvelle date. Données de démonstration neutres.
   Usage : python3 -m http.server 8767 (racine du dépôt), puis node tests/offres-non-merci.mjs. Rien n'est envoyé nulle part. */
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const URL = (process.env.URL || 'http://localhost:8767/index.html') + '?test';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
const esp = (name, x, y, rub) => ({ name, groupe: 'Revenus', color: '#3E95C9', prio: 2, x, y, rub, tasks: [], ideas: [], dates: [], links: [], log: [], _m: Date.now() });
const ev = (n, objet, source, type, lien) => ({ id: 'EV-' + n, type, source, objet, detail: 'score 7 · Site de démonstration · Ville A - 00 · CDI', lien: lien || '', quand: '2026-10-19 12:0' + n, qui: 'Démo', comment: '', pourquoi: '' });
const mini = x => x.toLowerCase();   // la carte réécrit les titres en capitales (« F/H » devient « f/h »)
const A = 'Architecte de démonstration F/H', B = 'Chargé de projet exemple F/H';
const COCKPIT = { maj: '2026-10-19', a_relire: [], statuts: {}, sante: {}, alertes: [
  ev(1, A, 'JOB', 'OFFRE_PERTINENTE', 'https://exemple.org/offre-1'), ev(4, A, 'JOB', 'OFFRE_PERTINENTE', 'https://exemple.org/offre-1'), ev(2, B, 'JOB', 'OFFRE_PERTINENTE') ] };
const carte = JSON.stringify({ 'espaces/travail': esp('Travail', 40, 40, [{ id: 'travail-r0', name: 'Candidatures', items: [] }]), 'meta/cockpit': COCKPIT, 'meta/layout': { mx: 50, my: 50, sx: -1.5, sy: -900, _m: Date.now() } });
for (const [nom, profil] of [['App téléphone', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }], ['App ordinateur', { viewport: { width: 1280, height: 900 } }]]) {
  console.log('— ' + nom);
  const ctx = await b.newContext(Object.assign({}, profil, { serviceWorkers: 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris' }));
  await ctx.addInitScript(([c]) => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.clear(); localStorage.setItem('test:carte-de-vie-v1', c);
    ['hRap', 'compagnon', 'mouvements'].forEach(k => localStorage.setItem('test:' + k, '0')); ['compagnonChoisi', 'carte-de-vie-vu'].forEach(k => localStorage.setItem('test:' + k, '1')); } }, [carte]);
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1800);
  const lis = () => p.evaluate(() => JSON.parse(localStorage.getItem('test:carte-de-vie-v1') || localStorage.getItem('carte-de-vie-v1')));
  const cleStock = () => p.evaluate(() => Object.keys(localStorage).join(','));
  const ouvrir = async () => { await p.evaluate(() => window.__v227.ESSAI.ouvreVal()); await p.waitForTimeout(600); };
  const carteOffres = () => p.locator('#valIn section.card', { hasText: "Offres d'emploi" });
  await ouvrir();
  ok(await carteOffres().locator('.vprop').count() === 2, nom + " : 2 offres affichées (le doublon de l'offre A est replié)");
  await carteOffres().locator('.vprop', { hasText: A }).locator('button', { hasText: 'Non merci' }).click(); await p.waitForTimeout(900);
  let txt = await carteOffres().textContent();
  if (process.env.DEBUG) console.log('TXT1', JSON.stringify(txt).slice(0, 400), JSON.stringify(await lis().then(d => (d['meta/cockpit_masques'] || {}).ids)));
  ok(!mini(txt).includes(mini(A)) && mini(txt).includes(mini(B)), nom + ' : « Non merci » retire l\'offre A (sans que son doublon prenne sa place) et garde B');
  await p.reload(); await p.waitForTimeout(1800); await ouvrir();
  txt = await carteOffres().textContent();
  if (process.env.DEBUG) console.log('CLES', await cleStock(), 'TXT2', JSON.stringify(txt).slice(0, 300));
  ok(!mini(txt).includes(mini(A)) && mini(txt).includes(mini(B)), nom + ' : après rechargement, l\'offre A ne revient pas');
  // la veille republie la même offre avec une nouvelle date
  await p.evaluate(([e]) => { const k = localStorage.getItem('test:carte-de-vie-v1') ? 'test:carte-de-vie-v1' : 'carte-de-vie-v1', d = JSON.parse(localStorage.getItem(k)); d['meta/cockpit'].alertes.push(e); localStorage.setItem(k, JSON.stringify(d)); }, [ev(7, A, 'JOB', 'OFFRE_PERTINENTE')]);
  await p.reload(); await p.waitForTimeout(1800); await ouvrir();
  txt = await carteOffres().textContent();
  ok(!mini(txt).includes(mini(A)) && mini(txt).includes(mini(B)), nom + ' : republiée avec une nouvelle date, l\'offre A ne revient pas');
  ok(err.length === 0, nom + ' : aucune erreur de page' + (err.length ? ' : ' + err[0] : ''));
  await ctx.close();
}
await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est vert'); process.exit(ko ? 1 : 0);
