/* Import « Nouveaux animaux » : l'EID du fichier est accepté sur 11 chiffres (n° national) ou 15 chiffres (EID complet), espaces ignorés, et TOUJOURS enregistré sur 15 chiffres
   (« 2500 » + 11 chiffres). Un autre format est invalide (ligne non créée, motif affiché). Un animal « né » dont l'EID ne porte pas l'indicatif de marquage de l'exploitation
   donne un avertissement AMBRE (jamais un blocage) ; une « achetée » n'en donne pas. Non-doublon : un animal importé en 11 chiffres est reconnu en 15 chiffres (et l'inverse), y compris
   face à une fiche ancienne enregistrée sur 11 chiffres. Après import : âge lu dans l'EID juste, animal retrouvé au bip. Passe par le vrai écran d'import (fichier .xlsx généré par
   buildXlsxWorkbook). Jeu synthétique, aucune donnée réelle. */
import { chromium } from 'playwright';
import { LAUNCH, URL_APP } from './lib/config.mjs';
import { deposerImport, enFichier, enregistrerImport, texteImport } from './lib/porte_import.mjs';
import { TITRES_NOUVEAUX_ANIMAUX } from './lib/titres_modeles.mjs';
function check(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); }
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const browser = await chromium.launch(LAUNCH);
const page = await (await browser.newContext({ viewport: { width: 1500, height: 1200 } })).newPage();
await page.addInitScript(() => { window.electronAPI = { isDesktop: true, version: '1.0.test' }; });
await page.clock.setFixedTime(new Date('2026-10-02T09:00:00'));
page.on('pageerror', e => { throw new Error('PAGEERROR: ' + e.message); });
const dialogues = [];
page.on('dialog', d => { dialogues.push(d.message()); d.accept(); });
await page.goto(URL_APP, { waitUntil: 'load' });
await page.waitForTimeout(300);
await page.evaluate(() => {
  DB = migrateData({}); window.__s0 = window.__s0 || saveData; saveData = d => window.__s0(d);
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation.indicatifMarquage = '000121';
  DB.brebis = [{ id: 'ancienne', eid: '00012153003', statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], mouvements: [], controleLaitier: [], modesRepro: [] }];   // fiche ANCIENNE, enregistrée sur 11 chiffres
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
});

// ---- 1. la fonction pure
const pur = await page.evaluate(() => ['00012151001', '00012 15 1001', '250000012151001', '2500 00012 151001', '0001215100', '250000012151', 'ABC0001215', '00012151001x', '', '  '].map(v => normaliserEidImport(v)));
eq(pur.map(r => [r.eid, r.valide]), [['250000012151001', true], ['250000012151001', true], ['250000012151001', true], ['250000012151001', true], ['0001215100', false], ['250000012151', false], ['ABC0001215', false], ['00012151001x', false], ['', true], ['', true]], 'normaliserEidImport : 11 ou 15 chiffres acceptés (espaces ignorés), le reste invalide');

// ---- 2. import par le vrai écran
const entete = [[], [], []];                       // données à partir de la ligne 5
const importer = feuilles => deposerImport(page, enFichier('Modele_Nouveaux_Animaux.xlsx', feuilles.map(f => ({ nom: f.name, lignes: f.rows }))), { enregistrer: false });
const apercu = () => texteImport(page);
const confirmer = async () => { dialogues.length = 0; await enregistrerImport(page); };

