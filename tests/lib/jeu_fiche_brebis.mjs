/* Jeu SYNTHÉTIQUE de la fiche brebis (aucun EID ni nom réel ; indicatif 000456) : un cas par brebis, pour la référence « mobile identique »
   et la fiche PC. Campagne en cours 2026 (affichée 2027), horloge figée par le test au 04/12/2026. À évaluer dans la page :
   page.evaluate(jeuFicheBrebis, typeSuivi). Rend { ids } : identifiant de chaque cas. */
export function jeuFicheBrebis(typeSuivi) {
  try { localStorage.clear(); } catch (e) { /* ignoré */ }
  DB = migrateData({});
  DB.campagneDebut = 2026; DB.campagneInitialisee = true; DB.campagneDateDemarrage = '2026-10-01';
  DB.exploitation = Object.assign(DB.exploitation || {}, { nom: 'Exploitation test', indicatifMarquage: '000456', typeSuivi: typeSuivi || undefined });
  if (!typeSuivi) delete DB.exploitation.typeSuivi;
  const eid = (an, n) => '2500000456' + an + String(n).padStart(4, '0');
  const fiche = (id, e, o) => Object.assign({ id, eid: e, statut: 'active', createdAt: 1, echographies: [], agnelages: [], sanitaire: [], notes: [],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2020-09-01' }], controleLaitier: [], modesRepro: [] }, o || {});
  const ctl = (n, q, date, camp, ano) => ({ controle: n, quantite: q, anomalie: ano || null, date, campagne: camp });
  const soin = (date, produit, o) => Object.assign({ type: 'Traitement', sousType: 'Antiparasitaire', produit, date, quantiteCc: 4, intervenant: 'Éleveur' }, o || {});
  DB.produitsInfo = { Vermifuge: { delaiLait: 7, delaiViande: 28, delaiAttente: 7 }, Vaccin_A: { delaiLait: 0, delaiViande: 0 } };
  DB.vaccins = ['Vaccin_A']; DB.antiparasitaires = ['Vermifuge'];
  const MERE = fiche('fMERE', eid(5, 1001), { numeroCourtTravailSieol: '5001', numeroLongTravailSieol: '255001',
    agnelages: [{ id: 'agM', date: '2022-11-20', campagne: 2022, codeRepro: 'MN', lambs: [{ id: 'lM1', eid: eid(3, 2001), sexe: 'Femelle', triStatut: 'gardée' }] }] });
  // 1. Née ici, IA (lot IA visant 2026), mise bas IA double, échos, soins (délai en cours), contrôles 2026 et 2025, bilans SIEOL, index, notes, cellules
  const IA = fiche('fIA', eid(3, 2001), { mereEid: MERE.eid, numeroCourtTravailSieol: '3125', numeroLongTravailSieol: '230125', origine: 'née',
    mouvements: [{ type: 'Naissance', date: '2022-11-20' }, { type: 'Entrée', cause: 'Renouvellement (agnelle devenue brebis)', date: '2023-09-01' }],
    modesRepro: [{ date: '2026-06-10', mode: 'IA', lotId: 'LIA', campagne: 2026, ia: { pereCourt: 'IA123', pereNumero: '000999012345', indexIsol: 112, source: 'import' } }],
    echographies: [{ date: '2026-08-20', type: 'stade', stade: 'IA', agneaux: 'Double', campagne: 2026 }, { date: '2025-08-10', type: 'constat', stade: 'Pleine', campagne: 2025 }],
    agnelages: [{ id: 'agIA', date: '2026-11-06', campagne: 2026, codeRepro: 'IA', saisieA: 1, lambs: [{ id: 'l1', eid: eid(7, 3001), sexe: 'Femelle' }, { id: 'l2', eid: eid(7, 3002), sexe: 'Mâle', statutFinal: 'vendu',
      mouvements: [{ type: 'Vente', date: '2026-12-01', acheteur: 'Acheteur C' }] }] },
      { id: 'agIA25', date: '2025-11-15', campagne: 2025, codeRepro: 'IA', lambs: [{ id: 'l3', eid: eid(6, 3003), sexe: 'Mâle', statutFinal: 'vendu' }] },
      { id: 'agIA24', date: '2024-12-01', campagne: 2024, codeRepro: 'MN', lambs: [{ id: 'l4', sexe: 'Mort-né' }] }],
    sanitaire: [soin('2026-11-30', 'Vermifuge', { delaiLaitJours: 7, delaiViandeJours: 28 }), soin('2026-01-10', 'Vaccin_A', { type: 'Vaccin', sousType: null, quantiteCc: null, dose: '2 mL' }),
      soin('2025-12-05', 'Vermifuge', { numeroOrdonnance: 'OR-1', commentaire: 'Boiterie' })],
    controleLaitier: [ctl(1, 1800, '2026-11-25', 2026), ctl(1, 1500, '2025-12-10', 2025), ctl(2, 1300, '2026-01-12', 2025, 8), ctl(3, null, '2026-03-10', 2025, 9)],
    cellules: [{ date: '2026-11-25', campagne: 2026, cellules: 950000, controle: 1, source: 'import' }],
    notes: [{ date: '2026-11-10', texte: 'Pis à surveiller', categorie: 'Santé' }, { date: '2026-02-01', texte: 'Bonne mère' }] });
  // 2. Monte naturelle, adoption donnée (son mâle élevé par ADOPT)
  const MN = fiche('fMN', eid(1, 2002), { numeroCourtTravailSieol: '1002',
    agnelages: [{ id: 'agMN', date: '2026-11-12', campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l5', eid: eid(7, 3005), sexe: 'Mâle', adopte: true, adoptiveEid: eid(0, 2007) }, { id: 'l6', sexe: 'Femelle' }] }] });
  // 3. Éponge
  const EP = fiche('fEP', eid(9, 2003), { numeroCourtTravailSieol: '9003',
    modesRepro: [{ date: '2026-05-20', mode: 'EP', lotId: 'LEP', campagne: 2026 }],
    agnelages: [{ id: 'agEP', date: '2026-10-15', campagne: 2026, codeRepro: 'EP', lambs: [{ id: 'l7', eid: eid(7, 3007), sexe: 'Mâle' }] }],
    controleLaitier: [ctl(1, 1200, '2025-12-10', 2025)] });
  // 4. Avortée (avortement noté à la mise bas)
  const AV = fiche('fAV', eid(8, 2004), { agnelages: [{ id: 'agAV', date: '2026-10-20', campagne: 2026, codeRepro: 'MN', avortement: true, lambs: [{ id: 'l8', sexe: 'Mort-né', avorton: true }, { id: 'l9', sexe: 'Mort-né', avorton: true }] }] });
  // 5. Pseudogestation à l'écho
  const PS = fiche('fPS', eid(2, 2005), { echographies: [{ date: '2026-11-02', special: 'Pseudogestation', campagne: 2026 }] });
  // 6. Vide définitive
  const VD = fiche('fVD', eid(0, 2006), { echographies: [{ date: '2026-09-10', type: 'constat', stade: 'Vide', campagne: 2026 }], videesDefinitives: [{ campagne: 2026, date: '2026-11-01' }] });
  // 7. Adoption reçue, sans mise bas cette campagne
  const AD = fiche('fAD', eid(0, 2007), { numeroCourtTravailSieol: '0007' });
  // 8. Achetée, sans mère, sans import SIEOL, rien d'autre (date d'entrée inconnue)
  const ACH = fiche('fACH', eid(4, 2008), { origine: 'achetée', mouvements: [{ type: 'Entrée', cause: 'Création', date: '2026-11-15', dateInconnue: true }] });
  // 9. Sortie (vendue) pendant la campagne, après mise bas
  const SO = fiche('fSO', eid(1, 2009), { statut: 'vendue', numeroCourtTravailSieol: '1009',
    agnelages: [{ id: 'agSO', date: '2026-10-25', campagne: 2026, codeRepro: 'MN', lambs: [{ id: 'l10', eid: eid(7, 3010), sexe: 'Femelle' }] }],
    mouvements: [{ type: 'Entrée', cause: 'Achat', date: '2020-09-01' }, { type: 'Vente', date: '2026-11-28', acheteur: 'Acheteur C' }] });
  DB.brebis = [MERE, IA, MN, EP, AV, PS, VD, AD, ACH, SO];
  DB.lots = [{ id: 'LIA', nom: 'IA juin', type: 'reproduction', mode: 'IA', dateEvenement: '2026-06-10', dateCreation: '2026-06-10', campagneMisesBas: 2026, membres: [IA.eid] },
    { id: 'LEP', nom: 'Éponge mai', type: 'reproduction', mode: 'EP', dateEvenement: '2026-05-20', dateCreation: '2026-05-20', campagneMisesBas: 2026, membres: [EP.eid] }];
  DB.bilanLactation = [{ eid: IA.eid, campagne: 2025, dateMiseBas: '2025-11-15', lactTotale: 312.5, dureeTraite: 210, classeParQuart: 2 },
    { eid: IA.eid, campagne: 2024, dateMiseBas: '2024-12-01', lactTotale: 280, dureeTraite: 190, classeParQuart: 3 },
    { eid: EP.eid, campagne: 2025, dateMiseBas: '2025-11-30', lactTotale: 250, dureeTraite: 200, classeParQuart: 1 }];
  DB.lactationModele = [{ eid: IA.eid, campagne: 2025, lactationMoyenne: 296.2, indiceCumule: 104, indexIsol: 108, indexProduction: 15 }];
  DB.cahierControleLaitier = [{ eid: IA.eid, campagne: 2026, numLactation: '4' }];
  DB.agnelles = []; DB.beliers = []; DB.registre = { brebis: {}, beliers: {}, agnelles: {} };
  saveData(DB);
  return { ids: DB.brebis.map(b => b.id) };
}
