/* Synchro entre deux appareils ouverts en même temps (même compte) : l'écran qui REÇOIT ne doit ni sauter ni bloquer le défilement, et ne
   jamais masquer un vrai changement. Faux backend Firestore local, comptes jetables, données fictives.
   A = mobile qui saisit (échos bipées en série, même chemin d'écriture que la saisie rapide : ecrireSaisieVerifiee).
   B = PC qui fait défiler une liste / consulte une fiche ; C = mobile qui consulte un compteur (Accueil).
   Mesures : écritures au serveur et redessins dus à la synchro (render appelé depuis applyRemoteUpdate), position de défilement, chiffres affichés.
   1. Repos 60 s, rien saisi : 0 écriture, 0 redessin sur les trois appareils (aucune boucle), y compris après la remise en forme d'une fiche
      posée par un appareil ancien (pas rangée) et d'une liste de soins réécrite d'un bloc par un appareil d'avant la livraison 1.
   2. Une saisie sur A : au plus UN redessin sur B et sur C ; position de défilement gardée (liste Brebis, fiche brebis, Bilan de campagne).
   3. A bipe 20 brebis à la suite pendant que B fait défiler la liste : défilement jamais bloqué ni ramené en arrière, au plus UN redessin regroupé.
   4. Pendant la même série, C (Accueil) affiche les bons chiffres : 0 écart avec sa base une fois la série reçue, et un changement isolé est
      toujours affiché (le filtre « rien n'a changé » ne masque jamais un vrai changement).
   5. Même série côté mobile : C fait défiler la liste Brebis pendant que A bipe 10 brebis (mêmes exigences qu'en 3). */
import { demarrerHarnais } from './lib/harnais_sync.mjs';

const h = await demarrerHarnais();
// OVILOG_MESURE=1 : mesure seule (chaque écart est noté, le test continue jusqu'au bout)
const ecarts = [];
const check = process.env.OVILOG_MESURE ? (c, m) => { if (!c) { ecarts.push(m); console.log('  ÉCART : ' + m); } } : h.check;
const MDP = 'AuditTest12345!';
const mail = 'sync-defil-' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '@ovilog-audit-jetable.test';
const N_BREBIS = 90;

// Compteur de redessins : seuls ceux qui viennent de la synchro (applyRemoteUpdate) comptent ; render d'origine appelé tel quel.
const instrumenter = dev => dev.page.evaluate(() => {
  if (window.__renderOrigine) return;
  window.__renderOrigine = window.render;
  window.__redessinsSync = 0;
  window.render = function () {
    const pile = new Error().stack || '';
    if (/applyRemoteUpdate|redessinerApresSynchro/.test(pile)) window.__redessinsSync++;
    return window.__renderOrigine.apply(this, arguments);
  };
});
const redessins = dev => dev.page.evaluate(() => window.__redessinsSync);
const remettreCompteur = dev => dev.page.evaluate(() => { window.__redessinsSync = 0; });
const ecritures = async () => (await h.journal(uid)).length;

// --- compte : A (mobile) crée 90 brebis
const A = await h.ouvrir();
await h.inscrire(A, mail, MDP);
await h.attendre(A, () => window.OvilogSync.getState().loggedIn, { label: 'A connecté' });
// compte neuf rangé par versions AVANT la création des fiches : les fiches créées par l'appli n'ont donc jamais de copie figée (gel), à coup sûr
await h.attendreServeur(A.uid, 'meta', r => r.exists && r.data && r.data.schemaDonnees >= 3, 'compte neuf rangé par versions au serveur');
await A.page.evaluate(n => {
  const eid = i => '25000000045' + String(60000 + i).padStart(5, '0');
  DB.campagneDebut = campagneAnneeDebutPourDate(new Date().toISOString().slice(0, 10)); DB.campagneInitialisee = true;
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'GAEC Fictif' });
  DB.brebis = Array.from({ length: n }, (_, i) => ({ id: 'b' + i, eid: eid(i), numeroCourtTravailSieol: String(100 + i), statut: 'active', createdAt: 1,
    echographies: [], agnelages: [], sanitaire: [], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] }));
  DB.beliers = []; DB.agnelles = [];
  saveData(DB);
}, N_BREBIS);
const uid = A.uid;
await h.attendreServeur(uid, 'brebis', r => Object.keys(r.docs).length === N_BREBIS, N_BREBIS + ' brebis sur le serveur');
await h.attendreCalme(uid);

const B = await h.ouvrir({ desktop: true, contexte: { viewport: { width: 1400, height: 800 } } });
await h.connecter(B, mail, MDP);
const C = await h.ouvrir({ contexte: { viewport: { width: 400, height: 760 } } });
await h.connecter(C, mail, MDP);
for (const d of [B, C]) await h.attendre(d, n => (DB.brebis || []).length === n, { timeout: 40000, label: 'réception des brebis', arg: N_BREBIS });
await h.attendreCalme(uid, 3000);
for (const d of [A, B, C]) await instrumenter(d);

