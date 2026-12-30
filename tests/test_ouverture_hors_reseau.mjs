/* APPLI ROUVERTE SANS RÉSEAU AVEC DES SAISIES PAS ENCORE PARTIES (30/12/2026). Avant : elle attendait la fin de l'envoi sur « Chargement… », donc le retour du réseau : inutilisable en
   bergerie. Maintenant elle s'ouvre sur l'Accueil, le troupeau et les saisies sont là, on continue à saisir ; au retour du réseau, tout part, une seule fois.
   Échoue avec le code d'avant. Faux serveur local, comptes jetables, aucune donnée réelle. */
import { readFileSync } from 'fs';
import { demarrerHarnais } from './lib/harnais_sync.mjs';
import { LIB_DIR, URL_APP } from './lib/config.mjs';
const h = await demarrerHarnais(), eq = (a, b, m) => h.check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const mail = 'ouverture-' + Date.now() + '@ovilog-audit-jetable.test', MDP = 'AuditTest12345!';
const pc = await h.ouvrir({ desktop: true }); await h.inscrire(pc, mail, MDP); await h.attendre(pc, () => window.OvilogSync.getState().loggedIn, { label: 'PC connecté' });
await pc.page.evaluate(() => { DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.brebis = [{ id: 'b1', eid: '250000045651001', statut: 'active', createdAt: 1, echographies: [], agnelages: [], notes: [], mouvements: [], controleLaitier: [], modesRepro: [], sanitaire: [] }]; saveData(DB); });
const uid = pc.uid; await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs || {}).length === 1, 'b1 sur le serveur'); await h.attendreCalme(uid);
const tel = await h.ouvrir(); await tel.page.evaluate(() => localStorage.setItem('__fakePersister', '1')); await h.connecter(tel, mail, MDP);
await h.attendre(tel, () => DB.brebis.length === 1, { timeout: 30000, label: 'téléphone à jour' }); await h.attendreCalme(uid);
const noter = t => tel.page.evaluate(t => { DB.brebis[0].notes.push({ date: '2026-12-30', texte: t }); saveData(DB); }, t), notes = d => d.page.evaluate(() => DB.brebis.flatMap(b => b.notes.map(n => n.texte)).sort());
const rouvrir = async coupe => {
  await tel.page.close(); const page = await tel.ctx.newPage(), bundle = readFileSync(LIB_DIR + '/fake_firebase_bundle.mjs', 'utf8').replace('__FAKE_FIREBASE_PORT__', String(h.port));
  page.on('pageerror', e => tel.erreurs.push(e.message)); await page.addInitScript(c => { window.__fakeReseau = c ? { coupe: true } : {}; }, coupe);
  await page.route('**/vendor/firebase.bundle.js', x => x.fulfill({ status: 200, contentType: 'application/javascript', body: bundle })); await page.goto(URL_APP, { waitUntil: 'load' }); tel.page = page;
};
await h.reseau(tel, { coupe: true }); await noter('Note 1');
await rouvrir(true); await h.attendre(tel, () => currentView === 'home', { timeout: 6000, label: 'l\'Accueil, sans réseau, avec une saisie pas encore partie' });
eq(await notes(tel), ['Note 1'], 'la saisie est là'); await noter('Note 2');
// l'écran où l'éleveur travaille n'est pas remplacé quand l'envoi se termine
await tel.page.evaluate(() => render('list')); await h.reseau(tel, { coupe: false }); await h.attendre(pc, () => DB.brebis[0].notes.length === 2, { timeout: 20000, label: 'les deux notes sur le PC' }); await h.attendreCalme(uid);
eq([await tel.page.evaluate(() => currentView), await notes(tel), await notes(pc)], ['list', ['Note 1', 'Note 2'], ['Note 1', 'Note 2']], 'réseau revenu : tout est parti, une seule fois, l\'écran n\'a pas changé');
// l'écoute du serveur a bien repris : une saisie du PC arrive sur le téléphone
await pc.page.evaluate(() => { DB.brebis[0].notes.push({ date: '2026-12-30', texte: 'Note du PC' }); saveData(DB); }); await h.attendre(tel, () => DB.brebis[0].notes.length === 3, { timeout: 20000, label: 'la note du PC sur le téléphone' });
await rouvrir(false); await h.attendre(tel, () => currentView === 'home', { timeout: 6000, label: 'rouvert avec du réseau' }); await h.attendreCalme(uid); eq(await notes(tel), ['Note 1', 'Note 2', 'Note du PC'], 'rien en double');
// Ce qui bloquait la 1.0.605 : une saisie du document du compte pas encore partie (lot, liste bipée, vente groupée, ordonnance, prélèvement, réglage) ; une note ne bloquait pas
const saisies = { 'un lot': "DB.lots.push({ id: 'l1', nom: 'Lot', type: 'recherche', eids: ['250000045651001'] })", 'une liste bipée': "DB.listeSerie = ['250000045651001']", 'une vente groupée': "(DB.mouvementsCollectifs = DB.mouvementsCollectifs || []).push({ id: 'm1', date: '2026-12-30', type: 'Vente', animaux: [] })",
  'une ordonnance': "DB.ordonnances.push({ id: 'o1', numero: '1', date: '2026-12-30', produits: [] })", 'un prélèvement': "DB.prelevementsQualite.push({ id: 'p1', date: '2026-12-30' })", 'un réglage': 'DB.seuilCellules = 700000' };
const compte = d => d.page.evaluate(() => [DB.lots.length, (DB.listeSerie || []).length, (DB.mouvementsCollectifs || []).length, DB.ordonnances.length, DB.prelevementsQualite.length, DB.seuilCellules || 0, DB.brebis.length, DB.brebis[0].notes.length]);
for (const [nom, geste] of Object.entries(saisies)) {
  await h.reseau(tel, { coupe: true }); await tel.page.evaluate(g => { (0, eval)(g); saveData(DB); }, geste); const avant = await compte(tel);
  await rouvrir(true); await h.attendre(tel, () => currentView === 'home', { timeout: 6000, label: 'l\'Accueil, sans réseau, avec ' + nom + ' pas encore parti' }); eq(await compte(tel), avant, nom + ' : rien de perdu sans réseau');
  await h.reseau(tel, { coupe: false }); await h.attendre(tel, () => window.OvilogSync.envoiTermine(), { timeout: 20000, label: nom + ' envoyé' }); await h.attendreCalme(uid); eq(await compte(tel), avant, nom + ' : réseau revenu');
}
eq(await compte(pc), await compte(tel), 'tout est arrivé sur le PC, une seule fois');
eq([pc.erreurs, tel.erreurs], [[], []], 'erreurs JavaScript');
await h.fin(); console.log('test_ouverture_hors_reseau : TOUT VERT'); process.exit(0);
