/* Refonte Paramètres, partie 4 : Imports (PC uniquement). Une carte par import (Correspondance SIEOL, Contrôle laitier, Lactation, Nouveaux animaux) : description, colonnes attendues
   avec ligne d'exemple LUES dans le vrai fichier modèle embarqué, état du dernier import (« aucun » avant le premier ; date · campagne · lignes ensuite, mémorisé sur l'appareil), boutons distincts
   « Télécharger le modèle » (le fichier .xlsx d'origine, octet pour octet) et « Importer un fichier » (ouvre l'écran d'import existant, logique inchangée). Lactation selon CLS / CLO.
   Aucune rubrique Imports sur mobile. Plus d'aperçu en images ni de ❔. Import réel de bout en bout avec les vrais modèles (Correspondance SIEOL, Lactation). saveData REMPLACÉ. */
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'fs';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier } from './lib/porte_import.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1100 }, acceptDownloads: true });
const page = await ctx.newPage();
await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
const alertes = [];
page.on('dialog', d => { alertes.push(d.message()); d.accept(); });
await page.goto(URL_APP, { waitUntil: 'load' }); await page.waitForTimeout(300);
const jeu = (typeSuivi) => page.evaluate((ts) => {
  localStorage.removeItem('ovilog_derniers_imports');
  window.__saves = 0; DB = migrateData({}); window.__s0 = window.__s0 || saveData; saveData = function (d) { window.__saves++; return window.__s0(d); };
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.exploitation = { ...DB.exploitation, typeSuivi: ts };
  const b = (n, court) => ({ id: 'b' + n, eid: '250 0000121' + n, statut: 'active', numeroCourtTravailSieol: court || null, mouvements: [], sanitaire: [], echographies: [], notes: [], agnelages: [], createdAt: 1 });
  DB.brebis = [b('51001', null), b('51002', null)];
  parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres');
}, typeSuivi);
const attendreApercus = () => page.waitForFunction(() => document.querySelectorAll('.prm-import').length > 0 && [...document.querySelectorAll('.prm-apercu')].every(z => z.querySelector('table')), null, { timeout: 15000 });
const apercu = (cle) => page.evaluate(c => ({ th: [...document.querySelectorAll(`#apercu-${c} th`)].map(e => e.textContent), td: [...document.querySelectorAll(`#apercu-${c} td`)].map(e => e.textContent) }), cle);

