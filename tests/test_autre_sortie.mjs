/* « Autre sortie » (prêt, don, échange… : la précision est dans la cause) et type de sortie INCONNU de cette version : seulement LUS, pas proposés à la
   saisie. L'animal est affiché SORTI, avec sa précision, jamais présent, sur PC et mobile : brebis, bélier, agnelle (registre), agneau. Ni vente, ni mort, ni
   perte ; compté dans les sorties et « autres sorties » ; sa mère devient attendue à la traite. Une fiche restée « active » est corrigée à la réception.
   Appareil bloqué par la version minimale : consultation seule, bandeau « Données peut-être incomplètes, mettez à jour » toujours visible. Jeu fictif. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
function jeu() {
  DB = migrateData({}); saveData = () => true; saveData.ecritStockage = false;
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456' }); DB.lots = [];
  const E = n => '2500000456' + n, entree = { id: 'en', type: 'Entrée', cause: 'Achat', date: '2024-10-01' };
  const f = (id, n, sorties, o) => Object.assign({ id, eid: E(n), statut: 'active', createdAt: 1, dateEntree: '2024-10-01', echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [], videesDefinitives: [],
    mouvements: [Object.assign({}, entree, { id: 'en' + id })].concat(sorties.map((m, i) => Object.assign({ id: 's' + id + i }, m))) }, o);
  const PRET = { type: 'Autre sortie', cause: 'Prêt <b>Marc</b>', date: '2026-12-10' }, FUTUR = { type: 'Mise en pension', cause: 'Chez un voisin', date: '2026-12-11' };
  const agneau = (n, sorties) => ({ id: 'l' + n, eid: E(n), sexe: 'Mâle', sanitaire: [], notes: [], mouvements: [{ id: 'n' + n, type: 'Entrée', cause: 'Naissance', date: '2026-11-05' }].concat(sorties) });
  DB.brebis = [f('P', '31001', [PRET]), f('F', '31002', [FUTUR]), f('M', '31003', [{ type: 'Mort', cause: 'Accident', date: '2026-12-12' }]), f('A', '31004', []),
    f('L', '31005', [], { agnelages: [{ id: 'mbL', date: '2026-11-05', campagne: 2026, lambs: [agneau('71001', [Object.assign({ id: 'x1' }, PRET)]), agneau('71002', [Object.assign({ id: 'x2' }, FUTUR)])] }] })];
  DB.beliers = [f('B', '41001', [PRET], { statut: 'actif' }), f('B2', '41002', [], { statut: 'actif' })];
  DB.agnelles = [];
  DB.registre = { brebis: {}, beliers: {}, agnelles: { [E('61001')]: { mouvements: [{ id: 'g1', type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-01-05' }, Object.assign({ id: 'g2' }, PRET)] } } };
  poserIdsElements(DB);
  window.CORRIGES = corrigerStatutsSortis(DB);
}
for (const pc of [true, false]) {
  const T = pc ? 'PC' : 'mobile';
  const ctx = await browser.newContext({ viewport: pc ? { width: 1400, height: 900 } : { width: 390, height: 844 } });
  if (pc) await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
  const page = await ctx.newPage(); await page.clock.install({ time: new Date('2026-12-24T09:00:00') });
  const erreurs = []; page.on('pageerror', e => erreurs.push(e.message));
  await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
  await page.evaluate(jeu);
  const app = () => page.evaluate(() => document.getElementById('app').innerText.replace(/\s+/g, ' '));

  // 1. statuts, présence, chiffres
  const r = await page.evaluate(() => {
    const S = id => DB.brebis.find(b => b.id === id), m = bilanReproductionCampagne(2026).mouvements, M = mortaliteBrebisCampagne(), T = bilanTechniqueData(), L = S('L').agnelages[0].lambs, reg = registreIndicateursPc().mouvements;
    return { corriges: CORRIGES, statuts: DB.brebis.map(b => libelleStatutBrebis(b)), belier: libelleStatutBrebis(DB.beliers[0]), agneaux: L.map(l => [l.statutFinal, devenirAgneauFiche(l, S('L'))]),
      presentes: DB.brebis.filter(estBrebisPresente).map(b => b.id), aLaDate: ['P', 'F', 'A'].map(id => estBrebisPresenteALaDate(S(id), new Date('2026-12-20'))), decl: declarationAnnuelleChiffres(2027).recensement,
      mortes: M.mortes, sorties: m.brebis.total.sorties, agn: [m.agneaux.adultes.males, m.agneaux.antenaises.males].map(x => [x.vendus, x.morts, x.pertes || 0, x.autresSorties || 0, x.presents]).reduce((a, b) => a.map((v, i) => v + b[i])),
      troupeau: [T.troupeau.sorties, T.troupeau.ventes, T.troupeau.mortes, T.troupeau.autres, T.troupeau.aDate], ecarts: T.ecarts.filter(e => /Troupeau/.test(e.texte)).length, accueil: ligneAgneauxSortis(agneauxCampagneRestants()),
      traite: situationTraiteCampagne(S('L')).code === 'attendue', reg: [reg.ventes, reg.morts, reg.autres], proposes: [...document.createElement('div').children].length, saisie: Object.values(CATEGORIE_ANIMAL_CONFIG).some(c => c.typeSortie.includes('Autre sortie')) };
  });
  eq(r.corriges, 6, T + ' : fiches restées actives corrigées à la réception');
  eq(r.statuts, ['Autre sortie', 'Autre sortie', 'Mort', 'Active', 'Active'], T + ' : statuts des brebis');
  eq(r.belier, 'Autre sortie', T + ' : bélier sorti');
  eq(r.agneaux, [['autre', 'Autre sortie · Prêt <b>Marc</b>'], ['autre', 'Autre sortie · Mise en pension · Chez un voisin']], T + ' : agneaux sortis, avec la précision');
  eq(r.presentes, ['A', 'L'], T + ' : jamais présentes'); eq(r.aLaDate, [false, false, true], T + ' : présence à une date');
  eq([r.decl.brebis, r.decl.beliers], [2, 1], T + ' : Déclaration, présents au 1er janvier');
  eq(r.mortes, 1, T + ' : mortalité : la seule morte');
  eq([r.sorties.total, r.sorties.ventes, r.sorties.mortes, r.sorties.pertes, r.sorties.autoconsommation, r.sorties.autres], [3, 0, 1, 0, 0, 2], T + ' : ni vente, ni perte, ni autoconsommation');
  eq(r.agn, [0, 0, 0, 2, 0], T + ' : agneaux : autres sorties'); eq(r.troupeau, [3, 0, 1, 2, 2], T + ' : Synthèse, troupeau'); eq(r.ecarts, 0, T + ' : aucun écart de contrôle');
  check(/2 autres sorties/.test(r.accueil), T + ' : Accueil : ' + r.accueil); check(r.traite, T + ' : mère attendue à la traite');
  eq(r.reg, [0, 1, 6], T + ' : registre : hors ventes, hors morts et pertes'); check(!r.saisie, T + ' : pas proposée à la saisie');

  // 2. écrans : liste des sorties, fiches, registre, texte échappé
  await page.evaluate(() => { ongletListeAnimaux.brebis = 'sorties'; render('list'); });
  let t = await app(); check(/Autre sortie/.test(t) && /Chez un voisin/.test(t), T + ' : onglet Sorties : ' + t.slice(0, 400));
  for (const id of ['P', 'F']) {
    await page.evaluate(i => render('detail', i), id); t = await app();
    check(t.includes(id === 'P' ? 'Autre sortie · Prêt <b>Marc</b>' : 'Autre sortie · Mise en pension · Chez un voisin'), T + ' : fiche ' + id + ' : ' + t.slice(0, 300));
  }
  await page.evaluate(() => { currentBelierId = 'B'; render('belier-detail'); }); t = await app(); check(t.includes('Autre sortie · Prêt'), T + ' : fiche bélier');
  await page.evaluate(() => { if (typeof agneauxMobileTab !== 'undefined') agneauxMobileTab = 'autres'; render('agneaux'); }); t = await app();
  check(t.includes('Autre sortie · Prêt <b>Marc</b>') && !/Sous la mère/.test(t), T + ' : liste Agneaux : ' + t.slice(0, 400));
  await page.evaluate(() => { registreView = 'mouvements'; render('registre'); }); t = await app();
  check(/Autre sortie/.test(t) && /Prêt <b>Marc<\/b>/.test(t) && /Mise en pension/.test(t), T + ' : registre');
  check(!(await page.evaluate(() => [...document.querySelectorAll('#app b')].some(b => b.textContent === 'Marc'))), T + ' : précision échappée');

  // 3. corriger la date garde le type et la précision ; Annuler la sortie d'un agneau le remet sous sa mère
  await page.evaluate(() => { render('detail', 'P'); editItem('mouvements', 1); });
  eq(await page.evaluate(() => [...document.querySelectorAll('.type-opt')].map(b => b.dataset.val).pop()), 'Autre sortie', T + ' : type montré pour modifier');
  await page.fill('#f-date', '2026-12-09'); await page.click('#btn-save-mouvement');
  await page.waitForTimeout(100);
  if (await page.$('#question-charte .btn-primary')) await page.click('#question-charte .btn-primary');
  eq(await page.evaluate(() => { const b = DB.brebis.find(x => x.id === 'P'), m = b.mouvements[1]; return [m.type, m.cause, m.date, b.statut]; }), ['Autre sortie', 'Prêt <b>Marc</b>', '2026-12-09', 'autre sortie'], T + ' : date corrigée, reste gardé');
  eq(await page.evaluate(() => { window.confirm = () => true; const l = DB.brebis.find(x => x.id === 'L').agnelages[0].lambs[0]; annulerSortieLamb(l, () => {}); return [l.statutFinal || null, l.mouvements.length]; }), [null, 1], T + ' : sortie d\'agneau annulée');

  // 4. appareil bloqué : bandeau visible en haut, même après défilement
  await page.evaluate(() => {
    window.__versionAppTest = 480; window.OvilogSync = Object.assign(window.OvilogSync || {}, { verrouVersion: () => ({ versionMinimale: 490 }) });
    for (let i = 0; i < 60; i++) DB.brebis.push(Object.assign({}, DB.brebis[3], { id: 'Z' + i, eid: '25000004563' + String(3000 + i) }));
    ongletListeAnimaux.brebis = 'actives'; render('list'); updateHeaderSyncBadge();
    const z = document.createElement('div'); z.style.height = '3000px'; document.getElementById('app').appendChild(z);
  });
  await page.waitForTimeout(100); await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(150);
  const b = await page.evaluate(() => { const z = document.getElementById('sync-bandeau'), q = z.getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect(); return { texte: z.innerText.replace(/\s+/g, ' '), haut: q.top, bas: q.bottom, h: h.bottom, y: scrollY, ecrit: ecrituresBloqueesVersion() }; });
  check(/Données peut-être incomplètes, mettez à jour/.test(b.texte) && /Mise à jour obligatoire/.test(b.texte) && /Mettre à jour/.test(b.texte), T + ' : texte du bandeau : ' + b.texte);
  check(b.y > 500 && b.haut >= b.h - 1 && b.haut < b.h + 40 && b.bas < 500, T + ' : bandeau toujours visible sous l\'en-tête : ' + JSON.stringify(b)); check(b.ecrit, T + ' : consultation seule');
  check(erreurs.length === 0, T + ' : erreurs JS : ' + erreurs.join(' | '));
  console.log('OK ' + T + ' : « Autre sortie » et type inconnu = animal sorti, avec sa précision ; bandeau de l\'appareil bloqué.');
  await ctx.close();
}
await browser.close();
