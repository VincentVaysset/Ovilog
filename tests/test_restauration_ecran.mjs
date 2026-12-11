/* « Restauration en cours… » (11/12) : pendant qu'une sauvegarde restaurée part au serveur, aucun appareil ne montre de chiffres
   (cas réel : l'ancien et le nouveau troupeau vus ensemble pendant une minute).
   Faux serveur LENT (chaque lot met 300 ms) ; compte avec 300 brebis, PC et mobile connectés ; le PC restaure une sauvegarde de 310 brebis.
   1. PC : écran « Restauration en cours… » (avancement « N fiches envoyées sur M »), aucun autre écran dessiné avant la fin de l'envoi ;
      ensuite l'Accueil avec 310 brebis ; la marque du compte est fermée.
   2. Mobile : « Restauration en cours sur un autre appareil… » tant que la marque est ouverte ; tout écran dessiné pendant ce temps
      montre l'ancien (300) ou le nouveau (310) troupeau, jamais un mélange ; à la fin, 310.
   3. Marque restée ouverte depuis plus de 15 min (appareil éteint pendant une restauration) : chiffres montrés, ligne ambre
      « Restauration interrompue sur un autre appareil ».
   Jeux SYNTHÉTIQUES (indicatif fictif 000456). */
import { demarrerHarnais } from './lib/harnais_sync.mjs';

function troupeau(n, prefixe) {
  const brebis = [];
  for (let i = 0; i < n; i++) {
    const eid = '2500000456' + (i % 7) + String(10000 + i).slice(-4);
    brebis.push({ id: prefixe + '-' + i, eid, createdAt: 1, dateEntree: '2020-10-01', statut: 'active', pere: '', mere: '', echographies: [], controleLaitier: [],
      sanitaire: Array.from({ length: 6 }, (_, k) => ({ id: prefixe + 's' + i + '-' + k, date: '2026-0' + (1 + k) + '-10', type: 'Traitement', sousType: 'Antiparasitaire', produit: 'Produit exemple', quantiteCc: 5, delaiLait: 3, delaiViande: 21, commentaire: 'Soin de démonstration ' + k })),
      agnelages: [], mouvements: [{ id: prefixe + 'm' + i, type: 'Entrée', date: '2020-10-01', cause: 'Import Nouveaux animaux (née)' }] });
  }
  return { brebis, beliers: [], agnelles: [], campagneDebut: 2026, campagneInitialisee: true, schemaDonnees: 3,
    exploitation: { nom: 'Exploitation exemple', indicatifMarquage: '000456', campagneMoisDebut: 10, campagneJourDebut: 1 } };
}