// ---- 1. cartes, colonnes lues dans les vrais modèles
await jeu('cls'); await attendreApercus();
eq(await page.evaluate(() => [...document.querySelectorAll('.prm-import .prm-titre')].map(e => e.textContent)), ['N° de travail', 'Contrôle laitier', 'Lactation', 'Nouveaux animaux', 'Inséminations', 'Cellules par brebis · CLS'], '6 cartes d\'import (suivi CLS) : SIEOL et modèle Excel du contrôle laitier dans UNE carte');
eq(await page.evaluate(() => [...document.querySelectorAll('.prm-import .prm-titre + .prm-note')].map(e => e.textContent)), ['Associe à chaque brebis et agnelle son n° de travail (et son n° de travail complet), par son n° officiel.', "Lait et anomalies des contrôles, par brebis. Suivi CLS : 4 contrôles prévus par campagne (Paramètres › Exploitation) ; les contrôles présents dans le fichier sont trouvés tout seuls.", 'Lactation totale et indicateurs de la campagne en cours (suivi CLS ou CLO).', 'Le fichier crée les fiches manquantes et complète les fiches existantes. Trois feuilles : Brebis, Béliers, Agnelles.', 'Papier de l\'inséminateur (CLS) : un fichier, deux onglets, les béliers (code IA, n° officiel, ISOL) et les brebis inséminées (n°, code IA), relié au lot IA choisi.', 'Comptage cellulaire de chaque brebis (papier du contrôle) : pendant un contrôle ou hors contrôle, en cellules ou en milliers de cellules. Plusieurs échantillons par campagne, jamais deux le même jour pour une brebis.'], 'une ligne de description par carte');
eq(await apercu('correspondance-sieol'), { th: ['N° officiel (ou EID)', "N° d'ordre", 'N° de travail complet', 'N° de travail'], td: ['00000051001', '51001', '259001', '59001'] }, 'Correspondance SIEOL : colonnes + exemple du vrai modèle');
eq(await apercu('controle-laitier'), { th: ['N° officiel (ou EID), facultatif', 'N° de travail', 'Contrôle 1 (mL[/code])', 'Contrôle 2 (mL[/code])', 'Contrôle 3 (mL[/code])', 'Contrôle 4 (mL[/code])', 'Contrôle 5 (mL[/code])', 'Contrôle 6 (mL[/code])', 'Contrôle 7 (mL[/code])', 'Contrôle 8 (mL[/code])'], td: ['—', '601', '1440', '1300', '1060', '—', '—', '—', '—', '—'] }, 'Contrôle laitier : colonnes C1 à C8 + exemple');
eq(await apercu('lactation'), { th: ['N° de travail', 'Lactation totale (L, campagne)', 'Jours de traite (campagne)', 'Lactation moyenne', 'Classe par quart'], td: ['501', '285.4', '178', '258', '4'] }, 'Lactation CLS : colonnes + exemple');
eq((await apercu('nouveaux-animaux')).th, ['Origine', 'N° officiel (ou EID)', "Date d'entrée (JJ/MM/AAAA)", 'Statut', 'Père (facultatif)', 'Mère (facultatif)', 'N° de travail complet', 'N° de travail', 'Provenance (vendeur, facultatif)'], 'Nouveaux animaux : colonnes de la feuille Brebis');
check((await apercu('nouveaux-animaux')).td[0] === 'née' && (await apercu('nouveaux-animaux')).td[4] === '—', 'Nouveaux animaux : exemple (cellules vides = —)');
check(await page.evaluate(() => !document.getElementById('app').textContent.includes('❔') && !document.querySelector('[data-apercu-modele]') && !document.querySelector('img[src^="data:image/png"]:not(.logo-img)')), 'plus de ❔ ni d\'aperçu en images');
eq(await page.evaluate(() => [...document.querySelectorAll('.prm-import')].map(c => [...c.querySelectorAll('.prm-actions .btn')].map(b => b.textContent + (b.classList.contains('btn-primary') ? '*' : '')))), [['Télécharger le modèle', 'Mode d\'emploi', 'Importer un fichier Excel*'], ['Télécharger le modèle', 'Mode d\'emploi', 'Importer*'], ['Télécharger le modèle', 'Mode d\'emploi', 'Importer un fichier Excel*'], ['Télécharger le modèle', 'Mode d\'emploi', 'Importer un fichier Excel*'], ['Télécharger le modèle', 'Mode d\'emploi', 'Importer un fichier Excel*'], ['Télécharger le modèle', 'Mode d\'emploi', 'Importer un fichier Excel*']], 'boutons de chaque carte (Télécharger le modèle, Mode d\'emploi, Importer) (un seul pour la carte « fichiers SIEOL » : des CSV exportés de SIEOL, pas de modèle à télécharger)');
eq(await page.evaluate(() => [...document.querySelectorAll('[id^="dernier-"]')].map(e => e.textContent)), ['aucun', 'aucun', 'aucun', 'aucun', 'aucun', 'aucun'], 'dernier import : « aucun » au départ');
eq(await apercu('inseminations'), { th: ['Code IA', 'N° officiel', 'ISOL', 'N° brebis', 'Code IA'], td: ['40518', '000012 40518', '112,5', '21045', '40518'] }, 'Inséminations : deux onglets (Béliers, Brebis inséminées) + exemple fictif (indicatif en 00)');
console.log('OK 1 : 5 cartes (contrôle laitier : SIEOL + modèle Excel), description, colonnes et exemples lus dans les vrais modèles, deux boutons, « aucun ».');

