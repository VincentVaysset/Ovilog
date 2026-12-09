/* Double changement de campagne depuis deux appareils du même compte (faux backend Firestore local, comptes jetables, données fictives).
   Avant le correctif : chaque appareil basculait de son côté, chaque agnelle devenait DEUX brebis (même n° officiel), sur tous les appareils.
   Règle : la bascule ne se fait qu'EN LIGNE, après relecture de la campagne au serveur, et sous un verrou de bascule posé en UNE opération
   (document users/{uid}/bascules/<campagne visée>, créé seulement s'il est absent) ; un refus ne modifie rien sur l'appareil refusé.
   1. B hors réseau : bascule refusée (« Connectez-vous… »), rien de modifié ; A bascule ; B revenu en ligne relance AVANT d'avoir reçu la bascule
      de A : refusée (« déjà changée sur un autre appareil »), rien de modifié ; puis B reçoit la bascule de A : 7 brebis, aucune en double.
   2. A et B valident en même temps : une seule bascule réussit, l'autre est refusée ; 7 brebis partout et au serveur, aucune en double.
   3. Le même appareil peut relancer sa propre bascule interrompue (verrou à son nom) ; un compte jamais connecté (appareil seul) bascule comme avant. */
import { demarrerHarnais } from './lib/harnais_sync.mjs';

const h = await demarrerHarnais();
const check = h.check;
const MDP = 'AuditTest12345!';

const jeu = dev => dev.page.evaluate(() => {
  const eid = i => '25000000045' + String(60000 + i).padStart(5, '0');
  DB.campagneDebut = campagneAnneeDebutPourDate(new Date().toISOString().slice(0, 10)); DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC Fictif' });
  DB.brebis = [1, 2, 3, 4, 5].map(i => ({ id: 'b' + i, eid: eid(i), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }));
  DB.beliers = [];
  DB.agnelles = [20, 21].map(i => ({ id: 'ag' + i, eid: eid(i), createdAt: 1, sanitaire: [], mouvements: [{ type: 'Entrée', cause: 'Tri (renouvellement)', date: '2026-08-01' }] }));
  saveData(DB);
});
const etat = dev => dev.page.evaluate(() => ({ campagne: DB.campagneDebut, brebis: DB.brebis.length, agnelles: (DB.agnelles || []).length,
  doublesEid: DB.brebis.length - new Set(DB.brebis.map(b => b.eid)).size }));
const basculer = dev => dev.page.evaluate(async () => { const r = await executerChangementCampagne(); return { ok: !!r.ok, bloque: !!r.bloque, raison: r.raison || '', message: r.message || '' }; });
const serveur = async uid => {
  const f = Object.values((await h.fiches(uid, 'brebis')).docs);
  const meta = await h.serveur(uid, 'meta');
  return { brebis: f.length, doublesEid: f.length - new Set(f.map(b => b.eid)).size, campagne: meta.data && meta.data.campagneDebut };
};

async function deuxAppareils(nom) {
  const mail = nom + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
  const A = await h.ouvrir();
  await h.inscrire(A, mail, MDP);
  await h.attendre(A, () => window.OvilogSync.getState().loggedIn, { label: 'A connecté' });
  await jeu(A);
  const uid = A.uid;
  await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs).length === 5, '5 brebis au serveur');
  await h.attendreServeur(uid, 'agnelles', r => Object.keys(r.docs).length === 2, '2 agnelles au serveur');
  await h.attendreCalme(uid);
  const B = await h.ouvrir({ desktop: true });
  await h.connecter(B, mail, MDP);
  await h.attendre(B, () => (DB.brebis || []).length === 5 && (DB.agnelles || []).length === 2, { timeout: 40000, label: 'B reçoit le troupeau' });
  await h.attendreCalme(uid, 2000);
  return { A, B, uid };
}

