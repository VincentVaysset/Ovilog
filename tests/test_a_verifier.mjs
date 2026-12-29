/* « À vérifier » (PC, lot B du chantier Imports, 29/12/2026) : les lignes d'un contrôle laitier importé qu'Ovilog ne sait pas ranger ne se perdent plus.
   Import SIEOL et modèle Excel : brebis introuvable, plusieurs brebis possibles, ligne sans n°, lait mal écrit → DB.aVerifier ; pastille « N à vérifier »
   (Contrôle laitier, Accueil, Paramètres › Imports) seulement s'il y en a ; écran : choisir, taper le n°, retaper le lait, « Pas chez moi » ; valeur déjà
   là et différente = une question ; brebis au registre = dite ; Annuler = exactement comme avant ; même fichier importé deux fois = jamais en double ;
   changement de campagne : la ligne garde sa campagne. Échoue avec le code d'avant (lignes perdues). Jeu SYNTHÉTIQUE. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { xlsx } from './lib/classeur.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1200 } });
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage();
await p.clock.setFixedTime(new Date('2027-03-25T09:00:00'));
p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
const alertes = []; p.on('dialog', d => { alertes.push(d.message()); d.accept(); });
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
await p.evaluate(() => {
  DB = migrateData({});
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'Exploitation exemple', typeSuivi: 'cls', nbControlesSuivi: 4 });
  const mk = (id, eid, court) => ({ id, eid, numeroCourtTravailSieol: court || null, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], agnelages: [{ id: 'mb' + id, date: '2026-11-02', campagne: 2026, codeRepro: 'MN', lambs: [] }], controleLaitier: [] });
  DB.brebis = [mk('b1', '250000045620043', '543'), mk('b2', '250000045620101', '601'), mk('b3', '250000045621140', '2140'), mk('b4', '250000001221140', '2140'), mk('b5', '250000045641088')];
  DB.brebis[4].controleLaitier.push({ id: 'cl5', controle: 1, quantite: 900, anomalie: null, date: '2027-02-12', campagne: 2026 });
  DB.registre.brebis['250000045619333'] = { numeroCourtTravailSieol: '933', agnelages: [], sanitaire: [], mouvements: [] };
  saveData(DB);
});
const pastille = async vue => { await p.evaluate(v => { if (v === 'parametres') parametresTab = 'imports'; render(v); }, vue); return p.evaluate(() => { const b = document.getElementById('pastille-a-verifier'); return b ? b.textContent : null; }); };
const etat = () => p.evaluate(() => JSON.stringify(Object.assign({}, DB, { aVerifier: DB.aVerifier })));
const cl = id => p.evaluate(i => DB.brebis.find(b => b.id === i).controleLaitier.map(c => [c.controle, c.quantite, c.anomalie, c.date, c.campagne]), id);
const lignes = () => p.$$eval('#av-table tbody tr', l => l.map(tr => [...tr.cells].slice(0, 4).map(td => td.innerText.replace(/\s+/g, ' ').trim())));
const stocke = () => p.evaluate(() => JSON.parse(localStorage.getItem('troupeau_data_v1')).aVerifier.length);
for (const v of ['home', 'controle-laitier', 'parametres']) eq(await pastille(v), null, v + ' : pas de pastille quand il n\'y a rien');

// ---------- 1. Import SIEOL : 2 brebis retrouvées, 4 lignes gardées à vérifier ----------
const CAHIER = ['numero_visuel_sieol;ctl1_ml;ctl1_anomalie;num_lactation', '543;1200;;2', '601;1300;8;1', '3059;900;;1', '2140;1480;;3', '488;1100;;2', '933;700;;4'].join('\n');
const RESUME = ['num_controle;date_controle;lait_total;lait_controle;nb_brebis;nb_ech;coef_ac', '1;12/02/2027;400;300;6;6;1,33'].join('\n');
async function importerSieol() {
  await p.evaluate(() => render('import-controle-laitier-sieol'));
  await p.setInputFiles('#import-cl-resume-file', { name: 'resume.csv', mimeType: 'text/csv', buffer: Buffer.from(RESUME, 'latin1') });
  await p.setInputFiles('#import-cl-cahier-file', { name: 'cahier.csv', mimeType: 'text/csv', buffer: Buffer.from(CAHIER, 'latin1') });
  await p.waitForSelector('#btn-confirm-import-cl:not(.hidden)');
}
await importerSieol();
check(/4 lignes iront dans « À vérifier »/.test(await p.textContent('#import-a-verifier')), 'aperçu : les 4 lignes annoncées');
eq(await stocke(), 0, 'rien d\'écrit avant la confirmation');
await p.click('#btn-confirm-import-cl'); await p.waitForTimeout(200);
check(/4 lignes à vérifier/.test(alertes.pop() || ''), 'confirmation : 4 lignes à vérifier');
eq(await cl('b1'), [[1, 1200, null, '2027-02-12', 2026]], 'brebis retrouvée importée'); eq(await stocke(), 4, '4 lignes enregistrées sur l\'appareil');
check(await p.isVisible('.sup-snack'), 'bandeau Annuler après l\'import');
// même fichier importé une 2e fois : jamais en double
await importerSieol(); await p.click('#btn-confirm-import-cl'); await p.waitForTimeout(200);
eq(await stocke(), 4, 'même fichier importé deux fois : toujours 4 lignes');
for (const v of ['home', 'parametres', 'controle-laitier']) eq(await pastille(v), '4 à vérifier', v + ' : pastille');
await p.click('#pastille-a-verifier');
eq(await lignes(), [['3059 ligne 4', 'C1 · 12/02/2027', '900 mL', 'Inconnue dans Ovilog'], ['2140 ligne 5', 'C1 · 12/02/2027', '1480 mL', '2 brebis possibles'], ['488 ligne 6', 'C1 · 12/02/2027', '1100 mL', 'À confirmer'],
  ['933 ligne 7', 'C1 · 12/02/2027', '700 mL', 'Cette brebis est au registre']], 'écran : une ligne par n° du fichier');
eq(await p.$$eval('#av-table tr:nth-child(2) .av-choisir', l => l.map(b => b.textContent)), ['n°21140 · FR 000456 21140 · n° de travail 2140', 'n°21140 · FR 000012 21140 · n° de travail 2140 · achetée'], 'les brebis possibles, avec leurs 11 chiffres');

// ---------- 2. Régler : deux brebis au même n°, Annuler exact, n° tapé ----------
let avant = await etat();
await p.click('#av-table tr:nth-child(2) .av-choisir >> nth=1');
eq(await cl('b4'), [[1, 1480, null, '2027-02-12', 2026]], 'la brebis choisie reçoit son lait'); eq(await cl('b3'), [], 'l\'autre 2140 : rien'); eq(await stocke(), 3, 'ligne réglée');
eq(await p.evaluate(() => DB.cahierControleLaitier.find(c => c.eid === '250000001221140').numLactation), '3', 'n° de lactation repris');
await p.click('#sup-snack-annuler');
eq(JSON.parse(await etat()), JSON.parse(avant), 'Annuler : exactement comme avant');
await p.click('#av-table tr:nth-child(2) .av-choisir >> nth=1');
await p.fill('#av-table tr:nth-child(1) .av-champ', '99999'); await p.click('#av-table tr:nth-child(1) .av-valider');
check(/Aucune brebis ne porte ce n°/.test(await p.textContent('#av-table tr:nth-child(1) .rt-apercu')), 'n° inconnu : dit, rien d\'écrit'); eq(await stocke(), 3, 'rien d\'écrit');
await p.fill('#av-table tr:nth-child(1) .av-champ', 'FR 000456 21140'); await p.press('#av-table tr:nth-child(1) .av-champ', 'Enter');
eq(await cl('b3'), [[1, 900, null, '2027-02-12', 2026]], 'n° officiel tapé puis Entrée'); eq(await p.evaluate(() => DB.brebis[2].numeroCourtTravailSieol), '2140', 'un n° de travail déjà noté n\'est jamais remplacé');
// valeur déjà enregistrée et différente : une question ; à côté = rien ; « Garder Ovilog » ; « Remplacer »
avant = await etat();
await p.click('#av-table tr:nth-child(1) .av-choisir');
check(/900 mL/.test(await p.textContent('#question-charte')) && /1100 mL/.test(await p.textContent('#question-charte')), 'question : les deux valeurs');
await p.mouse.click(5, 5); await p.waitForTimeout(100);
eq(JSON.parse(await etat()), JSON.parse(avant), 'toucher à côté : rien n\'est fait');
await p.click('#av-table tr:nth-child(1) .av-choisir'); await p.click('#qc-non');
eq(await cl('b5'), [[1, 900, null, '2027-02-12', 2026]], '« Garder Ovilog »'); await p.click('#sup-snack-annuler');
await p.click('#av-table tr:nth-child(1) .av-choisir'); await p.click('#qc-oui');
eq(await cl('b5'), [[1, 1100, null, '2027-02-12', 2026]], '« Remplacer »'); eq(await p.evaluate(() => DB.brebis[4].controleLaitier[0].id), 'cl5', 'le contrôle garde son identifiant');
eq(await p.evaluate(() => DB.brebis[4].numeroCourtTravailSieol), '488', 'n° du fichier retenu pour le prochain import');
// brebis au registre : ligne à retirer
await p.click('#av-table .av-retirer'); eq(await stocke(), 0, 'ligne retirée'); check(/Rien à vérifier/.test(await p.textContent('#app')), 'plus rien à vérifier');
eq(await pastille('controle-laitier'), null, 'pastille partie');

// ---------- 3. Modèle Excel : lait mal écrit, ligne sans n° ----------
const V = '';
const rows = [['Contrôle laitier'], [V], [V], ['Date du contrôle', V, '12/02/2027', '12/03/2027'], ['N° officiel (ou EID)', 'N° de travail', 'Contrôle 1', 'Contrôle 2'],
  [V, '543', '1200', '1,4'], [V, '601', '1300/08', '1250/8'], [V, V, V, '777']];
const buf = xlsx([{ nom: 'Contrôle laitier', lignes: rows }]);
await p.evaluate(() => render('import-controle-laitier-modele'));
await p.setInputFiles('#import-cl-modele-file', { name: 'modele.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(buf) });
await p.waitForSelector('#import-a-verifier');
check(/3 lignes iront dans « À vérifier »/.test(await p.textContent('#import-a-verifier')), 'modèle : 3 lignes annoncées');
check(await p.isVisible('#btn-confirm-import-cl-modele'), 'import possible : il y a des lignes à garder');
await p.click('#btn-confirm-import-cl-modele'); await p.waitForTimeout(200);
await p.click('#pastille-a-verifier');
eq((await lignes()).map(l => [l[0], l[1], l[2], l[3]]), [['543 ligne 6', 'C2 · 12/03/2027', 'écrit « 1,4 »', 'Lait mal écrit'], ['601 ligne 7', 'C2 · 12/03/2027', 'écrit « 1250/8 »', 'Lait mal écrit'], ['— ligne 8', 'C2 · 12/03/2027', '777 mL', 'Ligne sans n°']], 'modèle : texte exact du fichier');
await p.click('#av-table tr:nth-child(1) .av-choisir');
check(/Tapez le lait du C2 en mL/.test(await p.textContent('#av-table tr:nth-child(1) .rt-apercu')), 'lait vide : dit, rien d\'écrit'); eq((await cl('b1')).length, 1, 'rien d\'écrit');
// une réception redessine l'écran : le lait déjà tapé reste
await p.fill('#av-table tr:nth-child(1) .av-lait-champ', '1400'); await p.evaluate(() => render('a-verifier'));
eq(await p.inputValue('#av-table tr:nth-child(1) .av-lait-champ'), '1400', 'texte tapé gardé au redessin');
await p.click('#av-table tr:nth-child(1) .av-choisir');
eq(await cl('b1'), [[1, 1200, null, '2027-02-12', 2026], [2, 1400, null, '2027-03-12', 2026]], 'lait retapé enregistré');
await p.fill('#av-table tr:nth-child(1) .av-lait-champ', '1250/08'); await p.click('#av-table tr:nth-child(1) .av-choisir');
eq((await cl('b2'))[1], [2, 1250, 8, '2027-03-12', 2026], 'lait et code retapés');

// ---------- 4. Écriture refusée par l'appareil : « NON enregistrée », puis Réessayer = une seule fois ----------
await p.fill('#av-table tr:nth-child(1) .av-champ', '488');
await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'troupeau_data_v1') throw new Error('plein'); return window.__set.call(this, k, v); }; });
await p.click('#av-table tr:nth-child(1) .av-valider'); await p.waitForTimeout(150);
check(/NON enregistrée/.test(await p.textContent('body')), 'refus de l\'appareil : dit');
await p.evaluate(() => { Storage.prototype.setItem = window.__set; });
await p.click('text=Réessayer'); await p.waitForTimeout(150);
eq((await cl('b5')).filter(c => c[0] === 2), [[2, 777, null, '2027-03-12', 2026]], 'Réessayer : écrit une seule fois'); eq(await stocke(), 0, 'ligne réglée');

// ---------- 5. Changement de campagne : la ligne garde sa campagne ; rappel jamais bloquant ----------
await p.evaluate(() => { DB.aVerifier = [{ id: 'av1', importId: 'x', creeLe: '2027-03-25', document: 'controle', source: 'sieol', campagne: 2026, ligne: 9, numero: '3059', controles: [{ n: 3, date: null, quantite: 800, anomalie: null }] }]; saveData(DB); render('confirmation-nouvelle-campagne'); });
check(/1 ligne de contrôle laitier à vérifier/.test(await p.textContent('#carte-a-verifier')), 'rappel sur « Vérifier avant de valider »');
await p.evaluate(() => { DB.campagneDebut = 2027; saveData(DB); render('a-verifier'); });
check(/campagne 2027/.test((await lignes())[0][1]), 'campagne de la ligne affichée');
await p.fill('.av-champ', '488'); await p.press('.av-champ', 'Enter');
eq((await cl('b5')).filter(c => c[0] === 3), [[3, 800, null, null, 2026]], 'le lait va dans SA campagne, jamais dans la nouvelle');
// texte d'un fichier toujours échappé
await p.evaluate(() => { DB.aVerifier = [{ id: 'av2', importId: 'x', campagne: 2027, ligne: 2, numero: '<img src=x onerror=alert(1)>', controles: [{ n: 1, date: null, brut: '"><b id=pirate>' }] }]; render('a-verifier'); });
eq(await p.$$eval('#av-table img, #pirate', l => l.length), 0, 'texte du fichier échappé');
// téléphone : ni pastille ni écran
const m = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await m.goto(URL_APP, { waitUntil: 'load' }); await m.waitForTimeout(300);
eq(await m.evaluate(() => { DB = migrateData({}); DB.campagneDebut = 2026; DB.aVerifier = [{ id: 'a', campagne: 2026, ligne: 1, numero: '1', controles: [{ n: 1, quantite: 1 }] }]; render('home'); const a = !!document.getElementById('pastille-a-verifier'); render('a-verifier'); return [a, currentView]; }), [false, 'home'], 'téléphone : rien');
await browser.close();
console.log('test_a_verifier OK');
