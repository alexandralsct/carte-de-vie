/* Test du bouton « Oui, je candidate » sur les offres d'emploi de « À valider » : le choix est écrit dans meta/choix_offres
   (ajout seul), le bouton se grise, l'état s'affiche ; sans lien https rien n'est écrit ; « Non merci » écrit choix « non ».
   Données de démonstration neutres. Usage : python3 -m http.server 8767 (racine du dépôt), puis node tests/offres-oui.mjs. */
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const URL = (process.env.URL || 'http://localhost:8767/index.html') + '?test';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let ko = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'KO  ') + m); if (!c) ko++; };
const esp = (name, x, y, rub) => ({ name, groupe: 'Revenus', color: '#3E95C9', prio: 2, x, y, rub, tasks: [], ideas: [], dates: [], links: [], log: [], _m: Date.now() });
const ev = (n, objet, lien) => ({ id: 'EV-' + n, type: 'OFFRE_PERTINENTE', source: 'JOB', objet, detail: 'score 7 · Société Démo · Ville A - 00 · CDI', lien: lien || '', quand: '2026-10-19 12:0' + n, qui: 'Démo', comment: '', pourquoi: '' });
const mini = x => x.toLowerCase();
const A = 'Architecte de démonstration F/H', B = 'Chargé de projet exemple F/H', C = 'Dessinateur fictif F/H';
const COCKPIT = { maj: '2026-10-19', a_relire: [], statuts: {}, sante: {}, alertes: [
  ev(1, A, 'https://exemple.org/offre-1'), ev(4, A, 'https://exemple.org/offre-1'), ev(2, B), ev(3, C, 'https://exemple.org/offre-3') ] };
const carte = JSON.stringify({ 'espaces/travail': esp('Travail', 40, 40, [{ id: 'travail-r0', name: 'Candidatures', items: [] }]), 'meta/cockpit': COCKPIT, 'meta/layout': { mx: 50, my: 50, sx: -1.5, sy: -900, _m: Date.now() } });
for (const [nom, profil] of [['App téléphone', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }], ['App ordinateur', { viewport: { width: 1280, height: 900 } }]]) {
  console.log('— ' + nom);
  const ctx = await b.newContext(Object.assign({}, profil, { serviceWorkers: 'block', locale: 'fr-FR', timezoneId: 'Europe/Paris' }));
  await ctx.addInitScript(([c]) => { if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.clear(); localStorage.setItem('test:carte-de-vie-v1', c);
    ['hRap', 'compagnon', 'mouvements'].forEach(k => localStorage.setItem('test:' + k, '0')); ['compagnonChoisi', 'carte-de-vie-vu'].forEach(k => localStorage.setItem('test:' + k, '1')); } }, [carte]);
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1800);
  const choix = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('test:carte-de-vie-v1') || localStorage.getItem('carte-de-vie-v1')) || {})['meta/choix_offres'] || {}).liste || []);
  const ouvrir = async () => { await p.evaluate(() => window.__v227.ESSAI.ouvreVal()); await p.waitForTimeout(600); };
  const offres = () => p.locator('#valIn section.card', { hasText: "Offres d'emploi" });
  const offre = t => offres().locator('.vprop', { hasText: t });
  await ouvrir();
  ok(await offres().locator('.vprop').count() === 3, nom + ' : 3 offres affichées, chacune avec un bouton « Oui »');
  ok(await offres().locator('button', { hasText: 'Oui, je candidate' }).count() === 3, nom + ' : bouton « Oui, je candidate » sur chaque offre');
  await offre(A).locator('button', { hasText: 'Oui, je candidate' }).click(); await p.waitForTimeout(900);
  let L = await choix();
  ok(L.length === 1 && L[0].choix === 'oui' && L[0].lien === 'https://exemple.org/offre-1' && L[0].id === 'OFFRE_PERTINENTE|2026-10-19 12:01|' + A && L[0].objet === A + ' — Société Démo' && !!Date.parse(L[0].t), nom + ' : « Oui » écrit {id, objet « titre — entreprise », lien, choix oui, t} dans meta/choix_offres');
  ok(await offre(A).locator('button', { hasText: 'Candidature demandée' }).isDisabled(), nom + ' : le bouton est grisé (« Candidature demandée »)');
  ok(/prochain passage/.test(await offre(A).textContent()), nom + ' : message « le brouillon sera prêt au prochain passage »');
  await offre(B).locator('button', { hasText: 'Oui, je candidate' }).click(); await p.waitForTimeout(600);
  ok(/pas de lien : à traiter à la main/i.test(await offre(B).textContent()) && (await choix()).length === 1, nom + ' : offre sans lien https : « pas de lien : à traiter à la main », rien d\'écrit');
  await offre(C).locator('button', { hasText: 'Non merci' }).click(); await p.waitForTimeout(900);
  L = await choix();
  ok(L.length === 2 && L[1].choix === 'non' && L[1].lien === 'https://exemple.org/offre-3' && L[0].choix === 'oui', nom + ' : « Non merci » ajoute choix « non » sans effacer le « oui »');
  ok(!mini(await offres().textContent()).includes(mini(C)), nom + ' : l\'offre refusée disparaît');
  await p.reload(); await p.waitForTimeout(1800); await ouvrir();
  ok(await offre(A).locator('button', { hasText: 'Candidature demandée' }).isDisabled(), nom + ' : après rechargement, l\'offre demandée reste grisée (pas de seconde demande)');
  // le système signale le brouillon prêt
  await p.evaluate(() => { const k = localStorage.getItem('test:carte-de-vie-v1') ? 'test:carte-de-vie-v1' : 'carte-de-vie-v1', d = JSON.parse(localStorage.getItem(k)); d['meta/choix_offres'].liste[0].etat = 'brouillon_pret'; localStorage.setItem(k, JSON.stringify(d)); });
  await p.reload(); await p.waitForTimeout(1800); await ouvrir();
  ok(/Brouillon prêt/.test(await offre(A).textContent()), nom + ' : « Brouillon prêt » quand le système l\'indique');
  ok(err.length === 0, nom + ' : aucune erreur de page' + (err.length ? ' : ' + err[0] : ''));
  await ctx.close();
}
await b.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est vert'); process.exit(ko ? 1 : 0);