// ---- 2. Lactation CLO / non suivi
await jeu('clo'); await attendreApercus();
eq((await apercu('lactation')).th.slice(4), ['Index ISOL', 'Index production'], 'Lactation CLO : colonnes du modèle CLO');
await jeu(null); await page.waitForTimeout(400);
check(await page.evaluate(() => !document.getElementById('import-lactation') && /apparaît quand le type de suivi laitier est CLS ou CLO/.test(document.getElementById('imports-note-lactation').textContent)), 'sans suivi CLS/CLO : pas de carte Lactation, explication affichée');
console.log('OK 2 : Lactation selon CLS / CLO, règle conservée avec explication.');

// ---- 3. télécharger le modèle : le fichier d'origine, octet pour octet
await jeu('cls'); await attendreApercus();
// copies des modèles d'origine versionnées avec les tests (tests/fixtures/modeles)
const dossier = new URL('./fixtures/modeles/', import.meta.url).pathname;
const orig = (n) => existsSync(dossier + n) ? readFileSync(dossier + n) : null;
const attendus = { 'correspondance-sieol': 'Modele_Correspondance_SIEOL.xlsx', 'controle-laitier': 'Modele_Controle_Laitier.xlsx', 'lactation': 'Modele_Lactation_CLS.xlsx', 'nouveaux-animaux': 'Modele_Nouveaux_Animaux.xlsx' };
for (const [cle, nomFichier] of Object.entries(attendus)) {
  const dl = page.waitForEvent('download', { timeout: 10000 });
  await page.click(`#import-${cle} .btn-modele-import`);
  const d = await dl;
  eq(d.suggestedFilename(), nomFichier, 'nom du fichier téléchargé (' + cle + ')');
  const chemin = await d.path(); const recu = readFileSync(chemin);
  const o = orig(nomFichier);
  if (o) check(Buffer.compare(recu, o) === 0, 'fichier téléchargé identique octet pour octet au modèle fourni (' + nomFichier + ')');
  else check(recu.length > 10000 && recu[0] === 0x50 && recu[1] === 0x4b, 'fichier .xlsx valide (modèle d\'origine absent de ce poste) : ' + nomFichier);
}
console.log('OK 3 : « Télécharger le modèle » sert le fichier d\'origine pour chaque import.');

// ---- 4. « Importer un fichier Excel » ouvre l'écran d'import existant
// une seule porte : la carte ouvre le choix du fichier de « J'ai reçu un document du technicien » ; seule la Lactation garde son écran
for (const cle of ['correspondance-sieol', 'nouveaux-animaux', 'inseminations', 'cellules']) {
  await jeu('cls'); await attendreApercus();
  const [choix] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.click(`#import-${cle} .btn-primary`)]);
  eq(await choix.element().evaluate(e => e.id), 'pi-fichier', 'choix du fichier de la zone du technicien (' + cle + ')');
}
await jeu('cls'); await attendreApercus(); await page.click('#import-lactation .btn-primary'); eq(await page.evaluate(() => currentView), 'import-lactation-modele', 'Lactation : son écran');
check(await page.evaluate(() => ['import-controle-laitier-sieol', 'import-controle-laitier-modele', 'import-nouveaux-animaux', 'import-correspondance-sieol', 'import-inseminations', 'import-cellules', 'import-bilan-brebis-pdf', 'import-bilan-lactation'].every(v => ![...document.scripts].some(x => x.textContent.includes("'" + v + "'")))), 'plus aucun chemin vers les huit anciens écrans');
await jeu('cls'); await attendreApercus();
await page.click('#btn-import-controle-laitier');
check(await page.evaluate(() => currentView === 'parametres' && !!document.querySelector('#depot-controle #depot-fichier')), 'carte Contrôle laitier : « Importer » ouvre la fenêtre de dépôt (test_import_controle_laitier)');
await page.click('#depot-fermer');
console.log('OK 4 : « Importer un fichier Excel » ouvre l\'écran d\'import (logique inchangée).');

