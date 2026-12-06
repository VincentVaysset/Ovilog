/* Jeu SYNTHÉTIQUE des fiches agneau (indicatif 000456, aucune donnée réelle), campagne 2026, horloge du test au 10/12/2026.
   m1 (n° de travail 590, lot IA, Bilan SIEOL 2025) : mise bas IA du 20/11/2026 : a1 mâle sous la mère (père IA + ISOL, 2 soins dont un délai
   viande en cours, 1 note), a2 femelle vendue, a3 mort-né (pas de fiche). m2 : a4 mâle adopté par m3. m3 : a5 femelle sous la mère (m3 l'élève
   avec a4). m4 (mise à la traite cette campagne) : a6 mâle sous la mère (mère traite : pas de mention de traite). m5 : a7 mort, a8 sorti en
   inventaire. Rend la liste des EID des agneaux qui ont une fiche. */
export function jeuFicheAgneau() {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({}); DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { indicatifMarquage: '000456', typeSuivi: 'cls' });
  const E = n => '2500000456' + n;
  const brebis = (id, n, x) => Object.assign({ id, eid: E(n), statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [], controleLaitier: [], modesRepro: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2021-01-10' }] }, x || {});
  const naiss = d => [{ type: 'Entrée', cause: 'Naissance', date: d }];
  const ag = (n, sexe, d, x) => Object.assign({ eid: E(n), sexe, adopte: false, sanitaire: [], notes: [], mouvements: naiss(d) }, x || {});
  const soin = (date, produit, delaiViandeJours, x) => Object.assign({ type: 'Traitement', sousType: 'Antiparasitaire', produit, date, quantiteCc: 2, intervenant: 'Éleveur', delaiLaitJours: 0, delaiViandeJours }, x || {});
  const m1 = brebis('m1', '69001', { numeroCourtTravailSieol: '590',
    modesRepro: [{ date: '2026-06-15', mode: 'IA', lotId: 'LIA', campagne: 2026 }],
    agnelages: [{ date: '2026-11-20', campagne: 2026, codeRepro: 'IA', lambs: [
      ag('71001', 'Mâle', '2026-11-20', { pereIa: { pereCourt: '40518', pereNumero: '00001240518', indexIsol: 112.5, source: 'import' },
        sanitaire: [soin('2026-11-25', 'Produit A', 0), soin('2026-12-05', 'Produit B', 28, { voie: 'Orale' })],
        notes: [{ categorie: null, texte: 'Petit à la naissance', date: '2026-11-21' }] }),
      ag('71002', 'Femelle', '2026-11-20', { statutFinal: 'vendu', mouvements: [...naiss('2026-11-20'), { type: 'Vente', date: '2026-12-08', acheteur: 'Acheteur C' }] }),
      { sexe: 'Mort-né', adopte: false }] }] });
  const m2 = brebis('m2', '69002', { agnelages: [{ date: '2026-11-22', campagne: 2026, codeRepro: 'MN', lambs: [ag('71004', 'Mâle', '2026-11-22', { adopte: true, adoptiveEid: E('69003') })] }] });
  const m3 = brebis('m3', '69003', { agnelages: [{ date: '2026-11-23', campagne: 2026, codeRepro: 'MN', lambs: [ag('71005', 'Femelle', '2026-11-23')] }] });
  const m4 = brebis('m4', '69004', { miseTraite: [{ campagne: 2026, date: '2026-12-01' }],
    agnelages: [{ date: '2026-11-24', campagne: 2026, codeRepro: 'MN', lambs: [ag('71006', 'Mâle', '2026-11-24')] }] });
  const m5 = brebis('m5', '69005', { agnelages: [{ date: '2026-10-05', campagne: 2026, codeRepro: 'MN', lambs: [
    ag('71007', 'Mâle', '2026-10-05', { statutFinal: 'mort', mouvements: [...naiss('2026-10-05'), { type: 'Mort', cause: 'Faiblesse', date: '2026-10-09' }] }),
    ag('71008', 'Femelle', '2026-10-05', { statutFinal: 'inventaire', mouvements: [...naiss('2026-10-05'), { type: SORTIE_INVENTAIRE, date: '2026-11-30' }] })] }] });
  DB.brebis = [m1, m2, m3, m4, m5]; DB.beliers = []; DB.agnelles = [];
  DB.lots = [{ id: 'LIA', type: 'reproduction', nom: 'IA juin', mode: 'IA', cible: 'Brebis', dateCreation: '2026-06-15', dateEvenement: '2026-06-15', campagneMisesBas: 2026, membres: [E('69001')] }];
  DB.bilanLactation = [{ eid: E('69001'), campagne: 2025, dateMiseBas: '2025-11-15', lactTotale: 312.5, dureeTraite: 210, classeParQuart: 2 }];
  DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
  return ['71001', '71002', '71004', '71005', '71006', '71007', '71008'].map(E);
}
