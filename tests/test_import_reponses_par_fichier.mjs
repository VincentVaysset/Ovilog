/* IMPORT D'UN CONTRÔLE LAITIER : ce qu'Ovilog retient, et ce qu'il ne retient JAMAIS (retouches du lot C, 30/12/2026 ; PC).
   1. Pour chaque genre de fichier : importer le C2 en répondant aux questions, puis le C3 avec les MÊMES titres : le C3 est rangé en C3, le C1 et le C2 ne bougent pas. Seules
      les réponses qui décrivent le genre sont retenues (colonnes, litres ou mL, traite ou jour, zéros) ; une réponse interdite retenue par une version d'avant n'est plus lue.
   2. « Quel contrôle ? » : les contrôles prévus dans Paramètres, puis « Autre » jusqu'à C8. 3. Fichier corrigé : jamais enregistré sans réponse, et la réponse ne vaut que
   pour ce qui était affiché. 4. Deux laits pour une brebis : ce que devient l'autre ligne est dit (aperçu et écran « À vérifier »).
   Échoue avec le code d'avant (« Lait 1 » et le fichier sans titres rangeaient le C2 et le C3 en C1). Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
const check = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const b = await chromium.launch(LAUNCH), ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }), err = [];
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2027-05-25T09:00:00'));
p.on('pageerror', e => err.push(e.message)); p.on('dialog', d => { err.push('boîte : ' + d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(200);
const T = ['418', '556', '601', '605', '3125', '702'];
const troupeau = (o = {}) => p.evaluate(([T, o]) => {
  document.querySelectorAll('.modal-overlay, .sup-snack').forEach(x => x.remove()); localStorage.removeItem('ovilog_journal_import');
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-08-01'; DB.campagneInitialisee = true; DB.reponsesImports = o.reponses || {};
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', nbControlesSuivi: 3, indicatifMarquage: '000456' }, o.exploitation);
  DB.brebis = T.map((t, i) => ({ id: 'b' + i, eid: '2500000456' + (51000 + i), numeroCourtTravailSieol: t, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], agnelages: [],
    controleLaitier: o.vide ? [] : [{ id: 'c' + i, controle: 1, quantite: 1000, anomalie: null, date: '2027-02-12', campagne: 2026 }] }));
  saveData(DB); importControle = null; render('controle-laitier');
}, [T, o]);
let dernier = 0;
const clic = async s => { await p.waitForTimeout(Math.max(0, 850 - (Date.now() - dernier))); await p.click(s); dernier = Date.now(); await p.waitForTimeout(60); };
const deposer = async (nom, lignes) => { await p.evaluate(() => { document.getElementById('depot-controle')?.remove(); ouvrirDepotControle(false); }); await p.setInputFiles('#depot-fichier', { name: nom, mimeType: 'application/octet-stream', buffer: Buffer.from(xlsx([{ nom: 'Feuil1', lignes }])) }); await p.waitForTimeout(120); };
const texte = s => p.$eval(s || '#app', e => e.innerText.replace(/\s+/g, ' ').trim()), est = async s => !!(await p.$(s)), titre = () => p.textContent('#app .imp-titre');
const questions = () => p.$$eval('#ic-questions .imp-q', l => l.map(e => e.textContent));
const toucher = (q, lib) => p.evaluate(([q, l]) => { const Q = [...document.querySelectorAll('.imp-question')].find(x => x.querySelector('.imp-q').textContent.includes(q)); if (!Q) return; const c = [...Q.querySelectorAll('.ic-choix')].find(x => x.querySelector('b').textContent === l); if (!c) throw new Error('choix absent : ' + l); c.click(); }, [q, lib]);
const laits = () => p.evaluate(() => DB.brebis.map(x => x.controleLaitier.map(c => 'C' + c.controle + ' ' + c.quantite + (c.anomalie ? '/' + c.anomalie : '') + ' ' + c.date).sort().join(', ')));
const retenues = () => p.evaluate(() => Object.values(DB.reponsesImports || {}));

// ---------- 1. C2 puis C3, mêmes titres ----------
const DATES = { 2: ['2027-03-26', '26/03/2027'], 3: ['2027-05-14', '14/05/2027'] }, ML = { 2: 1200, 3: 900 };
const RETENUES = ['numero:colonne', 'lait:colonne', 'lait:laquelle', 'codes:colonnes', 'colonnes', 'lait:unite', 'lait:unite-titre', 'lait:sorte', 'zeros'];
// nom, lignes du fichier du contrôle n, réponses de l'éleveur { bout de la question: réponse }, questions du C3, ce qui est retenu
const CAS = [
  ['« Lait 1 » chaque mois', (n, v) => [['N° brebis', 'Lait 1'], ...v.map(x => [x[0], String(x[1])])], {}, ['Quel contrôle, et quelle date ?'], []],
  ['aucun titre', (n, v) => v.map(x => [x[0], String(x[1])]), {}, ['Quel contrôle, et quelle date ?'], ['colonnes']],
  ['titre inconnu', (n, v) => [['N° brebis', 'Mesure'], ...v.map(x => [x[0], String(x[1])])], {}, ['Quel contrôle, et quelle date ?'], ['lait:colonne']],
  ['titre inconnu avec un n° qui change', (n, v) => [['N° brebis', 'Mesure ' + n], ...v.map(x => [x[0], String(x[1])])], {}, ['Quel contrôle, et quelle date ?'], ['lait:colonne']],
  ['la date pour titre', (n, v) => [['N° brebis', DATES[n][1]], ...v.map(x => [x[0], String(x[1])])], { 'c\'est quel contrôle': 'C' }, [`Le lait du ${DATES[3][1]}, c'est quel contrôle ?`], []],
  ['en litres, sans le dire', (n, v) => [['N° brebis', 'Lait à la traite'], ...v.map(x => [x[0], String(x[1] / 1000).replace('.', ',')])], {}, ['Quel contrôle, et quelle date ?'], ['lait:unite']],
  ['traite ou jour, pas dit', (n, v) => [['N° brebis', 'Lait'], ...v.map(x => [x[0], String(x[1])])], { 'Ce lait, c\'est': 'Le lait de la traite' }, ['Quel contrôle, et quelle date ?'], ['lait:sorte']],
  ['deux colonnes de lait', (n, v) => [['N° brebis', 'Lait brut', 'Lait corrigé'], ...v.map(x => [x[0], String(x[1]), String(x[1] + 200)])], { Laquelle: 'Lait brut' }, ['Quel contrôle, et quelle date ?'], ['lait:laquelle']],
  ['deux colonnes au même titre', (n, v) => [['N° brebis', 'Lait', 'Lait'], ...v.map(x => [x[0], String(x[1] + 200), String(x[1])])], { Laquelle: 'x2' }, ['Laquelle est le lait du contrôle, à la traite ?', 'Quel contrôle, et quelle date ?'], []],
  ['date du contrôle en jour ou mois', (n, v) => [['N° brebis', 'Date contrôle', 'Lait à la traite'], ...v.map(x => [x[0], n === 2 ? '05/03/2027' : '06/05/2027', String(x[1])])], {}, null, []]
];
for (const [nom, fichier, reponses, qC3, garde] of CAS) {
  await troupeau();
  for (const n of [2, 3]) {
    await deposer('controle.xlsx', fichier(n, T.map((t, i) => [t, ML[n] + i * 20])));
    if (n === 3 && qC3) eq(await questions(), qC3, nom + ' : questions du C3');
    for (let tour = 0; tour < 3 && await est('#ic-questions'); tour++) {
      for (const [q, r] of Object.entries(reponses)) if (r === 'x2') await p.evaluate(() => { const l = document.querySelectorAll('#ic-q-lait-laquelle .ic-choix'); if (l.length) l[1].click(); }); else await toucher(q, r === 'C' ? 'C' + n : r);
      await toucher('Quel contrôle', 'C' + n);
      await p.$$eval('.ic-date', (l, d) => l.forEach(i => { if (!i.value) { i.value = d; i.oninput(); } }), DATES[n][0]);
      await clic('#ic-continuer');
    }
    check((await titre()).startsWith('Contrôle laitier n° ' + n + ' du ') && (await titre()).endsWith(' · campagne 2027') && !(await est('#ic-deja')), nom + ', C' + n + ' : ' + await titre());
    await clic('#ic-enregistrer');
  }
  const d = nom.startsWith('date du contrôle') ? { 2: '2027-03-05', 3: '2027-05-06' } : { 2: DATES[2][0], 3: DATES[3][0] };
  eq(await laits(), T.map((t, i) => `C1 1000 2027-02-12, C2 ${1200 + i * 20} ${d[2]}, C3 ${900 + i * 20} ${d[3]}`), nom + ' : le C3 est en C3, le C1 et le C2 n\'ont pas bougé');
  eq((await retenues()).flatMap(r => Object.keys(r)), garde, nom + ' : ce qui est retenu');
  check((await retenues()).every(r => Object.entries(r).every(([k, v]) => RETENUES.includes(k) && !/\d/.test(v))), nom + ' : jamais un n° ni une date : ' + JSON.stringify(await retenues()));
}
// « Non, ce n'est pas ça » à un fichier sans titres : le lait est redemandé, jamais pris quand même, jamais retenu
await troupeau(); await deposer('x.xlsx', T.map((t, i) => [t, String(1200 + i * 20)])); await toucher('Est-ce bien ça', 'Non'); await toucher('Quel contrôle', 'C2'); await p.fill('.ic-date', '2027-03-26'); await clic('#ic-continuer');
check((await questions()).includes('Où est le lait dans ce fichier ?'), '« Non » : la question suivante montre les colonnes : ' + await questions());
// réponses interdites retenues par la version d'avant : plus lues, effacées au prochain enregistrement
const fichier = CAS[0][1](3, T.map((t, i) => [t, 900 + i * 20])), cle = await p.evaluate(() => cleReponsesImport('cahier|n brebis,lait #'));
await troupeau({ reponses: { [cle]: { 'controle:numeros': 'oui', 'controle:premier': 2, 'controle:lequel': 2, campagne: 2025, 'dates:controle': 'mj', 'lait:sorte': 'traite' } } }); await deposer('controle.xlsx', fichier);
eq(await questions(), ['Quel contrôle, et quelle date ?'], 'n° du contrôle retenu avant : redemandé');
await toucher('Quel contrôle', 'C3'); await p.fill('.ic-date', '2027-05-14'); await clic('#ic-continuer'); eq(await titre(), 'Contrôle laitier n° 3 du 14/05/2027 · campagne 2027', 'le contrôle choisi');

// ---------- 2. « Quel contrôle ? » : les contrôles prévus, puis « Autre » ----------
const visibles = () => p.$$eval('#ic-q-controle .opt-btn:not(.hidden)', l => l.map(x => x.querySelector('b').textContent)), simple = CAS[0][1](2, T.map((t, i) => [t, 1200 + i * 20]));
await troupeau({ vide: true }); await deposer('a.xlsx', simple); eq(await visibles(), ['C1', 'C2', 'C3', 'Autre'], 'CLS, 3 prévus');
await p.click('.ic-autre-n'); eq(await visibles(), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'], '« Autre » ouvre jusqu\'à C8'); await toucher('Quel contrôle', 'C5'); await p.fill('.ic-date', '2027-05-14'); await clic('#ic-continuer'); check(/n° 5 du 14\/05\/2027/.test(await titre()), 'C5 choisi');
await troupeau({ vide: true, exploitation: { typeSuivi: 'clo', nbControlesSuivi: 6 } }); await deposer('a.xlsx', simple); eq((await visibles()).join(' '), 'C1 C2 C3 C4 C5 C6 Autre', 'CLO, 6 prévus');
await troupeau({ vide: true, exploitation: { typeSuivi: null } }); await deposer('a.xlsx', simple); eq((await visibles()).join(' '), 'C1 C2 C3 C4 C5 C6 C7 C8', 'suivi pas réglé : tous');
await troupeau({ vide: true }); await deposer('a.xlsx', [['Contrôle n° 4 du 14/05/2027'], [], ...simple]); check((await visibles()).includes('C8') && await texte('#ic-q-controle .selected') === 'C4', 'C4 écrit dans le fichier : montré, coché');
await deposer('a.xlsx', CAS[4][1](2, T.map((t, i) => [t, 1200 + i * 20]))); eq(await p.$$eval('#ic-q-controle-premier .opt-btn:not(.hidden)', l => l.map(x => x.querySelector('b').textContent)), ['C1', 'C2', 'C3', 'Autre'], 'même chose pour « Le lait du …, c\'est quel contrôle ? »');

// « C'est bon, continuer » sans rien toucher : rien n'est décidé seul, le n° deviné est seulement marqué « proposé »
const bas = () => texte('#ic-message'), reste = async m => check(await est('#ic-questions') && !(await est('#ic-apercu')), m + ' : la question reste');
const clair = [['N° brebis', 'Lait à la traite'], ...simple.slice(1)];
await troupeau(); await deposer('a.xlsx', clair); eq([await p.$$eval('#ic-q-controle .selected', l => l.length), await p.$$eval('#ic-q-controle .opt-btn', l => l.filter(x => /proposé/.test(x.textContent)).map(x => x.querySelector('b').textContent)), await p.inputValue('.ic-date')], [0, ['C2'], ''], 'rien de coché');
await clic('#ic-continuer'); eq(await bas(), 'Touchez le n° du contrôle et tapez sa date.', 'ni n°, ni date'); await reste('ni n°, ni date'); await clic('#ic-sans-date'); eq(await bas(), 'Touchez le n° du contrôle.', '« sans la date » ne choisit pas le n° non plus');
await toucher('Quel contrôle', 'C1'); eq(await p.inputValue('.ic-date'), '2027-02-12', 'C1 déjà enregistré : sa date'); await toucher('Quel contrôle', 'C2'); eq(await p.inputValue('.ic-date'), '', 'C2 : pas de date connue, jamais celle du C1');
await clic('#ic-continuer'); eq(await bas(), 'Tapez la date, ou touchez « Continuer sans la date ».', 'pas de date'); await reste('pas de date');
await deposer('a.xlsx', CAS[4][1](2, T.map((t, i) => [t, 1200 + i * 20]))); await clic('#ic-continuer'); check(/^Répondez d'abord : Le lait du 26\/03\/2027, c'est quel contrôle/.test(await bas()), 'date pour titre : ' + await bas()); await reste('date pour titre');

// ---------- 3. Fichier corrigé : rien sans réponse, et la réponse ne vaut que pour ce qui était affiché ----------
const deux = (a, c) => [['N° brebis', 'C1 du 12/02/2027 traite (mL)', 'C2 du 26/03/2027 traite (mL)'], ...T.map((t, i) => [t, String(a + i * 20), String(c + i * 20)])];
await troupeau(); const avant = await p.evaluate(() => JSON.stringify(DB)); await deposer('c.xlsx', deux(1100, 1300)); await clic('#ic-enregistrer');
check(/« Remplacer » ou « Garder Ovilog »/.test(await texte('#ic-message')) && await p.evaluate(() => JSON.stringify(DB)) === avant && !(await est('#ic-enregistrer[disabled]')), 'sans réponse : rien d\'écrit, la question est montrée');
await clic('.ic-controle[data-n="1"]'); check(!(await est('#ic-deja')), 'C1 décoché : plus de différence'); await clic('.ic-controle[data-n="1"]');
await clic('.ic-deja[data-v="fichier"]'); check(await est('.ic-deja.selected'), 'réponse gardée'); await p.evaluate(() => { DB.brebis[0].controleLaitier.push({ id: 'z', controle: 2, quantite: 700, anomalie: null, date: '2027-03-26', campagne: 2026 }); importControle.analyse = null; render('import-controle-laitier'); });
check(!(await est('.ic-deja.selected')) && await est('#ic-deja'), 'une différence de plus : la question est reposée'); await clic('#ic-annuler');

// ---------- 4. Deux laits pour une brebis ----------
await troupeau({ vide: true });
const double = [['N° brebis', 'C2 du 26/03/2027 traite (mL)', 'Code'], ['418', '1000', ''], ['556', '1200', ''], ['556', '1450', '08'], ['601', '1100', '']];
await deposer('d.xlsx', double); eq(await p.$$eval('#av-table .av-choisir', l => l.map(x => x.textContent.replace(/\s/g, ' '))), ['Garder 1 200 mL', 'Garder 1 450 mL / 08'], 'on choisit un lait');
await clic('.av-choisir >> nth=0');
check(/556 : 1 200 mL gardé \(ligne 3\)\. L'autre ligne \(ligne 4, 1 450 mL \/ 08\) reste à vérifier\./.test(await texte('.imp-reglees')), 'ce que devient l\'autre ligne : ' + await texte('.imp-reglees'));
check(/1 200 mL gardé pour cette brebis\. Cette ligne n'est pas enregistrée : retirez-la, ou tapez le n° de la bonne brebis\./.test(await texte('#av-table tbody tr')), 'dit aussi sur la ligne : ' + await texte('#av-table tbody tr'));
await clic('.av-choisir'); check(/1 450 mL \/ 08 gardé \(ligne 4\)\. L'autre ligne \(ligne 3, 1 200 mL\) reste/.test(await texte('.imp-reglees')), 'l\'autre lait touché : c\'est lui qui est gardé');
await clic('.av-retirer'); check(/ligne 3 \(1 200 mL\) laissée de côté/.test(await texte('.imp-reglees')) && /Tout est vérifié/.test(await texte('#ic-averifier')), 'retirée : dit'); await clic('#ic-enregistrer');
eq(await laits(), ['C2 1000 2027-03-26', 'C2 1450/8 2027-03-26', 'C2 1100 2027-03-26', '', '', ''], 'un seul lait par brebis');
// réglé plus tard, dans « À vérifier »
await troupeau({ vide: true }); await deposer('d.xlsx', double); await clic('#ic-enregistrer'); await clic('#pastille-a-verifier'); await clic('.av-choisir >> nth=0');
check(/556 : C2 enregistré · l'autre ligne \(1 450 mL \/ 08\) reste à vérifier/.test(await texte('#sup-snack, .tri-snack')), 'message : ' + await texte('#sup-snack, .tri-snack'));
check(/1 200 mL gardé pour cette brebis/.test(await texte('#av-table tbody tr')) && await p.evaluate(() => DB.aVerifier.length) === 1, 'l\'autre ligne est toujours là, avec l\'explication');
await clic('.av-retirer'); eq([(await laits())[1], await p.evaluate(() => DB.aVerifier.length)], ['C2 1200 2027-03-26', 0], 'retirée : le lait gardé ne change pas');

// ---------- 5. Paramètres › Imports ----------
await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); }); check(/Fichiers du technicien ou fichiers Excel au modèle Ovilog/.test(await texte()), 'phrase de Paramètres › Imports');
eq(err, [], 'aucune erreur, aucune boîte du système');
await b.close(); console.log('test_import_reponses_par_fichier : OK');
