/* filtreEntonnoir : logique pure (types date, nombre, classe, liste ; valeur inconnue ; « sans … » ; cumul en ET dans l'ordre posé, compte à chaque
   niveau ; filtre modifié gardé à sa place ; filtre retiré au milieu) puis affichage PC (sur le pré-tri des agnelles) : icône entonnoir surlignée,
   fenêtre « Annuler » = filtres exactement comme avant, « Filtrer », bandeau avec × et « Supprimer tous les filtres », filtres effacés en quittant l'écran.
   Jeu fictif. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const erreurs = [];
const pc = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
pc.on('pageerror', e => erreurs.push(e.message));
await pc.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
await pc.goto(URL_APP, { waitUntil: 'load' }); await pc.waitForTimeout(300);

// ---- 1. logique pure
const r = await pc.evaluate(() => {
  const cols = [
    { cle: 'd', libelle: 'Née le', type: 'date', valeur: x => x.d },
    { cle: 'n', libelle: 'Lact.', type: 'nombre', unite: 'L', valeur: x => x.n },
    { cle: 'c', libelle: 'Classe', type: 'classe', valeur: x => x.c },
    { cle: 'l', libelle: 'Repro', type: 'liste', options: [['IA', 'IA'], ['MN', 'MN'], ['', 'Sans code']], valeur: x => x.l },
    { cle: 'a', libelle: 'Anomalies', type: 'liste', valeur: x => x.a }
  ];
  const L = [
    { id: 1, d: '2026-11-02', n: 412, c: 1, l: 'IA', a: ['3'] },
    { id: 2, d: '2026-11-10', n: 318, c: 4, l: 'MN', a: [] },
    { id: 3, d: '2026-11-19', n: null, c: null, l: '', a: ['3', '8'] },
    { id: 4, d: '', n: '250', c: 2, l: 'IA', a: ['8'] }
  ];
  const ids = (filtres) => appliquerEntonnoir(L, filtres, cols).lignes.map(x => x.id);
  const P = (cle, op, extra) => Object.assign({ cle, op }, extra || {});
  const cumul = appliquerEntonnoir(L, [P('d', 'avant', { v: '2026-11-15' }), P('c', 'infEg', { v: '3' })], cols);
  let f = poserFiltreEntonnoir([], P('d', 'avant', { v: '2026-11-15' }));
  f = poserFiltreEntonnoir(f, P('c', 'infEg', { v: '3' }));
  f = poserFiltreEntonnoir(f, P('d', 'apres', { v: '2026-11-01' }));   // modifié : garde sa place (1er)
  return {
    avant: ids([P('d', 'avant', { v: '2026-11-15' })]), apres: ids([P('d', 'apres', { v: '2026-11-05' })]),
    entre: ids([P('d', 'entre', { v: '2026-11-10', v2: '2026-11-01' })]), sansDate: ids([P('d', 'sans')]),
    inf: ids([P('n', 'inf', { v: '320' })]), supEg: ids([P('n', 'supEg', { v: '318' })]), sansNb: ids([P('n', 'sans')]),
    classeInf: ids([P('c', 'infEg', { v: '2' })]), classeEg: ids([P('c', 'egal', { v: '4' })]), classeSup: ids([P('c', 'supEg', { v: '2' })]), sansClasse: ids([P('c', 'sans')]),
    liste: ids([P('l', 'parmi', { valeurs: ['MN', ''] })]), listeMulti: ids([P('a', 'parmi', { valeurs: ['8'] })]), aucune: ids([P('a', 'parmi', { valeurs: [''] })]),
    niveaux: cumul.niveaux.map(n => n.n), lignes: cumul.lignes.map(x => x.id),
    ordre: f.map(x => x.cle + ':' + x.op), retire: retirerFiltreEntonnoir(f, 'd').map(x => x.cle),
    complets: [filtreEntonnoirComplet(P('d', 'entre', { v: '2026-11-01' }), cols[0]), filtreEntonnoirComplet(P('n', 'inf', { v: 'abc' }), cols[1]), filtreEntonnoirComplet(P('c', 'egal', { v: '5' }), cols[2]), filtreEntonnoirComplet(P('l', 'parmi', { valeurs: [] }), cols[3]), filtreEntonnoirComplet(P('c', 'sans'), cols[2]), filtreEntonnoirComplet(P('n', 'supEg', { v: '1,5' }), cols[1])],
    libelles: [libelleFiltreEntonnoir(P('d', 'avant', { v: '2026-11-15' }), cols[0]), libelleFiltreEntonnoir(P('c', 'infEg', { v: '3' }), cols[2]), libelleFiltreEntonnoir(P('n', 'supEg', { v: '300' }), cols[1]), libelleFiltreEntonnoir(P('l', 'parmi', { valeurs: ['IA', ''] }), cols[3]), libelleFiltreEntonnoir(P('c', 'sans'), cols[2])],
    options: optionsListeEntonnoir(cols[4], L)
  };
});
eq([r.avant, r.apres, r.entre, r.sansDate], [[1, 2], [2, 3], [1, 2], [4]], 'date : avant, après, entre (bornes dans les deux sens, comprises), sans date ; date inconnue jamais remplie');
eq([r.inf, r.supEg, r.sansNb], [[2, 4], [1, 2], [3]], 'nombre : inférieur à, supérieur ou égal à (texte « 250 » lu), sans valeur');
eq([r.classeInf, r.classeEg, r.classeSup, r.sansClasse], [[1, 4], [2], [2, 4], [3]], 'classe : ≤, =, ≥, sans classe');
eq([r.liste, r.listeMulti, r.aucune], [[2, 3], [3, 4], [2]], 'liste : une valeur cochée suffit, valeur multiple, case vide');
eq([r.niveaux, r.lignes], [[2, 1], [1]], 'cumul en ET : compte à chaque niveau');
eq([r.ordre, r.retire], [['d:apres', 'c:infEg'], ['c']], 'filtre modifié gardé à sa place ; retiré, les suivants restent');
eq(r.complets, [false, false, false, false, true, true], 'filtres incomplets refusés, « sans » et 1,5 acceptés');
eq(r.libelles, ['Née le avant le 15/11/2026', 'Classe ≤ 3', 'Lact. ≥ 300 L', 'Repro : IA ou Sans code', 'Classe : sans classe'], 'libellés en mots simples');
eq(r.options, [['3', '3'], ['8', '8'], ['', '—']], 'options d\'une liste d\'après les valeurs présentes');

// ---- 2. affichage PC (pré-tri des agnelles)
await pc.evaluate(() => {
  DB = migrateData({}); saveData = function () { return true; }; DB.campagneDebut = 2026; DB.campagneInitialisee = true;
  const mere = (i, date, code, nb) => ({ id: 'm' + i, eid: '25000000451' + String(1000 + i), numeroCourtTravailSieol: String(600 + i), statut: 'active', mouvements: [], sanitaire: [],
    agnelages: [{ id: 'a' + i, date, campagne: 2026, codeRepro: code, lambs: Array.from({ length: nb }, (_, k) => ({ id: 'l' + i + k, eid: '2500000045' + String(71000 + i * 3 + k), sexe: k === 0 ? 'Femelle' : 'Mâle' })) }] });
  DB.brebis = [mere(1, '2026-11-02', 'IA', 2), mere(2, '2026-11-04', 'MN', 1), mere(3, '2026-11-19', 'IA', 1), mere(4, '2026-11-06', 'MN', 1)];
  DB.bilanLactation = [1, 4, 4, 2].map((c, i) => ({ eid: DB.brebis[i].eid, campagne: 2025, lactTotale: [412, 318, 300, 350][i], classeParQuart: c }));
  DB.agnelles = []; DB.lots = []; triPcEtat = null; render('agnelles');
});
const nbLignes = () => pc.evaluate(() => document.querySelectorAll('#ta-table-atrier tr[data-eid]').length);
eq(await nbLignes(), 4, '4 agnelles à trier');
check(await pc.isVisible('.fe-bandeau.vide'), 'sans filtre : ligne d\'aide');
eq(await pc.evaluate(() => [...document.querySelectorAll('#ta-table-atrier th .fe-btn')].map(b => b.getAttribute('aria-label'))), ['Filtrer Née le', 'Filtrer Portée', 'Filtrer Repro', 'Filtrer Classe mère', 'Filtrer Lact. mère', 'Filtrer ISOL père', 'Filtrer Proposition'], 'entonnoir sur les colonnes filtrables (le libellé trie toujours)');
check(await pc.evaluate(() => !!document.querySelector('#ta-table-atrier th .fe-btn svg') && !/⏷/.test(document.querySelector('#ta-table-atrier tr').textContent)), 'icône SVG, pas de caractère');
// date : avant le 15/11
await pc.click('.fe-btn[data-fe-col="date"]');
check(await pc.isVisible('#fe-panneau') && await pc.evaluate(() => document.querySelector('.fe-btn[data-fe-col="date"]').classList.contains('on')), 'fenêtre ouverte, icône surlignée');
await pc.fill('#fe-v', '2026-11-15');
await pc.click('#fe-filtrer');
eq(await nbLignes(), 3, 'née avant le 15/11 : 3');
// classe ≤ 3 : cumul
await pc.click('.fe-btn[data-fe-col="classe"]');
await pc.selectOption('#fe-v', '3');
await pc.click('#fe-filtrer');
eq(await nbLignes(), 2, 'cumul : classe ≤ 3 → 2');
eq(await pc.evaluate(() => [...document.querySelectorAll('.fe-chip')].map(c => c.querySelector('.fe-chip-lib').textContent + '|' + c.querySelector('.fe-n').textContent)), ['Née le avant le 15/11/2026|3', 'Classe mère ≤ 3|2'], 'bandeau : chaque filtre avec son compte, dans l\'ordre');
check(/4 pas encore triées/.test(await pc.textContent('.fe-bandeau')), 'bandeau : point de départ');
// Annuler : filtres exactement comme avant le clic
await pc.click('.fe-btn[data-fe-col="classe"]');
await pc.selectOption('#fe-op', 'sans');
await pc.click('#fe-annuler');
eq([await nbLignes(), await pc.evaluate(() => JSON.stringify(etatEntonnoir('pretri').filtres))], [2, JSON.stringify([{ cle: 'date', op: 'avant', v: '2026-11-15' }, { cle: 'classe', op: 'infEg', v: '3' }])], 'Annuler : filtres inchangés');
// filtre incomplet : message, rien de posé
await pc.click('.fe-btn[data-fe-col="repro"]');
await pc.click('#fe-filtrer');
check(/Cochez au moins une valeur/.test(await pc.textContent('#fe-panneau')), 'liste sans case cochée : message');
await pc.click('#fe-annuler');
// × retire un filtre au milieu
await pc.click('.fe-x[data-fe-retirer="date"]');
eq(await nbLignes(), 2, '× sur la date : reste classe ≤ 3 (2)');
await pc.click('.fe-tout');
eq(await nbLignes(), 4, 'Supprimer tous les filtres');
// effacés en quittant l'écran
await pc.click('.fe-btn[data-fe-col="lact"]'); await pc.selectOption('#fe-op', 'supEg'); await pc.fill('#fe-v', '320'); await pc.click('#fe-filtrer');
eq(await nbLignes(), 2, 'lactation ≥ 320 L');
await pc.evaluate(() => { render('home'); render('agnelles'); });
eq(await nbLignes(), 4, 'filtres effacés en quittant l\'écran');
check(!erreurs.length, 'aucune erreur JS ' + erreurs.join(' | '));
await browser.close();
console.log('test_filtre_entonnoir : OK');