const h = await demarrerHarnais();
const check = h.check;
try {
  const email = 'restau-' + Date.now() + '@ovilog-audit-jetable.test', mdp = 'AuditTest12345!';
  const pc = await h.ouvrir({ desktop: true, contexte: { viewport: { width: 1500, height: 1000 }, acceptDownloads: true, locale: 'fr-FR' } });
  await h.inscrire(pc, email, mdp);
  await h.attendre(pc, () => window.OvilogSync.getState().loggedIn && currentView === 'premiere-configuration', { label: 'compte neuf', timeout: 30000 });
  const importer = async (dev, donnees) => {
    await dev.page.evaluate(() => { parametresTab = 'sauvegarde'; parametresRubrique = 'sauvegarde'; render('parametres'); });
    await dev.page.waitForSelector('#import-file', { state: 'attached' });
    await dev.page.setInputFiles('#import-file', { name: 'sauvegarde.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(donnees)) });
  };
  await importer(pc, troupeau(300, 'A'));
  await h.attendre(pc, () => currentView === 'home' && DB.brebis.length === 300 && !DB.restauration.fin === false, { label: 'import A terminé', timeout: 60000 });
  await h.attendreCalme(pc.uid, 2000);
  const mob = await h.ouvrir({ contexte: { viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, locale: 'fr-FR' } });
  await h.connecter(mob, email, mdp);
  await h.attendre(mob, () => DB.brebis.length === 300 && currentView === 'home', { label: 'mobile : A reçu', timeout: 60000 });
  await h.attendreCalme(pc.uid, 2000);
  // chaque écran DESSINÉ est relevé avec le nombre de brebis qu'il montre
  const espion = () => { window.__rendus = []; const r = render; render = function (v) { r.apply(this, arguments); window.__rendus.push({ vue: currentView, brebis: DB.brebis.filter(b => (b.statut || 'active') === 'active').length, avancement: (document.getElementById('restauration-avancement') || {}).textContent || '' }); }; };
  await pc.page.evaluate(espion); await mob.page.evaluate(espion);

  // ---------- 1 et 2. restauration de 310 brebis sur un serveur lent
  await h.lotsLents(300);
  await importer(pc, troupeau(310, 'B'));
  await h.attendre(pc, () => currentView === 'restauration', { label: 'PC : écran de restauration', timeout: 10000 });
  const texteEcran = await pc.page.evaluate(() => document.getElementById('app').innerText.replace(/\s+/g, ' '));
  check(/Restauration en cours…/.test(texteEcran) && !/\b310\b|\b300\b/.test(texteEcran.replace(/\d+ fiches envoyées sur \d+/, '')), 'PC : « Restauration en cours… », aucun chiffre du troupeau : ' + texteEcran);
  await h.attendre(mob, () => currentView === 'restauration', { label: 'mobile : écran de restauration (autre appareil)', timeout: 20000 });
  check(/sur un autre appareil/.test(await mob.page.evaluate(() => document.getElementById('app').innerText)), 'mobile : « Restauration en cours sur un autre appareil »');
  try { await h.attendre(pc, () => currentView === 'home' && DB.brebis.length === 310, { label: 'PC : Accueil après l\'envoi', timeout: 40000 }); } catch (e) { console.log('DIAG', JSON.stringify(await pc.page.evaluate(() => ({ vue: currentView, n: DB.brebis.length, loc: restaurationLocale, marque: DB.restauration, d: window.OvilogSync.etatEnvoiDiag(), av: window.OvilogSync.avancementEnvoi() })))); throw e; }
  await h.attendre(mob, () => currentView !== 'restauration' && DB.brebis.length === 310 && DB.brebis.every(b => b.id.startsWith('B-')), { label: 'mobile : chiffres après la restauration', timeout: 120000 });
  await h.lotsLents(0);
  const rPc = await pc.page.evaluate(() => window.__rendus), rMob = await mob.page.evaluate(() => window.__rendus);
  const rPcImport = rPc.slice(rPc.findIndex(x => x.vue === 'restauration'));   // à partir de la confirmation de l'import
  const pcAvantFin = rPcImport.slice(0, rPcImport.findIndex(x => x.vue === 'home'));
  check(pcAvantFin.length >= 1 && pcAvantFin.every(x => x.vue === 'restauration'), 'PC : rien d\'autre que l\'écran de restauration avant la fin : ' + JSON.stringify(pcAvantFin.map(x => x.vue)));
  check(rPcImport.filter(x => x.vue !== 'restauration').every(x => x.brebis === 310), 'PC : chiffres montrés seulement une fois tout envoyé (310) : ' + JSON.stringify(rPc));
  check(rPc.some(x => /\d+ fiches envoyées sur \d+/.test(x.avancement)), 'PC : avancement « N fiches envoyées sur M »');
  check(rMob.some(x => x.vue === 'restauration'), 'mobile : écran de restauration montré');
  const melanges = rMob.filter(x => x.vue !== 'restauration' && x.brebis !== 300 && x.brebis !== 310);
  check(!melanges.length, 'mobile : jamais un troupeau mélangé à l\'écran : ' + JSON.stringify(melanges));
  const marque = ((await h.serveur(pc.uid, 'meta')).data || {}).restauration;
  check(marque && marque.debut && marque.fin, 'marque du compte fermée sur le serveur : ' + JSON.stringify(marque));
  console.log('1. PC : écran de restauration (' + pcAvantFin.length + ' dessin(s)) puis Accueil à 310 ; 2. mobile : écran « autre appareil », jamais de troupeau mélangé (' + rMob.length + ' dessins relevés)');

  // ---------- 3. marque restée ouverte (appareil éteint) : au-delà de 15 min, chiffres + ligne ambre
  const vieux = new Date(Date.now() - 20 * 60000).toISOString();
  await h.ecrireServeur(pc.uid, [{ type: 'update', path: 'users/' + pc.uid + '/meta/main', data: { restauration: { id: 'r-vieille', debut: vieux, fin: null, appareil: 'appareil-eteint' } } }]);
  await h.attendre(mob, () => DB.restauration && DB.restauration.id === 'r-vieille', { label: 'mobile : marque oubliée reçue', timeout: 30000 });
  await mob.page.evaluate(() => render('home'));
  const m3 = await mob.page.evaluate(() => ({ vue: currentView, bandeau: (document.getElementById('bandeau-restauration') || {}).textContent || '' }));
  check(m3.vue === 'home' && /Restauration interrompue sur un autre appareil/.test(m3.bandeau), 'marque de plus de 15 min : chiffres montrés avec « Restauration interrompue sur un autre appareil » : ' + JSON.stringify(m3));
  console.log('3. marque oubliée depuis 20 min : Accueil avec « Restauration interrompue sur un autre appareil »');
  console.log('test_restauration_ecran : OK');
} finally { await h.fin(); }