// --- 1. B hors réseau, puis B en ligne avant d'avoir reçu la bascule de A
{
  const { A, B, uid } = await deuxAppareils('bascule-hors-reseau');
  const N = (await etat(A)).campagne;
  await h.reseau(B, { coupe: true });
  const rB1 = await basculer(B);
  check(!rB1.ok && rB1.bloque && /Connectez-vous au réseau/.test(rB1.message), 'B hors réseau : bascule refusée avec message, obtenu ' + JSON.stringify(rB1));
  const eB1 = await etat(B);
  check(eB1.campagne === N && eB1.brebis === 5 && eB1.agnelles === 2, 'B hors réseau : rien de modifié, obtenu ' + JSON.stringify(eB1));
  const rA = await basculer(A);
  check(rA.ok, 'A bascule, obtenu ' + JSON.stringify(rA));
  await h.attendreServeur(uid, 'meta', r => r.data && r.data.campagneDebut === N + 1, 'campagne N+1 au serveur');
  // B revient en ligne mais n'a pas encore reçu la bascule (réception retardée) : sa relecture au serveur le refuse
  // (réseau rendu et bascule lancée dans le même tour : la bascule met d'office en attente toute réception, voir operationGroupeeEnCours)
  const rB2 = await B.page.evaluate(async () => { window.__fakeReseau = Object.assign(window.__fakeReseau || {}, { coupe: false });
    const r = await executerChangementCampagne(); return { ok: !!r.ok, bloque: !!r.bloque, raison: r.raison || '', message: r.message || '' }; });
  check(!rB2.ok && rB2.bloque && /déjà été changée sur un autre appareil/.test(rB2.message), 'B en retard : bascule refusée (déjà changée), obtenu ' + JSON.stringify(rB2));
  await h.attendre(B, n => DB.campagneDebut === n, { timeout: 40000, label: 'B reçoit la bascule de A', arg: N + 1 });
  await h.attendreCalme(uid, 3000);
  for (const d of [A, B]) {
    const e = await etat(d);
    check(e.brebis === 7 && e.doublesEid === 0 && e.agnelles === 0 && e.campagne === N + 1, 'cas 1 : 7 brebis, aucune en double sur chaque appareil, obtenu ' + JSON.stringify(e));
  }
  const s = await serveur(uid);
  check(s.brebis === 7 && s.doublesEid === 0 && s.campagne === N + 1, 'cas 1 : 7 brebis au serveur, aucune en double, obtenu ' + JSON.stringify(s));
  const verrou = await h.serveur(uid, 'bascules');
  check(verrou.docs && verrou.docs[String(N + 1)] && Object.keys(verrou.docs).length === 1, 'un seul verrou de bascule, au nom de la campagne visée');
  for (const d of [A, B]) check(!d.erreurs.length, 'aucune erreur JS : ' + d.erreurs.join(' | '));
  console.log('1. hors réseau / en retard : refusé, rien de modifié ; une seule bascule ; 7 brebis, 0 en double');
}

// --- 2. A et B valident en même temps
{
  const { A, B, uid } = await deuxAppareils('bascule-simultanee');
  const N = (await etat(A)).campagne;
  const [rA, rB] = await Promise.all([basculer(A), basculer(B)]);
  check(rA.ok !== rB.ok, 'une seule des deux bascules réussit, obtenu A ' + JSON.stringify(rA) + ' B ' + JSON.stringify(rB));
  const perdant = rA.ok ? rB : rA, gagnantDev = rA.ok ? A : B, perdantDev = rA.ok ? B : A;
  check(perdant.bloque && /autre appareil/.test(perdant.message), 'l\'autre est refusée avec un message, obtenu ' + JSON.stringify(perdant));
  await h.attendre(perdantDev, n => DB.campagneDebut === n, { timeout: 40000, label: 'le perdant reçoit la bascule', arg: N + 1 });
  await h.attendreCalme(uid, 3000);
  for (const d of [gagnantDev, perdantDev]) {
    const e = await etat(d);
    check(e.brebis === 7 && e.doublesEid === 0 && e.campagne === N + 1, 'cas 2 : 7 brebis, aucune en double, obtenu ' + JSON.stringify(e));
  }
  const s = await serveur(uid);
  check(s.brebis === 7 && s.doublesEid === 0 && s.campagne === N + 1, 'cas 2 : 7 brebis au serveur, aucune en double, obtenu ' + JSON.stringify(s));
  for (const d of [A, B]) check(!d.erreurs.length, 'aucune erreur JS : ' + d.erreurs.join(' | '));
  console.log('2. simultanée : une seule bascule, l\'autre refusée ; 7 brebis, 0 en double');
}

// --- 3. Même appareil : relance permise (verrou à son nom) ; appareil jamais connecté : bascule locale comme avant
{
  const { A, uid } = await deuxAppareils('bascule-relance');
  const N = (await etat(A)).campagne;
  const r1 = await A.page.evaluate(async n => window.OvilogSync.reserverBascule(n + 1, n), N);
  check(r1.ok, 'verrou posé par A, obtenu ' + JSON.stringify(r1));
  const r2 = await basculer(A);
  check(r2.ok, 'A relance sa bascule (verrou à son nom), obtenu ' + JSON.stringify(r2));
  await h.attendreServeur(uid, 'meta', r => r.data && r.data.campagneDebut === N + 1, 'campagne N+1 au serveur');
  const L = await h.ouvrir();
  await jeu(L);
  const rL = await basculer(L);
  const eL = await etat(L);
  check(rL.ok && eL.brebis === 7 && eL.campagne === N + 1, 'appareil jamais connecté : bascule locale comme avant, obtenu ' + JSON.stringify({ rL, eL }));
  console.log('3. relance sur le même appareil et appareil seul : bascule faite');
}

await h.fin();
console.log('test_double_bascule : OK');
