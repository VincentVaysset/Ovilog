/* Affichage des fiches (24/12), PC et mobile, aucune donnée réécrite :
   1. naissance : date connue = « née le 05/11/2026 », sinon « campagne 2027 » (chiffre de la boucle), jamais « née en 2027 » ;
   2. agnelle hors lot : aucune pastille « MN » (valeur par défaut) ; en lot IA, sa pastille reste ; la règle commune (bilans) ne change pas ;
   3. parent : n° vert souligné seulement s'il ouvre une fiche, noir sans lien sinon ;
   4. tri PC, colonne État : de l'espace autour de la pastille et de la date. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
const eq = (a, b, m) => assert.deepEqual(a, b, m), check = (v, m) => assert.ok(v, m);
const browser = await chromium.launch(LAUNCH); let erreurs = [];
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile', ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 900 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.setFixedTime(new Date('2026-12-24T10:00:00'));
  page.on('pageerror', e => erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL_APP); await page.waitForTimeout(300);
  const avant = await page.evaluate(() => {
    DB = migrateData({}); saveData = () => true; DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
    DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' });
    const t = Date.parse('2026-12-15'), ent = (d, c) => [{ id: 'm' + Math.random(), type: 'Entrée', cause: c, date: d }];
    const f = (id, nat, o) => Object.assign({ id, eid: '2500' + nat, statut: 'active', createdAt: t, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], mouvements: [] }, o);
    DB.lots = [{ id: 'lia', nom: 'Lot IA test', type: 'reproduction', mode: 'IA', date: '2026-12-16', membres: ['250000045671003'], campagneMisesBas: 2026 }];
    DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
    DB.brebis = [f('b1', '00045651005', { createdAt: 1, dateEntree: '2025-10-01', agnelages: [{ id: 'ag', date: '2026-11-05', campagne: 2026, codeRepro: 'IA', lambs: [{ id: 'l2', sexe: 'Femelle', eid: '250000045671002', triStatut: 'gardée', mouvements: [] }] }] }),
      f('b2', '00078941006', { createdAt: 1, dateEntree: '2025-10-01', mere: '00078911111', pere: '00045641041' })];
    DB.beliers = [f('r1', '00045641041', { createdAt: 1, statut: 'actif', dateEntree: '2025-10-01' })];
    DB.agnelles = [
      f('achetee', '00078971001', { origine: 'achetée', dateEntree: '2026-12-15', mere: '00078961005', pere: '00045641041', mouvements: ent('2026-12-15', 'Import Nouveaux animaux (achetée)') }),
      f('nee', '00045671002', { origine: 'née', dateEntree: '2026-12-01', motherEid: '250000045651005', mouvements: [{ id: 'n', type: 'Naissance', date: '2026-11-05' }] }),
      f('lot', '00045671003', { origine: 'achetée', dateEntree: '2026-12-15', modesRepro: [{ id: 'e', mode: 'IA', date: '2026-12-16', campagne: 2026, lotId: 'lia' }], mouvements: ent('2026-12-15', 'Achat') })];
    return JSON.stringify(DB);
  });
  const ouvrir = (vue, id, onglet) => page.evaluate(([v, i, o]) => {
    if (v === 'agnelle-detail') { currentAgnelleId = i; ficheAgnelleTabId = i; ficheAgnelleTab = o; render(v); }
    else if (v === 'belier-detail') { currentBelierId = i; render(v); if (typeof ficheBelierTab !== 'undefined') { ficheBelierTab = o; render(v); } }
    else { render('detail', i); ficheBrebisTab = o; render('detail', i); }
    return document.getElementById('app').innerText.replace(/\s+/g, ' ');
  }, [vue, id, onglet]);
  const parents = () => page.evaluate(() => [...document.querySelectorAll('.gen-parent strong')].map(s => { const c = getComputedStyle(s); return [s.textContent, c.color, c.textDecorationLine]; }));
  const VERT = 'rgb(47, 110, 68)', NOIR = 'rgb(43, 38, 28)';

  // 1. naissance
  const jamais = (t, q) => check(!/n[ée]e? en 20\d\d|Naissance en 20\d\d|an\(s\) \(20\d\d\)/i.test(t), T + ' : ' + q + ' : jamais « née en AAAA » : ' + t.slice(0, 300));
  const a = await ouvrir('agnelle-detail', 'achetee', 'ident'), n = await ouvrir('agnelle-detail', 'nee', 'ident');
  jamais(a, 'agnelle achetée'); jamais(n, 'agnelle née ici');
  if (pc) { check(/campagne 2027 · 0 an/.test(a) && /Naissance campagne 2027/.test(a), 'PC : agnelle achetée sans date : ' + a); check(/née le 05\/11\/2026 · 0 an/.test(n) && /Naissance 05\/11\/2026, sur l'exploitation/.test(n), 'PC : agnelle née ici : ' + n); }
  const b = await ouvrir('detail', 'b2', pc ? 'ensemble' : 'ident'), r = await ouvrir('belier-detail', 'r1', pc ? 'ensemble' : 'ident');
  jamais(b, 'brebis'); jamais(r, 'bélier');
  check(pc ? /campagne 2024 · 3 ans/.test(b) : /3 an\(s\) \(campagne 2024\)/i.test(b), T + ' : brebis sans date : ' + b); check(pc ? /campagne 2024 · 3 ans/.test(r) : /3 an\(s\) \(campagne 2024\)/i.test(r), T + ' : bélier sans date : ' + r);
  eq(await page.evaluate(() => [ficheAgnelleDonnees(DB.agnelles[0]), ficheAgnelleDonnees(DB.agnelles[1]), ficheBelierDonnees(DB.beliers[0]), ficheBrebisDonnees(DB.brebis[1])].map(d => d.identite.find(l => l[0] === 'Naissance')[1])),
    ['campagne 2027', '05/11/2026, sur l\'exploitation', 'campagne 2024', 'campagne 2024'], T + ' : mêmes textes dans les PDF des fiches');
  eq(await page.evaluate(() => [age('250000078971001'), anneeNaissance('250000078971001'), age('250000045641041')]), [0, 2027, 3], T + ' : âge en campagnes (test_age_campagne), millésime inchangé');

  // 2. MN par défaut
  const tag = () => page.evaluate(() => [...document.querySelectorAll('.compact-tag')].map(x => x.textContent));
  await ouvrir('agnelle-detail', 'achetee', 'ident'); eq(await tag(), [], T + ' : agnelle achetée hors lot : pas de « MN »');
  await ouvrir('agnelle-detail', 'nee', 'ident'); eq(await tag(), [], T + ' : agnelle née ici hors lot : pas de « MN »');
  await ouvrir('agnelle-detail', 'lot', 'ident'); eq(await tag(), ['IA'], T + ' : agnelle en lot IA : « IA » reste');
  eq(await page.evaluate(() => codeReproActuel(DB.brebis[1], null, true)), { code: 'MN', style: 'echec' }, T + ' : règle commune des bilans inchangée');

  // 3. parents
  await ouvrir('agnelle-detail', 'achetee', 'genealogie');
  eq(await parents(), [['FR 000789 61005', NOIR, 'none'], ['FR 000456 41041', VERT, 'underline']], T + ' : mère extérieure en noir, père chez nous en vert souligné');
  await page.click('.gen-parent strong.gen-parent-lien'); eq(await page.evaluate(() => [currentView, currentBelierId]), ['belier-detail', 'r1'], T + ' : le n° souligné ouvre la fiche');
  await ouvrir('agnelle-detail', 'nee', 'genealogie');
  eq(await parents(), [['FR 000456 51005', VERT, 'underline']], T + ' : mère de l\'agnelle née ici : lien');
  await ouvrir('detail', 'b2', pc ? 'ensemble' : 'ident');
  eq((await parents()).map(x => x.slice(1)), [[NOIR, 'none'], [VERT, 'underline']], T + ' : fiche brebis : même règle');

  // 4. tri PC › Gardées : la pastille et la date ne touchent pas les bords de la ligne
  if (pc) {
    await page.evaluate(() => render('agnelles')); await page.evaluate(() => document.querySelector('.tri-onglet[data-onglet="gardees"]').click());
    const m = await page.evaluate(() => [...document.querySelectorAll('.tri-etat')].map(e => { const l = e.closest('td').getBoundingClientRect(), p = e.querySelector('.pc-pill').getBoundingClientRect(), d = e.querySelector('small').getBoundingClientRect(); return [p.top - l.top, l.bottom - d.bottom, d.top - p.bottom].map(x => Math.round(x)); }));
    check(m.length === 2 && m.every(x => x[0] >= 6 && x[1] >= 6 && x[2] >= 2 && x[2] <= 6 && Math.abs(x[0] - x[1]) <= 2), 'PC : espace autour de la pastille et de la date (haut, bas, entre) : ' + JSON.stringify(m));
  }
  eq(await page.evaluate(() => JSON.stringify(DB)), avant, T + ' : aucune donnée réécrite');
  await ctx.close();
}
eq(erreurs, [], 'aucune erreur JavaScript');
await browser.close();
console.log('test_naissance_affichee : OK (naissance, pastille MN, parents, colonne État, PC et mobile)');
