/* Listes du compte et restauration (11/12, pertes mesurées : produits, acheteurs, relevés du tank, calendrier… effacés sur tous les appareils).
   Cause A : une sauvegarde d'avant le rangement par versions (sans format) restaurée sur un compte au format 3 faisait reculer le format de l'appareil :
   les listes ne partaient plus nulle part. Cause B : un appareil qui se connecte à un compte existant recevait les listes avant le document principal,
   ne les appliquait pas, puis envoyait ses listes vides comme des suppressions. Garde-fou : un envoi qui retirerait des éléments d'une liste du compte
   est refusé depuis un appareil qui ne les a jamais reçues, et quand il viderait d'un coup une liste d'au moins 2 éléments, sauf restauration.
   Fichier : VRAIE sauvegarde produite par Ovilog 1.0.446 (18/11), données fictives (tests/fixtures/sauvegardes, indicatif 000789).
   A. 3 fois : restauration sur un compte neuf (PC), connexion d'un téléphone (horloges figées, cas qui déclenchait la perte) : tout revient,
      partout (fiches, mises bas, échos, soins, contrôles, lots, listes), format 3 au moins, fiches rangées par versions au serveur, rien perdu 20 s après.
   B. Garde-fou : liste vidée d'un coup sans geste = rien d'envoyé, erreur technique notée ; retirer un élément = envoyé ; restauration = vidage permis.
   Échoue avec le code d'avant (A : listes à 0). */
import { readFileSync } from 'fs';
import { demarrerHarnais } from './lib/harnais_sync.mjs';

const json = readFileSync(new URL('./fixtures/sauvegardes/sauvegarde_1.0.446_fictive.json', import.meta.url), 'utf8');
const sauvegarde = JSON.parse(json);
const LISTES = ['produits', 'acheteurs', 'intervenants', 'laitTank', 'journal', 'causesMortalite', 'traitementsCollectifs'];
const nbListe = (d, k) => k === 'produits' ? Object.values(d.produits || {}).flat().length : (d[k] || []).length;
const attenduListes = LISTES.map(k => nbListe(sauvegarde, k)).join('/');
const comptes = d => {
  const b = d.brebis || [], f = k => b.reduce((n, x) => n + (x[k] || []).length, 0);
  return [b.length, (d.beliers || []).length, (d.agnelles || []).length, f('agnelages'), f('echographies'), f('sanitaire'), f('controleLaitier'), (d.lots || []).length].join('/');
};
const attenduComptes = comptes(sauvegarde);
check0(!/^0\/0\/0/.test(attenduListes) && sauvegarde.schemaDonnees === undefined, 'fichier ancien (sans format) avec des listes : ' + attenduListes);
function check0(c, m) { if (!c) throw new Error('FAIL: ' + m); }

async function compteNeufAvecRestauration(h, horloge) {
  const email = 'restau-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '@ovilog-audit-jetable.test', mdp = 'AuditTest12345!';
  const pc = await h.ouvrir({ desktop: true });
  if (horloge) await pc.page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  await h.inscrire(pc, email, mdp);
  await h.attendre(pc, () => window.OvilogSync.getState().loggedIn && currentView === 'premiere-configuration', { label: 'compte neuf', timeout: 30000 });
  await pc.page.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
  await pc.page.waitForSelector('#import-file', { state: 'attached' });
  await pc.page.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await h.attendre(pc, n => DB.brebis.length === n && currentView === 'home', { label: 'restauration', arg: sauvegarde.brebis.length, timeout: 20000 });
  await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === sauvegarde.brebis.length, 'brebis au serveur', 60000);
  await h.attendreCalme(pc.uid, 2500);
  return { pc, email, mdp };
}
const listesServeur = async (h, uid) => {
  const r = await h.serveur(uid, 'listesCompte');
  const page = h.appareils.find(d => !d.page.isClosed()).page;
  return page.evaluate(([docs, L]) => L.map(k => { const d = docs[k]; if (!d) return 0; const v = recordVersListeCompte(materialiserFicheV(d)); return k === 'produits' ? Object.values(v || {}).flat().length : (v || []).length; }).join('/'), [r.docs || {}, LISTES]);
};
const listesAppareil = dev => dev.page.evaluate(L => L.map(k => k === 'produits' ? Object.values(DB.produits || {}).flat().length : (DB[k] || []).length).join('/'), LISTES);