await importer([
  { name: 'Brebis', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Brebis'],
    ['née', '00012151001', '12-09-2025', 'actif', '', '', '', ''],            // 11 chiffres, née 2025
    ['née', '250000012152002', '03-09-2025', 'actif', '', '', '', ''],        // 15 chiffres
    ['née', 'ABC123', '03-09-2025', 'actif', '', '', '', ''],                 // invalide
    ['née', '0001215', '03-09-2025', 'actif', '', '', '', ''],                // invalide (7 chiffres)
    ['achetée', '00078023987', '03-01-2026', 'actif', '', '', '', ''],        // autre indicatif, achetée : aucun avertissement
    ['née', '00078023988', '03-01-2026', 'actif', '', '', '', ''],            // autre indicatif, née : avertissement ambre
    ['née', '250000012153003', '03-09-2025', 'actif', '', '', '', ''] ] },    // 15 chiffres, fiche ancienne en 11 chiffres : doublon
  { name: 'Béliers', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Béliers'], ['achetée', '00089298877', '05-09-2026', 'actif', '', '', '']] },
  { name: 'Agnelles', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Agnelles'], ['née', '00012155102', '01-09-2026', '', '', '', '']] }
]);
const ap = await apercu();
check(/ABC123/.test(ap) && /0001215/.test(ap) && await page.evaluate(() => /2 lignes ne sont pas enregistrées/.test(document.getElementById('ia-corriger').textContent)), 'aperçu : les deux n° non conformes à corriger, jamais perdus : ' + ap.slice(0, 900));
check(/1 animal né ici ne porte pas votre indicatif/.test(ap), 'aperçu : avertissement pour la seule « née » d\'un autre indicatif, pas pour l\'« achetée » : ' + ap.slice(0, 1200));
check(!/\d{2}-\d{2}-\d{4}/.test(ap.split('ne sont pas enregistrées')[0]), 'aperçu : jamais une date à tirets, sauf le texte du fichier d\'une ligne à corriger : ' + ap.slice(0, 600));
await confirmer();
eq(dialogues, [], 'aucune boîte du navigateur');
const eids = await page.evaluate(() => ({ brebis: DB.brebis.map(b => b.eid), beliers: DB.beliers.map(b => b.eid), agnelles: DB.agnelles.map(a => a.eid) }));
eq(eids.brebis, ['00012153003', '250000012151001', '250000012152002', '250000078023987', '250000078023988'], 'brebis : toutes enregistrées sur 15 chiffres (la fiche ancienne reste telle quelle, aucun doublon créé pour 250000012153003)');
eq([eids.beliers, eids.agnelles], [['250000089298877'], ['250000012155102']], 'béliers et agnelles aussi sur 15 chiffres');

// ---- 3. effets : âge juste, animal retrouvé au bip
const effets = await page.evaluate(() => {
  const b = DB.brebis.find(x => x.eid === '250000012151001');
  return { annee: anneeNaissance(b.eid), age: age(b.eid), bip: trouverUnParEidOuNumero(DB.brebis, '250000012151001').statut, bipEspaces: trouverUnParEidOuNumero(DB.brebis, '2500 00012 151001').statut,
    bipDoublon: verifierEidUnique('250000012151001') ? 'bloqué' : 'libre', mouvement: b.mouvements[0] && b.mouvements[0].date, dateEntree: b.dateEntree };
});
eq([effets.annee, effets.age, effets.bip, effets.bipEspaces, effets.bipDoublon], [2025, 2, 'trouve', 'trouve', 'bloqué'], 'année de naissance lue = 2025 (âge 2, campagne 2027), animal retrouvé au bip, EID déjà utilisé détecté');

// ---- 4. non-doublon : le MÊME fichier réimporté, puis chaque animal dans l'autre forme (11 <-> 15)
const avant = await page.evaluate(() => [DB.brebis.length, DB.beliers.length, DB.agnelles.length]);
await importer([
  { name: 'Brebis', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Brebis'],
    ['née', '250000012151001', '12-09-2025', 'actif', '', '', '', ''],        // importée en 11 chiffres, redonnée en 15
    ['née', '00012152002', '03-09-2025', 'actif', '', '', '', ''],            // importée en 15 chiffres, redonnée en 11
    ['née', '00012153003', '03-09-2025', 'actif', '', '', '', ''] ] },        // fiche ancienne en 11 chiffres, redonnée en 11
  { name: 'Béliers', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Béliers'], ['achetée', '250000089298877', '05-09-2026', 'actif', '', '', '']] },
  { name: 'Agnelles', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Agnelles'], ['née', '250000012155102', '01-09-2026', '', '', '', '']] }
]);
const ap2 = await apercu();
check(!(await page.$('#ia-enregistrer')) && !(await page.$('#ia-corriger')), 'réimport 11/15 croisés : plus rien à créer, rien d\'invalide : ' + ap2.slice(0, 500));
eq(await page.evaluate(() => [DB.brebis.length, DB.beliers.length, DB.agnelles.length]), avant, 'aucune fiche en double après le réimport croisé 11 / 15');

// ---- 5. doublon DANS le fichier (11 puis 15 chiffres) : une seule fiche créée
await importer([{ name: 'Brebis', rows: [...entete, TITRES_NOUVEAUX_ANIMAUX['Brebis'], ['née', '00012159001', '01-09-2026', 'actif', '', '', '', ''], ['née', '250000012159001', '01-09-2026', 'actif', '', '', '', '']] }]);
await confirmer();
eq(await page.evaluate(() => DB.brebis.filter(b => b.eid.slice(-11) === '00012159001').length), 1, 'même animal deux fois dans le fichier (11 puis 15 chiffres) : une seule fiche');
await browser.close();
console.log('OK test_import_eid_normalisation');
