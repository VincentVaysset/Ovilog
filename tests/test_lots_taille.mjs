/* Taille des lots envoyés au serveur (11/12). Cas réel : « Importer une sauvegarde » sur un compte qui avait déjà un troupeau ; le serveur
   a refusé le lot (« Transaction too big. Decrease transaction size. », 387 opérations, 1,1 Mo écrit + 150 fiches supprimées), l'appli l'a
   rejoué opération par opération : pendant une minute, tous les appareils ont vu l'ancien et le nouveau troupeau ensemble.
   Le faux serveur refuse comme le vrai un lot trop lourd (octets écrits + fiches supprimées, plafond réglable).
   1. Remplacement d'un troupeau de 300 brebis par un autre de 310 (identifiants différents), PC et mobile connectés : aucun lot refusé,
      le mobile et le serveur ne montrent JAMAIS plus de 310 brebis (suppressions envoyées avec les nouvelles fiches), chiffres finaux justes.
   2. Serveur réglé plus bas que les lots de l'appli : le lot refusé est recoupé en deux (jamais rejoué fiche par fiche), signalé dans
      « Erreurs » (LotRefuse), et tout arrive.
   Jeux SYNTHÉTIQUES (indicatif fictif 000456). Échoue avec le code d'avant (lot refusé, puis repli opération par opération). */
import { demarrerHarnais } from './lib/harnais_sync.mjs';

function troupeau(n, prefixe) {
  const brebis = [];
  for (let i = 0; i < n; i++) {
    const num = String(10000 + i).slice(-5);
    const eid = '2500000456' + (i % 7) + num.slice(1);
    const soins = Array.from({ length: 8 }, (_, k) => ({ id: prefixe + 's' + i + '-' + k, date: '2026-0' + (1 + k % 9) + '-1' + (k % 9), type: 'Traitement', sousType: 'Antiparasitaire', produit: 'Produit exemple ' + k, quantiteCc: 5, voie: 'Orale', faitPar: 'Éleveur', delaiLait: 3, delaiViande: 21, commentaire: 'Soin de démonstration numéro ' + k }));
    const controles = Array.from({ length: 4 }, (_, k) => ({ id: prefixe + 'c' + i + '-' + k, campagne: 2025, controle: k + 1, date: '2026-0' + (2 + k * 2) + '-15', quantite: 1000 + k * 100 }));
    brebis.push({ id: prefixe + '-' + i, eid, createdAt: 1, dateEntree: '2020-10-01', statut: 'active', pere: '', mere: '', echographies: [], sanitaire: soins, controleLaitier: controles,
      agnelages: [{ id: prefixe + 'a' + i, date: '2025-11-1' + (i % 9), campagne: 2025, codeRepro: 'MN', lambs: [{ id: prefixe + 'l' + i, sexe: 'Mâle', eid: '', sanitaire: [], mouvements: [] }] }],
      mouvements: [{ id: prefixe + 'm' + i, type: 'Entrée', date: '2020-10-01', cause: 'Import Nouveaux animaux (née)' }], notes: [{ id: prefixe + 'n' + i, date: '2026-01-05', texte: 'Note de démonstration pour la brebis ' + i }] });
  }
  return { brebis, beliers: [], agnelles: [], campagneDebut: 2026, campagneInitialisee: true, schemaDonnees: 3,
    exploitation: { nom: 'Exploitation exemple', indicatifMarquage: '000456', campagneMoisDebut: 10, campagneJourDebut: 1 } };
}

