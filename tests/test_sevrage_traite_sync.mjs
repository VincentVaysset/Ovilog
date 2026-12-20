/* Sevrage et traite (chantier du 20/12) avec la synchro : faux backend Firestore local, comptes jetables, jeu synthétique (indicatif 000456).
   6. Deux appareils ouverts en même temps, coupés du réseau puis reconnectés : sevrage par bip sur le téléphone pendant que le PC ajoute un soin
      à la même agnelle, vend une autre agnelle et met une brebis à la traite : rien de perdu, les deux appareils voient la même chose.
   7. Appareil resté sur l'ancienne version (version 1.0.561 publiée avant ce chantier, commit b431edc lu dans l'historique git ; sautée si l'historique n'est pas là,
      comme sur GitHub) : il ajoute une note à une agnelle sevrée, la synchro garde aSevrer et dateSevrage ; aucune donnée abîmée. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';
import { LIB_DIR } from './lib/config.mjs';
import { execFileSync, spawn } from 'child_process';
import { mkdtempSync, writeFileSync, readdirSync, symlinkSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

const h = await demarrerHarnais();
const { check } = h;
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + ' : ' + JSON.stringify(a) + ' attendu ' + JSON.stringify(b));
const MDP = 'AuditTest12345!';
const mail = n => 'sevrage-' + n + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
const jeu = () => {
  DB.campagneDebut = 2026; DB.campagneDateDemarrage = '2026-10-01'; DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
  const eidB = n => '250000004569' + String(n).padStart(3, '0'), eidA = n => '250000004561' + String(n).padStart(3, '0');
  const fiche = (n, lambs) => ({ id: 'b' + n, eid: eidB(n), statut: 'active', createdAt: 1, echographies: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [], videesDefinitives: [],
    agnelages: [{ id: 'mb' + n, date: '2026-10-12', campagne: 2026, codeRepro: 'MN', lambs }] });
  const ag = n => ({ id: 'l' + n, sexe: 'Femelle', adopte: false, eid: eidA(n), sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Naissance', date: '2026-10-12' }] });
  DB.brebis = [fiche(1, [ag(11)]), fiche(2, [ag(21)]), fiche(3, [{ sexe: 'Mort-né', adopte: false }])];
  DB.beliers = []; DB.agnelles = []; DB.lots = []; DB.acheteurs = ['Acheteur C'];
  saveData(DB);
  getCandidatesATrier().forEach(c => garderAgnelleTri(c));
};
const etat = dev => dev.page.evaluate(() => ({
  agnelles: DB.agnelles.map(a => [a.eid.slice(-3), a.aSevrer, a.dateSevrage || null, (a.sanitaire || []).length, (a.notes || []).length]).sort(),
  registre: Object.keys((DB.registre && DB.registre.agnelles) || {}).map(e => e.slice(-3)).sort(),
  traite: DB.brebis.map(b => [b.id, situationTraiteCampagne(b).code]) }));

// ---------- 6. deux appareils en même temps ----------
const tel = await h.ouvrir();
const m = mail('a');
await h.inscrire(tel, m, MDP);
await h.attendre(tel, () => window.OvilogSync.getState().loggedIn, { label: 'téléphone connecté' });
const uid = tel.uid;
await tel.page.evaluate(jeu);
await h.attendreServeur(uid, 'agnelles', r => Object.keys(r.docs || {}).length === 2, 'deux agnelles gardées sur le serveur');
await h.attendreCalme(uid);
const pc = await h.ouvrir({ desktop: true });
await h.connecter(pc, m, MDP);
await h.attendre(pc, () => (DB.agnelles || []).length === 2 && DB.brebis.length === 3, { label: 'PC : compte lu' });
await h.reseau(tel, { coupe: true }); await h.reseau(pc, { coupe: true });
// téléphone : bip de sevrage sur 61011 et 61021 (série à la date du jour)
await tel.page.evaluate(() => { render('sevrage-agnelles'); onEidScanned('250000004561011'); onEidScanned('250000004561021'); });
// PC, au même moment : un soin sur 61011, vente de 61021, mise à la traite de la brebis 3 (mort-né)
await pc.page.evaluate(() => {
  const f = DB.agnelles.find(a => a.eid.endsWith('011'));
  f.sanitaire = (f.sanitaire || []).concat([{ date: '2027-03-01', produit: 'Produit A', type: 'Traitement', dose: '2 cc' }]);
  saveData(DB);
  CATEGORIE_ANIMAL_CONFIG.agnelles.applySortie(DB.agnelles.find(a => a.eid.endsWith('021')), 'Vente', null, 'Acheteur C', '2027-03-01', null);
  saveData(DB);
  marquerMiseTraite(DB.brebis.find(b => b.id === 'b3')); saveData(DB);
});
await h.reseau(tel, { coupe: false }); await h.reseau(pc, { coupe: false });
await h.attendreServeur(uid, 'agnelles', r => { const d = Object.values(r.docs || {}); return d.length === 1; }, 'vente reçue : une seule agnelle encore présente', 30000);
await h.attendreCalme(uid, 2500);
await h.attendre(tel, () => DB.agnelles.length === 1 && (DB.agnelles[0].sanitaire || []).length === 1, { label: 'téléphone : soin reçu', timeout: 30000 });
await h.attendre(pc, () => DB.agnelles.length === 1 && DB.agnelles[0].dateSevrage, { label: 'PC : sevrage reçu', timeout: 30000 });
const eT = await etat(tel), eP = await etat(pc);
eq(eT, eP, '6. les deux appareils voient la même chose');
eq(eT.agnelles, [['011', false, (await tel.page.evaluate(() => jourAujourdhuiISO())), 1, 0]], '6. sevrage (téléphone) ET soin (PC) gardés sur la même agnelle');
eq(eT.registre, ['021'], '6. agnelle vendue sur le PC : au registre, sa sortie gagne sur le sevrage du téléphone (limite connue : fiche entière supprimée)');
eq(eT.traite.find(x => x[0] === 'b3')[1], 'traite', '6. mise à la traite du PC reçue');
eq(eT.traite.find(x => x[0] === 'b1')[1], 'attendue', '6. mère de l\'agnelle sevrée : attendue');
check(!tel.erreurs.length && !pc.erreurs.length, '6. aucune erreur : ' + tel.erreurs.concat(pc.erreurs).join(' | '));
console.log('OK 6. deux appareils : sevrage, soin, vente et mise à la traite en même temps, rien de perdu.');

// ---------- 7. appareil resté sur l'ancienne version ----------
let ancien = null;
try { ancien = execFileSync('git', ['show', 'b431edc:www/index.html'], { cwd: path.join(LIB_DIR, '..', '..'), maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch (e) { ancien = null; }
if (!ancien) console.log('SKIP 7 (appareil resté sur l\'ancienne version) SAUTÉ : ancienne version absente de l\'historique git (dépôt cloné sans historique) ; 6 réussi');
else {
  check(!ancien.includes('aSevrer'), '7. la version d\'avant ne connaît pas le sevrage');
  const www = path.join(LIB_DIR, '..', '..', 'www');
  const dossier = mkdtempSync(path.join(tmpdir(), 'ovilog-ancien-'));
  readdirSync(www).filter(n => n !== 'index.html').forEach(n => symlinkSync(path.join(www, n), path.join(dossier, n)));
  writeFileSync(path.join(dossier, 'index.html'), ancien);
  const port = 8800 + Math.floor(Math.random() * 150);
  const serv = spawn('python3', ['-m', 'http.server', String(port)], { cwd: dossier, stdio: 'ignore' });
  process.on('exit', () => { try { serv.kill(); } catch (e) { /* ignoré */ } });
  await h.dormir(800);
  const bundle = readFileSync(LIB_DIR + '/fake_firebase_bundle.mjs', 'utf8').replace('__FAKE_FIREBASE_PORT__', String(h.port));
  const ctx = await h.browser.newContext();
  const page = await ctx.newPage();
  await page.route('**/vendor/firebase.bundle.js', route => route.fulfill({ status: 200, contentType: 'application/javascript', body: bundle }));
  const vieux = { ctx, page, erreurs: [], dialogues: [] };
  page.on('pageerror', e => vieux.erreurs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto('http://localhost:' + port + '/index.html?sans-tri-export', { waitUntil: 'load' }); await page.waitForTimeout(300);
  h.appareils.push(vieux);
  await h.connecter(vieux, m, MDP);
  await h.attendre(vieux, () => (DB.agnelles || []).length === 1, { label: 'ancienne version : compte lu', timeout: 30000 });
  check(await page.evaluate(() => typeof agneauSousMere === 'undefined'), '7. c\'est bien le code d\'avant');
  eq(await page.evaluate(() => [DB.agnelles[0].aSevrer, !!DB.agnelles[0].dateSevrage]), [false, true], '7. l\'ancienne version lit la fiche avec ses champs de sevrage (inconnus pour elle)');
  // l'ancienne version ajoute une note à l'agnelle sevrée et une note à une brebis
  await page.evaluate(() => { const f = DB.agnelles[0]; f.notes = (f.notes || []).concat([{ date: '2027-03-19', texte: 'Note de l\'ancienne version' }]); saveData(DB); });
  await h.attendre(tel, () => (DB.agnelles[0].notes || []).length === 1, { label: 'téléphone : note de l\'ancienne version reçue', timeout: 30000 });
  await h.attendreCalme(uid, 2500);
  const srv = await h.fiches(uid, 'agnelles');
  const f = Object.values(srv.docs)[0];
  eq([f.aSevrer, !!f.dateSevrage, (f.sanitaire || []).length, (f.notes || []).length], [false, true, 1, 1], '7. serveur : sevrage, soin et note de l\'ancienne version, rien d\'abîmé');
  eq(await etat(tel), await etat(pc), '7. téléphone et PC toujours identiques');
  check(!vieux.erreurs.length, '7. ancienne version : aucune erreur : ' + vieux.erreurs.join(' | '));
  console.log('OK 7. appareil resté sur l\'ancienne version : aucune donnée abîmée.');
  try { serv.kill(); } catch (e) { /* ignoré */ }
}
await h.fin();
console.log(ancien ? '\nTOUS LES TESTS « SEVRAGE ET TRAITE · SYNCHRO » SONT PASSÉS (comptes jetables, jeu synthétique)' : '\nTEST 6 RÉUSSI, TEST 7 SAUTÉ (pas d\'historique git) : rien de vérifié pour l\'ancienne version');
process.exit(0);
