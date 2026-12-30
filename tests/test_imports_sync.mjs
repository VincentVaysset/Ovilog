/* « À vérifier » et « Annuler le dernier import » avec la synchro (lot B du chantier Imports, 29/12/2026) : faux backend local, comptes jetables, jeu synthétique.
   1. deux ordinateurs : les lignes à vérifier arrivent sur l'autre ; chacun, coupé du réseau, règle la sienne : rien de perdu ni en double.
   2. annuler sur le premier après des saisies faites sur le second (valeur corrigée, animal créé puis soigné) : gardées ; le second suit l'annulation.
   3. appareil resté sur la version d'avant (commit dfd5cae lu dans l'historique git ; SAUTÉ sinon) : il n'efface pas les lignes à vérifier ;
      mis à jour ensuite, il n'efface pas non plus les réglages du compte qu'il ne connaissait pas.
   4. déconnexion : ni ligne ni annulation d'un compte ne passent à un autre. */
import { deposerImport, enFichier } from './lib/porte_import.mjs';
import { demarrerHarnais } from './lib/harnais_sync.mjs';
import { LIB_DIR } from './lib/config.mjs';
import { execFileSync, spawn } from 'child_process';
import { mkdtempSync, writeFileSync, readdirSync, symlinkSync, unlinkSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
const h = await demarrerHarnais();
const { check } = h, MDP = 'AuditTest12345!';
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const m = 'imports-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
const pc1 = await h.ouvrir({ desktop: true });
await h.inscrire(pc1, m, MDP);
await h.attendre(pc1, () => window.OvilogSync.getState().loggedIn, { label: 'PC 1 connecté' });
const uid = pc1.uid;
await pc1.page.evaluate(() => {
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', nom: 'Exploitation exemple', typeSuivi: 'cls' });
  const mk = (id, eid, court) => ({ id, eid, numeroCourtTravailSieol: court || null, statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], modesRepro: [], agnelages: [], controleLaitier: [], videesDefinitives: [] });
  DB.brebis = [mk('b1', '250000045620043', '543'), mk('b2', '250000045620101', '601'), mk('b3', '250000045620777', '777'), mk('b4', '250000045620488', '588')];
  saveData(DB);
});
await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs || {}).length === 4, 'troupeau envoyé'); await h.attendreCalme(uid);
const pc2 = await h.ouvrir({ desktop: true });
await h.connecter(pc2, m, MDP); await h.attendre(pc2, () => DB.brebis.length === 4, { label: 'PC 2 : compte lu' });

// ---------- 1. Import sur le PC 1, lignes réglées sur les deux, coupés du réseau ----------
await deposerImport(pc1.page, [enFichier('r.csv', 'num_controle;date_controle;lait_total;nb_brebis\n1;12/02/2027;500;4'), enFichier('c.csv', 'numero_visuel_sieol;ctl1_ml;ctl1_anomalie\n543;1200;\n601;1300;\n3059;900;\n3060;950;\n3061;700;')]);
await h.attendre(pc2, () => DB.aVerifier.length === 3 && DB.brebis[0].controleLaitier.length === 1, { label: 'PC 2 : 3 lignes à vérifier reçues', timeout: 30000 });
await h.attendreCalme(uid);
await h.reseau(pc1, { coupe: true }); await h.reseau(pc2, { coupe: true });
const regler = (dev, num, vers) => dev.page.evaluate(([num, vers]) => { render('a-verifier'); const x = DB.aVerifier.find(y => y.numero === num); document.getElementById('av-champ-' + x.id).value = vers; document.querySelector('.av-valider[data-id="' + x.id + '"]').click(); }, [num, vers]);
await regler(pc1, '3059', '777'); await regler(pc2, '3060', '588');
await h.reseau(pc1, { coupe: false }); await h.reseau(pc2, { coupe: false });
const vu = dev => dev.page.evaluate(() => [DB.aVerifier.map(x => x.numero), DB.brebis.slice().sort((a, b) => a.id < b.id ? -1 : 1).map(b => [b.id, b.controleLaitier.map(c => c.quantite)])]);
const FINI = () => DB.aVerifier.length === 1 && DB.brebis.every(b => b.controleLaitier.length === 1);
for (const d of [pc1, pc2]) await h.attendre(d, FINI, { label: 'les deux réglages reçus', timeout: 30000 });
await h.attendreCalme(uid);
eq(await vu(pc1), [['3061'], [['b1', [1200]], ['b2', [1300]], ['b3', [900]], ['b4', [950]]]], '1. chacun a réglé sa ligne'); eq(await vu(pc2), await vu(pc1), '1. les deux ordinateurs identiques');
console.log('OK 1 : lignes à vérifier reçues et réglées sur deux ordinateurs coupés du réseau.');

