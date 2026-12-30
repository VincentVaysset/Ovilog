/* BIPER SANS RÉSEAU, APPLI FERMÉE EN PLEINE SÉRIE, PUIS REPRISE (retouches du lot D, 30/12/2026 ; téléphone + PC, faux serveur local, comptes jetables).
   200 brebis bipées, une sur six deux fois : réseau coupé dès le départ ; appli tuée juste après un bip, rouverte SANS réseau, série reprise ; appli tuée entre l'enregistrement de
   la fiche et celui de la série ; réseau qui revient et retombe pendant les bips ; appli tuée pendant l'envoi. À la fin : 200 fiches sur le téléphone, sur le serveur et sur le PC,
   chaque n° une seule fois. Même brebis créée sur le PC pendant la coupure : signalée (« Doublons à vérifier »), réunie, une seule fiche partout. */
import { readFileSync } from 'fs';
import { demarrerHarnais } from './lib/harnais_sync.mjs';
import { LIB_DIR, URL_APP } from './lib/config.mjs';
const h = await demarrerHarnais(), { check } = h, eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b));
const mail = 'biper-' + Date.now() + '@ovilog-audit-jetable.test', MDP = 'AuditTest12345!', E = i => '25000004565' + String(1000 + i);
const pc = await h.ouvrir({ desktop: true }); await h.inscrire(pc, mail, MDP); await h.attendre(pc, () => window.OvilogSync.getState().loggedIn, { label: 'PC connecté' });
await pc.page.evaluate(() => { DB.campagneDebut = 2026; DB.campagneDateDebut = '2026-08-01'; DB.campagneDateFin = '2027-07-31'; DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Élevage du Test', typeSuivi: 'cls', indicatifMarquage: '000456' }); saveData(DB); });
const uid = pc.uid; await h.attendreCalme(uid);
let tel = await h.ouvrir({ contexte: { viewport: { width: 390, height: 844 } } }); await tel.page.evaluate(() => localStorage.setItem('__fakePersister', '1')); await h.connecter(tel, mail, MDP);   // session gardée sur l'appareil, comme en vrai
await h.attendre(tel, () => DB.exploitation.nom === 'Élevage du Test', { timeout: 30000, label: 'téléphone à jour' }); await h.attendreCalme(uid);

const compteur = () => tel.page.textContent('#ba-compteur .n').then(Number), nb = () => tel.page.evaluate(() => [DB.brebis.length, new Set(DB.brebis.map(b => b.eid)).size]);
// `fin` bips à partir de `debut`, un sur six deux fois
const biper = (debut, fin) => tel.page.evaluate(([debut, fin]) => { for (let i = debut; i < fin; i++) { const e = '25000004565' + String(1000 + i); window.onEidScanned(e); if (i % 6 === 0) window.onEidScanned(e); } }, [debut, fin]);
// L'appli est tuée (page fermée d'un coup), puis rouverte : même appareil, même stockage
const tuerEtRouvrir = async coupe => {
  await tel.page.close({ runBeforeUnload: false });
  const page = await tel.ctx.newPage(), bundle = readFileSync(LIB_DIR + '/fake_firebase_bundle.mjs', 'utf8').replace('__FAKE_FIREBASE_PORT__', String(h.port));
  page.on('pageerror', e => tel.erreurs.push(e.message)); page.on('dialog', d => { tel.dialogues.push(d.message()); d.accept(); });
  await page.addInitScript(c => { window.__fakeReseau = c ? { coupe: true } : {}; }, coupe);
  await page.route('**/vendor/firebase.bundle.js', x => x.fulfill({ status: 200, contentType: 'application/javascript', body: bundle }));
  await page.goto(URL_APP, { waitUntil: 'load' }); tel.page = page;
  await h.attendre(tel, () => typeof DB === 'object' && DB.exploitation && DB.exploitation.nom === 'Élevage du Test' && !['boot', 'auth'].includes(currentView), { timeout: 30000, label: 'appli rouverte' }).catch(async e => { throw new Error(e.message + ' (écran ' + await page.evaluate(() => currentView) + ')'); });
  await page.evaluate(() => render('list')); await page.click('[data-ajout="depart"]');
};

// ---------- 1. Réseau coupé dès le départ, appli tuée juste après un bip
await h.reseau(tel, { coupe: true }); await tel.page.evaluate(() => render('list')); await tel.page.click('[data-ajout="depart"]'); await biper(0, 70); eq(await compteur(), 70, '70 bipées sans réseau');
await tuerEtRouvrir(true); eq([await compteur(), await nb()], [70, [70, 70]], 'appli fermée puis rouverte sans réseau : tout est là');
await biper(60, 70); eq([await compteur(), await nb()], [70, [70, 70]], 'les dix dernières rebipées : rien en double'); check(/Déjà bipée/.test(await tel.page.textContent('#ba-liste')), 'dit « Déjà bipée »');
eq(Object.keys((await h.serveur(uid, 'brebis')).docs || {}).length, 0, 'rien n\'est encore parti');
// ---------- 2. Appli tuée entre la fiche et la série : la fiche est là, le n° rebipé est reconnu
await tel.page.evaluate(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'ovilog_serie_troupeau') return; return f.call(this, k, v); }; window.onEidScanned('250000045651070'); });
await tuerEtRouvrir(true); eq(await nb(), [71, 71], 'la fiche est enregistrée'); await biper(70, 71); eq(await nb(), [71, 71], 'rebipée : reconnue, une seule fiche');
// même brebis créée sur le PC pendant la coupure
await pc.page.evaluate(() => { creerAnimalImport('brebis', champsCreationAnimaux({ categorie: 'brebis', origine: '', eidVal: '250000045651010', pereVal: '', mereVal: '', longVal: '', courtVal: '', numeroLibreVal: '', provenanceVal: '' }, 'depart', ''), { dateParsee: null, statutMappe: null, sieol: null, sien: true }); saveData(DB); });
// ---------- 3. Le réseau revient et retombe pendant les bips, puis l'appli est tuée pendant l'envoi
for (let k = 0; k < 6; k++) { await h.reseau(tel, { coupe: k % 2 === 1 }); await biper(71 + k * 15, 71 + (k + 1) * 15); await h.dormir(300); }
await h.reseau(tel, { coupe: false }); await biper(161, 200); await h.dormir(120); await tuerEtRouvrir(false);
await h.attendre(tel, () => new Set(DB.brebis.map(b => b.eid)).size === 200, { timeout: 30000, label: '200 n° sur le téléphone' });
await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs || {}).length >= 201, '200 fiches et celle du PC sur le serveur', 40000); await h.attendreCalme(uid);
await h.attendre(pc, () => DB.brebis.length === 201, { timeout: 30000, label: 'tout est arrivé sur le PC' });
eq(await nb(), [201, 200], 'téléphone : seule la brebis créée aussi sur le PC est en double');
for (const d of [pc, tel]) eq(await d.page.evaluate(() => doublonsHorsReseau().length), 1, 'signalée sur les deux appareils');
// ---------- 4. Réunie : une seule fiche partout
await pc.page.evaluate(() => render('doublons-synchro')); await pc.page.evaluate(() => [...document.querySelectorAll('#app button')].find(b => /^Réunir/.test(b.textContent.trim())).click()); await h.attendreCalme(uid);
await h.attendre(tel, () => DB.brebis.length === 200, { timeout: 30000, label: 'réunie sur le téléphone aussi' });
const S = Object.values((await h.serveur(uid, 'brebis')).docs || {}).map(x => x.eid);
eq([S.length, new Set(S).size, S.sort()[0], S[199]], [200, 200, E(0), E(199)], 'serveur : 200 brebis, chacune une fois'); eq(await pc.page.evaluate(() => [DB.brebis.length, new Set(DB.brebis.map(b => b.eid)).size]), [200, 200], 'PC : pareil');
eq([pc.erreurs, tel.erreurs, tel.dialogues], [[], [], []], 'erreurs JavaScript');
await h.fin(); console.log('test_biper_hors_reseau : TOUT VERT');
process.exit(0);
