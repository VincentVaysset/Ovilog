/* « À vérifier » et « Annuler le dernier import » dans les VRAIS gestes de restauration et de changement de campagne (demandé par le propriétaire avant l'envoi du
   lot B, 29/12/2026) : deux ordinateurs, faux backend local, comptes jetables, jeu synthétique.
   1. restaurer une sauvegarde d'avant « À vérifier » : lignes et annulation parties, sur les deux ordinateurs et au serveur ;
   2. restaurer une sauvegarde qui a ses propres lignes à vérifier : ce sont elles, et elles seules, qui reviennent partout ;
   3. changement de campagne avec le vrai bouton : rappel jamais bloquant, plus d'annulation, la ligne garde sa campagne, et réglée après elle va dans SA campagne
      et complète la Synthèse figée. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';
const h = await demarrerHarnais();
const { check } = h, MDP = 'AuditTest12345!';
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const m = 'imprest-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
const pc1 = await h.ouvrir({ desktop: true });
await h.inscrire(pc1, m, MDP);
await h.attendre(pc1, () => window.OvilogSync.getState().loggedIn, { label: 'PC 1 connecté' });
const uid = pc1.uid;
const base = await pc1.page.evaluate(() => {
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'Exploitation exemple', typeSuivi: 'cls', nbControlesSuivi: 4 });
  const mk = (id, eid, court) => ({ id, eid, numeroCourtTravailSieol: court || null, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], modesRepro: [], agnelages: [{ id: 'mb' + id, date: '2026-11-02', campagne: 2026, codeRepro: 'MN', lambs: [] }], controleLaitier: [], videesDefinitives: [] });
  DB.brebis = [mk('b1', '250000045620043', '543'), mk('b2', '250000045620101', '601'), mk('b3', '250000045620777', '777')];
  saveData(DB); render('home'); return JSON.parse(JSON.stringify(DB));
});
await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs || {}).length === 3, 'troupeau envoyé'); await h.attendreCalme(uid);
const pc2 = await h.ouvrir({ desktop: true });
await h.connecter(pc2, m, MDP); await h.attendre(pc2, () => DB.brebis.length === 3, { label: 'PC 2 : compte lu' });
const importer = async () => {
  await pc1.page.evaluate(() => { document.querySelectorAll('.tri-snack,.sheet-overlay').forEach(x => x.remove()); render('import-controle-laitier-sieol'); });
  await pc1.page.setInputFiles('#import-cl-resume-file', { name: 'r.csv', mimeType: 'text/csv', buffer: Buffer.from('num_controle;date_controle;lait_total;nb_brebis\n1;12/02/2027;500;3') });
  await pc1.page.setInputFiles('#import-cl-cahier-file', { name: 'c.csv', mimeType: 'text/csv', buffer: Buffer.from('numero_visuel_sieol;ctl1_ml;ctl1_anomalie\n543;1200;\n601;1300;\n3059;900;') });
  await pc1.page.waitForSelector('#btn-confirm-import-cl:not(.hidden)'); await pc1.page.click('#btn-confirm-import-cl');
  await h.attendre(pc2, () => DB.aVerifier.some(x => x.numero === '3059'), { label: 'PC 2 : ligne à vérifier reçue', timeout: 30000 }); await h.attendreCalme(uid);
  check(await pc1.page.evaluate(() => !!lireJournalImport()), 'import annulable');
};
const restaurer = async sauvegarde => {
  await pc1.page.evaluate(() => { document.querySelectorAll('.tri-snack,.sheet-overlay').forEach(x => x.remove()); parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
  await pc1.page.waitForSelector('#import-file', { state: 'attached' });
  await pc1.page.setInputFiles('#import-file', { name: 'troupeau-sauvegarde-2026-12-29.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sauvegarde)) });
  await h.attendre(pc1, () => currentView === 'home' && !!DB.restauration && !!DB.restauration.fin, { label: 'restauration finie', timeout: 60000 }); await h.attendreCalme(uid, 2500);
};
const vu = dev => dev.page.evaluate(() => [DB.aVerifier.map(x => x.numero), DB.brebis.reduce((n, b) => n + b.controleLaitier.length, 0)]);
const serveur = async () => Object.values((await h.fiches(uid, 'aVerifier')).docs || {}).map(x => x.numero);

// ---------- 1. Sauvegarde faite par une version d'avant ----------
await importer();
const ancienne = JSON.parse(JSON.stringify(base)); delete ancienne.aVerifier;
await restaurer(ancienne);
await h.attendre(pc2, () => DB.aVerifier.length === 0 && DB.brebis.every(b => !b.controleLaitier.length), { label: 'PC 2 : restauration reçue', timeout: 60000 });
eq([await vu(pc1), await vu(pc2), await serveur()], [[[], 0], [[], 0], []], '1. sauvegarde d\'avant : plus de ligne à vérifier, nulle part');
eq(await pc1.page.evaluate(() => { parametresTab = 'imports'; render('parametres'); return [localStorage.getItem('ovilog_journal_import'), document.querySelectorAll('#btn-annuler-dernier-import').length]; }), [null, 0], '1. plus rien à annuler');
console.log('OK 1 : sauvegarde d\'une version d\'avant restaurée, lignes et annulation parties partout.');

// ---------- 2. Sauvegarde qui a ses propres lignes ----------
await importer();
const avecLignes = JSON.parse(JSON.stringify(base)); avecLignes.aVerifier = [{ id: 'av-s', importId: 'x', creeLe: '2027-02-01', document: 'controle', source: 'sieol', campagne: 2026, ligne: 7, numero: '4444', controles: [{ n: 1, date: '2027-02-12', quantite: 800, anomalie: null }] }];
await restaurer(avecLignes);
await h.attendre(pc2, () => DB.aVerifier.length === 1 && DB.aVerifier[0].numero === '4444', { label: 'PC 2 : lignes de la sauvegarde', timeout: 60000 });
eq([await vu(pc1), await vu(pc2), await serveur()], [[['4444'], 0], [['4444'], 0], ['4444']], '2. les lignes de la sauvegarde, et elles seules');
console.log('OK 2 : les lignes à vérifier de la sauvegarde reviennent, celles d\'avant partent.');

// ---------- 3. Vrai changement de campagne ----------
await importer();
await pc1.page.evaluate(() => { document.querySelectorAll('.tri-snack,.sheet-overlay').forEach(x => x.remove()); render('confirmation-nouvelle-campagne'); });
check(/2 lignes de contrôle laitier à vérifier/.test(await pc1.page.textContent('#carte-a-verifier')), '3. rappel avant de valider');
if (await pc1.page.$('#f-avant-seuil-confirm')) await pc1.page.check('#f-avant-seuil-confirm');
await pc1.page.check('#f-nc-confirm'); await pc1.page.click('#btn-confirmer-nouvelle-campagne');
if (await pc1.page.$('#question-charte')) { check(!/vérifier/i.test(await pc1.page.textContent('#question-charte')), '3. la question ne porte pas sur les lignes à vérifier'); await pc1.page.click('#qc-oui'); }
await h.attendre(pc1, () => DB.campagneDebut === 2027 && !!document.getElementById('btn-continuer-resultat-campagne'), { label: 'campagne changée', timeout: 60000 });
await h.attendre(pc2, () => DB.campagneDebut === 2027, { label: 'PC 2 : campagne changée', timeout: 60000 }); await h.attendreCalme(uid, 2500);
eq(await pc1.page.evaluate(() => [localStorage.getItem('ovilog_journal_import'), blocDernierImportHtml().includes('btn-annuler-dernier-import')]), [null, false], '3. l\'import d\'avant ne s\'annule plus');
for (const d of [pc1, pc2]) eq(await d.page.evaluate(() => DB.aVerifier.map(x => [x.numero, x.campagne]).sort()), [['3059', 2026], ['4444', 2026]], '3. les lignes gardent leur campagne');
const avant = await pc2.page.evaluate(() => JSON.stringify(DB.synthesesCampagne[2026]));
await pc2.page.evaluate(() => { render('a-verifier'); const x = DB.aVerifier.find(y => y.numero === '3059'); document.getElementById('av-champ-' + x.id).value = '777'; document.querySelector('.av-valider[data-id="' + x.id + '"]').click(); });
// deux réceptions séparées (lignes à vérifier, fiches) : on attend les deux ; un lait perdu fait échouer le test
await h.attendre(pc1, () => DB.aVerifier.length === 1 && DB.brebis.find(b => b.id === 'b3').controleLaitier.length === 1, { label: 'réglage et lait reçus', timeout: 30000 });
for (const d of [pc1, pc2]) eq(await d.page.evaluate(() => DB.brebis.find(b => b.id === 'b3').controleLaitier.map(c => [c.controle, c.quantite, c.campagne])), [[1, 900, 2026]], '3. le lait va dans la campagne du contrôle');
check(avant !== await pc2.page.evaluate(() => JSON.stringify(DB.synthesesCampagne[2026])), '3. Synthèse figée : traite et lait complétés');
check(!pc1.erreurs.length && !pc2.erreurs.length, 'aucune erreur : ' + pc1.erreurs.concat(pc2.erreurs).join(' | '));
await h.fin();
console.log('test_imports_restauration_campagne OK');
process.exit(0);