// ---------- 2. Saisie sur le PC 2, puis annulation sur le PC 1 ----------
await pc2.page.evaluate(() => { DB.brebis.find(b => b.id === 'b2').controleLaitier[0].quantite = 1350; saveData(DB); });
await h.attendre(pc1, () => DB.brebis.find(b => b.id === 'b2').controleLaitier[0].quantite === 1350, { label: 'correction reçue', timeout: 30000 });
const annuler = async () => { await pc1.page.evaluate(() => { document.querySelectorAll('.tri-snack,.sheet-overlay').forEach(x => x.remove()); parametresTab = 'imports'; render('parametres'); }); await pc1.page.click('#btn-annuler-dernier-import'); await pc1.page.waitForSelector('#question-charte'); const q = await pc1.page.textContent('#question-charte'); await pc1.page.click('#qc-oui'); await pc1.page.waitForTimeout(150); return [q, await pc1.page.evaluate(() => document.querySelector('.sheet-overlay,.modal-overlay').innerText.replace(/\s+/g, ' '))]; };
let [, t] = await annuler();
check(/gardé : n° 601\./.test(t) && /1 ligne à vérifier a déjà été réglée sur un autre appareil/.test(t), '2. ce qui a changé sur le PC 2 est gardé et dit : ' + t);
await h.attendre(pc2, () => DB.aVerifier.length === 0 && DB.brebis.find(b => b.id === 'b1').controleLaitier.length === 0, { label: 'annulation reçue', timeout: 30000 });
await h.attendreCalme(uid);
eq(await vu(pc1), [[], [['b1', []], ['b2', [1350]], ['b3', []], ['b4', [950]]]], '2. annulé, sauf ce que le PC 2 a fait'); eq(await vu(pc2), await vu(pc1), '2. les deux ordinateurs identiques');
// animaux créés : celui soigné sur le PC 2 reste, l'autre part, et ne revient pas
await pc1.page.evaluate(() => ecrireImport({ type: 'nouveaux-animaux', titre: 'Nouveaux animaux', campagne: null, ecrire: () => { ['250000001253101', '250000001253102'].forEach(eid => creerBrebisImport({ eidVal: eid, origine: 'achetée' }, { dateParsee: '2027-01-10' })); return { lignes: 2 }; }, ensuite: () => render('home') }));
await h.attendre(pc2, () => DB.brebis.length === 6, { label: 'animaux reçus', timeout: 30000 });
await pc2.page.evaluate(() => { const f = DB.brebis.find(b => b.eid.endsWith('53101')); f.sanitaire = [{ date: '2027-03-01', produit: 'Produit A', type: 'Traitement' }]; saveData(DB); });
await h.attendre(pc1, () => (DB.brebis.find(b => b.eid.endsWith('53101')).sanitaire || []).length === 1, { label: 'soin reçu', timeout: 30000 });
let q; [q, t] = await annuler();
check(/Ouvrez d'abord vos autres appareils/.test(q), '2. animaux créés et plusieurs appareils : rappel : ' + q); check(/1 animal gardé/.test(t), '2. animal soigné gardé : ' + t);
await h.attendre(pc2, () => DB.brebis.length === 5, { label: 'animal retiré sur le PC 2', timeout: 30000 }); await h.attendreCalme(uid, 2500);
for (const d of [pc1, pc2]) eq(await d.page.evaluate(() => DB.brebis.map(b => b.eid.slice(-3)).sort()), ['043', '101', '101', '488', '777'], '2. l\'animal jamais utilisé est parti partout, l\'autre reste');
console.log('OK 2 : annulation sur un ordinateur, saisies de l\'autre gardées.');

// ---------- 3. Appareil resté sur la version d'avant ----------
await pc1.page.evaluate(() => { DB.aVerifier.push({ id: 'av1', importId: 'x', creeLe: '2027-03-25', document: 'controle', source: 'sieol', campagne: 2026, ligne: 4, numero: '3059', controles: [{ n: 1, date: '2027-02-12', quantite: 900, anomalie: null }] }); DB.reponsesImports = { 'genre-a': { zeros: 'oui' } }; saveData(DB); });
await h.attendre(pc2, () => !!(DB.reponsesImports || {})['genre-a'], { label: 'réponses d\'import reçues sur le PC 2', timeout: 30000 });   // lot C : une réponse donnée sur un ordinateur vaut sur l'autre
await h.attendreServeur(uid, 'aVerifier', r => Object.keys(r.docs || {}).length === 1, 'ligne à vérifier au serveur');
let ancien = null;
try { ancien = execFileSync('git', ['show', 'dfd5cae:www/index.html'], { cwd: path.join(LIB_DIR, '..', '..'), maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch (e) { ancien = null; }
if (!ancien) console.log('SKIP 3 (appareil resté sur la version d\'avant) SAUTÉ : version d\'avant absente de l\'historique git ; le reste est vérifié');
else {
  check(!ancien.includes('renderAVerifier'), '3. la version d\'avant ne connaît pas « À vérifier »');
  const www = path.join(LIB_DIR, '..', '..', 'www'), dossier = mkdtempSync(path.join(tmpdir(), 'ovilog-ancien-'));
  readdirSync(www).filter(n => n !== 'index.html').forEach(n => symlinkSync(path.join(www, n), path.join(dossier, n))); writeFileSync(path.join(dossier, 'index.html'), ancien);
  const port = 8800 + Math.floor(Math.random() * 150), serv = spawn('python3', ['-m', 'http.server', String(port)], { cwd: dossier, stdio: 'ignore' });
  process.on('exit', () => { try { serv.kill(); } catch (e) { /* ignoré */ } });
  await h.dormir(800);
  const bundle = readFileSync(LIB_DIR + '/fake_firebase_bundle.mjs', 'utf8').replace('__FAKE_FIREBASE_PORT__', String(h.port)), ctx = await h.browser.newContext(), page = await ctx.newPage();
  await page.route('**/vendor/firebase.bundle.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: bundle }));
  const vieux = { ctx, page, erreurs: [], dialogues: [] }; page.on('pageerror', e => vieux.erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto('http://localhost:' + port + '/index.html?sans-tri-export', { waitUntil: 'load' }); await page.waitForTimeout(300); h.appareils.push(vieux); await page.evaluate(() => localStorage.setItem('__fakePersister', '1'));
  await h.connecter(vieux, m, MDP); await h.attendre(vieux, () => (DB.brebis || []).length === 5, { label: 'version d\'avant : compte lu', timeout: 30000 });
  await page.evaluate(() => { const f = DB.brebis.find(b => b.id === 'b1'); f.notes = (f.notes || []).concat([{ date: '2027-03-19', texte: 'Note de la version d\'avant' }]); DB.exploitation.nom = 'Nom changé'; saveData(DB); });
  await h.attendre(pc1, () => DB.exploitation.nom === 'Nom changé', { label: 'réglage de la version d\'avant reçu', timeout: 30000 });
  await h.attendre(pc1, () => DB.brebis.find(b => b.id === 'b1').notes.length === 1, { label: 'note de la version d\'avant reçue', timeout: 30000 }); await h.attendreCalme(uid, 2500);
  eq(Object.values((await h.fiches(uid, 'aVerifier')).docs).map(x => x.numero), ['3059'], '3. la version d\'avant n\'efface pas la ligne à vérifier'); eq(await pc2.page.evaluate(() => DB.aVerifier.length), 1, '3. toujours là sur le PC 2');
  for (const d of [pc1, pc2]) eq(await d.page.evaluate(() => DB.reponsesImports), { 'genre-a': { zeros: 'oui' } }, '3. réponses d\'import gardées, même après un réglage changé sur la version d\'avant');
  // puis cet appareil est MIS À JOUR : les réglages qu'il ne connaissait pas ne sont pas effacés du compte (défaut trouvé le 30/12/2026)
  const majour = async quoi => { const p2 = await ctx.newPage(); await p2.addInitScript(() => { window.__fakeReseau = {}; }); await p2.route('**/vendor/firebase.bundle.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: bundle })); await p2.goto('http://localhost:' + port + '/index.html?sans-tri-export', { waitUntil: 'load' }); vieux.page = p2;
    await h.attendre(vieux, () => window.OvilogSync.getState().loggedIn && DB.brebis.length === 5, { label: quoi + ' : ouverte', timeout: 30000 }); await h.attendreCalme(uid, 3000);
    for (const d of [vieux, pc1, pc2]) eq(await d.page.evaluate(() => DB.reponsesImports), { 'genre-a': { zeros: 'oui' } }, '3. ' + quoi + ' : réglages du compte gardés partout'); };
  await vieux.page.close(); unlinkSync(path.join(dossier, 'index.html')); symlinkSync(path.join(www, 'index.html'), path.join(dossier, 'index.html'));
  await majour('appareil mis à jour');
  // même chose pour un réglage de demain : l'état gardé dit quels réglages la version connaissait
  await vieux.page.evaluate(u => { const k = 'ovilog_sync_last_synced_' + u, e = JSON.parse(localStorage.getItem(k)); if (!Array.isArray(e.champsMeta) || !e.champsMeta.includes('reponsesImports')) throw new Error('champsMeta absent'); e.champsMeta = e.champsMeta.filter(x => x !== 'reponsesImports'); delete DB.reponsesImports; ecrireStockageVerifie(DB); localStorage.setItem(k, JSON.stringify(e)); }, uid);
  await vieux.page.close(); await majour('réglage inconnu de la version d\'avant');
  check(!vieux.erreurs.length, '3. aucune erreur : ' + vieux.erreurs.join(' | ')); try { serv.kill(); } catch (e) { /* ignoré */ }
  console.log('OK 3 : appareil resté sur la version d\'avant : lignes à vérifier et réglages intacts, même une fois mis à jour.');
}

// ---------- 4. Déconnexion ----------
await pc1.page.evaluate(() => ecrireImport({ type: 'lactation', titre: 'Lactation', campagne: 2026, ecrire: () => { (DB.lactationModele = DB.lactationModele || []).push({ eid: DB.brebis[0].eid, campagne: 2026, lactationTotale: 250 }); return { lignes: 1 }; }, ensuite: () => render('home') }));
check(await pc1.page.evaluate(() => !!localStorage.getItem('ovilog_journal_import')), '4. import annulable avant de se déconnecter'); await h.attendreCalme(uid, 2500);
await pc1.page.evaluate(() => window.OvilogSync.logout()); await pc1.page.waitForTimeout(800);
eq(await pc1.page.evaluate(() => [localStorage.getItem('ovilog_journal_import'), (DB.aVerifier || []).length]), [null, 0], '4. déconnecté : rien ne reste pour un autre compte');
eq(Object.keys((await h.fiches(uid, 'aVerifier')).docs).length, 1, '4. et rien n\'est effacé du compte');
check(!pc1.erreurs.length && !pc2.erreurs.length, 'aucune erreur : ' + pc1.erreurs.concat(pc2.erreurs).join(' | '));
await h.fin();
console.log(ancien ? 'test_imports_sync OK' : 'test_imports_sync : 1, 2 et 4 réussis, 3 SAUTÉ');
process.exit(0);