const h = await demarrerHarnais();
const check = h.check;
try {
  const email = 'lots-' + Date.now() + '@ovilog-audit-jetable.test', mdp = 'AuditTest12345!';
  const pc = await h.ouvrir({ desktop: true, contexte: { viewport: { width: 1500, height: 1000 }, acceptDownloads: true, locale: 'fr-FR' } });
  await pc.page.clock.setFixedTime(new Date('2026-12-10T09:00:00'));
  await h.inscrire(pc, email, mdp);
  await h.attendre(pc, () => window.OvilogSync.getState().loggedIn && currentView === 'premiere-configuration', { label: 'compte neuf', timeout: 30000 });
  await pc.page.evaluate(() => { window.__erreursCapturees = []; const f = window.captureErreur; window.captureErreur = e => { window.__erreursCapturees.push(e && e.name); return f && f(e); }; });
  const importer = async (dev, donnees) => {
    await dev.page.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
    await dev.page.waitForSelector('#import-file', { state: 'attached' });
    await dev.page.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(donnees)) });
  };
  const A = troupeau(300, 'A'), B = troupeau(310, 'B');
  await importer(pc, A);
  await h.attendre(pc, () => DB.brebis.length === 300, { label: 'import A', timeout: 30000 });
  await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === 300, 'A sur le serveur', 60000);
  await h.attendreCalme(pc.uid, 2000);
  const mob = await h.ouvrir({ contexte: { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, locale: 'fr-FR' } });
  await mob.page.clock.setFixedTime(new Date('2026-12-10T09:05:00'));
  await h.connecter(mob, email, mdp);
  await h.attendre(mob, () => DB.brebis.length === 300, { label: 'mobile : A reçu', timeout: 60000 });
  await h.attendreCalme(pc.uid, 2000);
  const refusAvant = (await h.lotsRefuses(pc.uid)).length;

  // ---------- 1. Remplacement de A (300) par B (310) : jamais les deux troupeaux ensemble, aucun lot refusé
  let maxMobile = 0, maxServeur = 0, fini = false;
  const veille = (async () => {
    while (!fini) {
      const m = await mob.page.evaluate(() => DB.brebis.length).catch(() => 0);
      const sv = Object.keys((await h.serveur(pc.uid, 'brebis')).docs || {}).length;
      maxMobile = Math.max(maxMobile, m); maxServeur = Math.max(maxServeur, sv);
      await h.dormir(30);
    }
  })();
  await importer(pc, B);
  await h.attendre(pc, () => DB.brebis.length === 310, { label: 'import B', timeout: 30000 });
  await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === 310 && Object.keys(r.docs).every(id => id.startsWith('B-')), 'B sur le serveur', 90000);
  await h.attendre(mob, () => DB.brebis.length === 310 && DB.brebis.every(b => b.id.startsWith('B-')), { label: 'mobile : B reçu', timeout: 90000 });
  fini = true; await veille;
  const refus1 = (await h.lotsRefuses(pc.uid)).slice(refusAvant);
  check(!refus1.length, 'aucun lot refusé pour sa taille, obtenu ' + JSON.stringify(refus1));
  check(maxServeur <= 310 && maxMobile <= 310, 'jamais l\'ancien et le nouveau troupeau ensemble : au plus ' + maxServeur + ' fiches sur le serveur, ' + maxMobile + ' sur le mobile (attendu ≤ 310)');
  const lots = await pc.page.evaluate(() => { const L = window.__lotsEnvoi; return L ? { ops: L.LOT_MAX_OPERATIONS, octets: L.LOT_MAX_OCTETS } : null; });
  check(!!lots && lots.octets < 1000000, 'lots de l\'appli plafonnés sous la limite du serveur');
  console.log('1. 300 brebis remplacées par 310 : aucun lot refusé, au plus ' + maxServeur + ' fiches sur le serveur et ' + maxMobile + ' sur le mobile');

  // ---------- 2. Serveur plus strict que les lots de l'appli : lot recoupé en deux, jamais fiche par fiche, signalé dans « Erreurs »
  await h.attendreCalme(pc.uid, 2000);
  await h.limiteLot(120000);
  const journalAvant = (await h.journal(pc.uid)).length;
  await importer(pc, A);
  await h.attendre(pc, () => DB.brebis.length === 300, { label: 'import A (2)', timeout: 30000 });
  await h.attendreServeur(pc.uid, 'brebis', r => Object.keys(r.docs || {}).length === 300 && Object.keys(r.docs).every(id => id.startsWith('A-')), 'A sur le serveur (2)', 90000);
  await h.attendre(mob, () => DB.brebis.length === 300 && DB.brebis.every(b => b.id.startsWith('A-')), { label: 'mobile : A reçu (2)', timeout: 90000 });
  await h.limiteLot(null);
  const refus2 = (await h.lotsRefuses(pc.uid)).slice(refusAvant);
  const ecrits = (await h.journal(pc.uid)).slice(journalAvant);
  const fichesSeules = ecrits.filter(e => e.ops.filter(o => /\/brebis\//.test(o.path)).length === 1).length;
  check(refus2.length > 0, 'le serveur plus strict a bien refusé un lot');
  check(fichesSeules <= 2 && ecrits.length < 60, 'lot refusé recoupé en lots plus petits, jamais rejoué fiche par fiche : ' + ecrits.length + ' écritures, dont ' + fichesSeules + ' d\'une seule fiche');
  check(await pc.page.evaluate(() => window.__erreursCapturees.includes('LotRefuse')), 'lot refusé signalé dans « Erreurs » (LotRefuse)');
  console.log('2. serveur plus strict : ' + refus2.length + ' refus, recoupés en ' + ecrits.length + ' écritures, signalés dans « Erreurs », tout est arrivé');
  console.log('test_lots_taille : OK');
} finally { await h.fin(); }