// --- 1. repos, avec les cas qui relancent un envoi automatique à la réception (apresFusionV2). Deux cas SÉPARÉS, chacun certain :
//   a. AVEC copie figée : fiche posée par un appareil ancien (pas rangée, sans el), rangée par l'appli (el + gel), puis réécrite d'un bloc par
//      l'appareil ancien (liste des soins ≠ gel) : le soin ajouté est repris (recupererEcrituresAnciennesV) sur tous les appareils.
//   b. SANS copie figée (compte neuf : fiche créée par l'appli sur un compte déjà rangé, cas d'une démo ou d'un nouveau client) : la même
//      réécriture d'un bloc ne fait ni erreur, ni doublon, ni boucle ; la fiche reste lisible et identique sur les trois appareils.
// Attendu ensuite : plus aucune écriture ni aucun redessin pendant 60 s.
const soinAncien = { date: '2026-11-21', produit: 'Produit Ancien', type: 'Traitement' };
await h.ecrireServeur(uid, [{ type: 'set', path: 'users/' + uid + '/brebis/ancienne', data: { id: 'ancienne', eid: '250000000456' + '69999', numeroCourtTravailSieol: '999', statut: 'active', createdAt: 1,
  echographies: [], agnelages: [], sanitaire: [{ date: '2026-11-02', produit: 'Produit A', type: 'Traitement', dose: '2 cc' }], notes: [], mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2024-01-01' }], controleLaitier: [], modesRepro: [] } }]);
await h.attendreServeur(uid, 'brebis', r => r.docs.ancienne && r.docs.ancienne.el && r.docs.ancienne.gel && Array.isArray(r.docs.ancienne.gel.sanitaire), 'fiche de l\'appareil ancien rangée (el + copie figée)', 40000);
await h.attendreCalme(uid, 2000);
// a. avec copie figée
const gelAncienne = (await h.serveur(uid, 'brebis')).docs.ancienne.gel;
check(gelAncienne.sanitaire.length === 1, 'a : copie figée de la fiche ancienne = son soin d\'origine');
await h.ecrireServeur(uid, [{ type: 'update', path: 'users/' + uid + '/brebis/ancienne', data: { sanitaire: gelAncienne.sanitaire.concat([soinAncien]) } }]);
await h.attendreServeur(uid, 'brebis', r => (r.docs.ancienne.gel.sanitaire || []).some(x => x.produit === 'Produit Ancien'), 'a : soin de l\'appareil ancien repris (copie figée à jour)', 40000);
for (const d of [A, B, C]) await h.attendre(d, () => { const f = (DB.brebis || []).find(b => b.id === 'ancienne'); return !!f && f.sanitaire.length === 2 && f.sanitaire.some(x => x.produit === 'Produit Ancien'); }, { label: 'a : soin repris reçu', timeout: 30000 });
await h.attendreCalme(uid, 3000);
console.log('1a. avec copie figée : fiche ancienne rangée, soin de l\'appareil ancien repris partout');
// b. sans copie figée
const docB1 = (await h.serveur(uid, 'brebis')).docs.b1;
check(docB1 && docB1.el && !docB1.gel, 'b : b1 rangée par versions SANS copie figée (compte neuf)');
const avantB1 = await Promise.all([A, B, C].map(d => d.page.evaluate(() => JSON.stringify(DB.brebis.find(b => b.id === 'b1')))));
await h.ecrireServeur(uid, [{ type: 'update', path: 'users/' + uid + '/brebis/b1', data: { sanitaire: [soinAncien] } }]);
await h.dormir(5000);
await h.attendreCalme(uid, 3000);
for (const [k, d] of [A, B, C].entries()) {
  const f = await d.page.evaluate(() => DB.brebis.find(b => b.id === 'b1'));
  check(f && f.eid === JSON.parse(avantB1[k]).eid && f.sanitaire.length <= 1 && f.sanitaire.every(x => x.produit === 'Produit Ancien'), 'b : b1 lisible, sans doublon de soin (appareil ' + 'ABC'[k] + ')');
}
const soinsB1 = await Promise.all([A, B, C].map(d => d.page.evaluate(() => JSON.stringify(DB.brebis.find(b => b.id === 'b1').sanitaire))));
check(soinsB1.every(x => x === soinsB1[0]), 'b : b1 identique sur les trois appareils');
console.log('1b. sans copie figée : ni erreur, ni doublon, b1 identique partout (soin ' + (JSON.parse(soinsB1[0]).length ? 'repris' : 'non repris') + ')');
await A.page.evaluate(() => render('home'));
await B.page.evaluate(() => render('list'));
await C.page.evaluate(() => render('home'));
await h.dormir(1500);
for (const d of [A, B, C]) await remettreCompteur(d);
const e0 = await ecritures();
await h.dormir(60000);
const e1 = await ecritures();
const rRepos = [await redessins(A), await redessins(B), await redessins(C)];
console.log('1. repos 60 s : écritures ' + (e1 - e0) + ', redessins A/B/C ' + rRepos.join('/'));
check(e1 === e0, 'repos : aucune écriture au serveur (' + (e1 - e0) + ')');
check(rRepos.every(n => n === 0), 'repos : aucun redessin dû à la synchro (' + rRepos.join('/') + ')');

// Saisie d'une écho sur A, par le chemin de la saisie rapide (fiche relue, écriture vérifiée)
const biper = i => A.page.evaluate(i => {
  const f = DB.brebis.find(x => x.id === 'b' + i);
  const contenu = { type: 'stade', date: new Date().toISOString().slice(0, 10), stade: 'Début', agneaux: null, nombreAgneaux: null, special: null, parasitisme: null, campagne: DB.campagneDebut };
  const echoId = idAleatoireElement();
  const r = ecrireSaisieVerifiee({ col: 'brebis', ficheId: f.id, eid: f.eid, appliquer: x => { x.echographies = x.echographies || []; x.echographies.push(Object.assign({ id: echoId }, contenu)); },
    verifier: x => (x.echographies || []).some(e => e.id === echoId) });
  return r && r.ok !== false;
}, i);

// --- 2. une saisie sur A : au plus un redessin, position gardée, sur trois écrans de B
const ECRANS_B = [['liste Brebis', "render('list')"], ['fiche brebis', "render('detail', 'b5')"], ['Bilan de campagne', "render('bilan-campagne')"]];
let k = 0;
for (const [nom, ouvrir] of ECRANS_B) {
  await B.page.evaluate(o => { eval(o); }, ouvrir);
  await h.dormir(400);
  const yVoulu = await B.page.evaluate(() => { const max = document.documentElement.scrollHeight - innerHeight; window.scrollTo(0, Math.max(0, Math.floor(max * 0.6))); return window.scrollY; });
  await remettreCompteur(A); await remettreCompteur(B); await remettreCompteur(C);
  await biper(k++);
  await h.attendre(B, n => (DB.brebis || []).reduce((t, b) => t + (b.echographies || []).length, 0) === n, { label: 'B reçoit l\'écho', arg: k });
  await h.dormir(1500);
  const [rA, rB, rC, y] = [await redessins(A), await redessins(B), await redessins(C), await B.page.evaluate(() => window.scrollY)];
  console.log('2. ' + nom + ' : redessins A ' + rA + ', B ' + rB + ', C ' + rC + ', défilement ' + yVoulu + ' → ' + y);
  check(rA === 0, nom + ' : l\'appareil qui écrit ne se redessine pas sur l\'écho de sa propre écriture (' + rA + ')');
  check(rB <= 1 && rC <= 1, nom + ' : au plus un redessin par saisie reçue (B ' + rB + ', C ' + rC + ')');
  check(Math.abs(y - yVoulu) <= 2, nom + ' : position de défilement gardée (' + yVoulu + ' → ' + y + ')');
}

// --- 3 et 4. A bipe 20 brebis à la suite ; B fait défiler la liste Brebis ; C consulte l'Accueil
await B.page.evaluate(() => { render('list'); window.scrollTo(0, 0); });
await C.page.evaluate(() => render('home'));
await h.dormir(800);
await remettreCompteur(A); await remettreCompteur(B); await remettreCompteur(C);
await B.page.mouse.move(700, 400);
const positions = [];
let fini = false;
const defiler = (async () => {
  while (!fini) {
    const avant = await B.page.evaluate(() => window.scrollY);
    await B.page.mouse.wheel(0, 60);
    await h.dormir(90);
    let apres = await B.page.evaluate(() => ({ y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight }));
    // machine chargée : l'image suivante peut venir après 90 ms ; un cran vraiment perdu (défilement bloqué) ne bouge toujours pas une seconde plus tard
    for (let t = 0; t < 10 && apres.y <= avant && avant < apres.max - 2; t++) { await h.dormir(100); apres = await B.page.evaluate(() => ({ y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight })); }
    positions.push([avant, apres.y, apres.max]);
  }
})();
for (let i = 0; i < 20; i++) { check(await biper(k++), 'bip ' + (i + 1) + ' enregistré sur A'); await h.dormir(250); }
await h.attendre(B, n => (DB.brebis || []).reduce((t, b) => t + (b.echographies || []).length, 0) === n, { label: 'B reçoit les 20 échos', arg: k });
await h.dormir(600);
fini = true; await defiler;
// défilement : jamais ramené en arrière ni bloqué (une molette qui ne fait rien alors qu'il reste de la page = bloqué)
const recul = positions.filter(([av, ap]) => ap < av - 2);
const bloque = positions.filter(([av, ap, max]) => ap <= av && av < max - 2);
console.log('3. série de 20 bips : ' + positions.length + ' crans de molette, reculs ' + recul.length + ', crans sans effet ' + bloque.length);
check(recul.length === 0, 'défilement jamais ramené en arrière pendant la série (' + JSON.stringify(recul.slice(0, 5)) + ')');
check(bloque.length === 0, 'défilement jamais bloqué pendant la série (' + JSON.stringify(bloque.slice(0, 5)) + ')');
await h.dormir(1500);
const rSerieB = await redessins(B);
console.log('3. redessins de B pendant et après la série : ' + rSerieB);
check(rSerieB <= 1, 'B : au plus un redessin regroupé pour la série (' + rSerieB + ')');
const rSerieA = await redessins(A), rSerieC = await redessins(C);
console.log('3. redessins de A (qui bipe) : ' + rSerieA + ', de C (Accueil, sans défilement) : ' + rSerieC);
check(rSerieA === 0, 'A : aucun redessin sur l\'écho de ses propres bips (' + rSerieA + ')');

// 4. C : chiffres affichés = ceux de sa base (0 écart), série entière reçue
const affiche = async () => C.page.evaluate(() => { const e = document.querySelector('#ac-echo-resume b'); return e ? Number(e.textContent) : null; });
const attendu = await C.page.evaluate(() => dernierPassageEchoAccueil().passees);   // passées = brebis échographiées (la fiche « ancienne » n'en a pas)
await h.attendre(C, n => { const e = document.querySelector('#ac-echo-resume b'); return e && Number(e.textContent) === n; }, { label: 'C affiche ' + k + ' passées', arg: k, timeout: 5000 });
check(attendu === k && await affiche() === k, 'C (Accueil) : ' + k + ' passées affichées, base ' + attendu + ', 0 écart');
// un changement isolé, sans défilement : affiché
await biper(k++);
await h.attendre(C, n => { const e = document.querySelector('#ac-echo-resume b'); return e && Number(e.textContent) === n; }, { label: 'C affiche le bip isolé', arg: k, timeout: 5000 });
console.log('4. C affiche ' + (await affiche()) + ' passées (base ' + (await C.page.evaluate(() => dernierPassageEchoAccueil().passees)) + ')');

// --- 5. même série côté MOBILE : C fait défiler la liste Brebis pendant que A bipe 10 brebis
await C.page.evaluate(() => { render('list'); window.scrollTo(0, 0); });
await h.dormir(800);
await remettreCompteur(C);
await C.page.mouse.move(200, 400);
const posC = [];
let finiC = false;
const defilerC = (async () => {
  while (!finiC) {
    const avant = await C.page.evaluate(() => window.scrollY);
    await C.page.mouse.wheel(0, 50);
    await h.dormir(90);
    let apres = await C.page.evaluate(() => ({ y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight }));
    // machine chargée : l'image suivante peut venir après 90 ms ; un cran vraiment perdu (défilement bloqué) ne bouge toujours pas une seconde plus tard
    for (let t = 0; t < 10 && apres.y <= avant && avant < apres.max - 2; t++) { await h.dormir(100); apres = await C.page.evaluate(() => ({ y: window.scrollY, max: document.documentElement.scrollHeight - innerHeight })); }
    posC.push([avant, apres.y, apres.max]);
  }
})();
for (let i = 0; i < 10; i++) { await biper(k++); await h.dormir(250); }
await h.attendre(C, n => (DB.brebis || []).reduce((t, b) => t + (b.echographies || []).length, 0) === n, { label: 'C reçoit les 10 échos', arg: k });
await h.dormir(600);
finiC = true; await defilerC;
const reculC = posC.filter(([av, ap]) => ap < av - 2), bloqueC = posC.filter(([av, ap, max]) => ap <= av && av < max - 2);
await h.dormir(1500);
const rC5 = await redessins(C);
console.log('5. mobile, série de 10 bips : ' + posC.length + ' crans, reculs ' + reculC.length + ', crans sans effet ' + bloqueC.length + ', redessins ' + rC5);
check(reculC.length === 0 && bloqueC.length === 0, 'mobile : défilement jamais bloqué ni ramené en arrière (' + JSON.stringify(reculC.concat(bloqueC).slice(0, 5)) + ')');
check(rC5 <= 1, 'mobile : au plus un redessin regroupé pour la série (' + rC5 + ')');

for (const d of [A, B, C]) check(!d.erreurs.length, 'aucune erreur JavaScript : ' + d.erreurs.join(' | '));
await h.fin();
if (ecarts.length) { console.log('MESURE : ' + ecarts.length + ' écart(s)'); process.exit(1); }
console.log('test_synchro_defilement : OK');
