/* Lignes d'exemple des modèles Excel : JAMAIS importées.
   Chaque modèle embarqué (MODELES_IMPORT) est importé TEL QUEL, exemples compris : aucune ligne à enregistrer, rien d'écrit,
   ligne grise « N lignes d'exemple du modèle laissées de côté » ; les exemples des ANCIENNES versions (déjà téléchargées) sont reconnus aussi ;
   une ligne d'exemple modifiée par l'éleveur, elle, est lue normalement. Boutons des cartes d'import : « Importer un fichier Excel » en vert partout.
   Jeu SYNTHÉTIQUE (indicatif 000456), aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier, texteImport } from './lib/porte_import.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1400 } });
await ctx.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test', refocus: () => {} }; });
const p = await ctx.newPage();
p.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
p.on('dialog', d => d.accept());
await p.goto(URL_APP, { waitUntil: 'load' }); await p.waitForTimeout(300);
const prep = () => p.evaluate(() => {
  DB = migrateData({}); window.__saves = 0; window.__s0 = window.__s0 || saveData; saveData = d => { window.__saves++; return window.__s0(d); };
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'Exploitation exemple', typeSuivi: 'cls', nbControlesSuivi: 4 });
  // de VRAIES brebis portant les n° des exemples : rien ne doit leur être écrit
  const mk = (id, eid, court) => ({ id, eid, numeroCourtTravailSieol: court, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [], modesRepro: [], agnelages: [], controleLaitier: [] });
  DB.brebis = [mk('b1', '250000045620601', '601'), mk('b2', '250000045620602', '602'), mk('b3', '250000045620603', '603'), mk('b4', '250000045620501', '501'), mk('b5', '250000045659001', '')];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} }; DB.lactationModele = [];
  window.__avant = JSON.stringify(DB);
});
const XM = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const modele = cle => p.evaluate(c => Array.from(base64VersOctets(MODELES_IMPORT[c].b64)), cle);
// 1. chaque modèle importé tel quel : exemples laissés de côté, rien d'écrit
for (const cle of ['controle-laitier', 'correspondance-sieol', 'nouveaux-animaux']) {
  await prep();
  await deposerImport(p, enFichier('modele.xlsx', Uint8Array.from(await modele(cle))), { reponses: ['C1', 'Mon troupeau de départ', 'Oui, achetés'], enregistrer: false });
  const txt = await texteImport(p);
  check(!/250105|00000051001|00000123987|00000189234|00000055102|000000 51001|000001 23987|1\s?620/.test(txt), cle + ' : aucun exemple à l\'écran : ' + txt.slice(0, 400));
  check(!(await p.$('#ic-enregistrer, #ia-enregistrer')), cle + ' : rien à enregistrer');
  eq(await p.evaluate(() => JSON.stringify(DB) === window.__avant && window.__saves === 0), true, cle + ' : rien d\'écrit');
}
await prep(); await p.evaluate(() => render('import-lactation-modele')); await p.waitForTimeout(150);
await p.setInputFiles('#import-lact-modele-file', enFichier('modele.xlsx', Uint8Array.from(await modele('lactation-cls')))); await p.waitForTimeout(700);
check(!/285,4/.test(await p.textContent('#app')) && await p.$eval('#btn-confirm-import-lact-modele', b => b.classList.contains('hidden') || b.disabled), 'lactation : aucun exemple, rien à confirmer');
eq(await p.evaluate(() => JSON.stringify(DB) === window.__avant && window.__saves === 0), true, 'lactation : rien d\'écrit');

// 2. anciens exemples (modèles déjà téléchargés) reconnus, ligne modifiée importée
await prep();
await deposerImport(p, enFichier('ancien.xlsx', { 'Contrôle laitier': [['Ovilog'], [], [], ['', '', '05-12-2026', '05-01-2027', '05-02-2027'], ['EID', 'N° de travail', 'Contrôle 1', 'Contrôle 2', 'Contrôle 3'], ['', '250103', '09', '', '1200'], ['', '250104', '07', '1400', '900'], ['', '601', '1500', '1300', '1060'], ['↑ Exemples…']] }), { enregistrer: false });
check(/Brebis reconnues 1 À vérifier 0/.test(await texteImport(p)), 'anciens exemples (09 et 07 sans barre) retirés, la ligne modifiée (601, 1500) gardée : ' + await texteImport(p));

// 2 bis. titres et dates (à tirets) des anciens modèles déjà téléchargés : exemples jamais créés, lignes remplies lues sans question de colonne
{
  const V = [['Ovilog'], [], [], []], EX = { Brebis: [['achetée', '00000123987', '03-01-2026', 'actif', '00000011042', '00000203253'], ['née', '00000051001', '12-09-2026', 'actif', '', '', '259001', '59001']], 'Béliers': [['achetée', '00000298877', '05-09-2026', 'actif', '', '', 'AB-2024-17'], ['née', '00000189234', '03-01-2026', 'actif']], Agnelles: [['achetée', '00000298877', '05-09-2026', '00000123987'], ['née', '00000055102', '01-09-2026', '', '00000051001', '255102', '55102']] };
  for (const [id, compl, court, libre] of [['Numéro EID complet (11 ou 15 chiffres)', 'Numéro long travail SIEOL', 'Numéro court travail SIEOL', 'Numéro travail SIEOL (facultatif, format libre)'], ['EID (11 ou 15 chiffres)', 'N° de travail complet', 'N° de travail', 'N° de travail (facultatif, format libre)']]) {
    const T = { Brebis: ['Origine', id, 'Date d\'entrée (JJ-MM-AAAA)', 'Statut', 'Père (facultatif)', 'Mère (facultatif)', compl, court], 'Béliers': ['Origine', id, 'Date d\'entrée (JJ-MM-AAAA)', 'Statut', 'Père (facultatif)', 'Mère (facultatif)', libre], Agnelles: ['Origine', id, 'Date (tri ou entrée) (JJ-MM-AAAA)', 'Père (facultatif)', 'Mère (facultatif)', compl, court] };
    const classeur = plus => Object.fromEntries(Object.keys(T).map(k => [k, [...V, T[k], ...EX[k], ...(k === 'Brebis' ? plus : [])]]));
    await prep(); await deposerImport(p, enFichier('ancien.xlsx', classeur([])), { enregistrer: false });
    check(/Aucune ligne à importer dans ce fichier/.test(await texteImport(p)), id + ' : ancien modèle pas rempli : ' + await texteImport(p));
    await deposerImport(p, enFichier('ancien.xlsx', classeur([['achetée', '00078953001', '10-01-2027', 'actif', '', '', '', '301']])), { reponses: ['Des animaux achetés'] });
    eq(await p.evaluate(() => DB.brebis.filter(b => b.eid.includes('000789')).map(b => [b.eid, b.dateEntree, b.numeroCourtTravailSieol]).concat([[DB.brebis.length - JSON.parse(window.__avant).brebis.length, DB.beliers.length, DB.agnelles.length]])), [['250000078953001', '2027-01-10', '301'], [1, 0, 0]], id + ' : la ligne remplie seule est créée');
  }
  for (const [id, court] of [['Numéro EID complet (11 chiffres)', 'Numéro SIEOL (court ou long)'], ['Numéro EID complet (11 chiffres)', 'N° de travail (ou complet)'], ['EID (11 chiffres, facultatif)', 'N° de travail']]) {
    await prep(); const { questions } = await deposerImport(p, enFichier('ancien.xlsx', { 'Contrôle laitier': [['Ovilog'], [], [], ['', '', '05-12-2026'], [id, court, 'Contrôle 1 (mL[/code])', 'Contrôle 2 (mL[/code])', 'Contrôle 3 (mL[/code])'], ['', '250101', '1440', '1300', '1060'], ['', '601', '1500']] }), { enregistrer: false });
    eq(questions, [], court + ' : ancien modèle reconnu, sans question'); check(/Brebis reconnues 1 À vérifier 0/.test(await texteImport(p)), court + ' : ' + await texteImport(p));
  }
}

// 3. boutons des cartes : « Importer un fichier Excel » vert partout
await prep();
await p.evaluate(() => { parametresTab = 'imports'; render('parametres'); }); await p.waitForTimeout(400);
const boutons = await p.$$eval('.prm-import .prm-actions .btn-primary', bs => bs.map(b => b.textContent));
eq([...new Set(boutons)].sort(), ['Importer', 'Importer un fichier Excel'], 'libellés des boutons d\'import (verts ; « Importer » : contrôle laitier, tout fichier)');
check(!(await p.$$eval('.prm-import .prm-actions .btn-secondary', bs => bs.some(b => /Importer/.test(b.textContent)))), 'aucun bouton d\'import blanc');

await browser.close();
console.log('OK test_exemples_modeles');