// ---- 5. import réel de bout en bout avec les vrais modèles : état « dernier import »
const modeleCorr = orig('Modele_Correspondance_SIEOL.xlsx');
if (modeleCorr) {
  // brebis du jeu aux EID des lignes du fichier
  await jeu('cls'); await attendreApercus();
  await page.evaluate(() => { DB.brebis[0].eid = '250 000000051001'; DB.brebis[1].eid = '250 000000351001'; });
  // lignes d'exemple MODIFIÉES par l'éleveur (n° de travail complet effacé) : de vraies lignes, importées ; les exemples intacts ne le sont jamais (test_exemples_modeles)
  await deposerImport(page, enFichier('Modele_Correspondance_SIEOL.xlsx', { 'Correspondance SIEOL': [['Ovilog'], [''], [''], ['EID (11 chiffres)', 'N° d\'ordre', 'N° de travail complet', 'N° de travail'], ['00000051001', '51001', '', '501'], ['00000351001', '51001', '', '5001']] }));
  const mem = await page.evaluate(() => JSON.parse(localStorage.getItem('ovilog_derniers_imports')));
  check(mem['correspondance-sieol'] && mem['correspondance-sieol'].lignes === 2 && mem['correspondance-sieol'].campagne === null, 'état mémorisé (2 lignes, pas de campagne) : ' + JSON.stringify(mem));
  await page.evaluate(() => { parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres'); }); await attendreApercus();
  check(/^\d\d\/\d\d\/\d{4} · 2 lignes$/.test(await page.evaluate(() => document.getElementById('dernier-correspondance-sieol').textContent)), 'dernier import affiché : ' + await page.evaluate(() => document.getElementById('dernier-correspondance-sieol').textContent));
  console.log('OK 5 : import réel du modèle Correspondance SIEOL -> « dernier import » mémorisé et affiché.');
} else console.log('SKIP 5 : modèles d\'origine absents de ce poste');
// ---- 6. mémoire directe avec campagne
await page.evaluate(() => { noterDernierImport('lactation', 2026, 1); noterDernierImport('controle-laitier', 2026, 351); parametresTab = 'imports'; renderParametresImports.autres = true; render('parametres'); }); await attendreApercus();
eq(await page.evaluate(() => [document.getElementById('dernier-lactation').textContent.replace(/^\d\d\/\d\d\/\d{4}/, 'D'), document.getElementById('dernier-controle-laitier').textContent.replace(/^\d\d\/\d\d\/\d{4}/, 'D')]), ['D · campagne 2027 · 1 ligne', 'D · campagne 2027 · 351 lignes'], 'format avec campagne et pluriel');
console.log('OK 6 : format « date · campagne · lignes ».');

// ---- 7. mobile : pas de rubrique Imports
const mob = await (await browser.newContext({ viewport: { width: 420, height: 900 } })).newPage();
await mob.goto(URL_APP, { waitUntil: 'load' }); await mob.waitForTimeout(300);
await mob.evaluate(() => { DB = migrateData({}); saveData = () => true; parametresRubrique = null; render('parametres'); });
eq(await mob.evaluate(() => [...document.querySelectorAll('.prm-rub-titre')].map(e => e.textContent)), ['Exploitation', 'Campagne', "Règles d'élevage", 'Listes', 'Lecteur', 'Synchro et sauvegarde'], 'mobile : aucune rubrique Imports');
check(await mob.evaluate(() => /les imports de fichiers se font sur PC/.test(document.querySelector('.prm-pied').textContent)), 'mobile : mention « les imports de fichiers se font sur PC »');
console.log('OK 7 : mobile sans Imports.');
await browser.close();
console.log('\nTOUS LES TESTS DE PARAMÈTRES > IMPORTS SONT PASSÉS');