// ---------- A. restauration d'une vraie sauvegarde ancienne, puis connexion d'un second appareil (3 fois)
for (let essai = 1; essai <= 3; essai++) {
  const h = await demarrerHarnais();
  const check = h.check;
  try {
    const { pc, email, mdp } = await compteNeufAvecRestauration(h, true);
    check(await pc.page.evaluate(() => DB.schemaDonnees >= 3), 'essai ' + essai + ' : format converti au format actuel (jamais reculé), obtenu ' + await pc.page.evaluate(() => DB.schemaDonnees));
    check(await listesServeur(h, pc.uid) === attenduListes, 'essai ' + essai + ' : listes du compte au serveur après restauration (' + LISTES.join('/') + ') : ' + await listesServeur(h, pc.uid) + ' attendu ' + attenduListes);
    const rb = await h.serveur(pc.uid, 'brebis');
    check(Object.values(rb.docs || {}).every(d => d.el), 'essai ' + essai + ' : fiches rangées par versions au serveur');
    const mob = await h.ouvrir({ contexte: { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true } });
    await mob.page.clock.setFixedTime(new Date('2026-12-10T09:05:00'));
    const gardeFou = []; mob.page.on('console', m => { if (/Garde-fou/.test(m.text())) gardeFou.push(m.text()); });
    await h.connecter(mob, email, mdp);
    await h.attendre(mob, n => DB.brebis.length === n, { label: 'téléphone : compte reçu', arg: sauvegarde.brebis.length, timeout: 60000 });
    await h.attendre(mob, a => JSON.stringify((DB.acheteurs || []).length) === a, { label: 'téléphone : listes reçues', arg: String(nbListe(sauvegarde, 'acheteurs')), timeout: 30000 });
    await mob.page.waitForTimeout(20000);
    const [lm, lp, ls] = [await listesAppareil(mob), await listesAppareil(pc), await listesServeur(h, pc.uid)];
    check(lm === attenduListes && lp === attenduListes && ls === attenduListes, 'essai ' + essai + ' : listes intactes 20 s après la connexion du téléphone : téléphone ' + lm + ', PC ' + lp + ', serveur ' + ls + ', attendu ' + attenduListes);
    const [cm, cp] = [await mob.page.evaluate(() => JSON.stringify(DB)), await pc.page.evaluate(() => JSON.stringify(DB))].map(t => comptes(JSON.parse(t)));
    check(cm === attenduComptes && cp === attenduComptes, 'essai ' + essai + ' : restauration complète (brebis/béliers/agnelles/mises bas/échos/soins/contrôles/lots) : téléphone ' + cm + ', PC ' + cp + ', attendu ' + attenduComptes);
    check(!gardeFou.length, 'essai ' + essai + ' : aucune suppression tentée par le téléphone : ' + gardeFou.join(' | '));
    check(!pc.erreurs.length && !mob.erreurs.length, 'essai ' + essai + ' : aucune erreur JS : ' + pc.erreurs.concat(mob.erreurs).join(' | '));
    console.log('A' + essai + '. sauvegarde 1.0.446 restaurée complètement (format ' + await pc.page.evaluate(() => DB.schemaDonnees) + '), listes ' + attenduListes + ' partout, rien perdu après la connexion du téléphone');

    // ---------- B. garde-fou (une fois)
    if (essai === 1) {
      const erreurs = []; pc.page.on('console', m => { if (/Garde-fou/.test(m.text())) erreurs.push(m.text()); });
      await pc.page.evaluate(() => { window.__erreursTech = []; const f = window.captureErreur; window.captureErreur = e => { window.__erreursTech.push(e && e.name); return f && f(e); }; });
      await pc.page.evaluate(() => { DB.acheteurs = []; saveData(DB); });                      // liste de 2 vidée d'un coup, sans geste
      await pc.page.waitForTimeout(2500);
      check(await listesServeur(h, pc.uid).then(t => t.split('/')[1]) === '2', 'B : liste entière vidée d\'un coup : rien n\'est envoyé (serveur toujours 2 acheteurs)');
      check(erreurs.length >= 1 && await pc.page.evaluate(() => window.__erreursTech.includes('GardeFouListesCompte')), 'B : refus noté (console et erreur technique) : ' + erreurs.join(' | '));
      await pc.page.evaluate(n => { DB.acheteurs = [n]; saveData(DB); }, sauvegarde.acheteurs[0]);   // retirer UN élément : geste normal, envoyé
      await h.attendreCalme(pc.uid, 2500);
      check(await listesServeur(h, pc.uid).then(t => t.split('/')[1]) === '1', 'B : retirer un acheteur sur deux est envoyé');
      await pc.page.evaluate(() => { OvilogSync.autoriserVidageListes(); DB.acheteurs = []; saveData(DB); });   // restauration : vidage voulu
      await h.attendreCalme(pc.uid, 2500);
      check(await listesServeur(h, pc.uid).then(t => t.split('/')[1]) === '0', 'B : vidage autorisé par une restauration : envoyé');
      console.log('B. garde-fou : vidage d\'un coup refusé et noté, retrait d\'un élément envoyé, vidage d\'une restauration permis');
    }
  } finally { await h.fin(); }
}
// ---------- C. cause B seule : compte au format actuel (sauvegarde d'aujourd'hui), un téléphone s'y connecte (2 fois)
const jsonActuel = JSON.stringify(Object.assign({}, sauvegarde, { schemaDonnees: 3 }));
for (let essai = 1; essai <= 2; essai++) {
  const h = await demarrerHarnais();
  const check = h.check;
  try {
    const email = 'nouvel-app-' + Date.now() + '@ovilog-audit-jetable.test', mdp = 'AuditTest12345!';
    const pc = await h.ouvrir({ desktop: true }); await pc.page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
    await h.inscrire(pc, email, mdp);
    await h.attendre(pc, () => window.OvilogSync.getState().loggedIn && currentView === 'premiere-configuration', { label: 'compte neuf', timeout: 30000 });
    await pc.page.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
    await pc.page.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(jsonActuel) });
    await h.attendre(pc, n => DB.brebis.length === n && currentView === 'home', { label: 'compte chargé', arg: sauvegarde.brebis.length, timeout: 20000 });
    await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === sauvegarde.brebis.length, 'brebis au serveur', 60000);
    await h.attendreCalme(pc.uid, 2500);
    check(await listesServeur(h, pc.uid) === attenduListes, 'C' + essai + ' : listes au serveur avant la connexion du téléphone');
    const mob = await h.ouvrir({ contexte: { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true } });
    await mob.page.clock.setFixedTime(new Date('2026-12-10T09:05:00'));
    await h.connecter(mob, email, mdp);
    await h.attendre(mob, n => DB.brebis.length === n, { label: 'téléphone : compte reçu', arg: sauvegarde.brebis.length, timeout: 60000 });
    await mob.page.waitForTimeout(15000);
    const [lm, lp, ls] = [await listesAppareil(mob), await listesAppareil(pc), await listesServeur(h, pc.uid)];
    check(lm === attenduListes && lp === attenduListes && ls === attenduListes, 'C' + essai + ' : nouvel appareil connecté, listes intactes : téléphone ' + lm + ', PC ' + lp + ', serveur ' + ls + ', attendu ' + attenduListes);
    console.log('C' + essai + '. nouvel appareil sur un compte existant : listes intactes partout');
  } finally { await h.fin(); }
}
console.log('test_restauration_listes : OK');
